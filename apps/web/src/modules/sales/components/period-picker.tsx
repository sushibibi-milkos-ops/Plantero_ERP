'use client';

import { useLayoutEffect, useRef } from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { PERIOD_LABELS, type PeriodKey } from '../period';
import { NetRevenueDateRange } from './net-revenue-date-range';

const PRESETS: PeriodKey[] = ['bugun', '7g', '30g', 'ay'];

/** Dönem seçici (Net Ciro ve Ana Sayfa): dönem adreste tutulur */
export function PeriodPicker({ basePath, period, from, to, scroll = true }: {
  basePath: string; period: PeriodKey; from: string; to: string;
  /** `false`: seçim sayfanın başına kaydırmaz (seçici sayfanın altındaysa) */
  scroll?: boolean;
}) {
  // Next 15.5 adres parametresi değişiminde `scroll={false}`'ı düşürüp sayfayı başa atıyor: konum geri yüklenir
  const keepY = useRef<number | null>(null);
  const remember = () => {
    if (!scroll) keepY.current = window.scrollY;
  };
  useLayoutEffect(() => {
    const y = keepY.current;
    if (y === null) return;
    keepY.current = null;
    // Next kendi kaydırmasını bu efektten sonra, aynı karede yapar
    requestAnimationFrame(() => window.scrollTo(0, y));
  });

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {PRESETS.map((key) => (
        <Link
          key={key}
          href={`${basePath}?period=${key}`}
          scroll={scroll}
          onClick={remember}
          data-pressable
          aria-current={period === key ? 'true' : undefined}
          className={cn(
            'inline-flex h-11 items-center rounded-md px-3 text-[13px] font-medium md:h-8',
            period === key ? 'selected-halo bg-primary text-primary-foreground' : 'border border-border/70 bg-background hover:bg-accent',
          )}
        >
          {PERIOD_LABELS[key]}
        </Link>
      ))}
      <NetRevenueDateRange basePath={basePath} scroll={scroll} from={from} to={to} active={period === 'custom'} onApply={remember} />
    </div>
  );
}
