/** Altlıktan çizime yardımcı bilgi: yapışma noktaları, duvar yüzleri, sınırlar. */
import type { BaseModel, Box, El, XY } from './types';
import { hatPlan } from './hat';
import { boxOf, boxUnion, dist, NOBOX, offsetPath, rot } from './geom';

export interface Seg { a: XY; b: XY; /** duvarın dışına bakan birim normal */ n?: XY }

const nrm = (a: XY, b: XY): XY => { const l = dist(a, b) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };

/** Duvar yüzleri: tefriş sırtını buraya yaslar. */
export function wallFaces(m: BaseModel | null, els: El[]): Seg[] {
  const out: Seg[] = [];
  const ekle = (a: XY, b: XY, t: number) => {
    const n = nrm(a, b), h = t / 2;
    out.push({ a: [a[0] + n[0] * h, a[1] + n[1] * h], b: [b[0] + n[0] * h, b[1] + n[1] * h], n });
    out.push({ a: [a[0] - n[0] * h, a[1] - n[1] * h], b: [b[0] - n[0] * h, b[1] - n[1] * h], n: [-n[0], -n[1]] });
  };
  for (const w of m?.walls ?? []) ekle(w.a, w.b, w.t);
  for (const e of els) if (e.k === 'wall') {
    for (let i = 1; i < e.p.length; i++) ekle(e.p[i - 1], e.p[i], e.t);
    if (e.closed && e.p.length > 2) ekle(e.p[e.p.length - 1], e.p[0], e.t);
  }
  return out;
}

export function wallAxes(m: BaseModel | null, els: El[]): { a: XY; b: XY; t: number }[] {
  const out = (m?.walls ?? []).map((w) => ({ a: w.a, b: w.b, t: w.t }));
  for (const e of els) if (e.k === 'wall') {
    for (let i = 1; i < e.p.length; i++) out.push({ a: e.p[i - 1], b: e.p[i], t: e.t });
    if (e.closed && e.p.length > 2) out.push({ a: e.p[e.p.length - 1], b: e.p[0], t: e.t });
  }
  return out;
}

const GEN = 400; // cm: ızgara hücresi
/** Uç ve köşe noktaları için basit ızgara dizini; büyük DXF altlıkta da hızlı. */
export class SnapIndex {
  private g = new Map<string, XY[]>();
  size = 0;
  add(p: XY) { const k = Math.floor(p[0] / GEN) + ',' + Math.floor(p[1] / GEN); const l = this.g.get(k); if (l) l.push(p); else this.g.set(k, [p]); this.size++; }
  near(p: XY, r: number): XY | null {
    let best: XY | null = null, bd = r;
    const x0 = Math.floor((p[0] - r) / GEN), x1 = Math.floor((p[0] + r) / GEN), y0 = Math.floor((p[1] - r) / GEN), y1 = Math.floor((p[1] + r) / GEN);
    if ((x1 - x0) * (y1 - y0) > 400) return null;
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (const q of this.g.get(x + ',' + y) ?? []) { const d = dist(p, q); if (d < bd) { bd = d; best = q; } }
    return best;
  }
}
export function snapPoints(m: BaseModel | null, els: El[]): SnapIndex {
  const s = new SnapIndex();
  for (const f of wallFaces(m, els)) { s.add(f.a); s.add(f.b); }
  for (const w of wallAxes(m, els)) { s.add(w.a); s.add(w.b); }
  if (m) {
    for (const c of m.columns) c.outline.forEach((p) => s.add(p));
    for (const r of m.rooms) r.outline.forEach((p) => s.add(p));
    for (const r of m.stairs) r.outline.forEach((p) => s.add(p));
    for (const o of m.openings) for (const x of [-1, 1]) for (const y of [-1, 1]) { const q = rot([(x * o.width) / 2, (y * o.depth) / 2], o.angle); s.add([o.at[0] + q[0], o.at[1] + q[1]]); }
    for (const l of m.lines) for (let i = 0; i + 1 < l.p.length; i += 2) s.add([l.p[i], l.p[i + 1]]);
  }
  for (const e of els) {
    if (e.k === 'line' || e.k === 'area') e.p.forEach((p) => s.add(p)); else if (e.k === 'hat') { const l = hatPlan(e); if (l.length > 1) { s.add(l[0]); s.add(l.at(-1)!); } }
    else if (e.k === 'dim') { s.add(e.a); s.add(e.b); }
    else if (e.k === 'furn') for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const q = rot([(x * e.w) / 2, (y * e.d) / 2], e.r); s.add([e.at[0] + q[0], e.at[1] + q[1]]); }
  }
  return s;
}

export function baseBox(m: BaseModel): Box {
  let b: Box = NOBOX;
  const add = (p: XY[]) => { if (p.length) b = boxUnion(b, boxOf(p)); };
  for (const w of m.walls) add(w.outline ?? [...offsetPath([w.a, w.b], w.t / 2), ...offsetPath([w.a, w.b], -w.t / 2)]);
  for (const c of [...m.columns, ...m.rooms, ...m.stairs]) add(c.outline);
  for (const l of m.lines) { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (let i = 0; i + 1 < l.p.length; i += 2) { x0 = Math.min(x0, l.p[i]); x1 = Math.max(x1, l.p[i]); y0 = Math.min(y0, l.p[i + 1]); y1 = Math.max(y1, l.p[i + 1]); } b = boxUnion(b, [x0, y0, x1, y1]); }
  for (const i of m.images) b = boxUnion(b, [i.x, i.y, i.x + i.w, i.y + i.h]);
  for (const f of m.furniture) b = boxUnion(b, [f.at[0], f.at[1], f.at[0], f.at[1]]);
  return b;
}

/** Duvara yaslanan tefriş: en yakın duvar yüzüne sırtını döner. Yakında duvar yoksa null. */
export function snapToWall(at: XY, d: number, faces: Seg[], reach: number): { at: XY; r: number; /** yüzün bir ucu */ uc: XY } | null {
  let best: { at: XY; r: number; uc: XY; e: number } | null = null;
  for (const f of faces) {
    if (!f.n) continue;
    const ux = f.b[0] - f.a[0], uy = f.b[1] - f.a[1], l = Math.hypot(ux, uy);
    if (l < 15) continue;
    const t = ((at[0] - f.a[0]) * ux + (at[1] - f.a[1]) * uy) / (l * l);
    if (t < -0.02 || t > 1.02) continue;
    const h = (at[0] - f.a[0]) * f.n[0] + (at[1] - f.a[1]) * f.n[1]; // yüzden uzaklık, odaya doğru +
    if (h < -d * 0.4) continue;
    const e = Math.abs(h - d / 2);
    if (e > reach || (best && e >= best.e)) continue;
    // sırt (+Y) duvara, yani -n yönüne bakacak
    const r = (Math.atan2(-f.n[1], -f.n[0]) * 180) / Math.PI - 90;
    best = { at: [at[0] + f.n[0] * (d / 2 - h), at[1] + f.n[1] * (d / 2 - h)], r: ((r % 360) + 360) % 360, uc: f.a, e };
  }
  return best && { at: best.at, r: best.r, uc: best.uc };
}
/** Kapı ve pencere: duvar eksenine oturur, derinliği duvar kalınlığı olur. */
export function snapIntoWall(at: XY, r0: number, axes: { a: XY; b: XY; t: number }[], reach: number): { at: XY; r: number; d: number } | null {
  let best: { at: XY; r: number; d: number; e: number } | null = null;
  for (const w of axes) {
    const ux = w.b[0] - w.a[0], uy = w.b[1] - w.a[1], l = Math.hypot(ux, uy); if (l < 15) continue;
    const t = ((at[0] - w.a[0]) * ux + (at[1] - w.a[1]) * uy) / (l * l); if (t < 0 || t > 1) continue;
    const q: XY = [w.a[0] + ux * t, w.a[1] + uy * t], e = dist(at, q);
    if (e > reach || (best && e >= best.e)) continue;
    let r = (Math.atan2(uy, ux) * 180) / Math.PI; r = ((r % 360) + 360) % 360;
    const fark = Math.abs((((r - r0) % 360) + 540) % 360 - 180); if (fark > 90) r = (r + 180) % 360;
    best = { at: q, r, d: w.t, e };
  }
  return best && { at: best.at, r: best.r, d: best.d };
}
