import { eq, and } from 'drizzle-orm';
import type { DbOrTx } from '../client.js';
import {
  products, productCategories, uoms,
  warehouses, locations, productionLines,
  salesChannels, priceLists, priceListItems,
  partners, supplierProducts,
  type locationUsageEnum, type channelKindEnum, type productTypeEnum,
} from '../schema/index.js';
import { buildParsedProduct, importAnaVeri, type ParsedSegment } from '../import/anaveri.js';
import { log, readDebugFixture, type SeedSummary } from './_helpers.js';

type LocationUsage = (typeof locationUsageEnum.enumValues)[number];
type ChannelKind = (typeof channelKindEnum.enumValues)[number];
type ProductType = (typeof productTypeEnum.enumValues)[number];

/* ==================================================================== */
/* 1) Ana Veri Excel importu                                            */
/* ==================================================================== */

async function seedAnaVeriImport(db: DbOrTx, summary: SeedSummary): Promise<void> {
  const fixture = await readDebugFixture<{ products: Record<string, unknown>[]; segments: ParsedSegment[] }>('catalog');
  const warnings: string[] = [];
  const parsed = {
    products: fixture.products.map((product, i) => {
      const result = buildParsedProduct(i + 1, product, warnings);
      if (!result) throw new Error(`Invalid debug catalog row ${i + 1}`);
      return result;
    }),
    segments: fixture.segments,
    warnings,
  };
  if (parsed.warnings.length) {
    log('masterdata', `Ana Veri importu ${parsed.warnings.length} uyarı:`);
    for (const w of parsed.warnings) log('masterdata', `  - ${w}`);
  }
  const result = await importAnaVeri(db, parsed);
  log('masterdata', `Ana Veri: ${result.created} yeni, ${result.updated} güncellendi, ${result.unchanged} değişmedi, ${result.conflicts.length} çakışma`);
  if (result.conflicts.length) {
    for (const c of result.conflicts) log('masterdata', `  ÇAKIŞMA ${c.sku}.${c.field}: mevcut="${c.existing}" excel="${c.incoming}" (üzerine yazılmadı)`);
  }
  summary.add('products (Ana Veri)', result.created + result.updated + result.unchanged);
}

/* ==================================================================== */
/* 2) Eksik hammadde / ambalaj SKU'ları (reçeteler için gerekli, Excel'de yok) */
/* ==================================================================== */

type NewProductDef = {
  sku: string; shortCode: string; name: string; type: ProductType;
  category1: string; category2: string; category3: string; uomCode: 'ADET' | 'KG';
};

const NEW_RAW_MATERIALS = (await readDebugFixture<{ newRawMaterials: NewProductDef[] }>('masterdata')).newRawMaterials;

const NEW_PACKAGING = (await readDebugFixture<{ newPackaging: NewProductDef[] }>('masterdata')).newPackaging;

async function ensureCategoryPath(db: DbOrTx, cache: Map<string, string>, cat1: string, cat2: string, cat3: string): Promise<string> {
  async function ensure(name: string, level: 1 | 2 | 3, parentPath: string | null): Promise<string> {
    const path = parentPath ? `${parentPath}/${name}` : name;
    const cached = cache.get(path);
    if (cached) return cached;
    const parentId = parentPath ? (cache.get(parentPath) ?? null) : null;
    await db.insert(productCategories).values({ name, level, path, parentId }).onConflictDoNothing({ target: productCategories.path });
    const [row] = await db.select({ id: productCategories.id }).from(productCategories).where(eq(productCategories.path, path)).limit(1);
    if (!row) throw new Error(`Kategori oluşturulamadı: ${path}`);
    cache.set(path, row.id);
    return row.id;
  }
  await ensure(cat1, 1, null);
  await ensure(cat2, 2, cat1);
  const l3 = await ensure(cat3, 3, `${cat1}/${cat2}`);
  return l3;
}

async function seedNewIngredients(db: DbOrTx, summary: SeedSummary): Promise<void> {
  log('masterdata', 'reçeteler için eksik hammadde/ambalaj SKU\'ları...');
  const uomRows = await db.select().from(uoms);
  const uomIdByCode = new Map(uomRows.map((u) => [u.code, u.id]));
  const categoryCache = new Map<string, string>();

  let count = 0;
  for (const def of [...NEW_RAW_MATERIALS, ...NEW_PACKAGING]) {
    const uomId = uomIdByCode.get(def.uomCode);
    if (!uomId) throw new Error(`UOM bulunamadı: ${def.uomCode}`);
    const categoryId = await ensureCategoryPath(db, categoryCache, def.category1, def.category2, def.category3);
    const [existing] = await db.select({ id: products.id }).from(products).where(eq(products.sku, def.sku)).limit(1);
    if (existing) continue; // ürün adı/barkod kuralı: mevcutsa dokunma
    await db.insert(products).values({
      sku: def.sku,
      shortCode: def.shortCode,
      name: def.name,
      type: def.type,
      status: 'active',
      categoryId,
      category1: def.category1,
      category2: def.category2,
      category3: def.category3,
      uomId,
      isLotTracked: true,
      isPurchasable: true,
      isSellable: false,
      isManufactured: false,
      shelfLifeDays: def.type === 'raw_material' ? 540 : 1825,
      vatRate: '20',
      purchaseVatRate: '20',
      note: 'Seed: reçete için eklenen yeni kayıt (Excel dışı — ürün adı serbesttir)',
    });
    count++;
  }
  summary.add('products (yeni hammadde/ambalaj)', count);
}

/* ==================================================================== */
/* 3) Depolar + lokasyon ağacı                                          */
/* ==================================================================== */

type LocDef = { code: string; name: string; usage: LocationUsage; warehouseCode: string | null; parentCode: string | null; isPickable: boolean };

const LOCATIONS = (await readDebugFixture<{ locations: LocDef[] }>('masterdata')).locations;

async function seedWarehousesAndLocations(db: DbOrTx, summary: SeedSummary): Promise<Map<string, string>> {
  log('masterdata', 'depolar ve lokasyon ağacı...');
  const WAREHOUSES: Array<{ code: string; name: string; address: string; isProduction: boolean }> = (await readDebugFixture<{ warehouses: Array<{ code: string; name: string; address: string; isProduction: boolean }> }>('operations')).warehouses;
  const warehouseIdByCode = new Map<string, string>();
  for (const w of WAREHOUSES) {
    await db.insert(warehouses).values(w).onConflictDoUpdate({ target: warehouses.code, set: { name: w.name, address: w.address, isProduction: w.isProduction } });
    const [row] = await db.select({ id: warehouses.id }).from(warehouses).where(eq(warehouses.code, w.code)).limit(1);
    if (row) warehouseIdByCode.set(w.code, row.id);
  }
  summary.add('warehouses', warehouseIdByCode.size);

  const locationIdByCode = new Map<string, string>();
  for (const l of LOCATIONS) {
    const warehouseId = l.warehouseCode ? (warehouseIdByCode.get(l.warehouseCode) ?? null) : null;
    const parentId = l.parentCode ? (locationIdByCode.get(l.parentCode) ?? null) : null;
    await db
      .insert(locations)
      .values({ code: l.code, name: l.name, path: l.code, usage: l.usage, warehouseId, parentId, isPickable: l.isPickable })
      .onConflictDoUpdate({ target: locations.code, set: { name: l.name, usage: l.usage, warehouseId, parentId, isPickable: l.isPickable } });
    const [row] = await db.select({ id: locations.id }).from(locations).where(eq(locations.code, l.code)).limit(1);
    if (row) locationIdByCode.set(l.code, row.id);
  }
  summary.add('locations', locationIdByCode.size);

  log('masterdata', 'üretim hatları...');
  const LINES: Array<{ code: string; name: string; locationCode: string; capacityPerHour: string; shiftMinutes: number }> = (await readDebugFixture<{ lines: Array<{ code: string; name: string; locationCode: string; capacityPerHour: string; shiftMinutes: number }> }>('operations')).lines;
  const tireId = warehouseIdByCode.get('DEMO-FAB');
  if (!tireId) throw new Error('DEMO-FAB deposu oluşturulamadı');
  let lineCount = 0;
  for (const l of LINES) {
    const locationId = locationIdByCode.get(l.locationCode);
    if (!locationId) throw new Error(`Hat lokasyonu bulunamadı: ${l.locationCode}`);
    await db
      .insert(productionLines)
      .values({ code: l.code, name: l.name, warehouseId: tireId, locationId, capacityPerHour: l.capacityPerHour, shiftMinutes: l.shiftMinutes })
      .onConflictDoUpdate({ target: productionLines.code, set: { name: l.name, warehouseId: tireId, locationId, capacityPerHour: l.capacityPerHour, shiftMinutes: l.shiftMinutes } });
    lineCount++;
  }
  summary.add('production_lines', lineCount);

  return locationIdByCode;
}

/* ==================================================================== */
/* 4) Satış kanalları + fiyat listeleri                                 */
/* ==================================================================== */

type ChannelDef = { code: string; name: string; kind: ChannelKind; commissionPct: string; shippingDeductionPerOrder: string; otherDeductionPct: string; settlementDays: number; currency: string };

const CHANNELS = (await readDebugFixture<{ channels: ChannelDef[] }>('masterdata')).channels;

async function seedChannelsAndPriceLists(db: DbOrTx, summary: SeedSummary): Promise<{ channelIdByCode: Map<string, string> }> {
  log('masterdata', 'satış kanalları...');
  const channelIdByCode = new Map<string, string>();
  for (const c of CHANNELS) {
    await db
      .insert(salesChannels)
      .values({ code: c.code, name: c.name, kind: c.kind, commissionPct: c.commissionPct, shippingDeductionPerOrder: c.shippingDeductionPerOrder, otherDeductionPct: c.otherDeductionPct, settlementDays: c.settlementDays, currency: c.currency })
      .onConflictDoUpdate({ target: salesChannels.code, set: { name: c.name, kind: c.kind, commissionPct: c.commissionPct, shippingDeductionPerOrder: c.shippingDeductionPerOrder, settlementDays: c.settlementDays, currency: c.currency } });
    const [row] = await db.select({ id: salesChannels.id }).from(salesChannels).where(eq(salesChannels.code, c.code)).limit(1);
    if (row) channelIdByCode.set(c.code, row.id);
  }
  summary.add('sales_channels', channelIdByCode.size);

  log('masterdata', 'fiyat listeleri...');
  const PRICE_LISTS = (await readDebugFixture<{ priceLists: Array<{ code: string; name: string; currency: string; includesVat: boolean }> }>('masterdata')).priceLists;
  const priceListIdByCode = new Map<string, string>();
  for (const p of PRICE_LISTS) {
    await db
      .insert(priceLists)
      .values({ code: p.code, name: p.name, currency: p.currency, includesVat: p.includesVat })
      .onConflictDoUpdate({ target: priceLists.code, set: { name: p.name, currency: p.currency, includesVat: p.includesVat } });
    const [row] = await db.select({ id: priceLists.id }).from(priceLists).where(eq(priceLists.code, p.code)).limit(1);
    if (row) priceListIdByCode.set(p.code, row.id);
  }
  summary.add('price_lists', priceListIdByCode.size);

  const setDefault = async (channelCode: string, priceListCode: string) => {
    const channelId = channelIdByCode.get(channelCode);
    const priceListId = priceListIdByCode.get(priceListCode);
    if (channelId && priceListId) await db.update(salesChannels).set({ defaultPriceListId: priceListId }).where(eq(salesChannels.id, channelId));
  };
  await setDefault('TRENDYOL', 'PERAKENDE');
  await setDefault('HEPSIBURADA', 'PERAKENDE');
  await setDefault('SITE', 'PERAKENDE');
  await setDefault('MIGROS', 'PERAKENDE');
  await setDefault('TOPTAN', 'TOPTAN');
  await setDefault('IHRACAT', 'IHRACAT');

  /* Aile bazlı fiyatlar — Excel yalnızca aile düzeyinde temsili fiyat verir (KDV dahil pazaryeri / toptan).
     Bazlar ailesinde ambalaj adedi (packQty) fiyatı doğrudan çarpar (2'li/3'lü/6'lı); diğer ailelerde
     her SKU zaten kendi satış birimidir (ör. 10 saşelik kutu tek fiyat), packQty fiyatı etkilemez. */
  type FamilyPrice = { category2: string; perakende: number; toptan: number; ihracatEur: number; scalesByPackQty: boolean };
  const FAMILY_PRICES = (await readDebugFixture<{ familyPrices: FamilyPrice[] }>('masterdata')).familyPrices;
  const SET_PRICES = (await readDebugFixture<{ setPrices: Record<string, number> }>('masterdata')).setPrices;

  const finished = await db.select().from(products).where(eq(products.type, 'finished'));
  let itemCount = 0;
  for (const p of finished) {
    if (p.status !== 'active') continue;
    if (p.sku.startsWith('170')) continue; // promosyon: ana fiyat listesinde değil
    const fam = FAMILY_PRICES.find((f) => f.category2 === p.category2);
    const setPrice = SET_PRICES[p.sku];
    if (!fam && setPrice === undefined) continue;

    const scale = fam?.scalesByPackQty ? p.packQty : 1;
    const perakende = setPrice ?? (fam ? fam.perakende * scale : undefined);
    const toptan = setPrice === undefined && fam ? fam.toptan * scale : undefined;
    const ihracatEur = setPrice === undefined && fam ? fam.ihracatEur * scale : undefined;

    // price_list_items'ta (priceListId, productId) üzerinde unique constraint yok (yalnızca index) —
    // onConflictDoUpdate kullanılamaz (Postgres hata verir ve transaction'ı iptal eder); önce oku, sonra yaz.
    const upsertItem = async (priceListCode: string, price: number | undefined) => {
      if (price === undefined) return;
      const priceListId = priceListIdByCode.get(priceListCode);
      if (!priceListId) return;
      const [existing] = await db
        .select({ id: priceListItems.id })
        .from(priceListItems)
        .where(and(eq(priceListItems.priceListId, priceListId), eq(priceListItems.productId, p.id)))
        .limit(1);
      if (existing) await db.update(priceListItems).set({ price: price.toFixed(4) }).where(eq(priceListItems.id, existing.id));
      else await db.insert(priceListItems).values({ priceListId, productId: p.id, minQty: '0', price: price.toFixed(4) });
      itemCount++;
    };
    await upsertItem('PERAKENDE', perakende);
    await upsertItem('TOPTAN', toptan);
    await upsertItem('IHRACAT', ihracatEur);
  }
  summary.add('price_list_items', itemCount);

  return { channelIdByCode };
}

/* ==================================================================== */
/* 5) Cariler (tedarikçi + müşteri + banka)                             */
/* ==================================================================== */

type SupplierDef = { code: string; name: string; skus: string[]; leadTimeDays: number; priceByKgOrAdet: Record<string, number> };

const SUPPLIERS = (await readDebugFixture<{ suppliers: SupplierDef[] }>('masterdata')).suppliers;

type CustomerDef = { code: string; name: string; channelCode: string; termKind: 'cash' | 'days' | 'marketplace_cycle'; termDays: number; country?: string; currency?: string; priceListCode?: string };

const CUSTOMERS = (await readDebugFixture<{ customers: CustomerDef[] }>('masterdata')).customers;

async function seedPartners(db: DbOrTx, summary: SeedSummary, channelIdByCode: Map<string, string>): Promise<void> {
  log('masterdata', 'tedarikçiler...');
  const skuToProductId = new Map((await db.select({ id: products.id, sku: products.sku }).from(products)).map((p) => [p.sku, p.id]));
  const priceListIdByCode = new Map((await db.select({ id: priceLists.id, code: priceLists.code }).from(priceLists)).map((p) => [p.code, p.id]));

  let supplierProductCount = 0;
  for (const s of SUPPLIERS) {
    await db
      .insert(partners)
      .values({ code: s.code, name: s.name, kind: 'supplier', country: 'TR', currency: 'TRY', paymentTermKind: 'days', paymentTermDays: 30, supplierLeadTimeDays: s.leadTimeDays, isPurchaseWhitelisted: true })
      .onConflictDoUpdate({ target: partners.code, set: { name: s.name, supplierLeadTimeDays: s.leadTimeDays } });
    const [row] = await db.select({ id: partners.id }).from(partners).where(eq(partners.code, s.code)).limit(1);
    if (!row) continue;
    for (const sku of s.skus) {
      const productId = skuToProductId.get(sku);
      const price = s.priceByKgOrAdet[sku];
      if (!productId || price === undefined) continue;
      await db
        .insert(supplierProducts)
        .values({ partnerId: row.id, productId, price: price.toFixed(4), currency: 'TRY', leadTimeDays: s.leadTimeDays, isPreferred: true })
        .onConflictDoUpdate({ target: [supplierProducts.partnerId, supplierProducts.productId], set: { price: price.toFixed(4), leadTimeDays: s.leadTimeDays } });
      supplierProductCount++;
    }
  }
  summary.add('partners (tedarikçi)', SUPPLIERS.length);
  summary.add('supplier_products', supplierProductCount);

  log('masterdata', 'müşteriler...');
  for (const c of CUSTOMERS) {
    const channelId = channelIdByCode.get(c.channelCode) ?? null;
    const priceListId = c.priceListCode ? (priceListIdByCode.get(c.priceListCode) ?? null) : null;
    await db
      .insert(partners)
      .values({
        code: c.code,
        name: c.name,
        kind: 'customer',
        country: c.country ?? 'TR',
        currency: c.currency ?? 'TRY',
        paymentTermKind: c.termKind,
        paymentTermDays: c.termDays,
        defaultChannelId: channelId,
        priceListId,
      })
      .onConflictDoUpdate({ target: partners.code, set: { name: c.name, paymentTermKind: c.termKind, paymentTermDays: c.termDays, defaultChannelId: channelId, priceListId } });
  }
  summary.add('partners (müşteri)', CUSTOMERS.length);

  log('masterdata', 'banka carileri...');
  const BANKS = [
    { code: 'BNK-000001', name: 'Demo Banka A Demo Şube A' },
    { code: 'BNK-000002', name: 'Demo Banka B Demo Şube B' },
  ];
  for (const b of BANKS) {
    await db.insert(partners).values({ code: b.code, name: b.name, kind: 'bank', country: 'TR', currency: 'TRY' }).onConflictDoUpdate({ target: partners.code, set: { name: b.name } });
  }
  summary.add('partners (banka)', BANKS.length);
}

/* ==================================================================== */
/* 6) Reçeteler (BOM) — seed/uretim-bom.ts                              */
/* ==================================================================== */
// Debug reçeteleri `seed/uretim-bom.ts` adımında oluşturulur.
// (çok seviyeli: mamul → yarı mamul baz + ambalaj; yarı mamul → hammaddeler).

/* ==================================================================== */
/* Orkestrasyon                                                         */
/* ==================================================================== */

export async function seedMasterdata(db: DbOrTx, summary: SeedSummary): Promise<void> {
  await seedAnaVeriImport(db, summary);
  await seedNewIngredients(db, summary);
  await seedWarehousesAndLocations(db, summary);
  const { channelIdByCode } = await seedChannelsAndPriceLists(db, summary);
  await seedPartners(db, summary, channelIdByCode);
}
