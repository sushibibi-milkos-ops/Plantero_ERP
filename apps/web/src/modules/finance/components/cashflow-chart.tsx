'use client';

import { AreaChart, Area, BarChart, Bar, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import { EmptyState } from '@/components/empty-state';
import { SectionCard, SectionTitle } from '@/components/section-card';
import { formatDate, formatMoney } from '@/lib/format';

// Yeşil ve kırmızı yalnızca artı ve eksi ayı anlatır; kapanış nakdi nötr çizgidir
const CLOSING_COLOR = 'var(--foreground)';
const NET_FLOW_POSITIVE = 'var(--success)';
const NET_FLOW_NEGATIVE = 'var(--destructive)';

/** `closingCash` null: banka bakiyesi bilinmiyor */
type Point = { period: string; closingCash: number | null; netCashflow: number };

const tickFmt = (v: string) => formatDate(`${v}-01`).slice(3);
const moneyTick = (v: number) => formatMoney(v, 'TRY', { digits: 0, compact: true });
const axisTick = { fontSize: 11, fill: 'var(--muted-foreground)' };

// Kapanış nakdi ve aylık akış onlarca kat farklı büyüklükte: tek eksende çubuklar görünmüyor, bu
// yüzden iki ayrı grafik. Aylar alt alta gelsin diye x ekseni, kenar boşluğu ve y ekseni genişliği
// ikisinde de aynı; `band` ölçeği alan grafiğinin noktalarını çubukların ortasına getirir.
const xAxisProps = { dataKey: 'period', scale: 'band', tickFormatter: tickFmt, tick: axisTick, axisLine: false, tickLine: false, minTickGap: 28 } as const;
const yAxisProps = { tickFormatter: moneyTick, tick: axisTick, axisLine: false, tickLine: false, width: 64 } as const;
const chartMargin = { top: 4, right: 8, left: 0, bottom: 0 };
const zeroLine = { y: 0, stroke: 'var(--muted-foreground)', strokeOpacity: 0.6 } as const;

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

function ChartTooltip({ active, payload, label, name, color }: { active?: boolean; payload?: Array<{ value: number }>; label?: string; name: string; color: (v: number) => string }) {
  if (!active || !payload?.length) return null;
  const v = payload[0]!.value;
  return (
    <div className="rounded-lg border border-border bg-popover p-2.5 text-xs shadow-md">
      <div className="mb-1 font-medium">{label ? tickFmt(label) : ''}</div>
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-1.5 text-muted-foreground"><span className="size-1.5 rounded-full" style={{ backgroundColor: color(v) }} />{name}</span>
        <span className="num">{formatMoney(v, 'TRY', { digits: 0 })}</span>
      </div>
    </div>
  );
}

/** Dönem sonu nakit çizgisi (Nakit Akışı ve Ana Sayfa). En az bir ayın bakiyesi bilinmelidir. */
export function ClosingCashChart({ points }: { points: Point[] }) {
  const closingTicks = niceTicks(points.flatMap((p) => (p.closingCash === null ? [] : [p.closingCash])));

  return (
    <ResponsiveContainer width="100%" height={220}>
      <AreaChart data={points} margin={chartMargin}>
        <CartesianGrid stroke="var(--border)" vertical={false} />
        <XAxis {...xAxisProps} />
        <YAxis {...yAxisProps} ticks={closingTicks} domain={[closingTicks[0]!, closingTicks[closingTicks.length - 1]!]} />
        <ReferenceLine {...zeroLine} />
        <Tooltip content={<ChartTooltip name="Dönem sonu nakit" color={() => CLOSING_COLOR} />} cursor={{ stroke: 'var(--input)' }} isAnimationActive={false} allowEscapeViewBox={{ x: false, y: false }} wrapperStyle={{ outline: 'none' }} />
        <Area type="linear" dataKey="closingCash" name="Dönem sonu nakit" stroke={CLOSING_COLOR} strokeWidth={2} fill={CLOSING_COLOR} fillOpacity={0.04} isAnimationActive={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function CashflowChart({ points }: { points: Point[] }) {
  const netTicks = niceTicks(points.map((p) => p.netCashflow), 3);

  return (
    <SectionCard title="Dönem sonu nakit" className="mb-4">
      <div className="p-3 md:p-4">
        {points.every((p) => p.closingCash === null) ? (
          <EmptyState compact title="Banka bakiyesi girilmemiş" description="Finans altındaki Banka ekranından kapanış bakiyesi olan bir MT940 ekstresi içe aktarın." />
        ) : (
          <ClosingCashChart points={points} />
        )}
      </div>

      <SectionTitle className="border-t">Aylık net nakit akışı</SectionTitle>
      <div className="p-3 md:p-4">
        <ResponsiveContainer width="100%" height={100}>
          <BarChart data={points} margin={chartMargin}>
            <CartesianGrid stroke="var(--border)" vertical={false} />
            <XAxis {...xAxisProps} />
            <YAxis {...yAxisProps} ticks={netTicks} domain={[netTicks[0]!, netTicks[netTicks.length - 1]!]} />
            <ReferenceLine {...zeroLine} />
            <Tooltip content={<ChartTooltip name="Net nakit akışı" color={(v) => (v >= 0 ? NET_FLOW_POSITIVE : NET_FLOW_NEGATIVE)} />} cursor={{ fill: 'var(--fill)' }} isAnimationActive={false} allowEscapeViewBox={{ x: false, y: false }} wrapperStyle={{ outline: 'none' }} />
            <Bar dataKey="netCashflow" name="Net nakit akışı" radius={[2, 2, 2, 2]} isAnimationActive={false}>
              {points.map((p) => (
                <Cell key={p.period} fill={p.netCashflow >= 0 ? NET_FLOW_POSITIVE : NET_FLOW_NEGATIVE} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </SectionCard>
  );
}
