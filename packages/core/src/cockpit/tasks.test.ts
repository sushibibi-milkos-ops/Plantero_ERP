import { randomUUID } from 'node:crypto';
import { describe, it, expect } from 'vitest';
import { db, approvals, deliveries,invoices, loans, loanInstallments, opportunities, opportunityStages, salesChannels, salesOrders, type Tx } from '@plantero/db';
import { withRollback, seedBase, suffix, type Base } from '../__tests__/helpers.js';
import {
  countShippedOn, getApprovalTasks, getDueFollowUps, getLateOrders, getOverdueReceivables, getPendingDeliveries, getPendingOrders, getUpcomingPayments,
} from './tasks.js';

// Yerel verinin olamayacağı uzak bir "bugün": tarihe bağlı listeler yalnızca testin kayıtlarını görür
const TODAY = '2001-03-10';

async function orderFactory(tx: Tx, b: Base) {
  const [channel] = await tx.insert(salesChannels).values({ code: `TSK-${b.s}`, name: `İş ${b.s}`, kind: 'wholesale' }).returning();
  return async (values: Partial<typeof salesOrders.$inferInsert> & { orderDate: string }) => {
    const [row] = await tx.insert(salesOrders)
      .values({
        docType: 'order', docNo: `SO-TEST-${suffix()}`, status: 'confirmed', partnerId: b.customer.id, channelId: channel!.id, warehouseId: b.wh.id,
        grandTotal: '100', ...values,
      })
      .returning();
    return row!;
  };
}

describe('cockpit/tasks — geciken ve onay bekleyen siparişler', () => {
  it('teslim tarihi bugün olan geciken sayılmaz, dün olan 1 gün gecikmiştir', async () => {
    await withRollback(async (tx) => {
      const make = await orderFactory(tx, await seedBase(tx));
      await make({ orderDate: '2001-03-01', requestedDeliveryDate: TODAY });
      const late = await make({ orderDate: '2001-03-01', requestedDeliveryDate: '2001-03-09' });

      const result = await getLateOrders(tx, TODAY);
      expect(result.total).toBe(1);
      expect(result.items[0]).toMatchObject({ id: late.id, dueDate: '2001-03-09', daysLate: 1 });
    });
  });

  it('teslim tarihi yoksa sipariş tarihinden 3 gün sonrası teslim tarihidir', async () => {
    await withRollback(async (tx) => {
      const make = await orderFactory(tx, await seedBase(tx));
      await make({ orderDate: '2001-03-07' });
      const late = await make({ orderDate: '2001-03-06' });

      const result = await getLateOrders(tx, TODAY);
      expect(result.total).toBe(1);
      expect(result.items[0]).toMatchObject({ id: late.id, dueDate: '2001-03-09', daysLate: 1 });
    });
  });

  it('kısmen gönderilen girer; taslak, gönderilmiş, iptal ve teklif girmez; ilk 3 en eskiden başlar', async () => {
    await withRollback(async (tx) => {
      const make = await orderFactory(tx, await seedBase(tx));
      const partial = await make({ orderDate: '2001-02-01', status: 'partially_delivered' });
      for (const status of ['draft', 'delivered', 'invoiced', 'closed', 'cancelled'] as const) await make({ orderDate: '2001-02-01', status });
      await make({ orderDate: '2001-02-01', docType: 'quotation' });
      for (const orderDate of ['2001-02-02', '2001-02-03', '2001-02-04']) await make({ orderDate });

      const result = await getLateOrders(tx, TODAY);
      expect(result.total).toBe(4);
      expect(result.items).toHaveLength(3);
      expect(result.items[0]!.id).toBe(partial.id);
    });
  });

  it('onay bekleyen yalnızca taslak siparişlerdir', async () => {
    await withRollback(async (tx) => {
      const make = await orderFactory(tx, await seedBase(tx));
      const before = await getPendingOrders(tx);
      const draft = await make({ orderDate: '1999-01-01', status: 'draft' });
      await make({ orderDate: '1999-01-01', status: 'confirmed' });
      await make({ orderDate: '1999-01-01', status: 'draft', docType: 'quotation' });

      const after = await getPendingOrders(tx);
      expect(after.total).toBe(before.total + 1);
      expect(after.items[0]).toMatchObject({ id: draft.id, orderDate: '1999-01-01' });
    });
  });
});

describe('cockpit/tasks — dönülecek talepler', () => {
  it('sonraki adımı bugün ya da geçmiş olan açık talepler', async () => {
    await withRollback(async (tx) => {
      const s = suffix();
      const [open] = await tx.insert(opportunityStages).values({ code: `O-${s}`, name: 'Açık' }).returning();
      const [won] = await tx.insert(opportunityStages).values({ code: `W-${s}`, name: 'Kazanıldı', isWon: true }).returning();
      const make = async (nextActivityDate: string, extra: Partial<typeof opportunities.$inferInsert> = {}) => {
        const [row] = await tx.insert(opportunities)
          .values({ docNo: `OPP-TEST-${suffix()}`, title: 'Talep', contactName: 'Ayşe', stageId: open!.id, nextActivityDate, ...extra })
          .returning();
        return row!;
      };
      const today = await make(TODAY);
      const past = await make('2001-03-06');
      await make('2001-03-11');
      await make(TODAY, { closedAt: new Date() });
      await make(TODAY, { stageId: won!.id });

      const result = await getDueFollowUps(tx, TODAY);
      expect(result.total).toBe(2);
      expect(result.items.map((i) => [i.id, i.daysLate, i.partnerName])).toEqual([[past.id, 4, 'Ayşe'], [today.id, 0, 'Ayşe']]);
    });
  });
});

describe('cockpit/tasks — çıkış fişleri', () => {
  it('kargoya verilmemiş fişler sayılır; siparişsiz fiş ve aynı siparişin iki fişi ayrı satırdır', async () => {
    await withRollback(async (tx) => {
      const b = await seedBase(tx);
      const order = await (await orderFactory(tx, b))({ orderDate: TODAY });
      const before = await getPendingDeliveries(tx, TODAY);
      const make = (values: Partial<typeof deliveries.$inferInsert>) =>
        tx.insert(deliveries).values({ docNo: `DN-TEST-${suffix()}`, partnerId: b.customer.id, warehouseId: b.wh.id, ...values }).returning();
      const [loose] = await make({ status: 'draft', scheduledDate: '1999-01-01' });
      await make({ status: 'reserved', salesOrderId: order.id, scheduledDate: '1999-01-02' });
      await make({ status: 'picking', salesOrderId: order.id, scheduledDate: '1999-01-03' });
      await make({ status: 'picked' });
      for (const status of ['shipped', 'delivered', 'cancelled'] as const) await make({ status });

      const after = await getPendingDeliveries(tx, TODAY);
      expect(after.total).toBe(before.total + 4);
      expect(after.items[0]).toMatchObject({ id: loose!.id, orderDocNo: null });
      expect(after.items[0]!.daysLate).toBeGreaterThan(700);
      expect(after.items.slice(1).map((i) => i.orderDocNo)).toEqual([order.docNo, order.docNo]);
    });
  });

  it('planlanan tarihi olmayan fiş siparişin teslim tarihine göre gecikir', async () => {
    await withRollback(async (tx) => {
      const b = await seedBase(tx);
      const make = await orderFactory(tx, b);
      const byGrace = await make({ orderDate: '2001-03-04' });
      const requested = await make({ orderDate: '2001-03-01', requestedDeliveryDate: '2001-03-09' });
      const notYet = await make({ orderDate: '2001-03-01', requestedDeliveryDate: '2001-03-20' });
      for (const o of [notYet, requested, byGrace]) {
        await tx.insert(deliveries).values({ docNo: `DN-TEST-${suffix()}`, partnerId: b.customer.id, warehouseId: b.wh.id, salesOrderId: o.id, status: 'reserved' });
      }

      const { items } = await getPendingDeliveries(tx, TODAY);
      expect(items.map((i) => [i.orderDocNo, i.daysLate])).toEqual([[byGrace.docNo, 3], [requested.docNo, 1], [notYet.docNo, 0]]);
    });
  });

  it('bugün gönderilen, İstanbul gün sınırıyla sayılır', async () => {
    await withRollback(async (tx) => {
      const b = await seedBase(tx);
      const day = '2091-03-10';
      const make = (status: 'shipped' | 'delivered' | 'cancelled', shippedAt: string) =>
        tx.insert(deliveries).values({ docNo: `DN-TEST-${suffix()}`, partnerId: b.customer.id, warehouseId: b.wh.id, status, shippedAt: new Date(shippedAt) });
      await make('shipped', '2091-03-09T21:00:00Z');
      await make('delivered', '2091-03-10T20:59:59Z');
      await make('shipped', '2091-03-09T20:59:59Z');
      await make('shipped', '2091-03-10T21:00:00Z');
      await make('cancelled', '2091-03-10T09:00:00Z');

      expect(await countShippedOn(tx, day)).toBe(2);
    });
  });
});

describe('cockpit/tasks — alacak ve ödemeler', () => {
  async function invoiceFactory(tx: Tx, b: Base, kind: 'sales' | 'purchase') {
    return async (dueDate: string, residual: string, extra: Partial<typeof invoices.$inferInsert> = {}) => {
      const [row] = await tx.insert(invoices)
        .values({
          docNo: `INV-TEST-${suffix()}`, kind, status: 'posted', partnerId: kind === 'sales' ? b.customer.id : b.supplier.id,
          invoiceDate: '2001-01-01', dueDate, grandTotal: residual, residual, ...extra,
        })
        .returning();
      return row!;
    };
  }

  it('geciken alacak: vadesi bugün olan girmez; TL toplamına döviz karışmaz', async () => {
    await withRollback(async (tx) => {
      const make = await invoiceFactory(tx, await seedBase(tx), 'sales');
      await make(TODAY, '999');
      const newest = await make('2001-03-09', '100');
      const oldest = await make('2001-03-01', '50', { currency: 'EUR' });
      await make('2001-03-05', '25', { status: 'partially_paid' });
      await make('2001-03-05', '0', { status: 'paid' });
      await make('2001-03-05', '70', { status: 'cancelled' });

      const result = await getOverdueReceivables(tx, TODAY);
      expect(result).toMatchObject({ total: 3, tryTotal: '125.0000', foreignCount: 1 });
      expect(result.items[0]).toMatchObject({ id: oldest.id, daysOverdue: 9, currency: 'EUR' });
      expect(result.items[2]).toMatchObject({ id: newest.id, daysOverdue: 1 });
    });
  });

  it('yaklaşan ödeme: geçmiş ve 7 gün içindeki taksitlerle alış faturaları; ödenmiş ve 8. gün girmez', async () => {
    await withRollback(async (tx) => {
      const b = await seedBase(tx);
      const [loan] = await tx.insert(loans).values({
        code: `L-${b.s}`, bankName: 'Test Banka', productName: 'Kredi', principal: '1000', openedAt: '2000-01-01', termMonths: 12,
        monthlyRatePct: '1', monthlyInstallment: '100', paymentDay: 1, remainingPrincipal: '1000', remainingInstallments: 4,
      }).returning();
      const installments = [['2001-03-01', 'scheduled'], ['2001-03-17', 'scheduled'], ['2001-03-18', 'scheduled'], ['2001-03-02', 'paid']] as const;
      await tx.insert(loanInstallments).values(installments.map(([dueDate, status], i) => ({
        loanId: loan!.id, seq: i + 1, dueDate, status, period: dueDate.slice(0, 7), installment: '100', interest: '10', principal: '90', remainingAfter: '0',
      })));
      const make = await invoiceFactory(tx, b, 'purchase');
      const bill = await make(TODAY, '40');
      await make('2001-03-12', '7', { currency: 'USD' });
      await make('2001-03-18', '500');
      await make('2001-03-12', '500', { status: 'draft' });

      const result = await getUpcomingPayments(tx, TODAY);
      expect(result).toMatchObject({ total: 4, tryTotal: '240.0000', foreignCount: 1 });
      expect(result.items.map((i) => [i.kind, i.dueDate, i.daysLate])).toEqual([['loan', '2001-03-01', 9], ['invoice', TODAY, 0], ['invoice', '2001-03-12', -2]]);
      expect(result.items[1]!.recordId).toBe(bill.id);
    });
  });

  it('kayıt yoksa toplam 0 değil null döner', async () => {
    expect(await getOverdueReceivables(db, '1990-01-01')).toEqual({ total: 0, items: [], tryTotal: null, foreignCount: 0 });
  });
});

describe('cockpit/tasks — onaylar', () => {
  it('yalnızca kişinin karar verebildikleri sayılır, en uzun bekleyen önce', async () => {
    await withRollback(async (tx) => {
      const only = (permission: string) => (code: string) => code === permission;
      const before = await getApprovalTasks(tx, only('purchasing.approve'));
      const make = async (kind: string, createdAt: string, title = `${kind} ${suffix()}`) => {
        const [row] = await tx.insert(approvals).values({ kind, refTable: 'test', refId: randomUUID(), title, createdAt: new Date(createdAt) }).returning();
        return row!;
      };
      await make('purchase_draft', '1999-01-02T00:00:00Z');
      const oldest = await make('purchase_draft', '1999-01-01T00:00:00Z');
      await make('count_variance', '1998-01-01T00:00:00Z');

      const after = await getApprovalTasks(tx, only('purchasing.approve'));
      expect(after.total).toBe(before.total + 2);
      expect(after.items[0]).toMatchObject({ id: oldest.id, similar: 1 });

      // Aynı başlık tek satır olur, toplam sayı değişmez
      await make('purchase_draft', '1999-01-03T00:00:00Z', oldest.title);
      const grouped = await getApprovalTasks(tx, only('purchasing.approve'));
      expect(grouped.total).toBe(before.total + 3);
      expect(grouped.items[0]).toMatchObject({ id: oldest.id, similar: 2 });
      expect(grouped.items[1]!.title).not.toBe(oldest.title);
      expect(await getApprovalTasks(tx, () => false)).toEqual({ total: 0, items: [] });
    });
  });
});
