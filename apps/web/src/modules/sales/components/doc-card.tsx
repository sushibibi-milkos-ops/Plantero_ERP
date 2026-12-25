import { cn } from '@/lib/utils';

/** Belge kartı içindeki tabloların hücre aralığı: kenar hücreleri kart başlığıyla hizalanır. */
export const DOC_TABLE_CLASS = '[&_td]:px-2 [&_th]:px-2 [&_tr>*:first-child]:pl-4 [&_tr>*:last-child]:pr-4';

/** Belge detayındaki bölümlerin (satırlar, irsaliyeler, faturalar, özet, not) ortak kartı. */
export function DocCard({ title, className, children }: { title: string; className?: string; children: React.ReactNode }) {
  return (
    // print:overflow-visible: kırpılan kutu yazdırmada sayfaya bölünemeyebiliyor
    <section className={cn('overflow-clip rounded-lg border border-border bg-card print:overflow-visible', className)}>
      <h2 className="border-b border-border px-4 py-2.5 text-[13px] font-semibold text-foreground">{title}</h2>
      {children}
    </section>
  );
}
