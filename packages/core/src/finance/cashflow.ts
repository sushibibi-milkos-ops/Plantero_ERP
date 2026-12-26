import { and, eq } from 'drizzle-orm';
import { bankAccounts, bankTransactions, cashflowAssumptions, channelAssumptions, salesChannels, fixedExpenses, loanInstallments, cashflowLines, type DbOrTx } from '@plantero/db';
import { D, ONE, ZERO, max as maxDecimal, round4, toDb, sum, type Decimal } from '../money.js';
import { businessDate } from '../dates.js';
import { ValidationError } from '../auth/errors.js';
import { getChannelRevenue, sumRevenue } from '../sales/revenue.js';
import { getCashPosition } from './cashPosition.js';

/**
 * Dosyadan veya veritabanından gelen varsayımlarla nakit akışı hesaplanır.
 * Excel satır eşlemesi (kaynak: packages/db/src/import/nakitakisi.ts + Varsayımlar/Kredi Takvimi):
 *  - satır 7-10 (kanal ciroları)  → `revenueByChannel` = kanal_aylık_ciro × senaryo çarpanı × (1+aylık büyüme)^ay
 *  - satır 11 (TOPLAM CİRO)       → `revenueTotal`
 *  - satır 12 (Tahsilat)          → `collections` = Σ kanal geliri[ay − tahsilat vadesi (ay)] (vade öncesi ilk aya sabitlenir)
 *  - satır 13 (Değişken gider)    → `variableCosts` = −Σ ciro_kanal × (1 − katkı marjı%)
 *  - satır 14 (BRÜT KÂR)          → `grossProfit`
 *  - satır 18-32 (Sabit giderler) → `fixedExpenses` = −Σ aylık sabit gider × (1+yıllık artış%)^yıl_indeksi
 *  - satır 34 (FAVÖK)             → `ebitda`
 *  - satır 36 (Kredi faizi+BSMV)  → `loanInterest` = −Σ(loan_installments.interest, period)
 *  - satır 38 (Kurumlar vergisi)  → `corporateTax` = −MAX(0, FAVÖK+faiz) × vergi oranı
 *  - satır 41 (Kredi anapara)     → `loanPrincipal` = −Σ(loan_installments.principal, period)
 *  - satır 42 (Net KDV)           → `netVat` = −TOPLAM CİRO × net KDV%
 *  - satır 43-44 (Diğer/Yatırım)  → `otherInflows` / `investments` (elle girilir — mavi hücre override)
 *  - Excel'de yok (Ay içi düzeltme)→ `monthAdjustment` = banka bakiyesine zaten yansımış kısım ve gecikmiş taksitler
 *  - satır 45 (NET NAKİT AKIŞI)   → `netCashflow` = tahsilat+değişken+sabit+faiz+vergi+anapara+KDV+diğer+yatırım+düzeltme
 *  - satır 46-47 (Dönem başı/sonu)→ `openingCash` / `closingCash` (zincirleme: bir sonraki ayın açılışı bu ayın kapanışı)
 *  - satır 49 (HEDEF CİRO)        → `breakEvenRevenue`
 */

export type Scenario = 'base' | 'optimistic' | 'pessimistic';
export const SCENARIOS: readonly Scenario[] = ['base', 'optimistic', 'pessimistic'];
export const SCENARIO_LABELS: Record<Scenario, string> = { base: 'Baz', optimistic: 'İyimser', pessimistic: 'Kötümser' };
/**
 * Excel'in kendi `scenario_multiplier` varsayımı (Varsayımlar!B9) tek bir "mevcut ciro" senaryosu
 * taşır — üç ayrı senaryo (base/optimistic/pessimistic) Excel'de yoktu, modül sözleşmesi ekranda üç
 * senaryo seçici ister. Karar (rapor edilmiştir): senaryolar Excel'in kendi çarpanının ÜZERİNE
 * çarpımsal bir düzeltme uygular — base = ×1 (Excel'i birebir üretir, testin dayanağı budur),
 * optimistic = ×1,15, pessimistic = ×0,85. `Varsayımlar!B9` (assumptions ekranından değiştirilebilir)
 * her üç senaryoyu da birlikte ölçekler.
 */
const SCENARIO_FACTOR: Record<Scenario, string> = { base: '1', optimistic: '1.15', pessimistic: '0.85' };

export const PROJECTION_MONTHS = 36;
/** Excel'in ilk ayı: büyüme, yıllık gider artışı ve tahsilat vadesi buradan sayılır (gösterilen ilk ay değil) */
export const PROJECTION_START_PERIOD = '2026-09';

function parsePeriod(period: string): { y: number; m: number } {
  const [yStr, mStr] = period.split('-');
  return { y: Number(yStr), m: Number(mStr) };
}

/** `startPeriod`'dan `offset` ay sonrası (`YYYY-MM`) */
export function periodAtOffset(startPeriod: string, offset: number): string {
  const { y, m } = parsePeriod(startPeriod);
  const total = y * 12 + (m - 1) + offset;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  return `${ny}-${String(nm).padStart(2, '0')}`;
}

/** İki dönem arası ay farkı (`period` − `startPeriod`) */
export function periodOffset(startPeriod: string, period: string): number {
  const a = parsePeriod(startPeriod);
  const b = parsePeriod(period);
  return b.y * 12 + b.m - (a.y * 12 + a.m);
}

export function daysInMonth(period: string): number {
  const { y, m } = parsePeriod(period);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/* ------------------------------------------------------------------ */
/* Saf hesaplama motoru                                                 */
/* ------------------------------------------------------------------ */

export type ChannelAssumptionInput = { code: string; name: string; monthlyRevenue: Decimal; contributionMarginPct: Decimal; collectionLagMonths: number };

export type CashflowAssumptionsInput = {
  weightedMarginPct: Decimal;
  netVatPct: Decimal;
  corporateTaxRate: Decimal;
  cashBuffer: Decimal;
  scenarioMultiplier: Decimal;
  monthlyGrowthPct: Decimal;
  fixedCostIncreasePct: Decimal;
};

/** Dönem (`YYYY-MM`) → düz anahtar/değer override haritası: `revenue.<kanalKodu>`, `otherInflows`, `investments` */
export type CashflowOverrideMap = Map<string, Record<string, string>>;

export type InstallmentTimingInput = {
  period: string; interest: Decimal; principal: Decimal; status: string; paidAt: string | null;
  /** Ödemenin çıktığı TL hesabının bakiye tarihi; bilinmiyorsa genel bakiye tarihi kullanılır */
  accountBalanceDate?: string | null;
};

export type BalanceTimingInput = {
  today: string;
  /** Banka bakiyesinin tarihi; null ise bugün kabul edilir */
  balanceDate: string | null;
  installments: InstallmentTimingInput[];
};

export type CashflowComputeInput = {
  scenario: Scenario;
  months?: number;
  /** Dönen pencerenin ve nakit zincirinin ilk ayı; temel ayın öncesine inmez */
  startPeriod?: string;
  /** İlk ayın açılışı; null = banka bakiyesi bilinmiyor */
  openingCash: Decimal | null;
  /** Verilmezse ay içi düzeltme uygulanmaz */
  balanceTiming?: BalanceTimingInput;
  assumptions: CashflowAssumptionsInput;
  channels: ChannelAssumptionInput[];
  fixedExpenseTotal: Decimal;
  loanByPeriod: Map<string, { interest: Decimal; principal: Decimal }>;
  overrides?: CashflowOverrideMap;
};

export type CashflowLine = {
  period: string;
  scenario: Scenario;
  revenueByChannel: Record<string, string>;
  revenueTotal: Decimal;
  collections: Decimal;
  variableCosts: Decimal;
  grossProfit: Decimal;
  fixedExpenses: Decimal;
  ebitda: Decimal;
  loanInterest: Decimal;
  loanPrincipal: Decimal;
  corporateTax: Decimal;
  netVat: Decimal;
  otherInflows: Decimal;
  investments: Decimal;
  monthAdjustment: Decimal;
  netCashflow: Decimal;
  openingCash: Decimal | null;
  closingCash: Decimal | null;
  breakEvenRevenue: Decimal;
  /** Excel satır 50 "Sadece kredi taksitlerinin gerektirdiği ciro" (taksit ÷ ağırlıklı marj) */
  loanOnlyRevenue: Decimal;
};

/** Tek bir dönem için hedef ciro (Excel satır 49) — `computeCashflowProjection` ve `getSensitivity` paylaşır */
function breakEvenFormula(opts: { fixedExpensesMag: Decimal; loanInterestMag: Decimal; loanPrincipalMag: Decimal; cashBuffer: Decimal; marginWeighted: Decimal; taxRate: Decimal; netVatPct: Decimal }): Decimal {
  const denom = opts.marginWeighted.mul(ONE.minus(opts.taxRate)).minus(opts.netVatPct);
  if (!denom.gt(0)) return ZERO;
  const numerator = opts.loanPrincipalMag.plus(opts.cashBuffer).plus(opts.fixedExpensesMag.plus(opts.loanInterestMag).mul(ONE.minus(opts.taxRate)));
  return numerator.div(denom);
}

/**
 * Excel satır 50 "Sadece kredi taksitlerinin gerektirdiği ciro" (taksit ÷ ağırlıklı marj) —
 * `=IF(Varsayımlar!$B$5>0,(-B36-B41)/Varsayımlar!$B$5,0)`. `breakEvenFormula` ile aynı `marginWeighted`
 * girdisini paylaşır (bkz. `deriveWeightedMarginPct` yorumu — kök neden düzeltmesi burada da geçerli).
 */
function loanOnlyRevenueFormula(loanInterestMag: Decimal, loanPrincipalMag: Decimal, marginWeighted: Decimal): Decimal {
  if (!marginWeighted.gt(0)) return ZERO;
  return loanInterestMag.plus(loanPrincipalMag).div(marginWeighted);
}

/**
 * Excel `Varsayımlar!C37` — kanal cirolarıyla ağırlıklı ortalama katkı marjı (yüzde birimi, 0-100):
 * `=SUMPRODUCT(B33:B36,C33:C36)/SUM(B33:B36)`. `Varsayımlar!$B$5` (=C37) HER ZAMAN bu statik kanal
 * tablosundan türetilir — dönem/senaryo/büyüme/override'dan etkilenmez (satır 49/50 formülleri de
 * `$B$5`'i sabit referans olarak kullanır, o ayın kendi cirosunu değil).
 *
 * KÖK NEDEN NOTU (P0 düzeltmesi — Eyl 2026 hedef ciro 0,95 TL sapması): `cashflow_assumptions.value`
 * kolonu `numeric(18,4)` (şema dondurulmuş, packages/db/src/schema/_common.ts `qty()`) — Excel'in tam
 * hassasiyetli, periyodik ondalıklı sonucunu (0,496969696969697…) 4 haneye yuvarlar (49,6970 ↔ 49,69696969696970).
 * Bu ~0,00003 puanlık fark `breakEvenFormula`'nın paydasında (~0,373) bölünerek ~30 kat büyütülüyor ve
 * Eyl 2026 hedef cirosunda 0,95 TL, "sadece taksit cirosu" satırında ~1,86 TL sapmaya yol açıyordu
 * (kanıt: bkz. proje raporu / commit mesajı — Python/Decimal ile Excel formül zinciri hücre hücre
 * doğrulandı, DB'deki `weighted_margin_pct=örnek değer` değeriyle üretilen sonuç raporlanan hatalı
 * 1.560.716,5295 TL ile ±0,0001 TL içinde eşleşiyor). `channel_assumptions.monthlyRevenue`/
 * `contributionMarginPct` ise `numeric(18,4)` olsa da Excel'deki girdi değerleri zaten tam sayı/kesirsiz
 * (84000,0000 TL, %40,0000 vb.) — bu yüzden kayıpsız TAŞINABİLİR. Çözüm: ağırlıklı marjı DB'nin
 * yuvarlanmış `weighted_margin_pct` alanından OKUMAK yerine, Excel'in kendi formülü gibi HER ZAMAN
 * kanal tablosundan TÜRETMEK — `assumptions.weightedMarginPct` alanı artık hesaplamada KULLANILMAZ
 * (yalnızca DB'de saklı bilgi amaçlı bir alan olarak kalır; `/finans` "Varsayımlar" drawer'ından da
 * kaldırıldı — düzenlenmesi artık hesaba hiçbir etki yapmaz, kanal tablosu tek kaynak).
 */
export function deriveWeightedMarginPct(channels: ChannelAssumptionInput[]): Decimal {
  const totalRevenue = sum(channels.map((c) => c.monthlyRevenue));
  if (!totalRevenue.gt(0)) return ZERO;
  const weighted = sum(channels.map((c) => c.monthlyRevenue.mul(c.contributionMarginPct)));
  return weighted.div(totalRevenue);
}

/**
 * Banka bakiyesinde zaten bulunan hareket ikinci kez sayılmasın, bulunmayan eski taksit de unutulmasın diye
 * döneme düşen nakit düzeltmesi. Gider ve kredi satırları tam kalır: başabaş hedefi ödeme yapılınca değişmez.
 * Vadesinden önce ödenen taksit kendi ayında geri eklenir (o güne kadar bakiyeden zaten düşmüştür).
 */
function balanceAdjuster(timing: BalanceTimingInput | undefined): (period: string, monthFlows: Decimal) => Decimal {
  if (!timing) return () => ZERO;
  const current = timing.today.slice(0, 7);
  const asOf = timing.balanceDate && timing.balanceDate < timing.today ? timing.balanceDate : timing.today;
  // Geçen aydan kalan bakiyede bu ayın tamamı henüz gerçekleşmemiştir.
  const elapsedDays = asOf.startsWith(current) ? Number(asOf.slice(8, 10)) : 0;
  // Hesapların ekstre günleri farklı olabilir: ödeme, ancak çıktığı hesabın bakiyesi o günü kapsıyorsa düşmüştür.
  const isReflected = (i: InstallmentTimingInput) => i.status === 'paid' && (i.paidAt === null || i.paidAt <= (i.accountBalanceDate ?? asOf));
  const total = (rows: InstallmentTimingInput[]) => sum(rows.map((i) => i.interest.plus(i.principal)));
  const overdue = total(timing.installments.filter((i) => i.period < current && !isReflected(i)));

  return (period, monthFlows) => {
    if (period < current) return ZERO;
    const reflected = total(timing.installments.filter((i) => i.period === period && isReflected(i)));
    if (period > current) return reflected;
    return reflected.minus(overdue).minus(monthFlows.mul(elapsedDays).div(daysInMonth(current)));
  };
}

/**
 * Saf projeksiyon motoru — DB'ye dokunmaz. Excel'in "Nakit Akışı" satırlarını temel aydan yürüterek üretir,
 * `startPeriod`'dan itibaren `months` ayı döner. Böylece bir ayın ciro, gider ve başabaş rakamı başlangıç
 * ayına göre değişmez; yalnızca nakit zinciri (açılış → kapanış) `startPeriod`'da başlar.
 */
export function computeCashflowProjection(input: CashflowComputeInput): CashflowLine[] {
  const months = input.months ?? PROJECTION_MONTHS;
  const startPeriod = input.startPeriod && input.startPeriod > PROJECTION_START_PERIOD ? input.startPeriod : PROJECTION_START_PERIOD;
  const firstIndex = periodOffset(PROJECTION_START_PERIOD, startPeriod);
  const adjust = balanceAdjuster(input.balanceTiming);
  const a = input.assumptions;
  const scenarioFactor = D(SCENARIO_FACTOR[input.scenario]).mul(a.scenarioMultiplier);
  const growth = a.monthlyGrowthPct.div(100);
  const fixedIncrease = a.fixedCostIncreasePct.div(100);
  // Excel Varsayımlar!$B$5 (=C37) — DB'nin 4 haneye yuvarlanmış `weighted_margin_pct` alanı DEĞİL,
  // kanal tablosundan tam hassasiyetle türetilir (bkz. `deriveWeightedMarginPct` yorumu, P0 kök neden).
  const marginWeighted = deriveWeightedMarginPct(input.channels).div(100);
  const netVatPct = a.netVatPct.div(100);
  const taxRate = a.corporateTaxRate.div(100);

  // Kanal başına aylık gelir geçmişi: tahsilat vadesi (collectionLagMonths) her zaman ≥ 0 olduğundan
  // sıralı ilerleyişte kaynak ay her zaman zaten hesaplanmış olur (Excel'in INDEX/MATCH'iyle aynı sonuç).
  const revenueHistory = new Map<string, Decimal[]>(input.channels.map((c) => [c.code, []]));

  const lines: CashflowLine[] = [];
  let openingCash = input.openingCash;

  for (let m = 0; m < firstIndex + months; m++) {
    const period = periodAtOffset(PROJECTION_START_PERIOD, m);
    const yearIndex = Math.floor(m / 12);
    const override = input.overrides?.get(period) ?? {};

    const revenueByChannel: Record<string, string> = {};
    let revenueTotal = ZERO;
    let variableCosts = ZERO;
    for (const c of input.channels) {
      const overrideVal = override[`revenue.${c.code}`];
      const revenue = overrideVal !== undefined ? D(overrideVal) : c.monthlyRevenue.mul(scenarioFactor).mul(ONE.plus(growth).pow(m));
      revenueByChannel[c.code] = toDb(revenue);
      revenueHistory.get(c.code)!.push(revenue);
      revenueTotal = revenueTotal.plus(revenue);
      variableCosts = variableCosts.minus(revenue.mul(ONE.minus(c.contributionMarginPct.div(100))));
    }

    let collections = ZERO;
    for (const c of input.channels) {
      const hist = revenueHistory.get(c.code)!;
      const srcIndex = Math.max(0, m - c.collectionLagMonths);
      collections = collections.plus(hist[srcIndex] ?? ZERO);
    }
    // Pencereden önceki aylar yalnızca vadeli tahsilat için ciro geçmişi üretir.
    if (m < firstIndex) continue;

    const grossProfit = revenueTotal.plus(variableCosts);
    const fixedExpensesLine = input.fixedExpenseTotal.neg().mul(ONE.plus(fixedIncrease).pow(yearIndex));
    const ebitda = grossProfit.plus(fixedExpensesLine);
    const loan = input.loanByPeriod.get(period);
    const loanInterest = (loan?.interest ?? ZERO).neg();
    const loanPrincipal = (loan?.principal ?? ZERO).neg();
    const pretax = ebitda.plus(loanInterest);
    const corporateTax = maxDecimal(pretax, ZERO).neg().mul(taxRate);
    const netVat = revenueTotal.neg().mul(netVatPct);
    const otherInflows = override.otherInflows !== undefined ? D(override.otherInflows) : ZERO;
    const investments = override.investments !== undefined ? D(override.investments) : ZERO;

    // Elle girilen "diğer giriş" ve "yatırım" henüz gerçekleşmemiş sayılır, gün payına bölünmez.
    const monthAdjustment = round4(adjust(period, collections.plus(variableCosts).plus(fixedExpensesLine).plus(corporateTax).plus(netVat)));
    const netCashflow = collections.plus(variableCosts).plus(fixedExpensesLine).plus(loanInterest).plus(corporateTax).plus(loanPrincipal).plus(netVat).plus(otherInflows).plus(investments).plus(monthAdjustment);
    const closingCash: Decimal | null = openingCash === null ? null : openingCash.plus(netCashflow);

    const breakEvenRevenue = breakEvenFormula({
      fixedExpensesMag: fixedExpensesLine.neg(),
      loanInterestMag: loanInterest.neg(),
      loanPrincipalMag: loanPrincipal.neg(),
      cashBuffer: a.cashBuffer,
      marginWeighted,
      taxRate,
      netVatPct,
    });
    const loanOnlyRevenue = loanOnlyRevenueFormula(loanInterest.neg(), loanPrincipal.neg(), marginWeighted);

    lines.push({
      period,
      scenario: input.scenario,
      revenueByChannel,
      revenueTotal: round4(revenueTotal),
      collections: round4(collections),
      variableCosts: round4(variableCosts),
      grossProfit: round4(grossProfit),
      fixedExpenses: round4(fixedExpensesLine),
      ebitda: round4(ebitda),
      loanInterest: round4(loanInterest),
      loanPrincipal: round4(loanPrincipal),
      corporateTax: round4(corporateTax),
      netVat: round4(netVat),
      otherInflows: round4(otherInflows),
      investments: round4(investments),
      monthAdjustment,
      netCashflow: round4(netCashflow),
      openingCash: openingCash === null ? null : round4(openingCash),
      closingCash: closingCash === null ? null : round4(closingCash),
      breakEvenRevenue: round4(breakEvenRevenue),
      loanOnlyRevenue: round4(loanOnlyRevenue),
    });

    openingCash = closingCash;
  }

  return lines;
}

/* ------------------------------------------------------------------ */
/* DB'ye bağlı katman                                                   */
/* ------------------------------------------------------------------ */

async function loadAssumptionsMap(tx: DbOrTx): Promise<Map<string, Decimal>> {
  const rows = await tx.select().from(cashflowAssumptions);
  return new Map(rows.map((r) => [r.key, D(r.value)]));
}

function assumptionsFromMap(map: Map<string, Decimal>): CashflowAssumptionsInput {
  const get = (k: string) => map.get(k) ?? ZERO;
  return {
    weightedMarginPct: get('weighted_margin_pct'),
    netVatPct: get('net_vat_pct'),
    corporateTaxRate: get('corporate_tax_rate'),
    cashBuffer: get('cash_buffer'),
    scenarioMultiplier: get('scenario_multiplier'),
    monthlyGrowthPct: get('monthly_growth_pct'),
    fixedCostIncreasePct: get('fixed_cost_increase_pct'),
  };
}

async function loadChannels(tx: DbOrTx): Promise<ChannelAssumptionInput[]> {
  const rows = await tx
    .select({
      code: salesChannels.code,
      name: salesChannels.name,
      monthlyRevenue: channelAssumptions.monthlyRevenue,
      contributionMarginPct: channelAssumptions.contributionMarginPct,
      collectionLagMonths: channelAssumptions.collectionLagMonths,
    })
    .from(channelAssumptions)
    .innerJoin(salesChannels, eq(salesChannels.id, channelAssumptions.channelId))
    .orderBy(salesChannels.sortOrder);
  return rows.map((r) => ({ code: r.code, name: r.name, monthlyRevenue: D(r.monthlyRevenue), contributionMarginPct: D(r.contributionMarginPct), collectionLagMonths: r.collectionLagMonths }));
}

async function loadFixedExpenseTotal(tx: DbOrTx): Promise<Decimal> {
  const rows = await tx.select({ monthlyAmount: fixedExpenses.monthlyAmount }).from(fixedExpenses).where(eq(fixedExpenses.isActive, true));
  return sum(rows.map((r) => r.monthlyAmount));
}

async function loadInstallments(tx: DbOrTx): Promise<InstallmentTimingInput[]> {
  const rows = await tx
    .select({ period: loanInstallments.period, interest: loanInstallments.interest, principal: loanInstallments.principal, status: loanInstallments.status, paidAt: loanInstallments.paidAt, statementBalanceAt: bankAccounts.statementBalanceAt })
    .from(loanInstallments)
    .leftJoin(bankTransactions, eq(bankTransactions.id, loanInstallments.bankTransactionId))
    // Yalnızca açılış toplamına giren hesaplar (bkz. getCashPosition)
    .leftJoin(bankAccounts, and(eq(bankAccounts.id, bankTransactions.bankAccountId), eq(bankAccounts.isActive, true), eq(bankAccounts.currency, 'TRY')));
  return rows.map(({ statementBalanceAt, ...r }) => ({
    ...r, interest: D(r.interest), principal: D(r.principal), accountBalanceDate: statementBalanceAt ? businessDate(statementBalanceAt) : null,
  }));
}

function loanTotalsByPeriod(rows: InstallmentTimingInput[]): Map<string, { interest: Decimal; principal: Decimal }> {
  const map = new Map<string, { interest: Decimal; principal: Decimal }>();
  for (const r of rows) {
    const cur = map.get(r.period) ?? { interest: ZERO, principal: ZERO };
    map.set(r.period, { interest: cur.interest.plus(r.interest), principal: cur.principal.plus(r.principal) });
  }
  return map;
}

async function loadOverrides(tx: DbOrTx, scenario: Scenario): Promise<CashflowOverrideMap> {
  const rows = await tx.select({ period: cashflowLines.period, overrides: cashflowLines.overrides }).from(cashflowLines).where(eq(cashflowLines.scenario, scenario));
  const map: CashflowOverrideMap = new Map();
  for (const r of rows) {
    const o = (r.overrides ?? {}) as Record<string, string>;
    if (Object.keys(o).length) map.set(r.period, o);
  }
  return map;
}

/**
 * DB'den saf motorun girdisini yükler (senaryo başına: varsayımlar + kanallar + sabit giderler + kredi takvimi +
 * mevcut override'lar). Pencere içinde bulunulan aydan, nakit banka bakiyesinden başlar.
 */
export async function loadCashflowComputeInput(tx: DbOrTx, scenario: Scenario, opts: { months?: number; today?: string } = {}): Promise<CashflowComputeInput> {
  const today = opts.today ?? businessDate(new Date());
  const [assumptionsMap, channels, fixedExpenseTotal, installments, overrides, cash] = await Promise.all([
    loadAssumptionsMap(tx), loadChannels(tx), loadFixedExpenseTotal(tx), loadInstallments(tx), loadOverrides(tx, scenario), getCashPosition(tx, { today }),
  ]);
  return {
    scenario,
    months: opts.months ?? PROJECTION_MONTHS,
    startPeriod: today.slice(0, 7) > PROJECTION_START_PERIOD ? today.slice(0, 7) : PROJECTION_START_PERIOD,
    openingCash: cash.total === null ? null : D(cash.total),
    balanceTiming: { today, balanceDate: cash.asOf, installments },
    assumptions: assumptionsFromMap(assumptionsMap),
    channels,
    fixedExpenseTotal,
    loanByPeriod: loanTotalsByPeriod(installments),
    overrides,
  };
}

/** Bir ayın ciro/gider/başabaş satırı: temel aydan pencere sonuna kadar aranır (nakit zinciri burada kullanılmaz) */
function requireMonth(input: CashflowComputeInput, period: string): CashflowLine {
  const months = periodOffset(PROJECTION_START_PERIOD, input.startPeriod ?? PROJECTION_START_PERIOD) + (input.months ?? PROJECTION_MONTHS);
  const lines = computeCashflowProjection({ ...input, startPeriod: PROJECTION_START_PERIOD, months, balanceTiming: undefined });
  const line = lines.find((l) => l.period === period);
  if (!line) throw new ValidationError(`${period} dönemi için nakit akışı hesaplanamıyor. ${PROJECTION_START_PERIOD} ile ${lines[lines.length - 1]!.period} arasında bir ay seçin.`, { period });
  return line;
}

async function persistCashflowLines(tx: DbOrTx, lines: CashflowLine[]): Promise<void> {
  for (const l of lines) {
    const computedAt = new Date();
    const values = {
      revenueByChannel: l.revenueByChannel,
      revenueTotal: toDb(l.revenueTotal),
      collections: toDb(l.collections),
      variableCosts: toDb(l.variableCosts),
      grossProfit: toDb(l.grossProfit),
      fixedExpenses: toDb(l.fixedExpenses),
      ebitda: toDb(l.ebitda),
      loanInterest: toDb(l.loanInterest),
      loanPrincipal: toDb(l.loanPrincipal),
      corporateTax: toDb(l.corporateTax),
      netVat: toDb(l.netVat),
      otherInflows: toDb(l.otherInflows),
      investments: toDb(l.investments),
      netCashflow: toDb(l.netCashflow),
      // Kolon NOT NULL ve hiçbir ekran okumuyor (hepsi canlı hesaplar). Bakiye bilinmiyorsa kolonun
      // varsayılanı yazılır: eski bakiyeyle hesaplanmış bir kapanış güncelmiş gibi kalmasın.
      closingCash: toDb(l.closingCash ?? ZERO),
      breakEvenRevenue: toDb(l.breakEvenRevenue),
      computedAt,
    };
    // `actualRevenue`/`actualCollections`/`actualFixedExpenses`/`actualNetCashflow` ve `overrides`
    // kasıtlı olarak SET listesinde YOK: bunlar sırasıyla `refreshActuals` ve `applyOverride`
    // tarafından yazılır — her yeniden hesaplama bu iki bağımsız alanı SESSİZCE silmemeli.
    await tx
      .insert(cashflowLines)
      .values({ period: l.period, scenario: l.scenario, ...values })
      .onConflictDoUpdate({ target: [cashflowLines.scenario, cashflowLines.period], set: values });
  }
}

/**
 * Ana giriş noktası (modül sözleşmesi `projectCashflow(scenario)`). Varsayılan olarak hesaplanan
 * satırları `cashflow_lines`e yazar (`persist:false` salt-okunur önizleme için — ör. sayfa render'ı
 * sırasında istem dışı yazma yapmamak için kullanılır).
 */
export async function projectCashflow(tx: DbOrTx, scenario: Scenario, opts: { months?: number; persist?: boolean; today?: string } = {}): Promise<CashflowLine[]> {
  const input = await loadCashflowComputeInput(tx, scenario, opts);
  const lines = computeCashflowProjection(input);
  if (opts.persist !== false) await persistCashflowLines(tx, lines);
  return lines;
}

export type OverrideField = 'revenue' | 'otherInflows' | 'investments';

export type ApplyOverrideInput = {
  scenario: Scenario;
  period: string;
  field: OverrideField;
  /** field='revenue' için zorunlu */
  channelCode?: string;
  /** null/boş = override'ı kaldır (formüle dön) */
  value: string | null;
};

/**
 * Excel'deki "mavi hücreler": bir dönem/senaryo için kanal cirosu, diğer girişler veya yatırım
 * tutarını elle günceller (`cashflow_lines.overrides`, düz `alan.altAlan: değer` haritası) ve TÜM
 * projeksiyonu (36 ay) yeniden hesaplayıp kalıcı hale getirir — bir aydaki override, tahsilat vadesi
 * ve nakit zinciri yoluyla sonraki ayları da etkiler.
 */
export async function applyOverride(tx: DbOrTx, input: ApplyOverrideInput, opts: { months?: number; today?: string } = {}): Promise<CashflowLine[]> {
  const key = input.field === 'revenue' ? `revenue.${input.channelCode}` : input.field;
  if (input.field === 'revenue' && !input.channelCode) throw new Error('applyOverride: field="revenue" için channelCode zorunlu');

  // `scenario` FİLTRESİ ZORUNLU: (scenario,period) benzersiz anahtarının aynı period için 3 satırı
  // olabilir (base/optimistic/pessimistic) — filtresiz sorgu ORDER BY olmadan rastgele bir senaryonun
  // override'larını okuyup YANLIŞ senaryonun satırına yazabilirdi (senaryolar arası çapraz bulaşma).
  const [existing] = await tx.select({ overrides: cashflowLines.overrides }).from(cashflowLines).where(and(eq(cashflowLines.period, input.period), eq(cashflowLines.scenario, input.scenario))).limit(1);
  const current = { ...((existing?.overrides ?? {}) as Record<string, string>) };
  if (input.value === null || input.value === '') delete current[key];
  else current[key] = D(input.value).toFixed(4);

  await tx
    .insert(cashflowLines)
    .values({ period: input.period, scenario: input.scenario, overrides: current })
    .onConflictDoUpdate({ target: [cashflowLines.scenario, cashflowLines.period], set: { overrides: current } });

  return projectCashflow(tx, input.scenario, { ...opts, persist: true });
}

/* ------------------------------------------------------------------ */
/* Canlı başabaş (break-even)                                           */
/* ------------------------------------------------------------------ */

export type MonthToDateResult = {
  period: string;
  actualNetRevenue: Decimal;
  daysElapsed: number;
  daysInMonth: number;
  daysRemaining: number;
  dailyPaceActual: Decimal;
  dailyPaceNeeded: Decimal;
  progressPct: Decimal;
};

/** Ayın bugüne kadarki net cirosu (satış siparişlerinden, Net Ciro ekranıyla aynı hesap — muhasebeden DEĞİL) ve gereken günlük tempo */
export async function getMonthToDate(tx: DbOrTx, period: string, breakEvenRevenue: Decimal, opts: { today?: string } = {}): Promise<MonthToDateResult> {
  const total = daysInMonth(period);
  const monthStart = `${period}-01`;
  const monthEnd = `${period}-${String(total).padStart(2, '0')}`;
  const todayIso = opts.today ?? businessDate(new Date());
  const asOf = todayIso < monthStart ? monthStart : todayIso > monthEnd ? monthEnd : todayIso;
  const daysElapsed = todayIso < monthStart ? 0 : todayIso > monthEnd ? total : Number(asOf.slice(8, 10));
  const daysRemaining = Math.max(0, total - daysElapsed);

  // Net Ciro ekranının "Bu ay" aralığıyla aynı: ileri tarihli siparişler günü gelince sayılır.
  const to = todayIso < monthEnd ? todayIso : monthEnd;
  const actualNetRevenue = sumRevenue(await getChannelRevenue(tx, { from: monthStart, to })).netRevenue;

  const dailyPaceActual = daysElapsed > 0 ? actualNetRevenue.div(daysElapsed) : ZERO;
  const gap = breakEvenRevenue.minus(actualNetRevenue);
  const dailyPaceNeeded = daysRemaining > 0 ? maxDecimal(gap, ZERO).div(daysRemaining) : ZERO;
  const progressPct = breakEvenRevenue.gt(0) ? actualNetRevenue.div(breakEvenRevenue).mul(100) : ZERO;

  return { period, actualNetRevenue: round4(actualNetRevenue), daysElapsed, daysInMonth: total, daysRemaining, dailyPaceActual: round4(dailyPaceActual), dailyPaceNeeded: round4(dailyPaceNeeded), progressPct: round4(progressPct) };
}

export type BreakEvenResult = {
  period: string;
  scenario: Scenario;
  targetRevenue: Decimal;
  weightedMarginPct: Decimal;
  fixedExpensesMag: Decimal;
  loanInstallmentMag: Decimal;
  corporateTaxRatePct: Decimal;
  cashBuffer: Decimal;
  channelShare: Array<{ code: string; name: string; revenue: Decimal; share: Decimal }>;
  monthToDate: MonthToDateResult;
  /** Excel satır 50 "Sadece kredi taksitlerinin gerektirdiği ciro" */
  loanOnlyRevenue: Decimal;
};

/** "Bu ay gereken minimum ciro" + gerçekleşenle karşılaştırma (`/finans/break-even`) */
export async function getBreakEven(tx: DbOrTx, period: string, scenario: Scenario = 'base', opts: { today?: string } = {}): Promise<BreakEvenResult> {
  const input = await loadCashflowComputeInput(tx, scenario, opts);
  const line = requireMonth(input, period);

  const revenueTotal = line.revenueTotal.isZero() ? ONE : line.revenueTotal;
  const channelShare = input.channels.map((c) => {
    const revenue = D(line.revenueByChannel[c.code] ?? '0');
    return { code: c.code, name: c.name, revenue: round4(revenue), share: line.breakEvenRevenue.mul(revenue.div(revenueTotal)) };
  });

  const monthToDate = await getMonthToDate(tx, period, line.breakEvenRevenue, opts);

  return {
    period,
    scenario,
    targetRevenue: line.breakEvenRevenue,
    // DB'nin yuvarlanmış `weighted_margin_pct` alanı DEĞİL, `computeCashflowProjection`'ın kullandığı
    // aynı tam hassasiyetli türetilmiş değer (P0 kök neden düzeltmesi — bkz. `deriveWeightedMarginPct`).
    weightedMarginPct: round4(deriveWeightedMarginPct(input.channels)),
    fixedExpensesMag: line.fixedExpenses.neg(),
    loanInstallmentMag: line.loanInterest.neg().plus(line.loanPrincipal.neg()),
    corporateTaxRatePct: input.assumptions.corporateTaxRate,
    cashBuffer: input.assumptions.cashBuffer,
    channelShare: channelShare.map((c) => ({ ...c, share: round4(c.share) })),
    monthToDate,
    loanOnlyRevenue: line.loanOnlyRevenue,
  };
}

/* ------------------------------------------------------------------ */
/* Duyarlılık tabloları (Excel'de ayrı bir sayfa yok — modül sözleşmesinin                */
/* istediği "marj × ciro" / "toptan ciro senaryoları" tabloları burada TÜRETİLİR)          */
/* ------------------------------------------------------------------ */

export type SensitivityResult = {
  period: string;
  /** Duyarlılık 1: marj puanı deltası (satır) × ciro çarpanı (kolon) → net nakit akışı */
  marginRevenueGrid: { marginDeltaPts: number; multiplier: number; netCashflow: Decimal }[];
  /** Duyarlılık 2: toptan/fason kanal ciro senaryoları → ağırlıklı marj ve hedef ciro etkisi */
  wholesaleScenarios: { wholesaleRevenue: Decimal; weightedMarginPct: Decimal; targetRevenue: Decimal }[];
};

const MARGIN_DELTAS_PTS = [-10, -5, 0, 5, 10];
const REVENUE_MULTIPLIERS = [0.8, 0.9, 1, 1.1, 1.2];
const WHOLESALE_SCENARIO_FACTORS = [0.65, 0.85, 1, 1.15, 1.35];

/** Wholesale/toptan kanalın Excel kodu (Varsayımlar!B34 satırı) */
const WHOLESALE_CODE = 'TOPTAN';

export async function getSensitivity(tx: DbOrTx, period: string, scenario: Scenario = 'base', opts: { today?: string } = {}): Promise<SensitivityResult> {
  const input = await loadCashflowComputeInput(tx, scenario, opts);
  const line = requireMonth(input, period);
  const a = input.assumptions;
  const taxRate = a.corporateTaxRate.div(100);
  const netVatPct = a.netVatPct.div(100);
  const fixedMag = line.fixedExpenses.neg();
  const loanIntMag = line.loanInterest.neg();
  const loanPrincMag = line.loanPrincipal.neg();
  // Türetilmiş, tam hassasiyetli ağırlıklı marj (P0 kök neden düzeltmesi — bkz. `deriveWeightedMarginPct`).
  const baselineWeightedMarginPct = deriveWeightedMarginPct(input.channels);

  const marginRevenueGrid: SensitivityResult['marginRevenueGrid'] = [];
  for (const deltaPts of MARGIN_DELTAS_PTS) {
    for (const mult of REVENUE_MULTIPLIERS) {
      const margin = baselineWeightedMarginPct.plus(deltaPts).div(100);
      const revenue = line.revenueTotal.mul(mult);
      // Tahsilat ≈ ciro varsayılır (bu tabloda tahsilat vadesi etkisi ihmal edilir — tek aylık
      // "eğer bu ay bu marj/ciroda olsaydık" anlık duyarlılığı, 36 aylık zincirleme tahsilat değil).
      // netCashflow = tahsilat − değişken gider − sabit gider − faiz − vergi − anapara − netKDV
      //             = ciro − (ciro − brütKâr) − sabit − faiz − vergi − anapara − netKDV
      //             = brütKâr − sabit − faiz − vergi − anapara − netKDV  (brüt kâr ZATEN değişken
      // gideri çıkarılmış haldedir — `ciro.minus(...)` kullanmak değişken gideri iki kez düşürür/hiç
      // düşürmezdi; bkz. Tur 1 kendi bulgusu: 0pp/×1 hücresi gerçek ayın net nakit akışından
      // (örnek değer) 26 kat büyük (örnek değer) çıkıyordu çünkü tüm ciro yanlışlıkla tahsilat+brüt kâr GİBİ
      // aynı anda kullanılıyordu).
      const grossProfit = revenue.mul(margin);
      const ebitda = grossProfit.minus(fixedMag);
      const pretax = ebitda.minus(loanIntMag);
      const tax = maxDecimal(pretax, ZERO).mul(taxRate);
      const netVat = revenue.mul(netVatPct);
      const netCashflow = pretax.minus(tax).minus(loanPrincMag).minus(netVat);
      marginRevenueGrid.push({ marginDeltaPts: deltaPts, multiplier: mult, netCashflow: round4(netCashflow) });
    }
  }

  const wholesale = input.channels.find((c) => c.code === WHOLESALE_CODE);
  const otherRevenue = sum(input.channels.filter((c) => c.code !== WHOLESALE_CODE).map((c) => D(line.revenueByChannel[c.code] ?? '0')));
  const otherContribution = sum(
    input.channels.filter((c) => c.code !== WHOLESALE_CODE).map((c) => D(line.revenueByChannel[c.code] ?? '0').mul(c.contributionMarginPct.div(100))),
  );

  const wholesaleScenarios: SensitivityResult['wholesaleScenarios'] = wholesale
    ? WHOLESALE_SCENARIO_FACTORS.map((factor) => {
        const wholesaleRevenue = wholesale.monthlyRevenue.mul(factor);
        const totalRevenue = otherRevenue.plus(wholesaleRevenue);
        const totalContribution = otherContribution.plus(wholesaleRevenue.mul(wholesale.contributionMarginPct.div(100)));
        const weightedMarginPct = totalRevenue.gt(0) ? totalContribution.div(totalRevenue).mul(100) : ZERO;
        const targetRevenue = breakEvenFormula({
          fixedExpensesMag: fixedMag,
          loanInterestMag: loanIntMag,
          loanPrincipalMag: loanPrincMag,
          cashBuffer: a.cashBuffer,
          marginWeighted: weightedMarginPct.div(100),
          taxRate,
          netVatPct,
        });
        return { wholesaleRevenue: round4(wholesaleRevenue), weightedMarginPct: round4(weightedMarginPct), targetRevenue: round4(targetRevenue) };
      })
    : [];

  return { period, marginRevenueGrid, wholesaleScenarios };
}
