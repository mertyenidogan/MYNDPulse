/** Tek satırdan görev: "Elektrik projesini sor #SHL yarın 15:00" */
import { kucuk, type Proje } from './model';
import { AY, ekle, fark, gecerliGun, GUN_AD, haftaGunu, type Gun } from './tarih';

export interface Yazilan { ad: string; proje: Proje | null; gun: Gun; saat: string; bilinmeyen: string }
const duz = (s: string) => kucuk(s).replace(/[^\p{L}\d]/gu, '');

/** Kod, numara ya da adın başı: #SHL, #101, #sahil */
export function projeBul(ara: string, projeler: Proje[]): Proje | null {
  const a = duz(ara); if (!a) return null;
  const tam = projeler.filter((p) => duz(p.kod) === a || duz(p.tamKod) === a || (/^\d+$/.test(a) && p.no && +p.no === +a)); if (tam.length) return tam[0]!;
  const bas = projeler.filter((p) => duz(p.kod).startsWith(a) || p.ad.split(/\s+/).some((k) => duz(k).startsWith(a)) || duz(p.ad).startsWith(a)); return bas.length === 1 || (bas.length > 1 && a.length > 2) ? bas[0]! : null;
}

export function satirCoz(m: string, projeler: Proje[], bugun: Gun, varsayilan: Proje | null): Yazilan {
  let t = ` ${m} `, proje = varsayilan, gun = '', saat = '', bilinmeyen = '';
  t = t.replace(/ #(\S+)/, (x, k: string) => { const p = projeBul(k, projeler); if (!p) { bilinmeyen = k; return x; } proje = p; return ''; });
  const al = (r: RegExp, f: (m: RegExpExecArray) => string) => { if (gun) return; const b = r.exec(kucukAyni(t)); if (!b) return; const g = f(b); if (!g) return; gun = g; t = t.slice(0, b.index) + ' ' + t.slice(b.index + b[0].length); };
  al(/ bugun(?= )/, () => bugun);
  al(/ yarin(?= )/, () => ekle(bugun, 1));
  al(/ (haftaya|gelecek hafta)( (pazartesi|sali|carsamba|persembe|cuma|cumartesi|pazar))?(?= )/, (b) => { const pzt = ekle(bugun, 7 - haftaGunu(bugun)); return b[3] ? ekle(pzt, gunSira(b[3])) : pzt; });
  al(/ (pazartesi|sali|carsamba|persembe|cumartesi|cuma|pazar)(?= )/, (b) => { const n = (gunSira(b[1]!) - haftaGunu(bugun) + 7) % 7; return ekle(bugun, n || 7); });
  al(/ (\d{1,2})[./](\d{2})(?:[./](\d{4}))?(?= )/, (b) => yilBul(+b[1]!, +b[2]!, b[3] ? +b[3] : 0, bugun));
  al(new RegExp(` (\\d{1,2}) (${AY.map(kucuk).join('|')})(?: (\\d{4}))?(?= )`), (b) => yilBul(+b[1]!, AY.map(kucuk).indexOf(b[2]!) + 1, b[3] ? +b[3] : 0, bugun));
  t = t.replace(/ (?:saat )?([01]?\d|2[0-3]):([0-5]\d)(?= )/i, (_, s: string, d: string) => { saat = s.padStart(2, '0') + ':' + d; return ' '; }); // noktalı sayı ölçü ya da kot olabilir, saat sayılmaz
  return { ad: t.replace(/\s+/g, ' ').trim(), proje, gun: gun || bugun, saat, bilinmeyen };
}
/** Harf sayısı değişmeden sadeleşir: bulunan yer özgün metinde de aynıdır */
const kucukAyni = (s: string) => [...s].map((c) => { const k = kucuk(c); return k.length === c.length ? k : c; }).join('');
const gunSira = (g: string) => (GUN_AD.map(kucuk).indexOf(g) + 6) % 7;
const yilBul = (g: number, a: number, y: number, bugun: Gun) => { if (y) return gecerliGun(y, a, g); const b = +bugun.slice(0, 4), t = gecerliGun(b, a, g); return t && fark(t, bugun) < -60 ? gecerliGun(b + 1, a, g) : t; };
