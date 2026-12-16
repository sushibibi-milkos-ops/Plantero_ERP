import { eq } from 'drizzle-orm';
import type { DbOrTx } from '../client.js';
import {
  opportunityStages, opportunities, salesChannels, partners, products, warehouses, salesOrders,
  customerPrices, deliveries, priceLists, exchangeRates, bankAccounts,
} from '../schema/index.js';
import {
  D, SYSTEM_ACTOR, writeAudit,
  createSalesDoc, updateLines, sendQuotation, acceptQuotation, convertQuotationToOrder, confirmOrder,
  type SalesLineInput,
  createInvoiceFromDelivery,
  ingestChannelOrders, type ChannelOrderInput,
  createOpportunity, moveOpportunity, addActivity, convertToQuotation,
  reserveFefo, confirmPick, shipDelivery,
  createChannelSettlement, markChannelSettlementPaid,
} from '@plantero/core';
import { readDebugFixture, log, type SeedSummary } from './_helpers.js';

/**
 * Satış & CRM modülü seed'i — docs/modules/satis.md §Seed.
 * Tüm belge akışları `@plantero/core` servisleri üzerinden üretilir (createSalesDoc/confirmOrder/
 * shipDelivery/createInvoiceFromDelivery/ingestChannelOrders/createOpportunity vb.) — elle insert yok.
 *
 * ÖNEMLİ tarih kısıtı: `accounting.ts` Ocak–Temmuz 2026 dönemlerini kapalı açar (bkz. `stock.ts` seed
 * notu); tüm değerli hareketler (fatura tarihleri dahil) 2026-08-01 .. bugün aralığındadır.
 *
 * ÖNEMLİ varsayım: "Doğrudan Hammadde Satışı" kanalı için satılabilir bir hammadde SKU'su Excel/ana
 * veri seed'inde yok (tüm hammaddeler `is_sellable=false`) — bu seed, Spirulina (306700072) SKU'sunu
 * `is_sellable=true` + `list_price=950` olarak işaretler (yalnızca veri, şema/masterdata dosyası
 * değiştirilmedi) ve Hammadde kanalı siparişinde kullanır. Raporda not düşülmüştür.
 *
 * ÖNEMLİ varsayım: "Kendi Sitemiz" (SITE) kanalı için ana veri seed'inde tek bir müşteri carisi yok
 * (bireysel son tüketiciler modellenmiyor); bu seed C-000009 "Site Perakende Müşterisi" carisini
 * (kind=customer, defaultChannelId=SITE, priceListId=PERAKENDE) oluşturur.
 */

const TODAY = new Date().toISOString().slice(0, 10);

/**
 * Kanal rengi — modül sözleşmesi (docs/modules/satis.md §Ekranlar) "kanal rozeti (renkli)" ister,
 * ama `sales_channels.color` (masterdata şemasında var, satırı `masterdata.ts` seed'i oluşturuyor)
 * hiçbir yerde doldurulmuyordu: her kanal `null` → ekrandaki nokta her satırda aynı gri renge
 * düşüyor, sıfır bilgi taşıyordu (Tur 3 P2 bulgusu). Masterdata seed'i (başka modülün dosyası)
 * değiştirilmeden, yalnızca bu modülün seed'inde var olan satırların `color` alanı güncellenir —
 * `is_sellable` bayrağı için yukarıdaki "ÖNEMLİ varsayım" ile aynı desen (veri, şema/masterdata
 * dosyası değil). Idempotent (UPDATE, satır sayısını değiştirmez) — `existing` erken çıkışından
 * ÖNCE çağrılır ki tekrar `db:seed` çalıştırıldığında da (yeni sipariş/fırsat üretilmese bile) renk
 * güncel kalsın.
 */
const CHANNEL_COLORS: Record<string, string> = {
  TRENDYOL: '#f97316',
  HEPSIBURADA: '#eab308',
  SITE: '#22c55e',
  TOPTAN: '#64748b',
  MIGROS: '#db2777',
  IHRACAT: '#0ea5e9',
  HAMMADDE: '#78716c',
};

async function seedChannelColors(tx: DbOrTx): Promise<void> {
  for (const [code, color] of Object.entries(CHANNEL_COLORS)) {
    await tx.update(salesChannels).set({ color }).where(eq(salesChannels.code, code));
  }
}

async function auditCreate(tx: DbOrTx, tableName: string, recordId: string, summary: string): Promise<void> {
  await writeAudit(tx, { action: 'create', tableName, recordId, summary }, SYSTEM_ACTOR);
}

async function channelByCode(tx: DbOrTx, code: string) {
  const [row] = await tx.select().from(salesChannels).where(eq(salesChannels.code, code)).limit(1);
  if (!row) throw new Error(`seed:sales — kanal bulunamadı: ${code}`);
  return row;
}
async function customerByCode(tx: DbOrTx, code: string) {
  const [row] = await tx.select().from(partners).where(eq(partners.code, code)).limit(1);
  if (!row) throw new Error(`seed:sales — cari bulunamadı: ${code}`);
  return row;
}
async function productBySku(tx: DbOrTx, sku: string) {
  const [row] = await tx.select().from(products).where(eq(products.sku, sku)).limit(1);
  if (!row) throw new Error(`seed:sales — ürün bulunamadı (SKU): ${sku}`);
  return row;
}
async function warehouseByCode(tx: DbOrTx, code: string) {
  const [row] = await tx.select().from(warehouses).where(eq(warehouses.code, code)).limit(1);
  if (!row) throw new Error(`seed:sales — depo bulunamadı: ${code}`);
  return row;
}

/* ==================================================================== */
/* 0) Ön koşullar: SITE carisi + Hammadde satılabilir SKU                */
/* ==================================================================== */

async function ensureSitePartner(tx: DbOrTx): Promise<void> {
  const site = await channelByCode(tx, 'SITE');
  const perakende = await tx.select({ id: priceLists.id }).from(priceLists).where(eq(priceLists.code, 'PERAKENDE')).limit(1);
  await tx
    .insert(partners)
    .values({
      code: 'C-000009', name: 'Site Perakende Müşterisi', kind: 'customer', country: 'TR', currency: 'TRY',
      paymentTermKind: 'cash', paymentTermDays: 0, defaultChannelId: site.id, priceListId: perakende[0]?.id ?? null,
      note: 'Seed: plantero.example üzerinden gelen bireysel siparişlerin toplandığı temsili cari (gerçek Excel/Ana Veri kaynağında ayrı bir SITE carisi yok).',
    })
    .onConflictDoUpdate({ target: partners.code, set: { name: 'Site Perakende Müşterisi', defaultChannelId: site.id } });
}

async function ensureHammaddeSku(tx: DbOrTx): Promise<void> {
  await tx.update(products).set({ isSellable: true, listPrice: '950.0000' }).where(eq(products.sku, '306700072'));
}

/* ==================================================================== */
/* 1) Fırsat aşamaları                                                   */
/* ==================================================================== */

const STAGES: Array<{ code: string; name: string; probability: number; sortOrder: number; isWon?: boolean; isLost?: boolean }> = [
  { code: 'lead', name: 'Aday', probability: 10, sortOrder: 1 },
  { code: 'qualified', name: 'Nitelikli', probability: 30, sortOrder: 2 },
  { code: 'proposal', name: 'Teklif Aşaması', probability: 50, sortOrder: 3 },
  { code: 'negotiation', name: 'Müzakere', probability: 75, sortOrder: 4 },
  { code: 'won', name: 'Kazanıldı', probability: 100, sortOrder: 5, isWon: true },
  { code: 'lost', name: 'Kaybedildi', probability: 0, sortOrder: 6, isLost: true },
];

async function seedStages(tx: DbOrTx, summary: SeedSummary): Promise<Map<string, string>> {
  const idByCode = new Map<string, string>();
  for (const s of STAGES) {
    await tx.insert(opportunityStages).values(s).onConflictDoNothing({ target: opportunityStages.code });
    const [row] = await tx.select({ id: opportunityStages.id }).from(opportunityStages).where(eq(opportunityStages.code, s.code)).limit(1);
    if (row) idByCode.set(s.code, row.id);
  }
  summary.add('opportunity_stages', idByCode.size);
  return idByCode;
}

/* ==================================================================== */
/* 2) Fırsatlar (12) — 3 kazanılmış → teklif → sipariş                   */
/* ==================================================================== */

type OppDef = {
  title: string; stageCode: string; partnerCode?: string; channelCode?: string; amount: number;
  nextActivityDate?: string | null; source?: string;
};

const OPEN_OPPS = (await readDebugFixture<{ openOpps: OppDef[] }>('sales')).openOpps;

/** Kazanılan → teklife → siparişe dönüştürülecek 3 fırsat */
const WON_OPPS = (await readDebugFixture<{ wonOpps: Array<OppDef & { orderChannelCode: string; orderCustomerCode: string; orderDate: string; lines: Array<{ sku: string; qty: number }>; bucket: Bucket }> }>('sales')).wonOpps;

async function seedOpportunities(tx: DbOrTx, summary: SeedSummary, stageIdByCode: Map<string, string>): Promise<void> {
  let count = 0;
  for (const o of OPEN_OPPS) {
    const partnerId = o.partnerCode ? (await customerByCode(tx, o.partnerCode)).id : null;
    const channelId = o.channelCode ? (await channelByCode(tx, o.channelCode)).id : null;
    const opp = await createOpportunity(tx, {
      title: o.title, partnerId, channelId, stageId: stageIdByCode.get(o.stageCode) ?? null, expectedAmount: D(o.amount),
      currency: 'TRY', nextActivityDate: o.nextActivityDate, source: o.source ?? null,
    }, SYSTEM_ACTOR);
    if (o.stageCode === 'lost') await addActivity(tx, { opportunityId: opp.id, kind: 'note', body: 'Fiyat rekabeti nedeniyle görüşme sonlandırıldı.' }, SYSTEM_ACTOR);
    count += 1;
  }

  for (const o of WON_OPPS) {
    const partnerId = o.partnerCode ? (await customerByCode(tx, o.partnerCode)).id : null;
    const channelId = o.channelCode ? (await channelByCode(tx, o.channelCode)).id : null;
    const opp = await createOpportunity(tx, {
      title: o.title, partnerId, channelId, stageId: stageIdByCode.get(o.stageCode), expectedAmount: D(o.amount), currency: 'TRY', source: 'referral',
    }, SYSTEM_ACTOR);
    await addActivity(tx, { opportunityId: opp.id, kind: 'call', body: 'İlk görüşme yapıldı, ihtiyaç netleştirildi.' }, SYSTEM_ACTOR);
    await addActivity(tx, { opportunityId: opp.id, kind: 'meeting', body: 'Yerinde toplantı — fiyat ve miktar mutabık kalındı.' }, SYSTEM_ACTOR);
    const won = await moveOpportunity(tx, { id: opp.id, stageId: stageIdByCode.get('won')! }, SYSTEM_ACTOR);

    const orderCustomer = await customerByCode(tx, o.orderCustomerCode);
    const orderChannel = await channelByCode(tx, o.orderChannelCode);
    if (won.partnerId !== orderCustomer.id) {
      // Bazı fırsatlarda (ör. SITE) fırsat açılışında cari yok; teklif dönüşümü için önce ata.
      await tx.update(opportunities).set({ partnerId: orderCustomer.id, channelId: orderChannel.id }).where(eq(opportunities.id, opp.id));
    }
    const converted = await convertToQuotation(tx, opp.id, SYSTEM_ACTOR);
    await auditCreate(tx, 'sales_orders', converted.quotationId!, `Teklif ${converted.quotationDocNo} fırsat ${opp.docNo} üzerinden oluşturuldu`);

    const lines: SalesLineInput[] = [];
    for (const l of o.lines) lines.push({ productId: (await productBySku(tx, l.sku)).id, qty: D(l.qty) });
    await updateLines(tx, converted.quotationId!, lines, SYSTEM_ACTOR);
    await sendQuotation(tx, converted.quotationId!, SYSTEM_ACTOR);
    await acceptQuotation(tx, converted.quotationId!, SYSTEM_ACTOR);
    const { order } = await convertQuotationToOrder(tx, converted.quotationId!, SYSTEM_ACTOR);
    await auditCreate(tx, 'sales_orders', order.id, `${order.docNo} teklif ${converted.quotationDocNo} üzerinden oluşturuldu`);
    await tx.update(salesOrders).set({ orderDate: o.orderDate, dueDate: o.orderDate }).where(eq(salesOrders.id, order.id));
    await fulfillOrder(tx, order.id, o.bucket);

    count += 1;
  }
  summary.add('opportunities', count);
}

/* ==================================================================== */
/* 3) Standalone teklif (4.'sü — fırsat kaynaklı değil)                  */
/* ==================================================================== */

async function seedStandaloneQuotation(tx: DbOrTx, summary: SeedSummary): Promise<void> {
  const customer = await customerByCode(tx, 'C-000006');
  const channel = await channelByCode(tx, 'TOPTAN');
  const warehouse = await warehouseByCode(tx, 'DEMO-FAB');
  const lines: SalesLineInput[] = [
    { productId: (await productBySku(tx, '120700016')).id, qty: D(20) },
    { productId: (await productBySku(tx, '150700026')).id, qty: D(15) },
  ];
  const { order: quotation } = await createSalesDoc(tx, {
    docType: 'quotation', partnerId: customer.id, channelId: channel.id, warehouseId: warehouse.id,
    orderDate: '2026-08-24', validUntil: '2026-09-24', origin: 'manual', lines,
  }, SYSTEM_ACTOR);
  await auditCreate(tx, 'sales_orders', quotation.id, `Teklif ${quotation.docNo} oluşturuldu`);
  await sendQuotation(tx, quotation.id, SYSTEM_ACTOR);
  summary.add('quotations (bağımsız)', 1);
}

/* ==================================================================== */
/* 4) Manuel siparişler (24 — 30 - 3 fırsat kaynaklı - 3 sync)           */
/* ==================================================================== */

type Bucket = 'draft' | 'confirmed' | 'shipped' | 'invoiced';

type OrderSpec = {
  channelCode: string; customerCode: string; orderDate: string; bucket: Bucket;
  lines: Array<{ sku: string; qty: number }>;
};

const MANUAL_ORDERS = (await readDebugFixture<{ manualOrders: OrderSpec[] }>('sales')).manualOrders;

/** Onaylanmış siparişi rezerve eder, toplar ve sevk eder (FEFO); gerekirse faturalar. */
async function fulfillOrder(tx: DbOrTx, orderId: string, bucket: Bucket): Promise<void> {
  if (bucket === 'draft') return;
  const { delivery } = await confirmOrder(tx, orderId, SYSTEM_ACTOR);
  await auditCreate(tx, 'deliveries', delivery.id, `İrsaliye taslağı ${delivery.docNo} sipariş onayından oluştu`);

  // 'confirmed' hedefinde de FEFO ile rezerve edilir (I6: lot takipli üründe her delivery_lines.lot_id
  // dolu olmalı) — sipariş durumu yine 'confirmed' kalır, yalnızca depo tarafında rezervasyon yapılmış olur
  // (gerçek SAP B1 akışında onay anında otomatik rezervasyon tipiktir).
  const reserved = await reserveFefo(tx, delivery.id, SYSTEM_ACTOR);
  if (bucket === 'confirmed') return;

  for (const line of reserved.lines) {
    await confirmPick(tx, { deliveryId: delivery.id, lineId: line.id, scannedLotId: line.lotId }, SYSTEM_ACTOR);
  }
  await shipDelivery(tx, delivery.id, SYSTEM_ACTOR);
  if (bucket === 'shipped') return;

  const [order] = await tx.select({ orderDate: salesOrders.orderDate }).from(salesOrders).where(eq(salesOrders.id, orderId)).limit(1);
  const { invoice } = await createInvoiceFromDelivery(tx, delivery.id, SYSTEM_ACTOR, { invoiceDate: order?.orderDate });
  await auditCreate(tx, 'invoices', invoice.id, `Fatura ${invoice.docNo} kaydedildi (${invoice.grandTotal} ${invoice.currency})`);
}

async function seedManualOrders(tx: DbOrTx, summary: SeedSummary): Promise<void> {
  // Müşteri özel fiyat: Yeşil Sofra (C-000004), Badem Sütü Konsantresi (mamul) için toptan fiyatın altında — resolvePrice
  // önceliğini (müşteri özel > liste) ekranda göstermek için.
  const yesilSofra = await customerByCode(tx, 'C-000004');
  const bademKonsantre = await productBySku(tx, '110700001');
  await tx
    .insert(customerPrices)
    .values({ partnerId: yesilSofra.id, productId: bademKonsantre.id, minQty: '0', price: '210.0000', currency: 'TRY' })
    .onConflictDoNothing();

  const warehouse = await warehouseByCode(tx, 'DEMO-FAB');
  let count = 0;
  for (const spec of MANUAL_ORDERS) {
    const channel = await channelByCode(tx, spec.channelCode);
    const customer = await customerByCode(tx, spec.customerCode);
    const lines: SalesLineInput[] = [];
    for (const l of spec.lines) lines.push({ productId: (await productBySku(tx, l.sku)).id, qty: D(l.qty) });

    const { order } = await createSalesDoc(tx, {
      docType: 'order', partnerId: customer.id, channelId: channel.id, warehouseId: warehouse.id,
      orderDate: spec.orderDate, origin: 'manual', lines,
    }, SYSTEM_ACTOR);
    await auditCreate(tx, 'sales_orders', order.id, `Sipariş ${order.docNo} oluşturuldu (${spec.channelCode})`);
    await fulfillOrder(tx, order.id, spec.bucket);
    count += 1;
  }
  summary.add('sales_orders (manuel)', count);
}

/* ==================================================================== */
/* 5) Pazaryeri senkron simülasyonu (channel_orders → 6 sipariş)         */
/* ==================================================================== */

type SyncOrderSpec = { channelCode: 'TRENDYOL' | 'HEPSIBURADA'; externalId: string; orderedAt: string; barcodeSku: string; qty: number; unitPrice: number; bucket: 'invoiced' | 'shipped' };

const SYNC_ORDERS = (await readDebugFixture<{ syncOrders: SyncOrderSpec[] }>('sales')).syncOrders;

async function seedChannelSync(tx: DbOrTx, summary: SeedSummary): Promise<void> {
  const byChannel = new Map<string, SyncOrderSpec[]>();
  for (const s of SYNC_ORDERS) {
    if (!byChannel.has(s.channelCode)) byChannel.set(s.channelCode, []);
    byChannel.get(s.channelCode)!.push(s);
  }

  let total = 0;
  for (const [channelCode, specs] of byChannel) {
    const channel = await channelByCode(tx, channelCode);
    const orders: ChannelOrderInput[] = [];
    for (const s of specs) {
      const product = await productBySku(tx, s.barcodeSku);
      const gross = s.qty * s.unitPrice;
      const commissionPct = Number(channel.commissionPct);
      const commission = Math.round(gross * (commissionPct / 100) * 100) / 100;
      const shipping = Number(channel.shippingDeductionPerOrder);
      orders.push({
        externalId: s.externalId, orderedAt: s.orderedAt, externalStatus: 'Delivered',
        customerName: 'Pazaryeri Müşterisi', grossAmount: gross.toFixed(4), commissionAmount: commission.toFixed(4),
        shippingAmount: shipping.toFixed(4), netAmount: (gross - commission - shipping).toFixed(4), currency: 'TRY',
        lines: [{ barcode: product.barcode!, sku: product.sku, productName: product.name, qty: String(s.qty), unitPrice: s.unitPrice.toFixed(4) }],
        raw: { sandbox: true, seed: true },
      });
    }
    const result = await ingestChannelOrders(tx, channel.id, orders, SYSTEM_ACTOR);
    for (const created of result.createdOrders) {
      await auditCreate(tx, 'sales_orders', created.salesOrderId, `${created.salesOrderDocNo} pazaryeri senkronundan oluşturuldu (${channelCode})`);
      await auditCreate(tx, 'deliveries', created.deliveryId, `İrsaliye taslağı ${created.deliveryDocNo} sipariş ${created.salesOrderDocNo} onayından oluştu`);
    }
    total += result.converted;

    // Sync sonrası: hepsi 'invoiced' hedefindeyse rezerve→topla→sevk→fatura ile tamamla
    const orderIds = result.createdOrders.map((c) => c.salesOrderId);
    for (const orderId of orderIds) {
      const [order] = await tx.select().from(salesOrders).where(eq(salesOrders.id, orderId)).limit(1);
      if (!order) continue;
      const [deliveryRow] = await tx.select({ id: deliveries.id }).from(deliveries).where(eq(deliveries.salesOrderId, order.id)).limit(1);
      const deliveryId = deliveryRow?.id;
      if (!deliveryId) continue;
      const reserved = await reserveFefo(tx, deliveryId, SYSTEM_ACTOR);
      for (const line of reserved.lines) await confirmPick(tx, { deliveryId, lineId: line.id, scannedLotId: line.lotId }, SYSTEM_ACTOR);
      await shipDelivery(tx, deliveryId, SYSTEM_ACTOR);
      const { invoice } = await createInvoiceFromDelivery(tx, deliveryId, SYSTEM_ACTOR, { invoiceDate: order.orderDate });
      await auditCreate(tx, 'invoices', invoice.id, `Fatura ${invoice.docNo} kaydedildi (${invoice.grandTotal} ${invoice.currency})`);
    }
  }
  summary.add('sales_orders (pazaryeri senkronu)', total);
}

/* ==================================================================== */
/* 6) Kanal hakedişleri (channel_settlements)                           */
/* ==================================================================== */

/**
 * Tur 11 P0 düzeltmesi: tutarlar artık `computeSettlementTotals` ile bu seed'in kendi ürettiği GERÇEK
 * `sales_orders` toplamlarından hesaplanır (önceden sabit demo rakamlarıydı — 5 kata varan sapma).
 * Trendyol dönemi kapanmış ve `markChannelSettlementPaid` ile GERÇEKTEN ödenmiş sayılır: bu, önce
 * `finance/bankReconciliation.ts::importStatement` ile gerçek bir banka hareketi açar, sonra
 * `finance/payments.ts::recordPayment` ile kanalın bağlı carisine (C-000001) tahsilat işler ve o banka
 * hareketiyle eşleştirir — `channel_settlements.bank_transaction_id` artık her zaman dolu ve `paid_at`
 * her zaman bugünden (`businessDate(new Date())`) ileri olamaz (servis bunu reddeder). Hepsiburada
 * dönemi kasıtlı olarak `open` bırakılır — ekranların "beklenen hakediş" dalını da egzersiz eder.
 */
async function seedSettlements(tx: DbOrTx, summary: SeedSummary): Promise<void> {
  const trendyol = await channelByCode(tx, 'TRENDYOL');
  const hepsiburada = await channelByCode(tx, 'HEPSIBURADA');
  const [vkfTl] = await tx.select().from(bankAccounts).where(eq(bankAccounts.code, 'DEMO-A-TRY')).limit(1);
  if (!vkfTl) throw new Error('seed:sales — banka hesabı bulunamadı: DEMO-A-TRY (accounting adımı sales\'ten önce çalışmalı)');

  // Trendyol: yalnızca pazaryeri senkronundan gelen 3 sipariş (TY-SEED-001..003, 2026-08-15..08-22) —
  // `markChannelSettlementPaid` net tutarı carinin AÇIK FATURALARINA tam allocate eder (I9); daha geniş
  // bir dönem (ör. ayın tamamı) manuel Trendyol siparişlerinin faturalarını da kapsardı ve bunlardan
  // bir kısmı `finance-payments.ts` seed adımının (sales'ten SONRA çalışır, bu modülün dosyası değil,
  // değiştirilmedi) sabit INV-2026-000002..000005 tahsilat listesiyle çakışıp o adımı residual=0 bir
  // faturayı tekrar tahsil etmeye çalıştığı için patlatırdı. Dar dönem bu çakışmayı yapısal olarak önler.
  const paidSettlement = await createChannelSettlement(tx, {
    channelId: trendyol.id, periodStart: '2026-08-15', periodEnd: '2026-08-22', expectedPayoutDate: '2026-09-12',
  }, SYSTEM_ACTOR);
  await auditCreate(tx, 'channel_settlements', paidSettlement.id, `Hakediş açıldı: Trendyol ${paidSettlement.periodStart}–${paidSettlement.periodEnd} (net ${paidSettlement.netPayout} TL)`);
  if (D(paidSettlement.netPayout).gt(0)) {
    const paidResult = await markChannelSettlementPaid(tx, paidSettlement.id, { paymentDate: '2026-09-02', bankAccountId: vkfTl.id }, SYSTEM_ACTOR);
    await auditCreate(tx, 'channel_settlements', paidSettlement.id, `Hakediş ödendi: ${paidResult.paymentDocNo} ile tahsil edildi, banka hareketi ${paidResult.bankTransactionId}`);
    await auditCreate(tx, 'payments', paidResult.paymentId, `Tahsilat ${paidResult.paymentDocNo} kanal hakedişinden (${paidSettlement.id}) oluştu`);
  }

  // Hepsiburada: ikinci yarı — henüz vadesi gelmemiş, `open` kalır (settlement_days=21 → beklenen 09-21).
  const openSettlement = await createChannelSettlement(tx, {
    channelId: hepsiburada.id, periodStart: '2026-08-16', periodEnd: '2026-08-31', expectedPayoutDate: '2026-09-21',
  }, SYSTEM_ACTOR);
  await auditCreate(tx, 'channel_settlements', openSettlement.id, `Hakediş açıldı: Hepsiburada ${openSettlement.periodStart}–${openSettlement.periodEnd} (net ${openSettlement.netPayout} TL, beklemede)`);

  summary.add('channel_settlements', 2);
}

/* ==================================================================== */
/* 7) Döviz kuru (EUR — ihracat siparişi/faturası için)                  */
/* ==================================================================== */

async function seedExchangeRates(tx: DbOrTx, summary: SeedSummary): Promise<void> {
  const DATES = ['2026-08-01', '2026-08-08', '2026-08-15', '2026-08-22', '2026-08-29', '2026-09-01', TODAY];
  let count = 0;
  for (const d of Array.from(new Set(DATES))) {
    await tx.insert(exchangeRates).values({ currency: 'EUR', rateDate: d, buying: '37.200000', selling: '37.400000', source: 'TCMB' }).onConflictDoNothing({ target: [exchangeRates.currency, exchangeRates.rateDate] });
    count += 1;
  }
  summary.add('exchange_rates (EUR)', count);
}

/* ==================================================================== */
/* main                                                                  */
/* ==================================================================== */

export async function seedSales(tx: DbOrTx, summary: SeedSummary): Promise<void> {
  await seedChannelColors(tx);

  const [existing] = await tx.select({ id: opportunities.id }).from(opportunities).limit(1);
  if (existing) {
    log('sales', 'zaten dolu, atlanıyor (idempotent)');
    return;
  }

  log('sales', 'kurulum: SITE carisi + hammadde satılabilir SKU...');
  await ensureSitePartner(tx);
  await ensureHammaddeSku(tx);
  await seedExchangeRates(tx, summary);

  log('sales', 'fırsat aşamaları...');
  const stageIdByCode = await seedStages(tx, summary);

  log('sales', 'fırsatlar (12) + kazanılan 3\'ün teklif→sipariş dönüşümü...');
  await seedOpportunities(tx, summary, stageIdByCode);

  log('sales', 'bağımsız teklif...');
  await seedStandaloneQuotation(tx, summary);

  log('sales', 'manuel siparişler...');
  await seedManualOrders(tx, summary);

  log('sales', 'pazaryeri senkron simülasyonu...');
  await seedChannelSync(tx, summary);

  log('sales', 'kanal hakedişleri...');
  await seedSettlements(tx, summary);
}
