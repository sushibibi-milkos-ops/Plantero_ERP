import type { Metadata } from 'next';
import { requirePermission, userCan } from '@/lib/auth';
import { PageHeader } from '@/components/page-header';
import { formatDateLong } from '@/lib/format';
import { HomeView } from '@/modules/kokpit/components/home-view';
import { MaintenanceDashboardView } from '@/modules/kokpit/components/maintenance-dashboard';
import { QualityDashboardView } from '@/modules/kokpit/components/quality-dashboard';
import { resolveHomeLayout } from '@/modules/kokpit/layout';
import { getHomeData, getMaintenanceDashboard, getQualityDashboard } from '@/modules/kokpit/queries';
import { resolveRange } from '@/modules/sales/period';

export const metadata: Metadata = { title: 'Ana Sayfa' };
export const dynamic = 'force-dynamic';

/** Saate göre selamlama — akşam saatlerinde "Günaydın" göstermemek için (Europe/Istanbul). */
function greeting(): string {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Istanbul', hour: '2-digit', hour12: false }).format(new Date()));
  if (hour < 6) return 'İyi geceler';
  if (hour < 11) return 'Günaydın';
  if (hour < 18) return 'İyi günler';
  return 'İyi akşamlar';
}

export default async function CockpitPage({ searchParams }: { searchParams: Promise<{ period?: string; from?: string; to?: string }> }) {
  const user = await requirePermission('cockpit.view');
  const can = (permission: string) => userCan(user, permission);
  const first = user.fullName.split(' ')[0];
  // "Sistem Yöneticisi" gibi rol adları ilk kelimeye kesilince "İYİ GÜNLER, SİSTEM" — insan adı
  // değil, ham hesap adı gibi okunuyordu. Adsız bir selamlama, yanlış bir isimden iyidir.
  const eyebrow = first && first.toLocaleLowerCase('tr-TR') !== 'sistem' ? `${greeting()}, ${first}` : greeting();
  const header = <PageHeader eyebrow={eyebrow} title="Ana Sayfa" description={`${formatDateLong(new Date())} · Tire tesisi`} />;

  const layout = resolveHomeLayout(user.roles, can);
  if (layout.view === 'quality') {
    const data = await getQualityDashboard();
    return <>{header}<QualityDashboardView data={data} /></>;
  }
  if (layout.view === 'maintenance') {
    const data = await getMaintenanceDashboard();
    return <>{header}<MaintenanceDashboardView data={data} /></>;
  }

  const sp = await searchParams;
  const range = resolveRange(sp.period, sp.from, sp.to);
  const data = await getHomeData(layout, range, can);

  return (
    <>
      {header}
      <HomeView data={data} blocks={layout} range={range} can={can} />
    </>
  );
}
