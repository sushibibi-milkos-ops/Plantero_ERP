'use client';

import { useMemo, useState, type CSSProperties } from 'react';
import { useRouter } from 'next/navigation';
import {
  flexRender,
  getCoreRowModel,
  getFacetedRowModel,
  getFacetedUniqueValues,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type ColumnFiltersState,
  type Row,
  type SortingState,
  type VisibilityState,
} from '@tanstack/react-table';
import { TableVirtuoso } from 'react-virtuoso';
import { SearchX } from 'lucide-react';
import { cn } from '@/lib/utils';
import { EmptyState } from '@/components/empty-state';
import { DataTableColumnHeader } from './column-header';
import { DataTableToolbar } from './toolbar';
import { DataTablePagination } from './pagination';
import { DataTableRowActions } from './row-actions';
import { DataTableSkeleton } from './skeleton';
import { DataTableMobileCards } from './mobile-cards';
import { defaultColumnWidth } from './column-widths';
import { useColumnResize } from './use-column-resize';
import type { DataTableFilter, RowAction } from './types';

export type DataTableProps<T> = {
  columns: ColumnDef<T, unknown>[];
  data: T[];
  isLoading?: boolean;
  getRowId?: (row: T) => string;
  /** Arama kutusu */
  searchable?: boolean;
  searchPlaceholder?: string;
  /** Faceted sütun filtreleri */
  filters?: DataTableFilter[];
  columnToggle?: boolean;
  toolbarExtra?: React.ReactNode;
  /** Sayfalama (varsayılan açık, 50 satır). `virtualize` ile kapatılır. */
  pagination?: boolean;
  pageSize?: number;
  /** Büyük listelerde Virtuoso (sayfalama devre dışı) */
  virtualize?: boolean;
  virtualHeight?: number;
  initialSorting?: SortingState;
  initialColumnVisibility?: VisibilityState;
  /** Sayfa URL'sinden gelen ön filtre (ör. `/uretim/is-emirleri?hat=HAT1` → `[{ id: 'lineCode', value: ['HAT1'] }]`) */
  initialColumnFilters?: ColumnFiltersState;
  onRowClick?: (row: T) => void;
  /** Satır bağlantısı (router.push) — onRowClick'ten önce gelir */
  rowHref?: (row: T) => string;
  rowActions?: (row: T) => RowAction<T>[];
  rowClassName?: (row: T) => string | undefined;
  emptyTitle?: string;
  emptyDescription?: React.ReactNode;
  emptyAction?: React.ReactNode;
  /** Mobil kart özel çizimi */
  renderMobileCard?: (row: T) => React.ReactNode;
  /** Mobilde de tablo göster (kart yerine) */
  mobileTable?: boolean;
  /** `false`: dış kutu ve kart zemini yok, yalnızca yatay çizgiler (sayfa zemininde duran listeler) */
  frame?: boolean;
  className?: string;
};

/** Sabit yerleşimde (kullanıcı sütun çekince) içerik komşu sütuna taşmaz, "…" ile kesilir.
 *  `.truncate` kutuları sütunu doldurur: auto yerleşim için verilmiş sabit genişlik genişletmeyi engellemesin. */
const FIXED_CELL =
  'overflow-hidden text-ellipsis [&>*]:max-w-full [&>.truncate]:w-full [&>*]:overflow-clip [&>*]:text-ellipsis [&>*>*]:min-w-0 [&>*>*]:overflow-clip [&>*>*]:text-ellipsis [&_span]:min-w-0 [&_span]:overflow-clip [&_span]:text-ellipsis';

/** Sütun sınırındaki tutma alanı: yalnızca fareli cihazda; çizgi üzerine gelince ve sürerken görünür */
const RESIZER =
  'absolute inset-y-0 right-0 z-10 hidden w-2 cursor-col-resize select-none after:absolute after:inset-y-2 after:right-0 after:w-0.5 after:rounded-full after:bg-muted-foreground/50 after:opacity-0 after:transition-opacity after:duration-200 hover:after:opacity-100 data-[dragging]:after:opacity-100 [@media(hover:hover)_and_(pointer:fine)]:block';

function trIncludes(hay: unknown, needle: string): boolean {
  if (hay === null || hay === undefined) return false;
  return String(hay).toLocaleLowerCase('tr-TR').includes(needle);
}

/**
 * Veri tablosu: masaüstünde 40px, telefonda 44px satır; 14px metin, ince ayraç.
 * Sıralama, global arama (TR duyarsız), faceted filtreler, sütun gizleme,
 * sayfalama ya da sanallaştırma, satır tıklama, satır aksiyon menüsü,
 * fareyle sütun genişliği, yükleniyor iskeleti, boş durum, mobilde kart görünümü.
 */
export function DataTable<T>({
  columns,
  data,
  isLoading = false,
  getRowId,
  searchable = true,
  searchPlaceholder = 'Ara…',
  filters = [],
  columnToggle = true,
  toolbarExtra,
  pagination = true,
  pageSize = 50,
  virtualize = false,
  virtualHeight = 560,
  initialSorting = [],
  initialColumnVisibility = {},
  initialColumnFilters = [],
  onRowClick,
  rowHref,
  rowActions,
  rowClassName,
  emptyTitle = 'Kayıt yok',
  emptyDescription,
  emptyAction,
  renderMobileCard,
  mobileTable = false,
  frame = true,
  className,
}: DataTableProps<T>) {
  const router = useRouter();
  const [sorting, setSorting] = useState<SortingState>(initialSorting);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>(initialColumnFilters);
  // `meta.defaultHidden` sütunları (nadiren bakılan, dar ekranda taşan) başlangıçta kapalı — sütun
  // seçiciden açılabilir. Çağıranın açık `initialColumnVisibility`'si her zaman üstün gelir.
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>(() => {
    const defaults: VisibilityState = {};
    for (const c of columns) {
      const id = c.id ?? ('accessorKey' in c ? String(c.accessorKey) : undefined);
      if (id && c.meta?.defaultHidden) defaults[id] = false;
    }
    return { ...defaults, ...initialColumnVisibility };
  });
  const [globalFilter, setGlobalFilter] = useState('');

  const filterColumnIds = useMemo(() => new Set(filters.map((f) => f.columnId)), [filters]);

  const cols = useMemo<ColumnDef<T, unknown>[]>(() => {
    const mapped = columns.map((c) => {
      const id = c.id ?? ('accessorKey' in c ? String(c.accessorKey) : undefined);
      const next: ColumnDef<T, unknown> = { ...c };
      // String başlık → sıralanabilir başlık bileşeni
      if (typeof c.header === 'string') {
        const title = c.header;
        next.header = ({ column }) => <DataTableColumnHeader column={column} title={title} />;
        next.meta = { label: title, ...c.meta };
      }
      if (id && filterColumnIds.has(id) && !c.filterFn) next.filterFn = 'arrIncludesSome';
      return next;
    });
    if (rowActions) {
      mapped.push({
        id: '__actions',
        header: () => <span className="sr-only">Eylemler</span>,
        enableSorting: false,
        enableHiding: false,
        meta: { align: 'right', width: 40, mobile: 'hidden', className: 'pr-1' },
        cell: ({ row }) => <DataTableRowActions row={row.original} actions={rowActions(row.original)} />,
      });
    }
    return mapped;
  }, [columns, filterColumnIds, rowActions]);

  const usePagination = pagination && !virtualize;

  const resize = useColumnResize(cols.map((c) => c.id ?? ('accessorKey' in c ? String(c.accessorKey).replace(/\./g, '_') : '')));

  const table = useReactTable({
    data,
    columns: cols,
    state: { sorting, columnFilters, columnVisibility, globalFilter, columnSizing: resize.sizing },
    onColumnSizingChange: resize.setSizing,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: setColumnVisibility,
    onGlobalFilterChange: setGlobalFilter,
    globalFilterFn: (row, columnId, value) => trIncludes(row.getValue(columnId), String(value).toLocaleLowerCase('tr-TR')),
    getRowId,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getFacetedRowModel: getFacetedRowModel(),
    getFacetedUniqueValues: getFacetedUniqueValues(),
    ...(usePagination ? { getPaginationRowModel: getPaginationRowModel() } : {}),
    initialState: { pagination: { pageSize } },
    autoResetPageIndex: true,
  });

  const handleRowClick = (row: T) => {
    if (rowHref) router.push(rowHref(row));
    else onRowClick?.(row);
  };
  const clickable = Boolean(rowHref || onRowClick);
  const rows = table.getRowModel().rows;
  const visibleCols = table.getVisibleLeafColumns();
  const filtered = Boolean(globalFilter) || columnFilters.length > 0;
  const totalFiltered = table.getFilteredRowModel().rows.length;
  // Tek sayfaya sığan bir sonuç kümesinde "Sayfa başına 50" seçici + "1–4 / 4" sayacı salt gürültü —
  // tıklanamaz gezinme zaten DataTablePagination içinde gizleniyordu, şerit gösterme kararını burada
  // (toplam <= geçerli sayfa boyutu) taşıyoruz ki 4 kayıtlık bir listede hiç sayfalama şeridi çizilmesin.
  const showPagination = usePagination && totalFiltered > table.getState().pagination.pageSize;

  // Tur 10 P1 shell-datatable-slack-01: bir sütun `meta.flex` işaretlediyse, `width` verilmemiş
  // diğer sütunlar `width:1%` (içeriğe sıkışma) alır — bkz. types.ts `flex` alanı yorumu.
  const hasFlexColumn = visibleCols.some((c) => c.columnDef.meta?.flex);
  const widthStyle = (meta: { width?: number | string; flex?: boolean } | undefined): CSSProperties | undefined => {
    // Sabit yerleşimde genişliği yalnızca <col> belirler
    if (resize.fixed) return undefined;
    if (meta?.width) return { width: meta.width, minWidth: meta.width };
    if (hasFlexColumn && !meta?.flex) return { width: '1%' };
    return undefined;
  };

  // Sabit yerleşim: sütunlar <col> ile, artan boşluk sondaki genişliksiz dolgu sütununda (diğerleri
  // büyümesin, başlık ve satır çizgileri kenara kadar sürsün). Ayar yokken hiçbiri çizilmez.
  const colWidths = resize.fixed
    ? visibleCols.map((c) => ({ id: c.id, width: resize.sizing[c.id] ?? defaultColumnWidth(c.columnDef.meta?.width) }))
    : [];
  const tableStyle: CSSProperties | undefined = resize.fixed
    ? { tableLayout: 'fixed', width: colWidths.reduce((sum, c) => sum + c.width, 0), minWidth: '100%' }
    : undefined;
  const colGroup = resize.fixed ? (
    <colgroup>
      {colWidths.map((c) => (
        <col key={c.id} data-column-id={c.id} style={{ width: c.width }} />
      ))}
      <col />
    </colgroup>
  ) : null;
  // Dolgu artık son hücre olduğundan son sütunun sağ boşluğu elle korunur
  const fixedCellClass = (columnId: string) =>
    resize.fixed &&
    cn(columnId !== '__actions' && FIXED_CELL, frame ? '[&:nth-last-child(2)]:pr-4!' : '[&:nth-last-child(2)]:pr-2!');
  const headerLines = !frame && 'shadow-[inset_0_1px_0_var(--border),inset_0_-1px_0_var(--border)]';

  // Tam opak arka plan (var(--muted), /40 saydamlığı YOK) — sabitlenmiş başlık kaydırılan satırların
  // üzerinden geçer; saydam olsaydı altındaki hücreler sızardı (Tur 4 P1 bulgusu).
  const headerRow = () => (
    <tr className={frame ? 'border-b border-border/60 bg-card' : 'bg-background'}>
      {table.getHeaderGroups().flatMap((hg) =>
        hg.headers.map((h) => {
          const meta = h.column.columnDef.meta;
          return (
            <th
              key={h.id}
              scope="col"
              data-column-id={h.column.id}
              style={widthStyle(meta)}
              className={cn(
                'relative h-10 px-3 text-left align-middle text-[13px] font-medium whitespace-nowrap text-muted-foreground',
                // Çerçevesizde başlık çizgileri iç gölge: border-collapse'ta kenarlık yapışkan başlıkla gelmez
                headerLines,
                frame ? 'first:pl-4 last:pr-4' : 'first:pl-2 last:pr-2',
                meta?.align === 'right' && 'text-right',
                meta?.align === 'center' && 'text-center',
                meta?.headerClassName,
                fixedCellClass(h.column.id),
              )}
            >
              {h.isPlaceholder ? null : flexRender(h.column.columnDef.header, h.getContext())}
              {h.column.id === '__actions' ? null : (
                // Yalnızca fareyle: klavye sırasına ve ekran okuyucuya girmez
                <span
                  aria-hidden
                  data-column-resizer={h.column.id}
                  data-dragging={resize.resizing === h.column.id || undefined}
                  onPointerDown={(e) => resize.startDrag(e, h.column.id)}
                  onDoubleClick={() => resize.restoreColumn(h.column.id)}
                  className={RESIZER}
                />
              )}
            </th>
          );
        }),
      )}
      {resize.fixed ? <th aria-hidden className={cn('p-0!', headerLines)} /> : null}
    </tr>
  );

  const rowCells = (row: Row<T>) => (
    <>
      {row.getVisibleCells().map((cell) => {
        const meta = cell.column.columnDef.meta;
        return (
          <td
            key={cell.id}
            style={widthStyle(meta)}
            className={cn(
              'h-11 px-3 align-middle text-[14px] whitespace-nowrap md:h-10',
              frame ? 'first:pl-4 last:pr-4' : 'first:pl-2 last:pr-2',
              meta?.align === 'right' && 'text-right',
              meta?.align === 'center' && 'text-center',
              meta?.className,
              // Bugüne dek sağ boşluğa taşarak sığan metin (ör. tarih) sabit yerleşimde kesilmesin.
              // `!`: listeler kendi hücre boşluğunu `[&_td]:px-*` ile verebiliyor
              resize.fixed && !meta?.align && 'pr-0.5!',
              fixedCellClass(cell.column.id),
            )}
          >
            {flexRender(cell.column.columnDef.cell, cell.getContext())}
          </td>
        );
      })}
      {resize.fixed ? <td aria-hidden className="p-0!" /> : null}
    </>
  );

  const rowProps = (row: Row<T>) => ({
    'data-row-id': row.id,
    onClick: clickable ? () => handleRowClick(row.original) : undefined,
    onKeyDown: clickable
      ? (e: React.KeyboardEvent) => {
          if (e.key === 'Enter') handleRowClick(row.original);
        }
      : undefined,
    tabIndex: clickable ? 0 : undefined,
    className: cn(
      'group/row h-11 border-b border-border/60 transition-colors md:h-10',
      frame && 'last:border-0',
      // focus-visible eskiden yalnızca hover ile aynı arka plan tonunu ekleyip outline'ı kaldırıyordu
      // — klavyeyle gezen kullanıcı hangi satırda olduğunu göremiyordu (hover'dan ayırt edilemiyordu).
      // Görünür bir halka geri eklendi; arka plan tonu ek bir sinyal olarak kalır.
      clickable && 'cursor-pointer hover:bg-accent/40 active:bg-accent/70 focus-visible:bg-accent/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
      rowClassName?.(row.original),
    ),
  });

  const bodyRow = (row: Row<T>) => (
    <tr key={row.id} {...rowProps(row)}>
      {rowCells(row)}
    </tr>
  );

  const empty = (
    <EmptyState
      compact
      icon={filtered ? SearchX : undefined}
      title={filtered ? 'Eşleşen kayıt yok' : emptyTitle}
      description={filtered ? 'Arama ya da filtreleri değiştirmeyi deneyin.' : emptyDescription}
      action={filtered ? undefined : emptyAction}
    />
  );

  if (isLoading) {
    return (
      <div className={className}>
        <DataTableToolbar table={table} searchable={searchable} searchPlaceholder={searchPlaceholder} filters={filters} columnToggle={columnToggle} extra={toolbarExtra} />
        <DataTableSkeleton columns={Math.min(visibleCols.length, 6)} frame={frame} />
      </div>
    );
  }

  return (
    <div className={className}>
      <DataTableToolbar
        table={table}
        searchable={searchable}
        searchPlaceholder={searchPlaceholder}
        filters={filters}
        columnToggle={columnToggle}
        extra={toolbarExtra}
        total={totalFiltered}
        onResetWidths={resize.fixed ? resize.reset : undefined}
      />

      {/* Masaüstü tablo.
          contain-paint: kart içi taşan içeriğin ICB'ye (documentElement) sızmasını engeller (bir
          sütunun min-content genişliği sayfa genişliğini aşsa bile sayfa yatay kaymaz; kaydırma
          yalnızca aşağıdaki overflow-x-auto kapsayıcısında olur). */}
      <div ref={resize.containerRef} className={cn('contain-paint', frame && 'rounded-lg border border-border bg-card', !mobileTable && 'hidden md:block')}>
        {rows.length === 0 ? (
          <div>
            {/* Sabit genişlik ekranı aşabilir: boş listede de başlık yatay kayabilsin */}
            <div className={resize.fixed ? 'overflow-x-auto' : undefined}>
              <table className={cn('w-full', !frame && 'border-collapse')} style={tableStyle}>
                {colGroup}
                {/* top-12: topbar'ın (h-12, sticky top-0 z-30) hemen altına sabitlenir; z-10 satırların
                    üzerinde ama topbar'ın altında kalır (Tur 4 P1 bulgusu — önceden thead hiç sabit
                    değildi, kaydırılınca başlıklar tamamen kayboluyordu). */}
                <thead className="sticky top-[var(--topbar-h)] z-10 md:top-12">{headerRow()}</thead>
              </table>
            </div>
            {empty}
          </div>
        ) : virtualize ? (
          <TableVirtuoso
            style={{ height: virtualHeight }}
            data={rows}
            components={{
              Table: ({ style, children, ...props }) => (
                <table {...props} style={{ ...style, ...tableStyle }} className="min-w-full border-collapse">
                  {colGroup}
                  {children}
                </table>
              ),
              TableRow: ({ item, ...props }) => <tr {...props} {...rowProps(item)} />,
            }}
            fixedHeaderContent={headerRow}
            itemContent={(_i, row) => rowCells(row)}
          />
        ) : (
          // Kök neden (Tur 2 P0): `w-full` tabloyu kapsayıcının TAM %100'üne zorluyordu — auto
          // table-layout bu sabit toplam genişliğe uymak için sütunları (her th'nin width/minWidth
          // ipucunu göz ardı ederek) orantısız sıkıştırıyordu; gerçek yatay kaydırma hiç tetiklenmiyordu
          // (tablo asla kapsayıcısından "taşmıyordu", sadece içerik ezilyordu). `min-w-full`: tablo
          // hiçbir zaman %100'ün altına sıkışmaz ama içerik daha genişse doğal genişliğine büyür —
          // overflow-x-auto o zaman gerçekten devreye girer, sütun genişlikleri korunur.
          // Kök neden (Tur 4 P1): CSS'in overflow-x/overflow-y eşleme kuralı yüzünden bu div'e
          // `overflow-x-auto` tek başına verilince overflow-y de zımnen bir kaydırma konteksti
          // (auto/hidden) haline geliyor — thead'in `sticky top-*`'ı SAYFAYA değil, hiç kaydırmayan
          // bu div'e bağlanıyor ve fiilen devre dışı kalıyor (ölçüldü: `overflow-x-auto` kaldırılınca
          // sticky doğru çalışıyor). Çözüm: sayfaya değil, TABLONUN KENDİSİNE ait sınırlı yükseklikte
          // bir kaydırma alanı — Linear'ın liste ekranlarındaki desen ve zaten `virtualize` yolunun
          // kullandığı desenin aynısı (planning-board.tsx/kanban-board.tsx'te de aynı `calc(100dvh-…)`
          // deseni var). Kısa tablolarda (içerik max-height'ı aşmıyor) hiçbir görsel fark yaratmaz;
          // uzun tablolarda başlık kendi alanının üstünde sabit kalır, sayfanın geri kalanı (KPI
          // kartları, sayfalama şeridi) kaydırma dışında kalır.
          <div className={cn('scrollbar-thin scroll-fade-x max-h-[calc(100dvh-16rem)] overflow-auto', !frame && '[--scroll-fade-bg:var(--background)]')}>
            <table className="min-w-full border-collapse" style={tableStyle}>
              {colGroup}
              <thead className="sticky top-0 z-10">{headerRow()}</thead>
              <tbody>{rows.map(bodyRow)}</tbody>
            </table>
          </div>
        )}
      </div>

      {/* Mobil kartlar */}
      {!mobileTable ? (
        <div className="md:hidden">
          {rows.length === 0 ? (
            <div className={frame ? 'rounded-lg border border-border bg-card' : 'border-y border-border/60'}>{empty}</div>
          ) : (
            <DataTableMobileCards
              table={table}
              onRowClick={clickable ? handleRowClick : undefined}
              rowActions={rowActions}
              renderCard={renderMobileCard}
              frame={frame}
            />
          )}
        </div>
      ) : null}

      {showPagination ? <DataTablePagination table={table} /> : null}
    </div>
  );
}
