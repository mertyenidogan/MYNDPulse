/**
 * Perspektif kılavuzu: yapının yönlerinin ekranda birleştiği yerler ve çizginin oraya oturması.
 * Kaçış noktası türdeş yazılır ([x·w, y·w, w]): paralel kalan yönün noktası sonsuzdadır, w sıfıra iner, hesap bozulmaz.
 */
import type { XY, XYZ } from './types';
import { dist } from './geom';
import { normal, V, type Duzlem, type Model } from './hacim';
import { anaYon, eksenYonu, EKSEN_RENK, type Eksen } from './kesit';

export interface Yon { u: XYZ; e?: Eksen; renk: string }
export interface Kacis extends Yon { s: XYZ }
/** Kameranın bu iş için gereken yanı */
export interface Goz { e: XYZ; sag: XYZ; ust: XYZ; F: number; mx: number; my: number }

const EGRI = '#8B5CF6', PAR = Math.cos((1.2 * Math.PI) / 180);
const ayni = (a: XYZ, b: XYZ) => Math.abs(V.ic(a, b)) > PAR;
/** Yapının yönleri: X, Y, Z ve duvarların en az sekizde birinin gittiği eğri yönler */
export function yapiYonleri(m: Pick<Model, 'kati'> | null): Yon[] {
  const a = m ? anaYon(m) : 0, l: Yon[] = (['x', 'y', 'z'] as Eksen[]).map((e) => ({ u: eksenYonu(e, a), e, renk: EKSEN_RENK[e] })), g = new Map<number, { L: number; t: number }>(); let top = 0;
  for (const k of m?.kati ?? []) if (k.s === 'duvar') k.p.forEach((p, i) => { const q = k.p[(i + 1) % k.p.length], L = dist(p, q); if (L < 60) return; top += L; const u: XYZ = [(q[0] - p[0]) / L, (q[1] - p[1]) / L, 0]; if (ayni(u, l[0].u) || ayni(u, l[1].u)) return; const an = ((((Math.atan2(u[1], u[0]) * 180) / Math.PI) % 180) + 180) % 180, j = Math.round(an / 2) % 90, o = g.get(j) ?? { L: 0, t: 0 }; o.L += L; o.t += L * (an - j * 2 > 90 ? an - 180 : an); g.set(j, o); });
  return [...l, ...[...g.values()].filter((o) => o.L > top / 8).sort((x, y) => y.L - x.L).slice(0, 2).map((o): Yon => ({ u: eksenYonu('x', ((o.t / o.L) * Math.PI) / 180), renk: EGRI }))];
}
/** Yüzeyde yatan yönler: yapınınkiler ve yüzün kendi kenarları. Yüzeyden çıkan yöne orada çizgi çekilmez. */
export function yuzdekiler(l: Yon[], d: Duzlem): Yon[] {
  if (d.ser) return []; const n = normal(d), o = l.filter((y) => Math.abs(V.ic(y.u, n)) < 0.02); for (const u of [d.u, d.v]) if (!o.some((y) => ayni(y.u, u))) o.push({ u, renk: EGRI }); return o;
}
/** u yönündeki bütün çizgilerin ekranda gittiği yer */
export const kacisi = (g: Goz, u: XYZ): XYZ => { const w = -V.ic(u, g.e); return [g.mx * w + g.F * V.ic(u, g.sag), g.my * w - g.F * V.ic(u, g.ust), w]; };
export const kacislar = (g: Goz, l: Yon[]): Kacis[] => l.map((y) => ({ ...y, s: kacisi(g, y.u) }));
/** Kaçış noktası; sonsuza yakınsa null */
export const noktasi = (s: XYZ, F = 1000): XY | null => (Math.abs(s[2]) * 40 < Math.hypot(s[0], s[1]) / F ? null : [s[0] / s[2], s[1] / s[2]]);
/** a noktasından kaçışa giden birim yön; a tam kaçışın üstündeyse null */
export function yonu(s: XYZ, a: XY): XY | null { const x = s[0] - a[0] * s[2], y = s[1] - a[1] * s[2], L = Math.hypot(x, y); return L < 14 * Math.abs(s[2]) || L < 1e-6 ? null : [x / L, y / L]; }
/** a'dan b'ye giden çizgi bir kaçışa esik dereceden yakınsa b oraya kayar */
export function oturt(l: Kacis[], a: XY, b: XY, esik = 6): { k: Kacis; b: XY; /** derece */ fark: number } | null {
  const x = b[0] - a[0], y = b[1] - a[1], L = Math.hypot(x, y); if (L < 4) return null; let en: { k: Kacis; b: XY; fark: number } | null = null;
  for (const k of l) { const u = yonu(k.s, a); if (!u) continue; const c = x * u[0] + y * u[1], f = (Math.atan2(Math.abs(x * u[1] - y * u[0]), Math.abs(c)) * 180) / Math.PI; if (f < (en?.fark ?? esik)) en = { k, b: [a[0] + u[0] * c, a[1] + u[1] * c], fark: f }; }
  /* çizgi kaçış noktasını geçmez */ if (en) { const n = noktasi(en.k.s); if (n && dist(a, n) < dist(a, en.b) && (n[0] - a[0]) * (en.b[0] - a[0]) + (n[1] - a[1]) * (en.b[1] - a[1]) > 0) en.b = n; } return en;
}
/** Elle çekilmiş düz çizgi mi: yay, kıvrım ve git-gel tarama değildir */
export function duzMu(p: XY[], az = 50): boolean {
  if (p.length < 2) return false; const a = p[0], b = p.at(-1)!, L = dist(a, b); if (L < az) return false; const u: XY = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], pay = Math.max(3.5, L * 0.032); let yol = 0, son = a;
  for (const q of p) { if (Math.abs((q[0] - a[0]) * u[1] - (q[1] - a[1]) * u[0]) > pay) return false; const h = dist(son, q); if (h > 4) { yol += h; son = q; } } return yol + dist(son, b) < L * 1.12;
}
/** Çizgiyi A'sından tutup B'sini B2'ye getirir: elin titremesi ve boyu bozulmaz */
export function cevir<T extends { x: number; y: number }>(p: T[], B2: XY): T[] {
  const a = p[0], b = p.at(-1)!, x = b.x - a.x, y = b.y - a.y, k = x * x + y * y; if (k < 1e-9) return p; const X = B2[0] - a.x, Y = B2[1] - a.y, c = (X * x + Y * y) / k, s = (Y * x - X * y) / k; return p.map((q) => ({ ...q, x: a.x + (q.x - a.x) * c - (q.y - a.y) * s, y: a.y + (q.x - a.x) * s + (q.y - a.y) * c }));
}
