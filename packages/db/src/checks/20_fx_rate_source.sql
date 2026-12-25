-- I20 — Kur kaynağı doğrulaması (I13'ün eksik parçası)
-- I13 yalnızca fatura içi tutarlılığı (grand_total_try = grand_total × exchange_rate) doğrular;
-- exchange_rate'in gerçekten fiş tarihindeki TCMB kuruyla eştiğini doğrulamaz. Bu kural onu kapatır.
-- getExchangeRate (packages/core/src/sales/pricing.ts): satış tarafı varsayılan olarak "alış" (buying)
-- kuru kullanır, fatura tarihine eşit ya da ondan önceki en yakın exchange_rates satırı ile (round2).
--
-- Not: yalnızca exchange_rates tablosunda o para birimi için fatura tarihinden önce/eşit en az bir kayıt
-- varsa değerlendirilir (kayıt yoksa kaynak veri eksik demektir, bu I20 kapsamı dışıdır — worker job'ı
-- ilgilenir).
--
-- İade faturası kendi tarihinin kurunu değil, document_links ile bağlı olduğu asıl faturanın kurunu taşır
-- (createCreditNote, satış fişini kuruşuna kapatmak için). Bu yüzden iade asıl faturayla karşılaştırılır.

WITH nearest_rate AS (
  SELECT DISTINCT ON (i.id)
    i.id AS invoice_id,
    round(er.buying, 2) AS expected_rate
  FROM invoices i
  JOIN exchange_rates er
    ON er.currency = i.currency AND er.rate_date <= i.invoice_date
  WHERE i.currency <> 'TRY' AND i.kind = 'sales'
  ORDER BY i.id, er.rate_date DESC
),
source_rate AS (
  SELECT r.id AS invoice_id, s.exchange_rate AS expected_rate
  FROM invoices r
  JOIN document_links dl ON dl.source_type = 'invoice' AND dl.target_type = 'invoice' AND dl.target_id = r.id
  JOIN invoices s ON s.id = dl.source_id
  WHERE r.currency <> 'TRY' AND r.kind = 'sales_return'
),
expected AS (
  SELECT * FROM nearest_rate
  UNION ALL
  SELECT * FROM source_rate
)

SELECT
  'I20' AS rule,
  CASE WHEN i.kind = 'sales_return' THEN 'return_exchange_rate_not_source' ELSE 'invoice_exchange_rate_not_tcmb' END AS entity,
  i.id::text AS id,
  e.expected_rate::numeric(18, 4) AS expected,
  i.exchange_rate::numeric(18, 4) AS actual,
  (i.exchange_rate - e.expected_rate)::numeric(18, 4) AS diff
FROM invoices i
JOIN expected e ON e.invoice_id = i.id
WHERE abs(i.exchange_rate - e.expected_rate) > 0

ORDER BY id;
