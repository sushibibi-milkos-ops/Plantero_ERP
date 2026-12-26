// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { filterNav } from '@/lib/nav';
import { MobileNav } from '../mobile-nav';

const state = vi.hoisted(() => ({ pathname: '/kokpit', setMobileMenuOpen: vi.fn() }));
vi.mock('next/navigation', () => ({ usePathname: () => state.pathname }));
vi.mock('@/modules/auth/actions', () => ({ logout: () => {} }));
vi.mock('@/components/app-shell/app-shell', () => ({
  useShell: () => ({
    can: () => true,
    nav: filterNav(() => true),
    user: { fullName: 'Deneme Kullanıcı', roles: [] },
    mobileMenuOpen: true,
    setMobileMenuOpen: state.setMobileMenuOpen,
  }),
}));

afterEach(() => {
  cleanup();
  state.setMobileMenuOpen.mockClear();
});

describe('mobil menü', () => {
  const link = (name: string) => within(screen.getByRole('dialog')).getByRole('link', { name });

  it('tek sayfalı bölüm menüde olmayan sayfasında da seçili kalır', () => {
    state.pathname = '/depo/stok';
    render(<MobileNav />);
    expect(link('Çıkış Fişleri').getAttribute('aria-current')).toBe('true');
  });

  it('bulunulan sayfanın bağlantısına dokununca menüyü kapatır', () => {
    state.pathname = '/kokpit';
    render(<MobileNav />);
    // jsdom sayfa gezinmesini desteklemez
    window.addEventListener('click', (e) => e.preventDefault(), { once: true });
    fireEvent.click(link('Ana Sayfa'));
    expect(state.setMobileMenuOpen).toHaveBeenCalledWith(false);
  });
});
