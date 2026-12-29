/**
 * İnsan ve ağaç: tek tariften üç görünüş. Dolu silüet görünüş ve kesitte, elle çizilmiş gibi duran çizgi hem görünüşte hem 3B'de kullanılır.
 * Koordinat: x ortadan, y yerden yukarı, santimetre. Her şey koda dayanır, resim dosyası yoktur.
 */
import type { XY } from './types';

export type EskizTur = 'agac' | 'cam' | 'servi' | 'palmiye' | 'cali' | 'insan' | 'yuruyen' | 'cift' | 'cocuk' | 'oturan';
export interface Iz { p: XY[]; /** 1 cm'lik kalemin katı */ w: number; /** koyuluk */ o: number }
export interface EskizNesne { /** çizginin arkasını kapatan kâğıt */ govde: XY[][]; cizgi: Iz[] }

/** Tohumlu rastgele: aynı nesne her cihazda ve her bakışta aynı çizilir */
export const rastgele = (s: number) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const tohum = (id: string) => { let h = 2166136261; for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619); return (h >>> 0) % 997; };
const TAU = Math.PI * 2, INSAN = new Set<EskizTur>(['insan', 'yuruyen', 'cift', 'cocuk', 'oturan']);
export const insanMi = (t: EskizTur) => INSAN.has(t);

/** Plandaki taç çapından boy; insanda kişiye göre değişir */
export function boyu(t: EskizTur, w: number, s = 0): number {
  const r = rastgele(s + 7)(), k = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
  switch (t) { case 'agac': return k(w * 1.55 + 90, 220, 1400) * (0.94 + r * 0.12); case 'cam': return k(w * 2.3, 200, 1800) * (0.95 + r * 0.1); case 'servi': return k(w * 5.6, 250, 1500) * (0.95 + r * 0.1); case 'palmiye': return k(w * 1.5 + 60, 250, 1200) * (0.95 + r * 0.1); case 'cali': return w * (0.72 + r * 0.12); case 'cocuk': return 104 + r * 22; case 'oturan': return 133; default: return 162 + r * 20; }
}

/* ---- çizgi: elle atılmış, ucu taşan, hafif dalgalı ---- */
/** Kırık çizginin üstünden giden titrek kalem */
function elle(r: () => number, l: XY[], am = 0.006): XY[] {
  const o: XY[] = [], f = r() * 6.3, g = r() * 6.3; let s = 0; for (let i = 0; i < l.length - 1; i++) { const [a, b] = [l[i], l[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = Math.max(1, Math.round(L / 9)), nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L; for (let k = i ? 1 : 0; k <= n; k++) { const t = k / n, q = s + L * t, d = am * Math.sqrt(L * 100) * (Math.sin(q * 0.043 + f) + 0.55 * Math.sin(q * 0.107 + g)); o.push([a[0] + (b[0] - a[0]) * t + nx * d, a[1] + (b[1] - a[1]) * t + ny * d]); } s += L; } return o;
}
/** Köşeleri kırar, uçlar yerinde kalır */
const yuvarla = (l: XY[]): XY[] => (l.length < 3 ? [...l] : [l[0], ...l.slice(0, -1).flatMap((a, i): XY[] => { const b = l[i + 1], K = (t: number): XY => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; return i === 0 ? [K(0.78)] : i === l.length - 2 ? [K(0.22)] : [K(0.22), K(0.78)]; }), l.at(-1)!]);
/** Yumuşak eğri: noktalardan geçer */
function egri(l: XY[], n = 6): XY[] { const o: XY[] = []; for (let i = 0; i < l.length - 1; i++) { const a = l[Math.max(0, i - 1)], b = l[i], c = l[i + 1], d = l[Math.min(l.length - 1, i + 2)]; for (let k = 0; k < n; k++) { const t = k / n, h = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3); o.push([h(0), h(1)]); } } o.push(l.at(-1)!); return o; }
/** Taç: üst üste üç gevşek tur ve birkaç yaprak çentiği */
export function tac(r: () => number, tur = 3, centik = 9): XY[][] {
  const L: XY[][] = []; for (let k = 0; k < tur; k++) { const f = r() * 6, g = r() * 6, c: XY = [(r() - 0.5) * 0.22, (r() - 0.5) * 0.18], b = r() * 6, m = k ? 0.72 + r() * 0.16 : 1, p: XY[] = []; for (let j = 0; j <= 46; j++) { const a = b + (j / 46) * TAU * 1.12, q = m * (1 + 0.085 * Math.sin(6 * a + f) + 0.05 * Math.sin(11 * a + g)); p.push([c[0] + Math.cos(a) * q, c[1] + Math.sin(a) * q * 0.94]); } L.push(p); }
  for (let k = 0; k < centik; k++) { const a = -0.15 - k * 0.17, q = 0.5 + r() * 0.34; L.push([[Math.cos(a) * q, Math.sin(a) * q], [Math.cos(a) * q + 0.2, Math.sin(a) * q + 0.16]]); } return L;
}
const daire = (x: number, y: number, a: number, b = a, n = 28): XY[] => Array.from({ length: n }, (_, i): XY => [x + a * Math.cos((i / n) * TAU), y + b * Math.sin((i / n) * TAU)]);

/** Boyun oranı (y: 0 ayak, 1 tepe; x aynı ölçekte) */
const POZ: Record<'insan' | 'yuruyen' | 'cocuk' | 'oturan' | 'etek', { bas: [number, number, number]; iz: XY[][] }> = {
  insan: { bas: [0, 0.93, 0.066], iz: [[[-0.012, 0.85], [-0.115, 0.8], [-0.128, 0.46], [-0.06, 0.44], [-0.076, 0]], [[-0.012, 0.85], [0.1, 0.79], [0.138, 0.5], [0.05, 0.45], [0.098, 0.02]]] },
  yuruyen: { bas: [0.03, 0.93, 0.066], iz: [[[0.01, 0.85], [-0.075, 0.79], [-0.12, 0.62], [-0.05, 0.47], [-0.09, 0.27], [-0.2, 0.05], [-0.16, 0.02]], [[0.01, 0.85], [0.075, 0.78], [0.16, 0.6], [0.06, 0.47], [0.1, 0.27], [0.17, 0.02], [0.215, 0.03]], [[-0.05, 0.47], [0.06, 0.46]]] },
  cocuk: { bas: [0, 0.9, 0.092], iz: [[[-0.015, 0.79], [-0.12, 0.74], [-0.135, 0.44], [-0.065, 0.42], [-0.08, 0]], [[-0.015, 0.79], [0.1, 0.75], [0.225, 0.95]], [[0.095, 0.73], [0.1, 0.42], [0.055, 0.42], [0.085, 0.01]]] },
  oturan: { bas: [-0.02, 0.92, 0.08], iz: [[[-0.03, 0.82], [-0.115, 0.75], [-0.12, 0.42], [-0.1, 0.37], [0.27, 0.385], [0.3, 0.02], [0.37, 0.02]], [[-0.03, 0.82], [0.05, 0.74], [0.075, 0.55], [0.22, 0.46]], [[0.075, 0.55], [0.06, 0.45], [0.24, 0.44], [0.255, 0.05]]] },
  etek: { bas: [0, 0.93, 0.066], iz: [[[0, 0.85], [-0.09, 0.79], [-0.115, 0.52]], [[-0.075, 0.76], [-0.05, 0.62], [-0.14, 0.3], [0.13, 0.3], [0.05, 0.62], [0.08, 0.76]], [[0, 0.85], [0.09, 0.79], [0.12, 0.53]], [[-0.05, 0.3], [-0.055, 0.01]], [[0.05, 0.3], [0.06, 0.02]]] },
};
function kisi(ad: keyof typeof POZ, h: number, x: number, s: 1 | -1, r: () => number, o: EskizNesne) { const P = POZ[ad], N = ([a, b]: XY): XY => [x + a * s * h, b * h], b = P.bas; const [g0, g1] = ad === 'etek' ? [P.iz[1], []] : ad === 'cocuk' ? [P.iz[0], P.iz[2]] : ad === 'oturan' ? [P.iz[0].slice(0, 4), P.iz[1].slice(0, 3)] : [P.iz[0], P.iz[1]]; o.govde.push([...yuvarla(yuvarla(g0.map(N))), ...yuvarla(yuvarla(g1.map(N))).reverse()], daire(...N([b[0], b[1]]), b[2] * h)); o.cizgi.push({ p: elle(r, [...daire(...N([b[0], b[1]]), b[2] * h, b[2] * h * 1.08, 16), ...daire(...N([b[0], b[1]]), b[2] * h, b[2] * h * 1.08, 16).slice(0, 3)], 0.002), w: 0.95, o: 0.8 }); for (const l of P.iz) o.cizgi.push({ p: elle(r, yuvarla(yuvarla(l.map(N))), 0.003), w: 0.95, o: 0.8 }); }

/** Elle çizilmiş hâli: w taç genişliği, h boy */
export function eskizNesne(t: EskizTur, w: number, h: number, s: number): EskizNesne {
  const r = rastgele(s + 29), o: EskizNesne = { govde: [], cizgi: [] }, R = w / 2, ekle = (p: XY[], k: number, a: number) => o.cizgi.push({ p, w: k, o: a });
  if (t === 'agac') {
    const ry = Math.min(h * 0.4, Math.max(h * 0.28, R)), cy = h - ry, g = Math.max(4, h * 0.015), T = cy - ry * 0.86, L = tac(r); o.govde.push(L[0].slice(0, 42).map(([a, b]): XY => [a * R * 0.97, cy + b * ry * 0.97]));
    ekle(elle(r, [[-g, 0], [-g * 0.7, T]]), 1, 0.72); ekle(elle(r, [[g, 0], [g * 0.6, T]]), 1, 0.72); if (R > 90) { ekle(elle(r, [[-g * 0.6, T], [-R * 0.3, cy - ry * 0.1]]), 0.75, 0.4); ekle(elle(r, [[g * 0.5, T], [R * 0.26, cy]]), 0.75, 0.4); }
    L.forEach((l, i) => ekle(l.map(([a, b]): XY => [a * R, cy + b * ry]), i ? 0.75 : 1.1, i === 0 ? 0.74 : i < 3 ? 0.36 : 0.32));
  } else if (t === 'cam') {
    const y0 = h * 0.1, n = Math.max(7, Math.round(h / 62)), sol: XY[] = [], sag: XY[] = [], g = Math.max(4, h * 0.014); for (let i = 1; i <= n; i++) { const k = i / n, y = h - (h - y0) * k, e = R * (0.06 + 0.94 * k ** 0.92) * (0.9 + r() * 0.18), ic = e * 0.62; sol.push([-ic, y + (h / n) * 0.18], [-e, y - (h / n) * 0.32]); sag.push([ic, y + (h / n) * 0.18], [e, y - (h / n) * 0.32]); }
    o.govde.push([[0, h], ...sag, ...sol.reverse()]); sol.reverse(); ekle(elle(r, [[-g, 0], [-g, y0]]), 1, 0.72); ekle(elle(r, [[g, 0], [g, y0]]), 1, 0.72); ekle([[0, h], ...sol], 1.05, 0.74); ekle([[0, h], ...sag], 1.05, 0.74);
    const z: XY[] = []; for (let i = 1; i < n * 2; i++) { const k = i / (n * 2), y = h - (h - y0) * k; z.push([(i % 2 ? -1 : 1) * R * k ** 0.92 * (0.5 + r() * 0.35), y]); } ekle(egri(z, 4), 0.75, 0.36); ekle(elle(r, [[0, h * 0.97], [0, y0]]), 0.75, 0.32);
  } else if (t === 'servi') {
    const y0 = h * 0.05, prof = (k: number) => Math.sin(Math.PI * Math.min(1, k ** 0.62)) ** 0.75, yan = (m: number, f: number): XY[] => [1, -1].flatMap((s) => Array.from({ length: 21 }, (_, i): XY => { const k = s > 0 ? i / 20 : 1 - i / 20; return [s * m * R * (prof(k) * (1 + 0.07 * Math.sin(k * 21 + f) + 0.05 * Math.sin(k * 37 + f * 2))) , y0 + (h - y0) * k]; }));
    o.govde.push(yan(0.96, 1)); const g = Math.max(3, h * 0.009); ekle([[-g, 0], [-g, y0 * 1.6]], 1, 0.72); ekle([[g, 0], [g, y0 * 1.6]], 1, 0.72); ekle([...yan(1, r() * 6), yan(1, 0)[0]], 1.05, 0.74); ekle(yan(0.7, r() * 6), 0.75, 0.36); for (let i = 0; i < 6; i++) { const a = (r() - 0.5) * R, y = h * (0.15 + r() * 0.45); ekle(elle(r, [[a, y], [a * 0.75, y + h * (0.1 + r() * 0.12)]]), 0.75, 0.32); }
  } else if (t === 'palmiye') {
    const T = h - R * 0.42, g = Math.max(4, h * 0.016), eg = (r() - 0.5) * h * 0.06, y = (k: number): number => eg * Math.sin(k * 1.6); for (const s of [-1, 1]) ekle(Array.from({ length: 12 }, (_, i): XY => [y(i / 11) + s * g * (1 - 0.35 * (i / 11)), (T * i) / 11]), 1, 0.72); for (let i = 1; i < h / 34; i++) { const k = (i * 34) / h; if (k * h > T - 8) break; ekle([[y(k) - g * 0.8, k * h], [y(k) + g * 0.8, k * h + 3]], 0.7, 0.3); }
    const c: XY = [y(1), T]; o.govde.push(daire(c[0], c[1], R * 0.18, R * 0.16)); const n = 11; for (let i = 0; i < n; i++) { const a = -0.5 + (i / (n - 1)) * (Math.PI + 1), L = R * (0.86 + r() * 0.16), ux = Math.cos(a), uy = Math.sin(a), dal = Array.from({ length: 9 }, (_, j): XY => { const q = j / 8; return [c[0] + ux * L * q, c[1] + uy * L * 0.72 * q + R * 0.34 * q - R * 0.62 * q * q * (0.55 + Math.abs(ux) * 0.6)]; }); ekle(dal, 1, 0.7); for (let j = 2; j < 9; j++) { const p = dal[j], d = dal[j - 1], m = Math.hypot(p[0] - d[0], p[1] - d[1]) || 1, b = R * 0.17 * (1 - Math.abs(j - 5) / 7), tx = (p[0] - d[0]) / m, ty = (p[1] - d[1]) / m; ekle([p, [p[0] + (tx * 0.5 + ty * 0.55) * b, p[1] + (ty * 0.5 - tx * 0.55) * b - b * 0.55]], 0.7, 0.42); if (j % 2) ekle([p, [p[0] + (tx * 0.6 - ty * 0.6) * b, p[1] + (ty * 0.6 + tx * 0.6) * b * 0.6 - b * 0.25]], 0.7, 0.42); } }
  } else if (t === 'cali') {
    const n = Math.max(3, Math.round(w / 34)), tepe: XY[] = [[-R, 0]]; for (let i = 0; i < n; i++) { const x0 = -R + (w * i) / n, m = h * (0.62 + 0.38 * Math.sin(((i + 0.5) / n) * Math.PI)) * (0.88 + r() * 0.14), g = w / n; for (let j = i ? 1 : 0; j <= 7; j++) { const a = Math.PI * (1 - j / 7); tepe.push([x0 + g / 2 + (g * 0.56) * Math.cos(a), m * 0.72 + m * 0.28 * Math.sin(a) * 1.02]); } } tepe.push([R, 0]); o.govde.push(tepe); ekle(elle(r, tepe, 0.003), 1.05, 0.74); for (let i = 0; i < n * 3; i++) { const x = (r() - 0.5) * w * 0.8, y = h * (0.12 + r() * 0.5); ekle([[x, y], [x + 7, y + 6], [x + 13, y + 1]], 0.75, 0.32); }
  } else if (t === 'cift') { const e = r() > 0.5 ? 1 : -1; kisi('insan', h, -h * 0.15 * e, 1, r, o); kisi('etek', h * 0.94, h * 0.16 * e, -1, r, o); } else kisi(t, h, 0, r() > 0.5 ? 1 : -1, r, o);
  return o;
}

/* ---- dolu silüet ---- */
/** Uçları farklı yarıçaplı uzuv; hepsinin birleşimi tek çevre çizgisi olur */
type Uzuv = [ax: number, ay: number, bx: number, by: number, ra: number, rb: number];
const uzak = (p: XY, [ax, ay, bx, by, ra, rb]: Uzuv) => { const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy, t = L ? Math.min(1, Math.max(0, ((p[0] - ax) * dx + (p[1] - ay) * dy) / L)) : 0; return Math.hypot(p[0] - ax - dx * t, p[1] - ay - dy * t) - (ra + (rb - ra) * t); };
const birles = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - (h * h * k) / 4; };
/** Uzaklık ızgarası: her uzuv yalnız çevresindeki gözlere yazılır */
class Alan {
  readonly W: number; readonly H: number; readonly v: Float32Array;
  constructor(readonly k: [number, number, number, number], readonly adim: number) { this.W = Math.ceil((k[2] - k[0]) / adim); this.H = Math.ceil((k[3] - k[1]) / adim); this.v = new Float32Array((this.W + 1) * (this.H + 1)).fill(12); }
  gez(f: (p: XY, v: number) => number, [x0, y0, x1, y1] = this.k) { const { adim: a, k, W, H, v } = this, I = (n: number, e: number, m: number) => Math.min(m, Math.max(0, Math.round((n - e) / a))); for (let j = I(y0, k[1], H); j <= I(y1, k[1], H); j++) for (let i = I(x0, k[0], W); i <= I(x1, k[0], W); i++) { const q = j * (W + 1) + i; v[q] = f([k[0] + i * a, k[1] + j * a], v[q]); } return this; }
  uzuv(l: Uzuv[], f: (v: number, d: number) => number = Math.min) { for (const u of l) { const m = Math.max(u[4], u[5]) + 5 + this.adim * 2; this.gez((p, v) => f(v, uzak(p, u)), [Math.min(u[0], u[2]) - m, Math.min(u[1], u[3]) - m, Math.max(u[0], u[2]) + m, Math.max(u[1], u[3]) + m]); } return this; }
}
/** Alanın sıfır çizgisi: yürüyen kareler */
function kontur({ v, W, H, adim, k: [x0, y0] }: Alan): XY[][] {
  for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) if (!i || !j || i === W || j === H) v[j * (W + 1) + i] = 1;
  const yol = new Map<string, { q: XY; s: string }>(), V = (i: number, j: number) => v[j * (W + 1) + i], N = (i: number, j: number, k: 'x' | 'y'): { a: string; p: XY } => { const a = V(i, j), b = k === 'x' ? V(i + 1, j) : V(i, j + 1), t = a / (a - b); return { a: `${k}${i},${j}`, p: k === 'x' ? [x0 + (i + t) * adim, y0 + j * adim] : [x0 + i * adim, y0 + (j + t) * adim] }; };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const c = (V(i, j) < 0 ? 1 : 0) | (V(i + 1, j) < 0 ? 2 : 0) | (V(i + 1, j + 1) < 0 ? 4 : 0) | (V(i, j + 1) < 0 ? 8 : 0); if (!c || c === 15) continue; const A = () => N(i, j, 'x'), S = () => N(i + 1, j, 'y'), U = () => N(i, j + 1, 'x'), O = () => N(i, j, 'y'), k = (a: { a: string; p: XY }, b: { a: string; p: XY }) => yol.set(a.a, { q: a.p, s: b.a });
    // İçerisi solda kalır: dış çevre saat yönünün tersine döner
    if (c & 1 && !(c & 2)) c & 8 ? c & 4 ? k(A(), S()) : k(A(), U()) : k(A(), O()); if (c === 2) k(S(), A()); else if (c === 3) k(S(), O()); else if (c === 4) k(U(), S()); else if (c === 5) k(U(), S()); else if (c === 6) k(U(), A()); else if (c === 7) k(U(), O()); else if (c === 8) k(O(), U()); else if (c === 10) { k(S(), A()); k(O(), U()); } else if (c === 11) k(S(), U()); else if (c === 12) k(O(), S()); else if (c === 14) k(O(), A()); }
  const out: XY[][] = []; while (yol.size) { const [ilk] = yol.keys(), l: XY[] = []; let a: string | undefined = ilk; while (a !== undefined) { const n = yol.get(a); if (!n) break; yol.delete(a); l.push(n.q); a = n.s; } if (l.length > 5) out.push(l); } return out;
}
/** Yarım adımdan küçük kırıkları atar */
const incelt = (l: XY[], e: number): XY[] => { const o: XY[] = [l[0]]; for (let i = 1; i < l.length - 1; i++) { const a = o.at(-1)!, b = l[i], c = l[i + 1], L = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; if (Math.abs((c[0] - a[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (c[1] - a[1])) / L > e || Math.hypot(b[0] - a[0], b[1] - a[1]) > 14) o.push(b); } o.push(l.at(-1)!); return o; };

const bacak = (x: number, d: number, k = 1): Uzuv[] => [[x, 92, x + d * 0.4, 50, 8.6 * k, 6 * k], [x + d * 0.4, 50, x + d, 9, 6 * k, 4 * k], [x + d, 4.6, x + d + Math.sign(d || 1) * 7, 3.6, 4.2, 3.2]];
/** 175 cm'lik insan: baş, gövde, kollar, bacaklar */
const GOVDE: Record<Exclude<EskizTur, 'agac' | 'cam' | 'servi' | 'palmiye' | 'cali'>, { u: Uzuv[]; h: number }> = {
  insan: { h: 175, u: [[0, 165, 0, 160.5, 9.4, 8.6], [0, 155, 0, 146, 4.6, 5.4], [-14, 139.5, 14, 139.5, 6, 6], [0, 133, 0, 100, 16, 13.5], [-20, 137, -24, 110, 5.4, 4.4], [-24, 110, -22, 84, 4.2, 3.6], [20, 137, 27, 112, 5.4, 4.4], [27, 112, 14, 96, 4.2, 3.8], ...bacak(-7.5, -3), ...bacak(7.5, 5)] },
  yuruyen: { h: 175, u: [[3, 165, 4, 160.5, 9.4, 8.6], [2, 155, 0, 146, 4.6, 5.4], [0, 137, 0, 100, 13.6, 12], [0, 138, 15, 114, 5.6, 4.6], [15, 114, 28, 98, 4.3, 3.6], [-2, 138, -16, 113, 5.6, 4.6], [-16, 113, -17, 88, 4.3, 3.6], [-25, 78, -9, 78, 7.5, 7.5], [-24, 66, -10, 66, 7.5, 7.5], [2, 93, 17, 53, 9, 6.4], [17, 53, 25, 11, 6.2, 4], [25, 6, 34, 8, 4, 3], [-1, 93, -7, 52, 9, 6.4], [-7, 52, -30, 19, 6, 4], [-31, 14, -26, 6, 4.2, 3.4]] },
  cocuk: { h: 112, u: [[0, 101, 0, 97, 10, 9.4], [0, 89, 0, 84, 4, 4.6], [-7, 78, 7, 78, 5, 5], [0, 74, 0, 55, 10.4, 10], [-11, 77, -16, 60, 4, 3.4], [-16, 60, -15, 46, 3.3, 3], [11, 77, 20, 90, 4, 3.5], [20, 90, 26, 105, 3.4, 3], [-5, 52, -6, 28, 6.4, 4.8], [-6, 28, -7, 6, 4.6, 3.2], [-7, 3.6, -12, 3, 3.3, 2.7], [5, 52, 6, 28, 6.4, 4.8], [6, 28, 8, 6, 4.6, 3.2], [8, 3.6, 13, 3, 3.3, 2.7]] },
  oturan: { h: 133, u: [[2, 123, 3, 118.500, 9.4, 8.6], [0, 113, -2, 104, 4.6, 5.4], [-4, 95, -6, 60, 13, 12.500], [-3, 97, 6, 73, 5.4, 4.5], [6, 73, 27, 64, 4.3, 3.6], [-4, 54, 36, 53, 10, 7.4], [37, 51, 40, 11, 6.4, 4.2], [40, 5, 50, 4, 4.2, 3.2]] },
  cift: { h: 175, u: [] },
};
{ const s = (l: Uzuv[], dx: number, k: number, m: 1 | -1 = 1): Uzuv[] => l.map(([a, b, c, d, e, f]) => [dx + m * a * k, b * k, dx + m * c * k, d * k, e * k, f * k]); GOVDE.cift.u = [...s(GOVDE.insan.u.filter((_, i) => i !== 6 && i !== 7), -27, 1), [-7, 137, -2, 110, 5.2, 4.3], [-2, 110, 2, 88, 4, 3.6], ...s([[0, 165, 0, 160.500, 9, 8.4], [0, 168, -5, 150, 9, 5], [0, 155, 0, 146, 4.2, 5], [-11, 139, 11, 139, 5.6, 5.6], [0, 134, 0, 112, 13, 9.5], [0, 108, 0, 72, 11, 21], [-16, 137, -24, 112, 4.8, 4], [-24, 112, -25, 90, 3.8, 3.4], [16, 137, 21, 113, 4.8, 4], [21, 113, 19, 90, 3.8, 3.4], [-7, 62, -7, 8, 5.4, 3.4], [-7, 4, -12, 3.4, 3.4, 2.8], [7, 62, 8, 8, 5.4, 3.4], [8, 4, 13, 3.4, 3.4, 2.8]], 27, 0.94)]; }

const kontBellek = new Map<EskizTur, { l: XY[][]; w: number; h: number }>();
/** Dolu silüetin çevresi, kendi doğal boyunda */
export function siluet(t: EskizTur): { l: XY[][]; w: number; h: number } {
  const v = kontBellek.get(t); if (v) return v; const r = rastgele(t.length * 131 + 5), son = (l: XY[][], h: number) => { const x = l.flat().map((p) => p[0]), a = Math.min(...x), b = Math.max(...x), t0 = Math.max(...l.flat().map((p) => p[1])), q = { l: l.map((k) => k.map(([m, n]): XY => [m - (a + b) / 2, (Math.max(0, n) * h) / t0])), w: b - a, h }; kontBellek.set(t, q); return q; };
  if (insanMi(t)) { const G = GOVDE[t as keyof typeof GOVDE]; return son(kontur(new Alan([-72, -6, 72, G.h + 12], 1.2).uzuv(G.u, (a, b) => birles(a, b, 3.2))).map((l) => incelt(l, 0.12)), G.h); }
  if (t === 'cam') { const h = 700, R = 150, n = 13, yan = (s: number) => Array.from({ length: n }, (_, i): XY[] => { const k = (i + 1) / n, y = h - 640 * k, e = R * k ** 0.9 * (0.86 + r() * 0.2); return [[s * e * 0.5, y + 34], [s * e * 0.82, y + 12], [s * e, y - 8], [s * e * 0.7, y - 2], [s * e * 0.55, y - 6]]; }).flat(); return son([[[0, h], ...yan(1), [10, 52], [9, 0], [-9, 0], [-10, 52], ...yan(-1).reverse()].reverse() as XY[]], h); }
  if (t === 'servi') { const h = 620, y0 = 34, p = (s: number) => Array.from({ length: 60 }, (_, i): XY => { const k = i / 59; return [s * (56 * Math.sin(Math.PI * Math.min(1, k ** 0.62)) ** 0.75 * (0.93 + 0.14 * r()) + 1), y0 + (h - y0) * k]; }); return son([[...p(1), ...p(-1).reverse(), [-6, y0 + 6], [-6, 0], [6, 0], [6, y0 + 6]]], h); }
  if (t === 'palmiye') { const h = 520, T = 440, u: Uzuv[] = [[-6, 0, 3, 220, 11, 8], [3, 220, 0, T, 8, 7], [0, T, 0, T + 8, 13, 12]], n = 13; for (let i = 0; i < n; i++) { const a = -0.55 + (i / (n - 1)) * (Math.PI + 1.1), L = 150 * (0.86 + r() * 0.18), ux = Math.cos(a), uy = Math.sin(a), q = (k: number): XY => [ux * L * k, T + uy * L * 0.62 * k + 60 * k - 98 * k * k * (0.55 + Math.abs(ux) * 0.6)]; for (let j = 0; j < 7; j++) { const p = q(j / 7), s = q((j + 1) / 7), m = Math.hypot(s[0] - p[0], s[1] - p[1]) || 1, tx = (s[0] - p[0]) / m, ty = (s[1] - p[1]) / m, b = 26 * (1 - Math.abs(j - 3) / 6); u.push([...p, ...s, 2.4, 1.6]); if (j) { u.push([...p, p[0] + (tx * 0.6 + ty * 0.6) * b, p[1] + (ty * 0.6 - tx * 0.6) * b - b * 0.4, 2, 0.6]); u.push([...p, p[0] + (tx * 0.7 - ty * 0.6) * b, p[1] + (ty * 0.7 + tx * 0.6) * b * 0.7 - b * 0.15, 2, 0.6]); } } } return son(kontur(new Alan([-180, -14, 180, h + 60], 2.6).uzuv(u)).map((l) => incelt(l, 0.4)), h); }
  // Yapraklı ağaç ve çalı: yaprak kümeleri, arada ışık delikleri
  const cali = t === 'cali', h = cali ? 100 : 560, R = cali ? 62 : 172, cy = cali ? 44 : 372, K: Uzuv[] = [], del: Uzuv[] = [], n = cali ? 110 : 210; for (let i = 0; i < n; i++) { const a = r() * TAU, q = Math.sqrt(r()), x = Math.cos(a) * q * R * 0.86, y = cy + Math.sin(a) * q * (h - cy) * 0.86, b = (cali ? 12 : 19) * (0.6 + r() * 0.7); if (y > 4) K.push([x, y, x + (r() - 0.5) * b, y + (r() - 0.5) * b, b, b * 0.7]); } if (!cali) for (let i = 0; i < 26; i++) { const a = r() * TAU, q = 0.35 + r() * 0.55, x = Math.cos(a) * q * R, y = cy + Math.sin(a) * q * 170; del.push([x, y, x + r() * 16, y + r() * 12, 4 + r() * 7, 3]); }
  const G: Uzuv[] = cali ? [[-R * 0.62, 12, R * 0.62, 12, 14, 14], [0, 30, 0, 50, 34, 30]] : [[0, 0, -2, 150, 13, 9], [-2, 150, 0, 330, 9, 5], [-2, 170, -84, 330, 6, 3], [-1, 190, 78, 340, 6, 3], [0, 240, -30, 430, 5, 2.5], [0, 250, 40, 440, 5, 2.5]];
  const f = new Alan([-R - 30, cali ? -14 : -20, R + 30, h + 30], cali ? 1.6 : 3.2).uzuv(K).gez(([x, y], v) => v + 1.8 * Math.sin(x * 0.31) * Math.sin(y * 0.27) + 1.2 * Math.sin(x * 0.63 + y * 0.41)).uzuv(del, (v, d) => Math.max(v, -d)).uzuv(G); if (cali) f.gez(([, y], v) => Math.max(v, -y)); return son(kontur(f).map((l) => incelt(l, cali ? 0.2 : 0.5)), h);
}
