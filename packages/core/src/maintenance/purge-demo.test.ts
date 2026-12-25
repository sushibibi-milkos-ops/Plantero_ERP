import { describe, it, expect } from 'vitest';
import { sql } from 'drizzle-orm';
import { db } from '@plantero/db';
import { purgeDemoData, countPurgeTargets, DELETE_ORDER, DELETE_TABLES, KEPT_TABLES } from './purge-demo.js';
import { withRollback, ctx } from '../__tests__/helpers.js';

/** Gerçek (seed'li) DB üzerinde; her test transaction sonunda geri alınır. */
async function allCounts(tx: typeof db, tables: readonly string[]): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  for (const t of tables) {
    const rows = (await tx.execute(sql`select count(*)::int as n from ${sql.identifier(t)}`)) as unknown as Array<{ n: number }>;
    out[t] = rows[0]!.n;
  }
  return out;
}

describe('maintenance/purge-demo — demo verisi temizliği', () => {
  it('her public tablo sınıflandırılmış: korunan, silinen ya da bilinçli istisna (sequences)', async () => {
    const rows = (await db.execute(sql`select tablename from pg_tables where schemaname = 'public'`)) as unknown as Array<{ tablename: string }>;
    const known = new Set([...KEPT_TABLES, ...DELETE_TABLES, 'sequences']);
    const unknown = rows.map((r) => r.tablename).filter((t) => !known.has(t));
    expect(unknown).toEqual([]);
  });

  it('silme sırası FK grafiğiyle uyumlu (çocuk ebeveynden önce)', async () => {
    const rows = (await db.execute(sql`
      select conrelid::regclass::text as child, confrelid::regclass::text as parent
      from pg_constraint where contype = 'f'`)) as unknown as Array<{ child: string; parent: string }>;
    const idx = new Map(DELETE_ORDER.map((d, i) => [d.table, i]));
    const bad = rows.filter((r) => r.child !== r.parent && idx.has(r.child) && idx.has(r.parent) && idx.get(r.child)! > idx.get(r.parent)!);
    expect(bad).toEqual([]);
    // Korunan tablolardan silinene giden FK yalnızca bilinen ikisi: cari alt hesapları (kısmi silinir) ve reorder_rules (NULL'lanır)
    const keptRefs = rows.filter((r) => KEPT_TABLES.includes(r.child) && DELETE_TABLES.includes(r.parent));
    expect(keptRefs.map((r) => `${r.child}->${r.parent}`).sort()).toEqual(['accounts->partners', 'reorder_rules->partners']);
  });

  it('purge: silinecekler 0, korunanlar değişmez, ürün/BOM aynı, sequences sıfırlanır', async () => {
    await withRollback(async (tx) => {
      const before = await countPurgeTargets(tx);
      expect(before.deleted.partners).toBeGreaterThan(0);
      expect(before.deleted.invoices).toBeGreaterThan(0);
      const keptBefore = await allCounts(tx as unknown as typeof db, KEPT_TABLES);
      const [nonPartnerRow] = (await tx.execute(sql`select count(*)::int as n from accounts where partner_id is null`)) as unknown as Array<{ n: number }>;
      const stdCostBefore = (await tx.execute(sql`select coalesce(sum(standard_cost),0)::text as s from products`)) as unknown as Array<{ s: string }>;

      const res = await purgeDemoData(tx, ctx);

      // rapor
      expect(res.deleted.partners).toBe(before.deleted.partners);
      expect(res.kept.products).toBe(before.kept.products);

      // silinecekler 0
      const after = await allCounts(tx as unknown as typeof db, DELETE_TABLES.filter((t) => t !== 'accounts'));
      for (const [t, n] of Object.entries(after)) expect(n, t).toBe(0);
      const [partnerRow] = (await tx.execute(sql`select count(*)::int as n from accounts where partner_id is not null`)) as unknown as Array<{ n: number }>;
      expect(partnerRow!.n).toBe(0);

      // korunanlar değişmedi
      const keptAfter = await allCounts(tx as unknown as typeof db, KEPT_TABLES);
      expect(keptAfter).toEqual({ ...keptBefore, accounts: nonPartnerRow!.n });
      expect(keptAfter.products).toBeGreaterThan(0);
      expect(keptAfter.boms).toBeGreaterThan(0);
      expect(keptAfter.bom_lines).toBeGreaterThan(0);

      // standart maliyet dokunulmaz, ortalama maliyet sıfır, partner FK'ları boş, sayaçlar 1
      const stdCostAfter = (await tx.execute(sql`select coalesce(sum(standard_cost),0)::text as s from products`)) as unknown as Array<{ s: string }>;
      expect(stdCostAfter[0]!.s).toBe(stdCostBefore[0]!.s);
      const [avg] = (await tx.execute(sql`select count(*)::int as n from products where average_cost <> 0`)) as unknown as Array<{ n: number }>;
      expect(avg!.n).toBe(0);
      const [sup] = (await tx.execute(sql`select count(*)::int as n from reorder_rules where preferred_supplier_id is not null`)) as unknown as Array<{ n: number }>;
      expect(sup!.n).toBe(0);
      const [seq] = (await tx.execute(sql`select count(*)::int as n from sequences where next <> 1`)) as unknown as Array<{ n: number }>;
      expect(seq!.n).toBe(0);
    });
  });

  it('ikinci koşu idempotent: tüm silinenler 0 döner', async () => {
    await withRollback(async (tx) => {
      await purgeDemoData(tx, ctx);
      const again = await purgeDemoData(tx, ctx);
      expect(Object.values(again.deleted).every((n) => n === 0)).toBe(true);
    });
  });
});
