import { describe, expect, it } from 'vitest';
import { makeCan } from '@/lib/nav';
import { buildKpiCards } from '../kpi-cards';
import type { HomeData } from '../queries';
import { buildTaskGroups } from '../task-groups';

const none: HomeData = {
  approvals: undefined, lateOrders: undefined, pendingOrders: undefined, followUps: undefined, deliveries: undefined, payments: undefined,
  receivables: undefined, sales: undefined, bank: undefined, shippedToday: undefined, cash: undefined,
};
const range = { from: '2026-11-27', to: '2026-12-26', period: '30g' as const };
const admin = makeCan(['admin'], []);
const empty = { total: 0, items: [] };
const lateOrder = { id: 'o1', docNo: 'SO-1', partnerName: 'Müşteri', amount: '10', currency: 'EUR', dueDate: '2026-12-22', daysLate: 4 };

describe('Ana Sayfa iş listeleri', () => {
  it('boş tür gösterilmez; hata veren tür "yüklenemedi" olarak kalır', () => {
    const groups = buildTaskGroups({ ...none, approvals: { ok: true, data: empty }, lateOrders: { ok: false } }, ['approvals', 'lateOrders'], admin);
    expect(groups.map((g) => [g.kind, g.failed])).toEqual([['lateOrders', true]]);
  });

  it('gecikme gün olarak, tutar kendi para biriminde yazılır', () => {
    const [group] = buildTaskGroups({ ...none, lateOrders: { ok: true, data: { total: 5, items: [lateOrder] } } }, ['lateOrders'], admin);
    expect(group!.total).toBe(5);
    expect(group!.rows[0]).toMatchObject({ href: '/satis/siparisler/o1', note: '4 gün gecikti', late: true, amount: { value: '10', currency: 'EUR' } });
  });

  it('başlığın söylediği ayrıntı tekrarlanmaz', () => {
    const talep = { id: 'f1', title: 'Demo Talep', partnerName: null, nextActivity: null, nextActivityDate: '2026-12-26', daysLate: 0 };
    const [group] = buildTaskGroups(
      { ...none, followUps: { ok: true, data: { total: 2, items: [talep, { ...talep, id: 'f2', nextActivity: 'Ara' }] } } },
      ['followUps'],
      admin,
    );
    expect(group!.rows.map((r) => r.meta)).toEqual([undefined, 'Ara']);
  });

  it('açılamayan sayfaya bağlantı verilmez', () => {
    const [group] = buildTaskGroups(
      { ...none, lateOrders: { ok: true, data: { total: 1, items: [lateOrder] } } },
      ['lateOrders'],
      makeCan(['ozel'], ['sales.order']),
    );
    expect(group!.rows[0]!.href).toBeUndefined();
    expect(group!.links).toEqual([]);
  });
});

describe('Ana Sayfa rakamları', () => {
  const sales = (orderCount: number, netRevenue: string) =>
    ({ ok: true, data: { current: { orderCount, netRevenue, grossRevenue: netRevenue, avgBasket: netRevenue } } }) as unknown as HomeData['sales'];

  it('verisi olmayan para kartı gösterilmez; sipariş sayısı 0 gösterilir', () => {
    const data: HomeData = {
      ...none,
      sales: sales(0, '0'),
      bank: { ok: true, data: { total: null, asOf: null, staleAccounts: [], missingAccounts: [], foreignAccounts: [] } },
      receivables: { ok: true, data: { total: 1, items: [], tryTotal: null, foreignCount: 1 } },
    };
    const cards = buildKpiCards(data, ['netRevenue', 'orderCount', 'avgBasket', 'bank', 'overdue'], range, admin);
    expect(cards.map((c) => [c.key, c.value])).toEqual([['orderCount', 0]]);
  });

  it('banka kartı eski ya da eksik ekstreyi belirtir', () => {
    const account = { code: 'A', bankName: 'Banka', currency: 'TRY', balance: '10', balanceDate: null };
    const hint = (missingAccounts: (typeof account)[]) =>
      buildKpiCards(
        { ...none, bank: { ok: true, data: { total: '10', asOf: '2026-12-25', staleAccounts: [], missingAccounts, foreignAccounts: [] } } },
        ['bank'], range, admin,
      )[0]!.hint;
    expect(hint([])).toBe('Ekstre 25.12.2026');
    expect(hint([account])).toBe('1 hesabın ekstresi güncel değil');
  });

  it('en fazla dört kart; bağlantı aynı dönemi taşır', () => {
    const data: HomeData = { ...none, sales: sales(2, '100'), shippedToday: { ok: true, data: 0 } };
    const cards = buildKpiCards(data, ['netRevenue', 'orderCount', 'avgBasket', 'shippedToday', 'shippedToday'], range, admin);
    expect(cards).toHaveLength(4);
    expect(cards[0]).toMatchObject({ href: '/satis/net-ciro?period=30g', hint: 'Son 30 gün' });
  });

  it('sorgusu hata veren kart 0 yerine "Yüklenemedi" der', () => {
    const [card] = buildKpiCards({ ...none, bank: { ok: false } }, ['bank'], range, admin);
    expect(card).toMatchObject({ value: null, hint: 'Yüklenemedi' });
  });
});
