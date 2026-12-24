import type { Metadata } from 'next';
import { requirePermission, userCan } from '@/lib/auth';
import { hasPartnersOfKind, listPartners } from '@/modules/masterdata/queries';
import { PARTNER_TAB_DEFAULT_KIND, PARTNER_TAB_KINDS, PARTNER_TAB_NOUNS, resolvePartnerTab } from '@/modules/masterdata/partner-tabs';
import { PartnersTable } from '@/modules/masterdata/components/partners-table';
import { PartnerCreateDialog } from '@/modules/masterdata/components/partner-create-dialog';
import { LinkTabs } from '@/components/link-tabs';
import { PageHeader } from '@/components/page-header';

export const metadata: Metadata = { title: 'Müşteriler' };
export const dynamic = 'force-dynamic';

export default async function PartnersPage({ searchParams }: { searchParams: Promise<{ tip?: string | string[] }> }) {
  const user = await requirePermission('masterdata.view');
  const canSeeAll = userCan(user, 'purchasing.view') || userCan(user, 'accounting.view');
  const tab = resolvePartnerTab((await searchParams).tip, canSeeAll);
  const [partners, showOther] = await Promise.all([
    listPartners(PARTNER_TAB_KINDS[tab]),
    // Diğer sekmesi boşken gösterilmez; yetkisizde sorgu da çalışmaz
    canSeeAll ? tab === 'diger' || hasPartnersOfKind(PARTNER_TAB_KINDS.diger) : false,
  ]);
  const canManage = userCan(user, 'masterdata.manage');

  return (
    <>
      <PageHeader
        title="Müşteriler"
        description={`${partners.length} ${PARTNER_TAB_NOUNS[tab]}`}
        actions={canManage ? <PartnerCreateDialog key={tab} defaultKind={PARTNER_TAB_DEFAULT_KIND[tab]} /> : undefined}
      />
      {canSeeAll ? (
        <LinkTabs
          label="Cari türü"
          className="mb-4"
          tabs={[
            { href: '/ana-veri/cariler', label: 'Müşteriler', active: tab === 'musteri' },
            { href: '/ana-veri/cariler?tip=tedarikci', label: 'Tedarikçiler', active: tab === 'tedarikci' },
            ...(showOther ? [{ href: '/ana-veri/cariler?tip=diger', label: 'Diğer', active: tab === 'diger' }] : []),
          ]}
        />
      ) : null}
      {/* `key`: sekme değişince sütun görünürlüğü ve filtreler sıfırdan kurulur */}
      <PartnersTable key={tab} partners={partners} tab={tab} />
    </>
  );
}
