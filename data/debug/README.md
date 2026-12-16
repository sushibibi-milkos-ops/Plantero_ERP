# Sentetik debug verisi

Bu klasördeki JSON dosyaları yerel kurulum için kurgusal kayıtlar sağlar. Şirket profili, katalog ve barkodlar, reçeteler, tesisler ve makineler, finans varsayımları, demo hesapları ve işlem senaryoları burada tanımlanır. Seed kodu bu kayıtları ilişkili belgelere dönüştürür ve hesaplanan bakiyeleri oluşturur.

- `company.json`: kurgusal şirket profili ve yerel demo hesapları
- `catalog.json`, `masterdata.json`: ürünler, depo lokasyonları, cariler ve fiyat listeleri
- `operations.json`, `maintenance.json`: tesisler, banka hesapları, ekipmanlar ve bakım planları
- `recipes.json`, `stock.json`, `sales.json`: reçeteler, üretim, stok ve satış senaryoları
- `finance.json`: kurgusal kredi planı, giderler, gelir ve marj varsayımları

Yeni bir boş veritabanı seçin. `DATABASE_URL` ayarını komutun çalıştığı ortama aktarın, ardından `pnpm db:push` ve `pnpm db:seed` çalıştırın.
