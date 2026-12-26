'use client';

import type { Table } from '@tanstack/react-table';
import { Search, X, ListFilter, Check, Columns3 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { DataTableFilter } from './types';

const TONE_DOT: Record<string, string> = {
  neutral: 'bg-foreground/50',
  muted: 'bg-muted-foreground/60',
  info: 'bg-info',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-destructive',
  primary: 'bg-brand',
};

export function DataTableToolbar<TData>({
  table,
  searchable = true,
  searchPlaceholder = 'Ara…',
  filters = [],
  columnToggle = true,
  extra,
  total,
  onResetWidths,
}: {
  table: Table<TData>;
  searchable?: boolean;
  searchPlaceholder?: string;
  filters?: DataTableFilter[];
  columnToggle?: boolean;
  extra?: React.ReactNode;
  total?: number;
  /** Verilirse "Sütunlar" menüsünde genişlik sıfırlama çıkar (yalnızca ayar varken) */
  onResetWidths?: () => void;
}) {
  const globalFilter = (table.getState().globalFilter as string | undefined) ?? '';
  const showToolbar = searchable || filters.length > 0 || columnToggle || extra;
  if (!showToolbar) return null;

  // Her seçili değer bir çip; tanımı olmayan sütun ya da değer ham haliyle gösterilir
  const chips = table.getState().columnFilters.flatMap(({ id, value }) => {
    const def = filters.find((f) => f.columnId === id);
    const values = (Array.isArray(value) ? value : [value]).map(String);
    const title = def?.title ?? table.getColumn(id)?.columnDef.meta?.label ?? id;
    return values.map((v) => ({
      columnId: id,
      value: v,
      rest: values.filter((other) => other !== v),
      text: `${title}: ${def?.options.find((o) => o.value === v)?.label ?? v}`,
    }));
  });

  return (
    <div data-slot="table-toolbar" className="mb-3">
      <div className="flex flex-wrap items-center gap-2">
        {searchable ? (
          // Tek filtrede arama ve düğme telefonda da aynı satırda; birden çoğunda arama tam satır
          <div className={cn('relative sm:w-80 sm:flex-none', filters.length > 1 ? 'w-full' : 'min-w-40 flex-1')}>
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={globalFilter}
              onChange={(e) => table.setGlobalFilter(e.target.value)}
              placeholder={searchPlaceholder}
              className="pr-8 pl-9 text-ellipsis"
              aria-label="Tabloda ara"
            />
            {globalFilter ? (
              <button
                type="button"
                onClick={() => table.setGlobalFilter('')}
                className="absolute top-1/2 right-1.5 grid size-5 -translate-y-1/2 place-items-center rounded-sm text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label="Aramayı temizle"
              >
                <X className="size-3" />
              </button>
            ) : null}
          </div>
        ) : null}

        {filters.map((f) => {
          const column = table.getColumn(f.columnId);
          if (!column) return null;
          const selected = new Set((column.getFilterValue() as string[] | undefined) ?? []);
          const facets = column.getFacetedUniqueValues();
          return (
            <DropdownMenu key={f.columnId}>
              <DropdownMenuTrigger asChild>
                {/* Kesikli (dashed) kenarlık web'de "boş/sürükle-bırak/placeholder" idiomudur — burada
                    aktif bir filtre kontrolü, yanlış sinyal veriyordu (Tur 4 P2 bulgusu). Düz kenarlık +
                    seçiliyken hafif vurgu (aynı dilde arama alanı/`h-9`). */}
                <Button
                  variant="outline"
                  size="sm"
                  data-filter={f.columnId}
                  className={cn('h-11 text-[14px] md:h-9', selected.size && 'border-primary/40 bg-primary/10 text-(--ink-primary)')}
                >
                  <ListFilter className="size-3.5" />
                  {f.title}
                  {selected.size ? (
                    <span className="ml-0.5 rounded-full bg-primary/15 px-1.5 py-px text-[11px] font-semibold tabular-nums text-(--ink-primary)">{selected.size}</span>
                  ) : null}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="min-w-48">
                <DropdownMenuLabel className="text-[12px] text-muted-foreground">{f.title}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {f.options.map((o) => {
                  const count = facets.get(o.value) ?? 0;
                  return (
                    <DropdownMenuCheckboxItem
                      key={o.value}
                      checked={selected.has(o.value)}
                      onCheckedChange={(v) => {
                        const next = new Set(selected);
                        if (v) next.add(o.value);
                        else next.delete(o.value);
                        column.setFilterValue(next.size ? Array.from(next) : undefined);
                      }}
                      onSelect={(e) => e.preventDefault()}
                    >
                      {o.tone ? <span className={cn('size-1.5 rounded-full', TONE_DOT[o.tone])} /> : o.icon ? <o.icon className="size-3.5" /> : null}
                      <span className="flex-1">{o.label}</span>
                      <span className="text-[12px] tabular-nums text-muted-foreground">{count}</span>
                    </DropdownMenuCheckboxItem>
                  );
                })}
                {selected.size ? (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onSelect={() => column.setFilterValue(undefined)} className="justify-center text-xs">
                      Temizle
                    </DropdownMenuItem>
                  </>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          );
        })}

        {/* Telefonda sayaç ve sütun düğmesi gizli; boş grup aramanın yanında boşluk bırakmasın */}
        <div className={cn('ml-auto flex items-center gap-2', !extra && 'hidden sm:flex')}>
          {total !== undefined ? <span className="hidden text-[13px] text-muted-foreground tabular-nums sm:inline">{total.toLocaleString('tr-TR')} kayıt</span> : null}
          {extra}
          {columnToggle ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon-sm" className="hidden md:inline-flex md:size-9" aria-label="Sütunlar">
                  <Columns3 className="size-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-44">
                <DropdownMenuLabel className="text-[12px] text-muted-foreground">Sütunlar</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {table
                  .getAllLeafColumns()
                  .filter((c) => c.getCanHide())
                  .map((c) => (
                    <DropdownMenuCheckboxItem
                      key={c.id}
                      checked={c.getIsVisible()}
                      onCheckedChange={(v) => c.toggleVisibility(Boolean(v))}
                      onSelect={(e) => e.preventDefault()}
                    >
                      {c.columnDef.meta?.label ?? (typeof c.columnDef.header === 'string' ? c.columnDef.header : c.id)}
                      {c.getIsVisible() ? <Check className="ml-auto size-3 text-primary" /> : null}
                    </DropdownMenuCheckboxItem>
                  ))}
                {onResetWidths ? (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onSelect={onResetWidths}>Genişlikleri sıfırla</DropdownMenuItem>
                  </>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
        </div>
      </div>

      {chips.length ? (
        // Telefonda her çipin dokunma alanı 44px, görünen kutu 28px
        <ul aria-label="Uygulanan filtreler" className="flex flex-wrap items-center gap-x-2 md:mt-2 md:gap-y-2">
          {chips.map((chip) => (
            <li key={`${chip.columnId}:${chip.value}`}>
              <button
                type="button"
                aria-label={`${chip.text} filtresini kaldır`}
                className="group/chip flex h-11 items-center outline-none md:h-7"
                onClick={(e) => {
                  // Çip kaldırılınca odak sayfanın başına düşmesin: komşu çipe, yoksa filtre düğmesine
                  const li = e.currentTarget.closest('li');
                  const neighbor = (li?.nextElementSibling ?? li?.previousElementSibling)?.querySelector('button');
                  const filterButton = e.currentTarget.closest('[data-slot=table-toolbar]')?.querySelector<HTMLElement>('[data-filter]');
                  (neighbor ?? filterButton)?.focus();
                  table.getColumn(chip.columnId)?.setFilterValue(chip.rest.length ? chip.rest : undefined);
                }}
              >
                <span className="flex h-7 items-center gap-1.5 rounded-md border border-border bg-muted pr-1.5 pl-2.5 text-[13px] whitespace-nowrap group-hover/chip:bg-accent group-focus-visible/chip:ring-2 group-focus-visible/chip:ring-ring">
                  {chip.text}
                  <X className="size-3.5 text-muted-foreground" aria-hidden />
                </span>
              </button>
            </li>
          ))}
          {chips.length > 1 ? (
            <li>
              <button
                type="button"
                className="link flex h-11 items-center rounded-sm px-1 text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-ring md:h-7"
                onClick={() => table.resetColumnFilters(true)}
              >
                Tümünü temizle
              </button>
            </li>
          ) : null}
        </ul>
      ) : null}
    </div>
  );
}
