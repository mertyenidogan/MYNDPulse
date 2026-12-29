# Claude ve ChatGPT bağlantısı

Üç yol var. Hangisi hazırsa **AI’a sor** penceresi onu kendisi seçer.

| Yol | Nerede | Ne ister |
| --- | --- | --- |
| **Ofis bilgisayarı (MYND Köprü)** | Bilgisayarda doğrudan, tablet ve telefonda eşitleme üzerinden | Bilgisayarda bir kez kurulum, kendi hesabınla giriş |
| **Uygulamada sor** | Her cihazda | Claude ya da ChatGPT uygulamasında açık hesabın |
| **API anahtarı** | Girildiği cihazda | Aboneliğinden ayrı ücretlenen anahtar |

## Google hesabıyla giriş neyi açar

Claude’a da ChatGPT’ye de Google hesabınla girebilirsin; bu, **onların kendi** uygulamasında oturum açar. MYND Eskiz’e Google ile girmek yalnızca Drive eşitlemesini açar, Claude ya da ChatGPT aboneliğini açmaz:

- **Claude:** Anthropic, başka uygulamaların claude.ai girişi sunmasına ve isteklerini Free, Pro ya da Max hesabından geçirmesine izin vermiyor. Kendi aboneliğinle değiştirilmemiş Claude Code’a girmek serbest. ([Claude Code hukuki koşulları](https://code.claude.com/docs/en/legal-and-compliance))
- **ChatGPT:** Codex CLI, ChatGPT planıyla girişi destekliyor. ([Codex](https://github.com/openai/codex#using-codex-with-your-chatgpt-plan))

Köprü bu yüzden iki firmanın resmî aracını kullanır: girişi sen o araçta yaparsın, MYND Eskiz yalnızca soruyu verip yanıtı alır. Herkes kendi hesabıyla girmeli; tek kişinin aboneliği ofise paylaştırılmamalı.

## Bilgisayarda kurulum (bir kez)

1. [Node.js](https://nodejs.org) kur.
2. Claude için PowerShell’de `irm https://claude.ai/install.ps1 | iex`, ardından `claude auth login`. Açılan sayfada Google ile gir.
3. ChatGPT için `npm install -g @openai/codex`, ardından `codex login`. **Sign in with ChatGPT** seç.
4. `kopru` klasörünü kalıcı bir yere koy (MYND ofis bilgisayarında `F:\01_MYND\MYND_Eskiz\kopru`), `MYND-Kopru.cmd` dosyasına çift tıkla. Pencere açık kaldıkça köprü çalışır; bağlantı kodunu yazar ve panoya kopyalar.
5. MYND Eskiz’de **Ayarlar → AI hesapları** alanına kodu yapıştır. Tarayıcı yerel ağ izni sorarsa izin ver.

Yalnızca biri kuruluysa o çalışır; öteki için “Uygulamada sor” yolu kalır.

## Çıktı klasörü

Dışa aktarılan PDF, PNG, DXF ve metin dosyaları ile MYND BIM alışverişi tek klasörden geçer. Köprü açıkken yer her bilgisayarda aynı sırayla bulunur:

1. **Ayarlar → Çıktı klasörü**’nde seçilen klasör
2. Bilgisayarda `F:\outputs` varsa `F:\outputs\eskiz`
3. Kullanıcı klasöründe `MYND Eskiz`; Windows’ta `C:\Users\<ad>\MYND Eskiz`

```
MYND Eskiz\cikti     dışa aktarılan dosyalar
MYND Eskiz\gelen     MYND BIM’den gelen modeller
MYND Eskiz\donen     MYND BIM’e giden paketler
```

**Değiştir** bilgisayarın klasör penceresini açar, **Yolu yazarak değiştir** elle yazdırır, **Kendiliğinden bulunana dön** seçimi kaldırır. Seçim yalnız o bilgisayar içindir ve eşitlenmez. Eski klasördeki dosyalar taşınmaz. Seçilen klasör o an yoksa (çıkarılmış disk gibi) başka yere yazılmaz; ayarlarda söylenir, dosya İndirilenler’e iner.

Köprü yoksa dosyalar tarayıcının İndirilenler klasörüne iner. Chrome ve Edge’de aynı ayardan bir klasör seçilebilir; tarayıcı bu iznin yenilenmesini zaman zaman ister.

## Tablet ve telefon

Tablet, telefon ve bilgisayar aynı Google Drive hesabına bağlı olmalı. Tabletten gönderilen soru eşitleme klasörüne düşer, köprülü bilgisayar alıp yanıtlar, yanıt tablete bildirim olarak gelir. Beklerken çizmeye devam edebilirsin; öneri **Öneriyi aç** deyince eklenir. Bilgisayarda MYND Eskiz sekmesi ve köprü açık olmalı. Bilgisayar kapalıysa soru üç gün bekler.

## Uygulamada sor

1. **Dosyalar** iki dosya indirir; Claude’a ya da ChatGPT’ye ikisini birlikte yükle. **Paylaş** aynı içeriği telefonda ve tablette doğrudan uygulamaya verir, metin panoya da kopyalanır.
2. Yanıtın tamamını kopyala, MYND Eskiz’e dön, **Panodan ekle**’ye dokun.

Android’de MYND Eskiz ana ekrana kuruluysa yanıtı seçip **Paylaş → Eskiz** demek de yeter: öneri, sorduğun plana eklenir. Paylaşım menüsünden DXF, JSON ve görsel de açılır.

## Güvenlik

- Köprü yalnızca kendi bilgisayarından (`127.0.0.1`) ve bağlantı koduyla ulaşılır. Kodu değiştirmek için: `node kopru.mjs --yeni`
- Köprü şifre, oturum dosyası ya da anahtar okumaz. Bilgisayarda API anahtarı tanımlıysa aboneliğin yerine o harcanmasın diye araçlara geçirmez.
- Köprü ayrıca çıktı klasörüne ulaşır: `gelen` bölümünü okur, `donen` ve `cikti` bölümlerine yazar. Bu üçünün dışına yazmaz, var olan çıktının üstüne yazmaz, dosya silmez, gelen dosyayı çalıştırmaz. Klasörü yalnız bağlantı kodunu bilen uygulama değiştirebilir. [Ayrıntı](BIM-AKTARIM.md#mynd-bimdeki-iki-komut)
- Araçlar geçici bir klasörde açılır. Claude Code’a yalnızca dosya okuma açıktır; Codex salt okunur çalışır.
- Eskizin görseli ve metni, sorduğun servise gider. Tabletten sorulduğunda ayrıca kendi Drive klasöründen geçer.

### Hangi dosya ne işe yarar

| Dosya | İçinde | Kime |
| --- | --- | --- |
| `.md` | İstek, mekân tablosu, odalara göre tefriş ve notlar okunur metinle; aynı nesnelerin kimlik ve koordinatları küçük bir JSON bölümünde; yanıtın hangi biçimde isteneceği | Claude, ChatGPT |
| `.png` | Çizimin kendisi: el çizgileri, renkler, notların yeri | Claude, ChatGPT |
| `.bim.json` | Yalnız BIM’e göre fark | MYND BIM |

Yalnız JSON yüklemek yerine `.md` ile `.png` birlikte verilir: metin isteği ve ölçüyü, görsel el çizgisinin ne anlattığını taşır. Kapalı katmanlar ve kapalı yerleşimler ikisine de girmez. Aynı dosyalar **Proje → Dışa aktar → Claude ve ChatGPT** ile de iner.
