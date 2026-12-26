import { describe, it, expect } from 'vitest';
import { invoices, salesChannels, type Tx } from '@plantero/db';
import { loadSalesHistory } from './forecast.js';
import { D, toDb, toDbRate, round4 } from '../money.js';
import { withRollback, seedBase, today, type Base } from '../__tests__/helpers.js';

/** `offset` ay önceki ayın `day`. günü (0 = bu ay) */
function monthDate(offset: number, day: number): string {
  const [y, m] = today().split('-').map(Number);
  return new Date(Date.UTC(y!, m! - 1 - offset, day)).toISOString().slice(0, 10);
}

type InvoiceSeed = { date: string; subtotal: string; vat: string; rate?: string } & Partial<Pick<typeof invoices.$inferInsert, 'kind' | 'status' | 'currency'>>;

async function addInvoice(tx: Tx, b: Base, channelId: string, no: number, seed: InvoiceSeed) {
  const rate = D(seed.rate ?? '1');
  const grand = D(seed.subtotal).plus(seed.vat);
  await tx.insert(invoices).values({
    docNo: `TAHMIN-${b.s}-${no}`, kind: seed.kind ?? 'sales', status: seed.status ?? 'posted', partnerId: b.customer.id, channelId,
    invoiceDate: seed.date, dueDate: seed.date, currency: seed.currency ?? 'TRY', exchangeRate: toDbRate(rate),
    subtotal: seed.subtotal, vatTotal: seed.vat, grandTotal: toDb(grand), grandTotalTry: toDb(round4(grand.mul(rate))), residual: toDb(grand),
  });
}

describe('finance/forecast — satış geçmişi', () => {
  it('KDV hariç TL toplar, iadeyi düşer; taslak, iptal ve bu ayın faturalarını saymaz', async () => {
    await withRollback(async (tx) => {
      const b = await seedBase(tx);
      const [channel] = await tx.insert(salesChannels).values({ code: `FC-${b.s}`, name: `Tahmin ${b.s}`, kind: 'wholesale' }).returning();
      const seeds: InvoiceSeed[] = [
        { date: monthDate(2, 1), subtotal: '1000', vat: '10' },
        { date: monthDate(1, 1), subtotal: '1000', vat: '10', status: 'paid' },
        { date: monthDate(1, 10), subtotal: '100', vat: '1', status: 'partially_paid', currency: 'EUR', rate: '40' },
        { date: monthDate(1, 12), subtotal: '200', vat: '2', kind: 'sales_return' },
        { date: monthDate(1, 15), subtotal: '9000', vat: '90', status: 'draft' },
        { date: monthDate(1, 15), subtotal: '9000', vat: '90', status: 'cancelled' },
        { date: monthDate(0, 1), subtotal: '9000', vat: '90' },
      ];
      for (const [i, seed] of seeds.entries()) await addInvoice(tx, b, channel!.id, i, seed);

      // Geçen ay: 1.000 + 100 EUR × 40 − 200
      expect(await loadSalesHistory(tx, { channelId: channel!.id })).toEqual([
        { period: monthDate(2, 1).slice(0, 7), amount: '1000.0000' },
        { period: monthDate(1, 1).slice(0, 7), amount: '4800.0000' },
      ]);
    });
  });
});
