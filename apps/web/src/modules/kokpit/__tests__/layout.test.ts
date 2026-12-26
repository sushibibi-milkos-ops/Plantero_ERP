import { describe, expect, it } from 'vitest';
import { ROLE_PRESETS } from '@plantero/core/auth/rbac';
import { makeCan } from '@/lib/nav';
import { resolveHomeLayout } from '../layout';

const forRoles = (...roles: string[]) =>
  resolveHomeLayout(roles, makeCan(roles, roles.flatMap((r) => ROLE_PRESETS[r as keyof typeof ROLE_PRESETS] ?? [])));

const custom = (...permissions: string[]) => resolveHomeLayout(['ozel_rol'], makeCan(['ozel_rol'], permissions));

describe('Ana Sayfa yerleşimi', () => {
  it('yönetici: onaylar ve geciken siparişler, ciro, banka, geciken alacak, kanal grafiği', () => {
    for (const role of ['admin', 'genel_mudur']) {
      expect(forRoles(role)).toEqual({ view: 'home', tasks: ['approvals', 'lateOrders'], kpis: ['netRevenue', 'bank', 'overdue'], chart: 'channels' });
    }
  });

  it('satış: banka ve alacak görmez', () => {
    expect(forRoles('satis')).toEqual({
      view: 'home', tasks: ['pendingOrders', 'followUps'], kpis: ['netRevenue', 'orderCount', 'avgBasket'], chart: 'channels',
    });
  });

  it('depo ve üretim şefi: yalnızca çıkış fişleri; satış izni olsa da ciro yok', () => {
    for (const role of ['depo', 'uretim_sefi']) {
      expect(forRoles(role)).toEqual({ view: 'home', tasks: ['deliveries'], kpis: ['pendingDeliveries', 'shippedToday'], chart: null });
    }
  });

  it('muhasebe ve finans: onaylar, ödemeler, alacaklar, nakit grafiği', () => {
    for (const role of ['muhasebe', 'finans']) {
      expect(forRoles(role)).toEqual({
        view: 'home', tasks: ['approvals', 'payments', 'receivables'], kpis: ['bank', 'payables', 'overdue'], chart: 'cash',
      });
    }
  });

  it('birden çok rolü olan kişi blokların birleşimini görür', () => {
    expect(forRoles('depo', 'satis')).toEqual({
      view: 'home',
      tasks: ['pendingOrders', 'followUps', 'deliveries'],
      kpis: ['netRevenue', 'orderCount', 'avgBasket', 'pendingDeliveries', 'shippedToday'],
      chart: 'channels',
    });
  });

  it('kalite ve bakım kendi panolarını görür', () => {
    expect(forRoles('kalite')).toEqual({ view: 'quality' });
    expect(forRoles('bakim')).toEqual({ view: 'maintenance' });
    expect(forRoles('kalite', 'satis')).toMatchObject({ view: 'home' });
  });

  it('özel rol yönetici panosunu görmez: yalnızca izninin açtığı bloklar', () => {
    expect(custom('cockpit.view')).toEqual({ view: 'home', tasks: [], kpis: [], chart: null });
    expect(custom('cockpit.view', 'sales.view')).toEqual({ view: 'home', tasks: [], kpis: [], chart: null });
    expect(custom('cockpit.view', 'stock.pick')).toEqual({ view: 'home', tasks: ['deliveries'], kpis: ['pendingDeliveries', 'shippedToday'], chart: null });
    expect(custom('cockpit.view', 'purchasing.approve')).toEqual({ view: 'home', tasks: ['approvals'], kpis: [], chart: null });
    expect(custom('cockpit.view', 'finance.view')).toEqual({
      view: 'home', tasks: ['payments', 'receivables'], kpis: ['bank', 'overdue', 'payables'], chart: 'cash',
    });
  });

  it('izni alınmış bloğu rol tek başına açmaz', () => {
    const can = makeCan(['genel_mudur'], ['cockpit.view', 'sales.order']);
    expect(resolveHomeLayout(['genel_mudur'], can)).toEqual({ view: 'home', tasks: ['lateOrders'], kpis: ['netRevenue'], chart: 'channels' });
  });
});
