/**
 * Planın 3B karşılığı. Ayrı bir 3B model saklanmaz: duvar, boşluk, kolon, merdiven ve tefriş her seferinde
 * plandan yükseltilir. Planda ne değişirse 3B de değişir.
 *
 * Her yüzün bir anahtarı ve kendi (u,v) düzlemi vardır. Yüzeye çizilen eskiz bu düzlemde, cm olarak saklanır;
 * duvar taşınınca, BIM yeni sürümde duvarı kaydırınca ya da masa dönünce çizim onunla gider.
 */
import type { Area, BaseModel, El, Furn, Kam, Line, Stroke, Wall, XY, XYZ, Yuzey } from './types';
import type { Degen } from './aydinger';
import { boxGrow, boxHit, boxOf, boxOk, boxUnion, dist, inPoly, NOBOX, rad, rot } from './geom';
import type { Box } from './types';
import { basamaklar } from './merdiven';
import { eskizNesne, tohum, type EskizTur, type Iz } from './siluet';
import { figurBoyu, item } from './tefris';
import { binaMi, birlestir, govdeModeli, type Govde } from './govde';
import { araliklar, kenarlarOy, ortak, prizmasi, yuzOy, zemini, type Cikma, type Oyuk } from './oyma';
import { perdeDuzlemi, perdeMi, ustunde, zincirle } from './serit';

/** Eğri boyunca açılan kâğıt. q: taban çizgisi, v yönüne dik; L: her noktanın kâğıttaki u'su */
export interface Serit { q: XYZ[]; L: number[]; /** iki yüzüne de çizilir: perde */ iki?: 1 }
/** o başlangıç, u sağa, v yukarı; u × v yüzün baktığı yöndür. ser varsa kâğıt düz değildir: u taban çizgisi boyunca ölçülür. */
export interface Duzlem { o: XYZ; u: XYZ; v: XYZ; ser?: Serit }
export type Sinif = 'duvar' | 'kesit' | 'zemin' | 'tavan' | 'tefris' | 'yumusak' | 'kapi' | 'cam' | 'merdiven' | 'kutle';
export interface Yuz {
  key: string; ad: string; d: Duzlem; s: Sinif;
  /** dışbükey parçalar, düzlemin (u,v) koordinatında */ parca: XY[][];
  renk?: string;
  /** yalnız kalemin tutunması için: pencerenin içi de duvar yüzüdür */ gizli?: 1;
  /** kalem buna tutunmaz */ bos?: 1;
  /** duvar yüzünün eksen boyu */ en?: number;
  /** eğri bir yüzün dilimi: kâğıdı bu anahtardaki yüzdür */ ser?: string;
}
export interface Kenar { a: XYZ; b: XYZ; s: Sinif; /** nesnenin anahtarı */ id: string }
/** Düşey prizma; görünüş çiziminde kullanılır */
export interface Kati { p: XY[]; z0: number; z1: number; s: Sinif; /** BIM gövdesi var: kesiti ondan alınır */ gv?: 1 }
/** Bakana dönük duran elle çizilmiş ağaç ya da insan: kökü uzayda, biçimi ekranda */
export interface Figur { id: string; tur: EskizTur; at: XYZ; w: number; h: number; s: number; /** plandaki izi */ e: Pick<Furn, 'f' | 'at' | 'r' | 'w' | 'd' | 'mx'> }
export interface Model { yuz: Yuz[]; kenar: Kenar[]; kati: Kati[]; /** BIM'in kendi gövdeleri */ govde?: Govde[]; figur: Figur[]; /** kat yüksekliği */ h: number; kutu: Box; bul: Map<string, Yuz>; /** duvardan ve kütleden oyulanlar */ oyuk?: Oyuk[]; cikma?: Cikma[] }

/* ---- vektör ---- */
export const V = {
  art: (a: XYZ, b: XYZ, k = 1): XYZ => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  cik: (a: XYZ, b: XYZ): XYZ => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  ic: (a: XYZ, b: XYZ) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  dis: (a: XYZ, b: XYZ): XYZ => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  boy: (a: XYZ) => Math.hypot(a[0], a[1], a[2]),
  bir: (a: XYZ): XYZ => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
};
export const normal = (d: Duzlem): XYZ => V.dis(d.u, d.v);
/** u'nun düştüğü dilim */
const dilimi = (s: Serit, u: number) => { let a = 0, b = s.L.length - 2; while (a < b) { const m = (a + b + 1) >> 1; if (s.L[m] <= u) a = m; else b = m - 1; } return a; };
const dilim = (d: Duzlem, i: number): Duzlem => { const { q, L } = d.ser!, a = q[i], b = q[i + 1], k = 1 / (L[i + 1] - L[i]), u: XYZ = [(b[0] - a[0]) * k, (b[1] - a[1]) * k, (b[2] - a[2]) * k]; return { o: [a[0] - u[0] * L[i], a[1] - u[1] * L[i], a[2] - u[2] * L[i]], u, v: d.v }; };
/** Noktanın değdiği yerdeki düz parça; koordinatı kâğıdınkiyle aynıdır */
export const yerel = (d: Duzlem, p: XY): Duzlem => (d.ser ? dilim(d, dilimi(d.ser, p[0])) : d);
/** Noktada yüzün baktığı yön */
export const normalde = (d: Duzlem, p: XY): XYZ => (d.ser ? V.bir(normal(yerel(d, p))) : normal(d));
/** Taban çizgisinden kâğıt; v taban çizgisine dik, birim */
export function seritKur(q0: XYZ[], v: XYZ, iki = false): Duzlem { const q = q0.filter((p, i) => !i || V.boy(V.cik(p, q0[i - 1])) > 0.02), L = [0]; for (let i = 1; i < q.length; i++) L.push(L[i - 1] + V.boy(V.cik(q[i], q[i - 1]))); const k = V.cik(q.at(-1)!, q[0]); return { o: q[0], u: V.bir(V.boy(k) > 1 ? k : V.cik(q[1], q[0])), v, ser: { q, L, ...(iki ? { iki: 1 as const } : {}) } }; }
/** Kaydedilen yüzeyin çizildiği andaki düzlemi */
export const kayitDuzlemi = (y: Pick<Yuzey, 'o' | 'u' | 'v' | 'ser'>): Duzlem => { if (y.ser && y.ser.q.length > 5) { const q: XYZ[] = []; for (let i = 0; i + 2 < y.ser.q.length; i += 3) q.push([y.ser.q[i], y.ser.q[i + 1], y.ser.q[i + 2]]); return seritKur(q, y.v, !!y.ser.iki); } return { o: y.o, u: y.u, v: y.v }; };
export const uzaya = (d0: Duzlem, p: XY): XYZ => { const d = d0.ser ? yerel(d0, p) : d0; return [d.o[0] + d.u[0] * p[0] + d.v[0] * p[1], d.o[1] + d.u[1] * p[0] + d.v[1] * p[1], d.o[2] + d.u[2] * p[0] + d.v[2] * p[1]]; };
export const duzleme = (d: Duzlem, p: XYZ): XY => { const w = V.cik(p, d.o); return d.ser ? [ayagi(d.ser, V.art(p, d.v, -V.ic(w, d.v))), V.ic(w, d.v)] : [V.ic(w, d.u), V.ic(w, d.v)]; };
/** Taban çizgisinin en yakın yeri; iki uçta çizgi kendi doğrultusunda uzar */
function ayagi({ q, L }: Serit, w: XYZ): number {
  const n = q.length - 1; let en = Infinity, u = 0; for (let i = 0; i < n; i++) { const a = q[i], x = q[i + 1][0] - a[0], y = q[i + 1][1] - a[1], z = q[i + 1][2] - a[2], t = ((w[0] - a[0]) * x + (w[1] - a[1]) * y + (w[2] - a[2]) * z) / (x * x + y * y + z * z), k = Math.min(1, Math.max(0, t)), d = (a[0] + x * k - w[0]) ** 2 + (a[1] + y * k - w[1]) ** 2 + (a[2] + z * k - w[2]) ** 2; if (d < en - 1e-9) { en = d; u = L[i] + ((!i && t < 0) || (i === n - 1 && t > 1) ? t : k) * (L[i + 1] - L[i]); } } return u;
}
/** Noktanın düzleme uzaklığı; yüzün baktığı yönde artı */
export const uzaklik = (d: Duzlem, p: XYZ) => { if (!d.ser) return V.ic(V.cik(p, d.o), normal(d)); const q = duzleme(d, p), w = V.cik(p, uzaya(d, q)), l = V.boy(w); return V.ic(w, normalde(d, q)) < 0 ? -l : l; };
export const otele = (d: Duzlem, k: number): Duzlem => (!k ? d : d.ser ? seritOtele(d, k) : { ...d, o: V.art(d.o, normal(d), k) });
/** Eğri kâğıt her yerinden kendi baktığı yöne kayar; kâğıttaki koordinat değişmez */
function seritOtele(d: Duzlem, k: number): Duzlem { const { q, L } = d.ser!, n = q.length - 1, N = Array.from({ length: n }, (_, i) => V.bir(normal(dilim(d, i)))), kap = V.boy(V.cik(q[0], q[n])) < 0.5, l = q.map((p, i): XYZ => { const a = i ? N[i - 1] : kap ? N[n - 1] : N[0], b = i < n ? N[i] : kap ? N[0] : N[n - 1], m = V.bir(V.art(a, b)); return V.art(p, m, k / Math.max(0.4, V.ic(m, b))); }); return { ...d, o: l[0], ser: { ...d.ser!, q: l, L } }; }
export const ZEMIN: Duzlem = { o: [0, 0, 0], u: [1, 0, 0], v: [0, 1, 0] };
export const ayniDuzlem = (a: Duzlem, b: Duzlem): boolean => a.ser || b.ser ? !!a.ser && !!b.ser && a.ser.q.length === b.ser.q.length && a.ser.q.every((p, i) => V.boy(V.cik(p, b.ser!.q[i])) < 0.5) : V.ic(normal(a), normal(b)) > 0.9999 && Math.abs(uzaklik(a, b.o)) < 0.5;
/** Işının düzlemi kestiği yer; t < 0 ya da paralelse null */
export function isinKes(o: XYZ, y: XYZ, d: Duzlem): { t: number; p: XY } | null { if (d.ser) return seritKes(o, y, d); const n = normal(d), c = V.ic(n, y); if (Math.abs(c) < 1e-6) return null; const t = V.ic(V.cik(d.o, o), n) / c; return t > 0 ? { t, p: duzleme(d, V.art(o, y, t)) } : null; }
/** Eğri kâğıtta ışına dönük ilk dilim; hiçbiri dönük değilse arkadan değdiği yer. Çizgi ucu geçince kâğıt üç metre kadar düz uzar. */
function seritKes(o: XYZ, y: XYZ, d: Duzlem): { t: number; p: XY } | null {
  const { L, iki } = d.ser!, n = L.length - 1; type H = { t: number; p: XY } | null; let on = null as H, arka = null as H, uc = null as H; for (let i = 0; i < n; i++) { const k = dilim(d, i), m = normal(k), c = V.ic(m, y); if (Math.abs(c) < 1e-6) continue; const t = V.ic(V.cik(k.o, o), m) / c; if (t <= 0) continue; const w = V.cik(V.art(o, y, t), k.o), u = V.ic(w, k.u) / V.ic(k.u, k.u), h = { t, p: [u, V.ic(w, d.v)] as XY }; if (u >= L[i] - 1e-6 && u <= L[i + 1] + 1e-6) { if (c < 0 || iki) { if (!on || t < on.t) on = h; } else if (!arka || t < arka.t) arka = h; } else if (((!i && u < 0 && u > -300) || (i === n - 1 && u > L[n] && u < L[n] + 300)) && (!uc || t < uc.t)) uc = h; } return on ?? arka ?? uc;
}
/**
 * Verilen yöne bakan düzlemin alışılmış yerleşimi: duvarda u sağa, v yukarı ve v = 0 zemindir (yükseklik doğrudan okunur);
 * yatay yüzde plan yönü, tavanda alttan bakış. yon: yatay yüzde u'nun yönü (dönmüş masanın üstü masayla döner).
 */
export function duzlemKur(n: XYZ, o: XYZ, yon: XY = [1, 0]): Duzlem {
  if (n[2] > 0.7) return { o, u: [yon[0], yon[1], 0], v: [-yon[1], yon[0], 0] };
  if (n[2] < -0.7) return { o, u: [yon[0], yon[1], 0], v: [yon[1], -yon[0], 0] };
  const l = Math.hypot(n[0], n[1]) || 1; return { o: [o[0], o[1], 0], u: [-n[1] / l, n[0] / l, 0], v: [0, 0, 1] };
}

/** Yüzeyin üstündeki a→b çizgisinden geçen, o yüzeye dik düzlem; göze bakan yüzü önde. Eğik çizgide düzlem de eğiktir. */
export function dikDuzlem(d: Duzlem, a: XY, b: XY, goz: XYZ): Duzlem {
  const A = uzaya(d, a), y = V.bir(V.cik(uzaya(d, b), A)); let n = V.bir(V.dis(y, normalde(d, [(a[0] + b[0]) / 2, 0]))); if (V.ic(n, V.cik(goz, A)) < 0) n = V.art([0, 0, 0], n, -1); if (Math.abs(n[2]) < 1e-3) return duzlemKur([n[0], n[1], 0], A);
  if (Math.abs(n[2]) > 0.999) { const l = Math.hypot(y[0], y[1]) || 1; return duzlemKur([0, 0, Math.sign(n[2])], A, [y[0] / l, y[1] / l]); } const u = V.bir(V.dis([0, 0, 1], n)); return { o: A, u, v: V.dis(n, u) };
}

/* ---- çokgen ---- */
const isaretli = (p: XY[]) => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return a / 2; };
export const ccw = (p: XY[]) => (isaretli(p) < 0 ? [...p].reverse() : p);
/** Basit çokgeni üçgenlere böler (kulak kesme) */
export function ucgenle(p0: XY[]): XY[][] {
  const p = ccw(p0.filter((q, i) => dist(q, p0[(i + 1) % p0.length]) > 0.01)), n = p.length; if (n < 3) return []; if (n === 3) return [p];
  const cr = (a: XY, b: XY, c: XY) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (p.every((_, i) => cr(p[i], p[(i + 1) % n], p[(i + 2) % n]) >= -1e-9)) return [p];
  const s = p.map((_, i) => i), o: XY[][] = []; let don = 0;
  while (s.length > 3 && don < s.length) {
    const [i, j, k] = [s[0], s[1], s[2]], [a, b, c] = [p[i], p[j], p[k]], K = cr(a, b, c), kulak = K > 1e-9 && !s.some((m) => m !== i && m !== j && m !== k && cr(a, b, p[m]) > -1e-9 && cr(b, c, p[m]) > -1e-9 && cr(c, a, p[m]) > -1e-9);
    if (kulak || Math.abs(K) <= 1e-9) { if (kulak) o.push([a, b, c]); s.splice(1, 1); don = 0; } else { s.push(s.shift()!); don++; }
  }
  if (s.length === 3) o.push(s.map((i) => p[i])); return o;
}

/* ---- tefriş kütleleri ---- */
export interface Kutu { p: XY[]; z0: number; z1: number; s?: Sinif; /** küçük parça: kalem tutunmaz */ bos?: 1 }
const R = (x0: number, y0: number, x1: number, y1: number, z0: number, z1: number, o: Partial<Kutu> = {}): Kutu => ({ p: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], z0, z1, ...o });
const daire = (x: number, y: number, a: number, b: number, n = 20): XY[] => Array.from({ length: n }, (_, i) => [x + a * Math.cos((2 * Math.PI * i) / n), y + b * Math.sin((2 * Math.PI * i) / n)]);
/** yon: sırtın baktığı yön, derece */
function sandalye(x: number, y: number, yon: number, g = 44): Kutu[] {
  const h = g / 2, D = (l: XY[]) => l.map((q): XY => { const v = rot(q, yon - 90); return [x + v[0], y + v[1]]; }), k = (x0: number, y0: number, x1: number, y1: number, z0: number, z1: number): Kutu => ({ p: D([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]), z0, z1, s: 'yumusak', bos: 1 });
  return [k(-h, -h, h, h, 42, 46), k(-h, h - 4, h, h, 46, 84), ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => k(a * h - (a > 0 ? 3 : 0), b * h - (b > 0 ? 3 : 0), a * h + (a > 0 ? 0 : 3), b * h + (b > 0 ? 0 : 3), 0, 42))];
}
const ayak = (x: number, y: number, h: number, e = 5, ic = 3): Kutu[] => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => R(Math.min(a * (x - ic), a * (x - ic - e)), Math.min(b * (y - ic), b * (y - ic - e)), Math.max(a * (x - ic), a * (x - ic - e)), Math.max(b * (y - ic), b * (y - ic - e)), 0, h, { bos: 1 }));
/** Dolap ve cihaz boyları, cm */
const BOY: Record<string, number> = { gardirop: 220, 'gardirop-surgulu': 230, kitaplik: 200, sifonyer: 85, komodin: 50, puf: 42, buzdolabi: 190, 'boy-dolap': 220, bulasik: 85, camasir: 85, vestiyer: 220, ayakkabilik: 110, 'depo-rafi': 200, 'dosya-dolabi': 130, plotter: 108, 'lavabo-dolap': 85, 'lavabo-cift': 85, saksi: 45, ada: 90, tezgah: 90, evye: 90.5, ocak: 90.5 };
/** Planda düz duran semboller 3B'de zemine çizili kalır */
export const zemindeKalir = (e: El) => e.k === 'furn' && !!item(e.f)?.duz;

/** Tefrişin yerel koordinatta kaba kütlesi: ölçü ve oran doğru, ayrıntı eskiz düzeyinde. İlk kutu gövdedir. */
export function kutular(f: Pick<Furn, 'f' | 'w' | 'd'>): Kutu[] {
  const { f: id, w, d } = f, x = w / 2, y = d / 2, tek = (h: number, z0 = 0): Kutu[] => [R(-x, -y, x, y, z0, h)], yum: Partial<Kutu> = { s: 'yumusak' };
  if (item(id)?.duz || item(id)?.eskiz) return [];
  if (/^koltuk-(dortlu|uclu|ikili|tekli)$/.test(id) || id === 'berjer') { const k = Math.min(18, w * 0.14), s = Math.min(22, d * 0.26); return [R(-x + k, -y, x - k, y - s, 8, 42, yum), R(-x, y - s, x, y, 8, 78, yum), R(-x, -y, -x + k, y - s, 8, 58, yum), R(x - k, -y, x, y - s, 8, 58, yum)]; }
  if (id === 'koltuk-kose' || id === 'koltuk-u') { const g = Math.min(92, d * 0.6, id === 'koltuk-u' ? w * 0.32 : 1e9), s = 20, o = [R(-x + s, y - g, x - s, y - s, 8, 42, yum), R(-x, y - s, x, y, 8, 78, yum), R(-x, -y, -x + s, y - s, 8, 78, yum), R(-x + s, -y, -x + g, y - g, 8, 42, yum)]; if (id === 'koltuk-u') o.push(R(x - s, -y, x, y - s, 8, 78, yum), R(x - g, -y, x - s, y - g, 8, 42, yum)); else o.push(R(x - s, y - g, x, y - s, 8, 58, yum)); return o; }
  if (/^yatak-/.test(id)) { const cift = /cift|king/.test(id), pw = cift ? (w - 24) / 2 : w - 20, ph = Math.min(42, d * 0.22), b = id === 'yatak-bebek'; return [R(-x + 1, -y, x - 1, y - 6, 12, 48, yum), R(-x, y - 6, x, y, 0, b ? 90 : 105), ...(b ? [R(-x, -y, -x + 3, y - 6, 48, 80, { bos: 1 }), R(x - 3, -y, x, y - 6, 48, 80, { bos: 1 })] : []), R(-x + 8, y - 12 - ph, -x + 8 + pw, y - 10, 48, 58, { ...yum, bos: 1 }), ...(cift ? [R(x - 8 - pw, y - 12 - ph, x - 8, y - 10, 48, 58, { ...yum, bos: 1 })] : [])]; }
  if (/^masa-(2|4|6|8|10|12)/.test(id) || /^toplanti-/.test(id)) {
    const top = /^toplanti-/.test(id), ust = top ? Math.max(1, Math.round((w - 76) / 80)) : { '2': 1, '4': 2, '6': 2, '8': 3, '10': 4, '12': 5 }[id.split('-')[1]] ?? 2, ince = id.endsWith('-ince'), n = ince ? ust + 1 : ust, yan = !ince && (top || !/^masa-(2|4)$/.test(id)); if (d < 120) return [R(-x, -y, x, y, 71, 75), ...ayak(x, y, 71)];
    const pd = 38, tx = x - (yan ? pd : 0), ty = y - pd, o: Kutu[] = [R(-tx, -ty, tx, ty, 71, 75), ...ayak(tx, ty, 71)]; for (let q = 0; q < n; q++) { const cx = -tx + (2 * tx * (q + 0.5)) / n, g = Math.min(44, (2 * tx) / n - 6); o.push(...sandalye(cx, y - g / 2, 90, g), ...sandalye(cx, -y + g / 2, 270, g)); } if (yan) o.push(...sandalye(x - 22, 0, 0), ...sandalye(-x + 22, 0, 180)); return o;
  }
  if (/yuvarlak/.test(id)) { if (id === 'sehpa-yuvarlak') return [{ p: daire(0, 0, x, y), z0: 34, z1: 38 }, { p: daire(0, 0, 4, 4, 8), z0: 0, z1: 34, bos: 1 }]; const rr = Math.min(x, y), r = rr < 65 ? rr : Math.max(20, rr - 38), n = rr < 65 ? 0 : +(id.match(/yuvarlak-(\d+)/)?.[1] ?? 6), o: Kutu[] = [{ p: daire(0, 0, r, r, 28), z0: 71, z1: 75 }, { p: daire(0, 0, 6, 6, 8), z0: 0, z1: 71, bos: 1 }]; for (let q = 0; q < n; q++) { const a = (q / n) * 360 + 90, c = rot([rr - 23, 0], a); o.push(...sandalye(c[0], c[1], a, 40)); } return o; }
  if (id === 'sandalye') return sandalye(0, 0, 90, Math.min(w, d)); if (id === 'bar-taburesi') return [{ p: daire(0, 0, x, y, 14), z0: 70, z1: 75, s: 'yumusak' }, { p: daire(0, 0, 3, 3, 8), z0: 0, z1: 70, bos: 1 }];
  if (id === 'sehpa') return [R(-x, -y, x, y, 34, 38), ...ayak(x, y, 34, 4)]; if (id === 'tv-unitesi') return [R(-x, -y, x, y, 0, 45), R(-w * 0.33, y - 10, w * 0.33, y - 6, 58, 58 + w * 0.37)];
  if (id === 'calisma' || id === 'makyaj' || id === 'ofis-masa') { const s = Math.min(d * 0.44, 50); return [R(-x, -y + s, x, y, 71, 75), ...[-1, 1].map((k) => R(k * x - (k > 0 ? 3 : 0), -y + s + 2, k * x + (k > 0 ? 0 : 3), y, 0, 71, { bos: 1 })), ...(id === 'makyaj' ? [R(-x * 0.6, y - 3, x * 0.6, y, 90, 165)] : []), ...sandalye(0, -y + Math.min(44, s) / 2 + 2, 270, Math.min(44, s))]; }
  if (/^ofis-\d/.test(id)) { const n = Math.round(w / 160), h = y - 50, o = [R(-x, -h, x, h, 71, 75), R(-x, -1.5, x, 1.5, 75, 118), ...ayak(x, h, 71)]; for (let q = 0; q < n; q++) { const cx = -x + (w / n) * (q + 0.5); o.push(...sandalye(cx, y - 26, 90, 48), ...sandalye(cx, -y + 26, 270, 48)); } return o; }
  if (id === 'klozet') return [{ p: [[-x, -y + 14], [-x * 0.55, -y], [x * 0.55, -y], [x, -y + 14], [x, y - 16], [-x, y - 16]], z0: 12, z1: 41, s: 'yumusak' }, R(-x, y - 16, x, y, 0, 100, yum)]; if (id === 'bide') return [R(-x, -y, x, y, 10, 40, yum)];
  if (id === 'lavabo') return [R(-x, -y, x, y, 70, 85, yum)]; if (/^dus-/.test(id)) return [R(-x, -y, x, y, 0, 5, yum), R(-x, -y, x, -y + 1, 5, 200, { s: 'cam', bos: 1 })]; if (id === 'kuvet') return [R(-x, -y, x, y, 0, 56, yum)];
  if (id === 'havlupan') return [R(-x, -y, x, y, 70, 170)]; if (id === 'kombi') return [R(-x, -y, x, y, 140, 212)]; if (id === 'sezlong') return [R(-x, -y, x, y * 0.3, 28, 36, yum), R(-x, y * 0.3, x, y, 28, 70, yum)];
  if (id === 'balkon-seti') { const s = Math.min(44, d * 0.3); return [{ p: daire(0, 0, Math.min(x, y - s), Math.min(x, y - s)), z0: 70, z1: 73 }, { p: daire(0, 0, 3, 3, 8), z0: 0, z1: 70, bos: 1 }, ...sandalye(0, y - s / 2, 90, s), ...sandalye(0, -y + s / 2, 270, s)]; }
  if (id === 'saksi') return [{ p: daire(0, 0, x, y, 14), z0: 0, z1: 45 }, { p: daire(0, 0, x * 1.15, y * 1.15, 9), z0: 55, z1: 130, s: 'yumusak', bos: 1 }];
  if (id === 'otomobil') return [R(-x, -y, x, y, 25, 80, yum), R(-x * 0.88, -y * 0.45, x * 0.88, y * 0.62, 80, 145, yum)];
  const h = BOY[id]; if (h) return id === 'puf' || id === 'saksi' ? [{ p: daire(0, 0, x, y, 18), z0: 0, z1: h, s: 'yumusak' }] : tek(h); return tek(item(id)?.kat === 'Yatak' || item(id)?.kat === 'Antre ve depo' ? 100 : 75);
}

/* ---- model ---- */
export interface ModelAyar { /** kat yüksekliği */ h: number; /** duvarların kesildiği yükseklik; 0 kesmez */ kes: number; /** altlığın tefrişi görünür */ tefris?: boolean; yuzeyler?: Iterable<Yuzey> }
interface Bosluk { id: string; at: XY; r: number; w: number; tur: 'kapi' | 'pencere' | 'bos'; z0: number; z1: number; /** kanat: planda çizildiği gibi */ kanat?: { f: string; mx: boolean; d: number } }
interface Parca { id: string; ad: string; a: XY; b: XY; t: number; /** köşede öbür duvarın dış yüzüne uzar */ e0: number; e1: number; /** ucu başka duvara giriyor */ k0: boolean; k1: boolean; bos: { s0: number; s1: number; z0: number; z1: number; b: Bosluk }[] }

const KAPI = 210, PENCERE: [number, number] = [90, 220];

/** Kütlenin ve oyuğun yan yüzü: yatay yüzde çizildiği yüzeyin yönüyle, düşeyde soldan başlar */
const yanDuzlem = (d: Duzlem, l: XYZ[], y: XYZ) => duzlemKur(y, y[2] > 0.7 || y[2] < -0.7 ? l[0] : l.reduce((a, q) => (V.ic(q, V.dis([0, 0, 1], y)) < V.ic(a, V.dis([0, 0, 1], y)) ? q : a)), [Math.abs(d.u[2]) < 0.5 ? d.u[0] : 1, Math.abs(d.u[2]) < 0.5 ? d.u[1] : 0]);

export function modelKur(base: BaseModel | null, els: El[], ay: ModelAyar): Model {
  const tamH = ay.h, H = ay.kes ? Math.min(ay.h, ay.kes) : ay.h, yuz: Yuz[] = [], kenar: Kenar[] = [], kati: Kati[] = [], ustS: Sinif = ay.kes ? 'kesit' : 'duvar';
  const ekle = (key: string, ad: string, s: Sinif, d: Duzlem, parca: XY[][], o: Partial<Yuz> = {}) => { if (parca.length) yuz.push({ key, ad, s, d, parca, ...o }); };
  const ciz = (a: XYZ, b: XYZ, s: Sinif, id: string) => { kenar.push({ a, b, s, id }); };
  /** Düşey prizma: üst, alt ve yan yüzler; c: yatay yüzün dönüşünü veren yön ve başlangıç */
  let ustKes = false;
  const prizma = (id: string, ad: string, p0: XY[], z0: number, z1: number, s: Sinif, c: { o: XY; yon: XY }, o: Partial<Yuz> & { kenarsiz?: boolean } = {}) => {
    // Kesitin üstündeki parça görünmez; kesilen dolabın üstü kesit yüzüdür, kâğıt değildir
    if (ay.kes && z0 >= H) return; if (ay.kes && z1 > H + 0.5) { z1 = H; if (s === 'tefris' || s === 'yumusak' || s === 'cam') ustKes = true; }
    const p = ccw(p0), n = p.length, ters = p !== p0, { kenarsiz, ...y } = o, ust = duzlemKur([0, 0, 1], [c.o[0], c.o[1], z1], c.yon), uc = ucgenle(p), D = (d: Duzlem, z: number) => uc.map((k) => ccw(k.map((q) => duzleme(d, [q[0], q[1], z]))));
    ekle(id + '|ust', ad, s, ust, D(ust, z1), ustKes ? { ...y, bos: 1 } : y); ustKes = false; if (z0 > 1) { const a = duzlemKur([0, 0, -1], [c.o[0], c.o[1], z0], c.yon); ekle(id + '|alt', ad, s, a, D(a, z0), y); }
    for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n], L = dist(a, b); if (L < 0.05) continue; const d = duzlemKur([(b[1] - a[1]) / L, -(b[0] - a[0]) / L, 0], [a[0], a[1], 0]); /* aynalanan eşyada dolanım ters döner; yüzün adı yine aynı kenarındır */ ekle(id + '|y' + (ters ? (2 * n - 2 - i) % n : i), ad, s, d, [[[0, z0], [L, z0], [L, z1], [0, z1]]], y); }
    kati.push({ p, z0, z1, s }); if (kenarsiz) return;
    // Daire gibi ince dilimli gövdede dilim çizgisi çizilmez, yalnız kenar
    for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n], g = p[(i + n - 1) % n], don = Math.abs(Math.atan2((a[0] - g[0]) * (b[1] - a[1]) - (a[1] - g[1]) * (b[0] - a[0]), (a[0] - g[0]) * (b[0] - a[0]) + (a[1] - g[1]) * (b[1] - a[1]))); ciz([a[0], a[1], z1], [b[0], b[1], z1], s, id); ciz([a[0], a[1], z0], [b[0], b[1], z0], s, id); if (don > 0.62) ciz([a[0], a[1], z0], [a[0], a[1], z1], s, id); }
  };

  /* --- boşluklar --- */
  const bosluk: Bosluk[] = [], furn = els.filter((e): e is Furn => e.k === 'furn');
  for (const o of base?.openings ?? []) { const tur = o.kind === 'window' ? 'pencere' as const : o.kind === 'opening' ? 'bos' as const : 'kapi' as const, z0 = o.sill ?? (tur === 'pencere' ? PENCERE[0] : 0), z1 = o.height ? z0 + o.height : tur === 'pencere' ? PENCERE[1] : tur === 'kapi' ? KAPI : 220; bosluk.push({ id: 'b:' + o.guid, at: o.at, r: o.angle, w: o.width, tur, z0, z1: Math.min(z1, tamH - 5), ...(tur === 'kapi' ? { kanat: { f: o.leaf === 'double' ? 'kapi-cift' : o.leaf === 'sliding' ? 'kapi-surme' : 'kapi', mx: (o.hinge === 'right') !== (o.side !== -1), d: o.depth } } : {}) }); if (tur === 'kapi') bosluk.at(-1)!.r = o.angle + (o.side === -1 ? 0 : 180); }
  for (const e of furn) if (item(e.f)?.bosluk) { const p = e.f === 'pencere'; bosluk.push({ id: 'e:' + e.id, at: e.at, r: e.r, w: e.w, tur: p ? 'pencere' : 'kapi', z0: p ? PENCERE[0] : 0, z1: Math.min(p ? PENCERE[1] : KAPI, tamH - 5), ...(p ? {} : { kanat: { f: e.f, mx: !!e.mx, d: e.d } }) }); }

  /* --- BIM gövdeleri --- */
  const G = base?.solids?.length ? govdeModeli(base.solids, base.walls, tamH, ay.kes ? H : Infinity, binaMi(base)) : null, GV = new Set((base?.solids ?? []).map((g) => 'b:' + g.guid)), gv = (id: string) => GV.has(id);
  if (G) { for (const y of G.yuz) yuz.push(y); for (const e of G.kenar) kenar.push(e); for (const k of G.kati) if (k.z0 < H) kati.push(k.z1 > H ? { ...k, z1: H } : k); }

  /* --- duvarlar --- */
  const D: Parca[] = [], dvr = (id: string, a: XY, b: XY, t: number) => { if (dist(a, b) > 0.5) D.push({ id, ad: 'Duvar', a, b, t, e0: 0, e1: 0, k0: false, k1: false, bos: [] }); };
  for (const w of base?.walls ?? []) dvr('b:' + w.guid, w.a, w.b, w.t);
  for (const e of els) if (e.k === 'wall') { const p = (e as Wall).closed && e.p.length > 2 ? [...e.p, e.p[0]] : e.p; for (let i = 1; i < p.length; i++) dvr(`e:${e.id}|s${i - 1}`, p[i - 1], p[i], e.t); }
  const uc = (w: Parca, p: XY) => { let e = 0; const x = w.b[0] - w.a[0], y = w.b[1] - w.a[1], l = Math.hypot(x, y); for (const o of D) { if (o === w) continue; const ox = o.b[0] - o.a[0], oy = o.b[1] - o.a[1]; if (Math.abs(x * oy - y * ox) < 0.2 * l * Math.hypot(ox, oy)) continue; const pay = Math.max(1, (w.t + o.t) / 4); if (dist(o.a, p) < pay || dist(o.b, p) < pay) e = Math.max(e, o.t / 2); } return e; };
  for (const w of D) { w.e0 = uc(w, w.a); w.e1 = uc(w, w.b); }
  const cer = D.map((w): XY[] => { const L = dist(w.a, w.b), x = (w.b[0] - w.a[0]) / L, y = (w.b[1] - w.a[1]) / L, h = w.t / 2, a: XY = [w.a[0] - x * w.e0, w.a[1] - y * w.e0], b: XY = [w.b[0] + x * w.e1, w.b[1] + y * w.e1]; return [[a[0] + y * h, a[1] - x * h], [b[0] + y * h, b[1] - x * h], [b[0] - y * h, b[1] + x * h], [a[0] - y * h, a[1] + x * h]]; });
  D.forEach((w, i) => {
    const L = dist(w.a, w.b), x = (w.b[0] - w.a[0]) / L, y = (w.b[1] - w.a[1]) / L, ic = (p: XY) => cer.some((c, j) => j !== i && inPoly(p, c)); w.k0 = w.e0 > 0 || ic([w.a[0] - x * 0.6, w.a[1] - y * 0.6]); w.k1 = w.e1 > 0 || ic([w.b[0] + x * 0.6, w.b[1] + y * 0.6]);
    for (const b of bosluk) { const px = b.at[0] - w.a[0], py = b.at[1] - w.a[1], s = px * x + py * y, q = Math.abs(px * -y + py * x); if (q > w.t / 2 + 2 || s < 0 || s > L) continue; if (Math.abs(Math.sin(rad(b.r) - Math.atan2(y, x))) > 0.1) continue; const s0 = Math.max(0.5, s - b.w / 2), s1 = Math.min(L - 0.5, s + b.w / 2); if (s1 - s0 > 2) w.bos.push({ s0, s1, z0: b.z0, z1: b.z1, b }); }
    w.bos.sort((p, q) => p.s0 - q.s0);
  });
  for (const w of D) {
    const L = dist(w.a, w.b), x = (w.b[0] - w.a[0]) / L, y = (w.b[1] - w.a[1]) / L, h = w.t / 2, u0 = -w.e0, u1 = L + w.e1, P = (s: number, q: number): XY => [w.a[0] + x * s - y * q, w.a[1] + y * s + x * q];
    // Şerit: iki kırılma arasında duvarın dolu kaldığı yükseklikler
    const kir = [...new Set([u0, u1, ...w.bos.flatMap((o) => [o.s0, o.s1])])].sort((a, b) => a - b), dolu: { s0: number; s1: number; z0: number; z1: number }[] = [];
    for (let i = 1; i < kir.length; i++) { const m = (kir[i - 1] + kir[i]) / 2; let z = 0; for (const o of w.bos.filter((o) => m > o.s0 && m < o.s1).sort((a, b) => a.z0 - b.z0)) { if (o.z0 > z + 0.1) dolu.push({ s0: kir[i - 1], s1: kir[i], z0: z, z1: Math.min(H, o.z0) }); z = Math.max(z, o.z1); if (z >= H) break; } if (z < H - 0.1) dolu.push({ s0: kir[i - 1], s1: kir[i], z0: z, z1: H }); }
    for (const [k, q, ters] of [['a', -h, false], ['b', h, true]] as const) {
      // a: a'dan b'ye bakarken sağ yüz, b: sol yüz. İki yüzde de u sağa artar.
      const o = P(ters ? L : 0, q), d: Duzlem = { o: [o[0], o[1], 0], u: ters ? [-x, -y, 0] : [x, y, 0], v: [0, 0, 1] }, S = (s: number) => (ters ? L - s : s), gd = gv(w.id) ? G!.yuz.find((q) => q.key === w.id + '|' + k)?.d ?? d : d, dik = (s0: number, s1: number, z0: number, z1: number): XY[] => { const [a, b] = ters ? [S(s1), S(s0)] : [s0, s1]; return [[a, z0], [b, z0], [b, z1], [a, z1]]; };
      if (!gv(w.id)) ekle(w.id + '|' + k, w.ad, 'duvar', d, dolu.map((r) => dik(r.s0, r.s1, r.z0, r.z1)), { en: L });
      ekle(w.id + '|' + k, w.ad, 'duvar', gd, w.bos.filter((b) => b.b.tur === 'pencere' && b.z0 < H).map((b) => dik(b.s0, b.s1, b.z0, Math.min(H, b.z1))), { gizli: 1 });
    }
    for (const r of dolu) kati.push({ p: [P(r.s0, -h), P(r.s1, -h), P(r.s1, h), P(r.s0, h)], z0: r.z0, z1: r.z1, s: 'duvar', ...(gv(w.id) ? { gv: 1 as const } : {}) });
    if (!gv(w.id)) {
    const ust: Duzlem = { o: [w.a[0], w.a[1], H], u: [x, y, 0], v: [-y, x, 0] }; ekle(w.id + '|ust', w.ad, ustS, ust, dolu.filter((r) => r.z1 > H - 0.1).map((r) => [[r.s0, -h], [r.s1, -h], [r.s1, h], [r.s0, h]]));
    if (!w.k0) { const o = P(u0, h); ekle(w.id + '|u0', w.ad, 'duvar', duzlemKur([-x, -y, 0], [o[0], o[1], 0]), [[[0, 0], [w.t, 0], [w.t, H], [0, H]]]); } if (!w.k1) { const o = P(u1, -h); ekle(w.id + '|u1', w.ad, 'duvar', duzlemKur([x, y, 0], [o[0], o[1], 0]), [[[0, 0], [w.t, 0], [w.t, H], [0, H]]]); }
    }
    // Boşluğun kasası ve kenarları
    for (const o of w.bos) {
      const z1 = Math.min(H, o.z1), ac = o.z1 >= H, id = `${w.id}|o:${o.b.id}`; if (o.z0 >= H) continue; const A = P(o.s0, h), B = P(o.s1, -h);
      if (!gv(w.id)) {
      ekle(id + '|sol', w.ad, 'duvar', duzlemKur([x, y, 0], [...P(o.s0, -h), 0] as XYZ), [[[0, o.z0], [w.t, o.z0], [w.t, z1], [0, z1]]]); ekle(id + '|sag', w.ad, 'duvar', duzlemKur([-x, -y, 0], [...P(o.s1, h), 0] as XYZ), [[[0, o.z0], [w.t, o.z0], [w.t, z1], [0, z1]]]);
      const en: XY[] = [[0, -h], [o.s1 - o.s0, -h], [o.s1 - o.s0, h], [0, h]], bo = P(o.s0, 0); if (!ac) { const d = duzlemKur([0, 0, -1], [bo[0], bo[1], z1], [x, y]); ekle(id + '|ust', w.ad, 'duvar', d, [ccw(en.map(([a, b]): XY => [a, -b]))]); } if (o.z0 > 0) ekle(id + '|alt', w.ad, 'duvar', duzlemKur([0, 0, 1], [bo[0], bo[1], o.z0], [x, y]), [en]);
      for (const q of [-h, h]) { const a = P(o.s0, q), b = P(o.s1, q); ciz([...a, o.z0], [...a, z1], 'duvar', w.id); ciz([...b, o.z0], [...b, z1], 'duvar', w.id); if (!ac) ciz([...a, z1], [...b, z1], 'duvar', w.id); ciz([...a, o.z0], [...b, o.z0], 'duvar', w.id); }
      for (const [p, q] of [[P(o.s0, -h), A], [B, P(o.s1, h)]]) { ciz([...p, o.z0], [...q, o.z0], 'duvar', w.id); ciz([...p, z1], [...q, z1], 'duvar', w.id); }
      }
      if (o.b.tur === 'pencere' && !gv(o.b.id)) { const a = P(o.s0, 0), b = P(o.s1, 0), n = Math.max(1, Math.round((o.s1 - o.s0) / 75)); ekle(id + '|cam', w.ad, 'cam', duzlemKur([y, -x, 0], [a[0], a[1], 0]), [[[0, o.z0], [o.s1 - o.s0, o.z0], [o.s1 - o.s0, z1], [0, z1]]], { bos: 1 }); ciz([...a, o.z0], [...b, o.z0], 'cam', w.id); if (!ac) ciz([...a, z1], [...b, z1], 'cam', w.id); for (let i = 0; i <= n; i++) { const p = P(o.s0 + ((o.s1 - o.s0) * i) / n, 0); ciz([...p, o.z0], [...p, z1], 'cam', w.id); if (i) kati.push({ p: [P(o.s0 + ((o.s1 - o.s0) * (i - 1)) / n, -1.5), P(o.s0 + ((o.s1 - o.s0) * i) / n, -1.5), P(o.s0 + ((o.s1 - o.s0) * i) / n, 1.5), P(o.s0 + ((o.s1 - o.s0) * (i - 1)) / n, 1.5)], z0: o.z0, z1, s: 'cam' }); } }
    }
  }
  /* --- kolonlar duvarla kaynaşır --- */
  const kolon = (base?.columns ?? []).filter((k) => k.outline.length > 2).map((k) => ({ id: 'b:' + k.guid, p: ccw(k.outline) })); for (const e of furn) if (e.f === 'kolon' || e.f === 'asansor') kolon.push({ id: 'e:' + e.id, p: ccw(yerine(e, [[-e.w / 2, -e.d / 2], [e.w / 2, -e.d / 2], [e.w / 2, e.d / 2], [-e.w / 2, e.d / 2]])) });
  for (const k of kolon) if (gv(k.id)) kati.push({ p: k.p, z0: 0, z1: H, s: 'duvar', gv: 1 }); else prizma(k.id, 'Kolon', k.p, 0, H, 'duvar', { o: k.p[0], yon: [1, 0] }, { kenarsiz: true }); if (ay.kes) for (const q of yuz) if (q.ad === 'Kolon' && q.key.endsWith('|ust')) q.s = 'kesit';
  birlesikKenar([...cer.map((p, i) => ({ p, w: D[i] })), ...kolon.map((k) => ({ p: k.p, id: k.id }))], H, (a, b, s, id) => { if (!gv(id)) ciz(a, b, s, id); });
  /* --- kapı kanatları --- */
  for (const b of bosluk) if (b.kanat && b.z0 < H && !gv(b.id)) { const { f, mx, d } = b.kanat, w = b.w, z = Math.min(H, b.z1 - 3), y = -d / 2, l = f === 'kapi-cift' ? [[-w / 2, y - w / 2 + 3, -w / 2 + 4, y], [w / 2 - 4, y - w / 2 + 3, w / 2, y]] : f === 'kapi-surme' ? [[-w / 2 + w * 0.45, -2, w / 2, 2]] : [[-w / 2, y - w + 5, -w / 2 + 4, y]]; l.forEach(([x0, y0, x1, y1], i) => prizma(`${b.id}|k${i}`, 'Kapı', yerine({ at: b.at, r: b.r, mx: mx ? 1 : undefined }, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]), 0, z, 'kapi', { o: b.at, yon: [1, 0] })); }

  /* --- mekân zemini ve tavanı --- */
  const oda = (base?.rooms ?? []).flatMap((r) => ucgenle(r.outline)), tavan: Duzlem = { o: [0, 0, tamH], u: [1, 0, 0], v: [0, -1, 0] };
  ekle('zemin', 'Zemin', 'zemin', ZEMIN, [...oda, ...(oda.length ? cer.map(ccw) : []), ...(G?.zemin ?? [])]); if (!ay.kes) ekle('tavan', 'Tavan', 'tavan', tavan, oda.map((p) => ccw(p.map(([x, y]): XY => [x, -y]))));

  /* --- merdiven ve tefriş --- */
  const figur: Figur[] = [], esya = [...furn.map((e) => ({ id: 'e:' + e.id, e: e as Pick<Furn, 'f' | 'at' | 'r' | 'w' | 'd' | 'mx' | 'mer' | 'lab'> })), ...(ay.tefris ? (base?.furniture ?? []).map((f) => ({ id: 'b:' + f.guid, e: { f: f.type, at: f.at, r: f.angle, w: f.width, d: f.depth, mx: f.mirrored ? (1 as const) : undefined, mer: undefined, lab: f.name } })) : [])];
  for (const { id, e } of esya) {
    const t = item(e.f), yon: XY = [Math.cos(rad(e.r)), Math.sin(rad(e.r))], c = { o: e.at, yon }; if (t?.eskiz) { const s = tohum(id), en = t.eskiz === 'agac' || t.eskiz === 'cam' ? Math.max(e.w, e.d) : e.w; figur.push({ id, tur: t.eskiz, at: [e.at[0], e.at[1], 0], w: en, h: figurBoyu(e.f, en, s), s, e }); continue; }
    if (t?.bosluk || e.f === 'kolon' || e.f === 'asansor') continue;
    if (e.f.startsWith('merdiven')) { basamaklar(e, tamH).forEach((b, i) => prizma(`${id}|b${i}`, 'Merdiven', yerine(e, b.p), Math.max(0, b.z - Math.max(18, b.r * 1.35)), b.z, 'merdiven', c)); continue; }
    kutular(e).forEach((k, i) => prizma(`${id}|${i}`, t?.ad ?? e.lab ?? 'Tefriş', yerine(e, k.p), k.z0, k.z1, k.s ?? 'tefris', c, k.bos ? { bos: 1 } : {}));
  }
  for (const s of base?.stairs ?? []) { const p = s.outline; if (p.length < 3 || gv('b:' + s.guid)) continue; for (let i = 0; i < p.length; i++) ciz([...p[i], 0], [...p[(i + 1) % p.length], 0], 'merdiven', 'b:' + s.guid); bimMerdiven(s, tamH).forEach((b, i) => prizma(`b:${s.guid}|b${i}`, 'Merdiven', b.p, Math.max(0, b.z - 24), b.z, 'merdiven', { o: p[0], yon: [1, 0] })); }

  /* --- perdeler: yüksekliği olan çizgiler --- */
  const yz = new Map([...(ay.yuzeyler ?? [])].map((y) => [y.id, y])), serit: Yuz[] = [...(G?.serit ?? [])], perdeler: { e: Line | Stroke; y?: Yuzey }[] = []; for (const e of els) if (perdeMi(e)) { const y = e.yz ? yz.get(e.yz) : undefined; if (!e.yz) perde(e, ZEMIN); else if (y) perdeler.push({ e, y }); }
  function perde(e: Line | Stroke, d0: Duzlem) {
    const D = perdeDuzlemi(e, d0), id = 'e:' + e.id, key = id + '|ser', o = { renk: e.col, ser: key }; if (!D) return; const { q, L } = D.ser!, h = ay.kes && D.v[2] > 0.99 ? Math.min(Math.abs(e.h!), H - q[0][2]) : Math.abs(e.h!); if (h <= 0) return; const n = q.length - 1, U = (p: XYZ): XYZ => V.art(p, D!.v, h), dik = Math.abs(D.v[2]) > 0.99, kap = V.boy(V.cik(q[0], q[n])) < 0.5; let once: XYZ | null = kap ? V.bir(V.cik(q[n], q[n - 1])) : null;
    for (let i = 0; i < n; i++) {
      const a = q[i], b = q[i + 1], l = L[i + 1] - L[i], u = V.bir(V.cik(b, a)), p: XY[] = [[0, 0], [l, 0], [l, h], [0, h]]; ekle(`${id}|o${i}`, 'Perde', 'kutle', { o: a, u, v: D.v }, [p], o); ekle(`${id}|a${i}`, 'Perde', 'kutle', { o: b, u: V.art([0, 0, 0], u, -1), v: D.v }, [p], o);
      ciz(a, b, 'kutle', id); ciz(U(a), U(b), 'kutle', id); if (!once || V.ic(once, u) < 0.81) ciz(a, U(a), 'kutle', id); once = u; if (dik) { const x = u[1] * 0.5, y = -u[0] * 0.5; kati.push({ p: ccw([[a[0] + x, a[1] + y], [b[0] + x, b[1] + y], [b[0] - x, b[1] - y], [a[0] - x, a[1] - y]]), z0: Math.min(a[2], U(a)[2]), z1: Math.max(a[2], U(a)[2]), s: 'kutle' }); }
    }
    if (!kap) ciz(q[n], U(q[n]), 'kutle', id); serit.push({ key, ad: 'Perde', s: 'kutle', d: D, parca: L.slice(1).map((l, i): XY[] => [[L[i], 0], [l, 0], [l, h], [L[i], h]]), renk: e.col });
  }
  /* --- yuvarlak kolon: dilimleri tek kâğıttır --- */
  for (const k of kolon) if (!gv(k.id) && k.p.length > 8) serit.push(...zincirle(yuz.filter((y) => y.key.startsWith(k.id + '|')), (i) => `${k.id}|ser${i}`));

  const bul = new Map<string, Yuz>(); for (const y of serit) bul.set(y.key, y); for (const y of yuz) if (!bul.has(y.key)) bul.set(y.key, y); const m: Model = { yuz, kenar, kati, ...(G ? { govde: G.govde } : {}), figur, h: tamH, kutu: G?.kutu ?? NOBOX, bul };
  /* --- kütleler: yüksekliği olan alanlar; duvara çizilmiş alan duvardan dışarı çıkar --- */
  const oyuk: Oyuk[] = [], cikma: Cikma[] = [], alan = els.filter((e): e is Area => e.k === 'area' && !!e.h && e.p.length > 2), alanlar = new Map(alan.map((e) => [e.id, e])), kat = new Map<string, number>();
  /** Kütlenin üstündeki kütle ondan sonra kurulur; oyuklar hep kendi katının sonunda */
  const katI = (e: Area, d = 0): number => { let k = kat.get(e.id); if (k === undefined) { const ref = e.yz ? yz.get(e.yz)?.ref : undefined, a = ref?.startsWith('e:') ? alanlar.get(nesnesi(ref).slice(2)) : undefined; k = a && a !== e && d < 30 ? katI(a, d + 1) + 1 : 0; kat.set(e.id, k); } return k; }; for (const e of alan) katI(e);
  for (let k = 0, son = Math.max(-1, ...kat.values()); k <= son; k++) {
    const l = alan.filter((e) => kat.get(e.id) === k).flatMap((e) => { const y = e.yz ? yz.get(e.yz) : undefined; if (e.yz && !y) return []; const d = y ? yuzeyDuzlemi(m, y) : ZEMIN; return d.ser ? [] : [{ e, d }]; }), bulYaz = (n0: number) => { for (let i = n0; i < yuz.length; i++) if (!bul.has(yuz[i].key)) bul.set(yuz[i].key, yuz[i]); };
    const n0 = yuz.length; for (const { e, d } of l) if (e.h! > 0) { const n1 = yuz.length; kutle(e, d); if (e.p.length > 4) for (const s of zincirle(yuz.slice(n1), (i) => `e:${e.id}|ser${i}`)) bul.set(s.key, s); } bulYaz(n0);
    const yeni: Oyuk[] = [], ilk = yuz.slice(); for (const { e, d } of l) if (e.h! < 0) { const P = birlestir(ucgenle(e.p)), z = P.length ? zemini(ilk, d, P) : null; if (!z) { if (!ay.kes) kutle(e, d); continue; } const boydan = z.kalin !== null && z.kalin <= -e.h! + 0.5, derin = boydan ? z.kalin! : -e.h!; oy(e, d, P, z.R, derin, boydan); yeni.push({ id: 'e:' + e.id, kim: z.kim, kalin: z.kalin, F: P.map((p) => prizmasi(p, d, boydan ? -derin - 0.5 : -derin + 0.06, 0.5)), derin, boydan }); }
    if (yeni.length) {
      // Gövdeden bütün oyuklar, oyuğun kendi yüzlerinden öbür oyuklar çıkar: üst üste binen iki niş birleşir
      const F = (id: string) => yeni.filter((o) => (o.id === id ? false : o.kim.includes(id) || yeni.some((q) => q.id === id && q.kim.some((v) => o.kim.includes(v))))).flatMap((o) => o.F), bak = new Map<string, ReturnType<typeof F>>(), al = (id: string) => { let v = bak.get(id); if (!v) bak.set(id, (v = F(id))); return v; };
      const Y = yuz.flatMap((y): Yuz[] => { const f = al(nesnesi(y.key)), q = f.length ? yuzOy(y, f) : y; if (q && q !== y && bul.get(y.key) === y) bul.set(y.key, q); return q ? [q] : []; }), K = kenar.flatMap((q) => { const f = al(nesnesi(q.id)); return f.length ? kenarlarOy(q, f) : [q]; }); yuz.splice(0, yuz.length, ...Y); kenar.splice(0, kenar.length, ...K); bulYaz(0); oyuk.push(...yeni);
    }
  }
  if (oyuk.length) m.oyuk = oyuk; if (cikma.length) m.cikma = cikma;
  const ns = serit.length; for (const { e, y } of perdeler) perde(e, yuzeyDuzlemi(m, y!)); for (const y of serit.slice(ns)) bul.set(y.key, y);
  /** Oyuğun içi: yan yüzler yalnız gövdenin dolu olduğu yerde, delip geçmiyorsa bir de dip */
  function oy(e: Area, d: Duzlem, P: XY[][], R: XY[][], h: number, boydan: boolean) {
    const n = normal(d), p = ccw(e.p), id = 'e:' + e.id, ad = e.name || (boydan ? 'Boşluk' : 'Niş'), W = (q: XY, k = 0) => V.art(uzaya(d, q), n, -k), N = p.length, L = p.map((q, i) => dist(q, p[(i + 1) % N])), dolu = p.map((a, i) => { const b = p[(i + 1) % N], x = ((b[1] - a[1]) / (L[i] || 1)) * 0.3, y = (-(b[0] - a[0]) / (L[i] || 1)) * 0.3; return L[i] < 0.05 ? [] : araliklar([a[0] + x, a[1] + y], [b[0] + x, b[1] + y], R); });
    if (!boydan) { const dip = P.flatMap((q) => R.map((r) => ortak(q, r)).filter((r) => r.length)); ekle(id + '|ust', ad, 'kutle', otele(d, -h), dip); }
    p.forEach((a, i) => {
      if (!dolu[i].length) return; const b = p[(i + 1) % N], A = W(a), B = W(b), ic = V.bir(V.dis(n, V.cik(B, A))), f = yanDuzlem(d, [A, B, W(b, h), W(a, h)], ic), Q = (t: number, k = 0) => W([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], k);
      ekle(`${id}|y${i}`, ad, 'kutle', f, dolu[i].map(([s, t]) => ccw([Q(s), Q(t), Q(t, h), Q(s, h)].map((q) => duzleme(f, q)))));
      const o = (i + N - 1) % N, c = p[o], don = Math.abs(Math.atan2((a[0] - c[0]) * (b[1] - a[1]) - (a[1] - c[1]) * (b[0] - a[0]), (a[0] - c[0]) * (b[0] - a[0]) + (a[1] - c[1]) * (b[1] - a[1]))), bitisik = dolu[o].some(([, t]) => t > 1 - 1e-3);
      for (const [s, t] of dolu[i]) { ciz(Q(s), Q(t), 'kutle', id); ciz(Q(s, h), Q(t, h), 'kutle', id); if (s > 1e-3 || don > 0.62 || !bitisik) ciz(Q(s), Q(s, h), 'kutle', id); if (t < 1 - 1e-3 || !dolu[(i + 1) % N].some(([q]) => q < 1e-3)) ciz(Q(t), Q(t, h), 'kutle', id); }
    });
  }
  function kutle(e: Area, d: Duzlem) {
    const n = normal(d), p = ccw(e.p), h = e.h!, ters = h < 0, id = 'e:' + e.id, ad = e.name || 'Kütle', o = { renk: e.col }; if (Math.abs(n[2]) > 0.99 && n[2] > 0 && !ters) { const z = d.o[2]; prizma(id, ad, p.map((q) => { const w = uzaya(d, q); return [w[0], w[1]] as XY; }), z, z + h, 'kutle', { o: [d.o[0], d.o[1]], yon: [d.u[0], d.u[1]] }, o); return; }
    const alt = p.map((q) => uzaya(d, q)), ust = alt.map((q) => V.art(q, n, h)), D = otele(d, h), yuzu = (k: string, l: XYZ[], y: XYZ) => { const b = yanDuzlem(d, l, y); ekle(`${id}|${k}`, ad, 'kutle', b, [ccw(l.map((q) => duzleme(b, q)))], o); };
    ekle(id + '|ust', ad, 'kutle', D, ucgenle(p), o); alt.forEach((a, i) => { const j = (i + 1) % alt.length, y = V.bir(V.dis(V.cik(alt[j], a), n)); if (V.boy(V.cik(alt[j], a)) < 0.05) return; const g = alt[(i + alt.length - 1) % alt.length], don = V.ic(V.bir(V.cik(a, g)), V.bir(V.cik(alt[j], a))); yuzu('y' + i, [a, alt[j], ust[j], ust[i]], ters ? V.art([0, 0, 0], y, -1) : y); ciz(a, alt[j], 'kutle', id); ciz(ust[i], ust[j], 'kutle', id); /* yumuşak dönüşte dilim çizgisi çizilmez */ if (don < 0.814) ciz(a, ust[i], 'kutle', id); });
    if (!ters) cikma.push({ id, F: birlestir(ucgenle(p)).map((q) => prizmasi(q, d, 0, h)) });
  }
  for (const y of yuz) if (!bul.has(y.key)) bul.set(y.key, y);
  for (const k of kati) m.kutu = boxUnion(m.kutu, boxOf(k.p)); for (const f of figur) m.kutu = boxUnion(m.kutu, [f.at[0] - f.w / 2, f.at[1] - f.w / 2, f.at[0] + f.w / 2, f.at[1] + f.w / 2]); if (oda.length) for (const p of oda) m.kutu = boxUnion(m.kutu, boxOf(p)); return m;
}
/** Yerel noktaları nesnenin yerine taşır */
const yerine = (e: Pick<Furn, 'at' | 'r' | 'mx'>, l: XY[]): XY[] => l.map(([x, y]) => { const q = rot([e.mx ? -x : x, y], e.r); return [e.at[0] + q[0], e.at[1] + q[1]]; });
/** BIM merdiveninde basamak çizgileri varsa her çizgi arası bir basamak sayılır; çıkış yönü yoksa yalnız plan izi kalır */
function bimMerdiven(s: BaseModel['stairs'][number], h: number): { p: XY[]; z: number }[] {
  const l = s.lines ?? []; if (l.length < 3 || !s.up || s.up.length !== 2) return []; const [a, b] = s.up, L = dist(a, b) || 1, u: XY = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], S = (p: XY) => (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1]; if (l.some(([p, q]) => Math.abs(S(p) - S(q)) > 3)) return [];
  const q = [...l].sort((x, y) => S(x[0]) - S(y[0])), n = q.length; return q.slice(1).map((c, i) => ({ p: [q[i][0], q[i][1], c[1], c[0]] as XY[], z: ((i + 1) * h) / n })).filter((k) => ucgenle(k.p).length === 1);
}

/** Birbirine giren duvar ve kolonların ortak dış çizgisi: içeride kalan ek yerleri çizilmez */
function birlesikKenar(l: { p: XY[]; w?: Parca; id?: string }[], H: number, ciz: (a: XYZ, b: XYZ, s: Sinif, id: string) => void) {
  const kutu = l.map((q) => boxOf(q.p)), ic = (p: XY, y: number[]) => y.some((j) => inPoly(p, l[j].p)), kose = new Map<string, { p: XY; y: number[]; id: string }>();
  l.forEach((q, i) => {
    const y = l.map((_, j) => j).filter((j) => boxHit(boxGrow(kutu[i], 2), kutu[j])), id = q.w?.id ?? q.id!, n = q.p.length;
    const koseEkle = (p: XY) => { const k = Math.round(p[0] * 2) + ',' + Math.round(p[1] * 2); if (!kose.has(k)) kose.set(k, { p, y, id }); };
    for (let a = 0; a < n; a++) {
      const A = q.p[a], B = q.p[(a + 1) % n], L = dist(A, B); if (L < 0.05) continue; const ux = (B[0] - A[0]) / L, uy = (B[1] - A[1]) / L, t = [0, L]; koseEkle(A);
      for (const j of y) if (j !== i) { const r = l[j].p; for (let b = 0; b < r.length; b++) { const C = r[b], E = r[(b + 1) % r.length], c1 = ux * (C[1] - A[1]) - uy * (C[0] - A[0]), c2 = ux * (E[1] - A[1]) - uy * (E[0] - A[0]); if ((c1 > 0) === (c2 > 0) && Math.abs(c1) > 0.05 && Math.abs(c2) > 0.05) continue; if (Math.abs(c1 - c2) < 1e-6) { for (const K of [C, E]) t.push((K[0] - A[0]) * ux + (K[1] - A[1]) * uy); continue; } const k = c1 / (c1 - c2); if (k < -0.02 || k > 1.02) continue; const s = (C[0] + (E[0] - C[0]) * k - A[0]) * ux + (C[1] + (E[1] - C[1]) * k - A[1]) * uy; t.push(s); if (s > 0 && s < L) koseEkle([A[0] + ux * s, A[1] + uy * s]); } }
      // Kapı ve kesilen boşlukta taban ya da tepe çizgisi kesilir
      const w = q.w, yan = w && (a === 0 || a === 2) ? w : null, sW = (s: number) => (a === 0 ? s - w!.e0 : dist(w!.a, w!.b) + w!.e1 - s); if (yan) for (const o of yan.bos) for (const s of [o.s0, o.s1]) t.push(a === 0 ? s + yan.e0 : dist(yan.a, yan.b) + yan.e1 - s);
      const T = [...new Set(t.filter((s) => s >= 0 && s <= L).map((s) => Math.round(s * 100) / 100))].sort((c, d) => c - d);
      const parca = (z: number, acik: (o: Parca['bos'][number]) => boolean) => { let bas = -1; const yaz = (son: number) => { if (bas >= 0 && son - bas > 0.05) ciz([A[0] + ux * bas, A[1] + uy * bas, z], [A[0] + ux * son, A[1] + uy * son, z], 'duvar', id); bas = -1; }; for (let k = 1; k < T.length; k++) { const m = (T[k - 1] + T[k]) / 2, p: XY = [A[0] + ux * m, A[1] + uy * m], dis: XY = [p[0] + uy * 0.4, p[1] - ux * 0.4], gor = !ic(dis, y) && !(yan && yan.bos.some((o) => { const s = sW(m); return s > o.s0 && s < o.s1 && acik(o); })); if (gor) { if (bas < 0) bas = T[k - 1]; } else yaz(T[k - 1]); } yaz(T.at(-1)!); };
      parca(H, (o) => o.z1 >= H && o.z0 < H); parca(0, (o) => o.z0 < 0.1);
    }
  });
  // Köşe: çevresindeki noktaların kaçı dolu? Yarısıysa düz duvar, hepsiyse iç; ikisinde de çizgi yok
  const N = 24; for (const { p, y, id } of kose.values()) { let n = 0; for (let i = 0; i < N; i++) { const a = ((i + 0.37) * 2 * Math.PI) / N; if (ic([p[0] + 0.8 * Math.cos(a), p[1] + 0.8 * Math.sin(a)], y)) n++; } if (n && n < N - 1 && Math.abs(n - N / 2) > 1) ciz([p[0], p[1], 0], [p[0], p[1], H], 'duvar', id); }
}

/* ---- yüzey kaydı ---- */
const kardes = (ref: string) => ref.slice(0, -1) + (ref.endsWith('a') ? 'b' : 'a');
/** Yüzeyin bağlı olduğu yüz bugün hangisi; BIM duvarın eksenini ters verdiyse aynı tarafa bakan öbür yüz. Eskiz duvarı döndürülünce yüzü kendisiyle döner. */
export function bugunkuYuz(m: Model | null, y: Pick<Yuzey, 'ref' | 'o' | 'u' | 'v'>): Yuz | undefined {
  const f = m?.bul.get(y.ref); if (!f || f.en === undefined || !y.ref.startsWith('b:')) return f; const n = normal({ o: y.o, u: y.u, v: y.v }), c = (q: Yuz) => V.ic(normal(q.d), n);
  if (c(f) < -0.7) { const o = m!.bul.get(kardes(y.ref)); if (o && c(o) > 0) return o; } return f;
}
/**
 * Yüzeyin bugünkü düzlemi: bağlı olduğu yüz duruyorsa onunla gider, yoksa çizildiği yerde kalır.
 * Duvarda iki ayrıntı: BIM ekseni ters yönde verirse (a ile b yer değiştirirse) iki yüzün adı da değişir, çizim baktığı tarafta kalır;
 * duvarın boyu da değiştiyse çizim iki ucun ortak kayması kadar gider: yalnız uzayan duvarda yerinde durur, taşınıp uzayanla taşınır.
 */
export function yuzeyDuzlemi(m: Model | null, y: Yuzey): Duzlem {
  const ilk = kayitDuzlemi(y), f = bugunkuYuz(m, y); if (!f) return otele(ilk, y.d ?? 0);
  if (f.en !== undefined && y.en !== undefined && Math.abs(f.en - y.en) > 0.5 && V.ic(normal(f.d), normal(ilk)) > 0.9999) { const s = -duzleme(f.d, ilk.o)[0], e = s + f.en - y.en, k = s * e <= 0 ? 0 : Math.abs(s) < Math.abs(e) ? s : e; return otele({ ...f.d, o: uzaya(f.d, [k - s, 0]) }, y.d ?? 0); }
  return otele(f.d, y.d ?? 0);
}
const karma = (s: string) => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); };
/** Aynı yüze iki cihaz ayrı ayrı çizse de kimlik aynı çıkar: eşitlenince tek kâğıt olur */
export const yuzeyKimligi = (ref: string, d: number) => 'y-' + karma(ref + '@' + d);
/**
 * Dokunulan yüzün kaydı. Ekseni ters gelen duvarda eski kayıt öbür adla aranır: aynı yüze çizilen aynı kâğıda gider,
 * adı alınmış öbür yüz ise boştaki adı alır. Böylece yeni çizgi duvarın arkasına düşmez.
 */
export function yuzeyBul(m: Model | null, kayit: Map<string, Yuzey>, ref: string, kay: number): { id: string; ref: string } {
  const id = yuzeyKimligi(ref, kay), f = m?.bul.get(ref); if (!f || f.en === undefined || !ref.startsWith('b:')) return { id, ref };
  const k = kardes(ref), kid = yuzeyKimligi(k, kay), a = kayit.get(id), b = kayit.get(kid), bu = (y?: Yuzey) => !!y && bugunkuYuz(m, y)?.key === ref;
  return bu(a) ? { id, ref } : bu(b) ? { id: kid, ref: k } : !a ? { id, ref } : !b ? { id: kid, ref: k } : { id: yuzeyKimligi(ref + '+', kay), ref };
}

/* ---- görünüş ---- */
export interface GorunusParca { p: XY[]; t: 'kesit' | 'yuz' | 'cam'; govde?: XY[][]; iz?: Iz[] }
/** Yüzeye karşıdan bakış: önce uzaktaki, sonra yakındaki; kesilen duvarlar dolu. on: düzlemin önünde gösterilen derinlik, arka: ardında */
export function gorunusCiz(m: Model, d: Duzlem, on: number, arka: number): { parca: GorunusParca[]; cizgi: [XY, XY][] } {
  const n = normal(d), parca: (GorunusParca & { q: number })[] = [], cizgi: [XY, XY][] = [], S = (p: XY): XY => { const w: XYZ = [p[0], p[1], 0]; return [V.ic(V.cik(w, d.o), d.u), V.ic(V.cik(w, d.o), n)]; };
  if (Math.abs(n[2]) < 0.01) for (const k of m.kati) {
    const p = k.p.map(S), q0 = Math.min(...p.map((a) => a[1])), q1 = Math.max(...p.map((a) => a[1])); if (q1 <= 0.5 && !arka) continue; if (q0 >= on + (on ? 0 : 0.01) || q1 <= -arka) continue;
    const kes = (y: number, ust: boolean, l: XY[]) => l.flatMap((a, i): XY[] => { const b = l[(i + 1) % l.length], A = ust ? a[1] <= y : a[1] >= y, B = ust ? b[1] <= y : b[1] >= y, o: XY[] = A ? [a] : []; if (A !== B) { const t = (y - a[1]) / (b[1] - a[1]); o.push([a[0] + (b[0] - a[0]) * t, y]); } return o; });
    const s = kes(-arka + (arka ? 0 : 0.5), false, kes(on, true, p)); if (s.length < 2) continue; const xs = s.map((a) => a[0]), x0 = Math.min(...xs), x1 = Math.max(...xs), dik = (a: number, b: number): XY[] => [[a, k.z0], [b, k.z0], [b, k.z1], [a, k.z1]]; if (x1 - x0 < 0.5) continue;
    if (q1 > on + 0.01 && k.s !== 'kapi' && k.s !== 'cam') { const c = s.filter((a) => Math.abs(a[1] - on) < 0.01).map((a) => a[0]); if (c.length > 1) { parca.push({ p: dik(Math.min(...c), Math.max(...c)), t: k.s === 'duvar' ? 'kesit' : 'yuz', q: on + 1 }); if (k.s === 'duvar') continue; } }
    parca.push({ p: dik(x0, x1), t: k.s === 'cam' ? 'cam' : 'yuz', q: Math.min(on, q1) });
  }
  if (Math.abs(n[2]) < 0.01) for (const f of m.figur) { const [u, q] = S([f.at[0], f.at[1]]); if (q <= 0.5 - arka || q >= on) continue; const E = eskizNesne(f.tur, f.w, f.h, f.s), k = (l: XY[]) => l.map(([x, y]): XY => [u + x, f.at[2] + y]); parca.push({ p: k([[-f.w / 2, 0], [f.w / 2, 0], [f.w / 2, f.h], [-f.w / 2, f.h]]), t: 'yuz', q, govde: E.govde.map(k), iz: E.cizgi.map((c) => ({ ...c, p: k(c.p) })) }); }
  for (const e of m.kenar) if (e.s !== 'cam' && Math.abs(uzaklik(d, e.a)) < 0.6 && Math.abs(uzaklik(d, e.b)) < 0.6) { const a = duzleme(d, e.a), b = duzleme(d, e.b); if (dist(a, b) > 0.1) cizgi.push([a, b]); }
  if (cizgi.length && Math.abs(n[2]) < 0.01) { const x = cizgi.flat().map((p) => p[0]); cizgi.push([[Math.min(...x) - 60, 0], [Math.max(...x) + 60, 0]]); }
  return { parca: parca.sort((a, b) => a.q - b.q).map(({ q: _q, ...p }) => p), cizgi };
}
/** Eğri yüzeyin açılmış hâli: kendi kenarları ve boşlukları, düz kâğıtta */
export function acilim(m: Model, d: Duzlem): { parca: GorunusParca[]; cizgi: [XY, XY][] } {
  const cizgi: [XY, XY][] = [], n = d.ser!.L.at(-1)!, s = d.ser!, kap = V.boy(V.cik(s.q[0], s.q.at(-1)!)) < 0.5; for (const e of m.kenar) if (e.s !== 'cam' && ustunde(d, e.a, e.b)) { let a = duzleme(d, e.a), b = duzleme(d, e.b); /* kapanan kâğıtta ek yeri iki uçta birden okunur */ if (kap && Math.abs(a[0] - b[0]) > n / 2) { if (a[0] < b[0]) a = [a[0] + n, a[1]]; else b = [b[0] + n, b[1]]; } if (dist(a, b) > 0.1) cizgi.push([a, b]); }
  if (Math.abs(d.v[2]) > 0.99) cizgi.push([[-60, -d.o[2]], [n + 60, -d.o[2]]]); return { parca: [], cizgi };
}
/** Yüzün düzlemindeki dolu parçalar; eğri yüzde açılmış kâğıtta */
export const parcalari = (m: Model, key: string): XY[][] => { const f = m.bul.get(key); return f?.d.ser ? f.parca : m.yuz.filter((y) => y.key === key).flatMap((y) => y.parca); };
export const modelKutusu = (m: Model): Box => (boxOk(m.kutu) ? m.kutu : [-300, -200, 300, 200]);

/* ---- dokunma ---- */
/** Işının ilk değdiği yüz. Arkadan bakılan yüz ve sandalye ayağı gibi küçük parçalar geçilir; pencere boşluğu duvarın yüzüdür. */
export function isabet(m: Model, o: XYZ, y: XYZ): { yuz: Yuz; t: number; p: XY } | null {
  let en: { yuz: Yuz; t: number; p: XY } | null = null;
  for (const f of m.yuz) { if (f.bos || (f.s === 'kesit' && !f.key.startsWith('k:'))) continue; const n = normal(f.d), c = V.ic(n, y); if (c > -1e-4) continue; const t = V.ic(V.cik(f.d.o, o), n) / c; if (t <= 0 || (en && t >= en.t)) continue; const p = duzleme(f.d, V.art(o, y, t)); if (f.parca.some((k) => icinde(p, k))) en = { yuz: f, t, p }; }
  return en;
}
/** Dışbükey, saat yönünün tersine çokgen; kenarı da içeridedir */
const icinde = (p: XY, k: XY[]) => k.every((a, i) => { const b = k[(i + 1) % k.length]; return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) >= -1e-3 * dist(a, b); });
/** Işının önünde t uzaklığından yakın bir gövde var mı */
export const ortulu = (m: Model, o: XYZ, y: XYZ, t: number) => { const h = isabet(m, o, y); return !!h && h.t < t - 1; };
/** Yüzün ait olduğu nesne: b:<guid> ya da e:<id> */
export const nesnesi = (key: string) => key.split('|')[0];

/* ---- yüzeye çizilenlerin özeti: AI metni ve BIM dosyası bunu yazar ---- */
export interface YuzeyOzet { /** metinde ve görselde geçen kısa ad */ no: string; id: string; ad: string; /** yüzün ait olduğu BIM nesnesi */ guid?: string; /** ya da eskiz nesnesi */ nesne?: string; /** nesnenin hangi yüzü */ yuz: string; /** o yüz artık yok: çizim çizildiği yerde duruyor */ kopuk?: 1; kay: number; /** yüzün baktığı mekân */ mekan: string; bak: string; d: Duzlem; els: El[]; /** aydıngerse serildiği bakış */ kam?: Kam; /** aydıngerdeki her çizginin ardında kalan yüzler */ degen?: Map<string, Degen[]>; /** gövdeyi delip geçen alanlar */ boydan?: string[] }
const YON: [string, XY][] = [['+X', [1, 0]], ['+Y', [0, 1]], ['-X', [-1, 0]], ['-Y', [0, -1]]];
export function yuzeyOzetleri(m: Model | null, yuz: Iterable<Yuzey>, els: El[], oda: (p: XY) => string): YuzeyOzet[] {
  const l = [...yuz], out: YuzeyOzet[] = []; let L = 6; while (L < 24 && new Set(l.map((y) => y.id.slice(0, L))).size < l.length) L += 2;
  for (const y of l) {
    const e = els.filter((x) => x.yz === y.id); if (!e.length) continue; const d = yuzeyDuzlemi(m, y), f = bugunkuYuz(m, y), [kim, ...kalan] = (f?.key ?? y.ref).split('|'), q = e.map((x) => (x.k === 'stroke' ? [x.p[0] / (x.u ?? 10), x.p[1] / (x.u ?? 10)] : 'p' in x ? x.p[0] : x.k === 'dim' ? x.a : x.at) as XY)[0], n = normalde(d, q), w = V.art(uzaya(d, q), n, 25);
    out.push({ no: y.id.slice(0, L), id: y.id, ad: y.ad, ...(kim.startsWith('b:') ? { guid: kim.slice(2) } : kim.startsWith('k:b.') ? { guid: kim.slice(4).replace(/~$/, '') } : kim.startsWith('e:') ? { nesne: kim.slice(2) } : {}), yuz: kalan.join('|') || (kim.startsWith('s:') ? 'serbest' : kim.startsWith('k:') ? 'kesit' : kim.startsWith('g:') ? 'görünüş' : kim.startsWith('a:') ? 'bakış' : kim), ...(f || kim === 'zemin' || kim.startsWith('s:') || kim.startsWith('a:') ? {} : { kopuk: 1 as const }), kay: y.d ?? 0, mekan: y.kam ? '' : oda([w[0], w[1]]), ...(y.kam ? { kam: y.kam } : {}), bak: n[2] > 0.7 ? 'yukarı' : n[2] < -0.7 ? 'aşağı' : 'planda ' + YON.reduce((a, b) => (b[1][0] * n[0] + b[1][1] * n[1] > a[1][0] * n[0] + a[1][1] * n[1] ? b : a))[0], d, els: e, ...(m?.oyuk?.some((o) => o.boydan && e.some((x) => 'e:' + x.id === o.id)) ? { boydan: e.filter((x) => m.oyuk!.some((o) => o.boydan && o.id === 'e:' + x.id)).map((x) => x.id) } : {}) });
  }
  return out;
}
