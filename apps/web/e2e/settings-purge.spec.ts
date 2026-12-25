import { test, expect } from '@playwright/test';
import { execSync } from 'node:child_process';
import { resolve } from 'node:path';
import { loginAs } from './fixtures/auth';

/**
 * Ayarlar > Veri: demo verisi temizliği. Akış: admin → /ayarlar/veri sayımlar → TEMİZLE → sonuç →
 * DB'de partners=0, invoices=0, stock_quants=0; products>0, boms>0, users=12 → ana sayfalar hatasız açılır.
 *
 * Bu spec diğer spec'lerin verisini YOK EDER: playwright.config.ts'te `purge` projesi tüm diğerlerine
 * bağlıdır (EN SONDA koşar) ve afterAll'da `pnpm db:reset` ile veriyi geri getirir.
 */
const DATABASE_URL = process.env.DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/plantero';

function psqlRows(query: string): string[][] {
  const escaped = query.replace(/"/g, '\\"');
  const out = execSync(`psql "${DATABASE_URL}" -t -A -F'|' -c "${escaped}"`, { encoding: 'utf-8' }).trim();
  return out ? out.split('\n').map((l) => l.split('|')) : [];
}
const count = (table: string) => Number(psqlRows(`select count(*) from ${table}`)[0]![0]);

test.describe.configure({ mode: 'serial' });

test.afterAll(() => {
  // Veriyi geri getir (sonraki koşular/diğer spec'ler için)
  execSync('pnpm db:reset', { cwd: resolve(process.cwd(), '../..'), stdio: 'ignore', timeout: 300_000 });
});

test('admin: sayımlar görünür, TEMİZLE akışı demo verisini siler, ana veri kalır', async ({ page }) => {
  test.setTimeout(180_000);
  await loginAs(page, 'admin');
  await page.goto('/ayarlar/veri');
  await expect(page.getByRole('heading', { level: 1, name: 'Veri' })).toBeVisible();
  await expect(page.getByTestId('kept-list').locator('[data-table="products"]')).not.toHaveText('0');
  await expect(page.getByTestId('deleted-list').locator('[data-table="partners"]')).not.toHaveText('0');
  await expect(page.getByTestId('deleted-list').locator('[data-table="invoices"]')).not.toHaveText('0');

  // Onay metni olmadan düğme kilitli; yanlış metin de kilitli
  await page.getByTestId('purge-open').click();
  const confirm = page.getByTestId('purge-confirm');
  await expect(confirm).toBeDisabled();
  await page.getByTestId('purge-confirm-input').fill('temizle?');
  await expect(confirm).toBeDisabled();
  await page.getByTestId('purge-confirm-input').fill('TEMİZLE');
  await expect(confirm).toBeEnabled();
  await confirm.click();

  const result = page.getByTestId('purge-result');
  await expect(result).toBeVisible({ timeout: 60_000 });
  await expect(result).toContainText('Temizlik tamamlandı');

  expect(count('partners')).toBe(0);
  expect(count('invoices')).toBe(0);
  expect(count('stock_quants')).toBe(0);
  expect(count('stock_moves')).toBe(0);
  expect(count('journal_entries')).toBe(0);
  expect(count('products')).toBeGreaterThan(0);
  expect(count('boms')).toBeGreaterThan(0);
  expect(count('users')).toBe(12);
  // Audit: temizlik işleminin kendi satırı yazılmış olmalı
  expect(psqlRows(`select count(*) from audit_log where table_name='system' and action='other' and summary like 'Demo verisi temizlendi%'`)[0]![0]).toBe('1');

  // Sayfalar hatasız açılır (boş durum, 500 yok)
  for (const route of ['/kokpit', '/depo/stok', '/ana-veri/cariler', '/muhasebe/faturalar', '/uretim/hatlar', '/ana-veri/urunler', '/ana-veri/receteler', '/ayarlar/veri']) {
    const res = await page.goto(route);
    expect(res?.status(), route).toBeLessThan(400);
    await expect(page.getByRole('heading', { level: 1 }).first(), route).toBeVisible();
    await expect(page.getByText('Bir şeyler ters gitti'), route).toHaveCount(0);
  }
  // Boş durumlar
  await page.goto('/ana-veri/cariler');
  await expect(page.getByText(/kayıt yok|bulunamadı|henüz/i).first()).toBeVisible();
  // Ürün ve reçeteler listede durur
  await page.goto('/ana-veri/urunler');
  await expect(page.locator('table tbody tr').first()).toBeVisible();
  await page.goto('/ana-veri/receteler');
  await expect(page.locator('table tbody tr').first()).toBeVisible();
});

test('mobil 375px: Veri sayfası taşmaz', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await loginAs(page, 'admin');
  await page.goto('/ayarlar/veri');
  await expect(page.getByTestId('purge-card')).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const box = await page.getByTestId('purge-open').boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(44);
});
