/** Ayarlar > Veri ekranı için tablo adı → Türkçe etiket (purge-demo.ts tablo listeleriyle birebir). */
export const TABLE_LABELS: Record<string, string> = {
  // Korunan
  users: 'Kullanıcılar', roles: 'Roller', permissions: 'İzinler', role_permissions: 'Rol izinleri', user_roles: 'Kullanıcı rolleri',
  sessions: 'Oturumlar', settings: 'Sistem ayarları', uoms: 'Ölçü birimleri', product_categories: 'Ürün kategorileri',
  products: 'Ürünler (SKU)', product_barcodes: 'Ürün barkodları', sku_segments: 'SKU segmentleri', boms: 'Ürün ağaçları (reçeteler)',
  bom_lines: 'Reçete satırları', warehouses: 'Depolar', locations: 'Lokasyonlar', production_lines: 'Üretim hatları', machines: 'Makineler',
  maintenance_plans: 'Bakım planları', qc_templates: 'Kalite şablonları', qc_template_items: 'Kalite şablon maddeleri',
  accounts: 'Hesap planı', journals: 'Yevmiye defterleri', fiscal_periods: 'Mali dönemler', taxes: 'Vergi oranları', hs_codes: 'GTİP kodları',
  sales_channels: 'Satış kanalları', price_lists: 'Fiyat listeleri', price_list_items: 'Fiyat listesi kalemleri',
  opportunity_stages: 'Fırsat aşamaları', dunning_rules: 'Tahsilat hatırlatma kuralları', reorder_rules: 'Yeniden sipariş kuralları',
  exchange_rates: 'Döviz kurları',
  // Silinecek
  partners: 'Cariler (müşteri/tedarikçi/banka)', partner_addresses: 'Cari adresleri', partner_contacts: 'Cari kişileri',
  supplier_products: 'Tedarikçi ürün tanımları', customer_prices: 'Müşteriye özel fiyatlar', supplier_scores: 'Tedarikçi puanları',
  opportunities: 'Fırsatlar', opportunity_activities: 'Fırsat aktiviteleri', sales_orders: 'Teklifler ve satış siparişleri',
  sales_order_lines: 'Sipariş satırları', deliveries: 'İrsaliyeler', delivery_lines: 'İrsaliye satırları', invoices: 'Faturalar',
  invoice_lines: 'Fatura satırları', payments: 'Tahsilat ve ödemeler', payment_allocations: 'Tahsilat eşleştirmeleri',
  journal_entries: 'Yevmiye kayıtları', journal_lines: 'Yevmiye satırları', vat_periods: 'KDV dönemleri', bank_accounts: 'Banka hesapları',
  bank_statement_imports: 'Banka ekstre içe aktarımları', bank_transactions: 'Banka hareketleri', reconciliation_matches: 'Mutabakat eşleşmeleri',
  reconciliation_learnings: 'Mutabakat öğrenmeleri', loans: 'Krediler', loan_installments: 'Kredi taksitleri', budgets: 'Bütçeler',
  budget_lines: 'Bütçe satırları', cashflow_lines: 'Nakit akışı satırları', cashflow_assumptions: 'Nakit akışı varsayımları',
  channel_assumptions: 'Kanal varsayımları', fixed_expenses: 'Sabit giderler', forecasts: 'Tahminler', channel_orders: 'Pazaryeri siparişleri',
  channel_settlements: 'Pazaryeri hakedişleri', dunning_actions: 'Tahsilat hatırlatma kayıtları', purchase_orders: 'Satın alma siparişleri',
  purchase_order_lines: 'Satın alma satırları', receipts: 'Mal kabuller', receipt_lines: 'Mal kabul satırları', stock_lots: 'Stok lotları',
  stock_quants: 'Eldeki stok', stock_moves: 'Stok hareketleri', stock_counts: 'Sayımlar', stock_count_lines: 'Sayım satırları',
  transfers: 'Depo transferleri', transfer_lines: 'Transfer satırları', scraps: 'Fireler', replenishment_runs: 'İkmal çalıştırmaları',
  work_orders: 'İş emirleri', work_order_materials: 'İş emri malzemeleri', work_order_outputs: 'İş emri çıktıları',
  work_order_consumptions: 'İş emri tüketimleri', work_order_events: 'İş emri olayları', work_order_scraps: 'İş emri fireleri',
  downtimes: 'Duruşlar', oee_records: 'OEE kayıtları', maintenance_orders: 'Bakım iş emirleri', qc_checks: 'Kalite kontrolleri',
  qc_check_results: 'Kalite sonuçları', recalls: 'Geri çağırmalar', recall_items: 'Geri çağırma kalemleri', export_shipments: 'İhracat sevkiyatları',
  export_documents: 'İhracat belgeleri', export_packages: 'İhracat koli/paletleri', rnd_projects: 'Ar-Ge projeleri',
  rnd_board_columns: 'Ar-Ge pano kolonları', rnd_cards: 'Ar-Ge kartları', rnd_card_comments: 'Ar-Ge kart yorumları',
  trial_recipes: 'Deneme reçeteleri', trial_recipe_versions: 'Deneme reçete sürümleri', trial_recipe_lines: 'Deneme reçete satırları',
  notifications: 'Bildirimler', approvals: 'Onaylar', attachments: 'Ekler', document_index: 'Belge dizini', document_links: 'Belge zinciri bağları',
  job_runs: 'Arka plan iş kayıtları', audit_log: 'Denetim kaydı',
};

/** `accounts` iki listede de geçer: korunanda hesap planı, silinecekte yalnızca cari alt hesapları */
export const DELETE_LABEL_OVERRIDES: Record<string, string> = { accounts: 'Cari alt hesapları (120/320)' };

export function tableLabel(table: string, side: 'kept' | 'deleted'): string {
  if (side === 'deleted' && DELETE_LABEL_OVERRIDES[table]) return DELETE_LABEL_OVERRIDES[table]!;
  return TABLE_LABELS[table] ?? table;
}
