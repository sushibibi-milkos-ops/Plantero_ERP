'use client';

import { usePathname } from 'next/navigation';
import { LinkTabs } from '@/components/link-tabs';

export function ProjectNavTabs({ projectId, trailing }: { projectId: string; trailing?: React.ReactNode }) {
  const pathname = usePathname();
  // Etiketler breadcrumb (nav.ts SUBPATH_LABELS) ve sidebar (NAV) ile BİREBİR aynı olmalı — 'Board'
  // (İngilizce) ve küçük harfli 'Deneme reçeteleri' aynı ekranın iki farklı adı gibi duruyordu
  // (Tur 1 P1 arge-board-03).
  const tabs = [
    { href: `/arge/projeler/${projectId}/board`, label: 'Pano' },
    { href: `/arge/projeler/${projectId}/receteler`, label: 'Deneme Reçeteleri' },
  ];
  return <LinkTabs label="Proje sekmeleri" tabs={tabs.map((t) => ({ ...t, active: pathname === t.href }))} trailing={trailing} />;
}
