# PLANTERO ERP · Test düzeltmeleri ve ek kontroller

23 Aralık 2026 · `development` · `f91dbc3` üzerine yerel değişiklikler

[İlk koşu](2026-12-23-erp-test-sonuclari.md) 498/500 Vitest ve 75/106 Playwright sonucu vermişti. Üç tarayıcı hatası sonraki 27 adımı engellemiş, bir senaryo koşullu atlanmıştı. Bu belge önceki ölçümü korumak için ayrı tutuluyor.

## Son doğrulama

| Kontrol | Sonuç |
|---|---|
| Vitest | 501/501 geçti. Core 315, web 49, DB 79, AI 30, entegrasyonlar 28. Worker paketinde bağımsız Vitest testi yok. |
| Playwright | Chromium, tek çalışan, 106/106 geçti. Atlanan veya çalışmayan senaryo yok. Süre 5,9 dakika. |
| PostgreSQL bütünlük denetimi | Temiz başlangıçta ve tam tarayıcı koşusunun ardından 67/67 geçti, 0 ihlal. |
| Derleme ve statik kontroller | Next.js üretim derlemesi başarılı. TypeScript ve ESLint 6/6 pakette geçti. |

Kaynak dosyaların geçici kopyası, ayrı PostgreSQL 16 sunucusu ve sentetik veriler kullanıldı. Playwright için her koşuda temiz başlangıç veritabanı klonlandı. Vitest ve tarayıcı koşuları ayrı veritabanlarında yürütüldü. İlk rapordaki beş başarısız test, 27 bağımlı adım ve koşullu atlanan reçete testi son koşuda geçti. Bu sonuç aşağıda açıklanan çoklu para birimi sorununu kapsamıyor.

## Testlerdeki değişiklikler

- [Ürün kodları](../../packages/core/src/masterdata/products.test.ts) için EAN-13 örneğinin kontrol basamağı 0 olarak doğrulandı. Hatalı örnek 9 ile bitiyor. SKU parçalama beklentisi `1|10|70|00|01` oldu.
- [Reçete ağacı](../../apps/web/e2e/bom-flow.spec.ts) testi ilk 12 kayıt arasında arama yapmak yerine sentetik katalogdaki 150700026 kodlu reçeteyi açıyor. Yarı mamul dalının daralması ve yeniden genişlemesi zorunlu.
- [Üretim zinciri](../../apps/web/e2e/phase1-chain.spec.ts) sentetik reçetedeki mamul ve ambalaj adlarını kullanıyor. İş emri, FEFO, karantina, fire, maliyet, sevkiyat ve iki yönlü izlenebilirlik doğrulamaları korunuyor.
- [Mutabakat](../../apps/web/e2e/phase2-accounting.spec.ts) hazırlığında yalnızca `DBG-LOAN-01` referanslı sentetik L1 kredisinin ilk planlı taksidi test gününün ertesi gününe taşınıyor. Böylece ekstre ile vade arasında bir gün fark kalıyor ve manuel onay yolu çalışıyor. Bu senaryo kalıcı veri yazdığı için tek kullanımlık test veritabanında çalıştırılmalı.
- [Kullanıcı yönetimi](../../apps/web/e2e/settings-users.spec.ts) önceki pencerenin ve bildirimin kapanmasını bekliyor. İkinci pencerenin görünürlüğü aynı sayfada ayrıca doğrulanıyor. İlk zaman aşımının kesin nedeni izole edilemedi.

## Ek deneyler

Ayrı PostgreSQL kopyalarında yapılan bu kontroller test paketlerinin sayılarına dahil değil. Worker işleyicileri doğrudan çağrıldı. Redis, kuyruk teslim garantileri ve gerçek sağlayıcılar sınanmadı.

| Deney | Sonuç |
|---|---|
| Tek stok bakiyesinin tamamını isteyen 10 paralel transaction | 1 rezervasyon başarılı, 9 işlem `INSUFFICIENT_STOCK` ile reddedildi. Başarılı rezervasyon geri bırakıldı. |
| Aynı yeni dizi için 20 paralel belge numarası isteği | 20 farklı numara üretildi. |
| Bakım planlayıcısının peş peşe iki çağrısı | İlkinde bir iş emri oluştu. İkincisinde aynı plan atlandı. |
| Kasım 2026 KDV kapanışının iki çağrısı | Sıfır tutarlı dönemde iki çağrı da fiş üretmedi, ikisi de `skipped: false` döndürdü. Tutarı olan bir dönem için tekrar güvenliği bu deneyle kanıtlanmadı. |
| Nakit tahminine 100 USD ve 200 EUR bakiyeli iki aktif hesap eklenmesi | Kural tabanlı tahminin son dönem bakiyesi tam 300 arttı. [Worker](../../apps/worker/src/jobs/cashflowRecompute.ts) para birimlerini ayırmadan topluyor. TRY kapsamı veya kur kaynağı ve tarihi belirlenmeli. |

## Sonradan görülen bütünlük sorunları

Temiz başlangıçta 67 kuralın tamamı geçti. Üretim, muhasebe, kullanıcı ve reçete senaryolarının odaklı koşusunda 44 test geçti. Ardından SQL taramasında üç ihlal bulundu.

- [I67](../../packages/db/src/checks/67_oee_formula_integrity.sql) iki fark bildirdi. Günlük kayıtta çıktı ve iyi ürün sıfırken kaynak değerler 19 ve 18 idi. Odaklı koşuya dahil olmayan [günlük OEE işi](../../apps/worker/src/jobs/oeeDaily.ts) çalıştırıldığında ikisi de kapandı.
- [I10](../../packages/db/src/checks/10_invoice_residual.sql) bir durum uyumsuzluğu buldu. 300,0001 TL faturaya 300,0000 TL tahsis edilmişti. Kalan 0,0001 TL olmasına rağmen durum `paid` idi. İki ondalığa yakınlık kontrolü bu farkı kaçırıyordu.

## I10 düzeltmesi ve regresyon kapsamı

[Ödeme servisi](../../packages/core/src/finance/payments.ts) artık tahsilat sonrasında pozitif bakiye kaldığı sürece faturayı kısmen ödenmiş sayıyor. Tahsilat geri alındığında da kalan ödenmiş tutar pozitifse fatura kısmen ödenmiş durumda kalıyor. Para hesapları, yuvarlama ve tahsis toleransı değişmedi. Geçmiş kayıtlar topluca güncellenmedi.

[Regresyon testi](../../packages/core/src/finance/payments.test.ts) düzeltme öncesinde ilk tahsilatın ardından beklenen durum yerine `paid` dönmesiyle başarısız oldu. Düzeltmeden sonra dört durum da geçti.

| 300,0001 TL fatura üzerinde işlem | Ödenen | Kalan | Durum |
|---|---:|---:|---|
| 300 TL tahsilat | 300,0000 | 0,0001 | `partially_paid` |
| Son 0,0001 TL tahsilat | 300,0001 | 0,0000 | `paid` |
| İlk tahsilatı geri alma | 0,0001 | 300,0000 | `partially_paid` |
| Son tahsilatı geri alma | 0,0000 | 300,0001 | `posted` |

Tarayıcıda tutar girişi iki ondalıkla sınırlı. Bu nedenle uçtan uca senaryoda ikinci tahsilat 0,01 TL olarak girildi. Otomatik tahsisin yalnızca kalan 0,0001 TL'yi faturaya bağladığı, ardından faturanın açık listeye tekrar girmediği doğrulandı. Bu senaryo tek başına çalıştırıldığında 67 SQL kontrolünün tamamı geçti. Kuruş altı tutarların ekranda nasıl gösterileceği ayrı bir ürün kararıdır.

## Ek izlenebilirlik bulgusu

Üretim akışı tamamlandığında aynı lot için daha fazla sevkiyat oluştu. [Kalite zinciri testi](../../apps/web/e2e/phase3-supply-quality.spec.ts) müşteri adının ilk kelimesi olan “Demo” ile altı öğe buldu. Tam müşteri adıyla eşleşme kullanıldı. Sevkiyat numarası ve miktar dengesi kontrolleri korundu.
