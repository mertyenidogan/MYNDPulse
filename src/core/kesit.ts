/**
 * Kesit düzlemleri ve görünüşler.
 * Kesit modelin kendisini keser: kesilen yüz de öbürleri gibi bir yüzdür, kalem ona tutunur, çizim onunla gider.
 */
import type { BaseModel, KesitRec, XY, XYZ } from './types';
import { boxOf, dist } from './geom';
import { govdeIzi } from './govde';
import { oyulmus, prizmaIzi } from './oyma';
import { ccw, duzleme, duzlemKur, ucgenle, uzaya, V, type Duzlem, type Kati, type Kenar, type Model, type Sinif, type Yuz } from './hacim';

/** n: baktığımız yan. Düzlemin n yanında kalan kaldırılır. */
export interface Kesit { id: string; ad: string; o: XYZ; n: XYZ; /** görünen derinlik; yoksa hepsi */ der?: number; /** BIM'deki kesit çizgisinin iki ucu, düzlemin u ekseninde */ en?: [number, number]; /** BIM'de tanımlı: yeri burada değişmez */ bim?: 1; /** kesit değil, dışarıdan görünüş */ gor?: 1 }
export type Yarim = [number, number, number];
const EPS = 0.02;

/** Düzlemin başlangıcı dünyanın başlangıcından inen diktir: kesit kaydırılınca üstündeki çizim yana kaymaz */
export function kesitDuzlemi({ o, n }: Pick<Kesit, 'o' | 'n'>): Duzlem { const c = V.ic(o, n); return duzlemKur(n, [n[0] * c, n[1] * c, n[2] * c]); }
/** Kesitin yeri: kot ya da yöndeki uzaklık */
export const kesitOlcu = ({ o, n }: Pick<Kesit, 'o' | 'n'>) => `${Math.round(V.ic(o, n) * (yan(n) < 0 ? -1 : 1)) || 0} cm`;

/** Kesitin üstüne çizilen kâğıdın anahtarı. Her yanın kâğıdı ayrıdır: kesit çevrilince öbür yandan çizilen aynalanmaz. */
export const kesitRef = (k: Pick<Kesit, 'id' | 'n'>) => 'k:' + k.id + (yan(k.n) < 0 ? '~' : '');
const yan = (n: XYZ) => (Math.abs(n[2]) > 0.7 ? n[2] : Math.abs(n[0]) > Math.abs(n[1]) ? n[0] : n[1]);
/** Kâğıdın kesiti */
export const kesitId = (ref: string) => (ref.startsWith('k:') ? ref.slice(2).replace(/~$/, '') : null);
export const cevrik = <T extends Pick<Kesit, 'n'>>(k: T): T => ({ ...k, n: V.art([0, 0, 0], k.n, -1).map((v) => v || 0) as XYZ });

/** a·x + b·y + c ≤ 0 olan parça; ters: ≥ 0 */
export function kirp(p: XY[], [a, b, c]: Yarim, ters = false): XY[] {
  const s = ters ? -1 : 1, f = p.map((q) => (a * q[0] + b * q[1] + c) * s), o: XY[] = []; if (f.every((v) => v <= EPS)) return p; if (f.every((v) => v >= -EPS)) return [];
  p.forEach((q, i) => { const j = (i + 1) % p.length, r = p[j]; if (f[i] <= 0) o.push(q); if (f[i] < 0 !== f[j] < 0 && f[i] !== 0 && f[j] !== 0) { const t = f[i] / (f[i] - f[j]); o.push([q[0] + (r[0] - q[0]) * t, q[1] + (r[1] - q[1]) * t]); } }); return o.length > 2 ? o : [];
}
/** Dışbükey parçadan kesitlerin kaldırdığını çıkarır. dilim: yalnız hepsinin birden kaldırdığı köşe gider. */
function kes(p: XY[], F: Yarim[], dilim: boolean): XY[][] {
  if (!dilim) { let r = p; for (const f of F) { r = kirp(r, f); if (!r.length) return []; } return [r]; }
  let r = p; for (const f of F) { r = kirp(r, f, true); if (!r.length) return [p]; } const o: XY[][] = []; r = p; for (const f of F) { const k = kirp(r, f); if (k.length) o.push(k); r = kirp(r, f, true); if (!r.length) break; } return o;
}
/** Çizginin kalan parçaları */
function kesCizgi(a: XYZ, b: XYZ, K: { n: XYZ; c: number }[], dilim: boolean): [number, number][] {
  let x = 0, y = 1; const R: [number, number][] = K.map(({ n, c }) => { const f = V.ic(n, a) - c, g = V.ic(n, b) - c; /* kaldırılan aralık */ if (f <= EPS && g <= EPS) return [1, 0]; if (f >= -EPS && g >= -EPS) return [0, 1]; const t = f / (f - g); return f > 0 ? [0, t] : [t, 1]; });
  if (dilim) { for (const [p, q] of R) { x = Math.max(x, p); y = Math.min(y, q); } if (y - x < 1e-6) return [[0, 1]]; return ([[0, x], [y, 1]] as [number, number][]).filter(([p, q]) => q - p > 1e-6); }
  for (const [p, q] of R) { if (q <= p) continue; if (p <= 0 && q >= 1) return []; if (p <= 0) x = Math.max(x, q); else y = Math.min(y, p); } return y - x > 1e-6 ? [[x, y]] : [];
}
/** Gövdenin düzlemdeki izi, düzlemin koordinatında dışbükey parçalar */
export function izi(k: Kati, d: Duzlem, n: XYZ, c: number): XY[][] {
  if (Math.abs(n[2]) > 0.7) { const z = c * Math.sign(n[2]); return z > k.z0 + EPS && z < k.z1 - EPS ? ucgenle(k.p).map((p) => ccw(p.map(([x, y]) => duzleme(d, [x, y, z])))) : []; }
  /* düzleme yalnız dayanan gövde kesilmiş sayılmaz */ const f = k.p.map(([x, y]) => n[0] * x + n[1] * y - c), s: number[] = []; if (!f.some((v) => v > EPS) || !f.some((v) => v < -EPS)) return []; for (let i = 0; i < f.length; i++) { const j = (i + 1) % f.length; if (f[i] > 0 === f[j] > 0) continue; const t = f[i] / (f[i] - f[j]), a = k.p[i], b = k.p[j]; s.push(duzleme(d, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0])[0]); }
  s.sort((a, b) => a - b); const o: XY[][] = []; for (let i = 0; i + 1 < s.length; i += 2) if (s[i + 1] - s[i] > 0.1) o.push([[s[i], k.z0], [s[i + 1], k.z0], [s[i + 1], k.z1], [s[i], k.z1]]); return o;
}
const kutular = new WeakMap<Yuz, [XYZ, XYZ]>();
/** Yüz düzlemin hangi yanında: -1 kalır, 1 kalkar, 0 kesilir */
function yani(y: Yuz, n: XYZ, c: number): -1 | 0 | 1 {
  let k = kutular.get(y); if (!k) { const a: XYZ = [1e9, 1e9, 1e9], b: XYZ = [-1e9, -1e9, -1e9]; for (const p of y.parca) for (const q of p) { const w = uzaya(y.d, q); for (let j = 0; j < 3; j++) { if (w[j] < a[j]) a[j] = w[j]; if (w[j] > b[j]) b[j] = w[j]; } } kutular.set(y, (k = [a, b])); }
  let lo = -c, hi = -c; for (let j = 0; j < 3; j++) { const p = n[j] * k[0][j], q = n[j] * k[1][j]; lo += Math.min(p, q); hi += Math.max(p, q); } return hi <= EPS ? -1 : lo >= -EPS ? 1 : 0;
}
const KOYU: Sinif[] = ['duvar', 'kesit'];
/** Modeli keser: yüzler, kenarlar ve figürler kısalır, kesilen gövdenin içi dolu yüz olur */
export function kesModel(m: Model, l: Kesit[], dilim: boolean): Model {
  if (!l.length) return m; const K = l.map((k) => ({ k, n: k.n, c: V.ic(k.n, k.o), d: kesitDuzlemi(k) })), yarim = (d: Duzlem, { n, c }: { n: XYZ; c: number }): Yarim => [V.ic(n, d.u), V.ic(n, d.v), V.ic(n, d.o) - c], yuz: Yuz[] = [], kenar: Kenar[] = [];
  for (const y of m.yuz) { const yer = K.map((q) => yani(y, q.n, q.c)); /* çoğu yüz kesitin bir yanındadır */ if (dilim ? yer.includes(-1) : yer.every((v) => v === -1)) { yuz.push(y); continue; } if (dilim ? yer.every((v) => v === 1) : yer.includes(1)) continue; const F = K.map((q) => yarim(y.d, q)); let ayni = true; const parca = y.parca.flatMap((p) => { const r = kes(p, F, dilim); if (r.length !== 1 || r[0] !== p) ayni = false; return r; }); if (parca.length) yuz.push(ayni ? y : { ...y, parca }); }
  for (const e of m.kenar) for (const [p, q] of kesCizgi(e.a, e.b, K, dilim)) { if (p === 0 && q === 1) { kenar.push(e); continue; } const y = V.cik(e.b, e.a); kenar.push({ ...e, a: V.art(e.a, y, p), b: V.art(e.a, y, q) }); }
  const oyuk = (m.oyuk ?? []).flatMap((o) => o.F), bul = new Map(m.bul); K.forEach((q, i) => {
    const F = K.filter((_, j) => j !== i).map((r) => yarim(q.d, r)), key = kesitRef(q.k), ek = (p: XY[]) => { let r = p; for (const f of F) { r = kirp(r, f, dilim); if (!r.length) break; } return r; }, koyu: XY[][] = [], acik = new Map<Sinif, XY[][]>();
    for (const g of [...m.kati, ...(m.govde ?? [])]) { if ('gv' in g || g.s === 'cam') continue; const t = 'u' in g ? g.koyu : KOYU.includes(g.s); for (const p of 'u' in g ? govdeIzi(g, q.d, q.n, q.c) : izi(g, q.d, q.n, q.c)) { const r0 = ek(p); if (!r0.length) continue; for (const r of oyuk.length ? oyulmus([ccw(r0)], q.d, oyuk) : [r0]) { if (t) koyu.push(r); else { const a = acik.get(g.s); if (a) a.push(r); else acik.set(g.s, [r]); } if (!t) r.forEach((a, j) => { const b = r[(j + 1) % r.length]; kenar.push({ a: V.art(V.art(q.d.o, q.d.u, a[0]), q.d.v, a[1]), b: V.art(V.art(q.d.o, q.d.u, b[0]), q.d.v, b[1]), s: g.s, id: key }); }); } } }
    // Yüzeyden dışarı çekilen kütlenin içi de dolar
    for (const c of m.cikma ?? []) for (const F of c.F) { const r0 = ek(prizmaIzi(F, q.d)); if (r0.length) for (const r of oyulmus([ccw(r0)], q.d, oyuk)) { const a = acik.get('kutle'); if (a) a.push(r); else acik.set('kutle', [r]); } }
    const o = { key, ad: q.k.ad, d: q.d }; if (koyu.length) yuz.push({ ...o, s: 'kesit', parca: koyu }); for (const [s, parca] of acik) yuz.push({ ...o, s, parca }); bul.set(key, { ...o, s: 'kesit', parca: koyu });
    // Döşeme ve tavanın kesildiği yer: yüzü olmayan döşeme çizgiyle okunur
    if (Math.abs(q.n[2]) < 0.7) for (const y of m.yuz) if (y.key === 'zemin' || y.key === 'tavan') { const z = y.d.o[2]; for (const p of y.parca) for (const r of izi({ p: p.map(([a, b]): XY => (y.key === 'tavan' ? [a, -b] : [a, b])), z0: z, z1: z + 1, s: 'duvar' }, q.d, q.n, q.c)) { const [a, b] = [r[0][0], r[1][0]], P = (u: number): XYZ => [q.d.o[0] + q.d.u[0] * u, q.d.o[1] + q.d.u[1] * u, z]; for (const [s, t] of kesCizgi(P(a), P(b), K.filter((_, j) => j !== i).map((w) => (dilim ? { n: V.art([0, 0, 0], w.n, -1), c: -w.c } : w)), false)) kenar.push({ a: P(a + (b - a) * s), b: P(a + (b - a) * t), s: 'duvar', id: key }); } }
  });
  const kalir = (p: XYZ) => { const f = K.map(({ n, c }) => V.ic(n, p) - c > EPS && Math.abs(n[2]) < 0.7); return dilim ? !f.every(Boolean) : !f.some(Boolean); };
  return { ...m, yuz, kenar, bul, figur: m.figur.filter((f) => kalir(f.at)) };
}

/* ---- yönler ve görünüşler ---- */
/** Yapının ana doğrultusu, radyan: duvarların çoğunun yönü. Eğri duran binada X ve Y bina ile döner. */
export function anaYon(m: Pick<Model, 'kati'>): number {
  const g = new Float64Array(90), t = new Float64Array(90); for (const k of m.kati) if (k.s === 'duvar') k.p.forEach((a, i) => { const b = k.p[(i + 1) % k.p.length], L = dist(a, b); if (L < 30) return; const q = ((((Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI) % 90) + 90) % 90, j = Math.round(q) % 90; g[j] += L; t[j] += L * (q - j > 45 ? q - 90 : q); });
  let en = 0; for (let i = 1; i < 90; i++) if (g[i] > g[en] * 1.001) en = i; if (!g[en]) return 0; let a = t[en] / g[en]; if (a > 45) a -= 90; return Math.abs(a) < 0.05 ? 0 : (a * Math.PI) / 180;
}
export type Eksen = 'x' | 'y' | 'z';
export const eksenYonu = (e: Eksen, a: number): XYZ => (e === 'z' ? [0, 0, 1] : e === 'x' ? [Math.cos(a), Math.sin(a), 0] : [-Math.sin(a), Math.cos(a), 0]);
export const EKSEN_RENK: Record<Eksen, string> = { x: '#E5484D', y: '#2F9E44', z: '#2563EB' };
export interface Cephe { ref: string; ad: string; kisa: string; d: Duzlem }
/** Dört dış görünüş: yapının en dıştaki duvar yüzünden, dışarıdan içeri bakar */
export function cepheler(m: Model): Cephe[] {
  const a = anaYon(m), D = m.kati.filter((k) => k.s === 'duvar'), p: XY[] = (D.length ? D : m.kati).flatMap((k) => k.p); if (!p.length) { const b = m.kutu; if (isFinite(b[0])) p.push([b[0], b[1]], [b[2], b[3]]); else p.push([0, 0]); }
  const x = eksenYonu('x', a), y = eksenYonu('y', a), T = (n: XYZ, k: number): XYZ => [n[0] * k || 0, n[1] * k || 0, 0]; return ([['on', 'Ön', T(y, -1)], ['arka', 'Arka', T(y, 1)], ['sol', 'Sol', T(x, -1)], ['sag', 'Sağ', T(x, 1)]] as [string, string, XYZ][]).map(([ref, kisa, n]) => { const c = Math.max(...p.map((q) => q[0] * n[0] + q[1] * n[1])); return { ref: 'g:' + ref, ad: kisa + ' görünüş', kisa, d: duzlemKur(n, [n[0] * c, n[1] * c, 0]) }; });
}
export const cizimYuzu = (ref: string) => ref.startsWith('k:') || ref.startsWith('g:');

/** Yapının kendi verdiği iki kesit: uzunluğuna ve enine. Merdivenden, yoksa en çok kapı ve pencereyi gören yerden geçer.
    Kimlik yöne bağlıdır: plan büyüyüp uzun yanı değişince yalnız adları yer değiştirir, üstlerine çizilen yerinde kalır. */
const hazirlar = new WeakMap<Model, Kesit[]>(); export const SABIT_KESIT = ['boy', 'en'];
export function hazirKesitler(m: Model): Kesit[] { let h = hazirlar.get(m); if (!h) hazirlar.set(m, (h = hazirKur(m))); return h; }
function hazirKur(m: Model): Kesit[] {
  const D = m.kati.filter((k) => k.s === 'duvar'); if (!D.length) return []; const a = anaYon(m), S = (n: XYZ, l: Kati[]) => { const q = l.flatMap((k) => k.p.map((p) => p[0] * n[0] + p[1] * n[1])); return [Math.min(...q), Math.max(...q)]; }, x = eksenYonu('x', a), y = eksenYonu('y', a), ex = S(x, D), ey = S(y, D), uzun = ex[1] - ex[0] >= ey[1] - ey[0], mer = m.kati.filter((k) => k.s === 'merdiven');
  const yer = (n: XYZ, [q0, q1]: number[]) => { if (mer.length) { const [s, t] = S(n, mer); if (t - s < 0.7 * (q1 - q0)) return Math.round((s + t) / 10) * 5; } let en = -1e9, iyi = (q0 + q1) / 2; for (let c = q0 + 0.18 * (q1 - q0); c <= q1 - 0.18 * (q1 - q0); c += 5) { let p = -(3 * Math.abs(c - (q0 + q1) / 2)) / (q1 - q0); const d = kesitDuzlemi({ o: V.art([0, 0, 0], n, c), n }); for (const k of m.kati) { if (k.s !== 'duvar' && k.s !== 'cam' && k.s !== 'kapi') continue; const w = izi(k, d, n, c).reduce((t, r) => t + Math.abs(r[1][0] - r[0][0]), 0); if (!w) continue; p += k.s === 'duvar' ? -Math.max(0, w - 45) / 25 : k.s === 'cam' ? 0.9 : 0.6; } if (p > en) { en = p; iyi = c; } } return Math.round(iyi / 5) * 5; };
  const K = (id: string, ad: string, e: XYZ, u: number[], s: number): Kesit => ({ id, ad, o: V.art([0, 0, 0], e, yer(e, u)), n: V.art([0, 0, 0], e, s) }); return [K('boy', uzun ? 'Boy kesiti' : 'En kesiti', y, ey, -1), K('en', uzun ? 'En kesiti' : 'Boy kesiti', x, ex, 1)];
}
/** c'ye en yakın, bir duvarın içinden boydan boya geçmeyen yer */
export function bosYer(m: Pick<Model, 'kati'>, n: XYZ, c: number, G = 5): number {
  const D = m.kati.filter((k) => k.s === 'duvar'), dolu = (q: number) => { const d = kesitDuzlemi({ o: V.art([0, 0, 0], n, q), n }); return D.some((k) => izi(k, d, n, q).some((r) => Math.abs(r[1][0] - r[0][0]) > 100)); }, adim = Math.max(G, 5); for (let i = 0; i * adim <= 200; i++) for (const s of i ? [i, -i] : [0]) { const q = c + s * adim; if (!dolu(q) && !dolu(q + 6) && !dolu(q - 6)) return q; } return c;
}
/** Kesit ve görünüşler de üstüne çizilen yüzeylerdir: modele adlarıyla eklenir */
export function kesitliModel(m: Model, base: BaseModel | null, l: KesitRec[]): Model & { kesit: Kesit[]; cephe: Cephe[]; /** hazır iki kesitin bugünkü yeri */ hazir: Kesit[] } {
  const kisa = (id: string) => id.split(':').at(-1)!, hazir = hazirKesitler(m), kayit = kesitleri(base, l.map((k) => ({ ...k, id: kisa(k.id), ad: hazir.find((h) => h.id === kisa(k.id))?.ad ?? k.ad }))), v = new Set(kayit.map((k) => k.id)), sira = (k: Kesit) => (k.bim ? 0 : !SABIT_KESIT.includes(k.id) ? 3 : k.ad.startsWith('Boy') ? 1 : 2), kesit = [...kayit, ...hazir.filter((k) => !v.has(k.id))].sort((a, b) => sira(a) - sira(b)), cephe = cepheler(m), bul = new Map(m.bul);
  for (const k of kesit) for (const q of [k, cevrik(k)]) { const key = kesitRef(q); bul.set(key, { key, ad: k.ad, s: 'kesit', d: kesitDuzlemi(q), parca: [] }); } for (const c of cephe) bul.set(c.ref, { key: c.ref, ad: c.ad, s: 'duvar', d: c.d, parca: [] }); return { ...m, bul, kesit, cephe, hazir };
}

/** Altlıktaki ve kullanıcının çizdiği kesitler */
export function kesitleri(base: BaseModel | null, l: KesitRec[]): Kesit[] {
  const o: Kesit[] = (base?.sections ?? []).map((s) => { const n: XYZ = [-s.look[0] || 0, -s.look[1] || 0, 0], k: Kesit = { id: 'b.' + s.guid, ad: s.name, o: [s.a[0], s.a[1], 0], n, bim: 1 }, d = kesitDuzlemi(k), u = boxOf([duzleme(d, [...s.a, 0]), duzleme(d, [...s.b, 0])]); return { ...k, en: [u[0], u[2]], ...(s.depth ? { der: s.depth } : {}), ...(s.kind === 'elevation' ? { gor: 1 as const } : {}) }; });
  return [...o, ...l.map(({ id, ad, o, n, der }) => ({ id, ad, o, n, ...(der ? { der } : {}) }))];
}
/** Sıradaki boş harf */
export const kesitHarfi = (l: { ad: string }[]) => { const v = new Set(l.map((k) => k.ad)); for (let i = 0; ; i++) { const h = String.fromCharCode(65 + (i % 26)) + (i > 25 ? Math.floor(i / 26) + 1 : ''); if (!v.has(h)) return h; } };
