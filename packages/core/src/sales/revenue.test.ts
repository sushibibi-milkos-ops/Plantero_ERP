import { describe, it, expect } from 'vitest';
import { eq } from 'drizzle-orm';
import { exchangeRates, invoiceLines, invoices, journals, salesChannels, type Tx } from '@plantero/db';
import { linkDocuments } from '../documents/chain.js';
import { getChannelRevenue, getDailyChannelRevenue, sumRevenue, type RevenueMeasures } from './channels.js';
import { createSalesDoc, confirmOrder, cancelOrder } from './orders.js';
import { createInvoiceFromOrder } from './invoicing.js';
import { createCreditNote, cancelInvoice } from '../accounting/invoices.js';
import { getChannelSalesToday, getSalesCards } from '../cockpit/kpis.js';
import { getMonthToDate } from '../finance/cashflow.js';
import { D } from '../money.js';
import { withRollback, seedBase, ctx, d, today, type Base } from '../__tests__/helpers.js';

// Siparişler yerel verinin olamayacağı uzak tarihlere yazılır; fatura ve iade bugünün tarihiyle kesilir
// (açık mali dönem) — böylece "iade, sipariş tarihine yazılır" kuralı da sınanır.

/** %10 komisyon + sipariş başı 45 kargo: 1.000 TL'lik siparişin kesintilerden sonrası 855 TL */
async function setup(tx: Tx) {
  const b = await seedBase(tx);
  await tx.insert(journals).values({ code: 'SAT', name: 'Satış Yevmiyesi', kind: 'sales' }).onConflictDoNothing({ target: journals.code });
  const [channel] = await tx.insert(salesChannels)
    .values({ code: `REV-${b.s}`, name: `Ciro ${b.s}`, kind: 'wholesale', commissionPct: '10', shippingDeductionPerOrder: '45' })
    .returning();
  return { b, channelId: channel!.id };
}

type Opts = { qtys?: number[]; unitPrice?: number; currency?: string; status?: 'draft' | 'confirmed' | 'cancelled' };

async function makeOrder(tx: Tx, b: Base, channelId: string, orderDate: string, opts: Opts = {}) {
  const { order, lines } = await createSalesDoc(tx, {
    docType: 'order', partnerId: b.customer.id, channelId, warehouseId: b.wh.id, orderDate, currency: opts.currency ?? 'TRY',
    lines: (opts.qtys ?? [10]).map((qty) => ({ productId: b.finished.id, qty: d(qty), unitPrice: d(opts.unitPrice ?? 100) })),
  }, ctx);
  const status = opts.status ?? 'confirmed';
  if (status !== 'draft') await confirmOrder(tx, order.id, ctx);
  if (status === 'cancelled') await cancelOrder(tx, order.id, ctx);
  return { order, lines };
}

async function invoiceAndReturn(tx: Tx, orderId: string, lineIds?: string[]) {
  const { invoice } = await createInvoiceFromOrder(tx, orderId, ctx, { lineIds });
  const { invoice: note } = await createCreditNote(tx, { invoiceId: invoice.id, reason: 'test iadesi' }, ctx);
  return { invoice, note };
}

async function channelTotal(tx: Tx, channelId: string, from: string, to = from) {
  return sumRevenue((await getChannelRevenue(tx, { from, to })).filter((r) => r.channelId === channelId));
}

const plain = (r: RevenueMeasures) => ({
  orderCount: r.orderCount, subtotal: r.subtotal.toFixed(4), returns: r.returns.toFixed(4), netRevenue: r.netRevenue.toFixed(4),
});

describe('sales/revenue — net ciro', () => {
  it('taslak ve iptal siparişler sayılmaz', async () => {
    await withRollback(async (tx) => {
      const { b, channelId } = await setup(tx);
      await makeOrder(tx, b, channelId, '2001-03-10');
      await makeOrder(tx, b, channelId, '2001-03-10', { status: 'draft' });
      await makeOrder(tx, b, channelId, '2001-03-10', { status: 'cancelled' });

      expect(plain(await channelTotal(tx, channelId, '2001-03-10'))).toEqual({ orderCount: 1, subtotal: '1000.0000', returns: '0.0000', netRevenue: '855.0000' });
    });
  });

  it('iade, iade tarihinden değil sipariş tarihindeki cirodan düşer; kesintiler kadar eksiye inebilir', async () => {
    await withRollback(async (tx) => {
      const { b, channelId } = await setup(tx);
      const { order } = await makeOrder(tx, b, channelId, '2001-03-10');
      const before = await channelTotal(tx, channelId, today());
      await invoiceAndReturn(tx, order.id);

      expect(plain(await channelTotal(tx, channelId, '2001-03-10'))).toEqual({ orderCount: 1, subtotal: '1000.0000', returns: '1000.0000', netRevenue: '-145.0000' });
      expect(plain(await channelTotal(tx, channelId, today()))).toEqual(plain(before));
    });
  });

  it('iki faturalı siparişte yalnızca iade edilen fatura düşer, sipariş tutarı çoğalmaz', async () => {
    await withRollback(async (tx) => {
      const { b, channelId } = await setup(tx);
      const { order, lines } = await makeOrder(tx, b, channelId, '2001-03-10', { qtys: [2, 3] });
      await invoiceAndReturn(tx, order.id, [lines[0]!.id]);
      await createInvoiceFromOrder(tx, order.id, ctx, { lineIds: [lines[1]!.id] });

      expect(plain(await channelTotal(tx, channelId, '2001-03-10'))).toEqual({ orderCount: 1, subtotal: '500.0000', returns: '200.0000', netRevenue: '205.0000' });
    });
  });

  it('fatura iptali iade değildir; iptal edilen iade faturası da ciroyu düşürmez', async () => {
    await withRollback(async (tx) => {
      const { b, channelId } = await setup(tx);
      const { order } = await makeOrder(tx, b, channelId, '2001-03-10');
      const untouched = { orderCount: 1, subtotal: '1000.0000', returns: '0.0000', netRevenue: '855.0000' };

      const { invoice } = await createInvoiceFromOrder(tx, order.id, ctx);
      await cancelInvoice(tx, invoice.id, ctx);
      expect(plain(await channelTotal(tx, channelId, '2001-03-10'))).toEqual(untouched);

      const { note } = await invoiceAndReturn(tx, order.id);
      expect((await channelTotal(tx, channelId, '2001-03-10')).returns.toFixed(4)).toBe('1000.0000');
      await cancelInvoice(tx, note.id, ctx);
      expect(plain(await channelTotal(tx, channelId, '2001-03-10'))).toEqual(untouched);
    });
  });

  it('siparişe bağlı olmayan iade faturası net ciroya girmez', async () => {
    await withRollback(async (tx) => {
      const { b, channelId } = await setup(tx);
      const { order } = await makeOrder(tx, b, channelId, '2001-03-10');
      const { invoice } = await createInvoiceFromOrder(tx, order.id, ctx);
      await tx.update(invoiceLines).set({ salesOrderLineId: null }).where(eq(invoiceLines.invoiceId, invoice.id));
      const everything = { from: '1900-01-01', to: '2999-12-31' };
      const before = plain(sumRevenue(await getChannelRevenue(tx, everything)));

      await createCreditNote(tx, { invoiceId: invoice.id, reason: 'siparişsiz iade' }, ctx);

      expect(plain(sumRevenue(await getChannelRevenue(tx, everything)))).toEqual(before);
    });
  });

  it('dövizli siparişin tutarı ve iadesi siparişin kuruyla çevrilir', async () => {
    await withRollback(async (tx) => {
      const { b, channelId } = await setup(tx);
      for (const [rateDate, buying] of [['2001-03-10', '30'], [today(), '40']] as const) {
        await tx.insert(exchangeRates).values({ currency: 'EUR', rateDate, buying, selling: buying })
          .onConflictDoUpdate({ target: [exchangeRates.currency, exchangeRates.rateDate], set: { buying, selling: buying } });
      }
      const { order } = await makeOrder(tx, b, channelId, '2001-03-10', { currency: 'EUR' });
      const { invoice } = await createInvoiceFromOrder(tx, order.id, ctx);
      // `createCreditNote` dövizli satış faturasında dengesiz fiş üretip reddediyor (bu fazın dışında),
      // bu yüzden iade belgesi ve bağı elle kurulur; sınanan yalnızca ciro hesabıdır.
      const [note] = await tx.insert(invoices).values({
        docNo: `IADE-${b.s}`, kind: 'sales_return', status: 'posted', partnerId: b.customer.id, invoiceDate: today(), dueDate: today(), currency: 'EUR',
      }).returning();
      await linkDocuments(tx, { sourceType: 'invoice', sourceId: invoice.id, targetType: 'invoice', targetId: note!.id }, ctx);

      // 1.000 EUR × 30; kesintiler (100 + 45 EUR) × 30 = 4.350 TL
      expect(plain(await channelTotal(tx, channelId, '2001-03-10'))).toEqual({ orderCount: 1, subtotal: '30000.0000', returns: '30000.0000', netRevenue: '-4350.0000' });
    });
  });

  it('günlük kırılımın toplamı dönem toplamına eşittir', async () => {
    await withRollback(async (tx) => {
      const { b, channelId } = await setup(tx);
      await makeOrder(tx, b, channelId, '2001-03-01', { unitPrice: 33.3333 });
      const { order } = await makeOrder(tx, b, channelId, '2001-03-15', { qtys: [3], unitPrice: 19.99 });
      await makeOrder(tx, b, channelId, '2001-03-31', { qtys: [7], unitPrice: 0.0137 });
      await invoiceAndReturn(tx, order.id);

      const daily = (await getDailyChannelRevenue(tx, { from: '2001-03-01', to: '2001-03-31' })).filter((r) => r.channelId === channelId);
      expect(daily.map((r) => r.date)).toEqual(['2001-03-01', '2001-03-15', '2001-03-31']);
      expect(plain(sumRevenue(daily))).toEqual(plain(await channelTotal(tx, channelId, '2001-03-01', '2001-03-31')));
    });
  });

  it('Ana Sayfa, Net Ciro ve Başabaş aynı dönem için aynı tutarı verir', async () => {
    await withRollback(async (tx) => {
      const { b, channelId } = await setup(tx);
      await makeOrder(tx, b, channelId, '2001-05-10');
      const { order } = await makeOrder(tx, b, channelId, '2001-05-16', { qtys: [2, 3] });
      await makeOrder(tx, b, channelId, '2001-05-16', { status: 'draft' });
      await invoiceAndReturn(tx, order.id);

      const netCiro = sumRevenue(await getChannelRevenue(tx, { from: '2001-05-01', to: '2001-05-31' }));
      const breakEven = await getMonthToDate(tx, '2001-05', D(10_000));
      const dashboard = await getChannelSalesToday(tx, { date: '2001-05-16' });

      // 855 (10 Mayıs) + 500 − 50 − 45 − 500 (16 Mayıs, tamamı iade)
      expect(netCiro.netRevenue.toFixed(4)).toBe('760.0000');
      expect(breakEven.actualNetRevenue.toFixed(4)).toBe('760.0000');
      expect(dashboard.trend7d.reduce((acc, p) => acc.plus(p.net), D(0)).toFixed(4)).toBe('760.0000');
      expect(dashboard.netTotal).toBe(sumRevenue(await getChannelRevenue(tx, { from: '2001-05-16', to: '2001-05-16' })).netRevenue.toFixed(4));
      expect(dashboard.grossTotal).toBe('500.0000');
      expect(dashboard.rows.map((r) => r.orderCount)).toEqual([1]);
    });
  });

  it('eksi net ciroda başabaş ilerlemesi ve günlük tempo hesaplanabilir kalır', async () => {
    await withRollback(async (tx) => {
      const { b, channelId } = await setup(tx);
      const { order } = await makeOrder(tx, b, channelId, '2001-05-10');
      await invoiceAndReturn(tx, order.id);

      const mtd = await getMonthToDate(tx, '2001-05', D(1000));

      expect(mtd.actualNetRevenue.toFixed(4)).toBe('-145.0000');
      expect(mtd.progressPct.toFixed(4)).toBe('-14.5000');
      expect(mtd.dailyPaceActual.toFixed(4)).toBe(D(-145).div(31).toFixed(4));
      expect(mtd.dailyPaceNeeded.toFixed(4)).toBe('0.0000');
    });
  });

  it('ileri tarihli sipariş, günü gelmeden başabaş gerçekleşenine girmez', async () => {
    await withRollback(async (tx) => {
      const { b, channelId } = await setup(tx);
      await makeOrder(tx, b, channelId, '2091-05-10');

      const mtd = await getMonthToDate(tx, '2091-05', D(1000));

      expect(mtd.actualNetRevenue.toFixed(4)).toBe('0.0000');
      expect(mtd.dailyPaceNeeded.toFixed(4)).toBe(D(1000).div(31).toFixed(4));
    });
  });

  it('bugünkü sipariş sayısı ve en çok satan 5, taslak ve iptal siparişleri saymaz', async () => {
    await withRollback(async (tx) => {
      const { b, channelId } = await setup(tx);
      const before = await getSalesCards(tx);
      // Yerel veriden bağımsız olarak ilk 5'e girecek kadar büyük tutar
      await makeOrder(tx, b, channelId, today(), { unitPrice: 900_000_000, status: 'draft' });
      await makeOrder(tx, b, channelId, today(), { unitPrice: 900_000_000, status: 'cancelled' });
      const skipped = await getSalesCards(tx);
      expect(skipped.todayOrders).toBe(before.todayOrders);
      expect(skipped.top5Products.find((p) => p.productId === b.finished.id)).toBeUndefined();

      await makeOrder(tx, b, channelId, today(), { unitPrice: 900_000_000 });
      const counted = await getSalesCards(tx);
      expect(counted.todayOrders).toBe(before.todayOrders + 1);
      expect(counted.top5Products[0]).toMatchObject({ productId: b.finished.id, qty: '10.0000' });
    });
  });
});
