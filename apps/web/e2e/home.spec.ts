import { execFileSync } from 'node:child_process';
import { test, expect, type Page } from '@playwright/test';
import { loginAs, type TestRole } from './fixtures/auth';

/**
 * Akış: Ana Sayfa'nın rol bazlı yerleşimi, iş sayıları ve dönem seçici
 * (docs/development/uygulama-planlari/03-ana-sayfa.md). Yalnızca okur; beklenen sayılar o an SQL ile alınır.
 */

const DATABASE_URL = process.env.DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/plantero';
const TODAY_SQL = `(now() at time zone 'Europe/Istanbul')::date`;

function count(query: string): number {
  return Number(execFileSync('psql', [DATABASE_URL, '-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-c', query], { encoding: 'utf-8' }).trim());
}

const COUNTS = {
  lateOrders: () =>
    count(`select count(*) from sales_orders where doc_type = 'order' and status in ('confirmed','partially_delivered')
      and coalesce(requested_delivery_date, order_date + 3) < ${TODAY_SQL}`),
  pendingOrders: () => count(`select count(*) from sales_orders where doc_type = 'order' and status = 'draft'`),
  deliveries: () => count(`select count(*) from deliveries where status in ('draft','reserved','picking','picked')`),
};

/** Başlık ve toplam sayı; iş yoksa tür hiç görünmez */
async function expectTaskGroup(page: Page, kind: string, title: string, total: number) {
  const group = page.getByTestId(`task-${kind}`);
  if (total === 0) {
    await expect(group).toHaveCount(0);
    return;
  }
  await expect(group.getByRole('heading')).toHaveText(new RegExp(`^${title}\\s*${total.toLocaleString('tr-TR').replace('.', '\\.')}$`));
  await expect(group.getByRole('listitem')).toHaveCount(Math.min(total, 3));
}

const main = (page: Page) => page.getByRole('main');
const text = (page: Page, value: string) => main(page).getByText(value, { exact: true });
const taskBox = (page: Page) => main(page).getByRole('heading', { name: 'Bugün ilgilenmen gerekenler' });

async function openHome(page: Page, role: TestRole, query = '') {
  await loginAs(page, role, '/kokpit');
  if (query) await page.goto(`/kokpit${query}`);
  await expect(page.getByRole('heading', { level: 1, name: 'Ana Sayfa' })).toBeVisible();
}

test.describe('Ana Sayfa: rol bazlı yerleşim', () => {
  for (const role of ['admin', 'genel_mudur'] as const) {
    test(`${role}: işler, banka bakiyesi ve kanal grafiği`, async ({ page }) => {
      await openHome(page, role);
      await expect(taskBox(page)).toBeVisible();
      await expectTaskGroup(page, 'lateOrders', 'Geciken siparişler', COUNTS.lateOrders());
      await expect(page.getByTestId('task-deliveries')).toHaveCount(0);
      await expect(text(page, 'Banka bakiyesi')).toBeVisible();
      await expect(main(page).getByRole('heading', { name: 'Kanallara göre net ciro' })).toBeVisible();
    });
  }

  test('satış: onay bekleyen siparişler ve ciro; banka ve alacak yok', async ({ page }) => {
    await openHome(page, 'satis');
    await expectTaskGroup(page, 'pendingOrders', 'Onay bekleyen siparişler', COUNTS.pendingOrders());
    await expect(text(page, 'Sipariş')).toBeVisible();
    await expect(main(page).getByRole('heading', { name: 'Kanallara göre net ciro' })).toBeVisible();
    for (const hidden of ['Banka bakiyesi', 'Geciken alacak', '7 günde ödenecek']) await expect(text(page, hidden)).toHaveCount(0);
    for (const kind of ['approvals', 'payments', 'receivables']) await expect(page.getByTestId(`task-${kind}`)).toHaveCount(0);
  });

  for (const role of ['depo', 'uretim_sefi'] as const) {
    test(`${role}: hazırlanacak çıkış fişleri; grafik ve para yok`, async ({ page }) => {
      await openHome(page, role);
      const total = COUNTS.deliveries();
      await expectTaskGroup(page, 'deliveries', 'Hazırlanacak çıkış fişleri', total);
      await expect(text(page, 'Bekleyen fiş').locator('..').locator('[data-slot="kpi-value"]')).toHaveText(total.toLocaleString('tr-TR'));
      await expect(text(page, 'Bugün gönderilen')).toBeVisible();
      for (const hidden of ['Kanallara göre net ciro', 'Net ciro', 'Banka bakiyesi', 'Geciken alacak']) await expect(text(page, hidden)).toHaveCount(0);
    });
  }

  test('muhasebe: ödemeler, alacaklar ve nakit grafiği; ciro yok', async ({ page }) => {
    await openHome(page, 'muhasebe');
    await expect(text(page, 'Banka bakiyesi')).toBeVisible();
    await expect(main(page).getByRole('heading', { name: 'Dönem sonu nakit (12 ay)' })).toBeVisible();
    for (const hidden of ['Kanallara göre net ciro', 'Net ciro']) await expect(text(page, hidden)).toHaveCount(0);
    await expect(page.getByTestId('task-lateOrders')).toHaveCount(0);
  });

  for (const [role, card] of [['kalite', 'Bekleyen QC'], ['bakim', 'Durmuş makine']] as const) {
    test(`${role}: kendi panosu korunur`, async ({ page }) => {
      await openHome(page, role);
      await expect(text(page, card)).toBeVisible();
      await expect(taskBox(page)).toHaveCount(0);
      await expect(text(page, 'Banka bakiyesi')).toHaveCount(0);
    });
  }
});

test.describe('Ana Sayfa: bağlantılar ve dönem', () => {
  test('iş satırı kaydın kendisini açar', async ({ page }) => {
    test.skip(COUNTS.lateOrders() === 0, 'geciken sipariş yok');
    await openHome(page, 'admin');
    await page.getByTestId('task-lateOrders').getByRole('listitem').first().getByRole('link').click();
    await expect(page).toHaveURL(/\/satis\/siparisler\/[0-9a-f-]{36}$/, { timeout: 30_000 });
  });

  test('seçilen dönem adreste kalır ve kartlara yansır', async ({ page }) => {
    await openHome(page, 'satis');
    await main(page).getByRole('link', { name: '7 gün', exact: true }).click();
    await expect(page).toHaveURL(/\/kokpit\?period=7g$/, { timeout: 30_000 });
    await expect(main(page).getByRole('link', { name: '7 gün', exact: true })).toHaveAttribute('aria-current', 'true');
    await expect(text(page, 'Son 7 gün').first()).toBeVisible();
  });

  test('dönem değişince sayfa başa atlamaz; ters aralık uygulanamaz', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 600 });
    await openHome(page, 'satis');
    const button = (name: string) => main(page).getByRole('link', { name, exact: true });
    const y = () => page.evaluate(() => Math.round(window.scrollY));
    for (const [name, key] of [['7 gün', '7g'], ['Bu ay', 'ay'], ['30 gün', '30g']] as const) {
      await button(name).scrollIntoViewIfNeeded();
      await page.evaluate(() => window.scrollTo(0, 300));
      await button(name).click();
      await expect(page).toHaveURL(new RegExp(`period=${key}$`));
      // Next'in kaydırması gelene kadar bekle, sonra ölç
      await page.waitForTimeout(400);
      expect(Math.abs((await y()) - 300)).toBeLessThanOrEqual(2);
    }

    await main(page).getByRole('button', { name: 'Özel aralık' }).click();
    const [start, end] = [page.getByRole('dialog').getByRole('textbox').first(), page.getByRole('dialog').getByRole('textbox').last()];
    await start.fill('15.09.2026');
    await start.press('Tab');
    await end.fill('31.08.2026');
    await end.press('Tab');
    await expect(page.getByText('Bitiş, başlangıçtan önce olamaz')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Uygula' })).toBeDisabled();
  });

  test('dönem düğmesi her tıkta çalışır', async ({ page }) => {
    // Yanıt geldiği halde ekranın değişmediği hata zamanlamaya bağlıydı (navigation-nudge.tsx): tek tık yakalamaz
    await loginAs(page, 'satis', '/kokpit');
    for (const path of ['/kokpit', '/satis/net-ciro']) {
      for (const [label, key] of [['7 gün', '7g'], ['Bu ay', 'ay'], ['7 gün', '7g'], ['Bu ay', 'ay']] as const) {
        await page.goto(path);
        await main(page).getByRole('link', { name: label, exact: true }).click();
        await expect(page).toHaveURL(new RegExp(`period=${key}$`), { timeout: 5_000 });
      }
    }
  });

  for (const query of ['?period=custom&from=abc&to=2026-10-01', '?period=custom&from=2026-10-31&to=2026-10-01', '?period=custom&from=2026-02-30&to=2026-03-10']) {
    test(`bozuk dönem adresi 30 güne döner: ${query}`, async ({ page }) => {
      await openHome(page, 'admin', query);
      await expect(main(page).getByRole('link', { name: '30 gün', exact: true })).toHaveAttribute('aria-current', 'true');
      await expect(main(page).getByRole('heading', { name: 'Kanallara göre net ciro' })).toBeVisible();
    });
  }
});

test.describe('Ana Sayfa: telefon (375x812)', () => {
  test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });

  for (const role of ['admin', 'satis', 'depo', 'muhasebe'] as const) {
    test(`${role}: tek sütun, yatay taşma yok`, async ({ page }) => {
      await openHome(page, role);
      await expect(taskBox(page)).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    });
  }
});
