import { describe, it, expect } from 'vitest';
import { eq } from 'drizzle-orm';
import { bankAccounts, bankTransactions, cashflowLines, loanInstallments, loans, type Tx } from '@plantero/db';
import { readDebugFixture } from '../../../db/src/seed/_helpers.js';
import { withRollback, suffix } from '../__tests__/helpers.js';
import { D, sum } from '../money.js';
import { applyOverride, computeCashflowProjection, getBreakEven, getSensitivity, periodAtOffset, periodOffset, projectCashflow, type CashflowComputeInput } from './cashflow.js';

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
    openingCash: value('opening_cash'),
    assumptions: {
      weightedMarginPct: value('weighted_margin_pct'),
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
    for (let i = 1; i < lines.length; i++) expect(lines[i]!.openingCash!.toFixed(4)).toBe(lines[i - 1]!.closingCash!.toFixed(4));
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

/** Elle doğrulanabilir küçük senaryo: aylık tahsilat 3000, gider −1500 −300, KDV −300 → akış 900; vergi yok */
function small(overrides: Partial<CashflowComputeInput> = {}): CashflowComputeInput {
  return {
    scenario: 'base', months: 36, startPeriod: '2026-12', openingCash: D(10000),
    assumptions: {
      weightedMarginPct: D(0), netVatPct: D(10), corporateTaxRate: D(0), cashBuffer: D(0),
      scenarioMultiplier: D(1), monthlyGrowthPct: D(0), fixedCostIncreasePct: D(0),
    },
    channels: [{ code: 'A', name: 'A', monthlyRevenue: D(3000), contributionMarginPct: D(50), collectionLagMonths: 0 }],
    fixedExpenseTotal: D(300),
    loanByPeriod: new Map(),
    ...overrides,
  };
}

function installment(period: string, amount: number, status = 'scheduled', paidAt: string | null = null) {
  return { period, interest: D(1), principal: D(amount - 1), status, paidAt };
}

/** Taksitleri hem kredi satırlarına hem ay içi düzeltmeye verir (DB yükleyicisiyle aynı) */
function withLoans(today: string, balanceDate: string | null, installments: ReturnType<typeof installment>[], overrides: Partial<CashflowComputeInput> = {}) {
  const loanByPeriod: CashflowComputeInput['loanByPeriod'] = new Map();
  for (const i of installments) {
    const cur = loanByPeriod.get(i.period);
    loanByPeriod.set(i.period, { interest: i.interest.plus(cur?.interest ?? 0), principal: i.principal.plus(cur?.principal ?? 0) });
  }
  return computeCashflowProjection(small({ startPeriod: today.slice(0, 7), loanByPeriod, balanceTiming: { today, balanceDate, installments }, ...overrides }));
}

describe('finance/cashflow — pencere içinde bulunulan aydan başlar', () => {
  it('başlangıç ayı kayınca aynı ayın ciro, gider ve başabaş rakamları değişmez', () => {
    const all = computeCashflowProjection(input({ months: 60 }));
    for (const startPeriod of ['2026-12', '2027-01', '2027-10']) {
      const shifted = computeCashflowProjection(input({ startPeriod }));
      expect(shifted).toHaveLength(36);
      expect(shifted[0]!.period).toBe(startPeriod);
      expect(shifted[35]!.period).toBe(periodAtOffset(startPeriod, 35));
      expect(shifted[0]!.openingCash!.toFixed(4)).toBe(input().openingCash!.toFixed(4));
      for (const line of shifted) {
        const same = all.find((l) => l.period === line.period)!;
        for (const key of ['revenueTotal', 'collections', 'variableCosts', 'fixedExpenses', 'loanInterest', 'loanPrincipal', 'corporateTax', 'netVat', 'breakEvenRevenue', 'loanOnlyRevenue'] as const) {
          expect(line[key].toFixed(4), `${line.period} ${key}`).toBe(same[key].toFixed(4));
        }
      }
    }
  });

  it('temel ayın öncesine inmez', () => {
    expect(computeCashflowProjection(small({ startPeriod: '2026-01' }))[0]!.period).toBe('2026-09');
  });

  it.each([
    ['ay ortası', '2026-12-10', '-290.3226'],
    ['ayın ilk günü', '2026-12-01', '-29.0323'],
    ['ayın son günü', '2026-12-31', '-900.0000'],
    ['yılbaşı', '2027-01-01', '-29.0323'],
  ])('%s: geçen günlerin payı düşülür (%s)', (_name, today, expected) => {
    const lines = withLoans(today, today, []);
    expect(lines[0]!.period).toBe(today.slice(0, 7));
    expect(lines[35]!.period).toBe(periodAtOffset(today.slice(0, 7), 35));
    expect(lines[0]!.monthAdjustment.toFixed(4)).toBe(expected);
    expect(lines[0]!.netCashflow.toFixed(4)).toBe(D(900).plus(expected).toFixed(4));
    expect(lines[0]!.closingCash!.toFixed(4)).toBe(D(10900).plus(expected).toFixed(4));
    // Ciro ve gider satırları tam ay kalır; sonraki aylarda düzeltme yoktur.
    expect(lines[0]!.collections.toFixed(4)).toBe('3000.0000');
    expect(lines.slice(1).every((l) => l.monthAdjustment.isZero())).toBe(true);
  });

  it('geçen aydan kalan bakiyede bu ayın tamamı hesaplanır; tarihsiz bakiye bugün sayılır', () => {
    expect(withLoans('2026-12-10', '2026-11-28', [])[0]!.monthAdjustment.toFixed(4)).toBe('0.0000');
    expect(withLoans('2026-12-10', null, [])[0]!.monthAdjustment.toFixed(4)).toBe('-290.3226');
    expect(withLoans('2026-12-20', '2026-12-10', [])[0]!.monthAdjustment.toFixed(4)).toBe('-290.3226');
  });

  it('bilinmeyen bakiye: açılış ve kapanış null, diğer satırlar hesaplanır', () => {
    const lines = withLoans('2026-12-10', null, [], { openingCash: null });
    expect(lines.every((l) => l.openingCash === null && l.closingCash === null)).toBe(true);
    expect(lines[0]!.netCashflow.toFixed(4)).toBe('609.6774');
    expect(lines[1]!.netCashflow.toFixed(4)).toBe('900.0000');
  });

  it('eksi bakiyeden zincir yürür', () => {
    const lines = withLoans('2026-12-31', '2026-12-31', [], { openingCash: D(-1000) });
    expect(lines[0]!.closingCash!.toFixed(4)).toBe('-1000.0000');
    expect(lines[2]!.closingCash!.toFixed(4)).toBe('800.0000');
  });

  it('ödenmiş, gecikmiş ve vadesinden önce ödenmiş taksitler bir kez sayılır', () => {
    const lines = withLoans('2026-12-10', '2026-12-10', [
      installment('2026-11', 110, 'overdue'),
      installment('2026-11', 70), // ödenmemiş (scheduled) eski taksit de gecikmiştir
      installment('2026-11', 220, 'paid', '2026-11-05'),
      installment('2026-11', 30, 'paid', '2026-12-15'), // bakiyeden sonra ödendi → hâlâ düşülecek
      installment('2026-12', 41, 'paid', '2026-12-10'),
      installment('2026-12', 52, 'paid', '2026-12-11'), // bakiyeye yansımamış
      installment('2026-12', 13, 'paid', null), // tarihsiz ödeme yansımış sayılır
      installment('2027-02', 63, 'paid', '2026-12-01'),
      installment('2027-03', 80),
    ]);
    const [dec, jan, feb, mar] = lines;
    // 41 + 13 (yansımış) − (110 + 70 + 30) (gecikmiş) − 900 × 10/31
    expect(dec!.monthAdjustment.toFixed(4)).toBe('-446.3226');
    expect(dec!.loanInterest.plus(dec!.loanPrincipal).toFixed(4)).toBe('-106.0000');
    expect(dec!.netCashflow.toFixed(4)).toBe('347.6774');
    expect(jan!.monthAdjustment.toFixed(4)).toBe('0.0000');
    // Önceden ödenen taksit: kredi satırı tam, düzeltme geri ekler; nakit ikinci kez azalmaz.
    expect(feb!.loanInterest.plus(feb!.loanPrincipal).toFixed(4)).toBe('-63.0000');
    expect(feb!.monthAdjustment.toFixed(4)).toBe('63.0000');
    expect(feb!.netCashflow.toFixed(4)).toBe('900.0000');
    expect(mar!.netCashflow.toFixed(4)).toBe('820.0000');
  });

  it('taksidin ödenmesi başabaş hedefini değiştirmez', () => {
    const unpaid = withLoans('2026-12-10', '2026-12-10', [installment('2026-12', 41)]);
    const paid = withLoans('2026-12-10', '2026-12-10', [installment('2026-12', 41, 'paid', '2026-12-05')]);
    expect(paid[0]!.breakEvenRevenue.toFixed(4)).toBe(unpaid[0]!.breakEvenRevenue.toFixed(4));
    expect(paid[0]!.netCashflow.minus(unpaid[0]!.netCashflow).toFixed(4)).toBe('41.0000');
  });

  it('bu aya girilen diğer giriş ve yatırım tam eklenir', () => {
    const lines = withLoans('2026-12-31', '2026-12-31', [], { overrides: new Map([['2026-12', { otherInflows: '500', investments: '-200' }]]) });
    expect(lines[0]!.netCashflow.toFixed(4)).toBe('300.0000');
  });

  it('geçmiş aya elle girilen ciro vadeli tahsilatı etkilemeyi sürdürür', () => {
    const channels = [{ code: 'A', name: 'A', monthlyRevenue: D(3000), contributionMarginPct: D(50), collectionLagMonths: 2 }];
    const lines = withLoans('2026-12-10', '2026-12-10', [], { channels, overrides: new Map([['2026-10', { 'revenue.A': '5000' }]]) });
    expect(lines[0]!.period).toBe('2026-12');
    expect(lines[0]!.revenueTotal.toFixed(4)).toBe('3000.0000');
    expect(lines[0]!.collections.toFixed(4)).toBe('5000.0000');
  });

  it('zincir kopmaz ve net akış, düzeltme dahil satırların toplamıdır', () => {
    const lines = computeCashflowProjection(input({ startPeriod: '2026-12', balanceTiming: { today: '2026-12-10', balanceDate: '2026-12-10', installments: [installment('2026-11', 100)] } }));
    lines.forEach((l, i) => {
      const rows = sum([l.collections, l.variableCosts, l.fixedExpenses, l.loanInterest, l.loanPrincipal, l.corporateTax, l.netVat, l.otherInflows, l.investments, l.monthAdjustment]);
      // Satırlar tek tek 4 haneye yuvarlanır; fark kuruşun altında kalmalı.
      expect(l.netCashflow.minus(rows).abs().lt('0.001'), l.period).toBe(true);
      expect(l.closingCash!.minus(l.openingCash!.plus(l.netCashflow)).abs().lt('0.001'), l.period).toBe(true);
      if (i > 0) expect(l.openingCash!.toFixed(4)).toBe(lines[i - 1]!.closingCash!.toFixed(4));
    });
  });
});

/** Yerel veriden bağımsız banka bakiyesi: mevcut hesaplar geri alınan transaction içinde pasifleştirilir */
async function onlyBalance(tx: Tx, balance: string | null, date = '2026-12-10') {
  await tx.update(bankAccounts).set({ isActive: false });
  if (balance === null) return;
  await tx.insert(bankAccounts).values({ code: `CF-${suffix()}`, bankName: 'Test Banka', accountCode: '102', currency: 'TRY', statementBalance: balance, statementBalanceAt: new Date(`${date}T12:00:00+03:00`) });
}

describe('finance/cashflow — veritabanı katmanı', () => {
  it('pencere içinde bulunulan aydan başlar, açılış banka toplamıdır', async () => {
    await withRollback(async (tx) => {
      await onlyBalance(tx, '-1234.5000');
      const lines = await projectCashflow(tx, 'base', { persist: false, today: '2026-12-15' });
      expect(lines).toHaveLength(36);
      expect([lines[0]!.period, lines[35]!.period]).toEqual(['2026-12', '2029-11']);
      expect(lines[0]!.openingCash!.toFixed(4)).toBe('-1234.5000');
      expect((await projectCashflow(tx, 'base', { persist: false, today: '2026-08-10' }))[0]!.period).toBe('2026-09');
    });
  });

  it('taksit durumu ve ödeme tarihi kredi takviminden okunur', async () => {
    await withRollback(async (tx) => {
      await onlyBalance(tx, '1000');
      await tx.delete(loanInstallments);
      const [loan] = await tx.insert(loans).values({
        code: `L-${suffix()}`, bankName: 'Test Banka', productName: 'Test', principal: '1000', openedAt: '2026-09-01', termMonths: 12,
        monthlyRatePct: '2', monthlyInstallment: '100', paymentDay: 5, remainingPrincipal: '1000', remainingInstallments: 4,
      }).returning();
      const rows = [
        { period: '2026-11', amount: '110', status: 'overdue', paidAt: null },
        { period: '2026-12', amount: '41', status: 'paid', paidAt: '2026-12-05' },
        { period: '2027-02', amount: '63', status: 'paid', paidAt: '2026-12-01' },
      ];
      await tx.insert(loanInstallments).values(rows.map((r, i) => ({
        loanId: loan!.id, seq: i + 1, dueDate: `${r.period}-05`, period: r.period, installment: r.amount, interest: '0', principal: r.amount, remainingAfter: '0', status: r.status, paidAt: r.paidAt,
      })));

      const [dec, , feb] = await projectCashflow(tx, 'base', { persist: false, today: '2026-12-10' });
      const flows = sum([dec!.collections, dec!.variableCosts, dec!.fixedExpenses, dec!.corporateTax, dec!.netVat]);
      expect(dec!.monthAdjustment.toFixed(2)).toBe(D(41).minus(110).minus(flows.mul(10).div(31)).toFixed(2));
      expect(feb!.monthAdjustment.toFixed(4)).toBe('63.0000');
    });
  });

  it('ödeme, çıktığı hesabın bakiyesi o günü kapsamıyorsa geri eklenmez', async () => {
    await withRollback(async (tx) => {
      await onlyBalance(tx, '1000', '2026-12-25');
      await tx.delete(loanInstallments);
      const [loan] = await tx.insert(loans).values({
        code: `L-${suffix()}`, bankName: 'Test Banka', productName: 'Test', principal: '1000', openedAt: '2026-09-01', termMonths: 12,
        monthlyRatePct: '2', monthlyInstallment: '100', paymentDay: 5, remainingPrincipal: '1000', remainingInstallments: 4,
      }).returning();
      const payFrom = async (seq: number, currency: string, balanceDate: string, amount: string) => {
        const [account] = await tx.insert(bankAccounts).values({
          code: `CF-${suffix()}`, bankName: 'Test Banka', accountCode: '102', currency, statementBalance: '0', statementBalanceAt: new Date(`${balanceDate}T12:00:00+03:00`),
        }).returning();
        const [payment] = await tx.insert(bankTransactions).values({ bankAccountId: account!.id, externalRef: `CF-${suffix()}`, txDate: '2026-12-20', amount: `-${amount}`, description: 'Taksit' }).returning();
        await tx.insert(loanInstallments).values({
          loanId: loan!.id, seq, dueDate: '2026-12-20', period: '2026-12', installment: amount, interest: '0', principal: amount, remainingAfter: '0', status: 'paid', paidAt: '2026-12-20', bankTransactionId: payment!.id,
        });
      };
      await payFrom(1, 'TRY', '2026-12-10', '41'); // ekstresi ödemeden eski: para bakiyeden henüz düşmedi
      await payFrom(2, 'TRY', '2026-12-20', '52');
      await payFrom(3, 'EUR', '2026-12-10', '13'); // açılışa girmeyen hesap genel tarihe göre değerlendirilir

      const [dec] = await projectCashflow(tx, 'base', { persist: false, today: '2026-12-25' });
      const flows = sum([dec!.collections, dec!.variableCosts, dec!.fixedExpenses, dec!.corporateTax, dec!.netVat]);
      expect(dec!.monthAdjustment.toFixed(2)).toBe(D(52).plus(13).minus(flows.mul(25).div(31)).toFixed(2));
    });
  });

  it('kalıcılaştırma yalnızca pencereyi yazar; geçmiş ayın satırı, gerçekleşenleri ve override\'ı korunur', async () => {
    await withRollback(async (tx) => {
      await onlyBalance(tx, null);
      const past = { revenueTotal: '123', closingCash: '456', actualRevenue: '789', overrides: { otherInflows: '5' } };
      await tx.insert(cashflowLines).values({ period: '2026-10', scenario: 'base', ...past })
        .onConflictDoUpdate({ target: [cashflowLines.scenario, cashflowLines.period], set: past });

      await projectCashflow(tx, 'base', { persist: true, today: '2027-01-10' });

      const rows = await tx.select().from(cashflowLines).where(eq(cashflowLines.scenario, 'base'));
      const byPeriod = new Map(rows.map((r) => [r.period, r]));
      expect(byPeriod.get('2026-10')).toMatchObject({ revenueTotal: '123.0000', closingCash: '456.0000', actualRevenue: '789.0000', overrides: { otherInflows: '5' } });
      // Bakiye bilinmiyor: NOT NULL kolonda varsayılan değer kalır.
      expect(byPeriod.get('2027-01')!.closingCash).toBe('0.0000');
    });
  });

  it('geçmiş ayın başabaşı başlangıç ayından bağımsızdır; hesaplanmayan dönem hata verir', async () => {
    await withRollback(async (tx) => {
      const then = await getBreakEven(tx, '2026-09', 'base', { today: '2026-09-15' });
      const later = await getBreakEven(tx, '2026-09', 'base', { today: '2027-01-15' });
      expect(later.targetRevenue.toFixed(4)).toBe(then.targetRevenue.toFixed(4));
      for (const period of ['2026-08', '2035-01']) {
        await expect(getBreakEven(tx, period, 'base', { today: '2027-01-15' })).rejects.toThrow('hesaplanamıyor');
        await expect(getSensitivity(tx, period, 'base', { today: '2027-01-15' })).rejects.toThrow('hesaplanamıyor');
      }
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
