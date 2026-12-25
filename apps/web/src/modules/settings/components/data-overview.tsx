'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { InsetRow, InsetSection } from '@/components/inset-list';
import { purgeDemoDataAction } from '../actions';
import { tableLabel } from '../data-labels';

type Row = { table: string; count: number };
type Overview = { deleted: Row[]; kept: Row[]; deletedTotal: number };
type Result = { deleted: Record<string, number>; kept: Record<string, number>; total: number };

const fmt = (n: number) => n.toLocaleString('tr-TR');

function CountList({ rows, side, testId }: { rows: Row[]; side: 'kept' | 'deleted'; testId: string }) {
  return (
    <dl className="grouped-card border border-border/50" data-testid={testId}>
      {rows.map((r) => (
        <InsetRow key={r.table} label={tableLabel(r.table, side)} empty={r.count === 0}>
          <span className="tabular-nums" data-table={r.table}>{fmt(r.count)}</span>
        </InsetRow>
      ))}
    </dl>
  );
}

export function DataOverview({ overview }: { overview: Overview }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const armed = text.trim().toLocaleUpperCase('tr-TR') === 'TEMİZLE';

  function close(v: boolean) {
    if (pending) return;
    setOpen(v);
    if (!v) { setText(''); setError(null); }
  }

  async function run() {
    setPending(true);
    setError(null);
    const res = await purgeDemoDataAction({ confirm: text });
    setPending(false);
    if (res.ok) {
      setResult({ ...res.data });
      setOpen(false);
      setText('');
      toast.success(res.message ?? 'Demo verisi temizlendi');
      router.refresh();
    } else {
      setError(res.error);
    }
  }

  const removed = result ? Object.entries(result.deleted).filter(([, n]) => n > 0) : [];

  return (
    <div className="space-y-6">
      <div className="grid gap-x-6 gap-y-2 lg:grid-cols-2">
        <InsetSection title={`Korunacak — ana veri (${overview.kept.length} tablo)`}>
          <CountList rows={overview.kept} side="kept" testId="kept-list" />
        </InsetSection>
        <InsetSection title={`Silinecek — demo hareket verisi (${fmt(overview.deletedTotal)} satır)`}>
          <CountList rows={overview.deleted} side="deleted" testId="deleted-list" />
        </InsetSection>
      </div>

      <section className="grouped-card border border-destructive/40 p-4 sm:p-5" data-testid="purge-card">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h3 className="flex items-center gap-2 text-[15px] font-semibold text-destructive">
              <AlertTriangle className="size-4 shrink-0" /> Tehlikeli bölge
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Cariler, belgeler, stok, muhasebe ve Ar-Ge projeleri dahil soldaki listedeki tüm demo veri kalıcı olarak silinir.
              Ürünler, reçeteler ve diğer ana veri kalır. Bu işlem geri alınamaz.
            </p>
          </div>
          <Button variant="destructive" className="w-full sm:w-auto" onClick={() => setOpen(true)} data-testid="purge-open">
            Demo verisini temizle
          </Button>
        </div>
      </section>

      {result ? (
        <section className="grouped-card border border-border/50 p-4 sm:p-5" data-testid="purge-result">
          <h3 className="text-[15px] font-semibold">Temizlik tamamlandı — {fmt(result.total)} satır silindi</h3>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground uppercase">
                  <th className="py-1.5 pr-4 font-medium">Tablo</th>
                  <th className="py-1.5 text-right font-medium">Silinen</th>
                </tr>
              </thead>
              <tbody>
                {removed.map(([t, n]) => (
                  <tr key={t} className="border-t border-border/60">
                    <td className="py-1.5 pr-4">{tableLabel(t, 'deleted')}</td>
                    <td className="py-1.5 text-right tabular-nums">{fmt(n)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <Dialog open={open} onOpenChange={close}>
        <DialogContent className="sm:max-w-md" showCloseButton={false}>
          <DialogHeader className="space-y-2">
            <DialogTitle className="text-base">Demo verisi silinsin mi?</DialogTitle>
            <DialogDescription>
              {fmt(overview.deletedTotal)} satır (cariler, faturalar, stok, yevmiye, iş emirleri, Ar-Ge projeleri…) kalıcı olarak silinecek.
              Ürünler ve reçeteler korunur. Geri alınamaz. Devam etmek için aşağıya <strong>TEMİZLE</strong> yazın.
            </DialogDescription>
          </DialogHeader>
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="TEMİZLE"
            autoComplete="off"
            aria-label="Onay metni"
            className="h-11"
            data-testid="purge-confirm-input"
          />
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:gap-2">
            <Button variant="outline" className="h-11 md:h-10" onClick={() => close(false)} disabled={pending}>Vazgeç</Button>
            <Button variant="destructive" className="h-11 md:h-10" onClick={run} disabled={!armed || pending} data-testid="purge-confirm">
              {pending ? <Loader2 className="size-4 animate-spin" /> : null} Temizle
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
