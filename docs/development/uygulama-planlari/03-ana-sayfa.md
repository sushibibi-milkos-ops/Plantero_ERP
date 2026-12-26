# 03 Ana Sayfa

**Durum:** Denemede. Plan 26 Aralık 2026'da onaylandı. Sıra ve genel durum: [Uygulama takibi](00-uygulama-takibi.md).

## Neden

Bugünkü Ana Sayfa bir gösterge panosu: yöneticide 4 rakam ve 10 kutu var, kutuların bir kısmı boş, yapılacak işler en altta. Üretim hattı, kritik stok ve SKT gibi menüde henüz kapalı olan konuları da gösteriyor. Onay sayısı Onay Merkezi'yle tutmuyor ve rakamlar önbellekten geldiği için ilk açılışta eski olabiliyor.

**Hedef:** Sayfa "bugün ne yapmalıyım?" sorusunu yanıtlasın. [Spec](../plantero-erp-spec.md) sırası: ilgilenilecek işler, en fazla dört rakam, tek grafik.

**Kapsam dışı:** Yeni sayfa, menü, veri tabanı şeması, hesap kuralları, Onay Merkezi'nin tasarımı, Satış ve Finans özet sayfaları.

## Kim ne görür?

| Rol | Bugün ilgilenmen gerekenler | Rakamlar | Grafik |
| --- | --- | --- | --- |
| Yönetici | Onaylar, geciken siparişler | Net ciro, banka bakiyesi, geciken alacak | Kanallara göre net ciro |
| Satış | Onay bekleyen siparişler, bugün dönülecek talepler | Net ciro, sipariş sayısı, ortalama sepet | Kanallara göre net ciro |
| Üretim ve Depo (depo, üretim şefi) | Hazırlanacak çıkış fişleri | Bekleyen fiş, bugün gönderilen | Yok |
| Finans (muhasebe, finans) | Onaylar, yaklaşan ödemeler, geciken alacaklar | Banka bakiyesi, 7 günde ödenecek, geciken alacak | Dönem sonu nakit, 12 ay |

**Henüz gösterilmeyenler**
- Numuneler 5. adımda, "Sorun bildir" kendi işi yapılınca eklenir. İkisi de bugün yok.
- İş emirleri, mal kabul, üretim miktarı, kritik stok ve SKT Aşama 2'ye ait. Sayfaları adresle açılmaya devam eder.
- Başabaş, "Bugün" listesi ve son aktiviteler kalkar. Başabaş kendi sayfasında durur.

## Tanımlar ve varsayımlar

Bunlar varsayımdır, yanlış olanı düzeltmek yeterli. 3 gün kuralı 26 Aralık 2026'da onaylandı.

1. **Geciken sipariş:** Onaylanmış, tamamı gönderilmemiş ve istenen teslim tarihi geçmiş sipariş. Teslim tarihi girilmemişse sipariş tarihinden **3 gün** sonra gecikmiş sayılır. Örnek veride hiçbir siparişte teslim tarihi yok, bu kural olmasa liste hep boş kalırdı.
2. **Onay bekleyen sipariş:** Taslak durumundaki sipariş. Teklifler girmez.
3. **Dönülecek talep:** Sonraki adım tarihi bugün veya geçmiş olan açık B2B talebi. Sorumlu alanı bugün boş olduğu için bütün ekip aynı listeyi görür.
4. **Hazırlanacak çıkış fişi:** Kargoya verilmemiş fişler (taslak, rezerve, toplanıyor, toplandı).
5. **Yaklaşan ödeme:** Vadesi geçmiş veya 7 gün içinde dolacak kredi taksitleri ve alış faturaları.
6. **Onaylar:** Yalnızca kişinin karar verebildikleri. Sayı, Onay Merkezi'yle aynı sorgudan gelir (`listApprovalQueue`).
7. Grafik 30 günle açılır.
8. **Kalite ve bakım rolleri** bugünkü panolarını korur. Bu roller 6. adımda pasife alınacak, o zaman panoları da kalkar.

## Ekran

- **İşler:** Tek kutu. Her tür bir başlık ve toplam sayı, altında en acil 3 kayıt. Satır işin kendisini açar, "Tümü" ilgili listeyi. Acil olan üsttedir, gecikme gün olarak yazar ("4 gün gecikti").
- İş yoksa tek satır: "Bugün bekleyen iş yok". Boş tür hiç görünmez.
- **Rakamlar:** `KpiStripRow` ve `KpiCard`. Banka bakiyesinin altında ekstre tarihi yazar. Veri hiç yoksa kart gösterilmez, ₺0 yazılmaz.
- **Grafik:** Üstünde bugün, 7 gün, 30 gün, bu ay ve özel aralık. Net ciro, sipariş ve sepet kartları da aynı döneme uyar. Dönem adreste tutulur.
- Başlıkta selam ve tarih kalır, "Genel Müdür / Admin özeti" gibi teknik satır kalkar.
- Telefonda aynı sıra, tek sütun.

## Faz 1: Veri

Dosyalar: `packages/core/src/cockpit/tasks.ts` (yeni), `packages/core/src/cockpit/kpis.ts`, `apps/web/src/modules/kokpit/queries.ts`.

- Yukarıdaki iş türlerinin her biri için `{ toplam, ilk 3 kayıt }` döndüren bir sorgu yazılır. Mevcut olanlar kullanılır: `listApprovalQueue`, `findDueInvoices`, `listConsolidatedInstallments`, `getBankSummary`, `getNetRevenueReport`, `projectCashflow`.
- **Yetki:** Rol yalnızca sırayı belirler, her blok ayrıca kendi iznini arar: satış `sales.order`, fişler `stock.pick`, banka ve nakit `finance.view`, onaylar kaydın kendi izni. Bilinmeyen özel rol artık yönetici panosunu görmez. İzni olmayan blok için sorgu da çalışmaz.
- Birden çok rolü olan kişi bloklarının birleşimini görür, rakam yine en fazla dörttür.
- `unstable_cache` kalkar, veri her açılışta canlı okunur. Süre ölçülür.

**Edge case'ler:** gün sınırı Türkiye saatiyle (`businessDate`), dövizli kayıt kendi para biriminde görünür ve TL toplamına karışmaz, kısmen gönderilen sipariş, siparişe bağlı olmayan fiş, iptal edilen kayıt, aynı siparişin birden çok fişi.

## Faz 2: Ekran

Dosyalar: `app/(app)/kokpit/{page,loading}.tsx`, `modules/kokpit/components/`, `modules/sales/{period.ts,components/net-revenue-date-range.tsx}`.

- İki yeni bileşen: iş listesi ve dönem seçici. Dönem seçici Net Ciro sayfasındakinden çıkarılıp iki yerde ortak kullanılır.
- Grafikler mevcut: `NetRevenueChart` ve `CashflowChart` içindeki dönem sonu nakit grafiği.
- Yönetici, satış, finans, depo ve üretim şefi panoları silinir. Kalite ve bakım panoları ile kullandıkları parçalar kalır.
- Yalnızca eski panoların kullandığı `kpis.ts` fonksiyonları ve testleri kaldırılır.

**Edge case'ler:** adreste bozuk veya ters tarih (30 güne döner), çok uzun aralık, hiç satış olmayan dönem, uzun müşteri adı, açılamayan sayfaya bağlantı verilmemesi (`canOpen`), blokların biri hata verirse sayfanın kalanının açılması, ekran okuyucuda sayıların okunması.

## Faz 3: Doğrulama ve kapanış

1. `typecheck`, `lint`, birim testleri. Yeni testler: her iş türünün sınır günleri, rol ve izin bileşimleri (özel rol banka bilgisini görmez), bozuk dönem adresi.
2. Eski panoyu bekleyen tarayıcı testleri yeni içeriğe göre güncellenir (`smoke`, `phase4`), her rol için yeni `home.spec.ts` yazılır. Ardından tarayıcı testlerinin tamamı silinebilir veri tabanlarında çalışır.
3. Ekrandaki her sayı elle yazılan SQL ile karşılaştırılır (`veri-critic`). Onay sayısı Onay Merkezi'yle, net ciro Net Ciro sayfasıyla aynı olmalı.
4. Dört rol, açık ve koyu temada 1440, 768 ve 375px'te incelenir. `qa-tester` işleri tıklayıp kaydın açıldığını dener.
5. `docs/modules/kokpit.md`, `docs/FOLLOW-UPS.md` ve gerekiyorsa `docs/DECISIONS.md` güncellenir.
6. Adımı kullanıcının denemesi kapatır.

**Kabul ölçütü:** Kişi sayfayı açınca kaydırmadan ne yapması gerektiğini görür. Boş kutu, eski rakam ve yetkisiz bilgi yoktur.

## Uygulama düzeni

- 3. adım, önceki UI değişikliklerine dayanıyor ve onlar henüz `development`'a alınmadı. Bu yüzden `ui/visual-direction` üstünden `ui/home` dalı açıldı. Push yapılmaz.
- Kodu Sonnet alt ajanı yazar (high), diff'i ve ekranları Claude inceler. Kontrolü geçen her faz ayrı commit edilir. Codex kullanılmaz.

## Kontrol sonuçları (26 Aralık 2026)

| Kontrol | Sonuç |
| --- | --- |
| `typecheck`, `lint`, derleme | Temiz |
| Birim testleri | Web 216/216, Ana Sayfa sorguları 17/17 |
| Tarayıcı testleri | 165/165. Son küçük düzeltmelerden sonra yalnızca etkilenenler yeniden çalıştırıldı (57/57) |
| Sayılar | 8 sayı bağımsız SQL ile, onay sayısı Onay Merkezi'yle, net ciro Net Ciro sayfasıyla aynı |
| Görünüm | Yönetici, satış, depo ve muhasebe; açık ve koyu tema; 1440, 768 ve 375px. Yatay taşma yok |
| Açılış süresi | Sunucu yanıtı genelde 15-60 ms, ilk istek 60-410 ms (örnek veriyle) |

**Denemede bulunup düzeltilenler**
- Dönem düğmeleri yaklaşık iki tıktan birinde tepki vermiyordu. Net Ciro ve Roller'de de vardı. Sebep Next.js'in içindeki React'ti, kabukta çözüldü (`navigation-nudge.tsx`).
- Dönem seçilince sayfa başa atlıyordu, özel aralıkta ters tarih uyarısız kabul ediliyordu.
- Aynı banka hareketinin önerileri birbirinin aynı satırlar olarak görünüyordu, artık tek satır ("3 onay").
- Depo listesinde geciken siparişin fişi gecikmiş görünmüyordu.
- İade edilen fatura geciken alacakta ve ödenecekte açık kalıyordu, ayrı dalda düzeltildi ([karar](../../DECISIONS.md)).

**Dokunulmayan eski sorunlar**
- 400 günden eski alacak toplama girmiyor. Tahsilat Takibi de aynı kuralı kullanıyor.
- "Tümü" bağlantıları listeyi süzmeden açar, talep satırı da talep listesini açar.

**Denenmedi:** Gerçek telefon, Safari, Firefox ve ekran okuyucu. `finans` rolünün demo hesabı olmadığı için o yerleşim `muhasebe` ile denendi.

## Kalan riskler

- Geciken alacak ve ödemeler, ERP'deki faturalara dayanır. BizimHesap bağlanana kadar gerçek kullanımda eksik olabilir, fatura yoksa kart görünmez.
- Önbellek kalkınca açılış yavaşlayabilir. Yavaşlarsa bloklar ayrı ayrı yüklenir.
- Şema ve veri değişmediği için her commit tek başına geri alınabilir.
