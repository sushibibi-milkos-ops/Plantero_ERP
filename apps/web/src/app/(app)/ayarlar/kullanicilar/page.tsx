import type { Metadata } from 'next';
import { requirePermission } from '@/lib/auth';
import { listRoles, listUsers } from '@/modules/settings/queries';
import { PageHeader } from '@/components/page-header';
import { NewUserDialog } from '@/modules/settings/components/new-user-dialog';
import { UsersTable } from '@/modules/settings/components/users-table';

export const metadata: Metadata = { title: 'Kullanıcılar' };
export const dynamic = 'force-dynamic';

export default async function UsersPage() {
  await requirePermission('admin.users');
  const [users, roleRows] = await Promise.all([listUsers(), listRoles()]);
  const roles = roleRows.map((r) => ({ code: r.code, name: r.name, isActive: r.isActive }));
  const active = users.filter((u) => u.isActive).length;

  return (
    <>
      <PageHeader
        title="Kullanıcılar"
        description={`${users.length} kullanıcı · ${active} aktif`}
        actions={<NewUserDialog roles={roles} />}
      />
      <UsersTable users={users} roles={roles} />
    </>
  );
}
