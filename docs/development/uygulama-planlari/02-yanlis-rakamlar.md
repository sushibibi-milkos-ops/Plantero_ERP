# 02 Yanlış rakamlar: net ciro ve nakit akışı

**Durum:** Denemede. 25 Aralık 2026'da onaylandı ve uygulandı, kullanıcının tarayıcı ve telefon denemesini bekliyor.

## Amaç

[ERP spec'inin](../plantero-erp-spec.md) ikinci uygulama adımı (bölüm 7 ve bölüm 9, madde 5 ve 6). Sorunlar örnek veriden değil, hesaplardan kaynaklanıyor. Gerçek veri girilse de sürerler:

- **Net ciro üç yerde farklı.** Aralık cirosu Net Ciro ekranında 619.781 ₺, Başabaş'ta 0 ₺. Başabaş faturaları, diğer ekranlar siparişleri sayıyor. Ana Sayfa taslak ve iptal siparişleri de topluyor. İadeyi yalnızca Başabaş düşüyor.
- **Nakit akışı eski bir noktadan başlıyor.** Hesap her zaman Eylül 2026'dan ve elle girilmiş 31.000 ₺'den başlıyor. Yereldeki banka toplamı ise −267.335 ₺. "Bu ay net nakit" de eylülü gösteriyor.
- **Krediler'de "Bu ay toplam taksit"** aralıkta taksit yokken 14.868 ₺ gösteriyor.

**Hedef:** Aynı ad her ekranda aynı rakamı versin, nakit akışı bugünkü banka bakiyesinden ve bu aydan başlasın.

**Kapsam dışı:** Ekranların yeniden tasarımı, Ana Sayfa'nın içeriği (3. adım), renk ve stil (4. adım), bütçe hesabı, varsayımların değerleri. Veri tabanı şeması değişmez.

## Kararlar (varsayım, düzeltilebilir)

- **Net ciro** = KDV hariç sipariş tutarı − iade − komisyon − kargo − diğer kesinti. Sipariş tarihine göre, TL karşılığıyla. Onaylanmış ve sonrası siparişler sayılır, taslak ve iptal sayılmaz.
- **İade**, iade faturası kesilince asıl siparişin tarihindeki cirodan düşer. Geçmiş bir ayın rakamı bu yüzden sonradan azalabilir. Komisyonun geri ödendiği varsayılmaz.
- **Brüt ciro** her ekranda KDV hariçtir. Bugün Ana Sayfa KDV dahil gösteriyor.
- **Başlangıç bakiyesi**, aktif TL hesaplarının son ekstre bakiyelerinin toplamıdır. Dövizli hesaplar eklenmez, varsa ekranda belirtilir.
- **Bu ay** yalnızca kalan günler için hesaplanır. Geçen günlerin parası zaten bakiyededir.
- "Gerçekleşen ciro" satırı ve bütçe muhasebeden gelmeye devam eder (I45). Karışmaması için adı Nakit Akışı'nda "Gerçekleşen ciro (faturalanan)", Bütçe'de "Faturalanan ciro" olur.
- Vadesinden önce ödenen taksit, kendi ayında "Ay içi düzeltme" satırında geri eklenir. Kredi satırları takvimdeki gibi kalır.
- Ödenen taksidin bakiyeden düşüp düşmediğine, ödemenin çıktığı hesabın ekstre tarihiyle karar verilir. Ekstre, kapanış gününün tamamını kapsar.
- Net cirodaki "Bu ay" her ekranda ayın 1'inden bugüne kadardır. İleri tarihli sipariş, günü gelince sayılır.

## Faz 1: Tek net ciro hesabı

- `packages/core/src/sales/channels.ts`: `getChannelRevenue` tek kaynak olur. Sayılan durumlar `REVENUE_ORDER_STATUSES` sabitine çıkar, sonuca `returns` eklenir. Günlük kırılım için aynı koşulları kullanan `getDailyChannelRevenue` yazılır.
- İade: iptal edilmemiş `sales_return` faturası → `document_links` → asıl fatura satırı → `salesOrderLineId` → sipariş. Tutar, asıl faturanın KDV hariç satır toplamıdır.
- `cockpit/kpis.ts`: `channelSalesForDay` ortak hesabı kullanır. "Bugünkü sipariş" ve "en çok satan 5 ürün" de aynı durumları sayar.
- `finance/cashflow.ts`: `getMonthToDate` muhasebe yerine ortak hesabı kullanır.
- `modules/sales/queries.ts` ve Net Ciro ekranı: grafik ortak günlük hesabı kullanır, "İadeler" kartı ve sütunu eklenir, "Net marj" yerine "Kesintilerden sonra kalan" yazılır.
- `modules/sales/period.ts`: "Bugün" ve "Bu ay" Türkiye saatiyle hesaplanır (`businessDate`).

**Edge case'ler**
- Bir siparişin birden fazla faturası olabilir, yalnızca iade edilen fatura düşer. Satır birleştirmesi tutarı çoğaltmamalı.
- Fatura iptali iade değildir: sipariş geçerli kaldığından ciro değişmez.
- Siparişe bağlı olmayan iade faturası net ciroya girmez, muhasebede kalır.
- Dövizli siparişin iadesi, siparişin kuruyla düşer.
- Tamamı iade edilen siparişte net ciro kesintiler kadar eksiye düşebilir. Ekran ve ilerleme çubuğu bunu bozulmadan gösterir.
- Saat 00.00 ile 03.00 arasında "bugün" önceki güne kaymaz.
- Kanal hakedişi (`channelSettlements.ts`) yalnızca faturalanmış siparişlerle çalışır, değişmez.

## Faz 2: Banka bakiyesi ve tarihi

Nakit akışı bu bakiyeye dayanacağı için önce kaynağı düzeltilir.

- `finance/bankReconciliation.ts`, `modules/accounting/actions.ts`: Bakiye tarihi olarak bugün yükleme anı yazılıyor. Bunun yerine ekstrenin kapanış tarihi yazılır (`parseMt940` bu tarihi zaten veriyor).
- Eski bir ekstre sonradan yüklenirse hareketleri eklenir, ama daha yeni bakiyeyi ezmez. Kural I66 ile aynı sıralamayı kullanır.
- Yeni `getCashPosition(tx)` (`packages/core/src/finance/`): TL toplamı, bakiye tarihi, eski veya tarihsiz hesaplar, dövizli hesaplar. `getBankSummary`, üç tahmin sorgusu (`forecast-queries`, `forecast-actions`, `forecast-bootstrap`) ve `cashflowRecompute` işi bunu kullanır. Son dördü bugün dövizi TL gibi topluyor.

**Edge case'ler**
- CSV ekstresinde kapanış bakiyesi yok, bakiye ve tarihi değişmez.
- Hesapların tarihleri farklıysa en yeni tarih kullanılır. 7 günden eski olanlar adıyla uyarılır.
- Bakiyesi gerçekten 0 olan hesap ile hiç ekstresi olmayan hesap ayrılır.

## Faz 3: Nakit akışı bugünden başlar

`packages/core/src/finance/cashflow.ts`:

- `PROJECTION_START_PERIOD` (2026-09) büyüme, yıllık gider artışı ve tahsilat vadesi için **temel ay** olarak kalır. Hesap buradan yürür, nakit zinciri ve gösterilen 36 ay içinde bulunulan aydan başlar. Böylece başlangıç kayınca ciro ve gider tahminleri değişmez.
- İlk ayın açılışı `getCashPosition` toplamıdır. `opening_cash` varsayımı artık kullanılmaz. `weighted_margin_pct` örneğindeki gibi çekmeceden gizlenir ve sunucuda düzenlenemez.
- Bu ay için **"Ay içi düzeltme"** satırı eklenir: bakiye tarihine kadar geçen günlerin payını ve bu ay ödenmiş taksitleri çıkarır, önceki aylardan gecikmiş taksitleri ekler. Diğer satırlar tam ay kalır, başabaş hedefi değişmez.
- `getBreakEven` ve `getSensitivity` istenen ayı bulamazsa ilk aya dönmek yerine hata verir.

Ekranlar:

- Nakit Akışı: "Dönem başı nakit" → "Bankadaki para" (altında tarihi), "Bu ay net nakit" altında "ay sonuna kadar" yazar (uzun başlık telefonda kesiliyordu). Tutarlar kuruşsuzdur. Tabloya düzeltme satırı eklenir. Eski bakiye ve dahil edilmeyen döviz kısa notla belirtilir.
- Finans Ana Sayfası'ndaki 3 aylık kart (`getFinanceCards`) kayıtlı satır yerine aynı canlı hesabı kullanır.

**Edge case'ler**
- Hiç banka bakiyesi yoksa 0 varsayılmaz. Kapanış, minimum ay ve grafik yerine "Banka bakiyesi girilmemiş" yazar, bakiyeye bağlı olmayan satırlar görünür.
- Bakiye geçen aydan kalmaysa bu ayın tamamı hesaplanır ve uyarı çıkar.
- Ayın son günü kalan pay 0'a iner. 1'inde ve yılbaşında pencere kendiliğinden kayar.
- Vadesinden önce ödenmiş ileri tarihli taksit ikinci kez düşülmez.
- Geçmiş aylara elle girilen değerler silinmez, vadeli tahsilatı etkilemeyi sürdürür. Bu aya girilen "Diğer giriş" ve "Yatırım" henüz gerçekleşmemiş sayılır, tam eklenir.
- Pencerenin dışında kalan eski kayıtlar (`cashflow_lines`) silinmez, gerçekleşen tutarlar orada durur.
- Eksi başlangıç bakiyesinde grafik ve minimum ay doğru çalışır.

## Faz 4: Krediler

- `krediler/page.tsx`, `loans-queries.ts`: "Bu ay toplam taksit", taksit takviminde bu aya düşen toplamdan gelir. Ödenmiş kısım varsa altında yazar.
- Taksit yoksa 0 ₺ ve "Sıradaki: Ocak 2027" gösterilir. Gecikmiş taksitler bu toplama katılmaz, ayrıca belirtilir.

## Faz 5: Doğrulama ve kapanış

1. **Yeni testler:** taslak, iptal, iade, çok faturalı ve dövizli siparişte net ciro. Üç kaynağın aynı ayda aynı sonucu vermesi. Sabit tarihlerle ay ortası, ayın ilk ve son günü, yılbaşı, eski bakiye, bakiyesiz durum, ödenmiş ve gecikmiş taksit. Eski ekstrenin bakiyeyi ezmemesi. Temel ay sabitken ciro tahmininin değişmemesi.
2. Güncellenecek testler: `cashflow.test.ts`, `kpis.test.ts`, `phase2-accounting.spec.ts` (Adım 6 ve 6b), `smoke`, `mobile-responsive`.
3. `pnpm typecheck`, `pnpm lint`, `pnpm test`. Tarayıcı testleri silinebilir ayrı veri tabanında çalışır, açık sunucuya ve yerel veriye dokunulmaz.
4. Ekran rakamları SQL ile karşılaştırılır: Aralık net cirosu Ana Sayfa hesabı, Net Ciro ve Başabaş'ta aynı olmalı.
5. `veri-critic` ve `pnpm --filter @plantero/db check` (öncesi ve sonrası). `qa-tester`: finans, satış ve genel müdür rolleriyle masaüstü ve 375px.
6. `docs/modules/finans.md`, `satis.md`, `kokpit.md` güncellenir. Sonuçlar ve riskler bu plana yazılır.
7. Adımı kullanıcının tarayıcı ve telefon denemesi kapatır.

**Kabul ölçütü:** Aynı dönem için net ciro her ekranda kuruşuna aynıdır. Nakit akışı bu aydan ve görünen banka toplamından başlar, bakiyenin tarihi yazar. Eksik bakiye sıfır gibi gösterilmez. Krediler'deki aylık taksit takvimle aynıdır.

## Uygulama düzeni

Fazlar sırayla ilerler. Kullanıcı, 1. adımın denemesi sürerken bu adıma başlanmasını istedi. Her fazı bir Sonnet alt ajanı yazar (Faz 4 medium, diğerleri high). Claude diff'i okur ve kontrolleri çalıştırır. Her faz, kontrol sonucu görüldükten sonra `development` dalına ayrı commit edilir. Codex kullanılmaz, push yapılmaz.

## Kontrol sonuçları (25 Aralık 2026)

- **Net ciro:** Net Ciro, Başabaş ve Ana Sayfa hesabı üç veri tabanında da aynı ve elle yazılan SQL ile uyumlu. Yerel veride aralık 619.781,18 ₺.
- **Nakit akışı ve taksitler:** Açılış, düzeltme, net ve kapanış SQL ile uyumlu. Gecikmiş taksit, eski bakiye ve bakiyesiz durum tarayıcıda denendi.
- **Tarayıcı testleri:** 133 testin 127'si ilk çalıştırmada geçti. 1 test, test verisi 4 saat beklediği için kaldı ve ona bağlı 5 test çalışmadı. O dosyanın 17 testi taze veriyle geçti. Son düzeltmelerden sonra ilgili 52 test yeniden geçti.
- **Diğer testler:** Web 115/115, core 375/376. Kalan test yereldeki 23 Aralık tarihli sterlin kuruna takılıyor, bu işle ilgisiz.
- **Veri kontrolü:** Test veri tabanlarında ihlal yok. Yerelde yalnızca baştan beri var olan 3 ihlal var (I33 ×2, I11 ×1).
- **Denetimde bulunup düzeltilenler:** Ödenen taksidin yanlış hesabın tarihiyle karşılaştırılması, telefonda kesilen tutar ve başlıklar, Ana Sayfa'da euro tutarların ₺ görünmesi ("Son siparişler") ve TL'ye çevrilmeden toplanması ("En çok satan 5").
- **Bu adımda bulunan üç eski hata, kullanıcı onayıyla düzeltildi:**
  - Dövizli satışta iade faturası kesilebiliyor. Muhasebe kaydı asıl faturanın kuruyla TL tutulur ve satışı kuruşuna kapatır.
  - Geçerli iadesi olan fatura iptal edilemiyor, "İptal et" düğmesi de görünmüyor.
  - Satış tahmini geçmişi KDV hariç ve TL toplanıyor. Taslak ve iptal faturalar sayılmıyor.
- `qa-tester` ayrıca çalıştırılmadı. Finans, satış ve genel müdür ekranlarına Claude masaüstü ve 375px'te baktı.

## Kalan riskler

- Başabaş hedefi, varsayımlardaki kanal marjlarıyla hesaplanıyor. Bu marjlar komisyon düşülmeden önceki ciroya göre girildiyse hedef, net ciroyla tam kıyaslanamaz. Finans sorumlusuna sorulacak: "Kanal marjları komisyon düşülmüş ciroya göre mi?"
- Kalan ay günlere eşit bölünür. Kira gibi ayın belli gününde ödenen giderlerde ay içi rakam yaklaşıktır.
- Banka bakiyesi elle yüklenen ekstreye bağlıdır. Ekstre yüklenmezse rakam eskir, ekran bunu tarihle belirtir.
- Taksit yalnızca banka mutabakatıyla "ödendi" olur, ekranda bunun için düğme yok. Bankadan ödenip eşleştirilmeyen taksit nakit akışında ikinci kez düşer. Nakit Akışı ve Krediler ekranlarındaki not bunu hatırlatır.
- Hesapların ekstre tarihleri farklıysa geçen günlerin payı en yeni tarihe göre hesaplanır. Eski ekstreli hesabın aradaki hareketleri yaklaşık kalır.
- Daha önce üretilmiş satış tahminleri eski hesapla kayıtlıdır. Tahmin ekranında "Satış tahminini yeniden üret" denince düzelir. Nakit akışına uygulanmış eski bir tahmin varsa o da yeniden uygulanmalı.
- **İade akışında kalan eski eksikler.** Son denetimde bulundu, düzeltilmedi. Finans adımında ele alınacak:
  - İade faturası iptal edilince satış geri gelir ama stoğa dönen mal ve maliyeti geri alınmaz.
  - Faturanın fişi Yevmiye ekranındaki "Ters kayıt" ile, iadesi veya tahsilatı olsa da ters çevrilebilir.
  - İadesi kesilen fatura açık alacak listesinde kalır ve vadesi geçince hatırlatma üretebilir. Müşterinin bakiyesi ise doğrudur.
  - Parası alınmış bir satış iade edilince müşteriye para iadesi kaydedilemez.
  - Bütçedeki kanal bazlı gerçekleşen ciro iadeyi düşmez, satış tahmini düşer.
- KDV dönemi hesabı (`closeVatPeriod`) iade faturalarının KDV'sini düşmüyor. Ekrandan dönem kapatılamadığı için bugün etkisi yok, dönem kapatma geri gelirse önce düzeltilmeli.
- Açık alacak ve borç toplamları para birimini ayırmıyor (`modules/accounting/queries.ts`, `modules/finance/queries.ts`). Açık satış faturalarının hepsi TL olduğu için alacak tarafı bugün doğru, borç tarafı denetlenmedi.
- Ana Sayfa rakamları önbellekten gelir. Uzun süre açılmadıysa ilk açılış eski değeri gösterir, sayfa yenilenince düzelir. Eskiden beri böyle, 3. adımda çözülecek.
- Geçmiş ayların gerçekleşen tutarları kayıtlı durur ama 36 aylık pencere bu aydan başladığı için Nakit Akışı'nda görünmez.
- Geri alma: şema ve veri taşıma olmadığından her commit tek başına geri alınabilir.
