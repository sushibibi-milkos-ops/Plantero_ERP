import { KpiCard } from '@/components/kpi-card';
import { KpiStripRow } from '@/components/kpi-strip';
import { SectionCard } from '@/components/section-card';
import type { PermissionChecker } from '@/lib/nav';
import { ClosingCashChart } from '@/modules/finance/components/cashflow-chart';
import { NetRevenueChart } from '@/modules/sales/components/net-revenue-chart';
import { PeriodPicker } from '@/modules/sales/components/period-picker';
import type { PeriodKey } from '@/modules/sales/period';
import { buildKpiCards } from '../kpi-cards';
import type { HomeBlocks } from '../layout';
import type { HomeData } from '../queries';
import { buildTaskGroups } from '../task-groups';
import { TaskList } from './task-list';

const Message = ({ children }: { children: React.ReactNode }) => <p className="py-6 text-center text-sm text-muted-foreground">{children}</p>;

/** Sıra: ilgilenilecek işler, en fazla dört rakam, tek grafik */
export function HomeView({ data, blocks, range, can }: {
  data: HomeData; blocks: HomeBlocks; range: { from: string; to: string; period: PeriodKey }; can: PermissionChecker;
}) {
  const cards = buildKpiCards(data, blocks.kpis, range, can);
  const { sales, cash } = data;
  // Banka bakiyesi hiç bilinmiyorsa çizilecek bir şey yok
  const showCash = blocks.chart === 'cash' && cash !== undefined && (!cash.ok || cash.data.some((p) => p.closingCash !== null));

  return (
    <>
      <TaskList groups={buildTaskGroups(data, blocks.tasks, can)} />

      {cards.length ? (
        <KpiStripRow>
          {cards.map((c) => (
            <KpiCard key={c.key} variant="strip" title={c.title} value={c.value} format={c.format} hint={c.hint} href={c.href} />
          ))}
        </KpiStripRow>
      ) : null}

      {blocks.chart === 'channels' ? (
        <SectionCard title="Kanallara göre net ciro">
          <div className="p-3 md:p-4">
            <PeriodPicker basePath="/kokpit" period={range.period} from={range.from} to={range.to} scroll={false} />
            <div className="mt-3">
              {!sales?.ok ? (
                <Message>Grafik yüklenemedi. Sayfayı yenileyin.</Message>
              ) : sales.data.channelCodes.length ? (
                <NetRevenueChart series={sales.data.series} channels={sales.data.channelCodes} />
              ) : (
                <Message>Bu dönemde onaylı sipariş yok</Message>
              )}
            </div>
          </div>
        </SectionCard>
      ) : null}

      {showCash ? (
        <SectionCard title="Dönem sonu nakit (12 ay)">
          <div className="p-3 md:p-4">
            {cash.ok ? <ClosingCashChart points={cash.data} /> : <Message>Grafik yüklenemedi. Sayfayı yenileyin.</Message>}
          </div>
        </SectionCard>
      ) : null}
    </>
  );
}
