# Veri Bütünlüğü Kuralları

Muhasebe, stok, lot ve belge kayıtlarının tutarlılık kuralları. Her kuralın denetimi `packages/db/src/checks/` altında aynı numaralı SQL dosyasındadır (`01_*.sql` … `67_*.sql`).

- Kurallar uygulamayı çalışırken durdurmaz. `pnpm db:check` veriyi denetler ve ihlalleri raporlar. Beklenen sonuç sıfır ihlaldir.
- Kural numaraları kod ve testlerde kullanılır, değiştirilmez ve yeniden kullanılmaz.
- Formüllerin ayrıntısı ve gerekçesi SQL dosyalarının başlığındadır. Eylül 2026 denetim günlükleri git geçmişinde durur.

## Karara bağlanan değişiklikler

Kararların kaynağı [çatı spec](development/plantero-erp-spec.md), 10. bölüm. **SQL ve kod henüz değişmedi.** Değişiklik, ilgili alt spec uygulanırken yapılır. O zamana kadar `pnpm db:check` eski kuralı denetler.

| Kural | Karar | Ne zaman |
|---|---|---|
| I6 | Kural kalır. Yalnızca "stoktan düşmez" işaretli Aşama 1 çıkış fişleri istisnadır. İstisna Aşama 2'de kapanır. | Aşama 1 |
| I23 | Kural kaldırılır, mal kabul otomatik fatura oluşturmaz. Yerine uzun süredir faturası gelmeyen kabuller listelenir. Tutarı I25 denetler. | Aşama 2 |
| I36 | İhracat siparişinin sevkiyat kaydı şartı, İhracat bölümü açılana kadar kapatılır. Yetim referans denetimleri kalır. | Aşama 1 |
| I24 | Kural değişmez. Siparişsiz kabul, onaya kadar taslakta bekler. Sipariş kaydı ve stok girişi onayla oluşur. | Aşama 2 |
| I19 | Kural değişmez. Siparişten fazla gelen miktar, onayla siparişe ek satır olarak yazılır. | Aşama 2 |

## Stok ve lot

| # | Kural |
|---|---|
| I1 | Eldeki stok değeri (miktar × lot birim maliyeti), ürün tipine göre 150, 151.02, 152 ve 153 hesap bakiyelerine eşittir. VUK ve UFRS ayrı ayrı denetlenir. 151.01 (devam eden üretim) kapsam dışıdır. |
| I2 | Her stok hareketinde miktar × birim maliyet = değer. Eldeki miktar = girişler − çıkışlar (lokasyon ve lot bazında). Eldeki miktar eksiye düşmez, rezerve miktar eldekini aşmaz. |
| I3 | Değerli her stok hareketinin VUK ve UFRS fişi, her stok fişinin de stok hareketi vardır. |
| I5 | Her mamul lotu iş emrine, iş emri tüketimlerine, tüketilen her lot da mal kabule veya başka bir iş emrine bağlanır. |
| I6 | Lotlu ürünün sevkiyat satırında lot doludur. Karantinadaki veya reddedilen lot sevk edilmez. Tüketim + sevk + fire + eldeki − müşteri iadesi, lotun ilk miktarını (ve sayım fazlasını) aşmaz. |
| I16 | Karantinadaki veya reddedilen lot, müşteri veya üretim lokasyonuna hareket etmez. |
| I26 | Serbest bırakılan veya reddedilen lotun bekleyen kalite kontrolü yoktur. Kontrol kararı lot durumuyla aynıdır. |
| I27 | Lot durumu bulunduğu lokasyonla uyumludur: karantina lotu karantinada, reddedilen lot ret lokasyonunda durur. Serbest lot bu ikisinde, geri çağrılan veya SKT'si geçen lot satılabilir lokasyonda bulunmaz. |
| I39 | Değerli stok hareketinin tutarı, bağlı VUK ve UFRS fişlerinin tutarına eşittir. |
| I40 | Lot geri çağrıldıktan veya SKT'si geçtikten sonra yeni sevkiyat ya da tüketim hareketi oluşmaz. |
| I43 | Henüz sevk edilmemiş irsaliye satırı, karantinadaki, reddedilen, geri çağrılan veya SKT'si geçen lota bağlı olamaz. |
| I46 | İptal edilen veya kaybedilen siparişin açık irsaliyesi ve serbest bırakılmamış rezervasyonu kalmaz. |
| I47 | Üretimden gelen lotta girişler = tüketim + sevk + fire + sayım eksiği + iade çıkışı + eldeki. Yalnızca gerçek stok lokasyonundan yapılan fire sayılır. |
| I63 | Transfer satırının hareket sayısı durumuna uyar: taslak ve iptal 0, aynı depo içinde tamamlanan veya depolar arası yolda olan 1, depolar arası tamamlanan 2. Miktar ve birim maliyet satırla aynıdır. |
| I64 | Kaydedilen sayım satırında fark sıfırsa hareket yoktur. Fazla için bir `count_gain`, eksik için bir `count_loss` hareketi vardır ve miktarı farkın mutlak değeridir. |

## Belge zinciri, satış ve satın alma

| # | Kural |
|---|---|
| I7 | İrsaliye siparişe, satış faturası irsaliyeye veya siparişe, ödeme dağıtımı faturaya `document_links` ile bağlıdır. Elle açılanlar dışında belge zincirsiz olamaz. |
| I8 | Sipariş satırının teslim edilen miktarı, irsaliye satırlarının toplamıdır. Faturalanan miktar teslim edileni aşmaz. Satın almada teslim alınan miktar, kabul satırlarının toplamıdır. |
| I19 | Teslim edilen ve teslim alınan miktar sipariş miktarını aşmaz. Satın almada faturalanan miktar teslim alınanı aşmaz. |
| I23 | Değerli her mal kabulün bağlı bir alış faturası vardır. *Kaldırılacak, yukarıdaki karara bakın.* |
| I24 | Taslak ve iptal dışındaki her mal kabul, var olan bir satın alma siparişine bağlıdır. Kabul satırındaki sipariş satırı referansı da geçerlidir. |
| I25 | 320.999 (faturası gelmemiş alımlar) bakiyesi, faturasız değerli kabullerin toplam değerine eşittir. VUK ve UFRS ayrı ayrı denetlenir. |
| I31 | Kanal hakedişinin brüt satışı, o kanal ve dönemdeki siparişlerin toplamını aşmaz. Ödenen hakedişin banka hareketi vardır, ödeme tarihi gelecekte olamaz. |
| I32 | Ödenen hakedişin tek onaylı mutabakat kaydı ve ödemesi vardır. Ödeme tutarı ve fatura dağıtımlarının toplamı net hakedişe, bağlı faturalar mutabakat kaydına eşittir. |
| I42 | Otomatik onaylanan satın alma siparişinin toplamı, satırlarındaki ikmal kurallarının tutar sınırını aşmaz. |
| I48 | Otomatik onaylanan siparişte tedarikçi beyaz listededir. Her satır, otomatik siparişe izin verilen bir ikmal kuralına bağlıdır. |
| I50 | Satış iade faturasındaki stoklu her ürün için aynı miktarda `return_in` stok hareketi vardır. |
| I65 | Kanal siparişindeki komisyon, kargo ve net tutar, dönüştüğü satış siparişiyle aynıdır. Dönüştürülen kaydın satış siparişi doludur. |

## Muhasebe

| # | Kural |
|---|---|
| I4 | Her fişte borç = alacak ve fiş toplamları satırlarla aynıdır. Kapalı döneme kayıt yapılmaz. VUK ve UFRS fişleri birbirine bağlıdır. |
| I9 | Müşteri bakiyesi = satış faturaları − iadeler − dağıtılan tahsilatlar = 120 alt hesap bakiyesi (VUK). |
| I10 | Faturada kalan = genel toplam − ödenen − iadeyle mahsup. Geçerli iade, asıl faturanın ödenmemiş kısmını kapatır. Aynı tutar iadenin kalanından da düşer. Ödenen tutar ödeme dağıtımlarının toplamına eşittir ve fatura durumu buna uyar. |
| I12 | 391 bakiyesi satış faturalarının, 191 bakiyesi alış faturalarının KDV'sine eşittir. İadeler düşülür, dönem bazında denetlenir. |
| I13 | Dövizli faturanın TL tutarı = döviz tutarı × kur. Kur farkı, faturaya dağıtılan döviz tutarı × (tahsilat kuru − fatura kuru) olarak 646 veya 656 hesabına yazılır. |
| I17 | Son 24 saatte oluşturulan her kritik kaydın denetim kaydı vardır. |
| I18 | Tedarikçi bakiyesi = alış faturaları − dağıtılan ödemeler = 320 alt hesap bakiyesi (VUK). |
| I20 | Dövizli satış faturasının kuru, fatura tarihindeki veya öncesindeki en yakın TCMB alış kurudur. İade faturası, asıl faturanın kurunu taşır. |
| I21 | Aylık KDV zinciri kopmaz: devralınan KDV önceki ayın devredenine eşittir. Ödenecek ve devreden KDV standart mahsupla hesaplanır, 360 ve 190 bakiyeleriyle aynıdır. |
| I33 | Tahsilat, ödeme, banka hareketi ve kaydedilmiş fiş gelecek tarihli olamaz. |
| I37 | Stok veya üretimden doğan fiş muhasebeden ters kayıtla iptal edilemez, düzeltme stok tarafından yapılır. |

## Banka, kredi ve bütçe

| # | Kural |
|---|---|
| I11 | Banka hareketinin en fazla bir onaylı eşleşmesi vardır. Eşleşen hareketin ödemesi veya fişi bulunur ve tutarı tutar. Öneri ve reddedilen eşleşmeler bakiyeyi etkilemez. |
| I29 | Onaylı mutabakat kaydının ödemesi doludur ve banka hareketi "eşleşti" durumundadır. |
| I30 | Ödemenin ve banka hareketinin para birimi, banka hesabının para birimiyle aynıdır. |
| I34 | Kredi taksiti = faiz + anapara. Kalan anapara taksitler boyunca doğru azalır, anapara toplamı açılış anaparasına eşittir, son taksitte sıfırlanır. |
| I35 | Aktif kredinin 300 alt hesap bakiyesi, ödenmemiş taksitlerin anapara toplamına eşittir. VUK ve UFRS ayrı ayrı denetlenir. |
| I45 | Bütçe ve nakit akışındaki "gerçekleşen" tutarlar, muhasebe fişleriyle aynıdır. |
| I66 | MT940 ekstresinin açılış ve kapanış bakiyesi kaydedilir. Açılış + hareketler = kapanış. Banka hesabının ekstre bakiyesi, en güncel ekstrenin kapanışıdır. |

## Üretim ve bakım

| # | Kural |
|---|---|
| I14 | İş emri maliyeti = malzeme + genel gider. Tüketimlerin değeri malzeme maliyetine, kapalı iş emrinde çıktıların değeri toplam maliyete eşittir. Çıktı lotunun birim maliyeti = değer ÷ miktar. |
| I15 | 151.01 bakiyesi, açık iş emirlerinin malzeme maliyetinden çıktı ve fire değeri düşülerek bulunur. |
| I22 | İş emrindeki tüketilen miktar, fire ve verim yüzdesi, alt kayıtlardan hesaplananla aynıdır. |
| I28 | İş emrinin planlanan malzeme miktarı, reçete miktarının üretim miktarına oranlanıp fire payı eklenmiş halidir. Yan üründe fire payı yoktur. |
| I38 | Tüketim, çıktı ve fire kayıtlarının her biri bir stok hareketine bağlıdır. Miktar, değer, birim maliyet, lot, ürün ve hareket türü aynıdır. |
| I51 | Maliyeti olan ve tamamlanan bakım iş emrinin muhasebe fişi vardır. |
| I53 | Bakım fişinin tutarı (VUK ve UFRS), parça + işçilik maliyetine eşittir. |
| I67 | Günlük OEE kaydı kendi formülüne ve kaynak kayıtlara (duruş, üretim, fire) uyar. Bakım iş emrinin duruş süresi, bağlı duruşların toplamıdır. |

## Kalite ve geri çağırma

| # | Kural |
|---|---|
| I41 | Tedarikçi puanı = kalite × 50 + zamanında teslim × 30 + miktar doğruluğu × 20. Tedarikçi kartındaki puan en güncel dönemin puanıdır. |
| I57 | Geri çağırmada tamamlanan iadenin `recall_return` stok hareketi vardır ve miktarı teslim edilen miktara eşittir. |
| I58 | Geri çağırma kaleminin en fazla bir `recall_return` hareketi olur. Aynı işlem iki kez stok oluşturmaz. |
| I59 | Geri çağırmanın teslim edilmiş kalemindeki lot, o irsaliyede gerçekten sevk edilen lottur. |
| I60 | Geri çağırma zincirindeki lotu taşıyan her irsaliye, geri çağırma listesinde yer alır. |
| I61 | Kritik testi veya herhangi bir sonucu başarısız olan kalite kontrolü "geçti" sayılamaz. |
| I62 | Test sonucunun geçti/kaldı bilgisi, ölçüm ve şablon sınırlarından yeniden hesaplandığında aynı çıkar. |

## İhracat, Ar-Ge ve onaylar

| # | Kural |
|---|---|
| I36 | Taslak ve iptal dışındaki ihracat siparişinin sevkiyat kaydı vardır. Sevkiyatın sipariş ve fatura referansları geçerlidir. *İlk şart kapatılacak, yukarıdaki karara bakın.* |
| I44 | İptal edilen ihracat sevkiyatının faturası boştur. Hiçbir fatura veya sipariş iptal edilen sevkiyatı göstermez. |
| I49 | Karar verilmiş onayda kararı veren kişi ve zaman doludur, bekleyende boştur. Karar ilgili sayıma veya satın alma siparişine yansır. |
| I52 | İhracat paketindeki lot vardır ve paketteki ürüne aittir. Paketlenen miktar sevk edilen miktarı aşmaz. |
| I54 | Onay bekleyen reçetenin birim maliyeti, onaya sunulduğu andaki değerdir. Üretime aktarılan reçetenin satır sayısı ve maliyeti kaynağıyla tutar. |
| I55 | İhracat sevkiyatının TL tutarı, fatura bağlanana kadar proforma (yoksa sipariş) tutarı × kurdur. Fatura bağlanınca tutar ve kur faturadan gelir. |
| I56 | İhracat sevkiyatı ile faturası karşılıklı olarak birbirini gösterir. |
