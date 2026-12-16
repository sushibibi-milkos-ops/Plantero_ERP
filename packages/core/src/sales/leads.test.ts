import { describe, it, expect } from 'vitest';
import { eq } from 'drizzle-orm';
import { opportunities } from '@plantero/db';
import { createLead, moveLead, logLeadContact, followUpStatus, ensureLeadStages } from './leads.js';
import { getFunnel } from './crm.js';
import { withRollback, ctx } from '../__tests__/helpers.js';

describe('sales/leads', () => {
  it('takip durumu: kapandı / gecikti / bugün / planlı / tarihsiz', () => {
    const today = '2026-12-16';
    expect(followUpStatus({ nextActivityDate: '2026-12-01', closed: true }, today)).toBe('closed');
    expect(followUpStatus({ nextActivityDate: '2026-12-15', closed: false }, today)).toBe('overdue');
    expect(followUpStatus({ nextActivityDate: '2026-12-16', closed: false }, today)).toBe('today');
    expect(followUpStatus({ nextActivityDate: '2026-12-20', closed: false }, today)).toBe('planned');
    expect(followUpStatus({ nextActivityDate: null, closed: false }, today)).toBe('none');
  });

  it('lead oluştur → temas kaydet → kayıp nedeni olmadan kaybedilemez → klasik hunide görünmez', async () => {
    await withRollback(async (tx) => {
      await ensureLeadStages(tx);
      const lead = await createLead(tx, { company: 'Test Market', city: 'İzmir', businessType: 'Market / Perakende', followUpDate: '2026-12-20' }, ctx);
      expect(lead.docNo).toMatch(/^OPP-/);
      expect((lead.meta as { kind?: string; city?: string }).kind).toBe('lead');
      expect((lead.meta as { city?: string }).city).toBe('İzmir');

      await logLeadContact(tx, { id: lead.id, kind: 'call', body: 'aradım açmadı', nextStep: 'tekrar ara', followUpDate: '2026-12-22' }, ctx);
      const [after] = await tx.select().from(opportunities).where(eq(opportunities.id, lead.id));
      expect(after!.nextActivity).toBe('tekrar ara');
      expect(after!.nextActivityDate).toBe('2026-12-22');
      expect((after!.meta as { lastContact?: string }).lastContact).toBeTruthy();

      await expect(moveLead(tx, { id: lead.id, stageCode: 'ld_lost' }, ctx)).rejects.toThrow(/kayıp nedeni/i);
      const lost = await moveLead(tx, { id: lead.id, stageCode: 'ld_lost', lostReason: 'Fiyat yüksek' }, ctx);
      expect(lost.lostReason).toBe('Fiyat yüksek');
      expect(lost.closedAt).not.toBeNull();

      const funnel = await getFunnel(tx);
      expect(funnel.stages.some((s) => s.stage.code.startsWith('ld_'))).toBe(false);
    });
  });
});
