# MYND Eskiz

Tablet, telefon ve bilgisayarda aynı koddan çalışan mimari eskiz programı. BIM ya da DXF kat planını altlık alır; üzerine kalemle çizilir, tefriş eklenip çıkarılır, öneriler ve revizyonlar ayrı tutulur, Claude’dan yerleşim önerisi alınır.

![Tablette plan, kalemler ve bütün renkler](docs/ekran-tablet.png)

## Ekran

Tuval bütün pencereyi kaplar; araçlar kenarda ince şeritlerde durur.

- **Solda başlıklar:** Seç, Çiz, Yapı, Tefriş, Şekil, Silgi, Proje. Dokununca seçenekler buzlu bir dairede açılır; kalem ve duvar kalınlığı dairenin kenarındaki kadrandan ayarlanır, ayarlarken ortada çizginin gerçek boyda örneği görünür. Bütün renkler (14 aile, 4 ton) aynı anda ekrandadır. Daire tuvale dokunana kadar açık kalır; çizmeye başlayınca kapanır, şeritler geri çekilir.
- **Sağda katmanlar:** soldaki başlıklar gibi ekranın ortasında duran yalın simgeler. Çizilenin gittiği katman mavi dairedir ve adı yanında yazar. Dokununca katman seçilir: kalem oraya çizer, Tefriş ve Duvar katmanı da seçilebilir. Seçili katmana bir daha dokununca gizlenir; adına dokununca ya da basılı tutunca (farede sağ tık) altındaki çizimi gösteren buzlu bir kartta göster-gizle, koyuluk, kilit ve alt katmanlar açılır.
- **Katmanı taşıma:** simgeyi yukarı aşağı sürükle, sırası değişir; şeritte üstteki çizimde de üsttedir. Kendi katmanını bir grubun ortasına bırakınca içine girer, panelde dışarı sürükleyince çıkar. Klavyede Alt + ↑ / ↓.
- **Yerleşim seçenekleri:** Tefriş katmanının altında Yerleşim 1, 2, 3 açılır; boş ya da eldekinin kopyasıyla eklenir, şeritteki 1 2 3 ile geçilir. Aynı anda biri açıktır, yeni tefriş açık olana yerleşir; kapalı olanlar çıktıya, AI’a ve BIM’e gitmez. Kendi katmanların da birbirinin altına gruplanır.
- **Altta anahtarlar:** IZGARA (F7), YAKALA (F3), ALTLIK (F4: altlık planına yapışma), DİK (F8) ve çizim adımı (F9). Adım 5 cm’dir: duvar, çizgi ve tefriş 5 cm’nin katlarında ilerler; 1, 10, 25, 50, 100 ya da serbest seçilebilir.
- **Boy yazma:** duvar ya da çizgi çekerken `345` yazıp Enter’a bas; çizgi o yönde 345 cm olur.
- **Kopyalama:** Shift’e basıp sürükle ya da Ctrl+C, Ctrl+V (imlecin altına). Ctrl+X keser, Ctrl+D yanına çoğaltır, Ctrl+Shift+V aynı yere yapıştırır; öneriler ve yerleşimler arasında da çalışır.
- **Tuşlar:** K kalem, P kurşun, B kara kalem, M marker, U suluboya, F fosforlu, Ç çizgi, D duvar, A alan, O ölçü, N not, E silgi (yeniden E: nesne silgisi, dokunduğunu bütün siler), V seç, H kaydır, T tefriş ara, `.` ve `,` seçili tefrişi bir boy büyütür ya da küçültür, 0 sığdır, 3 üç boyut.

## Neler yapar

- **Kalemler:** kalem, kurşun (HB), kara kalem (6B), kömür, fırça, kesik uçlu marker, suluboya, fosforlu. Kuru kalemler taranmış kâğıt dokusuna basar; bastırdıkça koyulaşır, kalemi yatırınca yan yüzüyle tarar. Her kalem kendi rengini ve kalınlığını hatırlar. 56 hazır rengin yanına kendi renklerin eklenir.
- **Çizim:** çizgi, duvar, alan, ölçü, not. Çizginin sonunda beklersen düz çizgiye döner.
- **Kalem basıncı:** bastırdıkça çizgi kalınlaşır, kuru kalemler koyulaşır. Ayarlar’da Hafif, Normal, Sert ve Kapalı seçilir; yanındaki alanda kalemini denersin.
- **Parmak:** çizmez, tuvali kaydırır ve yakınlaştırır (Ayarlar’dan çizmeye açılabilir). İki parmakla dokunma geri alır, üç parmak yineler. S Pen düğmesine basılı tutunca kalem silgi olur.
- **Tefriş:** gerçek ölçülü semboller. Daireden ya da listeden sürüklenir; duvara yaslanır, kapı ve pencere duvarın içine oturur, kullanım payını ve çakışmayı gösterir.
- **İnsan ve ağaç:** beş insan duruşu ve beş ağaç türü. Planda sembolü durur, 3B’de elle çizilmiş gibi ayakta duran ve hep bakana dönen bir eskiz olur, tam üstten bakınca yeniden plan sembolüne döner. Aynı figürlerin dolu **silüetleri** plana, kesite ve görünüşe konur; görünüşte ayağı zemine yapışır.
- **Tefrişi çevirme:** seçili nesnenin çubuğundaki − ve + ikili koltuğu üçlüye, dört kişilik masayı altı kişiliğe çevirir. Ortadaki yazı bütün boyları ve biçimleri açar (köşe, U, yuvarlak, başı boş). Nesnenin duvara yaslı arkası yerinde kalır, genişlerken boş taraf seçilir, yer yetmezse kaç cm çakıştığı yazılır. BIM’den gelen tefriş de aynı yolla döner: BIM kimliği korunur, dışa aktarımda “update” olarak çıkar; masanın çevresindeki ayrı sandalyeler masaya katılır. Kenarından çekilen koltuk ve masa kişi sayısını kendisi bulur. ⇄ ile nesne başka bir tefrişle değiştirilir.
- **Merdiven:** düz, L, U, üç kollu ve döner. Çubuktaki `18 × 16,7 / 28` yazısı (rıht sayısı × rıht / basış) ölçü panelini açar: çıkılan yükseklik, rıht sayısı, basış, kol genişliği, kollara düşen rıht, kollar arası boşluk, sahanlık ya da dönel basamak, dönerde toplam dönüş ve iç yarıçap. Yükseklik BIM’den gelen kat yüksekliğiyle başlar. Biçim değişince ilk basamak yerinde kalır, kenarından çekince kol ya da basış uyar. Panel 2R + B değerini hesaplar; rıht 18’i aşarsa, basış 27’nin altına inerse ya da 2R + B 60–64 dışına çıkarsa uyarır. Bu sınırlar ön kontrol içindir, yürürlükteki imar ve yangın yönetmeliğiyle ayrıca karşılaştırılmalıdır. Ölçüler DXF’e yazı, BIM farkına `stairs` olarak geçer.
- **3B çizim:** plan ayağa kalkar, her yüzey bir kâğıt olur. Kalem değdiği duvara, zemine, eşyaya çizer; dokunulan yüzey tutulur, öne arkaya kaydırılır, karşısına geçilince ölçülü görünüş olur. Kapalı her biçim kütleye kalkar, duvarda niş ya da boydan boşluk açar. Çizginin noktaları X-Y-Z oklarıyla uzayda çekilir; cephe düzeni öbür katlara, yana ya da karşı cepheye kopyalanır. Göz hizasında çizgiler kaçış noktalarına oturur. Yön, gün ve saat seçilince gölge eskiz taramasıyla düşer. [Ayrıntı](docs/3B.md)
- **Eğri yüzey ve perde:** kavisli duvar düz kâğıt gibi açılır, 3B’de çizim duvarı sarar. Plandaki herhangi bir çizgi yukarı çekilince üstüne çizilecek eğri bir yüzey olur.
- **Bakışa aydınger:** kayıtlı bir 3B açının üstüne kâğıt serilir, perspektife serbestçe çizilir. O açıya dönünce çizim geri gelir; yapay zekâya altındaki yapıyla ve örttüğü BIM nesneleriyle gider.
- **Havada çizgi:** bir yüzeyde başlayıp öbüründe biten, boşlukta duran çizgi (korkuluk, saçak, gergi). Aynı çizgi ikinci bir açıdan çizilince iki bakış uzayda tek eğride birleşir.
- **Kesit ve görünüş:** 3B’de yeri senin seçtiğin, birlikte çalışan kesitler yapıyı pasta dilimi gibi açar. Ön, arka, sol, sağ görünüşler ile boy ve en kesiti hazırdır; BIM’de tanımlı kesitler adıyla gelir. Hepsinin üstüne ölçülü çizilir. X-Y-Z oklarıyla çizim yönü kilitlenir, göz hizasında W-A-S-D ile yürünür, bakışlar kaydedilir.
- **Proje düzeni:** klasör → proje → pafta (kat) → öneri (A, B, C…) → revizyon (R01, R02…). Öneriler ve revizyonlar üst üste bindirilip karşılaştırılır.
- **AI:** açık öneriyi görsel ve ölçülü metin olarak Claude’a verir; yüklemek için `.md` ve `.png` dosyası da indirir. Yanıt yeni öneri olarak açılır, kaynak öneri değişmez. Kurulu Windows programında bilgisayardaki Claude ve ChatGPT programları açık çizimi kendileri görür, önerilerini kendileri ekler. Tarayıcıda MYND Köprü, Claude Code üzerinden kendi hesabınla sorar; tablet ve telefon da eşitlemeyle o bilgisayara sorar. Köprü yoksa paylaşım menüsü ve pano yolu çalışır. [Bağlantı](docs/AI-KOPRU.md)
- **Çıktı klasörü:** dışa aktarılanlar ve BIM alışverişi tek klasörde toplanır; yer her bilgisayarda kendiliğinden bulunur, Ayarlar’dan değişir. [Kural](docs/AI-KOPRU.md#çıktı-klasörü)
- **BIM:** MYND BIM paketini açar; paket yapının gövdelerini taşıyorsa eğri duvar, çatı ve üst katlar olduğu gibi 3B gelir ve **Bütün yapı** paftası açılır. Köprü açıkken BIM’den atılan proje kendiliğinden listede belirir, **BIM’e geri ver** önerinin farkını, görselini ve isteğini BIM’in okuyacağı klasöre koyar. [Aktarım biçimi](docs/BIM-AKTARIM.md)
- **Dosya:** DXF ve eski eskiz HTML’i açar; ölçekli PDF, PNG ve DXF verir.
- **Hesap ve eşitleme:** Google ile girilir, her cihazda aynı projeler kendiliğinden görünür; çizimler kişinin kendi Google Drive’ında durur, internetsiz de çizilir. Aynı cihazda her hesabın çizimleri ayrıdır. [Kurulum](docs/GOOGLE-DRIVE.md)

## Kurulum

İki dosya yeter:

- **Windows:** `MYND-Eskiz-Kur.exe`. Yönetici izni istemez. Dosya imzalı olmadığından Windows ilk açılışta uyarır: **Ek bilgi → Yine de çalıştır**.
- **Android tablet ve telefon:** `MYND-Eskiz.apk`. Dosyaya dokun, tarayıcıya ya da dosya uygulamasına **bilinmeyen uygulama yükleme** iznini ver, **Yükle** de.

Yeni sürüm eskisinin üstüne kurulur, çizimler yerinde kalır. **Android’de uygulamayı kaldırmak ya da verilerini temizlemek o cihazdaki çizimleri siler**; Google ile girdiysen Drive’dan geri gelir, girmediysen önce **Ayarlar → Bütün projeleri yedekle** de.

Tarayıcıdaki ya da claude.ai’deki çizimler programa kendiliğinden geçmez: orada **Bütün projeleri yedekle**, programda **Yedekten geri yükle**.

Program internetsiz açılır. Cihazlar arasında eşitleme için [Google girişi](docs/GOOGLE-DRIVE.md) gerekir.

Kendin derlemek için `npm run kabuk`; gerekenler [kabuk/yap.mjs](kabuk/yap.mjs) başında yazar. `.apk` güncellemeleri hep aynı anahtarla imzalanır; anahtar bu depoda durmaz.

### Tarayıcıdan kurmak

iPhone, iPad ve Mac için ya da dosya dağıtmadan kurmak için program bir web adresinde de yayınlanabilir. Adresi Chrome ya da Edge ile aç, **Cihaza yükle**’ye bas.

Yayın için bir `https://` adresi gerekir. Bu depoda GitHub Pages iş akışı hazırdır, kendiliğinden çalışmaz. GitHub, elle çalışan iş akışını ancak kod ana dalda (`main`) olunca gösterir:

1. **Settings → Pages → Source: GitHub Actions**
2. **Actions → Yayınla → Run workflow**
3. Google girişi için [istemci kimliği](docs/GOOGLE-DRIVE.md#bir-kez-yapılacaklar) alınır, sonra 2. adım bir kez daha çalıştırılır

Yayınlanan yalnızca programdır. Çizimler bu depoya ya da siteye gitmez; cihazda ve bağlanırsan senin Google Drive’ında durur.

Bilgisayarda denemek için (ilk ekranda iki örnek proje hazırdır):

```
cd /d F:\01_MYND\MYND_Eskiz_Program
npm install
npm run dev
```

## Gizlilik

- Çizimler cihazın tarayıcı deposunda tutulur. Eşitleme açılmadıkça dışarı çıkmaz.
- API anahtarları yalnızca girildiği cihazda kalır, eşitlenmez, yedeğe girmez.
- “AI’a sor” yalnızca açık önerinin görselini ve ölçülerini, sen gönderince, seçtiğin servise yollar.
- Bu depo herkese açıktır: müşteri projesi, adres ya da yedek dosyası ekleme. `ornekler/` içindeki konut uydurmadır.

## Geliştirme

| Komut | İş |
| --- | --- |
| `npm run dev` | Geliştirme sunucusu |
| `npm test` | Çekirdek, eşitleme ve biçim testleri |
| `npm run build` | `dist/`: kurulabilir uygulama |
| `npm run e2e` | Tarayıcı testleri (önce `build`; Playwright ister) |
| `npm run kabuk` | `dist-kabuk/`: Windows kurulum dosyası ve Android uygulaması |
| `npm run build:tek` | `dist-tek/index.html`: claude.ai yayını için tek dosya |

| Klasör | İçerik |
| --- | --- |
| `src/core` | Veri modeli, birleştirme, geometri, tefriş, BIM, DXF, AI biçimi. Ekrandan bağımsız. |
| `src/canvas` | Tuval, giriş, yakalama, çizim |
| `src/uc` | 3B: kamera, sahne (three.js), yüzeye çizim |
| `src/sync` | Eşitleme motoru; Drive, klasör ve claude.ai bağdaştırıcıları |
| `src/ui` | Arayüz |
| `kabuk` | Windows ve Android kabukları; sayfayla `src/kabuk.ts` üzerinden konuşurlar |
| `tests/kabuk` | Kurulu programı gerçek Windows’ta ve sanal Android’de deneyen betikler (GitHub’da **Program** işi) |

Koordinatlar cm, y yukarı: BIM ve DXF ile aynı. Her kayıt kendi saatini taşır; hiçbir cihaz başkasının dosyasına yazmaz, bu yüzden aynı anda çalışmak çakışma üretmez.

## Kaynaklar

Kâğıt dokuları MyPaint’in kamuya açık (CC0 1.0) arka planlarından işlendi: `kagit-ince` Ramón Miranda’nın “HR_PastelPaper 01”, `kagit-kaba` MrMamurk’un “c_3” taramasından.
