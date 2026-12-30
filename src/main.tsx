import { render } from 'preact';
import './ui/yazi.css';
import './ui/stil.css';
import { app } from './app';
import { dokuYukle } from './canvas/doku';
import { Baglanti } from './sync/baglan';
import { aktifHesap, depoAdi, girisOlur, kalaniSil, oturumBaslat } from './sync/google';
import { KABUK, kabuk, kabukDinle, kabukGelen } from './kabuk';
import { bimKl, paylasilanAl, paylasilanEkle, posta } from './kopru';
import * as cikti from './cikti-yeri';
import { TEK } from './platform';
import { yukleBaslat } from './yukle';
import { Ana } from './ui/Ana';

const kok = document.getElementById('kok')!;
async function basla() {
  const pay = new URLSearchParams(location.search).has('paylasim'), gelen = KABUK ? null : paylasilanAl(), oturum = await oturumBaslat(pay), hesap = girisOlur() ? aktifHesap() : null; const onceki = app.prefs.route; if (oturum.yeni) app.setPrefs({ route: {}, ...(!app.prefs.ad || app.prefs.ad === oturum.onceki?.ad ? { ad: hesap?.ad ?? '' } : {}) });
  const silindi = await kalaniSil(depoAdi(hesap)); await app.open(depoAdi(hesap)); if (KABUK) kabukDinle('kapan', () => void Promise.resolve(app.repo.flush()).finally(() => kabuk('kapandi'))); if (!silindi) app.toast('Çıkılan hesabın çizimleri bu cihazdan henüz silinemedi. Eskiz’in açık olduğu öbür pencereleri kapatıp yeniden aç.', 'hata'); const bag = new Baglanti(app, hesap); bag.onceki = onceki; render(<Ana bag={bag} />, kok); void document.fonts?.ready.then(() => app.changed('icerik')); void dokuYukle().then(() => app.changed('icerik')).catch(() => { /* doku açılmazsa düz ton */ }); if (oturum.hata) app.toast(oturum.hata, 'hata'); if (oturum.yeni) await bag.girissizBak().catch(() => {}); await bag.baslat(); if (oturum.yeni) bag.yokla(); posta.baslat(); bimKl.baslat(); yukleBaslat(app); void cikti.baslat(app);
  if (KABUK) { let sira = Promise.resolve(); const bak = () => { sira = sira.then(async () => al(await kabukGelen())).catch((e) => app.hata(e)); return sira; }; kabukDinle('gelen', () => void bak()); await bak(); }
  // İlk açılışta hiç proje yoksa ama eşitlemeyle geldiyse en yenisini öne al
  if (!app.project && app.allProjects()[0]) await app.go(app.allProjects()[0].id);
  await al(await gelen);
}
/** Paylaşım menüsünden ya da başka programdan gelen dosyaları açar */
async function al(p: Awaited<ReturnType<typeof paylasilanAl>>) {
  if (!p) return; try { for (const f of p.dosyalar) await app.importFile(f); if (p.metin.trim() && (!p.dosyalar.length || /mynd-eskiz-oneri/.test(p.metin))) await paylasilanEkle(app, p.metin); else if (!p.dosyalar.length) app.toast('Paylaşılan içerik boş geldi. Yanıtı kopyalayıp “Panodan ekle”yi kullan.', 'hata'); } catch (e) { app.hata(e); }
}
basla().catch((e) => { console.error(e); kok.innerHTML = '<p class="cokme">Eskiz açılamadı. Kapatıp yeniden aç. Çizimlerin yerinde duruyor.' + (KABUK ? '' : ' Yinelenirse tarayıcının site verisi izinlerini kontrol et.') + '</p>'; });
// Sekme gizlenirken bekleyen değişiklikler hemen gönderilir
document.addEventListener('visibilitychange', () => { if (app.hazir) void app.sync?.run(); }); addEventListener('online', () => void app.sync?.run());
if (!TEK && !KABUK && 'serviceWorker' in navigator && import.meta.env.PROD) addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
