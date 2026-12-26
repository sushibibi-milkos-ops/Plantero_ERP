'use client';

import { useEffect, useState } from 'react';
import { matchNav, type NavGroup } from '@/lib/nav';

/** Kenar çubuğunun açık/kapalı ve seçili öğe mantığı; `navCurrent`'ı mobil menü de kullanır */

const OPEN_GROUPS_KEY = 'plantero_nav_open';

/** Saklanan değer elle bozulmuş ya da eski olabilir: dizi değilse yok say, yalnızca metinleri al */
export function parseOpenGroups(raw: string | null): string[] | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value.filter((x): x is string => typeof x === 'string') : null;
  } catch {
    return null;
  }
}

/**
 * `page` yalnızca bağlantının kendi sayfası (ve alt yolları) içindir. Seçili görünen ama bulunulan
 * sayfayı göstermeyen satır (ör. /depo/stok'ta "Çıkış Fişleri") `true` alır.
 */
export function navCurrent(pathname: string, href: string, selected: boolean): 'page' | 'true' | undefined {
  if (matchNav(pathname)?.item.href === href) return 'page';
  return selected ? 'true' : undefined;
}

export function useNavGroups(nav: NavGroup[], pathname: string) {
  const activeGroupId = matchNav(pathname)?.group.id;
  const [open, setOpen] = useState<string[] | null>(null);
  // Etkin başlık açık gelir; okla kapatılırsa yalnızca o sayfada kapalı kalır, gezinince yine açılır
  const [closedOn, setClosedOn] = useState<string | null>(null);

  // Kayıtlı açık başlıklar boyandıktan sonra açılır: ilk yüklemede liste animasyonu oynamaz
  const [animate, setAnimate] = useState(false);

  useEffect(() => {
    try {
      setOpen(parseOpenGroups(localStorage.getItem(OPEN_GROUPS_KEY)));
    } catch {
      /* depolama kapalı olabilir */
    }
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => setAnimate(true));
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    setClosedOn(null);
  }, [pathname]);

  const isOpen = (id: string) => (id === activeGroupId ? closedOn !== pathname : (open?.includes(id) ?? false));

  const toggle = (id: string) => {
    const opened = isOpen(id);
    const base = open ?? nav.filter((g) => isOpen(g.id)).map((g) => g.id);
    const rest = base.filter((x) => x !== id);
    const next = opened ? rest : [...rest, id];
    if (id === activeGroupId) setClosedOn(opened ? pathname : null);
    setOpen(next);
    try {
      localStorage.setItem(OPEN_GROUPS_KEY, JSON.stringify(next));
    } catch {
      /* depolama kapalı olabilir */
    }
  };

  return { activeGroupId, isOpen, toggle, animate };
}
