/** Google'daki bir kerelik ayar: doğrudan sayfalar ve bunu tarayıcıda yapması için Claude'a verilecek istem */
const K = 'https://console.cloud.google.com/';
export const GOOGLE_YER = { proje: K + 'projectcreate', drive: K + 'apis/library/drive.googleapis.com', ad: K + 'auth/overview', kitle: K + 'auth/audience', istemci: K + 'auth/clients' };
export const googleIstemi = () => `Chrome’da benim için Google’ın bir kerelik ayarını yap. Amaç: MYND Eskiz adlı çizim programımın, Google Drive’ımda yalnız kendi dosyalarını saklayabilmesi. Sırayla:

1. ${GOOGLE_YER.proje} sayfasında “MYND Eskiz” adlı bir proje aç. Bu adda proje varsa yenisini açma, onu seç. Sonraki adımların hepsinde bu proje seçili kalsın.
2. ${GOOGLE_YER.drive} sayfasında Google Drive API’yi etkinleştir.
3. ${GOOGLE_YER.ad} sayfasında “Başlayın”a bas. Uygulama adı “MYND Eskiz”, destek e-postası ve iletişim adresi benim e-posta adresim. Kitle: “Dahili” seçilebiliyorsa Dahili, seçilemiyorsa Harici.
4. Harici seçtiysen ${GOOGLE_YER.kitle} sayfasında “Uygulamayı yayınla”ya bas ve onayla.
5. ${GOOGLE_YER.istemci} sayfasında istemci oluştur. Tür: “Masaüstü uygulaması”, ad: “MYND Eskiz”. Oluşunca açılan pencerede JSON dosyasını indir; İndirilenler klasöründe kalsın.

Kurallar: Giriş, şifre ya da doğrulama kodu istenirse dur, onu ben yaparım. Kullanım koşullarını kabul etmem istenirse bana söyle, ben onaylarım. Ödeme ya da fatura hesabı açma; bu ayar ücretsizdir. İstemci gizli anahtarını sohbete yazma, dosyayı açma. Bunların dışında hiçbir ayara dokunma. Sayfalar Türkçe ya da İngilizce olabilir, adları biraz farklıysa en yakınını bul. Bitince indirilen dosyanın adını söyle.`;
