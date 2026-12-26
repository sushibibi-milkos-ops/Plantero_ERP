'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  clampSidebarWidth,
  SIDEBAR_COLLAPSE_BELOW,
  SIDEBAR_COLLAPSED_WIDTH,
  SIDEBAR_DEFAULT_WIDTH,
  SIDEBAR_MAX_WIDTH,
  SIDEBAR_MIN_WIDTH,
  sidebarCssWidth,
  sidebarMaxWidth,
} from './sidebar-cookie';

/** Ok tuşunun tek adımı */
const KEY_STEP = 16;
/** Tıklama titremesi sürükleme sayılmasın */
const DRAG_SLOP = 3;

type Options = {
  collapsed: boolean;
  setCollapsed: (v: boolean) => void;
  width: number;
  setWidth: (v: number) => void;
};

type Drag = { pointerId: number; startX: number; startWidth: number; collapsed: boolean; width: number; moved: boolean };

/**
 * Kenar çubuğunu sağ kenarından boyutlandırma. Sürerken genişlik React durumuna değil doğrudan
 * `--sidebar-w`'ya yazılır (her pikselde yeniden çizim olmasın); durum ve çerez bırakınca yazılır.
 */
export function useSidebarResize(options: Options) {
  const { collapsed, setCollapsed, width, setWidth } = options;
  const asideRef = useRef<HTMLElement>(null);
  const drag = useRef<Drag | null>(null);
  const latest = useRef(options);
  /** Sürerken eşik geçilince içerik hemen daralmış/açılmış görünür */
  const [preview, setPreview] = useState<boolean | null>(null);
  const [max, setMax] = useState(SIDEBAR_MAX_WIDTH);
  const shownCollapsed = preview ?? collapsed;

  const write = useCallback((nextCollapsed: boolean, nextWidth: number) => {
    asideRef.current?.style.setProperty('--sidebar-w', sidebarCssWidth(nextCollapsed, nextWidth));
  }, []);

  useLayoutEffect(() => {
    latest.current = options;
    // Sürerken yeniden çizim olursa React kayıtlı genişliği yazar: sürükleneni geri koy
    if (drag.current?.moved) write(drag.current.collapsed, drag.current.width);
  });

  const finish = useCallback(
    (commit: boolean) => {
      const current = drag.current;
      if (!current) return;
      drag.current = null;
      delete asideRef.current?.dataset.resizing;
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
      setPreview(null);

      const saved = latest.current;
      const apply = commit && current.moved;
      const nextCollapsed = apply ? current.collapsed : saved.collapsed;
      // Daraltarak bırakınca açık genişlik korunur, yeniden açınca geri gelir
      const nextWidth = apply && !current.collapsed ? current.width : saved.width;
      write(nextCollapsed, nextWidth);
      if (nextCollapsed !== saved.collapsed) saved.setCollapsed(nextCollapsed);
      if (nextWidth !== saved.width) saved.setWidth(nextWidth);
    },
    [write],
  );

  // Sürerken ⌘B ya da düğme kullanılırsa sürükleme bırakılır, onların dediği olur
  useEffect(() => {
    finish(false);
  }, [collapsed, finish]);

  useEffect(() => () => finish(false), [finish]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !drag.current) return;
      e.preventDefault();
      e.stopPropagation();
      finish(false);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [finish]);

  useEffect(() => {
    const update = () => setMax(sidebarMaxWidth(window.innerWidth));
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  const handleProps: React.ComponentProps<'div'> = {
    role: 'separator',
    tabIndex: 0,
    'aria-orientation': 'vertical',
    'aria-label': 'Kenar çubuğu genişliği',
    'aria-valuenow': shownCollapsed ? SIDEBAR_COLLAPSED_WIDTH : Math.min(width, max),
    'aria-valuemin': shownCollapsed ? SIDEBAR_COLLAPSED_WIDTH : SIDEBAR_MIN_WIDTH,
    'aria-valuemax': max,
    onPointerDown: (e) => {
      const aside = asideRef.current;
      if (!aside || e.button !== 0 || drag.current) return;
      // Metin seçimi başlamasın
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startWidth: aside.getBoundingClientRect().width,
        collapsed,
        width,
        moved: false,
      };
      // Genişlik geçişi kapalı: menü imleci birebir izler
      aside.dataset.resizing = '';
      document.body.style.userSelect = 'none';
      document.body.style.cursor = 'col-resize';
    },
    onPointerMove: (e) => {
      const current = drag.current;
      if (!current || e.pointerId !== current.pointerId) return;
      const delta = e.clientX - current.startX;
      if (!current.moved && Math.abs(delta) < DRAG_SLOP) return;
      const next = current.startWidth + delta;
      current.moved = true;
      current.collapsed = next < SIDEBAR_COLLAPSE_BELOW;
      if (!current.collapsed) current.width = clampSidebarWidth(next, sidebarMaxWidth(window.innerWidth));
      write(current.collapsed, current.width);
      setPreview(current.collapsed);
    },
    onPointerUp: () => finish(true),
    onPointerCancel: () => finish(false),
    onLostPointerCapture: () => finish(false),
    onDoubleClick: () => {
      if (collapsed) setCollapsed(false);
      if (width !== SIDEBAR_DEFAULT_WIDTH) setWidth(SIDEBAR_DEFAULT_WIDTH);
    },
    onKeyDown: (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      if (collapsed) {
        if (e.key === 'ArrowRight') setCollapsed(false);
        return;
      }
      const shown = Math.min(width, max);
      const next = clampSidebarWidth(shown + (e.key === 'ArrowRight' ? KEY_STEP : -KEY_STEP), max);
      if (next !== shown) setWidth(next);
    },
  };

  return {
    asideRef,
    collapsed: shownCollapsed,
    cssWidth: sidebarCssWidth(shownCollapsed, width),
    handleProps,
  };
}
