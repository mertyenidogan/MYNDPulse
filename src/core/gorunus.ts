/** Kesit ve dış görünüşün çizgi resmi: arkada kalan çizgi gizlenir, kesilen duvar dolu gelir. */
import type { XY, XYZ } from './types';
import { boxOf, dist } from './geom';
import { duzleme, normal, ucgenle, V, type Duzlem, type GorunusParca, type Model } from './hacim';
import { kesModel, kirp } from './kesit';
import { eskizNesne } from './siluet';

/** Önünü kapatan dışbükey parça; q = a·u + b·v + c yüzün göze yakınlığı */
interface Perde { p: XY[]; b: [number, number, number, number]; a: number; e: number; c: number; /** duvar ya da kolon yüzü */ w: boolean }
export interface Gorunus { parca: GorunusParca[]; /** yapının dış çizgisi ve en sonda zemin: en kalın */ kalin: [XY, XY][]; cizgi: [XY, XY][]; /** geride kalanlar: ince çizilir */ ince: [XY, XY][] }
const HUCRE = 60, UZAK = 260;
/** Aynı doğrunun üstünde üst üste gelen çizgiler tek çizgi olur; kalının altındaki ince silinir */
function toparla(...hep: [XY, XY][][]) {
  const G = new Map<string, { u: XY; o: number; l: [number, number][][] }>(); hep.forEach((L, i) => { for (const [p, q] of L) { const d = dist(p, q); let u: XY = [(q[0] - p[0]) / d, (q[1] - p[1]) / d]; if (u[0] < -1e-6 || (Math.abs(u[0]) < 1e-6 && u[1] < 0)) u = [-u[0], -u[1]]; const o = p[1] * u[0] - p[0] * u[1], k = Math.round(u[0] * 500) + ',' + Math.round(u[1] * 500) + ',' + Math.round(o * 2); let g = G.get(k); if (!g) G.set(k, (g = { u, o, l: hep.map(() => []) })); const s = p[0] * u[0] + p[1] * u[1], t = q[0] * u[0] + q[1] * u[1]; g.l[i].push(s < t ? [s, t] : [t, s]); } });
  const bir = (l: [number, number][]) => { const o: [number, number][] = []; for (const [s, t] of l.sort((x, y) => x[0] - y[0])) { const e = o.at(-1); if (e && s <= e[1] + 0.2) e[1] = Math.max(e[1], t); else o.push([s, t]); } return o; }; for (const L of hep) L.length = 0;
  for (const { u, o, l } of G.values()) { const P = (s: number): XY => [u[0] * s - u[1] * o, u[1] * s + u[0] * o], ust: [number, number][] = []; l.forEach((h, i) => { let I = bir(h); for (const [s, t] of ust) I = I.flatMap(([c, e]) => ([[c, Math.min(e, s)], [Math.max(c, t), e]] as [number, number][]).filter(([x, y]) => y - x > 0.3)); for (const [s, t] of I) hep[i].push([P(s), P(t)]); ust.push(...I); }); }
}

/** p'den q'nun örttüğü yeri çıkarır */
function eksi(p: XY[], q: XY[]): XY[][] { const o: XY[][] = []; let r = p; for (let i = 0; i < q.length && r.length; i++) { const [a, b] = [q[i], q[(i + 1) % q.length]], L = dist(a, b); if (L < 1e-6) continue; const x = (b[1] - a[1]) / L, y = -(b[0] - a[0]) / L, f: [number, number, number] = [x, y, -(x * a[0] + y * a[1])], dis = kirp(r, f, true); if (dis.length) o.push(dis); r = kirp(r, f); } return o; }

/** d: bakılan düzlem, normali göze bakar. kes: düzlemin önünde kalan kesilip atılır. der: ardında görünen derinlik */
export function gorunusTam(m0: Model, d: Duzlem, { kes = true, der = Infinity }: { kes?: boolean; der?: number } = {}): Gorunus {
  const n = normal(d), m = kes ? kesModel(m0, [{ id: '*', ad: '', o: d.o, n }], false) : m0, T = (p: XYZ): XYZ => { const q = V.cik(p, d.o); return [V.ic(q, d.u), V.ic(q, d.v), V.ic(q, n)]; }, dik = Math.abs(n[2]) < 0.7;
  /* --- perdeler --- */
  const P: Perde[] = [], koy = (l: XYZ[], w = false) => { const p = l.map(([x, y]): XY => [x, y]), b = boxOf(p); if (b[2] - b[0] < 0.1 || b[3] - b[1] < 0.1) return; const [A, B, C] = l, x = V.dis(V.cik(B, A), V.cik(C, A)); if (Math.abs(x[2]) < 1e-6) return; const a = -x[0] / x[2], e = -x[1] / x[2], s = p.reduce((t, q, i) => t + q[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * q[1], 0); P.push({ p: s < 0 ? p.reverse() : p, b, a, e, c: A[2] - a * A[0] - e * A[1], w }); };
  for (const y of m.yuz) { if (y.gizli || y.s === 'cam' || V.ic(normal(y.d), n) < 0.02) continue; for (const p of y.parca) koy(p.map((q) => T([y.d.o[0] + y.d.u[0] * q[0] + y.d.v[0] * q[1], y.d.o[1] + y.d.u[1] * q[0] + y.d.v[1] * q[1], y.d.o[2] + y.d.u[2] * q[0] + y.d.v[2] * q[1]])), y.s === 'duvar'); }
  const fig = dik ? m.figur.flatMap((f) => { const [u, , q] = T(f.at); if (q > 0.5 || q < -der) return []; const E = eskizNesne(f.tur, f.w, f.h, f.s), v0 = T(f.at)[1], k = (l: XY[]): XYZ[] => l.map(([x, y]) => [u + x, v0 + y, q]); for (const g of E.govde) for (const t of ucgenle(g)) koy(k(t)); return [{ E, k, u, v0, f }]; }) : [];
  const S = new Map<number, Perde[]>(); for (const p of P) for (let i = Math.floor(p.b[0] / HUCRE); i <= Math.floor(p.b[2] / HUCRE); i++) { const s = S.get(i); if (s) s.push(p); else S.set(i, [p]); }
  /** Çizginin görünen parçaları, 0-1. İki yanından biri açıksa görünür: iki parçanın birleştiği yerden arkadaki sızmaz. */
  const gorunen = (a: XYZ, b: XYZ): [number, number][] => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.1) return []; const x = (-(b[1] - a[1]) / L) * 0.2, y = ((b[0] - a[0]) / L) * 0.2, k = (s: number) => yanGor([a[0] + x * s, a[1] + y * s, a[2]], [b[0] + x * s, b[1] + y * s, b[2]]), l = k(1); if (l.length === 1 && l[0][1] - l[0][0] > 1 - 1e-6) return l; const o: [number, number][] = [];
    for (const [s, t] of [...l, ...k(-1)].sort((p, q) => p[0] - q[0])) { const e = o.at(-1); if (e && s <= e[1] + 1e-6) e[1] = Math.max(e[1], t); else o.push([s, t]); } return o;
  };
  const yanGor = (a: XYZ, b: XYZ): [number, number][] => {
    const x = b[0] - a[0], y = b[1] - a[1], L = Math.hypot(x, y); if (L < 0.1) return []; let v: [number, number][] = [[0, 1]]; const v0 = Math.min(a[1], b[1]), v1 = Math.max(a[1], b[1]), u0 = Math.min(a[0], b[0]), u1 = Math.max(a[0], b[0]), i1 = Math.floor(u1 / HUCRE), i0 = Math.floor(u0 / HUCRE);
    for (let i = i0; i <= i1 && v.length; i++) for (const p of S.get(i) ?? []) {
      if (p.b[3] < v0 || p.b[1] > v1 || p.b[2] < u0 || p.b[0] > u1 || (i > i0 && Math.floor(p.b[0] / HUCRE) < i)) continue; const A = p.a * a[0] + p.e * a[1] + p.c - a[2], B = p.a * b[0] + p.e * b[1] + p.c - b[2]; if (A < 0.4 && B < 0.4) continue; let s = 0, t = 1; if (A < 0.4) s = (0.4 - A) / (B - A); else if (B < 0.4) t = (0.4 - A) / (B - A);
      for (let k = 0, q = p.p; k < q.length && s < t; k++) { const g = q[k], h = q[(k + 1) % q.length], l = dist(g, h); if (l < 1e-6) continue; const nx = -(h[1] - g[1]) / l, ny = (h[0] - g[0]) / l, f = (a[0] - g[0]) * nx + (a[1] - g[1]) * ny - 0.08, e = x * nx + y * ny; if (Math.abs(e) < 1e-9) { if (f < 0) t = -1; continue; } const r = -f / e; if (e > 0) s = Math.max(s, r); else t = Math.min(t, r); }
      if (t - s < 1e-6) continue; v = v.flatMap(([c, e]) => ([[c, Math.min(e, s)], [Math.max(c, t), e]] as [number, number][]).filter(([k, l]) => l - k > 1e-6));
    }
    return v.filter(([s, t]) => (t - s) * L > 0.3);
  }, ara = (a: XYZ, b: XYZ, t: number): XY => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  /** Noktada en önde duran yüz */
  const onde = (x: number, y: number): Perde | null => { let r: Perde | null = null, z = -Infinity; for (const p of S.get(Math.floor(x / HUCRE)) ?? []) { if (x < p.b[0] || x > p.b[2] || y < p.b[1] || y > p.b[3]) continue; const q = p.a * x + p.e * y + p.c; if (q <= z) continue; let ic = true; for (let k = 0; k < p.p.length && ic; k++) { const g = p.p[k], h = p.p[(k + 1) % p.p.length]; ic = (h[0] - g[0]) * (y - g[1]) - (h[1] - g[1]) * (x - g[0]) >= -1e-6; } if (ic) { r = p; z = q; } } return r; };
  /** 0: aynı duvar yüzünün içinde, çizilmez · 2: bir yanı boş, yapının dış çizgisi */
  const yeri = (p: XY, q: XY): 0 | 1 | 2 => { const l = dist(p, q), x = (-(q[1] - p[1]) / l) * 0.7, y = ((q[0] - p[0]) / l) * 0.7, m0: XY = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], a = onde(m0[0] + x, m0[1] + y), b = onde(m0[0] - x, m0[1] - y); if (!a || !b) return !a && !b ? 1 : 2; return a.w && b.w && Math.abs(a.a - b.a) < 0.01 && Math.abs(a.e - b.e) < 0.01 && Math.abs(a.a * m0[0] + a.e * m0[1] + a.c - b.a * m0[0] - b.e * m0[1] - b.c) < 0.3 ? 0 : 1; };
  /* --- çizgiler --- */
  const kesikli = m.yuz.some((y) => y.key.startsWith('k:*')), kalin: [XY, XY][] = [], cizgi: [XY, XY][] = [], ince: [XY, XY][] = [], var_ = new Set<string>(), R = (p: XY) => Math.round(p[0] * 2) + ',' + Math.round(p[1] * 2);
  for (const e of m.kenar) { let a = T(e.a), b = T(e.b); if (Math.max(a[2], b[2]) < -der || Math.min(a[2], b[2]) > 0.5) continue; if (a[0] > b[0] || (a[0] === b[0] && a[1] > b[1])) [a, b] = [b, a]; const uzak = e.s === 'cam' || (a[2] + b[2]) / 2 < -UZAK; for (const [s, t] of gorunen(a, b)) { const p = ara(a, b, s), q = ara(a, b, t), k = R(p) + ' ' + R(q); if (var_.has(k)) continue; var_.add(k); const h = e.s === 'cam' ? 1 : yeri(p, q); if (h) (h === 2 && dik && !kesikli ? kalin : uzak ? ince : cizgi).push([p, q]); } }
  /* --- kesilen gövde, cam, figür --- */
  const parca: GorunusParca[] = []; for (const y of m.yuz) if (y.s === 'cam' && Math.abs(V.ic(normal(y.d), n)) > 0.02) for (const p of y.parca) { const l = p.map((q) => T(V.art(V.art(y.d.o, y.d.u, q[0]), y.d.v, q[1]))), k = l.map(([a, b]): XY => [a, b]), b = boxOf(k), c = l.reduce((t, q) => t + q[2], 0) / l.length; if (c < -der || c > 0.5) continue; let kalan = [k.reduce((t, q, i) => t + q[0] * k[(i + 1) % k.length][1] - k[(i + 1) % k.length][0] * q[1], 0) < 0 ? k.reverse() : k]; for (const o of P) { if (o.b[0] >= b[2] || o.b[2] <= b[0] || o.b[1] >= b[3] || o.b[3] <= b[1] || !kalan.length) continue; kalan = kalan.flatMap((r) => { const M: XY = [r.reduce((t, q) => t + q[0], 0) / r.length, r.reduce((t, q) => t + q[1], 0) / r.length]; return o.a * M[0] + o.e * M[1] + o.c > c + 0.4 ? eksi(r, o.p) : [r]; }); } for (const r of kalan) parca.push({ p: r, t: 'cam' }); }
  for (const { E, k, u, v0, f } of fig) { const iz: NonNullable<GorunusParca['iz']> = []; for (const c of E.cizgi) { const l = k(c.p); let y: XY[] = []; const bit = () => { if (y.length > 1) iz.push({ ...c, p: y }); y = []; }; for (let i = 1; i < l.length; i++) { const v = gorunen(l[i - 1], l[i]); if (!v.length) { if (dist([l[i][0], l[i][1]], [l[i - 1][0], l[i - 1][1]]) >= 0.3) bit(); continue; } for (const [s, t] of v) { const a = ara(l[i - 1], l[i], s), b = ara(l[i - 1], l[i], t); if (s > 1e-6 || !y.length) { bit(); y = [a]; } y.push(b); if (t < 1 - 1e-6) bit(); } } bit(); } if (iz.length) parca.push({ p: [[u - f.w / 2, v0], [u + f.w / 2, v0], [u + f.w / 2, v0 + f.h], [u - f.w / 2, v0 + f.h]], t: 'yuz', govde: [], iz }); }
  for (const y of m.yuz) if (y.key.startsWith('k:*') && y.s === 'kesit') for (const p of y.parca) parca.push({ p: p.map((q) => duzleme(d, V.art(V.art(y.d.o, y.d.u, q[0]), y.d.v, q[1]))), t: 'kesit' });
  toparla(kalin, cizgi, ince);
  if (dik) { const x = [...kalin, ...cizgi, ...ince].flat().map((p) => p[0]); if (x.length) { const v = -d.o[2]; kalin.push([[Math.min(...x) - 80, v], [Math.max(...x) + 80, v]]); } }
  return { parca, kalin, cizgi, ince };
}
