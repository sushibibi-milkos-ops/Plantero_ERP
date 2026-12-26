# Kararlar

Ortak çalışmayı etkileyen kararların kısa kaydı. Yeni bir işe başlamadan önce buraya bakılır.

## Nasıl yazılır?

- İki tarafı da etkileyen veya sonradan "neden böyle yaptık?" dedirtecek kararlar yazılır. Tek bir işin ayrıntısı o işin planında kalır.
- En yeni karar en üsttedir. Her kayıt tarih, karar ve nedenden oluşur, birkaç satırı geçmez. Kişi adı yazılmaz.
- Karar, ilgili değişiklikle aynı pull request'te eklenir.
- Değişen karar silinmez. Yenisi eklenir, eskisinin başına **Geçersiz** yazılır.
- Ürün kararlarının tamamı [ERP spec'indedir](development/plantero-erp-spec.md). Spec'i değiştiren bir karar alınırsa spec de güncellenir.

İşlerin sırası ve durumu [uygulama takibindedir](development/uygulama-planlari/00-uygulama-takibi.md).

## Kayıtlar

### 26 Aralık 2026: İade, faturanın açık kısmını kapatır

İade kesilince asıl faturanın ödenmemiş kısmı kapanır. Önceden ödenmiş kısım iadenin kalanı olarak durur: satışta müşteriye borç, alışta tedarikçiden alacak. İadeye tahsilat veya ödeme bağlanmaz. Kural `invoice-balance.ts` içindedir, I10 denetler.

**Neden:** İade edilen fatura geciken alacakta, hatırlatmalarda ve ödenecekte açık görünüyordu.

### 26 Aralık 2026: Ana Sayfa iş listesidir

Ana Sayfa önce bugün ilgilenilecek işleri, sonra en fazla dört rakamı ve tek grafiği gösterir. Rol sırayı, izin ise görünen veriyi belirler. Veri önbelleğe alınmaz. Kurallar [modül dökümanındadır](modules/kokpit.md).

**Neden:** Eski panoda çoğu kutu boştu ve işler en alttaydı. Tanımlanmamış roller de yönetici panosunu ve banka bakiyesini görebiliyordu.

### 26 Aralık 2026: Etkileşim ve hareket

Basma, hover, seçili öğe haresi, yan menü genişliği ve sütun genişliği ortak stil ve bileşenlerden gelir. Ekranlar kendi süresini veya küçülme oranını yazmaz. Kurallar [mimari dökümanındadır](ARCHITECTURE.md), 10. bölüm.

**Neden:** Aynı küçülme iki ayrı yerde tanımlıydı ve üst üste biniyordu, hover süreleri de ekrandan ekrana değişiyordu.

### 25 Aralık 2026: Görsel yön

Düz beyaz zemin, ince çizgiler, tek koyu ana düğme ve az animasyon. Yeşil yalnızca marka ve olumlu durum içindir. Örnek ekranlar Siparişler, Sipariş detayı ve Nakit Akışı'dır. Kurallar [mimari dökümanındadır](ARCHITECTURE.md), 10. bölüm.

**Neden:** Yeşil aynı anda düğme, bağlantı ve "olumlu" anlamına geliyordu. Günlük kullanılan ekranlarda sadelik ve hız önceliklidir.

### 25 Aralık 2026: Dallar ve pull request

`development` ortak çatı daldır. Geliştirme iş başına açılan kısa dallarda yapılır ve pull request ile `development`'a alınır. Kurallar [AGENTS.md](../AGENTS.md) dosyasındadır.

**Neden:** Aynı anda birden fazla kişi çalışıyor. Kısa dallar daha az çakışır ve daha kolay incelenir.

### 25 Aralık 2026: UI, Ana Sayfa ve B2B'den önce

Görsel yön ve animasyonlar önce ele alınır. Kaynak [UI notlarıdır](<development/UI REFERENCE/Plantero ERP UI Notları.md>).

**Neden:** Yeni ekranlar eski görünümle yapılıp sonra yeniden düzenlenmesin.

### 25 Aralık 2026: Tek net ciro tanımı

Net ciro = KDV hariç sipariş tutarı − iade − komisyon − kargo − diğer kesinti. Her ekran aynı ortak hesabı kullanır. Ayrıntılar [2. adımın planındadır](development/uygulama-planlari/02-yanlis-rakamlar.md).

**Neden:** Aynı ad farklı ekranlarda farklı rakam gösteriyordu.
