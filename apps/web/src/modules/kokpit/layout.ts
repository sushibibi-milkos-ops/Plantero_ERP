import { APPROVAL_PERMISSIONS } from '@plantero/core/cockpit/tasks';

/**
 * Ana Sayfa'da kimin neyi gördüğü. Rol yalnızca hangi blokların hangi sırayla istendiğini belirler;
 * her blok ayrıca kendi iznini arar ve izni olmayan blok sorgulanmaz.
 */

export type TaskKind = 'approvals' | 'lateOrders' | 'pendingOrders' | 'followUps' | 'deliveries' | 'payments' | 'receivables';
export type KpiKey = 'netRevenue' | 'orderCount' | 'avgBasket' | 'bank' | 'overdue' | 'payables' | 'pendingDeliveries' | 'shippedToday';
export type ChartKind = 'channels' | 'cash';

export type HomeBlocks = { tasks: TaskKind[]; kpis: KpiKey[]; chart: ChartKind | null };
export type HomeLayout = ({ view: 'home' } & HomeBlocks) | { view: 'quality' } | { view: 'maintenance' };

export const MAX_KPIS = 4;

type RoleBlocks = { roles: string[]; tasks: TaskKind[]; kpis: KpiKey[]; chart: ChartKind | null };

/** Sıra önceliktir: birden çok rolü olan kişi blokların birleşimini bu sırayla görür */
const ROLE_BLOCKS: RoleBlocks[] = [
  { roles: ['admin', 'genel_mudur'], tasks: ['approvals', 'lateOrders'], kpis: ['netRevenue', 'bank', 'overdue'], chart: 'channels' },
  { roles: ['muhasebe', 'finans'], tasks: ['approvals', 'payments', 'receivables'], kpis: ['bank', 'payables', 'overdue'], chart: 'cash' },
  { roles: ['satis'], tasks: ['pendingOrders', 'followUps'], kpis: ['netRevenue', 'orderCount', 'avgBasket'], chart: 'channels' },
  { roles: ['depo', 'uretim_sefi'], tasks: ['deliveries'], kpis: ['pendingDeliveries', 'shippedToday'], chart: null },
];

/** Tanımlı yerleşimi olmayan (özel) rol: yalnızca izinlerinin açtığı bloklar */
const BY_PERMISSION: RoleBlocks = {
  roles: [],
  tasks: ['approvals', 'lateOrders', 'pendingOrders', 'followUps', 'deliveries', 'payments', 'receivables'],
  kpis: ['netRevenue', 'bank', 'overdue', 'orderCount', 'avgBasket', 'payables', 'pendingDeliveries', 'shippedToday'],
  chart: 'channels',
};

type Can = (permission: string) => boolean;

const TASK_PERMISSIONS: Record<TaskKind, readonly string[]> = {
  approvals: APPROVAL_PERMISSIONS,
  lateOrders: ['sales.order'],
  pendingOrders: ['sales.order'],
  followUps: ['sales.order'],
  deliveries: ['stock.pick'],
  payments: ['finance.view'],
  receivables: ['finance.view'],
};

const KPI_PERMISSION: Record<KpiKey, string> = {
  netRevenue: 'sales.order',
  orderCount: 'sales.order',
  avgBasket: 'sales.order',
  bank: 'finance.view',
  overdue: 'finance.view',
  payables: 'finance.view',
  pendingDeliveries: 'stock.pick',
  shippedToday: 'stock.pick',
};

export function resolveHomeLayout(roles: string[], can: Can): HomeLayout {
  let matched = ROLE_BLOCKS.filter((b) => b.roles.some((r) => roles.includes(r)));
  if (!matched.length) {
    // Kalite ve bakım rolleri kendi panolarını korur
    if (roles.includes('kalite') && can('quality.view')) return { view: 'quality' };
    if (roles.includes('bakim') && can('maintenance.view')) return { view: 'maintenance' };
    matched = [BY_PERMISSION];
  }

  const tasks = [...new Set(matched.flatMap((b) => b.tasks))].filter((t) => TASK_PERMISSIONS[t].some(can));
  // Sınır burada uygulanmaz: verisi olmayan kart yer tutmasın
  const kpis = [...new Set(matched.flatMap((b) => b.kpis))].filter((k) => can(KPI_PERMISSION[k]));

  // Tek grafik. Satış kartlarını gören kişide dönem seçici gerektiği için kanal grafiği öndedir.
  const wanted = new Set(matched.map((b) => b.chart));
  let chart: ChartKind | null = null;
  if (wanted.has('channels') && can('sales.order')) chart = 'channels';
  else if ((wanted.has('cash') || matched[0] === BY_PERMISSION) && can('finance.view')) chart = 'cash';

  return { view: 'home', tasks, kpis, chart };
}
