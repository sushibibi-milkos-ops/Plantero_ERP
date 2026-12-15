import { describe, it, expect } from 'vitest';
import { eq } from 'drizzle-orm';
import { users, userRoles, sessions, roles, type Tx } from '@plantero/db';
import { verifyPassword } from '../auth/password.js';
import { createSession } from '../auth/session.js';
import { ValidationError, NotFoundError } from '../auth/errors.js';
import { createUser, setUserPassword, setUserActive, updateUser } from './users.js';
import { withRollback, suffix, ctx } from '../__tests__/helpers.js';

async function ensureRole(tx: Tx, code: string) {
  await tx.insert(roles).values({ code, name: code }).onConflictDoNothing({ target: roles.code });
}

describe('settings/users — kullanıcı yönetimi', () => {
  it('createUser: e-posta normalize edilir, hash saklanır, roller atanır', async () => {
    await withRollback(async (tx) => {
      const s = suffix().toLowerCase();
      await ensureRole(tx, 'satis');
      const u = await createUser(tx, { email: `  Yeni.${s}@Plantero.Local `, fullName: ' Test Kişi ', password: 'Gecici!2026', roleCodes: ['satis'], pin: '4321' }, ctx);
      expect(u.email).toBe(`yeni.${s}@plantero.local`);
      expect(u.fullName).toBe('Test Kişi');
      expect(u.roleCodes).toEqual(['satis']);
      expect(JSON.stringify(u)).not.toMatch(/hash/i);
      const [row] = await tx.select().from(users).where(eq(users.id, u.id));
      expect(row!.passwordHash).not.toBe('Gecici!2026');
      expect(await verifyPassword('Gecici!2026', row!.passwordHash)).toBe(true);
      expect(row!.pinHash).toBeTruthy();
    });
  });

  it('createUser: çift e-posta, kısa parola, rolsüz, bilinmeyen rol, kötü PIN reddedilir', async () => {
    await withRollback(async (tx) => {
      const s = suffix().toLowerCase();
      await ensureRole(tx, 'satis');
      const base = { email: `a.${s}@plantero.local`, fullName: 'A', password: 'Gecici!2026', roleCodes: ['satis'] };
      await createUser(tx, base, ctx);
      await expect(createUser(tx, { ...base, email: base.email.toUpperCase() }, ctx)).rejects.toThrow(/zaten var/);
      await expect(createUser(tx, { ...base, email: `b.${s}@plantero.local`, password: 'kisa' }, ctx)).rejects.toThrow(/en az 8/);
      await expect(createUser(tx, { ...base, email: `c.${s}@plantero.local`, roleCodes: [] }, ctx)).rejects.toThrow(/rol/);
      await expect(createUser(tx, { ...base, email: `d.${s}@plantero.local`, roleCodes: ['yok_boyle_rol'] }, ctx)).rejects.toThrow(/Bilinmeyen rol/);
      await expect(createUser(tx, { ...base, email: `e.${s}@plantero.local`, pin: '12' }, ctx)).rejects.toThrow(ValidationError);
    });
  });

  it('setUserPassword: parola değişir, oturumlar sonlanır', async () => {
    await withRollback(async (tx) => {
      const s = suffix().toLowerCase();
      await ensureRole(tx, 'satis');
      const u = await createUser(tx, { email: `p.${s}@plantero.local`, fullName: 'P', password: 'Eski!Parola1', roleCodes: ['satis'] }, ctx);
      await createSession(tx, u.id);
      await expect(setUserPassword(tx, u.id, 'kisa', ctx)).rejects.toThrow(ValidationError);
      const res = await setUserPassword(tx, u.id, 'Yeni!Parola2', ctx);
      expect(res.sessionsRevoked).toBe(1);
      const [row] = await tx.select().from(users).where(eq(users.id, u.id));
      expect(await verifyPassword('Yeni!Parola2', row!.passwordHash)).toBe(true);
      expect(await verifyPassword('Eski!Parola1', row!.passwordHash)).toBe(false);
      expect(await tx.select().from(sessions).where(eq(sessions.userId, u.id))).toHaveLength(0);
      await expect(setUserPassword(tx, '00000000-0000-0000-0000-000000000000', 'Yeni!Parola2', ctx)).rejects.toThrow(NotFoundError);
    });
  });

  it('setUserActive: pasifleştirme oturumları siler; kendini ve son aktif admini reddeder', async () => {
    await withRollback(async (tx) => {
      const s = suffix().toLowerCase();
      await ensureRole(tx, 'satis');
      await ensureRole(tx, 'admin');
      const u = await createUser(tx, { email: `s.${s}@plantero.local`, fullName: 'S', password: 'Gecici!2026', roleCodes: ['satis'] }, ctx);
      await createSession(tx, u.id);
      await setUserActive(tx, u.id, false, ctx);
      expect((await tx.select().from(users).where(eq(users.id, u.id)))[0]!.isActive).toBe(false);
      expect(await tx.select().from(sessions).where(eq(sessions.userId, u.id))).toHaveLength(0);
      await setUserActive(tx, u.id, true, ctx);

      // kendi hesabı
      await expect(setUserActive(tx, u.id, false, { ...ctx, userId: u.id })).rejects.toThrow(/Kendi hesabınızı/);

      // Diğer tüm aktif adminleri pasifleştirip tek admin bırak → son admin reddi
      const adminRole = (await tx.select().from(roles).where(eq(roles.code, 'admin')))[0]!;
      const others = await tx.select({ userId: userRoles.userId }).from(userRoles).where(eq(userRoles.roleId, adminRole.id));
      for (const o of others) await tx.update(users).set({ isActive: false }).where(eq(users.id, o.userId));
      const a = await createUser(tx, { email: `adm.${s}@plantero.local`, fullName: 'Adm', password: 'Gecici!2026', roleCodes: ['admin'] }, ctx);
      await expect(setUserActive(tx, a.id, false, ctx)).rejects.toThrow(/Son aktif/);
      // ikinci admin varsa izin verilir
      const a2 = await createUser(tx, { email: `adm2.${s}@plantero.local`, fullName: 'Adm2', password: 'Gecici!2026', roleCodes: ['admin'] }, ctx);
      await expect(setUserActive(tx, a.id, false, ctx)).resolves.toMatchObject({ isActive: false });
      void a2;
    });
  });

  it('updateUser: rol seti fark bazlı güncellenir; kendi admin rolü düşürülemez', async () => {
    await withRollback(async (tx) => {
      const s = suffix().toLowerCase();
      for (const c of ['satis', 'depo', 'admin']) await ensureRole(tx, c);
      const u = await createUser(tx, { email: `r.${s}@plantero.local`, fullName: 'R', password: 'Gecici!2026', roleCodes: ['satis', 'depo'] }, ctx);
      const r1 = await updateUser(tx, u.id, { fullName: 'R Yeni', roleCodes: ['depo', 'admin'] }, ctx);
      expect(r1.fullName).toBe('R Yeni');
      expect(r1.roleCodes).toEqual(['admin', 'depo']);
      await expect(updateUser(tx, u.id, { fullName: 'R', roleCodes: [] }, ctx)).rejects.toThrow(/rol/);
      await expect(updateUser(tx, u.id, { fullName: 'R', roleCodes: ['depo'] }, { ...ctx, userId: u.id })).rejects.toThrow(/admin rolünü/);
      expect(await tx.select().from(userRoles).where(eq(userRoles.userId, u.id))).toHaveLength(2);
    });
  });
});
