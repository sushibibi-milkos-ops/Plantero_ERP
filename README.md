# Plantero ERP

Plantero ERP, yerel geliştirmede dosyalardan okunan sentetik örnek verilerle çalışır.

## Kurulum
```bash
pnpm install
cp .env.example .env           # DATABASE_URL, REDIS_URL
docker compose up -d           # ya da yerel Postgres 16 + Redis
pnpm db:reset                  # şema + sentetik seed
pnpm dev                       # web :3000 + worker
```
Ürün kararları: `docs/development/plantero-erp-spec.md`. Test hesapları: `docs/TEST-ACCOUNTS.md`. Mimari ve servis sözleşmeleri: `docs/ARCHITECTURE.md`. Bütünlük kuralları: `docs/INVARIANTS.md`. Varsayımlar: `docs/ASSUMPTIONS.md`.

## Kalite döngüleri
- `pnpm db:check` — muhasebe/stok/lot bütünlüğü (sıfır tolerans)
- `pnpm e2e` — Playwright uçtan uca akışlar
- `pnpm shot /route` — görsel eleştiri için ekran görüntüleri

## Geliştirme verisi

Başlangıç verilerinin kaynağı `data/debug/` altındaki JSON dosyalarıdır. Şirket belgeleri veya gerçek operasyon verileri eklenmemelidir.
