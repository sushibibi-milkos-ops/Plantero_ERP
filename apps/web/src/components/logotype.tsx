import Link from 'next/link';
import { cn } from '@/lib/utils';
import { PlanteroWordmark } from '@/components/brand/plantero-wordmark';

/**
 * Marka: gerçek Plantero kelime markası (kurumsal logo PDF'i). Açık temada marka yeşili (#3aa08a),
 * koyu temada beyaz — PDF'teki iki varyant tek bileşenden (`currentColor`). Yazılımın adı Plantero ERP'dir;
 * ürün adı sekme başlığı ve giriş ekranında metin olarak görünür, logo ise şirketin.
 * `compact` yalnızca "P" işaretini gösterir (daraltılmış kenar çubuğu).
 */
export function Logotype({
  size = 'md',
  compact = false,
  href,
  className,
}: {
  size?: 'sm' | 'md' | 'lg';
  compact?: boolean;
  href?: string;
  className?: string;
}) {
  const h = { sm: 'h-5', md: 'h-6', lg: 'h-9' }[size];
  const mark = { sm: 'size-7 text-[15px]', md: 'size-8 text-base', lg: 'size-11 text-2xl' }[size];
  const content = compact ? (
    <span
      className={cn(mark, 'grid shrink-0 place-items-center rounded-[26%] bg-[#3aa08a] font-black leading-none text-white shadow-[inset_0_-1px_0_rgb(0_0_0/0.18)]', className)}
      aria-hidden
    >
      P
    </span>
  ) : (
    <PlanteroWordmark className={cn(h, 'w-auto shrink-0 select-none text-[#3aa08a] dark:text-white', className)} />
  );
  if (href) {
    return (
      <Link href={href} className="inline-flex items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring/50" aria-label={`${PRODUCT_NAME} ana sayfa`}>
        {content}
      </Link>
    );
  }
  return content;
}

/** Yazılımın ürün adı. Logo "plantero" yazdığı için logonun hemen yanında kullanılmaz. */
export const PRODUCT_NAME = 'Plantero ERP';
