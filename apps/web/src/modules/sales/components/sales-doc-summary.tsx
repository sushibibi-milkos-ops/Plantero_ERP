import { MoneyCell } from '@/components/money-cell';
import { formatRate } from '@/lib/format';
import { SectionCard } from '@/components/section-card';
import type { salesOrders } from '@plantero/db';

export function SalesDocSummary({ order, showChannelDeductions }: { order: typeof salesOrders.$inferSelect; showChannelDeductions: boolean }) {
  return (
    <SectionCard title="Özet" className="min-w-0 self-start">
      <div className="p-4">
        <dl className="grid grid-cols-2 gap-y-1.5 text-[13px]">
          <dt className="text-muted-foreground">Ara toplam</dt><dd className="text-right"><MoneyCell value={order.subtotal} currency={order.currency} /></dd>
          {Number(order.discountTotal) > 0 ? (<><dt className="text-muted-foreground">İskonto</dt><dd className="text-right"><MoneyCell value={`-${order.discountTotal}`} currency={order.currency} muted /></dd></>) : null}
          {/* `muted` verilmez: sıfır olmayan KDV soluk basılınca önemsiz görünüyor (sıfırı MoneyCell kendisi soluklaştırır) */}
          <dt className="text-muted-foreground">KDV</dt><dd className="text-right"><MoneyCell value={order.vatTotal} currency={order.currency} /></dd>
          <dt className="font-medium">Genel toplam</dt><dd className="text-right font-medium"><MoneyCell value={order.grandTotal} currency={order.currency} /></dd>
          {showChannelDeductions ? (
            <>
              {/* "Genel toplam" KDV dahil: KDV burada düşülmezse kesintilerle Net ciro gözle tutmaz */}
              {Number(order.vatTotal) > 0 ? (<><dt className="pt-1.5 text-muted-foreground">KDV (−)</dt><dd className="pt-1.5 text-right"><MoneyCell value={`-${order.vatTotal}`} currency={order.currency} muted /></dd></>) : null}
              {/* Sıfır tutarda eksi basılmaz. KDV satırı yoksa grup aralığını ilk kesinti taşır */}
              <dt className={Number(order.vatTotal) === 0 ? 'pt-1.5 text-muted-foreground' : 'text-muted-foreground'}>Komisyon</dt>
              <dd className={Number(order.vatTotal) === 0 ? 'pt-1.5 text-right' : 'text-right'}><MoneyCell value={Number(order.commissionAmount) > 0 ? `-${order.commissionAmount}` : order.commissionAmount} currency={order.currency} muted /></dd>
              <dt className="text-muted-foreground">Kargo kesintisi</dt><dd className="text-right"><MoneyCell value={Number(order.shippingDeduction) > 0 ? `-${order.shippingDeduction}` : order.shippingDeduction} currency={order.currency} muted /></dd>
              {Number(order.otherDeduction) > 0 ? (<><dt className="text-muted-foreground">Diğer kesinti</dt><dd className="text-right"><MoneyCell value={`-${order.otherDeduction}`} currency={order.currency} muted /></dd></>) : null}
              {/* Yeşil yok: nötr bir toplamda "iyi haber" sinyali yanlış olur */}
              <dt className="border-t border-border pt-1.5 font-medium">Net ciro</dt><dd className="border-t border-border pt-1.5 text-right font-semibold text-foreground"><MoneyCell value={order.netRevenue} currency={order.currency} /></dd>
            </>
          ) : null}
        </dl>
        {order.currency !== 'TRY' ? <p className="mt-3 text-xs text-muted-foreground">Kur: 1 {order.currency} = {formatRate(order.exchangeRate)}</p> : null}
      </div>
    </SectionCard>
  );
}
