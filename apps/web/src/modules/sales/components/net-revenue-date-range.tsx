'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CalendarRange } from 'lucide-react';
import { DateInput } from '@/components/form/date-field';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';

/**
 * Özel tarih aralığı filtresi: native `<input type="date">` tarayıcı/OS yereline göre yer tutucu
 * çiziyordu (çoğu tarayıcıda mm/dd/yyyy) — sayfadaki etiket "gg.aa.yyyy" derken görünen alan
 * "mm/dd/yyyy" gösteriyordu, aynı ekranda iki format çelişiyordu (Tur 3 bulgusu). Paylaşılan
 * `DateInput` (sipariş formundaki tarih alanıyla birebir aynı bileşen) her tarayıcıda her zaman
 * gg.aa.yyyy metni gösterir; native GET formuna bağlanamadığı için (yazılabilir metin alanı, ISO
 * değeri yalnızca commit'te üretir) gönderim istemci yönlendirmesiyle yapılır.
 *
 * Tur 5 P1 bulgusu: varsayılan görünümde (period≠'custom') iki boş tarih alanı + kalıcı devre dışı
 * "Uygula" düğmesi filtre çubuğunun 7 kontrolünden 3'ünü "ölü piksel" yapıyordu. Artık ikisi (alanlar
 * + düğme) tek bir "Özel aralık" popover tetikleyicisinin ARKASINA alınır — preset çipleriyle aynı
 * anatomi (h-8) — varsayılan çubukta yalnızca canlı kontroller kalır.
 */
export function NetRevenueDateRange({ basePath, scroll, from, to, active, onApply }: {
  basePath: string; scroll: boolean; from: string; to: string; active: boolean; onApply: () => void;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [fromIso, setFromIso] = useState<string | null>(active ? from : null);
  const [toIso, setToIso] = useState<string | null>(active ? to : null);

  const reversed = Boolean(fromIso && toIso && fromIso > toIso);

  function apply() {
    if (!fromIso || !toIso || reversed) return;
    onApply();
    router.push(`${basePath}?period=custom&from=${fromIso}&to=${toIso}`, { scroll });
    setOpen(false);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          // Tur 10 P1 satis-net-ciro-03: preset çipleriyle (net-ciro/page.tsx) aynı 44px mobil düzeltmesi.
          className={cn(
            'inline-flex h-11 items-center gap-1.5 rounded-md px-3 text-[13px] font-medium md:h-8',
            active ? 'selected-halo bg-primary text-primary-foreground' : 'border border-border/70 bg-background hover:bg-accent',
          )}
        >
          <CalendarRange className="size-3.5" />
          {active ? `${formatDate(from)} – ${formatDate(to)}` : 'Özel aralık'}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-auto p-3">
        {/* Telefonda alt alta: iki alan yan yana sığmıyor, yılın son hanesi kesiliyordu */}
        <div className="flex flex-col gap-1.5 md:flex-row md:items-end">
          <div className="flex w-full flex-col gap-0.5 md:w-40">
            <label className="text-[11px] text-muted-foreground">Başlangıç</label>
            <DateInput value={fromIso} onChange={setFromIso} toDate={toIso ? new Date(toIso) : undefined} />
          </div>
          <span className="hidden shrink-0 self-end pb-2 text-xs text-muted-foreground md:block">–</span>
          <div className="flex w-full flex-col gap-0.5 md:w-40">
            <label className="text-[11px] text-muted-foreground">Bitiş</label>
            <DateInput value={toIso} onChange={setToIso} fromDate={fromIso ? new Date(fromIso) : undefined} />
          </div>
        </div>
        {reversed ? <p role="alert" className="mt-2 text-xs text-(--ink-danger)">Bitiş, başlangıçtan önce olamaz</p> : null}
        <Button type="button" size="sm" onClick={apply} disabled={!fromIso || !toIso || reversed} className="mt-2 h-11 w-full md:h-8">
          Uygula
        </Button>
      </PopoverContent>
    </Popover>
  );
}
