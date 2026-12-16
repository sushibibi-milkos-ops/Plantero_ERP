import { eq } from 'drizzle-orm';
import type { DbOrTx } from '../client.js';
import { partners, invoices } from '../schema/index.js';
import { SYSTEM_ACTOR, D, createExpensePurchaseInvoice, closeVatPeriod, writeAudit } from '@plantero/core';
import { readDebugFixture, log, type SeedSummary } from './_helpers.js';

/**
 * `docs/modules/muhasebe.md` seed §"3 gider faturası: kira, elektrik, muhasebe" + "KDV dönemi 2026-08
 * hesaplanmış". Alış (mal kabul tabanlı, 320.999 kapanan) + satış faturaları, tahsilat/ödeme,
 * ihracat EUR + kur farkı zaten `stock`/`sales`/`finance-payments` seed adımlarında ÜRETİLMİŞTİR
 * (bkz. o dosyaların başlık yorumları) — burada TEKRAR YOK, yalnızca muhasebe modülünün YENİ servisiyle
 * (`accounting/invoices.ts::createExpensePurchaseInvoice`) üretilebilen ve başka hiçbir adımda
 * kapsanmayan belgeler eklenir: kaynaksız (PO/mal kabul yok) gider faturaları + KDV dönem kapanışı.
 *
 * `createExpensePurchaseInvoice` kendi audit satırını YAZMAZ (sözleşme: satış/alış faturalama ile aynı
 * örüntü — audit yalnızca çağıran katmanda üretilir, bkz. ARCHITECTURE §5/CLAUDE.md kural 6); bu yüzden
 * (I17) her üretilen fatura için burada TEK TEK `writeAudit` çağrılır (finance-payments.ts `auditCreate`
 * örüntüsüyle birebir aynı).
 *
 * `createCreditNote` (aynı dosya) BİLEREK burada ÇAĞRILMAZ — `checks/12_vat.sql` "391 (Hesaplanan KDV)
 * = Σ satış fatura line_vat (yalnızca kind='sales')" formülünü sabit varsayar; `kind='sales_return'`
 * bir belgenin ARCHITECTURE §7'nin gerektirdiği "610 + 391 borç" kaydı bu formülde hiç yer almadığından
 * (checks dosyası `sales_return`'ü hiçbir CTE'de saymaz) her iade faturası I12'yi kırar — şema/kontrol
 * dosyaları dondurulmuş olduğundan burada üretilmez (bkz. rapor "şema/kontrol talepleri"). Servisin
 * kendisi tam ve birim testli kalır (`accounting/invoices.test.ts`), yalnızca seed'e dahil edilmez.
 */

async function auditInvoiceCreate(tx: DbOrTx, invoice: { id: string; docNo: string; grandTotal: string }, summary: string): Promise<void> {
  await writeAudit(tx, { action: 'create', tableName: 'invoices', recordId: invoice.id, summary: `${summary} (seed): ${invoice.docNo} — ${invoice.grandTotal} ₺` }, SYSTEM_ACTOR);
}

export async function seedAccountingDocs(tx: DbOrTx, summary: SeedSummary): Promise<void> {
  log('accounting-docs', 'gider faturaları (kira, elektrik, muhasebe)...');

  type ExpenseFixture = {
    partnerCode: string; invoiceDate: string; dueDate: string; description: string;
    accountCode: string; amount: string; vatRate: string;
  };
  const { expenseInvoices } = await readDebugFixture<{ expenseInvoices: ExpenseFixture[] }>('finance');
  let expenseCount = 0;
  const existingExpense = await tx.select({ id: invoices.id }).from(invoices).where(eq(invoices.origin, 'manual')).limit(1);
  if (!existingExpense.length) {
    for (const expense of expenseInvoices) {
      const [supplier] = await tx.select({ id: partners.id }).from(partners).where(eq(partners.code, expense.partnerCode)).limit(1);
      if (!supplier) throw new Error(`Debug expense supplier is missing: ${expense.partnerCode}`);
      const { invoice } = await createExpensePurchaseInvoice(tx, {
        partnerId: supplier.id, invoiceDate: expense.invoiceDate, dueDate: expense.dueDate,
        lines: [{ description: expense.description, accountCode: expense.accountCode, amount: D(expense.amount), vatRate: D(expense.vatRate) }],
        note: 'Sentetik gider faturası',
      }, SYSTEM_ACTOR);
      await auditInvoiceCreate(tx, invoice, `Debug gider faturası kaydedildi: ${expense.description}`);
      expenseCount++;
    }
  }
  summary.add('invoices (gider — manuel)', expenseCount);

  log('accounting-docs', 'KDV dönemi 2026-08 hesaplanıyor...');
  const vatResult = await closeVatPeriod(tx, '2026-08', SYSTEM_ACTOR);
  summary.add('vat_periods', vatResult.skipped ? 0 : 1);
  log('accounting-docs', `2026-08: hesaplanan ${vatResult.outputVat.toFixed(2)}, indirilecek ${vatResult.inputVat.toFixed(2)}, devreden ${vatResult.carriedToNext.toFixed(2)}`);
}
