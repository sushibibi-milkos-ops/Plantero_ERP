import { and, eq, ne } from 'drizzle-orm';
import Decimal from 'decimal.js';
import type { DbOrTx } from '../client.js';
import { products, productCategories, uoms, productionLines, boms } from '../schema/index.js';
import { SYSTEM_ACTOR, writeAudit, createBomVersion, activateBom, rollupBomCost } from '@plantero/core';
import { log, readDebugFixture, type SeedSummary } from './_helpers.js';

type PlanItem = {
  sku: string; name: string; type: 'raw_material' | 'packaging' | 'semi_finished'; uom: 'KG' | 'ADET';
  category1: string; category2: string; category3: string; shortCode: string;
  shelfLifeDays: number; standardCostTL: number | null; note?: string;
};

type DebugBom = {
  productSku: string; name: string; kind: 'yarimamul' | 'mamul'; lineCode: string;
  outputQty: string; expectedYieldPct: string; cycleMinutes: number;
  overheadPerBatch: string; overheadPerUnit: string;
  lines: Array<{ sku: string; qty: string; uom: 'KG' | 'ADET'; note?: string }>;
};

const MARK = '[synthetic-debug]';

async function ensureCategoryPath(tx: DbOrTx, cache: Map<string, string>, c1: string, c2: string, c3: string): Promise<string> {
  async function ensure(name: string, level: 1 | 2 | 3, parentPath: string | null): Promise<string> {
    const path = parentPath ? `${parentPath}/${name}` : name;
    const cached = cache.get(path);
    if (cached) return cached;
    const parentId = parentPath ? (cache.get(parentPath) ?? null) : null;
    await tx.insert(productCategories).values({ name, level, path, parentId }).onConflictDoNothing({ target: productCategories.path });
    const [row] = await tx.select({ id: productCategories.id }).from(productCategories).where(eq(productCategories.path, path)).limit(1);
    if (!row) throw new Error(`Kategori oluşturulamadı: ${path}`);
    cache.set(path, row.id);
    return row.id;
  }
  await ensure(c1, 1, null);
  await ensure(c2, 2, c1);
  return ensure(c3, 3, `${c1}/${c2}`);
}

async function createItems(tx: DbOrTx, items: PlanItem[], uomIds: Map<string, string>): Promise<number> {
  const cache = new Map<string, string>();
  let created = 0;
  for (const it of items) {
    const [existing] = await tx.select({ id: products.id }).from(products).where(eq(products.sku, it.sku)).limit(1);
    if (existing) continue; // ürün adı/barkod kuralı: mevcutsa dokunma
    const uomId = uomIds.get(it.uom);
    if (!uomId) throw new Error(`Birim bulunamadı: ${it.uom}`);
    const categoryId = await ensureCategoryPath(tx, cache, it.category1, it.category2, it.category3);
    const isYm = it.type === 'semi_finished';
    const [row] = await tx
      .insert(products)
      .values({
        sku: it.sku,
        shortCode: it.shortCode,
        name: it.name,
        type: it.type,
        status: 'active',
        categoryId,
        category1: it.category1,
        category2: it.category2,
        category3: it.category3,
        uomId,
        isLotTracked: true,
        isPurchasable: !isYm,
        isSellable: false,
        isManufactured: isYm,
        shelfLifeDays: it.shelfLifeDays,
        vatRate: isYm ? '1' : '20',
        purchaseVatRate: '20',
        standardCost: it.standardCostTL !== null ? new Decimal(it.standardCostTL).toFixed(4) : '0',
        note: it.note,
      })
      .returning({ id: products.id });
    await writeAudit(tx, { action: 'create', tableName: 'products', recordId: row!.id, summary: `Debug reçete seed: ${it.sku} ${it.name} oluşturuldu` }, SYSTEM_ACTOR);
    created++;
  }
  return created;
}

async function createBoms(tx: DbOrTx, recipes: DebugBom[], uomIds: Map<string, string>): Promise<{ created: number; lines: number; skipped: number; superseded: number }> {
  const lineRows = await tx.select({ id: productionLines.id, code: productionLines.code }).from(productionLines);
  const lineIdByCode = new Map(lineRows.map((l) => [l.code, l.id]));
  const prods = await tx.select({ id: products.id, sku: products.sku, uomId: products.uomId }).from(products);
  const bySku = new Map(prods.map((p) => [p.sku, p]));

  const ordered = [...recipes.filter((b) => b.kind === 'yarimamul'), ...recipes.filter((b) => b.kind === 'mamul')];
  let created = 0;
  let lines = 0;
  let skipped = 0;
  let superseded = 0;

  for (const b of ordered) {
    const product = bySku.get(b.productSku);
    if (!product) throw new Error(`seed:uretim-bom — ürün bulunamadı: ${b.productSku}`);
    const lineId = lineIdByCode.get(b.lineCode);
    if (!lineId) throw new Error(`seed:uretim-bom — hat bulunamadı: ${b.lineCode}`);

    const existingBoms = await tx.select({ id: boms.id, status: boms.status, note: boms.note }).from(boms).where(and(eq(boms.productId, product.id), ne(boms.status, 'archived')));
    if (existingBoms.some((e) => (e.note ?? '').startsWith(MARK) && e.status === 'active')) {
      skipped++;
      continue; // idempotent
    }
    superseded += existingBoms.length;

    const bomLines = b.lines.map((l) => {
      const comp = bySku.get(l.sku);
      if (!comp) throw new Error(`seed:uretim-bom — bileşen bulunamadı: ${l.sku} (${b.productSku})`);
      const uomId = uomIds.get(l.uom);
      if (!uomId) throw new Error(`Birim bulunamadı: ${l.uom}`);
      return { productId: comp.id, qty: l.qty, uomId, note: l.note ?? null };
    });

    const bom = await createBomVersion(tx, {
      productId: product.id,
      name: b.name,
      outputQty: b.outputQty,
      outputUomId: product.uomId,
      expectedYieldPct: b.expectedYieldPct,
      cycleMinutes: b.cycleMinutes,
      defaultLineId: lineId,
      overheadPerBatch: b.overheadPerBatch,
      overheadPerUnit: b.overheadPerUnit,
      note: MARK,
      lines: bomLines,
    });
    await activateBom(tx, bom.id);
    await writeAudit(tx, { action: 'create', tableName: 'boms', recordId: bom.id, summary: `Debug reçete seed: ${bom.code} aktif reçete (${b.kind}, ${b.lineCode})` }, SYSTEM_ACTOR);

    // Standart maliyet = reçete roll-up (bileşen stokları henüz yok → tedarikçi fiyatı / standart maliyet);
    // üst seviye reçetelerin (çoklu paket, set, mamul → yarı mamul) maliyet zincirini besler.
    const roll = await rollupBomCost(tx, bom.id);
    if (!new Decimal(roll.unitCost).isZero()) {
      await tx.update(products).set({ standardCost: roll.unitCost }).where(and(eq(products.id, product.id), eq(products.standardCost, '0.0000')));
    }
    created++;
    lines += bomLines.length;
  }
  return { created, lines, skipped, superseded };
}

export async function seedUretimBom(tx: DbOrTx, summary: SeedSummary): Promise<void> {
  const fixture = await readDebugFixture<{ items: PlanItem[]; boms: DebugBom[] }>('recipes');
  const uomRows = await tx.select({ id: uoms.id, code: uoms.code }).from(uoms);
  const uomIds = new Map(uomRows.map((u) => [u.code, u.id]));

  const itemCount = await createItems(tx, fixture.items, uomIds);
  const result = await createBoms(tx, fixture.boms, uomIds);
  log('uretim-bom', `${result.created} sentetik reçete (${result.lines} satır), ${result.skipped} mevcut`);
  summary.add('products (debug BOM)', itemCount);
  summary.add('boms (debug)', result.created);
  summary.add('bom_lines (debug)', result.lines);
}
