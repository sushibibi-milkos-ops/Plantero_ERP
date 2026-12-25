import { Skeleton } from '@/components/ui/skeleton';
import { DataTableSkeleton } from '@/components/data-table';

/**
 * Rota özel yükleniyor iskeleti — paylaşılan (app)/loading.tsx "4 KPI kartı" vaat ediyordu, oysa
 * bu sayfada hiç KPI kartı yok, doğrudan araç çubuğu + tablo (Tur 3 P1 bulgusu). Not: `/siparisler/
 * yeni` ve `/siparisler/[id]` bu iskeleti miras almaz (App Router `loading.tsx` yalnızca kendi
 * segmentini ve altındaki `page.tsx`'i kapsar, alt rotaların kendi `page.tsx`'i doğrudan render
 * edilir) — ayrı bir düzeltme gerektirmiyor.
 */
export default function SalesOrdersLoading() {
  return (
    <div className="space-y-3" aria-busy>
      <div className="mb-4 flex items-start justify-between gap-3 md:mb-5">
        <div className="space-y-2">
          <Skeleton className="h-6 w-24" />
          <Skeleton className="h-4 w-40" />
        </div>
        <Skeleton className="h-11 w-36 rounded-md md:h-9" />
      </div>
      <div className="flex items-center gap-2">
        <Skeleton className="h-11 min-w-0 flex-1 rounded-md sm:w-80 sm:flex-none md:h-9" />
        <Skeleton className="h-11 w-24 rounded-md md:h-9" />
        <Skeleton className="ml-auto hidden size-9 rounded-md md:block" />
      </div>
      <DataTableSkeleton frame={false} rows={8} headers={['Belge no', 'Müşteri', 'Kanal', 'Durum', 'Tarih', 'Teslim / Fatura', 'Net ciro', 'Genel toplam']} />
    </div>
  );
}
