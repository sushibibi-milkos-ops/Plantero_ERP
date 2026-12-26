// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { filterNav } from '@/lib/nav';
import { Sidebar } from '../sidebar';
import { navCurrent, parseOpenGroups } from '../use-nav-groups';

const state = vi.hoisted(() => ({ pathname: '/kokpit', collapsed: false, width: 240, setCollapsed: vi.fn(), setWidth: vi.fn() }));
vi.mock('next/navigation', () => ({ usePathname: () => state.pathname }));
vi.mock('@/components/app-shell/app-shell', () => ({
  useShell: () => ({
    nav: filterNav(() => true),
    collapsed: state.collapsed,
    setCollapsed: state.setCollapsed,
    width: state.width,
    setWidth: state.setWidth,
  }),
}));

afterEach(() => {
  cleanup();
  localStorage.clear();
  state.collapsed = false;
  state.width = 240;
  state.setCollapsed.mockClear();
  state.setWidth.mockClear();
});

describe('parseOpenGroups', () => {
  it('yalnızca metin dizisini kabul eder', () => {
    expect(parseOpenGroups('["satis","silinmis-baslik"]')).toEqual(['satis', 'silinmis-baslik']);
    expect(parseOpenGroups('["satis",3,null]')).toEqual(['satis']);
    for (const raw of [null, '', '{}', '5', '"satis"', 'null', '[satis']) expect(parseOpenGroups(raw)).toBeNull();
  });
});

describe('navCurrent', () => {
  it('`page` yalnızca kendi sayfasında, başka sayfadaki seçili satırda `true`', () => {
    expect(navCurrent('/depo/sevkiyat/123', '/depo/sevkiyat', true)).toBe('page');
    expect(navCurrent('/depo/stok', '/depo/sevkiyat', true)).toBe('true');
    expect(navCurrent('/ayarlar/roller', '/ayarlar', true)).toBe('true');
    expect(navCurrent('/depo/stok', '/depo/sevkiyat', false)).toBeUndefined();
  });
});

describe('klasik kenar çubuğu', () => {
  const view = () => (
    <TooltipProvider>
      <Sidebar />
    </TooltipProvider>
  );
  const nav = () => within(screen.getByRole('navigation', { name: 'Ana menü' }));
  const arrow = (group: string) => nav().getByRole('button', { name: new RegExp(`^${group} alt sayfalarını`) });
  const link = (name: string) => nav().queryByRole('link', { name });
  const currentLinks = () => Array.from(document.querySelectorAll('[aria-current="page"]')).map((el) => el.textContent);

  it('başlık bağlantı, ok ayrı düğmedir ve aria-controls listeyi gösterir', () => {
    state.pathname = '/kokpit';
    render(view());
    const heading = link('Finans')!;
    expect(heading.getAttribute('href')).toBe('/finans/nakit-akisi');
    expect(heading.querySelector('button')).toBeNull();
    const button = arrow('Finans');
    expect(button.closest('a')).toBeNull();
    expect(button.getAttribute('aria-expanded')).toBe('false');
    const list = document.getElementById(button.getAttribute('aria-controls')!)!;
    expect(list).not.toBeNull();
    // Bağlantılar DOM'da durur ama klavye ve ekran okuyucu erişemez
    expect(list.querySelector('a[href="/muhasebe/banka"]')).not.toBeNull();
    expect(list.hasAttribute('inert')).toBe(true);
    expect(list.style.visibility).toBe('hidden');
    expect(link('Banka')).toBeNull();

    fireEvent.click(button);
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(button.getAttribute('aria-label')).toBe('Finans alt sayfalarını gizle');
    expect(list.hasAttribute('inert')).toBe(false);
    expect(link('Banka')).not.toBeNull();
  });

  it('etkin başlık da kapanır; başlık sayfayı işaretler, gezinince yeniden açılır', () => {
    state.pathname = '/finans/nakit-akisi';
    const { rerender } = render(view());
    expect(arrow('Finans').getAttribute('aria-expanded')).toBe('true');
    expect(link('Finans')!.getAttribute('aria-current')).toBeNull();
    expect(currentLinks()).toEqual(['Nakit Akışı']);

    fireEvent.click(arrow('Finans'));
    expect(arrow('Finans').getAttribute('aria-expanded')).toBe('false');
    expect(link('Banka')).toBeNull();
    expect(currentLinks()).toEqual(['Finans']);

    state.pathname = '/muhasebe/banka';
    rerender(view());
    expect(arrow('Finans').getAttribute('aria-expanded')).toBe('true');
    expect(currentLinks()).toEqual(['Banka']);
  });

  it('menüde olmayan sayfada açık başlık seçili görünür', () => {
    state.pathname = '/muhasebe/faturalar';
    render(view());
    expect(arrow('Finans').getAttribute('aria-expanded')).toBe('true');
    expect(link('Finans')!.getAttribute('aria-current')).toBe('true');
    expect(document.querySelectorAll('[aria-current]')).toHaveLength(1);
  });

  it('görünen öğedeyken açık başlık seçili görünmez', () => {
    state.pathname = '/muhasebe/banka';
    render(view());
    expect(link('Finans')!.getAttribute('aria-current')).toBeNull();
    expect(link('Banka')!.getAttribute('aria-current')).toBe('page');
    expect(document.querySelectorAll('[aria-current]')).toHaveLength(1);
  });

  it('bozuk saklı değer hata vermez', () => {
    localStorage.setItem('plantero_nav_open', '{"satis":true}');
    state.pathname = '/satis/siparisler';
    render(view());
    expect(arrow('Satış').getAttribute('aria-expanded')).toBe('true');
    expect(arrow('Finans').getAttribute('aria-expanded')).toBe('false');
  });
});

describe('kenar çubuğu genişliği', () => {
  const view = () => (
    <TooltipProvider>
      <Sidebar />
    </TooltipProvider>
  );
  const handle = () => screen.getByRole('separator', { name: 'Kenar çubuğu genişliği' });
  const aria = (name: string) => handle().getAttribute(`aria-${name}`);

  it('tutma alanı dikey ayırıcıdır ve sınırlarını bildirir', () => {
    state.width = 300;
    render(view());
    expect([aria('orientation'), aria('valuenow'), aria('valuemin'), aria('valuemax')]).toEqual(['vertical', '300', '208', '360']);
  });

  it('ok tuşları 16px adımlar, sınırı aşmaz', () => {
    render(view());
    fireEvent.keyDown(handle(), { key: 'ArrowRight' });
    fireEvent.keyDown(handle(), { key: 'ArrowLeft' });
    expect(state.setWidth.mock.calls).toEqual([[256], [224]]);

    cleanup();
    state.setWidth.mockClear();
    state.width = 208;
    render(view());
    fireEvent.keyDown(handle(), { key: 'ArrowLeft' });
    expect(state.setWidth).not.toHaveBeenCalled();
  });

  it('çift tıklama varsayılan genişliğe döndürür', () => {
    state.width = 320;
    render(view());
    fireEvent.doubleClick(handle());
    expect(state.setWidth).toHaveBeenCalledWith(240);
    expect(state.setCollapsed).not.toHaveBeenCalled();
  });

  it('daraltılmışken sağ ok açar', () => {
    state.collapsed = true;
    render(view());
    expect(aria('valuenow')).toBe('56');
    fireEvent.keyDown(handle(), { key: 'ArrowRight' });
    expect(state.setCollapsed).toHaveBeenCalledWith(false);
    expect(state.setWidth).not.toHaveBeenCalled();
  });
});
