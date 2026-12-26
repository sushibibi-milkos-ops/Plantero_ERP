# Ayarlar modülü

Rotalar: `/ayarlar` (yetkiye göre kutular, `admin.*` izinlerinden biri yeterli), `/ayarlar/kullanicilar` ve `/ayarlar/roller` (`admin.users`), `/ayarlar/audit` (ekrandaki adı İşlem Geçmişi, `admin.audit`).

Seed mevcut veri tabanında rol iznini yalnızca ekler, silmez. İzin kaldırmak için Roller ekranı kullanılır.

## Kullanıcı yönetimi (`/ayarlar/kullanicilar`)

Core servis: `packages/core/src/settings/users.ts` (`createUser`, `updateUser`, `setUserPassword`, `setUserActive`).
Server action'lar: `apps/web/src/modules/settings/actions.ts` (`createUserAction`, `updateUserAction`,
`resetUserPasswordAction`, `setUserActiveAction`) — `requirePermission('admin.users')` + `withAudit` + zod + `db.transaction`.

| Eylem | Kural |
|---|---|
| Yeni kullanıcı | E-posta trim + küçük harf, benzersiz; parola >= 8 karakter; en az 1 rol (var ve aktif olmalı); opsiyonel operatör PIN 4-6 hane |
| Düzenle | Ad + rol seti (fark bazlı); kendi hesabından `admin` rolü düşürülemez; son aktif adminin `admin` rolü kaldırılamaz |
| Parola sıfırla | >= 8 karakter; kullanıcının tüm `sessions` satırları silinir (açık oturumlar sonlanır) |
| Pasifleştir / Aktifleştir | Kendi hesabı ve son aktif admin pasifleştirilemez; pasifleştirmede oturumlar silinir; giriş `is_active` ile reddedilir |

- Parola ve PIN yalnızca bcrypt hash olarak saklanır; audit satırlarına (`audit_log.after`) ve action dönüşlerine hash/parola girmez
  (audit'te yalnızca `passwordChanged: true`, `hasPin`).
- Üretilen parola (16 karakter, `crypto.getRandomValues`) oluşturma/sıfırlama sonrası pencerede bir kez gösterilir ve kopyalanabilir;
  pencere kapanınca kaybolur.
- Pasif roller (`roles.is_active` şemada yok; bkz. `settings.roles.deactivated_roles`) yeni kullanıcıya atanamaz ve listede gizlenir;
  düzenlemede kullanıcıda zaten olan pasif roller "(pasif)" etiketiyle korunur.
- UI: `modules/settings/components/{new-user-dialog,edit-user-dialog,reset-password-dialog,toggle-user-active-dialog,password-field,role-checklist}.tsx`.
- Testler: `packages/core/src/settings/users.test.ts` (vitest), `apps/web/e2e/settings-users.spec.ts` (Playwright).
