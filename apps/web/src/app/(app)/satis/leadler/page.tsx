import type { Metadata } from 'next';
import { requirePermission, userCan } from '@/lib/auth';
import { listLeads, listLeadStages } from '@/modules/sales/queries';
import { LeadsView } from '@/modules/sales/components/leads-view';
import { NewLeadDialog } from '@/modules/sales/components/new-lead-dialog';
import { PageHeader } from '@/components/page-header';
import { KpiCard } from '@/components/kpi-card';
import { KpiStripRow } from '@/components/kpi-strip';

export const metadata: Metadata = { title: 'Leadler' };
export const dynamic = 'force-dynamic';

export default async function LeadsPage() {
  const user = await requirePermission('sales.view');
  const [stages, leads] = await Promise.all([listLeadStages(), listLeads()]);

  const open = leads.filter((l) => l.isOpen).length;
  const due = leads.filter((l) => l.followUp === 'today' || l.followUp === 'overdue').length;
  const won = leads.filter((l) => l.stageCode === 'ld_won').length;
  const conversion = leads.length > 0 ? (won / leads.length) * 100 : null;

  return (
    <>
      <PageHeader
        title="Leadler"
        description="Toptan satış başvuruları · takip, numune ve sipariş süreci"
        actions={userCan(user, 'sales.quote') ? <NewLeadDialog /> : undefined}
      />
      <KpiStripRow>
        <KpiCard title="Toplam lead" value={leads.length} format="int" variant="strip" />
        <KpiCard title="Açık lead" value={open} format="int" variant="strip" />
        <KpiCard title="Bugün + geciken takip" value={due} format="int" variant="strip" />
        <KpiCard title="Sipariş / toplam lead" value={conversion} format="pct" variant="strip" />
      </KpiStripRow>
      <LeadsView rows={leads} stages={stages.map((s) => ({ id: s.id, code: s.code, name: s.name, isLost: s.isLost }))} />
    </>
  );
}
