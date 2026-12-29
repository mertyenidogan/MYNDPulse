# Google Drive eşitlemesi

Tablet, telefon ve bilgisayar aynı Google hesabına bağlanır; çizimler birkaç saniyede öbür cihaza geçer. Program Drive’da yalnızca kendi açtığı “MYND Eskiz Verisi” klasörünü görür, öteki dosyalarına erişemez (`drive.file` izni).

Google bunun için bir **istemci kimliği** ister. Ofis için bir kez alınır, ücretsizdir, gizli değildir.

## Bir kez yapılacaklar

Programın `https://` ile başlayan bir adreste yayında olması gerekir. Bu adres aşağıda `https://ADRES` diye geçiyor (yalnızca alan adı; sonunda `/` ve klasör yok).

1. [console.cloud.google.com](https://console.cloud.google.com) adresinde yeni bir proje aç: “MYND Eskiz”.
2. **API’ler ve Hizmetler → Kitaplık** sayfasında **Google Drive API**’yi etkinleştir.
3. **Google Auth Platform** sayfasında uygulama adını ve iletişim adresini gir.
4. **Kitle (Audience)**: Google Workspace kullanıyorsan **Dahili** seç. Kişisel Gmail’de **Harici** seçilir; bağlanacak hesapları **test kullanıcısı** olarak ekle ya da uygulamayı yayına al. `drive.file` hassas olmayan bir izindir, Google doğrulaması istemez.
5. **İstemciler (Clients) → İstemci oluştur → Web uygulaması**. **Yetkilendirilmiş JavaScript kaynakları** alanına `https://ADRES` yaz. Yönlendirme adresi gerekmez.
6. Oluşan `…apps.googleusercontent.com` kimliğini kopyala.

Ekran adları Google’da zaman zaman değişir; sıra aynıdır.

## Her cihazda

**Ayarlar → Eşitleme** alanına kimliği yapıştır ve **Google Drive’a bağlan**’a dokun. Kimlik derleme sırasında `VITE_GOOGLE_CLIENT_ID` ile verilirse cihazlarda bu alan dolu gelir.

## Bilinmesi gerekenler

- Google oturumu bir saatte biter. Bulut simgesi kırmızıya dönünce bir kez dokunman yeterli. Bu sırada çizim durmaz; değişiklikler cihazda bekler.
- İnternet yokken çizebilirsin. Bağlantı gelince iki tarafın değişiklikleri birleşir. Aynı nesne iki cihazda da değiştiyse son değişiklik kalır.
- “MYND Eskiz Verisi” klasöründeki dosyaları elle değiştirme ya da silme. İnsan için okunur çıktı **Dışa aktar** menüsündedir.
- **Bilgisayar klasörü** seçeneği (önerilen yer `F:\01_MYND\MYND_Eskiz`) yalnızca Chrome ya da Edge’de, bilgisayarlar arasında çalışır. Tabletin Drive bağlantısı bu klasörü göremez; tablet de kullanılacaksa bütün cihazlar Google Drive’a bağlanmalı.
- Eşitleme yedek değildir: silinen çizim her cihazdan silinir (çöp kutusundan geri alınabilir). Düzenli yedek için **Ayarlar → Yedek al**.
