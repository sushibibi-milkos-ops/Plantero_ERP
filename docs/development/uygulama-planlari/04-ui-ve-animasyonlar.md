# 04 UI ve animasyonlar: görsel yön

**Durum:** Denemede. Plan 25 Aralık 2026'da onaylandı. Sıra ve genel durum: [Uygulama takibi](00-uygulama-takibi.md).

## Neden?

[ERP spec'inin](../plantero-erp-spec.md) dışarıda bıraktığı görsel yönü belirleyen adım. Ana Sayfa ve B2B ekranları eski görünümle yapılıp yeniden düzenlenmesin diye öne alındı. Kaynak: [UI notları](<../UI REFERENCE/Plantero ERP UI Notları.md>) ve 10 ekran görüntüsü.

Bugünkü görünüm iPad diline göre kurulmuş: gri zemin üstünde beyaz kartlar, kapsül düğmeler, yarı saydam menü, 32px kalın başlıklar. Yeşil ise aynı anda düğme, bağlantı, seçili öğe ve "olumlu" anlamına geliyor. Referans daha sade: düz renkler, ince çizgiler, tek koyu ana düğme.

**Hedef:** Yeni görsel dili ortak stile ve bileşenlere işlemek, üç örnek ekranda (Siparişler, Sipariş detayı, Nakit Akışı) son haline getirip kullanıcı onayına sunmak.

**Kapsam dışı:** Menü, sayfa içeriği, iş akışı, yetki, hesap ve veri tabanı değişmez. Diğer ekranların ayrıntılı düzeni, Ana Sayfa (3. adım) ve B2B (5. adım) burada yapılmaz.

**Bilinmesi gereken:** Renk ve bileşenler ortak olduğu için 114 sayfanın hepsi aynı anda değişir. Diğer sayfalarda hedef, bozulmadan yeni renklere geçmeleridir. İnce ayarları sonraki yayma planında yapılır.

## Kararlar

Onaylananlar: üç örnek ekran, koyu ana düğme, az animasyon. Kalanlar varsayımdır, düzeltilebilir.

| Konu | Bugün | Yeni |
| --- | --- | --- |
| Zemin | Gri sayfa, beyaz kart | Beyaz sayfa, açık gri düz yan menü |
| Ayrım | Zemin farkı ve gölge | 1px ince çizgi. Gölge yalnızca açılan pencere ve menülerde |
| Ana düğme | Yeşil kapsül | Koyu (koyu temada açık), 6px köşe. Ekranda tek ana düğme |
| Köşeler | 10 ile 20px | Düğme ve alan 6px, kart 8px, pencere 12px |
| Yeşil | Her yerde | Logo, seçili menü öğesinin ikonu, olumlu durum ve ilerleme |
| Bağlantı | Yeşil | Koyu metin, ince alt çizgi |
| Odak halkası | Yeşil | Mavi |
| Etiketler | Çerçevesiz | Pastel zemin, ince çerçeve. Durum renklerinin anlamı değişmez |
| Yazı | Apple'da SF Pro, diğerlerinde Inter | Her cihazda Inter. Gövde 14px, sayfa başlığı 20px |
| Koyu tema | Saf siyah zemin | Koyu gri zemin, aynı düzen |

**Referanstan bilerek ayrılanlar**
- Alan adı kutunun içinde değil üstünde kalır. Türkçe adlar uzun, hata ve yardım metniyle birlikte böyle daha okunur.
- Telefonda düğme ve alanlar 44px kalır, referansın 32px ölçüsü yalnızca masaüstünde geçerlidir.

## Fazlar

| Faz | Konu | Durum |
| --- | --- | --- |
| 0 | Dökümanlar ve "önce" görüntüleri | Tamam |
| 1 | Renk, köşe, yazı ve çizgi tanımları | Tamam |
| 2 | Ortak bileşenler | Tamam |
| 3 | Uygulama kabuğu (menü, üst çubuk, telefon) | Tamam |
| 4 | Siparişler | Tamam, yön onaylandı |
| 5 | Sipariş detayı | Tamam |
| 6 | Nakit Akışı | Tamam |
| 7 | Animasyonlar | Tamam |
| 8 | Doğrulama ve kullanıcı onayı | Kontroller tamam, kullanıcı denemesi bekleniyor |

## Faz 0: Dökümanlar

- Plan bu dosyaya kaydedilir, `00-uygulama-takibi.md` güncellenir. `erp-roadmap.md` değişmez.
- Karşılaştırma için üç ekranın ve her bölümden birer sayfanın bugünkü görüntüsü alınır (açık ve koyu, masaüstü ve 375px). Görüntüler repoya eklenmez.

## Faz 1: Renk, köşe, yazı ve çizgi tanımları

Ana dosya `apps/web/src/app/globals.css`.

- `--primary` koyu nötr olur (koyu temada açık nötr). Yeşil yeni `--brand` tanımına taşınır. `--ring` mavi olur.
- `--background` beyaz, `--sidebar` düz açık gri olur. Koyu temada zemin, kart ve açılan pencere üç yakın gri tonudur.
- `--border` saydam yerine dolu renk olur. Kodda 534 yerde `border-border/40` ile `/70` arası kullanım var. Beyaz zeminde bugünkü değerle bu çizgiler neredeyse görünmez.
- Köşe ölçeği yeniden tanımlanır, `rounded-lg` ve `rounded-xl` aynı 8px'e iner. Böylece kartlar dosya dosya düzeltilmeden eşitlenir.
- Yazı yığını Inter ile başlar, ölçek küçülür. `large-title` 20px yarı kalın olur.
- `material` ve `material-thick` bulanıklık yerine düz zemin verir.
- `layout.tsx` içindeki tarayıcı çubuğu rengi (`themeColor`) yeni zeminlere uyar.

**Yeşilin ayrılması:** `text-primary` (53 dosya) ve `bg-primary` (32 dosya) tek tek okunur, toplu değiştirme yapılmaz.
- Bağlantı → koyu ve alt çizgili
- Olumlu durum, ilerleme çubuğu, teslim ve fatura noktaları → `brand`
- Düğme, onay kutusu, takvim, seçili satır → yeni koyu ton, değişiklik gerekmez
- `status-badge.tsx` içindeki `primary` tonu ve `sparkline.tsx` → `brand`. Yoksa "Onaylandı" ve "Devam ediyor" siyah olur.

**Edge case'ler**
- Koyu ana düğme, koyu metin ve gri devre dışı düğme birbirinden ayırt edilir.
- Metin kontrastı iki temada en az 4,5:1 olur. "Artırılmış kontrast" tercihindeki koyu çizgiler korunur.
- Giriş ekranlarının arka plan geçişi `--primary` kullanıyor, griye dönmemesi için düzeltilir.
- Kaydırma solması (`scroll-fade-x`) yeni zemin rengiyle eşleşir.
- Telefonda alanların 16px, küçük yazıların 12px alt sınırı korunur.

## Faz 2: Ortak bileşenler

`apps/web/src/components/ui/` ve `src/components/`. Bileşenlerin özellikleri (props) değişmez, sayfalar kırılmaz.

- **Düğme ve alanlar:** `button`, `input`, `select`, `textarea`, `checkbox`, `switch`, `form/*`. Masaüstünde 36px (küçük 32px), telefonda 44px. Alanlar gri dolgu yerine beyaz ve ince çerçeveli olur.
- **Açılanlar:** `dialog`, `sheet`, `popover`, `dropdown-menu`, `confirm-dialog`. Başlık, gövde ve alt şerit çizgiyle ayrılır.
- **Listeler ve kartlar:** `data-table/*`, `table`, `card`, `kpi-card`, `kpi-strip`, `page-header`, `badge`, `status-badge`, `empty-state`.
- **Sekmeler:** `tabs` ve `link-tabs` gri kapsül yerine altı çizgili seçili sekme olur.

**Edge case'ler**
- Uzun formlu pencerede gövde kayar, alt şerit görünür kalır. Kendi iç boşluğunu ayarlayan pencereler taşmaz.
- Yükleniyor, devre dışı, hatalı ve boş durumlar iki temada da kontrol edilir.
- Köşesini elle yazan yerler (`rounded-[14px]` gibi, 38 kullanım) ortak ölçeğe bağlanır.
- Operatör ekranındaki büyük dokunma hedefleri ve lot etiketi yazdırma görünümü küçülmez.

## Faz 3: Uygulama kabuğu

`components/app-shell/{sidebar,topbar,mobile-nav,command-menu,user-menu}.tsx`.

- Yan menü düz gri, sağında ince çizgi. Seçili öğe gri dolgulu, alt sayfalar dikey ince çizgiyle bağlı.
- Üst çubuk ve telefondaki alt sekmeler düz zeminli olur.
- Menü öğeleri, sırası, kısayollar ve daraltma davranışı değişmez.

**Edge case'ler:** daraltılmış menü, çok bölümlü genel müdür menüsü, tek bölümlü roller, çentikli telefon boşluğu, sayfa altındaki yapışkan düğmelerin alt sekmelerin altında kalmaması.

## Faz 4: Siparişler

`satis/siparisler/page.tsx`, `modules/sales/components/sales-docs-table.tsx`, `data-table/toolbar.tsx`.

- Tablo kutudan çıkar, tam genişlikte ve yalnızca yatay çizgili olur. Satır 40px.
- Arama ve filtre tek satırda durur. Uygulanan filtre, tablonun üstünde tek tıkla kalkan küçük etiket olarak görünür (spec bölüm 5).
- Telefonda kart listesi ince çizgiyle ayrılan satırlara döner, bilgiler aynı kalır.
- `sales-docs-table.tsx` teklifler listesinde de kullanılıyor, o da kontrol edilir.

**Edge case'ler:** uzun müşteri adı, dövizli ve altı haneli tutar, boş liste, sonuçsuz arama, yükleniyor ve hata ekranı, 1280px'te yatay taşma.

## Faz 5: Sipariş detayı

`satis/siparisler/[id]/page.tsx`, `sales-doc-lines.tsx`, `sales-doc-summary.tsx`, `order-actions.tsx`, `document-chain.tsx`.

- Başlıkta sipariş no ve durum yan yana, düğmeler sağda. Taslakta tek koyu düğme "Onayla" olur, diğerleri çerçevelidir.
- Satırlar, irsaliyeler, faturalar, özet ve not aynı kart yapısını kullanır.
- Belge zinciri sadeleşir, bulunulan belge gri dolguyla ayrılır.

**Edge case'ler:** taslak, onaylı, kısmi teslim, faturalanmış ve iptal durumlarının hepsi. Düğmesi olmayan rol. Çok faturalı sipariş, uzun not, dövizli sipariş. "Yazdır" çıktısı koyu temada siyah zemin basmaz.

## Faz 6: Nakit Akışı

`finans/nakit-akisi/page.tsx`, `cashflow-chart.tsx`, `cashflow-table.tsx`, `assumptions-drawer`.

- Dört rakam çizgiyle ayrılan tek şerit, grafik ve tablo aynı kart yapısında olur.
- Tablodaki rakamlar kod yazı tipi yerine Inter'in eşit genişlikli rakamlarıyla yazılır, başlıkların büyük harfi kalkar. Toplam satırları gri dolguyla ayrılır.
- Grafikte yeşil ve kırmızı yalnızca artı ve eksi ayı gösterir.
- Uyarılar düz gri yazı yerine tek bir bilgi kutusunda toplanır.

**Edge case'ler:** banka bakiyesi yok, eksi bakiye, 36 ay yatay kaydırma ve sabit ilk sütun, düzenlenebilir ve salt okunur hücre farkı, telefonda uzun tutar, beş uyarının birlikte çıkması.

## Faz 7: Animasyonlar

Kural: günde onlarca kez yapılan işte animasyon yok. Projedeki `animate` ve `design-engineering` kuralları uygulanır.

| Nerede | Hareket |
| --- | --- |
| Onay ve form penceresi | 200ms belirme ve hafif büyüme, kapanışı 150ms |
| Yan panel, telefon menüsü | 250ms kayma, kapanışı 200ms |
| Açılır menü ve seçim | 120 ile 150ms, açıldığı düğmeden |
| Düğme | Basınca hafif küçülme (bugünkü gibi) |
| Tablo, sekme, sayfa geçişi, ⌘K araması, rakamlar, grafikler | Yok |

- Rakamların dönerek değişmesi (`NumberFlow`, 5 dosya) kapatılır, seçili sekmenin kayması kalkar.
- `transition-all` kullanımları (4) belirli özelliklere indirilir.
- "Hareketi azalt" tercihinde kayma ve büyüme kalkar, kısa belirme kalır. Yükleniyor göstergesi çalışmaya devam eder.
- Art arda aç kapat yapıldığında pencere takılmaz.

## Faz 8: Doğrulama ve kapanış

1. `pnpm typecheck`, `pnpm lint`, web birim testleri. Uygulanan filtre etiketi için yeni test yazılır.
2. Tarayıcı testleri silinebilir ayrı veri tabanında, **sırayla** çalışır: `mobile-responsive` (taşma ve 44px), `menu-roles`, `smoke`, sonra satış ve finans akışları.
3. Üç ekran: açık ve koyu, 1440px, 1280px, 390px ve 375px. Yukarıdaki edge case'ler görüntüyle kontrol edilir.
4. 114 sayfanın tamamı açılıp taranır: konsol hatası, yatay taşma, okunmayan metin, kaybolan çizgi veya düğme. Bozuklar düzeltilir, yalnızca güzelleştirme gerekenler yayma planına yazılır.
5. `qa-tester`: satış, finans ve operatör rolleriyle, klavye gezinmesi dahil. Veri değişmediği için `veri-critic` gerekmez.
6. `CLAUDE.md` içindeki "görsel yön belli değil" satırı ve `docs/ARCHITECTURE.md` stil satırı güncellenir. Görsel yön `docs/WORK/DECISIONS.md` dosyasına eklenir.
7. Adımı kullanıcının tarayıcı ve telefon denemesi kapatır. Onay gelmeden dal birleştirilmez.

**Kabul ölçütü:** Üç ekran iki temada ve telefonda referansla aynı dili konuşur. Ekranda tek ana düğme vardır, yeşil yalnızca yukarıdaki yerlerde kalır. Hiçbir sayfa bozulmaz, hiçbir içerik ve işlev kaybolmaz.

## Uygulama düzeni

- Dal `ui/visual-direction`. Fazlar sırayla ilerler, kontrolü geçen her faz ayrı commit edilir. Push yapılmaz.
- Kodu Sonnet alt ajanları yazar (Faz 7 medium, diğerleri high). Claude diff'i ve ekran görüntülerini inceler. Codex kullanılmaz.
- **Ara durak:** Faz 4 bitince Siparişler ekranı kullanıcıya gösterilir. Yön beğenilmezse diğer iki ekrana geçmeden düzeltilir.
- Onaydan sonra kalan ekranlara yayma, ayrı bir planla ve bölüm bölüm yapılır.
- **Bu plan bitince ilk iş:** [UI notlarına](<../UI REFERENCE/Plantero ERP UI Notları.md>) uygulama başladıktan sonra eklenen maddeler birlikte incelenir ve değişikliklere oradan devam edilir. Bu planın kapsamına girmezler.

## Yayma planına kalanlar

114 sayfa taramasında bozuk olmayan ama yeni dile tam uymayan yerler:

- **Tablolar:** Satın alma siparişleri, tedarikçiler ve işlem geçmişinde sağdaki sütun 1440px'te yatay kaydırma ister.
- **Tablo içi alanlar:** Deneme reçetesi satırları ve GTİP eşlemesinde alanların çerçevesi yok, düzenlenebildiği az belli.
- **Tarih alanı:** İşlem geçmişindeki tarih filtreleri tarayıcının kendi görünümünde.
- **Grafik adları:** Bütçe ve kur grafiklerinde mor ve mavi seri adları okunaklılık sınırının biraz altında (3,9 ile 4,1).
- **Boş değer çizgisi:** "—" işareti bilerek soluk, tonu ekrandan ekrana değişiyor.

## Denemede bulunan eski sorunlar

Bu adımdan önce de vardı. Yeni siparişte fiyat hesaplanırken yazılan birim fiyatın kaybolması ayrıca düzeltildi, elle yazılan fiyat artık miktar değişince de korunuyor. Düzeltilmeyenler:

- **Telefon menüsü:** Klavyeyle açılınca ilk odak "Çıkış yap" düğmesinde.
- **⌘K ve telefon menüsü:** Kapanınca odak, açan düğmeye dönmüyor.
- **Operatör ekranı:** Vardiya özetinde duruş nedeni Türkçe yerine "breakdown" görünüyor.
- **Belge zinciri:** Ödenmiş fatura zincirde "Kesildi", tabloda "Tahsil edildi" yazıyor.
- **Sipariş onayı:** "Onayla" düğmesi onay penceresi açmadan siparişi onaylıyor.

## Kalan riskler

- Ortak dosyalar değiştiği için aynı anda başka bir dalda yapılan ekran işleri çakışabilir. Bu dal kısa tutulur, ortağa önceden haber verilir.
- Yayma bitene kadar diğer ekranlar yeni renklerde ama eski düzende görünür.
- Ekran görüntüsü taraması her durumu yakalamaz, az kullanılan pencerelerde küçük kusurlar kalabilir.
- Geri alma: veri değişmediği için her commit tek başına geri alınabilir.
