/** Net ciro ekranı dönem seçici — `?period=bugun|7g|30g|ay|custom&from=&to=`. */
import { addDays, businessDate } from '@plantero/core/dates';

export type PeriodKey = 'bugun' | '7g' | '30g' | 'ay' | 'custom';

export function resolveRange(period: string | undefined, from?: string, to?: string): { from: string; to: string; period: PeriodKey } {
  // Sipariş tarihi Türkiye iş günüdür; UTC günü 00.00–03.00 arasında bir gün geride kalır.
  const today = businessDate(new Date());
  if (period === 'custom' && from && to) return { from, to, period: 'custom' };
  if (period === 'ay') return { from: `${today.slice(0, 7)}-01`, to: today, period: 'ay' };
  if (period === 'bugun') return { from: today, to: today, period: 'bugun' };
  if (period === '7g') return { from: addDays(today, -6), to: today, period: '7g' };
  return { from: addDays(today, -29), to: today, period: '30g' };
}

export const PERIOD_LABELS: Record<PeriodKey, string> = { bugun: 'Bugün', '7g': '7 gün', '30g': '30 gün', ay: 'Bu ay', custom: 'Özel' };
