/** Net ciro ekranı dönem seçici — `?period=bugun|7g|30g|ay|custom&from=&to=`. */
import { addDays, businessDate } from '@plantero/core/dates';

export type PeriodKey = 'bugun' | '7g' | '30g' | 'ay' | 'custom';

/** Özel aralığın en uzun hali (gün): grafik her güne bir nokta basar */
export const MAX_RANGE_DAYS = 731;

/** Adres çubuğundan gelen değer: biçimi doğru ve takvimde var olan gün mü */
function isDay(v: string | undefined): v is string {
  if (!v || !/^(19|20)\d{2}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

export function resolveRange(period: string | undefined, from?: string, to?: string): { from: string; to: string; period: PeriodKey } {
  // Sipariş tarihi Türkiye iş günüdür; UTC günü 00.00–03.00 arasında bir gün geride kalır.
  const today = businessDate(new Date());
  if (period === 'custom' && isDay(from) && isDay(to) && from <= to) {
    // Uzun aralıkta bitiş tarihi korunur, başlangıç çekilir; seçici gösterilen aralığı yazar.
    const earliest = addDays(to, 1 - MAX_RANGE_DAYS);
    return { from: from < earliest ? earliest : from, to, period: 'custom' };
  }
  if (period === 'ay') return { from: `${today.slice(0, 7)}-01`, to: today, period: 'ay' };
  if (period === 'bugun') return { from: today, to: today, period: 'bugun' };
  if (period === '7g') return { from: addDays(today, -6), to: today, period: '7g' };
  return { from: addDays(today, -29), to: today, period: '30g' };
}

export const PERIOD_LABELS: Record<PeriodKey, string> = { bugun: 'Bugün', '7g': '7 gün', '30g': '30 gün', ay: 'Bu ay', custom: 'Özel' };
