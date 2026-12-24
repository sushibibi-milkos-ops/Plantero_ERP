---
tags:
  - plantero
  - erp
  - app
---

# Plantero ERP — İnceleme kararları ve öneriler

24 Aralık 2026 · [Roadmap](erp-roadmap.md), 2. adım  
Kaynak · [Mevcut uygulama incelemesi](../internal/erp-mevcut-uygulama-incelemesi.md)

Bu döküman, incelemedeki başlıkları birlikte değerlendirirken vardığımız sonuçları toplar. Ham inceleme olduğu gibi kalır. Buradaki kararlar uygulama talimatı değildir, spesifikasyon aşamasına girdi sağlar.

> İnceleme tamamlandı. Kararların derli toplu hali ve güncel soru listesi [çatı spec'te](plantero-erp-spec.md). Bu döküman gerekçeler ve ayrıntılı bulgular için korunuyor, bölümlerdeki "Yanıt bekleyenler" listeleri artık güncel değil.

| Etiket | Anlamı |
| --- | --- |
| **Karar** | Üzerinde anlaştık |
| **Öneri** | Henüz ayrıca onaylanmadı |
| **Açık** | Bilgi veya yanıt bekliyor |

## 1. Özet

| Konu | Sonuç | Durum |
| --- | --- | --- |
| İlk kapsam | İki aşama: önce sipariş ve çıkış, sonra üretim ve stok (13. bölüm) | Karar |
| B2B ve numune | İlk kapsamın merkezinde, spec aşamasında ayrı ele alınacak | Karar |
| Görev yönetimi ve Badem | Badem taşınmayacak, ileride ERP'ye bağlanacak | Karar, acil değil |
| Muhasebe | CEO ve ileride atanacak sorumlu görecek, mali müşavir kullanıcı olmayacak | Karar |
| Genel kullanım kuralları | Pencere, yan panel ve ayrı sayfanın kullanım yerleri belirlendi | Karar |
| BizimHesap entegrasyonu | API'nin kapsamı netleşecek | Açık |
| Gerçek stoğun tutulacağı yer | ERP öneriliyor, BizimHesap yanıtına bağlı | Açık |
| Kaldırılacak ve birleştirilecek sayfalar | Sonuçlar 11 ve 15-21. bölümlerde, yeni sol menü 21. bölümde | Karar |

## 2. İlk kapsam

**Karar.** İlk sürüm tek bir akışa odaklanır:

> B2B siparişi → malzeme kontrolü → iş emri → üretim → lot ve stok → sevkiyat

Bu akış iki aşamada kurulur, sırası 13. bölümde. Satın alma ve mal kabul ikinci aşamada bu akışı destekler. Plantero'nun bugün düzenli bir sistemle takip etmediği alan burası olduğu için ERP'nin en hızlı fayda sağlayacağı yer de burası.

**Karar.** İhracat, OEE, bütçe ve tahmin ekranları ile Ar-Ge panosu öncelikli değil. Silinmeleri gerekmiyor, ertelenebilirler. Hangi sayfanın menüde kalacağına sayfa değerlendirmesinde bakacağız.

**Dikkat edilecekler**

- Fabrikada bilinen 3 yetkili var. Veri girişi çok hafif olmalı, yoksa sistem kullanılmaz.
- Kararlar büyük ölçüde CEO üzerinden ilerliyor. ERP onayları hızlandırabilir ama yetki sınırını belirleyemez. "Şu tutara kadar şu kişi onaylar" kuralını şirketin koyması gerekir.

## 3. B2B ve numune akışı

**Karar.** Ekibin gördüğü en somut sorun bu: talepler formla ve telefonla geliyor, satış ve üretim arasında sözlü aktarılıyor. Spec dökümanları yazılırken bu konuya ayrı zaman ayrılacak.

**Öneri.** Başlangıç taslağı:

> Talep → numune veya sipariş kaydı → üretim ekibine iş olarak düşer → hazırlanıyor → kargoda → müşteri dönüşü

- Ürün stokta varsa doğrudan hazırlığa, yoksa iş emrine gider.
- Fırsatlar sayfası, numune isteyen işletmelerin takip edildiği yer olabilir.
- Başarı ölçütü: satış, siparişi üretime telefonla aktarmak zorunda kalmaz.

**Mevcut uygulamada**

- İş emrini siparişe bağlayan [altyapı](../../packages/core/src/production/workOrders.ts) var, ancak iş emri formunda sipariş seçimi yok.
- Numune, [sipariş satırındaki](../../apps/web/src/modules/sales/components/sales-doc-form.tsx) "Ücretsiz / numune" kutusundan ibaret. Ayrı bir takibi yok.

## 4. Görev yönetimi ve Badem

**Karar.** Badem ERP'nin içine taşınmaz, ileride ERP'ye bağlanır. Badem'de Plantero dışındaki iş başlıkları da var. Bunların şirketin finans ve üretim verisiyle aynı sistemde durması doğru olmaz.

**Hedeflenen yapı**

- ERP'de oluşturulan görev yalnızca Plantero'ya aittir. Badem'e de yansır ve orada Plantero görevi olarak görünür.
- "Bana düşen işler" alanı, ERP kayıtlarından doğan işlerle birlikte Badem'deki **yalnızca Plantero görevlerini** gösterebilir. Badem'in Plantero dışındaki başlıkları ERP'ye hiç aktarılmaz.
- ERP içindeki yapay zekâ asistanı Badem'in kendisi olabilir. Yalnızca kullanıcının yetkili olduğu veriyi görmelidir.

**Öneri.** Eşleme yapılırken her görevin tek bir asıl kaydı olmalı. İki tarafta bağımsız düzenleme çakışma yaratır.

**Zamanlama.** Kritik bir eksik değil, ilk kapsamdan sonra ele alınır. İş emri, sipariş ve onay gibi ERP kaydına bağlı işlerin kişiye atanması ise ilk kapsamın parçası olarak öneriliyor. İzin ve bordro gibi HR işleri ayrı bir konudur ve ilk kapsamda yer almaz.

## 5. BizimHesap

**Açık.** CEO'nun beklentisi, BizimHesap'ı ERP üzerinden tam entegre biçimde kullanabilmek. BizimHesap ile iletişime geçilecek, karar yanıta göre verilecek.

### Herkese açık API belgelerinde görülenler

| Belgelerde var | Belgelerde yok |
| --- | --- |
| [Alış/satış siparişi veya faturası ekleme](https://apidocs.bizimhesap.com/addinvoice) | Sipariş, fatura, cari ve tahsilatları okuma |
| [Ürün](https://apidocs.bizimhesap.com/products) ve [depo](https://apidocs.bizimhesap.com/warehouses) listesi okuma | Stok düzeltme ve sayım |
| [Depo stoğunu okuma](https://apidocs.bizimhesap.com/inventory) | Üretim girişi |

Belgelerde olmaması, özelliğin hiç bulunmadığını kanıtlamaz. Ürün, depo ve stok servislerinin hangi alanları döndürdüğü de belgelerde boş bırakılmış.

ERP'deki [mevcut bağlantı kodu](../../packages/integrations/src/einvoice/bizimhesap.ts) bu belgelerdeki adres ve kimlik doğrulama yöntemiyle uyuşmuyor. Olduğu gibi çalışması beklenmemeli.

### BizimHesap'a sorulacaklar

> API ile sipariş, fatura, cari ve tahsilat kayıtlarını okuyabiliyor muyuz? Stok düzeltme, sayım veya üretim girişi yapabiliyor muyuz? Belgelerde yer almayan ya da ücretli bir API seçeneğiniz var mı?

### Yanıta göre yön (öneri)

| Yanıt | Yaklaşım |
| --- | --- |
| API kapsamlı | BizimHesap verileri ERP'de gösterilir, desteklenen işlemler ERP'den yapılır. |
| API belgelerdeki kadar | BizimHesap resmî faturada kalır. ERP; B2B, üretim, lot ve gerçek stoğu yönetir, faturayı BizimHesap'a gönderir. E-ticaret satışları kanalların kendi API'lerinden veya dışa aktarılan dosyadan alınır. |

Her iki durumda da bir verinin tek sahibi olmalı. Aynı satış iki ayrı yoldan gelirse sipariş, ciro ve stok çift sayılır.

**Stok.** BizimHesap'taki miktarların büyük bölümü negatif. API ile üretim girişi yapılamıyorsa bu stok ERP üzerinden düzeltilemez. Bu yüzden gerçek stoğun ERP'de tutulmasını öneriyorum.

**Kanallar.** Kodda Trendyol ve Hepsiburada için canlıda denenmemiş bir başlangıç var. Shopify, Amazon ve Pazarama bağlantısı yok.

## 6. Muhasebe ve finans

**Karar.** Resmî muhasebe dışarıdaki mali müşavirde. Müşavir ERP kullanıcısı olmayacak. Muhasebe alanını CEO ve ileride görevlendirilecek bir sorumlu görecek.

**Öneri.** İlk aşamada bütün muhasebe sayfaları yerine sade bir finans özeti yeterli. Stok hareketleri muhasebe kaydını otomatik ürettiği için [altyapı](../../packages/core/src/stock/ledger.ts) arka planda çalışmaya devam eder.

**Risk.** BizimHesap'taki fatura ve tahsilatlar okunamazsa özet eksik kalır. Ekran hangi veriyi kapsadığını açıkça belirtmeli.

Sayfa bazında öneri 19. bölümde. Muhasebe ve Finans'taki tahsilat ekranlarının aynı işin iki sürümü olduğu kodda doğrulandı. Banka ve mutabakat ekranlarında da örtüşme var.

## 7. Genel kullanım kuralları

### Mevcut durum

- 15 oluşturma işlemi ayrı sayfada açılıyor. Cari, reçete ve sayım gibi kayıtlar ise pencerede oluşturuluyor.
- Detaylar çoğunlukla ayrı sayfada, stok ve fiyat listesi gibi bazıları yan panelde.
- [Ortak tablo](../../apps/web/src/components/data-table/data-table.tsx) arama, filtre ve sayfa bilgisini yalnızca ekran açıkken tutuyor. Geri dönünce listenin sıfırlanması bundan kaynaklanıyor.
- Tablolarda yaygın bir React paketi olan TanStack Table kullanılıyor. Yükleme iskeletleri çoğu listede mevcut.

### Nerede ne açılır?

**Karar.** "Pencere", bulunulan ekranın üzerinde açılan popup anlamına gelir.

| Durum | Yöntem | Örnek |
| --- | --- | --- |
| Kısa kayıt, onay, yazdırma önizlemesi | Pencere | Cari, iş emri, arıza, tahsilat, etiket |
| Uzun ama satırsız form | Adımlı pencere | Ürün |
| Çok satırlı belge | Ayrı sayfa | Sipariş, teklif, mal kabul, fatura |
| Listeden ayrılmadan göz atma | Yan panel, yalnızca okuma | Stok, onay, siparişin irsaliyesi |
| Kendi geçmişi ve işlemleri olan kayıt | Ayrı sayfa ve geri düğmesi | Sipariş, iş emri, lot |

### Her ekranda geçerli kurallar

**Karar**

1. Listeye geri dönünce arama, filtre, sayfa ve son açılan kayıt korunur.
2. Yarım kalan form kapatılırken uyarı gösterilir.
3. Yan panelde düzenleme yapılmaz, düzenleme pencerede açılır.

### Gerekçeler

- **Neden her şey pencerede değil?** On satırlık bir sipariş veya mal kabul pencerede sıkışır, telefonda daha da zorlaşır. Listedeki yeri kaybetme sorununu birinci kural çözüyor.
- **Neden yan panel tamamen kalkmıyor?** Sırayla kayıt incelerken liste görünür kalıyor. Yalnızca göz atmak için kullanılınca tutarlılık da sağlanıyor.

### Bugün ayrı sayfada açılan 15 form

**Öneri.** Kuralların mevcut formlara ilk uygulaması. Sayfa değerlendirmesinde kesinleşecek.

| Hedef | Formlar |
| --- | --- |
| Ayrı sayfada kalır | Satış siparişi, teklif, satın alma siparişi, mal kabul, transfer, gider faturası, yevmiye fişi |
| Pencereye taşınır | İş emri, arıza bildirimi, tahsilat/ödeme (Muhasebe ve Finans'ta iki ayrı form), ihracat sevkiyatı |
| Adımlı pencereye taşınır | Ürün |
| Ayrıca değerlendirilir | Bakım planı, kalite şablonu. İkisi de kısa ama kontrol kalemi satırları içeriyor. |

## 8. Projede bulunan üretim bilgileri

**Açık.** Bunlar 2 Eylül 2026 tarihli eski proje kayıtlarından. İlk bakışta doğru görünüyorlar, üretim ekibi teyit edecek. Güncel geliştirme verisi ise kurgusal.

| Konu | Kayıt |
| --- | --- |
| Hat 1 | Bazlar, barista ürünleri ve kremalar |
| Hat 2 | Toz karıştırma ve dolum |
| Hat 3 | Saşe ve stick toz dolum |
| Makineler | 36 kayıt |
| Depo | **Ana Depo** esas alınıyor (BizimHesap'taki tek depo). Eski kayıtlarda Tire ve Buca geçiyor, Buca teyit bekliyor. |
| Reçeteler | Bir üretim Excel'inde tutulmuş |
| Fason | Yalnızca "Toptan / Fason" adlı satış kanalı var, aktif fason üretim kanıtı yok |

Şirketin Drive dizininde ayrıca ürün ana verisi, hammadde ana verisi ve ekipman envanteri bulunuyor.

## 9. Yanıt bekleyen sorular

### Üretim ekibi

İlk dört soru en kritik olanlar.

1. B2B ve e-ticaret siparişleri size nasıl ulaşıyor, kim hazırlayıp paketliyor?
2. Ne üretileceğine kim, neye bakarak karar veriyor?
3. Üretilen miktar, kullanılan hammadde ve fire nereye yazılıyor?
4. Lot numarası veriliyor mu? Bir üründen hangi hammadde partisinin kullanıldığına ulaşılabiliyor mu?
5. Yukarıdaki 3 hat doğru mu, her birinde kaç kişi çalışıyor?
6. Buca deposu kullanılıyor mu? Raflar adlandırılmış mı?
7. Stok ne sıklıkta sayılıyor, kritik malzemenin bittiği nasıl fark ediliyor?
8. Kalite kontrolü kim yapıyor, nereye kaydediyor?
9. Fabrikada tablet, barkod okuyucu, etiket yazıcısı ve internet var mı?
10. Başka marka için üretim yapılıyor mu?

### Diğer

- **BizimHesap:** 5. bölümdeki API soruları.
- **Mali müşavir:** Verileri BizimHesap'tan mı alıyor? ERP'den bir şeye ihtiyacı var mı?
- **CEO:** Satın alma, ödeme ve fiyat değişikliğinde onay yetkisi başka kimlerde olabilir, sınırı ne?

## 10. İnceleme sırası

Her sayfa için tek bir sonuç yazılır: **koru, değiştir, birleştir, ertele** veya **çıkar**.

- [x] Plantero'nun işleyişi, ilk bilgiler
- [x] Genel kullanım kuralları
- [x] Ana Veri
- [x] Ortağın yaptırdığı inceleme (13. bölüm)
- [x] Satın Alma ve Mal Kabul (15. bölüm)
- [x] Depo (16. bölüm)
- [x] Üretim, Kalite ve Bakım (17. bölüm)
- [x] Satış, Sevkiyat ve İhracat (18. bölüm)
- [x] Muhasebe ve Finans (19. bölüm)
- [x] Ar-Ge, Ayarlar ve denetim kaydı (20. bölüm)
- [x] Ana sayfa, onaylar, bildirimler, analitik, yapay zekâ ve sol menü (21. bölüm)

Menü ve ana sayfa en sonda, çünkü diğer sayfalarda verilecek kararları özetliyorlar.

## 11. Sayfa değerlendirmesi: Ana Veri

**Karar.** Ekranlar 24 Aralık 2026'da yerel ortamda, yönetici hesabı ve kurgusal veriyle incelendi.

| Sayfa | Sonuç | Yeni yeri |
| --- | --- | --- |
| Ürünler | Değiştir | Ana menüde kalır |
| Cariler | Değiştir | Satış'ta Müşteriler, Satın Alma'da Tedarikçiler |
| Reçeteler | Değiştir | Üretim |
| Depolar | Birleştir | Depo içinde konum ayarı |
| Kod Yapısı | Birleştir | Yeni ürün formundan açılan pencere |
| İçe Aktarım | Çıkar | İlgili listenin penceresi |

### Ürünler

- Mamul, hammadde ve ekipman aynı listede. Liste mamulle açılmalı, diğer türlere üstteki sekmelerden geçilmeli.
- İlk açılışta ürün adı, SKU, ambalaj, stok ve satış fiyatı yeterli. Kategori ve barkod sonradan eklenebilir. Durum yalnızca aktif olmayan ürünlerde gösterilmeli.
- Yeni ürün formunda 26 alan var. Üç adımlı pencereye bölünmeli: tür ve kod, ad ve ambalaj, stok ve fiyat.
- Formda satış fiyatı yok, ancak ürün oluşturulduktan sonra girilebiliyor. İlk forma eklenmeli.
- Alerjen ve saklama koşulu alanı yok. Bilgi ürün ambalajlarında var, tablo halinde bulunmuyor. Alan eklenmeli, ilk veri ambalajlardan girilmeli. Alerjen hammaddeye işlenirse mamulün alerjenleri reçeteden otomatik çıkarılıp ambalajla karşılaştırılabilir (öneri).
- Etiket özelliğine gerek yok. Tür ve kategori yeterli, ürün zaten reçete, tedarikçi, fiyat ve barkodlarla ilişkili.

### Cariler

- Bankalar müşteri ve tedarikçilerle aynı listede görünüyor, varsayılan listeden çıkarılmalı.
- Yeni cari penceresinde yetkili kişi ve adres yok. B2B ve numune gönderimi için ikisi de gerekli.
- Müşterinin satış kanalı ve fiyat listesi sistemde tutuluyor ama ekrandan değiştirilemiyor.
- Düzenleme yan panelden pencereye taşınmalı.

### Reçeteler

- Reçeteyi üretim kullanıyor, bu yüzden Üretim altında olmalı. Ürün detayındaki reçete sekmesi kalabilir.
- Reçete ayrı bir yetkiye bağlı değil. 13 rolün tamamı, ürünleri görebildiği için reçeteleri ve birim maliyetleri de görebiliyor. Ayrı yetki tanımlanmalı.
- Yeni reçete penceresi içeriğe dar geliyor, sağ kenar ve "Oluştur" düğmesi kesiliyor. Pencerede yalnızca ürün ve temel bilgiler seçilmeli, bileşenler reçetenin kendi sayfasında girilmeli.

### Depolar

- Sayfa depo oluşturmuyor, mevcut deponun içindeki konumları tanımlıyor. Adı ve dili buna göre değişmeli: "Kök lokasyon ekle" yerine "Bölüm ekle".
- Stok hareketleri konuma bağlı olduğu için tamamen kaldırılamaz. Ana Depo için hammadde, ambalaj, mamul ve karantina bölümleriyle başlanabilir. Raf düzeyi üretim ekibinin yanıtına kalır.
- "Miktar (karma)" sütunu kilogram ve adedi topluyor, anlamlı bir değer üretmediği için kaldırılmalı.

### Kod Yapısı

- 9 haneli ürün kodundaki hanelerin anlamını tutan bir sözlük. Yalnızca yeni ürün kodu üretilirken kullanılıyor, günlük bir iş ekranı değil.
- Örnek: `1 · 10 · 02 · 00 · 03` = mamul · konsantre ailesi · fındık · standart · 3'lü paket.
- Menüde veya Ayarlar'da ayrı bir sayfası olmayacak. Yeni ürün formunda kodun yanındaki küçük bir düğmeyle pencerede açılacak. Yetkili kişi yeni kodu da oradan ekleyecek.
- Şirkette kullanıldığı kesin değil, kullanılıyor kabul ediliyor. Kullanıcı hane hane kod girmemeli, seçimlerine göre kodu sistem üretmeli.

### İçe Aktarım

- Yalnızca `.xlsx` ve sabit bir şablon destekleniyor. Önizleme ve ürün adı ile barkodun korunması iyi çözülmüş, kalmalı.
- CSV desteklenecek. Google Sheets bağlantısı ertelendi.
- İçe aktarma yalnızca ürünlere özel olmayacak. Ortak bir pencere aynı adımlarla çalışacak: dosya → sütun eşleştirme → önizleme → uygulama.
- Başlangıç için önerilen listeler: ürün ve hammadde, cari, reçete, açılış stoğu. Banka ekstresi için ayrı bir aktarım zaten var. Fatura ve stok hareketi gibi kayıtlar toplu dosyayla değil, kendi işlemleriyle oluşmalı.
- İlk iş, Drive'daki ürün ve hammadde verisini bir kez doğru aktarmak.

## 12. Bölüm sayfaları ve Ayarlar

### Bölüm başlıkları

**Karar.** Bir bölüme tıklamak her zaman bir sayfa açar. Bugün 12 modül başlığından yalnızca Muhasebe'nin kendi sayfası var, o da başlığa tıklayınca değil alt menüdeki "Özet" ile açılıyor.

- Başlığa tıklanınca bölümün ana sayfası açılır ve alt sayfalar menüde görünür (Shopify yönetim panelindeki düzen).
- Alternatif, alt sayfalara yalnızca ana sayfadaki kutulardan ulaşmaktı. Sayfalar arası her geçişte ana sayfaya dönmeyi gerektirdiği için seçilmedi.
- Kutular ana sayfada bilgi verdikleri yerde kullanılır. Örneğin "3 onay bekliyor" kutusu ilgili sayfayı açar. Yalnızca bağlantı görevi gören kutu eklenmez.
- Ayarlar'da kutu düzeni uygundur, çünkü seyrek kullanılır ve grupları tanıtmak gerekir.
- Ana sayfa her bölümde grafik panosu olmak zorunda değil, o bölümde en sık yapılan işi göstermeli.

Aşağıdaki içerikler henüz öneridir.

| Bölüm | Açılışta görülecek |
| --- | --- |
| Satış | Gelen siparişler ve bekleyen numuneler |
| Satın Alma | Verdiğimiz siparişler ve onay bekleyenler |
| Üretim | Hatların durumu ve bugünkü işler |
| Depo | Stok ve kritik ürünler |
| Finans | Nakit durumu, alacak ve borç özeti |
| Ayarlar | Ayar grupları |

İçerikler ilgili bölüm değerlendirilirken kesinleşecek.

### Neyin menüde yeri var?

**Karar.** Bir şeyin menüde yer alması için tek başına ve düzenli yapılan bir iş olması gerekir. Yardımcı bilgi ve araçlar, ihtiyaç duyulan sayfadan pencere veya yan panelle açılır.

- **Sınırı:** Birden çok yerden kullanılan ya da düzenli yönetilmesi gereken bilgi, sabit bir yer olarak Ayarlar'da durur. Bir bilgi yalnızca gizli bir düğmeden ulaşılır hale gelmemeli.
- **Bu ölçütle bakılacak sayfalar:** Etiket, Kurlar, GTİP, Kalite Şablonları ve Tedarikçi Skoru. Sonuçları ilgili bölümde yazılacak.

### Ayarlar

**Öneri.** Bugün Ayarlar'da yalnızca Kullanıcılar, Roller ve Denetim Kaydı var. Bunlar aslında bir yönetim alanı. Gerçek ayarların çoğunun ekranı yok ya da başka sayfalarda.

| Grup | İçerik | Bugünkü durum |
| --- | --- | --- |
| Şirket | Unvan, vergi bilgileri, logo | Kayıt var, ekranı yok |
| Kullanıcılar ve yetkiler | Kişiler ve rolleri tek yerde | İki ayrı sayfa |
| Bağlantılar | BizimHesap, satış kanalları, e-posta | Ekranı yok, çalışma modu sunucu ayarından belirleniyor |
| Onay kuralları | Hangi işlemi, hangi tutara kadar kim onaylar | Genel bir ekranı yok |
| Bildirimler | Kim, neyi, hangi yoldan alır | Ekranı yok |
| Denetim kaydı | Kim, ne zaman, neyi değiştirdi | Ayrı sayfa |

- **Hesabım** Ayarlar'dan ayrı olmalı ve sağ üstteki kullanıcı menüsünden açılmalı. Kişisel bilgiler, bildirim tercihi ve açık oturumlar burada yer alır. Giriş yöntemi 14. bölümde.
- Denetim kaydı yalnızca yöneticinin baktığı bir alan olduğu için Ayarlar'ın sonunda kalabilir. Kullanıcı detayından o kişinin işlemlerine, kayıt detayından o kaydın geçmişine de ulaşılmalı.
- İlk sürüm için Şirket, Kullanıcılar ve yetkiler, Bağlantılar ve Denetim kaydı yeterli.

### Adlandırma

**Öneri.** Menü adı, sayfayı ilk kez gören birine ne iş yapıldığını anlatmalı. Adlar ilgili bölümde kesinleşecek.

| Bugün | Aday ad |
| --- | --- |
| Kod Yapısı | Ürün kodu nasıl oluşur? (pencere başlığı) |
| Fırsatlar | B2B Talepleri |
| Kök lokasyon | Bölüm |
| Siparişler (Satın Alma) | Siparişlerimiz |
| Kritik Stok | Sipariş Önerileri |
| Beyaz liste | Otomatik siparişe açık |
| Sevkiyat | Çıkış Fişleri |
| Üretim İş Emirleri ve Planlama | Üretim Planı |
| İzlenebilirlik | Lot İzleme |
| Bakım İş Emirleri | Bakım işleri |
| Mutabakat | Eşleştirme |
| Break-even | Başabaş |
| Tahsilat Takibi | Vadesi geçenler |
| Denetim Kaydı | İşlem Geçmişi |
| Kokpit | Ana Sayfa |
| Onay Merkezi | Onaylar |

## 13. Ortağın yaptırdığı inceleme

İnceleme, sipariş ve gönderim tarafına odaklanıyor. Üretim, stok, lot, satın alma ve numune akışını içermiyor. Bu yüzden mevcut kararların yerine geçmiyor, onları tamamlıyor.

### İş akışına kattıkları

- Üretimde 2, satışta 2 kullanıcı belirtiliyor. Üretim için daha önce 3 yetkili bilgisi vardı, teyit edilmeli.
- Çıkış fişlerini üretim ekibi telefon veya bilgisayardan işliyor. Gönderimi kimin hazırladığı sorusuna ilk yanıt bu.
- Muhasebenin BizimHesap'ta kalması ve API sınırları, bağımsız olarak aynı sonuca ulaşmış.
- Kanal listesinde Amazon ve Pazarama yok. İkisi de BizimHesap'a bağlı görünüyor, listeye eklenmeli.

### Özellik değerlendirmesi

**Öneri**

| Özellik | Bugünkü uygulama | Sonuç |
| --- | --- | --- |
| Shopify, Trendyol, Hepsiburada bağlantısı | Shopify yok. Diğer ikisi canlıda denenmemiş. | Ekle, Shopify ile başla |
| Tüm kanalların satışı, brüt ve net ciro | Büyük bölümü var, bağlantı olmadığı için gerçek veri yok | Koru, sadeleştir |
| Çıkış fişi, telefon dostu | Sevkiyat ekranı var, 6 aşamalı | Üç aşamaya indir: hazırlanıyor, kargoda, teslim edildi |
| Müşteri arama ve telefon | Telefon kayıtta var, listede ve aramada yok | Ekle |
| Sipariş düzenleme | Altyapı yalnızca taslak siparişte izin veriyor, ekranı yok | Kurallı olarak ekle |
| HepsiJet takip numarası | Alan var, girilecek ekran yok | Önce elle giriş, sonra otomatik |
| BizimHesap'a fatura gönderme | Kod var, güncel API'ye uymuyor | Ekle |
| Meta reklam harcaması ve ROAS | Yok | Ertele |
| Google ile giriş, davetli kullanıcı | Yok, şifreyle giriş var | Ekle (14. bölüm) |

- **Sipariş düzenleme:** B2B siparişi hazırlık başlayana kadar düzenlenebilir. Shopify ve pazaryeri siparişinde adres ve ürün asıl kanalda değiştirilir, ERP'de yalnızca iç not eklenir. Aksi halde iki sistemdeki sipariş birbirinden kopar.
- **ROAS:** Doğru hesap için önce net ciro güvenilir olmalı. Tüm ciroyu reklam harcamasına bölmek reklamın gerçek getirisini göstermez.
- **HepsiJet:** Herkese açık resmî API dökümanı bulunamadı, erişim HepsiJet'ten istenmeli.
- **Çıkış fişi:** Ekip içi bir hazırlık kaydıdır. Resmî sevk irsaliyesi gereken durumlar mali müşavire sorulmalı.

### İlk kapsamın sırası

**Karar.** 2. bölümdeki akış korunur, ancak iki aşamaya bölünür. Satışların tamamı ERP'ye gelmeden gerçek stok doğru düşmez. Bu yüzden siparişler üretim ve stoktan önce gelmeli.

1. **Sipariş ve çıkış:** B2B ve numune siparişi elle girilir, Shopify bağlanır, hepsi tek listede toplanır. Üretim ekibi çıkış fişini telefondan işler. Ardından Trendyol, Hepsiburada, Amazon ve Pazarama eklenir.
2. **Üretim ve stok:** Malzeme kontrolü, iş emri, üretim girişi, lot ve gerçek stok.

Pazaryeri siparişlerinin kargo süreci, bugünkü işleyiş öğrenilene kadar olduğu gibi kalır.

### Cariler

**Karar.** Cariler yerine Satış altında **Müşteriler**, Satın Alma altında **Tedarikçiler** kullanılır. İkisi de aynı kayıt altyapısına dayanır. E-ticaret alıcıları tek tek müşteri listesine eklenmez, siparişin içinde kalır. Aksi halde liste her ay 1.500'den fazla kişiyle dolar ve gereksiz kişisel veri birikir.

## 14. Giriş ve davet

**Karar.** Şifreyle giriş kaldırılacak. ERP'ye yalnızca davet edilen kişiler girebilecek.

1. Yönetici kişinin e-postasını ve rolünü girer, davet gönderir.
2. Kişi **Google ile giriş** yapar. Google hesabı kullanmayanlar e-postaya gelen **6 haneli kodla** girer.
3. Davetli olmayan e-posta, Google hesabı olsa bile giremez.

- Google yalnızca kimliği doğrular. Drive veya Gmail erişimi istenmez.
- Kişi ayrıldığında ERP'den çıkarılır ve açık oturumları kapanır.
- Kodun kısa süreli ve tek kullanımlık olması, deneme sayısının sınırlanması gerekir. Güvenilir e-posta gönderimi ön koşuldur.
- En az iki yönetici hesabı bulunmalı. Tek yöneticinin hesabına erişememesi sistemi kilitler.
- **Öneri:** Fabrikadaki ortak tablet bir kez yetkilendirilir, operatörler mevcut kısa PIN ile işlem yapar. Her işlemde Google girişi istemek üretimi yavaşlatır.
- **Açık:** Şirket e-postaları Google Workspace üzerinde mi, fabrika ekibinin tamamının şirket e-postası var mı?

## 15. Sayfa değerlendirmesi: Satın Alma ve Mal Kabul

**Karar.** Ekranlar 24 Aralık 2026'da yerel ortamda, yönetici hesabı ve kurgusal veriyle yalnızca görüntülendi. Davranışla ilgili bulgular koddan okundu, işlem yapılarak denenmedi.

| Sayfa | Sonuç | Yeni yeri |
| --- | --- | --- |
| Siparişler | Değiştir | "Siparişlerimiz" adıyla Satın Alma'nın ana sayfası |
| Kritik Stok | Değiştir | "Sipariş Önerileri" adıyla Satın Alma, stok verisi güvenilir olunca açılır |
| Onay Kuyruğu | Çıkar | Siparişlerimiz'de "Onay bekleyen" sekmesi ve Onay Merkezi |
| Tedarikçiler | Değiştir | Satın Alma'da kalır |
| Tedarikçi Kalite Skoru | Birleştir | Tedarikçi detayı |
| Mal Kabul | Değiştir | Depo'da kalır, siparişin içinden de açılır |

### Hedef akış

> İhtiyaç görülür → sipariş yazılır → onaylanır → tedarikçiye iletilir → mal gelir ve kabul edilir → fatura BizimHesap'ta işlenir

### Siparişlerimiz

- Liste tedarikçi, tutar ve durumu gösteriyor ama ne sipariş edildiğini göstermiyor. Ürün özeti eklenmeli.
- Sekmeler: Onay bekleyen, Yolda, Geciken, Tamamlanan. Üstteki dört gösterge bu sekmelere dönüşebilir.
- Elle açılan sipariş taslak kalıyor ve kimseye onay isteği gitmiyor. Onay ekranlarına yalnızca sistemin hazırladığı taslaklar düşüyor. "Onaya gönder" adımı eklenmeli.
- Tedarikçiye giden e-postada ürün ve miktar yok, yalnızca "sistemde görüntülenebilir" yazıyor. Tedarikçinin sisteme erişimi olmadığı için bu mesaj işe yaramaz.
- Tedarikçinin e-postası yoksa örnek bir adres kullanılıyor. E-posta bağlantısı kurulu olmasa da sipariş "Tedarikçiye gönderildi" oluyor.
- İlk sürümde sipariş metnini kopyalama, PDF indirme ve "Gönderdim" olarak işaretleme yeterli. Otomatik gönderim sonra eklenebilir.

### Sipariş Önerileri (Kritik Stok)

- Hesap mantığı doğru: tüketim, tedarik süresi, yoldaki sipariş ve en az stok birlikte değerlendiriliyor.
- Doğru sonuç vermesi için güncel stok ve düzenli üretim girişi gerekiyor. İkisi de ikinci aşamada geleceği için bu sayfa da o zaman açılmalı.
- "Motoru çalıştır" adı ne yapacağını anlatmıyor. Hesap zaten her sabah 06.00'da yapılıyor. Düğme "Önerileri yenile" olmalı, sipariş taslağı ise seçilen satırlardan ayrıca oluşturulmalı.
- "Lead time" ve "kapsama" yerine "Tedarik süresi" ve "Kaç gün yeter" kullanılmalı.

### Otomatik sipariş

- "Beyaz liste", tedarikçinin onaysız otomatik siparişe açık olduğunu belirtiyor. Adı "Otomatik siparişe açık" olmalı ve listede tek tıkla değişen bir anahtar yerine tedarikçi detayında durmalı.
- İlk sürümde otomatik sipariş kapalı olmalı, her sipariş onaydan geçmeli.
- **Hata:** Sabah çalışan otomatik hesapta, siparişteki ürünlerden birinin tutar sınırı boşsa diğer ürünlerin sınırı da yok sayılıyor. Aynı hata elle çalıştırmada düzeltilmiş, otomatik çalışmada kalmış (`apps/worker/src/jobs/replenishmentEngine.ts:81`).

### Tedarikçiler

- "Zamanında", siparişlerin beklenen tarihe kadar gelme oranı. Adı "Zamanında teslim" olmalı ve az sayıda teslimatta yüzde yerine "3 teslimatın 1'i" gibi yazılmalı.
- Listede tedarikçi, sağladığı ürünler, tedarik süresi ve açık sipariş yeterli. Kalite ve zamanında teslim ayrıntıları detayda durmalı.
- Fiyat geçmişi tedarikçi detayında görünmeli. Aynı ürünü birden çok tedarikçiden alırken en çok işe yarayacak bilgi bu.

### Mal Kabul

- Bir kabul kaydı, tedarikçiden tek seferde gelen teslimatı temsil ediyor. Bir sipariş birkaç teslimatla tamamlanabilir.
- Liste gelen ürünü ve miktarı göstermiyor. Tutar yerine bunlar öne çıkmalı.
- Kabul formu depo çalışanı için ağır. Her ürün satırında 8 alan var ve maliyet zorunlu. Fabrikada yapılacak iş yalnızca şu olmalı: siparişi seç, gelen miktarı, lot numarasını ve SKT'yi gir, sorun varsa işaretle.
- Maliyet siparişten gelmeli ve depo çalışanına gösterilmemeli. Hedef konum otomatik seçilmeli.
- Lot numarası ve SKT zorunlu değil. Lot numarası boş bırakılırsa sistem belge numarasından üretiyor. Lot takipli hammaddede ikisi de istenmeli, etikette yoksa nedeni seçilmeli.
- Barkod görseli yüklemek yerine telefon kamerasıyla okutma daha pratik. İrsaliye fotoğrafı eklenebilmeli, bugün belge ekleme yok.
- Sipariş edilenden fazla kabulü engelleyen veya uyaran bir kontrol bulunamadı. Uyarı gösterilmeli, fazlası onayla kabul edilmeli.

**Onayın atlanması.** Sipariş seçilmeden yapılan kabulde sistem geriye dönük bir sipariş oluşturup kendiliğinden onaylıyor. Depo yetkisi olan biri böylece onay sürecini atlayabilir. Siparişsiz kabul mümkün kalmalı ama "Siparişsiz geldi" olarak yöneticinin onayına düşmeli.

**Otomatik fatura.** Mal kabul edildiği anda ERP kendi alış faturasını oluşturuyor ve borç yazıyor. Gerçek fatura BizimHesap'ta olacağı için iki farklı borç kaydı oluşur. Kabul yalnızca "fatura bekleniyor" durumu üretmeli. Bu davranış [INVARIANTS.md](../INVARIANTS.md) içindeki I23 kuralından geliyor, kural da değişmeli. Son karar Muhasebe bölümünde.

### Yanıt bekleyenler

1. Hammadde siparişi bugün kim tarafından, hangi yolla veriliyor (telefon, WhatsApp, e-posta)?
2. Mal geldiğinde kim teslim alıyor, irsaliye nereye konuyor?
3. Gelen hammaddenin üzerinde barkod, lot numarası ve SKT bulunuyor mu?

## 16. Sayfa değerlendirmesi: Depo

**Karar.** Ekranlar 24 Aralık 2026'da yerel ortamda, yönetici hesabı ve kurgusal veriyle yalnızca görüntülendi. Davranışla ilgili bulgular koddan okundu, işlem yapılarak denenmedi.

Menü 9 kalemden 4'e iner: **Stok, Mal Kabul, Çıkış Fişleri, Sayım**.

| Sayfa | Sonuç | Yeni yeri |
| --- | --- | --- |
| Stok | Değiştir | Depo'nun ana sayfası |
| Lotlar | Birleştir | Stok içinde "Lotlar" görünümü |
| SKT Takibi | Birleştir | Stok içinde "SKT yaklaşan" görünümü |
| Mal Kabul | Değiştir | Kalır (15. bölüm) |
| Sevkiyat | Değiştir | "Çıkış Fişleri" adıyla kalır |
| Sayım | Değiştir | Kalır, tek ürün düzeltmesi Stok'tan yapılır |
| Transfer | Ertele | Lot detayında "Taşı", ikinci depo kullanılırsa sayfa geri gelir |
| Tara | Birleştir | Üstteki genel arama, telefonda kamera düğmesi |
| Etiket | Çıkar | Lot, ürün ve konumdan açılan yazdırma penceresi |

### Ürünler ve Stok

İkisi ayrı kalmalı, çünkü farklı sorulara yanıt veriyor. **Ürünler**, ürünün ne olduğunu ve fiyatını tutar. **Stok**, elde ne kadar, hangi lotta ve nerede olduğunu gösterir.

- Ürünler listesinde eldeki stok, ürün detayında da Stok sekmesi zaten var. Eksik olan, iki sayfa arasında doğrudan geçiş.

### Stok

- Üstteki göstergeler filtre olarak çalışmalı. Seçilen gösterge öne çıkar, diğerleri silikleşir. SKT Takibi'nde bu davranış zaten var, oradan alınabilir.
- Altı gösterge yerine dört yeterli: Kritik, SKT yaklaşan, Karantinada, Toplam değer.
- **Stoğu biten ürün listede görünmüyor.** Liste yalnızca miktarı sıfırdan büyük kayıtları alıyor. Tamamen biten ürün "Sadece kritik" filtresinde de çıkmıyor.
- **SKT'si geçmiş ürün kullanılabilir görünüyor.** Sistem bu lotu üretime ve sevkiyata vermiyor ama Stok'ta kullanılabilir miktara dahil ediyor.
- Karantinadaki miktar üstte gösteriliyor ama listede yer almıyor. Göstergeye tıklanınca görünmesi için listeye eklenmeli.
- Kritik ürün sayısı Stok'ta 3, Kritik Stok'ta 2. Biri yalnızca eldeki miktara, diğeri yoldaki siparişe ve tüketime de bakıyor. Tek bir tanım kullanılmalı.
- Ürün tipi yalnızca renkli noktayla gösteriliyor, ne olduğu anlaşılmıyor.

### Çıkış Fişleri (Sevkiyat)

- Aşamalar üçe iner: **Hazırlanıyor, Kargoda, Teslim edildi.** Taslak ve rezerve arka planda kalır, kullanıcı görmez.
- Listede sipariş kanalı, ürün özeti, kargo firması ve takip numarası görünmeli.
- Toplama ekranı telefona uygun ve sade. Bu yapı korunmalı.
- Sistem önce SKT'si en yakın lotu istiyor. Farklı lot okutulursa işlem duruyor, neden belirtip devam etme yolu yok. Raftaki gerçek durum farklı olabileceği için nedenli geçiş eklenmeli.
- "İrsaliye" adı yalnızca resmî belge için kullanılmalı.

**İlk aşamayı etkileyen durum.** Bugün çıkış, stokta yeterli ve serbest lot yoksa tamamlanamıyor. Siparişteki tek ürün eksikse tamamı bekliyor. Kapsamın ilk aşamasında ise güvenilir stok henüz olmayacak.

- **Karar:** İlk aşamada çıkış fişi yalnızca hazırlık ve kargo durumunu izler, stoktan düşmez. Açılış sayımı yapılıp ikinci aşamaya geçildiğinde stok düşümü ve lot zorunluluğu açılır.
- **Karşılığı:** İlk aşamada hangi lotun kime gittiği sistemden izlenemez. İstenirse lot numarası elle yazılabilir.

### Sayım

- Genel sayım ayrı sayfa olarak kalmalı. Ekip rafları gezerek yapıyor, saatler sürebiliyor ve onay gerektiriyor.
- Tek üründeki fark için oturum açmak gereksiz. Stok satırından "Stoğu düzelt" penceresi açılmalı: yeni miktar ve neden.
- Sayım sırasında sistemdeki miktar gösteriliyor. Gizlenmeli, aksi halde kişi saymadan aynı sayıyı yazabilir. Fark, inceleme adımında gösterilmeli.
- **Sayım sırasında çıkan ürün hatalı farka yol açabilir.** Fark, sayım başındaki miktara göre hesaplanıyor ve aradaki hareketler dikkate alınmıyor. Sayılan bölümde hareket durdurulmalı ya da hesaba katılmalı.
- 5.000 TL üzerindeki fark genel müdür onayına gidiyor. Kural doğru, tutarı CEO belirlemeli ve Ayarlar'daki onay kurallarında durmalı.

### SKT ve hurda

- Her sabah 07.00'de SKT uyarısı üreten bir görev tanımlı, kalmalı.
- "Hurdaya ayır" seçeneği, SKT'si 90 gün içinde dolacak lotlarda da görünüyor ve nedeni her zaman "SKT geçti" yazıyor. SKT'si geçmemiş üründe neden seçilmeli.
- Hurda için onay yok. Sayım farkında onay varken burada olmaması tutarsız, aynı tutar sınırı uygulanmalı.

### Transfer

- Aynı depoda yer değiştirme ya da iki depo arasında taşıma. Sevkiyat ise müşteriye çıkış.
- Transfer taslak olarak kalır ve onaya gitmez. "Tamamla" denene kadar stok değişmez. Onay gerekmez, çünkü ürün şirketten çıkmıyor.
- Şimdilik yalnızca Ana Depo olduğu için ayrı sayfaya gerek yok.

### Tara ve Etiket

- Tara yalnızca el terminalini destekliyor, telefon kamerası yok. Kamera eklenmeli ve her sayfadan ulaşılmalı.
- Menüdeki Etiket "Sayfa bulunamadı" veriyor, çünkü yalnızca bir lot veya konumla açılabiliyor.
- Etiket önizlemesi bugün yeni sekmede açılıyor. Aynı ekranda pencerede açılmalı.

### Yanıt bekleyenler

Üretim ekibi sorularından 6 (Buca deposu ve raflar), 7 (sayım sıklığı) ve 9 (tablet, barkod okuyucu, etiket yazıcısı) bu bölümü doğrudan etkiliyor.

## 17. Sayfa değerlendirmesi: Üretim, Kalite ve Bakım

**Karar.** Ekranlar 24 Aralık 2026'da yerel ortamda, yönetici hesabı ve kurgusal veriyle yalnızca görüntülendi. Davranışla ilgili bulgular koddan okundu, işlem yapılarak denenmedi.

Üretim, Kalite ve Bakım bugün 3 ayrı başlık ve 13 kalem. Fabrikada 2-3 kişi çalıştığı için tek başlıkta toplanabilir. **Üretim** altında 5 kalem kalır: **Üretim Planı, Reçeteler, Kalite Kontrol, Lot İzleme, Makineler**. Operatör ekranı menüden ayrı, kendi başına bir arayüz olur.

| Sayfa | Sonuç | Yeni yeri |
| --- | --- | --- |
| İş Emirleri | Değiştir | Üretim Planı, liste görünümü |
| Planlama | Birleştir | Üretim Planı, takvim görünümü |
| Hatlar | Birleştir | Üretim Planı'nın üstünde hat durumu |
| Operatör Ekranı | Değiştir | Tablette ayrı arayüz, ana menüde yer almaz |
| Kalite Kontrolleri | Değiştir | Kalite Kontrol |
| Kalite Şablonları | Birleştir | Kalite Kontrol içinden açılan pencere |
| Tedarikçi Skoru | Birleştir | Tedarikçi detayı (15. bölüm) |
| İzlenebilirlik | Değiştir | Lot İzleme |
| Geri Çağırma | Birleştir | Lot İzleme içinden başlatılır |
| Makineler | Değiştir | Makineler |
| Bakım Planları | Birleştir | Makine detayı ve Makineler içinde sekme |
| Bakım İş Emirleri | Birleştir | Makineler içinde "Bakım işleri" sekmesi |
| OEE | Ertele | Menüden çıkar |

### Üretim Planı

- Yeni iş emri pencerede açılmalı. Formda yalnızca ürün, miktar, hat ve tarih var, malzeme durumu altında gösteriliyor.
- Formda satış siparişi seçilemiyor, altyapı ise destekliyor. B2B siparişinden "Üretime al" ile açılmalı ve sipariş bağı kendiliğinden kurulmalı.
- Takvimde sürükleme korunmalı. Kartlar büyümeli, boş alan küçülmeli.
- Beş aşama (planlandı, serbest, üretimde, bitti, kapatıldı) kullanıcıya üç olarak gösterilmeli: Planlandı, Üretimde, Bitti. Maliyetin kesinleşmesi yöneticide ayrı bir işlem olarak kalabilir.
- Hatta tıklanınca uygulanan filtre üstte görünmeli ve tek tıkla kaldırılmalı.
- Hat grafikleri için 7 gün, 1 ay ve 1 yıl seçenekleri Analitik'te sunulmalı.

### Operatör ekranı

- Yapısı doğru: hat seç, başlat, okut, fire gir, bitir. Düğmeler büyütülmeli, boş alan kullanılmalı.
- Telefon veya tablet kamerasıyla okutma eklenmeli.
- "Arıza bildir" düğmesi yok, eklenmeli.
- Operatör buradan üretim, mal kabul, çıkış fişi, sayım ve arıza işlerine ulaşabilmeli. Fabrika ekibinin tek ekranı bu olmalı.
- Üst çubukta Plantero logosunun yanında "ResanPro" yazıyor. Tarayıcı sekmesindeki uygulama adı da bu. Ad her yerden kaldırılacak, yalnızca "Plantero" kullanılacak.
- **Kullanılan lot yanlış kaydedilebilir.** Bitirirken varsayılan seçenek, malzemeyi en yakın SKT'li lottan otomatik düşüyor. Operatör gerçekte başka bir çuval kullandıysa izlenebilirlik bozulur. Sistem önerdiği lotları göstermeli, operatör tek dokunuşla onaylamalı veya değiştirmeli.
- **Malzeme eksikse uyarı yok.** Stok yetmezse sistem yalnızca bulduğu kadarını düşüyor ve iş emri yine bitiyor. Eksik gösterilmeli ve onay istenmeli. Aksi halde hem stok hem maliyet yanlış çıkar.

### ERP genelinde tablet modu

Ayrı bir mod yapılmayacak. Her ekranın iki sürümünü tasarlamak ve sürdürmek küçük bir ekip için ağır olur. Bunun yerine:

- Fabrika için operatör ekranı genişletilir.
- Ofis ekranları tablette ve telefonda rahat çalışacak şekilde tek tasarım olarak düzenlenir.
- **Karar:** Bölüm ana sayfaları (Satış, Üretim, Depo gibi) yoğun tabloyla değil, az sayıda ve kolay okunan özet kartıyla başlar. Bu, tablete özel bir görünüm değildir. Bilgisayar, tablet ve telefonda aynı tasarım kullanılır, yalnızca kartların dizilişi ekrana göre değişir. Liste sayfaları tablo olarak kalır.

### Kalite Kontrol

- **Şablonlar gerçek kullanımda devreye girmiyor.** Mal kabulde açılan kontrol kaydına şablon bağlanmıyor. Yalnızca hazır örnek verideki kontrollerde şablon var. Oluşturulan şablonun nerede kullanıldığının görülememesinin nedeni bu.
- Şablon ürüne veya ürün türüne göre kendiliğinden seçilmeli, kontrol ekranında adı görünmeli.
- **Sonuç girilmeden lot serbest bırakılabiliyor.** Şablondaki zorunlu kalemler doldurulmadan karar verilememeli.
- Kontroller yalnızca gelen hammadde için açılıyor. Üretilen ürün doğrudan satışa hazır sayılıyor. Bitmiş ürün kontrolü gerekip gerekmediği üretim ekibine sorulmalı.

### Lot İzleme ve geri çağırma

- Gıda üretiminde önemli bir araç: bir hammadde lotunun hangi ürünlere ve müşterilere gittiğini, bir üründen geriye hangi hammaddeye ulaşıldığını gösteriyor.
- "Lot İzleme" adı ne yaptığını daha açık anlatıyor. Boş arama kutusu yerine son lotlar ve örnek arama gösterilmeli.
- Aynı görünüm lot detayında zaten var, oradan da ulaşılabilmeli.
- Geri çağırma nadir ama kritik bir işlem. Önce etki gösterilmeli, başlatmak için yönetici onayı istenmeli. Bugün yetkili kişi tek onay penceresiyle başlatabiliyor.
- Doğru sonuç vermesi lot kaydına bağlı olduğu için ikinci aşamada açılmalı.

### Makineler ve arıza

- Bakım planı, bakım geçmişi ve arızalar makinenin detayında toplanmalı.
- Üretim ve bakım iş emirleri aynı listede birleştirilmemeli. Biri ürün, malzeme ve maliyet, diğeri makine ve onarım kaydı. Karışıklığı "İş Emirleri" adının iki yerde kullanılması yaratıyor, bakım tarafı "Bakım işleri" olmalı.
- **Arıza bildirimi her yerden açılmalı.** Üst çubukta ve operatör ekranında "Sorun bildir" düğmesi bulunur. Kısa bir pencerede sorunun türü (makine, malzeme, kalite, diğer), kısa not ve isteğe bağlı fotoğraf istenir. Yapay zekâ ile sınıflandırma sonraya bırakılabilir, dört seçenek yeterince hızlı.
- **Her arıza makineyi durmuş gösteriyor.** Düşük öncelikli bildirimde bile makine "arızalı" oluyor ve duruş süresi başlıyor. "Üretim durdu mu?" sorusu eklenmeli, duruş yalnızca evet yanıtında başlamalı.
- Makine listesi Drive'daki ekipman envanterinden doldurulmalı.

### OEE

Hattın planlanan süreye göre ne kadar verimli çalıştığını gösteren bir oran. Bugün hatta iş olmasa bile her gün tam vardiya çalışması bekleniyormuş gibi hesaplanıyor. Bu yüzden örnek veride %0,7 çıkıyor. Az sayıda ve düzensiz üretim yapan bir ekip için yanıltıcı olur. Ertelenmeli, yerine üretilen miktar, fire ve duruş süresi yeterli.

### Aşama

Üretim, kapsamın ikinci aşamasında yer alıyor. Önerilen sıra:

1. Reçeteler, Üretim Planı, operatör ekranı ve lot kaydı
2. Kalite Kontrol ve Lot İzleme
3. Makineler, bakım planları ve arıza kayıtları

"Sorun bildir" düğmesi basit bir bildirim olarak birinci aşamada da açılabilir.

### Yanıt bekleyenler

Üretim ekibi sorularından 2, 3, 4, 5, 8 ve 9 bu bölümü etkiliyor. Ek sorular:

1. Üretilen ürün satışa çıkmadan önce kontrol ediliyor mu, numune saklanıyor mu?
2. Makine bakımını ekip mi yapıyor, dışarıdan servis mi geliyor?
3. Bir makine bozulduğunda bugün kime, nasıl haber veriliyor?

## 18. Sayfa değerlendirmesi: Satış, Sevkiyat ve İhracat

**Karar.** Satış menüsü 6 sayfadan 3'e iner: **Siparişler, B2B Talepleri, Müşteriler.** İhracat menüden kalkar. Satış, bölümler arasında en üstte yer alır. Sevkiyat 16. bölümde "Çıkış Fişleri" olarak karara bağlandı.

| Sayfa | Sonuç | Yeni yeri |
| --- | --- | --- |
| Siparişler | Değiştir | Tüm kanalların ve numunelerin tek listesi |
| Fırsatlar | Değiştir | "B2B Talepleri" |
| Teklifler | Birleştir | B2B talebinin bir adımı, talep detayında |
| Müşteriler | Ekle | Satış menüsü (11. ve 13. bölümde karar) |
| Kanallar | Birleştir | Ayarlar, Bağlantılar |
| Fiyat Listeleri | Birleştir | Ürünler'de fiyat görünümü, müşteriye özel fiyat müşteri detayında |
| Net Ciro | Birleştir | Özeti Satış ana sayfasında, ayrıntısı Analitik'te |
| İhracat Sevkiyatları | Ertele | İhracat düzenli hale gelince Satış altında |
| İhracat Belgeleri | Ertele | İhracat sevkiyatının detayında |
| Kurlar | Çıkar | Kur, dövizli işlemin yapıldığı ekranda |
| GTİP | Birleştir | Ürün kaydında alan olarak zaten var |

### Siparişler

- Listede müşteri veya alıcı, kanal, ürün özeti, tutar ve hazırlık durumu görünmeli. Net ciro ve belge ilerleme çubukları ilk bakışta gerekli değil.
- Kanal ve "Numune" filtreleri listenin üstünde durmalı.
- **Kaybolma sorunu.** Çıkış fişi ve teklif, siparişten ayrılmadan pencerede açılmalı. Bugün sayfaların üstündeki belge kartlarıyla geri dönülebiliyor, ancak bunun bir geri dönüş yolu olduğu anlaşılmıyor.
- Sipariş ve teklif satırlarını düzenleyen altyapı var, ekranı yok. Kuralı 13. bölümde.
- Müşteri kaydındaki kredi limiti sipariş onayında kontrol edilmiyor. Limit kullanılacaksa onayda uyarı verilmeli.

### B2B Talepleri

Ayrı bir sayfa gerekli, çünkü telefonla yürüyen B2B ve numune takibinin yeri burası. Ancak bugünkü satış hunisi biçimi bu işi anlatmıyor.

- Aşamalar: **Yeni, Görüşülüyor, Numune gönderildi, Teklif verildi, Kazanıldı, Kaybedildi.** Her talep her aşamadan geçmek zorunda değil.
- Varsayılan görünüm liste. Her satırda işletme, istenen ürün, aşama, sorumlu ve sonraki adımın tarihi bulunur. Pano görünümü isteğe bağlı kalabilir.
- Olasılık yüzdesi ve kazanma oranı ilk sürümde gösterilmez.
- Detay pencerede açılır. Not, arama, e-posta ve toplantı "Görüşme ekle" başlığı altında toplanır.
- **Numune** ayrı bir sipariş türü olmalı. Bugün yalnızca satırdaki "Ücretsiz / numune" kutusu. Gönderim, teslim ve müşteri dönüşü talepte izlenmeli. Ayrıntısı B2B ve numune spesifikasyonunda ele alınacak.
- **"Gönder" teklifi göndermiyor.** Yalnızca durumunu "gönderildi" yapıyor. E-posta veya PDF çıkmıyor. İlk sürümde PDF indirme ve "Gönderildi olarak işaretle" yeterli.

### Kanallar

- Komisyon, kesinti ve bağlantı seyrek değişen ayarlar olduğu için Ayarlar'a taşınır. Kanal satışları Satış ana sayfasında görünür.
- "Kanal ekle" bulunmalı. Ad, tür, site adresi ve komisyonla elle sipariş girilen bir kanal açılabilir. Otomatik sipariş çekmek ise her yeni kanal için ayrı geliştirme ister.
- Kanal silinmez, pasife alınır. Aksi halde geçmiş siparişlerin kanalı kaybolur.
- Kanal adının yanında siteyi açan bir bağlantı bulunur.
- Shopify, Amazon ve Pazarama bugün yok.

### Kanal siparişlerinde bağlantıdan önce çözülecekler

Aşağıdakiler koddan okundu, KDV farkı yerel örnek veride de görüldü. Canlı bağlantı denenmedi.

1. **KDV iki kez ekleniyor.** Kanaldan gelen fiyat KDV hariç sayılıp üzerine KDV ekleniyor. Örnek veride kanalda 2.700 ₺ olan sipariş ERP'de 2.727 ₺. Pazaryeri fiyatları KDV dahilse satış ve fatura tutarı yanlış çıkar. Trendyol'un ilgili alanı bağlantı sırasında doğrulanmalı.
2. **Otomatik çekilen siparişler listeye düşmüyor.** Arka plandaki görev siparişi yalnızca ara kayda alıyor. Siparişler'de görünmesi için birinin "Şimdi senkronize et" düğmesine basması gerekiyor.
3. **İptal ve iade yansımıyor.** Siparişe dönüşen kayıt bir daha güncellenmiyor. Net Ciro da iadeleri düşmüyor, dolayısıyla rakam olduğundan yüksek çıkar.
4. **Alıcı görünmüyor.** Alıcı adı ara kayıtta duruyor, siparişte yalnızca pazaryerinin adı yazıyor. Hazırlayan kişi alıcıyı ve adresi göremez.
5. **Siparişlerin bir kısmı eksik gelebilir.** Trendyol bağlantısı sonuçların yalnızca ilk sayfasını istiyor. Trendyol [tek istekte en fazla 200 paket](https://developers.trendyol.com/v3.0/docs/2-get-shipment-packages) veriyor ve tarih aralığını sınırlıyor.

Shopify için [sipariş okuma izni](https://shopify.dev/docs/api/usage/access-scopes) son 60 günü kapsıyor. Daha eskisi ayrı izin ister. İlk aşama için 60 gün yeterli.

### Fiyatlar

- Ürünler'de "Fiyatlar" görünümü: perakende, pazaryeri, toptan ve avro fiyatları yan yana sütunlarda. Ürün detayında da aynı fiyatlar bulunur.
- Perakende ve pazaryeri bugün tek listede. Farklı fiyat uygulanıyorsa ayrılmalı.
- Toplu fiyat artışı bu görünümden yapılır.
- Her sütunda KDV'nin dahil olup olmadığı yazmalı. Bugün TL listeleri KDV dahil, avro listesi ve sipariş formu KDV hariç gösteriyor. Çevrim doğru yapılıyor ama fark ekranda anlaşılmıyor.

### Net Ciro

- Satış ana sayfasında bugün, 7 gün, 30 gün, bu ay ve özel aralık seçenekli tek bir özet yeterli.
- "Net marj %" yanıltıcı. Ürün maliyetini içermiyor, yalnızca kesintilerden sonra kalan oranı gösteriyor. "Kesintilerden sonra kalan" olarak adlandırılmalı.

### İhracat ve kurlar

- İhracat siparişi, Siparişler listesinde para birimi ve ülkesiyle tutulabilir. Gümrük belgesi takibi, ihracat düzenli yapılmadıkça ayrı bir bölüm gerektirmez.
- Mevcut ihracat altyapısı silinmez, menüden gizlenir.
- **Kur** teklif, sipariş, fatura ve dövizli alış ekranlarında görünür: EUR, USD, GBP, kaynağı ve tarihiyle. İşlemde kullanılan kur kayda sabitlenir.
- Bugünkü kaynak TCMB'nin günlük kuru, anlık piyasa kuru değil. Resmî işlem için uygun. Anlık kur yalnızca bilgi amaçlı eklenebilir.

### Yanıt bekleyenler

1. Bugün düzenli ihracat var mı? Hangi ülkelere, yılda kaç gönderim?
2. Trendyol, Hepsiburada, Amazon, Pazarama ve Shopify siparişlerinin faturasını bugün hangi sistem kesiyor? ERP'nin ikinci bir fatura oluşturmaması için gerekli.
3. Ayda kaç B2B talebi ve numune gönderimi oluyor, talepler hangi formdan geliyor?
4. Migros'a ve doğrudan hammadde satışı gerçekten yapılıyor mu? İkisi de kanal listesinde hazır geliyor.
5. Perakende ve pazaryeri fiyatları aynı mı?

## 19. Sayfa değerlendirmesi: Muhasebe ve Finans

**Karar.** İki bölüm tek bir **Finans** bölümünde birleşir. Menü 18 sayfadan 5'e iner: **Faturalar, Tahsilat ve Ödemeler, Banka, Nakit Akışı, Krediler.** Defter ve vergi sayfaları menüden kalkar, arka planda çalışmaya devam eder.

| Bugün | Sonuç | Yeni yeri |
| --- | --- | --- |
| Muhasebe Özeti | Birleştir | Finans ana sayfası |
| Faturalar | Koru, sadeleştir | Faturalar |
| Tahsilatlar (Muhasebe) ve Tahsilat/Ödeme (Finans) | Birleştir | Tahsilat ve Ödemeler |
| Tahsilat Takibi | Birleştir | Tahsilat ve Ödemeler içinde "Vadesi geçenler" |
| Banka, Mutabakat ve Banka Mutabakatı | Birleştir | Banka |
| Nakit Akışı | Değiştir | Nakit Akışı |
| Break-even | Birleştir | Nakit Akışı içinde "Başabaş" kartı |
| Tahmin | Ertele | İleride Nakit Akışı içinde |
| Bütçe | Ertele | İleride Nakit Akışı içinde plan karşılaştırması |
| Krediler | Koru | Krediler |
| Yevmiye, Hesap Planı, Mizan, KDV, Dönemler | Menüden çıkar | Yalnızca yetkilinin açabildiği "Muhasebe kayıtları" |

### Neden tek bölüm?

- İki tahsilat formu aynı alanları soruyor ve aynı kaydı oluşturuyor. Banka eşleştirmesi de iki ekranda aynı altyapıyı kullanıyor. Yinelenen yalnızca ekranlar, bu yüzden birleştirmek veri açısından düşük riskli.
- Resmî muhasebe dışarıda. Yevmiye, mizan ve KDV ekranları mali müşavirin işi, müşavir de ERP kullanıcısı değil.
- Manuel fişteki borç ve alacak farkı sıfır olmak zorunda. Bu ekran muhasebe bilgisi gerektirdiği için günlük kullanıma açılmamalı.

### Finans ana sayfası

Finansla her gün ilgilenmeyen biri şu dört soruya hemen yanıt bulmalı:

1. Bankada bugün ne kadar para var?
2. Önümüzdeki 30 günde ne ödeyeceğiz?
3. Kimden ne kadar alacağımız var, hangisi gecikti?
4. Bu gidişle nakit hangi ayda sıkışır?

Her rakamın yanında kaynağı ve güncellendiği tarih yazar.

### Nakit Akışı

- Üstte tek bir grafik ve bugünkü durum yer alır. İyimser ve kötümser seçenekleri korunur. Ayrıntılı aylık tablo kapalı gelir, istenince açılır.
- 36 ay yerine varsayılan olarak 6 veya 12 ay gösterilir.
- **Başabaş**, "Bu ay en az ne kadar satmalıyız?" sorusunu yanıtlayan tek kart olur. Formül ve duyarlılık tabloları ayrıntıda kalır.
- **Kredi denemesi** yararlı bir fikir, çünkü nakit grafiği zaten var. Tutar, faiz ve vade girilir, grafiğin nasıl değiştiği görülür, kayıt oluşmaz. Faiz elle girilir, banka teklifleri otomatik gelmez. İlk sürümden sonra eklenebilir.

### Banka

- Hesaplar, hareketler ve onay bekleyen eşleştirmeler tek sayfada bulunur.
- "Mutabakat" yerine **"Eşleştirme"**, "AI Mutabakat Ajanı" yerine "Önerileri getir" kullanılır.
- Kredi ve banka kartlarında banka logosu gösterilir.
- Açık bankacılık bağlantısı bugün örnek veri döndürüyor. Gerçek kullanımda ekstre dosyası yüklenir.

### Tahsilat hatırlatması

- Taslak, onay ve gönderim akışı doğru, korunur. Gönderimi her zaman bir kişi onaylar.
- Pazaryerleri hatırlatma listesinden çıkarılmalı. Bugün Trendyol ve Hepsiburada'ya "İhtar" öneriliyor. Pazaryerleri ödemeyi hakedişle yapar, gecikme varsa hakediş kontrol edilir.

### Yetkiler

6. bölümdeki karara göre finansı CEO ve bir sorumlu görecek. Bugün satış ve ihracat rolleri banka bakiyesi, kredi ve nakit akışı dahil Finans ve Muhasebe ekranlarının neredeyse tümünü, satın alma rolü ise Muhasebe ekranlarını görebiliyor. Bu izinler kaldırılmalı. Satış ekibi, müşterinin açık bakiyesini müşteri detayında görür.

### Önemli sorunlar

Koddan okundu ve yerel örnek veride kontrol edildi. İşlem yapılarak denenmedi.

1. **Nakit akışı gerçek bakiyeden başlamıyor.** Elle girilen bir varsayımdan ve sabit bir tarihten (Eylül 2026) hesaplanıyor. Örnek veride aralık sonu 84.580 ₺ öngörülürken ana banka hesabı 268.585 ₺ ekside. "Bu ay net nakit" de aralığı değil eylülü gösteriyor. Hesap, güncel banka bakiyesinden ve içinde bulunulan aydan başlamalı.
2. **Aynı bilgi iki ekranda farklı.** Aralık cirosu Net Ciro'da 619.781 ₺, Başabaş'ta 0 ₺. Biri siparişe, diğeri kesilen faturaya bakıyor. Benzer biçimde aralıkta vadesi gelen taksit yokken Krediler "Bu ay toplam taksit" için 14.868 ₺ gösteriyor. Her kavramın tek tanımı olmalı.
3. **KDV hesabı güvenilir değil.** Her ayın 1'inde otomatik kapanıyor, ay bitmeden elle de kapatılabiliyor. Sonradan gelen fatura hesaba girmiyor. Bir ay atlanırsa önceki aydan devreden tutar kayboluyor, iadeler de düşülmüyor. Otomatik kapanış durdurulmalı, resmî KDV mali müşavirde kalmalı.
4. **Mal kabul, alış faturası oluşturuyor.** Tedarikçinin gerçek faturası gelmeden kayıt açılıyor, irsaliye numarası fatura numarası yerine geçiyor ve düzeltecek ekran yok. Mal kabul "Faturası bekleniyor" durumunda kalmalı, fatura gerçek numara, tarih ve tutarla onaylanınca oluşmalı. Bu, [değişmez kurallardaki](../INVARIANTS.md) I23'ü değiştirir, uygulamadan önce ayrıca onaylanmalı.
5. **Toplu "e-Fatura gönder" riskli.** Pazaryeri satışlarında faturanın alıcısı olarak son müşteri değil pazaryeri yazıyor. Aynı satış BizimHesap'ta da faturalanıyorsa ikinci fatura oluşur. 18. bölümdeki fatura sorusu yanıtlanana kadar bu düğme kapalı kalmalı.
6. **Temel kayıtlar ekrandan eklenemiyor.** Banka hesabı, kredi ve sabit gider için ekleme ekranı yok. Bugün yalnızca hazır veri veya dosya aktarımıyla geliyorlar.

### Aşama

BizimHesap'taki fatura ve tahsilatlar okunamazsa bunları ERP'ye ikinci kez girmek çift iş ve çelişkili kayıt yaratır. Bu yüzden sıra BizimHesap'ın yanıtına bağlı:

| Aşama | Açılacaklar |
| --- | --- |
| Hemen açılabilir | Finans ana sayfası, Nakit Akışı, Krediler, ekstre yüklemeyle banka bakiyesi |
| BizimHesap yanıtından sonra | Faturalar, Tahsilat ve Ödemeler, banka eşleştirme, hatırlatma |
| İhtiyaç doğarsa | Bütçe, Tahmin, kredi denemesi, Muhasebe kayıtları |

İlk aşamada alacak ve borç rakamları eksik kalırsa ana sayfa bunu açıkça belirtir, sıfır göstermez.

### Yanıt bekleyenler

1. Banka hareketleri ve tahsilatlar bugün BizimHesap'a işleniyor mu, kim işliyor?
2. Kaç banka hesabı ve aktif kredi var? Ekstre hangi biçimde indirilebiliyor?
3. Nakit takibi bugün nerede yapılıyor? Örneğin güncel bir Excel dosyası var mı?
4. Tedarikçi faturalarını kim, nereden takip ediyor?
5. CEO'nun en sık baktığı finans rakamları hangileri?

## 20. Sayfa değerlendirmesi: Ar-Ge, Ayarlar ve denetim kaydı

**Karar.** Ar-Ge menüden kalkar, deneme reçeteleri ikinci aşamada Reçeteler'e taşınır. Ayarlar kendi ana sayfasıyla açılır. Denetim kaydı "İşlem Geçmişi" adını alır ve asıl olarak kişinin veya kaydın kendi sayfasından görülür.

| Bugün | Sonuç | Yeni yeri |
| --- | --- | --- |
| Ar-Ge Projeleri (pano) | Ertele | Menüden gizlenir |
| Deneme Reçeteleri | Birleştir | Reçeteler'de "Deneme" durumundaki sürümler |
| Kullanıcılar ve Roller | Birleştir | Ayarlar, Kullanıcılar ve yetkiler |
| Denetim Kaydı | Değiştir | Kullanıcı ve kayıt detayında, tam liste Ayarlar'da |

### Ar-Ge

- 2. bölümde Ar-Ge panosu için "öncelikli değil" kararı verilmişti. Kod incelemesi bunu destekliyor: pano genel bir görev panosu, görev yönetiminin yeri ise Badem (4. bölüm).
- **Değerli olan kısım deneme reçetesi.** Sürümleri saklıyor, malzeme değişince birim maliyeti hesaplıyor ve onaylanan denemeyi üretim reçetesine çeviriyor. Bunun için ayrı bölüm gerekmez, Reçeteler'de "Deneme", "Onayda" ve "Üretimde" durumları yeterli.
- Mevcut altyapı silinmez. Düzenli ürün geliştirme yapan bir ekip oluşursa Ar-Ge bölümü yeniden açılabilir.

### Ayarlar

- Sol menüdeki ve sağ üstteki Ayarlar aynı ana sayfayı açar. Bugün `/ayarlar` adresi "Sayfa bulunamadı" veriyor.
- Gruplar 12. bölümdeki gibi kalır. İlk sürümde dördü açılır: **Şirket, Kullanıcılar ve yetkiler, Bağlantılar, İşlem Geçmişi.** Onay kuralları ve Bildirimler, ilgili ekranlar netleşince eklenir.
- **Kayıtlı ayarlar bugün etkisiz.** Şirket bilgileri ve KDV oranları veri tabanında duruyor, ancak uygulamanın hiçbir yeri bunları okumuyor. Yalnızca ekran eklemek yetmez, belgeler de bu bilgiyi kullanmalı.
- "Hesabım" ayrı kalır ve kullanıcı menüsünden açılır.

### Kullanıcılar ve yetkiler

**13 rol küçük bir ekip için fazla.** Başlangıç için beş rol yeterli:

| Rol | Kim | Kapsam |
| --- | --- | --- |
| Yönetici | CEO ve ikinci bir yetkili | Her şey, onaylar ve ayarlar |
| Satış | Satış ekibi | Satış, müşteriler, stok görüntüleme |
| Üretim ve Depo | Üretim yetkilileri | Üretim, depo, mal kabul, çıkış fişi, kalite, makineler |
| Operatör | Hat çalışanları | Yalnızca operatör ekranı |
| Finans | Görevlendirilecek sorumlu | Finans, müşteri ve tedarikçi bakiyeleri |

- Satın alma ayrı bir rol olmayabilir. Siparişi kimin verdiği netleşince bir role eklenir.
- Diğer roller silinmez, pasife alınır. Ekip büyüdüğünde açılabilir.
- **Rol ekranı.** Bugünkü tablo 47 izni yana kayan sütunlarda gösteriyor ve hücrelerin çoğu boş. Yerine rol başına üç başlık gelmeli: **Neleri görür, neleri yapar, neleri onaylar.** İzinler cümleyle yazılır: "Siparişi onaylayabilir" gibi. Para bilgisi ayrı bir başlıkta durur.
- **Kullanıcı detayı** pencerede açılır: rolü, son girişi, açık oturumları ve yaptığı işlemler.

### İşlem Geçmişi

Kaydın gerekli olduğu görüşüne katılıyorum. Hangi kaydı kimin, ne zaman, nasıl değiştirdiğini gösteriyor.

- **Nereden ulaşılır?** Günlük kullanımda ilgili yerden: kullanıcı detayında kişinin işlemleri, sipariş detayında o siparişin geçmişi. Geçmiş görünümü bugün ürün, cari, reçete ve bakım iş emrinde var. Sipariş, fatura, çıkış fişi ve mal kabule de eklenmeli.
- **Tam liste neden Ayarlar'da?** Buna yalnızca yönetici, bir sorunu araştırırken bakar. Menüdeki yer, düzenli yapılan işlere ayrıldı (12. bölüm). Kişi ve kayıt sayfalarından ulaşıldığında Ayarlar'a gitmek nadiren gerekecek.
- **Okunabilirlik.** "Users" ve "a1bb8142" gibi teknik ifadeler yerine "Kullanıcı" ve kaydın adı yazmalı. Sistemin otomatik kayıtları varsayılan olarak gizlenmeli. Örnek veride 1.704 kaydın yalnızca 128'i bir kişiye ait.

### Önemli sorunlar

Koddan ve yerel örnek veriden okundu.

1. **Kayıt kaybolabilir.** Ekrandan yapılan işlemlerin özet kaydı, işlem tamamlandıktan sonra ayrıca yazılıyor. Yazılamazsa işlem geçerli kalıyor, kullanıcı uyarılmıyor. Önemli işlemlerde kayıt, işlemle birlikte yazılmalı.
2. **Eski değer her zaman yok.** Örnek veride 98 güncellemenin 29'unda önceki değer saklanmamış. Fiyat, reçete, yetki ve ödeme değişikliklerinde zorunlu olmalı.
3. **Başarısız girişler kaydedilmiyor, deneme sınırı yok.** Yeni giriş yapısında (14. bölüm) ikisi de bulunmalı.
4. **Silinmeye karşı koruma yok.** Uygulamada silme düğmesi yok, ancak veri tabanı düzeyinde bir engel de yok. Kaydın değiştirilememesi ve ne kadar saklanacağı kurala bağlanmalı.

### Kullanım analizi (Mixpanel gibi araçlar)

Şirketler bu tür araçları kendi iç uygulamalarında da kullanabiliyor. Ancak bugün önermiyorum:

- Birkaç kişilik ekipte istatistik anlamlı sonuç vermez. Kullanıcının yanında oturup işini nasıl yaptığını izlemek ve düzenli geri bildirim almak daha çok şey öğretir.
- Dış araca sayfa adresleri, müşteri adları ve tutarlar istemeden gidebilir.
- İşlem Geçmişi kimin ne yaptığını zaten gösteriyor, yalnızca hangi sayfaların açıldığını göstermiyor.

İhtiyaç doğarsa ERP içinde basit bir sayfa açılış sayacı yeterli olur ve teknik olarak zor değildir. Sonuçlar kişi yerine rol bazında gösterilmeli, çalışanlar bilgilendirilmeli. KVKK açısından ayrıca bakılmalı.

### Yanıt bekleyenler

1. Yeni ürün ve reçete denemelerini bugün kim yapıyor, nerede kaydediyor?
2. CEO dışında ikinci yönetici kim olacak?
3. Hammadde siparişini bugün kim veriyor?
4. Üretim ekibinden kimler ERP'ye kendi hesabıyla girecek, kimler yalnızca ortak tableti kullanacak?

## 21. Sayfa değerlendirmesi: Ana sayfa ve sol menü

**Karar.** Sol menü 14 başlık ve 68 sayfadan 10 başlık ve 25 sayfaya iner. İlk aşamada yaklaşık 10 sayfa açılır. Herkes yalnızca kendi rolünün sayfalarını görür.

### Sol menü

| Başlık | Sayfalar |
| --- | --- |
| Ana Sayfa | |
| Onaylar | Yalnızca onay yetkisi olanlarda, bekleyen sayısıyla |
| Satış | Siparişler, B2B Talepleri, Müşteriler |
| Üretim | Üretim Planı, Reçeteler, Kalite Kontrol, Lot İzleme, Makineler |
| Depo | Stok, Mal Kabul, Çıkış Fişleri, Sayım |
| Ürünler | |
| Satın Alma | Siparişlerimiz, Sipariş Önerileri, Tedarikçiler |
| Finans | Faturalar, Tahsilat ve Ödemeler, Banka, Nakit Akışı, Krediler |
| Analitik | |
| Ayarlar | Menünün en altında |

- Bildirimler, arama, "Sorun bildir" ve Hesabım üst çubukta durur.
- **İlk aşamada açılacaklar:** Ana Sayfa, Siparişler, B2B Talepleri, Müşteriler, Çıkış Fişleri, Ürünler, Banka (yalnızca bakiye), Nakit Akışı, Krediler ve Ayarlar. Henüz kullanılmayan sayfa menüde görünmez.
- Depo ve Satın Alma başlıkları ana listelerini açar (Stok ve Siparişlerimiz). Satış, Üretim ve Finans kendi özet sayfasını açar.
- **Telefon.** Alt çubuk bugün herkeste Kokpit, Depo, Satış ve Muhasebe sekmelerinden oluşuyor. Role göre değişmeli. Üretim ve Depo için Ana Sayfa, Çıkış Fişleri, Barkod okut ve Menü. Satış için Ana Sayfa, Siparişler, B2B Talepleri ve Menü.

### Ana Sayfa

"Kokpit" adı "Ana Sayfa" olur. Bugünkü yönetici ekranı 4 gösterge ve 10 kutudan oluşuyor, yapılacak işler altta kalıyor. Sıralama tersine dönmeli:

1. **Bugün ilgilenmen gerekenler:** kişinin yapacağı veya onaylayacağı işler, en önemlisi üstte. Tıklanınca işin kendisi açılır.
2. **En fazla dört rakam.**
3. **Tek grafik.** Tarih seçenekleri bugün, 7 gün, 30 gün, bu ay ve özel aralık.

| Rol | İlgilenmesi gerekenler | Rakamlar ve grafik |
| --- | --- | --- |
| Yönetici | Onaylar, geciken siparişler, bildirilen sorunlar | Kanallara göre net ciro, banka bakiyesi, geciken alacak |
| Satış | Yeni siparişler, bugün dönülecek talepler, yanıt bekleyen numuneler | Kanallara göre satış |
| Üretim ve Depo | Hazırlanacak çıkış fişleri, bugünkü işler, gelecek mallar | Bekleyen fiş ve üretim miktarı |
| Finans | Yaklaşan ödemeler, geciken alacaklar | Banka bakiyesi ve nakit grafiği |

- Operatör ana sayfa görmez, doğrudan operatör ekranı açılır.
- Verisi olmayan kutu gösterilmez. Bugün boş kutular ekranın büyük bölümünü kaplıyor.
- Kişiye özel düzenleme ilk sürümde gerekmez. Rol bazlı içerik yeterli.

### Onaylar

- Tek kuyruk ve türlere göre ayrım doğru, korunur. Satın Alma'daki ayrı kuyruk 15. bölümde kaldırılmıştı.
- Yetkilinin düzenli yaptığı bir iş olduğu için menüde kendi yeri olur, Bildirimler'in altında durmaz.
- Bilgisayarda liste solda, ayrıntı sağda görünür. Karar verildiğinde sıradaki kayda geçilir. Ayrı sayfaya gidilirse dönüşte listedeki yer korunur.
- Her kayıt şu dört bilgiyi düz cümleyle verir: kim istiyor, ne kadar, neden, onaylanırsa ne olur.
- "%80" gibi güven oranları ve "seviye 4" gibi teknik ifadeler kaldırılır.

### Bildirimler

- Ayrı sayfa kalkar. Zile tıklanınca küçük bir panel açılır, son bildirimler ve "Tümünü okundu say" bulunur.
- Bildirim yalnızca kişinin bir şey yapması gerektiğinde gönderilir: onay bekliyor, yeni B2B talebi, sipariş kargoda, sorun bildirildi. Diğer bilgiler ana sayfada durur.
- **Karar:** Onaylar için uygulama içi bildirime ek olarak e-posta gönderilir. WhatsApp kullanılmayacak.

### Analitik

- Ortak bir Analitik sayfası doğru fikir. Ana sayfa "bugün ne yapmalıyım", Analitik "neden böyle oldu" sorusunu yanıtlar.
- Üç görünümle başlar: **Satış** (kanal, ürün, dönem), **Üretim** (miktar, fire, duruş), **Finans** (nakit, alacak). Finans görünümü yalnızca yetkililere açıktır.
- Gerçek veri birikmeden açılmamalı. Satış görünümü kanallar bağlandıktan sonra, üretim görünümü ikinci aşamada gelir.

### Yapay zekâ asistanı

İki fikir birbirinin alternatifi değil. **Aynı asistan** Analitik'in üstünde geniş bir soru alanı, diğer sayfalarda ise açılan bir panel olarak sunulabilir. Ekranlara dağılmış yapay zekâ düğmeleri kaldırılır.

- **Yeri.** Sağ alt köşe yerine üst çubuğu öneriyorum. Sağ alttaki yuvarlak düğme, telefonda ve uzun tablolarda kaydetme düğmelerinin ve satırların üstünü kapatır.
- **İlk sürümde yalnızca yanıt verir**, kayıt oluşturmaz ve değiştirmez.
- Kişinin göremediği bilgiyi asistan da göstermez. Satış ekibi asistana banka bakiyesini sorarak ulaşamaz.
- Rakamı kendisi hesaplamaz, ERP'nin hazır hesaplarını kullanır. Yanıtta dönem, kaynak ve ilgili sayfanın bağlantısı bulunur.
- **Bugün böyle bir asistan yok.** Mevcut yapay zekâ kodu satın alma önerisi, banka eşleştirme, hatırlatma metni ve tahminle sınırlı.
- Zamanı, satış verisi güvenilir olduktan sonra. Aynı kavram iki ekranda farklı çıkarken (19. bölüm) asistan da yanlış yanıt verir.
- **Karar:** Şimdilik hiçbir yapay zekâ servisi bağlanmayacak, henüz API hesabı yok. Verilerin işlenmesi şirket açısından sorun değil.

### Önemli sorunlar

Koddan, ekranlardan ve yerel örnek veriden okundu.

1. **Onay sayıları tutmuyor.** Ana sayfa 1, Onay Merkezi 3 bekleyen kayıt gösteriyor. Ana sayfa onaydaki satın alma siparişini ve reçeteyi saymıyor.
2. **"A" tuşu soru sormadan onaylıyor.** Seçili kayıt para veya stok hareketi oluştursa bile onay penceresi çıkmıyor. Kısayol kaldırılmalı ya da onay istemeli.
3. **Onay bekleyen kişiye haber gitmiyor.** Yalnızca gece çalışan satın alma önerisi, satın alma rolüne bildirim gönderiyor. Sayım, reçete ve hatırlatma onaylarında bildirim yok.
4. **Hatırlatmayı onaylamak göndermiyor.** Onay Merkezi'nde onaylanan mesaj "onaylandı" olarak kalıyor, göndermek için Tahsilat Takibi'ne gitmek gerekiyor. Düğme gerçekte ne yaptığını yazmalı.
5. **Üstteki arama kayıt bulmuyor.** Yalnızca sayfa ve hızlı işlem listeliyor. Sipariş no, müşteri, ürün ve lot da aranabilmeli.

### Yanıtlanan sorular

Onay bildirimi ve yapay zekâ soruları yanıtlandı, yukarıya işlendi. Ana sayfanın içeriğiyle ilgili sorular tasarım aşamasında ele alınacak.
