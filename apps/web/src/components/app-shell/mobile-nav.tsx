'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutGrid, LogOut } from 'lucide-react';
import { cn } from '@/lib/utils';
import { isActivePath, matchNav, mobileTabs } from '@/lib/nav';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Logotype } from '@/components/logotype';
import { logout } from '@/modules/auth/actions';
import { useShell } from './app-shell';
import { navCurrent } from './use-nav-groups';
import { roleLabel } from './user-menu';

/** Mobil: alt sekme çubuğu + tam menü sheet'i (md altı) */
export function MobileNav() {
  const pathname = usePathname();
  const { can, nav, user, mobileMenuOpen, setMobileMenuOpen } = useShell();
  const tabs = mobileTabs(can);
  const activeGroupId = matchNav(pathname)?.group.id;

  return (
    <>
      <nav
        aria-label="Hızlı erişim"
        className={cn(
          'material fixed inset-x-0 bottom-0 z-30 flex border-t border-border md:hidden print:hidden',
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
              className={cn(
                'flex h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[12px] leading-none font-medium tracking-[0.1px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
                active ? 'text-foreground' : 'text-muted-foreground',
              )}
            >
              <t.icon className={cn('size-6', active && 'text-brand')} strokeWidth={active ? 2.1 : 1.6} />
              {t.label}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="flex h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[12px] leading-none font-medium tracking-[0.1px] text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        >
          <LayoutGrid className="size-6" strokeWidth={1.6} />
          Menü
        </button>
      </nav>

      <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
        {/* Çentik ve ana ekran göstergesi payı; `>button` kapatma düğmesidir, o da çentiğin altına iner */}
        <SheetContent
          side="left"
          className="w-[85vw] max-w-xs gap-0 p-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] [&>button]:mt-[env(safe-area-inset-top)]"
        >
          <SheetHeader className="border-b border-border py-3.5 pr-14 pl-5">
            <SheetTitle asChild>
              <div>
                <Logotype size="sm" />
              </div>
            </SheetTitle>
            <div className="text-[13px] break-words text-muted-foreground">
              {user.fullName} · {user.roles.map(roleLabel).join(', ')}
            </div>
          </SheetHeader>
          <div className="scrollbar-thin flex-1 overflow-y-auto px-3 py-2">
            {nav.map((group, index) => (
              // Tek sayfalı bölüm başlıksızdır; üstteki listeye yapışmasın diye aynı boşluk bırakılır
              <div key={group.id} className={cn('mb-2', group.items.length === 1 && (nav[index - 1]?.items.length ?? 0) > 1 && 'pt-3')}>
                {group.items.length > 1 ? (
                  <div className="px-3 pt-3 pb-1 text-xs font-medium text-muted-foreground">{group.label}</div>
                ) : null}
                <ul>
                  {group.items.map((item) => {
                    // Tek sayfalı bölüm, menüde olmayan sayfalarında da seçili kalır (masaüstü gibi)
                    const active = isActivePath(pathname, item.href) || (group.items.length === 1 && group.id === activeGroupId);
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          data-pressable
                          // Bulunulan sayfaya dokununca yol değişmez; menü burada kapatılır
                          onClick={() => setMobileMenuOpen(false)}
                          aria-current={navCurrent(pathname, item.href, active)}
                          className={cn(
                            'flex h-11 items-center gap-2.5 rounded-md px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
                            active ? 'bg-accent font-medium text-foreground' : 'text-foreground/85',
                          )}
                        >
                          <item.icon className={cn('size-4 shrink-0', active ? 'text-brand' : 'text-muted-foreground')} strokeWidth={1.75} />
                          {item.label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
          <form action={logout} className="border-t border-border p-3">
            <button type="submit" className="flex h-11 w-full items-center gap-2.5 rounded-md px-3 text-sm font-medium text-(--ink-danger) outline-none hover:bg-destructive/10 focus-visible:ring-2 focus-visible:ring-ring/50">
              <LogOut className="size-4" /> Çıkış yap
            </button>
          </form>
        </SheetContent>
      </Sheet>
    </>
  );
}
