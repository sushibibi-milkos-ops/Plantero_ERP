import { execFileSync } from 'node:child_process';
import { test, expect, type Locator, type Page } from '@playwright/test';
import { ACCOUNTS, loginAs, type TestRole } from './fixtures/auth';

/**
 * Akış: rol bazlı menü, giriş sayfası, alt çubuk ve yetki redleri
 * (docs/development/uygulama-planlari/01-menu-ve-riskli-davranislar.md, Faz 3-6).
 *
 * Fatura senaryosu seed'deki "sevk edilmiş, faturalanmamış" irsaliyelerden birini tüketir ve ön koşulu
 * SQL ile seçer; `pnpm db:seed` sonrasında birkaç kez koşulabilir.
 */

const DATABASE_URL = process.env.DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/plantero';

/** Sütunlar `|`, satırlar yeni satır ile ayrılır */
function sql(query: string): string {
  return execFileSync('psql', [DATABASE_URL, '-X', '-q', '-t', '-A', '-F', '|', '-v', 'ON_ERROR_STOP=1', '-c', query], {
    encoding: 'utf-8',
  }).trim();
}

/** Menüdeki sayfa adı → adres; sayfanın h1'i de aynı addır */
const PAGES: Record<string, string> = {
  'Ana Sayfa': '/kokpit',
  Siparişler: '/satis/siparisler',
  'B2B Talepleri': '/satis/firsatlar',
  Müşteriler: '/ana-veri/cariler',
  'Çıkış Fişleri': '/depo/sevkiyat',
  Ürünler: '/ana-veri/urunler',
  Banka: '/muhasebe/banka',
  'Nakit Akışı': '/finans/nakit-akisi',
  Krediler: '/finans/krediler',
  Ayarlar: '/ayarlar',
};

/** Sol menü başlığı → açtığı sayfa */
const HEADINGS: Record<string, string> = { Satış: 'Siparişler', Finans: 'Nakit Akışı' };

type RoleMenu = { role: TestRole; landing: string; sidebar: string[]; sheet: string[]; tabs: string[] };

const SALES = ['Siparişler', 'B2B Talepleri', 'Müşteriler'];
const FINANCE = ['Banka', 'Nakit Akışı', 'Krediler'];

const ROLES: RoleMenu[] = [
  {
    role: 'satis',
    landing: '/kokpit',
    sidebar: ['Ana Sayfa', 'Satış', ...SALES, 'Ürünler'],
    sheet: ['Ana Sayfa', ...SALES, 'Ürünler'],
    tabs: ['Ana Sayfa', 'Siparişler', 'B2B Talepleri'],
  },
  {
    role: 'depo',
    landing: '/kokpit',
    sidebar: ['Ana Sayfa', 'Çıkış Fişleri', 'Ürünler'],
    sheet: ['Ana Sayfa', 'Çıkış Fişleri', 'Ürünler'],
    tabs: ['Ana Sayfa', 'Çıkış Fişleri'],
  },
  {
    role: 'uretim_sefi',
    landing: '/kokpit',
    sidebar: ['Ana Sayfa', 'Çıkış Fişleri', 'Ürünler'],
    sheet: ['Ana Sayfa', 'Çıkış Fişleri', 'Ürünler'],
    tabs: ['Ana Sayfa', 'Çıkış Fişleri'],
  },
  {
    // Seed hesabı muhasebe + finans rollerini birlikte taşır
    role: 'muhasebe',
    landing: '/kokpit',
    sidebar: ['Ana Sayfa', 'Müşteriler', 'Ürünler', 'Finans', ...FINANCE],
    sheet: ['Ana Sayfa', 'Müşteriler', 'Ürünler', ...FINANCE],
    tabs: ['Ana Sayfa', 'Banka', 'Nakit Akışı'],
  },
  {
    role: 'genel_mudur',
    landing: '/kokpit',
    sidebar: ['Ana Sayfa', 'Satış', ...SALES, 'Çıkış Fişleri', 'Ürünler', 'Finans', ...FINANCE, 'Ayarlar'],
    sheet: ['Ana Sayfa', ...SALES, 'Çıkış Fişleri', 'Ürünler', ...FINANCE, 'Ayarlar'],
    tabs: ['Ana Sayfa', 'Siparişler', 'Çıkış Fişleri'],
  },
  { role: 'uretim_operatoru', landing: '/operator', sidebar: ['Ürünler'], sheet: ['Ürünler'], tabs: [] },
  { role: 'satin_alma', landing: '/ana-veri/urunler', sidebar: ['Ürünler'], sheet: ['Ürünler'], tabs: [] },
  {
    role: 'ihracat',
    landing: '/satis/siparisler',
    sidebar: ['Satış', ...SALES, 'Ürünler'],
    sheet: [...SALES, 'Ürünler'],
    tabs: ['Siparişler', 'B2B Talepleri'],
  },
];

const FORBIDDEN = 'Bu sayfa için yetkiniz yok';

/** `loginAs` kullanıcı menüsünü bekler; operatör terminalinde o menü yok */
async function signIn(page: Page, role: TestRole) {
  await page.goto('/login');
  await page.getByLabel('E-posta').fill(ACCOUNTS[role].email);
  await page.getByLabel('Şifre', { exact: true }).fill(ACCOUNTS[role].password);
  await page.getByTestId('login-submit').click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 30_000 });
}

async function expectLanding(page: Page, role: TestRole, landing: string) {
  await signIn(page, role);
  await expect(page).toHaveURL(landing, { timeout: 30_000 });
  for (const path of ['/', '/login']) {
    await page.goto(path);
    await expect(page, `${path} → ${landing}`).toHaveURL(landing, { timeout: 30_000 });
  }
}

async function expectPageOpens(page: Page, label: string) {
  await expect(page).toHaveURL(PAGES[label]!, { timeout: 30_000 });
  await expect(page.getByRole('main').getByRole('heading', { level: 1, name: label, exact: true })).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.getByText(new RegExp(`${FORBIDDEN}|Sayfa bulunamadı|Bir şeyler ters gitti`))).toHaveCount(0);
}

async function expectNoHorizontalOverflow(page: Page) {
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth), { message: `yatay taşma: ${page.url()}` })
    .toBeLessThanOrEqual(page.viewportSize()!.width);
}

async function expandAll(nav: Locator) {
  const arrows = nav.getByRole('button', { name: /alt sayfalarını/ });
  for (let i = 0; i < (await arrows.count()); i++) {
    const arrow = arrows.nth(i);
    // Hydration öncesi tıklama kaybolabilir
    await expect(async () => {
      if ((await arrow.getAttribute('aria-expanded')) === 'false') await arrow.click();
      await expect(arrow).toHaveAttribute('aria-expanded', 'true', { timeout: 1000 });
    }).toPass();
  }
}

test.describe('Menü: masaüstü (1440x900)', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  for (const { role, landing, sidebar } of ROLES) {
    test(`${role}: giriş sayfası, sol menü satırları ve bağlantılar`, async ({ page }) => {
      await expectLanding(page, role, landing);
      // Operatör terminalinde kabuk yok; herkesin açabildiği bir sayfadan menüye bakılır
      if (landing === '/operator') await page.goto('/onaylar');

      const nav = page.getByRole('navigation', { name: 'Ana menü' });
      await expect(nav).toBeVisible();
      await expandAll(nav);
      await expect(nav.getByRole('link')).toHaveText(sidebar);

      for (const row of sidebar) {
        await expandAll(nav);
        await nav.getByRole('link', { name: row, exact: true }).click();
        await expectPageOpens(page, HEADINGS[row] ?? row);
      }
    });
  }

  test('daraltılan sol menü yenilemede kapalı gelir', async ({ page }) => {
    await loginAs(page, 'satis');
    const aside = page.locator('aside[data-collapsed]');
    const collapse = page.getByRole('button', { name: 'Kenar çubuğunu daralt' });
    // Hydration öncesi tıklama kaybolabilir
    await expect(async () => {
      if (await collapse.isVisible()) await collapse.click();
      await expect(aside).toHaveAttribute('data-collapsed', 'true', { timeout: 1000 });
    }).toPass();

    await page.reload();
    await expect(aside).toHaveAttribute('data-collapsed', 'true');
    // Asıl hata sunucu çıktısındaydı: ilk HTML de kapalı gelmeli
    const html = await (await page.request.get('/kokpit')).text();
    expect(html).toMatch(/<aside[^>]*data-collapsed="true"/);
  });
});

/** Hydration öncesi dokunuş kaybolabilir: menü açılana kadar yinelenir */
async function openMobileMenu(page: Page) {
  const dialog = page.getByRole('dialog');
  const trigger = page.getByRole('navigation', { name: 'Hızlı erişim' }).getByRole('button', { name: 'Menü' });
  await expect(async () => {
    if (!(await dialog.isVisible())) await trigger.click();
    await expect(dialog).toBeVisible({ timeout: 1000 });
  }).toPass();
  return dialog;
}

test.describe('Menü: telefon (375x812)', () => {
  test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });

  test('menüde bulunulan sayfaya dokununca menü kapanır', async ({ page }) => {
    await loginAs(page, 'satis');
    const dialog = await openMobileMenu(page);
    await dialog.getByRole('link', { name: 'Ana Sayfa', exact: true }).click();
    await expect(dialog).toBeHidden();
  });

  for (const { role, landing, sheet, tabs } of ROLES) {
    test(`${role}: alt çubuk, menü sayfaları ve yatay taşma`, async ({ page }) => {
      await expectLanding(page, role, landing);
      await expectNoHorizontalOverflow(page);
      if (landing === '/operator') await page.goto('/onaylar');

      const bar = page.getByRole('navigation', { name: 'Hızlı erişim' });
      await expect(bar.locator('a, button')).toHaveText([...tabs, 'Menü']);

      const dialog = await openMobileMenu(page);
      await expect(dialog.getByRole('link')).toHaveText(sheet);

      for (const label of sheet) {
        // Menüde olmayan bir sayfadan seçilir; "bulunulan sayfaya dokunma" ayrı testtedir
        await page.goto('/onaylar');
        await openMobileMenu(page);
        await dialog.getByRole('link', { name: label, exact: true }).click();
        await expectPageOpens(page, label);
        await expect(dialog, 'sayfa seçilince menü kapanmalı').toBeHidden();
        await expectNoHorizontalOverflow(page);
      }
    });
  }
});

test.describe('Yetkiler ve kaldırılan davranışlar', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('menüde olmayan sayfada sol menüde doğru başlık seçili kalır', async ({ page }) => {
    await loginAs(page, 'genel_mudur');
    const nav = page.getByRole('navigation', { name: 'Ana menü' });
    // Tek satırlık başlık (Depo) ve açık duran çok sayfalı başlık (Finans)
    await page.goto('/depo/stok');
    await expect(nav.getByRole('link', { name: 'Çıkış Fişleri', exact: true })).toHaveAttribute('aria-current', 'true');
    await page.goto('/muhasebe/faturalar');
    await expect(nav.getByRole('link', { name: 'Finans', exact: true })).toHaveAttribute('aria-current', 'true');
  });

  test('satış finans ve muhasebe ekranlarını açamaz', async ({ page }) => {
    await loginAs(page, 'satis');
    for (const path of [
      '/finans/nakit-akisi',
      '/finans/tahsilat',
      '/muhasebe/faturalar',
      '/muhasebe/banka',
      '/muhasebe/faturalar/yeni',
    ]) {
      await page.goto(path);
      await expect(page.getByText(FORBIDDEN), path).toBeVisible();
      await expect(page.getByRole('main').getByRole('table'), path).toHaveCount(0);
    }
  });

  test('satış müşteri detayında bakiyeyi görür', async ({ page }) => {
    const [id, name, balance] = sql(
      "select id, name, balance from partners where kind='customer' and currency='TRY' and balance<>0 order by balance desc limit 1",
    ).split('|') as [string, string, string];
    const expected = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(Number(balance));

    await loginAs(page, 'satis');
    await page.goto(`/ana-veri/cariler/${id}?tab=bakiye`);
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
    await expect(page.getByText('Güncel bakiye').locator('..')).toContainText(expected);
  });

  test('satış sevk edilen siparişten fatura keser; belge numaraları bağlantısızdır', async ({ page }) => {
    const candidate = sql(`
      select d.id, d.doc_no, so.id from deliveries d join sales_orders so on so.id = d.sales_order_id
      where d.status in ('shipped','delivered') and so.doc_type = 'order'
        and not exists (select 1 from invoices i where i.delivery_id = d.id)
        and exists (select 1 from delivery_lines l where l.delivery_id = d.id and l.picked_qty > 0 and l.sales_order_line_id is not null)
      order by so.doc_no limit 1`);
    expect(candidate, 'sevk edilmiş, faturalanmamış irsaliye kalmadı (pnpm db:seed gerekir)').not.toBe('');
    const [deliveryId, deliveryNo, orderId] = candidate.split('|') as [string, string, string];

    await loginAs(page, 'satis');
    await page.goto(`/satis/siparisler/${orderId}`);
    const row = page.getByRole('row').filter({ hasText: deliveryNo });
    const button = row.getByRole('button', { name: 'Fatura oluştur' });
    await expect(button).toBeVisible();
    // Hydration öncesi tıklama kaybolabilir; ikinci faturayı sunucu zaten reddeder
    await expect(async () => {
      if ((await button.isVisible()) && (await button.isEnabled())) await button.click();
      await expect(row.getByText('Faturalandı')).toBeVisible({ timeout: 5000 });
    }).toPass({ timeout: 30_000 });
    await expect(button).toHaveCount(0);

    const [invoiceId, invoiceNo] = sql(`select id, doc_no from invoices where delivery_id = '${deliveryId}'`).split('|') as [
      string,
      string,
    ];
    const stored = sql(`
      select i.status, i.kind, u.email,
        abs(i.grand_total - (select sum(dl.picked_qty * sl.unit_price * (1 - sl.discount_pct / 100) * (1 + sl.vat_rate / 100))
          from delivery_lines dl join sales_order_lines sl on sl.id = dl.sales_order_line_id where dl.delivery_id = i.delivery_id)) < 0.01,
        (select sum(qty) from invoice_lines where invoice_id = i.id) = (select sum(picked_qty) from delivery_lines where delivery_id = i.delivery_id),
        (select string_agg(j.ledger::text, ',' order by j.ledger::text) from journal_entries j
          where j.ref_type = 'invoice' and j.ref_id = i.id and j.total_debit = j.total_credit),
        (select count(*) > 0 from document_links l where l.source_type = 'delivery' and l.source_id = i.delivery_id
          and l.target_type = 'invoice' and l.target_id = i.id),
        (select count(*) from audit_log a where a.table_name = 'invoices' and a.record_id = i.id::text and a.user_id = i.created_by),
        (select count(*) from invoices x where x.delivery_id = i.delivery_id)
      from invoices i join users u on u.id = i.created_by where i.id = '${invoiceId}'`);
    expect(stored).toBe(`posted|sales|${ACCOUNTS.satis.email}|t|t|UFRS,VUK|t|1|1`);

    await page.reload();
    const main = page.getByRole('main');
    for (const docNo of [invoiceNo, deliveryNo]) {
      await expect(main.getByText(docNo).filter({ visible: true }).first()).toBeVisible();
      await expect(main.getByRole('link', { name: docNo })).toHaveCount(0);
    }
    await expect(main.locator('a[href^="/muhasebe/faturalar"], a[href^="/depo/sevkiyat"]')).toHaveCount(0);
  });

  test('muhasebe: toplu e-Fatura ve KDV dönemi hesaplama düğmesi yok', async ({ page }) => {
    await loginAs(page, 'muhasebe');
    await page.goto('/muhasebe/faturalar');
    await expect(page.getByRole('heading', { level: 1, name: 'Faturalar' })).toBeVisible();
    await expect(page.getByText('Gönderilmemiş e-Fatura')).toBeVisible();
    await expect(page.getByRole('button', { name: /e-Fatura gönder|e-belge gönder/i })).toHaveCount(0);

    await page.goto('/muhasebe/kdv');
    await expect(page.getByRole('heading', { level: 1, name: 'KDV' })).toBeVisible();
    await expect(
      page.getByText('Resmî KDV hesabı mali müşavirde. Bu sayfa yalnızca geçmiş dönemleri gösterir.'),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: /Dönemi hesapla/ })).toHaveCount(0);
    const latest = sql('select period from vat_periods order by period desc limit 1');
    await expect(page.getByRole('cell', { name: latest })).toBeVisible();
  });

  test('genel müdür Ayarlar sayfasında tek kutu görür: İşlem Geçmişi', async ({ page }) => {
    await loginAs(page, 'genel_mudur');
    await page.goto('/ayarlar');
    const cards = page.getByRole('main').getByRole('link');
    await expect(cards).toHaveCount(1);
    await expect(cards).toContainText('İşlem Geçmişi');
    await cards.click();
    await expect(page).toHaveURL('/ayarlar/audit', { timeout: 30_000 });
    await expect(page.getByRole('heading', { level: 1, name: 'İşlem Geçmişi' })).toBeVisible();
    await page.goto('/ayarlar/kullanicilar');
    await expect(page.getByText(FORBIDDEN)).toBeVisible();
  });

  test('veri tabanından silinen oturum yönlendirme döngüsü yapmaz, giriş formu gelir', async ({ page }) => {
    await loginAs(page, 'satin_alma');
    await page.goto('/ana-veri/urunler');
    const deleted = sql(
      `delete from sessions where user_id = (select id from users where email = '${ACCOUNTS.satin_alma.email}') returning id`,
    );
    expect(deleted).not.toBe('');

    // Döngü olsaydı gezinme ERR_TOO_MANY_REDIRECTS ile düşerdi
    await page.reload();
    for (const path of [undefined, '/', '/login']) {
      if (path) await page.goto(path);
      await expect(page).toHaveURL(/\/login(\?|$)/);
      await expect(page.getByRole('heading', { name: 'Hesabınıza girin' })).toBeVisible();
      await expect(page.getByLabel('E-posta')).toBeVisible();
    }
  });

  test('cariler: muhasebe "Diğer" sekmesinde bankaları görür, satış yalnızca müşterileri', async ({ page, browser }) => {
    const names = (kinds: string) => sql(`select name from partners where kind::text in (${kinds}) order by name`).split('\n');
    const banks = names("'bank'");
    const others = names("'bank','other'");
    const customers = names("'customer','both'");

    await loginAs(page, 'muhasebe');
    await page.goto('/ana-veri/cariler');
    const tabs = page.getByRole('navigation', { name: 'Cari türü' });
    await tabs.getByRole('link', { name: 'Diğer', exact: true }).click();
    await expect(page).toHaveURL('/ana-veri/cariler?tip=diger', { timeout: 30_000 });
    const main = page.getByRole('main');
    // Sayfa başlığının altındaki sayı; tablo da kendi sayacında "N kayıt" yazar
    const header = main.getByRole('heading', { level: 1, name: 'Müşteriler' }).locator('..');
    await expect(header.getByText(`${others.length} kayıt`, { exact: true })).toBeVisible();
    for (const bank of banks) await expect(main.getByText(bank).filter({ visible: true }).first()).toBeVisible();

    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const sales = await context.newPage();
    await loginAs(sales, 'satis');
    await sales.goto('/ana-veri/cariler?tip=diger');
    const salesMain = sales.getByRole('main');
    await expect(salesMain.getByText(`${customers.length} müşteri`, { exact: true })).toBeVisible();
    await expect(sales.getByRole('navigation', { name: 'Cari türü' })).toHaveCount(0);
    for (const bank of banks) await expect(salesMain.getByText(bank)).toHaveCount(0);
    await context.close();
  });
});
