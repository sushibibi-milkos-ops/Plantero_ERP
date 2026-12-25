# Ayarlar modülü

Rotalar: `/ayarlar/kullanicilar`, `/ayarlar/roller`, `/ayarlar/audit`, `/ayarlar/veri`. Hepsi `admin.users` izniyle korunur.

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

## Veri — demo verisini temizle (`/ayarlar/veri`)

> **GERİ ALINAMAZ.** İşlem tek transaction'dır (hata olursa hiçbir şey silinmez) ama başarıdan sonra veri yalnızca yedekten döner.

Core: `packages/core/src/maintenance/purge-demo.ts` (`purgeDemoData`, `countPurgeTargets`, `DELETE_ORDER`, `KEPT_TABLES`).
Action: `purgeDemoDataAction` (`admin.users` + `withAudit`; sunucuda da `TEMİZLE` onay metni doğrulanır). UI: `modules/settings/components/data-overview.tsx`.
Komut satırı: `pnpm db:purge-demo --yes`. Temiz kurulum: `pnpm db:seed --profile clean`, `pnpm db:reset --profile clean` veya `PLANTERO_SEED_PROFILE=clean` (Railway/VPS ilk açılış).
`TRUNCATE` yok: açık tablo listesiyle FK sırasında `DELETE` (listenin FK grafiğiyle uyumu `purge-demo.test.ts`'te canlı DB'den doğrulanır).

**Kalır (ana veri):** users, roles, permissions, role_permissions, user_roles, sessions, settings, uoms, product_categories, products, product_barcodes, sku_segments,
boms, bom_lines, warehouses, locations, production_lines, machines, maintenance_plans, qc_templates, qc_template_items, accounts (hesap planı; cari alt hesapları hariç),
journals, fiscal_periods, taxes, hs_codes, sales_channels, price_lists, price_list_items, opportunity_stages, dunning_rules, reorder_rules, exchange_rates.

**Silinir:** partners (+ adres/kişi), supplier_products, customer_prices, supplier_scores, opportunities (+aktiviteler), sales_orders/teklifler (+satırlar), deliveries, invoices, payments (+eşleştirmeler),
journal_entries/lines, vat_periods, bank_accounts/statement imports/transactions, reconciliation_*, loans (+taksitler), budgets, cashflow_*, channel_assumptions/orders/settlements, fixed_expenses, forecasts, dunning_actions,
purchase_orders, receipts, stock_lots/quants/moves, stock_counts, transfers, scraps, replenishment_runs, work_orders (+malzeme/çıktı/tüketim/olay/fire), downtimes, oee_records, maintenance_orders,
qc_checks, recalls, export_*, rnd_projects (+pano kolonları, kartlar, yorumlar, deneme reçeteleri), notifications, approvals, attachments, document_index, document_links, job_runs, audit_log,
ve `accounts` içinde cariye bağlı alt hesaplar (`partner_id` dolu).

**Yan etkiler:** `sequences.next = 1` (belge numaraları baştan), `products.average_cost = 0` (standart maliyet dokunulmaz), `reorder_rules.preferred_supplier_id` ve `boms.source_trial_version_id` NULL.
Listede olmayan tek tablo `sequences`'tır (sıfırlanır, silinmez). Şemaya yeni tablo eklenirse `purge-demo.test.ts` ilk testi (her tablo sınıflandırılmış) kırılır — hareket/demo ise `DELETE_ORDER`'a, ana veri ise `KEPT_TABLES`'a eklenmelidir.
Bütünlük: `pnpm db:check` temizlenmiş veritabanında da 0 ihlal (kural gevşetmesi gerekmedi; kurallar boş kümede doğal olarak geçer).
