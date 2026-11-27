/** iOS 3 tema doğrulaması: sabit rota seti × (masaüstü 1440 / mobil 390) × (açık / koyu). Kullanım: tsx scripts/shot-ios3.ts <klasör> */
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { defaultBaseUrl, launchBrowser, openRoute } from './lib/browser';

const ROUTES: Array<[string, string]> = [
  ['kokpit', '/kokpit'],
  ['siparisler', '/satis/siparisler'],
  ['siparis-detay', '/satis/siparisler/a15d0757-d5d8-479a-94e1-e733f8a392c3'],
  ['urunler', '/ana-veri/urunler'],
  ['urun-recete', '/ana-veri/urunler/2cae0882-2b4d-400e-aaba-1878c0d06960?tab=recete'],
  ['stok', '/depo/stok'],
  ['hatlar', '/uretim/hatlar'],
  ['kullanicilar', '/ayarlar/kullanicilar'],
  ['login', '/login'],
];
const VPS = { desktop: { width: 1440, height: 900, mobile: false }, mobile: { width: 390, height: 844, mobile: true } } as const;

async function main() {
  const dir = resolve(process.cwd(), 'artifacts', 'screens', process.argv[2] ?? 'ios3-after');
  mkdirSync(dir, { recursive: true });
  const only = process.argv[3];
  const base = defaultBaseUrl().replace(/\/$/, '');
  const browser = await launchBrowser();
  try {
    for (const [name, route] of ROUTES) {
      if (only && name !== only) continue;
      for (const [vpName, vp] of Object.entries(VPS)) {
        for (const scheme of ['light', 'dark'] as const) {
          const ctx = await browser.newContext({
            viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1, isMobile: vp.mobile, hasTouch: vp.mobile,
            locale: 'tr-TR', timezoneId: 'Europe/Istanbul', colorScheme: scheme,
          });
          const page = await ctx.newPage();
          try {
            await openRoute(page, { base, route, as: 'admin' });
            await page.screenshot({ path: join(dir, `${name}-${vpName}-${scheme}.png`), animations: 'disabled' });
          } catch (e) { console.error('HATA', name, vpName, scheme, (e as Error).message.slice(0, 120)); }
          await ctx.close();
        }
      }
      console.log('✓', name);
    }
  } finally { await browser.close(); }
}
main();
