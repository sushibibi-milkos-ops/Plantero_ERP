'use client';

import { useCallback, useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Phone, Mail, Users, StickyNote, MessageCircle, Send, Loader2, MapPin, PhoneCall } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { StatusBadge } from '@/components/status-badge';
import { formatDate, formatDateTime, relativeTime } from '@/lib/format';
import { getOpportunityDetailAction, logLeadContactAction, moveLeadAction, type OpportunityDetailData } from '../actions';
import { ACTIVITY_KIND_LABELS } from '../labels';

const KIND_ICON = { call: Phone, email: Mail, meeting: Users, note: StickyNote, whatsapp: MessageCircle } as const;
const LOST_REASONS = ['Fiyat yüksek', 'Hacim küçük', 'Cevap vermedi', 'Numune beğenilmedi', 'Şimdilik ihtiyaç yok', 'Başka tedarikçi seçti', 'Diğer'] as const;

type LeadStage = { id: string; code: string; name: string; isLost: boolean };
type Meta = { city?: string; businessType?: string; priority?: string; request?: string; sampleAddress?: string; lastContact?: string; applicationDate?: string };

export function LeadDrawer({ id, stages, onClose }: { id: string | null; stages: LeadStage[]; onClose: () => void }) {
  const router = useRouter();
  const [detail, setDetail] = useState<OpportunityDetailData | null>(null);
  const [kind, setKind] = useState<keyof typeof KIND_ICON>('call');
  const [body, setBody] = useState('');
  const [nextStep, setNextStep] = useState('');
  const [followUp, setFollowUp] = useState('');
  const [lostFor, setLostFor] = useState<LeadStage | null>(null);
  const [pending, startTransition] = useTransition();

  const load = useCallback(async (leadId: string) => {
    const res = await getOpportunityDetailAction({ id: leadId });
    if (res.ok) {
      setDetail(res.data);
      setNextStep(res.data.opportunity.nextActivity ?? '');
      setFollowUp(res.data.opportunity.nextActivityDate ?? '');
    } else setDetail(null);
  }, []);

  useEffect(() => {
    setLostFor(null);
    setBody('');
    if (!id) { setDetail(null); return; }
    void load(id);
  }, [id, load]);

  function saveContact() {
    if (!id || !body.trim()) return;
    startTransition(async () => {
      const res = await logLeadContactAction({ id, kind, body: body.trim(), nextStep: nextStep || null, followUpDate: followUp || null });
      if (res.ok) { toast.success('Temas kaydedildi'); setBody(''); await load(id); router.refresh(); } else toast.error(res.error);
    });
  }

  function move(stage: LeadStage, lostReason?: string) {
    if (!id) return;
    if (stage.isLost && !lostReason) { setLostFor(stage); return; }
    startTransition(async () => {
      const res = await moveLeadAction({ id, stageCode: stage.code, lostReason: (lostReason ?? null) as (typeof LOST_REASONS)[number] | null });
      if (res.ok) { toast.success(`Aşama: ${stage.name}`); setLostFor(null); await load(id); router.refresh(); } else toast.error(res.error);
    });
  }

  const o = detail?.opportunity;
  const m = ((o?.meta ?? {}) as Meta);
  const currentStageId = o?.stageId;

  return (
    <Sheet open={Boolean(id)} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className="w-full gap-0 overflow-y-auto p-0 sm:max-w-md">
        {detail && o ? (
          <>
            <SheetHeader className="border-b border-border/60">
              <SheetTitle>{o.title}</SheetTitle>
              <SheetDescription className="font-mono text-xs">{o.docNo}{m.city ? ` · ${m.city}` : ''}{m.businessType ? ` · ${m.businessType}` : ''}</SheetDescription>
            </SheetHeader>
            <div className="space-y-4 p-4">
              <div className="flex flex-wrap gap-1.5">
                {stages.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    disabled={pending}
                    onClick={() => s.id !== currentStageId && move(s)}
                    className={`h-7 rounded-md border px-2 text-[12px] ${s.id === currentStageId ? 'border-primary bg-primary/10 text-primary' : 'border-border/70 text-muted-foreground hover:bg-accent'}`}
                  >
                    {s.name}
                  </button>
                ))}
              </div>

              {lostFor ? (
                <div className="space-y-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3">
                  <p className="text-[13px] font-medium">Neden kaybedildi?</p>
                  <div className="flex flex-wrap gap-1.5">
                    {LOST_REASONS.map((r) => (
                      <button key={r} type="button" disabled={pending} onClick={() => move(lostFor, r)} className="h-7 rounded-md border border-border/70 px-2 text-[12px] hover:bg-accent">{r}</button>
                    ))}
                  </div>
                  <button type="button" onClick={() => setLostFor(null)} className="text-[12px] text-muted-foreground underline">Vazgeç</button>
                </div>
              ) : null}

              {o.lostReason ? <StatusBadge status="lost" label={`Kayıp nedeni: ${o.lostReason}`} tone="danger" /> : null}

              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[13px]">
                <dt className="text-muted-foreground">Yetkili</dt><dd className="text-right">{o.contactName ?? '—'}</dd>
                <dt className="text-muted-foreground">Telefon</dt>
                <dd className="text-right">{o.contactPhone ? <a href={`tel:${o.contactPhone}`} className="inline-flex items-center gap-1 text-primary"><PhoneCall className="size-3" />{o.contactPhone}</a> : '—'}</dd>
                <dt className="text-muted-foreground">E-posta</dt>
                <dd className="truncate text-right">{o.contactEmail ? <a href={`mailto:${o.contactEmail}`} className="text-primary">{o.contactEmail}</a> : '—'}</dd>
                <dt className="text-muted-foreground">Başvuru</dt><dd className="text-right">{m.applicationDate ? formatDate(m.applicationDate) : '—'}</dd>
                <dt className="text-muted-foreground">Son temas</dt><dd className="text-right">{m.lastContact ? formatDate(m.lastContact) : '—'}</dd>
                <dt className="text-muted-foreground">Öncelik</dt><dd className="text-right">{m.priority ?? '—'}</dd>
              </dl>
              {m.request ? <p className="rounded-md bg-muted/50 p-2 text-[13px]"><span className="text-muted-foreground">Talep: </span>{m.request}</p> : null}
              {m.sampleAddress ? <p className="flex items-start gap-1.5 text-[13px]"><MapPin className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />{m.sampleAddress}</p> : null}

              <div className="border-t border-border/60 pt-3">
                <h3 className="mb-2 text-[13px] font-medium text-muted-foreground">Temas kaydet</h3>
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {(Object.keys(KIND_ICON) as Array<keyof typeof KIND_ICON>).map((k) => {
                    const Icon = KIND_ICON[k];
                    return (
                      <button key={k} type="button" onClick={() => setKind(k)} className={`inline-flex h-7 items-center gap-1 rounded-md border px-2 text-[12px] ${kind === k ? 'border-primary bg-primary/10 text-primary' : 'border-border/70 text-muted-foreground hover:bg-accent'}`}>
                        <Icon className="size-3" /> {ACTIVITY_KIND_LABELS[k]}
                      </button>
                    );
                  })}
                </div>
                <Textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="Ne konuşuldu? ör. aradım açmadı" rows={2} className="text-[13px]" />
                <div className="mt-2 grid grid-cols-[1fr_auto] gap-2">
                  <Input value={nextStep} onChange={(e) => setNextStep(e.target.value)} placeholder="Sonraki adım" className="text-[13px]" />
                  <Input type="date" value={followUp} onChange={(e) => setFollowUp(e.target.value)} className="w-[9.5rem] text-[13px]" aria-label="Takip tarihi" />
                </div>
                <Button size="sm" className="mt-2" onClick={saveContact} disabled={pending || !body.trim()}>
                  {pending ? <Loader2 className="size-3.5 animate-spin" /> : <Send className="size-3.5" />} Kaydet
                </Button>
              </div>

              <div className="space-y-3">
                {detail.activities.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Henüz temas kaydı yok.</p>
                ) : (
                  detail.activities.map((a) => {
                    const Icon = KIND_ICON[a.a.kind as keyof typeof KIND_ICON] ?? StickyNote;
                    return (
                      <div key={a.a.id} className="flex items-start gap-2.5">
                        <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground"><Icon className="size-3" /></span>
                        <div className="min-w-0 flex-1">
                          <p className="text-[13px] whitespace-pre-wrap">{a.a.body}</p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">{a.userName ?? 'Sistem'} · {relativeTime(a.a.at)} · {formatDateTime(a.a.at)}</p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </>
        ) : (
          <div className="flex h-32 items-center justify-center text-sm text-muted-foreground">Yükleniyor…</div>
        )}
      </SheetContent>
    </Sheet>
  );
}
