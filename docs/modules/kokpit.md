# Modül: Ana Sayfa (cockpit)

Ekrandaki adı Ana Sayfa'dır. Kodda ve adreste eski `kokpit` adı kalır.

Adres `/kokpit`, izin `cockpit.view`. Web kodu `apps/web/src/modules/kokpit/`, sorgular `packages/core/src/cockpit/tasks.ts`.

Sayfa üç bölümden oluşur: bugün ilgilenilecek işler, en fazla dört rakam, tek grafik.

| Rol | İşler | Rakamlar | Grafik |
| --- | --- | --- | --- |
| Yönetici (admin, genel müdür) | Onaylar, geciken siparişler | Net ciro, banka bakiyesi, geciken alacak | Kanallara göre net ciro |
| Finans (muhasebe, finans) | Onaylar, yaklaşan ödemeler, geciken alacaklar | Banka bakiyesi, 7 günde ödenecek, geciken alacak | Dönem sonu nakit, 12 ay |
| Satış | Onay bekleyen siparişler, bugün dönülecek talepler | Net ciro, sipariş, ortalama sepet | Kanallara göre net ciro |
| Depo ve üretim şefi | Hazırlanacak çıkış fişleri | Bekleyen fiş, bugün gönderilen | Yok |

Kalite ve bakım rolleri kendi eski panolarını görür (`packages/core/src/cockpit/kpis.ts`). Bu panolar rollerle birlikte kalkacak.

## Kurallar

- **Yetki:** Rol yalnızca sırayı belirler (`layout.ts`). Her blok kendi iznini arar: satış `sales.order`, fişler `stock.pick`, banka, ödeme ve alacak `finance.view`, onaylar kaydın kendi izni. İzni olmayan blok sorgulanmaz. Tanımlı yerleşimi olmayan rol yalnızca izninin açtığı blokları görür. Birden çok rolü olan kişi blokların birleşimini görür.
- **Geciken sipariş:** Onaylanmış, tamamı gönderilmemiş ve teslim tarihi geçmiş sipariş. Teslim tarihi girilmemişse sipariş tarihi + 3 gün teslim tarihi sayılır (`LATE_ORDER_GRACE_DAYS`), gecikme ertesi gün başlar.
- **Hazırlanacak çıkış fişi:** Durumu taslak, rezerve, toplanıyor veya toplandı olan fiş. Planlanan tarihi yoksa gecikme siparişin teslim tarihine göre hesaplanır.
- **Dönülecek talep:** Sonraki adım tarihi bugün veya geçmiş olan açık talep.
- **Yaklaşan ödeme:** Vadesi geçmiş veya 7 gün içinde dolacak kredi taksiti ve alış faturası.
- **Onay sayısı** Onay Merkezi'yle aynı kuyruktan gelir (`listApprovalQueue`).
- Her tür toplam sayıyı ve en acil 3 kaydı gösterir. Boş tür görünmez. Hata veren blok "yüklenemedi" yazar, sayfanın kalanı açılır.
- Para birimleri toplanmaz. TL kaydı olmayan para kartı gösterilmez, dışarıda kalan döviz kaydı kartta yazar.
- Dönem adreste tutulur (`?period=`), varsayılan 30 gündür. Bozuk veya ters aralık 30 güne döner, özel aralık en fazla 731 gündür.
- Önbellek yoktur, veri her açılışta canlı okunur.
