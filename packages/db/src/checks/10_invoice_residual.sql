-- I10 — Fatura tutarlılığı
--   a) residual = grand_total − paid_amount − iadeyle mahsup
--   b) Σ payment_allocations.amount = paid_amount
--   c) status tutarlı (residual/paid_amount ile)
--   d) iade, kaynağıyla aynı yön, cari, para birimi, kur ve tutardadır; iadeye tahsilat bağlanmaz
--
-- Mahsup saklanmaz, kaynaktan bulunur: iptal edilmemiş iade, kaynak faturanın ödenmemiş kısmını
-- (grand_total − paid_amount) kapatır. Aynı tutar hem kaynağın hem iadenin kalanından düşer
-- (`packages/core/src/accounting/invoice-balance.ts`).

WITH alloc AS (
  SELECT invoice_id, SUM(amount) AS amt
  FROM payment_allocations
  GROUP BY invoice_id
),
credited AS (
  SELECT DISTINCT s.id AS source_id, r.id AS return_id, s.grand_total - s.paid_amount AS amt
  FROM document_links l
  JOIN invoices s ON s.id = l.source_id AND s.status <> 'cancelled'
  JOIN invoices r ON r.id = l.target_id AND r.status <> 'cancelled' AND r.kind IN ('sales_return', 'purchase_return')
  WHERE l.source_type = 'invoice' AND l.target_type = 'invoice'
),
offsets AS (
  SELECT source_id AS invoice_id, amt FROM credited
  UNION ALL
  SELECT return_id, amt FROM credited
),
expected AS (
  SELECT i.id, i.residual, i.grand_total - i.paid_amount - COALESCE((SELECT SUM(o.amt) FROM offsets o WHERE o.invoice_id = i.id), 0) AS residual_expected
  FROM invoices i
  WHERE i.status <> 'cancelled'
)

SELECT
  'I10' AS rule, 'invoice_residual_mismatch' AS entity, e.id::text AS id,
  e.residual_expected::numeric(18, 4) AS expected,
  e.residual::numeric(18, 4) AS actual,
  (e.residual - e.residual_expected)::numeric(18, 4) AS diff
FROM expected e
WHERE abs(e.residual - e.residual_expected) > 0

UNION ALL

SELECT
  'I10', 'invoice_paid_amount_mismatch', i.id::text,
  COALESCE(alloc.amt, 0)::numeric(18, 4), i.paid_amount::numeric(18, 4),
  (i.paid_amount - COALESCE(alloc.amt, 0))::numeric(18, 4)
FROM invoices i
LEFT JOIN alloc ON alloc.invoice_id = i.id
WHERE i.status <> 'cancelled' AND abs(i.paid_amount - COALESCE(alloc.amt, 0)) > 0

UNION ALL

SELECT
  'I10', 'invoice_status_inconsistent', i.id::text,
  0::numeric(18, 4), 1::numeric(18, 4), 1::numeric(18, 4)
FROM invoices i
WHERE i.status NOT IN ('draft', 'cancelled')
  AND (
    (i.residual <= 0 AND i.status <> 'paid')
    OR (i.residual > 0 AND i.paid_amount > 0 AND i.status <> 'partially_paid')
    OR (i.paid_amount = 0 AND i.residual > 0 AND i.status <> 'posted')
  )

UNION ALL

SELECT DISTINCT
  'I10', 'credit_note_source_mismatch', r.id::text,
  s.grand_total::numeric(18, 4), r.grand_total::numeric(18, 4), (r.grand_total - s.grand_total)::numeric(18, 4)
FROM document_links l
JOIN invoices s ON s.id = l.source_id
JOIN invoices r ON r.id = l.target_id AND r.status <> 'cancelled' AND r.kind IN ('sales_return', 'purchase_return')
WHERE l.source_type = 'invoice' AND l.target_type = 'invoice'
  AND (
    r.kind::text <> s.kind::text || '_return' OR r.partner_id <> s.partner_id OR r.currency <> s.currency
    OR r.exchange_rate <> s.exchange_rate OR r.grand_total <> s.grand_total OR r.paid_amount <> 0
  )

ORDER BY id;
