import { cookies } from 'next/headers';
import { requireUser } from '@/lib/auth';
import { AppShell } from '@/components/app-shell/app-shell';
import { NavigationNudge } from '@/components/app-shell/navigation-nudge';
import { parseSidebarWidth, SIDEBAR_COOKIE, SIDEBAR_WIDTH_COOKIE } from '@/components/app-shell/sidebar-cookie';

/** Uygulama düzeni: oturum zorunlu; kenar çubuğu + üst bar kabuğu */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const jar = await cookies();
  const collapsed = jar.get(SIDEBAR_COOKIE)?.value === 'collapsed';
  const width = parseSidebarWidth(jar.get(SIDEBAR_WIDTH_COOKIE)?.value);

  return (
    <AppShell
      user={{
        userId: user.userId,
        userEmail: user.userEmail,
        fullName: user.fullName,
        roles: user.roles,
        permissions: user.permissions,
      }}
      initialCollapsed={collapsed}
      initialWidth={width}
    >
      <NavigationNudge />
      {children}
    </AppShell>
  );
}
