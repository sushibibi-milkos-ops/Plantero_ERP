/** DataTable sütun genişliklerinin saf kuralları: sınırlama, kayıt anahtarı, kaydın okunması */

export const COLUMN_MIN_WIDTH = 64;
export const COLUMN_MAX_WIDTH = 640;
export const COLUMN_DEFAULT_WIDTH = 150;

/** Kayıttaki sayı için akla yatkınlık sınırı: ölçülen genişlikler 64–640 dışında da olabilir */
const STORED_MIN = 16;
const STORED_MAX = 4000;

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

export type ColumnWidths = Record<string, number>;

export type ColumnLayout = {
  widths: ColumnWidths;
  /** İlk çekişten önce ölçülen genişlikler: çift tıklama sütunu buna döndürür */
  base: ColumnWidths;
};

/** Ölçülen genişlik sınır dışındaysa sütun ilk harekette zıplamasın: sınır başlangıcı da içerir */
export function clampDragWidth(start: number, delta: number): number {
  return Math.min(Math.max(start + delta, Math.min(COLUMN_MIN_WIDTH, start)), Math.max(COLUMN_MAX_WIDTH, start));
}

/** Ölçüsü olmayan (sonradan açılan) sütun */
export function defaultColumnWidth(metaWidth: number | string | undefined): number {
  return typeof metaWidth === 'number' ? metaWidth : COLUMN_DEFAULT_WIDTH;
}

/** Detay sayfaları aynı listeyi gösterir: uuid parçaları tek işarete iner */
export function columnWidthsKey(pathname: string, columnIds: string[]): string {
  return `plantero:column-widths:${pathname.replace(UUID, ':id')}:${columnIds.join(',')}`;
}

function pickWidths(value: unknown, columnIds: string[]): ColumnWidths {
  const picked: ColumnWidths = {};
  if (!value || typeof value !== 'object') return picked;
  for (const id of columnIds) {
    const width = (value as Record<string, unknown>)[id];
    if (typeof width === 'number' && width >= STORED_MIN && width <= STORED_MAX) picked[id] = width;
  }
  return picked;
}

/** Bozuk kayıt ve artık olmayan sütun yok sayılır */
export function parseColumnLayout(raw: string | null, columnIds: string[]): ColumnLayout | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as { widths?: unknown; base?: unknown } | null;
    const widths = pickWidths(value?.widths, columnIds);
    if (!Object.keys(widths).length) return null;
    return { widths, base: pickWidths(value?.base, columnIds) };
  } catch {
    return null;
  }
}
