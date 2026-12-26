import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { deliveries, invoices, loans, opportunities, opportunityStages, partners, salesOrders, type DbOrTx } from '@plantero/db';
import { addDays } from '../dates.js';
import { D, sum, toDb } from '../money.js';
import { findDueInvoices, type DueInvoiceRow } from '../finance/dunning.js';
import { listConsolidatedInstallments } from '../finance/loans.js';
import { listApprovalQueue, permissionForKind, type ApprovalQueueItem } from '../notifications/approvals/dispatch.js';

/**
 * Ana Sayfa'daki iş listeleri. Her tür toplam sayıyı ve en acil ilk kayıtları döner; yetki kontrolü
 * çağırandadır. `today` İstanbul takvim günüdür (`YYYY-MM-DD`).
 */

export const TASK_PREVIEW = 3;
/** İstenen teslim tarihi girilmemiş siparişte varsayılan teslim süresi */
export const LATE_ORDER_GRACE_DAYS = 3;
export const PAYMENT_HORIZON_DAYS = 7;

/** Onay türlerinin istediği izinler: hiçbiri yoksa kuyruk hiç sorgulanmaz */
export const APPROVAL_PERMISSIONS = ['purchase_draft', 'count_variance', 'dunning_message', 'reconciliation', 'recipe_release', 'price_change'].map(permissionForKind);

export type TaskList<T> = { total: number; items: T[] };
/** Para birimleri toplanmaz: `tryTotal` yalnızca TL kayıtlardandır (TL kayıt yoksa null) */
export type MoneyTaskList<T> = TaskList<T> & { tryTotal: string | null; foreignCount: number };

export type OrderTask = { id: string; docNo: string; partnerName: string; amount: string; currency: string };
export type LateOrderTask = OrderTask & { dueDate: string; daysLate: number };
export type PendingOrderTask = OrderTask & { orderDate: string };
export type FollowUpTask = { id: string; title: string; partnerName: string | null; nextActivity: string | null; nextActivityDate: string; daysLate: number };
export type DeliveryTask = { id: string; docNo: string; orderDocNo: string | null; partnerName: string; status: string; daysLate: number };
export type PaymentTask = {
  /** `loan`: kredi id'si, `invoice`: alış faturası id'si */
  recordId: string; kind: 'loan' | 'invoice'; key: string; title: string; detail: string; amount: string; currency: string; dueDate: string;
  /** Eksi değer: vadeye kalan gün */
  daysLate: number;
};

const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

const totalRows = sql<string>`count(*) over()`;
const totalOf = (rows: { total: string }[]) => Number(rows[0]?.total ?? 0);

function moneyList<T extends { currency: string }>(rows: T[], amount: (row: T) => string): MoneyTaskList<T> {
  const tryRows = rows.filter((r) => r.currency === 'TRY');
  return {
    total: rows.length,
    items: rows.slice(0, TASK_PREVIEW),
    tryTotal: tryRows.length ? toDb(sum(tryRows.map(amount))) : null,
    foreignCount: rows.length - tryRows.length,
  };
}

/** Siparişin teslim tarihi: istenen tarih, yoksa sipariş tarihi + varsayılan süre */
const orderDue = sql`coalesce(${salesOrders.requestedDeliveryDate}, ${salesOrders.orderDate} + ${LATE_ORDER_GRACE_DAYS}::int)`;

/** Onaylanmış, tamamı gönderilmemiş ve teslim tarihi geçmiş siparişler; en eski teslim tarihi önce */
export async function getLateOrders(tx: DbOrTx, today: string): Promise<TaskList<LateOrderTask>> {
  const due = orderDue;
  const rows = await tx
    .select({
      id: salesOrders.id, docNo: salesOrders.docNo, partnerName: partners.name, amount: salesOrders.grandTotal, currency: salesOrders.currency,
      dueDate: sql<string>`to_char(${due}, 'YYYY-MM-DD')`, total: totalRows,
    })
    .from(salesOrders)
    .innerJoin(partners, eq(partners.id, salesOrders.partnerId))
    .where(and(eq(salesOrders.docType, 'order'), inArray(salesOrders.status, ['confirmed', 'partially_delivered']), sql`${due} < ${today}::date`))
    .orderBy(asc(due), asc(salesOrders.docNo))
    .limit(TASK_PREVIEW);
  return { total: totalOf(rows), items: rows.map(({ total: _total, ...r }) => ({ ...r, daysLate: daysBetween(r.dueDate, today) })) };
}

/** Onay bekleyen (taslak) siparişler; en eski önce. Teklifler girmez. */
export async function getPendingOrders(tx: DbOrTx): Promise<TaskList<PendingOrderTask>> {
  const rows = await tx
    .select({
      id: salesOrders.id, docNo: salesOrders.docNo, partnerName: partners.name, amount: salesOrders.grandTotal, currency: salesOrders.currency,
      orderDate: salesOrders.orderDate, total: totalRows,
    })
    .from(salesOrders)
    .innerJoin(partners, eq(partners.id, salesOrders.partnerId))
    .where(and(eq(salesOrders.docType, 'order'), eq(salesOrders.status, 'draft')))
    .orderBy(asc(salesOrders.orderDate), asc(salesOrders.createdAt))
    .limit(TASK_PREVIEW);
  return { total: totalOf(rows), items: rows.map(({ total: _total, ...r }) => r) };
}

/** Sonraki adımı bugün ya da geçmiş olan açık B2B talepleri */
export async function getDueFollowUps(tx: DbOrTx, today: string): Promise<TaskList<FollowUpTask>> {
  const rows = await tx
    .select({
      id: opportunities.id, title: opportunities.title, partnerName: partners.name, contactName: opportunities.contactName,
      nextActivity: opportunities.nextActivity, nextActivityDate: opportunities.nextActivityDate, total: totalRows,
    })
    .from(opportunities)
    .innerJoin(opportunityStages, eq(opportunityStages.id, opportunities.stageId))
    .leftJoin(partners, eq(partners.id, opportunities.partnerId))
    .where(and(isNull(opportunities.closedAt), eq(opportunityStages.isWon, false), eq(opportunityStages.isLost, false), sql`${opportunities.nextActivityDate} <= ${today}::date`))
    .orderBy(asc(opportunities.nextActivityDate), asc(opportunities.docNo))
    .limit(TASK_PREVIEW);
  return {
    total: totalOf(rows),
    items: rows.map((r) => ({
      id: r.id, title: r.title, partnerName: r.partnerName ?? r.contactName, nextActivity: r.nextActivity,
      nextActivityDate: r.nextActivityDate!, daysLate: daysBetween(r.nextActivityDate!, today),
    })),
  };
}

/**
 * Kargoya verilmemiş çıkış fişleri. Planlanan tarih yoksa siparişin teslim tarihi geçerlidir: geciken
 * sipariş depoda da gecikmiş görünür. İkisi de yoksa fiş oluşturulduğu güne göre sıralanır, gecikmez.
 */
export async function getPendingDeliveries(tx: DbOrTx, today: string): Promise<TaskList<DeliveryTask>> {
  const due = sql`coalesce(${deliveries.scheduledDate}, ${orderDue})`;
  const sortDate = sql`coalesce(${due}, (${deliveries.createdAt} at time zone 'Europe/Istanbul')::date)`;
  const rows = await tx
    .select({
      id: deliveries.id, docNo: deliveries.docNo, orderDocNo: salesOrders.docNo, partnerName: partners.name, status: deliveries.status,
      dueDate: sql<string | null>`to_char(${due}, 'YYYY-MM-DD')`, total: totalRows,
    })
    .from(deliveries)
    .innerJoin(partners, eq(partners.id, deliveries.partnerId))
    .leftJoin(salesOrders, eq(salesOrders.id, deliveries.salesOrderId))
    .where(inArray(deliveries.status, ['draft', 'reserved', 'picking', 'picked']))
    .orderBy(asc(sortDate), asc(deliveries.docNo))
    .limit(TASK_PREVIEW);
  return {
    total: totalOf(rows),
    items: rows.map(({ total: _total, dueDate, ...r }) => ({ ...r, daysLate: dueDate ? Math.max(0, daysBetween(dueDate, today)) : 0 })),
  };
}

export async function countShippedOn(tx: DbOrTx, day: string): Promise<number> {
  const [row] = await tx
    .select({ n: sql<string>`count(*)` })
    .from(deliveries)
    .where(and(inArray(deliveries.status, ['shipped', 'delivered']), sql`(${deliveries.shippedAt} at time zone 'Europe/Istanbul')::date = ${day}::date`));
  return Number(row?.n ?? 0);
}

/** `similar`: aynı tür ve başlıktaki onay sayısı (kendisi dahil) */
export type ApprovalTask = ApprovalQueueItem & { similar: number };

/**
 * Kişinin karar verebildiği onaylar (Onay Merkezi ile aynı kuyruk); en uzun bekleyen önce. Bir banka
 * hareketinin birden çok önerisi olabilir: aynı başlık önizlemede tek satırdır, toplam sayı değişmez.
 */
export async function getApprovalTasks(tx: DbOrTx, can: (permission: string) => boolean): Promise<TaskList<ApprovalTask>> {
  const mine = (await listApprovalQueue(tx)).filter((item) => can(item.requiredPermission));
  mine.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  const groups = new Map<string, ApprovalTask>();
  for (const item of mine) {
    const key = `${item.kind}|${item.title}`;
    const first = groups.get(key);
    if (first) first.similar += 1;
    else groups.set(key, { ...item, similar: 1 });
  }
  return { total: mine.length, items: [...groups.values()].slice(0, TASK_PREVIEW) };
}

/** Vadesi geçmiş satış faturaları; en uzun geciken önce. Tutarlar belge para birimindedir. */
export async function getOverdueReceivables(tx: DbOrTx, today: string): Promise<MoneyTaskList<DueInvoiceRow>> {
  return moneyList(await findDueInvoices(tx, { asOf: today }), (r) => r.residual);
}

/** Vadesi geçmiş ya da 7 gün içinde dolacak kredi taksitleri ve alış faturaları; en yakın vade önce */
export async function getUpcomingPayments(tx: DbOrTx, today: string): Promise<MoneyTaskList<PaymentTask>> {
  const horizon = addDays(today, PAYMENT_HORIZON_DAYS);
  const [installments, loanRows, invoiceRows] = await Promise.all([
    listConsolidatedInstallments(tx),
    tx.select({ id: loans.id, bankName: loans.bankName, productName: loans.productName, currency: loans.currency }).from(loans),
    tx
      .select({ id: invoices.id, docNo: invoices.docNo, partnerName: partners.name, residual: invoices.residual, currency: invoices.currency, dueDate: invoices.dueDate })
      .from(invoices)
      .innerJoin(partners, eq(partners.id, invoices.partnerId))
      .where(and(eq(invoices.kind, 'purchase'), inArray(invoices.status, ['posted', 'partially_paid']), sql`${invoices.dueDate} <= ${horizon}::date`)),
  ]);

  const loanById = new Map(loanRows.map((l) => [l.id, l]));
  const rows: PaymentTask[] = [
    // 'overdue' durumunu hiçbir iş atamaz: gecikme vade tarihinden anlaşılır
    ...installments
      .filter((i) => i.status !== 'paid' && i.dueDate <= horizon)
      .map((i): PaymentTask => {
        const loan = loanById.get(i.loanId)!;
        return {
          recordId: i.loanId, kind: 'loan', key: `loan-${i.loanId}-${i.seq}`, title: `${loan.bankName} · ${i.loanCode} taksit ${i.seq}`,
          detail: loan.productName, amount: i.installment, currency: loan.currency, dueDate: i.dueDate, daysLate: daysBetween(i.dueDate, today),
        };
      }),
    ...invoiceRows
      .filter((r) => D(r.residual).gt(0))
      .map((r): PaymentTask => ({
        recordId: r.id, kind: 'invoice', key: `invoice-${r.id}`, title: r.partnerName, detail: r.docNo, amount: r.residual,
        currency: r.currency, dueDate: r.dueDate, daysLate: daysBetween(r.dueDate, today),
      })),
  ];
  rows.sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.key.localeCompare(b.key));
  return moneyList(rows, (r) => r.amount);
}
