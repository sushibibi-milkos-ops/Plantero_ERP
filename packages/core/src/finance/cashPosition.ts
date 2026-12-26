import { asc, eq } from 'drizzle-orm';
import { bankAccounts, type DbOrTx } from '@plantero/db';
import { D, sum, toDb } from '../money.js';
import { addDays, businessDate } from '../dates.js';

/** Bundan eski bakiye ekranda uyarılır */
export const STALE_BALANCE_DAYS = 7;

export type CashAccount = { code: string; bankName: string; currency: string; balance: string; balanceDate: string | null };

export type CashPosition = {
  /** Aktif TL hesaplarının toplamı; hiçbir bakiye bilinmiyorsa null (0 varsayılmaz) */
  total: string | null;
  /** Toplama giren hesapların en yeni bakiye tarihi (Istanbul günü) */
  asOf: string | null;
  staleAccounts: CashAccount[];
  /** Bakiye tarihi olmayan TL hesapları. `balance` sıfır değilse yine de toplama girer. */
  missingAccounts: CashAccount[];
  /** Sıfırdan farklı bakiyeli döviz hesapları; toplama girmez */
  foreignAccounts: CashAccount[];
};

type ActiveAccountRow = Pick<typeof bankAccounts.$inferSelect, 'code' | 'bankName' | 'currency' | 'statementBalance' | 'statementBalanceAt'>;

/** Yalnızca aktif hesap satırları verilmelidir */
export function summarizeCashPosition(rows: ActiveAccountRow[], today: string = businessDate(new Date())): CashPosition {
  const accounts: CashAccount[] = rows.map((r) => ({
    code: r.code, bankName: r.bankName, currency: r.currency, balance: toDb(r.statementBalance),
    balanceDate: r.statementBalanceAt ? businessDate(r.statementBalanceAt) : null,
  }));
  const tryAccounts = accounts.filter((a) => a.currency === 'TRY');
  // Tarihsiz ama sıfırdan farklı bakiye sessizce düşürülmez; tarihsiz sıfır ise "hiç ekstre yok" demektir.
  const included = tryAccounts.filter((a) => a.balanceDate !== null || !D(a.balance).isZero());
  const staleBefore = addDays(today, -STALE_BALANCE_DAYS);
  const dates = included.flatMap((a) => (a.balanceDate ? [a.balanceDate] : [])).sort();
  return {
    total: included.length ? toDb(sum(included.map((a) => a.balance))) : null,
    asOf: dates.at(-1) ?? null,
    staleAccounts: included.filter((a) => a.balanceDate !== null && a.balanceDate < staleBefore),
    missingAccounts: tryAccounts.filter((a) => a.balanceDate === null),
    foreignAccounts: accounts.filter((a) => a.currency !== 'TRY' && !D(a.balance).isZero()),
  };
}

/** Eldeki nakit: banka hesaplarının son ekstre bakiyeleri (nakit akışı ve tahminlerin başlangıcı) */
export async function getCashPosition(tx: DbOrTx, opts: { today?: string } = {}): Promise<CashPosition> {
  const rows = await tx.select().from(bankAccounts).where(eq(bankAccounts.isActive, true)).orderBy(asc(bankAccounts.code));
  return summarizeCashPosition(rows, opts.today);
}
