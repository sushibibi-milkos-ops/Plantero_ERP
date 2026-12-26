import { and, desc, eq, gte, inArray, isNotNull, isNull, ne, sql } from 'drizzle-orm';
import {
  type DbOrTx,
  partners, productionLines, qcChecks, supplierScores, recalls, machines, maintenanceOrders, downtimes,
} from '@plantero/db';
import { D, toDb, sum } from '../money.js';
import { businessDate, addDays } from '../dates.js';
import { periodAtOffset } from '../finance/cashflow.js';
import { computeLineOeeForDay } from '../production/yield.js';

/**
 * Kalite ve bakım panolarının kartları. Ana Sayfa'nın diğer rollerdeki iş listeleri `tasks.ts`'tedir.
 * Her fonksiyon saf bir okuma sorgusudur; `numeric` alanlar DB string'i (`toDb`) olarak döner.
 */

/* ------------------------------------------------------------------ */
/* Kalite                                                               */
/* ------------------------------------------------------------------ */

export type SupplierScoreDrop = { partnerId: string; partnerName: string; period: string; score: string; previousScore: string; deltaPts: string };
export type QualityCards = { pendingQc: number; rejectRatePct30d: string; supplierScoreDrops: SupplierScoreDrop[]; recallsOpen: number };

/** Kalite kart seti: bekleyen QC, son 30 gün red oranı, düşen tedarikçi skorları, açık geri çağırma. */
export async function getQualityCards(tx: DbOrTx): Promise<QualityCards> {
  const today = businessDate(new Date());
  const from30 = new Date(`${addDays(today, -29)}T00:00:00.000Z`);
  const currentPeriod = today.slice(0, 7);
  const previousPeriod = periodAtOffset(currentPeriod, -1);

  const [[pendingRow], checked30, [recallRow], curScores, prevScores, partnerRows] = await Promise.all([
    tx.select({ n: sql<string>`count(*)` }).from(qcChecks).where(eq(qcChecks.result, 'pending')),
    tx.select({ result: qcChecks.result }).from(qcChecks).where(and(isNotNull(qcChecks.checkedAt), gte(qcChecks.checkedAt, from30), ne(qcChecks.result, 'pending'))),
    tx.select({ n: sql<string>`count(*)` }).from(recalls).where(inArray(recalls.status, ['open', 'in_progress'])),
    tx.select().from(supplierScores).where(eq(supplierScores.period, currentPeriod)),
    tx.select().from(supplierScores).where(eq(supplierScores.period, previousPeriod)),
    tx.select({ id: partners.id, name: partners.name }).from(partners).where(eq(partners.kind, 'supplier')),
  ]);

  const rejectRatePct30d = checked30.length === 0 ? '0.0000' : toDb(D(checked30.filter((r) => r.result === 'failed').length).div(checked30.length).mul(100));

  const partnerName = new Map(partnerRows.map((p) => [p.id, p.name]));
  const prevByPartner = new Map(prevScores.map((s) => [s.partnerId, s.score]));
  const drops: SupplierScoreDrop[] = curScores
    .filter((s) => prevByPartner.has(s.partnerId) && D(s.score).lt(D(prevByPartner.get(s.partnerId)!)))
    .map((s) => ({
      partnerId: s.partnerId, partnerName: partnerName.get(s.partnerId) ?? '—', period: s.period,
      score: toDb(D(s.score)), previousScore: toDb(D(prevByPartner.get(s.partnerId)!)),
      deltaPts: toDb(D(s.score).minus(D(prevByPartner.get(s.partnerId)!))),
    }))
    .sort((a, b) => D(a.deltaPts).minus(D(b.deltaPts)).toNumber())
    .slice(0, 5);

  return { pendingQc: Number(pendingRow?.n ?? 0), rejectRatePct30d, supplierScoreDrops: drops, recallsOpen: Number(recallRow?.n ?? 0) };
}

/* ------------------------------------------------------------------ */
/* Bakım                                                                */
/* ------------------------------------------------------------------ */

export type DownMachine = { id: string; code: string; name: string; downSinceMinutes: number | null };
export type MaintenanceCards = { downMachines: DownMachine[]; todayMaintenanceCount: number; todayOeePct: string | null };

/** Bakım kart seti: durmuş makineler (+kaç dakikadır), bugünkü bakım iş emri sayısı, bugünkü ortalama OEE. */
export async function getMaintenanceCards(tx: DbOrTx): Promise<MaintenanceCards> {
  const today = businessDate(new Date());
  const now = new Date();

  const [downRows, [todayRow], lines] = await Promise.all([
    tx.select({ id: machines.id, code: machines.code, name: machines.name }).from(machines).where(eq(machines.status, 'down')),
    tx
      .select({ n: sql<string>`count(*)` })
      .from(maintenanceOrders)
      .where(and(inArray(maintenanceOrders.status, ['reported', 'planned', 'in_progress', 'waiting_parts']), eq(maintenanceOrders.scheduledFor, today))),
    tx.select().from(productionLines).where(eq(productionLines.isActive, true)),
  ]);

  const downMachines: DownMachine[] = [];
  for (const m of downRows) {
    const [openDowntime] = await tx
      .select({ startedAt: downtimes.startedAt })
      .from(downtimes)
      .where(and(eq(downtimes.machineId, m.id), isNull(downtimes.endedAt)))
      .orderBy(desc(downtimes.startedAt))
      .limit(1);
    downMachines.push({ id: m.id, code: m.code, name: m.name, downSinceMinutes: openDowntime ? Math.round((now.getTime() - openDowntime.startedAt.getTime()) / 60_000) : null });
  }

  const oeeByLine = await Promise.all(lines.map((l) => computeLineOeeForDay(tx, l.id, today)));
  const activeOee = oeeByLine.filter((o) => o.plannedMinutes > 0);
  const todayOeePct = activeOee.length ? toDb(sum(activeOee.map((o) => o.oeePct)).div(activeOee.length)) : null;

  return { downMachines, todayMaintenanceCount: Number(todayRow?.n ?? 0), todayOeePct };
}
