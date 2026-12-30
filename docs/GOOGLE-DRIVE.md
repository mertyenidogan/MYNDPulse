# Google ile giriş ve eşitleme

Tablet, telefon ve bilgisayarda aynı Google hesabıyla girilir; projeler, çizimler, öneriler ve revizyonlar birkaç saniyede öbür cihaza geçer. Yeni bir cihazda yapılacak tek şey giriş yapmaktır.

Program Drive’da yalnızca kendi açtığı “MYND Eskiz Verisi” klasörünü görür, öteki dosyalarına erişemez (`drive.file` izni). Arada başka bir sunucu yoktur: çizimler cihaz ile senin Drive’ın arasında gidip gelir.

## Bir kez yapılacaklar

Google, girişi yapan programı tanımak için bir **istemci kimliği** ister. Ofis için bir kez alınır, ücretsizdir.

### Kurulu programda (.exe ve .apk)

Adımlar programda da **Ayarlar → Hesap ve eşitleme** altında bağlantılarıyla durur.

1. [Yeni proje](https://console.cloud.google.com/projectcreate) aç: “MYND Eskiz”. Tarayıcıdan kurulan program için daha önce açtıysan aynı projeyi kullan: Drive, dosyaları yalnız onları açan projeye gösterir; başka projeyle giren çizimleri göremez.
2. [Google Drive API](https://console.cloud.google.com/apis/library/drive.googleapis.com) sayfasında **Etkinleştir**.
3. [Google Auth Platform](https://console.cloud.google.com/auth/overview) sayfasında **Başlayın**; uygulama adını ve e-postanı yaz. **Kitle**: kişisel Gmail’de **Harici**, Google Workspace’te **Dahili**.
4. Harici seçtiysen [Kitle](https://console.cloud.google.com/auth/audience) sayfasında **Uygulamayı yayınla**. Yayınlanmazsa giriş yedi günde bir düşer.
5. [İstemciler](https://console.cloud.google.com/auth/clients) sayfasında **İstemci oluştur → Masaüstü uygulaması**. Açılan pencerede **JSON dosyasını indir**.
6. Programda **Google dosyasını seç** ile bu dosyayı göster. Her cihazda bir kez yapılır; dosyayı tablete kendi Drive’ınla gönderebilirsin. Dosyayı bu herkese açık depoya koyma.

**Adımları Claude yapsın** düğmesi, 1–5. adımları Chrome’da senin yerine yapması için Claude’a verilecek metni kopyalar. Bilgisayarda Claude’un Chrome’a bağlı olması gerekir (Claude in Chrome); Google’a girişi sen yaparsın.

Sonra **Google ile gir**: giriş cihazın kendi tarayıcısında açılır, bitince programa dönülür. Giriş kalıcıdır; oturum anahtarı Windows’ta kullanıcı hesabına bağlı şifrelemeyle, Android’de uygulamanın kendi alanında durur.

### Tarayıcıdan kurulan programda

Önce programın `https://` ile başlayan bir adreste yayında olması gerekir (bkz. [README](../README.md#kurulum)). GitHub Pages’te adres `https://KULLANICI.github.io/DEPO/` biçimindedir.

1. [console.cloud.google.com](https://console.cloud.google.com) adresinde yeni bir proje aç: “MYND Eskiz”.
2. **API’ler ve Hizmetler → Kitaplık** sayfasında **Google Drive API**’yi etkinleştir.
3. **Google Auth Platform** sayfasında uygulama adını ve iletişim adresini gir.
4. **Kitle (Audience)**: Google Workspace kullanıyorsan **Dahili** seç. Kişisel Gmail’de **Harici** seç, ardından **Uygulamayı yayınla**’ya bas. Yayınlanmazsa yalnızca test kullanıcısı olarak eklenen hesaplar girebilir ve izinleri yedi günde bir düşer.
5. **İstemciler (Clients) → İstemci oluştur → Web uygulaması**. **Yetkilendirilmiş yönlendirme URI’leri** alanına programın adresini sonuna `oturum.html` ekleyerek yaz: `https://KULLANICI.github.io/DEPO/oturum.html`. Harfi harfine aynı olmalıdır; programda **Ayarlar → Hesap ve eşitleme** altında hazır yazar.
6. Oluşan `…apps.googleusercontent.com` kimliğini depoda **Settings → Secrets and variables → Actions → Variables** altında `GOOGLE_CLIENT_ID` adıyla kaydet ve programı yeniden yayınla. Bundan sonra hiçbir cihazda kimlik sorulmaz.

Yeniden yayınlamadan denemek için kimlik, cihazda **Ayarlar → Hesap ve eşitleme → Google girişini aç** alanına da yapıştırılabilir.

Ekran adları Google’da zaman zaman değişir; sıra aynıdır.

## Oturum

Kurulu programda giriş, sen çıkana ya da izni Google hesabından kaldırana kadar sürer. Aşağısı tarayıcıdan kurulan program içindir.

Google’ın verdiği oturum anahtarı bir saat geçerlidir. Program onu süresi dolmadan arka planda yeniler; bir şeye dokunman gerekmez. Tarayıcı üçüncü taraf çerezlerini kapatıyorsa arka planda yenilenemez: o zaman sayfa açılışta bir anlığına Google’a gidip kendiliğinden döner, sayfa açıkken süre biterse hesap düğmesinin noktası kırmızıya döner ve bir dokunuş ister. Bu sırada çizim durmaz, değişiklikler cihazda bekler.

## Hesaplar

- **Girişsiz kullanım:** girmeden de çizilir; çizimler o cihazda kalır. Sonradan girince “Hesabıma ekle” ile hesaba geçer.
- **Hesap değiştirme:** her hesabın çizimleri cihazda ayrı saklanır. Aynı bilgisayarda iki kişi girerse birbirinin çizimini görmez, birbirinin Drive’ına yazmaz.
- **Çıkış:** çizimler Drive’da durur. Ortak bir bilgisayarda “Çık ve çizimleri bu cihazdan sil” seçilir; Drive’a gitmemiş değişiklik varken silmez. Tarayıcıda Google hesabı açık kalır: sıradaki kişi aynı hesapla giremesin diye oradan da çıkılmalı.
- Bir proje şimdilik tek hesaba aittir; iki kişinin aynı projede çalışması için aynı hesapla girmesi gerekir.

## Bilinmesi gerekenler

- İnternet yokken çizebilirsin. Bağlantı gelince iki tarafın değişiklikleri birleşir. Aynı nesne iki cihazda da değiştiyse son değişiklik kalır.
- “MYND Eskiz Verisi” klasöründeki dosyaları elle değiştirme ya da silme. İnsan için okunur çıktı **Dışa aktar** menüsündedir.
- **Bilgisayar klasörü** seçeneği (önerilen yer `F:\01_MYND\MYND_Eskiz`) yalnızca Chrome ya da Edge’de, bilgisayarlar arasında çalışır. Tablet de kullanılacaksa bütün cihazlarda Google ile girilmeli.
- Eşitleme yedek değildir: silinen çizim her cihazdan silinir (çöp kutusundan geri alınabilir). Düzenli yedek için **Ayarlar → Bütün projeleri yedekle**.
- claude.ai’daki deneme sayfasında Google girişi yoktur; o sayfa claude.ai hesabınla eşitlenir. Oradaki projeler yedek dosyasıyla yayınlanan programa taşınır.
