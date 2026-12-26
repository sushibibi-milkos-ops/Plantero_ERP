---
tags:
  - plantero
  - erp
  - app
---

# Plantero ERP — Çatı spec

24 Aralık 2026 · Onaylandı  
Dayanak · [İnceleme kararları](erp-claude-inceleme-kararlari.md), [mevcut uygulama incelemesi](../internal/erp-mevcut-uygulama-incelemesi.md), [Roadmap](erp-roadmap.md) 4. adım

Bu döküman yeni Plantero ERP'nin ne içereceğini, hangi sırayla kurulacağını ve hangi kurallara uyacağını tanımlar. Gerekçeler ve ayrıntılı bulgular karar dökümanında durur. B2B ve numune gibi büyük konuların kendi spec'i olur, bu döküman onlara çatı oluşturur.

Buradaki maddeler kararlaştırıldı. **(Öneri)** ile işaretlenenler spec yazılırken eklendi ve spec ile birlikte onaylandı.

## 1. Amaç

ERP, Plantero'nun bugün telefonla ve sözlü yürüttüğü akışı tek yerde toplar:

> Sipariş → malzeme kontrolü → üretim → lot ve stok → gönderim

**Tasarım ilkeleri**

1. Ölçüt, bugün Plantero'da o işi yapan kişinin neye ihtiyaç duyduğudur.
2. Menüde yalnızca düzenli yapılan işler yer alır. Yardımcı araçlar ihtiyaç duyulan yerden açılır.
3. Veri girişi olabildiğince az tutulur. Sistemin bildiği bilgi kullanıcıya sorulmaz.
4. Bir bilginin tek sahibi ve tek tanımı olur.
5. Ekran eksik veriyi sıfır gibi göstermez, eksik olduğunu yazar.

**Bu spec'in dışında:** Renk, tipografi ve genel görsel yön. Bunlar tasarım aşamasında ayrıca ele alınır.

## 2. Kullanıcılar ve yetkiler

| Rol | Kim | Kapsam |
| --- | --- | --- |
| Yönetici | CEO ve ikinci bir yetkili | Her şey, onaylar ve ayarlar |
| Satış | Satış ekibi | Satış, müşteriler, stok görüntüleme |
| Üretim ve Depo | Üretim yetkilileri | Üretim, depo, mal kabul, çıkış fişi, kalite, makineler |
| Operatör | Hat çalışanları | Yalnızca operatör ekranı |
| Finans | Görevlendirilecek sorumlu | Finans, müşteri ve tedarikçi bakiyeleri |

- Bugünkü diğer roller silinmez, pasife alınır.
- Mali müşavir ERP kullanıcısı değildir.
- Satış ekibi banka, kredi ve nakit bilgisini göremez. Müşterinin açık bakiyesini müşteri detayında görür.
- Reçete ve birim maliyet ayrı bir yetkiye bağlanır. Bugün bütün roller görebiliyor.
- Yetki ekranı rol başına üç soruyu yanıtlar: neleri görür, neleri yapar, neleri onaylar.

### Giriş

1. Yönetici, kişinin e-postasını ve rolünü girerek davet gönderir.
2. Kişi Google ile ya da e-postasına gelen 6 haneli kodla girer. Şifre yoktur.
3. Davetli olmayan e-posta giremez.
4. Fabrikadaki ortak tablet bir kez yetkilendirilir, operatörler kısa PIN kullanır.

Kod kısa süreli ve tek kullanımlıktır, deneme sayısı sınırlıdır, başarısız girişler kaydedilir. Kişi ayrıldığında açık oturumları kapanır. En az iki yönetici bulunur.

## 3. Aşamalar

Her aşamada önce ekranlar tasarlanıp kurgusal veriyle denenir. Kanal, e-posta ve fatura gibi dış bağlantılar ekran kesinleştikten sonra kurulur.

### Aşama 1: Sipariş ve çıkış

- **Akış:** Siparişler tek listede toplanır, üretim ekibi çıkış fişini telefondan işler.
- **Bağlantı sırası:** Önce elle girilen B2B ve numune siparişi, sonra Shopify, ardından Trendyol, Hepsiburada, Amazon ve Pazarama.
- **Stok:** Çıkış fişi yalnızca hazırlık ve kargo durumunu izler, stoktan düşmez. Hangi lotun kime gittiği bu aşamada sistemden izlenemez, istenirse lot elle yazılır.
- **Finans:** Güncel bakiye, nakit akışı ve krediler görünür.

**Tamamlanma ölçütü**

- Satış, siparişi üretime telefonla aktarmak zorunda kalmaz.
- Bağlı kanalların siparişleri alıcı, adres ve ürünleriyle tek listede görünür.
- İptal ve iadeler ciroya yansır, aynı dönemin cirosu her ekranda aynı çıkar.

### Aşama 2: Üretim ve stok

Güvenilir stok için önce Ana Depo'da açılış sayımı yapılır. Sonrasında sıra şöyledir:

1. Reçeteler, Üretim Planı, operatör ekranı, lot kaydı ve stoktan düşen çıkış fişi
2. Satın alma, mal kabul ve onaylar
3. Kalite Kontrol ve Lot İzleme
4. Makineler, bakım ve arıza kayıtları

**Tamamlanma ölçütü**

- Bir mamul lotundan hammadde lotuna, hammadde lotundan müşteriye ulaşılabilir.
- Sayımda çıkan fark, şirketin belirlediği sınırın altında kalır.
- İş emri siparişten açılır ve bağı kendiliğinden kurulur.

### Sonraya bırakılanlar

| Konu | Ne zaman |
| --- | --- |
| Faturalar, tahsilat ve ödemeler, banka eşleştirme | BizimHesap API'si netleşince |
| Analitik | Gerçek veri birikince, önce satış görünümü |
| Yapay zekâ asistanı | API hesabı açılıp veriler güvenilir olunca |
| Badem bağlantısı | Aşama 1 ve 2'den sonra |
| İhracat bölümü, bütçe, tahmin, kredi denemesi | İhtiyaç doğarsa |
| OEE, Ar-Ge panosu, reklam harcaması ve ROAS, Google Sheets bağlantısı | İhtiyaç doğarsa |
| WhatsApp bildirimi | Planlanmıyor |

## 4. Menü

14 başlık ve 68 sayfa, 10 başlık ve 25 sayfaya iner. Kullanıcı yalnızca rolünün ve açılmış aşamanın sayfalarını görür.

| Başlık | Sayfalar | Aşama 1'de açılanlar |
| --- | --- | --- |
| Ana Sayfa | | Ana Sayfa |
| Onaylar | | Aşama 2'de (Öneri) |
| Satış | Siparişler, B2B Talepleri, Müşteriler | Tümü |
| Üretim | Üretim Planı, Reçeteler, Kalite Kontrol, Lot İzleme, Makineler | Aşama 2'de |
| Depo | Stok, Mal Kabul, Çıkış Fişleri, Sayım | Çıkış Fişleri |
| Ürünler | | Ürünler |
| Satın Alma | Siparişlerimiz, Sipariş Önerileri, Tedarikçiler | Aşama 2'de |
| Finans | Faturalar, Tahsilat ve Ödemeler, Banka, Nakit Akışı, Krediler | Banka (bakiye), Nakit Akışı, Krediler |
| Analitik | | Daha sonra |
| Ayarlar | | Ayarlar |

- Onaylar'ın Aşama 2'ye bırakılma nedeni: onay gerektiren satın alma, sayım ve reçete işlemleri o aşamada başlıyor.
- Başlığa tıklamak her zaman bir sayfa açar. Satış, Üretim ve Finans kendi özet sayfasını, Depo ve Satın Alma ana listesini açar.
- Depo, Aşama 1'de doğrudan Çıkış Fişleri'ni açar (Öneri).
- Üst çubukta arama, "Sorun bildir", bildirim zili ve kullanıcı menüsü bulunur.
- Telefondaki alt çubuk role göre değişir. Satış: Ana Sayfa, Siparişler, B2B Talepleri, Menü. Üretim ve Depo: Ana Sayfa, Çıkış Fişleri, Menü, Aşama 2'de ayrıca Barkod okut.

## 5. Ortak ekran kuralları

### Nerede ne açılır?

| Durum | Yöntem | Örnek |
| --- | --- | --- |
| Kısa kayıt, onay, yazdırma önizlemesi | Pencere (popup) | Müşteri, iş emri, tahsilat, etiket |
| Uzun ama satırsız form | Adımlı pencere | Ürün |
| Çok satırlı belge | Ayrı sayfa | Sipariş, teklif, mal kabul, fatura |
| Listeden ayrılmadan göz atma | Yan panel, yalnızca okuma | Stok, siparişin çıkış fişi |
| Kendi geçmişi olan kayıt | Ayrı sayfa ve geri düğmesi | Sipariş, iş emri, lot |

### Her ekranda geçerli kurallar

1. Listeye dönünce arama, filtre, sayfa ve son açılan kayıt korunur.
2. Yarım kalan form kapatılırken uyarı gösterilir.
3. Yan panelde düzenleme yapılmaz, düzenleme pencerede açılır.
4. Uygulanan filtre üstte görünür ve tek tıkla kaldırılır.
5. Ekranlar bilgisayar, tablet ve telefonda tek tasarımla çalışır. Ayrı tablet modu yoktur.
6. Özet sayfaları az sayıda kartla başlar, liste sayfaları tablo olarak kalır.
7. Üstteki arama sayfalarla birlikte sipariş, müşteri, ürün ve lotu da bulur.
8. Teknik terim ve kod yerine günlük Türkçe kullanılır. "ResanPro" adı her yerden kaldırılır.

## 6. Sayfalar

### Ana Sayfa

Sırası: bugün ilgilenilmesi gereken işler, en fazla dört rakam, tek grafik. Grafikte bugün, 7 gün, 30 gün, bu ay ve özel aralık seçilir.

| Rol | İlgilenilecek işler | Rakamlar ve grafik |
| --- | --- | --- |
| Yönetici | Onaylar, geciken siparişler, bildirilen sorunlar | Kanallara göre net ciro, banka bakiyesi, geciken alacak |
| Satış | Yeni siparişler, bugün dönülecek talepler, yanıt bekleyen numuneler | Kanallara göre satış |
| Üretim ve Depo | Hazırlanacak çıkış fişleri, bugünkü işler, gelecek mallar | Bekleyen fiş, üretim miktarı |
| Finans | Yaklaşan ödemeler, geciken alacaklar | Banka bakiyesi, nakit grafiği |

Verisi olmayan veya sonraki aşamaya ait kart gösterilmez. Operatör doğrudan operatör ekranına girer.

### Onaylar ve bildirimler

- **Onaylar:** Bilgisayarda liste solda, ayrıntı sağda durur. Her kayıt şunları söyler: kim istiyor, ne kadar, neden, onaylanırsa ne olur. Yeni bir onay düştüğünde yetkili kişiye e-posta ve uygulama içi bildirim gider.
- **Bildirimler:** Ayrı sayfa yoktur, zilden açılan panelde görünür. Yalnızca kişinin bir şey yapması gerektiğinde gönderilir.
- **Sorun bildir:** Tür (makine, malzeme, kalite, diğer), kısa not ve isteğe bağlı fotoğraf. Yöneticiye bildirim olarak düşer. Aşama 1'de basit haliyle açılabilir.

### Satış

| Sayfa | İçerik ve işlemler |
| --- | --- |
| Satış (özet) | Gelen siparişler, bekleyen numuneler, seçilen döneme göre net ciro |
| Siparişler | Bütün kanalların ve numunelerin tek listesi: alıcı, kanal, ürün özeti, tutar, hazırlık durumu. Kanal ve numune filtreleri üstte. |
| B2B Talepleri | İşletme, istenen ürün, aşama, sorumlu ve sonraki adımın tarihi. Aşamalar: Yeni, Görüşülüyor, Numune gönderildi, Teklif verildi, Kazanıldı, Kaybedildi. Teklif, talebin içinde hazırlanır. |
| Müşteriler | Telefonla aranabilen B2B müşterileri. Yetkili kişi, adres, kanal, özel fiyat ve açık bakiye. E-ticaret alıcıları burada değil, siparişin içinde durur. |

- B2B siparişi hazırlık başlayana kadar düzenlenebilir. Shopify ve pazaryeri siparişi asıl kanalda değiştirilir, ERP'de yalnızca iç not eklenir.
- Teklifte ilk sürüm için PDF indirme ve "Gönderildi olarak işaretle" yeterlidir.
- İhracat siparişi ayrı bölüm açılmadan, para birimi ve ülkesiyle bu listede tutulur.

### Ürünler

- Liste mamulle açılır, hammadde ve ekipmana sekmelerden geçilir. Sütunlar: ad, SKU, ambalaj, satış fiyatı ve stok. Stok sütunu Aşama 2'de açılır (Öneri).
- Yeni ürün üç adımlı pencerede eklenir: tür ve kod, ad ve ambalaj, stok ve fiyat. Kodu, seçimlere göre sistem üretir.
- "Fiyatlar" görünümünde perakende, pazaryeri, toptan ve avro fiyatları yan yana durur. Her sütunda KDV'nin dahil olup olmadığı yazar. Toplu fiyat değişikliği buradan yapılır.
- Alerjen ve saklama koşulu alanları eklenir.
- Excel ve CSV aktarımı ürün, hammadde, cari, reçete ve açılış stoğu için ortak bir pencereden yapılır: dosya, sütun eşleştirme, önizleme, uygulama.

### Depo

| Sayfa | İçerik ve işlemler |
| --- | --- |
| Stok | Göstergeler filtre olarak çalışır: Kritik, SKT yaklaşan, Karantinada, Toplam değer. Lotlar ayrı görünümdür. "Stoğu düzelt", "Taşı", hurda ve etiket buradan açılır. |
| Mal Kabul | Sipariş seçilir, gelen miktar, lot ve SKT girilir, sorun varsa işaretlenir. Maliyet gösterilmez. İrsaliye fotoğrafı eklenebilir. |
| Çıkış Fişleri | Hazırlanıyor, Kargoda, Teslim edildi. Kanal, ürün özeti, kargo firması ve takip numarası görünür. Takip numarası önce elle girilir. |
| Sayım | Genel sayım. Sistemdeki miktar sayan kişiye gösterilmez, fark inceleme adımında çıkar. |

- Sistem önce SKT'si en yakın lotu önerir. Neden belirtilerek başka lot seçilebilir.
- Lot takipli hammaddede lot ve SKT istenir, etikette yoksa nedeni seçilir.
- Siparişsiz gelen mal ve siparişten fazla miktar yönetici onayına düşer.
- Barkod, telefon kamerasıyla her sayfadan okutulabilir.

### Üretim

| Sayfa | İçerik ve işlemler |
| --- | --- |
| Üretim (özet) | Hatların durumu ve bugünkü işler |
| Üretim Planı | Liste ve takvim görünümü. Durumlar: Planlandı, Üretimde, Bitti. İş emri pencerede veya siparişteki "Üretime al" ile açılır. |
| Reçeteler | Deneme, Onayda ve Üretimde sürümleri. Bileşenler reçetenin kendi sayfasında girilir. |
| Kalite Kontrol | Şablon ürüne veya türüne göre kendiliğinden seçilir. Zorunlu sonuçlar girilmeden lot serbest bırakılamaz. |
| Lot İzleme | Lotun geldiği ve gittiği yerler. Geri çağırma buradan, yönetici onayıyla başlatılır. |
| Makineler | Bakım planı, bakım işleri ve arıza geçmişi makinenin detayında toplanır. |

**Operatör ekranı** menüden ayrı bir arayüzdür. Hat seçilir, iş başlatılır, malzeme okutulur, fire girilir, iş bitirilir. Mal kabul, çıkış fişi, sayım ve "Sorun bildir" de buradan açılır.

- Sistem kullanılacak lotu önerir, operatör onaylar veya değiştirir.
- Malzeme yetmiyorsa iş bitirilmeden önce eksik gösterilir ve onay istenir.

### Satın Alma

> İhtiyaç → sipariş → onay → tedarikçiye iletim → mal kabul → fatura

| Sayfa | İçerik ve işlemler |
| --- | --- |
| Siparişlerimiz | Onay bekleyen, Yolda, Geciken, Tamamlanan. Ürün özeti listede görünür. |
| Sipariş Önerileri | Eldeki stok, yoldaki sipariş, tüketim ve tedarik süresine göre öneri. Seçilen satırlardan sipariş taslağı oluşturulur. |
| Tedarikçiler | Sağladığı ürünler, tedarik süresi, açık sipariş. Fiyat geçmişi, kalite ve zamanında teslim detayda. |

- Her sipariş onaydan geçer. Otomatik sipariş ilk sürümde kapalıdır.
- Sipariş metni kopyalanır veya PDF olarak indirilir, ardından "Gönderdim" olarak işaretlenir.

### Finans

Özet sayfası dört soruyu yanıtlar: bankada ne kadar var, 30 günde ne ödenecek, kimden alacak var, nakit ne zaman sıkışır. Her rakamın kaynağı ve güncellendiği tarih yazar.

| Sayfa | İçerik ve işlemler |
| --- | --- |
| Banka | Hesaplar, ekstre yükleme ve hareketler. Eşleştirme sonraki aşamada eklenir. |
| Nakit Akışı | Tek grafik, varsayılan 6 veya 12 ay. "Bu ay en az ne kadar satmalıyız?" sorusunu yanıtlayan Başabaş kartı. |
| Krediler | Kredi listesi, taksitler ve ödeme planı |
| Faturalar | BizimHesap yanıtına göre tasarlanır |
| Tahsilat ve Ödemeler | Tek liste, içinde "Vadesi geçenler". Hatırlatmayı her zaman bir kişi onaylar, pazaryerleri listeye girmez. |

- Banka hesabı, kredi ve sabit gider ekrandan eklenebilir. Bugün eklenemiyor.
- Yevmiye, hesap planı, mizan, KDV ve dönemler menüden kalkar. Altyapı arka planda çalışır, yetkili kişi "Muhasebe kayıtları"ndan açar.

### Ayarlar

İlk sürümde dört grup bulunur:

- **Şirket:** Unvan, vergi bilgileri, logo. Belgeler bu bilgileri kullanır.
- **Kullanıcılar ve yetkiler:** Davet, rol, son giriş ve kişinin işlemleri.
- **Bağlantılar:** Satış kanalları, komisyonlar, BizimHesap ve e-posta. Kanal eklenebilir, silinmez, pasife alınır.
- **İşlem Geçmişi:** Tam liste. Günlük kullanımda geçmişe kişinin veya kaydın kendi sayfasından ulaşılır.

Onay kuralları Aşama 2'de eklenir. Kişisel bilgiler ve açık oturumlar kullanıcı menüsündeki "Hesabım"da durur.

## 7. Tek tanımlar

| Kavram | Tanım |
| --- | --- |
| Net ciro | Sipariş tarihine göre, KDV hariç tutardan iptal, iade, komisyon, kargo ve diğer kanal kesintileri düşülür. Ana Sayfa, Satış ve Başabaş aynı rakamı kullanır. (Öneri) |
| Kesintilerden sonra kalan | Net cironun KDV hariç satışa oranı. Ürün maliyetini içermez, "net marj" olarak adlandırılmaz. |
| Kritik ürün | Eldeki ve yoldaki miktarı, tüketime göre tedarik süresini karşılamayan ürün. Stok ve Sipariş Önerileri aynı listeyi gösterir. (Öneri) |
| Kullanılabilir stok | Karantinadaki ve SKT'si geçmiş lotlar hariç miktar |
| Numune | Ücretsiz satır değil, takibi olan ayrı bir sipariş türü |
| Çıkış fişi | Ekip içi hazırlık kaydı. "İrsaliye" adı yalnızca resmî belge için kullanılır. |

## 8. Dış bağlantılar

| Bağlantı | Karar | Bugünkü durum |
| --- | --- | --- |
| Shopify | İlk kanal bağlantısı | Yok |
| Trendyol, Hepsiburada | Shopify'dan sonra | Kod var, canlıda denenmedi |
| Amazon, Pazarama | Ardından | Yok |
| E-posta | Giriş kodu, davet ve onay bildirimi için gerekli | Örnek gönderim |
| BizimHesap | Kapsamı API yanıtına bağlı | Kod var, güncel belgelere uymuyor |
| HepsiJet | Takip numarası önce elle | Yok |
| Banka | Ekstre dosyası yüklenir | Açık bankacılık örnek veri döndürüyor |
| TCMB kuru | Dövizli işlemde kullanılan kur kayda sabitlenir | Var |
| Yapay zekâ | Şimdilik bağlanmaz | Anahtar olmadan kural tabanlı çalışıyor |

**BizimHesap.** API sipariş, fatura ve tahsilatları okutuyorsa veriler ERP'de gösterilir. Okutmuyorsa resmî fatura BizimHesap'ta kalır, ERP yalnızca faturayı gönderir. İki durumda da aynı satış iki yoldan alınmaz. Gerçek stoğun ERP'de tutulması öneriliyor, son karar yanıta bağlı.

**Yapay zekâ.** Ekranlardaki "AI" adlı düğmeler ve güven yüzdeleri kaldırılır, kural tabanlı öneriler sade adlarla kalır. Verilerin bir yapay zekâ servisinde işlenmesine şirket açısından engel yok. Asistan ileride eklendiğinde üst çubuktan açılır, yalnızca yanıt verir, kişinin yetkisini aşmaz ve rakamları ERP'nin hesaplarından alır.

## 9. Düzeltilecek sorunlar

Koddan ve yerel örnek veriden okundu. Ayrıntılar karar dökümanının belirtilen bölümünde.

| # | Sorun | Ne zaman | Bölüm |
| --- | --- | --- | --- |
| 1 | Pazaryeri fiyatına KDV iki kez ekleniyor | Kanal bağlanmadan | 18 |
| 2 | Otomatik çekilen siparişler listeye düşmüyor | Kanal bağlanmadan | 18 |
| 3 | İptal ve iadeler yansımıyor, siparişte alıcı görünmüyor | Kanal bağlanmadan | 18 |
| 4 | Trendyol siparişlerinin yalnızca ilk sayfası isteniyor | Kanal bağlanmadan | 18 |
| 5 | Nakit akışı gerçek banka bakiyesinden başlamıyor | Aşama 1 | 19 |
| 6 | Net ciro ekranlar arasında farklı | Aşama 1 | 19 |
| 7 | Satış rolü finans ekranlarını görebiliyor | Aşama 1 | 19 |
| 8 | Toplu "e-Fatura gönder" ikinci fatura oluşturabilir | Aşama 1'de kapatılır | 19 |
| 9 | KDV dönemi her ay otomatik kapanıyor | Aşama 1'de durdurulur | 19 |
| 10 | Önemli işlemlerin kaydı işlemle birlikte yazılmıyor, eski değer eksik kalabiliyor | Aşama 1 | 20 |
| 11 | Onaylarda "A" tuşu soru sormadan onaylıyor, bekleyen sayısı ekranlar arasında farklı | Onaylar açılmadan | 21 |
| 12 | Onay bekleyen kişiye çoğu türde bildirim gitmiyor | Onaylar açılmadan | 21 |
| 13 | SKT'si geçmiş ürün kullanılabilir görünüyor, biten ürün listeden kayboluyor | Aşama 2 | 16 |
| 14 | Sayım sırasındaki hareketler farkı bozuyor | Aşama 2 | 16 |
| 15 | Siparişsiz mal kabul, onay sürecini atlıyor | Aşama 2 | 15 |
| 16 | Malzeme eksikken iş emri uyarısız bitiyor | Aşama 2 | 17 |
| 17 | Kalite sonucu girilmeden lot serbest bırakılabiliyor | Aşama 2 | 17 |
| 18 | Her arıza bildirimi makineyi durmuş gösteriyor | Aşama 2 | 17 |
| 19 | Otomatik siparişte tutar sınırı yok sayılabiliyor | Otomatik sipariş açılmadan | 15 |

## 10. Uygulamadan önce onay gerektirenler

Bu kararlar mevcut veri kurallarını veya veri tabanını etkiliyor. Kod değişmeden önce teknik yaklaşımı ayrıca onaylanır.

### Değişmez kurallar

[INVARIANTS.md](../INVARIANTS.md) içindeki kurallar uygulamayı durdurmaz. Geliştirici `pnpm db:check` çalıştırdığında veriyi denetler ve tutarsızlığı raporlar. Beş kararımız bu kurallara dokunuyor. Çözümler 24 Aralık 2026'da karara bağlandı, SQL ve kod ilgili alt spec uygulanırken değişecek:

| Karar | Kural | Değerlendirme | Çözüm |
| --- | --- | --- | --- |
| Aşama 1'de çıkış fişi stoktan düşmez ve lot istemez | I6, lotlu ürün lotsuz çıkamaz | **Gerçek ödün.** Kural gıda güvenliği için doğru, `AGENTS.md` de lotu zorunlu tutuyor. | Kural kalır. Aşama 1 fişleri "stoktan düşmez" olarak işaretlenir ve yalnızca onlar istisna olur. Aşama 2'de istisna kapanır. |
| Mal kabul fatura oluşturmaz | I23, her kabulün alış faturası olmalı | Kural, alış faturası henüz yazılmamışken bu eksikliği göstermek için eklendi. Otomatik fatura da kuralı geçmek için kondu. | Kural kaldırılır, yerine uzun süredir faturası gelmeyen kabuller listelenir. Tutarı I25 zaten denetliyor. |
| İhracat siparişi sevkiyat kaydı olmadan tutulur | I36, her ihracat siparişinin sevkiyat kaydı olmalı | Aynı durum. İhracat bölümü yazılmamışken eklendi. | Bu şart, İhracat bölümü açılana kadar kapatılır. Kuralın bağlantı denetimleri kalır. |
| Siparişsiz mal kabul onaya düşer | I24, her kabulün siparişi olmalı | Çelişki yok, kural taslak kabulleri kapsamıyor. Bugünkü kendiliğinden onay da kuralı geçmek için eklendi. | Kural kalır. Kabul, onaya kadar taslakta bekler. Sipariş kaydı ve stok girişi onayla oluşur. |
| Siparişten fazla mal, onayla kabul edilir | I19, kabul edilen miktar siparişi aşamaz | Çelişki yok. Kural doğru, ancak mal kabulde bunu engelleyen bir kontrol bugün yok. | Kural kalır. Fazla miktar, onayla siparişe ek satır olarak yazılır, ilk miktar korunur. |

**Lot ödününün sınırı.** Aşama 1'de ERP lot izlemez. Lot bugün nerede kaydediliyorsa orada kaydedilmeye devam etmeli ve bu aşama uzatılmamalı.

### Geliştirme dökümanları

Dökümanlar çeliştiğinde öncelik sırası: `AGENTS.md`, bu spec ve alt spec'ler, `INVARIANTS.md`, ardından diğerleri.

| Döküman | Ne işe yarıyor | Durumu |
| --- | --- | --- |
| `AGENTS.md`, `CLAUDE.md` | Çalışma kuralları | Geçerli. Öncelik sırası ve Aşama 1 lot istisnası eklendi. |
| `docs/INVARIANTS.md` | Muhasebe, stok ve lot denetimleri | Geçerli. 67 kurallık kısa listeye indirildi, yukarıdaki kararlar işlendi. |
| `docs/ARCHITECTURE.md` | Teknik yapı, stok ve muhasebe yazma kuralları | Geçerli. Veri tabanı değişikliği yasak değil, onaya bağlı. |
| `docs/modules/` | Mevcut ekranların ilk tarifleri | Bugünkü davranışın kaydı. Ekran ve menüde bu spec geçerli. |
| `docs/ASSUMPTIONS.md` | Teyit bekleyen varsayımlar | Giriş ve yapay zekâ kararları işlendi. Vergi, vade ve raf ömrü teyit edilmeli. |
| `docs/FOLLOW-UPS.md` | Bilinen eksikler | Geçerli, alt spec'lerde bakılır |
| `docs/DEPLOY-*.md`, `docs/TEST-ACCOUNTS.md` | Kurulum ve demo hesapları | Yalnızca deneme ortamı için |

Eski durum raporları, tasarım puan kartı, başka projeye ait şablon ve kurgusal hat ile reçete aktarım notları kaldırıldı. Git geçmişinde duruyorlar.

### Veri tabanı

Şu ihtiyaçlar yeni alan veya tablo gerektirebilir: davet ve giriş kodu, numune türü, alerjen ve saklama koşulu, farklı lot kullanma nedeni, "Üretim durdu mu?" bilgisi, onay kuralları. Her biri ilgili alt spec'te mevcut verinin nasıl taşınacağıyla birlikte yazılır.

## 11. Varsayımlar

Aşağıdakiler soru olarak beklemiyor. Yanlış olan varsa düzeltilmesi yeterli.

1. Bugün düzenli ihracat yok, İhracat bölümü gizli kalır.
2. Migros ve doğrudan hammadde satışı gibi kullanılmayan hazır kanallar pasife alınır.
3. Perakende ve pazaryeri fiyatları ayrı sütunlarda tutulur, başlangıçta aynı olabilir.
4. Üretim yetkilileri kendi hesabıyla, hat çalışanları ortak tablette PIN ile girer.
5. Google hesabı olmayan kişi 6 haneli kodu kullanır, bu yüzden Google Workspace şart değildir.
6. İkinci yönetici, davet ekranı hazır olduğunda belirlenir.
7. Ürün kodu yapısı şirkette kullanılıyor kabul edilir.
8. Depo tek yerdir: Ana Depo.

## 12. Yanıt bekleyen sorular

Önceki 38 soru 11'e indirildi. Tasarım kararı olanlar, tekrarlar ve yukarıda varsayıma dönüşenler çıkarıldı.

### Aşama 1'i etkileyenler

| # | Kime | Soru | Neden gerekli |
| --- | --- | --- | --- |
| 1 | BizimHesap | API ile sipariş, fatura, cari ve tahsilatları okuyabiliyor muyuz? Stok düzeltme veya üretim girişi yapılabiliyor mu? Belgelerde olmayan ya da ücretli bir seçenek var mı? | Finans sayfaları ve stoğun nerede tutulacağı |
| 2 | Faturayı kesen kişi | Shopify ve pazaryeri siparişlerinin faturasını bugün hangi sistem kesiyor? | İkinci fatura oluşmaması |
| 3 | Üretim ekibi | B2B ve e-ticaret siparişleri size nasıl ulaşıyor, kim paketliyor, kargo etiketi nereden çıkıyor? | Çıkış Fişleri ve B2B spec'i |
| 4 | CEO | Banka hareketleri, tahsilatlar ve tedarikçi faturaları bugün nerede, kim tarafından takip ediliyor? | Finans'ın ilk verisi |
| 5 | Mali müşavir | B2B ve numune gönderimlerinde resmî sevk irsaliyesi gerekiyor mu? | Çıkış fişinin yeterli olup olmadığı |

### Aşama 2'yi etkileyenler

| # | Kime | Soru | Neden gerekli |
| --- | --- | --- | --- |
| 6 | Üretim ekibi | Ne üretileceğine kim karar veriyor? Üretilen miktar, kullanılan hammadde ve fire nereye yazılıyor? | Üretim Planı ve operatör ekranı |
| 7 | Üretim ekibi | Ürünlere lot numarası veriliyor mu? Gelen hammaddenin üzerinde lot ve SKT bulunuyor mu? | Lot kaydı ve mal kabul |
| 8 | Üretim ekibi | Kaliteyi kim, nasıl kontrol ediyor? Ürün satışa çıkmadan önce de kontrol ediliyor mu? | Kalite Kontrol |
| 9 | Üretim ekibi | [Üç hat bilgisi](erp-claude-inceleme-kararlari.md) (8. bölüm) doğru mu, Buca deposu kullanılıyor mu, başka marka için üretim yapılıyor mu? Fabrikada tablet, etiket yazıcısı ve internet var mı? | Hat, depo ve cihaz kurulumu |
| 10 | Üretim ekibi | Hammadde siparişini kim, hangi yolla veriyor? Mal geldiğinde kim teslim alıyor? | Satın Alma yetkisi ve Mal Kabul |
| 11 | CEO | Satın alma, sayım farkı ve hurdada kim, hangi tutara kadar onay verebilir? | Onay kuralları |

Sorular B2B spec'ine başlamayı engellemiyor. En çok 3. soru işe yarar.

## 13. Alt spec'ler

Her biri kendi akışını, ekranlarını, veri ihtiyacını ve kabul ölçütlerini tanımlar. Sıra önerilir:

1. **B2B ve numune:** Talep, numune, teklif, sipariş ve çıkış fişi
2. **Menü, Ana Sayfa ve ortak ekran kuralları**
3. **Giriş, davet ve yetkiler**
4. **Kanal siparişleri:** Shopify ile başlar
5. **Finans özeti ve nakit akışı**
6. **Üretim, lot ve stok**
7. **Satın alma, mal kabul ve onaylar**
