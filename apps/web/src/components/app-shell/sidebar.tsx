'use client';

import type { CSSProperties } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronDown, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { cn } from '@/lib/utils';
import { isActivePath, matchNav, type MenuGroup, type NavGroup } from '@/lib/nav';
import { Logotype } from '@/components/logotype';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useShell } from './app-shell';
import { navCurrent, useNavGroups } from './use-nav-groups';
import { useSidebarResize } from './use-sidebar-resize';

/** Sol kenar çubuğu (md ve üstü). Daraltılmışsa yalnızca grup ikonları + açılır menü. */
export function Sidebar() {
  const shell = useShell();
  const { nav, setCollapsed } = shell;
  const pathname = usePathname();
  const { asideRef, collapsed, cssWidth, handleProps } = useSidebarResize(shell);

  return (
    <aside
      ref={asideRef}
      data-collapsed={collapsed}
      style={{ '--sidebar-w': cssWidth } as CSSProperties}
      // z-31: tutma alanının taşan kısmı yapışkan üst barın (z-30) altında kalmasın
      className="sticky top-0 z-31 hidden h-dvh w-(--sidebar-w) shrink-0 border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-[width] duration-200 ease-in-out data-[resizing]:transition-none md:block print:hidden"
    >
      {/* İçerik hedef genişlikte durur, geçiş boyunca kenardan kırpılır: yazı alt satıra kaymaz */}
      <div className="h-full overflow-hidden">
        <div className="flex h-full w-[calc(var(--sidebar-w)-1px)] flex-col">
          {/* h-12 + alt çizgi: üst bar ile aynı hizada */}
          <div className={cn('flex h-12 shrink-0 items-center border-b border-sidebar-border', collapsed ? 'justify-center px-0' : 'px-5.5')}>
            <Logotype size="sm" compact={collapsed} href="/" />
          </div>

          <nav aria-label="Ana menü" className="scrollbar-thin flex-1 overflow-y-auto px-3 py-2">
            {collapsed ? <CollapsedGroups nav={nav} pathname={pathname} /> : <ExpandedGroups nav={nav} pathname={pathname} />}
          </nav>

          <div
            className={cn(
              'flex shrink-0 items-center border-t border-sidebar-border p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]',
              collapsed ? 'justify-center' : 'justify-between',
            )}
          >
            {!collapsed ? (
              <span className="px-2 text-[12px] whitespace-nowrap text-muted-foreground">
                <kbd className="rounded-sm border border-sidebar-border bg-background px-1.5 py-px font-mono text-[11px]">⌘B</kbd> daralt
              </span>
            ) : null}
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={() => setCollapsed(!collapsed)}
                  className="grid size-8 place-items-center rounded-md text-muted-foreground outline-none hover:bg-sidebar-accent/60 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                  aria-label={collapsed ? 'Kenar çubuğunu genişlet' : 'Kenar çubuğunu daralt'}
                >
                  {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
                </button>
              </TooltipTrigger>
              <TooltipContent side="right">{collapsed ? 'Genişlet' : 'Daralt'} · ⌘B</TooltipContent>
            </Tooltip>
          </div>
        </div>
      </div>

      {/* Tutma alanı kenarlığın dışında: menünün kaydırma çubuğunu örtmez. Çizgi üzerine gelince belirir. */}
      <div
        {...handleProps}
        className="absolute inset-y-0 left-full w-2 cursor-col-resize touch-none outline-none select-none after:absolute after:inset-y-0 after:left-0 after:w-0.5 after:bg-ring after:opacity-0 after:transition-opacity hover:after:opacity-100 focus-visible:after:opacity-100 active:after:opacity-100"
      />
    </aside>
  );
}

function ExpandedGroups({ nav, pathname }: { nav: MenuGroup[]; pathname: string }) {
  // Menüde olmayan sayfada da (ör. /depo/stok) başlığı seçili kalsın
  const { activeGroupId, isOpen, toggle, animate } = useNavGroups(nav, pathname);

  return (
    <ul className="space-y-1">
      {nav.map((group) => {
        if (group.items.length === 1) {
          const item = group.items[0]!;
          return (
            <li key={group.id}>
              <NavLink href={item.href} icon={group.icon} label={item.label} current={navCurrent(pathname, item.href, group.id === activeGroupId)} />
            </li>
          );
        }
        const opened = isOpen(group.id);
        const groupActive = group.id === activeGroupId;
        const listId = `nav-group-${group.id}`;
        // Seçili görünüm alt sayfadadır; kapalıyken ya da sayfa menüde yokken yerini başlık taşır
        const headingSelected = groupActive && (!opened || !group.items.some((item) => navCurrent(pathname, item.href, false)));
        return (
          <li key={group.id}>
            {/* Bağlantı ve ok kardeş: iç içe etkileşimli öğe olmaz */}
            <div className="flex items-center gap-0.5">
              <NavLink
                href={group.href}
                icon={group.icon}
                label={group.label}
                current={headingSelected ? navCurrent(pathname, group.href, true) : undefined}
                className={cn('min-w-0 flex-1', groupActive && !headingSelected && 'text-foreground')}
              />
              <button
                type="button"
                onClick={() => toggle(group.id)}
                aria-expanded={opened}
                aria-controls={listId}
                aria-label={`${group.label} alt sayfalarını ${opened ? 'gizle' : 'göster'}`}
                className="grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground outline-none hover:bg-sidebar-accent/60 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                <ChevronDown
                  className={cn(
                    'size-3.5 text-muted-foreground/70',
                    animate && 'transition-transform duration-200 ease-in-out',
                    opened ? 'rotate-0' : '-rotate-90',
                  )}
                  aria-hidden
                />
              </button>
            </div>
            {/* `aria-controls` hedefi kapalıyken de DOM'da kalır; `inert` + `visibility` ile erişilemez.
                `visibility` geçişte olduğu için kapanırken liste animasyon bitene kadar görünür. */}
            <div
              id={listId}
              inert={!opened}
              style={{ visibility: opened ? 'visible' : 'hidden' }}
              className={cn(
                'grid',
                opened ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
                animate && 'transition-[grid-template-rows,visibility] duration-200 ease-in-out',
              )}
            >
              <div className="min-h-0 overflow-hidden">
                {/* ml-4.5: dikey çizgi üst başlık ikonunun ortasında durur */}
                <ul className="mt-1 ml-4.5 space-y-0.5 border-l border-sidebar-border pl-2">
                  {group.items.map((item) => (
                    <li key={item.href}>
                      <NavLink href={item.href} label={item.label} current={opened ? navCurrent(pathname, item.href, false) : undefined} nested />
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function NavLink({
  href,
  icon: Icon,
  label,
  current,
  nested,
  className,
}: {
  href: string;
  icon?: NavGroup['icon'];
  label: string;
  /** Verilirse satır seçili görünür; değeri `aria-current` olur */
  current: 'page' | 'true' | undefined;
  nested?: boolean;
  className?: string;
}) {
  const active = current !== undefined;
  return (
    <Link
      href={href}
      aria-current={current}
      className={cn(
        // Seçili öğe: gri zemin, koyu metin; yeşil yalnızca ikonda
        'relative flex h-8 items-center gap-2.5 rounded-md px-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
        // Alt listede halka içe çizilir: açılıp kapanan kap dışını kırpar
        nested ? 'focus-visible:ring-inset' : 'font-medium',
        active ? 'bg-sidebar-accent font-medium text-sidebar-accent-foreground' : 'text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-foreground',
        className,
      )}
    >
      {Icon ? <Icon className={cn('size-4 shrink-0', active ? 'text-brand' : 'text-muted-foreground')} strokeWidth={1.75} /> : null}
      <span className="truncate">{label}</span>
    </Link>
  );
}

function CollapsedGroups({ nav, pathname }: { nav: NavGroup[]; pathname: string }) {
  const activeGroupId = matchNav(pathname)?.group.id;
  return (
    <ul className="flex flex-col items-center gap-0.5">
      {nav.map((group) => {
        const active = group.id === activeGroupId;
        const single = group.items.length === 1;
        const Icon = group.icon;
        const trigger = (
          <span
            className={cn(
              'grid size-8 place-items-center rounded-md',
              active ? 'bg-sidebar-accent text-brand' : 'text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground',
            )}
          >
            <Icon className="size-4" strokeWidth={1.75} />
          </span>
        );
        if (single) {
          const item = group.items[0]!;
          return (
            <li key={group.id}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Link
                    href={item.href}
                    aria-label={item.label}
                    aria-current={navCurrent(pathname, item.href, active)}
                    className="block rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                  >
                    {trigger}
                  </Link>
                </TooltipTrigger>
                <TooltipContent side="right">{item.label}</TooltipContent>
              </Tooltip>
            </li>
          );
        }
        return (
          <li key={group.id}>
            <DropdownMenu>
              <Tooltip>
                <TooltipTrigger asChild>
                  <DropdownMenuTrigger asChild>
                    <button type="button" aria-label={group.label} className="block rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring/50">
                      {trigger}
                    </button>
                  </DropdownMenuTrigger>
                </TooltipTrigger>
                <TooltipContent side="right">{group.label}</TooltipContent>
              </Tooltip>
              <DropdownMenuContent side="right" align="start" sideOffset={8} className="min-w-44">
                <DropdownMenuLabel className="text-[12px] text-muted-foreground">{group.label}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {group.items.map((item) => (
                  <DropdownMenuItem key={item.href} asChild>
                    <Link href={item.href} className={cn(isActivePath(pathname, item.href) && 'bg-accent')}>
                      <item.icon className="size-4 text-muted-foreground" />
                      {item.label}
                    </Link>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </li>
        );
      })}
    </ul>
  );
}
