import { canOpen, type PermissionChecker } from '@/lib/nav';
import { formatDate } from '@/lib/format';
import type { PeriodKey } from '@/modules/sales/period';
import type { Block, HomeData } from './queries';
import { MAX_KPIS, type KpiKey } from './layout';

/** En fazla dört rakam. Verisi olmayan para kartı gösterilmez: ₺0 "her şey yolunda" diye okunur. */

export type KpiSpec = { key: KpiKey; title: string; value: string | number | null; format: 'money' | 'int'; hint?: string; href?: string };

type Range = { from: string; to: string; period: PeriodKey };

const PERIOD_HINT: Record<Exclude<PeriodKey, 'custom'>, string> = { bugun: 'Bugün', '7g': 'Son 7 gün', '30g': 'Son 30 gün', ay: 'Bu ay' };

export function rangeQuery({ period, from, to }: Range): string {
  return period === 'custom' ? `period=custom&from=${from}&to=${to}` : `period=${period}`;
}

type Content = Pick<KpiSpec, 'value' | 'hint'> & { title?: string };

export function buildKpiCards(data: HomeData, keys: KpiKey[], range: Range, can: PermissionChecker): KpiSpec[] {
  const period = range.period === 'custom' ? `${formatDate(range.from)} – ${formatDate(range.to)}` : PERIOD_HINT[range.period];
  const netRevenueHref = `/satis/net-ciro?${rangeQuery(range)}`;

  /** `null` dönen `read` kartı gizler; sorgu hata verdiyse kart "yüklenemedi" der */
  function card<T>(
    key: KpiKey,
    title: string,
    format: KpiSpec['format'],
    href: string,
    block: Block<T> | undefined,
    read: (value: T) => Content | null,
  ): KpiSpec | null {
    if (!block) return null;
    const content: Content | null = block.ok ? read(block.data) : { value: null, hint: 'Yüklenemedi' };
    if (!content) return null;
    return { key, format, href: canOpen(href, can) ? href : undefined, ...content, title: content.title ?? title };
  }

  const builders: Record<KpiKey, () => KpiSpec | null> = {
    netRevenue: () =>
      card('netRevenue', 'Net ciro', 'money', netRevenueHref, data.sales, ({ current }) =>
        current.orderCount === 0 && Number(current.netRevenue) === 0 ? null : { value: current.netRevenue, hint: period },
      ),
    orderCount: () => card('orderCount', 'Sipariş', 'int', '/satis/siparisler', data.sales, ({ current }) => ({ value: current.orderCount, hint: period })),
    avgBasket: () =>
      card('avgBasket', 'Ortalama sepet', 'money', netRevenueHref, data.sales, ({ current }) =>
        current.orderCount === 0 ? null : { value: current.avgBasket, hint: period },
      ),
    bank: () =>
      card('bank', 'Banka bakiyesi', 'money', '/muhasebe/banka', data.bank, ({ total, asOf, foreignAccounts, staleAccounts, missingAccounts }) => {
        if (total === null) return null;
        // Yalnızca en yeni tarihi yazmak, bakiyesi eski ya da eksik hesabı gizlerdi
        const outdated = staleAccounts.length + missingAccounts.length;
        if (outdated) return { value: total, hint: `${outdated} hesabın ekstresi güncel değil` };
        const date = asOf ? formatDate(asOf) : null;
        const hint = foreignAccounts.length ? ['Döviz hariç', date].filter(Boolean).join(' · ') : date ? `Ekstre ${date}` : undefined;
        return { value: total, hint };
      }),
    overdue: () =>
      card('overdue', 'Geciken alacak', 'money', '/finans/tahsilat-takibi', data.receivables, ({ tryTotal, total, foreignCount }) =>
        tryTotal === null ? null : { value: tryTotal, hint: foreignCount ? `${foreignCount} döviz fatura hariç` : `${total} fatura` },
      ),
    payables: () =>
      card('payables', '7 günde ödenecek', 'money', '/finans/nakit-akisi', data.payments, ({ tryTotal, total, foreignCount }) =>
        tryTotal === null ? null : { value: tryTotal, hint: foreignCount ? `${foreignCount} döviz ödeme hariç` : `${total} ödeme` },
      ),
    pendingDeliveries: () => card('pendingDeliveries', 'Bekleyen fiş', 'int', '/depo/sevkiyat', data.deliveries, ({ total }) => ({ value: total })),
    shippedToday: () => card('shippedToday', 'Bugün gönderilen', 'int', '/depo/sevkiyat', data.shippedToday, (count) => ({ value: count })),
  };

  return keys.flatMap((key) => builders[key]() ?? []).slice(0, MAX_KPIS);
}
