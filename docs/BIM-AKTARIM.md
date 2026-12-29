# MYND BIM ⇄ MYND Eskiz

BIM kat planını tek bir JSON dosyasıyla verir. Eskiz bunu altlık olarak açar, tefrişi düzenlenebilir nesneye çevirir. Onaylanan öneri BIM’e fark dosyası olarak döner.

```
MYND BIM ──  gelen\<KOD>.mynd-bim.json  ──▶ Eskiz: her kat bir pafta
MYND BIM ◀──  <KOD>_<PAFTA>_<ÖNERİ>.bim.json       ── Eskiz: onaylanan öneri
```

- Şema: [`mynd-bim-exchange.schema.json`](mynd-bim-exchange.schema.json)
- Örnek kat: [`../ornekler/ornek-konut.mynd-bim.json`](../ornekler/ornek-konut.mynd-bim.json)
- 3B gövdeli örnek yapı: [`../ornekler/ornek-yapi.mynd-bim.json`](../ornekler/ornek-yapi.mynd-bim.json). `node scripts/ornek-yapi.mjs` yeniden üretir; `node scripts/ornek-yapi.mjs 8 buyuk.json` hız denemesi için sekiz katlısını yazar.

## BIM’den eskize

```json
{
  "format": "mynd-bim-exchange",
  "version": 1,
  "units": "cm",
  "source": { "app": "MYND BIM", "file": "PROJE.mynd", "revision": "R07", "exportedAt": "2026-12-01T09:00:00Z" },
  "project": { "name": "Örnek konut", "code": "ORNEK-01", "guid": "…" },
  "sections": [{ "guid": "…", "name": "A", "a": [-60, 640], "b": [1260, 640], "look": [0, 1] }],
  "levels": [{
    "guid": "…", "name": "Zemin kat", "elevation": 0, "height": 300,
    "walls":     [{ "guid": "…", "a": [0, 0], "b": [1200, 0], "thickness": 20, "type": "Dış duvar 20" }],
    "openings":  [{ "guid": "…", "kind": "door", "wall": "…", "at": [350, 440], "width": 90, "sill": 0, "height": 210, "hinge": "left", "side": 1 }],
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
| `project.north` | İsteğe bağlı. Kuzeyin plandaki yönü, `[x, y]`: `[0, 1]` yukarı, `[1, 0]` sağ. Eskizin güneş ve gölgesi bunu kullanır. |
| `project.location` | İsteğe bağlı. `{ "lat": 41.01, "lon": 28.98, "name": "Arsa", "utcOffset": 3 }`. Kuzey ya da yer eskizde elle değiştirildiyse yeni aktarım onu ezmez. `utcOffset` verilmezse Türkiye’de 3, başka yerde boylamdan bulunur ve eskizde “tahmini” yazar; yaz saati uygulayan yerde saat farkını sen ver. |
| `guid` | Nesne BIM’de durdukça değişmez. Yenileme ve geri dönüş buna dayanır. |
| Duvar | `a`–`b` eksendir. Köşe birleşimleri çözülmüş sınırı `outline` ile verebilirsin. |
| Boşluk | `at` duvar eksenindeki orta nokta. `hinge`: `left` a ucuna, `right` b ucuna yakın kasa. `side`: a’dan b’ye bakarken sola açılan `1`, sağa açılan `-1`. `sill` bitmiş döşemeden parapet, `height` boşluğun kendi yüksekliği; 3B görünüm bunlarla açılır, yoksa tipik değer kullanılır. |
| Tefriş | `at` nesnenin ortası; açı 0 iken arkası +y, önü -y. `type` BIM’deki aile adı olabilir; Türkçe adlar kütüphaneyle eşlenir, eşleşmeyen nesne kendi ölçüsünde adıyla çizilir. |

İsteğe bağlı: `sections`, `stairs`, `lines`, `texts`, `underlays`, `solids`. Ayrıntılar şemada.

### Kesit ve görünüşler: `sections`

BIM’de tanımlı kesitler paketin en üstünde, `levels` ile yan yana verilir ve her katın eskizinde görünür. Tek kata özel olanlar o katın içinde de `sections` olarak yazılabilir.

| Alan | Kural |
| --- | --- |
| `guid` | Kesitin değişmeyen kimliği. Kesitin üstüne çizilen eskiz buna bağlanır; kesit BIM’de kayarsa çizim onunla gider. |
| `name` | Kısa ad: `A`, `B-B`. |
| `kind` | `section` (varsayılan) ya da yapıyı kesmeyen dış görünüş için `elevation`. |
| `a`, `b` | Kesit çizgisinin plandaki iki ucu. |
| `look` | Bakış yönü, `[x, y]`. Uzunluğu önemsizdir. |
| `depth` | Görünen derinlik. Verilmezse arkadaki her şey görünür. |

Kırıklı kesitte en uzun parça verilir; eskiz tek düzlemle keser. Eskizde bu kesitlerin yeri ve yönü değiştirilemez, kopyası alınıp o oynatılır.

### 3B yapı: `solids`

`solids` verilirse eskizin 3B görünümü BIM’in kendi gövdelerini gösterir: döşeme, çatı, kiriş, eğik ve yay duvar, korkuluk. Verilmezse 3B, planın yükseltilmesiyle kurulur. İkisi birlikte de olur: `guid` değeri `solids` içinde geçen duvar, kolon ve merdiven gövdesinden, öbürleri plandan çizilir.

```json
"solids": [
  { "guid": "<duvarın kimliği>", "kind": "wall", "name": "Dış duvar 20",
    "positions": [0, 0, 0,  1200, 0, 0,  1200, 0, 300,  0, 0, 300, …],
    "triangles": [0, 1, 2,  0, 2, 3, …] },
  { "guid": "…", "kind": "roof", "part": "2", "name": "Çatı", "positions": […], "triangles": […] }
]
```

| Alan | Kural |
| --- | --- |
| `guid` | Gövdenin ait olduğu BIM nesnesi. Duvarda `walls` içindekiyle aynı kimlik. |
| `kind` | `wall`, `column`, `beam`, `slab`, `floor`, `ceiling`, `roof`, `stair`, `railing`, `door`, `window`, `glass`, `other`. |
| `part` | Bir nesnenin birden çok gövdesi varsa parçanın değişmeyen adı. |
| `positions` | `x, y, z` art arda. `x, y` planla aynı; `z` **bu katın bitmiş döşemesinden** ölçülür, taşıyıcı döşemenin üstü bu yüzden eksi olabilir. |
| `triangles` | `positions` içindeki nokta sıraları, üçer üçer; dışarıdan bakınca saat yönünün tersine. |

- Duvar gövdesinde kapı ve pencere boşluğu **açılmış** gelir. Kanat ve camı eskiz `openings` listesinden kurar; BIM kendi kanadını verecekse `door`, `window` ya da `glass` gövdesinin `guid` değeri boşluğun kimliği olur.
- Her nesne tek kata yazılır. Bir plan birden çok katta kullanılıyorsa kat başına ayrı `levels` öğesi verilir; nesne kimlikleri aynı kalabilir.
- Tefriş gövde olarak verilmez: `furniture` listesinden gelir ve eskizde değiştirilebilir kalır.
- Birden çok katta `solids` varsa eskiz ayrıca **Bütün yapı** paftası açar: katlar kotlarına (`elevation`) oturur, cepheye ve çatıya çizilebilir. Bu paftanın farkında `level.guid` değeri `bina` olur, `z` en alt katın değil projenin sıfır kotundan ölçülür ve her `sketches` öğesi nesnenin katını `level` alanında taşır.
- Toplam üçgen sayısı 400.000’i geçmemeli; geçerse eskiz açar ama yavaşlayacağını söyler. Yuvarlak yüzeyde 10–15 derecelik dilimler yeter.

Aynı düzlemdeki üçgenler tek yüz sayılır ve kalem bu yüzü kâğıt gibi kullanır. Duvarın iki ana yüzü gövdeden de gelse `a` ve `b` adını korur; bu yüzden gövdesiz aktarımda duvara çizilen eskiz, gövdeli aktarımda da yerindedir.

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

`areas` plandaki alanlardır: yükseltilen kütlede `height`, içeri oyulan niş ya da boşlukta `depth` vardır; ikisi de yoksa düz alandır. `stairs`, eskizde ölçüsüyle kurulan merdivenlerdir; `furniture` içinde ayrıca geçmez. `shape`: `straight`, `L`, `U`, `three-flight`, `spiral`. `height` çıkılan yükseklik, `risers` rıht sayısı, `riser` rıht yüksekliği, `tread` basış, `width` kol genişliği, `flights` kollardaki rıht sayısıdır. `winders` köşelerin sahanlık yerine dönel basamakla dönüldüğünü, `gap` kollar arası boşluğu, `landing` sahanlık derinliğini söyler. Döner merdivende `angle` yine nesnenin plandaki açısıdır; toplam dönüş `turn`, göbek yarıçapı `inner` alanındadır. BIM merdiveni bu değerlerden kendi nesnesi olarak kurabilir; kuramazsa plan koordinatındaki `outline` (dış çizgi), `lines` (basamak çizgileri) ve `up` (çıkış hattı, alttan üste) olduğu gibi çizilir.

### Yüzey çizimleri

`sketches` eskizin kendisidir: plana ve 3B’de yüzeylere çizilenler. BIM bunları nesnesinin üstünde gösterebilir, istenen revizyonu doğru elemana bağlar.

```json
"sketches": [
  { "surface": "plan", "items": [{ "id": "…", "kind": "line", "color": "#D7262B", "closed": false, "points": [[100, 200], [340, 200]] }] },
  { "surface": "y-15jj…", "name": "Duvar", "guid": "<duvarın BIM kimliği>", "face": "a", "offset": 0, "room": "Salon",
    "origin": [1200, 435, 0], "u": [-1, 0, 0], "v": [0, 0, 1],
    "items": [
      { "id": "…", "kind": "stroke", "tool": "kalem", "color": "#D7262B", "width": 2.4, "points": [[905, 88], [1010, 88]], "world": [[295, 435, 88], [190, 435, 88]] },
      { "id": "…", "kind": "mass", "name": "Raf", "height": 25, "points": [ … ], "world": [ … ] }
    ] },
  { "surface": "space", "items": [{ "id": "…", "kind": "curve3d", "color": "#D7262B", "width": 3, "length": 314,
    "world": [[70, 435, 95], [200, 380, 88], [340, 345, 0]], "from": { "name": "Duvar", "guid": "<kimlik>", "face": "a" }, "to": { "name": "Zemin" } }] }
]
```

| Alan | Anlamı |
| --- | --- |
| `guid` | Yüzün ait olduğu BIM nesnesi; çizim BIM’de tanımlı bir kesitin üstündeyse kesitin kimliği. Eskizde eklenen nesnenin yüzüyse yerine `element` gelir; serbest düzlemde, görünüşte ve eskizde açılan kesitte ikisi de yoktur. |
| `level` | Yalnız **Bütün yapı** paftasında: nesnenin katı. Aynı nesne kimliği birden çok katta geçebildiği için gerekir. |
| `face` | Duvarda `a`: a’dan b’ye bakarken sağdaki yüz, `b`: soldaki yüz, `u0`/`u1` uçlar, `ust` üstü. Ardından gelen `o:<kimlik>` boşluğun kendi yüzüdür. |
| `space` | Yüzeye bağlı olmayan, havada duran çizgiler (korkuluk, saçak, gergi). Yalnız `world` taşır; `from` ve `to` uçlarının değdiği nesnedir, boşta kalan uç yazılmaz. |
| `lost` | `true` ise yüz artık yoktur (nesne silinmiş ya da bölünmüş); çizim uzayda çizildiği yerdedir, `guid` eski kimliktir. |
| `origin`, `u`, `v` | Yüzün düzlemi. Nokta = `origin` + `points[0]`·`u` + `points[1]`·`v`. |
| `curve` | Yalnız eğri yüzeyde (`face`: `ser0`, `ser1`…; perdede `ser`): taban çizgisinin noktaları. `points[0]` bu çizgi boyunca, `points[1]` `v` yönünde ölçülür; `origin` ve `u` yalnız başlangıcı gösterir. Kesin yer için `world` okunur. |
| `curtain` | Yükseltilmiş çizgi: `points` ekranda görünen tabanı (elle çizildiyse yumuşatılmış hâli), `closed` ucu ucuna geldiyse, `height` çizildiği yüzeyden ne kadar çıktığıdır (eksi ise öbür yana). |
| `offset` | Çizimin yüzden kaç cm önde (+) ya da arkada (−) durduğu; `origin` bunu içerir. |
| `world` | Aynı noktaların `x, y, z` karşılığı; `z` bu katın bitmiş döşemesinden ölçülür. Duvar bu arada çevrildiyse ya da bölündüyse doğru yer budur. |
| `view` | Yalnız kayıtlı bakışın üstüne çizilen aydıngerde (`face`: `bakış`): `eye` göz, `target` bakılan nokta, `up` yukarı yön, `fov` düşey görüş açısı (derece), `aspect` en / boy. Çizim bir yüzeye ait değildir; `world` kâğıdın üstündeki yerdir, işaretin yapıdaki yeri `eye`’dan o noktaya giden ışının üstündedir. |
| `behind` | Aydıngerdeki her çizginin (`items[].id`) ardında kalan yüzler, en çok örtülenden başlayarak: `guid` ya da `element`, `face`, değdiği yerin `min` ve `max` köşesi. |
| `kind` | `stroke`, `line`, `area`, `mass` (`height`: yüzeyden çıkma), `niche` ve `opening` (aşağıda), `dimension`, `note`; `space` içinde `curve3d`. |
| `niche`, `opening` | Yüzden içeri oyulan biçim: `points` kenarı, `depth` derinliği. `opening` gövdeyi delip geçer, `depth` kalınlığıdır. Oyulan nesne aynı kaydın `guid` ya da `element` alanındadır; BIM’de duvar boşluğu olarak açılabilir. |

BIM tarafında uygulamadan önce `basedOn.revision` modelin güncel revizyonuyla karşılaştırılmalı ve `proposal.status` değeri `onay` olmayan dosya için kullanıcıya sorulmalı. Eskiz, BIM duvarlarını değiştirmez; yalnızca yeni duvar önerir.

## MYND BIM’deki iki komut

Dosyalar tek klasörden geçer. MYND Köprü açıksa eskiz klasörü birkaç saniyede bir kendisi okur; değilse dosya **Dosya aç** ile elle açılır.

```
<çıktı klasörü>\gelen\<KOD>.mynd-bim.json         BIM yazar, eskiz okur
<çıktı klasörü>\donen\<KOD>_<PAFTA>_<ÖNERİ>\      eskiz yazar, BIM okur
    fark.bim.json   uygulanacak fark ve yüzey çizimleri
    eskiz.png       plan, 3B görünüm ve yüzey görünüşleri
    istek.md        yapay zekâya verilecek metin
```

Eskiz tarafında:

- Gelen dosya bildirimle duyurulur ve proje listesinin üstünde bekler; **Aç** deyince içe alınır. Aynı proje yeniden gelirse altlık yenilenir, öneriler durur, açık pafta değişmez.
- **Proje → Dışa aktar → MYND BIM** altında “BIM’de ne değişsin?” yazılır, **BIM’e geri ver** paketi `donen` klasörüne koyar. Klasördeki `fark.bim.json` en son yazılır: o dosya görünüyorsa paket tamdır. Aynı öneri yeniden verilirse aynı klasör yenilenir.
- Tablette ve telefonda aynı düğme çalışır: paket eşitleme üzerinden köprülü bilgisayara iner, klasöre o yazar. Tabletteki proje listesi gelen dosyaları göstermez; BIM’den gelen proje bilgisayarda açılınca eşitlemeyle tablete de düşer.
- Köprü yoksa **Dosya indir** aynı üç dosyayı verir.

Klasörün yeri bilgisayardan bilgisayara değişir ve [eskizin ayarlarından seçilir](AI-KOPRU.md#çıktı-klasörü). MYND BIM yolu sabit yazmaz, her aktarımda kullanıcı klasöründeki `.mynd-eskiz.json` dosyasından okur (Windows’ta `%USERPROFILE%\.mynd-eskiz.json`):

```json
{ "klasor": "F:\\outputs\\eskiz", "gelen": "F:\\outputs\\eskiz\\gelen", "donen": "F:\\outputs\\eskiz\\donen", "cikti": "F:\\outputs\\eskiz\\cikti" }
```

Dosyayı köprü her başladığında ve klasör her değiştiğinde yazar. Dosya yoksa köprü o bilgisayarda hiç açılmamıştır; BIM kullanıcıya MYND Köprü’yü başlatmasını söyler.

**Eskize At**

1. Açık projenin katlarını yukarıdaki biçimde yazar; varsayılan bütün katlar, istenirse yalnız seçili katlar.
2. `source.revision` her aktarımda bir artan sayıdır (`E01`, `E02`…) ve proje dosyasında saklanır. Eskiz farkı bu numarayla geri verir.
3. Önce geçici ada yazar, bitince `gelen` klasöründeki asıl ada taşır; eskiz yarım dosya okumaz.
4. Yazmadan önce dosyayı şemayla doğrular. Eksik kalan nesneyi sayısıyla söyler.

**Eskizden Al**

1. `donen` klasöründeki paketleri listeler: pafta, öneri, durum, tarih.
2. `basedOn.revision` projenin son aktarım numarasından eskiyse ya da `proposal.status` `onay` değilse uygulamadan önce söyler.
3. Farkı satır satır gösterir: eklenen, değişen, silinen. Kullanıcı satır seçebilir.
4. Seçilenleri **tek geri alma adımı** olarak uygular. `add` satırındaki `id` nesnede saklanır; aynı paket ikinci kez gelirse yenisi eklenmez, var olan güncellenir.
5. `sketches` çizimlerini modelin üstünde ayrı, kapatılabilir bir katman olarak gösterir. Duvar kaydırma, cephe değişikliği gibi çizimle anlatılan revizyon buradan okunur; yapay zekâ çizimi `guid` ve `world` ile doğru elemana bağlar.
