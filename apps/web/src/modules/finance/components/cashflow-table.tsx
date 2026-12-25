'use client';

import { useRef, useState, useTransition, type ChangeEvent, type FocusEvent } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { formatMoney, formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import { EmptyState } from '@/components/empty-state';
import { SectionCard } from '@/components/section-card';
import { applyCashflowOverrideAction } from '../cashflow-actions';
import type { CashflowLineDto, ChannelRef } from '../cashflow-queries';
import { parseInputNumber } from '../format';

type Scenario = 'base' | 'optimistic' | 'pessimistic';

// Sağ iç boşluk iki hücre türünde aynı olmalı (düzenlenebilirde td + çerçeve + input), yoksa
// rakamlar aynı hizada durmaz: telefonda 6px, masaüstünde 12px.
const CELL = 'num h-9 px-1.5 text-right whitespace-nowrap md:px-3';
const INPUT_CELL = 'px-1 py-0.5 text-right md:py-1';

// Zemin satırdan hücrelere verilir: sabit ilk sütun satırıyla aynı opak rengi alır, altından kayan
// rakamlar görünmez.
const ROW = '[&>*]:bg-card hover:[&>*]:bg-muted';
const TOTAL_ROW = 'font-semibold [&>*]:bg-fill';

const money = (value: string | null) => (value === null ? '—' : formatMoney(value, 'TRY', { digits: 0 }));
const monthLabel = (period: string) => formatDate(`${period}-01`).slice(3);

/**
 * Düzenlenebilir para hücresi — odak dışında salt-okunur kardeşiyle (`Cell`) aynı biçimde
 * gösterilir; yalnızca odaklanınca ham/ayraçsız düzenleme değerine geçer (format-on-blur).
 * Düzenlenebilirliği rakam genişliğinde kesikli alt çizgi, üzerine gelince dolgu, odakta halka anlatır.
 */
function EditableCell({ value, label, onCommit, disabled }: { value: string; label: string; onCommit: (next: string | null) => void; disabled?: boolean }) {
  const rounded = String(Math.round(Number(value)));
  const [draft, setDraft] = useState(rounded);
  const [focused, setFocused] = useState(false);
  const [pending, startTransition] = useTransition();
  // Escape'teki blur aynı olay içinde çalışır: state henüz eski, vazgeçildiğini yalnızca ref söyler
  const cancelled = useRef(false);
  // Tıklayarak odaklanmada tarayıcı mouseup'ta seçimi kaldırır: ilk mouseup yutulur (NumberInput gibi)
  const keepSelection = useRef(false);

  return (
    <input
      aria-label={label}
      inputMode="decimal"
      disabled={disabled || pending}
      onFocus={(e: FocusEvent<HTMLInputElement>) => {
        setFocused(true);
        setDraft(rounded);
        // Metin React'in çizimi beklenmeden yazılıp seçilir. Yoksa çizim seçimi siliyor, yazılan
        // eski değere ekleniyor ("15.000" → "15.0000") ve 1000 kat küçük kaydediliyordu.
        e.currentTarget.value = rounded;
        e.currentTarget.select();
        keepSelection.current = true;
      }}
      onMouseUp={(e) => {
        if (keepSelection.current) e.preventDefault();
        keepSelection.current = false;
      }}
      onChange={(e: ChangeEvent<HTMLInputElement>) => setDraft(e.target.value)}
      onBlur={() => {
        setFocused(false);
        keepSelection.current = false;
        const trimmed = draft.trim();
        if (cancelled.current || trimmed === '' || trimmed === rounded) {
          cancelled.current = false;
          setDraft(rounded);
          return;
        }
        const parsed = parseInputNumber(trimmed, 'money');
        if (parsed === null) {
          toast.error('Geçersiz sayı');
          setDraft(rounded);
          return;
        }
        startTransition(() => onCommit(parsed));
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
        if (e.key === 'Escape') {
          cancelled.current = true;
          e.currentTarget.blur();
        }
      }}
      className={cn(
        // Telefonda 44px dokunma hedefi. Yazı orada globals.css ile 16px'e çıkar (iOS yakınlaştırmasın)
        'num h-11 w-[94px] rounded-md border border-transparent bg-transparent px-px text-right text-[13px] outline-none md:h-7 md:w-28 md:px-[7px]',
        // Çizgi rakama yakın durmalı: 3px ve fazlasında tarayıcı onu input içinde kırpıyor
        'leading-6 underline decoration-muted-foreground decoration-dashed decoration-1 underline-offset-2',
        'hover:bg-accent focus:border-ring focus:no-underline focus:ring-1 focus:ring-ring',
        pending && 'opacity-50',
      )}
      value={focused ? draft : formatMoney(value, 'TRY', { digits: 0 })}
    />
  );
}

/** `value` null: hesaplanamıyor ya da o ay için yok — 0 değil "—" */
function Cell({ value, muted }: { value: string | null; muted?: boolean }) {
  return <td className={cn(CELL, muted && 'text-muted-foreground')}>{money(value)}</td>;
}

function RowLabel({ children, indent, className }: { children: React.ReactNode; indent?: boolean; className?: string }) {
  return (
    <th scope="row" className={cn('sticky left-0 z-10 border-r py-1 pr-2 pl-3 text-left font-normal md:pr-3', indent && 'pl-5 text-muted-foreground md:pl-6', className)}>
      {/* Telefonda sütun dar tutulur ve adlar sarar: yanında en az iki ay görünsün */}
      <div className="w-[108px] break-words md:w-auto md:min-w-44 md:whitespace-nowrap">{children}</div>
    </th>
  );
}

export function CashflowTable({ lines, channels, scenario, canEdit }: { lines: CashflowLineDto[]; channels: ChannelRef[]; scenario: Scenario; canEdit: boolean }) {
  const router = useRouter();

  const commitOverride = (period: string, field: 'revenue' | 'otherInflows' | 'investments', value: string | null, channelCode?: string) => {
    void (async () => {
      const res = await applyCashflowOverrideAction({ scenario, period, field, channelCode, value });
      if (res.ok) {
        toast.success('Güncellendi — projeksiyon yeniden hesaplandı');
        router.refresh();
      } else {
        toast.error(res.error);
      }
    })();
  };

  if (lines.length === 0) {
    return (
      <SectionCard title="Aylık tablo">
        <EmptyState compact title="Projeksiyon üretilmedi" description="Bu senaryo için henüz nakit akışı satırı yok." />
      </SectionCard>
    );
  }

  const inputCell = (period: string, rowName: string, value: string, field: 'revenue' | 'otherInflows' | 'investments', channelCode?: string) =>
    canEdit ? (
      <td key={period} className={INPUT_CELL}>
        <EditableCell value={value} label={`${rowName}, ${monthLabel(period)}`} onCommit={(v) => commitOverride(period, field, v, channelCode)} />
      </td>
    ) : (
      <Cell key={period} value={value} />
    );

  return (
    <SectionCard title="Aylık tablo">
      <div className="scrollbar-thin overflow-x-auto">
        {/* border-separate: birleşik kenarlıklar sabit sütunla birlikte yerinde kalmıyor */}
        <table className="w-full border-separate border-spacing-0 text-[13px] [&_tbody_tr:last-child>*]:border-b-0 [&_td]:border-b [&_th]:border-b">
          <thead>
            <tr className="[&>*]:bg-card">
              <th className="sticky left-0 z-20 border-r py-2 pr-2 pl-3 text-left font-medium text-muted-foreground">Dönem</th>
              {lines.map((l) => (
                <th key={l.period} className="min-w-[102px] px-1.5 py-2 text-right font-medium whitespace-nowrap text-muted-foreground md:min-w-28 md:px-3">
                  {monthLabel(l.period)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {channels.map((c) => (
              <tr key={c.id} className={ROW}>
                <RowLabel indent>Ciro — {c.name}</RowLabel>
                {lines.map((l) => inputCell(l.period, `Ciro — ${c.name}`, l.revenueByChannel[c.code] ?? '0', 'revenue', c.code))}
              </tr>
            ))}
            <tr className={TOTAL_ROW}>
              <RowLabel className="font-semibold">Toplam ciro</RowLabel>
              {lines.map((l) => <Cell key={l.period} value={l.revenueTotal} />)}
            </tr>
            <tr className={ROW}>
              <RowLabel>Tahsilat</RowLabel>
              {lines.map((l) => <Cell key={l.period} value={l.collections} />)}
            </tr>
            <tr className={ROW}>
              <RowLabel>Değişken gider</RowLabel>
              {lines.map((l) => <Cell key={l.period} value={l.variableCosts} muted />)}
            </tr>
            <tr className={TOTAL_ROW}>
              <RowLabel className="font-semibold">Brüt kâr</RowLabel>
              {lines.map((l) => <Cell key={l.period} value={l.grossProfit} />)}
            </tr>
            <tr className={ROW}>
              <RowLabel>Sabit giderler</RowLabel>
              {lines.map((l) => <Cell key={l.period} value={l.fixedExpenses} muted />)}
            </tr>
            <tr className={TOTAL_ROW}>
              <RowLabel className="font-semibold">FAVÖK</RowLabel>
              {lines.map((l) => <Cell key={l.period} value={l.ebitda} />)}
            </tr>
            <tr className={ROW}>
              <RowLabel>Kredi faizi + BSMV</RowLabel>
              {lines.map((l) => <Cell key={l.period} value={l.loanInterest} muted />)}
            </tr>
            <tr className={ROW}>
              <RowLabel>Kurumlar vergisi</RowLabel>
              {lines.map((l) => <Cell key={l.period} value={l.corporateTax} muted />)}
            </tr>
            <tr className={ROW}>
              <RowLabel>Kredi anapara</RowLabel>
              {lines.map((l) => <Cell key={l.period} value={l.loanPrincipal} muted />)}
            </tr>
            <tr className={ROW}>
              <RowLabel>Net KDV ödemesi</RowLabel>
              {lines.map((l) => <Cell key={l.period} value={l.netVat} muted />)}
            </tr>
            <tr className={ROW}>
              <RowLabel>Diğer girişler</RowLabel>
              {lines.map((l) => inputCell(l.period, 'Diğer girişler', l.otherInflows, 'otherInflows'))}
            </tr>
            <tr className={ROW}>
              <RowLabel>Yatırım / diğer çıkışlar</RowLabel>
              {lines.map((l) => inputCell(l.period, 'Yatırım / diğer çıkışlar', l.investments, 'investments'))}
            </tr>
            <tr className={ROW}>
              <RowLabel>Ay içi düzeltme</RowLabel>
              {/* İlk sütun içinde bulunulan aydır; sonrakilerde yalnızca önceden ödenen taksit varsa dolar. */}
              {lines.map((l, i) => <Cell key={l.period} value={i === 0 || Number(l.monthAdjustment) !== 0 ? l.monthAdjustment : null} muted />)}
            </tr>
            <tr className={TOTAL_ROW}>
              <RowLabel className="font-semibold">Net nakit akışı</RowLabel>
              {lines.map((l) => <Cell key={l.period} value={l.netCashflow} />)}
            </tr>
            <tr className={ROW}>
              <RowLabel>Dönem başı nakit</RowLabel>
              {lines.map((l) => <Cell key={l.period} value={l.openingCash} muted />)}
            </tr>
            <tr className={TOTAL_ROW}>
              <RowLabel className="font-semibold">Dönem sonu nakit</RowLabel>
              {lines.map((l) => (
                // Gri dolgu üstünde text-destructive okunaklılık sınırının altında kalıyor
                <td key={l.period} className={cn(CELL, Number(l.closingCash) < 0 && 'text-(--ink-danger)')}>
                  {money(l.closingCash)}
                </td>
              ))}
            </tr>
            <tr className={ROW}>
              <RowLabel>Hedef ciro (başabaş)</RowLabel>
              {lines.map((l) => <Cell key={l.period} value={l.breakEvenRevenue} muted />)}
            </tr>
            {lines.some((l) => l.actualRevenue !== null) ? (
              <>
                <tr className={cn(ROW, 'font-medium')}>
                  <RowLabel className="font-medium">Gerçekleşen ciro (faturalanan)</RowLabel>
                  {lines.map((l) => <Cell key={l.period} value={l.actualRevenue} muted={l.actualRevenue === null} />)}
                </tr>
                <tr className={cn(ROW, 'font-medium')}>
                  <RowLabel className="font-medium">Gerçekleşen net nakit</RowLabel>
                  {lines.map((l) => <Cell key={l.period} value={l.actualNetCashflow} muted={l.actualNetCashflow === null} />)}
                </tr>
              </>
            ) : null}
          </tbody>
        </table>
      </div>
      {/* Açıklama dokunmatikte de okunabilsin diye tooltip değil, düz metin. */}
      <p className="border-t border-border px-4 py-2.5 text-xs text-muted-foreground">Ay içi düzeltme: bu ayın banka bakiyesine zaten yansımış kısmı çıkarılır, gecikmiş taksitler eklenir. Vadesinden önce ödenen taksit kendi ayında geri eklenir.</p>
    </SectionCard>
  );
}
