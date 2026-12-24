'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronRight, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { cn } from '@/lib/utils';
import { isActivePath, matchNav, type MenuGroup, type NavGroup } from '@/lib/nav';
import { Logotype } from '@/components/logotype';
import { NavBadge } from './nav-badge';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useShell } from '@/components/app-shell/app-shell';
import { navCurrent, useNavGroups } from '@/components/app-shell/use-nav-groups';

/** Sol kenar çubuğu (md ve üstü). Daraltılmışsa yalnızca grup ikonları + açılır menü. */
export function Sidebar() {
  const { nav, collapsed, setCollapsed } = useShell();
  const pathname = usePathname();

  return (
    <aside
      data-collapsed={collapsed}
      className={cn(
        // iOS 3 Ayarlar uygulaması: pinstripe zemin üzerinde gruplu liste (ios3.css `.ios-sidebar`)
        'ios-sidebar sticky top-0 hidden h-dvh shrink-0 flex-col text-sidebar-foreground md:flex',
        collapsed ? 'w-14' : 'w-60',
      )}
    >
      <div className={cn('ios-logo-strip flex h-12 shrink-0 items-center', collapsed ? 'justify-center px-0' : 'px-5')}>
        <Logotype size="sm" compact={collapsed} href="/" />
      </div>

      <nav aria-label="Ana menü" className="scrollbar-thin flex-1 overflow-y-auto px-2.5 py-3">
        {collapsed ? <CollapsedGroups nav={nav} pathname={pathname} /> : <ExpandedGroups nav={nav} pathname={pathname} />}
      </nav>

      <div className={cn('flex items-center border-t border-[var(--group-border)] p-2.5', collapsed ? 'justify-center' : 'justify-between')}>
        {!collapsed ? (
          <span className="px-2 text-[12px] text-muted-foreground">
            <kbd className="rounded-md bg-fill px-1.5 py-px font-mono text-[11px]">⌘B</kbd> daralt
          </span>
        ) : null}
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={() => setCollapsed(!collapsed)}
              className="grid size-9 place-items-center rounded-[10px] text-muted-foreground hover:bg-fill hover:text-foreground"
              aria-label={collapsed ? 'Kenar çubuğunu genişlet' : 'Kenar çubuğunu daralt'}
            >
              {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
            </button>
          </TooltipTrigger>
          <TooltipContent side="right">{collapsed ? 'Genişlet' : 'Daralt'} · ⌘B</TooltipContent>
        </Tooltip>
      </div>
    </aside>
  );
}

function ExpandedGroups({ nav, pathname }: { nav: MenuGroup[]; pathname: string }) {
  // Menüde olmayan sayfada da (ör. /depo/stok) başlığı seçili kalsın
  const { activeGroupId, isOpen, toggle } = useNavGroups(nav, pathname);

  return (
    <ul className="ios-list">
      {nav.map((group) => {
        if (group.items.length === 1) {
          const item = group.items[0]!;
          return (
            <li key={group.id}>
              <NavLink groupId={group.id} href={item.href} icon={group.icon} label={item.label} current={navCurrent(pathname, item.href, group.id === activeGroupId)} />
            </li>
          );
        }
        const opened = isOpen(group.id);
        const listId = `nav-group-${group.id}`;
        return (
          <li key={group.id}>
            {/* Satır tek görünür; içinde bağlantı ve ok kardeştir, iç içe etkileşimli öğe olmaz */}
            <div className={cn('ios-row gap-0! px-0!', !opened && 'ios-row-last')}>
              <Link
                href={group.href}
                // Açıkken seçili görünüm alt sayfadadır; kapalıyken yerini başlık taşır (ios3.css `:has`)
                aria-current={group.id === activeGroupId && !opened ? navCurrent(pathname, group.href, true) : undefined}
                className="flex min-w-0 flex-1 items-center gap-2.5 self-stretch pl-2.5 focus-visible:-outline-offset-2"
              >
                <NavBadge groupId={group.id} icon={group.icon} />
                <span className="flex-1 truncate">{group.label}</span>
              </Link>
              <button
                type="button"
                onClick={() => toggle(group.id)}
                aria-expanded={opened}
                aria-controls={listId}
                aria-label={`${group.label} alt sayfalarını ${opened ? 'gizle' : 'göster'}`}
                // Ok, diğer satırlardaki oklarla aynı hizada kalsın: sağdan 10px
                className="flex w-11 shrink-0 items-center justify-end self-stretch pr-2.5 focus-visible:-outline-offset-2"
              >
                <ChevronRight className={cn('ios-chevron size-[18px]', opened && 'rotate-90')} strokeWidth={2.5} aria-hidden />
              </button>
            </div>
            {/* `aria-controls` hedefi kapalıyken de DOM'da kalsın diye `hidden` */}
            <ul id={listId} hidden={!opened}>
              {group.items.map((item) => (
                <li key={item.href}>
                  <NavLink groupId={group.id} href={item.href} label={item.label} current={opened ? navCurrent(pathname, item.href, false) : undefined} nested />
                </li>
              ))}
            </ul>
          </li>
        );
      })}
    </ul>
  );
}

function NavLink({
  groupId,
  href,
  icon: Icon,
  label,
  current,
  nested,
}: {
  groupId: string;
  href: string;
  icon?: NavGroup['icon'];
  label: string;
  /** Verilirse satır seçili görünür (ios3.css `[aria-current]`) */
  current: 'page' | 'true' | undefined;
  nested?: boolean;
}) {
  return (
    <Link href={href} aria-current={current} className={nested ? 'ios-row-sub' : 'ios-row'}>
      {Icon ? <NavBadge groupId={groupId} icon={Icon} /> : null}
      <span className="flex-1 truncate">{label}</span>
      <ChevronRight className="ios-chevron size-[18px]" strokeWidth={2.5} aria-hidden />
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
              'grid size-10 place-items-center rounded-[10px] hover:bg-fill',
              active && 'bg-[image:var(--chrome)] shadow-[inset_0_1px_0_var(--chrome-hi)]',
            )}
          >
            <NavBadge groupId={group.id} icon={Icon} />
          </span>
        );
        if (single) {
          const item = group.items[0]!;
          return (
            <li key={group.id}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Link href={item.href} aria-label={item.label} aria-current={navCurrent(pathname, item.href, active)}>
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
                    <button type="button" aria-label={group.label}>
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
                      <item.icon className="size-[18px]" />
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
