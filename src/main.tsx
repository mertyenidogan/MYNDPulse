import { render } from 'preact';
import './ui/yazi.css';
import './ui/stil.css';
import { app } from './app';
import { dokuYukle } from './canvas/doku';
import { Baglanti } from './sync/baglan';
import { TEK } from './platform';
import { Ana } from './ui/Ana';

const kok = document.getElementById('kok')!;
async function basla() {
  await app.open(); const bag = new Baglanti(app); render(<Ana bag={bag} />, kok); void document.fonts?.ready.then(() => app.changed('icerik')); void dokuYukle().then(() => app.changed('icerik')).catch(() => { /* doku açılmazsa düz ton */ }); await bag.baslat();
  // İlk açılışta hiç proje yoksa ama eşitlemeyle geldiyse en yenisini öne al
  if (!app.project && app.allProjects()[0]) await app.go(app.allProjects()[0].id);
}
basla().catch((e) => { console.error(e); kok.innerHTML = '<p class="cokme">Eskiz açılamadı. Sayfayı yenile. Yinelenirse tarayıcının site verisi izinlerini kontrol et.</p>'; });
// Sekme gizlenirken bekleyen değişiklikler hemen gönderilir
document.addEventListener('visibilitychange', () => { if (app.hazir) void app.sync?.run(); }); addEventListener('online', () => void app.sync?.run());
if (!TEK && 'serviceWorker' in navigator && import.meta.env.PROD) addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
