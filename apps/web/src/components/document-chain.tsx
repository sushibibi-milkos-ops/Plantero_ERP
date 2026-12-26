'use client';

import { useEffect, useLayoutEffect, useRef, type CSSProperties } from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { DOCUMENT_TYPE_LABELS, documentHref, type StatusKind } from '@/lib/status';
import { formatDate, formatMoney } from '@/lib/format';
import { canOpen } from '@/lib/nav';
import { useShell } from './app-shell/app-shell';
import { StatusBadge } from './status-badge';

/** `getChain()` çıktısındaki düğüm biçimi (core/documents/chain) */
export type ChainNode = {
  type: string;
  id: string;
  docNo: string;
  status?: string | null;
  date?: Date | string | null;
  amount?: string | number | null;
  partnerName?: string | null;
  // `amount` kaynak belgenin kendi para birimindedir ve `document_index` bunu taşımaz: dövizli
  // belge gösterebilen çağıran doldurur, boşsa TL sayılır
  currency?: string | null;
};

// Kaydırma konumu boyamadan önce yazılsın; SSR'da useLayoutEffect uyarı bastığı için sunucuda useEffect
const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

const TYPE_TO_KIND: Record<string, StatusKind> = {
  opportunity: 'opportunity',
  quotation: 'sales_order',
  sales_order: 'sales_order',
  delivery: 'delivery',
  invoice: 'invoice',
  credit_note: 'invoice',
  payment: 'payment',
  purchase_order: 'purchase_order',
  receipt: 'receipt',
  transfer: 'transfer',
  stock_count: 'count',
  work_order: 'work_order',
  quality_check: 'qc',
  recall: 'recall',
  export_shipment: 'export',
  maintenance_order: 'maintenance',
  journal_entry: 'journal_entry',
  bank_transaction: 'bank_tx',
};

// Telefonda %78 genişlik: sonraki kartın kenarı görünür, kaydırılabildiği anlaşılır
const CARD_WIDTH = 'w-[78vw] shrink-0 snap-start md:w-44 print:w-44';

function ChainCard({ node, current }: { node: ChainNode; current: boolean }) {
  const { can } = useShell();
  const href = documentHref(node.type, node.id);
  // Yetki yoksa bağlantı "yetkiniz yok" sayfasına çıkardı: belge görünür kalır, yalnız tıklanmaz.
  const linked = canOpen(href, can);
  const cardClass = cn(
    CARD_WIDTH,
    'flex flex-col gap-1.5 rounded-lg border border-border p-2.5 text-left',
    // Bulunulan belge gri dolguyla ayrılır; yeşil "tamamlandı" anlamında rozetlerde kullanılıyor
    current ? 'bg-fill' : 'bg-card',
    !current && linked && 'hover:bg-accent/50',
  );
  const body = (
    <>
      {/* Ad ve durum yan yana sığmazsa durum alta iner. İki satırlık sabit yükseklik: yan kartların
          belge numarası aynı hizada kalsın. */}
      <div className="flex min-h-[34px] flex-wrap content-start items-start justify-between gap-x-2 gap-y-0.5">
        <span className="text-[11px] leading-4 font-medium text-muted-foreground">
          {DOCUMENT_TYPE_LABELS[node.type] ?? node.type}
        </span>
        {node.status ? <StatusBadge status={node.status} kind={TYPE_TO_KIND[node.type]} dot={false} className="h-4 px-1.5 text-[11px]" /> : null}
      </div>
      <div className="code truncate text-[13px] font-medium">{node.docNo}</div>
      <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <span>{node.date ? formatDate(node.date) : ''}</span>
        {node.amount !== null && node.amount !== undefined ? <span className="num">{formatMoney(node.amount, node.currency ?? 'TRY')}</span> : null}
      </div>
      {node.partnerName ? <div className="truncate text-[11px] text-muted-foreground">{node.partnerName}</div> : null}
    </>
  );

  if (!linked) {
    return (
      <div aria-current={current ? 'true' : undefined} className={cardClass}>
        {body}
      </div>
    );
  }
  return (
    <Link href={href} data-pressable aria-current={current ? 'true' : undefined} className={cardClass}>
      {body}
    </Link>
  );
}

/**
 * Belge zinciri: kronolojik sırada tek satırlık yatay akış (yukarı akış → mevcut belge → aşağı akış),
 * kartlar arasında '›' ayracı, gerekirse yatay kaydırma. `getChain()` upstream'i mevcut belgeye en
 * yakından en uzağa sıralar (depth artan) — ekranda soldan sağa kronolojik okunması için ters çevrilir
 * (ör. FIRSAT → TEKLİF → SİPARİŞ → İRSALİYE(mevcut) → FATURA → TAHSİLAT).
 */
export function DocumentChain({
  upstream,
  current,
  downstream,
  className,
}: {
  upstream: ChainNode[];
  current: ChainNode;
  downstream: ChainNode[];
  className?: string;
}) {
  const Arrow = () => <ChevronRight className="size-4 shrink-0 self-center text-muted-foreground/60" aria-hidden />;
  const chronologicalUpstream = [...upstream].reverse();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const currentRef = useRef<HTMLDivElement>(null);

  useIsoLayoutEffect(() => {
    // Açılışta mevcut belge kartı tam görünsün. Hedef bir snap noktası (kartın sol kenarı) olmalı:
    // `snap-mandatory` keyfi bir scrollLeft değerini en yakın noktaya geri çekiyor. Kartı tam
    // gösteren noktaların en küçüğü seçilir, böylece önceki belgeler de olabildiğince görünür.
    const el = scrollerRef.current;
    const cur = currentRef.current;
    if (!el || !cur) return;
    const minLeft = cur.offsetLeft + cur.offsetWidth - el.clientWidth;
    const snapPoints = Array.from(el.querySelectorAll<HTMLElement>('.snap-start')).map((n) => n.offsetLeft);
    const candidates = snapPoints.filter((p) => p >= minLeft - 0.5);
    const target = candidates.length ? Math.min(...candidates) : cur.offsetLeft;
    el.scrollLeft = Math.max(0, Math.min(target, el.scrollWidth - el.clientWidth));
  }, []);

  return (
    <div
      className={cn(
        // relative: `offsetLeft` ölçümleri (yukarıdaki effect) bu kaydırıcıya göre olmalı
        'relative scrollbar-thin scroll-fade-x -mx-1 snap-x snap-mandatory overflow-x-auto px-1 py-1 print:overflow-visible',
        className,
      )}
      // Şerit kart içinde değil sayfa zemininde durur: soldurma zemin rengiyle yapılır
      style={{ '--scroll-fade-bg': 'var(--background)' } as CSSProperties}
      role="navigation"
      aria-label="Belge zinciri"
      ref={scrollerRef}
    >
      {/* items-start: kısa kartlar ortalanırsa belge numaraları aynı hizada kalmıyor */}
      <div className="flex items-start gap-2 print:flex-wrap">
        {chronologicalUpstream.map((n) => (
          <div key={`${n.type}-${n.id}`} className="flex items-center gap-2">
            <ChainCard node={n} current={false} />
            <Arrow />
          </div>
        ))}
        <div ref={currentRef}>
          <ChainCard node={current} current />
        </div>
        {downstream.length ? (
          downstream.map((n) => (
            <div key={`${n.type}-${n.id}`} className="flex items-center gap-2">
              <Arrow />
              <ChainCard node={n} current={false} />
            </div>
          ))
        ) : (
          // Boş kart: akışın burada bittiği görünsün
          <div className={cn(CARD_WIDTH, 'flex items-center justify-center self-stretch rounded-lg border border-border p-3 text-center text-[11px] text-muted-foreground')}>
            Devam belgesi yok
          </div>
        )}
      </div>
    </div>
  );
}
