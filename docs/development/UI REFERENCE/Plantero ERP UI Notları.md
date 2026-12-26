Plantero ERP UI Notları

> Bu döküman Plantero ERP'sindeki UI eksenini anlatır. UI tasarımının nasıl olması gerektiğine dair detaylar barındırır. UI'da örnek/referans olarak verilen tasarımdan nelerin alınacağına, alınmayacağına dair bilgiler barındırır.

# UI Tasarımı

UI özetle oldukça basic bir tasarım olacak. Light/Dark moda sahip olacak UI, plain renkler, ince strokelar ile ayrılmış konteynerler, UI'dan ayrışan kontrast CTA'lar olur.

## UI Referansı için verilen tasarımlar

Bu referanslardaki görsel dil, UI tasarımı tamamıyla ERP'de sürdürülmelidir, kullanılmalıdır. Bizde olan sayfa, içerik, konteynerlere uyarlanmalı.

## Buton ektileşimleri ve Animasyonlar

- Search'deki press animasyonu (Scale) çok gereksiz. Tabii burda bi press animasyonu olsun bence ama bunun scale olmasını istemiyorum. 
- Butonlardaki scale animasyonu çok abartılı, bunun yerine butonlarda değer olarak daha düşük bir scale (0,2'lik) daha iyi olabilir.
- Seçili konumda olabilen elemanlar (eğer varsa) rengin dışında hare ile de highlight olmalı (ilgili konteynerin etrafında 6pt kalınlığında buton renginde 35% opaklıkta bir hare, buton şekli dışı stroke gibi)
- Side menü expand/collapse olması width animasyonlu olmalı. Aynı zamanda (sadece webde olmalı) side menü'nün kenarında tutarak genişip daraltabilmeliyiz (expand/collapse yapma bu şekilde de çalışmalı. Collapsed dışında expanded durumdaki genişlik ise değiştirilebilmeli. Maksimum bir genişlil set edilmeli burada web'e uygun, aşırı fazla genişletilememeli)
- Expandable menü başlıklarının collapse/expand hareketi de animasyonlu olmalı. Buradaki chevron şekilleri de animasyonlu hareket etmeli.
- Tüm hoverlar 200ms animasyonlu olmalı (renk, opaklık değişimleri şuanda aniden oluyor. Bunlar 200ms ile değişmeli yumuşak şekilde)
- Listelerde sütun aralıkları tutularak çekilip değiştirilebilmeli. Sütünlar bu sayede genişletilip daraltılabilmeli (min max olacak şekilde tabii). Sütun aralarındaki bu tutuş yapılacak çizgiler gözükmemeli, sütün satırı üzerinde, bu aralıklara geldiğimizde yumuşak şekilde ortaya çıkmalı (aynı zamanda yumuşak şekilde yok olmalı/gizlenmeli).
