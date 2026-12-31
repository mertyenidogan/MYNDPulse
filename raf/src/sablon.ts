/** Ofisin proje klasörü şablonu. Klasör sunucuda hangi adla durursa dursun Raf'ta temiz adıyla görünür; sunucuda ad değişmez. */
import { kucuk } from './ad';

export type Anahtar = 'alinan' | 'gonderilen' | 'bilgi' | 'foto' | 'avan' | 'uygulama' | 'toplanti' | 'teslim' | 'rapor' | 'ornek' | 'ai';
export const SABLON: { k: Anahtar; ad: string; s: RegExp }[] = [
  { k: 'alinan', ad: 'Alınan Dosyalar', s: /^(alinan|gelen)/ }, { k: 'gonderilen', ad: 'Gönderilen Dosyalar', s: /^(gonderilen|giden)/ }, { k: 'bilgi', ad: 'Bilgiler', s: /^bilgi/ }, { k: 'foto', ad: 'Fotoğraflar', s: /^foto/ },
  { k: 'avan', ad: 'Avan Proje', s: /^avan/ }, { k: 'uygulama', ad: 'Uygulama Projesi', s: /^uygulama/ }, { k: 'toplanti', ad: 'Toplantı Notları', s: /^toplanti/ }, { k: 'teslim', ad: 'Teslim', s: /^teslim/ },
  { k: 'rapor', ad: 'Raporlar', s: /^rapor/ }, { k: 'ornek', ad: 'Örnek Dosyalar', s: /^ornek/ }, { k: 'ai', ad: 'AI WorkArea', s: /^(ai( |$|workarea)|claude|codex)/ },
];
export interface HamKlasor { ad: string; yol: string; yeni?: number; altlar?: { ad: string; yol: string }[] }
export interface HamProje { ad: string; yol: string; son: number; klasorler: HamKlasor[]; izler: string[] }
export interface Klasor { k: Anahtar | ''; ad: string; ham: string; yol: string; yeni: number; altlar: { ad: string; yol: string }[] }
export interface Proje { no: string; kod: string; ad: string; yol: string; son: number; yeni: number; klasorler: Klasor[]; izler: string[] }

const OZEL: Record<string, string> = { autocad: 'AutoCAD', sketchup: 'SketchUp', '3dsmax': '3ds Max', gorseller: 'Görseller', arsiv: 'Arşiv' };
/** '014_SHL_A_05_Avan_Proje', '000_AAA_A_05_Avan_Proje', '05 Avan Proje', 'Avan Proje' → 'Avan Proje' */
export const klasorTemizle = (ham: string) => { const t = ham.replace(/^\d{2,4}_[\p{L}\d]{2,6}_(?:\p{L}_)?/u, '').replace(/^\d{1,3}[_ .\-]+(?=\p{L}|\d+\p{L})/u, '').replace(/[_ ]+/g, ' ').trim(); return OZEL[kucuk(t).replace(/ /g, '')] ?? (t || ham); };
export function klasorleriEsle(l: HamKlasor[]): Klasor[] {
  const s: Klasor[] = [], kalan = l.map((h) => ({ h, ad: klasorTemizle(h.ad) })), al = (x: { h: HamKlasor; ad: string }, k: Anahtar | '', ad: string): Klasor => ({ k, ad, ham: x.h.ad, yol: x.h.yol, yeni: x.h.yeni ?? 0, altlar: (x.h.altlar ?? []).map((a) => ({ ad: klasorTemizle(a.ad), yol: a.yol })) });
  for (const b of SABLON) { const i = kalan.findIndex((x) => b.s.test(kucuk(x.ad))); if (i >= 0) s.push(al(kalan.splice(i, 1)[0]!, b.k, b.ad)); }
  return [...s, ...kalan.sort((a, b) => a.ad.localeCompare(b.ad, 'tr')).map((x) => al(x, '', x.ad))];
}
/** '101_SHL_Sahil_Konutları' → 101, SHL, 'Sahil Konutları' */
export function projeOku(h: HamProje): Proje {
  const m = /^(\d{2,4})[_ \-]+([\p{L}\d]{2,6})(?:[_ \-]+(.*))?$/u.exec(h.ad); let ad = (m?.[3] || m?.[2] || h.ad).replace(/[_ ]+/g, ' ').trim();
  if (!/\p{Ll}/u.test(ad)) ad = ad.replace(/\p{L}{4,}/gu, (x) => x[0]! + x.slice(1).toLocaleLowerCase('tr')); // hepsi büyük harfse
  const klasorler = klasorleriEsle(h.klasorler); return { no: m?.[1] ?? '', kod: (m?.[2] ?? '').toLocaleUpperCase('tr'), ad, yol: h.yol, son: h.son, yeni: klasorler.reduce((t, k) => t + k.yeni, 0), klasorler, izler: h.izler };
}
export const klasorBul = (p: Proje, ...k: (Anahtar | '')[]) => { for (const x of k) { const b = p.klasorler.find((y) => y.k === x); if (b) return b; } return null; };
