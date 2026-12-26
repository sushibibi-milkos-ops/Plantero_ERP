'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { ColumnSizingState } from '@tanstack/react-table';
import { clampDragWidth, columnWidthsKey, parseColumnLayout, type ColumnWidths } from './column-widths';

/** Tıklama titremesi sürükleme sayılmasın */
const DRAG_SLOP = 3;

type Drag = { startWidth: number; width: number; total: number; measured: ColumnWidths };

function readRecord(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeRecord(key: string, value: string | null): void {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Kota dolu ya da depolama kapalı: genişlik yalnızca bu sayfada geçerli kalır
  }
}

/**
 * Sütun genişliği. Durum boşken tablo auto yerleşimde kalır; ilk çekişte görünür başlıklar ölçülüp
 * sabitlenir. Sürerken genişlik doğrudan `<col>`'a yazılır (her pikselde satırlar yeniden çizilmesin),
 * durum ve kayıt bırakınca güncellenir.
 */
export function useColumnResize(columnIds: string[]) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [sizing, setSizing] = useState<ColumnSizingState>({});
  const [resizing, setResizing] = useState<string | null>(null);
  const base = useRef<ColumnWidths>({});
  const latest = useRef(sizing);
  const cancelDrag = useRef<(() => void) | null>(null);
  const idsKey = columnIds.join(',');

  useLayoutEffect(() => {
    latest.current = sizing;
  });

  // Kayıt yalnızca tarayıcıda okunur: sunucu çıktısıyla uyuşmazlık olmasın
  useLayoutEffect(() => {
    const ids = idsKey.split(',');
    const stored = parseColumnLayout(readRecord(columnWidthsKey(window.location.pathname, ids)), ids);
    base.current = stored?.base ?? {};
    // Kayıt yoksa aynı nesne döner: boşuna yeniden çizim olmasın
    setSizing((prev) => stored?.widths ?? (Object.keys(prev).length ? {} : prev));
  }, [idsKey]);

  useEffect(() => () => cancelDrag.current?.(), []);

  const save = (widths: ColumnWidths | null) => {
    writeRecord(
      columnWidthsKey(window.location.pathname, idsKey.split(',')),
      widths ? JSON.stringify({ widths, base: base.current }) : null,
    );
  };

  const reset = () => {
    base.current = {};
    setSizing({});
    save(null);
  };

  /** Çift tıklama: sütun ilk çekişten önceki genişliğine döner; hiçbiri farklı kalmazsa auto yerleşime */
  const restoreColumn = (columnId: string) => {
    if (!Object.keys(latest.current).length) return;
    const next = { ...latest.current };
    const original = base.current[columnId];
    if (original === undefined) delete next[columnId];
    else next[columnId] = original;
    if (Object.entries(next).every(([id, width]) => base.current[id] === width)) {
      reset();
      return;
    }
    setSizing(next);
    save(next);
  };

  const startDrag = (event: React.PointerEvent, columnId: string) => {
    const root = containerRef.current;
    if (!root || event.pointerType !== 'mouse' || event.button !== 0) return;
    // Metin seçimi başlamasın
    event.preventDefault();
    cancelDrag.current?.();

    const startX = event.clientX;
    const previous = latest.current;
    const previousBase = base.current;
    let drag: Drag | null = null;

    // Öğeler her seferinde yeniden aranır: sanal listede tablo yeniden kurulabiliyor
    const write = (current: Drag, width: number) => {
      const col = Array.from(root.querySelectorAll<HTMLTableColElement>('col[data-column-id]')).find(
        (el) => el.dataset.columnId === columnId,
      );
      if (col) col.style.width = `${width}px`;
      const table = root.querySelector('table');
      if (table) table.style.width = `${current.total - current.startWidth + width}px`;
    };

    const begin = (): Drag | null => {
      const measured: ColumnWidths = {};
      for (const th of root.querySelectorAll<HTMLElement>('th[data-column-id]')) {
        const id = th.dataset.columnId!;
        // Sabitlenmiş genişlik yeniden ölçülmez (alt piksel farkı birikmesin); aşağı yuvarlama taşmayı önler
        measured[id] = previous[id] ?? Math.floor(th.getBoundingClientRect().width * 100) / 100;
      }
      const startWidth = measured[columnId];
      if (startWidth === undefined) return null;
      base.current = { ...measured, ...previousBase };
      flushSync(() => {
        setSizing({ ...previous, ...measured });
        setResizing(columnId);
      });
      document.documentElement.dataset.columnResizing = '';
      const total = Object.values(measured).reduce((sum, width) => sum + width, 0);
      return { startWidth, width: startWidth, total, measured };
    };

    const finish = (commit: boolean) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('blur', onCancel);
      window.removeEventListener('keydown', onKey, true);
      cancelDrag.current = null;
      if (!drag) return;
      delete document.documentElement.dataset.columnResizing;
      setResizing(null);
      if (commit && drag.width !== drag.startWidth) {
        const next = { ...previous, ...drag.measured, [columnId]: drag.width };
        setSizing(next);
        save(next);
      } else {
        // Durum değişmediyse React DOM'a dokunmaz: sürerken yazılan genişlik elle geri alınır
        write(drag, drag.startWidth);
        base.current = previousBase;
        setSizing(previous);
      }
    };

    const onMove = (e: PointerEvent) => {
      const delta = e.clientX - startX;
      if (!drag) {
        if (Math.abs(delta) < DRAG_SLOP) return;
        drag = begin();
        if (!drag) return;
      }
      drag.width = clampDragWidth(drag.startWidth, delta);
      write(drag, drag.width);
    };

    const onUp = () => {
      // Bırakınca doğan tıklama başlıktaki sıralamayı tetiklemesin
      if (drag) {
        const swallow = (e: MouseEvent) => e.stopPropagation();
        window.addEventListener('click', swallow, true);
        setTimeout(() => window.removeEventListener('click', swallow, true));
      }
      finish(true);
    };
    const onCancel = () => finish(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !drag) return;
      // Esc yalnızca sürüklemeyi geri alır, açık pencereyi kapatmaz
      e.preventDefault();
      e.stopPropagation();
      finish(false);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    window.addEventListener('blur', onCancel);
    window.addEventListener('keydown', onKey, true);
    cancelDrag.current = onCancel;
  };

  return {
    containerRef,
    sizing,
    setSizing,
    /** Sürüklenmekte olan sütun */
    resizing,
    /** Kullanıcının genişlik ayarı var: sabit yerleşim */
    fixed: Object.keys(sizing).length > 0,
    startDrag,
    restoreColumn,
    reset,
  };
}
