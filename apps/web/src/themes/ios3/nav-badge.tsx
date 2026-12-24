import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

/** iOS 3 Ayarlar uygulaması gibi: modül başına parlak gradyanlı 30×30 yuvarlak-kare ikon rozeti. */
const TONES: Record<string, [string, string]> = {
  kokpit: ['#6fd98c', '#1f8f45'],
  onaylar: ['#ffa070', '#d4470f'],
  satis: ['#66adf5', '#1c5fc2'],
  uretim: ['#b4bfce', '#5f6b7d'],
  depo: ['#dea468', '#8a5524'],
  urunler: ['#5cc0cc', '#1a6e80'],
  'satin-alma': ['#bf96ec', '#6a3fb0'],
  finans: ['#4ab882', '#14603d'],
  ayarlar: ['#cdd0d5', '#6c7077'],
};

export function NavBadge({ groupId, icon: Icon, className }: { groupId: string; icon: LucideIcon; className?: string }) {
  const [a, b] = TONES[groupId] ?? TONES.ayarlar!;
  return (
    <span aria-hidden className={cn('ios-icon', className)} style={{ '--ic-a': a, '--ic-b': b } as React.CSSProperties}>
      <Icon className="size-[18px]" strokeWidth={2} />
    </span>
  );
}
