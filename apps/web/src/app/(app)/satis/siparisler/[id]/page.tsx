import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requirePermission, userCan } from '@/lib/auth';
import { getSalesDocDetail } from '@/modules/sales/queries';
import { withChainCurrency } from '@/modules/sales/chain-currency';
import { SectionCard, SECTION_TABLE_CLASS } from '@/components/section-card';
import { SalesDocLines } from '@/modules/sales/components/sales-doc-lines';
import { SalesDocSummary } from '@/modules/sales/components/sales-doc-summary';
import { OrderActions } from '@/modules/sales/components/order-actions';
import { DeliveryInvoiceButton } from '@/modules/sales/components/delivery-invoice-button';
import { PageHeader } from '@/components/page-header';
import { StatusBadge } from '@/components/status-badge';
import { MoneyCell } from '@/components/money-cell';
import { DocumentChain } from '@/components/document-chain';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatDate } from '@/lib/format';
import { canOpen } from '@/lib/nav';
import { getStatusInfo, invoiceDisplayStatus } from '@/lib/status';

export const metadata: Metadata = { title: 'Sipariş Detayı' };
export const dynamic = 'force-dynamic';

export default async function SalesOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requirePermission('sales.view');
  const detail = await getSalesDocDetail(id);
  if (!detail || detail.order.docType !== 'order') notFound();
  const { order, partnerName, channelName, warehouseName, lines, deliveries, invoices, chain } = detail;

  // Zincirde tek cari varsa her kartta tekrarlanıp kırpılmasın diye gizlenir
  const chainPartnerNames = new Set(
    [...chain.upstream, ...chain.downstream].map((n) => n.partnerName).filter((n): n is string => Boolean(n)),
  );
  chainPartnerNames.add(partnerName);
  const prepareChainNode = (n: (typeof chain.upstream)[number]) =>
    withChainCurrency(chainPartnerNames.size > 1 ? n : { ...n, partnerName: null }, order, invoices);
  // Satış faturayı keser ama muhasebe ekranını açamaz: belge numarası o zaman düz yazı kalır.
  const canOpenInvoice = canOpen('/muhasebe/faturalar', (code) => userCan(user, code));
  // Aynısı irsaliye için: sayfası toplama/sevk izni ister.
  const canOpenDelivery = canOpen('/depo/sevkiyat', (code) => userCan(user, code));

  return (
    <>
      <PageHeader
        // 768–1023px'te kenar çubuğu yanında düğmeler numaraya yer bırakmıyor: alta iner
        className="md:max-lg:[&>div]:flex-col"
        eyebrow="Satış siparişi"
        title={
          <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1 whitespace-normal">
            <span className="font-mono">{order.docNo}</span>
            {/* Başlığın erişilebilir adı belge numarası kalır; durum açıklamada ayrıca okunur */}
            <span aria-hidden className="inline-flex">
              <StatusBadge status={order.status} kind="sales_order" size="md" />
            </span>
          </span>
        }
        description={
          <span className="break-words">
            {`${partnerName} · ${channelName} · ${warehouseName}${order.externalOrderNo ? ` · Dış no: ${order.externalOrderNo}` : ''}`}
            <span className="sr-only"> · {getStatusInfo(order.status, 'sales_order').label}</span>
          </span>
        }
        actions={userCan(user, 'sales.confirm') || userCan(user, 'accounting.invoice') ? <OrderActions id={order.id} status={order.status} hasDeliveries={deliveries.length > 0} canConfirm={userCan(user, 'sales.confirm')} canInvoice={userCan(user, 'accounting.invoice')} /> : null}
      />

      {chain.upstream.length || chain.downstream.length ? (
        <div className="mb-6">
          <DocumentChain
            upstream={chain.upstream.map(prepareChainNode)}
            current={{ type: 'sales_order', id: order.id, docNo: order.docNo, status: order.status, date: order.createdAt, amount: order.grandTotal, currency: order.currency, partnerName: chainPartnerNames.size > 1 ? partnerName : null }}
            downstream={chain.downstream.map(prepareChainNode)}
          />
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
        {/* min-w-0: nowrap tablolar ızgara sütununu genişletip sayfayı yatay taşırmasın */}
        <div className="min-w-0 space-y-4">
          <SalesDocLines lines={lines} currency={order.currency} showProgress />

          {deliveries.length ? (
            <SectionCard title="İrsaliyeler" className="@container">
              <ul className="divide-y divide-border @xl:hidden">
                {deliveries.map((d) => {
                  const invoiced = invoices.some((i) => i.deliveryId === d.id);
                  return (
                    <li key={d.id} className="space-y-1.5 px-4 py-3">
                      <div className="flex items-center justify-between gap-2">
                        {canOpenDelivery ? (
                          <Link href={`/depo/sevkiyat/${d.id}`} className="link inline-flex h-11 items-center font-mono text-xs md:h-auto">{d.docNo}</Link>
                        ) : (
                          <span className="inline-flex h-11 items-center font-mono text-xs md:h-auto">{d.docNo}</span>
                        )}
                        <StatusBadge status={d.status} kind="delivery" />
                      </div>
                      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                        <span>Planlanan: {d.scheduledDate ? formatDate(d.scheduledDate) : '—'}</span>
                        <span>Sevk: {d.shippedAt ? formatDate(d.shippedAt) : '—'}</span>
                      </div>
                      {['shipped', 'delivered'].includes(d.status) && !invoiced && userCan(user, 'accounting.invoice') ? (
                        <div className="pt-0.5"><DeliveryInvoiceButton deliveryId={d.id} /></div>
                      ) : invoiced ? (
                        <div className="pt-0.5 text-xs text-muted-foreground">Faturalandı</div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
              <div className="hidden @xl:block">
                <Table className={SECTION_TABLE_CLASS}>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Belge no</TableHead>
                      <TableHead>Durum</TableHead>
                      <TableHead>Planlanan</TableHead>
                      <TableHead>Sevk</TableHead>
                      <TableHead className="text-right">İşlem</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {deliveries.map((d) => {
                      const invoiced = invoices.some((i) => i.deliveryId === d.id);
                      return (
                        <TableRow key={d.id}>
                          <TableCell>
                            {canOpenDelivery ? (
                              <Link href={`/depo/sevkiyat/${d.id}`} className="link font-mono text-xs">{d.docNo}</Link>
                            ) : (
                              <span className="font-mono text-xs">{d.docNo}</span>
                            )}
                          </TableCell>
                          <TableCell><StatusBadge status={d.status} kind="delivery" /></TableCell>
                          <TableCell className="text-xs text-muted-foreground">{d.scheduledDate ? formatDate(d.scheduledDate) : '—'}</TableCell>
                          <TableCell className="text-xs text-muted-foreground">{d.shippedAt ? formatDate(d.shippedAt) : '—'}</TableCell>
                          <TableCell className="text-right">
                            {['shipped', 'delivered'].includes(d.status) && !invoiced && userCan(user, 'accounting.invoice') ? <DeliveryInvoiceButton deliveryId={d.id} /> : invoiced ? <span className="text-xs text-muted-foreground">Faturalandı</span> : null}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </SectionCard>
          ) : null}

          {invoices.length ? (
            <SectionCard title="Faturalar" className="@container">
              {/* Altı sütun irsaliyeden geniş: tablo daha geç açılır */}
              <ul className="divide-y divide-border @2xl:hidden">
                {invoices.map((inv) => (
                  <li key={inv.id} className="space-y-1.5 px-4 py-3">
                    <div className="flex items-center justify-between gap-2">
                      {canOpenInvoice ? (
                        <Link href={`/muhasebe/faturalar/${inv.id}`} className="link inline-flex h-11 items-center font-mono text-xs md:h-auto">{inv.docNo}</Link>
                      ) : (
                        <span className="inline-flex h-11 items-center font-mono text-xs md:h-auto">{inv.docNo}</span>
                      )}
                      <StatusBadge status={invoiceDisplayStatus(inv)} kind="invoice" />
                    </div>
                    <div className="text-xs text-muted-foreground">{formatDate(inv.invoiceDate)} · Vade {formatDate(inv.dueDate)}</div>
                    <div className="flex flex-wrap items-center justify-between gap-x-2 border-t border-border pt-1.5 text-[13px]">
                      <span className="text-muted-foreground">Tutar <MoneyCell value={inv.grandTotal} currency={inv.currency} className="font-medium text-foreground" /></span>
                      <span className="text-muted-foreground">Kalan <MoneyCell value={inv.residual} currency={inv.currency} muted={Number(inv.residual) === 0} /></span>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="hidden @2xl:block">
                <Table className={SECTION_TABLE_CLASS}>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Belge no</TableHead>
                      <TableHead>Durum</TableHead>
                      <TableHead>Tarih</TableHead>
                      <TableHead>Vade</TableHead>
                      <TableHead className="text-right">Tutar</TableHead>
                      <TableHead className="text-right">Kalan</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {invoices.map((inv) => (
                      <TableRow key={inv.id}>
                        <TableCell>
                          {canOpenInvoice ? (
                            <Link href={`/muhasebe/faturalar/${inv.id}`} className="link font-mono text-xs">{inv.docNo}</Link>
                          ) : (
                            <span className="font-mono text-xs">{inv.docNo}</span>
                          )}
                        </TableCell>
                        <TableCell><StatusBadge status={invoiceDisplayStatus(inv)} kind="invoice" /></TableCell>
                        <TableCell className="text-xs text-muted-foreground">{formatDate(inv.invoiceDate)}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">{formatDate(inv.dueDate)}</TableCell>
                        <TableCell className="text-right"><MoneyCell value={inv.grandTotal} currency={inv.currency} /></TableCell>
                        <TableCell className="text-right"><MoneyCell value={inv.residual} currency={inv.currency} muted={Number(inv.residual) === 0} /></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </SectionCard>
          ) : null}
        </div>
        <SalesDocSummary order={order} showChannelDeductions />
      </div>

      {order.note ? (
        <SectionCard title="Not" className="mt-4">
          <div className="p-4 text-sm break-words whitespace-pre-wrap text-muted-foreground">{order.note}</div>
        </SectionCard>
      ) : null}
    </>
  );
}
