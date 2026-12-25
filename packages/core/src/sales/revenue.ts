import { and, asc, eq, gte, inArray, lte, ne, sql, type SQL, type SQLWrapper } from 'drizzle-orm';
import type Decimal from 'decimal.js';
import { documentLinks, invoiceLines, invoices, salesChannels, salesOrderLines, salesOrders, type DbOrTx } from '@plantero/db';
import { D, ZERO } from '../money.js';

/**
 * Net cironun TEK hesabı: KDV hariç sipariş tutarı − iade − komisyon − kargo − diğer kesinti,
 * sipariş tarihine göre. Ekranlar `channels.ts` üzerinden, `finance/cashflow.ts` doğrudan buradan alır:
 * `channels.ts` sipariş servisini (dolayısıyla muhasebeyi ve nakit akışını) içe aktardığı için
 * cashflow'un onu kullanması döngüsel bağımlılık olurdu. Bu dosya yalnızca DB ve para yardımcılarına bağlıdır.
 */

export const REVENUE_ORDER_STATUSES = ['confirmed', 'partially_delivered', 'delivered', 'invoiced', 'closed'] as const;

/** Tüm tutarlar TL karşılığıdır (siparişin kendi `exchange_rate`'i ile çevrilmiştir). */
export type RevenueMeasures = {
  orderCount: number;
  subtotal: Decimal; vatTotal: Decimal; grandTotal: Decimal;
  commissionAmount: Decimal; shippingDeduction: Decimal; otherDeduction: Decimal;
  /** İade faturası kesilmiş satırların KDV hariç tutarı — asıl siparişin tarihine yazılır */
  returns: Decimal;
  /** İadeler düşüldükten sonra */
  netRevenue: Decimal;
};
export type ChannelRevenueRow = { channelId: string; channelCode: string; channelName: string } & RevenueMeasures;
export type DailyChannelRevenueRow = ChannelRevenueRow & { date: string };

export function sumRevenue(rows: readonly RevenueMeasures[]): RevenueMeasures {
  const total: RevenueMeasures = {
    orderCount: 0, subtotal: ZERO, vatTotal: ZERO, grandTotal: ZERO,
    commissionAmount: ZERO, shippingDeduction: ZERO, otherDeduction: ZERO, returns: ZERO, netRevenue: ZERO,
  };
  for (const r of rows) {
    total.orderCount += r.orderCount;
    total.subtotal = total.subtotal.plus(r.subtotal);
    total.vatTotal = total.vatTotal.plus(r.vatTotal);
    total.grandTotal = total.grandTotal.plus(r.grandTotal);
    total.commissionAmount = total.commissionAmount.plus(r.commissionAmount);
    total.shippingDeduction = total.shippingDeduction.plus(r.shippingDeduction);
    total.otherDeduction = total.otherDeduction.plus(r.otherDeduction);
    total.returns = total.returns.plus(r.returns);
    total.netRevenue = total.netRevenue.plus(r.netRevenue);
  }
  return total;
}

export function groupRevenueByChannel(rows: readonly DailyChannelRevenueRow[]): ChannelRevenueRow[] {
  const byChannel = new Map<string, DailyChannelRevenueRow[]>();
  for (const r of rows) byChannel.set(r.channelId, [...(byChannel.get(r.channelId) ?? []), r]);
  return Array.from(byChannel.values(), (days) => {
    const { channelId, channelCode, channelName } = days[0]!;
    return { channelId, channelCode, channelName, ...sumRevenue(days) };
  });
}

/** Sipariş günü × kanal kırılımı — diğer tüm ciro toplamları bundan türetilir. */
export async function getDailyChannelRevenue(tx: DbOrTx, period: { from: string; to: string }): Promise<DailyChannelRevenueRow[]> {
  // İade satırları siparişe bağlı değildir; bağ kaynak faturanın satırlarından kurulur. Sipariş başına
  // ÖNCE toplanır ki birden çok faturalı/satırlı sipariş, sipariş tutarlarını çoğaltmasın.
  const returnsByOrder = tx
    .select({ orderId: salesOrderLines.orderId, returned: sql<string>`sum(${invoiceLines.lineSubtotal})`.as('returned') })
    .from(documentLinks)
    .innerJoin(invoices, and(eq(invoices.id, documentLinks.targetId), eq(invoices.kind, 'sales_return'), ne(invoices.status, 'cancelled')))
    .innerJoin(invoiceLines, eq(invoiceLines.invoiceId, documentLinks.sourceId))
    .innerJoin(salesOrderLines, eq(salesOrderLines.id, invoiceLines.salesOrderLineId))
    .where(and(eq(documentLinks.sourceType, 'invoice'), eq(documentLinks.targetType, 'invoice')))
    .groupBy(salesOrderLines.orderId)
    .as('returns_by_order');

  // Sipariş başına 4 haneye yuvarlanır: her kırılımın toplamı birbirine kuruşu kuruşuna eşit kalır.
  const inTry = (amount: SQLWrapper): SQL => sql`round(${amount}::numeric * ${salesOrders.exchangeRate}::numeric, 4)`;
  const total = (amount: SQL) => sql<string>`coalesce(sum(${amount}), 0)`;
  const returned = inTry(sql`coalesce(${returnsByOrder.returned}, 0)`);

  const rows = await tx
    .select({
      date: salesOrders.orderDate,
      channelId: salesChannels.id, channelCode: salesChannels.code, channelName: salesChannels.name,
      orderCount: sql<string>`count(*)`,
      subtotal: total(inTry(salesOrders.subtotal)),
      vatTotal: total(inTry(salesOrders.vatTotal)),
      grandTotal: total(inTry(salesOrders.grandTotal)),
      commissionAmount: total(inTry(salesOrders.commissionAmount)),
      shippingDeduction: total(inTry(salesOrders.shippingDeduction)),
      otherDeduction: total(inTry(salesOrders.otherDeduction)),
      returns: total(returned),
      netRevenue: total(sql`${inTry(salesOrders.netRevenue)} - ${returned}`),
    })
    .from(salesOrders)
    .innerJoin(salesChannels, eq(salesChannels.id, salesOrders.channelId))
    .leftJoin(returnsByOrder, eq(returnsByOrder.orderId, salesOrders.id))
    .where(
      and(
        eq(salesOrders.docType, 'order'),
        gte(salesOrders.orderDate, period.from),
        lte(salesOrders.orderDate, period.to),
        inArray(salesOrders.status, REVENUE_ORDER_STATUSES),
      ),
    )
    .groupBy(salesOrders.orderDate, salesChannels.id, salesChannels.code, salesChannels.name)
    .orderBy(asc(salesOrders.orderDate));

  return rows.map((r) => ({
    date: r.date, channelId: r.channelId, channelCode: r.channelCode, channelName: r.channelName, orderCount: Number(r.orderCount),
    subtotal: D(r.subtotal), vatTotal: D(r.vatTotal), grandTotal: D(r.grandTotal), commissionAmount: D(r.commissionAmount),
    shippingDeduction: D(r.shippingDeduction), otherDeduction: D(r.otherDeduction), returns: D(r.returns), netRevenue: D(r.netRevenue),
  }));
}

export async function getChannelRevenue(tx: DbOrTx, period: { from: string; to: string }): Promise<ChannelRevenueRow[]> {
  return groupRevenueByChannel(await getDailyChannelRevenue(tx, period));
}
