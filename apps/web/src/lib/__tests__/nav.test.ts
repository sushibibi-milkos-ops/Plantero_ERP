import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { permissionsForRoles, ROLE_CODES } from '@plantero/core/auth/rbac';
import { buildCrumbs, canOpen, filterNav, landingRoute, makeCan, mobileTabs, NAV } from '../nav';

const id = '0b8f7a52-2c1e-4f55-9d3a-6a1f3c2b9e10';
const none = makeCan([], []);
const admin = makeCan(['admin'], []);

/** Gerçek rol ön ayarları; `admin` kısayolu devreye girmeden izin listesiyle */
const forRoles = (...roles: string[]) => makeCan(roles, permissionsForRoles(roles));

const menuOf = (can: ReturnType<typeof makeCan>) => Object.fromEntries(filterNav(can).map((g) => [g.label, g.items.map((i) => i.label)]));

const HOME = { 'Ana Sayfa': ['Ana Sayfa'] };
const PRODUCTS = { Ürünler: ['Ürünler'] };
const SALES = { Satış: ['Siparişler', 'B2B Talepleri', 'Müşteriler'] };
const DISPATCH = { Depo: ['Çıkış Fişleri'] };
const FINANCE = { Finans: ['Banka', 'Nakit Akışı', 'Krediler'] };
const FULL = { ...HOME, ...SALES, ...DISPATCH, ...PRODUCTS, ...FINANCE, Ayarlar: ['Ayarlar'] };
const ACCOUNTING = { ...HOME, Satış: ['Müşteriler'], ...PRODUCTS, ...FINANCE };

const ROLE_CASES: Array<{ roles: string[]; menu: Record<string, string[]>; tabs: string[]; landing: string }> = [
  { roles: ['admin'], menu: FULL, tabs: ['Ana Sayfa', 'Siparişler', 'Çıkış Fişleri'], landing: '/kokpit' },
  { roles: ['genel_mudur'], menu: FULL, tabs: ['Ana Sayfa', 'Siparişler', 'Çıkış Fişleri'], landing: '/kokpit' },
  { roles: ['muhasebe', 'finans'], menu: ACCOUNTING, tabs: ['Ana Sayfa', 'Banka', 'Nakit Akışı'], landing: '/kokpit' },
  { roles: ['muhasebe'], menu: ACCOUNTING, tabs: ['Ana Sayfa', 'Banka', 'Nakit Akışı'], landing: '/kokpit' },
  { roles: ['finans'], menu: ACCOUNTING, tabs: ['Ana Sayfa', 'Banka', 'Nakit Akışı'], landing: '/kokpit' },
  { roles: ['satis'], menu: { ...HOME, ...SALES, ...PRODUCTS }, tabs: ['Ana Sayfa', 'Siparişler', 'B2B Talepleri'], landing: '/kokpit' },
  { roles: ['depo'], menu: { ...HOME, ...DISPATCH, ...PRODUCTS }, tabs: ['Ana Sayfa', 'Çıkış Fişleri'], landing: '/kokpit' },
  { roles: ['uretim_sefi'], menu: { ...HOME, ...DISPATCH, ...PRODUCTS }, tabs: ['Ana Sayfa', 'Çıkış Fişleri'], landing: '/kokpit' },
  { roles: ['satin_alma'], menu: PRODUCTS, tabs: [], landing: '/ana-veri/urunler' },
  { roles: ['ihracat'], menu: { ...SALES, ...PRODUCTS }, tabs: ['Siparişler', 'B2B Talepleri'], landing: '/satis/siparisler' },
  { roles: ['uretim_operatoru'], menu: PRODUCTS, tabs: [], landing: '/operator' },
  { roles: ['arge'], menu: PRODUCTS, tabs: [], landing: '/ana-veri/urunler' },
  { roles: ['kalite'], menu: { ...HOME, ...PRODUCTS }, tabs: ['Ana Sayfa'], landing: '/kokpit' },
  { roles: ['bakim'], menu: { ...HOME, ...PRODUCTS }, tabs: ['Ana Sayfa'], landing: '/kokpit' },
];

describe('rol menüleri', () => {
  it('her rol ön ayarı test ediliyor', () => {
    expect(new Set(ROLE_CASES.flatMap((c) => c.roles))).toEqual(new Set(ROLE_CODES));
  });

  it.each(ROLE_CASES)('$roles: menü, alt çubuk ve giriş sayfası', ({ roles, menu, tabs, landing }) => {
    const can = forRoles(...roles);
    expect(menuOf(can)).toEqual(menu);
    // Başlık sırası da sözleşmenin parçası
    expect(Object.keys(menuOf(can))).toEqual(Object.keys(menu));
    expect(mobileTabs(can).map((t) => t.label)).toEqual(tabs);
    expect(landingRoute(can)).toBe(landing);
    expect(canOpen(landing, can)).toBe(true);
  });

  it.each(ROLE_CODES)('%s: menüdeki her sayfa ve başlık bağlantısı açılabilir', (role) => {
    const can = forRoles(role);
    for (const group of filterNav(can)) {
      expect(group.items.map((i) => i.href)).toContain(group.href);
      for (const item of group.items) expect(canOpen(item.href, can), item.href).toBe(true);
    }
  });

  it('izinsiz kullanıcı onay merkezine gider, menü ve alt çubuk boştur', () => {
    expect(menuOf(none)).toEqual({});
    expect(mobileTabs(none)).toEqual([]);
    expect(landingRoute(none)).toBe('/onaylar');
    expect(canOpen('/onaylar', none)).toBe(true);
  });

  it('yalnızca finance.view: Finans başlığı Nakit Akışını açar', () => {
    const groups = filterNav(makeCan([], ['finance.view']));
    expect(groups.map((g) => [g.id, g.href, g.items.map((i) => i.href)])).toEqual([
      ['finans', '/finans/nakit-akisi', ['/finans/nakit-akisi', '/finans/krediler']],
    ]);
  });

  it('başlığın sayfası görünmüyorsa ilk görünen sayfa açılır', () => {
    const [group] = filterNav(makeCan([], ['accounting.view']));
    expect(group?.href).toBe('/muhasebe/banka');
  });

  it('menü koşulu sayfa iznini geçersiz kılmaz', () => {
    // Müşteriler sayfası masterdata.view ister
    expect(menuOf(makeCan([], ['finance.view', 'accounting.view'])).Satış).toBeUndefined();
  });
});

describe('buildCrumbs', () => {
  const crumbs = (path: string, can = admin) => buildCrumbs(path, can).map((c) => [c.label, c.href]);

  it('menüde olmayan sayfa başlığının altında görünür', () => {
    expect(crumbs('/depo/stok')).toEqual([['Depo', '/depo/sevkiyat'], ['Stok', undefined]]);
    expect(crumbs('/ana-veri/kod-yapisi')).toEqual([['Ürünler', '/ana-veri/urunler'], ['Kod Yapısı', undefined]]);
  });

  it('detay kimliği "Detay" olur', () => {
    expect(crumbs(`/depo/sevkiyat/${id}`)).toEqual([['Depo', '/depo/sevkiyat'], ['Çıkış Fişleri', '/depo/sevkiyat'], ['Detay', undefined]]);
  });

  it('başlıkla aynı adlı sayfa tekrar edilmez', () => {
    expect(crumbs('/kokpit')).toEqual([['Ana Sayfa', undefined]]);
    expect(crumbs('/ayarlar')).toEqual([['Ayarlar', undefined]]);
    expect(crumbs(`/ana-veri/urunler/${id}`)).toEqual([['Ürünler', '/ana-veri/urunler'], ['Detay', undefined]]);
    expect(crumbs('/ayarlar/kullanicilar')).toEqual([['Ayarlar', '/ayarlar'], ['Kullanıcılar', undefined]]);
    expect(crumbs('/ayarlar/audit', forRoles('genel_mudur'))).toEqual([['Ayarlar', '/ayarlar'], ['İşlem Geçmişi', undefined]]);
  });

  it('bilinmeyen yol ürün adını gösterir', () => {
    expect(crumbs('/bilinmeyen')).toEqual([['Plantero ERP', undefined]]);
  });

  it('açılamayan başlık bağlantısız kalır', () => {
    expect(crumbs('/depo/stok', forRoles('satin_alma'))).toEqual([['Depo', undefined], ['Stok', undefined]]);
  });

  it('ekstre yolu muhasebe özetinin altındadır', () => {
    expect(crumbs(`/muhasebe/cariler/${id}/ekstre`)).toEqual([
      ['Finans', '/finans/nakit-akisi'],
      ['Özet', '/muhasebe'],
      ['Cariler', undefined],
      ['Detay', undefined],
      ['Ekstre', undefined],
    ]);
  });
});

describe('NAV tanımı', () => {
  const items = NAV.flatMap((g) => g.items);
  const appDir = fileURLToPath(new URL('../../app', import.meta.url));
  const pageFile = (href: string) =>
    ['(app)', '(operator)', '(operator-auth)'].map((group) => `${appDir}/${group}${href}/page.tsx`).find((f) => existsSync(f));

  it('adresler tekildir', () => {
    const hrefs = items.map((i) => i.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it('her adresin bir sayfası vardır', () => {
    expect(items.filter((i) => !pageFile(i.href)).map((i) => i.href)).toEqual([]);
  });

  it('`permission` sayfanın kendi izin kontrolüyle aynıdır', () => {
    for (const item of items) {
      const source = readFileSync(pageFile(item.href)!, 'utf8');
      const single = [...source.matchAll(/requirePermission\('([^']+)'\)/g)].map((m) => m[1]);
      const any = source.match(/requireAnyPermission\(\[([^\]]*)\]\)/)?.[1];
      if (any !== undefined) {
        expect(item.permission, item.href).toBeUndefined();
        expect(item.menuPermissions, item.href).toEqual([...any.matchAll(/'([^']+)'/g)].map((m) => m[1]));
      } else if (item.href === '/operator') {
        // İzni (operator) grubunun düzeni ister
        expect(readFileSync(`${appDir}/(operator)/layout.tsx`, 'utf8')).toContain(`requirePermission('${item.permission}')`);
      } else {
        expect(single, item.href).toEqual(item.permission ? [item.permission] : []);
      }
    }
  });
});

describe('canOpen', () => {
  it('izni olan açar, olmayan açamaz', () => {
    expect(canOpen('/muhasebe/faturalar', makeCan(['finans'], ['accounting.view']))).toBe(true);
    expect(canOpen('/muhasebe/faturalar', makeCan(['satis'], ['accounting.invoice']))).toBe(false);
    expect(canOpen('/finans/tahsilat', none)).toBe(false);
  });

  it('detay yolu liste öğesinin iznini alır', () => {
    expect(canOpen(`/muhasebe/faturalar/${id}`, none)).toBe(false);
    expect(canOpen(`/muhasebe/faturalar/${id}`, makeCan([], ['accounting.view']))).toBe(true);
    // En uzun eşleşme: '/muhasebe' (accounting.view) değil, 'Mutabakat' öğesi belirler
    expect(canOpen('/muhasebe/mutabakat', makeCan([], ['accounting.view']))).toBe(false);
  });

  it('menüde olmayan yol açık sayılır', () => {
    expect(canOpen('/bilinmeyen/sayfa', none)).toBe(true);
    expect(canOpen('/muhasebe-arsiv', none)).toBe(true);
    expect(canOpen('/', none)).toBe(true);
  });

  it('sorgu ve çapa eşleşmeyi bozmaz', () => {
    expect(canOpen('/muhasebe/faturalar?tur=satis', none)).toBe(false);
    expect(canOpen('/finans/tahsilat#liste', none)).toBe(false);
    expect(canOpen('/finans/tahsilat?x=1', makeCan([], ['finance.view']))).toBe(true);
  });

  it('izinsiz öğe herkese açıktır', () => {
    expect(canOpen('/onaylar', none)).toBe(true);
    expect(canOpen('/bildirimler', none)).toBe(true);
  });

  it('ayarlar ana sayfası admin izinlerinden birini ister', () => {
    expect(canOpen('/ayarlar', none)).toBe(false);
    expect(canOpen('/ayarlar', makeCan([], ['admin.audit']))).toBe(true);
  });

  it('admin rolü ve * izni her şeyi açar', () => {
    expect(canOpen(`/muhasebe/faturalar/${id}`, makeCan(['admin'], []))).toBe(true);
    expect(canOpen('/finans/tahsilat', makeCan([], ['*']))).toBe(true);
  });

  it('sayfası menü koşulundan az izin isteyen belgeler bağlantılı kalır', () => {
    const viewer = makeCan(['satin_alma'], ['stock.view']);
    expect(canOpen(`/depo/mal-kabul/${id}`, viewer)).toBe(true);
    expect(canOpen(`/depo/transfer/${id}`, viewer)).toBe(true);
    expect(canOpen(`/depo/mal-kabul/${id}`, none)).toBe(false);
    // İrsaliye sayfası gerçekten stock.pick ister
    expect(canOpen(`/depo/sevkiyat/${id}`, viewer)).toBe(false);
  });
});
