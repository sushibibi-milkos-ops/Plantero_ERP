'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { usePathname } from 'next/navigation';
import { filterNav, makeCan, type MenuGroup, type PermissionChecker } from '@/lib/nav';
import { Sidebar } from './sidebar';
import { Topbar } from './topbar';
import { MobileNav } from './mobile-nav';
import { CommandMenu } from './command-menu';
import { SIDEBAR_COOKIE, SIDEBAR_WIDTH_COOKIE } from './sidebar-cookie';

export type ShellUser = {
  userId: string;
  userEmail: string;
  fullName: string;
  roles: string[];
  permissions: string[];
};

type ShellContextValue = {
  user: ShellUser;
  can: PermissionChecker;
  nav: MenuGroup[];
  collapsed: boolean;
  setCollapsed: (v: boolean) => void;
  /** Açık kenar çubuğunun kayıtlı genişliği (px); dar ekranda CSS %40 ile sınırlar */
  width: number;
  setWidth: (v: number) => void;
  commandOpen: boolean;
  setCommandOpen: (v: boolean) => void;
  mobileMenuOpen: boolean;
  setMobileMenuOpen: (v: boolean) => void;
  /** Odak modu: kesintiye kapalı, tek görevli akışlar (ör. depo toplama ekranı) kenar çubuğu +
   *  üst bar'ı kaldırır. `useFocusMode()` ile açılıp kapatılır (bkz. app-shell/use-focus-mode.ts). */
  focusMode: boolean;
  setFocusMode: (v: boolean) => void;
};

const ShellContext = createContext<ShellContextValue | null>(null);

export function useShell(): ShellContextValue {
  const ctx = useContext(ShellContext);
  if (!ctx) throw new Error('useShell yalnızca AppShell içinde kullanılabilir');
  return ctx;
}

/**
 * Uygulama kabuğu: sol kenar çubuğu + üst bar + mobil alt sekmeler + ⌘K.
 * Daraltma durumu ve genişlik cookie'de tutulur (SSR'da doğru genişlikle gelir, zıplama olmaz).
 */
export function AppShell({
  user,
  initialCollapsed,
  initialWidth,
  children,
}: {
  user: ShellUser;
  initialCollapsed: boolean;
  initialWidth: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsedState] = useState(initialCollapsed);
  const [width, setWidthState] = useState(initialWidth);
  const [commandOpen, setCommandOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [focusMode, setFocusMode] = useState(false);

  const can = useMemo(() => makeCan(user.roles, user.permissions), [user.roles, user.permissions]);
  const nav = useMemo(() => filterNav(can), [can]);

  const setCollapsed = useCallback((v: boolean) => {
    setCollapsedState(v);
    document.cookie = `${SIDEBAR_COOKIE}=${v ? 'collapsed' : 'expanded'}; path=/; max-age=31536000; samesite=lax`;
  }, []);

  const setWidth = useCallback((v: number) => {
    setWidthState(v);
    document.cookie = `${SIDEBAR_WIDTH_COOKIE}=${v}; path=/; max-age=31536000; samesite=lax`;
  }, []);

  // Rota değişince mobil menüyü kapat. Odak modunu burada sıfırlamıyoruz — `useFocusMode()` kendi
  // unmount temizliğiyle kapatır (bkz. use-focus-mode.ts); pathname'e bağlarsak aynı commit'te
  // hem hook'un "aç" efekti hem buradaki "kapat" efekti yarışır ve sıralama garantisiz olur.
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  // Klavye: ⌘K arama, ⌘B / [ kenar çubuğu
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((v) => !v);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b' && !typing) {
        e.preventDefault();
        setCollapsed(!collapsed);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [collapsed, setCollapsed]);

  const value = useMemo<ShellContextValue>(
    () => ({ user, can, nav, collapsed, setCollapsed, width, setWidth, commandOpen, setCommandOpen, mobileMenuOpen, setMobileMenuOpen, focusMode, setFocusMode }),
    [user, can, nav, collapsed, setCollapsed, width, setWidth, commandOpen, mobileMenuOpen, focusMode],
  );

  // Odak modu: kenar çubuğu, üst bar ve mobil sekmeler kalkar; içerik viewport'un tamamını kullanır.
  // Toplama/sayım gibi kesintiye kapalı tek görevli akışlar için (docs bulgusu: 900px+ boşa giden
  // masaüstü alanı). CommandMenu (⌘K) kasıtlı olarak açık kalır — klavye kısayolları her yerde çalışır.
  if (focusMode) {
    return (
      <ShellContext.Provider value={value}>
        <div className="min-h-dvh bg-background">
          <main
            id="main"
            className="min-h-dvh px-[max(1rem,env(safe-area-inset-left))] pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] md:px-6 md:py-6"
          >
            {children}
          </main>
        </div>
        <CommandMenu />
      </ShellContext.Provider>
    );
  }

  return (
    <ShellContext.Provider value={value}>
      <div className="flex min-h-dvh bg-background print:min-h-0">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col overflow-x-clip print:overflow-visible">
          <Topbar />
          {/* Mobil alt dolgu: alt sekmeler (--tabbar-h, güvenli alan dahil) + 72px yapışkan eylem şeridi
              payı; formun son alanları örtülmesin (docs/MOBILE-AUDIT.md). */}
          <main id="main" className="flex-1 px-4 pt-4 pb-[calc(var(--tabbar-h)+4.5rem)] md:px-6 md:pt-8 md:pb-12">
            <div className="mx-auto w-full max-w-[1400px]">{children}</div>
          </main>
        </div>
        <MobileNav />
        <CommandMenu />
      </div>
    </ShellContext.Provider>
  );
}
