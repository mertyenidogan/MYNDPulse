# Claude ve ChatGPT bağlantısı

## Kurulu programda (Windows)

Bu bilgisayardaki **Claude** ve **ChatGPT** programları MYND Eskiz’i kendileri görür: açık çizimi okur, önerilerini programa yeni öneri olarak ekler. Kopyala yapıştır gerekmez.

1. MYND Eskiz’de **Ayarlar → Claude ve ChatGPT**.
2. **Claude → Bağla**: Claude’da açılan pencerede **Yükle**’ye bas.
3. **ChatGPT → Bağla**, sonra ChatGPT’yi tamamen kapatıp yeniden aç.
4. Onlara yaz: “MYND Eskiz’de açık olan çizime bak, salon için iki yerleşim öner ve programa ekle.”

| Araç | Ne yapar |
| --- | --- |
| `eskizi_oku` | Ekranda açık öneriyi görsel ve ölçülü metin olarak verir |
| `oneri_ekle` | Okunan önerinin kopyası üzerine bir ya da birkaç yeni öneri ekler |
| `projeleri_listele`, `pafta_ac` | Projeleri sayar, istenen paftayı ekrana getirir |
| `bim_farki` | MYND BIM’e göre farkı kimlikleriyle verir |

Çizimi değiştiren ya da silen araç yoktur. Kalem kâğıttayken istek bekler. Öneri, sen bu arada başka paftaya geçsen de okunan paftaya eklenir; aynı istek yinelenirse ikinci kez eklenmez.

Program kapalıysa ilk istekte açılır. Bağlantı `MYND Eskiz.exe --mcp` ile kurulur (MCP, stdin/stdout); açık programla yalnız bu Windows kullanıcısının ulaşabildiği bir boru üzerinden konuşur, ağda bir şey dinlemez. Okunan çizim, hangi programa sorduysan onun hesabına gider. ChatGPT’nin ayar dosyası değişmeden önce `config.toml.mynd-yedek` adıyla yedeklenir; MYND Eskiz kaldırılırken eklenen bölüm de çıkarılır.

Claude ve ChatGPT’nin web sayfası ile telefon uygulamaları bu bilgisayardaki programa ulaşamaz. Tablette çizilen, Google eşitlemesi açıksa bilgisayardaki programda da belirir ve oradan sorulur; ya da tablette **AI’a sor → Paylaş** kullanılır.

## Tarayıcıda ve tablette

Burada üç yol var. Hangisi hazırsa **AI’a sor** penceresi onu kendisi seçer.

| Yol | Nerede | Ne ister |
| --- | --- | --- |
| **Ofis bilgisayarı (MYND Köprü)** | Bilgisayarda doğrudan, tablet ve telefonda eşitleme üzerinden | Bilgisayarda bir kez kurulum, kendi hesabınla giriş |
| **Uygulamada sor** | Her cihazda | Claude uygulamasında açık hesabın |
| **API anahtarı** | Girildiği cihazda | Aboneliğinden ayrı ücretlenen anahtar |

## Google hesabıyla giriş neyi açar

Claude’a Google hesabınla girebilirsin; bu, **Claude’un kendi** uygulamasında oturum açar. MYND Eskiz’e Google ile girmek yalnızca Drive eşitlemesini açar, Claude aboneliğini açmaz: Anthropic, başka uygulamaların claude.ai girişi sunmasına ve isteklerini Free, Pro ya da Max hesabından geçirmesine izin vermiyor. Kendi aboneliğinle değiştirilmemiş Claude Code’a girmek serbest. ([Claude Code hukuki koşulları](https://code.claude.com/docs/en/legal-and-compliance))

Köprü bu yüzden Claude’un resmî aracını kullanır: girişi sen o araçta yaparsın, MYND Eskiz yalnızca soruyu verip yanıtı alır. Herkes kendi hesabıyla girmeli; tek kişinin aboneliği ofise paylaştırılmamalı.

## Bilgisayarda kurulum (bir kez)

1. [Node.js](https://nodejs.org) kur.
2. PowerShell’de `irm https://claude.ai/install.ps1 | iex`, ardından `claude auth login`. Açılan sayfada Google ile gir.
3. `kopru` klasörünü kalıcı bir yere koy (MYND ofis bilgisayarında `F:\01_MYND\MYND_Eskiz\kopru`), `MYND-Kopru.cmd` dosyasına çift tıkla. Pencere açık kaldıkça köprü çalışır; bağlantı kodunu yazar ve panoya kopyalar.
4. MYND Eskiz’de **Ayarlar → Claude hesabı** alanına kodu yapıştır. Tarayıcı yerel ağ izni sorarsa izin ver.

Köprü kurulu değilse “Uygulamada sor” yolu kalır.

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

1. **Dosyalar** iki dosya indirir; Claude’a ikisini birlikte yükle. **Paylaş** aynı içeriği telefonda ve tablette doğrudan uygulamaya verir, metin panoya da kopyalanır.
2. Yanıtın tamamını kopyala, MYND Eskiz’e dön, **Panodan ekle**’ye dokun.

Android’de MYND Eskiz ana ekrana kuruluysa yanıtı seçip **Paylaş → Eskiz** demek de yeter: öneri, sorduğun plana eklenir. Paylaşım menüsünden DXF, JSON ve görsel de açılır.

## Güvenlik

- Köprü yalnızca kendi bilgisayarından (`127.0.0.1`) ve bağlantı koduyla ulaşılır. Kodu değiştirmek için: `node kopru.mjs --yeni`
- Köprü şifre, oturum dosyası ya da anahtar okumaz. Bilgisayarda API anahtarı tanımlıysa aboneliğin yerine o harcanmasın diye araca geçirmez.
- Köprü ayrıca çıktı klasörüne ulaşır: `gelen` bölümünü okur, `donen` ve `cikti` bölümlerine yazar. Bu üçünün dışına yazmaz, var olan çıktının üstüne yazmaz, dosya silmez, gelen dosyayı çalıştırmaz. Klasörü yalnız bağlantı kodunu bilen uygulama değiştirebilir. [Ayrıntı](BIM-AKTARIM.md#mynd-bimdeki-iki-komut)
- Claude Code geçici bir klasörde açılır; ona yalnızca dosya okuma açıktır.
- Eskizin görseli ve metni, Claude’a gider. Tabletten sorulduğunda ayrıca kendi Drive klasöründen geçer.

### Hangi dosya ne işe yarar

| Dosya | İçinde | Kime |
| --- | --- | --- |
| `.md` | İstek, mekân tablosu, odalara göre tefriş ve notlar okunur metinle; aynı nesnelerin kimlik ve koordinatları küçük bir JSON bölümünde; yanıtın hangi biçimde isteneceği | Claude |
| `.png` | Çizimin kendisi: el çizgileri, renkler, notların yeri | Claude |
| `.bim.json` | Yalnız BIM’e göre fark | MYND BIM |

Yalnız JSON yüklemek yerine `.md` ile `.png` birlikte verilir: metin isteği ve ölçüyü, görsel el çizgisinin ne anlattığını taşır. Kapalı katmanlar ve kapalı yerleşimler ikisine de girmez. Aynı dosyalar **Proje → Dışa aktar → Claude** ile de iner.
