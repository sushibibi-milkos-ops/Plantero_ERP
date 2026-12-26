import { expect, test, type Page } from '@playwright/test';
import { execSync } from 'node:child_process';
import { loginAs } from './fixtures/auth';

const DATABASE_URL = process.env.DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/plantero';

function psqlOne(query: string): string | null {
  const escaped = query.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\$/g, '\\$');
  const out = execSync(`psql "${DATABASE_URL}" -t -A -c "${escaped}"`, { encoding: 'utf-8' }).trim();
  return out || null;
}

/**
 * Ortak `NumberInput` odak yarışı regresyonu (tur 14 P0 kök nedeni):
 * odaklanınca 4 ondalıklı `value` ("3799.9998") ekrana yazılıp seçim kaldırılıyor, ardından
 * TUŞLARLA yazılan metin eskisinin sonuna ekleniyordu ("3799,99981.020,00" → parse null).
 * Burada bilerek `fill()` DEĞİL `click()` + `keyboard.type()` kullanılır — `fill` tümünü kendisi
 * seçtiği için yarışı gizler.
 */
test.describe.configure({ mode: 'serial' });

async function comboboxSelect(page: Page, triggerText: string, search: string, optionMatch: string | RegExp) {
  await page.getByRole('combobox').filter({ hasText: triggerText }).first().click();
  await page.getByPlaceholder('Ara…').fill(search);
  await page.getByRole('option', { name: optionMatch }).first().click();
  await expect(page.getByPlaceholder('Ara…')).toHaveCount(0);
}

test('/depo/mal-kabul/yeni — Birim maliyet: odak + "1.020,00" yazma → 1.020,00 (sona eklenmez)', async ({ page }) => {
  await loginAs(page, 'admin');
  await page.goto('/depo/mal-kabul/yeni');
  await expect(page.getByRole('heading', { name: 'Yeni Mal Kabul' })).toBeVisible();
  await comboboxSelect(page, 'Tedarikçi seçin', 'Demo Tedarikçi 05', /Demo Tedarikçi 05/);
  await comboboxSelect(page, 'Ürün ara ve ekle…', '301700057', '301700057');

  const cost = page.getByLabel('Birim maliyet').first();
  const qty = page.getByLabel(/^Miktar/).first();

  // Önce 4 ondalıklı bir değer bırak: form değeri 919.9999, ekranda 2 ondalık "920,00"
  await cost.fill('919,9999');
  await qty.click();
  await expect(cost).toHaveValue('920,00');

  // Odak: metin görünen hassasiyette kalır ve TAMAMI seçilidir
  await cost.click();
  await expect(cost).toHaveValue('920,00');
  await expect
    .poll(() => cost.evaluate((el) => [(el as HTMLInputElement).selectionStart, (el as HTMLInputElement).selectionEnd]))
    .toEqual([0, '920,00'.length]);

  await page.keyboard.type('1.020,00', { delay: 20 });
  await expect(cost).toHaveValue('1.020,00');
  await qty.click(); // blur → normalize
  await expect(cost).toHaveValue('1.020,00');

  // Miktar (FormQty, 3 ondalık): aynı akış
  await qty.fill('100');
  await cost.click();
  await expect(qty).toHaveValue('100');
  await qty.click();
  await expect(qty).toHaveValue('100');
  await page.keyboard.type('12,5', { delay: 20 });
  await expect(qty).toHaveValue('12,5');
  await cost.click();
  await expect(qty).toHaveValue('12,5');
});

test('/finans/nakit-akisi — tablo hücresi: tıkla ya da Tab ile gel + "15.000" yaz → 15.000 kaydedilir', async ({ page }) => {
  await loginAs(page, 'genel_mudur');
  await page.goto('/finans/nakit-akisi');
  // Hücre ortak NumberInput değildir, aynı yarış burada 1000 kat küçük kayda yol açıyordu.
  // Son aylar: diğer testlerin okuduğu yakın dönemler değişmesin.
  const cells = page.getByLabel(/^Diğer girişler, /);
  const cell = cells.last();
  const previous = cells.nth(-2);
  const allSelected = () => cell.evaluate((el: HTMLInputElement) => [el.selectionStart, el.selectionEnd, el.value.length]);

  const save = async (text: string, shown: string) => {
    await page.keyboard.type(text, { delay: 20 });
    await expect(cell).toHaveValue(text);
    await page.keyboard.press('Enter');
    await expect(page.getByText('Güncellendi', { exact: false }).first()).toBeVisible();
    await expect(cell).toHaveValue(shown);
    await expect(cell).toBeEnabled();
  };

  // Rakamın soluna, dolu hücrede sağına tıklama ve klavyeyle gelme
  await cell.click({ position: { x: 4, y: 10 } });
  expect(await allSelected()).toEqual([0, 1, 1]);
  await save('15.000', '₺15.000');

  const box = (await cell.boundingBox())!;
  await cell.click({ position: { x: box.width - 4, y: 10 } });
  expect(await allSelected()).toEqual([0, 5, 5]);
  await save('27.500', '₺27.500');

  await previous.focus();
  await page.keyboard.press('Tab');
  await expect(cell).toBeFocused();
  expect(await allSelected()).toEqual([0, 5, 5]);
  await save('0', '₺0');
});

test('/satis/siparisler/yeni — miktardan hemen sonra yazılan birim fiyat kaybolmaz', async ({ page }) => {
  await loginAs(page, 'satis');
  await page.goto('/satis/siparisler/yeni');
  await comboboxSelect(page, 'Müşteri seçin', 'Demo Toptan 02', /Demo Toptan 02/);
  // Fiyat yanıtı geciktirilir: kullanıcı hep yanıt gelmeden yazmaya başlamış olur
  await page.route('**/satis/siparisler/yeni', async (route) => {
    if (route.request().method() === 'POST') await new Promise((done) => setTimeout(done, 600));
    await route.continue();
  });
  await comboboxSelect(page, 'Ürün ara ve ekle…', '110700006', '110700006');
  const qty = page.getByLabel(/^Miktar/);
  const price = page.getByLabel('Birim fiyat (KDV hariç)');
  const resolving = page.getByText('Fiyat çözümleniyor…').first();
  const resolved = async () => {
    await expect(resolving).toBeVisible();
    await expect(resolving).toBeHidden();
  };
  // İlk fiyat isteği sürerken miktar değişir: ikinci istek de bitmeden "Kaydet" açılmaz
  await qty.click();
  await page.keyboard.type('2');
  await page.keyboard.press('Tab');
  await resolved();
  const listPrice = await price.inputValue();
  expect(listPrice).not.toMatch(/^(0,00)?$/);

  // Yazmadan geçilirse otomatik fiyat kalır, odak düşmez
  await qty.click();
  await page.keyboard.type('5');
  await page.keyboard.press('Tab');
  await resolved();
  await expect(price).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(price).toHaveValue(listPrice);

  // Yanıt beklenmeden fiyat yazılır
  await qty.click();
  await page.keyboard.type('10');
  await page.keyboard.press('Tab');
  await page.keyboard.type('125,50', { delay: 60 });
  await resolved();
  await expect(price).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(price).toHaveValue('125,50');
  await expect(page.getByText('Elle girildi')).toBeVisible();
  await expect(page.getByText('₺1.255,00').first()).toBeVisible();
  // Satır toplamı doğruyken Özet ₺0,00'da kalabiliyordu
  await expect(page.getByText('Ara toplam', { exact: true }).locator('..')).toContainText('₺1.255,00');

  // Miktar sonradan değişince de elle yazılan fiyat korunur
  await qty.click();
  await page.keyboard.type('4');
  await page.keyboard.press('Tab');
  await expect(price).toHaveValue('125,50');

  await page.getByRole('button', { name: 'Siparişi kaydet' }).click();
  await page.waitForURL(/\/satis\/siparisler\/[0-9a-f-]{36}$/);
  const id = page.url().split('/').pop()!;
  expect(psqlOne(`select qty::float || ' x ' || unit_price::float from sales_order_lines where order_id = '${id}'`)).toBe('4 x 125.5');
});

test('/finans/tahsilat/yeni — Tutar ve satır tahsisi: odak + "1.020,00" yazma → doğru ayrışır', async ({ page }) => {
  await loginAs(page, 'admin');
  await page.goto('/finans/tahsilat/yeni');
  await expect(page).toHaveURL(/tahsilat\/yeni/);
  // Açık (tahsil edilmemiş) satış faturası olan bir cari — SABİT bir müşteri adına bağlı DEĞİL: seed'deki
  // banka mutabakatı (SEED-BT-*) faturaları vade tarihine göre otomatik kapatır (örn. Migros'un 60 gün
  // vadeli faturası bugün vadesini geçtiyse tahsil edilmiş olur) — bu yüzden "hangi cari açık" tarihe
  // bağlı; test satır tahsisi checkbox'ını her zaman gerçekten açık faturası olan bir cariyle sınar.
  const openPartner = psqlOne(`
    select p.name from invoices i join partners p on p.id = i.partner_id
    where i.kind = 'sales' and i.status in ('posted', 'partially_paid') and i.residual > 0 and i.currency = 'TRY'
    order by i.residual desc, p.name limit 1
  `);
  expect(openPartner, 'Seed: açık satış faturası olan en az bir cari bulunmalı').toBeTruthy();
  const escapeRe = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  await comboboxSelect(page, 'Cari seçin…', openPartner!.split(' ')[0]!, new RegExp(escapeRe(openPartner!)));

  // Ana tutar (FormMoney)
  const amount = page.getByLabel(/^Tutar/).first();
  const reference = page.getByLabel(/Referans/).first();
  await amount.click();
  await page.keyboard.type('1.020,00', { delay: 20 });
  await expect(amount).toHaveValue('1.020,00');
  await reference.click();
  await expect(amount).toHaveValue('1.020,00');

  // Satır tahsisi: checkbox → faturanın kalanı (4 ondalıklı, ekranda 2 ondalık) otomatik dolar; odak + yazma
  const rowCheckbox = page.getByRole('checkbox', { name: /tahsis et$/ }).first();
  await rowCheckbox.click();
  const alloc = page.getByLabel(/için tahsis edilecek para miktarı/).first();
  await expect(alloc).toBeEnabled();
  const before = await alloc.inputValue();
  expect(before).toMatch(/^\d{1,3}(\.\d{3})*,\d{2}$/);

  await alloc.click();
  // Odakta 4 ondalık ("3799,9998") DEĞİL, görünen 2 ondalık ve tümü seçili
  await expect(alloc).toHaveValue(before.replace(/\./g, ''));
  await expect
    .poll(() => alloc.evaluate((el) => (el as HTMLInputElement).selectionEnd! - (el as HTMLInputElement).selectionStart!))
    .toBe(before.replace(/\./g, '').length);

  await page.keyboard.type('1.020,00', { delay: 20 });
  await expect(alloc).toHaveValue('1.020,00');
  await reference.click();
  await expect(alloc).toHaveValue('1.020,00');
  // Tahsis toplamı özetinde de 1.020,00 (değer sessizce düşmedi)
  await expect(page.getByText(/1\.020,00/).first()).toBeVisible();
});
