import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { and, eq, sql } from 'drizzle-orm';
import { auditLog, exchangeRates, invoiceLines, invoices, journals, type Tx } from '@plantero/db';
import { createCreditNote, cancelInvoice, createExpensePurchaseInvoice, getAging } from './invoices.js';
import { getPartnerBalance, postJournalEntry } from './journal.js';
import { recordPayment, unapplyPayment, getOpenInvoicesForPartner } from '../finance/payments.js';
import { createDunningDraft, approveDunningDraft, findDueInvoices } from '../finance/dunning.js';
import { getOverdueReceivables, getUpcomingPayments } from '../cockpit/tasks.js';
import { nextDocNo } from '../sequences.js';
import { D, toDb, round4 } from '../money.js';
import { withRollback, seedBase, ctx, d, today, daysFromNow, expectReject, type Base } from '../__tests__/helpers.js';

const I10 = readFileSync(new URL('../../../db/src/checks/10_invoice_residual.sql', import.meta.url), 'utf8');

/** I10 denetimini aynı transaction içinde çalıştırır, yalnızca verilen faturaların ihlallerini döner */
async function i10Violations(tx: Tx, ids: string[]): Promise<unknown[]> {
  const rows = (await tx.execute(sql.raw(I10.replace(/;\s*$/, '')))) as unknown as Array<{ id: string }>;
  return [...rows].filter((r) => ids.includes(r.id));
}

async function setup(tx: Tx): Promise<Base> {
  const b = await seedBase(tx);
  for (const j of [
    { code: 'SAT', name: 'Satış Yevmiyesi', kind: 'sales' as const },
    { code: 'ALS', name: 'Alış Yevmiyesi', kind: 'purchase' as const },
    { code: 'BNK', name: 'Banka Yevmiyesi', kind: 'bank' as const },
    { code: 'KUR', name: 'Kur Farkı Yevmiyesi', kind: 'fx' as const },
  ]) await tx.insert(journals).values(j).onConflictDoNothing({ target: journals.code });
  return b;
}

/** Vadesi 10 gün geçmiş, KDV'siz satış faturası (fişiyle) */
async function overdueInvoice(tx: Tx, b: Base, total: string, currency = 'TRY', rate = '1') {
  const totalTry = round4(D(total).mul(D(rate)));
  const docNo = await nextDocNo(tx, 'INV', new Date());
  const [inv] = await tx.insert(invoices).values({
    docNo, kind: 'sales', status: 'posted', partnerId: b.customer.id, invoiceDate: daysFromNow(-40), dueDate: daysFromNow(-10),
    currency, exchangeRate: rate, subtotal: toDb(D(total)), vatTotal: '0', grandTotal: toDb(D(total)), grandTotalTry: toDb(totalTry), residual: toDb(D(total)),
  }).returning();
  await tx.insert(invoiceLines).values({
    invoiceId: inv!.id, description: 'Test', qty: '1.000', unitPrice: total, vatRate: '0', lineSubtotal: total, lineVat: '0', lineTotal: total, accountCode: '600',
  });
  const { vukId } = await postJournalEntry(tx, {
    ledger: 'both', journalCode: 'SAT', entryDate: new Date(), description: docNo, refType: 'invoice', refId: inv!.id, refNo: docNo, partnerId: b.customer.id,
    lines: [{ accountCode: '120', debit: totalTry, partnerId: b.customer.id }, { accountCode: '600', credit: totalTry }],
  }, ctx);
  await tx.update(invoices).set({ journalEntryId: vukId }).where(eq(invoices.id, inv!.id));
  return inv!;
}

const collect = (tx: Tx, b: Base, invoiceId: string, amount: string, currency = 'TRY') =>
  recordPayment(tx, { direction: 'inbound', partnerId: b.customer.id, paymentDate: today(), currency, amount: d(amount), allocations: [{ invoiceId, amount: d(amount) }] }, ctx);

async function balances(tx: Tx, id: string) {
  const [i] = await tx.select().from(invoices).where(eq(invoices.id, id));
  return { paid: i!.paidAmount, residual: i!.residual, status: i!.status };
}
const net = async (tx: Tx, partnerId: string) => (await getPartnerBalance(tx, partnerId)).net.toFixed(4);

describe('accounting/invoice-balance — iade mahsubu', () => {
  it('ödenmemiş satış faturası iade edilince ikisi de kapanır, alacak listelerinden düşer', async () => {
    await withRollback(async (tx) => {
      const b = await setup(tx);
      const source = await overdueInvoice(tx, b, '1000');
      const before = await getOverdueReceivables(tx, today());
      const { invoice: note } = await createCreditNote(tx, { invoiceId: source.id, reason: 'iade' }, ctx);

      expect(await balances(tx, source.id)).toEqual({ paid: '0.0000', residual: '0.0000', status: 'paid' });
      expect(note).toMatchObject({ residual: '0.0000', status: 'paid' });
      expect(await net(tx, b.customer.id)).toBe('0.0000');

      expect((await getAging(tx, { partnerId: b.customer.id })).rows).toHaveLength(0);
      expect(await findDueInvoices(tx, { partnerId: b.customer.id })).toHaveLength(0);
      expect(await getOpenInvoicesForPartner(tx, b.customer.id, 'inbound')).toHaveLength(0);
      expect((await getOverdueReceivables(tx, today())).total).toBe(before.total - 1);
      expect(await i10Violations(tx, [source.id, note.id])).toEqual([]);

      const audits = await tx.select().from(auditLog).where(and(eq(auditLog.tableName, 'invoices'), eq(auditLog.recordId, source.id), eq(auditLog.action, 'update')));
      expect(audits).toHaveLength(1);

      const err = await expectReject(tx, (sp) => collect(sp, b, source.id, '100'));
      expect(String((err as Error).message)).toMatch(/kalan tutarı/);
    });
  });

  it('kısmen tahsil edilmiş fatura: açık kısım kapanır, tahsil edilen tutar iadede müşteriye borç kalır', async () => {
    await withRollback(async (tx) => {
      const b = await setup(tx);
      const source = await overdueInvoice(tx, b, '1000');
      await collect(tx, b, source.id, '400');
      const { invoice: note } = await createCreditNote(tx, { invoiceId: source.id, reason: 'iade' }, ctx);

      expect(await balances(tx, source.id)).toEqual({ paid: '400.0000', residual: '0.0000', status: 'paid' });
      expect(note).toMatchObject({ residual: '400.0000', status: 'posted' });
      expect(await net(tx, b.customer.id)).toBe('-400.0000');
      expect(await i10Violations(tx, [source.id, note.id])).toEqual([]);

      // İadenin kalanı müşteriden istenecek tutar değildir
      expect(await getOpenInvoicesForPartner(tx, b.customer.id, 'inbound')).toHaveLength(0);
      const err = await expectReject(tx, (sp) => collect(sp, b, note.id, '400'));
      expect(String((err as Error).message)).toMatch(/tahsis edilemez/);
    });
  });

  it('tamamı tahsil edilmiş fatura iade edilir, sonra tahsilat geri alınır: fatura yeniden açılmaz, iade kapanır', async () => {
    await withRollback(async (tx) => {
      const b = await setup(tx);
      const source = await overdueInvoice(tx, b, '1000');
      const { payment } = await collect(tx, b, source.id, '1000');
      const { invoice: note } = await createCreditNote(tx, { invoiceId: source.id, reason: 'iade' }, ctx);
      expect(await balances(tx, source.id)).toEqual({ paid: '1000.0000', residual: '0.0000', status: 'paid' });
      expect(note).toMatchObject({ residual: '1000.0000', status: 'posted' });

      await unapplyPayment(tx, payment.id, ctx);
      expect(await balances(tx, source.id)).toEqual({ paid: '0.0000', residual: '0.0000', status: 'paid' });
      expect(await balances(tx, note.id)).toEqual({ paid: '0.0000', residual: '0.0000', status: 'paid' });
      expect(await net(tx, b.customer.id)).toBe('0.0000');
      expect(await i10Violations(tx, [source.id, note.id])).toEqual([]);
    });
  });

  it('iade iptal edilince fatura eski kalanıyla ve durumuyla yeniden açılır', async () => {
    await withRollback(async (tx) => {
      const b = await setup(tx);
      const source = await overdueInvoice(tx, b, '1000');
      await collect(tx, b, source.id, '400');
      const { invoice: note } = await createCreditNote(tx, { invoiceId: source.id, reason: 'iade' }, ctx);
      await cancelInvoice(tx, note.id, ctx);

      expect(await balances(tx, source.id)).toEqual({ paid: '400.0000', residual: '600.0000', status: 'partially_paid' });
      expect(await net(tx, b.customer.id)).toBe('600.0000');
      expect((await findDueInvoices(tx, { partnerId: b.customer.id })).map((r) => r.id)).toEqual([source.id]);
      expect(await i10Violations(tx, [source.id, note.id])).toEqual([]);
    });
  });

  it('dövizli fatura: mahsup döviz tutarı üzerinden yapılır', async () => {
    await withRollback(async (tx) => {
      const b = await setup(tx);
      await tx.insert(exchangeRates).values({ currency: 'EUR', rateDate: today(), buying: '45', selling: '45' })
        .onConflictDoUpdate({ target: [exchangeRates.currency, exchangeRates.rateDate], set: { buying: '45', selling: '45' } });
      const source = await overdueInvoice(tx, b, '100', 'EUR', '40');
      await collect(tx, b, source.id, '30', 'EUR');
      const { invoice: note } = await createCreditNote(tx, { invoiceId: source.id, reason: 'iade' }, ctx);

      expect(await balances(tx, source.id)).toEqual({ paid: '30.0000', residual: '0.0000', status: 'paid' });
      expect(note).toMatchObject({ currency: 'EUR', residual: '30.0000', status: 'posted' });
      // 30 EUR, faturanın kuruyla (40): kur farkı tahsilatın kendi fişinde kapanmıştır
      expect(await net(tx, b.customer.id)).toBe('-1200.0000');
      expect(await i10Violations(tx, [source.id, note.id])).toEqual([]);
    });
  });

  it('alış faturası iade edilince yaklaşan ödemelerden düşer', async () => {
    await withRollback(async (tx) => {
      const b = await setup(tx);
      const before = await getUpcomingPayments(tx, today());
      const { invoice: source } = await createExpensePurchaseInvoice(tx, {
        partnerId: b.supplier.id, dueDate: today(), lines: [{ description: 'Kira', accountCode: '770', amount: d('500') }],
      }, ctx);
      expect((await getUpcomingPayments(tx, today())).total).toBe(before.total + 1);

      const { invoice: note } = await createCreditNote(tx, { invoiceId: source.id, reason: 'iade' }, ctx);
      expect(await balances(tx, source.id)).toMatchObject({ residual: '0.0000', status: 'paid' });
      expect((await getUpcomingPayments(tx, today())).total).toBe(before.total);
      expect(await getOpenInvoicesForPartner(tx, b.supplier.id, 'outbound')).toHaveLength(0);
      expect(await net(tx, b.supplier.id)).toBe('0.0000');
      expect(await i10Violations(tx, [source.id, note.id])).toEqual([]);
    });
  });

  it('bekleyen hatırlatma taslağı, fatura iade edildikten sonra onaylanamaz', async () => {
    await withRollback(async (tx) => {
      const b = await setup(tx);
      const source = await overdueInvoice(tx, b, '1000');
      const draft = await createDunningDraft(tx, { invoiceId: source.id, partnerId: b.customer.id, level: 2, channel: 'email', subject: 'Konu', body: 'Metin', aiGenerated: false }, ctx);
      await tx.execute(sql`update dunning_actions set status = 'pending_approval' where id = ${draft.id}`);
      await createCreditNote(tx, { invoiceId: source.id, reason: 'iade' }, ctx);

      const err = await expectReject(tx, (sp) => approveDunningDraft(sp, draft.id, ctx));
      expect(String((err as Error).message)).toMatch(/tahsil edilecek tutarı kalmadı/);
    });
  });

  it('I10 denetimi mahsup edilmemiş iadeyi yakalar', async () => {
    await withRollback(async (tx) => {
      const b = await setup(tx);
      const source = await overdueInvoice(tx, b, '1000');
      await createCreditNote(tx, { invoiceId: source.id, reason: 'iade' }, ctx);
      await tx.update(invoices).set({ residual: '1000.0000', status: 'posted' }).where(eq(invoices.id, source.id));
      expect(await i10Violations(tx, [source.id])).toHaveLength(1);
    });
  });

  it('I10 denetimi tutarı kaynağından farklı iadeyi yakalar', async () => {
    await withRollback(async (tx) => {
      const b = await setup(tx);
      const source = await overdueInvoice(tx, b, '1000');
      await collect(tx, b, source.id, '1000');
      const { invoice: note } = await createCreditNote(tx, { invoiceId: source.id, reason: 'iade' }, ctx);
      await tx.update(invoices).set({ grandTotal: '700.0000', residual: '700.0000' }).where(eq(invoices.id, note.id));
      expect(await i10Violations(tx, [note.id])).toMatchObject([{ entity: 'credit_note_source_mismatch' }]);
    });
  });
});
