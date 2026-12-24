'use client';

import { Fragment } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { buildCrumbs } from '@/lib/nav';
import { Button } from '@/components/ui/button';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { ThemeToggle } from '@/components/theme-toggle';
import { NotificationBell } from '@/components/notification-bell';
import { useShell } from '@/components/app-shell/app-shell';
import { UserMenu } from '@/components/app-shell/user-menu';

export function Topbar() {
  const pathname = usePathname();
  const { can, setCommandOpen, setMobileMenuOpen } = useShell();
  const crumbs = buildCrumbs(pathname, can);
  // iOS 3 "Geri" düğmesi: bir üst kırıntıya (bağlantılı son öğe) götürür. Başlığın açtığı sayfadayken
  // başlık kırıntısı aynı sayfayı gösterir; o zaman geri yerine Menü düğmesi kalır.
  const parent = [...crumbs].reverse().find((c) => c.href && c.href !== pathname);

  return (
    <header
      className={cn(
        // iOS 3 gezinme çubuğu: parlak yeşil gradyan, üstte açık çizgi, altta koyu kenarlık (ios3.css `.ios-bar`)
        'ios-bar sticky top-0 z-30 flex h-[var(--topbar-h)] items-center gap-1 px-2 pt-[env(safe-area-inset-top)] md:h-12 md:gap-2 md:px-6 md:pt-0',
      )}
    >
      <Button variant="ghost" size="icon-sm" className={cn('size-11 md:hidden', parent && 'hidden')} onClick={() => setMobileMenuOpen(true)} aria-label="Menü">
        <Menu className="size-4" />
      </Button>
      {parent ? (
        <Link href={parent.href!} aria-label={`Geri: ${parent.label}`} className="ios-back-wrap shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-white/70" data-pressable>
          <span className="ios-back max-md:max-w-[6.5rem]">
            <span className="truncate">{parent.label}</span>
          </span>
        </Link>
      ) : null}

      <Breadcrumb className="min-w-0 flex-1">
        <BreadcrumbList className="flex-nowrap gap-1 text-[14px] sm:gap-1.5">
          {crumbs.map((c, i) => {
            const last = i === crumbs.length - 1;
            return (
              <Fragment key={`${c.label}-${i}`}>
                <BreadcrumbItem className={cn(!last && 'hidden')}>
                  {c.href && !last ? (
                    <BreadcrumbLink asChild>
                      <Link href={c.href}>{c.label}</Link>
                    </BreadcrumbLink>
                  ) : (
                    <BreadcrumbPage className="ios-bar-title truncate text-[15px] font-bold md:text-[17px]">{c.label}</BreadcrumbPage>
                  )}
                </BreadcrumbItem>
                {!last ? <BreadcrumbSeparator className="hidden" /> : null}
              </Fragment>
            );
          })}
        </BreadcrumbList>
      </Breadcrumb>

      <button
        type="button"
        onClick={() => setCommandOpen(true)}
        data-slot="search-pill"
        className="hidden h-8 w-56 items-center gap-2 px-3 text-[15px] md:inline-flex lg:w-64"
        aria-label="Ara (⌘K)"
      >
        <Search className="size-4" />
        <span className="flex-1 text-left">Ara veya git…</span>
        <kbd className="rounded-md bg-card/70 px-1.5 py-px font-mono text-[11px] text-muted-foreground">⌘K</kbd>
      </button>
      <Button variant="ghost" size="icon-sm" className="size-11 md:hidden" onClick={() => setCommandOpen(true)} aria-label="Ara">
        <Search className="size-4" />
      </Button>

      {/* Bildirim zili — docs/modules/bildirimler.md §2 (30 sn polling, sayaç) */}
      <NotificationBell />
      <ThemeToggle />
      <UserMenu />
    </header>
  );
}
