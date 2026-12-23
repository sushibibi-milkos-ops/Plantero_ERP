import { test, expect, type Page } from '@playwright/test';
import { execSync } from 'node:child_process';
import { loginAs, logout } from './fixtures/auth';

/**
 * Akış: admin → Ayarlar > Kullanıcılar'da yeni kullanıcı (rol: satis) oluşturur → listede görünür →
 * yeni kullanıcıyla giriş/çıkış → admin parolayı sıfırlar → eski parola reddedilir, yenisi kabul edilir →
 * admin kullanıcıyı pasifleştirir → giriş reddedilir. Ayrıca satis rolü /ayarlar/kullanicilar'a giremez.
 * Benzersizlik zaman damgalı RUN etiketiyle; koşu sonunda test kullanıcısı DB'den silinir
 * (auth-rbac.spec "12 kullanıcı" sayımına ve seed'e dokunmamak için — user_roles/sessions cascade).
 */
const RUN = Date.now().toString(36);
const EMAIL = `qa.${RUN}@plantero.local`;
const NAME = `QA Kullanıcı ${RUN}`;
const DATABASE_URL = process.env.DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/plantero';

test.afterAll(() => {
  try {
    execSync(`psql "${DATABASE_URL}" -q -c "delete from audit_log where user_id in (select id from users where email like 'qa.%@plantero.local') or (table_name = 'users' and record_id in (select id::text from users where email like 'qa.%@plantero.local')); delete from users where email like 'qa.%@plantero.local'"`, { stdio: 'ignore' });
  } catch {
    /* temizlik en iyi çaba — psql yoksa kayıt kalır */
  }
});

async function tryLogin(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('E-posta').fill(email);
  await page.getByLabel('Şifre', { exact: true }).fill(password);
  await page.getByTestId('login-submit').click();
}

/** Satır eylem menüsünü açıp verilen eylemi seçer (aramayla satıra daraltılır) */
async function rowAction(page: Page, action: string) {
  await page.getByRole('searchbox', { name: 'Tabloda ara' }).or(page.getByLabel('Tabloda ara')).first().fill(EMAIL);
  const row = page.locator('table tbody tr', { hasText: EMAIL });
  await expect(row).toHaveCount(1);
  await row.getByRole('button', { name: 'Satır eylemleri' }).click();
  await page.getByRole('menuitem', { name: action }).click();
}

test.describe.serial('Ayarlar — Kullanıcı yönetimi', () => {
  let password = '';
  let newPassword = '';

  test('admin: yeni kullanıcı oluştur → listede görünür → yeni kullanıcı giriş yapar, ayarlara giremez', async ({ page }) => {
    await loginAs(page, 'admin', '/ayarlar/kullanicilar');
    await expect(page.getByRole('heading', { level: 1, name: 'Kullanıcılar' })).toBeVisible();

    await page.getByTestId('new-user').click();
    const dialog = page.getByRole('dialog', { name: 'Yeni kullanıcı' });
    await expect(dialog).toBeVisible();
    await dialog.getByLabel('Ad Soyad').fill(NAME);
    await dialog.getByLabel('E-posta').fill(EMAIL);
    await dialog.locator('#new-user-role-satis').click();
    await dialog.getByRole('button', { name: 'Üret' }).click();
    password = await dialog.getByLabel('Parola', { exact: true }).inputValue();
    expect(password).toHaveLength(16);
    await dialog.getByRole('button', { name: 'Oluştur' }).click();

    await expect(page.getByTestId('created-email')).toHaveText(EMAIL);
    await expect(page.getByTestId('created-password')).toHaveText(password);
    await page.getByRole('button', { name: 'Tamam' }).click();

    await page.getByLabel('Tabloda ara').first().fill(EMAIL);
    await expect(page.locator('table tbody tr', { hasText: EMAIL })).toHaveCount(1);

    // Başarı bildirimi ve önceki pencere kapandıktan sonra aynı sayfada yeniden aç.
    await expect(page.getByTestId('created-email')).toBeHidden();
    await expect(page.getByText(`Kullanıcı oluşturuldu: ${NAME}`)).toBeHidden();
    // Çift e-posta reddedilir
    await page.getByTestId('new-user').click();
    const d2 = page.getByRole('dialog', { name: 'Yeni kullanıcı' });
    await expect(d2).toBeVisible();
    await d2.getByLabel('Ad Soyad').fill('Çift');
    await d2.getByLabel('E-posta').fill(EMAIL.toUpperCase());
    await d2.locator('#new-user-role-satis').click();
    await d2.getByLabel('Parola', { exact: true }).fill('Gecici!2026x');
    await d2.getByRole('button', { name: 'Oluştur' }).click();
    await expect(page.getByText(/zaten var/)).toBeVisible();
    await page.keyboard.press('Escape');

    await logout(page);

    // Yeni kullanıcı giriş yapar, ayarlar sayfasına giremez (403)
    await tryLogin(page, EMAIL, password);
    await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 30_000 });
    await expect(page.getByTestId('user-menu')).toBeVisible();
    await page.goto('/ayarlar/kullanicilar');
    await expect(page.getByText('Bu sayfa için yetkiniz yok')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: 'Kullanıcılar' })).not.toBeVisible();
    // Hata sınırı sayfasında değil, normal bir sayfadan çıkış yapılır
    await page.goto('/kokpit');
    await logout(page);
  });

  test('admin: parola sıfırla → eski parola reddedilir, yenisi kabul edilir', async ({ page }) => {
    await loginAs(page, 'admin', '/ayarlar/kullanicilar');
    await rowAction(page, 'Şifre sıfırla');
    const dialog = page.getByRole('dialog', { name: 'Parolayı sıfırla' });
    await dialog.getByRole('button', { name: 'Üret' }).click();
    newPassword = await dialog.getByLabel('Yeni parola').inputValue();
    expect(newPassword).not.toBe(password);
    await dialog.getByRole('button', { name: 'Parolayı sıfırla' }).click();
    await expect(page.getByTestId('reset-password-value')).toHaveText(newPassword);
    await page.getByRole('button', { name: 'Tamam' }).click();
    await logout(page);

    await tryLogin(page, EMAIL, password);
    await expect(page.getByText('E-posta veya şifre hatalı.')).toBeVisible();
    await expect(page).toHaveURL(/\/login/);

    await tryLogin(page, EMAIL, newPassword);
    await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 30_000 });
    await expect(page.getByTestId('user-menu')).toBeVisible();
    await logout(page);
  });

  test('admin: pasifleştir → giriş reddedilir', async ({ page }) => {
    await loginAs(page, 'admin', '/ayarlar/kullanicilar');
    await rowAction(page, 'Pasifleştir');
    await expect(page.getByRole('alertdialog')).toBeVisible();
    await page.getByTestId('confirm-toggle-user').click();
    await expect(page.getByText('Kullanıcı pasifleştirildi')).toBeVisible();
    await expect(page.locator('table tbody tr', { hasText: EMAIL })).toContainText('Pasif');
    await logout(page);

    await tryLogin(page, EMAIL, newPassword);
    await expect(page.getByText('E-posta veya şifre hatalı.')).toBeVisible();
  });

  test('satis: /ayarlar/kullanicilar 403', async ({ page }) => {
    await loginAs(page, 'satis', '/ayarlar/kullanicilar');
    await expect(page.getByText('Bu sayfa için yetkiniz yok')).toBeVisible();
    await expect(page.getByTestId('new-user')).toHaveCount(0);
  });
});
