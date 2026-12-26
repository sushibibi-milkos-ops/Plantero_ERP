import { describe, it, expect } from 'vitest';
import { eq, sql } from 'drizzle-orm';
import { db, productionLines, machines, downtimes, supplierScores, qcChecks } from '@plantero/db';
import { withRollback, seedBase, suffix } from '../__tests__/helpers.js';
import { businessDate } from '../dates.js';
import { periodAtOffset } from '../finance/cashflow.js';
import { getQualityCards, getMaintenanceCards } from './kpis.js';

/**
 * Sayaçlar bağımsız yazılmış bir sorguyla çapraz doğrulanır; yeni senaryolar `withRollback` içinde
 * izole fixture'larla test edilir.
 */

describe('cockpit/kpis — getQualityCards', () => {
  it('bekleyen QC sayısı canlı veriyle birebir', async () => {
    const [row] = await db.select({ n: sql<string>`count(*)` }).from(qcChecks).where(eq(qcChecks.result, 'pending'));
    const result = await getQualityCards(db);
    expect(result.pendingQc).toBe(Number(row?.n ?? 0));
  });

  it('düşen tedarikçi skoru: mevcut dönem < önceki dönem olan tedarikçi doğru delta ile listelenir', async () => {
    await withRollback(async (tx) => {
      const b = await seedBase(tx);
      const currentPeriod = businessDate(new Date()).slice(0, 7);
      const previousPeriod = periodAtOffset(currentPeriod, -1);
      await tx.insert(supplierScores).values({ partnerId: b.supplier.id, period: previousPeriod, score: '90.0000' });
      await tx.insert(supplierScores).values({ partnerId: b.supplier.id, period: currentPeriod, score: '70.0000' });

      const result = await getQualityCards(tx);
      const drop = result.supplierScoreDrops.find((d) => d.partnerId === b.supplier.id);
      expect(drop).toBeTruthy();
      expect(drop!.score).toBe('70.0000');
      expect(drop!.previousScore).toBe('90.0000');
      expect(drop!.deltaPts).toBe('-20.0000');
    });
  });

  it('skoru YÜKSELEN tedarikçi düşenler listesine girmez', async () => {
    await withRollback(async (tx) => {
      const b = await seedBase(tx);
      const currentPeriod = businessDate(new Date()).slice(0, 7);
      const previousPeriod = periodAtOffset(currentPeriod, -1);
      await tx.insert(supplierScores).values({ partnerId: b.supplier.id, period: previousPeriod, score: '60.0000' });
      await tx.insert(supplierScores).values({ partnerId: b.supplier.id, period: currentPeriod, score: '75.0000' });

      const result = await getQualityCards(tx);
      expect(result.supplierScoreDrops.find((d) => d.partnerId === b.supplier.id)).toBeUndefined();
    });
  });
});

describe('cockpit/kpis — getMaintenanceCards', () => {
  it('duran makine + açık duruş süresi, canlı SQL ile birebir', async () => {
    await withRollback(async (tx) => {
      const s = suffix();
      const [line] = await tx.select().from(productionLines).limit(1);
      const [machine] = await tx.insert(machines).values({ code: `MK-TEST-${s}`, name: `Test Makine ${s}`, category: 'mixer', lineId: line?.id, status: 'down' }).returning();
      const startedAt = new Date(Date.now() - 45 * 60_000);
      await tx.insert(downtimes).values({ machineId: machine!.id, reason: 'breakdown', isPlanned: false, startedAt });

      const result = await getMaintenanceCards(tx);
      const found = result.downMachines.find((m) => m.id === machine!.id);
      expect(found).toBeTruthy();
      expect(found!.downSinceMinutes).toBeGreaterThanOrEqual(44);
      expect(found!.downSinceMinutes).toBeLessThanOrEqual(46);
    });
  });

  it('kapanmış (endedAt dolu) duruşlar "durdurulan makine" sayılmaz', async () => {
    await withRollback(async (tx) => {
      const s = suffix();
      const [machine] = await tx.insert(machines).values({ code: `MK-TEST-${s}`, name: `Test Makine ${s}`, category: 'mixer', status: 'running' }).returning();
      const result = await getMaintenanceCards(tx);
      expect(result.downMachines.find((m) => m.id === machine!.id)).toBeUndefined();
    });
  });
});
