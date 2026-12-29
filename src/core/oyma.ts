/**
 * Niş ve boşluk: yüzeye çizilen biçim, yüzün ait olduğu gövdeden oyulur.
 * Biçim dışbükey parçalara, her parça bir prizmaya bölünür; yüzler, kenarlar ve kesit dolguları prizmanın içinde kalan yerinden kesilir.
 */
import type { XY, XYZ } from './types';
import { dist } from './geom';
import { kirp, type Yarim } from './kesit';
import { duzleme, normal, uzaklik, uzaya, V, type Duzlem, type Kenar, type Yuz } from './hacim';

/** n·x ≤ c */
export interface Yariuzay { n: XYZ; c: number }
export interface Oyuk { id: string; /** oyulan gövdeler */ kim: string[]; F: Yariuzay[][]; derin: number; /** gövdeyi delip geçer */ boydan: boolean; /** gövdenin buradaki kalınlığı */ kalin: number | null }
/** Yüzeyden yatay çıkan dolu gövde; düşey olanlar `kati` listesindedir */
export interface Cikma { id: string; F: Yariuzay[][] }
const EPS = 0.02, ters = (n: XYZ): XYZ => [-n[0], -n[1], -n[2]];
const yarim = (d: Duzlem, { n, c }: Yariuzay): Yarim => [V.ic(n, d.u), V.ic(n, d.v), V.ic(n, d.o) - c];

/** Dışbükey parçanın, düzlemin baktığı yönde a ile b arasındaki gövdesi */
export function prizmasi(p: XY[], d: Duzlem, a: number, b: number): Yariuzay[] {
  const n = normal(d), c = V.ic(n, d.o), F = p.flatMap((q, i): Yariuzay[] => { const A = uzaya(d, q), y = V.cik(uzaya(d, p[(i + 1) % p.length]), A); if (V.boy(y) < 0.01) return []; const m = V.bir(V.dis(y, n)); return [{ n: m, c: V.ic(m, A) }]; }); return [...F, { n, c: c + b }, { n: ters(n), c: -c - a }];
}
/** Dışbükey parçadan prizmanın içinde kalanı çıkarır; dokunmuyorsa aynı parça döner */
function cikar(p: XY[], F: Yarim[]): XY[][] { const o: XY[][] = []; let r = p; for (const f of F) { const ic = kirp(r, f); if (!ic.length) return [p]; if (ic !== r) { const dis = kirp(r, f, true); if (dis.length) o.push(dis); } r = ic; } return o; }
/** Düzlemdeki parçalardan bütün oyukları çıkarır */
export function oyulmus(l: XY[][], d: Duzlem, o: Yariuzay[][]): XY[][] { for (const F of o) { const f = F.map((k) => yarim(d, k)); l = l.flatMap((p) => cikar(p, f)); if (!l.length) break; } return l; }
/** Prizmanın düzlemdeki izi */
export function prizmaIzi(F: Yariuzay[], d: Duzlem): XY[] { let r: XY[] = [[-1e5, -1e5], [1e5, -1e5], [1e5, 1e5], [-1e5, 1e5]]; for (const f of F) { r = kirp(r, yarim(d, f)); if (!r.length) break; } return r; }
function kenarOy(k: Kenar, F: Yariuzay[]): Kenar[] {
  let x = 0, y = 1; for (const { n, c } of F) { const f = V.ic(n, k.a) - c, g = V.ic(n, k.b) - c; if (f <= EPS && g <= EPS) continue; if (f >= -EPS && g >= -EPS) return [k]; const t = f / (f - g); if (f > 0) x = Math.max(x, t); else y = Math.min(y, t); } if (y - x < 1e-4) return [k];
  const w = V.cik(k.b, k.a), L = V.boy(w), o: Kenar[] = []; if (x * L > 0.05) o.push({ ...k, b: V.art(k.a, w, x) }); if ((1 - y) * L > 0.05) o.push({ ...k, a: V.art(k.a, w, y) }); return o;
}
export const yuzOy = (y: Yuz, o: Yariuzay[][]): Yuz | null => { const p = oyulmus(y.parca, y.d, o); return p.length === y.parca.length && p.every((q, i) => q === y.parca[i]) ? y : p.length ? { ...y, parca: p } : null; };
export const kenarlarOy = (k: Kenar, o: Yariuzay[][]): Kenar[] => { let l = [k]; for (const F of o) l = l.flatMap((q) => kenarOy(q, F)); return l; };

/* ---- yüzün kendisi ---- */
/** Dışbükey parçanın içinde kalan aralık */
function icinde(a: XY, b: XY, p: XY[]): [number, number] | null { let x = 0, y = 1; for (let i = 0; i < p.length; i++) { const c = p[i], e = p[(i + 1) % p.length], L = dist(c, e); if (L < 1e-6) continue; const s = (q: XY) => ((e[0] - c[0]) * (q[1] - c[1]) - (e[1] - c[1]) * (q[0] - c[0])) / L, f = s(a), g = s(b); if (f >= -EPS && g >= -EPS) continue; if (f < EPS && g < EPS) return null; const t = f / (f - g); if (f < 0) x = Math.max(x, t); else y = Math.min(y, t); } return y - x > 1e-6 ? [x, y] : null; }
/** Çizgi parçasının bölge içinde kalan aralıkları, birleştirilmiş */
export function araliklar(a: XY, b: XY, R: XY[][]): [number, number][] { const L = dist(a, b) || 1, o: [number, number][] = []; for (const [x, y] of R.map((p) => icinde(a, b, p)).filter((q) => !!q).sort((p, q) => p[0] - q[0])) { const s = o.at(-1); if (s && (x - s[1]) * L < 0.5) s[1] = Math.max(s[1], y); else o.push([x, y]); } return o.filter(([x, y]) => (y - x) * L > 0.05); }
/** İki dışbükey parçanın ortağı */
export function ortak(p: XY[], q: XY[]): XY[] { let r = p; for (let i = 0; i < q.length && r.length; i++) { const a = q[i], b = q[(i + 1) % q.length], L = dist(a, b); if (L < 1e-6) continue; const x = (b[1] - a[1]) / L, y = -(b[0] - a[0]) / L; r = kirp(r, [x, y, -(x * a[0] + y * a[1])]); } return r; }
const kimin = (y: Yuz) => y.key.split('|')[0], tut = (y: Yuz) => !y.bos && !y.gizli && y.s !== 'cam';
export interface Zemini { /** yüzün dolu parçaları, d'nin koordinatında */ R: XY[][]; kim: string[]; /** karşı yüze kalan kalınlık */ kalin: number | null }
/** Biçimin üstünde durduğu dolu yüz ve arkasındaki kalınlık; altında yüz yoksa null */
export function zemini(yuz: Yuz[], d: Duzlem, P: XY[][]): Zemini | null {
  const n = normal(d), R: XY[][] = [], kim = new Set<string>(), T = (y: Yuz, p: XY[]) => p.map((q) => duzleme(d, uzaya(y.d, q))), deger = (p: XY[]) => P.some((q) => ortak(p, q).length > 0);
  for (const y of yuz) { if (!tut(y) || V.ic(normal(y.d), n) < 0.9999 || Math.abs(uzaklik(d, y.d.o)) > 0.3) continue; for (const p of y.parca) { const q = T(y, p); if (deger(q)) { R.push(q); kim.add(kimin(y)); } } } if (!R.length) return null;
  let kalin: number | null = null; for (const y of yuz) { if (!tut(y) || !kim.has(kimin(y)) || V.ic(normal(y.d), n) > -0.999) continue; const t = -uzaklik(d, y.d.o); if (t < 0.5 || (kalin !== null && t >= kalin)) continue; if (y.parca.some((p) => deger(T(y, p).reverse()))) kalin = t; } return { R, kim: [...kim], kalin };
}
