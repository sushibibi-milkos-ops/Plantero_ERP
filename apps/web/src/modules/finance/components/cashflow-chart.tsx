'use client';

import { AreaChart, Area, BarChart, Bar, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import { EmptyState } from '@/components/empty-state';
import { formatDate, formatMoney } from '@/lib/format';

// Aynı renk sözleşmesi: apps/web/src/modules/sales/components/net-revenue-chart.tsx (--chart-5 tek
// başına "toplam/nihai" seri için ayrılmıştır — burada kapanış nakdi).
//
// dataviz kuralı "tek eksen — asla çift y ekseni": kapanış nakdi (milyonlarca TL, tekdüze artan) ile
// aylık net nakit akışı (on binlerce TL, pozitif/negatif) ONLARCA KAT farklı büyüklükte — AYNI
// grafikte aynı ölçekte gösterilince net akış çubukları görünmez ölçüde küçülüyordu (ilk deneme, Tur
// 1 kendi bulgusu). Kural bu durumda "iki ölçüm farklı büyüklükte → iki ayrı grafik / small
// multiples" der (references/anti-patterns.md) — bu yüzden TEK bileşik grafik yerine aynı x eksenini
// paylaşan İKİ AYRI grafik (alan + çubuk) dikey istiflenir; hiçbiri ikinci bir y ekseni açmaz.
const CLOSING_COLOR = 'var(--chart-5)';
const NET_FLOW_POSITIVE = 'var(--success)';
const NET_FLOW_NEGATIVE = 'var(--destructive)';

/** `closingCash` null: banka bakiyesi bilinmiyor */
type Point = { period: string; closingCash: number | null; netCashflow: number };

const xTick = { fontSize: 11, fill: 'var(--muted-foreground)' };
const tickFmt = (v: string) => formatDate(`${v}-01`).slice(3);
const moneyTick = (v: number) => formatMoney(v, 'TRY', { digits: 0, compact: true });

/** 1/2/5×10ⁿ'e yuvarlanmış "nice" adım — eşit aralıklı eksen tick'leri için (kriter 6).
 * `forecast-panel.tsx` (aynı modül) da aynı işlevi kullanır — tek kaynak, farklı grafiklerde tekrar
 * uydurulmuş "nice tick" mantığı olmasın diye burada export edilir. */
export function niceStep(rawStep: number): number {
  if (!Number.isFinite(rawStep) || rawStep <= 0) return 1;
  const exp = Math.floor(Math.log10(rawStep));
  const base = rawStep / 10 ** exp;
  const niceBase = base <= 1 ? 1 : base <= 2 ? 2 : base <= 5 ? 5 : 10;
  return niceBase * 10 ** exp;
}

/** 5 eşit aralıklı, yuvarlak tick — 0'ı her zaman kapsar (ör. ₺0/₺700B/₺1,4Mn/₺2,1Mn/₺2,8Mn). */
export function niceTicks(values: number[], targetCount = 5): number[] {
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  if (max === min) return [0];
  const step = niceStep((max - min) / (targetCount - 1));
  const niceMin = Math.floor(min / step) * step;
  const niceMax = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = niceMin; v <= niceMax + step * 0.001; v += step) ticks.push(Math.round(v));
  return ticks;
}

function ClosingTooltip({ active, payload, label }: { active?: boolean; payload?: Array<{ value: number }>; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-border/70 bg-popover p-2.5 text-xs shadow-md">
      <div className="mb-1 font-medium">{label ? formatDate(`${label}-01`) : ''}</div>
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-1.5 text-muted-foreground"><span className="size-1.5 rounded-full" style={{ backgroundColor: CLOSING_COLOR }} />Dönem sonu nakit</span>
        <span className="num tabular-nums">{formatMoney(payload[0]!.value, 'TRY', { digits: 0 })}</span>
      </div>
    </div>
  );
}

function NetFlowTooltip({ active, payload, label }: { active?: boolean; payload?: Array<{ value: number }>; label?: string }) {
  if (!active || !payload?.length) return null;
  const v = payload[0]!.value;
  return (
    <div className="rounded-lg border border-border/70 bg-popover p-2.5 text-xs shadow-md">
      <div className="mb-1 font-medium">{label ? formatDate(`${label}-01`) : ''}</div>
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-1.5 text-muted-foreground"><span className="size-1.5 rounded-full" style={{ backgroundColor: v >= 0 ? NET_FLOW_POSITIVE : NET_FLOW_NEGATIVE }} />Net nakit akışı</span>
        <span className="num tabular-nums">{formatMoney(v, 'TRY', { digits: 0 })}</span>
      </div>
    </div>
  );
}

export function CashflowChart({ points }: { points: Point[] }) {
  const closingValues = points.flatMap((p) => (p.closingCash === null ? [] : [p.closingCash]));
  const closingTicks = niceTicks(closingValues);

  return (
    <div className="space-y-1">
      <div className="mb-1 text-xs font-medium text-muted-foreground">Dönem sonu nakit</div>
      {closingValues.length === 0 ? (
        <EmptyState compact title="Banka bakiyesi girilmemiş" description="Muhasebe altındaki Banka ekranından kapanış bakiyesi olan bir MT940 ekstresi içe aktarın." />
      ) : (
        <ResponsiveContainer width="100%" height={220}>
          <AreaChart data={points} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="fill-closing-cash" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={CLOSING_COLOR} stopOpacity={0.14} />
                <stop offset="95%" stopColor={CLOSING_COLOR} stopOpacity={0.01} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="var(--border)" vertical={false} />
            <XAxis dataKey="period" tickFormatter={tickFmt} tick={xTick} axisLine={false} tickLine={false} minTickGap={28} />
            <YAxis
              tickFormatter={moneyTick}
              tick={xTick}
              axisLine={false}
              tickLine={false}
              width={64}
              ticks={closingTicks}
              domain={[closingTicks[0]!, closingTicks[closingTicks.length - 1]!]}
            />
            <ReferenceLine y={0} stroke="var(--border)" />
            <Tooltip content={<ClosingTooltip />} isAnimationActive={false} allowEscapeViewBox={{ x: false, y: false }} wrapperStyle={{ outline: 'none' }} />
            <Area type="linear" dataKey="closingCash" name="Dönem sonu nakit" stroke={CLOSING_COLOR} strokeWidth={2} fill="url(#fill-closing-cash)" isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
      )}

      <div className="mb-1 pt-2 text-xs font-medium text-muted-foreground">Aylık net nakit akışı</div>
      <ResponsiveContainer width="100%" height={100}>
        <BarChart data={points} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="var(--border)" vertical={false} />
          <XAxis dataKey="period" tickFormatter={tickFmt} tick={xTick} axisLine={false} tickLine={false} minTickGap={28} />
          <YAxis tickFormatter={moneyTick} tick={xTick} axisLine={false} tickLine={false} width={64} />
          <ReferenceLine y={0} stroke="var(--border)" />
          <Tooltip content={<NetFlowTooltip />} isAnimationActive={false} allowEscapeViewBox={{ x: false, y: false }} wrapperStyle={{ outline: 'none' }} />
          <Bar dataKey="netCashflow" name="Net nakit akışı" radius={[2, 2, 2, 2]} isAnimationActive={false}>
            {points.map((p) => (
              <Cell key={p.period} fill={p.netCashflow >= 0 ? NET_FLOW_POSITIVE : NET_FLOW_NEGATIVE} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
