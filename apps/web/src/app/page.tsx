import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { landingRoute, makeCan } from '@/lib/nav';

/** Kök: kullanıcının açabildiği giriş sayfasına yönlendir */
export default async function RootPage() {
  const user = await requireUser();
  redirect(landingRoute(makeCan(user.roles, user.permissions)));
}
