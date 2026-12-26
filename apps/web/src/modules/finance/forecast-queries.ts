import 'server-only';
import { db } from '@plantero/db';
import { getCashPosition, loadSalesHistory, loadCashHistory, listForecastChannels, getLatestForecasts, type ForecastRow } from '@plantero/core';

export type ForecastPageData = {
  salesHistory: { period: string; amount: string }[];
  cashHistory: { period: string; amount: string }[];
  channels: { id: string; code: string; name: string }[];
  salesForecast: ForecastRow[];
  channelForecast: ForecastRow[];
  cashForecast: ForecastRow[];
  /**
   * Güncel TL banka bakiyesi toplamı (bilinmiyorsa null) — kriter 6 kök neden düzeltmesi (finans-tahmin-15):
   * `forecasts(kind='cash').predicted` KÜMÜLATİF dönem sonu bakiye tahminidir (bkz. `packages/ai/src/
   * forecast.ts` `balance = balance.plus(inflow).minus(outflow)`), oysa grafikteki "Gerçekleşen" serisi
   * (`cashHistory`) AYLIK net nakit akışıdır — aynı eksende iki farklı birim. Bu değer, kümülatif
   * tahmini görüntüleme katmanında (forecast-panel.tsx) aylık delta'ya çevirmenin başlangıç noktası
   * (ilk tahmin ayının bir önceki bakiyesi) olarak kullanılır; `forecasts` tablosuna yazılmaz, yalnızca
   * ekranda tek-birim grafik üretmek için taze okunur.
   */
  currentBankBalance: string | null;
};

export async function getForecastPage(): Promise<ForecastPageData> {
  const [salesHistory, cashHistory, channels, salesForecast, channelForecast, cashForecast, position] = await Promise.all([
    loadSalesHistory(db, { months: 12 }),
    loadCashHistory(db),
    listForecastChannels(db),
    getLatestForecasts(db, 'sales'),
    getLatestForecasts(db, 'channel_sales'),
    getLatestForecasts(db, 'cash'),
    getCashPosition(db),
  ]);
  return { salesHistory, cashHistory, channels, salesForecast, channelForecast, cashForecast, currentBankBalance: position.total };
}
