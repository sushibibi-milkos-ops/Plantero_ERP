import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Kalite ve bakım panolarının kart iskeleti: başlık + opsiyonel "Tümü" bağlantısı. */
export function Section({ title, href, children, className }: { title: string; href?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn('@container min-w-0 overflow-hidden rounded-xl border border-border/70 bg-card', className)}>
      <header className="flex h-11 items-center justify-between border-b border-border/60 px-4">
        <h2 className="text-[13px] font-semibold">{title}</h2>
        {href ? (
          // max-md:min-h-11: mobil dokunma hedefi 44px.
          // Kök neden (Tur 10 P2 kokpit-focus-ring-dialect-10, kriter 8): bu bağlantı hiçbir
          // focus-visible sınıfı taşımıyordu — tarayıcının varsayılan `outline: auto 1px` halkasına
          // düşüyordu, aynı ekrandaki `RowLink` (ring-2 inset) ile FARKLI bir odak dili oluşturuyordu.
          // Artık kokpit'in tek odak dili (`outline-none focus-visible:ring-2 ring-ring ring-inset`).
          <Link
            href={href}
            className="inline-flex items-center gap-1 rounded max-md:min-h-11 text-xs text-muted-foreground outline-none hover:text-foreground active:text-foreground/80 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
          >
            Tümü <ArrowRight className="size-3" />
          </Link>
        ) : null}
      </header>
      {children}
    </section>
  );
}

/** Liste satırı anatomisi: masaüstünde 40px, mobilde en az 44px dokunma hedefi. */
const ROW_BASE = 'flex max-sm:min-h-11 flex-col gap-1 px-4 py-2.5 text-[13px] sm:h-10 sm:flex-row sm:items-center sm:gap-3';

/** Tıklanamayan satır: `RowLink` ile aynı anatomi, bağlantı ve etkileşim stilleri yok */
export function Row({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn(ROW_BASE, className)}>{children}</div>;
}

export function RowLink({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <Link
      href={href}
      className={cn(
        ROW_BASE,
        // Basma sinyali zemin rengiyle: satır ölçeklenmez
        'outline-none hover:bg-muted/40 active:bg-muted/60 focus-visible:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
        className,
      )}
    >
      {children}
    </Link>
  );
}

/** İki sütunlu (masaüstü) / tek sütunlu (mobil) pano ızgarası */
export function DashboardGrid({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('mt-4 grid gap-4 lg:grid-cols-2 lg:items-start', className)}>{children}</div>;
}
