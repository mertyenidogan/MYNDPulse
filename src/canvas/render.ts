/** Plan çizimi. Ekran, PNG ve PDF aynı işlevleri kullanır. */
import { merdivenBilgi, merdivenPlan } from '../core/merdiven';
import type { BaseModel, Box, BSection, Dim, El, Furn, Img, Stroke, Wall, XY } from '../core/types';
import { area, boxGrow, boxHit, boxOf, boxUnion, centroid, dist, inPoly, m2, NOBOX, normDeg, offsetPath, rad, rot, unpackStroke, type PP } from '../core/geom';
import { item, sembol, type Prim } from '../core/tefris';
import { hatKot, hatNok, hatPlan } from '../core/hat';
import { boxOk } from '../core/geom';
import { cizgiBas, cizgiYolu, tasma, uc, type CizgiYolu } from './murekkep';

export type Kagit = 'beyaz' | 'eskiz' | 'siyah';
export const KAGIT: Record<Kagit, { bg: string; ink: string; soft: string; faint: string; grid: string; grid2: string; nokta: string; nokta2: string; fill: string; wall: string; koyu: boolean }> = {
  beyaz: { bg: '#FFFFFF', ink: '#1E1E1E', soft: '#6B6B68', faint: '#A9A9A4', grid: '#EEF1F5', grid2: '#DCE2EA', nokta: '#CBD2DC', nokta2: '#8A94A3', fill: '#FFFFFF', wall: '#2A2A2A', koyu: false },
  eskiz: { bg: '#F6EFD9', ink: '#22201B', soft: '#6F6959', faint: '#ACA48E', grid: '#EEE6CD', grid2: '#E2D8BB', nokta: '#D6CAA6', nokta2: '#A0936B', fill: '#FBF6E6', wall: '#2F2C25', koyu: false },
  siyah: { bg: '#14171B', ink: '#F1F4F8', soft: '#A2ABB8', faint: '#66707E', grid: '#1D2127', grid2: '#2A303A', nokta: '#363D49', nokta2: '#6B7686', fill: '#1B1F25', wall: '#DFE4EB', koyu: true },
};
export type Theme = (typeof KAGIT)[Kagit];

const lum = (h: string) => { const n = parseInt(h.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
/** Kâğıtla karışan renk çevrilir: siyah kalem siyah kâğıtta beyaz görünür */
export const murekkep = (c: string, t: Theme) => { if (!/^#[0-9a-f]{6}$/i.test(c)) return t.ink; const l = lum(c); return t.koyu && l < 0.22 ? t.ink : !t.koyu && l > 0.93 ? t.ink : c; };

/* ---- yol önbelleği: kayıt nesnesi değişmez olduğu için anahtar kendisi ---- */
interface Cache { path?: Path2D; cizgi?: CizgiYolu; path2?: Path2D; box: Box; pts?: PP[] }
const cache = new WeakMap<object, Cache>();

function primTo(p: Path2D, q: Prim) {
  switch (q[0]) {
    case 'r': { const [, x0, y0, x1, y1, r] = q; if (r) p.roundRect(x0, y0, x1 - x0, y1 - y0, Math.max(0, Math.min(r, (x1 - x0) / 2, (y1 - y0) / 2))); else p.rect(x0, y0, x1 - x0, y1 - y0); break; }
    case 'l': p.moveTo(q[1], q[2]); p.lineTo(q[3], q[4]); break;
    case 'c': p.moveTo(q[1] + q[3], q[2]); p.arc(q[1], q[2], Math.max(0, q[3]), 0, 2 * Math.PI); break;
    case 'e': p.moveTo(q[1] + q[3], q[2]); p.ellipse(q[1], q[2], Math.max(0, q[3]), Math.max(0, q[4]), 0, 0, 2 * Math.PI); break;
    case 'a': p.moveTo(q[1] + q[3] * Math.cos(rad(q[4])), q[2] + q[3] * Math.sin(rad(q[4]))); p.arc(q[1], q[2], Math.max(0, q[3]), rad(q[4]), rad(q[5])); break;
    case 'p': { const a = q[1]; for (let i = 0; i + 1 < a.length; i += 2) if (i) p.lineTo(a[i], a[i + 1]); else p.moveTo(a[0], a[1]); if (q[2] !== 0) p.closePath(); break; }
  }
}
type SymYol = [dis: Path2D[], ic: Path2D, acik: boolean, dolu: boolean];
const symCache = new Map<string, SymYol>();
export function symPaths(e: Pick<Furn, 'f' | 'w' | 'd' | 'mer'>): SymYol {
  const k = e.f + '|' + e.w + '|' + e.d + (e.mer ? JSON.stringify(e.mer) : ''); let c = symCache.get(k);
  if (!c) {
    const s = sembol(e), i = new Path2D(); (s.i ?? []).forEach((q) => primTo(i, q));
    if (s.dolu) { const p = new Path2D(); s.o.forEach((q) => primTo(p, q)); c = [[p], i, false, true]; } else c = [s.o.map((q) => { const p = new Path2D(); primTo(p, q); return p; }), i, !!s.acik, false];
    if (symCache.size > 1500) symCache.clear(); symCache.set(k, c);
  }
  return c;
}

export const strokePts = (e: Stroke): PP[] => { const c = cached(e); return (c.pts ??= unpackStroke(e.p, e.u)); };

const polyPath = (p: XY[], closed: boolean) => { const q = new Path2D(); p.forEach((v, i) => (i ? q.lineTo(v[0], v[1]) : q.moveTo(v[0], v[1]))); if (closed) q.closePath(); return q; };
export const wallPoly = (e: Pick<Wall, 'p' | 't' | 'closed'>): { path: Path2D } => {
  const a = offsetPath(e.p, e.t / 2, !!e.closed), b = offsetPath(e.p, -e.t / 2, !!e.closed), path = new Path2D();
  if (e.closed) { path.addPath(polyPath(a, true)); path.addPath(polyPath(b.reverse(), true)); } else path.addPath(polyPath([...a, ...b.reverse()], true));
  return { path };
};
export const furnCorners = (e: Pick<Furn, 'at' | 'w' | 'd' | 'r'>): XY[] => ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as XY[]).map(([x, y]) => { const q = rot([(x * e.w) / 2, (y * e.d) / 2], e.r); return [e.at[0] + q[0], e.at[1] + q[1]]; });
export const imgCorners = (e: Img): XY[] => furnCorners({ at: e.at, w: e.w, d: e.h, r: e.r });
export const dimPts = (e: Pick<Dim, 'a' | 'b' | 'off'>): [XY, XY] => { const L = dist(e.a, e.b) || 1, nx = -(e.b[1] - e.a[1]) / L, ny = (e.b[0] - e.a[0]) / L; return [[e.a[0] + nx * e.off, e.a[1] + ny * e.off], [e.b[0] + nx * e.off, e.b[1] + ny * e.off]]; };

function cached(e: El): Cache {
  let c = cache.get(e); if (c) return c;
  switch (e.k) {
    case 'stroke': { const pts = unpackStroke(e.p, e.u); c = { pts, box: pts.length ? boxGrow(boxOf(pts.map((q) => [q.x, q.y] as XY)), tasma(pts, e.w, e.m)) : NOBOX }; break; }
    case 'line': c = { path: polyPath(e.p, !!e.closed), box: boxGrow(boxOf(e.p), e.w) }; break;
    case 'hat': { const p = hatPlan(e); c = { path: polyPath(p, false), box: p.length ? boxGrow(boxOf(p), e.w) : NOBOX }; break; }
    case 'wall': c = { path: e.p.length > 1 ? wallPoly(e).path : new Path2D(), box: boxGrow(boxOf(e.p), e.t) }; break;
    case 'area': c = { path: polyPath(e.p, true), box: boxOf(e.p) }; break;
    case 'dim': c = { box: boxGrow(boxOf([e.a, e.b, ...dimPts(e)]), 20) }; break;
    case 'note': { const n = Math.max(...e.t.split('\n').map((s) => s.length)), l = e.t.split('\n').length; c = { box: [e.at[0] - 20, e.at[1] - e.s * 1.4 * l, e.at[0] + n * e.s * 0.65 + 20, e.at[1] + e.s * 1.5] }; break; }
    case 'furn': c = { box: boxGrow(boxOf(furnCorners(e)), item(e.f)?.bosluk ? e.w : 2) }; break;
    case 'img': c = { box: boxOf(imgCorners(e)) }; break;
  }
  cache.set(e, c!); return c!;
}
export const elBox = (e: El): Box => { try { return cached(e).box; } catch { return NOBOX; } };

export interface Draw { c: CanvasRenderingContext2D; /** piksel / cm (CSS) */ z: number; t: Theme; img: (hash: string) => CanvasImageSource | null }

/** Yazıyı Y yukarı düzlemde düz basar */
function text(d: Draw, s: string, at: XY, h: number, o: { col?: string; align?: CanvasTextAlign; base?: CanvasTextBaseline; r?: number; bg?: string; w?: number; font?: string; /** harf çevresindeki kâğıt rengi pay */ hale?: string } = {}) {
  const { c } = d; c.save(); c.translate(at[0], at[1]); if (o.r) c.rotate(rad(o.r)); c.scale(1, -1);
  // Çok küçük yazı boyutlarında tarayıcı yuvarlar: 100 birimde çizip ölçekle
  const k = h / 100; c.scale(k, k); c.font = `${o.w ?? 500} 100px ${o.font ?? "'Archivo Variable', Archivo, system-ui, sans-serif"}`; c.textAlign = o.align ?? 'center'; c.textBaseline = o.base ?? 'middle';
  if (o.bg) { const w = c.measureText(s).width, x = c.textAlign === 'center' ? -w / 2 : 0; c.fillStyle = o.bg; c.beginPath(); c.roundRect(x - 26, -66, w + 52, 128, 24); c.fill(); }
  if (o.hale) { c.strokeStyle = o.hale; c.lineWidth = 26; c.lineJoin = 'round'; c.setLineDash([]); c.strokeText(s, 0, 0); }
  c.fillStyle = o.col ?? d.t.ink; c.fillText(s, 0, 0); c.restore();
}
const MONO = "'IBM Plex Mono', ui-monospace, monospace";

export function drawEl(d: Draw, e: El, view?: Box): void {
  let k: Cache; try { k = cached(e); } catch { return; }
  if (view && !boxHit(k.box, view)) return;
  const { c, t, z } = d;
  switch (e.k) {
    case 'stroke': {
      k.cizgi ??= cizgiYolu(k.pts!, e.w, e.m); const carp = uc(e.m).carp;
      c.save(); if (carp) c.globalCompositeOperation = t.koyu ? 'screen' : 'multiply'; cizgiBas(c, k.cizgi, e.w, e.m, carp ? e.col : murekkep(e.col, t), t.bg, z, e.d ?? e.w / 3, e.f); c.restore();
      break;
    }
    case 'line': c.strokeStyle = murekkep(e.col, t); c.lineWidth = Math.max(e.w, 0.8 / z); c.lineCap = c.lineJoin = 'round'; if (e.dash) c.setLineDash([e.w * 4 + 8, e.w * 3 + 6]); c.stroke(k.path!); c.setLineDash([]); break;
    // Havadaki eğrinin üstten izi: baş üstündeyse planda alışıldığı gibi kesik çizgi
    case 'hat': { c.strokeStyle = murekkep(e.col, t); c.lineWidth = Math.max(e.w, 1 / z); c.lineCap = c.lineJoin = 'round'; const [a] = hatKot(hatNok(e)); if (a > 120) c.setLineDash([Math.max(8, 6 / z), Math.max(7, 5 / z)]); c.stroke(k.path!); c.setLineDash([]); break; }
    case 'wall': c.fillStyle = t.wall; c.fill(k.path!); break;
    case 'area': {
      const col = murekkep(e.col, t); c.save(); c.globalAlpha *= 0.16; c.fillStyle = col; c.fill(k.path!); c.restore();
      c.strokeStyle = col; c.lineWidth = Math.max(1.6 / z, 1.5); c.lineJoin = 'round'; c.setLineDash([]); c.stroke(k.path!);
      const g = centroid(e.p), h = Math.min(18, Math.max(9 / z, 11)); if (h * z > 5) { if (e.name) text(d, e.name, [g[0], g[1] + h * 0.75], h, { col, w: 600 }); text(d, m2(area(e.p)), [g[0], g[1] - (e.name ? h * 0.7 : 0)], h * 0.9, { col, font: MONO }); }
      break;
    }
    case 'dim': drawDim(d, e.a, e.b, e.off); break;
    case 'note': {
      const col = murekkep(e.col, t), ls = e.t.split('\n');
      if (e.pin) { const r = Math.max(9, Math.min(9 / z, 40)); c.fillStyle = col; c.beginPath(); c.arc(e.at[0], e.at[1], r, 0, 7); c.fill(); text(d, '!', [e.at[0], e.at[1]], r * 1.3, { col: t.bg, w: 700 }); if (e.s * z > 4.5) ls.forEach((s, i) => text(d, s, [e.at[0] + r + e.s * 0.6, e.at[1] - i * e.s * 1.3], e.s, { col, align: 'left', w: 550 })); }
      else if (e.s * z > 3) ls.forEach((s, i) => text(d, s, [e.at[0], e.at[1] - i * e.s * 1.3], e.s, { col, align: 'left', w: 550 }));
      break;
    }
    case 'furn': drawFurn(d, e); break;
    case 'img': { const im = d.img(e.hash); if (im) { c.save(); c.globalAlpha *= e.op; c.translate(e.at[0], e.at[1]); c.rotate(rad(e.r)); c.scale(1, -1); c.drawImage(im, -e.w / 2, -e.h / 2, e.w, e.h); c.restore(); } else { c.strokeStyle = t.faint; c.lineWidth = 1 / z; c.stroke(polyPath(imgCorners(e), true)); } break; }
  }
}
export function drawFurn(d: Draw, e: Pick<Furn, 'f' | 'at' | 'r' | 'w' | 'd' | 'mx' | 'lab' | 'mer'>, o: { col?: string } = {}) {
  const { c, t, z } = d, [out, inn, acik, dolu] = symPaths(e); c.save(); c.translate(e.at[0], e.at[1]); c.rotate(rad(e.r)); if (e.mx) c.scale(-1, 1);
  c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = o.col ?? t.ink; const kalin = Math.max(1.15 / z, 0.9); c.lineWidth = kalin;
  if (dolu) { c.fillStyle = o.col ?? (t.koyu ? '#C9CCD1' : '#3A3A38'); c.fill(out[0]); c.restore(); return; }
  const bosluk = item(e.f)?.bosluk;
  for (const p of out) { if (!acik) { c.fillStyle = bosluk ? t.bg : t.fill; c.fill(p); } c.stroke(p); }
  // Kapı kanadı duvarın dışında çizilir: görünürlüğü ince duvarın kalınlığına değil kapının genişliğine bakar
  if ((e.f === 'kapi' || e.f === 'kapi-cift' ? e.w / 2 : Math.min(e.w, e.d)) * z > 7) { c.lineWidth = kalin * 0.6; c.strokeStyle = o.col ?? (t.koyu ? '#B9B9B4' : '#4E4E4B'); c.stroke(inn); }
  c.restore();
  // 18 × 16,7 / 28: rıht sayısı, yüksekliği ve basış ilk kolun kenarında
  if (e.mer) { const { yazi: y } = merdivenPlan(e.f, e.mer), s = merdivenBilgi(e.f, e.mer).yazi, h = Math.min(11, y.en / (s.length * 0.62)), q = rot([e.mx ? -y.at[0] : y.at[0], y.at[1]], e.r), a = normDeg(e.r + y.r); if (h * z > 5.5) text(d, s, [e.at[0] + q[0], e.at[1] + q[1]], h, { bg: t.fill, col: o.col, r: a > 90.1 && a < 270.1 ? a + 180 : a, font: "'IBM Plex Mono', monospace" }); }
  if (e.lab && !item(e.f) && e.w * z > 40) text(d, e.lab, e.at, Math.min(12, e.w / Math.max(6, e.lab.length) * 1.4), { bg: t.fill, r: ((e.r % 180) + 180) % 180 > 90.1 ? e.r + 180 : e.r });
}
export function drawDim(d: Draw, a: XY, b: XY, off: number, col?: string) {
  const { c, z, t } = d, L = dist(a, b); if (L < 0.5) return; const [p, q] = dimPts({ a, b, off }), ink = col ?? t.ink, s = 5 / z;
  c.strokeStyle = ink; c.lineWidth = Math.max(1 / z, 0.5); c.lineCap = 'butt'; c.beginPath(); if (off) { c.moveTo(a[0], a[1]); c.lineTo(p[0], p[1]); c.moveTo(b[0], b[1]); c.lineTo(q[0], q[1]); } c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.stroke();
  const ux = ((q[0] - p[0]) / L) * s, uy = ((q[1] - p[1]) / L) * s; c.lineWidth = Math.max(1.8 / z, 0.9); c.beginPath(); for (const v of [p, q]) { c.moveTo(v[0] - ux + uy, v[1] - uy - ux); c.lineTo(v[0] + ux - uy, v[1] + uy + ux); } c.stroke();
  let r = (Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI; if (r > 90.01 || r <= -89.99) r += 180; const h = Math.max(11 / z, Math.min(12, L / 5));
  if (L * z > 26) text(d, String(Math.round(L)), [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], h, { r, col: ink, bg: t.bg, font: MONO, w: 500 });
}

/** Elle çizilmiş ağaç ve insan */
function figurCiz({ c, t, z }: Draw, govde: XY[][], iz: { p: XY[]; w: number; o: number }[]) { c.save(); c.lineCap = c.lineJoin = 'round'; c.fillStyle = t.bg; c.globalAlpha *= 0.86; for (const g of govde) c.fill(polyPath(g, true)); c.strokeStyle = t.ink; for (const l of iz) { c.save(); c.globalAlpha *= l.o; c.lineWidth = Math.max(l.w * 1.1 / z, l.w * 0.9); c.stroke(polyPath(l.p, false)); c.restore(); } c.restore(); }

export interface BaseVis { duvar?: boolean; tefris?: boolean; mekan?: boolean; cizgi?: boolean; aks?: boolean; yazi?: boolean; kesit?: boolean }
/** Planda kesit çizgisi: uçlarında baktığı yönü gösteren ok ve harfi */
export function kesitIzi(d: Draw, l: BSection[], col = d.t.soft) {
  const { c, z } = d, r = Math.max(14, Math.min(10 / z, 34)); c.save(); c.strokeStyle = c.fillStyle = col; for (const s of l) { const L = dist(s.a, s.b) || 1, ux = (s.b[0] - s.a[0]) / L, uy = (s.b[1] - s.a[1]) / L; c.lineWidth = 0.8 / z; c.globalAlpha = 0.55; c.setLineDash([16 / z, 5 / z, 3 / z, 5 / z]); c.beginPath(); c.moveTo(...s.a); c.lineTo(...s.b); c.stroke(); c.setLineDash([]); c.globalAlpha = 1; for (const [p, k] of [[s.a, 1], [s.b, -1]] as [XY, number][]) { c.lineWidth = 2.4 / z; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(p[0] + ux * k * r * 1.6, p[1] + uy * k * r * 1.6); c.stroke(); c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(p[0] + ux * k * r * 0.9, p[1] + uy * k * r * 0.9); c.lineTo(p[0] + ux * k * r * 0.45 + s.look[0] * r * 0.8, p[1] + uy * k * r * 0.45 + s.look[1] * r * 0.8); c.closePath(); c.fill(); const y = r * (0.55 + 0.3 * s.name.length); text(d, s.name, [p[0] - ux * k * y, p[1] - uy * k * r * 0.9], r * 1.05, { col, w: 600 }); } } c.restore();
}
const baseCache = new WeakMap<BaseModel, { walls: Path2D; cols: Path2D; layers: { col: string; p: Path2D; b: Box }[] }>();
export function drawBase(d: Draw, m: BaseModel, vis: BaseVis = {}, view?: Box) {
  const { c, t, z } = d; let k = baseCache.get(m);
  // Karşıdan bakılan yüzey: yüzün kendi çizgileri, sonra önündekiler uzaktan yakına
  if (m.gor) { c.lineJoin = 'round'; c.strokeStyle = t.soft; c.lineWidth = 1.2 / z; c.beginPath(); for (const [a, b] of m.gor.cizgi) { c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); } c.stroke(); if (m.gor.kalin) { c.lineCap = 'round'; c.strokeStyle = t.wall; c.lineWidth = 2.4 / z; c.beginPath(); for (const [a, b] of m.gor.kalin) { c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); } c.stroke(); c.lineCap = 'butt'; } c.strokeStyle = t.faint; c.lineWidth = 1 / z; if (m.gor.ince) { c.beginPath(); for (const [a, b] of m.gor.ince) { c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); } c.stroke(); } const dolu = new Path2D(); let kes = false; for (const q of m.gor.parca) { if (q.t === 'kesit') { kes = true; dolu.addPath(polyPath(q.p, true)); continue; } if (q.iz) { figurCiz(d, q.govde!, q.iz); continue; } const p = polyPath(q.p, true); c.fillStyle = t.bg; if (q.t !== 'cam' || !m.gor.ince) c.fill(p); if (q.t === 'cam') { c.save(); c.globalAlpha *= 0.13; c.fillStyle = '#4C8FBF'; c.fill(p); c.restore(); } if (!m.gor.ince) { c.strokeStyle = t.faint; c.lineWidth = 1 / z; c.stroke(p); } } if (kes) { c.fillStyle = c.strokeStyle = t.wall; c.lineWidth = 0.7 / z; /* yan yana dolguların arasında ince çizgi kalmasın */ c.fill(dolu); c.stroke(dolu); } return; }
  if (!k) {
    const walls = new Path2D(), cols = new Path2D(), ly: { col: string; p: Path2D; b: Box }[] = [], open = new Map<string, { col: string; p: Path2D; b: Box; n: number }>();
    for (const w of m.walls) walls.addPath(w.outline ? polyPath(w.outline, true) : polyPath([...offsetPath([w.a, w.b], w.t / 2), ...offsetPath([w.a, w.b], -w.t / 2).reverse()], true));
    for (const q of m.columns) cols.addPath(polyPath(q.outline, true));
    // Çok çizgili DXF: renk başına öbekler, görünmeyen öbek atlanır
    for (const l of m.lines) { const col = l.col ?? ''; let g = open.get(col); if (!g || g.n > 400) { g = { col, p: new Path2D(), b: NOBOX, n: 0 }; open.set(col, g); ly.push(g); } const pts: XY[] = []; for (let i = 0; i + 1 < l.p.length; i += 2) pts.push([l.p[i], l.p[i + 1]]); g.p.addPath(polyPath(pts, !!l.closed)); g.b = boxUnion(g.b, boxOf(pts)); g.n++; }
    k = { walls, cols, layers: ly }; baseCache.set(m, k);
  }
  for (const i of m.images) { const im = d.img(i.hash); if (im && (!view || boxHit([i.x, i.y, i.x + i.w, i.y + i.h], view))) { c.save(); if (t.koyu) c.filter = 'invert(1) hue-rotate(180deg)'; c.translate(i.x, i.y + i.h); c.scale(1, -1); c.drawImage(im, 0, 0, i.w, i.h); c.restore(); } }
  if (vis.cizgi !== false) { c.lineWidth = 1 / z; c.lineJoin = 'round'; for (const l of k.layers) if (!view || boxHit(l.b, view)) { c.strokeStyle = l.col ? murekkep(l.col, t) : t.soft; c.stroke(l.p); } }
  if (vis.aks !== false && m.axes.length) { c.strokeStyle = t.faint; c.lineWidth = 0.9 / z; c.setLineDash([24 / z, 5 / z, 3 / z, 5 / z]); const r = Math.max(18, Math.min(11 / z, 40)); for (const a of m.axes) { const L = dist(a.a, a.b) || 1, ux = (a.a[0] - a.b[0]) / L, uy = (a.a[1] - a.b[1]) / L; c.beginPath(); c.moveTo(a.a[0], a.a[1]); c.lineTo(a.b[0], a.b[1]); c.stroke(); const p: XY = [a.a[0] + ux * r, a.a[1] + uy * r]; c.save(); c.setLineDash([]); c.beginPath(); c.arc(p[0], p[1], r, 0, 7); c.fillStyle = t.bg; c.fill(); c.stroke(); c.restore(); text(d, a.name, p, r * 1.05, { col: t.soft, w: 600 }); } c.setLineDash([]); }
  if (vis.aks !== false && vis.kesit !== false && m.sections?.length) kesitIzi(d, m.sections);
  if (vis.duvar !== false) {
    c.fillStyle = t.wall; c.fill(k.walls); c.fill(k.cols);
    for (const o of m.openings) drawFurn(d, { f: o.kind === 'window' ? 'pencere' : o.leaf === 'double' ? 'kapi-cift' : o.leaf === 'sliding' ? 'kapi-surme' : 'kapi', at: o.at, r: o.angle + (o.side === -1 ? 0 : 180), w: o.width, d: o.depth + 0.6, mx: (o.hinge === 'right') !== (o.side !== -1) ? 1 : undefined });
    c.strokeStyle = t.soft; c.lineWidth = Math.max(1 / z, 0.7);
    for (const s of m.stairs) { c.stroke(polyPath(s.outline, true)); for (const l of s.lines ?? []) c.stroke(polyPath(l, false)); if (s.up && s.up.length > 1) { c.stroke(polyPath(s.up, false)); const e = s.up.at(-1)!, f = s.up.at(-2)!, a = Math.atan2(e[1] - f[1], e[0] - f[0]); c.beginPath(); for (const q of [2.6, -2.6]) { c.moveTo(e[0], e[1]); c.lineTo(e[0] + 16 * Math.cos(a + q), e[1] + 16 * Math.sin(a + q)); } c.stroke(); } }
  }
  if (vis.tefris) { c.save(); c.globalAlpha *= 0.4; for (const f of m.furniture) drawFurn(d, { f: f.type, at: f.at, r: f.angle, w: f.width, d: f.depth, mx: f.mirrored ? 1 : undefined }); c.restore(); }
  if (vis.yazi !== false) for (const q of m.texts) if (q.h * z > 4 && (!view || boxHit([q.at[0] - 300, q.at[1] - 100, q.at[0] + 600, q.at[1] + 100], view))) q.t.split('\n').slice(0, 12).forEach((s, i) => text(d, s, [q.at[0], q.at[1] - i * q.h * 1.5], q.h, { col: t.soft, align: 'left', base: 'alphabetic', r: q.r }));
}

/** Mekân adı için tefrişin örtmediği yer: önce ağırlık merkezi, doluysa odanın içindeki en yakın boşluk */
const yerCache = new WeakMap<BaseModel, { els: El[]; h: number; yer: XY[] }>();
function mekanYerleri(m: BaseModel, els: El[], h: number): XY[] {
  const o = yerCache.get(m); if (o && o.els === els && o.h === h) return o.yer;
  const dolu = els.filter((e) => e.k === 'furn' || e.k === 'note').map((e) => (e.k === 'furn' ? boxOf(furnCorners(e)) : elBox(e))), yer = m.rooms.map((r): XY => {
    const g = centroid(r.outline), b = boxOf(r.outline), w = Math.min((b[2] - b[0]) * 0.9, Math.max(r.name.length * 0.6, 4.6) * h) / 2 + 3, hh = h * 1.55, bos = (p: XY) => ([[-w, -hh], [w, -hh], [w, hh], [-w, hh]] as XY[]).every(([x, y]) => inPoly([p[0] + x, p[1] + y], r.outline)) && !dolu.some((k) => boxHit(k, [p[0] - w, p[1] - hh, p[0] + w, p[1] + hh]));
    if (bos(g)) return g; let en: XY | null = null, ed = Infinity; const N = 14; for (let i = 1; i < N; i++) for (let j = 1; j < N; j++) { const p: XY = [b[0] + ((b[2] - b[0]) * i) / N, b[1] + ((b[3] - b[1]) * j) / N], q = dist(p, g); if (q < ed && bos(p)) { en = p; ed = q; } } return en ?? g;
  });
  yerCache.set(m, { els, h, yer }); return yer;
}
/** Mekân adları tefrişin ve duvarın üstüne, eskizin altına yazılır */
export function drawRooms(d: Draw, m: BaseModel, els: El[]) {
  const { t, z } = d; if (!m.rooms.length) return; const H = Math.round(Math.max(13, Math.min(24, 11.5 / z))), yer = mekanYerleri(m, els, H);
  m.rooms.forEach((r, i) => { const b = boxOf(r.outline), h = Math.min(H, ((b[2] - b[0]) / Math.max(5, r.name.length)) * 1.5), g = yer[i]; if (h * z < 5) return; text(d, r.name, [g[0], g[1] + h * 0.7], h, { col: t.soft, w: 620, hale: t.bg }); text(d, m2((r.area ?? area(r.outline) / 1e4) * 1e4), [g[0], g[1] - h * 0.7], h * 0.85, { col: t.soft, font: MONO, hale: t.bg }); });
}

/** Nesneleri katman sırasıyla çizer; mekân adları eskiz katmanından hemen önce girer */
export function drawEls(d: Draw, els: El[], o: { base?: BaseModel | null; hepsi: El[]; op: (l: string) => number; sira: (l: string) => number; view?: Box; gizli?: Set<string> }) {
  const es = o.sira('eskiz'); let ad = !o.base; const { c } = d;
  for (const e of els) { if (e.k === 'img' || o.gizli?.has(e.id)) continue; if (!ad && o.sira(e.L) >= es) { ad = true; c.globalAlpha = 1; drawRooms(d, o.base!, o.hepsi); } c.globalAlpha = o.op(e.L); drawEl(d, e, o.view); }
  c.globalAlpha = 1; if (!ad) drawRooms(d, o.base!, o.hepsi);
}

/** Nokta aralığı: seçili adımın, ekranda rahat okunan ilk katı */
export const izgaraAdimi = (adim: number, z: number, en: number) => [5, 10, 25, 50, 100, 200, 500, 1000, 2000, 5000, 10000].find((s) => s % (adim || 10) === 0 && s * z >= en) ?? 0;
/** Noktalar aygıt pikseline oturtulur: hepsi aynı koyulukta, kaydırırken titremez */
export function drawGrid(d: Draw, v: Box, adim: number, tip: 'nokta' | 'cizgi', cam: { toScreen(p: XY): XY }, dpr: number) {
  const { c, z, t } = d, s = izgaraAdimi(adim, z, tip === 'nokta' ? 13 : 9); if (!s) return; const ana = s < 100 ? 100 : s * 5, x0 = Math.ceil(v[0] / s), x1 = Math.floor(v[2] / s), y0 = Math.ceil(v[1] / s), y1 = Math.floor(v[3] / s); if ((x1 - x0) * (y1 - y0) > 40000) return;
  const X: number[] = [], Y: number[] = [], px = (n: number) => Math.round(n * dpr); for (let i = x0; i <= x1; i++) X.push(px(cam.toScreen([i * s, 0])[0])); for (let i = y0; i <= y1; i++) Y.push(px(cam.toScreen([0, i * s])[1]));
  const k = Math.max(1, Math.round(1.25 * dpr)), K = Math.max(k + 1, Math.round(2.1 * dpr)), ust = px(cam.toScreen([0, v[3]])[1]), alt = px(cam.toScreen([0, v[1]])[1]), sol = px(cam.toScreen([v[0], 0])[0]), sag = px(cam.toScreen([v[2], 0])[0]); c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
  for (const b of [false, true]) {
    if (tip === 'cizgi') { c.fillStyle = b ? t.grid2 : t.grid; X.forEach((x, i) => { if (((x0 + i) * s) % ana === 0 === b) c.fillRect(x, ust, 1, alt - ust); }); Y.forEach((y, i) => { if (((y0 + i) * s) % ana === 0 === b) c.fillRect(sol, y, sag - sol, 1); }); continue; }
    // Metre köşeleri biraz iri: göz ölçüyü noktadan okur
    const n = b ? K : k, o = n >> 1; c.fillStyle = b ? t.nokta2 : t.nokta; for (let j = 0; j < Y.length; j++) { const m = ((y0 + j) * s) % ana === 0; if (b && !m) continue; for (let i = 0; i < X.length; i++) if ((m && ((x0 + i) * s) % ana === 0) === b) c.fillRect(X[i] - o, Y[j] - o, n, n); }
  }
  c.restore();
}
export const elsBox = (els: El[]): Box => els.reduce((b, e) => { const x = elBox(e); return boxOk(x) ? boxUnion(b, x) : b; }, NOBOX);
