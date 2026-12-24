# Varsayımlar (kullanıcı teyidi bekleyen kararlar)

Belirsizlikte soru sorulması istendi; oturum otonom çalıştığı için aşağıdaki varsayımlarla ilerlendi. Her biri tek noktadan değiştirilebilir.

| # | Konu | Varsayım | Değiştirme noktası |
|---|---|---|---|
| A1 | Şirket | Kurgusal şirket profili | `data/debug/company.json` |
| A2 | Üretim | Kurgusal üretim hatları | `data/debug/operations.json` |
| A3 | Ekipman | Kurgusal makine kartları | `data/debug/operations.json` |
| A4 | Reçeteler | Kurgusal çok seviyeli reçeteler | `data/debug/recipes.json` |
| A5 | Finans | Kurgusal giderler, krediler ve gelir varsayımları | `data/debug/finance.json` |
| A6 | Dış API'ler | Bizimhesap, Trendyol, Hepsiburada, banka açık bankacılık, WhatsApp, SMTP kimlik bilgisi yok → tüm adaptörler sandbox (deterministik sahte veri). `.env` doldurulunca live | `packages/integrations` |
| A7 | AI sağlayıcı | Anthropic Claude (`claude-sonnet-5`); `ANTHROPIC_API_KEY` yoksa kural tabanlı fallback. **Karar (24 Aralık 2026):** Şimdilik hiçbir yapay zekâ servisi bağlanmaz | `packages/ai/src/client.ts` |
| A8 | Kimlik doğrulama | E-posta + şifre, DB oturumu, cookie; SSO yok. Operatör tablet için 4 haneli PIN. **Karar (24 Aralık 2026):** Şifre kalkacak. Giriş davetle, Google veya e-postaya gelen 6 haneli kodla yapılacak, ortak tablette PIN kalacak. Kod henüz değişmedi | `packages/core/src/auth` |
| A9 | Maliyetleme | Lot bazlı gerçek maliyet (specific identification); lotsuz kalemlerde hareketli ağırlıklı ortalama; SMM sevkiyat anında | `packages/core/src/stock/ledger.ts` |
| A10 | Çift defter | VUK = Tek Düzen Hesap Planı; UFRS aynı kayıtları `ifrsCode` eşlemesiyle raporlar; dönem sonu UFRS düzeltmeleri manuel fiş | `accounts.ifrsCode` |
| A11 | KDV | Mamul satış %1, hammadde/ambalaj/hizmet alış %20, promosyon ürünleri %20 | `products.vatRate` |
| A12 | Kanal komisyonları | Demo satış kanalı varsayımları | `data/debug/masterdata.json` |
| A13 | Migros vadesi | 60 gün; pazaryeri hakediş 21 gün; toptan peşin | `sales_channels.settlementDays` |
| A14 | Mamul raf ömrü | 365 gün; hammadde 540 gün; lot no formatı `PL-YYMMDD-H1-01` | `products.shelfLifeDays` |
| A15 | Dağıtım | Yerel Postgres 16 + Redis; Docker/compose dosyası eklendi ama zorunlu değil | `docker-compose.yml` |
| A16 | Ana veri | Kurgusal ürün ve barkodlar | `data/debug/catalog.json` |
| A17 | Üretim Excel'i gizli sayfalar | Üretim Ana Excel'inde gizli (hidden) sayfalar okunmaz; reçeteler yalnızca görünür sayfalardan. Görünür sayfada reçetesi olmayan mamuller (Yulaf Sütü Konsantresi, BARISTA BASE - YULAF BAZI) aktif BOM'suz kalır | `packages/db/src/import/uretim-bom.ts` |
