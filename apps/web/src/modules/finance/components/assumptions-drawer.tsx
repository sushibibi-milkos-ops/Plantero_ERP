'use client';

import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Settings2, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetTrigger } from '@/components/ui/sheet';
import { SectionCard, SECTION_TABLE_CLASS } from '@/components/section-card';
import { updateAssumptionAction } from '../cashflow-actions';
import type { AssumptionRow, ChannelAssumptionRow } from '../cashflow-queries';
import { formatMoney, formatPct } from '@/lib/format';
import { cn } from '@/lib/utils';
import { formatInputNumber, parseAssumptionInput } from '../format';

const PCT_KEYS = new Set(['weighted_margin_pct', 'net_vat_pct', 'corporate_tax_rate', 'monthly_growth_pct', 'fixed_cost_increase_pct']);
const MONEY_KEYS = new Set(['cash_buffer']);

function AssumptionField({ row }: { row: AssumptionRow }) {
  const router = useRouter();
  const shown = formatInputNumber(row.value);
  const [value, setValue] = useState(shown);
  const [pending, startTransition] = useTransition();
  const isPct = PCT_KEYS.has(row.key);

  // Sunucu değeri yuvarlayabilir: alan kayıtlı değere döner, dokunulmamış alan yeniden kaydetmez
  useEffect(() => setValue(shown), [shown]);

  return (
    <div className="space-y-1.5">
      <Label htmlFor={row.key} className="text-[13px] font-medium">{row.label}</Label>
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Input
            id={row.key}
            value={value}
            disabled={pending}
            onChange={(e) => setValue(e.target.value)}
            onBlur={() => {
              if (value === shown || value.trim() === '') {
                setValue(shown);
                return;
              }
              const parsed = parseAssumptionInput(value, MONEY_KEYS.has(row.key) ? 'money' : 'rate');
              if (parsed === null) {
                toast.error('Geçersiz sayı');
                setValue(shown);
                return;
              }
              startTransition(async () => {
                const res = await updateAssumptionAction({ key: row.key, value: parsed });
                if (res.ok) {
                  // "2,50" gibi yazılan metin gösterim biçimine çekilir; kayıtlı değer aynı kalsa da
                  setValue(formatInputNumber(parsed));
                  toast.success(`${row.label} güncellendi`);
                  router.refresh();
                } else {
                  toast.error(res.error);
                  setValue(shown);
                }
              });
            }}
            className="num pr-8"
          />
          {isPct ? <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-muted-foreground">%</span> : null}
        </div>
        {pending ? <Loader2 className="size-4 shrink-0 animate-spin text-muted-foreground" /> : null}
      </div>
      {row.description ? <p className="text-xs text-muted-foreground">{row.description}</p> : null}
    </div>
  );
}

export function AssumptionsDrawer({ assumptions, channels }: { assumptions: AssumptionRow[]; channels: ChannelAssumptionRow[] }) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm" className="h-11 md:h-8">
          <Settings2 className="size-3.5" />
          Varsayımlar
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-full gap-0 overflow-y-auto p-0 sm:max-w-md">
        <SheetHeader className="border-b border-border px-5 py-4">
          <SheetTitle>Nakit akışı varsayımları</SheetTitle>
          <SheetDescription>Değişiklik anında tüm projeksiyona yansır (36 ay).</SheetDescription>
        </SheetHeader>
        <div className="space-y-5 px-5 py-5">
          {assumptions.map((a) => <AssumptionField key={a.key} row={a} />)}

          {/* shrink-0: kaydırılan flex panelde kart ezilip kırpılmasın */}
          <SectionCard title="Kanal tablosu" className="shrink-0">
            <div className="overflow-x-auto">
              <table className={cn('w-full text-[13px]', SECTION_TABLE_CLASS)}>
                <thead>
                  <tr className="border-b border-border text-left text-muted-foreground">
                    <th className="py-2 font-medium">Kanal</th>
                    <th className="py-2 text-right font-medium">Ciro</th>
                    <th className="py-2 text-right font-medium">Marj</th>
                    <th className="py-2 text-right font-medium">Vade</th>
                  </tr>
                </thead>
                <tbody>
                  {channels.map((c) => (
                    <tr key={c.channelId} className="border-b border-border last:border-0">
                      <td className="py-2 break-words">{c.name}</td>
                      <td className="num py-2 text-right whitespace-nowrap">{formatMoney(c.monthlyRevenue, 'TRY', { digits: 0 })}</td>
                      <td className="num py-2 text-right whitespace-nowrap">{formatPct(c.contributionMarginPct, 0)}</td>
                      <td className="num py-2 text-right whitespace-nowrap">{c.collectionLagMonths} ay</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="border-t border-border px-4 py-2.5 text-xs text-muted-foreground">Kanal tablosu şu an salt-okunur — kanal cirosunu değiştirmek için nakit akışı tablosundaki ilgili ay hücresini (kesikli alt çizgili) düzenleyin.</p>
          </SectionCard>
        </div>
      </SheetContent>
    </Sheet>
  );
}
