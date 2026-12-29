/**
 * Çizginin 3B'de noktalarından düzenlenmesi.
 * Nokta kâğıtta çekilirse çizgi kâğıtta kalır. Kâğıttan dışarı çekilirse çizgi yüzeyden ayrılır, havada çizgi olur.
 */
import type { Area, El, Hat, Line, Stroke, XY, XYZ } from './types';
import { closestOnSeg, r1, unpackStroke } from './geom';
import { dugumCek, dugumEkle, dugumle, dugumluCizgi, dugumSil, type Dugumlu } from './donusum';
import { hatNok, hatYaz, sadeHat } from './hat';
import { uzaya, V, type Duzlem } from './hacim';

export type Noktali = Stroke | Line | Area | Hat;
export const noktalanir = (e: El): e is Noktali => e.k === 'stroke' || e.k === 'line' || e.k === 'area' || e.k === 'hat';
/** n: tutulabilen noktaların pts içindeki sıraları */
interface Uzayda { pts: XYZ[]; n: number[] }
export interface Acik { e: Noktali; d: Duzlem | null; /** kâğıttaki hâli */ s: Dugumlu | null; /** uzaydaki hâli: havada çizgi ya da kâğıttan ayrılan */ u: Uzayda | null; kapali: boolean; /** düz parçalardan oluşur: çekince yalnız köşe gider */ duz: boolean }

const uzak = (a: XYZ, b: XYZ) => V.boy(V.cik(a, b)), hepsi = (n: number) => Array.from({ length: n }, (_, i) => i), yumusak = (t: number) => t * t * (3 - 2 * t);
function dugumle3(l: XYZ[], tol: number, cok = 24): Uzayda {
  const boy = l.reduce((t, p, i) => (i ? t + uzak(p, l[i - 1]) : 0), 0), m = Math.max(tol / 2, boy / 160, 0.05), pts: XYZ[] = [l[0]]; for (let i = 1; i < l.length; i++) { const v = V.cik(l[i], l[i - 1]), k = Math.min(200, Math.max(1, Math.ceil(V.boy(v) / m))); for (let j = 1; j <= k; j++) pts.push(V.art(l[i - 1], v, j / k)); }
  const n = [0, pts.length - 1], sap = (a: number, b: number): [number, number] => { const w = V.cik(pts[b], pts[a]), L = V.boy(w); let en = 0, k = -1; for (let i = a + 1; i < b; i++) { const q = V.cik(pts[i], pts[a]), d = L < tol / 4 ? V.boy(q) : V.boy(V.dis(w, q)) / L; if (d > en) { en = d; k = i; } } return [en, k]; };
  while (n.length < cok) { let en = tol, k = -1, yer = 0; for (let i = 1; i < n.length; i++) { const [d, j] = sap(n[i - 1], n[i]); if (d > en) { en = d; k = j; yer = i; } } if (k < 0) break; n.splice(yer, 0, k); } return { pts, n };
}
/** tol: noktaların seçildiği sapma, cm */
export function noktaAc(e: Noktali, d: Duzlem | null, tol: number): Acik | null {
  if (e.k === 'hat') { let l = hatNok(e); if (l.length < 2) return null; const duz = !!e.duz || l.length === 2, kapali = l.length > 3 && uzak(l[0], l.at(-1)!) < 0.2; if (duz && kapali) l = l.slice(0, -1); return { e, d: null, s: null, u: duz ? { pts: l, n: hepsi(l.length) } : dugumle3(l, tol), kapali, duz }; }
  if (!d) return null; if (e.k === 'stroke') { const p = unpackStroke(e.p, e.u); return p.length > 1 ? { e, d, s: dugumle(p, tol), u: null, kapali: false, duz: false } : null; }
  return { e, d, s: { pts: e.p.map(([x, y]) => ({ x, y, p: 0.5 })), n: hepsi(e.p.length) }, u: null, kapali: e.k === 'area' || !!e.closed, duz: true };
}
const yerleri = (a: Acik): XYZ[] => (a.u ? a.u.pts : a.s!.pts.map((q) => uzaya(a.d!, [q.x, q.y])));
export const dugumler = (a: Acik): XYZ[] => (a.u ? a.u.n.map((i) => a.u!.pts[i]) : a.s!.n.map((i) => uzaya(a.d!, [a.s!.pts[i].x, a.s!.pts[i].y])));
/** Çizginin uzaydaki yolu; kapalıysa başına döner */
export const yolu = (a: Acik): XYZ[] => { const l = yerleri(a); return a.duz && a.kapali ? [...l, l[0]] : l; };
/** Düz parçaların ortası: çekince yeni köşe olur */
export const aralari = (a: Acik): { i: number; p: XYZ }[] => { if (!a.duz) return []; const l = yerleri(a), o: { i: number; p: XYZ }[] = []; for (let i = 0; i < l.length - (a.kapali ? 0 : 1); i++) { const b = l[(i + 1) % l.length]; if (uzak(l[i], b) > 2) o.push({ i: i + 1, p: V.art(l[i], V.cik(b, l[i]), 0.5) }); } return o; };
export const ortasi3 = (a: Acik): XYZ => { const l = dugumler(a); return l.reduce((t, p) => V.art(t, p, 1 / l.length), [0, 0, 0] as XYZ); };
/** Kütle, alan ve perde düzleminden ayrılmaz: yüzeyi o düzlem kurar */
export const ayrilir = (a: Acik) => a.e.k === 'hat' || (a.e.k !== 'area' && !a.e.h);

function cek3(s: Uzayda, i: number, v: XYZ): Uzayda {
  const k = s.n[i], pts = s.pts.slice(); pts[k] = V.art(pts[k], v); const yan = (uc: number, y: 1 | -1) => { if (uc === k) return; let L = 0; const yol: [number, number][] = []; for (let j = k + y; j !== uc; j += y) { L += uzak(s.pts[j - y], s.pts[j]); yol.push([j, L]); } L += uzak(s.pts[uc - y], s.pts[uc]); for (const [j, l] of yol) pts[j] = V.art(s.pts[j], v, yumusak(1 - l / (L || 1))); }; yan(s.n[i - 1] ?? k, -1); yan(s.n[i + 1] ?? k, 1); return { pts, n: s.n };
}
/** i. noktayı kâğıtta kadar öteler; i yoksa bütün çizgiyi */
export function cekKagitta(a: Acik, i: number | null, [x, y]: XY): Acik {
  if (!a.s) return a; const { s } = a; if (i === null) return { ...a, s: { n: s.n, pts: s.pts.map((q) => ({ ...q, x: q.x + x, y: q.y + y })) } }; const q = s.pts[s.n[i]]; return { ...a, s: dugumCek(s, i, [q.x + x, q.y + y]) };
}
/** Uzayda öteler. Kâğıttaki çizgi kâğıdından ayrılır. */
export function cekUzayda(a: Acik, i: number | null, v: XYZ): Acik {
  const u = a.u ?? { pts: yerleri(a), n: a.s!.n }; return { ...a, u: i === null ? { n: u.n, pts: u.pts.map((p) => V.art(p, v)) } : cek3(u, i, v) };
}
/** Düz parçaya köşe ekler */
export function araEkle(a: Acik, i: number): Acik {
  const l = yerleri(a), k = i - 1, m = (i % l.length); if (a.u) { const pts = a.u.pts.slice(); pts.splice(i, 0, V.art(l[k], V.cik(l[m], l[k]), 0.5)); return { ...a, u: { pts, n: hepsi(pts.length) } }; }
  const pts = a.s!.pts.slice(), p = pts[k], q = pts[m]; pts.splice(i, 0, { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, p: 0.5 }); return { ...a, s: { pts, n: hepsi(pts.length) } };
}
/** Serbest çizginin w'ye en yakın yerine nokta koyar */
export function noktaEkle(a: Acik, w: XYZ): { a: Acik; i: number } {
  const l = yerleri(a); let k = 0, en = Infinity; l.forEach((p, j) => { const d = uzak(p, w); if (d < en) { en = d; k = j; } }); if (a.s && !a.u) { const { s, i } = dugumEkle(a.s, [a.s.pts[k].x, a.s.pts[k].y]); return { a: { ...a, s }, i }; }
  const { pts, n } = a.u!, v = n.indexOf(k); if (v >= 0) return { a, i: v }; const i = n.findIndex((x) => x > k); return { a: { ...a, u: { pts, n: [...n.slice(0, i), k, ...n.slice(i)] } }, i };
}
/** Noktayı kaldırır; çizgi daha az noktayla duramıyorsa null */
export function noktaCikar(a: Acik, i: number): Acik | null {
  const n = (a.u ?? a.s!).n; if (a.duz) { if (n.length <= (a.kapali ? 3 : 2)) return null; const at = <T>(l: T[]) => l.filter((_, j) => j !== i); return a.u ? { ...a, u: { pts: at(a.u.pts), n: hepsi(n.length - 1) } } : { ...a, s: { pts: at(a.s!.pts), n: hepsi(n.length - 1) } }; }
  if (!a.u) { const s = dugumSil(a.s!, i); return s && { ...a, s }; } if (n.length < 3) return null; const { pts } = a.u; if (!i) return { ...a, u: { pts: pts.slice(n[1]), n: n.slice(1).map((x) => x - n[1]) } }; if (i === n.length - 1) return { ...a, u: { pts: pts.slice(0, n[i - 1] + 1), n: n.slice(0, -1) } };
  const p = n[i - 1], q = n[i + 1], A = pts[p], B = pts[q], L = uzak(A, B), teg = (x: XYZ, y: XYZ) => V.art([0, 0, 0], V.bir(V.cik(y, x)), L * 0.5), t0 = teg(pts[n[i - 2] ?? p], B), t1 = teg(A, pts[n[i + 2] ?? q]), orta: XYZ[] = []; for (let j = 1; j < q - p; j++) { const t = j / (q - p), t2 = t * t, t3 = t2 * t; orta.push(V.art(V.art(V.art(V.art([0, 0, 0], A, 2 * t3 - 3 * t2 + 1), t0, t3 - 2 * t2 + t), B, -2 * t3 + 3 * t2), t1, t3 - t2)); }
  return { ...a, u: { pts: [...pts.slice(0, p + 1), ...orta, ...pts.slice(q)], n: n.filter((_, j) => j !== i) } };
}
/** Kayda dönecek hâli. Kâğıttan ayrılan çizgi yeni bir havada çizgidir, eskisi silinir. */
export function noktaYaz(a: Acik): { yaz: ({ id: string; k: string } & Record<string, unknown>)[]; id: string } {
  const { e } = a; if (a.u) {
    const l0 = a.duz ? a.u.pts : sadeHat(a.u.pts, 0.1), l = a.duz && a.kapali ? [...l0, l0[0]] : l0; if (e.k === 'hat') { /* yerinden oynayan uç artık o yüzeye değmez */ const { bas, son, ...o } = e, eski = hatNok(e); return { yaz: [{ ...o, p: hatYaz(l), ...(bas && uzak(eski[0], l[0]) < 0.2 ? { bas } : {}), ...(son && uzak(eski.at(-1)!, l.at(-1)!) < 0.2 ? { son } : {}) }], id: e.id }; }
    /* kimlik aynı kalır: çizgi o sırada başka cihazda düzenlenirse son yazan kazanır, ikisi birden durmaz */ return { yaz: [{ id: e.id, k: 'hat', L: e.L, z: e.z, col: e.col, w: e.k === 'stroke' ? Math.round(e.w * 125) / 100 : (e as Line).w, p: hatYaz(l), ...(a.duz ? { duz: 1 } : {}) }], id: e.id };
  }
  return { yaz: [(e.k === 'stroke' ? dugumluCizgi(e, a.s!) : { ...e, p: a.s!.pts.map((q): XY => [r1(q.x), r1(q.y)]) }) as any], id: e.id };
}
/** Ekrandaki yolda s'ye en yakın yer */
export function yoldaki(a: Acik, ekran: (p: XYZ) => XY | null, s: XY): { u: number; w: XYZ } | null { const l = yolu(a), S = l.map(ekran); let en: { u: number; w: XYZ } | null = null; for (let i = 1; i < l.length; i++) { const p = S[i - 1], q = S[i]; if (!p || !q) continue; const { d, t } = closestOnSeg(s, p, q); if (!en || d < en.u) en = { u: d, w: V.art(l[i - 1], V.cik(l[i], l[i - 1]), t) }; } return en; }
