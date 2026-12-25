import type { Metadata } from 'next';
import { requirePermission } from '@/lib/auth';
import { getPurgeOverview } from '@/modules/settings/queries';
import { PageHeader } from '@/components/page-header';
import { DataOverview } from '@/modules/settings/components/data-overview';

export const metadata: Metadata = { title: 'Veri' };
export const dynamic = 'force-dynamic';

export default async function DataPage() {
  await requirePermission('admin.users');
  const overview = await getPurgeOverview();
  return (
    <>
      <PageHeader
        title="Veri"
        description="Demo hareket verisini temizleyin; ürünler, reçeteler ve ana veri korunur."
      />
      <DataOverview overview={overview} />
    </>
  );
}
