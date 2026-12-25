'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { db } from '@plantero/db';
import { createRole, updateRolePermissions, setRoleActive } from '@plantero/core/settings/roles';
import { purgeDemoData } from '@plantero/core/maintenance/purge-demo';
import { createUser, updateUser, setUserPassword, setUserActive } from '@plantero/core/settings/users';
import { requirePermission } from '@/lib/auth';
import { withAudit } from '@/lib/actions';

/**
 * Ayarlar > Roller server action'ları.
 * İzin: `admin.users` (nav.ts'te /ayarlar/roller ve /ayarlar/kullanicilar zaten bu izinle
 * korunuyor — ARCHITECTURE.md §4 izin sözlüğünde rol/izin yönetimi için ayrı bir
 * `settings.manage`/`users.manage` kodu YOK; en yakın karşılığı `admin.users`).
 */

function revalidateRoles() {
  revalidatePath('/ayarlar/roller');
}

const createRoleSchema = z.object({
  code: z.string().trim().min(2, 'En az 2 karakter').max(40, 'En fazla 40 karakter'),
  name: z.string().trim().min(1, 'Rol adı gerekli').max(100),
  description: z.string().trim().max(300).optional().nullable(),
});

export const createRoleAction = withAudit('settings.createRole', async (raw: z.infer<typeof createRoleSchema>) => {
  const user = await requirePermission('admin.users');
  const input = createRoleSchema.parse(raw);
  const role = await db.transaction((tx) => createRole(tx, input, user.actor));
  revalidateRoles();
  return {
    data: { id: role.id, code: role.code, name: role.name },
    message: `Rol oluşturuldu: ${role.name}`,
    audit: { action: 'create' as const, tableName: 'roles', recordId: role.id, summary: `Rol oluşturuldu: ${role.name} (${role.code})`, after: role },
  };
});

const updatePermissionsSchema = z.object({
  roleId: z.string().uuid(),
  permissionCodes: z.array(z.string()),
});

export const updateRolePermissionsAction = withAudit('settings.updateRolePermissions', async (raw: z.infer<typeof updatePermissionsSchema>) => {
  const user = await requirePermission('admin.users');
  const input = updatePermissionsSchema.parse(raw);
  const result = await db.transaction((tx) => updateRolePermissions(tx, input.roleId, input.permissionCodes, user.actor));
  revalidateRoles();
  return {
    data: result,
    message: `İzinler kaydedildi (${result.permissionCodes.length} izin)`,
    audit: {
      action: 'update' as const,
      tableName: 'role_permissions',
      recordId: input.roleId,
      summary: `Rol izinleri güncellendi (${result.permissionCodes.length} izin)`,
      after: { permissionCodes: result.permissionCodes },
    },
  };
});

const setActiveSchema = z.object({ roleId: z.string().uuid(), active: z.boolean() });

export const setRoleActiveAction = withAudit('settings.setRoleActive', async (raw: z.infer<typeof setActiveSchema>) => {
  const user = await requirePermission('admin.users');
  const input = setActiveSchema.parse(raw);
  const result = await db.transaction((tx) => setRoleActive(tx, input.roleId, input.active, user.actor));
  revalidateRoles();
  return {
    data: result,
    message: result.isActive ? 'Rol aktifleştirildi' : 'Rol pasifleştirildi',
    audit: {
      action: 'update' as const,
      tableName: 'roles',
      recordId: input.roleId,
      summary: result.isActive ? 'Rol aktifleştirildi' : 'Rol pasifleştirildi',
      after: { isActive: result.isActive },
    },
  };
});

/* ==================================================================== */
/* Kullanıcı yönetimi (/ayarlar/kullanicilar)                           */
/* Audit `after` alanına parola/PIN/hash ASLA girmez (core servisleri SafeUser döner). */
/* ==================================================================== */

function revalidateUsers() {
  revalidatePath('/ayarlar/kullanicilar');
}

const passwordField = z.string().min(8, 'Parola en az 8 karakter olmalı').max(128);
const roleCodesField = z.array(z.string().trim().min(1)).min(1, 'En az bir rol seçin');

const createUserSchema = z.object({
  email: z.string().trim().toLowerCase().email('Geçerli bir e-posta girin'),
  fullName: z.string().trim().min(1, 'Ad soyad gerekli').max(120),
  password: passwordField,
  roleCodes: roleCodesField,
  pin: z.string().trim().regex(/^\d{4,6}$/, 'PIN 4-6 haneli rakam olmalı').optional().or(z.literal('')),
});

export const createUserAction = withAudit('settings.createUser', async (raw: z.input<typeof createUserSchema>) => {
  const user = await requirePermission('admin.users');
  const input = createUserSchema.parse(raw);
  const created = await db.transaction((tx) => createUser(tx, { ...input, pin: input.pin || null }, user.actor));
  revalidateUsers();
  return {
    data: created,
    message: `Kullanıcı oluşturuldu: ${created.fullName}`,
    audit: { action: 'create' as const, tableName: 'users', recordId: created.id, summary: `Kullanıcı oluşturuldu: ${created.fullName} (${created.email})`, after: created },
  };
});

const updateUserSchema = z.object({
  userId: z.string().uuid(),
  fullName: z.string().trim().min(1, 'Ad soyad gerekli').max(120),
  roleCodes: roleCodesField,
});

export const updateUserAction = withAudit('settings.updateUser', async (raw: z.input<typeof updateUserSchema>) => {
  const user = await requirePermission('admin.users');
  const input = updateUserSchema.parse(raw);
  const updated = await db.transaction((tx) => updateUser(tx, input.userId, { fullName: input.fullName, roleCodes: input.roleCodes }, user.actor));
  revalidateUsers();
  return {
    data: updated,
    message: 'Kullanıcı güncellendi',
    audit: { action: 'update' as const, tableName: 'users', recordId: updated.id, summary: `Kullanıcı güncellendi: ${updated.fullName}`, after: updated },
  };
});

const resetPasswordSchema = z.object({ userId: z.string().uuid(), password: passwordField });

export const resetUserPasswordAction = withAudit('settings.resetUserPassword', async (raw: z.input<typeof resetPasswordSchema>) => {
  const user = await requirePermission('admin.users');
  const input = resetPasswordSchema.parse(raw);
  const result = await db.transaction((tx) => setUserPassword(tx, input.userId, input.password, user.actor));
  revalidateUsers();
  return {
    data: result,
    message: 'Parola sıfırlandı; kullanıcının açık oturumları sonlandırıldı',
    audit: {
      action: 'update' as const,
      tableName: 'users',
      recordId: input.userId,
      summary: 'Kullanıcı parolası sıfırlandı',
      after: { passwordChanged: true, sessionsRevoked: result.sessionsRevoked },
    },
  };
});

const setUserActiveSchema = z.object({ userId: z.string().uuid(), active: z.boolean() });

export const setUserActiveAction = withAudit('settings.setUserActive', async (raw: z.input<typeof setUserActiveSchema>) => {
  const user = await requirePermission('admin.users');
  const input = setUserActiveSchema.parse(raw);
  const result = await db.transaction((tx) => setUserActive(tx, input.userId, input.active, user.actor));
  revalidateUsers();
  const message = result.isActive ? 'Kullanıcı aktifleştirildi' : 'Kullanıcı pasifleştirildi';
  return {
    data: result,
    message,
    audit: { action: 'update' as const, tableName: 'users', recordId: input.userId, summary: message, after: { isActive: result.isActive } },
  };
});

/**
 * Ayarlar > Veri: demo verisini temizle (GERİ ALINAMAZ). Onay metni sunucuda da doğrulanır.
 * Audit: sistem tablosu, silinen toplam satır + tablo listesi (audit_log da silindiği için kayıt işlemden SONRA yazılır).
 */
export const purgeDemoDataAction = withAudit('settings.purgeDemoData', async (raw: { confirm: string }) => {
  const user = await requirePermission('admin.users');
  const { confirm } = z.object({ confirm: z.string() }).parse(raw);
  if (confirm.trim().toLocaleUpperCase('tr-TR') !== 'TEMİZLE') throw new Error('Onay metni hatalı: TEMİZLE yazın.');
  const result = await db.transaction((tx) => purgeDemoData(tx, user.actor));
  const total = Object.values(result.deleted).reduce((a, b) => a + b, 0);
  revalidatePath('/', 'layout');
  const nonEmpty = Object.entries(result.deleted).filter(([, n]) => n > 0);
  return {
    data: { ...result, total },
    message: `Demo verisi temizlendi (${total.toLocaleString('tr-TR')} satır)`,
    audit: {
      action: 'other' as const,
      tableName: 'system',
      recordId: null,
      summary: `Demo verisi temizlendi: ${total} satır silindi — ${nonEmpty.map(([t, n]) => `${t}=${n}`).join(', ')}`,
      after: { deleted: result.deleted },
    },
  };
});
