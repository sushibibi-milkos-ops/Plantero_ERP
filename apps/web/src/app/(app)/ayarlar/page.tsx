import type { Metadata } from 'next';
import Link from 'next/link';
import { requireAnyPermission, userCan } from '@/lib/auth';
import { PageHeader } from '@/components/page-header';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export const metadata: Metadata = { title: 'Ayarlar' };

const SECTIONS = [
  { href: '/ayarlar/kullanicilar', title: 'Kullanıcılar', description: 'Kullanıcı ekleyin, rollerini ve şifrelerini yönetin.', permission: 'admin.users' },
  { href: '/ayarlar/roller', title: 'Roller', description: 'Her rolün hangi izinlere sahip olduğunu belirleyin.', permission: 'admin.users' },
  { href: '/ayarlar/audit', title: 'İşlem Geçmişi', description: 'Kimin neyi ne zaman değiştirdiğini görün.', permission: 'admin.audit' },
];

export default async function SettingsPage() {
  const user = await requireAnyPermission(['admin.users', 'admin.settings', 'admin.audit']);

  return (
    <>
      <PageHeader title="Ayarlar" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {SECTIONS.filter((s) => userCan(user, s.permission)).map((s) => (
          <Link key={s.href} href={s.href} data-pressable className="rounded-[14px] outline-none focus-visible:ring-2 focus-visible:ring-ring/50">
            <Card className="h-full transition-colors hover:bg-accent/50">
              <CardHeader>
                <CardTitle>{s.title}</CardTitle>
                <CardDescription>{s.description}</CardDescription>
              </CardHeader>
            </Card>
          </Link>
        ))}
      </div>
    </>
  );
}
