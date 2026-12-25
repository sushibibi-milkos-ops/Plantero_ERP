import { sql } from 'drizzle-orm';
import type { DbOrTx } from '@plantero/db';
import type { ActorCtx } from '../types.js';

/**
 * Demo hareket verisini temizleme servisi (sistem gerçek kullanıma geçerken).
 *
 * Seed'in ürettiği belge/hareket/cari verisi silinir; ürün, reçete (BOM), SKU, depo/lokasyon, hat/makine,
 * hesap planı, kullanıcı/rol vb. ana veri DOKUNULMADAN kalır. `TRUNCATE` KULLANILMAZ: açık tablo listesiyle
 * `DELETE` yapılır, böylece korunan tablolara hiç dokunulmadığı kanıtlanabilir (bkz. purge-demo.test.ts).
 *
 * Sıra: `DELETE_ORDER` FK grafiğinden (information_schema / pg_constraint) çıkarılmış topolojik sıradır —
 * çocuk tablo her zaman ebeveynden önce. Test, grafiğin bu sırayla uyumlu olduğunu canlı DB'de doğrular.
 *
 * Tek transaction: çağıran `db.transaction((tx) => purgeDemoData(tx, ctx))` ile sarar; hata olursa hiçbir
 * şey silinmez. Geri alınamaz bir işlemdir (yedek olmadan).
 */

/** Silinecek tablolar — FK sırasına göre (çocuk → ebeveyn). `where` yalnızca kısmi silme içindir. */
export const DELETE_ORDER: ReadonlyArray<{ table: string; where?: string }> = [
  { table: 'journal_lines' },
  // Cari alt hesapları (120.C-…/320.S-…): partner'a bağlı, ensurePartnerAccount ile yeniden üretilir.
  // Hesap planının geri kalanı (partner_id IS NULL) korunur.
  { table: 'accounts', where: 'partner_id IS NOT NULL' },
  { table: 'reconciliation_matches' },
  { table: 'bank_transactions' },
  { table: 'customer_prices' },
  { table: 'delivery_lines' },
  { table: 'deliveries' },
  { table: 'dunning_actions' },
  { table: 'export_documents' },
  { table: 'export_packages' },
  { table: 'export_shipments' },
  { table: 'invoice_lines' },
  { table: 'payment_allocations' },
  { table: 'invoices' },
  { table: 'journal_entries' },
  { table: 'opportunity_activities' },
  { table: 'channel_orders' },
  { table: 'sales_order_lines' },
  { table: 'sales_orders' },
  { table: 'opportunities' },
  { table: 'partner_addresses' },
  { table: 'partner_contacts' },
  { table: 'payments' },
  { table: 'purchase_order_lines' },
  { table: 'purchase_orders' },
  { table: 'qc_check_results' },
  { table: 'qc_checks' },
  { table: 'recall_items' },
  { table: 'receipt_lines' },
  { table: 'receipts' },
  { table: 'reconciliation_learnings' },
  { table: 'recalls' },
  { table: 'scraps' },
  { table: 'stock_count_lines' },
  { table: 'stock_moves' },
  { table: 'stock_quants' },
  { table: 'transfer_lines' },
  { table: 'work_order_consumptions' },
  { table: 'work_order_outputs' },
  { table: 'work_order_scraps' },
  { table: 'work_order_events' },
  { table: 'work_order_materials' },
  { table: 'work_orders' },
  { table: 'stock_lots' },
  { table: 'supplier_products' },
  { table: 'supplier_scores' },
  { table: 'partners' },
  { table: 'vat_periods' },
  { table: 'bank_statement_imports' },
  { table: 'loan_installments' },
  { table: 'loans' },
  { table: 'bank_accounts' },
  { table: 'budget_lines' },
  { table: 'budgets' },
  { table: 'cashflow_lines' },
  { table: 'cashflow_assumptions' },
  { table: 'channel_assumptions' },
  { table: 'fixed_expenses' },
  { table: 'forecasts' },
  { table: 'channel_settlements' },
  { table: 'stock_counts' },
  { table: 'transfers' },
  { table: 'replenishment_runs' },
  { table: 'downtimes' },
  { table: 'oee_records' },
  { table: 'maintenance_orders' },
  { table: 'rnd_card_comments' },
  { table: 'rnd_cards' },
  // Pano kolonları proje başına (project_id NOT NULL, ON DELETE CASCADE) — projeyle birlikte gider;
  // yeni proje açılırken DEFAULT_BOARD_COLUMNS ile yeniden üretilir.
  { table: 'rnd_board_columns' },
  { table: 'trial_recipe_lines' },
  { table: 'trial_recipe_versions' },
  { table: 'trial_recipes' },
  { table: 'rnd_projects' },
  { table: 'notifications' },
  { table: 'approvals' },
  { table: 'attachments' },
  { table: 'document_index' },
  { table: 'document_links' },
  { table: 'job_runs' },
  { table: 'audit_log' },
];

/** Korunan ana veri tabloları (sayımı raporlanır, asla yazılmaz — `sequences` ve partner FK sıfırlamaları hariç, aşağıya bkz.). */
export const KEPT_TABLES: readonly string[] = [
  'users', 'roles', 'permissions', 'role_permissions', 'user_roles', 'sessions', 'settings', 'uoms',
  'product_categories', 'products', 'product_barcodes', 'sku_segments', 'boms', 'bom_lines',
  'warehouses', 'locations', 'production_lines', 'machines', 'maintenance_plans', 'qc_templates', 'qc_template_items',
  'accounts', 'journals', 'fiscal_periods', 'taxes', 'hs_codes', 'sales_channels', 'price_lists', 'price_list_items',
  'opportunity_stages', 'dunning_rules', 'reorder_rules', 'exchange_rates',
];

/** Silinecek tablo anahtarları (rapor/UI için; `accounts` = yalnızca cari alt hesapları) */
export const DELETE_TABLES: readonly string[] = DELETE_ORDER.map((d) => d.table);

export type PurgeResult = {
  deleted: Record<string, number>;
  kept: Record<string, number>;
};

async function countRows(tx: DbOrTx, table: string, where?: string): Promise<number> {
  const q = sql`select count(*)::int as n from ${sql.identifier(table)}${where ? sql` where ${sql.raw(where)}` : sql``}`;
  const rows = (await tx.execute(q)) as unknown as Array<{ n: number }>;
  return rows[0]?.n ?? 0;
}

/** Silinmeden önceki canlı sayımlar (Ayarlar > Veri ekranı ve test için). */
export async function countPurgeTargets(tx: DbOrTx): Promise<PurgeResult> {
  const deleted: Record<string, number> = {};
  for (const d of DELETE_ORDER) deleted[d.table] = await countRows(tx, d.table, d.where);
  const kept: Record<string, number> = {};
  for (const t of KEPT_TABLES) kept[t] = t === 'accounts' ? await countRows(tx, 'accounts', 'partner_id IS NULL') : await countRows(tx, t);
  return { deleted, kept };
}

export async function purgeDemoData(tx: DbOrTx, _ctx: ActorCtx): Promise<PurgeResult> {
  void _ctx;
  const deleted: Record<string, number> = {};

  // Korunan tablolardaki cari referansları önce çözülür (partners silinecek).
  await tx.execute(sql`update reorder_rules set preferred_supplier_id = null where preferred_supplier_id is not null`);
  // Reçete → deneme reçetesi sürüm referansı (Ar-Ge silinecek); FK olmasa da sallanan referans kalmasın.
  await tx.execute(sql`update boms set source_trial_version_id = null where source_trial_version_id is not null`);

  for (const d of DELETE_ORDER) {
    const q = sql`with d as (delete from ${sql.identifier(d.table)}${d.where ? sql` where ${sql.raw(d.where)}` : sql``} returning 1) select count(*)::int as n from d`;
    const rows = (await tx.execute(q)) as unknown as Array<{ n: number }>;
    deleted[d.table] = rows[0]?.n ?? 0;
  }

  // Belge numaraları baştan (SO-2026-000001, LOT sayaçları dahil)
  await tx.execute(sql`update sequences set next = 1`);
  // Stok türevi önbellek: ağırlıklı ortalama maliyet hareketlerden doğar; standardCost/BOM maliyeti korunur.
  await tx.execute(sql`update products set average_cost = '0' where average_cost <> 0`);

  const kept: Record<string, number> = {};
  for (const t of KEPT_TABLES) kept[t] = await countRows(tx, t);
  return { deleted, kept };
}
