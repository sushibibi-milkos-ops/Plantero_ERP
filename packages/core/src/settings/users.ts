import { and, eq, inArray, ne, sql } from 'drizzle-orm';
import { users, roles, userRoles, sessions, type DbOrTx } from '@plantero/db';
import { ValidationError, NotFoundError } from '../auth/errors.js';
import { hashPassword, hashPin } from '../auth/password.js';
import { writeAudit } from '../audit/index.js';
import type { ActorCtx } from '../types.js';
import { readDeactivationMap, LOCKED_ROLE_CODE } from './roles.js';

/**
 * Kullanıcı yönetimi (Ayarlar > Kullanıcılar).
 * Parola/PIN hash'i hiçbir audit satırına, dönüş değerine ya da hata mesajına girmez.
 */

export const MIN_PASSWORD_LENGTH = 8;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PIN_PATTERN = /^\d{4,6}$/;

export type SafeUser = {
  id: string;
  email: string;
  fullName: string;
  isActive: boolean;
  roleCodes: string[];
};

export type CreateUserInput = { email: string; fullName: string; password: string; roleCodes: string[]; pin?: string | null };

function assertPassword(password: string): void {
  if (!password || password.length < MIN_PASSWORD_LENGTH) {
    throw new ValidationError(`Parola en az ${MIN_PASSWORD_LENGTH} karakter olmalı`);
  }
}

/** Rol kodlarını doğrular: yinelenenler atılır, tümü roles tablosunda var ve aktif olmalı. */
async function resolveRoles(tx: DbOrTx, roleCodes: string[]): Promise<{ id: string; code: string }[]> {
  const codes = Array.from(new Set(roleCodes.map((c) => c.trim()).filter(Boolean)));
  if (!codes.length) throw new ValidationError('En az bir rol seçilmeli');
  const rows = await tx.select({ id: roles.id, code: roles.code }).from(roles).where(inArray(roles.code, codes));
  const found = new Set(rows.map((r) => r.code));
  const unknown = codes.filter((c) => !found.has(c));
  if (unknown.length) throw new ValidationError(`Bilinmeyen rol: ${unknown.join(', ')}`);
  const inactive = await readDeactivationMap(tx);
  const passive = rows.filter((r) => inactive[r.id]).map((r) => r.code);
  if (passive.length) throw new ValidationError(`Pasif rol atanamaz: ${passive.join(', ')}`);
  return rows;
}

/** Kullanıcının mevcut rol kodları */
async function currentRoleCodes(tx: DbOrTx, userId: string): Promise<string[]> {
  const rows = await tx
    .select({ code: roles.code })
    .from(userRoles)
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .where(eq(userRoles.userId, userId));
  return rows.map((r) => r.code).sort();
}

/** `exceptUserId` hariç, aktif ve admin rolüne sahip kullanıcı sayısı */
async function countActiveAdmins(tx: DbOrTx, exceptUserId: string): Promise<number> {
  const [row] = await tx
    .select({ n: sql<string>`count(distinct ${users.id})` })
    .from(users)
    .innerJoin(userRoles, eq(userRoles.userId, users.id))
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .where(and(eq(roles.code, LOCKED_ROLE_CODE), eq(users.isActive, true), ne(users.id, exceptUserId)));
  return Number(row?.n ?? 0);
}

async function loadUser(tx: DbOrTx, userId: string) {
  const [u] = await tx.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!u) throw new NotFoundError('Kullanıcı', userId);
  return u;
}

export async function createUser(tx: DbOrTx, input: CreateUserInput, ctx: ActorCtx): Promise<SafeUser> {
  const email = input.email.trim().toLowerCase();
  const fullName = input.fullName.trim();
  if (!fullName) throw new ValidationError('Ad soyad gerekli');
  if (!EMAIL_PATTERN.test(email)) throw new ValidationError('Geçerli bir e-posta girin');
  assertPassword(input.password);
  const pin = input.pin?.trim() || null;
  if (pin && !PIN_PATTERN.test(pin)) throw new ValidationError('PIN 4-6 haneli rakamlardan oluşmalı');
  const roleRows = await resolveRoles(tx, input.roleCodes);

  const [existing] = await tx.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (existing) throw new ValidationError(`Bu e-posta ile kayıtlı bir kullanıcı zaten var: ${email}`);

  const [row] = await tx
    .insert(users)
    .values({
      email,
      fullName,
      passwordHash: await hashPassword(input.password),
      pinHash: pin ? await hashPin(pin) : null,
      isActive: true,
      createdBy: ctx.userId,
      updatedBy: ctx.userId,
    })
    .returning({ id: users.id, email: users.email, fullName: users.fullName, isActive: users.isActive });
  await tx.insert(userRoles).values(roleRows.map((r) => ({ userId: row!.id, roleId: r.id })));

  const safe: SafeUser = { ...row!, roleCodes: roleRows.map((r) => r.code).sort() };
  await writeAudit(
    tx,
    { action: 'create', tableName: 'users', recordId: safe.id, summary: `Kullanıcı oluşturuldu: ${safe.fullName} (${safe.email})`, after: { ...safe, hasPin: !!pin } },
    ctx,
  );
  return safe;
}

/** Parolayı değiştirir ve kullanıcının tüm açık oturumlarını sonlandırır. */
export async function setUserPassword(tx: DbOrTx, userId: string, newPassword: string, ctx: ActorCtx): Promise<{ userId: string; sessionsRevoked: number }> {
  assertPassword(newPassword);
  const user = await loadUser(tx, userId);
  await tx.update(users).set({ passwordHash: await hashPassword(newPassword), updatedBy: ctx.userId }).where(eq(users.id, userId));
  const revoked = await tx.delete(sessions).where(eq(sessions.userId, userId)).returning({ id: sessions.id });
  await writeAudit(
    tx,
    {
      action: 'update',
      tableName: 'users',
      recordId: userId,
      summary: `Parola sıfırlandı: ${user.fullName} (${revoked.length} oturum sonlandırıldı)`,
      after: { passwordChanged: true, sessionsRevoked: revoked.length },
    },
    ctx,
  );
  return { userId, sessionsRevoked: revoked.length };
}

export async function setUserActive(tx: DbOrTx, userId: string, active: boolean, ctx: ActorCtx): Promise<{ userId: string; isActive: boolean }> {
  const user = await loadUser(tx, userId);
  if (user.isActive === active) return { userId, isActive: active };

  if (!active) {
    if (ctx.userId && ctx.userId === userId) throw new ValidationError('Kendi hesabınızı pasifleştiremezsiniz');
    const codes = await currentRoleCodes(tx, userId);
    if (codes.includes(LOCKED_ROLE_CODE) && (await countActiveAdmins(tx, userId)) === 0) {
      throw new ValidationError('Son aktif sistem yöneticisi (admin) pasifleştirilemez');
    }
  }

  await tx.update(users).set({ isActive: active, updatedBy: ctx.userId }).where(eq(users.id, userId));
  if (!active) await tx.delete(sessions).where(eq(sessions.userId, userId));
  await writeAudit(
    tx,
    {
      action: 'update',
      tableName: 'users',
      recordId: userId,
      summary: `${active ? 'Kullanıcı aktifleştirildi' : 'Kullanıcı pasifleştirildi'}: ${user.fullName}`,
      before: { isActive: user.isActive },
      after: { isActive: active },
    },
    ctx,
  );
  return { userId, isActive: active };
}

export async function updateUser(
  tx: DbOrTx,
  userId: string,
  input: { fullName: string; roleCodes: string[] },
  ctx: ActorCtx,
): Promise<SafeUser> {
  const user = await loadUser(tx, userId);
  const fullName = input.fullName.trim();
  if (!fullName) throw new ValidationError('Ad soyad gerekli');

  const beforeCodes = await currentRoleCodes(tx, userId);
  const wanted = Array.from(new Set(input.roleCodes.map((c) => c.trim()).filter(Boolean)));
  if (!wanted.length) throw new ValidationError('En az bir rol seçilmeli');
  // Yalnızca yeni eklenen roller aktiflik denetiminden geçer (zaten atanmış pasif rol korunabilir)
  const toAddCodes = wanted.filter((c) => !beforeCodes.includes(c));
  const toRemoveCodes = beforeCodes.filter((c) => !wanted.includes(c));
  const addRows = toAddCodes.length ? await resolveRoles(tx, toAddCodes) : [];

  if (toRemoveCodes.includes(LOCKED_ROLE_CODE)) {
    if (ctx.userId && ctx.userId === userId) throw new ValidationError('Kendi hesabınızdan admin rolünü kaldıramazsınız');
    if (user.isActive && (await countActiveAdmins(tx, userId)) === 0) {
      throw new ValidationError('Son aktif sistem yöneticisinin admin rolü kaldırılamaz');
    }
  }

  if (toRemoveCodes.length) {
    const removeRows = await tx.select({ id: roles.id }).from(roles).where(inArray(roles.code, toRemoveCodes));
    await tx.delete(userRoles).where(and(eq(userRoles.userId, userId), inArray(userRoles.roleId, removeRows.map((r) => r.id))));
  }
  if (addRows.length) await tx.insert(userRoles).values(addRows.map((r) => ({ userId, roleId: r.id })));
  await tx.update(users).set({ fullName, updatedBy: ctx.userId }).where(eq(users.id, userId));

  const afterCodes = await currentRoleCodes(tx, userId);
  await writeAudit(
    tx,
    {
      action: 'update',
      tableName: 'users',
      recordId: userId,
      summary: `Kullanıcı güncellendi: ${fullName}`,
      before: { fullName: user.fullName, roleCodes: beforeCodes },
      after: { fullName, roleCodes: afterCodes },
    },
    ctx,
  );
  return { id: userId, email: user.email, fullName, isActive: user.isActive, roleCodes: afterCodes };
}
