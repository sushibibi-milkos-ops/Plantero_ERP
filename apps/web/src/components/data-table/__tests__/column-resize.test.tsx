// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { columnWidthsKey } from '../column-widths';
import { DataTable } from '../data-table';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

type Row = { code: string; name: string };

const KEY = columnWidthsKey('/', ['code', 'name']);

const view = () =>
  render(
    <DataTable
      columns={[
        { accessorKey: 'code', header: 'Kod' },
        { accessorKey: 'name', header: 'Ad' },
      ]}
      data={[{ code: 'A1', name: 'Birinci' }] as Row[]}
    />,
  );

const table = () => document.querySelector('table')!;
const colWidths = () => Array.from(document.querySelectorAll<HTMLElement>('col[data-column-id]')).map((el) => el.style.width);
const handle = (id: string) => document.querySelector(`[data-column-resizer="${id}"]`)!;
const record = () => JSON.parse(window.localStorage.getItem(KEY) ?? 'null') as unknown;
const store = (value: unknown) => window.localStorage.setItem(KEY, JSON.stringify(value));

/** Fareyle `delta` px çeker; bırakmaz */
function drag(id: string, delta: number) {
  fireEvent.pointerDown(handle(id), { pointerType: 'mouse', button: 0, clientX: 500 });
  fireEvent.pointerMove(window, { clientX: 500 + delta });
}

beforeEach(() => {
  window.localStorage.clear();
  // jsdom yerleşim hesaplamaz: her başlık 200px ölçülür
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ width: 200 } as DOMRect);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('sütun genişliği', () => {
  it('ayar yokken tabloya genişlik ve dolgu eklenmez', () => {
    view();
    expect(table().getAttribute('style')).toBeNull();
    expect(document.querySelector('colgroup')).toBeNull();
    expect(document.querySelectorAll('thead th')).toHaveLength(2);
  });

  it('çekip bırakınca yalnızca çekilen sütun değişir ve kaydedilir', () => {
    view();
    drag('code', 50);
    fireEvent.pointerUp(window);
    expect(colWidths()).toEqual(['250px', '200px']);
    expect(table().style.tableLayout).toBe('fixed');
    expect(table().style.width).toBe('450px');
    expect(record()).toEqual({ widths: { code: 250, name: 200 }, base: { code: 200, name: 200 } });
  });

  it('titreme sürükleme sayılmaz', () => {
    view();
    drag('code', 2);
    fireEvent.pointerUp(window);
    expect(document.querySelector('colgroup')).toBeNull();
    expect(record()).toBeNull();
  });

  it('fare dışındaki işaretçi sürüklemez', () => {
    view();
    fireEvent.pointerDown(handle('code'), { pointerType: 'touch', button: 0, clientX: 500 });
    fireEvent.pointerMove(window, { clientX: 600 });
    expect(document.querySelector('colgroup')).toBeNull();
  });

  it('Esc sürüklemeyi geri alır', () => {
    view();
    drag('code', 50);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(document.querySelector('colgroup')).toBeNull();
    expect(table().style.tableLayout).toBe('');
    expect(record()).toBeNull();
  });

  it('pointercancel kayıtlı genişliğe döner', () => {
    store({ widths: { code: 300, name: 200 }, base: { code: 200, name: 200 } });
    view();
    drag('code', 50);
    expect(colWidths()).toEqual(['350px', '200px']);
    fireEvent.pointerCancel(window);
    expect(colWidths()).toEqual(['300px', '200px']);
    expect(table().style.width).toBe('500px');
  });

  it('çift tıklama sütunu eski genişliğine döndürür, fark kalmayınca auto yerleşime geçer', () => {
    store({ widths: { code: 300, name: 260 }, base: { code: 200, name: 200 } });
    view();
    fireEvent.doubleClick(handle('code'));
    expect(colWidths()).toEqual(['200px', '260px']);
    fireEvent.doubleClick(handle('name'));
    expect(document.querySelector('colgroup')).toBeNull();
    expect(record()).toBeNull();
  });

  it('bozuk kayıt tabloyu bozmaz', () => {
    window.localStorage.setItem(KEY, '{bozuk');
    view();
    expect(document.querySelector('colgroup')).toBeNull();
  });
});
