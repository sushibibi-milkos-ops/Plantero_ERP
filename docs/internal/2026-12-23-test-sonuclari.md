# PLANTERO ERP test sonuçları · 23 Aralık 2026

**İncelenen sürüm** `development` · `f91dbc3`  
**İlgili belge** [PLANTERO ERP teknik incelemesi](2026-12-23-plantero-erp-incelemesi.md)

## Sonuç

**Testler bütünüyle geçmedi.** Vitest'te 500 testin 498'i geçti. İki başarısız testte de örnek ürün kodları ile beklenen sonuçlar çelişiyor. Bu bulgular ürün doğrulama kodunu değiştirmek için tek başına gerekçe oluşturmuyor.

| Kontrol | Gözlenen sonuç |
|---|---|
| Şema kurulumu ve sentetik verilerin yüklenmesi | Başarılı. Web sağlık kontrolünde 113 tablo ve 12 kullanıcı görüldü. |
| İlk SQL bütünlük taraması | 67 kural, 0 ihlal |
| TypeScript | 6/6 paket başarılı |
| ESLint | 6/6 paket başarılı |
| Next.js üretim derlemesi | Başarılı |
| Vitest | 498 geçti, 2 başarısız. Komutun çıkış kodu 1. |

## Vitest paket dağılımı

| Paket | Geçti | Başarısız | Toplam |
|---|---:|---:|---:|
| Core | 312 | 2 | 314 |
| Web | 49 | 0 | 49 |
| DB | 79 | 0 | 79 |
| AI | 30 | 0 | 30 |
| Entegrasyonlar | 28 | 0 | 28 |
| **Toplam** | **498** | **2** | **500** |

Worker paketinde test dosyası bulunmadı. Komut `--passWithNoTests` ile başarı kodu döndürdü. Worker kapsamı toplamda başarılı test olarak sayılmadı.

### İki başarısız testin teşhisi

1. **[EAN-13 kontrol basamağı](../../packages/core/src/masterdata/products.test.ts#L12).** Test `2000000789049` için geçerli sonucu bekledi, fonksiyon geçersiz döndürdü. İlk 12 rakama dönüşümlü 1 ve 3 ağırlıkları uygulanarak bağımsız hesaplandığında kontrol basamağı 0 çıkıyor. Testin geçersiz olarak tanımladığı `2000000789040` bu kurala uyuyor. İlk doğrulamadaki hata nedeniyle sonraki beklentiler bu koşuda yürütülmedi.
2. **[SKU parçalama](../../packages/core/src/masterdata/products.test.ts#L19).** `110700001` girdisi [uygulamadaki kurala](../../packages/core/src/masterdata/products.ts#L14) göre `1 | 10 | 70 | 00 | 01` biçiminde ayrılıyor. Test BB alanında `01` beklerken uygulama `70` döndürdü. Testin sonraki geçerlilik kontrolleri bu koşuda yürütülmedi.

Öncelikle bu örneklerin ürün kodlama sözleşmesiyle uyumu kontrol edilmeli. Düzeltme sonrasında ilgili dosya ve tam paket yeniden çalıştırılmalı. Bu incelemede kaynak kodu, test girdileri ve beklentiler değiştirilmedi.

## Playwright ve işlem sonrası denetim

Chromium'da tek çalışanla yaklaşık 5 dakika süren koşuda **106 senaryodan 75'i geçti, 3'ü başarısız oldu, 1'i koşullu atlandı ve 27'si çalışmadı**. Playwright çıkış kodu 1. Seri akışlarda bir adımın kesilmesi kalan adımların doğrulanmasını engelledi.

| Akış | Gözlenen ilk hata | Çalışmayan sonraki adım |
|---|---|---:|
| [Üretim ve satış](../../apps/web/e2e/phase1-chain.spec.ts#L335) | İş emri önizlemesinde test `evepack` hücresini aradı. Ekran kaydında ambalaj `Saşe 10g` olarak göründü. Test beklentisi ve sentetik reçete farklı. | 15 |
| [Fatura ve mutabakat](../../apps/web/e2e/phase2-accounting.spec.ts#L226) | Hazırlık sorgusu bugünün 5 gün öncesi ile 5 gün sonrası arasında uygun ödenmemiş kredi taksidi bulamadı. Fatura işlemi başlamadan akış durdu. | 9 |
| [Kullanıcı yönetimi](../../apps/web/e2e/settings-users.spec.ts#L70) | Mükerrer kayıt denemesi için ikinci kez açılan Yeni kullanıcı penceresinde Ad Soyad alanı bulunamadı. Test 60 saniyede zaman aşımına uğradı. Son ekran kaydında pencere görünmüyordu. Kesin neden belirlenmedi. | 3 |

[Ürün ağacı testi](../../apps/web/e2e/bom-flow.spec.ts#L74) uygun çok seviyeli reçete bulamadığı için yarı mamul alt ağacının açılıp kapanmasını koşullu atladı.

**Playwright sonrasında 67 SQL kontrolü tekrar çalıştı ve 0 ihlal bulundu.** Bu sonuç gerçekleşen işlemlerin ardından veritabanının kontrol edilen kuralları sağladığını gösteriyor. Çalışmayan adımların davranışı açık kalıyor.

## Koşu ortamı ve kapsam

- Uygulama geçici kaynak kopyasında, ayrı PostgreSQL 16.16 örneğinde ve sentetik verilerle çalıştırıldı. Sağlanan kilit dosyası korundu. Node.js 22.22.0, pnpm 10.33.0, Next.js 15.5.25 ve Playwright 1.56.1 kullanıldı.
- Ana makinede `flock` bulunmadığından proje kapı betiği yerine adımlar ayrı çalıştırıldı. Yeni boş veritabanında şema ve seed uygulandı. SQL taraması iki kez `pnpm --filter @plantero/db check` ile yürütüldü.
- Turbo üzerinden lint, typecheck ve test komutları çalıştırıldı. Vitest paketleri sırayla yürütüldü. Web üretim derlemesi yerel sunucuda açıldı ve Playwright bütün dosyalarda tek çalışanla yürütüldü.
- Canlı entegrasyon, uzun süreli worker işletimi, yük ve felaket kurtarma testleri kapsam dışı. [Eylül kapanış raporu](../STATUS.md) farklı bir sürümü ve veri setini kapsıyor. Test sayıları arasındaki fark tek başına regresyon kanıtı oluşturmuyor.

## Önerilen takip

Önce barkod, SKU ve reçete örneklerinin tutarlılığı sağlanmalı. Mutabakat senaryosu için test gününe bağlı uygun taksit hazırlanmalı. Kullanıcı penceresinin ikinci açılışı tek başına tekrarlanarak zamanlama ve arayüz davranışı ayrıştırılmalı. Ardından temiz test verisiyle tam koşu tekrarlanmalı ve önceki 27 bağımlı adım ile koşullu atlanan ürün ağacı senaryosunun çalıştığı doğrulanmalı.
