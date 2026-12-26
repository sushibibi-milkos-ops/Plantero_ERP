# 04.1 Etkileşim ve hareket

**Durum:** Denemede. Plan 26 Aralık 2026'da onaylandı. Sıra ve genel durum: [Uygulama takibi](00-uygulama-takibi.md).

## Neden

4. adımın devamıdır. O plan başladıktan sonra [UI notlarına](<../UI REFERENCE/Plantero ERP UI Notları.md>) buton etkileşimleri ve animasyonlar için 7 madde eklendi. Bugün 5'i yok, 2'si kısmen var: hover geçişleri çoğu yerde ani, menü bir anda açılıp kapanıyor, menü ve sütun genişlikleri sabit.

**Hedef:** 7 maddeyi ortak stil ve bileşenlerde çözmek, böylece bütün ekranlar aynı anda kazanır.

**Kapsam dışı:** Menü içeriği, iş akışı, yetki, hesap ve veri tabanı değişmez. Yeni paket eklenmez. Telefon düzeni, basma ve hover süresi dışında aynı kalır.

## Maddeler ve kararlar

%2 küçülme onaylandı. Diğer ölçüler ve sınırlar varsayımdır, düzeltilebilir.

| # | Madde | Yapılacak |
| --- | --- | --- |
| 1 | Aramada basma | Küçülme kalkar. Basınca zemin hafif koyulaşır |
| 2 | Düğmelerde basma | %3 yerine **%2** küçülme (`0.98`), her yerde aynı |
| 3 | Seçili öğe | Etrafında 6px, düğme renginde, %35 opaklıkta hare |
| 4 | Yan menü genişliği | 200ms animasyon. Kenardan çekince 208 ile 360px arası, varsayılan 240px |
| 5 | Menü başlıkları | Liste 200ms'de açılıp kapanır, ok aynı sürede döner |
| 6 | Hover | Renk ve opaklık her yerde 200ms |
| 7 | Sütun genişliği | Başlık satırında aralıktan çekilir, 64 ile 640px arası |

**Harenin kapsamı:** Seçili kalan bağımsız düğme ve kartlar: lot durum etiketleri, OEE hat seçimi, reçete sürümü, tıklanınca filtreleyen rakam kartları. Yan menü, sekmeler, tablo satırları, takvim ve onay kutuları hariçtir. Orada öğeler bitişik durur, 6px hare komşusunun üstüne biner.

**Hover istisnası:** ⌘K aramasında satır vurgusu anlık kalır. Ok tuşuyla hızlı gezerken geçiş geriden gelir.

## Faz 1: Basma ve hover (madde 1, 2, 6)

Dosyalar: `app/globals.css`, `components/ui/button.tsx`, `components/app-shell/topbar.tsx`.

- Tailwind'in varsayılan geçiş süresi temada 200ms yapılır (`--default-transition-duration`). Süre yazmayan `transition-*` sınıfları böylece tek yerden değişir.
- `globals.css` içindeki temel kurala bağlantı, düğme ve satırlar için renk, zemin, çerçeve ve opaklık geçişi eklenir. Basma hareketi 140ms kalır.
- Kendi süresini yazan hover'lar (`duration-150`) tek tek okunur, 200ms'e çekilir. Açılan pencere ve menülerin giriş süreleri değişmez.
- `0.97` geçen yerler (`globals.css`, `button.tsx`, `product-bom-tab.tsx`, `bom-flow.tsx` ve benzerleri) `0.98` olur.
- Aramaya özel bir işaret (`data-no-press`) genel küçülme kuralının dışında bırakır. Telefondaki arama ikonu da dahildir.

**Edge case'ler**
- Açık/koyu tema değişirken bütün sayfa dalgalanarak renk değiştirmez. Geçişler o anda kapatılır.
- Kendi `transition-transform` sınıfı olan öğeler temel kuralı ezer, renk geçişi onlara ayrıca eklenir.
- Dokunmatikte basılı kalmış hover görünmez. "Hareketi azalt" tercihinde küçülme olmaz, renk geçişi kısa kalır.

## Faz 2: Seçili öğe haresi (madde 3)

- `globals.css` içine tek bir yardımcı sınıf eklenir (`selected-halo`): `box-shadow` ile 6px, öğenin kendi düğme renginde %35. Yer kaplamadığı için düzen kaymaz, 200ms'de belirir.
- Kullanılacağı yerler: `lots-table.tsx`, `bakim/oee/page.tsx`, `product-bom-tab.tsx`, `kpi-card.tsx`. Aynı türde başka öğe var mı diye `aria-pressed` ve `aria-current` kullanımları taranır.

**Edge case'ler**
- Öğeler arası boşluk en az 10px olur. Yatay kayan şeritlerde hare kesilmesin diye iç boşluk verilir.
- Bitişik KPI şeridinde hare komşu karta taşar, orada içe çizilir.
- Klavye odağı mavi kalır ve seçili öğede de ayırt edilir.

## Faz 3: Yan menü (madde 4, 5)

Dosyalar: `app-shell/{sidebar,app-shell,sidebar-cookie,use-nav-groups}`, `app/(app)/layout.tsx`.

**Genişlik**
- Genişlik ayrı bir çerezde tutulur, sayfa doğru genişlikle açılır ve zıplamaz. Bozuk veya sınır dışı değer varsayılana döner.
- Sağ kenarda görünmez bir tutma alanı olur, üzerine gelince ince çizgi belirir. Yalnızca 768px ve üstünde çalışır.
- 160px'in altına çekilince menü daralır, daraltılmışken sağa çekilince açılır. Çift tıklama 240px'e döndürür. Tutma alanı ok tuşlarıyla da çalışır.
- Çekerken animasyon kapalıdır, menü imleci birebir izler. Genişlik React durumu yerine doğrudan stile yazılır, bırakınca kaydedilir.
- Düğme ve ⌘B ile açılıp kapanma 200ms animasyonludur. Yazılar bu sırada alt satıra kaymaz, kenardan kesilir.

**Başlıklar**
- Liste yüksekliği `grid-template-rows` ile açılır. Kapalı listedeki bağlantılar klavye ve ekran okuyucu için erişilemez kalır (`inert`).
- Kayıtlı açık başlıklar ilk yüklemede animasyonsuz gelir.

**Edge case'ler:** art arda ⌘B, çekerken Esc veya pencere dışına çıkma, 768px tablette menünün ekranın %40'ını geçmemesi, tek bölümlü roller, odak modu, yazdırma, "hareketi azalt".

## Faz 4: Sütun genişliği (madde 7)

Dosyalar: `components/data-table/{data-table,column-header,toolbar}.tsx`, genişlik mantığı için yeni bir hook.

- Ortak `DataTable` kullanan 70 kadar listenin hepsinde çalışır. TanStack Table'ın hazır sütun boyutlandırması kullanılır.
- Kullanıcı bir sütunu çekene kadar tablo bugünkü gibi görünür. İlk çekişte o anki genişlikler ölçülüp sabitlenir, diğer sütunlar zıplamaz.
- Tutma çizgisi yalnızca başlık satırında, imleç sütun aralığına gelince 200ms'de belirir ve aynı şekilde kaybolur. Çekerken görünür kalır.
- Dar sütunda uzun metin "…" ile kesilir. Toplam genişlik ekranı aşarsa tablo kendi içinde yatay kayar, sayfa kaymaz.
- Genişlikler liste bazında tarayıcıda saklanır. Çift tıklama tek sütunu, "Sütunlar" menüsündeki "Genişlikleri sıfırla" hepsini eski haline getirir.

**Edge case'ler**
- Çekip bırakmak sıralamayı tetiklemez.
- Satır işlemleri sütunu sabittir. Gizlenip açılan sütun, sıralama, filtre ve sayfa değişimi genişlikleri bozmaz.
- Uzun ürün listesi (`virtualize`), yapışkan başlık, boş liste ve kaldırılmış sütunlu eski kayıt çalışmaya devam eder.
- Tutma yalnızca fareyle çalışır. Klavyeyle ayar yoktur, her sütuna ek bir Tab durağı koymak listeyi gezmeyi yavaşlatır.

**Kapsam dışı kalan tablolar:** Nakit akışı ızgarası, belge satırları ve formların içindeki düz tablolar.

## Faz 5: Doğrulama ve kapanış

1. `typecheck`, `lint` ve birim testleri. Yeni birim testleri: genişlik sınırları ve bozuk kayıt, sütun genişliği kaydı, kapalı menü listesinin erişilemez olması.
2. Yeni tarayıcı testi: menüyü çekme, daraltma, yenileyince korunma. Sütunu çekme, sınırlar, sıralamanın tetiklenmemesi, yenileyince korunma.
3. Mevcut tarayıcı testlerinin tamamı silinebilir veri tabanlarında, iki grup halinde çalışır. Zaman aşımına uğrayan test tek başına tekrarlanır.
4. Geçişler tarayıcıda ölçülür: süre, küçülme oranı, çekme sırasında takılma. En kalabalık liste ve Nakit Akışı sayfasında menü animasyonu ayrıca denenir.
5. 114 sayfa taraması: taşma, konsol hatası, kesilen hare. Açık ve koyu, 1440px, 768px ve 375px.
6. `qa-tester`: satış ve finans rolleri, klavye dahil. Veri değişmediği için `veri-critic` gerekmez.
7. `docs/ARCHITECTURE.md` 10. bölümdeki "Hareket azdır" satırı yeni sürelerle güncellenir, `docs/DECISIONS.md` dosyasına kısa kayıt eklenir.
8. Adımı kullanıcının denemesi kapatır.

**Kabul ölçütü:** 7 madde notlardaki gibi çalışır, genişlikler yenileyince korunur. Hiçbir sayfa yatay taşmaz, hiçbir işlev kaybolmaz.

## Uygulama düzeni

- Dal `ui/visual-direction` olarak kalır. Fazlar sırayla ilerler, kontrolü geçen her faz ayrı commit edilir. Push yapılmaz.
- Kodu Sonnet alt ajanı yazar (high). Diff ve ekran görüntülerini Claude inceler. Codex kullanılmaz.

## Kontrol sonuçları (26 Aralık 2026)

| Kontrol | Sonuç |
| --- | --- |
| `typecheck`, `lint`, derleme | Temiz |
| Birim testleri (web) | 192/192 |
| Tarayıcı testleri | 148/148, üç parça halinde |
| 114 sayfa taraması (açık/koyu; 1440, 768 ve 375px) | Yatay taşma ve yeni konsol hatası yok. Aşağıdaki düzeltmelerden önce yapıldı |
| Menü animasyonu | Siparişler ve Nakit Akışı'nda akıcı, en uzun kare 34ms |

**Denemede bulunup düzeltilenler**
- Yeni Sipariş'teki Özet ₺0,00'da kalıyordu. Sebep aynı daldaki birim fiyat düzeltmesiydi (`1ca1866`). Kaydedilen tutar doğruydu.
- Daraltılan miktar sütununda baştaki rakamlar kırpılıyordu. Rozetler ve lot numarası "…" olmadan kesiliyordu.
- 768px'te menü genişken Nakit Akışı'ndaki "Varsayımlar" düğmesi ekrandan taşıyordu.

**Dokunulmayan eski sorun:** Liste sayfaları yazdırılınca sağdaki sütunlar ve alttaki satırlar kesiliyor. Sütun genişliği değiştirilmeden de oluyor.

**Denenmedi:** Gerçek telefon, Safari ve Firefox.

**Bilinen sınırlar:** 640px'ten geniş sütun daha fazla genişletilemez. "Sütunlar" menüsü olmayan tablolarda genişlik yalnızca çift tıklamayla sıfırlanır.

## Kalan riskler

- Menü genişliği animasyonu sayfanın kalanını da yeniden dizer. Kalabalık listelerde takılırsa süre kısaltılır veya içerik animasyon bitince yerleşir.
- Sütun genişlikleri tarayıcıda saklandığı için başka bilgisayara taşınmaz.
- Geri alma: veri değişmediği için her commit tek başına geri alınabilir.
