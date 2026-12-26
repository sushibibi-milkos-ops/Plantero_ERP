'use client';

import { useEffect, useReducer } from 'react';

/** Veri indikten sonra React'in onu işlemesine pay: ilki çoğu durumda yeter, ikincisi yavaş cihaz içindir */
const DELAYS_MS = [50, 300];

/**
 * Next 15.5'in içindeki React, aynı sayfada yalnızca adres parametresi değişince (`?period=7g`) gelen
 * veriyi bazen işlemez: istek 200 döner ama ekran, sayfada başka bir güncelleme olana kadar değişmez.
 * Bu bileşen her gezinme isteği bitince boş bir güncelleme yapıp bekleyen geçişi yeniden denetir.
 * Next yükseltilince kaldırılıp `home.spec.ts`'teki dönem testiyle denenmelidir.
 */
export function NavigationNudge() {
  const [, nudge] = useReducer((n: number) => n + 1, 0);

  useEffect(() => {
    if (typeof PerformanceObserver === 'undefined') return;
    const timers = new Set<number>();
    const observer = new PerformanceObserver((list) => {
      if (!list.getEntries().some((e) => e.name.includes('_rsc='))) return;
      for (const delay of DELAYS_MS) {
        const id = window.setTimeout(() => {
          timers.delete(id);
          nudge();
        }, delay);
        timers.add(id);
      }
    });
    observer.observe({ type: 'resource' });
    return () => {
      observer.disconnect();
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  return null;
}
