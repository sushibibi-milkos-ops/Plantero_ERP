import Decimal from 'decimal.js';
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { MoneyCell } from '@/components/money-cell';
import { QtyCell } from '@/components/qty-cell';
import { formatMoney, formatPct } from '@/lib/format';
import { PRICE_SOURCE_LABELS } from '../labels';
import { SectionCard, SECTION_TABLE_CLASS } from '@/components/section-card';
import type { getSalesDocDetail } from '../queries';

type Detail = NonNullable<Awaited<ReturnType<typeof getSalesDocDetail>>>;

const priceSourceLabel = (source: string | null) => (source ? (PRICE_SOURCE_LABELS[source] ?? source) : null);

export function SalesDocLines({ lines, currency, showProgress }: { lines: Detail['lines']; currency: string; showProgress: boolean }) {
  // Ekran toplamı da her sayı gibi Decimal ile toplanır — float toplama yasak (CLAUDE.md).
  const grandTotal = lines.reduce((sum, l) => sum.plus(l.line.lineTotal), new Decimal(0));
  return (
    // Tablo/kart seçimi ekran değil kart genişliğine bağlı: kenar çubuğu ve özet sütunu varken
    // geniş ekranda da kart dar kalabiliyor
    <SectionCard title="Satırlar" className="@container">
      <ul className="divide-y divide-border @xl:hidden">
        {lines.map((l) => (
          <li key={l.line.id} className="space-y-1.5 px-4 py-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[13px] font-medium break-words">{l.productName}</div>
                <div className="font-mono text-[11px] text-muted-foreground">{l.sku}</div>
              </div>
              <MoneyCell value={l.line.lineTotal} currency={currency} className="shrink-0 font-semibold text-foreground" />
            </div>
            <div className="text-xs text-muted-foreground">
              <QtyCell value={l.line.qty} uom={l.uomCode} className="justify-start" /> × <MoneyCell value={l.line.unitPrice} currency={currency} digits={2} className="inline text-muted-foreground" />
              {l.line.priceSource ? <span> · {priceSourceLabel(l.line.priceSource)}</span> : null}
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1 border-t border-border pt-1.5 text-[11px]">
              <div className="flex items-center justify-between gap-1"><dt className="text-muted-foreground">İskonto</dt><dd className="num">{Number(l.line.discountPct) > 0 ? formatPct(l.line.discountPct, 2) : '—'}</dd></div>
              <div className="flex items-center justify-between gap-1"><dt className="text-muted-foreground">KDV</dt><dd className="num">{formatPct(l.line.vatRate, 2)}</dd></div>
              {showProgress ? (
                <>
                  <div className="flex items-center justify-between gap-1"><dt className="text-muted-foreground">Teslim</dt><dd><QtyCell value={l.line.deliveredQty} uom={l.uomCode} className="justify-end" /></dd></div>
                  <div className="flex items-center justify-between gap-1"><dt className="text-muted-foreground">Fatura</dt><dd><QtyCell value={l.line.invoicedQty} uom={l.uomCode} className="justify-end" /></dd></div>
                </>
              ) : null}
            </dl>
          </li>
        ))}
        <li className="flex items-center justify-between gap-3 px-4 py-3 text-xs font-medium text-muted-foreground">
          <span>Satırlar toplamı (KDV dahil)</span>
          <MoneyCell value={grandTotal.toFixed(4)} currency={currency} className="font-semibold text-foreground" />
        </li>
      </ul>

      <div className="hidden @xl:block">
        <Table className={SECTION_TABLE_CLASS}>
          <TableHeader>
            <TableRow>
              <TableHead>Ürün</TableHead>
              <TableHead className="text-right">Miktar</TableHead>
              <TableHead className="text-right">Birim fiyat</TableHead>
              <TableHead className="text-right">İskonto</TableHead>
              <TableHead className="text-right">KDV</TableHead>
              {/* Özet'teki "Ara toplam" KDV hariç: bu sütunun tabanı ayrıca yazılır */}
              <TableHead className="text-right">
                Toplam <span className="block text-[11px] font-normal">KDV dahil</span>
              </TableHead>
              {showProgress ? <TableHead className="text-right whitespace-normal">Teslim / Fatura</TableHead> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {lines.map((l) => (
              <TableRow key={l.line.id}>
                <TableCell className="whitespace-normal">
                  <div className="font-medium">{l.productName}</div>
                  <div className="font-mono text-xs whitespace-nowrap text-muted-foreground">{l.sku}</div>
                </TableCell>
                <TableCell className="text-right"><QtyCell value={l.line.qty} uom={l.uomCode} /></TableCell>
                <TableCell className="text-right" title={formatMoney(l.line.unitPrice, currency, { digits: 4 })}>
                  <MoneyCell value={l.line.unitPrice} currency={currency} digits={2} />
                  {l.line.priceSource ? <div className="text-[11px] whitespace-normal text-muted-foreground">{priceSourceLabel(l.line.priceSource)}</div> : null}
                </TableCell>
                <TableCell className="num text-right text-muted-foreground">{Number(l.line.discountPct) > 0 ? formatPct(l.line.discountPct, 2) : '—'}</TableCell>
                <TableCell className="num text-right text-muted-foreground">{formatPct(l.line.vatRate, 2)}</TableCell>
                <TableCell className="text-right"><MoneyCell value={l.line.lineTotal} currency={currency} className="font-medium text-foreground" /></TableCell>
                {showProgress ? (
                  // Dar kartta iki miktar alt alta iner; her sayı kendi içinde bölünmez
                  <TableCell className="text-right whitespace-normal">
                    <QtyCell value={l.line.deliveredQty} className="inline" /> <span className="text-muted-foreground">/</span> <QtyCell value={l.line.invoicedQty} className="inline" />
                  </TableCell>
                ) : null}
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={5} className="text-right text-xs font-medium text-muted-foreground">Satırlar toplamı (KDV dahil)</TableCell>
              <TableCell className="text-right"><MoneyCell value={grandTotal.toFixed(4)} currency={currency} className="font-semibold text-foreground" /></TableCell>
              {showProgress ? <TableCell /> : null}
            </TableRow>
          </TableFooter>
        </Table>
      </div>
    </SectionCard>
  );
}
