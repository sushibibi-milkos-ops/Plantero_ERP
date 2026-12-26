import { test, expect, type Page } from '@playwright/test';
import { loginAs } from './fixtures/auth';

/** Akış: liste sütunlarını fareyle boyutlandırma (docs/development/uygulama-planlari/04-1-etkilesim-ve-hareket.md, Faz 4) */

const header = (page: Page, id: string) => page.locator(`th[data-column-id="${id}"]`);
const handle = (page: Page, id: string) => page.locator(`[data-column-resizer="${id}"]`);
// Yenilemeden hemen sonra başlık henüz çizilmemiş olabilir: 0 döner, bekleyen kontrol yeniden dener
const widthOf = async (page: Page, id: string) => (await header(page, id).boundingBox())?.width ?? 0;
const allWidths = (page: Page) =>
  page.locator('th[data-column-id]').evaluateAll((els) =>
    Object.fromEntries(els.map((el) => [el.getAttribute('data-column-id')!, Math.round(el.getBoundingClientRect().width)])),
  );

async function expectWidth(page: Page, id: string, width: number) {
  await expect.poll(async () => Math.abs((await widthOf(page, id)) - width)).toBeLessThanOrEqual(1);
}

async function drag(page: Page, id: string, delta: number) {
  const box = (await handle(page, id).boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + delta, y, { steps: 8 });
  await page.mouse.up();
}

/** Hydration öncesi sürükleme kaybolur: "Belge no" genişleyene kadar yinelenir */
async function openAndWiden(page: Page) {
  await loginAs(page, 'satis');
  await page.goto('/satis/siparisler');
  await expect(header(page, 'docNo')).toBeVisible();
  const before = await allWidths(page);
  await expect(async () => {
    await drag(page, 'docNo', 80);
    expect(await widthOf(page, 'docNo')).toBeGreaterThan(before.docNo! + 70);
  }).toPass();
  return before;
}

const pageOverflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test.describe('Sütun genişliği', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('daraltılan miktar sütununda baştaki rakam kırpılmaz', async ({ page }) => {
    await loginAs(page, 'admin');
    await page.goto('/depo/lotlar');
    await expect(header(page, 'onHandQty')).toBeVisible();
    await expect(async () => {
      await drag(page, 'onHandQty', -200);
      expect(await widthOf(page, 'onHandQty')).toBeLessThan(70);
    }).toPass();
    // Sağa yaslı içerik sola taşarsa "2.000" yerine "00" okunur
    const cutFromLeft = await page.locator('tbody tr').evaluateAll((rows, index) =>
      rows.filter((row) => {
        const cell = (row as HTMLTableRowElement).cells[index];
        if (!cell) return false;
        const left = cell.getBoundingClientRect().left;
        return [...cell.querySelectorAll('span')].some((el) => el.getClientRects().length > 0 && el.getBoundingClientRect().left < left);
      }).length, await header(page, 'onHandQty').evaluate((th) => (th as HTMLTableCellElement).cellIndex));
    expect(cutFromLeft).toBe(0);
  });

  test('yalnızca çekilen sütun değişir, sayfa yatay kaymaz ve yenilemede korunur', async ({ page }) => {
    const before = await openAndWiden(page);
    const after = await allWidths(page);
    expect(Math.abs(after.docNo! - (before.docNo! + 80))).toBeLessThanOrEqual(1);
    for (const id of Object.keys(before).filter((id) => id !== 'docNo')) {
      expect(Math.abs(after[id]! - before[id]!), id).toBeLessThanOrEqual(1);
    }
    expect(await pageOverflow(page)).toBeLessThanOrEqual(0);

    await page.reload();
    await expectWidth(page, 'docNo', after.docNo!);
  });

  test('genişlik 64–640 arasında kalır ve sıralama tetiklenmez', async ({ page }) => {
    await openAndWiden(page);
    const sort = header(page, 'docNo').getByRole('button');
    await expect(sort).toHaveAttribute('aria-sort', 'none');

    // Alt sınırın ötesine çekilince imleç sütunda durmaz: bırakma noktası sıralama düğmesinin üstü
    await drag(page, 'docNo', -170);
    await expectWidth(page, 'docNo', 64);
    await expect(sort).toHaveAttribute('aria-sort', 'none');

    await drag(page, 'docNo', 700);
    await expectWidth(page, 'docNo', 640);
    await expect(sort).toHaveAttribute('aria-sort', 'none');
    await expect(header(page, 'orderDate').getByRole('button')).toHaveAttribute('aria-sort', 'descending');
    expect(await pageOverflow(page)).toBeLessThanOrEqual(0);
  });

  test('çift tıklama ve "Genişlikleri sıfırla" eski haline getirir', async ({ page }) => {
    const before = await openAndWiden(page);
    await handle(page, 'docNo').dblclick();
    await expectWidth(page, 'docNo', before.docNo!);
    await expect(page.locator('colgroup')).toHaveCount(0);

    await drag(page, 'docNo', 80);
    await page.getByRole('button', { name: 'Sütunlar' }).click();
    await page.getByRole('menuitem', { name: 'Genişlikleri sıfırla' }).click();
    await expect(page.locator('colgroup')).toHaveCount(0);
    await expectWidth(page, 'docNo', before.docNo!);

    await page.reload();
    await expectWidth(page, 'docNo', before.docNo!);
  });
});
