# 01 Menü ve riskli davranışlar

**Durum:** Denemede, kullanıcının tarayıcı ve telefon denemesi bekleniyor. Plan 24 Aralık 2026'da onaylandı. Sıra ve genel durum: [Uygulama takibi](00-uygulama-takibi.md).

## Neden?

Onaylanan [ERP spec'inin](../plantero-erp-spec.md) ilk uygulama adımı. Bugün menüde 14 başlık ve 68 sayfa var, herkes kullanılmayan sayfaları da görüyor. Üç davranış ise riskli: satış rolü şirketin finansını görüyor, toplu e-Fatura düğmesi ikinci fatura oluşturabiliyor, KDV dönemi her ay kendiliğinden kapanıyor.

**Hedef:** Herkes yalnızca rolünün ve ilk aşamanın sayfalarını görsün, bu üç risk kapansın. Spec karşılığı: bölüm 4 (menü) ve bölüm 9'un 7, 8 ve 9. maddeleri.

**Kapsam dışı:** Renk ve stil, Ana Sayfa'nın içeriği (3. adım), nakit akışı ve net ciro rakamları (2. adım), "Sorun bildir", sipariş arama, rollerin birleştirilmesi ve pasife alınması (6. adım). Veri tabanı şeması değişmez.

## Kararlar

- KDV'de otomatik kapanışla birlikte elle "Dönemi hesapla" da kapanır. Sayfa yalnızca geçmişi gösterir. (Kullanıcı kararı)
- Üretim Şefi, Çıkış Fişleri yetkisini (`stock.pick`) şimdi alır. (Kullanıcı kararı)
- Menüden kalkan sayfalar silinmez, adresleriyle ve ekranlardaki bağlantılarla açılır.
- Satış başlığı Siparişler'i, Finans başlığı Nakit Akışı'nı açar. Özet sayfaları sonra gelir.
- B2B Talepleri mevcut Fırsatlar ekranını, Banka mevcut `/muhasebe/banka` ekranını açar.
- Adresler (URL) değişmez, yalnızca görünen adlar değişir.

## Fazlar

| Faz | Konu | Durum |
| --- | --- | --- |
| 1 | KDV kapanışını durdur | Tamam |
| 2 | Toplu e-Fatura gönderimini kapat | Tamam |
| 3 | Finans yetkileri | Tamam, yerel roller güncellendi |
| 4 | Menü altyapısı | Tamam |
| 5 | Menü görünümü ve adlar | Tamam |
| 6 | Doğrulama ve kapanış | Kontroller geçti, kullanıcı denemesi bekleniyor |

## Faz 1: KDV kapanışını durdur

Önce bu yapılır: yerel Redis'te bir sonraki kapanış **1 Ocak 2027 04.00** için kuyrukta.

- `apps/worker/src/queues.ts`, `jobs/index.ts`: `vatMonthlyClose` kaldırılır, `jobs/vatMonthlyClose.ts` silinir.
- `apps/worker/src/index.ts`: Açılışta emekli zamanlayıcılar temizlenir (`RETIRED_SCHEDULERS`, BullMQ `removeJobScheduler`).
- Web: `close-vat-period-button.tsx`, `closeVatPeriodAction` ve `listComputableVatPeriods` kaldırılır. KDV sayfasına "Resmî KDV hesabı mali müşavirde. Bu sayfa yalnızca geçmiş dönemleri gösterir." notu eklenir. Finans panosundaki "KDV dönemini hesapla" bağlantısı "KDV dönemlerini gör" olur.
- `packages/core/src/accounting/vat.ts`: `closeVatPeriod` kalır (seed ve testler kullanıyor). Kullanılmayan `currentClosablePeriod` kaldırılır.

**Edge case'ler**

- Kodu silmek yetmez, zamanlama Redis'te yaşamaya devam eder. Worker kapalıyken 1 Ocak geçerse geciken iş, eski kodla açılan ilk worker'da çalışır. Yeni kodda bu kuyruğu dinleyen kalmaz, kayıt da silinir.
- Temizlik başarısız olursa worker çökmez, uyarı yazar ve diğer işler başlar. Tekrar çalışması zararsızdır.
- Redis yoksa kullanılan yedek zamanlayıcı aynı listeyi okur, orada da durur.
- Kapatılmış dönemler ve muhasebe kayıtları değişmez.

## Faz 2: Toplu e-Fatura gönderimini kapat

- `muhasebe/faturalar/page.tsx`: Düğme kalkar, "Gönderilmemiş e-Fatura" sayısı bilgi olarak kalır.
- `bulk-einvoice-button.tsx` ve `sendBulkEInvoiceAction` silinir.

**Edge case'ler**

- Yalnızca düğmeyi gizlemek yetmez, sunucu işlemi de silinir. Böylece açık kalmış eski bir sekmeden de çalışmaz.
- Tekli gönderim yalnızca `accounting.einvoice` yetkisinde kalır. Worker'daki `einvoice-send` kuyruğuna iş ekleyen kod yok, dokunulmaz.

## Faz 3: Finans yetkileri

| Rol | Kaldırılan | Eklenen |
| --- | --- | --- |
| Satış | `accounting.view`, `finance.view`, `finance.dunning` | |
| İhracat | `accounting.view`, `finance.view` | |
| Satın Alma | `accounting.view`, `accounting.invoice` | |
| Üretim Şefi | | `stock.pick` |

- `packages/core/src/auth/rbac.ts` ve `packages/db/src/seed/core.ts` birlikte güncellenir.
- **Mevcut veri tabanı:** Seed yalnızca izin ekler, silmez. Bu yüzden değişiklik Ayarlar, Roller ekranından yapılır. Ekran `updateRolePermissions` ile işlem geçmişine kaydeder. Yalnızca tablodaki izinler değişir, elle yapılmış başka ayarlar korunur. Bu, canlı ortam için de yayın adımıdır.
- `accounting.invoice` satışta kalır, siparişten fatura kesmek için gerekli. Aynı izin bugün gider faturası, iade ve iptali de açıyor. Bu üç işlem (`modules/accounting/actions.ts`) ve `muhasebe/faturalar/yeni` ayrıca `accounting.view` ister.
- Yeni yardımcı `canOpen(href, can)`: `matchNav` ile sayfanın iznini bulur. Yetki yoksa belge numarası bağlantısız yazı olarak görünür. Kullanılacak yerler: `components/document-chain.tsx`, satış siparişi detayındaki iki fatura bağlantısı, ihracat sevkiyatı detayı.

**Edge case'ler**

- İzinler her istekte veri tabanından okunuyor, yeniden giriş gerekmez.
- Birden fazla rolü olan kişi, diğer rolünden gelen izni korur.
- Satış, hatırlatma onaylarını artık görmez. Onlar Finans, Muhasebe ve Genel Müdür'de kalır.
- Müşteri detayındaki bakiye `masterdata.view` ile açılıyor, satışta görünmeye devam eder.
- Depo rolü bugün belge zincirindeki faturaya tıklayınca yetki hatası alıyor, bu da düzelir.

## Faz 4: Menü altyapısı

`apps/web/src/lib/nav.ts` tek kaynak olarak kalır.

- `NavItem`: `inMenu` (ilk aşamada görünür mü) ve isteğe bağlı `menuPermissions` (sayfa izninden daha dar menü koşulu, herhangi biri yeterli). `NavGroup`: `href` (başlığın açtığı sayfa).
- 14 grup, spec'teki başlıklara yerleşir. Eski sayfalar `inMenu: false` ile ilgili başlıkta kalır, böylece üst yol (breadcrumb) çalışır. Aşama 2'de sayfa açmak için bu değeri değiştirmek yeter. Analitik, sayfası olmadığı için eklenmez.

| Başlık | Görünen sayfalar | Kim görür |
| --- | --- | --- |
| Ana Sayfa | `/kokpit` | `cockpit.view` |
| Satış | Siparişler, B2B Talepleri | `sales.order` |
| | Müşteriler | `sales.order`, `accounting.view` veya `finance.view` |
| Depo | Çıkış Fişleri | `stock.pick` |
| Ürünler | `/ana-veri/urunler` | `masterdata.view` |
| Finans | Banka, Nakit Akışı, Krediler | `accounting.view` (Banka), `finance.view` |
| Ayarlar | `/ayarlar` | `admin.*` izinlerinden biri |

- `landingRoute(can)`: Ana Sayfa, yoksa operatör ekranı, yoksa menüdeki ilk sayfa, o da yoksa `/onaylar`. Giriş, `/`, hata sayfası ve logo bunu kullanır.
- `mobileTabs(can)`: Sıralı tek listeden görünen ilk üç sayfa: Ana Sayfa, Siparişler, Çıkış Fişleri, B2B Talepleri, Banka, Nakit Akışı. Sonuna Menü eklenir.
- `buildCrumbs(pathname, can)` iki temadaki kopyadan buraya taşınır.
- Testler (`lib/__tests__/nav.test.ts`): her rolün menüsü ve alt çubuğu, giriş sayfası, gizli sayfanın üst yolu, `canOpen` ve listedeki her adresin gerçek bir sayfası olduğu.

**Alt çubuk sonucu:** Satış: Ana Sayfa, Siparişler, B2B Talepleri. Depo ve Üretim Şefi: Ana Sayfa, Çıkış Fişleri. Yönetici: Ana Sayfa, Siparişler, Çıkış Fişleri. Finans: Ana Sayfa, Banka, Nakit Akışı.

**Edge case'ler**

- Bugün `/login` ve `/`, Ana Sayfa yetkisi olmayanları da `/kokpit`'e gönderiyor ve yetki hatası çıkıyor (operatör, satın alma, Ar-Ge, ihracat). `middleware.ts` artık `/`'a yönlendirir, `/` doğru sayfayı seçer.
- Operatör ekranındaki "Kokpit" düğmesi yalnızca yetkisi olana görünür.
- "Ayarlar › Ayarlar" gibi tekrar eden üst yollar oluşmaz. Üst yoldaki başlık, kişinin açamayacağı bir sayfaysa bağlantısız görünür.
- Gizli bir sayfadayken doğru başlık seçili kalır. Tarayıcıda saklı eski açık/kapalı bilgisi hata vermez.
- Hiçbir sayfası olmayan rol yalnızca Menü düğmesini ve `/onaylar`'ı görür, döngüye girmez.

## Faz 5: Menü görünümü ve adlar

Mevcut stil korunur. Klasik ve iOS 3 kabukları birlikte güncellenir: `components/app-shell/*` ve `themes/ios3/*`.

- **Sol menü:** Başlık bağlantı olur ve sayfa açar, ok düğmesi yalnızca alt sayfaları açıp kapatır. Tek sayfası görünen başlık tek satır olur ve sayfanın adını taşır (Depo yerine "Çıkış Fişleri").
- **Telefon menüsü:** Tek sayfalı bölümlerde yinelenen başlık yazılmaz.
- **Arama (⌘K):** Yalnızca menüdeki sayfaları listeler. Hedefi menüde olmayan hızlı işlemler `matchNav` ile gizlenir.
- **Ayarlar:** Yeni `/ayarlar` sayfası. Yetkiye göre Kullanıcılar, Roller ve İşlem Geçmişi kutuları. `lib/auth.ts`'e `requireAnyPermission` eklenir (core'daki `hasAnyPermission` ile). Kullanıcı menüsü de buraya gider.
- **Müşteriler:** `/ana-veri/cariler` varsayılan olarak müşterileri gösterir. Tedarikçiler `?tip=tedarikci` sekmesinde, yalnızca `purchasing.view` veya `accounting.view` ile görünür. İkisi birden olan kayıt iki listede de yer alır.
- **Adlar:** Kokpit → Ana Sayfa, Fırsatlar → B2B Talepleri, Cariler → Müşteriler, Sevkiyat → Çıkış Fişleri, Denetim Kaydı → İşlem Geçmişi. Menü, sayfa başlığı ve sekme başlığı birlikte değişir.
- **ResanPro → Plantero ERP:** `app/layout.tsx`, `logotype.tsx`, iki üst çubuk, `packages/integrations/src/messaging/email.ts`.
- `inset-list.tsx:19` içindeki bitişik yazılmış sınıf düzeltilir (`px-4 text-[13px]`).

**Edge case'ler**

- Daraltılmış menüde tek sayfalı başlık doğrudan açılır, çok sayfalı başlık bugünkü gibi liste gösterir.
- Ok düğmesi klavyeyle kullanılabilir ve ekran okuyucu için adlandırılır. Telefonda dokunma alanı 44px kalır.
- Genel Müdür'ün yalnızca denetim yetkisi var, Ayarlar'da tek kutu görür.
- `SMTP_FROM` tanımlı ortamda e-posta göndereni değişmez, yayın sırasında elle kontrol edilir.

## Faz 6: Doğrulama ve kapanış

1. `pnpm typecheck`, `pnpm lint`, `pnpm test`. Bilinen iki hata (`products.test.ts:12` ve `:19`) dışında hata olmamalı.
2. Tarayıcı testleri, geçici kaynak kopyası ve silinebilir ayrı veri tabanıyla çalışır. 3000 portundaki açık sunucuya ve yerel veriye dokunulmaz.
   - Menü ve ada bağlı testler güncellenir: `smoke`, `auth-rbac`, `settings`, `phase2`, `phase4`.
   - Yeni senaryolar: satış `/finans/*` ve `/muhasebe/*` açamaz ama müşteri bakiyesini görür ve siparişten fatura kesebilir. Toplu gönderim ve KDV düğmesi yoktur.
3. Worker, ayrı bir Redis veri tabanında denenir: eski zamanlama eklenir, worker açılır, kaydın silindiği ve diğer işlerin kurulduğu görülür.
4. `qa-tester`: satış, depo, üretim şefi, muhasebe, genel müdür, operatör ve satın alma ile masaüstünde ve 375px'te menü, alt çubuk, giriş sayfası ve yetki kontrolü. İki tema da açılır.
5. `veri-critic` ve `pnpm --filter @plantero/db check`: değişiklik öncesi ve sonrası karşılaştırılır.
6. Yerelde roller Faz 3'e göre güncellenir, yerel Redis'teki KDV zamanlaması silinir, ikisi de sorguyla doğrulanır.
7. `docs/ARCHITECTURE.md` (worker kuyrukları) ve ilgili modül dökümanları güncellenir. Sonuçlar ve kalan riskler bu plana, durum takip dökümanına yazılır.
8. Adımı kullanıcının tarayıcı ve telefon denemesi kapatır.

**Kabul ölçütü:** Her rol yalnızca yukarıdaki tablodaki sayfaları görür, hiçbir menü öğesi yetki hatasına veya 404'e gitmez. Satış finans ekranlarını açamaz. KDV kendiliğinden veya elle kapanmaz. "ResanPro" hiçbir ekranda görünmez.

## Uygulama düzeni

- Fazlar sırayla ilerler, kodu Sonnet alt ajanları yazar. Claude diff'i okur ve kontrolleri çalıştırır. Codex kullanılmaz.
- Kontrolden geçen fazlar `development` dalına ayrı commit edilir. Push yapılmaz.

## Kalan riskler ve yayın notu

- Finans başlığı Nakit Akışı'nı açıyor, bu sayfadaki rakam 2. adıma kadar gerçek bakiyeden başlamıyor.
- Muhasebe rolü Faturalar ve Tahsilatlar'a menüden ulaşamaz, bu sayfalar BizimHesap yanıtından sonra açılacak.
- Canlı ortam varsa yayın sırası: eski worker durur, yeni kod açılır, roller Faz 3 tablosuna göre güncellenir, Redis'te KDV kaydının silindiği kontrol edilir.
- Geri alma: her faz ayrı commit olduğundan tek başına geri alınabilir. Roller aynı ekrandan eski haline döner.

## Sonuçlar

### Faz 1 ve 2 (24 Aralık 2026)

- Typecheck, lint ve üç yeni worker testi geçti. Ekranlar henüz tarayıcıda denenmedi (Faz 6).
- Zamanlama temizliği boş bir Redis veri tabanında denendi: KDV zamanlaması ve bekleyen işi silindi, başka bir iş etkilenmedi, ikinci çalıştırma sorun çıkarmadı.
- Finans panosundaki boş KDV kartının açıklaması da "Resmî KDV hesabı mali müşavirde." olarak değişti. Eski metin dönemin kapanacağını söylüyordu.
- **Kalan nadir risk:** Eski worker tarafından çalıştırılmaya başlanmış bir KDV işi Redis'te kalabilir. Yeni kod onu çalıştırmaz, yalnızca eski sürüm yeniden açılırsa çalışır.

### Faz 3 (24 Aralık 2026)

- Typecheck, lint, 56 web testi ve yeni yetki testi geçti. İki izin dosyasının 13 rolde aynı olduğu karşılaştırıldı.
- **Ek düzeltme:** Boş onay ekranındaki "Mutabakat panosuna git" düğmesi yalnızca yetkisi olana görünür.
- **Faz 4'e eklendi:** Satış ve ihracat, siparişteki irsaliye bağlantısına tıklayınca da yetki hatası alıyor. Aynı yöntemle düz yazı olacak.
- **3. adıma bırakıldı:** Ekrandan oluşturulan özel bir role Ana Sayfa yetkisi verilirse, banka bilgisi içeren yönetici panosu açılıyor. Bugün böyle bir rol yok. Ana Sayfa role göre düzenlenirken kapatılacak, o zamana kadar özel role bu yetki verilmemeli.

### Faz 4 (24 Aralık 2026)

- Typecheck, lint ve 98 web testi geçti. Testler her rolün menüsünü, alt çubuğunu ve giriş sayfasını, ayrıca listedeki her sayfanın izninin kendi koduyla aynı olduğunu denetliyor.
- **Ek düzeltme:** Şifresi sıfırlanan veya pasife alınan kişinin tarayıcısı `/login` ile Ana Sayfa arasında döngüye giriyordu. Yönlendirme artık oturumu doğrulayan giriş sayfasında yapılıyor. Faz 6'da tarayıcıda da doğrulandı.
- **Plandan fark:** Menü öğesi için hem sayfa izni hem menü koşulu aranır. Böylece özel bir rol, açamayacağı sayfayı menüde görmez.
- **6. adıma bırakıldı:** Girişten sonra dönülecek adresin kontrolü `/\site` biçimini elemiyor, başka siteye yönlendirme için kullanılabilir. Eski bir açık, giriş yenilenirken kapatılacak.
- **Aşama 2'ye not:** Üretim altında iki "İş Emirleri" var (üretim ve bakım). Menüye açılmadan önce adları ayrılmalı.

### Faz 5 (24 Aralık 2026)

- Typecheck, lint ve 110 web testi geçti. Kenar çubuğu testleri iki temada da çalışıyor.
- **Plana eklendi:** Banka ve "diğer" türündeki cariler iki sekmede de görünmüyordu. Üçüncü "Diğer" sekmesi eklendi, tedarikçilerle aynı yetkiyi ister ve kayıt yoksa görünmez.
- Açık olan başlık da okla kapatılabilir. Başka bir sayfaya geçilince yeniden açılır.
- Operatör ekranının üst çubuğunda ürün adı kaldırıldı. Logonun yanında "plantero Plantero ERP" gibi okunuyordu.
- "Cari", tek kayıt olarak "fırsat" ve iş olarak "sevkiyat" sözcükleri bilerek kaldı. Yetki açıklamaları veri tabanında durduğu için değişmedi.
- **6. adıma bırakıldı:** Tedarikçi listesini göremeyen satış rolü, adresini bilirse bir tedarikçinin detayını bakiyesiyle açabilir. Detay sayfası yalnızca `masterdata.view` istiyor.

### Faz 6 (25 Aralık 2026)

- 135 tarayıcı testinin tamamı geçti. Bunların 26'sı yeni: 8 rolün menüsü, alt çubuğu, giriş sayfası ve yetkileri (`e2e/menu-roles.spec.ts`). Testler Chrome'da çalıştı, gerçek telefon ve Safari denenmedi.
- Veri denetiminde 67 kural geçti. OEE kuralı (I67), üretimden sonra gece işi çalışana kadar fark gösterebilir. İş çalışınca kapandı, bu adımla ilgisi yok.
- Worker denemesinde eski KDV zamanlaması silindi, diğer dokuz zamanlama kuruldu.
- **Yerel ortam:** Dört rol Faz 3 tablosuna göre güncellendi ve işlem geçmişine yazıldı. Bekleyen KDV zamanlaması Redis'ten silindi.
- **Menüde düzeltilenler:** Menüde olmayan sayfada başlık seçili görünmüyordu, daraltılmış menü yenilemede açılıyordu, telefonda bulunulan sayfaya dokununca menü kapanmıyordu.
- **Plana eklendi:** Kuyruktaki, gönderilmiş veya kabul edilmiş e-Fatura yeniden gönderilemez. Hata alan ve reddedilen gönderilebilir.
- **Ekibe söylenmeli:** Satış, kestiği faturayı artık iptal veya iade edemez. Bunu Muhasebe, Genel Müdür veya yönetici yapar.
- **BizimHesap canlıya bağlanmadan önce kapatılmalı:** Bağlantı koparsa ulaşmış bir fatura "hata" görünebilir ve yeniden gönderilebilir. Aynı anda gelen iki gönderim de ikisi birden geçebilir. BizimHesap'a sorulacak: aynı fatura numarası ikinci kez gönderilirse reddediliyor mu?
- **4. adıma bırakıldı:** 375px'te müşteri hareketleri tablosu ve İşlem Geçmişi'nin tarih kutuları kesik görünüyor. Operatör ekranında İngilizce "breakdown" yazıyor.
