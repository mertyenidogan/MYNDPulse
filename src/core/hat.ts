/**
 * Havada çizgi: hiçbir yüzeye yapışmayan, uzayda duran eğri.
 * Ekranda çizilen çizginin derinliği yoktur; derinliği uçlarının değdiği yüzeyler verir, ikinci bir açıdan çizilince iki bakış birleşir.
 */
import type { El, Hat, XY, XYZ } from './types';
import { r1 } from './geom';
import { rid } from './merge';
import { V } from './hacim';

/** Göz ve bakılan yön (birim) */
export interface Isin { o: XYZ; y: XYZ }
export const hatMi = (e: El): e is Hat => e.k === 'hat';
export const hatNok = (e: Pick<Hat, 'p'>): XYZ[] => { const l: XYZ[] = []; for (let i = 0; i + 2 < e.p.length; i += 3) l.push([e.p[i], e.p[i + 1], e.p[i + 2]]); return l; };
/** Üstten görünüşü */
export const hatPlan = (e: Pick<Hat, 'p'>): XY[] => { const l: XY[] = []; for (let i = 0; i + 2 < e.p.length; i += 3) l.push([e.p[i], e.p[i + 1]]); return l; };
export const hatYaz = (l: XYZ[]): number[] => l.flatMap((p) => p.map(r1));
const uzak = (a: XYZ, b: XYZ) => V.boy(V.cik(a, b));
const ara = (a: XYZ, b: XYZ, t: number): XYZ => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const hatBoy = (l: XYZ[]) => l.reduce((s, p, i) => (i ? s + uzak(p, l[i - 1]) : 0), 0);
export const hatKot = (l: XYZ[]): [number, number] => [Math.min(...l.map((p) => p[2])), Math.max(...l.map((p) => p[2]))];
const parcaya = (p: XYZ, a: XYZ, b: XYZ) => { const u = V.cik(b, a), L = V.ic(u, u), t = L ? Math.min(1, Math.max(0, V.ic(V.cik(p, a), u) / L)) : 0; return uzak(p, V.art(a, u, t)); };

/** Eğriden en çok tol sapan sadeleştirme (Douglas–Peucker, uzayda) */
export function sadeHat(l: XYZ[], tol: number): XYZ[] {
  if (l.length < 3) return l; const tut = new Uint8Array(l.length), is: [number, number][] = [[0, l.length - 1]]; tut[0] = tut[l.length - 1] = 1;
  while (is.length) { const [a, b] = is.pop()!; let en = tol, k = -1; for (let i = a + 1; i < b; i++) { const d = parcaya(l[i], l[a], l[b]); if (d > en) { en = d; k = i; } } if (k > 0) { tut[k] = 1; is.push([a, k], [k, b]); } }
  return l.filter((_, i) => tut[i]);
}
/** Eşit aralıklı n nokta */
export function esitHat(l: XYZ[], n: number): XYZ[] {
  if (l.length < 2) return l; const s = [0]; for (let i = 1; i < l.length; i++) s.push(s[i - 1] + uzak(l[i], l[i - 1])); const L = s.at(-1)!; if (!L) return [l[0], l.at(-1)!]; const out: XYZ[] = []; let i = 1;
  for (let k = 0; k < n; k++) { const h = (L * k) / (n - 1); while (i < l.length - 1 && s[i] < h) i++; out.push(ara(l[i - 1], l[i], Math.min(1, Math.max(0, (h - s[i - 1]) / (s[i] - s[i - 1] || 1))))); } return out;
}
/** Aralarına nokta koyar: silgi arayı atlamasın */
const sikHat = (l: XYZ[], m: number): XYZ[] => l.flatMap((p, i) => { if (!i) return [p]; const a = l[i - 1], n = Math.min(400, Math.max(1, Math.ceil(uzak(a, p) / m))); return Array.from({ length: n }, (_, k) => ara(a, p, (k + 1) / n)); });

/**
 * İki ucundan geçen çizim düzlemi. Bakana yeterince dönükse düşey seçilir: gergi aşağı sarkar, korkuluk dik durur.
 * Üstten bakınca yatık düzlem seçilir: saçağın kenarı planda kıvrılır. b yoksa çizgi yalnız başladığı yere bağlıdır.
 */
export function havaDuzlemi(a: XYZ, b: XYZ | null, e: XYZ): XYZ | null {
  const yatay: XYZ = [e[0], e[1], 0], dik = V.boy(yatay) > 0.35 ? V.bir(yatay) : e; if (!b) return dik; const k = V.cik(b, a), L = V.boy(k); if (L < 1) return dik; const u = V.bir(k), h = Math.hypot(u[0], u[1]); if (h < 0.05) return dik;
  const nv: XYZ = [u[1] / h, -u[0] / h, 0], nf = V.dis(u, nv), fv = Math.abs(V.ic(nv, e)), ff = Math.abs(V.ic(nf, e)); if (Math.max(fv, ff) < 0.12) return null; return fv >= 0.34 || fv >= ff ? nv : nf;
}
/** Uçları yerine çeker; aradaki noktalar uçlara yakınlığı kadar uyar */
function uclaraCek(l: XYZ[], a: XYZ | null, b: XYZ | null): XYZ[] {
  const n = l.length - 1; if (n < 1) return l; const s = [0]; for (let i = 1; i <= n; i++) s.push(s[i - 1] + uzak(l[i], l[i - 1])); const L = s[n] || 1, da = a ? V.cik(a, l[0]) : ([0, 0, 0] as XYZ), db = b ? V.cik(b, l[n]) : ([0, 0, 0] as XYZ); return l.map((p, i) => V.art(V.art(p, da, 1 - s[i] / L), db, s[i] / L));
}
/**
 * Ekranda çizilen eğriyi uzaya oturtur. I: noktaların göz ışınları, a ve b uçların değdiği yerler (yoksa null).
 */
export function havaya(I: Isin[], a: XYZ | null, b: XYZ | null): XYZ[] | null {
  if (I.length < 2 || (!a && !b)) return null; const g = I[0].o, A = a ?? b!, m = a && b ? ara(a, b, 0.5) : A, tm = uzak(m, g), yol = I.reduce((s, q, i) => (i ? s + V.boy(V.cik(q.y, I[i - 1].y)) * tm : 0), 0); // Uçları birbirine yakın çizgi kapalı sayılır: aradaki kısacık doğru düzlem vermez
  const n = havaDuzlemi(A, a && b && uzak(a, b) > yol * 0.12 ? b : null, V.bir(V.cik(g, m))), ta = uzak(A, g), tb = a && b ? uzak(b, g) : ta, L = Math.max(a && b ? uzak(a, b) : ta * 0.6, yol * 0.7), en = Math.max(10, Math.min(ta, tb) - L * 0.6), cok = Math.max(ta, tb) + L * 0.6, N = I.length - 1; if (!isFinite(ta + tb)) return null;
  const l = I.map(({ o, y }, i) => { const c = n ? V.ic(n, y) : 0, d = Math.abs(c) > 0.02 ? V.ic(V.cik(A, o), n!) / c : -1; return V.art(o, y, d > 0 ? Math.min(cok, Math.max(en, d)) : ta + ((tb - ta) * i) / N); }); return uclaraCek(l, a, b);
}

/** İki ışının birbirine en yakın yeri: q ikincideki uzaklık, s işaretli aralık */
function yakinlik(p: Isin, q: Isin): { t: number; u: number; s: number } | null {
  const c = V.dis(p.y, q.y), C = V.ic(c, c); if (C < 1e-5) return null; const w = V.cik(q.o, p.o); return { t: V.ic(V.dis(w, q.y), c) / C, u: V.ic(V.dis(w, p.y), c) / C, s: V.ic(w, c) / Math.sqrt(C) };
}
/** İki bakış arasında en az bu kadar açı olmalı, derece: daha azında derinlik okunmaz */
export const ACI_AZ = 9;
export function bakisArasi(l: XYZ[], g1: XYZ, g2: XYZ) { const b = l.reduce((s, p) => V.art(s, p, 1 / l.length), [0, 0, 0] as XYZ); return (Math.acos(Math.min(1, Math.max(-1, V.ic(V.bir(V.cik(g1, b)), V.bir(V.cik(g2, b)))))) * 180) / Math.PI; }
/**
 * Aynı eğrinin iki açıdan çizimini birleştirir. l eğrinin bugünkü hâli ve çizildiği göz g; I yeni bakıştan çizilen ışınlar.
 * Yeni bakıştan görünüş tam çizildiği gibi olur, derinlik ilk çizimden gelir. Çizginin yönü önemsizdir.
 */
export function ikiAci(l: XYZ[], g: XYZ, I: Isin[]): XYZ[] | null {
  if (l.length < 2 || I.length < 2) return null; const N = 128, M = Math.min(110, Math.max(40, I.length)), P = esitHat(l, N), R = P.map((p): Isin => ({ o: g, y: V.bir(V.cik(p, g)) })), go = I[0].o;
  // Yeni çizgi açı olarak eşit aralıklanır
  const yol = esitHat(I.map((q) => q.y), M), Q = (ters: boolean): Isin[] => (ters ? [...yol].reverse() : yol).map((y) => ({ o: go, y: V.bir(y) })), der = P.map((p) => uzak(p, go)), enAz = Math.min(...der) * 0.4, enCok = Math.max(...der) * 1.8;
  const esle = (q: Isin[]): { m: number; k: number[] } => {
    const B = 1e9, F = 900, C = q.map((y, j) => R.map((r, i) => { const k = yakinlik(r, y); if (!k || k.t <= 0 || k.u < enAz || k.u > enCok) return 1e6; const a = (Math.abs(k.s) / k.u) * F, d = (i / (N - 1) - j / (M - 1)) * 20; return a * a + d * d; })), D: Float64Array[] = [], G: Int16Array[] = [], ad = N / M;
    for (let j = 0; j < M; j++) { const x = new Float64Array(N).fill(B), y = new Int16Array(N); for (let i = 0; i < N; i++) { if (!j) { x[i] = C[0][i] + (i * i) / 4; continue; } for (let p = i; p >= Math.max(0, i - 14); p--) { const v = D[j - 1][p] + (i - p - ad) ** 2 * 0.6; if (v < x[i]) { x[i] = v; y[i] = p; } } x[i] += C[j][i]; } D.push(x); G.push(y); }
    let en = 0, m = Infinity; for (let i = 0; i < N; i++) { const v = D[M - 1][i] + (N - 1 - i) ** 2 / 4; if (v < m) { m = v; en = i; } } const k = new Array<number>(M); for (let j = M - 1; j >= 0; j--) { k[j] = en; en = G[j][en]; } return { m, k };
  };
  const d = esle(Q(false)), t = esle(Q(true)), ters = t.m < d.m, { k } = ters ? t : d, q = Q(ters);
  // Işın, iki komşu ışının arasından geçiyorsa yer arada bulunur
  let u = q.map((y, j) => { const i = k[j], a = yakinlik(R[i], y); if (!a || a.t <= 0) return NaN; for (const n of [i + 1, i - 1]) { const b = R[n] && yakinlik(R[n], y); if (b && a.s * b.s < 0) { const f = a.s / (a.s - b.s); return a.u + (b.u - a.u) * f; } } return a.u; }).map((v) => (v > enAz && v < enCok ? v : NaN)); if (u.filter((v) => !isNaN(v)).length < M * 0.4) return null;
  // Okunamayan yer komşularından; ardından derinlik yumuşatılır, görünüş değişmez
  for (let i = 0; i < M; i++) if (isNaN(u[i])) { let a = i, b = i; while (a >= 0 && isNaN(u[a])) a--; while (b < M && isNaN(u[b])) b++; u[i] = a < 0 ? u[b] : b >= M ? u[a] : u[a] + ((u[b] - u[a]) * (i - a)) / (b - a); }
  const yakin = (p: XYZ, y: Isin) => V.ic(V.bir(V.cik(p, go)), y.y) > 0.9994, a = yakin(P[0], q[0]), b = yakin(P[N - 1], q[M - 1]); if (a) u[0] = der[0]; if (b) u[M - 1] = der[N - 1];
  for (let s = 0; s < 6; s++) u = u.map((v, i) => (i && i < M - 1 ? (u[i - 1] + 2 * v + u[i + 1]) / 4 : v));
  u = otur(u, k, q, R, a ? der[0] : null, b ? der[N - 1] : null, enAz, enCok); return uclaraCek(q.map((y, i) => V.art(go, y.y, u[i])), a ? P[0] : null, b ? P[N - 1] : null);
}

/**
 * Derinliği iki bakışa birden oturtur. Çizginin yönü kameranın dönüşüne paralel kaldığı yerde iki ışın her derinlikte kesişir; orada yeri en düzgün kıvrım verir.
 * Her adımda nokta, ilk bakıştaki çizginin o yöresinden geçen göz düzlemine çekilir; komşu üç nokta doğruya yakın tutulur. Çözülen, beş köşegenli doğrusal denklemdir.
 */
function otur(u0: number[], k0: number[], q: Isin[], R: Isin[], ua: number | null, ub: number | null, enAz: number, enCok: number): number[] {
  const M = q.length, N = R.length, g = R[0].o, go = q[0].o, c = V.cik(go, g), lam = 1.5 * (M / 64) ** 4, k = [...k0]; let u = [...u0]; const teg = R.map((_, i) => V.bir(V.cik(R[Math.min(N - 1, i + 2)].y, R[Math.max(0, i - 2)].y)));
  for (let it = 0; it < 40; it++) {
    const A = Array.from({ length: M }, () => [0, 0, 0]), b = new Array<number>(M).fill(0), ekle = (j: number, n: XYZ, w: number) => { const d = V.ic(n, q[j].y); A[j][0] += w * d * d; b[j] -= w * d * V.ic(n, c); };
    for (let j = 1; j < M - 1; j++) { const w = [1, -2, 1]; for (let a = 0; a < 3; a++) for (let e = a; e < 3; e++) A[j - 1 + a][e - a] += lam * w[a] * w[e] * V.ic(q[j - 1 + a].y, q[j - 1 + e].y); }
    for (let j = 0; j < M; j++) {
      const X = V.bir(V.cik(V.art(go, q[j].y, u[j]), g)); let en = -2, m = k[j]; for (let i = Math.max(0, k[j] - 16); i <= Math.min(N - 1, k[j] + 16); i++) { const v = V.ic(X, R[i].y); if (v > en) { en = v; m = i; } } k[j] = m;
      ekle(j, V.bir(V.dis(R[m].y, teg[m])), 1); const d = V.ic(V.cik(X, R[m].y), teg[m]); if ((!m && d < 0) || (m === N - 1 && d > 0)) ekle(j, V.bir(V.art(teg[m], R[m].y, -V.ic(teg[m], R[m].y))), 1);
    }
    if (ua !== null) { A[0][0] += 1e4; b[0] += 1e4 * ua; } if (ub !== null) { A[M - 1][0] += 1e4; b[M - 1] += 1e4 * ub; }
    for (let j = 0; j < M; j++) { const p = A[j][0] || 1e-9; for (let e = 1; e < 3 && j + e < M; e++) { const f = A[j][e] / p; for (let h = e; h < 3 && j + h < M; h++) A[j + e][h - e] -= f * A[j][h]; b[j + e] -= f * b[j]; } }
    const y = new Array<number>(M); for (let j = M - 1; j >= 0; j--) y[j] = (b[j] - (j + 1 < M ? A[j][1] * y[j + 1] : 0) - (j + 2 < M ? A[j][2] * y[j + 2] : 0)) / (A[j][0] || 1e-9);
    if (y.some((v) => !isFinite(v))) return u; const fark = Math.max(...y.map((v, j) => Math.abs(v - u[j]))); u = y.map((v) => Math.min(enCok, Math.max(enAz, v))); if (fark < 0.05) break;
  }
  return u;
}

/** Silginin değdiği yeri çıkarır; kalan parçalar ayrı çizgi olur. Hiç değmediyse null. */
export function hatBol(e: Hat, m: number, degdi: (p: XYZ) => boolean): Hat[] | null {
  const parca: XYZ[][] = []; let p: XYZ[] = [], hit = false; for (const q of sikHat(hatNok(e), m)) { if (degdi(q)) { hit = true; if (p.length > 1) parca.push(p); p = []; } else p.push(q); } if (p.length > 1) parca.push(p); if (!hit) return null;
  return parca.filter((l) => hatBoy(l) > 2).map((l) => { const { bas, son, ...o } = e, ilk = uzak(l[0], hatNok(e)[0]) < 0.2, sonu = uzak(l.at(-1)!, hatNok(e).at(-1)!) < 0.2; return { ...o, id: rid(), p: hatYaz(sadeHat(l, 0.05)), ...(ilk && bas ? { bas } : {}), ...(sonu && son ? { son } : {}) }; });
}
