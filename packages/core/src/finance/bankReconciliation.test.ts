import { readFile } from 'node:fs/promises';
import { describe, it, expect } from 'vitest';
import { eq, sql } from 'drizzle-orm';
import { journals, invoices, bankAccounts, bankTransactions, reconciliationMatches, auditLog, type Tx } from '@plantero/db';
import { postJournalEntry } from '../accounting/journal.js';
import { importStatement, runReconciliation, approveMatch, rejectMatch, manualMatch, findInvoiceCandidates, AUTO_APPLY_THRESHOLD } from './bankReconciliation.js';
import { withRollback, seedBase, ctx, d, today, daysFromNow, expectReject, type Base } from '../__tests__/helpers.js';
import { round4 } from '../money.js';
import { businessDate } from '../dates.js';

async function ensureJournals(tx: Tx) {
  for (const j of [
    { code: 'SAT', name: 'Satış Yevmiyesi', kind: 'sales' as const, defaultAccountCode: '600' },
    { code: 'BNK', name: 'Banka Yevmiyesi', kind: 'bank' as const, defaultAccountCode: '102' },
    { code: 'KUR', name: 'Kur Farkı Yevmiyesi', kind: 'fx' as const },
  ]) {
    await tx.insert(journals).values(j).onConflictDoNothing({ target: journals.code });
  }
}

async function makeInvoice(tx: Tx, opts: { partnerId: string; grandTotal: string; dueDate?: string }) {
  const grandTotal = round4(d(opts.grandTotal));
  const docNo = `TEST-INV-${Math.random().toString(36).slice(2, 8)}`;
  const [invoice] = await tx
    .insert(invoices)
    .values({
      docNo, kind: 'sales', status: 'posted', partnerId: opts.partnerId, invoiceDate: today(), dueDate: opts.dueDate ?? today(),
      currency: 'TRY', exchangeRate: '1', subtotal: grandTotal.toFixed(4), vatTotal: '0.0000', grandTotal: grandTotal.toFixed(4),
      grandTotalTry: grandTotal.toFixed(4), residual: grandTotal.toFixed(4), origin: 'manual',
    })
    .returning();
  await postJournalEntry(tx, {
    ledger: 'both', journalCode: 'SAT', entryDate: new Date(), description: `Test fatura ${docNo}`, refType: 'invoice', refId: invoice!.id,
    refNo: docNo, partnerId: opts.partnerId, lines: [{ accountCode: '120', debit: grandTotal, partnerId: opts.partnerId }, { accountCode: '600', credit: grandTotal }], origin: 'manual',
  }, ctx);
  return invoice!;
}

async function makeBankAccount(tx: Tx, code: string) {
  const [row] = await tx.insert(bankAccounts).values({ code, bankName: 'Test Banka', currency: 'TRY', accountCode: '102', connectorKind: 'manual' }).returning();
  return row!;
}

describe('finance/bankReconciliation', () => {
  it('importStatement: satırları içe aktarır, aynı externalRef ikinci kez tekrar edilmez', async () => {
    await withRollback(async (tx) => {
      const account = await makeBankAccount(tx, `BA-${Math.random().toString(36).slice(2, 6)}`);
      const line = { externalRef: 'EXT-001', txDate: today(), amount: d(1000), description: 'Test havale' };

      const first = await importStatement(tx, { bankAccountId: account.id, source: 'csv', lines: [line] }, ctx);
      expect(first.importedCount).toBe(1);
      expect(first.duplicateCount).toBe(0);

      const second = await importStatement(tx, { bankAccountId: account.id, source: 'csv', lines: [line] }, ctx);
      expect(second.importedCount).toBe(0);
      expect(second.duplicateCount).toBe(1);

      const rows = await tx.select().from(bankTransactions).where(eq(bankTransactions.bankAccountId, account.id));
      expect(rows).toHaveLength(1);

      // I17 (tur 15 P1 regresyon): importStatement'ın oluşturduğu her bank_transactions satırı kendi
      // kayıt-bazlı audit_log kaydına sahip olmalı (postStockMove örüntüsü — CORE katmanında yazılır).
      // Tekrarlanan (duplicate) çağrı ikinci bir audit satırı üretmemeli — tam olarak 1 satır beklenir.
      const audits = await tx.select().from(auditLog).where(eq(auditLog.recordId, rows[0]!.id));
      expect(audits).toHaveLength(1);
      expect(audits[0]!.tableName).toBe('bank_transactions');
      expect(audits[0]!.action).toBe('create');
    });
  });

  describe('importStatement: banka bakiyesi ve tarihi', () => {
    const newAccount = (tx: Tx) => makeBankAccount(tx, `BA-${Math.random().toString(36).slice(2, 8)}`);
    const readAccount = async (tx: Tx, id: string) => (await tx.select().from(bankAccounts).where(eq(bankAccounts.id, id)))[0]!;
    const statement = (tx: Tx, bankAccountId: string, closing: number, periodEnd: string | null, ref: string) =>
      importStatement(tx, {
        bankAccountId, source: 'mt940', periodEnd, openingBalance: d(0), closingBalance: d(closing),
        lines: [{ externalRef: ref, txDate: periodEnd ?? today(), amount: d(closing), description: ref }],
      }, ctx);

    it('daha yeni ekstre bakiyeyi ve tarihi günceller; tarih kapanış gününün Istanbul sonudur', async () => {
      await withRollback(async (tx) => {
        const account = await newAccount(tx);
        const first = await statement(tx, account.id, 100, daysFromNow(-10), 'A');
        const second = await statement(tx, account.id, 200, daysFromNow(-5), 'B');
        expect([first.balanceSkipped, second.balanceSkipped]).toEqual([false, false]);
        const row = await readAccount(tx, account.id);
        expect(row.statementBalance).toBe('200.0000');
        expect(row.statementBalanceAt!.toISOString()).toBe(new Date(`${daysFromNow(-5)}T23:59:59.999+03:00`).toISOString());
      });
    });

    it('eski ekstre hareketleri ekler ama bakiyeyi ezmez ve I66 ihlali oluşmaz', async () => {
      await withRollback(async (tx) => {
        const account = await newAccount(tx);
        await statement(tx, account.id, 200, daysFromNow(-5), 'YENI');
        const before = await readAccount(tx, account.id);
        const older = await statement(tx, account.id, 100, daysFromNow(-20), 'ESKI');
        expect(older).toMatchObject({ importedCount: 1, balanceSkipped: true });
        const after = await readAccount(tx, account.id);
        expect(after.statementBalance).toBe('200.0000');
        expect(after.statementBalanceAt).toEqual(before.statementBalanceAt);
        expect(after.lastSyncedAt).not.toBeNull();

        const check = await readFile(new URL('../../../db/src/checks/66_bank_statement_balance_integrity.sql', import.meta.url), 'utf-8');
        const rows = (await tx.execute(sql.raw(check))) as unknown as Array<{ id: string; entity: string }>;
        expect(rows.filter((r) => r.id === account.id)).toHaveLength(0);
      });
    });

    it('aynı kapanış tarihli ikinci yüklemede son yükleme geçerlidir', async () => {
      await withRollback(async (tx) => {
        const account = await newAccount(tx);
        await statement(tx, account.id, 100, daysFromNow(-3), 'A');
        const again = await statement(tx, account.id, 150, daysFromNow(-3), 'B');
        expect(again.balanceSkipped).toBe(false);
        expect((await readAccount(tx, account.id)).statementBalance).toBe('150.0000');
      });
    });

    it('kapanış bakiyesi yoksa (CSV) bakiye, tarih ve son senkron değişmez', async () => {
      await withRollback(async (tx) => {
        const account = await newAccount(tx);
        await statement(tx, account.id, 100, daysFromNow(-3), 'A');
        const before = await readAccount(tx, account.id);
        const csv = await importStatement(tx, { bankAccountId: account.id, source: 'csv', lines: [{ externalRef: 'CSV', txDate: today(), amount: d(5), description: 'CSV' }] }, ctx);
        expect(csv.balanceSkipped).toBe(false);
        expect(await readAccount(tx, account.id)).toEqual(before);
      });
    });

    it('kapanış tarihi bugünse bakiye tarihi ileri saate yazılmaz; dönem sonu verilmezse şu an yazılır', async () => {
      await withRollback(async (tx) => {
        for (const periodEnd of [today(), null]) {
          const account = await newAccount(tx);
          await statement(tx, account.id, 100, periodEnd, 'A');
          const at = (await readAccount(tx, account.id)).statementBalanceAt!;
          expect(at.getTime()).toBeLessThanOrEqual(Date.now());
          expect(businessDate(at)).toBe(today());
        }
      });
    });
  });

  it('I30 (tur 10 P1 regresyon): ekstre satırı para birimi banka hesabınınkinden farklıysa reddedilir', async () => {
    await withRollback(async (tx) => {
      const account = await makeBankAccount(tx, `BA-${Math.random().toString(36).slice(2, 6)}`); // TRY hesap
      const line = { externalRef: 'EXT-FX-001', txDate: today(), amount: d(100), currency: 'EUR', description: 'Yanlış para birimi' };

      const err = await expectReject(tx, (sp) => importStatement(sp, { bankAccountId: account.id, source: 'csv', lines: [line] }, ctx));
      expect(String((err as Error).message)).toMatch(/para birimi/);

      const rows = await tx.select().from(bankTransactions).where(eq(bankTransactions.bankAccountId, account.id));
      expect(rows).toHaveLength(0); // reddedildi, hiçbir satır yazılmadı
    });
  });

  it('findInvoiceCandidates: tutar + cari adı eşleşen fatura yüksek güvenle önerilir', async () => {
    await withRollback(async (tx) => {
      const b: Base = await seedBase(tx);
      await ensureJournals(tx);
      const invoice = await makeInvoice(tx, { partnerId: b.customer.id, grandTotal: '5000' });
      const account = await makeBankAccount(tx, `BA-${Math.random().toString(36).slice(2, 6)}`);
      const [bt] = await tx
        .insert(bankTransactions)
        .values({ bankAccountId: account.id, externalRef: 'EXT-CAND', txDate: today(), amount: '5000.0000', description: `Havale ${b.customer.name}` })
        .returning();

      const candidates = await findInvoiceCandidates(tx, bt!);
      expect(candidates.length).toBeGreaterThan(0);
      expect(candidates[0]!.invoiceId).toBe(invoice.id);
      expect(candidates[0]!.confidence).toBeGreaterThanOrEqual(AUTO_APPLY_THRESHOLD);
    });
  });

  it('runReconciliation: tek + yüksek güvenli aday otomatik uygulanır (auto_applied), fatura kapanır', async () => {
    await withRollback(async (tx) => {
      const b: Base = await seedBase(tx);
      await ensureJournals(tx);
      const invoice = await makeInvoice(tx, { partnerId: b.customer.id, grandTotal: '2500' });
      const account = await makeBankAccount(tx, `BA-${Math.random().toString(36).slice(2, 6)}`);
      await tx.insert(bankTransactions).values({ bankAccountId: account.id, externalRef: 'EXT-AUTO', txDate: today(), amount: '2500.0000', description: `Havale ${b.customer.name}` });

      const result = await runReconciliation(tx, { bankAccountId: account.id }, ctx);
      expect(result.autoApplied).toBe(1);
      expect(result.suggested).toBe(0);

      const [bt] = await tx.select().from(bankTransactions).where(eq(bankTransactions.bankAccountId, account.id));
      expect(bt!.status).toBe('matched');
      expect(bt!.matchedPaymentId).not.toBeNull();

      const [updatedInvoice] = await tx.select().from(invoices).where(eq(invoices.id, invoice.id));
      expect(updatedInvoice!.status).toBe('paid');

      const matches = await tx.select().from(reconciliationMatches).where(eq(reconciliationMatches.bankTransactionId, bt!.id));
      expect(matches).toHaveLength(1);
      expect(matches[0]!.status).toBe('auto_applied');

      // I17 (tur 15 P1 regresyon): otomatik uygulanan eşleşme kendi kayıt-bazlı audit_log kaydına sahip olmalı.
      const matchAudits = await tx.select().from(auditLog).where(eq(auditLog.recordId, matches[0]!.id));
      expect(matchAudits).toHaveLength(1);
      expect(matchAudits[0]!.tableName).toBe('reconciliation_matches');
      expect(matchAudits[0]!.action).toBe('create');
    });
  });

  it('runReconciliation: belirsiz/düşük güvenli aday öneri olarak bırakılır (suggested), onayla akışı tahsilatı üretir', async () => {
    // NOT: gerçek (seed edilmiş) veritabanına karşı çalıştığından, tutar penceresi içinde başka
    // faturalardan da zayıf adaylar sızabilir — bu yüzden "kendi" adayımızı invoiceIds ile buluyoruz,
    // ilk satırı varsaymıyoruz (bkz. rejectMatch testindeki not).
    await withRollback(async (tx) => {
      const b: Base = await seedBase(tx);
      await ensureJournals(tx);
      const invoice = await makeInvoice(tx, { partnerId: b.customer.id, grandTotal: '3000', dueDate: '2030-06-01' });
      const account = await makeBankAccount(tx, `BA-${Math.random().toString(36).slice(2, 6)}`);
      // Cari adı eşleşir (nameScore) ama tutar ±%5 içinde tam değil ve vade uzak ⇒ toplam güven <0.92
      // (otomatik uygulanmaz) — ama cari adı YALNIZCA bu carinin özel adı olduğundan diğer (seed) faturalar
      // arasında en yüksek skoru garantiler (kirlenmeye dayanıklı).
      await tx.insert(bankTransactions).values({ bankAccountId: account.id, externalRef: 'EXT-LOW', txDate: today(), amount: '3090.0000', description: `Havale ${b.customer.name}` });

      const result = await runReconciliation(tx, { bankAccountId: account.id }, ctx);
      expect(result.suggested).toBeGreaterThanOrEqual(1);
      expect(result.autoApplied).toBe(0);

      const [bt] = await tx.select().from(bankTransactions).where(eq(bankTransactions.bankAccountId, account.id));
      expect(bt!.status).toBe('suggested');

      const candidateMatches = await tx.select().from(reconciliationMatches).where(eq(reconciliationMatches.bankTransactionId, bt!.id));
      const match = candidateMatches.find((m) => m.invoiceIds?.[0] === invoice.id);
      expect(match).toBeTruthy();
      expect(match!.status).toBe('suggested');

      // I17 (tur 15 P1 regresyon): üretilen HER öneri (yalnızca sonradan onaylanan değil) kendi
      // kayıt-bazlı audit_log kaydına sahip olmalı — runReconciliation'ın suggested dalı.
      for (const m of candidateMatches) {
        const suggestAudits = await tx.select().from(auditLog).where(eq(auditLog.recordId, m.id));
        expect(suggestAudits).toHaveLength(1);
        expect(suggestAudits[0]!.tableName).toBe('reconciliation_matches');
        expect(suggestAudits[0]!.action).toBe('create');
      }

      const { paymentId } = await approveMatch(tx, match!.id, ctx);
      expect(paymentId).toBeTruthy();

      const [approvedMatch] = await tx.select().from(reconciliationMatches).where(eq(reconciliationMatches.id, match!.id));
      expect(approvedMatch!.status).toBe('approved');

      const [btAfter] = await tx.select().from(bankTransactions).where(eq(bankTransactions.id, bt!.id));
      expect(btAfter!.status).toBe('matched');
      expect(btAfter!.matchedPaymentId).toBe(paymentId);

      // I17: onay kararının kendi (ikinci) audit izi de olmalı — 'create' (öneri) + 'approve' (karar) = 2 satır.
      const auditsAfterApprove = await tx.select().from(auditLog).where(eq(auditLog.recordId, match!.id));
      expect(auditsAfterApprove).toHaveLength(2);
      expect(auditsAfterApprove.map((a) => a.action).sort()).toEqual(['approve', 'create']);
    });
  });

  it('rejectMatch: reddedilen tek öneri sonrası hareket unmatched kalır', async () => {
    // NOT: runReconciliation gerçek (seed edilmiş) veritabanına karşı skorlama yaptığından, düşük güvenli
    // bir aday senaryosunda başka faturalardan da zayıf aday sızabilir (istenen davranış — birden çok
    // öneri varsa biri reddedilince hareket unmatched'a dönmemeli). Bu test rejectMatch'in KENDİ mantığını
    // (tek öneri → red → unmatched) izole doğrular: öneri elle, tek satır olarak kurulur.
    await withRollback(async (tx) => {
      const b: Base = await seedBase(tx);
      const invoice = await makeInvoice(tx, { partnerId: b.customer.id, grandTotal: '9000', dueDate: today() });
      const account = await makeBankAccount(tx, `BA-${Math.random().toString(36).slice(2, 6)}`);
      const [bt] = await tx.insert(bankTransactions).values({ bankAccountId: account.id, externalRef: 'EXT-REJ', txDate: today(), amount: '9100.0000', status: 'suggested', description: 'Bilinmeyen' }).returning();
      const [match] = await tx
        .insert(reconciliationMatches)
        .values({ bankTransactionId: bt!.id, kind: 'invoice', status: 'suggested', partnerId: b.customer.id, invoiceIds: [invoice.id], allocations: [{ invoiceId: invoice.id, amount: '9000.0000' }], confidence: '0.5000', rationale: 'test', source: 'rule' })
        .returning();

      await rejectMatch(tx, match!.id, 'yanlış aday', ctx);

      const [btAfter] = await tx.select().from(bankTransactions).where(eq(bankTransactions.id, bt!.id));
      expect(btAfter!.status).toBe('unmatched');
      const [matchAfter] = await tx.select().from(reconciliationMatches).where(eq(reconciliationMatches.id, match!.id));
      expect(matchAfter!.status).toBe('rejected');

      // I17 (tur 15 P1 regresyon): red kararı kendi kayıt-bazlı audit_log kaydına sahip olmalı.
      const rejectAudits = await tx.select().from(auditLog).where(eq(auditLog.recordId, match!.id));
      expect(rejectAudits).toHaveLength(1);
      expect(rejectAudits[0]!.tableName).toBe('reconciliation_matches');
      expect(rejectAudits[0]!.action).toBe('reject');
    });
  });

  it('manualMatch: elle eşleştirme öneri beklemeden tahsilat üretir ve hareketi kapatır', async () => {
    await withRollback(async (tx) => {
      const b: Base = await seedBase(tx);
      await ensureJournals(tx);
      const invoice = await makeInvoice(tx, { partnerId: b.customer.id, grandTotal: '750' });
      const account = await makeBankAccount(tx, `BA-${Math.random().toString(36).slice(2, 6)}`);
      const [bt] = await tx.insert(bankTransactions).values({ bankAccountId: account.id, externalRef: 'EXT-MAN', txDate: today(), amount: '750.0000', description: 'İsimsiz havale' }).returning();

      const { paymentId } = await manualMatch(tx, bt!.id, { partnerId: b.customer.id, invoiceId: invoice.id, amount: d(750) }, ctx);
      expect(paymentId).toBeTruthy();

      const [btAfter] = await tx.select().from(bankTransactions).where(eq(bankTransactions.id, bt!.id));
      expect(btAfter!.status).toBe('matched');
      const [updatedInvoice] = await tx.select().from(invoices).where(eq(invoices.id, invoice.id));
      expect(updatedInvoice!.status).toBe('paid');

      // I17 (tur 15 P1 regresyon): elle eşleştirmenin oluşturduğu reconciliation_matches satırı da
      // kendi kayıt-bazlı audit_log kaydına sahip olmalı (yalnızca runReconciliation değil).
      const [manualMatchRow] = await tx.select().from(reconciliationMatches).where(eq(reconciliationMatches.bankTransactionId, bt!.id));
      const manualAudits = await tx.select().from(auditLog).where(eq(auditLog.recordId, manualMatchRow!.id));
      expect(manualAudits).toHaveLength(1);
      expect(manualAudits[0]!.tableName).toBe('reconciliation_matches');
      expect(manualAudits[0]!.action).toBe('create');
    });
  });
});
