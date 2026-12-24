'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronRight, LayoutGrid, LogOut } from 'lucide-react';
import { cn } from '@/lib/utils';
import { isActivePath, mobileTabs } from '@/lib/nav';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Logotype } from '@/components/logotype';
import { logout } from '@/modules/auth/actions';
import { useShell } from '@/components/app-shell/app-shell';
import { navCurrent } from '@/components/app-shell/use-nav-groups';
import { roleLabel } from '@/components/app-shell/user-menu';
import { NavBadge } from './nav-badge';

/** Mobil: alt sekme çubuğu + tam menü sheet'i (md altı) */
export function MobileNav() {
  const pathname = usePathname();
  const { can, nav, user, mobileMenuOpen, setMobileMenuOpen } = useShell();
  const tabs = mobileTabs(can);

  return (
    <>
      <nav
        aria-label="Hızlı erişim"
        className={cn(
          // iOS 3 sekme çubuğu: siyah parlak gradyan, üstte #4a4a4a çizgi (ios3.css `.ios-tabbar`)
          'ios-tabbar fixed inset-x-0 bottom-0 z-30 flex md:hidden',
          'pb-[env(safe-area-inset-bottom)]',
        )}
      >
        {tabs.map((t) => {
          const active = isActivePath(pathname, t.href);
          return (
            <Link
              key={t.href}
              href={t.href}
              data-pressable
              aria-current={active ? 'page' : undefined}
              className="ios-tab flex h-14 flex-1 flex-col items-center justify-center gap-0.5 leading-none font-bold"
            >
              <span className="ios-tab-icon">
                <t.icon className="size-6" strokeWidth={active ? 2.1 : 1.7} />
              </span>
              {t.label}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="ios-tab flex h-14 flex-1 flex-col items-center justify-center gap-0.5 leading-none font-bold"
        >
          <span className="ios-tab-icon">
            <LayoutGrid className="size-6" strokeWidth={1.7} />
          </span>
          Menü
        </button>
      </nav>

      <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
        <SheetContent side="left" className="w-[85vw] max-w-xs gap-0 p-0 ">
          <SheetHeader className="ios-logo-strip px-5 py-3.5">
            <SheetTitle asChild>
              <div>
                <Logotype size="sm" />
              </div>
            </SheetTitle>
            <div className="text-[13px] text-muted-foreground">
              {user.fullName} · {user.roles.map(roleLabel).join(', ')}
            </div>
          </SheetHeader>
          <div className="scrollbar-thin flex-1 overflow-y-auto px-2.5 py-2">
            {nav.map((group, index) => (
              // Tek sayfalı bölüm başlıksızdır; üstteki listeye yapışmasın diye aynı boşluk bırakılır
              <div key={group.id} className={cn('mb-1', group.items.length === 1 && (nav[index - 1]?.items.length ?? 0) > 1 && 'pt-3')}>
                {group.items.length > 1 ? <div className="ios-section-title pt-3 pb-1.5">{group.label}</div> : null}
                <ul className="ios-list">
                  {group.items.map((item) => {
                    const active = isActivePath(pathname, item.href);
                    return (
                      <li key={item.href}>
                        <Link href={item.href} data-pressable aria-current={navCurrent(pathname, item.href, active)} className="ios-row !font-normal">
                          <NavBadge groupId={group.id} icon={item.icon} />
                          <span className="flex-1 truncate">{item.label}</span>
                          <ChevronRight className="ios-chevron size-[18px]" strokeWidth={2.5} aria-hidden />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
          <form action={logout} className="border-t border-[var(--group-border)] p-3">
            <button type="submit" className="ios-list ios-row !w-full !justify-center !border-b-[var(--group-border)] !text-[var(--ink-danger)]">
              <LogOut className="size-4" /> Çıkış yap
            </button>
          </form>
        </SheetContent>
      </Sheet>
    </>
  );
}
