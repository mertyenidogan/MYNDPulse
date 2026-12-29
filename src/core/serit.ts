/**
 * Eğri yüzey ve perde.
 * Kavisli duvarın düz dilimleri tek kâğıda bağlanır: kâğıtta sağa gitmek eğri boyunca yürümektir, yukarısı gerçek yüksekliktir.
 * Perde, yüksekliği olan çizgidir: çizgi çizildiği yüzeyden dışarı çekilir, iki yüzüne de çizilir.
 */
import type { Area, El, Line, Stroke, XY, XYZ } from './types';
import { dist, simplify, unpackStroke } from './geom';
import { duzleme, normal, seritKur, uzaya, V, type Duzlem, type Yuz } from './hacim';

export type Cekilir = Area | Line | Stroke;
/** Yüzeyden dışarı çekilebilen çizim */
export const cekilir = (e: El): e is Cekilir => e.k === 'area' || e.k === 'line' || e.k === 'stroke';
/** Yüksekliği olan çizim: alansa kütle, çizgiyse perde */
export const govdeli = (e: El): boolean => cekilir(e) && !!e.h;
export const perdeMi = (e: El): e is Line | Stroke => (e.k === 'line' || e.k === 'stroke') && !!e.h;

/* ---- çizgiden taban ---- */
const EN_COK = 120;
/** Eşit aralıklı noktalar; iki uç yerinde */
export function esit(l: XY[], m: number): XY[] {
  const L = [0]; for (let i = 1; i < l.length; i++) L.push(L[i - 1] + dist(l[i - 1], l[i])); const T = L.at(-1)!, n = Math.max(1, Math.round(T / m)), o: XY[] = [l[0]]; let k = 1;
  for (let i = 1; i < n; i++) { const s = (T * i) / n; while (L[k] < s && k < L.length - 1) k++; const t = (s - L[k - 1]) / (L[k] - L[k - 1] || 1), a = l[k - 1], b = l[k]; o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } o.push(l.at(-1)!); return o;
}
/** Elin titremesini alır, köşeyi korur: köşeler arası ayrı ayrı yumuşar */
function yumusat(l: XY[]): XY[] {
  const T = l.reduce((t, p, i) => (i ? t + dist(p, l[i - 1]) : 0), 0), kaba = simplify(l, Math.min(4, Math.max(1, T * 0.012))), kose: XY[] = [];
  for (let i = 1; i < kaba.length - 1; i++) { const [a, b, c] = [kaba[i - 1], kaba[i], kaba[i + 1]], d = Math.abs(Math.atan2((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]))); if (d > 0.75 && dist(a, b) > 12 && dist(b, c) > 12) kose.push(b); }
  const o: XY[] = [l[0]]; let bas = 0; const bol = (son: number) => {
    if (son <= bas) return; const p = l.slice(bas, son + 1), b = p.reduce((t, q, i) => (i ? t + dist(q, p[i - 1]) : 0), 0); let q = esit(p, Math.min(12, Math.max(1.5, b / 90)));
    for (let k = 0; k < 6; k++) q = q.map((v, i) => (i && i < q.length - 1 ? ([(q[i - 1][0] + 2 * v[0] + q[i + 1][0]) / 4, (q[i - 1][1] + 2 * v[1] + q[i + 1][1]) / 4] as XY) : v)); o.push(...q.slice(1)); bas = son;
  };
  for (const k of kose) { const i = l.findIndex((p, j) => j > bas && p === k); if (i > 0) bol(i); } bol(l.length - 1); return o;
}
const yollar = new WeakMap<El, XY[]>();
/** Çekilen çizginin tabanı: serbest çizgi yumuşar, ucu ucuna gelen çizgi kapanır */
export function tabani(e: Cekilir): XY[] {
  const v = yollar.get(e); if (v) return v; let l: XY[]; if (e.k === 'stroke') {
    l = unpackStroke(e.p, e.u).map((q): XY => [q.x, q.y]).filter((p, i, a) => !i || dist(p, a[i - 1]) > 0.05); if (l.length > 2) { l = yumusat(l); let t = 0.25; const ham = l; do { l = simplify(ham, t); t *= 1.6; } while (l.length > EN_COK); } if (kapaliMi(e)) l = [...l.slice(0, -1), l[0]];
  } else { l = e.p.filter((p, i, a) => !i || dist(p, a[i - 1]) > 0.05); if ((e.k === 'area' || e.closed) && l.length > 2 && dist(l[0], l.at(-1)!) > 0.05) l = [...l, l[0]]; }
  yollar.set(e, l); return l;
}
/** Çizgi kendi başına dönüyor mu */
export function kapaliMi(e: Cekilir): boolean {
  if (e.k === 'area') return true; if (e.k === 'line') return !!e.closed || (e.p.length > 3 && dist(e.p[0], e.p.at(-1)!) < 0.5); const l = unpackStroke(e.p, e.u); if (l.length < 6) return false;
  let T = 0; for (let i = 1; i < l.length; i++) T += Math.hypot(l[i].x - l[i - 1].x, l[i].y - l[i - 1].y); return Math.hypot(l[0].x - l.at(-1)!.x, l[0].y - l.at(-1)!.y) < Math.min(25, Math.max(3, T * 0.06));
}
/** Kendini kesen halkada büyük parça kalır: ucu başlangıcını aşan çizgi temiz kapanır */
export function basit(p: XY[]): XY[] {
  const alan = (l: XY[]) => { let a = 0; for (let i = 0, j = l.length - 1; i < l.length; j = i++) a += l[j][0] * l[i][1] - l[i][0] * l[j][1]; return Math.abs(a); };
  for (let k = 0; k < 24; k++) {
    const n = p.length; let y: XY[] | null = null; for (let i = 0; i < n && !y; i++) for (let j = i + 2; j < n; j++) { if (!i && j === n - 1) continue; const a = p[i], b = p[i + 1], c = p[j], e = p[(j + 1) % n], x = (b[0] - a[0]) * (e[1] - c[1]) - (b[1] - a[1]) * (e[0] - c[0]); if (Math.abs(x) < 1e-9) continue; const s = ((c[0] - a[0]) * (e[1] - c[1]) - (c[1] - a[1]) * (e[0] - c[0])) / x, t = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / x; if (s <= 0 || s >= 1 || t <= 0 || t >= 1) continue; const q: XY = [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s], A = [q, ...p.slice(i + 1, j + 1)], B = [q, ...p.slice(j + 1), ...p.slice(0, i + 1)]; y = alan(A) > alan(B) ? A : B; break; } if (!y) break; p = y;
  } return p;
}
const cokgen = new WeakMap<El, XY[]>(), yuvar = (v: number) => Math.round(v * 10) / 10;
/** Kapalı çizginin çevrelediği biçim: kütlenin ve oyuğun tabanı */
export function poligonu(e: Cekilir): XY[] {
  if (e.k === 'area') return e.p; let v = cokgen.get(e); if (v) return v; const l = basit(tabani(e).slice(0, -1)), b = l.reduce((q, p) => [Math.min(q[0], p[0]), Math.min(q[1], p[1]), Math.max(q[2], p[0]), Math.max(q[3], p[1])], [1e9, 1e9, -1e9, -1e9]);
  v = l.length > 2 ? simplify([...l, l[0]], e.k === 'line' ? 0.05 : Math.min(0.8, Math.hypot(b[2] - b[0], b[3] - b[1]) * 0.004)).slice(0, -1).map((p): XY => [yuvar(p[0]), yuvar(p[1])]) : l; cokgen.set(e, v); return v;
}
/** Yolun orta yeri */
export function ortasi(l: XY[]): XY { let T = 0; for (let i = 1; i < l.length; i++) T += dist(l[i], l[i - 1]); let s = T / 2; for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i], L = dist(a, b); if (s <= L && L) return [a[0] + ((b[0] - a[0]) * s) / L, a[1] + ((b[1] - a[1]) * s) / L]; s -= L; } return l.at(-1)!; }
/** Perdenin kâğıdı: u çizgi boyunca, v çekildiği yönde */
export function perdeDuzlemi(e: Line | Stroke, d: Duzlem, h = e.h ?? 0): Duzlem | null { const p = tabani(e); if (p.length < 2 || d.ser) return null; const n = normal(d); return seritKur(p.map((q) => uzaya(d, q)), h < 0 ? V.art([0, 0, 0], n, -1) : n, true); }

/* ---- dilimlerden kâğıt ---- */
const DONUS = Math.cos(0.62);
/**
 * Yan yana duran, birbirine yumuşak dönen düşey dilimleri zincirler. En az üç dilim bir eğri sayılır.
 * Dönen yüzler modele yalnız adıyla girer: gövde yine düz dilimlerle çizilir, dilimin `ser` alanı kâğıdını söyler.
 */
export function zincirle(l: Yuz[], ad: (i: number) => string): Yuz[] {
  const D = l.flatMap((y) => { const n = normal(y.d); if (Math.abs(n[2]) > 0.002 || y.en !== undefined || y.ser || y.bos || y.gizli) return []; let a = Infinity, b = -Infinity, z0 = Infinity, z1 = -Infinity; for (const p of y.parca) for (const q of p) { a = Math.min(a, q[0]); b = Math.max(b, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); } return b - a > 0.3 && z1 - z0 > 20 ? [{ y, n, a, b, A: uzaya(y.d, [a, 0]), B: uzaya(y.d, [b, 0]), z0, z1 }] : []; }); if (D.length < 3) return [];
  const K = (p: XYZ) => [Math.round(p[0]), Math.round(p[1])], bas = new Map<string, number[]>(); D.forEach((d, i) => { const k = K(d.A).join(), v = bas.get(k); if (v) v.push(i); else bas.set(k, [i]); });
  const son = new Int32Array(D.length).fill(-1), once = new Int32Array(D.length).fill(-1); D.forEach((d, i) => { const [x, y] = K(d.B); let en = DONUS, j0 = -1; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const j of bas.get(`${x + a},${y + b}`) ?? []) { const q = D[j], c = V.ic(d.n, q.n); if (j === i || once[j] >= 0 || Math.hypot(q.A[0] - d.B[0], q.A[1] - d.B[1]) > 0.4 || Math.min(d.z1, q.z1) - Math.max(d.z0, q.z0) < 5 || c <= en) continue; en = c; j0 = j; } if (j0 >= 0) { son[i] = j0; once[j0] = i; } });
  const gor = new Uint8Array(D.length), zin: { i: number[]; boy: number; A: XYZ }[] = [], yuru = (b: number) => { const o: number[] = []; for (let i = b; i >= 0 && !gor[i]; i = son[i]) { gor[i] = 1; o.push(i); } if (o.length > 2) zin.push({ i: o, boy: o.reduce((t, i) => t + D[i].b - D[i].a, 0), A: D[b].A }); };
  // Önce ucu olanlar; kalan halkalar en soldaki dilimden başlar ki taşınınca da aynı yerden açılsın
  D.forEach((_, i) => { if (once[i] < 0) yuru(i); }); for (;;) { let b = -1; D.forEach((d, i) => { if (!gor[i] && (b < 0 || d.A[0] < D[b].A[0] - 0.05 || (Math.abs(d.A[0] - D[b].A[0]) <= 0.05 && d.A[1] < D[b].A[1]))) b = i; }); if (b < 0) break; yuru(b); }
  return zin.sort((a, b) => b.boy - a.boy || a.A[0] - b.A[0] || a.A[1] - b.A[1]).map((z, no): Yuz => {
    const q: XYZ[] = [D[z.i[0]].A, ...z.i.map((i) => D[i].B)], d = seritKur(q, [0, 0, 1]), key = ad(no), ilk = D[z.i[0]].y; return { key, ad: ilk.ad, s: ilk.s, d, parca: z.i.flatMap((i, k) => { const { y, a } = D[i], u = d.ser!.L[k]; y.ser = key; return y.parca.map((p) => p.map(([s, t]): XY => [s - a + u, t])); }), ...(ilk.renk ? { renk: ilk.renk } : {}) };
  });
}
/** Kâğıttaki yolu dilim yerlerinde böler: uzayda eğriyi izler */
export function bolumle(d: Duzlem, l: XY[]): XY[] { if (!d.ser) return l; const { L } = d.ser, o: XY[] = [l[0]]; for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i], u = b[0] - a[0]; if (Math.abs(u) > 1e-6) { const k = L.filter((s) => (s - a[0]) * (s - b[0]) < 0).map((s) => (s - a[0]) / u).sort((x, y) => x - y); for (const t of k) o.push([a[0] + u * t, a[1] + (b[1] - a[1]) * t]); } o.push(b); } return o; }
/** Kâğıttaki yolun uzaydaki yeri */
export const uzayYolu = (d: Duzlem, l: XY[], kapa = false): XYZ[] => bolumle(d, kapa && l.length ? [...l, l[0]] : l).map((p) => uzaya(d, p));
/** Uzaydaki çizgi parçasının iki ucu da bu yüzeyde mi */
export const ustunde = (d: Duzlem, a: XYZ, b: XYZ, tol = 0.6) => { const u = (p: XYZ) => V.boy(V.cik(p, uzaya(d, duzleme(d, p)))) < tol; return u(a) && u(b); };
