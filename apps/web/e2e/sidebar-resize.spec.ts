import { test, expect, type Page } from '@playwright/test';
import { loginAs } from './fixtures/auth';

/** Akış: yan menüyü kenardan boyutlandırma (docs/development/uygulama-planlari/04-1-etkilesim-ve-hareket.md, Faz 3) */

const aside = (page: Page) => page.locator('aside[data-collapsed]');
const handle = (page: Page) => page.getByRole('separator', { name: 'Kenar çubuğu genişliği' });
const asideWidth = async (page: Page) => (await aside(page).boundingBox())!.width;

async function expectWidth(page: Page, width: number) {
  await expect.poll(() => asideWidth(page)).toBeCloseTo(width, 0);
}

/** Tutma alanını basılı tutup menünün `width` olacağı yere götürür; bırakmaz */
async function dragTo(page: Page, width: number) {
  const box = (await handle(page).boundingBox())!;
  const x = box.x + box.width / 2;
  const current = await asideWidth(page);
  await page.mouse.move(x, box.y + 300);
  await page.mouse.down();
  await page.mouse.move(x + width - current, box.y + 300, { steps: 8 });
}

async function resize(page: Page, width: number) {
  await dragTo(page, width);
  await page.mouse.up();
}

/** Hydration öncesi sürükleme kaybolur: tutma alanı yanıt verene kadar yinelenir */
async function open(page: Page) {
  await loginAs(page, 'satis');
  await expect(async () => {
    await resize(page, 300);
    expect(await asideWidth(page)).toBeCloseTo(300, 0);
  }).toPass();
}

test.describe('Yan menü genişliği', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('çekilen genişlik yenilemede korunur ve ilk HTML doğru genişlikle gelir', async ({ page }) => {
    await open(page);
    await page.reload();
    await expectWidth(page, 300);
    const html = await (await page.request.get('/kokpit')).text();
    expect(html).toMatch(/<aside[^>]*--sidebar-w:min\(300px, 40vw\)/);
  });

  test('208 ile 360px sınırları aşılmaz', async ({ page }) => {
    await open(page);
    await resize(page, 700);
    await expectWidth(page, 360);
    await resize(page, 175);
    await expectWidth(page, 208);
  });

  test('160px altına çekince daralır, sağa çekince açılır', async ({ page }) => {
    await open(page);
    await resize(page, 100);
    await expect(aside(page)).toHaveAttribute('data-collapsed', 'true');
    await expectWidth(page, 56);

    await page.reload();
    await expect(aside(page)).toHaveAttribute('data-collapsed', 'true');
    await expect(async () => {
      await resize(page, 260);
      await expect(aside(page)).toHaveAttribute('data-collapsed', 'false', { timeout: 1000 });
    }).toPass();
    await expectWidth(page, 260);
  });

  test('sürerken Esc başlangıç genişliğine döner', async ({ page }) => {
    await open(page);
    await dragTo(page, 100);
    await expect(aside(page)).toHaveAttribute('data-collapsed', 'true');
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await expect(aside(page)).toHaveAttribute('data-collapsed', 'false');
    await expectWidth(page, 300);
  });

  test('çift tıklama 240px yapar', async ({ page }) => {
    await open(page);
    await handle(page).dblclick();
    await expectWidth(page, 240);
  });

  test('ok tuşları 16px adımlar ve korunur', async ({ page }) => {
    await open(page);
    await handle(page).focus();
    await page.keyboard.press('ArrowRight');
    await expectWidth(page, 316);
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await expectWidth(page, 284);
    await page.reload();
    await expectWidth(page, 284);
  });

  test('768px ekranda menü %40ı geçmez', async ({ page }) => {
    await open(page);
    await resize(page, 360);
    await page.setViewportSize({ width: 768, height: 900 });
    await expectWidth(page, 768 * 0.4);
  });
});
