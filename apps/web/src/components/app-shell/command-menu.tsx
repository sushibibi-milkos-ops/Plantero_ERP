'use client';

import { useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { Moon, Sun, Monitor, Plus, ArrowRight, type LucideIcon } from 'lucide-react';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from '@/components/ui/command';
import { matchNav } from '@/lib/nav';
import { useShell } from './app-shell';

export type QuickAction = {
  id: string;
  label: string;
  href?: string;
  onSelect?: () => void;
  icon?: LucideIcon;
  /** Dizi verilirse izinlerin hepsi gerekir (hedef sayfa birden fazla izin istiyorsa). */
  permission?: string | string[];
  keywords?: string[];
  shortcut?: string;
};

/** Varsayılan hızlı eylemler — modüller kendi sayfalarında genişletebilir */
const DEFAULT_ACTIONS: QuickAction[] = [
  { id: 'new-order', label: 'Yeni satış siparişi', href: '/satis/siparisler/yeni', icon: Plus, permission: 'sales.order', keywords: ['sipariş', 'so'] },
  { id: 'new-quote', label: 'Yeni teklif', href: '/satis/teklifler/yeni', icon: Plus, permission: 'sales.quote' },
  { id: 'new-receipt', label: 'Yeni mal kabul', href: '/depo/mal-kabul/yeni', icon: Plus, permission: 'stock.receive' },
  { id: 'new-transfer', label: 'Yeni transfer', href: '/depo/transfer/yeni', icon: Plus, permission: 'stock.transfer' },
  { id: 'new-wo', label: 'Yeni iş emri', href: '/uretim/is-emirleri/yeni', icon: Plus, permission: 'production.plan' },
  { id: 'new-po', label: 'Yeni satın alma siparişi', href: '/satin-alma/siparisler/yeni', icon: Plus, permission: 'purchasing.draft' },
  // 'new-invoice' (tur 2, muhasebe modülü tur 2 düzeltmesiyle geri eklendi): Tur 10'da fatura modülü
  // henüz yazılmadığı için kaldırılmıştı (/muhasebe/faturalar/yeni kalıcı 404 veriyordu). Modül artık
  // yazılı ve rota gerçekten var (muhasebe-faturalar-yeni-01/02 kök neden düzeltmesi) — eylem geri eklendi.
  { id: 'new-invoice', label: 'Yeni gider faturası', href: '/muhasebe/faturalar/yeni', icon: Plus, permission: ['accounting.view', 'accounting.invoice'] },
  { id: 'new-payment', label: 'Yeni tahsilat/ödeme', href: '/finans/tahsilat/yeni', icon: Plus, permission: 'finance.manage' },
  { id: 'new-fault', label: 'Arıza bildir', href: '/bakim/is-emirleri/yeni', icon: Plus, permission: 'maintenance.report' },
];

/**
 * ⌘K komut menüsü: sayfalar + hızlı eylemler + tema.
 * Klavyeyle günde yüzlerce kez açılır → pencere de perdesi de animasyonsuz.
 */
export function CommandMenu({ actions = DEFAULT_ACTIONS }: { actions?: QuickAction[] }) {
  const router = useRouter();
  const { nav, can, commandOpen, setCommandOpen } = useShell();
  const { setTheme } = useTheme();

  const pages = useMemo(
    () => nav.flatMap((g) => g.items.map((i) => ({ ...i, group: g.label }))),
    [nav],
  );
  // Menüde olmayan sayfaların hızlı eylemleri de gizlenir
  const visibleActions = useMemo(
    () => actions.filter((a) => [a.permission ?? []].flat().every(can) && (!a.href || matchNav(a.href)?.item.inMenu)),
    [actions, can],
  );

  const go = (href: string) => {
    setCommandOpen(false);
    router.push(href);
  };

  return (
    <CommandDialog
      open={commandOpen}
      onOpenChange={setCommandOpen}
      title="Komut menüsü"
      description="Sayfa ara veya hızlı eylem çalıştır"
      showCloseButton={false}
      // `!`: tailwind-merge animate-in/out'u tanımaz, CSS sırasında animate-out sonra geldiği için kazanırdı
      overlayClassName="data-[state=closed]:animate-none! data-[state=open]:animate-none!"
      // md: satır ve ikon ölçüsü açılır menülerle aynı; telefonda 44px'lik satır kalır
      className="top-[18%] translate-y-0 data-[state=closed]:animate-none! data-[state=open]:animate-none! sm:max-w-xl md:[&_[cmdk-item]]:py-2 md:[&_[cmdk-item]_svg]:size-4"
    >
      <CommandInput placeholder="Sayfa, belge veya eylem ara…" />
      <CommandList className="max-h-[min(60vh,420px)]">
        <CommandEmpty>Sonuç yok.</CommandEmpty>

        {visibleActions.length ? (
          <CommandGroup heading="Hızlı eylemler">
            {visibleActions.map((a) => {
              const Icon = a.icon ?? Plus;
              return (
                <CommandItem
                  key={a.id}
                  value={`${a.label} ${(a.keywords ?? []).join(' ')}`}
                  onSelect={() => {
                    if (a.onSelect) {
                      setCommandOpen(false);
                      a.onSelect();
                    } else if (a.href) go(a.href);
                  }}
                >
                  <Icon className="size-4 text-primary" />
                  {a.label}
                  {a.shortcut ? <CommandShortcut>{a.shortcut}</CommandShortcut> : null}
                </CommandItem>
              );
            })}
          </CommandGroup>
        ) : null}

        <CommandSeparator />
        <CommandGroup heading="Sayfalar">
          {pages.map((p) => (
            <CommandItem key={p.href} value={`${p.group} ${p.label} ${(p.keywords ?? []).join(' ')}`} onSelect={() => go(p.href)}>
              <p.icon className="size-4 text-muted-foreground" />
              <span>{p.label}</span>
              {/* "Ana Sayfa · Ana Sayfa" gibi tekrarlar yazılmaz */}
              {p.group !== p.label ? <span className="ml-auto text-xs text-muted-foreground">{p.group}</span> : null}
            </CommandItem>
          ))}
        </CommandGroup>

        <CommandSeparator />
        <CommandGroup heading="Tema">
          <CommandItem value="tema açık light" onSelect={() => { setTheme('light'); setCommandOpen(false); }}>
            <Sun className="size-4" /> Açık tema
          </CommandItem>
          <CommandItem value="tema koyu dark" onSelect={() => { setTheme('dark'); setCommandOpen(false); }}>
            <Moon className="size-4" /> Koyu tema
          </CommandItem>
          <CommandItem value="tema sistem system" onSelect={() => { setTheme('system'); setCommandOpen(false); }}>
            <Monitor className="size-4" /> Sistem teması
          </CommandItem>
        </CommandGroup>
      </CommandList>
      <div className="flex items-center gap-3 border-t border-border/60 px-3 py-2 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <kbd className="rounded border bg-muted px-1 font-mono">↑↓</kbd> gez
        </span>
        <span className="inline-flex items-center gap-1">
          <kbd className="rounded border bg-muted px-1 font-mono">↵</kbd> aç
        </span>
        <span className="ml-auto inline-flex items-center gap-1">
          <ArrowRight className="size-3" /> Belge no yazınca doğrudan açılır (yakında)
        </span>
      </div>
    </CommandDialog>
  );
}
