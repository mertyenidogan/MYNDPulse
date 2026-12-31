/**
 * Giriş sayfası. Google, uygulama içi pencerelerde girişe izin vermediği için kişinin kendi tarayıcısında açılır;
 * sayfayı widget'ın programı yalnız bu bilgisayara ve yalnız giriş süresince verir (windows/Giris.cs).
 * Google'ın verdiği tek kullanımlık kimlik programa iletilir, tarayıcıda oturum bırakılmaz.
 */
import { initializeApp } from 'firebase/app';
import { browserPopupRedirectResolver, connectAuthEmulator, GoogleAuthProvider, initializeAuth, inMemoryPersistence, signInWithPopup, signOut } from 'firebase/auth';
import type { PulseAyar } from './firebase';

const $ = (id: string) => document.getElementById(id)!, dugme = $('d') as HTMLButtonElement, yaz = (b: string, y: string) => { $('b').textContent = b; $('y').textContent = y; };
const HATA: Record<string, string> = { 'auth/popup-blocked': 'Tarayıcı pencereyi engelledi. Adres çubuğundan bu sayfaya izin ver, sonra yeniden dene.', 'auth/popup-closed-by-user': 'Hesap seçilmeden pencere kapandı.', 'auth/cancelled-popup-request': 'Hesap seçilmeden pencere kapandı.', 'auth/network-request-failed': 'İnternete ulaşılamadı.' };
try {
  const ayar = (await (await fetch('pulse-ayar.json')).json()) as PulseAyar, auth = initializeAuth(initializeApp(ayar.firebase), { persistence: inMemoryPersistence, popupRedirectResolver: browserPopupRedirectResolver });
  if (ayar.emulator) connectAuthEmulator(auth, ayar.emulator.auth, { disableWarnings: true });
  dugme.onclick = async () => {
    dugme.disabled = true;
    try {
      const s = new GoogleAuthProvider(); s.setCustomParameters({ prompt: 'select_account' });
      const k = GoogleAuthProvider.credentialFromResult(await signInWithPopup(auth, s)); if (!k) throw new Error('kimlik yok');
      const y = await fetch('bitti', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ idToken: k.idToken, accessToken: k.accessToken }) }); if (!y.ok) throw new Error(String(y.status));
      await signOut(auth); dugme.remove(); yaz('Tamam', 'Widget Pulse’a bağlandı. Bu sekmeyi kapatabilirsin.');
    } catch (e) { dugme.disabled = false; yaz('Olmadı', HATA[(e as { code?: string }).code ?? ''] ?? 'Giriş tamamlanamadı. Yeniden dene; olmazsa widget’tan girişi baştan başlat.'); }
  };
} catch { dugme.remove(); yaz('Sayfanın süresi doldu', 'Widget’tan “Google ile giriş yap” düğmesine yeniden bas.'); }
