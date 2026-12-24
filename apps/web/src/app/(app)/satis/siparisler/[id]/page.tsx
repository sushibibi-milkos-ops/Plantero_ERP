import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requirePermission, userCan } from '@/lib/auth';
import { getSalesDocDetail } from '@/modules/sales/queries';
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

export const metadata: Metadata = { title: 'Sipariş Detayı' };
export const dynamic = 'force-dynamic';

export default async function SalesOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requirePermission('sales.view');
  const detail = await getSalesDocDetail(id);
  if (!detail || detail.order.docType !== 'order') notFound();
  const { order, partnerName, channelName, warehouseName, lines, deliveries, invoices, chain } = detail;

  // Belge zinciri kartlarında cari adı yalnızca zincirde birden fazla farklı cari varsa gösterilir
  // (aksi halde aynı müşteri adı 5 kartta tekrar edip kırpılıyordu). DocumentChain ortak bileşen
  // olduğundan (apps/web/src/components) burada değiştirilmiyor; düğümler kendi belgemizde süzülüyor.
  const chainPartnerNames = new Set(
    [...chain.upstream, ...chain.downstream].map((n) => n.partnerName).filter((n): n is string => Boolean(n)),
  );
  chainPartnerNames.add(partnerName);
  const dedupeChainNode = <T extends { partnerName?: string | null }>(n: T): T =>
    chainPartnerNames.size > 1 ? n : { ...n, partnerName: null };
  const chainUpstream = chain.upstream.map(dedupeChainNode);
  const chainDownstream = chain.downstream.map(dedupeChainNode);
  // Satış faturayı keser ama muhasebe ekranını açamaz: belge numarası o zaman düz yazı kalır.
  const canOpenInvoice = canOpen('/muhasebe/faturalar', (code) => userCan(user, code));
  // Aynısı irsaliye için: sayfası toplama/sevk izni ister.
  const canOpenDelivery = canOpen('/depo/sevkiyat', (code) => userCan(user, code));

  return (
    <>
      <PageHeader
        eyebrow="Satış siparişi"
        title={<span className="font-mono">{order.docNo}</span>}
        description={`${partnerName} · ${channelName} · ${warehouseName}${order.externalOrderNo ? ` · Dış no: ${order.externalOrderNo}` : ''}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <StatusBadge status={order.status} kind="sales_order" size="md" />
          {userCan(user, 'sales.confirm') || userCan(user, 'accounting.invoice') ? <OrderActions id={order.id} status={order.status} hasDeliveries={deliveries.length > 0} canConfirm={userCan(user, 'sales.confirm')} canInvoice={userCan(user, 'accounting.invoice')} /> : null}
        </div>
      </PageHeader>

      {chain.upstream.length || chain.downstream.length ? (
        <div className="mb-6">
          <DocumentChain
            upstream={chainUpstream}
            current={{ type: 'sales_order', id: order.id, docNo: order.docNo, status: order.status, date: order.createdAt, amount: order.grandTotal, partnerName: chainPartnerNames.size > 1 ? partnerName : null }}
            downstream={chainDownstream}
          />
        </div>
      ) : null}

      {/* min-w-0: grid item'ların varsayılan min-width:auto'su, içindeki nowrap tablo/özet genişliğini
          sütun genişliğine sıkıştırmayı engelleyip sayfayı 390px'te yatay taşırıyordu. */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="min-w-0 space-y-4 lg:col-span-2">
          <SalesDocLines lines={lines} currency={order.currency} showProgress />

          {deliveries.length ? (
            <div className="rounded-lg border border-border/70 bg-card">
              <div className="border-b border-border/60 px-4 py-2.5 text-[13px] font-medium text-muted-foreground">İrsaliyeler</div>
              {/* Mobil kart: 5 sütunlu tablo 390px'te "Sevk" tarihini kesiyordu. */}
              <ul className="divide-y divide-border/60 md:hidden">
                {deliveries.map((d) => {
                  const invoiced = invoices.some((i) => i.deliveryId === d.id);
                  return (
                    <li key={d.id} className="space-y-1.5 p-3">
                      <div className="flex items-center justify-between gap-2">
                        {/* Tur 10 P1 satis-siparis-detay-01: mobilde belge zincirine geçmenin TEK yolu
                            bu bağlantıydı, 16px yükseklikte 44px eşiğinin altındaydı. */}
                        {canOpenDelivery ? (
                          <Link href={`/depo/sevkiyat/${d.id}`} className="inline-flex h-11 items-center font-mono text-xs text-primary hover:underline md:h-auto">{d.docNo}</Link>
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
              <div className="scrollbar-thin hidden overflow-x-auto md:block">
                <Table>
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
                              <Link href={`/depo/sevkiyat/${d.id}`} className="font-mono text-xs text-primary hover:underline">{d.docNo}</Link>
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
            </div>
          ) : null}

          {invoices.length ? (
            <div className="rounded-lg border border-border/70 bg-card">
              <div className="border-b border-border/60 px-4 py-2.5 text-[13px] font-medium text-muted-foreground">Faturalar</div>
              {/* Mobil kart: 6 sütunlu tablo 390px'te Tutar/Kalan'ı hiç göstermiyordu — bunlar bu
                  listenin en önemli iki değeri. */}
              <ul className="divide-y divide-border/60 md:hidden">
                {invoices.map((inv) => (
                  <li key={inv.id} className="space-y-1.5 p-3">
                    <div className="flex items-center justify-between gap-2">
                      {/* Tur 10 P1 satis-siparis-detay-01: aynı 44px dokunma düzeltmesi. */}
                      {canOpenInvoice ? (
                        <Link href={`/muhasebe/faturalar/${inv.id}`} className="inline-flex h-11 items-center font-mono text-xs text-primary hover:underline md:h-auto">{inv.docNo}</Link>
                      ) : (
                        <span className="inline-flex h-11 items-center font-mono text-xs md:h-auto">{inv.docNo}</span>
                      )}
                      <StatusBadge status={inv.status} kind="invoice" />
                    </div>
                    <div className="text-xs text-muted-foreground">{formatDate(inv.invoiceDate)} · Vade {formatDate(inv.dueDate)}</div>
                    <div className="flex items-center justify-between gap-2 border-t border-border/40 pt-1.5 text-[13px]">
                      <span className="text-muted-foreground">Tutar <MoneyCell value={inv.grandTotal} currency={inv.currency} className="font-medium text-foreground" /></span>
                      <span className="text-muted-foreground">Kalan <MoneyCell value={inv.residual} currency={inv.currency} muted={Number(inv.residual) === 0} /></span>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="scrollbar-thin hidden overflow-x-auto md:block">
                <Table>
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
                            <Link href={`/muhasebe/faturalar/${inv.id}`} className="font-mono text-xs text-primary hover:underline">{inv.docNo}</Link>
                          ) : (
                            <span className="font-mono text-xs">{inv.docNo}</span>
                          )}
                        </TableCell>
                        <TableCell><StatusBadge status={inv.status} kind="invoice" /></TableCell>
                        <TableCell className="text-xs text-muted-foreground">{formatDate(inv.invoiceDate)}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">{formatDate(inv.dueDate)}</TableCell>
                        <TableCell className="text-right"><MoneyCell value={inv.grandTotal} currency={inv.currency} /></TableCell>
                        <TableCell className="text-right"><MoneyCell value={inv.residual} currency={inv.currency} muted={Number(inv.residual) === 0} /></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          ) : null}
        </div>
        <div className="min-w-0 lg:h-fit">
          <SalesDocSummary order={order} showChannelDeductions />
        </div>
      </div>

      {order.note ? (
        <div className="mt-4 rounded-xl border border-border/70 bg-card p-4 text-sm whitespace-pre-wrap text-muted-foreground">{order.note}</div>
      ) : null}
    </>
  );
}
