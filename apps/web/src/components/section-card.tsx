import { cn } from '@/lib/utils';

/** Kart içindeki tabloların hücre aralığı: kenar hücreleri kart başlığıyla hizalanır. */
export const SECTION_TABLE_CLASS = '[&_td]:px-2 [&_th]:px-2 [&_tr>*:first-child]:pl-4 [&_tr>*:last-child]:pr-4';

/** Kart bölümünün başlık satırı. Bir kartta ikinci bölüm açılırken `className="border-t"` verilir. */
export function SectionTitle({ className, children }: { className?: string; children: React.ReactNode }) {
  return <h2 className={cn('border-b border-border px-4 py-2.5 text-[13px] font-semibold text-foreground', className)}>{children}</h2>;
}

/** Sayfa bölümlerinin (belge satırları, özet, grafik, tablo) ortak kartı. */
export function SectionCard({ title, className, children }: { title: string; className?: string; children: React.ReactNode }) {
  return (
    // print:overflow-visible: kırpılan kutu yazdırmada sayfaya bölünemeyebiliyor
    <section className={cn('overflow-clip rounded-lg border border-border bg-card print:overflow-visible', className)}>
      <SectionTitle>{title}</SectionTitle>
      {children}
    </section>
  );
}
