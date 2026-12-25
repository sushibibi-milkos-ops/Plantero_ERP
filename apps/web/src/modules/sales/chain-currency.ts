/**
 * Belge zinciri tutarları kaynak belgenin kendi para birimindedir, `document_index` ise bunu taşımaz.
 * Sipariş/teklif sayfası bildiklerini burada eşler; dövizli belgede bilinemeyen tutar yanlış
 * sembolle basılmasın diye gizlenir.
 */
export function withChainCurrency<T extends { type: string; id: string; amount?: string | number | null }>(
  node: T,
  doc: { currency: string },
  invoices: ReadonlyArray<{ id: string; currency: string }>,
): T & { currency?: string } {
  const currency =
    // Teklif siparişe dönüşürken para birimi aynen kopyalanır
    node.type === 'quotation' || node.type === 'sales_order' ? doc.currency
    // Bu ikisi indekse her zaman TL yazılır (amountTry, iş emri maliyeti)
    : node.type === 'export_shipment' || node.type === 'work_order' ? 'TRY'
    : invoices.find((invoice) => invoice.id === node.id)?.currency;
  if (currency) return { ...node, currency };
  return doc.currency === 'TRY' ? node : { ...node, amount: null };
}
