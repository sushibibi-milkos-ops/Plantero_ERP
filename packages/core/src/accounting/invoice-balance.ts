import { and, eq, inArray, ne } from 'drizzle-orm';
import type Decimal from 'decimal.js';
import { invoices, documentLinks, type DbOrTx } from '@plantero/db';
import { D, toDb, round4, ZERO } from '../money.js';
import { NotFoundError } from '../auth/errors.js';
import type { ActorCtx } from '../types.js';

type Invoice = typeof invoices.$inferSelect;

/** Faturanın iptal edilmemiş iadesi. Bir faturaya en fazla bir iade kesilir (`createCreditNote`). */
export async function getActiveCreditNote(tx: DbOrTx, invoiceId: string): Promise<Invoice | null> {
  const [row] = await tx
    .select({ note: invoices })
    .from(documentLinks)
    .innerJoin(invoices, eq(invoices.id, documentLinks.targetId))
    .where(and(
      eq(documentLinks.sourceType, 'invoice'), eq(documentLinks.sourceId, invoiceId), eq(documentLinks.targetType, 'invoice'),
      inArray(invoices.kind, ['sales_return', 'purchase_return']), ne(invoices.status, 'cancelled'),
    ))
    .limit(1);
  return row?.note ?? null;
}

/** İade faturasının kaynağı; iade değilse null */
export async function getCreditNoteSourceId(tx: DbOrTx, noteId: string): Promise<string | null> {
  const [row] = await tx
    .select({ id: documentLinks.sourceId })
    .from(documentLinks)
    .where(and(eq(documentLinks.sourceType, 'invoice'), eq(documentLinks.targetType, 'invoice'), eq(documentLinks.targetId, noteId)))
    .limit(1);
  return row?.id ?? null;
}

/**
 * Faturaları kimlik sırasıyla kilitler. Aynı faturalara dokunan işlemler hep aynı sırayı izlesin,
 * birbirini beklerken kilitlenmesin; iade her zaman kaynağından sonra kilitlenir.
 */
export async function lockInvoices(tx: DbOrTx, ids: string[]): Promise<void> {
  if (!ids.length) return;
  await tx.select({ id: invoices.id }).from(invoices).where(inArray(invoices.id, ids)).orderBy(invoices.id).for('update');
}

function statusFor(residual: Decimal, paid: Decimal): 'paid' | 'partially_paid' | 'posted' {
  // I10: en küçük pozitif bakiye de açık kalır; tahsis toleransı durumu belirlemez.
  if (residual.lte(0)) return 'paid';
  return paid.gt(0) ? 'partially_paid' : 'posted';
}

/**
 * Faturanın ödenen, kalan ve durum alanlarını yazan tek yer (I10).
 *
 * İade, kaynak faturanın ödenmemiş kısmını kapatır (mahsup). Önceden ödenmiş kısım iadenin kalanı olarak
 * açık durur: satışta müşteriye borç, alışta tedarikçiden alacaktır. Mahsup tutarı saklanmaz, her seferinde
 * kaynağın ödenen tutarından bulunur. Bu yüzden iade kesilince, iade iptal edilince ve tahsilat girilip geri
 * alınınca bu fonksiyon kaynak faturayla çağrılmalıdır. Cari hesabı iadenin kendi fişi kapatır; burada fiş atılmaz.
 */
export async function updateInvoiceBalance(tx: DbOrTx, invoiceId: string, ctx: ActorCtx, opts: { paidAmount?: Decimal } = {}): Promise<Invoice> {
  const [invoice] = await tx.select().from(invoices).where(eq(invoices.id, invoiceId)).limit(1).for('update');
  if (!invoice) throw new NotFoundError('Fatura', invoiceId);

  const floor = (v: Decimal) => (v.lt(0) ? ZERO : round4(v));
  const paid = floor(opts.paidAmount ?? D(invoice.paidAmount));
  const unpaid = floor(D(invoice.grandTotal).minus(paid));
  const note = await getActiveCreditNote(tx, invoiceId);
  const offset = note ? unpaid : ZERO;
  const residual = unpaid.minus(offset);

  const [updated] = await tx
    .update(invoices)
    .set({ paidAmount: toDb(paid), residual: toDb(residual), status: statusFor(residual, paid), updatedBy: ctx.userId ?? null })
    .where(eq(invoices.id, invoiceId))
    .returning();

  if (note) {
    const notePaid = D(note.paidAmount);
    const noteResidual = floor(D(note.grandTotal).minus(notePaid).minus(offset));
    await tx.update(invoices).set({ residual: toDb(noteResidual), status: statusFor(noteResidual, notePaid), updatedBy: ctx.userId ?? null }).where(eq(invoices.id, note.id));
  }
  return updated!;
}
