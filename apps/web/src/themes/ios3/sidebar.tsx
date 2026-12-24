'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronRight, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { cn } from '@/lib/utils';
import { isActivePath, type NavGroup } from '@/lib/nav';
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

const OPEN_GROUPS_KEY = 'plantero_nav_open';

function readOpenGroups(): string[] | null {
  try {
    const raw = localStorage.getItem(OPEN_GROUPS_KEY);
    return raw ? (JSON.parse(raw) as string[]) : null;
  } catch {
    return null;
  }
}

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
        <Logotype size="sm" compact={collapsed} href="/kokpit" />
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

function ExpandedGroups({ nav, pathname }: { nav: NavGroup[]; pathname: string }) {
  const activeGroupId = nav.find((g) => g.items.some((i) => isActivePath(pathname, i.href)))?.id;
  const [open, setOpen] = useState<string[] | null>(null);

  useEffect(() => {
    setOpen(readOpenGroups());
  }, []);

  const isOpen = (g: NavGroup) => (open === null ? g.id === activeGroupId || g.id === 'kokpit' : open.includes(g.id) || g.id === activeGroupId);

  const toggle = (id: string) => {
    const base = open ?? nav.filter(isOpen).map((g) => g.id);
    const next = base.includes(id) ? base.filter((x) => x !== id) : [...base, id];
    setOpen(next);
    try {
      localStorage.setItem(OPEN_GROUPS_KEY, JSON.stringify(next));
    } catch {
      /* depolama kapalı olabilir */
    }
  };

  return (
    <ul className="ios-list">
      {nav.map((group) => {
        const single = group.items.length === 1 && group.items[0]!.href === '/kokpit';
        if (single) {
          const item = group.items[0]!;
          return (
            <li key={group.id}>
              <NavLink groupId={group.id} href={item.href} icon={item.icon} label={item.label} active={isActivePath(pathname, item.href)} />
            </li>
          );
        }
        const opened = isOpen(group);
        return (
          <li key={group.id}>
            <button type="button" onClick={() => toggle(group.id)} aria-expanded={opened} className="ios-row">
              <NavBadge groupId={group.id} icon={group.icon} />
              <span className="flex-1 truncate text-left">{group.label}</span>
              <ChevronRight className={cn('ios-chevron size-[18px]', opened && 'rotate-90')} strokeWidth={2.5} aria-hidden />
            </button>
            {opened ? (
              <ul>
                {group.items.map((item) => (
                  <li key={item.href}>
                    <NavLink groupId={group.id} href={item.href} label={item.label} active={isActivePath(pathname, item.href)} nested />
                  </li>
                ))}
              </ul>
            ) : null}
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
  active,
  nested,
}: {
  groupId: string;
  href: string;
  icon?: NavGroup['icon'];
  label: string;
  active: boolean;
  nested?: boolean;
}) {
  return (
    <Link href={href} aria-current={active ? 'page' : undefined} className={nested ? 'ios-row-sub' : 'ios-row'}>
      {Icon ? <NavBadge groupId={groupId} icon={Icon} /> : null}
      <span className="flex-1 truncate">{label}</span>
      <ChevronRight className="ios-chevron size-[18px]" strokeWidth={2.5} aria-hidden />
    </Link>
  );
}

function CollapsedGroups({ nav, pathname }: { nav: NavGroup[]; pathname: string }) {
  return (
    <ul className="flex flex-col items-center gap-0.5">
      {nav.map((group) => {
        const active = group.items.some((i) => isActivePath(pathname, i.href));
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
                  <Link href={item.href} aria-label={item.label} aria-current={active ? 'page' : undefined}>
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
