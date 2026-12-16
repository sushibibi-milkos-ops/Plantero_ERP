import { eq, like, asc, sql } from 'drizzle-orm';
import { opportunities, opportunityActivities, opportunityStages, type DbOrTx } from '@plantero/db';
import { businessDate } from '../dates.js';
import { NotFoundError, ValidationError } from '../auth/errors.js';
import { createOpportunity, moveOpportunity } from './crm.js';
import type { ActorCtx } from '../types.js';

/**
 * Toptan satış lead takibi — `opportunities` tablosunun üzerine kurulu (şema değişmez).
 * Lead'e özel alanlar (şehir, iş türü, numune adresi …) `opportunities.meta` içinde tutulur;
 * lead aşamaları `opportunity_stages` içinde `ld_` önekiyle yaşar ve klasik fırsat panosundan ayrılır.
 */

export const LEAD_STAGE_PREFIX = 'ld_';

export const LEAD_STAGES = [
  { code: 'ld_new', name: 'Yeni Başvuru', probability: 10, sortOrder: 101, isWon: false, isLost: false },
  { code: 'ld_called', name: 'Arandı', probability: 20, sortOrder: 102, isWon: false, isLost: false },
  { code: 'ld_quoted', name: 'Teklif Gönderildi', probability: 40, sortOrder: 103, isWon: false, isLost: false },
  { code: 'ld_sample_ok', name: 'Numune Onaylandı', probability: 55, sortOrder: 104, isWon: false, isLost: false },
  { code: 'ld_sample_sent', name: 'Numune Gönderildi', probability: 70, sortOrder: 105, isWon: false, isLost: false },
  { code: 'ld_won', name: 'Sipariş Alındı', probability: 100, sortOrder: 106, isWon: true, isLost: false },
  { code: 'ld_lost', name: 'Kaybedildi', probability: 0, sortOrder: 107, isWon: false, isLost: true },
] as const;

export const LEAD_LOST_REASONS = [
  'Fiyat yüksek', 'Hacim küçük', 'Cevap vermedi', 'Numune beğenilmedi', 'Şimdilik ihtiyaç yok', 'Başka tedarikçi seçti', 'Diğer',
] as const;

export const LEAD_BUSINESS_TYPES = [
  'Kafe', 'Restoran / Otel', 'Üretici / Fırın / Tatlıcı', 'Market / Perakende', 'Distribütör / Bayi', 'Diğer',
] as const;

export const LEAD_PRIORITIES = ['Yüksek', 'Orta-yüksek', 'Orta', 'Düşük'] as const;

export type LeadMeta = {
  kind: 'lead';
  city?: string | null;
  businessType?: string | null;
  priority?: string | null;
  applicationDate?: string | null;
  lastContact?: string | null;
  sampleAddress?: string | null;
  forwardedToProductionAt?: string | null;
  request?: string | null;
};

export type FollowUpStatus = 'planned' | 'today' | 'overdue' | 'closed' | 'none';

/** Sheet'teki "Takip Durumu" kolonunun karşılığı: kapanmış → Kapandı; tarih geçtiyse Gecikti; bugünse Bugün; ilerideyse Planlı. */
export function followUpStatus(input: { nextActivityDate: string | null; closed: boolean }, today: string = businessDate(new Date())): FollowUpStatus {
  if (input.closed) return 'closed';
  if (!input.nextActivityDate) return 'none';
  if (input.nextActivityDate < today) return 'overdue';
  if (input.nextActivityDate === today) return 'today';
  return 'planned';
}

/** Lead aşamalarını (yoksa) oluşturur. Idempotent; canlıda elle veritabanı işlemi gerektirmez. */
export async function ensureLeadStages(tx: DbOrTx): Promise<Array<typeof opportunityStages.$inferSelect>> {
  for (const s of LEAD_STAGES) {
    await tx.insert(opportunityStages).values({ ...s }).onConflictDoNothing({ target: opportunityStages.code });
  }
  return tx.select().from(opportunityStages).where(like(opportunityStages.code, `${LEAD_STAGE_PREFIX}%`)).orderBy(asc(opportunityStages.sortOrder));
}

async function patchMeta(tx: DbOrTx, id: string, patch: Partial<LeadMeta>) {
  const clean = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
  await tx.update(opportunities).set({ meta: sql`coalesce(${opportunities.meta}, '{}'::jsonb) || ${JSON.stringify(clean)}::jsonb` }).where(eq(opportunities.id, id));
}

export type CreateLeadInput = {
  company: string;
  contactName?: string | null;
  phone?: string | null;
  email?: string | null;
  city?: string | null;
  businessType?: string | null;
  request?: string | null;
  priority?: string | null;
  stageCode?: string;
  applicationDate?: string | null;
  lastContact?: string | null;
  nextStep?: string | null;
  followUpDate?: string | null;
  sampleAddress?: string | null;
  forwardedToProductionAt?: string | null;
  monthlyValue?: string | number | null;
  lostReason?: string | null;
  note?: string | null;
};

export async function createLead(tx: DbOrTx, input: CreateLeadInput, ctx: ActorCtx): Promise<typeof opportunities.$inferSelect> {
  if (!input.company.trim()) throw new ValidationError('Firma adı gerekli');
  const stages = await ensureLeadStages(tx);
  const stage = stages.find((s) => s.code === (input.stageCode ?? 'ld_new'));
  if (!stage) throw new NotFoundError('Lead aşaması', input.stageCode ?? 'ld_new');
  if (stage.isLost && !input.lostReason) throw new ValidationError('Kaybedilen lead için kayıp nedeni gerekli');

  const opp = await createOpportunity(tx, {
    title: input.company.trim(), contactName: input.contactName ?? null, contactEmail: input.email ?? null, contactPhone: input.phone ?? null,
    stageId: stage.id, expectedAmount: input.monthlyValue ?? 0, source: 'lead', nextActivity: input.nextStep ?? null,
    nextActivityDate: input.followUpDate ?? null, note: input.note ?? null,
  }, ctx);

  if (stage.isWon || stage.isLost) {
    await tx.update(opportunities).set({ closedAt: new Date(), lostReason: stage.isLost ? input.lostReason ?? null : null }).where(eq(opportunities.id, opp.id));
  }
  await patchMeta(tx, opp.id, {
    kind: 'lead', city: input.city ?? null, businessType: input.businessType ?? null, priority: input.priority ?? null, request: input.request ?? null,
    applicationDate: input.applicationDate ?? businessDate(new Date()), lastContact: input.lastContact ?? null,
    sampleAddress: input.sampleAddress ?? null, forwardedToProductionAt: input.forwardedToProductionAt ?? null,
  });
  const [row] = await tx.select().from(opportunities).where(eq(opportunities.id, opp.id)).limit(1);
  return row!;
}

/** Aşama değiştirir. Kaybedildi aşamasında kayıp nedeni zorunludur (Sheet'teki "Kayıp Nedeni" kolonu). */
export async function moveLead(tx: DbOrTx, input: { id: string; stageCode: string; lostReason?: string | null }, ctx: ActorCtx): Promise<typeof opportunities.$inferSelect> {
  const stages = await ensureLeadStages(tx);
  const stage = stages.find((s) => s.code === input.stageCode);
  if (!stage) throw new NotFoundError('Lead aşaması', input.stageCode);
  if (stage.isLost && !input.lostReason?.trim()) throw new ValidationError('Kaybedilen lead için kayıp nedeni seçin');
  const moved = await moveOpportunity(tx, { id: input.id, stageId: stage.id, lostReason: input.lostReason ?? null }, ctx);
  if (!stage.isLost && moved.lostReason) await tx.update(opportunities).set({ lostReason: null }).where(eq(opportunities.id, input.id));
  return moved;
}

export type LogLeadContactInput = {
  id: string;
  kind: 'call' | 'email' | 'meeting' | 'note' | 'whatsapp';
  body: string;
  nextStep?: string | null;
  followUpDate?: string | null;
};

/** Günlük iş: temas kaydet → aktivite eklenir, "son temas" bugüne çekilir, sonraki adım/takip tarihi güncellenir (tek işlemde). */
export async function logLeadContact(tx: DbOrTx, input: LogLeadContactInput, ctx: ActorCtx): Promise<void> {
  if (!input.body.trim()) throw new ValidationError('Temas notu gerekli');
  const [opp] = await tx.select({ id: opportunities.id }).from(opportunities).where(eq(opportunities.id, input.id)).for('update');
  if (!opp) throw new NotFoundError('Lead', input.id);
  await tx.insert(opportunityActivities).values({ opportunityId: input.id, kind: input.kind, body: input.body.trim(), userId: ctx.userId });
  await tx.update(opportunities).set({
    nextActivity: input.nextStep?.trim() || null,
    nextActivityDate: input.followUpDate ? businessDate(input.followUpDate) : null,
    updatedBy: ctx.userId ?? null,
  }).where(eq(opportunities.id, input.id));
  await patchMeta(tx, input.id, { lastContact: businessDate(new Date()) });
}
