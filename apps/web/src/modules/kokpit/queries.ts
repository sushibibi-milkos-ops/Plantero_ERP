import 'server-only';
import { db } from '@plantero/db';
import { businessDate } from '@plantero/core/dates';
import { getCashPosition } from '@plantero/core/finance/cashPosition';
import { projectCashflow } from '@plantero/core/finance/cashflow';
import { getMaintenanceCards, getQualityCards } from '@plantero/core/cockpit/kpis';
import {
  countShippedOn, getApprovalTasks, getDueFollowUps, getLateOrders, getOverdueReceivables, getPendingDeliveries,
  getPendingOrders, getUpcomingPayments,
} from '@plantero/core/cockpit/tasks';
import { getNetRevenueReport } from '@/modules/sales/queries';
import type { HomeBlocks } from './layout';

/** Ana Sayfa verisi. Önbellek yok: her açılışta canlı okunur. */

/** Bir bloğun sorgusu hata verirse sayfanın kalanı açılır; hata boş listeye çevrilmez */
export type Block<T> = { ok: true; data: T } | { ok: false };

async function block<T>(needed: boolean, name: string, load: () => Promise<T>): Promise<Block<T> | undefined> {
  if (!needed) return undefined;
  try {
    return { ok: true, data: await load() };
  } catch (err) {
    console.error(`[home:${name}]`, err);
    return { ok: false };
  }
}

/** Grafikte gösterilen ay sayısı */
const CASH_MONTHS = 12;

async function getCashPoints(today: string) {
  const lines = await projectCashflow(db, 'base', { persist: false, today });
  return lines.slice(0, CASH_MONTHS).map((l) => ({
    period: l.period,
    closingCash: l.closingCash === null ? null : l.closingCash.toNumber(),
    netCashflow: l.netCashflow.toNumber(),
  }));
}

export async function getHomeData(blocks: HomeBlocks, range: { from: string; to: string }, can: (permission: string) => boolean) {
  const today = businessDate(new Date());
  const task = (kind: HomeBlocks['tasks'][number]) => blocks.tasks.includes(kind);
  const kpi = (...keys: HomeBlocks['kpis']) => keys.some((k) => blocks.kpis.includes(k));

  const [approvals, lateOrders, pendingOrders, followUps, deliveries, payments, receivables, sales, bank, shippedToday, cash] = await Promise.all([
    block(task('approvals'), 'approvals', () => getApprovalTasks(db, can)),
    block(task('lateOrders'), 'lateOrders', () => getLateOrders(db, today)),
    block(task('pendingOrders'), 'pendingOrders', () => getPendingOrders(db)),
    block(task('followUps'), 'followUps', () => getDueFollowUps(db, today)),
    block(task('deliveries') || kpi('pendingDeliveries'), 'deliveries', () => getPendingDeliveries(db, today)),
    block(task('payments') || kpi('payables'), 'payments', () => getUpcomingPayments(db, today)),
    block(task('receivables') || kpi('overdue'), 'receivables', () => getOverdueReceivables(db, today)),
    block(blocks.chart === 'channels' || kpi('netRevenue', 'orderCount', 'avgBasket'), 'sales', () => getNetRevenueReport(range.from, range.to)),
    block(kpi('bank'), 'bank', () => getCashPosition(db, { today })),
    block(kpi('shippedToday'), 'shippedToday', () => countShippedOn(db, today)),
    block(blocks.chart === 'cash', 'cash', () => getCashPoints(today)),
  ]);

  return { approvals, lateOrders, pendingOrders, followUps, deliveries, payments, receivables, sales, bank, shippedToday, cash };
}

export type HomeData = Awaited<ReturnType<typeof getHomeData>>;

export const getQualityDashboard = () => getQualityCards(db);
export const getMaintenanceDashboard = () => getMaintenanceCards(db);
