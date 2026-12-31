# MYND Pulse widget

Pulse'taki işleri Windows masaüstünde gösterir. Üç görünümü var: **Özet**, **Normal**, **Detaylı**.

- İki biçimi var, sağ tıkla değişir: **Masaüstüne yazılmış** (zemin yok, yalnız yazı; rengi duvar kâğıdına göre seçilir, boş yerleri tıklamayı masaüstüne geçirir) ve **Kart**.
- Projelerin ilerlemesi ve teslimleri, işler, bugünkü toplantılar, sunucudaki yeni dosyalar.
- Görev ekler, tamamlar, yarına ya da seçilen güne alır, siler. Her değişiklik geri alınabilir.
- Tek satırdan ekler: `Elektrik projesini sor #SHL yarın 15:00`. `#` yazılmazsa iş kişisel listeye gider.
- **Ekip bugün:** kim hangi işte, kişi başına bir satır. Bugünkü iş öne alınır, yoksa geciken, o da yoksa sıradaki gösterilir.
- **Akşam özeti:** 17.30'dan sonra başlık bugün bitenleri, altındaki cümle yarına kalanları söyler; bitenler listede ayrıca durur.
- **Windows bildirimi:** kendi toplantılarına 10 dakika kala ve proje teslim gününün sabahı (08.30'dan sonra ilk açılışta), her olay için bir kez. Bildirime tıklayınca widget öne gelir.
- Bildirimler ve bölümler sağ tık menüsünden ayrı ayrı kapatılır.
- Masaüstünde, öbür pencerelerin arkasında durur. `Win+Alt+P` öne getirir. Yerini takılı ekranlara göre ayrı ayrı hatırlar.

## Pulse ile ilişkisi

Pulse v7.05'in Firestore kayıtlarını okur ve aynı biçimde yazar:

| Pulse'ta | Kayıt |
| --- | --- |
| Görevler, alt görevler | `projects/{id}.objectives[]` |
| Kişisel liste | `personal_data/{uid}.todos[]` (`plannedDate`, `remindAt`) |
| Ajanda | `personal_data/{uid}.plan` (`d\|iş`, `t\|proje\|görev`, `t\|proje\|üst\|alt`) |
| Yetki | yönetici listesi, sonra `settings/team` |

- Ajandada bugüne alınan görev widget'ta da bugün görünür. Böyle bir işi yarına almak yalnız ajandayı değiştirir, projedeki son tarih kalır.
- Başkasının görevini Pulse'taki gibi yalnız yönetici tamamlayabilir.
- Widget kaydı Firestore işlemi içinde yeniden okur ve yalnız ilgili satırı değiştirir. Sitede aynı anda yapılan değişikliği ezmez.
- Pulse, proje görevinin ne zaman bittiğini saklamaz. "Bugün biten" listesi bu yüzden widget açıkken biten işlerden oluşur ve yalnız o bilgisayarda tutulur. Widget kapalıyken başka yerde biten proje görevi sayılmaz; kişisel işler Pulse'taki bitiş zamanıyla sayılır.
- **Bilinen sınır:** site, görev değişince projenin bütün görev listesini yazar. Sitede bir projenin düzenleme penceresi açıkken widget o projeyi değiştirirse, sitedeki kaydetme widget'ın değişikliğini eski hâline döndürebilir.

## Pulse bağlantısı

Depo herkese açık olduğu için bağlantı bilgisi burada yoktur. `widget/pulse-ayar.json` dosyası git'e girmez ve elle konur:

```json
{ "firebase": { "apiKey": "…", "authDomain": "…", "projectId": "…", "appId": "…" }, "yoneticiler": ["…"] }
```

Değerler Pulse kaynağındaki `FIREBASE_CONFIG` ve `ADMIN_EMAILS` alanlarındadır.

## Çalıştırma

```sh
npm ci
npm run dev            # tarayıcıda, adrese ?deneme eklenince uydurma veriyle
npm test               # birim denemeleri
npm run e2e            # arayüz denemeleri (önce npm run build)
node yap.mjs           # kurulum paketi; pulse-ayar.json yoksa deneme verili
```

Paket Linux'ta derlenir: `dotnet-sdk-8.0`, `nsis` ve `python3-pil` ister. `tests/e2e/pulse.mjs` canlı bağlantıyı Google'ın yerel benzeticisinde dener. `tests/windows/widget.mjs` kurulu programı gerçek Windows'ta dener ve GitHub'da kendiliğinden çalışır (`.github/workflows/widget.yml`).

## Güvenlik

- Google girişi kişinin kendi tarayıcısında olur. Sayfayı program yalnız bu bilgisayara, rastgele bir adreste ve yalnız giriş süresince verir.
- Sunucu klasörü (varsayılan `F:\01_MYND`) yalnız okunur. Sayfa bu klasörün dışında bir şey açtıramaz.
- Kurulum yönetici izni istemez. Kaldırınca bu bilgisayardaki oturum ve ayarlar silinir, görevler Pulse'ta kalır.
