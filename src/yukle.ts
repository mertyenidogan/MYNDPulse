/** Programı cihaza kurar: tarayıcının kurulum önerisini tutar, düğmeye basılınca açar. */
import type { App } from './app';
import { KABUK } from './kabuk';
import { TEK } from './platform';

let olay: any = null, app: App | null = null;
/** Kurulu simgeden açılmış: kendi penceresi var, adres çubuğu yok */
export const yuklu = () => matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
/** Tarayıcı düğmeyle kurulmasına izin veriyor (Chrome, Edge, Samsung Internet) */
export const yukleOlur = () => !!olay && !yuklu();
/** claude.ai sayfası ve tek dosyalık kopya kurulamaz; .exe ve .apk zaten kuruludur */
export const yuklenir = () => !TEK && !KABUK && isSecureContext;
export async function yukle() { const o = olay; if (!o) return; olay = null; app?.changed(); await o.prompt(); }
// Öneri, program açılmadan önce gelebilir
if (!TEK) { addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); olay = e; app?.changed(); }); addEventListener('appinstalled', () => { olay = null; app?.toast('MYND Eskiz bu cihaza kuruldu. Bundan sonra simgesinden aç.', 'tamam'); }); }
export const yukleBaslat = (a: App) => { app = a; };
