import Decimal from 'decimal.js';
import { parseMoneyInput } from '@/lib/format';

/**
 * Kriter 6 kök neden düzeltmesi (Tur 2, P1 — finans-krediler-02): paylaşılan `formatPct(v, 4)`
 * "en fazla 4 basamak" anlamına geliyordu (`apps/web/src/lib/format.ts` — ORTAK dosya, bu modül
 * değiştiremez) — kart kart ondalık uzunluğu 1/2/4 arasında salınıyordu (%3,3 / %3,63 / %3,4583).
 * Sabit 2 basamak için `minimumFractionDigits = maximumFractionDigits = 2` ile yerel biçimlendirme.
 *
 * Sunucu (kredi detay sayfası) VE istemci (`loan-panel.tsx` kartları) tarafından ortak kullanılır —
 * bu yüzden `'use client'` işaretli bir dosyadan DEĞİL, düz bir modülden export edilir (bir client
 * dosyasından sunucu bileşenine düz fonksiyon import etmek Next.js RSC sınırını ihlal eder).
 */
export function formatPctFixed(v: string | number, digits = 2): string {
  const fraction = new Decimal(v || 0).div(100).toFixed(digits + 2);
  return new Intl.NumberFormat('tr-TR', { style: 'percent', minimumFractionDigits: digits, maximumFractionDigits: digits }).format(Number(fraction));
}

/**
 * numeric(18,4) metnini giriş alanı biçimine çevirir: "12000.0000" → "12000", "2.5000" → "2,5".
 * Binlik ayraç bilerek yok: yüzde ve çarpan alanlarında tek nokta ondalık sayılır.
 */
export function formatInputNumber(value: string): string {
  return new Decimal(value).toFixed().replace('.', ',');
}

/**
 * Varsayım alanına yazılan metni kanonik sayıya çevirir, okunamıyorsa `null` döner.
 * "15.000" iki anlama gelebilir: tutarda binlik ayraçtır (15000), yüzde ve çarpanda ondalıktır.
 */
export function parseAssumptionInput(raw: string, kind: 'money' | 'rate'): string | null {
  const s = raw.replace(/[\s₺]/g, '');
  const grouped = kind === 'money' && /^-?[1-9]\d{0,2}(\.\d{3})+$/.test(s);
  return parseMoneyInput(grouped ? s.replace(/\./g, '') : s);
}

/**
 * Kriter 11 kök neden düzeltmesi (Tur 4, P1 — finans-butce-08): `/finans/butce` ekranında ay
 * tabloda/mobil kartta tam tarih ('01.01.2026' — `formatDate` gün bileşenini de basıyordu),
 * grafiğin X ekseninde ise 'MM.YYYY' ('01.2026') olarak iki farklı biçimde gösteriliyordu. Tek ay
 * yardımcısı: `period` her zaman `YYYY-MM` (bütçe/nakit akışı/tahmin dönem anahtarı) — takvim/saat
 * dilimi hesabı gerekmediğinden (gün bileşeni yok) doğrudan dize ayrıştırması yeterli.
 */
export function formatMonth(period: string): string {
  const [y, m] = period.split('-');
  return y && m ? `${m}.${y}` : period;
}
