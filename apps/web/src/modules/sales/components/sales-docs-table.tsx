'use client';

import { useMemo } from 'react';
import { DataTable, type ColumnDef, type DataTableFilter } from '@/components/data-table';
import { StatusBadge } from '@/components/status-badge';
import { MoneyCell } from '@/components/money-cell';
import { EmptyCell } from '@/components/empty-cell';
import { statusOptions } from '@/lib/status';
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { SalesDocRow } from '../queries';

/**
 * Teslim + fatura ilerlemesini tek dar sütunda gösterir: iki nokta aynı tonda (bg-brand),
 * farkı konum (sol=teslim, sağ=fatura) verir — iki ayrı renk yerine tek kavram/tek dil.
 * %100 → dolu, %0 → boş halka, ara değer → yarı dolu halka; gerçek yüzde title'da.
 */
function ProgressDot({ pct, label }: { pct: number; label: string }) {
  const state = pct >= 100 ? 'full' : pct > 0 ? 'partial' : 'empty';
  return (
    <span
      title={`${label}: %${pct}`}
      aria-label={`${label === 'T' ? 'Teslim' : 'Fatura'}: yüzde ${pct}`}
      className={cn(
        'grid size-[18px] shrink-0 place-items-center rounded-full text-[11px] font-semibold tabular-nums',
        state === 'full' && 'bg-brand text-brand-foreground',
        state === 'partial' && 'border border-brand text-brand',
        state === 'empty' && 'border border-border text-muted-foreground/40',
      )}
    >
      {label}
    </span>
  );
}

/** Telefon satırı: belge no + durum, cari · kanal, tarih + genel toplam. Sütun başlıkları yazılmaz. */
function DocCard({ row, docType }: { row: SalesDocRow; docType: 'quotation' | 'order' }) {
  const party = `${row.partnerName}${row.channelName ? ` · ${row.channelName}` : ''}`;
  return (
    <div className="flex min-h-14 cursor-pointer flex-col justify-center gap-0.5 px-4 py-2.5 leading-tight transition-colors active:bg-accent">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate font-mono text-[13px] font-medium">{row.docNo}</span>
        <StatusBadge status={row.status} kind="sales_order" size="sm" />
      </div>
      <div className="truncate text-xs text-muted-foreground" title={party}>{party}</div>
      <div className="flex items-baseline justify-between gap-2 text-[13px]">
        <span className="min-w-0 truncate text-[11px] text-muted-foreground tabular-nums">
          {formatDate(row.orderDate)}
          {docType === 'quotation' && row.validUntil ? ` · gçrl. ${formatDate(row.validUntil)}` : ''}
        </span>
        <MoneyCell value={row.grandTotal} currency={row.currency} className="shrink-0 font-medium text-foreground" />
      </div>
    </div>
  );
}

export function SalesDocsTable({ rows, docType }: { rows: SalesDocRow[]; docType: 'quotation' | 'order' }) {
  const basePath = docType === 'quotation' ? '/satis/teklifler' : '/satis/siparisler';

  // Sabit tablo yerleşimi: genişliği verilen sütunlar içeriğine göre ölçülüdür (tutar 7 hane sığar) ve
  // kesilmez; kalan yer cariye gider (siparişte kanal %12, teklifte ikisi eşit), ikisi de "…" ile kısalır.
  const columns = useMemo<ColumnDef<SalesDocRow, unknown>[]>(() => {
    const cols: ColumnDef<SalesDocRow, unknown>[] = [
      { id: 'docNo', accessorFn: (r) => r.docNo, header: 'Belge no', meta: { width: 132, mobile: 'title', className: 'font-mono text-[13px]' } },
      {
        id: 'partnerName', accessorFn: (r) => r.partnerName, header: docType === 'quotation' ? 'Cari' : 'Müşteri', meta: { mobile: 'subtitle' },
        cell: ({ row }) => <span className="block truncate" title={row.original.partnerName}>{row.original.partnerName}</span>,
      },
      {
        id: 'channelName', accessorFn: (r) => r.channelName, header: 'Kanal', meta: { width: docType === 'quotation' ? undefined : '12%', mobile: 'meta' },
        cell: ({ row }) => <span className="block truncate text-muted-foreground" title={row.original.channelName ?? undefined}>{row.original.channelName}</span>,
      },
      // Teklif durumları daha uzun ("Teklif gönderildi")
      { id: 'status', accessorFn: (r) => r.status, header: 'Durum', meta: { width: docType === 'quotation' ? 156 : 136, mobile: 'badge' }, cell: ({ getValue }) => <StatusBadge status={getValue<string>()} kind="sales_order" /> },
      {
        id: 'orderDate', accessorFn: (r) => r.orderDate, header: 'Tarih', meta: { width: docType === 'quotation' ? 112 : 96, className: 'tabular-nums' },
        cell: ({ row }) =>
          // Geçerlilik tarihi ayrı sütun değil, tarihin altında: çoğu teklifte boş
          docType === 'quotation' ? (
            <div className="leading-tight">
              <div>{formatDate(row.original.orderDate)}</div>
              {row.original.validUntil ? <div className="text-[11px] text-muted-foreground">gçrl. {formatDate(row.original.validUntil)}</div> : null}
            </div>
          ) : (
            formatDate(row.original.orderDate)
          ),
      },
    ];
    if (docType !== 'quotation') {
      cols.push(
        // Çoğu siparişte boş; sütun seçiciden açılır
        {
          id: 'externalOrderNo', accessorFn: (r) => r.externalOrderNo ?? '', header: 'Dış no', meta: { width: 112, mobile: 'hidden', defaultHidden: true, className: 'font-mono text-xs' },
          cell: ({ row }) => (row.original.externalOrderNo ? <span className="block truncate" title={row.original.externalOrderNo}>{row.original.externalOrderNo}</span> : <EmptyCell />),
        },
        {
          // Başlık "T" ve "F" harflerini açıklar: dokunmatik cihazda ipucu (title) açılmaz
          id: 'progress',
          header: 'Teslim / Fatura',
          enableSorting: false, meta: { width: 116, mobile: 'hidden' },
          cell: ({ row }) => (
            <div className="flex items-center gap-1">
              <ProgressDot pct={row.original.deliveredPct} label="T" />
              <ProgressDot pct={row.original.invoicedPct} label="F" />
            </div>
          ),
        },
        { id: 'netRevenue', accessorFn: (r) => r.netRevenue, header: 'Net ciro', meta: { align: 'right', width: 128 }, cell: ({ row }) => <MoneyCell value={row.original.netRevenue} currency={row.original.currency} /> },
      );
    }
    cols.push({
      id: 'grandTotal', accessorFn: (r) => r.grandTotal, header: 'Genel toplam',
      meta: { align: 'right', width: 128 },
      cell: ({ row }) => <MoneyCell value={row.original.grandTotal} currency={row.original.currency} />,
    });
    return cols;
  }, [docType]);

  const filters: DataTableFilter[] = [
    { columnId: 'status', title: 'Durum', options: statusOptions('sales_order') },
  ];

  return (
    <DataTable
      frame={false}
      // min-w: cari ve kanal sıfıra inmesin, daha dar alanda tablo yatay kayar. 9. sütun = "Dış no" açık.
      className={cn(
        '[&_td]:px-2.5 [&_th]:px-2.5 [&_table:has(tbody)]:w-full [&_table:has(tbody)]:table-fixed',
        docType === 'quotation'
          ? '[&_table:has(tbody)]:min-w-[44rem]'
          : '[&_table:has(tbody)]:min-w-[60rem] [&_table:has(th:nth-child(9))]:min-w-[67rem]',
      )}
      columns={columns}
      data={rows}
      getRowId={(r) => r.id}
      rowHref={(r) => `${basePath}/${r.id}`}
      searchPlaceholder="Belge no, cari, dış sipariş no ara…"
      filters={filters}
      initialSorting={[{ id: 'orderDate', desc: true }]}
      emptyTitle={docType === 'quotation' ? 'Henüz teklif yok' : 'Henüz sipariş yok'}
      emptyDescription={docType === 'quotation' ? 'B2B Talepleri ekranından ya da doğrudan yeni teklif oluşturun.' : 'Onaylı bir teklifi siparişe dönüştürün ya da doğrudan yeni sipariş açın.'}
      renderMobileCard={(row) => <DocCard row={row} docType={docType} />}
    />
  );
}
