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
import { useShell } from './app-shell';
import { UserMenu } from './user-menu';

export function Topbar() {
  const pathname = usePathname();
  const { can, setCommandOpen, setMobileMenuOpen } = useShell();
  const crumbs = buildCrumbs(pathname, can);

  return (
    <header
      className={cn(
        'sticky top-0 z-30 flex h-[var(--topbar-h)] items-center gap-2 border-b border-border px-3 pt-[env(safe-area-inset-top)] md:h-12 md:px-6 md:pt-0 print:hidden',
        'material',
      )}
    >
      <Button variant="ghost" size="icon-sm" className="size-11 md:hidden" onClick={() => setMobileMenuOpen(true)} aria-label="Menü">
        <Menu className="size-4" />
      </Button>

      <Breadcrumb className="min-w-0 flex-1">
        <BreadcrumbList className="flex-nowrap gap-1 sm:gap-1.5">
          {crumbs.map((c, i) => {
            const last = i === crumbs.length - 1;
            return (
              <Fragment key={`${c.label}-${i}`}>
                <BreadcrumbItem className={cn(last ? 'min-w-0' : 'hidden sm:inline-flex')}>
                  {c.href && !last ? (
                    <BreadcrumbLink asChild>
                      <Link href={c.href}>{c.label}</Link>
                    </BreadcrumbLink>
                  ) : (
                    <BreadcrumbPage className="truncate font-medium">{c.label}</BreadcrumbPage>
                  )}
                </BreadcrumbItem>
                {!last ? <BreadcrumbSeparator className="hidden sm:flex [&>svg]:size-3" /> : null}
              </Fragment>
            );
          })}
        </BreadcrumbList>
      </Breadcrumb>

      <button
        type="button"
        onClick={() => setCommandOpen(true)}
        data-no-press
        className={cn(
          'hidden h-8 w-56 items-center gap-2 rounded-md border border-input bg-field pr-1.5 pl-2.5 text-sm text-muted-foreground md:inline-flex lg:w-64',
          'outline-none hover:text-foreground active:bg-accent focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring',
        )}
        aria-label="Ara (⌘K)"
      >
        <Search className="size-4" />
        <span className="flex-1 text-left">Ara veya git…</span>
        <kbd className="rounded-sm border border-border px-1.5 py-px font-mono text-[11px] text-muted-foreground">⌘K</kbd>
      </button>
      <Button variant="ghost" size="icon-sm" className="size-11 md:hidden" onClick={() => setCommandOpen(true)} aria-label="Ara" data-no-press>
        <Search className="size-4" />
      </Button>

      {/* Bildirim zili — docs/modules/bildirimler.md §2 (30 sn polling, sayaç) */}
      <NotificationBell />
      <ThemeToggle />
      <UserMenu />
    </header>
  );
}
