import { eq } from 'drizzle-orm';
import type { DbOrTx } from '../client.js';
import { machines, productionLines, products, users, warehouses } from '../schema/index.js';
import {
  D, toDb, sum, SYSTEM_ACTOR, businessDate, addDays,
} from '@plantero/core';
import { createPlan, generateOrderForPlan } from '@plantero/core/maintenance/plans';
import { reportBreakdown, startOrder, completeOrder } from '@plantero/core/maintenance/orders';
import { recomputeOeeForRange } from '@plantero/core/maintenance/oee';
import { readDebugFixture, log, type SeedSummary } from './_helpers.js';

type MachineDef = {
  code: string; name: string; category: string; lineCode: string | null; powerKw: string | null; note: string;
};

async function tireWarehouseId(tx: DbOrTx): Promise<string> {
  const [row] = await tx.select({ id: warehouses.id }).from(warehouses).where(eq(warehouses.code, 'DEMO-FAB')).limit(1);
  if (!row) throw new Error('seed:maintenance — DEMO-FAB deposu bulunamadı');
  return row.id;
}

async function seedMachines(tx: DbOrTx, summary: SeedSummary): Promise<Map<string, typeof machines.$inferSelect>> {
  const lines = await tx.select().from(productionLines);
  const lineIdByCode = new Map(lines.map((l) => [l.code, l.id]));
  const warehouseId = await tireWarehouseId(tx);
  const [sealerProduct] = await tx.select().from(products).where(eq(products.shortCode, 'EKP-URT-PKT-01')).limit(1);

  const fixture = await readDebugFixture<{ machines: MachineDef[]; totalEquipmentValue: string; defaultEquipmentWeight: string }>('operations');
  const weights = fixture.machines.map((machine) => D(machine.powerKw ?? fixture.defaultEquipmentWeight));
  const totalWeight = sum(weights);

  const byCode = new Map<string, typeof machines.$inferSelect>();
  for (let i = 0; i < fixture.machines.length; i++) {
    const def = fixture.machines[i]!;
    const purchaseCost = toDb(D(fixture.totalEquipmentValue).mul(weights[i]!).div(totalWeight));
    const [row] = await tx
      .insert(machines)
      .values({
        code: def.code, name: def.name, category: def.category, lineId: def.lineCode ? (lineIdByCode.get(def.lineCode) ?? null) : null,
        warehouseId, productId: def.code === 'MK-008' ? (sealerProduct?.id ?? null) : null,
        powerKw: def.powerKw, purchaseCost, status: 'idle', note: def.note,
      })
      .onConflictDoUpdate({
        target: machines.code,
        set: { name: def.name, category: def.category, lineId: def.lineCode ? (lineIdByCode.get(def.lineCode) ?? null) : null, powerKw: def.powerKw, purchaseCost, note: def.note },
      })
      .returning();
    byCode.set(def.code, row!);
  }
  summary.add('machines', fixture.machines.length);
  log('maintenance', `${fixture.machines.length} makine kartı seed edildi (sentetik)`);
  return byCode;
}

type PlanDef = {
  machineCode: string; name: string; intervalValue: number; intervalUnit: 'day' | 'week' | 'month' | 'runtime_hours';
  checklist: string[]; estimatedMinutes: number;
};

const PLAN_DEFS = (await readDebugFixture<{ planDefs: PlanDef[] }>('maintenance')).planDefs;

async function seedPlans(tx: DbOrTx, byCode: Map<string, typeof machines.$inferSelect>, assigneeId: string | null, summary: SeedSummary): Promise<Map<string, Awaited<ReturnType<typeof createPlan>>>> {
  const byPlanMachine = new Map<string, Awaited<ReturnType<typeof createPlan>>>();
  for (const def of PLAN_DEFS) {
    const machine = byCode.get(def.machineCode);
    if (!machine) throw new Error(`seed:maintenance — plan için makine bulunamadı: ${def.machineCode}`);
    const plan = await createPlan(tx, { machineId: machine.id, name: def.name, intervalValue: def.intervalValue, intervalUnit: def.intervalUnit, checklist: def.checklist, estimatedMinutes: def.estimatedMinutes, assigneeId }, SYSTEM_ACTOR);
    byPlanMachine.set(def.machineCode, plan);
  }
  summary.add('maintenance_plans', PLAN_DEFS.length);
  log('maintenance', `${PLAN_DEFS.length} periyodik bakım planı oluşturuldu`);
  return byPlanMachine;
}

// 1x1 şeffaf PNG — seed'de gerçek bir kamera görüntüsü yerine deterministik yer tutucu (arıza fotoğrafı).
const PLACEHOLDER_PHOTO = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

const addHours = (d: Date, h: number): Date => new Date(d.getTime() + h * 3_600_000);
/**
 * Seed gece yarısına yakın (Europe/Istanbul) koşarsa `reportedAt + 1,5 saat` bir SONRAKİ takvim gününe
 * taşıyor; `completeOrder` bakım maliyet fişini o `asOf` tarihiyle postaladığından yevmiye "gelecek
 * tarihli" kalıyordu (I33). Bu yüzden ileri alınan zaman damgaları aynı iş gününün son saniyesiyle
 * sınırlanır: takvim günü değişecekse 23:59:30 (+03) kullanılır — duruş süresi kısalır ama tarih
 * bugünde kalır.
 */
const clampToBusinessDay = (d: Date, ref: Date): Date => {
  const day = businessDate(ref);
  return businessDate(d) === day ? d : new Date(`${day}T23:59:30+03:00`);
};
const forward = (from: Date, h: number): Date => clampToBusinessDay(addHours(from, h), from);

async function seedOrders(
  tx: DbOrTx,
  byCode: Map<string, typeof machines.$inferSelect>,
  plans: Map<string, Awaited<ReturnType<typeof createPlan>>>,
  summary: SeedSummary,
): Promise<void> {
  const now = new Date();

  // 2 arıza (fotoğraflı), TAMAMLANMIŞ — bugünün kullanılabilirliğini gerçekten düşürür (§Kabul).
  // `reportBreakdown` duruşu KENDİ çağrıldığı anda (`new Date()`) başlatır — bu yüzden gerçekçi bir
  // onarım süresi üretmek için `startOrder`/`completeOrder`'a dönen `reportedAt`'tan İLERİ (asla geri
  // değil) bir `asOf` verilir; aksi halde duruş süresi ~0 dk çıkar (ilk sürümün hatası).
  const bo1 = await reportBreakdown(tx, {
    machineId: byCode.get('MK-005')!.id, title: 'Dolum başlığı sızdırıyor', description: 'Vardiya başında nozul altında sıvı birikmesi fark edildi.',
    priority: 'high', photos: [{ fileName: 'ariza-mk005-1.png', mimeType: 'image/png', dataUrl: PLACEHOLDER_PHOTO }, { fileName: 'ariza-mk005-2.png', mimeType: 'image/png', dataUrl: PLACEHOLDER_PHOTO }],
  }, SYSTEM_ACTOR);
  await startOrder(tx, bo1.id, SYSTEM_ACTOR, { asOf: forward(bo1.reportedAt, 0.1) });
  await completeOrder(tx, bo1.id, { rootCause: 'Nozul contası aşınmış', resolution: 'Conta değiştirildi, sızdırmazlık test edildi', laborMinutes: 75, laborCost: '450', partsCost: '180', asOf: forward(bo1.reportedAt, 1.5) }, SYSTEM_ACTOR);

  const bo2 = await reportBreakdown(tx, {
    machineId: byCode.get('MK-014')!.id, title: 'Gramaj sapması — toz dolumu tutarsız', description: 'Ardışık paketlerde ±3g sapma gözlendi, hat durduruldu.',
    priority: 'critical', photos: [{ fileName: 'ariza-mk014-1.png', mimeType: 'image/png', dataUrl: PLACEHOLDER_PHOTO }],
  }, SYSTEM_ACTOR);
  await startOrder(tx, bo2.id, SYSTEM_ACTOR, { asOf: forward(bo2.reportedAt, 0.05) });
  await completeOrder(tx, bo2.id, { rootCause: 'Yük hücresi kalibrasyon kayması', resolution: 'Yeniden kalibre edildi', laborMinutes: 40, laborCost: '200', partsCost: '0', asOf: forward(bo2.reportedAt, 0.75) }, SYSTEM_ACTOR);

  // 3 periyodik, TAMAMLANMIŞ — periyodik bakımın kendisi duruş üretmez (yalnızca arıza `downtimes`
  // açar, bkz. orders.ts); yalnızca başlangıç/bitiş saatleri gerçekçi bir çalışma süresi (dk cinsinden)
  // ile ileri doğru ilerler.
  const periodicDefs: Array<{ machineCode: string; durationMinutes: number }> = [
    { machineCode: 'MK-001', durationMinutes: 30 },
    { machineCode: 'MK-023', durationMinutes: 10 },
    { machineCode: 'MK-018', durationMinutes: 20 },
  ];
  for (const def of periodicDefs) {
    const plan = plans.get(def.machineCode);
    if (!plan) throw new Error(`seed:maintenance — periyodik plan bulunamadı: ${def.machineCode}`);
    const { order } = await generateOrderForPlan(tx, plan, SYSTEM_ACTOR, { scheduledFor: businessDate(now) });
    await startOrder(tx, order.id, SYSTEM_ACTOR, { asOf: forward(order.reportedAt, 0.02) });
    await completeOrder(tx, order.id, { resolution: 'Kontrol listesi tamamlandı, anormallik yok', asOf: forward(order.reportedAt, def.durationMinutes / 60) }, SYSTEM_ACTOR);
  }

  // 1 AÇIK arıza — makine hâlâ down, kanban/liste "reported" kolonunda görünür.
  await reportBreakdown(tx, {
    machineId: byCode.get('MK-011')!.id, title: 'Mikser motorunda anormal ses', description: 'Operatör devreye alırken metalik ses duyuldu, güvenlik için durduruldu.', priority: 'high',
  }, SYSTEM_ACTOR);

  summary.add('maintenance_orders', 6);
  log('maintenance', '6 bakım iş emri oluşturuldu (2 arıza fotoğraflı tamamlanmış, 3 periyodik tamamlanmış, 1 açık arıza)');
}

export async function seedMaintenance(tx: DbOrTx, summary: SeedSummary): Promise<void> {
  const [existing] = await tx.select({ id: machines.id }).from(machines).limit(1);
  if (existing) {
    log('maintenance', 'makineler zaten var — atlanıyor (idempotent)');
    return;
  }

  log('maintenance', 'makine kartları, bakım planları, iş emirleri, OEE...');
  const byCode = await seedMachines(tx, summary);

  const [bakimUser] = await tx.select({ id: users.id }).from(users).where(eq(users.email, 'bakim@plantero.local')).limit(1);
  const assigneeId = bakimUser?.id ?? null;

  const plans = await seedPlans(tx, byCode, assigneeId, summary);
  await seedOrders(tx, byCode, plans, summary);

  // 30 günlük OEE — üretim seed'inin geçmiş iş emri günleri (-28,-21,-14,-7,-3,0) + bugünün bakım
  // duruşları gerçek `downtimes`/`work_order_outputs` verisinden hesaplanır (bkz. maintenance/oee.ts).
  const today = businessDate(new Date());
  const recomputed = await recomputeOeeForRange(tx, addDays(today, -29), today);
  summary.add('oee_records', recomputed);
  log('maintenance', `${recomputed} günlük OEE kaydı hesaplandı (son 30 gün)`);
}
