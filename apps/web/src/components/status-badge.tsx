import { cn } from '@/lib/utils';
import { getStatusInfo, type StatusKind, type StatusTone } from '@/lib/status';

// iPadOS "tinted" kapsül: tint %15 zemin + koyultulmuş tint metin (--ink-*: AA kontrast).
const TONE_CLASSES: Record<StatusTone, { badge: string; dot: string }> = {
  neutral: { badge: 'bg-fill text-foreground/80 border-transparent', dot: 'bg-foreground/45' },
  muted: { badge: 'bg-fill text-muted-foreground border-transparent', dot: 'bg-muted-foreground/60' },
  info: { badge: 'bg-info/15 text-(--ink-info) border-transparent', dot: 'bg-info' },
  success: { badge: 'bg-success/15 text-(--ink-success) border-transparent', dot: 'bg-success' },
  warning: { badge: 'bg-warning/18 text-(--ink-warning) border-transparent', dot: 'bg-warning' },
  danger: { badge: 'bg-destructive/12 text-(--ink-danger) border-transparent', dot: 'bg-destructive' },
  primary: { badge: 'bg-primary/15 text-(--ink-primary) border-transparent', dot: 'bg-primary' },
};

/** `emphasis="subtle"` metin/nokta rengini korur ama dolguyu kaldırır (bkz. work_order özel durumu aşağıda). */
const TONE_TEXT: Record<StatusTone, string> = {
  neutral: 'text-foreground/80',
  muted: 'text-muted-foreground',
  info: 'text-(--ink-info)',
  success: 'text-(--ink-success)',
  warning: 'text-(--ink-warning)',
  danger: 'text-(--ink-danger)',
  primary: 'text-(--ink-primary)',
};

/**
 * Durum rozeti: sözlükten TR etiket + ton. iPadOS tinted kapsül (tint %15 zemin + tint metin) + nokta, 24px yükseklik.
 * `kind` verilirse enuma özel etiket kullanılır; `label` ile ezilebilir.
 */
export function StatusBadge({
  status,
  kind,
  label,
  tone,
  size = 'sm',
  dot = true,
  className,
}: {
  status: string | null | undefined;
  kind?: StatusKind;
  label?: string;
  tone?: StatusTone;
  size?: 'sm' | 'md';
  dot?: boolean;
  className?: string;
}) {
  // Kök neden (Tur 5 P1): `label` zaten çağıran tarafından geçilmişken burada koşulsuz
  // `getStatusInfo(status, kind)` çağrılıyordu — sözlükte karşılığı olmayan durumlar (ör.
  // product_kind: raw_material/packaging, location usage: internal) için render başına konsol
  // uyarısı basılıyordu, etiket zaten override edildiği için görsel çıktı değişmiyordu ama
  // /depo/stok'ta 26, /depo/lotlar'da 74 uyarı birikiyordu. `label` verilmişse sözlük hiç aranmaz.
  const info = label != null ? { label, tone: tone ?? ('neutral' as StatusTone) } : getStatusInfo(status, kind);
  const resolvedTone = tone ?? info.tone;
  const t = TONE_CLASSES[resolvedTone];
  // `work_order` özel durumu: in_progress (primary) ve finished (success) globals.css'te aynı yeşil
  // aileden (hue 152) olduğundan dolgulu haldeyken göz için neredeyse ayırt edilemez — 8 satırlık bir
  // listede "hangisi hâlâ çalışıyor" sorusu renkle cevaplanamıyordu (Tur 2 bulgusu). Devam eden süreç
  // dolgulu + nabız atan noktayla vurgulanır; tamamlanmış süreç dolgusuz (yalnızca metin + nokta) kalır
  // — aynı listede iki durum artık asla aynı arka plan rengini paylaşmaz.
  //
  // `delivery` kind'ında ARTIK subtle YOK (Tur 5 P2 düzeltmesi): "shipped" dolgusuz basılıyordu çünkü
  // "Teslim edildi"den ayırt etme gerekçesiyle eklenmişti (Tur 4 P1), ama /depo/sevkiyat listesinde bu
  // ayrım hiç gerçekleşmiyor — 27 satırın 26'sı "shipped", tek bir "delivered" satırı yok; sonuç modül
  // içinde iki farklı rozet anatomisi (Mal Kabul/Transfer/Sayım dolgulu, Sevkiyat dolgusuz) ve saf
  // tutarsızlık. Ayrım artık dolgu/dolgusuz yerine tondan kurulur: shipped=primary, delivered=success
  // (lib/status.ts) — ikisi de dolgulu pil, ama farklı renk.
  const SUBTLE_STATUS: Partial<Record<string, Set<string>>> = { work_order: new Set(['finished']) };
  const subtle = Boolean(kind && SUBTLE_STATUS[kind]?.has(status ?? ''));
  const pulseDot = kind === 'work_order' && status === 'in_progress';
  return (
    <span
      data-status={status ?? ''}
      // `data-tone` ve `ios-pill` yalnızca iOS 3 teması yüklüyken görsel etki yapar.
      data-tone={subtle ? undefined : resolvedTone}
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full border font-medium whitespace-nowrap',
        size === 'sm' ? 'h-6 px-2.5 text-[12px]' : 'h-7 px-3 text-[13px]',
        subtle ? cn('border-transparent bg-transparent', TONE_TEXT[resolvedTone]) : cn('ios-pill', t.badge),
        className,
      )}
    >
      {dot ? <span aria-hidden className={cn('size-1.5 rounded-full', t.dot, pulseDot && 'motion-safe:animate-pulse')} /> : null}
      {label ?? info.label}
    </span>
  );
}
