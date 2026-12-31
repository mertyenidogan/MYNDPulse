/** Nabız çizgisi: her günün iş sayısı bir vuruş, teslimler kesik çizgi. Üç günden eski gecikmeler ilk vuruşta toplanır. */
import { ekle, fark, haftaGunu, kisaTarih, type Gun } from './tarih';
export const TABAN = 58, YUKSEK = 84, GERI = 3;
export interface Nabiz { yol: string; gecmis: string; bugun: string; teslim: string; yazilar: { t: string; x: number; y: number; tur: 'gun' | 'bugun' | 'teslim' }[] }
export function nabiz(isler: { gun: Gun }[], teslimler: { gun: Gun; kod: string }[], bugun: Gun, en: number, gunSayisi: number): Nabiz {
  const ad = en / (gunSayisi + .5), X = (i: number) => (i + .5) * ad, say = new Array<number>(gunSayisi).fill(0), r: Nabiz = { yol: `M0 ${TABAN}`, gecmis: '', bugun: '', teslim: '', yazilar: [] };
  for (const i of isler) { if (!i.gun) continue; const d = Math.max(0, fark(i.gun, bugun) + GERI); if (d < gunSayisi) say[d]!++; }
  const adim = Math.min(8.5, 34 / Math.max(1, ...say)), boy = (k: number) => 4 + k * adim, f = (n: number) => +n.toFixed(1);
  let sonTeslim = -99;
  for (let i = 0; i < gunSayisi; i++) {
    const g = ekle(bugun, i - GERI), k = say[i]!, x = X(i), t = teslimler.filter((p) => p.gun === g);
    if (k) { const s = `L${f(x - 5)} ${TABAN}L${f(x)} ${f(TABAN - boy(k))}L${f(x + 4)} ${TABAN + 5}L${f(x + 7)} ${TABAN}`; r.yol += s; if (i < GERI) r.gecmis += s.replace('L', 'M'); if (i === GERI) r.bugun = s.replace('L', 'M'); }
    if (t.length) { r.teslim += `M${f(x)} 16V${f(TABAN - (k ? boy(k) + 3 : 3))}`; if (x - sonTeslim > 38) { r.yazilar.push({ t: t.length > 1 ? `${t[0]!.kod} +${t.length - 1}` : t[0]!.kod, x: f(x), y: 0, tur: 'teslim' }); sonTeslim = x; } }
    if (i === GERI) r.yazilar.push({ t: 'bugün', x: f(x), y: TABAN + 9, tur: 'bugun' });
    else if (haftaGunu(g) === 0 && Math.abs(x - X(GERI)) > 56 && x < en - 22 && x > 26) r.yazilar.push({ t: kisaTarih(g, bugun), x: f(x), y: TABAN + 9, tur: 'gun' });
  }
  r.yol += `L${en} ${TABAN}`; return r;
}
