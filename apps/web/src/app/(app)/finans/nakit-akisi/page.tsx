import type { Metadata } from 'next';
import { Lock } from 'lucide-react';
import { requirePermission, userCan } from '@/lib/auth';
import { PageHeader } from '@/components/page-header';
import { KpiCard } from '@/components/kpi-card';
import { KpiStripRow } from '@/components/kpi-strip';
import { D, sum } from '@plantero/core';
import { formatDate, formatMoney } from '@/lib/format';
import { getCashflowPage, getAssumptions, getChannelAssumptions } from '@/modules/finance/cashflow-queries';
import { CashflowChart } from '@/modules/finance/components/cashflow-chart';
import { CashflowTable } from '@/modules/finance/components/cashflow-table';
import { ScenarioSelect, RecomputeCashflowButton } from '@/modules/finance/components/cashflow-toolbar';
import { AssumptionsDrawer } from '@/modules/finance/components/assumptions-drawer';

export const metadata: Metadata = { title: 'Nakit Akışı' };
export const dynamic = 'force-dynamic';

type Scenario = 'base' | 'optimistic' | 'pessimistic';

export default async function CashflowPage({ searchParams }: { searchParams: Promise<{ senaryo?: string }> }) {
  const user = await requirePermission('finance.view');
  const { senaryo } = await searchParams;
  const scenario: Scenario = senaryo === 'optimistic' || senaryo === 'pessimistic' ? senaryo : 'base';

  const [{ lines, channels, computedAt, cash, today, unpaidByBalanceDate }, assumptions, channelAssumptions] = await Promise.all([
    getCashflowPage(scenario),
    getAssumptions(),
    getChannelAssumptions(),
  ]);

  const first = lines[0];
  const hasBalance = cash.total !== null;
  const currentNetCash = first?.netCashflow ?? '0';
  // İçinde bulunulan ay kısmi olduğundan ortalama sonraki 12 tam aydan alınır.
  const next12 = lines.slice(1, 13);
  const avg12 = next12.length ? sum(next12.map((l) => l.netCashflow)).div(next12.length).toFixed(2) : null;
  const minLine = hasBalance ? lines.reduce((min, l) => (D(l.closingCash ?? 0).lt(min.closingCash ?? 0) ? l : min), lines[0]!) : null;
  const noBalance = 'Banka bakiyesi girilmemiş';
  const balanceHint = !hasBalance ? noBalance : cash.asOf ? `${formatDate(cash.asOf)} ekstresi` : 'tarihi bilinmiyor';

  const accountName = (a: { bankName: string; code: string }) => `${a.bankName} (${a.code})`;
  const notes = [
    hasBalance && unpaidByBalanceDate.count > 0
      ? `Vadesi gelen ${unpaidByBalanceDate.count} taksit (${formatMoney(unpaidByBalanceDate.total, 'TRY', { digits: 0 })}) henüz ödenmemiş sayıldı. Ödendiyse Finans altındaki Banka ekranından eşleştirin, yoksa iki kez düşer.`
      : null,
    cash.asOf && cash.asOf.slice(0, 7) < today.slice(0, 7) ? `Bakiye geçen aydan (${formatDate(cash.asOf)}); bu ayın tamamı hesaplandı.` : null,
    cash.staleAccounts.length ? `7 günden eski bakiye: ${cash.staleAccounts.map((a) => `${accountName(a)} ${formatDate(a.balanceDate)}`).join(', ')}.` : null,
    cash.missingAccounts.length ? `Ekstre tarihi olmayan TL hesapları: ${cash.missingAccounts.map(accountName).join(', ')}.` : null,
    cash.foreignAccounts.length ? `Dahil edilmeyen dövizli hesaplar: ${cash.foreignAccounts.map((a) => `${accountName(a)} ${formatMoney(a.balance, a.currency)}`).join(', ')}.` : null,
  ].filter((n): n is string => n !== null);

  const chartPoints = lines.map((l) => ({ period: l.period, closingCash: l.closingCash === null ? null : Number(l.closingCash), netCashflow: Number(l.netCashflow) }));
  const canEdit = userCan(user, 'finance.manage');

  return (
    <>
      <PageHeader
        title="Nakit Akışı"
        description={`36 aylık projeksiyon — ${formatDate(`${lines[0]?.period}-01`)} → ${formatDate(`${lines[lines.length - 1]?.period}-01`)}${computedAt ? ` · gerçekleşen veri en son ${formatDate(computedAt)} güncellendi` : ''}`}
        actions={
          <>
            <ScenarioSelect scenario={scenario} />
            {canEdit ? <RecomputeCashflowButton scenario={scenario} /> : null}
            {canEdit ? <AssumptionsDrawer assumptions={assumptions} channels={channelAssumptions} /> : null}
          </>
        }
      />

      {/* Kuruşsuz: altı haneli eksi bakiye kuruşla telefondaki karta sığmayıp kesiliyordu. Kuruşlu bakiye Banka ekranında. */}
      <KpiStripRow>
        <KpiCard variant="strip" title="Bankadaki para" value={cash.total} format="money" hint={balanceHint} />
        <KpiCard variant="strip" title="Bu ay net nakit" value={currentNetCash} format="money" hint="ay sonuna kadar" />
        <KpiCard variant="strip" title="12 ay ortalaması" value={avg12} format="money" hint="gelecek aydan itibaren" />
        <KpiCard
          variant="strip"
          title="Minimum nakit ayı"
          value={minLine?.closingCash ?? null}
          format="money"
          hint={minLine ? `${formatDate(`${minLine.period}-01`)}${D(minLine.closingCash ?? 0).lt(0) ? ' — negatif!' : ''}` : noBalance}
        />
      </KpiStripRow>

      {notes.length ? (
        <ul className="mb-3 space-y-0.5 text-xs text-muted-foreground">
          {notes.map((n) => <li key={n}>{n}</li>)}
        </ul>
      ) : null}

      <div className="mb-4 rounded-xl border border-border/70 bg-card p-4">
        <CashflowChart points={chartPoints} />
      </div>

      {!canEdit ? (
        <div className="mb-3 flex items-center gap-1.5 text-xs text-muted-foreground">
          <Lock className="size-3.5" />
          Tabloyu düzenlemek için &quot;Kredi, bütçe, nakit akışı yönet&quot; yetkisi gerekir — hücreler salt okunur gösteriliyor.
        </div>
      ) : null}
      <CashflowTable lines={lines} channels={channels} scenario={scenario} canEdit={canEdit} />
    </>
  );
}
