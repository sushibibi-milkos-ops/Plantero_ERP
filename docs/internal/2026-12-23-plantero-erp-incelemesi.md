# PLANTERO ERP teknik incelemesi ve geliştirme öncelikleri

**İnceleme tarihi** 23 Aralık 2026 · **Dal** `development` · **Sürüm** `f91dbc3`  
**Kapsam** Mimari, iş motorları, veri bütünlüğü, testler, Claude Code ile geliştirme süreci ve canlı kullanıma hazırlık.

## 1. Karar özeti

**Mevcut çekirdeği koruyarak geliştirmeye devam etmek önerilir.** Stok ve muhasebe kayıtlarının merkezi servislerde toplanması, lotların iki yönde izlenebilmesi ve 67 SQL kontrolü, yeniden kullanmaya değer bir temel oluşturuyor. İlk geliştirme önceliği güncel sürümün izole ortamda doğrulanması. Canlı pilot öncesinde özellikle veri geçişleri, demo verilerinin ayrılması, dövizli hesaplar ve otomatik işlemlerin güvenilirliği ele alınmalı.

| Değerlendirme | Puan / 10 |
|---|---:|
| Üzerine geliştirme yapılabilecek temel | 8,4 |
| Yapay zekâ destekli geliştirme süreci | 9,1 |
| Canlı işletmeye hazırlık | 5,8 |
| Genel teknik değerlendirme | 7,9 |

**Yöntem ve sınırlar.** Bu değerlendirme kaynak kodu, yapılandırma, test dosyaları, dokümanlar ve yerel Git geçmişinin statik incelemesine dayanıyor. Uygulama, derleme, testler ve veritabanı kontrolleri bu incelemede çalıştırılmadı. Canlı sağlayıcı bağlantıları, yük altındaki davranış, güvenlik ve muhasebe uygunluğu doğrulanmadı. Puanlar mühendislik kanaatini yansıtıyor. Genel puanlar aritmetik ortalama veya ölçülmüş başarı oranı olarak kullanılmamalı.

| Alan | Puan / 10 | Başlıca gerekçe |
|---|---:|---|
| Yazılım mimarisi | 8,5 | Modüler çekirdek ve ayrı worker, paketler arasında döngüsel bağımlılık |
| Veritabanı mimarisi | 8,8 | Ortak ilişkisel model, sürümlü şema geçişlerinde eksikler |
| İş kuralları ve modelleme | 8,7 | Stok, lot, maliyet ve belge ilişkilerinde açık kurallar |
| ERP modüllerinin bütünleşmesi | 8,5 | Fiziksel hareketlerle finansal kayıtların bağlantısı |
| İş motorları | 8,0 | Geniş kapsam, otomasyonların hata senaryolarında doğrulama ihtiyacı |
| Kod kalitesi ve sürdürülebilirlik | 7,5 | Sıkı TypeScript ayarları, bazı tekrarlanan iş akışları |
| Veri bütünlüğü | 9,2 | Merkezi yazma noktaları ve bağımsız SQL denetimleri |
| Test altyapısı | 8,3 | İş akışı ve veri kontrolleri güçlü, worker testleri eksik |
| Claude Code geliştirme yöntemi | 9,2 | Kod öncesi şartnameler ve farklı denetçi rolleri |
| Teknik dokümantasyon | 9,0 | Ayrıntılı sözleşmeler, bazı belgelerde sürüm farkları |
| Güvenlik ve yetkilendirme | 6,8 | Rol, izin ve işlem geçmişi mevcut, canlı ortam denetimi gerekli |
| Harici entegrasyonların olgunluğu | 5,5 | Canlı sağlayıcı kabul testi kanıtı sınırlı |
| DevOps ve üretime hazırlık | 5,5 | Dağıtım tarifleri var, hata ve geri dönüş süreçleri geliştirilmeli |
| Uzun vadeli ölçeklenebilirlik | 7,0 | Ayrı worker avantajlı, eşzamanlılık ve yük sınırları ölçülmemiş |

## 2. Proje nasıl geliştirildi?

İncelenen dalda 506 commit var. Yazar alanında 505 kayıt Claude, 1 kayıt insan adına. İlk altı günde 481 commit oluşturulmuş. Bu dağılım yoğun bir AI destekli çalışmaya işaret ediyor. Yazar alanı, insan incelemesinin kapsamını veya ajanların eşzamanlı çalışıp çalışmadığını göstermiyor.

### İlk commit'lerin sırası

| Commit | İçerik |
|---|---|
| `5188ad8` | Ajan rolleri, monorepo, Drizzle şeması ve mimari sözleşme |
| `5b96a51` | Ana veri, depo, üretim ve satış şartnameleri ile varsayımlar |
| `2161f87` | README ve Docker Compose |
| `2802a1b` | Muhasebe ve finans şartnameleri |
| `ee97040` | Tedarik, kalite, bildirimler, ihracat, bakım, Ar-Ge ve kokpit şartnameleri |
| `d20cc27`, `aaecf7d` | Çekirdek servisler, web kabuğu, oturum ve denetim altyapısı |
| `343481c`, `693cc14` | Kullanıcı beyanına göre üç hat ve 36 makine, ilgili belge güncellemeleri |
| `716bc82`, `5bb296f` | Altyapının birleştirilmesi, stok ve yevmiye bulgularının giderilmesi |
| `6b105c9`, `5ffa6e2` | Şema kısıtları, üretimdeki malzeme ve yarı mamul hesaplarının ayrılması |

**Çoğu modül şartnamesi ilgili uygulama kodundan önce depoya girmiş.** Bu sıra, şartname odaklı geliştirme yaklaşımının en güçlü kanıtı. Sonraki düzeltmeler mimari kararların uygulama sırasında da gözden geçirildiğini gösteriyor.

| Tarih, 2026 | Commit | Geliştirme dönemi |
|---|---:|---|
| 2–7 Eylül | 481 | Temel mimari, dört aşamalı modül geliştirme ve kalite döngüleri |
| 11–16 Eylül | 4 | Kapanış sonrası çalışmalar |
| 30 Ekim | 10 | Çok seviyeli reçeteler, Excel aktarımı ve test düzeltmeleri |
| 1 Kasım | 3 | Mobil denetim ve reçete aktarımı |
| 10 Kasım | 1 | Orkestrasyon şablonu |
| 27 Kasım | 3 | Marka ve iOS 3.0 teması |
| 15 Aralık | 3 | Kullanıcı yönetimi, mutabakat ve test düzeltmeleri |
| 16 Aralık | 1 | Şirket kaynak verilerinin sentetik verilerle değiştirilmesi |

Son commit 2.071 dosyaya dokunmuş. [Güncel örnek veri seti](../../data/debug/README.md) ile eylül kapanışında kullanılan veri arasında fark bulunduğundan önceki test sonuçları yeniden ölçülmeli.

## 3. Ajan talimatları ve şartnameler

| Belge veya rol | Puan / 10 | Değerlendirme |
|---|---:|---|
| AGENTS.md | 2,0 | İncelenen sürümde depoya ait dosya bulunamadı. Puan, farklı araçlara proje kurallarının aktarılabilirliğini ifade ediyor. |
| [CLAUDE.md](../../CLAUDE.md) | 8,5 | Paket sınırları, komutlar, sekiz iş kuralı ve tasarım ilkeleri kısa ve açık. Geçişler ve doğrulama adımları genişletilmeli. |
| [Modül geliştirici](../../.claude/agents/modul-builder.md) | 9,0 | Uygulama sorumluluğu ve geliştirme sınırları tanımlı. |
| [Görsel denetçi](../../.claude/agents/gorsel-critic.md) | 8,5 | Görsel kaliteyi ortak ölçütlerle değerlendiriyor. |
| [QA test ajanı](../../.claude/agents/qa-tester.md) | 9,5 | Tarayıcıdaki kullanıcı adımlarını ve veritabanı sonucunu birlikte denetliyor. |
| [Veri denetçisi](../../.claude/agents/veri-critic.md) | 9,5 | Bulunan veri hatalarının kalıcı SQL kontrollerine dönüştürülmesini istiyor. |

**Ajan organizasyonu 9,3/10.** Belgelerden çıkan çalışma düzeninde orkestratör ortak sözleşmeleri yönetiyor. Modül geliştirici uygulamayı hazırlıyor. Görsel, fonksiyonel ve veri denetimleri bulgu üretiyor. Düzeltmelerden sonra kontroller tekrarlanıyor. [Kapanış raporu](../STATUS.md) üçüncü aşamada 12, dördüncü aşamada 16 tur bildiriyor. Depoda 378 adet `probe-*` inceleme betiği bulunması da tekrarlanan incelemeleri destekliyor.

[Orkestrasyon prompt şablonu](../ORCHESTRATION-PROMPT-TEMPLATE.md) 10 Kasım'da `b2e2ff0` ile eklenmiş. PLANTERO yönteminden türetilip robot tasarımına uyarlanmış bir örnek. Orijinal başlangıç prompt'u ve bütün oturum kayıtları doğrulanamadı.

### Geliştirici için belge haritası

Önce [mimari sözleşme](../ARCHITECTURE.md), [iş varsayımları](../ASSUMPTIONS.md), [veri bütünlüğü kuralları](../INVARIANTS.md) ve [açık işler](../FOLLOW-UPS.md) okunmalı. İlgili modül için aşağıdaki 15 şartnameden yararlanılabilir.

| Alan | Şartnameler |
|---|---|
| Malzeme ve üretim | [Ana veri](../modules/ana-veri.md), [Depo](../modules/depo.md), [Üretim](../modules/uretim.md), [Reçete aktarımı](../modules/uretim-bom-import.md) |
| Ticari süreçler | [Satış](../modules/satis.md), [Tedarik](../modules/tedarik.md), [İhracat](../modules/ihracat.md) |
| Finansal süreçler | [Muhasebe](../modules/muhasebe.md), [Finans](../modules/finans.md) |
| Fabrika ve ürün geliştirme | [Kalite](../modules/kalite.md), [Bakım](../modules/bakim.md), [Ar-Ge](../modules/arge.md) |
| Ortak işlevler | [Bildirimler](../modules/bildirimler.md), [Kokpit](../modules/kokpit.md), [Ayarlar](../modules/ayarlar.md) |

Arayüz değişikliklerinde [tasarım puan kartı](../DESIGN-SCORECARD.md) ve [mobil denetim](../MOBILE-AUDIT.md), dağıtımda [Railway](../DEPLOY-RAILWAY.md) ve [VPS](../DEPLOY-VPS.md) belgeleri ek kaynak sağlıyor.

**Belge ile kodun ayrıştığı örnek.** Üretim şartnamesi kapanışta kalan fiziksel malzemenin iadesinden söz ediyor. [Güncel kapanış servisi](../../packages/core/src/production/finish.ts) sanal üretim lokasyonu nedeniyle fiziksel iade yapmıyor ve muhasebe düzeltmesi uyguluyor. Fire, çıktı maliyeti ve devam eden üretim bakiyesi için şartname, I14 ve I15 kuralları ile fiili uygulama üretim ve muhasebe sorumlularıyla birlikte uzlaştırılmalı.

## 4. Mimari ve paket sınırları

Proje pnpm Workspaces ve Turborepo ile yönetilen bir monorepo. İş kuralları modüler bir monolitte toplanmış. Arka plan işleri ayrı süreçte çalışıyor. Web ve worker ortak PostgreSQL veritabanını kullanıyor. İncelenen sürümde 113 tablo tanımı ve 113 Next.js sayfa dosyası sayıldı. Sayfa dosyası sayısı kullanıcıya açık ekran sayısından farklı olabilir.

| Bileşen | Puan / 10 | Görev |
|---|---:|---|
| [apps/web](../../apps/web) | 8,0 | Next.js 15, React 19, Tailwind CSS v4, shadcn/ui, sunucu aksiyonları ve sorgular |
| [apps/worker](../../apps/worker) | 7,0 | BullMQ, Redis, zamanlanmış işler ve talep bazlı görevler |
| [packages/core](../../packages/core) | 9,0 | İş kuralları, stok, muhasebe, üretim, yetki ve denetim |
| [packages/db](../../packages/db) | 8,5 | Drizzle şemaları, veri yükleme ve SQL kontrolleri |
| [packages/ai](../../packages/ai) | 7,5 | Anthropic SDK ve kural tabanlı alternatifler |
| [packages/integrations](../../packages/integrations) | 6,0 | Banka, e-belge, pazaryeri, kur ve mesajlaşma adaptörleri |

[TypeScript yapılandırması](../../tsconfig.base.json) sıkı tip kontrolünü ve denetlenmemiş indeks erişimi kontrollerini açıyor. Para hesaplarında decimal.js kullanımı proje kuralları arasında.

**Paket döngüsü.** [Core](../../packages/core/package.json) ve [DB](../../packages/db/package.json) birbirine bağımlı. `41408bc` commit'i bu nedenle Turbo görev bağımlılıklarının kaldırıldığını kaydediyor. Veri hazırlama kodunun çekirdek servislerine ihtiyacı, şema ve bağlantı katmanının bağımlılıklarından ayrıştırılmalı.

**İşlem sınırları.** Bazı kritik servislerin kabul ettiği `DbOrTx` tipi hem bağlantı hem transaction kullanımına izin veriyor. Stok ve muhasebe kayıtlarının aynı transaction içinde kalması çağıran kodun sorumluluğunda. Hata enjekte edilen bir testte iki kaydın da geri alındığı gösterilmeli.

## 5. İş motorları

İş motorlarının büyük bölümü bir kullanıcı aksiyonu veya başka bir servis tarafından çağrılıyor. Zamanlanmış otomasyonların listesi bir sonraki bölümde.

| Motor | Puan / 10 | Kodda görülen davranış ve inceleme notu |
|---|---:|---|
| [Stok hareketleri](../../packages/core/src/stock/ledger.ts) | 9,3 | Merkezi kayıt, lot ve bakiye kilitleri, rezervasyon, muhasebe bağlantısı |
| [Muhasebe ve yevmiye](../../packages/core/src/accounting/journal.ts) | 8,8 | Borç/alacak dengesi, VUK ve UFRS defterleri, ters kayıt ve dönem kontrolleri |
| [Belge zinciri](../../packages/core/src/documents/chain.ts) | 8,7 | Kaynak ve hedef belgelerin ilişkilendirilmesi |
| [Lot ve geri çağırma](../../packages/core/src/lots/trace.ts) | 9,0 | İleri ve geri izleme, geri çağırma etkisi |
| [FEFO ve son kullanma tarihi](../../packages/core/src/production/consume.ts) | 8,7 | Önce son kullanma tarihi yakın lotun tüketilmesi ve istisna yönetimi |
| [Üretim ve iş emirleri](../../packages/core/src/production/workOrders.ts) | 8,5 | Planlama, başlatma, duraklatma, devam ve iptal |
| [Üretim maliyeti](../../packages/core/src/production/finish.ts) | 8,2 | Malzeme, genel gider, fire, yuvarlama ve kapanış kayıtları |
| [Reçete ve ürün ağacı](../modules/uretim-bom-import.md) | 8,0 | Çok seviyeli reçete aktarımı ve üretilebilir ürünler |
| [Kalite kontrol](../../packages/core/src/quality) | 7,8 | Lot kararı var, kısmi kabul ve red sınırlı |
| [Kritik stok ve ikmal](../../apps/worker/src/jobs/replenishmentEngine.ts) | 8,0 | Stok kuralları, açık siparişler ve tüketim verisinden taslak oluşturma |
| [Otomatik satın alma](../../packages/core/src/purchasing) | 7,5 | Tedarikçi, kural ve tutar sınırına bağlı onay |
| [Banka mutabakatı](../../packages/core/src/finance/bankReconciliation.ts) | 8,0 | Aday eşleştirme, öneri ve otomatik uygulama |
| [Nakit tahmini](../../apps/worker/src/jobs/cashflowRecompute.ts) | 6,5 | Gerçekleşen verilerden tahmin, farklı para birimlerinde toplama riski |
| [Tahsilat hatırlatmaları](../../packages/core/src/finance/dunning.ts) | 7,5 | Vade ve hatırlatma iş akışı |
| [KDV kapanışı](../../packages/core/src/accounting/vat.ts) | 7,5 | Dönem hesabı ve kapanış işlemleri |
| [Bakım planlama](../../packages/core/src/maintenance/plans.ts) | 7,0 | Takvim planları var, çalışma saati bazlı otomasyon sınırlı |
| [OEE](../../packages/core/src/maintenance/oee.ts) | 7,5 | Hat verimliliği hesapları, makine bazında kapsam sınırlı |
| [AI karar desteği](../../packages/ai/src) | 7,5 | Mutabakat, satın alma, tahmin ve tahsilat metinleri |
| [Bildirimler](../../packages/core/src/notifications) | 7,0 | Bildirim akışları, gönderim ve tekrar senaryoları doğrulanmalı |
| [Harici entegrasyonlar](../../packages/integrations/src) | 5,5 | Test modu ve canlı adaptörler, sağlayıcı kabul kanıtı eksik |
| [İşlem geçmişi](../../packages/core/src/audit) | 8,0 | Değişiklik kaydı, bütünlük ve saklama politikası değerlendirilmeli |
| [Rol ve yetkiler](../../packages/core/src/auth) | 7,5 | Rol tabanlı izinler ve oturum yönetimi |
| [Veri bütünlüğü denetimleri](../../packages/db/src/checks) | 9,5 | 67 kalıcı SQL kuralı |
| [Worker ve zamanlayıcı](../../apps/worker/src/index.ts) | 7,0 | Ayrı süreç, çalışma geçmişi, hata iletimi ve tekrar riskleri |

### Korunması gereken davranışlar

- **Stok ve muhasebe.** Kaynak taramasında doğrudan `insert(stockMoves)` çağrısı stok defterinde, `journalEntries` ve `journalLines` eklemeleri yevmiye servisinde toplandı. `postStockMove` ilgili muhasebe kaydını `postJournalEntry` aracılığıyla oluşturuyor. Yeni modüllerde bu yazma noktaları korunmalı.
- **Gıda izlenebilirliği.** `traceBackward`, `traceForward` ve `simulateRecall` ile hammaddeden iş emrine, mamul lotundan sevkiyata ve müşteriye uzanan zincir izlenebiliyor. İki ayrı sevkiyata bölünen aynı lot, regresyon testinde özellikle korunmalı.
- **Üretim.** Malzeme maliyeti tüketim değerlerinden, genel gider parti ve birim paylarından geliyor. Kapanışta üretim çıktıları ile maliyetlerin yuvarlama farkları uzlaştırılıyor. Fire ve devam eden üretim hesabı ayrıca kontrol edilmeli.
- **Satın alma.** Otomatik onay için tedarikçinin ve stok kuralının izinli olması ve siparişin tutar sınırına uyması aranıyor. Aynı işin tekrarında ikinci sipariş oluşmadığı test edilmeli.
- **Mutabakat.** Tek uygun aday ve en az 0,92 güven puanı otomatik uygulamaya yol açabiliyor. Bu eşik gerçek doğruluk oranını göstermiyor. [AI mutabakat akışı](../../packages/ai/src/reconciliationRunner.ts) için etiketlenmiş işlemler üzerinde yanlış eşleşmeler ölçülmeli.
- **AI kullanımı.** [Merkezi istemci](../../packages/ai/src/client.ts) anahtar yoksa veya çağrı hata verirse kural tabanlı akışa geçilebilmesi için boş sonuç döndürüyor. Çıktı şeması çalışma anında doğrulanmalı, alternatif akışa geçişler izlenmeli. Mutabakat ve ikmalde dış servis çağrılarının transaction süresine etkisi ölçülmeli.

## 6. Kullanıcı müdahalesi olmadan çalışan işler

[Kuyruk tanımları](../../apps/worker/src/queues.ts) ve [iş kayıtları](../../apps/worker/src/jobs/index.ts) incelendi. Saatler İstanbul yerel saatidir. Tablo yapılandırılmış takvimi gösterir. Canlı çalıştırma kayıtları incelenmedi.

| Zaman | Kuyruk | Görev |
|---|---|---|
| Her 15 dakika | `marketplace-sync` | Pazaryeri siparişlerini alma |
| 02.00 | `reconciliation-nightly` | Banka mutabakatı |
| 03.00 | `cashflow-recompute` | Gerçekleşen nakit akışını güncelleme ve tahmin |
| Ayın 1'i 04.00 | `vat-monthly-close` | Önceki ayın KDV kapanışı |
| 05.00 | `maintenance-scheduler` | Bakım planlarından iş emri oluşturma |
| 06.00 | `replenishment-engine` | Kritik stok ve ikmal |
| 07.00 | `expiry-alerts` | Son kullanma tarihi uyarıları |
| 09.00 | `dunning-scheduler` | Tahsilat hatırlatmaları |
| 16.00 | `tcmb-rates` | Kur güncelleme |
| 23.30 | `oee-daily` | Günlük üretim verimliliği |

Ayrıca `einvoice-send` ve `notifications` talep bazlı kuyrukları tanımlı. Kuyruk tanımı ilgili tüm işlemlerin o kuyruktan geçtiğini göstermiyor. Örneğin [muhasebe aksiyonu](../../apps/web/src/modules/accounting/actions.ts) e-fatura sağlayıcısını doğrudan çağırıyor.

[Pazaryeri senkronu](../../apps/worker/src/jobs/marketplaceSync.ts) kanal ve harici sipariş kimliği ile mükerrer kaydı önlüyor. [İş geçmişi](../../apps/worker/src/lib/run.ts) hata kaydını yazıp hatayı yeniden fırlatıyor. Ancak dış katmandaki `runCronJob` hatayı logladıktan sonra yutuyor. BullMQ işi başarılı sayabilir. Redis başlangıçta erişilemezse süreç içi zamanlayıcı devreye giriyor. Birden çok worker örneğinde süreçler aynı dakikada aynı işi başlatabilir.

## 7. Test ve veri bütünlüğü kanıtları

İncelenen sürümde 73 adet `*.test.ts`, 11 adet `*.spec.ts` ve 67 SQL kontrol dosyası bulundu. Bunlar dosya sayılarıdır. [Playwright senaryoları](../../apps/web/e2e) mal kabulden üretime, satıştan finans ve kaliteye uzanan iş akışlarını, kullanıcı yetkilerini ve mobil görünümü kapsıyor.

[7 Eylül 2026 kapanış raporunda](../STATUS.md) 67 bütünlük kontrolünde sıfır ihlal, 511 başarılı Vitest testi, 94/94 Playwright sonucu, temiz tip ve lint kontrolleri ile başarılı üretim derlemesi kayıtlı. **16 Aralık sürümü için aynı sonuçlar henüz doğrulanmadı.** Rapordaki 13 worker işi ifadesi de güncel yapılandırmadaki 10 zamanlanmış ve 2 talep bazlı kuyrukla birebir örtüşmüyor.

| Seçili SQL kontrolü | Denetlenen ilişki |
|---|---|
| [I14](../../packages/db/src/checks/14_production_cost.sql) | Üretim maliyeti, malzeme tüketimi ve mamul çıktı değerleri |
| [I15](../../packages/db/src/checks/15_wip.sql) | Açık iş emirleri ile 151.01 üretim bakiyesi |
| [I38](../../packages/db/src/checks/38_wo_move_linkage.sql) | Tüketim, çıktı ve fire satırlarının stok hareketleriyle birebir eşleşmesi |
| [I60](../../packages/db/src/checks/60_recall_delivered_item_completeness.sql) | Geri çağırmada teslim edilen ürünlerin tamlığı |
| I61–I66 | Kalite kararları, transfer, sayım, pazaryeri tutarları ve ekstre bakiyeleri |
| [I67](../../packages/db/src/checks/67_oee_formula_integrity.sql) | OEE formülü ve kaynak verileri |

I38 özellikle değerli. İş emri toplamları doğru görünürken satırlardaki hatalar birbirini götürebilir. Bu kontrol her satırın karşılık geldiği stok hareketini ayrıca denetliyor. SQL taramalarının hangi sıklıkta çalışacağı ve ihlalin kime bildirileceği canlı ortam için belirlenmeli.

[Worker test komutu](../../apps/worker/package.json) testsiz çalışmayı başarılı sayabiliyor. Worker kaynaklarında doğrudan test dosyası bulunamadı. Depoda sürekli entegrasyon akışı, sistematik yük ve felaket kurtarma testleri için de yeterli kanıt görülmedi.

## 8. Geliştirme öncelikleri ve kabul ölçütleri

Aşağıdaki maddeler inceleme sonucunda önerilen işlerdir. Tamamlanmış düzeltme veya onaylanmış ürün kararı olarak değerlendirilmemeli.

### Canlı pilot öncesi

| Öncelik | Bulgu | Tamamlandığı nasıl doğrulanır? |
|---|---|---|
| 1 | [Kalite kontrol betiği](../../scripts/gate.sh) adımların çıkış kodlarını yazdırıyor. Son temizlik adımı önceki hataları maskeleyebilir. | Kasıtlı başarısız bir test genel süreci başarısız bitirir. Ardından güncel sürümün tip, lint, test, derleme, Playwright ve SQL sonuçları commit kimliğiyle arşivlenir. |
| 2 | [Şema komutları](../../packages/db/package.json) `push --force` kullanıyor. Dolu veritabanı için sürümlü geçiş geçmişi görülmedi. | Dolu bir test kopyasında sürüm yükseltme ve yedekten dönüş provası yapılır. Önceki ve sonraki bakiyeler ile bütünlük sonuçları karşılaştırılır. |
| 3 | [Başlatma betiği](../../scripts/deploy/start-web.sh) ve [bootstrap](../../packages/db/src/bootstrap.ts) boş veritabanına tam örnek veri yükleyebiliyor. | Üretim yapılandırmasıyla temiz kurulumda demo kullanıcı, şirket veya işlem kaydı oluşmaz. |
| 4 | [E-belge adaptörü](../../packages/integrations/src/einvoice/bizimhesap.ts) anahtar yokken test modunda üretilmiş kimlikle kabul sonucu döndürüyor. | Üretim ayarları eksikse gönderim durur. Test sonucu gerçek kabul olarak kaydedilmez. Sağlayıcı kabulünden sonra yerel kayıt kesilirse yeniden deneme ikinci belge üretmez. |
| 5 | [Nakit tahmini](../../apps/worker/src/jobs/cashflowRecompute.ts#L36) aktif banka bakiyelerini para birimi ayrımı olmadan topluyor. [Banka şeması](../../packages/db/src/schema/accounting.ts#L273) farklı para birimlerini destekliyor. | TRY, USD ve EUR hesaplarıyla ayrı toplam veya onaylanmış kur politikası üzerinden tek para birimi sonucu doğrulanır. Eksik kur davranışı test edilir. |
| 6 | Zamanlanmış görevlerde hata iletimi ve çoklu worker çalışması mükerrer finansal veya ticari işlem riski taşıyor. | İki worker, Redis kesintisi ve yeniden deneme senaryolarında tek sipariş ve tek kapanış kaydı oluşur. Hatalar kuyrukta ve çalışma geçmişinde görünür. |

**Test ortamı uyarısı.** Mevcut kalite betiği `db:reset` çağırıyor. Bu işlem veritabanını silip yeniden hazırlıyor. Doğrulama için yalnızca gözden çıkarılabilir, izole test veritabanı kullanılmalı.

### Sonraki geliştirme işleri

1. **Mimari.** Core ve DB bağımlılık döngüsünü kaldır. Web ile worker arasında tekrarlanan kritik stok kararlarını ortak serviste birleştir.
2. **Güvenlik.** Pasif rol ve kullanıcıların açık oturumlarını, operatör PIN denemelerini, hassas işlem onaylarını ve denetim kayıtlarının korunmasını test et. [Açık işlerde](../FOLLOW-UPS.md) belirtilen JSON tabanlı rol pasifleştirmeyi gözden geçir.
3. **Finans ve otomasyon.** Kuruş altı yuvarlama, fire, çift defter, mutabakat ve otomatik sipariş kurallarını işletme sorumlularıyla doğrula. AI başarısızlıklarını ve hatalı önerileri ölç.
4. **Fabrika süreçleri.** Kısmi kalite kararı, tedarikçi iade faturası, çalışma saatine göre bakım ve makine bazlı OEE ihtiyaçlarını önceliklendir.
5. **Geliştirme belgeleri.** Ortak proje talimatlarını AGENTS.md ve CLAUDE.md üzerinden erişilebilir kıl. Şartname, kod ve testlerin aynı iş kuralını tanımladığını kontrol et. Geçici inceleme betiklerini kalıcı regresyon testlerinden ayır.

## 9. Önerilen uygulama sırası

Önce güncel sürümün ölçülebilir bir başlangıç kaydı alınmalı. Ardından veri geçişleri ve üretim yapılandırması güvenceye alınmalı. İş motorları hata ve eşzamanlılık senaryolarından geçtikten sonra depo, üretim, kalite ve muhasebe ekipleriyle sınırlı bir pilot yürütülmeli.

Pilotun en değerli kabul senaryosu tek bir hammadde lotunun mal kabulden tüketim ve mamul üretimine, ardından iki ayrı sevkiyata kadar izlenmesi. Aynı senaryoda geri çağırma kapsamı, stok miktarları, üretim maliyeti ve yevmiye kayıtları birlikte doğrulanmalı. Bu test, projenin en güçlü mimari kararlarının işletmede beklenen sonucu verip vermediğini gösterir.
