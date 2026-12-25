import Link from 'next/link';
import { cn } from '@/lib/utils';

/** Durumu adreste tutulan alt çizgili sekmeler: her sekme bir bağlantıdır */
export function LinkTabs({
  label,
  tabs,
  trailing,
  className,
}: {
  /** Ekran okuyucu için sekme şeridinin adı */
  label: string;
  tabs: { href: string; label: string; active: boolean }[];
  trailing?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex items-center justify-between gap-3 border-b border-border', className)}>
      <nav aria-label={label} className="flex gap-5">
        {tabs.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            aria-current={t.active ? 'page' : undefined}
            className={cn(
              // px-0.5 (kök neden düzeltmesi, Tur 5 P2 arge-board-15): "Pano" gibi kısa etiketlerde
              // metnin kendi intrinsic genişliği (~31px) dokunma hedefi genişlik eşiğinin (44px)
              // altında kalıyordu — h-11 zaten YÜKSEKLİĞİ karşılıyordu ama GENİŞLİK boştaydı. Yatay
              // dolgu (px-2, toplam +16px) tutamacı büyütür, alt çizgi (`-bottom-px` işaretçi) ve
              // `-mb-px` hizası değişmez (dolgu içeriye, kenarlığa göre konum sabit kalır).
              // h-11 md:h-9: 390px'te gerçek 44px dokunma hedefi (Tur 2 P1 arge-board-10) — masaüstünde eski boyut.
              'relative -mb-px flex h-11 items-center rounded-sm px-2 text-[13px] font-medium transition-colors duration-150 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 md:h-9 md:px-0.5',
              t.active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {t.label}
            {t.active ? <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-primary md:inset-x-0.5" /> : null}
          </Link>
        ))}
      </nav>
      {trailing ? <div className="shrink-0 pb-2 md:pb-1.5">{trailing}</div> : null}
    </div>
  );
}
