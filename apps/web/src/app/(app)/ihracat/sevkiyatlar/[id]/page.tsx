import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { FileText, Package } from 'lucide-react';
import { requirePermission, userCan } from '@/lib/auth';
import { getShipmentDetail, listResponsibleUsers } from '@/modules/export/queries';
import { ShipmentActions } from '@/modules/export/components/shipment-actions';
import { LogisticsPanel } from '@/modules/export/components/logistics-panel';
import { PackingListTable } from '@/modules/export/components/packing-list-table';
import { OrderLinesTable } from '@/modules/export/components/order-lines-table';
import { DocumentsTable } from '@/modules/export/components/documents-table';
import { PageHeader } from '@/components/page-header';
import { StatusBadge } from '@/components/status-badge';
import { MoneyCell } from '@/components/money-cell';
import { EmptyState } from '@/components/empty-state';
import { DocumentChain } from '@/components/document-chain';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatDate, formatQty, formatRate } from '@/lib/format';
import { canOpen } from '@/lib/nav';
import { D } from '@plantero/core';

export const metadata: Metadata = { title: 'Sevkiyat Detayı' };
export const dynamic = 'force-dynamic';

const REGIME_LABEL: Record<string, string> = { standard: 'Standart', etgb: 'ETGB (mikro ihracat)' };

/**
 * Ağırlık hücresi — kök neden (Tur 1 P1, ihracat-detay-04): `numeric(18,4)` alanı DB'den her zaman
 * `"0.0000"` gibi bir STRING olarak gelir; bu her zaman truthy olduğundan eski `v ? … : '—'` deseni
 * sıfırı hiçbir zaman '—' dalına düşürmüyor, tam kontrast basıyordu — aynı sayfadaki Çeki listesi
 * sekmesi ise aynı sıfırı sütun düzeyinde sabit `text-muted-foreground` ile (değerden bağımsız)
 * gösteriyordu; iki panel aynı veriyi iki farklı ağırlıkta sunuyordu. `D(v).isZero()` gerçek
 * sayısal değere bakar — sıfır/boş her iki panelde de aynı (muted '—') görünür.
 */
function weightCell(v: string | null): React.ReactNode {
  if (v === null || D(v).isZero()) return <span className="font-normal text-muted-foreground">—</span>;
  return `${formatQty(v)} kg`;
}

export default async function ExportShipmentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requirePermission('export.view');
  const detail = await getShipmentDetail(id);
  if (!detail) notFound();
  const { shipment, partner, order, orderLines, delivery, invoice, otherDeliveries, otherInvoices, packages, documents, chain, progress } = detail;
  const responsibleUsers = await listResponsibleUsers();
  const canManage = userCan(user, 'export.manage');
  // İhracat fatura tutarlarını burada görür ama muhasebe ekranını açamaz.
  const canOpenInvoice = canOpen('/muhasebe/faturalar', (code) => userCan(user, code));
  // Aynısı irsaliye için: sayfası toplama/sevk izni ister.
  const canOpenDelivery = canOpen('/depo/sevkiyat', (code) => userCan(user, code));

  const deliveryCandidates = otherDeliveries.filter((d) => d.id !== shipment.deliveryId).map((d) => ({ id: d.id, docNo: d.docNo }));
  const invoiceCandidates = otherInvoices.filter((i) => i.id !== shipment.invoiceId).map((i) => ({ id: i.id, docNo: i.docNo, label: `${i.grandTotal} ${i.currency}` }));
  // Tur 4 P1 ihracat-detay-11 kök neden düzeltmesi: "Fatura & kur" boş durumu her zaman "üstteki
  // 'Faturaya bağla' eylemiyle bağlanır" diyordu, ama o düğme (shipment-actions.tsx) yalnızca
  // status ∈ {shipped, delivered} VE bağlanabilecek fatura adayı varken render edilir — ör. 'customs'
  // durumunda düğme yok, boş durum kullanıcıyı var olmayan bir eyleme yönlendiriyordu. Aynı koşulu
  // burada tekrarlamak yerine tek doğruluk kaynağı: `canLinkInvoice`.
  const canLinkInvoice = !shipment.invoiceId && ['shipped', 'delivered'].includes(shipment.status) && invoiceCandidates.length > 0;

  return (
    <>
      <PageHeader
        eyebrow="İhracat sevkiyatı"
        title={<span className="font-mono">{shipment.docNo}</span>}
        description={`${partner?.name ?? 'Cari yok'} · ${shipment.destinationCountry}${order ? ` · ${order.docNo}` : ''}`}
        actions={canManage ? <ShipmentActions shipmentId={shipment.id} status={shipment.status} regime={shipment.regime} deliveryId={shipment.deliveryId} invoiceId={shipment.invoiceId} deliveryCandidates={deliveryCandidates} invoiceCandidates={invoiceCandidates} customsDeclarationNo={shipment.customsDeclarationNo} etgbNo={shipment.etgbNo} /> : undefined}
      >
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <StatusBadge status={shipment.status} kind="export" size="md" />
          <span className="text-muted-foreground">{REGIME_LABEL[shipment.regime] ?? shipment.regime}</span>
          <span className="text-muted-foreground">Belgeler: {progress.done}/{progress.total}</span>
          <MoneyCell value={shipment.amountTry} className="ml-auto text-base font-semibold" />
        </div>
      </PageHeader>

      {chain.upstream.length || chain.downstream.length ? (
        <div className="mb-6">
          <DocumentChain
            upstream={chain.upstream}
            current={{ type: 'export_shipment', id: shipment.id, docNo: shipment.docNo, status: shipment.status, date: shipment.proformaDate ? new Date(shipment.proformaDate) : shipment.createdAt, amount: shipment.amountTry, currency: 'TRY', partnerName: partner?.name ?? null }}
            downstream={chain.downstream}
          />
        </div>
      ) : null}

      <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <LogisticsPanel
          shipmentId={shipment.id} incoterm={shipment.incoterm} incotermPlace={shipment.incotermPlace} destinationCountry={shipment.destinationCountry}
          portOfLoading={shipment.portOfLoading} portOfDischarge={shipment.portOfDischarge} transportMode={shipment.transportMode} carrier={shipment.carrier}
          trackingNo={shipment.trackingNo} etd={shipment.etd} eta={shipment.eta} editable={canManage}
        />
        <div className="rounded-lg border border-border/60 p-4">
          <h3 className="mb-3 text-[13px] font-semibold">Proforma &amp; gümrük</h3>
          <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
            <div>
              <div className="text-xs text-muted-foreground">Proforma no</div>
              <div className="text-[13px] font-medium">{shipment.proformaNo ?? <span className="font-normal text-muted-foreground">—</span>}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Proforma tarihi</div>
              <div className="text-[13px] font-medium">{shipment.proformaDate ? formatDate(shipment.proformaDate) : <span className="font-normal text-muted-foreground">—</span>}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Proforma tutarı</div>
              <div className="text-[13px] font-medium"><MoneyCell value={shipment.proformaAmount} currency={shipment.currency} /></div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">{shipment.regime === 'etgb' ? 'ETGB no' : 'Gümrük beyanname no'}</div>
              <div className="text-[13px] font-medium">{(shipment.regime === 'etgb' ? shipment.etgbNo : shipment.customsDeclarationNo) ?? <span className="font-normal text-muted-foreground">—</span>}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Gümrük tarihi</div>
              <div className="text-[13px] font-medium">{shipment.customsDate ? formatDate(shipment.customsDate) : <span className="font-normal text-muted-foreground">—</span>}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Kap / palet</div>
              {/* Tur 5 P2 ihracat-detay-15 kök neden düzeltmesi: aynı panelde boş alanlar ve sıfır tutar
                  soluk '—'/'€0,00' iken kap sayısı 0 olduğunda tam kontrastta '0 kap' basılıyordu — dolu
                  sevkiyattaki '1 kap · 1 palet' ile de farklı gramer taşıyordu (palet 0 iken ikinci parça
                  hiç yok). packageCount boş/0 iken diğer boş alanlarla aynı soluk '—'; doluysa tek gramer:
                  her zaman "X kap · Y palet" (palet de en az kap kadar 0 gösterilir). */}
              <div className="text-[13px] font-medium">
                {!shipment.packageCount ? (
                  <span className="font-normal text-muted-foreground">—</span>
                ) : (
                  `${shipment.packageCount} kap · ${shipment.palletCount ?? 0} palet`
                )}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Net / brüt ağırlık</div>
              <div className="text-[13px] font-medium">{weightCell(shipment.netWeightKg)} / {weightCell(shipment.grossWeightKg)}</div>
            </div>
          </div>
        </div>
      </div>

      <Tabs defaultValue="lines" className="gap-4">
        <TabsList variant="line" className="w-full flex-nowrap justify-start overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [mask-image:linear-gradient(to_right,#000_calc(100%-20px),transparent)]">
          <TabsTrigger value="lines" className="shrink-0 px-3 text-[13px]">Sipariş satırları</TabsTrigger>
          <TabsTrigger value="packing" className="shrink-0 px-3 text-[13px]">Çeki listesi</TabsTrigger>
          <TabsTrigger value="documents" className="shrink-0 px-3 text-[13px]">Belgeler</TabsTrigger>
          <TabsTrigger value="invoice" className="shrink-0 px-3 text-[13px]">Fatura &amp; kur</TabsTrigger>
        </TabsList>

        <TabsContent value="lines">
          <OrderLinesTable lines={orderLines} currency={order?.currency} />
        </TabsContent>

        <TabsContent value="packing">
          <PackingListTable packages={packages} />
        </TabsContent>

        <TabsContent value="documents">
          <DocumentsTable documents={documents.map((d) => ({ id: d.id, shipmentId: shipment.id, shipmentDocNo: shipment.docNo, partnerName: partner?.name ?? '', code: d.code, name: d.name, status: d.status, docNo: d.docNo, dueDate: d.dueDate, responsibleName: d.responsibleName, shipmentStatus: shipment.status }))} responsibleUsers={responsibleUsers} />
        </TabsContent>

        <TabsContent value="invoice">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-lg border border-border/60 p-4">
              <h3 className="mb-3 text-[13px] font-semibold">İhracat faturası</h3>
              {invoice ? (
                <div className="space-y-3">
                  {/* Tur 13 P1 ihracat-detay-22 ikizi: bu bağlantı ihracat-detay-22 ile aynı kusuru
                      taşıyordu (390px'te 137x19,5px, renk gövde metniyle aynı, tek işaret hover:underline
                      — dokunmatikte hiç tetiklenmiyor). Satır 246'daki "Bağlı irsaliye" kalıbıyla aynı
                      düzeltme: link satırın tamamını kaplıyor (min-h-11 ile ≥44px dokunma hedefi) ve
                      doküman no kalıcı olarak text-primary + alt çizgi ile işaretli. */}
                  {canOpenInvoice ? (
                    <Link
                      href={`/muhasebe/faturalar/${invoice.id}`}
                      className="-mx-1 flex min-h-11 items-center justify-between gap-2 rounded-md px-1 font-mono text-[13px] hover:bg-accent/40"
                    >
                      <span className="flex items-center gap-1.5 text-primary underline decoration-border underline-offset-2">
                        <FileText className="size-3.5 text-muted-foreground" /> {invoice.docNo}
                      </span>
                      <StatusBadge status={invoice.status} kind="invoice" />
                    </Link>
                  ) : (
                    <div className="flex min-h-11 items-center justify-between gap-2 font-mono text-[13px]">
                      <span className="flex items-center gap-1.5">
                        <FileText className="size-3.5 text-muted-foreground" /> {invoice.docNo}
                      </span>
                      <StatusBadge status={invoice.status} kind="invoice" />
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-3 text-[13px]">
                    <div>
                      <div className="text-xs text-muted-foreground">Tutar</div>
                      <MoneyCell value={invoice.grandTotal} currency={invoice.currency} />
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground">TL karşılığı</div>
                      <MoneyCell value={invoice.grandTotalTry} />
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground">Kur</div>
                      <div className="font-mono tabular-nums">{formatRate(invoice.exchangeRate)}</div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground">Vade</div>
                      <div>{formatDate(invoice.dueDate)}</div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground">Tahsil edilen</div>
                      <MoneyCell value={invoice.paidAmount} currency={invoice.currency} />
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground">Kalan</div>
                      <MoneyCell value={invoice.residual} currency={invoice.currency} muted={D(invoice.residual).lte(0)} />
                    </div>
                  </div>
                </div>
              ) : (
                <EmptyState
                  compact
                  title="Henüz bağlı fatura yok"
                  description={
                    canLinkInvoice
                      ? 'Sevkiyat sipariş/irsaliye üzerinden faturalandıktan sonra üstteki “Faturaya bağla” eylemiyle bağlanır.'
                      : 'Sevkiyat yüklendikten (Yüklendi/Teslim edildi) ve faturalandıktan sonra buraya bağlanır.'
                  }
                />
              )}
            </div>
            <div className="rounded-lg border border-border/60 p-4">
              <h3 className="mb-3 text-[13px] font-semibold">Kur bilgisi</h3>
              <div className="grid grid-cols-2 gap-3 text-[13px]">
                <div>
                  <div className="text-xs text-muted-foreground">Para birimi</div>
                  <div className="font-medium">{shipment.currency}</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Kur (TCMB)</div>
                  <div className="font-mono tabular-nums">{formatRate(shipment.exchangeRate)}</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Kur tarihi</div>
                  <div>{shipment.exchangeRateDate ? formatDate(shipment.exchangeRateDate) : '—'}</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">TL karşılığı</div>
                  <MoneyCell value={shipment.amountTry} />
                </div>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                Kur farkı (lehte/aleyhte) faturanın kur tarihi ile tahsilat kuru arasındaki farktan tahsilat kaydında otomatik üretilir (646/656) — bkz. fatura detayındaki yevmiye fişi.
              </p>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {delivery ? (
        <div className="mt-6 rounded-lg border border-border/60 p-4">
          <h3 className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold"><Package className="size-3.5 text-muted-foreground" /> Bağlı irsaliye</h3>
          {/* Tur 11 P1 ihracat-detay-22 kök neden düzeltmesi: sevkiyatı kaynak irsaliyeye bağlayan TEK
              bağlantı 390px'te 109x20px'e sıkışıyordu (dikey dolgu yok, min-height yok) ve dokunmatikte
              bağlantı olduğuna dair hiçbir işaret taşımıyordu (renk gövde metniyle aynı, tek işaret
              hover:underline — globals.css:10'daki @custom-variant hover, (hover:hover) and (pointer:fine)
              altında olduğu için dokunmatikte hiç tetiklenmiyor). Link artık satırın tamamını kaplıyor
              (min-h-11 ile ≥44px dokunma hedefi) ve doküman no kalıcı olarak text-primary + alt çizgi ile
              işaretli — hover'a bağlı tek işaret bırakılmadı. */}
          {canOpenDelivery ? (
            <Link
              href={`/depo/sevkiyat/${delivery.id}`}
              className="-mx-1 flex min-h-11 items-center justify-between gap-2 rounded-md px-1 font-mono text-[13px] hover:bg-accent/40"
            >
              <span className="text-primary underline decoration-border underline-offset-2">{delivery.docNo}</span>
              <StatusBadge status={delivery.status} kind="delivery" />
            </Link>
          ) : (
            <div className="flex min-h-11 items-center justify-between gap-2 font-mono text-[13px]">
              <span>{delivery.docNo}</span>
              <StatusBadge status={delivery.status} kind="delivery" />
            </div>
          )}
        </div>
      ) : null}
    </>
  );
}
