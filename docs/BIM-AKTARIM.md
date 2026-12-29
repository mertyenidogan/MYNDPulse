# MYND BIM ⇄ MYND Eskiz

BIM kat planını tek bir JSON dosyasıyla verir. Eskiz bunu altlık olarak açar, tefrişi düzenlenebilir nesneye çevirir. Onaylanan öneri BIM’e fark dosyası olarak döner.

```
MYND BIM ──  F:\outputs\<KOD>_<REV>.mynd-bim.json  ──▶ Eskiz: her kat bir pafta
MYND BIM ◀──  <KOD>_<PAFTA>_<ÖNERİ>.bim.json       ── Eskiz: onaylanan öneri
```

- Şema: [`mynd-bim-exchange.schema.json`](mynd-bim-exchange.schema.json)
- Örnek: [`../ornekler/ornek-konut.mynd-bim.json`](../ornekler/ornek-konut.mynd-bim.json)

## BIM’den eskize

```json
{
  "format": "mynd-bim-exchange",
  "version": 1,
  "units": "cm",
  "source": { "app": "MYND BIM", "file": "PROJE.mynd", "revision": "R07", "exportedAt": "2026-12-01T09:00:00Z" },
  "project": { "name": "Örnek konut", "code": "ORNEK-01", "guid": "…" },
  "levels": [{
    "guid": "…", "name": "Zemin kat", "elevation": 0, "height": 300,
    "walls":     [{ "guid": "…", "a": [0, 0], "b": [1200, 0], "thickness": 20, "type": "Dış duvar 20" }],
    "openings":  [{ "guid": "…", "kind": "door", "wall": "…", "at": [350, 440], "width": 90, "hinge": "left", "side": 1 }],
    "columns":   [{ "guid": "…", "outline": [[0, 0], [50, 0], [50, 25], [0, 25]] }],
    "rooms":     [{ "guid": "…", "no": "Z01", "name": "Salon", "outline": [[10, 10], [555, 10], [555, 435], [10, 435]] }],
    "furniture": [{ "guid": "…", "type": "Üçlü koltuk", "at": [55, 200], "angle": 90, "width": 220, "depth": 90 }],
    "axes":      [{ "name": "A", "a": [-60, 0], "b": [1260, 0] }]
  }]
}
```

Zorunlu kurallar:

| Konu | Kural |
| --- | --- |
| Koordinat | Kat düzleminde x sağa, y **yukarı**. Bütün katlar aynı başlangıç noktasını kullanır. |
| Birim | `cm`, `mm` ya da `m`; dosyanın tamamında aynı. Alan her zaman m². |
| Açı | Derece, saat yönünün tersine. |
| `guid` | Nesne BIM’de durdukça değişmez. Yenileme ve geri dönüş buna dayanır. |
| Duvar | `a`–`b` eksendir. Köşe birleşimleri çözülmüş sınırı `outline` ile verebilirsin. |
| Boşluk | `at` duvar eksenindeki orta nokta. `hinge`: `left` a ucuna, `right` b ucuna yakın kasa. `side`: a’dan b’ye bakarken sola açılan `1`, sağa açılan `-1`. |
| Tefriş | `at` nesnenin ortası; açı 0 iken arkası +y, önü -y. `type` BIM’deki aile adı olabilir; Türkçe adlar kütüphaneyle eşlenir, eşleşmeyen nesne kendi ölçüsünde adıyla çizilir. |

İsteğe bağlı: `stairs`, `lines`, `texts`, `underlays`. Ayrıntılar şemada.

Ne olur:

- Aynı `project.code` ve aynı kat ikinci kez açılırsa yalnızca altlık yenilenir; öneriler, revizyonlar ve çizimler durur.
- Eski altlık silinmez, o altlıkla alınmış revizyonlar eskisi gibi görünür.
- Ölçüsü eksik nesne sessizce atlanmaz: kaç nesnenin alınmadığı kat adıyla söylenir.

## Eskizden BIM’e

**Dışa aktar → BIM’e geri ver** açık önerinin, dayandığı BIM altlığına göre farkını verir. Uyumlu bir BIM okuyucusu şunu uygular:

```json
{
  "format": "mynd-eskiz-bim-delta", "version": 1, "units": "cm", "yUp": true,
  "project": { "name": "Örnek konut", "code": "ORNEK-01" },
  "level": { "guid": "…", "name": "Zemin kat" },
  "basedOn": { "file": "PROJE.mynd", "revision": "R07" },
  "proposal": { "name": "B", "revision": "R02", "status": "onay" },
  "furniture": [
    { "op": "update", "guid": "…", "type": "koltuk-uclu", "at": [360, 300], "angle": 90, "width": 220, "depth": 90, "mirrored": false },
    { "op": "add", "id": "…", "type": "lavabo", "at": [700, 412.5], "angle": 0, "width": 60, "depth": 45, "mirrored": false },
    { "op": "delete", "guid": "…", "type": "puf", "name": "Puf" }
  ],
  "stairs": [{ "op": "add", "id": "…", "shape": "U", "height": 300, "risers": 18, "riser": 16.67, "tread": 28, "width": 110, "flights": [9, 9], "winders": false, "gap": 10, "landing": 110, "at": [420, 260], "angle": 0, "mirrored": false, "outline": [[305, 93], [305, 427], …], "lines": [[[305, 121], [415, 121]], …], "up": [[360, 107], [360, 372], [480, 372], [480, 93]] }],
  "walls": [{ "op": "add", "id": "…", "points": [[250, 200], [250, 60]], "thickness": 10, "closed": false }],
  "areas": [], "notes": []
}
```

`stairs`, eskizde ölçüsüyle kurulan merdivenlerdir; `furniture` içinde ayrıca geçmez. `shape`: `straight`, `L`, `U`, `three-flight`, `spiral`. `height` çıkılan yükseklik, `risers` rıht sayısı, `riser` rıht yüksekliği, `tread` basış, `width` kol genişliği, `flights` kollardaki rıht sayısıdır. `winders` köşelerin sahanlık yerine dönel basamakla dönüldüğünü, `gap` kollar arası boşluğu, `landing` sahanlık derinliğini söyler. Döner merdivende `angle` yine nesnenin plandaki açısıdır; toplam dönüş `turn`, göbek yarıçapı `inner` alanındadır. BIM merdiveni bu değerlerden kendi nesnesi olarak kurabilir; kuramazsa plan koordinatındaki `outline` (dış çizgi), `lines` (basamak çizgileri) ve `up` (çıkış hattı, alttan üste) olduğu gibi çizilir.

BIM tarafında uygulamadan önce `basedOn.revision` modelin güncel revizyonuyla karşılaştırılmalı ve `proposal.status` değeri `onay` olmayan dosya için kullanıcıya sorulmalı. Eskiz, BIM duvarlarını değiştirmez; yalnızca yeni duvar önerir.

## BIM programına eklenecek düğme

“Eskize gönder”: seçili katları yukarıdaki biçimde `F:\outputs` klasörüne yazar. Dosya adı `<KOD>_<REV>.mynd-bim.json`. Yazdıktan sonra dosyayı şemayla doğrulamak, eksik alanı BIM tarafında yakalar.
