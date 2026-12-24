# Plantero ERP — Mevcut uygulama incelemesi

23 Aralık 2026 · ERP yol haritası, ikinci adım  
Kaynak · [[ERP İNCELEMELERİ (sırasıyla)|Dört sesli notun ham dökümü]]

## Genel değerlendirmem

Mevcut ERP’yi gezerken, Plantero’nun her şey yolunda giderse ancak 10–20 yıl sonra kullanacağı bir sistemle karşı karşıya olduğumu hissettim. Henüz karşılaşmadığımız durumlar bile tek tek düşünülmüş gibi görünüyor. Uygulama özelliklerle dolu ama bütününe baktığımda bana bir üniversite bilgisayar mühendisliği projesi izlenimi veriyor.

**Benim için ilk ölçüt, bugün Plantero’da bu işi yapan kişinin neye ihtiyaç duyduğu.** Bir sayfadaki beş özellikten yalnızca birini kullanacaksak ve başka bir sayfayı hiç açmayacaksak, bu kapsamın bize ne faydası var? Fabrikada çalışan birinin uygulamaya kolayca alışabilmesini ve işini kafa karışıklığı yaşamadan yapabilmesini istiyorum.

Sayfa sayısı ilk bakışta bana çok fazla geldi. Yine de tek başına sayıya bakarak karar veremem. Belki mevcut sayı bile yerindedir. Birbiriyle ilişkili işleri birlikte düşünmek istiyorum ama her şeyi aynı sayfaya sıkıştırmak da istemiyorum. Mimariyi, arka uçtaki bağlantıları ve API bağlantılarını sağlam kurarsak ihtiyaç duyduğumuz özellikleri zamanla ekleyebiliriz.

> [!important] Bu notları nasıl okumalı?
> Aşağıdaki öneriler, mevcut uygulamayı gezerken aklıma gelen fikirler. Bugünkü sayfaları koruyup üzerlerinde tek tek bu değişiklikleri yapacağımız anlamına gelmiyor. Gerekirse her akışı sıfırdan düşünelim. ERP’lere alışık olmadığım için bazı ayrımlar bana yabancı gelmiş olabilir. Karşılaştırmak için yaygın kullanılan bir ERP örneğini de bizzat incelemek istiyorum.

## Uygulama genelinde yaşadıklarım

### Hız ve okunabilirlik

İnceleme yapabilmek için önce Apple temasını kapattım. Yerel ortamda menülerin üzerine geldiğimde efektler, açılır menüler ve kaydırma sorunsuz çalışıyordu. Sayfa değiştirirken ise ciddi biçimde bekledim. Bildirimler’den Onay Merkezi’ne geçiş gecikti. Sevkiyat’ın açılması yaklaşık beş saniye sürdü. Depo ve üretim planlamasında zaman zaman incelemeye devam etmekte zorlandım. Gecikmenin arka uçtan mı, veritabanından mı, yerel ortamın kaynak kullanımından mı kaynaklandığını anlayamadım.
(önemli ek: Bu durum dev mod olması sebebiyle her safayda uygulamanın derlenmesinden kaynaklanıyormuş)

Çoğu ekranda bir veritabanına ya da işlem günlüğüne bakıyormuşum gibi hissettim. Yazılar, grafikler ve etkileşimli öğeler çok küçük. Bazı sayfalar da gereksiz dar. Az kayıt olduğunda bile ekran kalabalık görünüyor.

Sayfa başlığı, altındaki kısa açıklama ve ardından gelen tablo ya da açılır listenin düzeni ekranlar arasında tutarlı olmalı. Ürünler, Cariler ve Reçeteler’den Depolar’a geçtiğimde liste biçimi birden değişti. Bunun nedenini anlayamadım.

### Listeler, pencereler ve geri dönüş

- **Listeler ve tablolar.** Mevcut uygulamada ne kullanıldığını inceleyelim. React tarafında yaygın biçimde tercih edilen hazır bir paket varsa değerlendirebiliriz. Henüz yoksa yükleme sırasında içeriğin iskeleti gösterilsin ve veriler ihtiyaç oldukça yüklensin.
- **Yeni kayıt ve ek işlemler.** Oluşturma ve silme gibi işlemleri bulunduğum ekranın üzerinde açılan bir pencerede yapmak istiyorum. Böylece işlemin listedeki sonucunu da görebiliyorum. Stok detayında yandan açılan paneli kullanışlı buldum. Yine de benzer işlemlerde tutarlılık için açılır pencereyi tercih ederim.
- **Uzun formlar.** İçerik tek pencereye sığmıyorsa formu örneğin üç adıma bölebiliriz. Bir bölümü doldurup diğerine geçer, son adımda kaydı oluşturur ve listeye dönerim.
- **Sayfalar arası geçiş.** Bazen ayrı bir detay sayfasına gitmek gerekiyor. Bu durumda arayüzde görünür bir geri düğmesi olmalı. Döndüğümde listede kaldığım yeri ve açtığım kaydı yeniden bulmak zorunda kalmamalıyım.

### Sol menü ve bölüm ana sayfaları

Sol menünün içeriğini ve sıralamasını baştan ele alabiliriz. **Satış en üst sıralarda olmalı.** Benim için en önemli kanal burası. Üretim ve Depo ardından geliyor.

Şu anda üst başlıklara tıkladığımda yalnızca alt menüler açılıp kapanıyor. Acaba her başlığın kendi ana sayfası olsa nasıl olur? Örneğin Satın Alma’ya girdiğimde verdiğimiz siparişleri doğrudan görebilirim. Alt menüdeki diğer içeriklere de tıklanabilir kutular, sayısal değerler, metinler veya grafikler üzerinden ulaşabilirim. Özellikle Finans’ı gezerken bu fikir bana daha anlamlı geldi. Diğer ERP’lerde nasıl çözüldüğünü görmek isterim.

## Ana sayfa, onaylar ve bildirimler

### Kokpit

“Kokpit” adı bana yapay geliyor. Uygulamayı açtığımda gördüğüm ilk ekranın bugünkü hali de küçük metinlerle dolu bir Google Cloud konsolunu andırıyor. Banka, günlük kanal satışları, üretim hatları, başabaş noktasına uzaklık, kritik stok ve onay kuyruğu bir arada. “Bugün” bölümü ise aşağıda kalıyor. Bu sıralamanın hangi önceliği izlediğini anlayamadım.

**Plantero’da işime başlarken burada neyi görmem bana gerçekten yardımcı olur?** Cevabı tek bir gösterge de olabilir, on gösterge de. Mevcut içerikten işe yarayanları koruyabiliriz veya tümünü değiştirebiliriz. Hazır panoları ve GitHub’daki örnekleri inceleyip Plantero’nun ihtiyaçlarına uyarlayabiliriz.

### Onay Merkezi

Yönetici hesabıyla baktığımda buranın işlevini ilk anda anlayamadım. Sonradan kişinin rolüne ve yetkilerine göre onaylayacağı işleri gördüğünü anladım. Böyle bir işlevin gerekli olduğunu düşünüyorum. “Tümü”, “Reçete Devri” ve “Mutabakat Önerisi” gibi türlere göre ayrım da mantıklı. Merkezin yeri ve sunumu konusunda ise emin değilim. Kısa bir liste bile işlem günlüğü gibi görünüyor.

Dördüncü kaydın detayına girdim. Geri döndüğümde liste başa dönmüş, açtığım kayıt kapanmıştı. Uzun bir kuyrukta aynı kaydı tekrar nasıl bulacağım? Masaüstünde detayı listenin üzerinde açmak için yeterli alan var. Ayrı sayfaya geçiş seçeneği de sunulursa dönüşte listenin durumu korunmalı.

### Bildirimler

İnceleme sırasında liste boştu. Dolu halini de görmek isterim. Bildirim içeriklerinin kısa olduğunu öğrendikten sonra bunlar için ayrı bir sayfaya gerek olmadığı kanaatine vardım. Uygulama içi bildirimleri kullanacaksak Bildirimler’e tıklayınca açılan küçük bir panel yeterli.

## Ana Veri

### Ürünler, Cariler ve Reçeteler

Ürünlerimizi görebileceğimiz bir yere ihtiyacımız var. Arama ve türe göre filtreleme anlamlı. Ürün adı, barkod, kategori, ambalaj, SKU, durum, stok ve satış fiyatı gibi alanların hangileri ilk açılışta görünmeli? Hangileri sonradan eklenebilmeli? Mevcut sütunlar ihtiyacı karşılıyorsa koruyabiliriz.

Yeni kayıt formlarındaki alanları tek tek değerlendirmedim. Üçünde de hangi bilgilerin eksik veya fazla olduğunu ve yapmamız gereken bir işlemin atlanıp atlanmadığını inceleyelim. Örneğin bir ürünü başka bir kayıtla ilişkilendirmeye ya da ürüne etiket eklemeye ihtiyaç duyuyor muyuz?

| İşlem | Deneyimim |
| --- | --- |
| Yeni Ürün | Ayrı sayfaya gittim. Formu ürün listesinin üzerinde açmayı tercih ederim. |
| Yeni Cari | Pencerenin liste üzerinde açılması tam istediğim davranış. Sağ üstteki kapatma düğmesiyle “Vazgeç” aynı işi yapıyorsa biri yeterli. |
| Yeni Reçete | Pencerede açılması iyi, ancak içerik pencereye sığmamış. |

### İçe aktarım

Ürünleri toplu olarak içeri alabilmeyi beğendim. Mevcut akış yalnızca ürünler için ve ekranda Excel’den söz ediliyor. Excel’in yanında CSV’yi ve özellikle Google Sheets’i desteklemek çok daha kullanışlı olur. Belki doğrudan tablo bağlantısını verebiliriz.

İçe aktarım için Ana Veri altında ayrı bir sayfaya gerek görmüyorum. Başka tablolara da bu özellik geldiğinde her biri için sayfa açmak ya da ortak sayfayı sürekli büyütmek yerine işlemi ilgili listenin kendi penceresinde yapabiliriz.

### Depolar ve Kod Yapısı

“Lokasyon etiketi”, “Yeni lokasyon” ve “Kök lokasyon” ifadelerinden ne yapmam gerektiğini ilk bakışta anlayamadım. Sonradan amacın ürünün depoda tam olarak nerede bulunduğunu göstermek olduğunu anladım. Örneğin bir ürünün hangi depoda, hangi dolabın hangi rafında olduğunu bulabilmeliyiz.

Bu işi başka işletmeler, özellikle büyük depolar nasıl çözüyor? GitHub’da yaygın kullanılan örnekleri incelemek isterim. Burada asıl merak ettiğim, konumların nasıl tanımlandığı ve ürünün nasıl bulunduğu.

Kod Yapısı’ndaki mamul, yarı mamul ve hammadde gibi kayıt türlerini ayıran kodlama Plantero için önemli olabilir. Kodların nasıl adlandırıldığını ayrıntılı değerlendirmedim.

## Depo

### Stok ile Ürünler arasındaki ayrım

İlk izlenimim, Stok’un Ürünler listesinin bir başka sürümü olduğu yönündeydi. Ürünün stoğu bittiyse bunu doğrudan ürünün yanında göremez miyim? Sonra Stok’ta ambalaj ve etiket gibi malzemelerin de yer aldığını fark ettim. Bu ayrımı gördükten sonra iki sayfayı birleştirme konusunda emin olamadım. Stoktan sorumlu kişinin işini hangi düzenin kolaylaştıracağını anlamak gerekiyor.

Stok’un üst kısmındaki büyük değerler, uygulamada görsel olarak beğendiğim ilk örneklerden biri. Yine de altı gösterge yan yana gelince birini okurken diğerlerini kaçırıyorum. Kritik stokları gösteren anahtarın yanında, özetlerin kendisi de filtre olarak kullanılabilir.

**Örneğin “Karantinada 55.000 TL”ye tıkladığımda** listede yalnızca karantinadaki kayıtları görmek isterim. Seçtiğim gösterge öne çıkabilir, diğerleri daha silik görünebilir. Bu fikir başka sayfalarda da işe yarayabilir.

### Mal Kabul

Tedarikçiyi ve tutarı gördüm ama hangi maldan ne kadar aldığımızı bulamadım. Bir kabul kaydı tam olarak neyi temsil ediyor? Örneğin gelen bir kamyonu mu kaydediyoruz? Kayda tıkladığımda bir şey açılmadığı için bunu netleştiremedim. Form da ayrıntılı değerlendirmekte zorlanacağım kadar karışıktı.

Yeni kabul girerken önceden çalıştığımız tedarikçilerin bilgileri öneri olarak çıkabilir veya otomatik doldurulabilir. Formda barkod okutma alanı var. Fabrikada mal kabul sırasında fiziksel barkod kullanılıyorsa barkod görseli yüklemek de bir seçenek olabilir.

### Sevkiyat ve Transfer

Yeni irsaliyenin pencere içinde açılmasını ve sevkiyatın hangi aşamada olduğunu adım adım görebilmeyi beğendim. ERP genelinde görmek istediğim görsel anlatıma iyi bir örnek. Taslak ve rezerve gibi durumların Plantero’ya uygunluğunu ayrıca değerlendirelim.

“Transfer” ve “Sevkiyat” adları birbirine çok yakın geliyor. Transfer’i fabrikalar arasındaki ürün hareketi olarak anladım. Hammadde için kilogramla giriş yapılabildiğini gördüm. Oluşturduğum transfer taslak olarak kaldı ve Onay Merkezi’nde görünmedi. Bu aşamada orada görünmesi gerekip gerekmediğinden emin değilim.

### Sayım, lotlar, SKT, tarama ve etiket

- **Sayım ve SKT Takibi.** Raftaki miktarla sistemdeki miktarı karşılaştırıp farkı düzeltme işlemi Stok içinde yapılabilir mi? Son kullanma tarihi takibi de Stok veya Sayım ile birlikte ele alınabilir mi? Bunların ayrı sayfalarda kalmasının avantajını merak ediyorum.
- **Lotlar ve etiket.** Lotun hareketlerini, kalite kontrolünü ve izlenebilirliğini görebildim. Serbest bırakma, reddetme ve QR kodlu etiket yazdırma işlemleri de burada. Etiket için ayrıca bir menüye neden ihtiyaç var? Yazdırma önizlemesi kesinlikle aynı ekranda bir pencerede açılmalı.
- **Tarama.** Barkodla ürünün depodaki durumuna, lota veya lokasyona ulaşabilmeyi faydalı buldum. Bu aracın yalnızca Depo’da ve menünün en sonunda olması doğru mu?

## Üretim

### İş Emirleri, Hatlar ve Planlama

İş emirlerinde hattı ve işin durumunu görebildim. Hat filtresiyle ilgili bir itirazım yok. Yeni iş emrini de liste üzerinde açılan bir pencerede oluşturmak isterim.

Üretim hatlarındaki grafikler çok küçük. Bunları daha rahat okuyabilmek ve ihtiyaca göre son yedi gün, bir ay ya da bir yıl gibi aralıkları görebilmek isterim. Bir hattı seçtiğimde görünüm filtrelendi ama önceki görünüme nasıl döneceğimi bulamadım. Burada bir geri oku aradım.

“Bu hatta iş emri planla” üzerinden açılan planlamada öğeleri sürükleyebilmek hoşuma gitti. Bu ekran, hayalimdeki görsel anlatıma kısmen yaklaşıyor. Yine de geniş bir alan boş kalırken etkileşim kurduğum öğeler çok küçük. İş emrini ekledikten sonra uygulama o kadar yavaşladı ki sonucunu rahatça takip edemedim.

### Operatör terminali

**Fabrikada tablette kullanılacak bu alanı ERP’ye bağlı, kendi başına bir arayüz olarak düşünüyorum.** Benim için incelemenin en önemli ekranlarından biri. Burada büyük, kolay dokunulabilir düğmeler beklerken yine küçücük öğelerle karşılaştım.

Terminalde kullanıcı bilgisi, tarih, saat, ana sayfaya dönüş ve çıkış seçenekleri var. Asıl çalışma alanında hatları gördüm. Bir hattı açınca fire girebildim ve “Barkod okutun” yönlendirmesiyle karşılaştım. Tablette zaten kamera var. Barkodu doğrudan cihazın kamerasıyla, açılan bir pencere içinden okutabilmeliyim.

Operatörün terminalde yalnızca hatlara erişmesi mi gerekiyor? Fabrikada bu cihaz üzerinden yapması gereken başka işler varsa terminali o ihtiyaçlara göre genişletebiliriz.

**ERP genelinde tablet modu.** İncelemede en çok beğendiğim şey, operatör terminalinin daha etkileşimli olması ve diğer ekranlardaki yoğun tablo ve işlem günlüğü görünümünden uzaklaşmasıydı. Bu yaklaşımın hem üretimde hem de ofiste ERP’yi kullanmayı kolaylaştırabileceğini düşünüyorum. Benzer örnekleri inceleyerek ana arayüzün yanında, ERP’nin tüm işlevlerini tablette rahatça kullanabileceğimiz isteğe bağlı bir mod düşünebiliriz.

## Satış ve CRM

### Siparişler ve Teklifler

Sipariş listesinin sunumu iyileştirilebilir. Siparişten irsaliyeye tıkladığımda kendimi Sevkiyat detayında buldum. Ya irsaliyeyi siparişin üzerinde bir pencerede görmeliyim ya da arayüzden doğrudan geldiğim siparişe dönebilmeliyim. Teklif ile sipariş arasında gezerken de baktığım teklifi kaybettim.

“Teklifler” başlığından, bize ulaşan işletmelere yönelik toptan satış sürecinin burada yürütüldüğünü anlayamadım. Başlığın bu işi daha açık anlatmasını isterim. Kanal olarak kendi sitemiz görünüyorsa adına tıklayarak siteye gidebilmek de kullanışlı olur.

### Fırsatlar ve Kanallar

Fırsatlar’ın neden bu tablo biçiminde sunulduğunu ve şu an ayrı bir sayfaya ihtiyacımız olup olmadığını anlayamadım. Gri yan panel yerine açılır pencereyi tercih ederim. Not, toplantı, e-posta ve arama seçeneklerinin birer aktivite kaydı eklediğini ancak deneyince anladım. Cariyle ilişkili bir fırsatı teklife dönüştürebildim ama süreci takip etmekte zorlandım.

Kanallar’da Trendyol ve Hepsiburada gibi satış kanallarını gördüm. Yeni kanal ekleme veya mevcut kanalı silme seçeneği bulamadım. Yarın başka bir yerde satışa başladığımızda o kanalı sisteme nasıl ekleyeceğiz?

### Fiyat Listeleri

Ürünler’de fiyat zaten göründüğü için bu sayfanın amacını ilk başta anlayamadım. Toptan ve müşteriye özel fiyatları görünce ayrım netleşti. Yine de sayfa çok boş görünüyor. Perakende, pazar yeri, toptan satış ve avro cinsinden yurt dışı satış fiyatlarını doğrudan Ürünler’de görebilir miyiz? Fiyat listesinin yan panelde açılmasını yadırgadım. Yeni özel fiyatın pencerede açılması ise iyi.

## Net ciro, analitik ve yapay zekâ

**Net Ciro için tek başına bir sayfa açılmasına gerek görmüyorum.** Bugün, son yedi gün, son 30 gün, bu ay ve özel tarih aralığı gibi seçenekleri olan bu grafiği, görmesi gereken kişi kendi ana sayfasında öncelikli olarak görebilir.

Öte yandan tüm istatistikleri ana sayfaya da toplayamayız. Bir yöneticinin satış kanallarıyla birlikte üretimi de izlemesi gerekebilir. Ayrıntılı inceleme için tabloları, grafikleri ve dağılımları bir araya getiren ortak bir Analitik sayfası olabilir.

ERP’ye entegre bir yapay zekâ asistanı istiyorum. Özellikle Finans’ta karşıma çıkan ayrı ayrı yapay zekâ düğmelerinin uygulamaya ekleniş biçimini beğenmedim. Asistanın nasıl çalışabileceğine dair iki fikrim var.

- Asistan ERP genelindeki verilerle çalışabilir. Shopify’daki gibi, hangi sayfada olduğumu kendiliğinden anlayan ve sağ alttan her zaman ulaşabildiğim bir yardımcı da olabilir.
- Ayrı bir Analitik sayfası olursa en üstte asistana soru sorabileceğim geniş bir alan yer alabilir. Altında grafikler ve tablolar başlar. Örneğin “Bu ay ne kadar satış yaptık?” diye sorduğumda bana kısa bir özet, belki Markdown veya HTML ile hazırlanmış bir grafik sunabilir.

## Satın Alma

Satış’ta da Satın Alma’da da “Siparişler” var. Birinde müşteriden gelen, diğerinde bizim verdiğimiz siparişleri görüyorum. “Gelen Siparişler” ve “Siparişlerimiz” gibi adlar bu ayrımı daha anlaşılır kılabilir. Bir diğer seçenek, verdiğimiz siparişleri doğrudan Satın Alma ana sayfasında göstermek.

**Onay Kuyruğu** çok silik, içerik neredeyse okunmuyor. Denediğim kayıtlar onaylayınca veya reddedince listeden çıktı. Yalnızca satın almaya ait bu kuyruğu neden ayrı bir sayfada görüyorum? Satın Alma içinde, siparişlerle birlikte erişilebilir mi?

Kritik Stok’taki “Motoru Çalıştır” düğmesinin ne yapacağını anlayamadım. Tedarikçiler’de “Beyaz liste” ifadesi dikkatimi çekti. “Zamanında” bilgisinin neyi anlattığı da açık gelmedi.

## Kalite

- **Kontroller ve Şablonlar.** Kontroller’den Şablonlar’a geçtim ve yeni bir kalite şablonu oluşturdum. Şablon aktif görünüyordu. Kontroller’e döndüğümde bu şablonun nerede kullanıldığını göremedim. İki ekran arasındaki ilişkiyi anlayamadım.
- **Tedarikçi Kalite Skoru.** Satın Alma’da zaten Tedarikçiler var. Bir tedarikçinin kalite skorunu neden oradan ayrı bir yerde görüyorum?
- **İzlenebilirlik.** Lot, ürün, müşteri veya tedarikçi üzerinden arama yapılabiliyor. İki yönlü izleme grafiği ve miktar dengesi sunan bu araç faydalı görünüyor. Nasıl kullanıldığını tam kavrayamadığım için adının ve menüdeki yerinin uygunluğundan emin değilim.
- **Geri Çağırma.** Lot numarası olmadığı için yeni simülasyonu deneyemedim.

## Muhasebe ve Finans

### İki bölümde karşıma çıkan aynı işler

Muhasebe, işin karmaşıklığı düşünüldüğünde çok sayfalı yapısını daha anlaşılır bulduğum bölümlerden biri. Yine de Finans’a geçtiğimde aynı işlemlere iki ayrı bölümden ulaştığım izlenimine kapıldım.

| Muhasebe | Finans | Gözlemim |
| --- | --- | --- |
| Tahsilatlar | Tahsilat/Ödeme | Muhasebe’de de yön olarak hem ödeme hem tahsilat seçilebiliyor. İki bölüm de aynı içeriğe açılıyor gibi görünüyor. |
| Mutabakat | Banka Mutabakatı | Ekranlar birbirine çok yakın görünüyor. İki ayrı girişin ne sağladığını değerlendirelim. |

### Muhasebe ekranları

Mutabakatı çalıştırıp önerileri onaylayabildim ve geçmişteki kayıtları görebildim. Banka, ekstre aktarımı, tahsilat ve fatura ekranlarını da inceledim.

Yevmiye’de manuel fiş girerken satırların otomatik toplandığını ve borç ile alacak dengesinin gösterildiğini gördüm. Aradaki farkın sunumunu değerlendirecek kadar muhasebe bilgim yok. Hesap Planı ve Mizan ise doğrudan bir hesap tablosuna bakıyormuşum hissi verdi. Muhasebe ekranlarının da görsel olarak daha okunaklı olmasını isterim.

KDV’nin ayrı bir sayfa gerektirip gerektirmediğinden emin değilim. Dönem hesaplama, kapatma ve açma işlemleriyle ilgili ayrıca bir yorumum yok.

### Nakit Akışı, başabaş noktası ve tahminler

Nakit Akışı’nda “İyimser” gibi seçeneklerle hesap yapabilmeyi beğendim. Yine de ekranın bütünü bana bir borsa ekranını hatırlatıyor. Buraya girdiğimde önce nakit açısından ne durumda olduğumuzu rahatça anlamak istiyorum. Bunun için gerekli grafikleri önde görebilirim. Aşağıdaki çok küçük yazılı, yoğun “Dönem” tablosunu ise ihtiyaç duyduğumda genişletebilir veya ayrı bir görünümde açabilirim.

“Break Even” şirket için tek başına bir sayfa gerektirecek kadar kritik mi? Öyleyse ayrı kalabilir. Aksi halde Nakit Akışı ile birlikte ele alınabilir mi? “Satış / Nakit Tahmini” altında gördüğüm “Aylık Net Nakit Akışı Tahmini” tablosunun ise neden mevcut Nakit Akışı sayfasından ayrı olduğunu anlayamadım.

### Krediler ve Tahsilat Takibi

Kredilerin kartlar halinde gösterilmesini beğendim. Banka adlarının yanında mutlaka logoları da olmalı. Tabloları, finansla her gün ilgilenmeyen birinin bile okuyabilmesini isterim. “Hangi bankadan ne kadar kredi çekersek ne olur?” sorusunu farklı tutarlarla deneyip grafiğin değişimini izleyebilsek faydalı olur mu? Bu fikrin günlük işte ne kadar karşılığı olduğundan emin değilim.

Tahsilat/Ödeme ile Tahsilat Takibi’nin neden ayrı olduğunu da merak ettim. Takip ekranında yapay zekâyla taslak hazırlama ve onaydan sonra otomatik e-posta gönderme fikrini mantıklı buldum. Denememde yedek yöntem devredeydi ve gönderim test ortamında göründü.

## İhracat

Burada da ayrı bir Sevkiyatlar sayfasıyla karşılaştım. Belgeler ve GTİP için özel bir yorumum yok.

Sterlin, avro ve dolar kurlarının canlı alınmasını, gösterilmesini ve hesaplamalarda kullanılmasını istiyorum. Bunun için ayrı bir Kurlar sayfasına gerek görmüyorum. Kura kimin ihtiyacı varsa o kişi, ilgili işlemi yaptığı sayfada kuru görebilmeli.

## Makineler, bakım ve arıza bildirimi

Makine durumlarını takip etmek için Bakım başlığına gitmek bana doğal gelmedi. Bu bilgiyi Üretim altında veya üretimle bakımı bir araya getiren “Fabrika” gibi bir başlıkta arardım.

Bakım yalnızca fabrika makinelerini kapsıyorsa planlanan bakımları ilgili makinenin üzerinden yönetebiliriz. Yeni plan oluştururken kontrol kalemleri, kontrol listesi ve bakım süresi gibi alanları gördüm. Bu işlem için yine ayrı bir sayfa açıldı. Burada da pencereyi tercih ederim.

Üretim ve Bakım altında ayrı ayrı “İş Emirleri” var. Bakım fabrika içinde yapılıyorsa aynı iş emirleri ekranında bir filtreyle veya ayrı bir tablo görünümüyle bakım işlerine geçilebilir mi? Makineler bakım için dışarı gönderiliyorsa bu önerinin uygunluğundan emin değilim.

**Arıza bildirmek için menülerde sayfa aramak istemem.** Üretimde bir sorun olduğunda üst çubuktan ya da sol menüden hemen ulaşabileceğim genel bir bildirim düğmesi olabilir. Açılan listeden sorunun neyle ilgili olduğunu seçmek zorunlu tutulabilir. Bir başka olasılık da kişinin kısa bir not yazması ve arka planda yapay zekânın bu nottan sorunun hangi alanla ilgili olduğunu belirlemesi.

OEE’nin ne anlama geldiğini ekrana baktığımda anlayamadım.

## Ar-Ge

Projeler ve Deneme Reçeteleri’ni gördüm. Ar-Ge’nin kendine ait bir alanı olabilir. Asıl emin olmadığım konu, Plantero’nun bugün bu bölüme ihtiyaç duyup duymadığı.

## Ayarlar ve denetim kaydı

Sol menüde Ayarlar’a tıkladığımda yalnızca alt başlıklar açılıyor. Sağ üstten Ayarlar’a girdiğimde ise doğrudan Kullanıcılar karşıma çıkıyor. Ayarlar’ın kendine ait bir ana sayfası olmasını beklerdim. Kullanıcı Rolleri ekranının tasarımını da beğenmedim.

Denetim Kaydı’nda gün içinde yaptığım işlemleri tarihleriyle birlikte görebildim. Bu kaydın kesinlikle gerekli olduğunu düşünüyorum. Ayarlar altında yer almasını ise anlamlı bulmadım. Kullanıcılar’dan bir kişiyi seçtiğimde onun yaptığı işlemlere de ulaşabilmek isterim.

Şirketler kendi içlerinde kullandıkları ERP ve benzeri uygulamalarda çalışanların hangi ekranlara nasıl ulaştığını anlamak için Mixpanel gibi araçlar kullanıyor mu? Böyle bir kullanım analizini ERP içinde yönetmek ne kadar zor olur?
