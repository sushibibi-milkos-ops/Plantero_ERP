// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ColumnFiltersState } from '@tanstack/react-table';
import { DataTable } from '../data-table';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(cleanup);

type Row = { id: string; status: string };

const rows: Row[] = [
  { id: '1', status: 'draft' },
  { id: '2', status: 'confirmed' },
  { id: '3', status: 'invoiced' },
];

const view = (initialColumnFilters: ColumnFiltersState) =>
  render(
    <DataTable
      columns={[{ id: 'status', accessorFn: (r: Row) => r.status, header: 'Durum' }]}
      data={rows}
      getRowId={(r) => r.id}
      initialColumnFilters={initialColumnFilters}
      filters={[{
        columnId: 'status',
        title: 'Durum',
        options: [
          { value: 'draft', label: 'Taslak' },
          { value: 'confirmed', label: 'Sipariş onaylı' },
        ],
      }]}
    />,
  );

const chip = (text: string) => screen.queryByRole('button', { name: `${text} filtresini kaldır` });
const clearAll = () => screen.queryByRole('button', { name: 'Tümünü temizle' });
const shownIds = () => Array.from(document.querySelectorAll('tbody tr[data-row-id]')).map((el) => el.getAttribute('data-row-id'));

describe('uygulanan filtre çipleri', () => {
  it('seçili her değer için bir çip gösterir', () => {
    view([{ id: 'status', value: ['draft', 'confirmed'] }]);
    expect(chip('Durum: Taslak')).not.toBeNull();
    expect(chip('Durum: Sipariş onaylı')).not.toBeNull();
    expect(clearAll()).not.toBeNull();
    expect(shownIds()).toEqual(['1', '2']);
  });

  it('bir çipi kaldırınca diğerleri kalır ve odak onlara geçer', () => {
    view([{ id: 'status', value: ['draft', 'confirmed'] }]);
    fireEvent.click(chip('Durum: Taslak')!);
    expect(chip('Durum: Taslak')).toBeNull();
    expect(document.activeElement).toBe(chip('Durum: Sipariş onaylı'));
    expect(clearAll()).toBeNull();
    expect(shownIds()).toEqual(['2']);
  });

  it('son çip kaldırılınca odak filtre düğmesine geçer', () => {
    view([{ id: 'status', value: ['draft'] }]);
    fireEvent.click(chip('Durum: Taslak')!);
    expect(document.activeElement?.getAttribute('data-filter')).toBe('status');
  });

  it('"Tümünü temizle" adresten gelen ön filtreyi de kaldırır', () => {
    view([{ id: 'status', value: ['draft', 'confirmed'] }]);
    fireEvent.click(clearAll()!);
    expect(screen.queryByRole('list', { name: 'Uygulanan filtreler' })).toBeNull();
    expect(shownIds()).toEqual(['1', '2', '3']);
  });

  it('seçeneği olmayan değeri ham haliyle gösterir', () => {
    view([{ id: 'status', value: ['invoiced'] }]);
    expect(chip('Durum: invoiced')).not.toBeNull();
    expect(shownIds()).toEqual(['3']);
  });
});
