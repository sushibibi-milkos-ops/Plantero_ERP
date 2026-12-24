import type { LucideIcon } from 'lucide-react';
import {
  LayoutDashboard,
  Package,
  Users,
  FlaskConical,
  Warehouse,
  FileInput,
  Hash,
  Boxes,
  PackageCheck,
  Truck,
  ArrowLeftRight,
  ClipboardList,
  Tags,
  CalendarClock,
  ScanLine,
  QrCode,
  Factory,
  ListChecks,
  Rows3,
  CalendarRange,
  Tablet,
  ShoppingCart,
  FileText,
  Target,
  Store,
  BadgePercent,
  TrendingUp,
  ShoppingBag,
  AlertTriangle,
  CheckSquare,
  Building2,
  ShieldCheck,
  Star,
  GitBranch,
  Megaphone,
  Landmark,
  Wallet,
  CreditCard,
  Banknote,
  Activity,
  PieChart,
  Coins,
  LineChart,
  Ship,
  Files,
  DollarSign,
  Wrench,
  Cog,
  CalendarCheck,
  Gauge,
  Lightbulb,
  Beaker,
  Settings,
  UserCog,
  KeyRound,
  ScrollText,
  Bell,
  Inbox,
  ClipboardCheck,
} from 'lucide-react';

/**
 * Menü tanımı + izin eşlemesi. Sidebar, mobil sekmeler, breadcrumb, ⌘K ve giriş sayfası
 * bu tek kaynaktan beslenir.
 */
export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Sayfanın kendi istediği izin; yoksa oturumu olan herkes açar */
  permission?: string;
  /** Menüde görünmek için sayfa iznine ek, daha dar koşul; herhangi biri yeterli */
  menuPermissions?: string[];
  /** Menüde görünür mü; değilse sayfa yalnızca adresi ve bağlantılarla açılır */
  inMenu?: boolean;
  /** Arama için ek anahtar sözcükler */
  keywords?: string[];
};

export type NavGroup = {
  id: string;
  label: string;
  icon: LucideIcon;
  /** Başlığın açtığı sayfa */
  href?: string;
  items: NavItem[];
};

/** Görünür menü başlığı: `href` her zaman kullanıcının menüsündeki bir sayfayı gösterir */
export type MenuGroup = NavGroup & { href: string };

export const NAV: NavGroup[] = [
  {
    id: 'kokpit',
    label: 'Ana Sayfa',
    icon: LayoutDashboard,
    items: [{ label: 'Ana Sayfa', href: '/kokpit', icon: LayoutDashboard, permission: 'cockpit.view', inMenu: true, keywords: ['kokpit', 'dashboard', 'özet', 'kpi'] }],
  },
  {
    id: 'onaylar',
    label: 'Onaylar',
    icon: Inbox,
    items: [
      { label: 'Onay Merkezi', href: '/onaylar', icon: Inbox, keywords: ['onay', 'approval', 'kuyruk', 'bekleyen'] },
      { label: 'Bildirimler', href: '/bildirimler', icon: Bell, keywords: ['uyarı', 'skt', 'kritik stok', 'okunmamış'] },
    ],
  },
  {
    id: 'satis',
    label: 'Satış',
    icon: ShoppingCart,
    href: '/satis/siparisler',
    items: [
      { label: 'Siparişler', href: '/satis/siparisler', icon: ShoppingCart, permission: 'sales.view', menuPermissions: ['sales.order'], inMenu: true, keywords: ['so', 'sipariş'] },
      { label: 'B2B Talepleri', href: '/satis/firsatlar', icon: Target, permission: 'sales.view', menuPermissions: ['sales.order'], inMenu: true, keywords: ['fırsatlar', 'crm', 'pipeline'] },
      {
        label: 'Müşteriler',
        href: '/ana-veri/cariler',
        icon: Users,
        permission: 'masterdata.view',
        menuPermissions: ['sales.order', 'accounting.view', 'finance.view'],
        inMenu: true,
        keywords: ['cariler', 'müşteri', 'tedarikçi'],
      },
      { label: 'Teklifler', href: '/satis/teklifler', icon: FileText, permission: 'sales.quote', keywords: ['qt', 'teklif'] },
      { label: 'Kanallar', href: '/satis/kanallar', icon: Store, permission: 'sales.view', keywords: ['trendyol', 'hepsiburada', 'pazaryeri'] },
      { label: 'Fiyat Listeleri', href: '/satis/fiyat-listeleri', icon: BadgePercent, permission: 'sales.price' },
      { label: 'Net Ciro', href: '/satis/net-ciro', icon: TrendingUp, permission: 'sales.view', keywords: ['komisyon', 'hakediş'] },
      { label: 'Sevkiyatlar', href: '/ihracat/sevkiyatlar', icon: Ship, permission: 'export.view', keywords: ['exp', 'ihracat'] },
      { label: 'Belgeler', href: '/ihracat/belgeler', icon: Files, permission: 'export.view', keywords: ['proforma', 'packing list'] },
      { label: 'Kurlar', href: '/ihracat/kurlar', icon: DollarSign, permission: 'export.view', keywords: ['tcmb', 'döviz'] },
      { label: 'GTİP', href: '/ihracat/gtip', icon: Hash, permission: 'export.view', keywords: ['gümrük tarife', 'hs code', 'ürün eşleme'] },
    ],
  },
  {
    id: 'uretim',
    label: 'Üretim',
    icon: Factory,
    items: [
      { label: 'Üretim Planı', href: '/uretim/planlama', icon: CalendarRange, permission: 'production.plan', keywords: ['planlama'] },
      { label: 'İş Emirleri', href: '/uretim/is-emirleri', icon: ListChecks, permission: 'production.view', keywords: ['wo', 'üretim emri'] },
      { label: 'Hatlar', href: '/uretim/hatlar', icon: Rows3, permission: 'production.view' },
      { label: 'Operatör Ekranı', href: '/operator', icon: Tablet, permission: 'production.operate', keywords: ['tablet', 'terminal'] },
      { label: 'Reçeteler', href: '/ana-veri/receteler', icon: FlaskConical, permission: 'masterdata.view', keywords: ['bom', 'formül'] },
      { label: 'Kalite Kontrol', href: '/kalite/kontroller', icon: ShieldCheck, permission: 'quality.view', keywords: ['qc', 'karantina'] },
      { label: 'Lot İzleme', href: '/kalite/izlenebilirlik', icon: GitBranch, permission: 'quality.view', keywords: ['izlenebilirlik', 'trace'] },
      { label: 'Makineler', href: '/bakim/makineler', icon: Cog, permission: 'maintenance.view' },
      { label: 'Şablonlar', href: '/kalite/sablonlar', icon: ClipboardCheck, permission: 'quality.inspect', keywords: ['qc şablonu', 'kontrol kalemi', 'spesifikasyon'] },
      { label: 'Tedarikçi Skoru', href: '/kalite/tedarikci-skoru', icon: Star, permission: 'quality.view' },
      { label: 'Geri Çağırma', href: '/kalite/geri-cagirma', icon: Megaphone, permission: 'quality.recall', keywords: ['recall'] },
      { label: 'Planlar', href: '/bakim/planlar', icon: CalendarCheck, permission: 'maintenance.view', menuPermissions: ['maintenance.plan'] },
      { label: 'İş Emirleri', href: '/bakim/is-emirleri', icon: Wrench, permission: 'maintenance.view', keywords: ['bakım', 'arıza', 'mo'] },
      { label: 'OEE', href: '/bakim/oee', icon: Gauge, permission: 'maintenance.view' },
      { label: 'Projeler', href: '/arge/projeler', icon: Lightbulb, permission: 'rnd.view', keywords: ['ar-ge', 'board'] },
      { label: 'Deneme Reçeteleri', href: '/arge/receteler', icon: Beaker, permission: 'rnd.view' },
    ],
  },
  {
    id: 'depo',
    label: 'Depo',
    icon: Boxes,
    href: '/depo/sevkiyat',
    items: [
      { label: 'Çıkış Fişleri', href: '/depo/sevkiyat', icon: Truck, permission: 'stock.pick', inMenu: true, keywords: ['sevkiyat', 'irsaliye', 'çıkış', 'dn'] },
      { label: 'Stok', href: '/depo/stok', icon: Boxes, permission: 'stock.view', keywords: ['envanter', 'quant'] },
      { label: 'Mal Kabul', href: '/depo/mal-kabul', icon: PackageCheck, permission: 'stock.view', menuPermissions: ['stock.receive'], keywords: ['giriş', 'gr'] },
      { label: 'Sayım', href: '/depo/sayim', icon: ClipboardList, permission: 'stock.count', keywords: ['envanter sayımı'] },
      { label: 'Transfer', href: '/depo/transfer', icon: ArrowLeftRight, permission: 'stock.view', menuPermissions: ['stock.transfer'] },
      { label: 'Lotlar', href: '/depo/lotlar', icon: Tags, permission: 'stock.view', keywords: ['parti', 'lot'] },
      { label: 'SKT Takibi', href: '/depo/skt', icon: CalendarClock, permission: 'stock.view', keywords: ['son kullanma', 'fefo'] },
      { label: 'Tara', href: '/depo/tara', icon: ScanLine, permission: 'stock.view', keywords: ['barkod', 'qr', 'okut', 'scan'] },
      { label: 'Etiket', href: '/depo/etiket', icon: QrCode, permission: 'stock.view', keywords: ['lot etiketi', 'qr', 'yazdır'] },
      { label: 'Depolar', href: '/ana-veri/depolar', icon: Warehouse, permission: 'masterdata.view', keywords: ['lokasyon', 'raf'] },
    ],
  },
  {
    id: 'urunler',
    label: 'Ürünler',
    icon: Package,
    items: [
      { label: 'Ürünler', href: '/ana-veri/urunler', icon: Package, permission: 'masterdata.view', inMenu: true, keywords: ['sku', 'barkod', 'stok kartı'] },
      { label: 'Kod Yapısı', href: '/ana-veri/kod-yapisi', icon: Hash, permission: 'masterdata.view', keywords: ['sku', 'segment', 'konuşan kod'] },
      { label: 'İçe Aktarım', href: '/ana-veri/import', icon: FileInput, permission: 'masterdata.manage', keywords: ['excel', 'import'] },
    ],
  },
  {
    id: 'satin-alma',
    label: 'Satın Alma',
    icon: ShoppingBag,
    items: [
      { label: 'Siparişlerimiz', href: '/satin-alma/siparisler', icon: ShoppingBag, permission: 'purchasing.view', keywords: ['po'] },
      { label: 'Sipariş Önerileri', href: '/satin-alma/kritik-stok', icon: AlertTriangle, permission: 'purchasing.view', keywords: ['kritik stok', 'yeniden sipariş', 'min stok'] },
      { label: 'Onay Kuyruğu', href: '/satin-alma/onay-kuyrugu', icon: CheckSquare, permission: 'purchasing.approve' },
      { label: 'Tedarikçiler', href: '/satin-alma/tedarikciler', icon: Building2, permission: 'purchasing.view' },
    ],
  },
  {
    id: 'finans',
    label: 'Finans',
    icon: Banknote,
    href: '/finans/nakit-akisi',
    items: [
      { label: 'Banka', href: '/muhasebe/banka', icon: CreditCard, permission: 'accounting.view', inMenu: true, keywords: ['ekstre', 'mt940'] },
      { label: 'Nakit Akışı', href: '/finans/nakit-akisi', icon: Activity, permission: 'finance.view', inMenu: true, keywords: ['projeksiyon', '36 ay', 'senaryo'] },
      { label: 'Krediler', href: '/finans/krediler', icon: Landmark, permission: 'finance.view', inMenu: true, keywords: ['taksit', 'amortisman'] },
      { label: 'Özet', href: '/muhasebe', icon: LayoutDashboard, permission: 'accounting.view', keywords: ['muhasebe'] },
      { label: 'Faturalar', href: '/muhasebe/faturalar', icon: FileText, permission: 'accounting.view', keywords: ['inv', 'e-fatura', 'iade'] },
      { label: 'Tahsilatlar', href: '/muhasebe/tahsilatlar', icon: Wallet, permission: 'accounting.view', keywords: ['tahsilat', 'ödeme'] },
      { label: 'Mutabakat', href: '/muhasebe/mutabakat', icon: Activity, permission: 'accounting.reconcile', keywords: ['ai', 'onay ekranı'] },
      { label: 'Yevmiye', href: '/muhasebe/yevmiye', icon: ScrollText, permission: 'accounting.view', keywords: ['fiş', 'vuk', 'ufrs'] },
      { label: 'Hesap Planı', href: '/muhasebe/hesap-plani', icon: ListChecks, permission: 'accounting.view' },
      { label: 'Mizan', href: '/muhasebe/mizan', icon: PieChart, permission: 'accounting.view' },
      { label: 'KDV', href: '/muhasebe/kdv', icon: Coins, permission: 'accounting.view' },
      { label: 'Dönemler', href: '/muhasebe/donemler', icon: CalendarRange, permission: 'accounting.view', keywords: ['kapat', 'aç'] },
      { label: 'Tahsilat/Ödeme', href: '/finans/tahsilat', icon: Wallet, permission: 'finance.view', keywords: ['fatura', 'ödeme', 'cari', 'pay'] },
      { label: 'Banka Mutabakatı', href: '/finans/banka', icon: CreditCard, permission: 'finance.view', keywords: ['hesap hareketi', 'mt940', 'mutabakat'] },
      { label: 'Break-even', href: '/finans/break-even', icon: PieChart, permission: 'finance.view', keywords: ['başabaş', 'hedef ciro'] },
      { label: 'Bütçe', href: '/finans/butce', icon: Coins, permission: 'finance.view', keywords: ['plan', 'gerçekleşen', 'sapma'] },
      { label: 'Tahsilat Takibi', href: '/finans/tahsilat-takibi', icon: AlertTriangle, permission: 'finance.view', keywords: ['hatırlatma', 'vade', 'gecikmiş', 'dunning', 'yaşlandırma'] },
      { label: 'Tahmin', href: '/finans/tahmin', icon: LineChart, permission: 'finance.view', keywords: ['forecast', 'ai', 'satış tahmini'] },
    ],
  },
  {
    id: 'ayarlar',
    label: 'Ayarlar',
    icon: Settings,
    items: [
      { label: 'Ayarlar', href: '/ayarlar', icon: Settings, menuPermissions: ['admin.users', 'admin.settings', 'admin.audit'], inMenu: true },
      { label: 'Kullanıcılar', href: '/ayarlar/kullanicilar', icon: UserCog, permission: 'admin.users' },
      { label: 'Roller', href: '/ayarlar/roller', icon: KeyRound, permission: 'admin.users', keywords: ['izin', 'yetki'] },
      { label: 'İşlem Geçmişi', href: '/ayarlar/audit', icon: ScrollText, permission: 'admin.audit', keywords: ['denetim kaydı', 'audit', 'log'] },
    ],
  },
];

export type PermissionChecker = (code: string) => boolean;

/** Sayfanın kendi izni. Tek izin istemeyen sayfada (/ayarlar) menü koşulu sayfanın da koşuludur. */
function canOpenItem(item: NavItem, can: PermissionChecker): boolean {
  if (item.permission) return can(item.permission);
  return !item.menuPermissions || item.menuPermissions.some(can);
}

/** Menü koşulu sayfa iznini de arar: menüdeki hiçbir öğe yetki hatasına gitmemeli */
function isInMenu(item: NavItem, can: PermissionChecker): boolean {
  return Boolean(item.inMenu) && canOpenItem(item, can) && (!item.menuPermissions || item.menuPermissions.some(can));
}

/** İzinlere göre süzülmüş menü */
export function filterNav(can: PermissionChecker): MenuGroup[] {
  return NAV.flatMap((group) => {
    const items = group.items.filter((i) => isInMenu(i, can));
    if (!items.length) return [];
    const home = items.find((i) => i.href === group.href) ?? items[0]!;
    return [{ ...group, href: home.href, items }];
  });
}

/** Yol → { grup, öğe } eşlemesi (menüde olmayan sayfalar dahil). En uzun eşleşen href kazanır. */
export function matchNav(pathname: string): { group: NavGroup; item: NavItem } | null {
  let best: { group: NavGroup; item: NavItem } | null = null;
  for (const group of NAV) {
    for (const item of group.items) {
      if (pathname === item.href || pathname.startsWith(item.href + '/')) {
        if (!best || item.href.length > best.item.href.length) best = { group, item };
      }
    }
  }
  return best;
}

/**
 * Bağlantı "yetkiniz yok" sayfasına mı çıkar? Bilinmeyen ve izinsiz yollar açık sayılır.
 * Yalnızca gösterim içindir; erişimi sayfanın kendi `requirePermission` çağrısı korur.
 */
export function canOpen(href: string, can: PermissionChecker): boolean {
  const match = matchNav(href.split(/[?#]/)[0]!);
  return !match || canOpenItem(match.item, can);
}

/** Giriş, `/` ve "ana sayfaya dön" bağlantılarının hedefi; kullanıcının açabildiği bir sayfa olmalı */
export function landingRoute(can: PermissionChecker): string {
  if (can('cockpit.view')) return '/kokpit';
  // Operatörün işi menüde olmayan tam ekran terminalde
  if (can('production.operate')) return '/operator';
  return filterNav(can)[0]?.items[0]?.href ?? '/onaylar';
}

/** Telefonun alt çubuğu için öncelik sırası */
const MOBILE_TAB_ORDER = ['/kokpit', '/satis/siparisler', '/depo/sevkiyat', '/satis/firsatlar', '/muhasebe/banka', '/finans/nakit-akisi'];

/** Alt çubukta, Menü düğmesinden önce: kullanıcının menüsündeki ilk üç öncelikli sayfa */
export function mobileTabs(can: PermissionChecker): NavItem[] {
  const menu = filterNav(can).flatMap((g) => g.items);
  return MOBILE_TAB_ORDER.flatMap((href) => menu.filter((i) => i.href === href)).slice(0, 3);
}

/** Yolun aktif olup olmadığı (alt yollar dahil) */
export function isActivePath(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(href + '/');
}

/** Bilinen alt yol etiketleri (breadcrumb için) */
export const SUBPATH_LABELS: Record<string, string> = {
  yeni: 'Yeni',
  duzenle: 'Düzenle',
  board: 'Pano',
  detay: 'Detay',
  topla: 'Toplama',
  cariler: 'Cariler',
  ekstre: 'Ekstre',
  // Ar-Ge proje sekmesinin etiketiyle (ProjectNavTabs) birebir aynı
  receteler: 'Deneme Reçeteleri',
};

export type Crumb = { label: string; href?: string };

/** Yol → breadcrumb parçaları. Bilinmeyen id segmentleri kısaltılarak gösterilir. */
export function buildCrumbs(pathname: string, can: PermissionChecker): Crumb[] {
  const match = matchNav(pathname);
  if (!match) return [{ label: 'Plantero ERP' }];
  const { group, item } = match;
  const link = (href: string) => (canOpen(href, can) ? href : undefined);
  const crumbs: Crumb[] = [];
  // Başlıkla aynı adı taşıyan sayfada "Ayarlar › Ayarlar" tekrarı olmasın
  if (group.label !== item.label) {
    const home = group.href ?? (group.items.find((i) => i.inMenu) ?? group.items[0]!).href;
    crumbs.push({ label: group.label, href: link(home) });
  }
  crumbs.push({ label: item.label, href: link(item.href) });
  const rest = pathname.slice(item.href.length).split('/').filter(Boolean);
  for (const seg of rest) {
    const known = SUBPATH_LABELS[seg];
    const isId = /^[0-9a-f]{8}-[0-9a-f]{4}-/.test(seg) || /^\d+$/.test(seg);
    crumbs.push({ label: known ?? (isId ? 'Detay' : decodeURIComponent(seg)) });
  }
  // Son öğe bağlantısız
  delete crumbs[crumbs.length - 1]!.href;
  return crumbs;
}

/** İstemci tarafı izin denetleyicisi: admin rolü her şeyi görür, `*` joker izindir */
export function makeCan(roles: string[], permissions: string[]): PermissionChecker {
  const set = new Set(permissions);
  const isAdmin = roles.includes('admin') || set.has('*');
  return (code: string) => isAdmin || set.has(code);
}
