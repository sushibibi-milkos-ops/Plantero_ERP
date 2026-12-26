import { Skeleton } from '@/components/ui/skeleton';

/** Ana Sayfa iskeleti: iş kutusu, rakam şeridi, grafik. Rol henüz bilinmediği için ortaktır. */
export default function CockpitLoading() {
  return (
    <div aria-busy>
      <div className="mb-4 space-y-2 md:mb-5">
        <Skeleton className="h-3 w-32" />
        <Skeleton className="h-6 w-28" />
        <Skeleton className="h-4 w-52" />
      </div>

      <div className="mb-6 overflow-hidden rounded-lg border border-border bg-card">
        <div className="border-b border-border px-4 py-3">
          <Skeleton className="h-3 w-44" />
        </div>
        <div className="divide-y divide-border/50">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex min-h-11 items-center justify-between gap-3 px-4 sm:h-10 sm:min-h-0">
              <Skeleton className="h-3 w-40" />
              <Skeleton className="h-3 w-16" />
            </div>
          ))}
        </div>
      </div>

      {/* `KpiStripRow` ve `KpiCard variant="strip"` ölçüleri */}
      <div className="mb-6 flex gap-2 overflow-hidden pb-1 md:gap-0 md:rounded-lg md:border md:border-border md:bg-card md:pb-0">
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className="min-h-[88px] w-[172px] shrink-0 space-y-2 rounded-lg border border-border bg-card px-3.5 py-3 md:min-h-24 md:w-auto md:flex-1 md:shrink md:rounded-none md:border-y-0 md:border-r-0 md:border-l md:border-border/60 md:px-5 md:py-3.5 md:first:border-l-0"
          >
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-6 w-24" />
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-border bg-card p-4">
        <Skeleton className="h-64 w-full" />
      </div>
    </div>
  );
}
