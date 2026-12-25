import { describe, it, expect } from 'vitest';
import { bankAccounts, type Tx } from '@plantero/db';
import { getCashPosition } from './cashPosition.js';
import { getBankSummary } from '../cockpit/kpis.js';
import { withRollback, suffix } from '../__tests__/helpers.js';

const TODAY = '2026-12-20';

/** Yerel veriden bağımsız olmak için mevcut hesaplar (geri alınan transaction içinde) pasifleştirilir */
async function onlyAccounts(tx: Tx, rows: Array<{ balance?: string; date?: string | null; currency?: string; isActive?: boolean }>) {
  await tx.update(bankAccounts).set({ isActive: false });
  const codes: string[] = [];
  for (const r of rows) {
    const code = `CP-${codes.length}-${suffix()}`;
    codes.push(code);
    await tx.insert(bankAccounts).values({
      code, bankName: 'Test Banka', accountCode: '102', currency: r.currency ?? 'TRY', isActive: r.isActive ?? true,
      statementBalance: r.balance ?? '0', statementBalanceAt: r.date ? new Date(`${r.date}T23:59:59+03:00`) : null,
    });
  }
  return codes;
}

describe('finance/cashPosition — getCashPosition', () => {
  it('yalnızca aktif TL hesaplarını toplar; döviz ayrı listelenir', async () => {
    await withRollback(async (tx) => {
      const [, , eur] = await onlyAccounts(tx, [
        { balance: '-1000.5000', date: '2026-12-18' },
        { balance: '250.2500', date: '2026-12-19' },
        { balance: '90', date: '2026-12-20', currency: 'EUR' },
        { balance: '0', date: null, currency: 'USD' },
        { balance: '5000', date: '2026-12-20', isActive: false },
      ]);
      const position = await getCashPosition(tx, { today: TODAY });
      expect(position).toMatchObject({ total: '-750.2500', asOf: '2026-12-19', staleAccounts: [], missingAccounts: [] });
      expect(position.foreignAccounts).toEqual([{ code: eur, bankName: 'Test Banka', currency: 'EUR', balance: '90.0000', balanceDate: '2026-12-20' }]);
      expect((await getBankSummary(tx)).totalTry).toBe('-750.2500');
    });
  });

  it('gerçek 0 bakiye bilinir; hiç ekstresi olmayan hesap eksik sayılır', async () => {
    await withRollback(async (tx) => {
      const [, empty] = await onlyAccounts(tx, [{ balance: '0', date: '2026-12-19' }, { balance: '0', date: null }]);
      const position = await getCashPosition(tx, { today: TODAY });
      expect(position.total).toBe('0.0000');
      expect(position.missingAccounts.map((a) => a.code)).toEqual([empty]);
    });
  });

  it('tarihsiz ama sıfırdan farklı bakiye toplama girer ve tarihsiz olarak işaretlenir', async () => {
    await withRollback(async (tx) => {
      const [undated] = await onlyAccounts(tx, [{ balance: '1250', date: null }]);
      const position = await getCashPosition(tx, { today: TODAY });
      expect(position).toMatchObject({ total: '1250.0000', asOf: null, staleAccounts: [] });
      expect(position.missingAccounts.map((a) => a.code)).toEqual([undated]);
    });
  });

  it('7 günlük bakiye güncel, 8 günlük eskidir', async () => {
    await withRollback(async (tx) => {
      const [, old] = await onlyAccounts(tx, [{ balance: '1', date: '2026-12-13' }, { balance: '2', date: '2026-12-12' }]);
      const position = await getCashPosition(tx, { today: TODAY });
      expect(position.staleAccounts.map((a) => a.code)).toEqual([old]);
      expect(position.asOf).toBe('2026-12-13');
    });
  });

  it('hesap ya da bilinen TL bakiyesi yoksa toplam 0 değil null döner', async () => {
    await withRollback(async (tx) => {
      await onlyAccounts(tx, []);
      expect(await getCashPosition(tx, { today: TODAY })).toEqual({ total: null, asOf: null, staleAccounts: [], missingAccounts: [], foreignAccounts: [] });
      await onlyAccounts(tx, [{ balance: '0', date: null }, { balance: '10', date: '2026-12-19', currency: 'EUR' }]);
      expect((await getCashPosition(tx, { today: TODAY })).total).toBeNull();
      expect((await getBankSummary(tx)).totalTry).toBe('0.0000');
    });
  });
});
