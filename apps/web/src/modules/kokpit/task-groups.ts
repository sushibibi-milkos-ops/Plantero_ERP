import { canOpen, type PermissionChecker } from '@/lib/nav';
import { formatDate } from '@/lib/format';
import type { HomeData } from './queries';
import type { TaskKind } from './layout';

/** İş listelerinin ekrandaki hali: başlık, sayı, satırlar ve yalnızca açılabilen bağlantılar */

export type TaskRow = {
  key: string;
  href?: string;
  title: string;
  meta?: string;
  amount?: { value: string; currency: string };
  note?: string;
  late?: boolean;
  /** Çıkış fişi durumu */
  status?: string;
};
export type TaskGroup = { kind: TaskKind; title: string; failed: boolean; total: number; links: { label: string; href: string }[]; rows: TaskRow[] };

const APPROVAL_LABEL: Record<string, string> = {
  purchase_draft: 'Satın alma taslağı',
  count_variance: 'Sayım farkı',
  dunning_message: 'Tahsilat hatırlatma',
  reconciliation: 'Mutabakat önerisi',
  recipe_release: 'Reçete devri',
  price_change: 'Fiyat değişikliği',
};

const lateNote = (days: number) => `${days} gün gecikti`;

export function buildTaskGroups(data: HomeData, tasks: TaskKind[], can: PermissionChecker): TaskGroup[] {
  /** İşin kendi sayfası açılamıyorsa listesi; o da açılamıyorsa bağlantı yok */
  const open = (...hrefs: string[]) => hrefs.find((h) => canOpen(h, can));
  const links = (...pairs: [string, string][]) => pairs.filter(([, href]) => canOpen(href, can)).map(([label, href]) => ({ label, href }));
  const all = (href: string) => links(['Tümü', href]);

  function group<T>(
    kind: TaskKind,
    title: string,
    block: { ok: true; data: { total: number; items: T[] } } | { ok: false } | undefined,
    groupLinks: TaskGroup['links'],
    row: (item: T) => TaskRow,
  ): TaskGroup | null {
    if (!block) return null;
    if (!block.ok) return { kind, title, failed: true, total: 0, links: groupLinks, rows: [] };
    if (!block.data.total) return null;
    // Başlığın zaten söylediği ayrıntı ("Satın alma taslağı PO-7 · Satın alma taslağı") tekrarlanmaz
    const rows = block.data.items.map(row).map((r) => (r.meta && r.title.startsWith(r.meta) ? { ...r, meta: undefined } : r));
    return { kind, title, failed: false, total: block.data.total, links: groupLinks, rows };
  }

  const builders: Record<TaskKind, () => TaskGroup | null> = {
    approvals: () =>
      group('approvals', 'Onay bekleyenler', data.approvals, all('/onaylar'), (a) => ({
        key: `${a.kind}-${a.id}`, href: open(a.href, '/onaylar'), title: a.title, meta: APPROVAL_LABEL[a.kind] ?? 'Onay',
        note: a.similar > 1 ? `${a.similar} onay` : undefined,
      })),
    lateOrders: () =>
      group('lateOrders', 'Geciken siparişler', data.lateOrders, all('/satis/siparisler'), (o) => ({
        key: o.id, href: open(`/satis/siparisler/${o.id}`, '/satis/siparisler'), title: o.partnerName, meta: o.docNo,
        amount: { value: o.amount, currency: o.currency }, note: lateNote(o.daysLate), late: true,
      })),
    pendingOrders: () =>
      group('pendingOrders', 'Onay bekleyen siparişler', data.pendingOrders, all('/satis/siparisler'), (o) => ({
        key: o.id, href: open(`/satis/siparisler/${o.id}`, '/satis/siparisler'), title: o.partnerName, meta: o.docNo,
        amount: { value: o.amount, currency: o.currency }, note: formatDate(o.orderDate),
      })),
    followUps: () =>
      group('followUps', 'Bugün dönülecek talepler', data.followUps, all('/satis/firsatlar'), (f) => ({
        key: f.id, href: open('/satis/firsatlar'), title: f.partnerName ?? f.title, meta: f.nextActivity ?? f.title,
        note: f.daysLate > 0 ? lateNote(f.daysLate) : 'Bugün', late: f.daysLate > 0,
      })),
    deliveries: () =>
      group('deliveries', 'Hazırlanacak çıkış fişleri', data.deliveries, all('/depo/sevkiyat'), (d) => ({
        key: d.id, href: open(`/depo/sevkiyat/${d.id}`, '/depo/sevkiyat'), title: d.partnerName,
        meta: d.orderDocNo ? `${d.docNo} · ${d.orderDocNo}` : d.docNo, status: d.status,
        note: d.daysLate > 0 ? lateNote(d.daysLate) : undefined, late: d.daysLate > 0,
      })),
    payments: () =>
      group('payments', 'Yaklaşan ödemeler', data.payments, links(['Faturalar', '/muhasebe/faturalar'], ['Krediler', '/finans/krediler']), (p) => ({
        key: p.key,
        href: p.kind === 'loan' ? open(`/finans/krediler/${p.recordId}`, '/finans/krediler') : open(`/muhasebe/faturalar/${p.recordId}`, '/muhasebe/faturalar'),
        title: p.title, meta: p.detail, amount: { value: p.amount, currency: p.currency },
        note: p.daysLate > 0 ? lateNote(p.daysLate) : p.daysLate === 0 ? 'Bugün' : `${-p.daysLate} gün sonra`, late: p.daysLate > 0,
      })),
    receivables: () =>
      group('receivables', 'Geciken alacaklar', data.receivables, all('/finans/tahsilat-takibi'), (r) => ({
        key: r.id, href: open(`/muhasebe/faturalar/${r.id}`, '/finans/tahsilat-takibi'), title: r.partnerName, meta: r.docNo,
        amount: { value: r.residual, currency: r.currency }, note: lateNote(r.daysOverdue), late: true,
      })),
  };

  return tasks.flatMap((kind) => builders[kind]() ?? []);
}
