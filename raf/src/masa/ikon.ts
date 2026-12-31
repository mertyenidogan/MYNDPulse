/** Simgelerin adresi. Windows'ta gerçek simge ve küçük resimleri program verir; tarayıcıdaki denemede sade bir benzeri çizilir. */
import { gorunenAd, turBul, uzanti, type Oge } from './duzen';

const RENK = { program: '#4b6cb7', klasor: '#e3b04b', cizim: '#b4513e', belge: '#5b7f95', gorsel: '#6a8f63', diger: '#7d7a86' };
export const ikonAdres = (kok: string, o: Oge, boy: number) => {
  if (kok) return `${kok}/i?y=${encodeURIComponent(o.yol)}&z=${o.zaman}&b=${boy}`; const t = turBul(o), r = RENK[t], u = uzanti(o.ad).slice(0, 4).toUpperCase();
  const s = t === 'klasor' ? `<path d="M5 14q0-4 4-4h11l4 5h15q4 0 4 4v17q0 4-4 4H9q-4 0-4-4z" fill="${r}"/>` : t === 'program' ? `<rect x="5" y="5" width="38" height="38" rx="10" fill="${r}"/><text x="24" y="31" font-family="sans-serif" font-size="19" font-weight="700" fill="#fff" text-anchor="middle">${gorunenAd(o).slice(0, 1)}</text>` : `<path d="M10 4h20l9 9v31H10z" fill="#f4f5f6"/><path d="M30 4l9 9h-9z" fill="#c9cdd2"/><rect x="6" y="24" width="30" height="13" rx="3" fill="${r}"/><text x="21" y="34" font-family="sans-serif" font-size="9.5" font-weight="700" fill="#fff" text-anchor="middle">${u}</text>`;
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="96" height="96">${s}</svg>`)}`;
};
export interface Isik { en: number; boy: number; v: Float32Array }
/** Duvar kâğıdını küçük bir ışık haritasına çevirir */
export async function isikOku(adres: string): Promise<Isik | null> {
  try { const r = new Image(); r.crossOrigin = 'anonymous'; r.src = adres; await r.decode(); const en = 96, boy = Math.max(1, Math.round((en * r.height) / r.width)), c = new OffscreenCanvas(en, boy), g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(r, 0, 0, en, boy); const d = g.getImageData(0, 0, en, boy).data, v = new Float32Array(en * boy), l = (x: number) => (x /= 255) <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; for (let i = 0; i < v.length; i++) v[i] = .2126 * l(d[i * 4]!) + .7152 * l(d[i * 4 + 1]!) + .0722 * l(d[i * 4 + 2]!); return { en, boy, v }; } catch { return null; }
}
/** Bölgenin üstüne yazılacak rengi seçer. karisik: hangi renk seçilirse seçilsin bir kısmı okunmaz (yarısı açık yarısı koyu fotoğraf); altına yumuşak gölge gerekir */
export function olc(k: Isik | null, r: { x: number; y: number; en: number; boy: number }, masa: { en: number; boy: number }): { ton: 'acik' | 'koyu'; doku: number; karisik: boolean } {
  if (!k) return { ton: 'acik', doku: 0, karisik: false }; const a = (v: number, t: number, n: number) => Math.max(0, Math.min(n - 1, Math.floor((v / t) * n))), x1 = a(r.x, masa.en, k.en), x2 = a(r.x + r.en, masa.en, k.en), y1 = a(r.y, masa.boy, k.boy), y2 = a(r.y + r.boy, masa.boy, k.boy); let t = 0, t2 = 0, n = 0, beyaz = 0, siyah = 0;
  for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) { const v = k.v[y * k.en + x]!; t += v; t2 += v * v; n++; if (v > .3) beyaz++; else if (v < .136) siyah++; } // 3:1'in altında kalan yerler
  const o = t / n, ton = beyaz / n <= .1 && siyah / n > .1 ? 'acik' : siyah / n <= .1 && beyaz / n > .1 ? 'koyu' : o < .25 ? 'acik' : 'koyu'; return { ton, doku: Math.sqrt(Math.max(0, t2 / n - o * o)), karisik: (ton === 'acik' ? beyaz : siyah) / n > .1 };
}
