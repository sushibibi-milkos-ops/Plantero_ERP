import { describe, it, expect } from 'vitest';
import { eq } from 'drizzle-orm';
import { cashflowLines } from '@plantero/db';
import { readDebugFixture } from '../../../db/src/seed/_helpers.js';
import { withRollback } from '../__tests__/helpers.js';
import { D, sum } from '../money.js';
import { applyOverride, computeCashflowProjection, getSensitivity, periodAtOffset, periodOffset, type CashflowComputeInput } from './cashflow.js';

const finance = await readDebugFixture<{
  channels: Array<{ channelCode: string; monthlyRevenue: string; contributionMarginPct: string; collectionLagMonths: number }>;
  assumptions: Array<{ key: string; value: string }>;
  fixedExpenses: Array<{ monthlyAmount: string }>;
  installments: Array<{ period: string; interest: string; principal: string }>;
}>('finance');

function input(overrides: Partial<CashflowComputeInput> = {}): CashflowComputeInput {
  const values = new Map(finance.assumptions.map(({ key, value }) => [key, value]));
  const value = (key: string) => D(values.get(key)!);
  const loanByPeriod: CashflowComputeInput['loanByPeriod'] = new Map();
  for (const loan of finance.installments) {
    const existing = loanByPeriod.get(loan.period);
    loanByPeriod.set(loan.period, {
      interest: D(loan.interest).plus(existing?.interest ?? 0),
      principal: D(loan.principal).plus(existing?.principal ?? 0),
    });
  }
  return {
    scenario: 'base', months: 36, startPeriod: '2026-09',
    assumptions: {
      openingCash: value('opening_cash'), weightedMarginPct: value('weighted_margin_pct'),
      netVatPct: value('net_vat_pct'), corporateTaxRate: value('corporate_tax_rate'),
      cashBuffer: value('cash_buffer'), scenarioMultiplier: value('scenario_multiplier'),
      monthlyGrowthPct: value('monthly_growth_pct'), fixedCostIncreasePct: value('fixed_cost_increase_pct'),
    },
    channels: finance.channels.map((channel) => ({
      code: channel.channelCode, name: channel.channelCode, monthlyRevenue: D(channel.monthlyRevenue),
      contributionMarginPct: D(channel.contributionMarginPct), collectionLagMonths: channel.collectionLagMonths,
    })),
    fixedExpenseTotal: sum(finance.fixedExpenses.map((row) => D(row.monthlyAmount))),
    loanByPeriod,
    ...overrides,
  };
}

describe('finance/cashflow — sentetik finans senaryosu', () => {
  it('dönem hesapları birbirinin tersidir', () => {
    const period = periodAtOffset('2026-09', 11);
    expect(period).toBe('2027-08');
    expect(periodOffset('2026-09', period)).toBe(11);
  });

  it('ciroyu, brüt kârı, kredi hareketlerini ve kapanış zincirini korur', () => {
    const fixture = input();
    const lines = computeCashflowProjection(fixture);
    expect(lines).toHaveLength(36);
    expect(lines[0]!.revenueTotal.toFixed(4)).toBe(sum(fixture.channels.map((c) => c.monthlyRevenue)).toFixed(4));
    expect(lines[0]!.grossProfit.toFixed(4)).toBe(sum(fixture.channels.map((c) => c.monthlyRevenue.mul(c.contributionMarginPct).div(100))).toFixed(4));
    expect(sum(lines.map((l) => l.loanPrincipal)).toFixed(4)).toBe(sum(finance.installments.map((l) => D(l.principal).neg())).toFixed(4));
    for (let i = 1; i < lines.length; i++) expect(lines[i]!.openingCash.toFixed(4)).toBe(lines[i - 1]!.closingCash.toFixed(4));
  });

  it('vadeli satış tahsilatını erteler', () => {
    const base = computeCashflowProjection(input());
    const prior = D(base[2]!.revenueByChannel.MIGROS!);
    const added = D(900);
    const overrides = new Map([['2026-11', { 'revenue.MIGROS': prior.plus(added).toFixed(4) }]]);
    const changed = computeCashflowProjection(input({ overrides }));
    expect(changed[2]!.collections.toFixed(4)).toBe(base[2]!.collections.toFixed(4));
    expect(changed[4]!.collections.minus(base[4]!.collections).toFixed(4)).toBe(added.toFixed(4));
  });

  it('senaryo çarpanı ciroyu değiştirirken giderleri sabit tutar', () => {
    const [base] = computeCashflowProjection(input());
    const [optimistic] = computeCashflowProjection(input({ scenario: 'optimistic' }));
    const [pessimistic] = computeCashflowProjection(input({ scenario: 'pessimistic' }));
    expect(optimistic!.revenueTotal.toFixed(4)).toBe(base!.revenueTotal.mul('1.15').toFixed(4));
    expect(pessimistic!.revenueTotal.toFixed(4)).toBe(base!.revenueTotal.mul('0.85').toFixed(4));
    expect(optimistic!.fixedExpenses.toFixed(4)).toBe(base!.fixedExpenses.toFixed(4));
  });

  it('duyarlılık tablosunun baz hücresi ilk ayın nakit akışıyla eşleşir', async () => {
    await withRollback(async (tx) => {
      const result = await getSensitivity(tx, '2026-09', 'base');
      const cell = result.marginRevenueGrid.find((row) => row.marginDeltaPts === 0 && row.multiplier === 1);
      expect(cell?.netCashflow.toFixed(4)).toBe(computeCashflowProjection(input())[0]!.netCashflow.toFixed(4));
    });
  });
});

describe('finance/cashflow — applyOverride senaryo izolasyonu (DB, regresyon)', () => {
  it('aynı dönemde bir senaryoya uygulanan override, DİĞER senaryonun override haritasına SIZMAZ — kök neden: mevcut override\'ı okuyan SELECT scenario filtresizdi, ORDER BY da yoktu; aynı dönemde başka bir senaryonun satırı zaten varsa (ki 36 aylık aralıkta 3 senaryo da aynı dönemler için satır taşır) yanlış satırın override\'ını okuyup birleştirip DOĞRU satıra yazabiliyordu', async () => {
    await withRollback(async (tx) => {
      const period = '2028-03'; // seed'in olağan aralığı dışında, temiz bir dönem

      // 1) optimistic: tek başına — hiçbir "yabancı" satır yok, kontrol referansı.
      await applyOverride(tx, { scenario: 'optimistic', period, field: 'otherInflows', value: '111111' }, { months: 36 });
      // 2) base: BU NOKTADA tek "yabancı" aday satır optimistic'inki — eski (hatalı) kod bunu okur,
      // farklı bir alana ('investments') yazınca da eski 'otherInflows' anahtarını beraberinde taşırdı.
      await applyOverride(tx, { scenario: 'base', period, field: 'investments', value: '222222' }, { months: 36 });

      const rows = await tx.select({ scenario: cashflowLines.scenario, overrides: cashflowLines.overrides }).from(cashflowLines).where(eq(cashflowLines.period, period));
      const byScenario = new Map(rows.map((r) => [r.scenario, r.overrides as Record<string, string>]));

      expect(byScenario.get('optimistic')?.otherInflows).toBe('111111.0000');
      expect(byScenario.get('optimistic')?.investments).toBeUndefined();

      expect(byScenario.get('base')?.investments).toBe('222222.0000');
      expect(byScenario.get('base')?.otherInflows).toBeUndefined(); // optimistic'in override'ı sızmamış
    });
  });
});
