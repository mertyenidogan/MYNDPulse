/** DXF okuma (ASCII) ve yazma (R12). ZWCAD/AutoCAD planları altlık olarak alınır. */
import { merdivenBilgi, merdivenPlan } from './merdiven';
import type { BaseModel, BPoly, El, XY, XYZ } from './types';
import { hatNok } from './hat';
import { kapaliMi, tabani } from './serit';
import { emptyBase } from './types';
import { normDeg, offsetPath, r1, rot, simplify, unpackStroke } from './geom';
import { item, sembol, type Prim } from './tefris';

type G = [number, string];
interface Ent { t: string; g: G[]; v?: Ent[] }
interface Block { bx: number; by: number; ents: Ent[] }

const ACI: Record<number, string> = { 1: '#D7262B', 2: '#B58900', 3: '#2E8B57', 4: '#1A8A9A', 5: '#1F5FBF', 6: '#7B3FA0', 8: '#7A7A7A', 9: '#A8A8A8' };
export const looksDxf = (t: string) => /^\s*(999[\s\S]*?\n\s*)?0\s*\r?\n\s*SECTION/.test(t.slice(0, 4000));

export function dxfText(s: string): string {
  return s.replace(/\\U\+([0-9A-Fa-f]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/%%[cC]/g, 'Ø').replace(/%%[dD]/g, '°').replace(/%%[pP]/g, '±').replace(/%%[uUoO]/g, '')
    .replace(/\\P/g, '\n').replace(/\\[A-Za-z][^;\\{}]*;/g, '').replace(/\\~/g, ' ').replace(/[{}]/g, '').replace(/\\\\/g, '\\');
}

/** Türkçe ANSI (1254) dosyalar UTF-8 sanılırsa harfler bozulur; başlığa göre çözer. */
export function decodeDxf(buf: ArrayBuffer): string {
  const head = new TextDecoder('latin1').decode(buf.slice(0, 6000));
  if (head.startsWith('AutoCAD Binary DXF')) throw new Error('Bu ikili (binary) DXF. ZWCAD’den ASCII DXF olarak kaydedip yeniden aç.');
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { /* ANSI */ }
  const cp = /\$DWGCODEPAGE[\s\S]{0,20}?(ANSI_\d+)/.exec(head)?.[1] ?? 'ANSI_1254';
  const enc = { ANSI_1254: 'windows-1254', ANSI_1252: 'windows-1252', ANSI_1250: 'windows-1250', ANSI_1251: 'windows-1251' }[cp] ?? 'windows-1254';
  return new TextDecoder(enc).decode(buf);
}

export interface DxfResult { /** dosyada birim yazmıyor: santimetre sayıldı */ birimsiz: boolean; model: BaseModel; counts: Record<string, number>; skipped: Record<string, number> }

export function parseDxf(text: string, file: string, opt: { scale?: number } = {}): DxfResult {
  const ln = text.split(/\r\n|\r|\n/), pairs: G[] = []; while (ln.length && /^[\s\x1a]*$/.test(ln[ln.length - 1])) ln.pop();
  for (let i = 0; i + 1 < ln.length; i += 2) { const c = parseInt(ln[i], 10); if (Number.isNaN(c)) throw new Error('DXF okunamadı: dosya bozuk ya da ASCII değil.'); pairs.push([c, ln[i + 1]]); }
  let i = 0; const layers = new Map<string, { off: boolean; col: string | undefined }>(), blocks = new Map<string, Block>(); let ents: Ent[] = [];
  let ins = 0;
  const readEnts = (end: string[]): Ent[] => {
    const out: Ent[] = [];
    while (i < pairs.length) {
      const [c, v] = pairs[i]; if (c !== 0) { i++; continue; }
      const t = v.trim(); if (end.includes(t)) return out;
      const e: Ent = { t, g: [] }; i++;
      while (i < pairs.length && pairs[i][0] !== 0) e.g.push(pairs[i++]);
      if (t === 'VERTEX' && out.length && out[out.length - 1].v) out[out.length - 1].v!.push(e);
      else if (t === 'SEQEND' || t === 'ATTRIB') { /* bağlı parça */ }
      else { if (t === 'POLYLINE') e.v = []; out.push(e); }
    }
    return out;
  };
  while (i < pairs.length) {
    const [c, v] = pairs[i];
    if (c !== 0 || v.trim() !== 'SECTION') { i++; continue; }
    const name = pairs[i + 1]?.[1].trim(); i += 2;
    if (name === 'HEADER') {
      while (i < pairs.length && !(pairs[i][0] === 0)) { if (pairs[i][0] === 9 && pairs[i][1].trim() === '$INSUNITS') ins = parseInt(pairs[i + 1][1], 10) || 0; i++; }
    } else if (name === 'TABLES') {
      for (const e of readEnts(['ENDSEC'])) if (e.t === 'LAYER') { const n = S(e, 2), cl = N(e, 62, 7); layers.set(n, { off: cl < 0 || (N(e, 70, 0) & 1) === 1, col: ACI[Math.abs(cl)] }); }
    } else if (name === 'BLOCKS') {
      while (i < pairs.length && !(pairs[i][0] === 0 && pairs[i][1].trim() === 'ENDSEC')) {
        if (pairs[i][0] === 0 && pairs[i][1].trim() === 'BLOCK') {
          const b: Ent = { t: 'BLOCK', g: [] }; i++;
          while (i < pairs.length && pairs[i][0] !== 0) b.g.push(pairs[i++]);
          blocks.set(S(b, 2), { bx: N(b, 10, 0), by: N(b, 20, 0), ents: readEnts(['ENDBLK', 'ENDSEC']) });
        } else i++;
      }
    } else if (name === 'ENTITIES') ents = readEnts(['ENDSEC']);
    else i++;
  }
  const k = opt.scale ?? ({ 4: 0.1, 5: 1, 6: 100, 1: 2.54, 2: 30.48 } as Record<number, number>)[ins] ?? 1;
  const m = emptyBase(file.replace(/\.dxf$/i, ''), 'DXF'); m.src.file = file;
  const counts: Record<string, number> = {}, skipped: Record<string, number> = {};
  type T = [number, number, number, number, number, number];
  const ap = (t: T, x: number, y: number): XY => [t[0] * x + t[2] * y + t[4], t[1] * x + t[3] * y + t[5]];
  const mul = (a: T, b: T): T => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
  const push = (l: string, pts: XY[], closed: boolean, col?: string) => {
    if (pts.length < 2 || pts.some((q) => !Number.isFinite(q[0]) || !Number.isFinite(q[1]))) return;
    const o: BPoly = { l, p: pts.flatMap((q) => [r1(q[0]), r1(q[1])]) }; if (closed) o.closed = 1; if (col) o.col = col; m.lines.push(o);
  };
  const arc = (cx: number, cy: number, r: number, a0: number, a1: number): XY[] => {
    while (a1 <= a0) a1 += 2 * Math.PI;
    const n = Math.max(6, Math.ceil(((a1 - a0) / (2 * Math.PI)) * 48)), o: XY[] = [];
    for (let q = 0; q <= n; q++) { const a = a0 + ((a1 - a0) * q) / n; o.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
    return o;
  };
  const bulged = (v: { x: number; y: number; b: number }[], closed: boolean): XY[] => {
    const o: XY[] = []; const n = v.length;
    for (let q = 0; q < n; q++) {
      const a = v[q], b = v[(q + 1) % n]; o.push([a.x, a.y]);
      if (!a.b || (q === n - 1 && !closed)) continue;
      const th = 4 * Math.atan(a.b), dx = b.x - a.x, dy = b.y - a.y, ch = Math.hypot(dx, dy); if (ch < 1e-9) continue;
      const r = ch / 2 / Math.sin(th / 2), h = r * Math.cos(th / 2), cx = (a.x + b.x) / 2 - (dy / ch) * h, cy = (a.y + b.y) / 2 + (dx / ch) * h;
      const s = Math.atan2(a.y - cy, a.x - cx), st = Math.max(2, Math.ceil(Math.abs(th) / (Math.PI / 12)));
      for (let w = 1; w < st; w++) { const an = s + (th * w) / st; o.push([cx + Math.abs(r) * Math.cos(an), cy + Math.abs(r) * Math.sin(an)]); }
    }
    return o;
  };
  const yol = new Set<string>(); let adet = 0;
  const walk = (list: Ent[], t: T, depth: number, pl: string, inst?: string) => {
    for (const e of list) {
      if (++adet > 600_000) throw new Error('DXF çok büyük ya da blokları iç içe sonsuza gidiyor. ZWCAD’de gereksiz katman ve blokları temizleyip yeniden kaydet.');
      const raw = S(e, 8) || '0', l = raw === '0' ? pl : raw, ly = layers.get(l);
      if (ly?.off || N(e, 60, 0) === 1 || N(e, 67, 0) === 1) continue;
      // Yansıtılmış nesnelerde çıkarma yönü (0,0,-1): X işaret değiştirir
      const fl = N(e, 230, 1) < 0 && ['LWPOLYLINE', 'POLYLINE', 'ARC', 'CIRCLE', 'INSERT', 'TEXT'].includes(e.t);
      const tt: T = fl ? mul(t, [-1, 0, 0, 1, 0, 0]) : t;
      const col = ACI[N(e, 62, 256)] ?? ly?.col ?? inst; const P = (p: XY[]) => p.map((q) => ap(tt, q[0], q[1]));
      counts[e.t] = (counts[e.t] ?? 0) + 1;
      switch (e.t) {
        case 'LINE': push(l, P([[N(e, 10, 0), N(e, 20, 0)], [N(e, 11, 0), N(e, 21, 0)]]), false, col); break;
        case 'LWPOLYLINE': {
          const v: { x: number; y: number; b: number }[] = [];
          for (const [c, s] of e.g) { if (c === 10) v.push({ x: parseFloat(s), y: 0, b: 0 }); else if (c === 20 && v.length) v[v.length - 1].y = parseFloat(s); else if (c === 42 && v.length) v[v.length - 1].b = parseFloat(s); }
          const cl = (N(e, 70, 0) & 1) === 1; push(l, P(bulged(v, cl)), cl, col); break;
        }
        case 'POLYLINE': {
          const f = N(e, 70, 0); if (f & (16 | 64)) { skipped['3B yüzey'] = (skipped['3B yüzey'] ?? 0) + 1; break; }
          const v = (e.v ?? []).filter((q) => !(N(q, 70, 0) & 16)).map((q) => ({ x: N(q, 10, 0), y: N(q, 20, 0), b: N(q, 42, 0) }));
          push(l, P(bulged(v, !!(f & 1))), !!(f & 1), col); break;
        }
        case 'ARC': push(l, P(arc(N(e, 10, 0), N(e, 20, 0), N(e, 40, 0), (N(e, 50, 0) * Math.PI) / 180, (N(e, 51, 360) * Math.PI) / 180)), false, col); break;
        case 'CIRCLE': push(l, P(arc(N(e, 10, 0), N(e, 20, 0), N(e, 40, 0), 0, 2 * Math.PI)), true, col); break;
        case 'ELLIPSE': {
          const cx = N(e, 10, 0), cy = N(e, 20, 0), mx = N(e, 11, 1), my = N(e, 21, 0), q = N(e, 40, 1), a0 = N(e, 41, 0); let a1 = N(e, 42, 2 * Math.PI); if (a1 <= a0) a1 += 2 * Math.PI; const o: XY[] = [];
          for (let s = 0; s <= 48; s++) { const a = a0 + ((a1 - a0) * s) / 48, c = Math.cos(a), n = Math.sin(a) * q; o.push([cx + mx * c - my * n, cy + my * c + mx * n]); }
          push(l, P(o), false, col); break;
        }
        case 'SPLINE': {
          const fit: XY[] = [], ctl: XY[] = []; let cur: XY[] | null = null;
          for (const [c, s] of e.g) { if (c === 10) { ctl.push([parseFloat(s), 0]); cur = ctl; } else if (c === 11) { fit.push([parseFloat(s), 0]); cur = fit; } else if ((c === 20 || c === 21) && cur?.length) cur[cur.length - 1][1] = parseFloat(s); }
          const dm = e.g.filter((q) => q[0] === 40).map((q) => parseFloat(q[1])), ag = e.g.filter((q) => q[0] === 41).map((q) => parseFloat(q[1]));
          push(l, P(egri(ctl, dm, ag, N(e, 71, 3)) ?? (fit.length > 1 ? fit : ctl)), false, col); break;
        }
        case 'SOLID': case 'TRACE': push(l, P([[N(e, 10, 0), N(e, 20, 0)], [N(e, 11, 0), N(e, 21, 0)], [N(e, 13, N(e, 12, 0)), N(e, 23, N(e, 22, 0))], [N(e, 12, 0), N(e, 22, 0)]]), true, col); break;
        case 'TEXT': case 'MTEXT': {
          const tx = dxfText((e.t === 'MTEXT' ? e.g.filter((q) => q[0] === 3).map((q) => q[1]).join('') : '') + S(e, 1)).trim(); if (!tx) break;
          const at = ap(tt, N(e, 10, 0), N(e, 20, 0)), h = N(e, 40, 10) * Math.hypot(tt[2], tt[3]);
          // MTEXT açıyı çoğu kez X yönü vektörüyle verir (11, 21). 50 ise AutoCAD’de radyan, bazı çeviricilerde derece: 2π’yi aşan değer derecedir
          const yon = e.t === 'MTEXT' && e.g.some((q) => q[0] === 11) ? (Math.atan2(N(e, 21, 0), N(e, 11, 1)) * 180) / Math.PI : N(e, 50, 0) * (e.t === 'MTEXT' && Math.abs(N(e, 50, 0)) < 6.3 ? 180 / Math.PI : 1), r = yon + (Math.atan2(tt[1], tt[0]) * 180) / Math.PI;
          m.texts.push({ at: [r1(at[0]), r1(at[1])], t: tx, h: r1(h), ...(Math.abs(r) > 0.1 ? { r: r1(r) } : {}) }); break;
        }
        case 'INSERT': case 'DIMENSION': {
          const ad = S(e, 2), b = blocks.get(ad); if (!b || depth > 12 || yol.has(ad)) { if (!b && e.t === 'INSERT') skipped['bulunamayan blok'] = (skipped['bulunamayan blok'] ?? 0) + 1; break; }
          yol.add(ad); if (e.t === 'DIMENSION') { walk(b.ents, tt, depth + 1, l, col); yol.delete(ad); break; }
          const sx = N(e, 41, 1) || 1, sy = N(e, 42, 1) || 1, a = (N(e, 50, 0) * Math.PI) / 180, nc = Math.max(1, N(e, 70, 1)), nr = Math.max(1, N(e, 71, 1));
          for (let cc = 0; cc < Math.min(nc, 200); cc++) for (let rr = 0; rr < Math.min(nr, 200); rr++) {
            const c = Math.cos(a), s = Math.sin(a), ox = cc * N(e, 44, 0), oy = rr * N(e, 45, 0);
            const M: T = [c * sx, s * sx, -s * sy, c * sy, N(e, 10, 0) + c * ox - s * oy, N(e, 20, 0) + s * ox + c * oy];
            walk(b.ents, mul(mul(tt, M), [1, 0, 0, 1, -b.bx, -b.by]), depth + 1, l, col);
          }
          yol.delete(ad);
          break;
        }
        default: if (!['VIEWPORT', 'ATTDEF', 'POINT'].includes(e.t)) skipped[e.t] = (skipped[e.t] ?? 0) + 1;
      }
    }
  };
  walk(ents, [k, 0, 0, k, 0, 0], 0, '0');
  if (!m.lines.length && !m.texts.length) throw new Error('DXF’te çizilebilir nesne bulunamadı.');
  return { model: m, counts, skipped, birimsiz: !opt.scale && !ins };
}
/** Düğüm dizisi verilmiş (NURBS) eğriyi noktalara çevirir (de Boor) */
function egri(c: XY[], d: number[], w: number[], g: number): XY[] | null {
  const n = c.length; if (g < 1 || n <= g || d.length !== n + g + 1 || d.some((x) => !Number.isFinite(x)) || !(d[n] > d[g])) return null;
  const o: XY[] = [], N_ = Math.min(400, Math.max(16, (n - g) * 10));
  for (let q = 0; q <= N_; q++) {
    const t = d[g] + ((d[n] - d[g]) * q) / N_; let k = g; while (k < n - 1 && t >= d[k + 1]) k++;
    const p = Array.from({ length: g + 1 }, (_, j) => { const i = j + k - g, a = w.length === n ? w[i] : 1; return [c[i][0] * a, c[i][1] * a, a]; });
    for (let r = 1; r <= g; r++) for (let j = g; j >= r; j--) { const i = j + k - g, b = d[i + g - r + 1] - d[i], a = b ? (t - d[i]) / b : 0; for (let x = 0; x < 3; x++) p[j][x] = (1 - a) * p[j - 1][x] + a * p[j][x]; }
    o.push([p[g][0] / p[g][2], p[g][1] / p[g][2]]);
  }
  return o;
}
const S = (e: Ent, c: number) => { for (const g of e.g) if (g[0] === c) return c === 1 || c === 3 ? g[1] : g[1].trim(); return ''; };
const N = (e: Ent, c: number, d: number) => { for (const g of e.g) if (g[0] === c) { const v = parseFloat(g[1]); return Number.isFinite(v) ? v : d; } return d; };

/* ------------------------------- yazma ------------------------------- */
const LAY: Record<string, [string, number]> = {
  furn: ['MYND_ESKIZ_TEFRIS', 8], wall: ['MYND_ESKIZ_DUVAR', 7], line: ['MYND_ESKIZ_CIZGI', 5], stroke: ['MYND_ESKIZ_KALEM', 1],
  area: ['MYND_ESKIZ_ALAN', 3], dim: ['MYND_ESKIZ_OLCU', 6], note: ['MYND_ESKIZ_NOT', 1], hat: ['MYND_ESKIZ_HAVA', 4],
};
const esc = (s: string) => s.replace(/[\r\n]+/g, ' / ').replace(/[^\x20-\x7e]/g, (c) => '\\U+' + c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0'));

export function primPath(p: Prim): { pts: XY[]; closed: boolean } {
  switch (p[0]) {
    case 'l': return { pts: [[p[1], p[2]], [p[3], p[4]]], closed: false };
    case 'r': return { pts: [[p[1], p[2]], [p[3], p[2]], [p[3], p[4]], [p[1], p[4]]], closed: true };
    case 'p': { const o: XY[] = []; for (let i = 0; i + 1 < p[1].length; i += 2) o.push([p[1][i], p[1][i + 1]]); return { pts: o, closed: p[2] !== 0 }; }
    case 'c': case 'e': { const rx = p[3], ry = p[0] === 'c' ? p[3] : p[4], o: XY[] = []; for (let i = 0; i < 32; i++) { const a = (i / 32) * 2 * Math.PI; o.push([p[1] + rx * Math.cos(a), p[2] + ry * Math.sin(a)]); } return { pts: o, closed: true }; }
    case 'a': { let [, cx, cy, r, a0, a1] = p; while (a1 <= a0) a1 += 360; const n = Math.max(4, Math.ceil((a1 - a0) / 7.5)), o: XY[] = []; for (let i = 0; i <= n; i++) { const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180; o.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } return { pts: o, closed: false }; }
  }
}

export function writeDxf(els: El[]): string {
  const o: string[] = [], g = (c: number, v: string | number) => o.push(String(c), typeof v === 'number' ? String(Math.round(v * 1e4) / 1e4) : v);
  g(0, 'SECTION'); g(2, 'HEADER'); g(9, '$ACADVER'); g(1, 'AC1009'); g(9, '$INSUNITS'); g(70, 5); g(0, 'ENDSEC');
  g(0, 'SECTION'); g(2, 'TABLES'); g(0, 'TABLE'); g(2, 'LAYER'); g(70, Object.keys(LAY).length);
  for (const [n, c] of Object.values(LAY)) { g(0, 'LAYER'); g(2, n); g(70, 0); g(62, c); g(6, 'CONTINUOUS'); }
  g(0, 'ENDTAB'); g(0, 'ENDSEC'); g(0, 'SECTION'); g(2, 'ENTITIES');
  const poly = (l: string, p: XY[], cl: boolean, /** perde yüksekliği: çizginin kalınlığı (39) */ h = 0) => {
    if (p.length < 2) return;
    if (p.length === 2 && !cl) { g(0, 'LINE'); g(8, l); if (h) g(39, h); g(10, p[0][0]); g(20, p[0][1]); g(30, 0); g(11, p[1][0]); g(21, p[1][1]); g(31, 0); return; }
    g(0, 'POLYLINE'); g(8, l); if (h) g(39, h); g(66, 1); g(10, 0); g(20, 0); g(30, 0); g(70, cl ? 1 : 0);
    for (const q of p) { g(0, 'VERTEX'); g(8, l); g(10, q[0]); g(20, q[1]); g(30, 0); }
    g(0, 'SEQEND'); g(8, l);
  };
  const poly3 = (l: string, p: XYZ[]) => { if (p.length < 2) return; g(0, 'POLYLINE'); g(8, l); g(66, 1); g(10, 0); g(20, 0); g(30, 0); g(70, 8); for (const q of p) { g(0, 'VERTEX'); g(8, l); g(10, q[0]); g(20, q[1]); g(30, q[2]); g(70, 32); } g(0, 'SEQEND'); g(8, l); };
  const text = (l: string, at: XY, h: number, t: string, r = 0) => { g(0, 'TEXT'); g(8, l); g(10, at[0]); g(20, at[1]); g(30, 0); g(40, h); if (r) g(50, r); g(1, esc(t)); };
  for (const e of els) {
    const l = LAY[e.k]?.[0]; if (!l) continue;
    if (e.k === 'furn') {
      const s = sembol(e); if (e.mer) { const { yazi: y } = merdivenPlan(e.f, e.mer); if (y.en) { const q = rot([e.mx ? -y.at[0] : y.at[0], y.at[1] - y.en * 0.4], e.r); text(l, [e.at[0] + q[0], e.at[1] + q[1]], 9, merdivenBilgi(e.f, e.mer).yazi.replace('×', 'x'), normDeg(e.r + y.r)); } }
      for (const pr of [...s.o, ...(s.i ?? [])]) { const { pts, closed } = primPath(pr); poly(l, pts.map(([x, y]) => { const q = rot([e.mx ? -x : x, y], e.r); return [e.at[0] + q[0], e.at[1] + q[1]]; }), closed); }
    } else if (e.k === 'wall') {
      const a = offsetPath(e.p, e.t / 2, !!e.closed), b = offsetPath(e.p, -e.t / 2, !!e.closed);
      if (e.closed) { poly(l, a, true); poly(l, b, true); } else poly(l, [...a, ...b.reverse()], true);
    } else if (e.k === 'line') poly(l, e.p, !!e.closed, e.h);
    else if (e.k === 'area') { poly(l, e.p, true); if (e.name) text(l, e.p[0], 15, e.name); }
    else if (e.k === 'stroke' && e.h) { const t = tabani(e), kap = kapaliMi(e); poly(l, kap ? t.slice(0, -1) : t, kap, e.h); }
    else if (e.k === 'stroke') poly(l, simplify(unpackStroke(e.p, e.u).map((q) => [q.x, q.y]), 0.4), false, e.h);
    else if (e.k === 'hat') poly3(l, hatNok(e));
    else if (e.k === 'note') text(l, e.at, e.s || 15, e.t);
    else if (e.k === 'dim') {
      const L = Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]) || 1, n: XY = [-(e.b[1] - e.a[1]) / L, (e.b[0] - e.a[0]) / L];
      const a: XY = [e.a[0] + n[0] * e.off, e.a[1] + n[1] * e.off], b: XY = [e.b[0] + n[0] * e.off, e.b[1] + n[1] * e.off];
      poly(l, [e.a, a], false); poly(l, [e.b, b], false); poly(l, [a, b], false); text(l, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], 12, String(Math.round(L)));
    }
  }
  g(0, 'ENDSEC'); g(0, 'EOF');
  return o.join('\r\n') + '\r\n';
}
export const dxfItemName = (id: string) => item(id)?.ad ?? id;
