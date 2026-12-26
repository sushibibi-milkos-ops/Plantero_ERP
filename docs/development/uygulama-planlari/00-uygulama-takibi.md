# Uygulama takibi

[Plantero ERP spec'inin](../plantero-erp-spec.md) hangi sırayla uygulandığını ve her adımın durumunu gösterir. Sıra 24 Aralık 2026'da onaylandı. Spec'in 13. bölümündeki sıra öneriydi, uygulamada bu tablo geçerlidir.

## Adımlar

| No | Adım | Durum | Başlamak için gereken | Plan |
| --- | --- | --- | --- | --- |
| 1 | Menü ve riskli davranışlar | Denemede | Yok | [Plan](01-menu-ve-riskli-davranislar.md) |
| 2 | Yanlış rakamlar (nakit akışı, net ciro) | Denemede | Yok | [Plan](02-yanlis-rakamlar.md) |
| 4 | UI ve animasyonlar (görsel yön) | Denemede | Yok | [Plan](04-ui-ve-animasyonlar.md) |
| 4.1 | Etkileşim ve hareket (UI notlarındaki 7 madde) | Denemede | Yok | [Plan](04-1-etkilesim-ve-hareket.md) |
| 3 | Ana Sayfa | Uygulanıyor | 1 ve 2. adımlar, görsel yön | [Plan](03-ana-sayfa.md) |
| 5 | B2B ve numune | Bekliyor | B2B ve numune spec'i, görsel yön | Yazılmadı |
| 6 | Giriş, davet ve yetkiler | Bekliyor | Veri tabanı değişikliği onayı, e-posta bağlantısı | Yazılmadı |
| 7 | Kanal siparişleri (Shopify ile başlar) | Bekliyor | Shopify erişimi | Yazılmadı |
| 8 | Üretim, lot ve stok | Bekliyor | Üretim ekibinin yanıtları | Yazılmadı |
| 9 | Satın alma, mal kabul ve onaylar | Bekliyor | Mal kabul ve fatura kuralının onayı | Yazılmadı |

Satırlar uygulama sırasındadır. UI adımı 25 Aralık 2026'da öne alındı, planlar numaralara atıf yaptığı için numaralar değişmedi.

Finansın kalan kısmı (faturalar, tahsilat ve ödemeler) BizimHesap'ın yanıtına bağlıdır. Yanıt gelince sıraya eklenir.

**Durumlar:** Bekliyor, Sırada, Plan onayda, Uygulanıyor, Denemede, Tamamlandı.

## Nasıl ilerlenir?

1. Planlar toplu yazılmaz. Her plan, sırası gelince bu klasöre ayrı bir döküman olarak eklenir, örneğin `01-menu-ve-riskli-davranislar.md`.
2. Plan onaylanmadan uygulama başlamaz.
3. Planda kapsam, yapılacaklar, varsayımlar ve kabul ölçütleri bulunur. Küçük adımlarda bir sayfayı geçmez.
4. Alınan kararlar, kontrol sonuçları ve kalan riskler aynı plana işlenir.
5. Adım, tarayıcı ve telefon denemesinden sonra tamamlanmış sayılır. Sonraki adıma ondan sonra geçilir.
