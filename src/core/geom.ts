import type { Box, XY } from './types';

export const dist = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const r1 = (n: number) => Math.round(n * 10) / 10;
export const rad = (d: number) => (d * Math.PI) / 180;
export const deg = (r: number) => (r * 180) / Math.PI;
export const normDeg = (d: number) => { const v = ((d % 360) + 360) % 360; return Math.abs(v - 360) < 1e-6 ? 0 : v; };

export function rot(p: XY, d: number, o: XY = [0, 0]): XY {
  const c = Math.cos(rad(d)), s = Math.sin(rad(d)), x = p[0] - o[0], y = p[1] - o[1];
  return [o[0] + x * c - y * s, o[1] + x * s + y * c];
}

export function area(p: XY[]): number {
  let a = 0;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1];
  return Math.abs(a) / 2;
}
export function centroid(p: XY[]): XY {
  let a = 0, x = 0, y = 0;
  const o = p[0];
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const ax = p[j][0] - o[0], ay = p[j][1] - o[1], bx = p[i][0] - o[0], by = p[i][1] - o[1];
    const f = ax * by - bx * ay;
    a += f; x += (ax + bx) * f; y += (ay + by) * f;
  }
  if (Math.abs(a) < 1e-6) { const b = boxOf(p); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; }
  return [o[0] + x / (3 * a), o[1] + y / (3 * a)];
}
export function pathLen(p: XY[], closed = false): number {
  let l = 0;
  for (let i = 1; i < p.length; i++) l += dist(p[i - 1], p[i]);
  if (closed && p.length > 2) l += dist(p[p.length - 1], p[0]);
  return l;
}

export function boxOf(p: XY[]): Box {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (const q of p) { if (q[0] < a) a = q[0]; if (q[1] < b) b = q[1]; if (q[0] > c) c = q[0]; if (q[1] > d) d = q[1]; }
  return [a, b, c, d];
}
export const NOBOX: Box = [Infinity, Infinity, -Infinity, -Infinity];
export const boxOk = (b: Box) => b[0] <= b[2] && b[1] <= b[3] && b.every(Number.isFinite);
export const boxUnion = (a: Box, b: Box): Box => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
export const boxHit = (a: Box, b: Box) => a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];
export const boxGrow = (a: Box, g: number): Box => [a[0] - g, a[1] - g, a[2] + g, a[3] + g];

export function closestOnSeg(p: XY, a: XY, b: XY): { q: XY; t: number; d: number } {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
  const t = L < 1e-9 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L));
  const q: XY = [a[0] + t * dx, a[1] + t * dy];
  return { q, t, d: dist(p, q) };
}
export function pathDist(p: XY, pts: XY[], closed = false): number {
  if (pts.length === 1) return dist(p, pts[0]);
  let d = Infinity;
  for (let i = 1; i < pts.length; i++) d = Math.min(d, closestOnSeg(p, pts[i - 1], pts[i]).d);
  if (closed && pts.length > 2) d = Math.min(d, closestOnSeg(p, pts[pts.length - 1], pts[0]).d);
  return d;
}
export function inPoly(p: XY, poly: XY[]): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
/** Dışbükey iki çokgen birbirine en az kaç cm girmiş; ayrıksa 0 */
export function girme(a: XY[], b: XY[]): number {
  let en = Infinity;
  for (const p of [a, b]) for (let i = 0; i < p.length; i++) {
    const q = p[(i + 1) % p.length], dx = q[0] - p[i][0], dy = q[1] - p[i][1], l = Math.hypot(dx, dy); if (l < 1e-9) continue;
    const m = (s: XY[]) => { let u = Infinity, v = -Infinity; for (const [x, y] of s) { const t = (-dy * x + dx * y) / l; if (t < u) u = t; if (t > v) v = t; } return [u, v]; }, [a0, a1] = m(a), [b0, b1] = m(b), o = Math.min(a1, b1) - Math.max(a0, b0);
    if (o <= 0) return 0; if (o < en) en = o;
  }
  return en === Infinity ? 0 : en;
}
export function segHit(a: XY, b: XY, c: XY, d: XY): boolean {
  const o = (p: XY, q: XY, r: XY) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  return o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b);
}

/** Ramer-Douglas-Peucker */
export function simplify(pts: XY[], tol: number): XY[] {
  if (pts.length < 3) return pts.slice();
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const st: [number, number][] = [[0, pts.length - 1]];
  while (st.length) {
    const [a, b] = st.pop()!;
    let k = -1, m = tol;
    for (let i = a + 1; i < b; i++) { const d = closestOnSeg(pts[i], pts[a], pts[b]).d; if (d > m) { m = d; k = i; } }
    if (k > 0) { keep[k] = 1; st.push([a, k], [k, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

/** Çizgi zincirini kalınlığa göre iki yana açar (duvar yüzleri). Köşeler gönye birleşir. */
export function offsetPath(p: XY[], h: number, closed = false): XY[] {
  const n = p.length, out: XY[] = [];
  const nrm = (a: XY, b: XY): XY => { const l = dist(a, b) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
  for (let i = 0; i < n; i++) {
    const pr = i > 0 ? p[i - 1] : closed ? p[n - 1] : null, nx = i < n - 1 ? p[i + 1] : closed ? p[0] : null;
    const n1 = pr ? nrm(pr, p[i]) : nrm(p[i], nx!), n2 = nx ? nrm(p[i], nx) : n1;
    let mx = n1[0] + n2[0], my = n1[1] + n2[1];
    const l = Math.hypot(mx, my);
    if (l < 1e-6) { mx = n1[0]; my = n1[1]; } else { mx /= l; my /= l; }
    const c = Math.max(0.35, mx * n1[0] + my * n1[1]);
    out.push([p[i][0] + (mx * h) / c, p[i][1] + (my * h) / c]);
  }
  return out;
}

/** Yakın eksene (0/45/90) oturtur */
export function ortho(a: XY, b: XY, tolDeg = 180, step = 45): XY {
  const L = dist(a, b); if (L < 1e-6) return b;
  const an = deg(Math.atan2(b[1] - a[1], b[0] - a[0])), k = Math.round(an / step) * step;
  if (Math.abs(an - k) > tolDeg) return b;
  const proj = L * Math.cos(rad(an - k));
  return [a[0] + proj * Math.cos(rad(k)), a[1] + proj * Math.sin(rad(k))];
}
export const snapGrid = (p: XY, g: number): XY => (g > 0 ? [Math.round(p[0] / g) * g, Math.round(p[1] / g) * g] : p);

/* ---- Kalem noktalarının sıkıştırılması ---- */
export interface PP { x: number; y: number; p: number; /** yatıklık: 0 dik, 1 yan yatmış */ e?: number }
/** birim: 1 cm kaç adım (kayıttaki u; yoksa 10) */
export function packStroke(pts: PP[], birim = 10): number[] {
  const out: number[] = []; let px = 0, py = 0;
  for (const q of pts) {
    const x = Math.round(q.x * birim), y = Math.round(q.y * birim);
    out.push(x - px, y - py, Math.round(Math.max(0, Math.min(1, q.p)) * 100) + 101 * Math.round((q.e ?? 0) * 9)); px = x; py = y;
  }
  return out;
}
export function unpackStroke(p: number[], birim = 10): PP[] {
  const out: PP[] = []; let x = 0, y = 0;
  for (let i = 0; i + 2 < p.length; i += 3) { x += p[i]; y += p[i + 1]; const v = p[i + 2], e = Math.floor(v / 101); out.push(e ? { x: x / birim, y: y / birim, p: (v % 101) / 100, e: e / 9 } : { x: x / birim, y: y / birim, p: v / 100 }); }
  return out;
}
/** Göze görünmeyen ara noktaları atar; basıncı korur */
export function thinStroke(pts: PP[], tol: number): PP[] {
  if (pts.length < 3) return pts;
  const keep = new Set(simplify(pts.map((q) => [q.x, q.y] as XY), tol).map((q) => q[0] + ',' + q[1]));
  let last = 0;
  return pts.filter((q, i) => {
    const k = i === 0 || i === pts.length - 1 || keep.has(q.x + ',' + q.y) || Math.abs(q.p - pts[last].p) > 0.12 || Math.abs((q.e ?? 0) - (pts[last].e ?? 0)) > 0.2;
    if (k) last = i;
    return k;
  });
}

export const m2 = (cm2: number) => (cm2 / 1e4).toFixed(2).replace('.', ',') + ' m²';
export const mt = (cm: number) => (cm / 100).toFixed(2).replace('.', ',') + ' m';
