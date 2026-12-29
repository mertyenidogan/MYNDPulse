/**
 * Bakışa aydınger: kayıtlı bir 3B açının üstüne serilen kâğıt.
 * Kâğıt bakılan noktadan geçen, göze dik bir düzlemdir; o kameradan bakınca çizim yapının üstüne tam oturur.
 */
import type { BakisRec, El, Kam, XY, XYZ } from './types';
import { boxOf, unpackStroke } from './geom';
import { hatPlan } from './hat';
import { isabet, isinKes, nesnesi, uzaya, V, ZEMIN, type Duzlem, type Model } from './hacim';

/** Kesik gösterilen duvarın boyu, cm */
export const ALCAK = 120;
/** AI'a giden görselde en çok bu kadar aydınger */
export const AYD_SINIR = 4;
export const aydRef = (bakis: string) => 'a:' + bakis;
export const aydMi = (ref?: string) => !!ref?.startsWith('a:');
export const kamera = (b: Kam): Kam => ({ t: b.t, yaw: b.yaw, pitch: b.pitch, r: b.r, fov: b.fov, ...(b.goz ? { goz: 1 as const } : {}), ...(b.kesit?.length ? { kesit: b.kesit } : {}), ...(b.dilim ? { dilim: 1 as const } : {}), ...(b.tam ? { tam: 1 as const } : {}), ...(b.en ? { en: b.en } : {}), ...(b.gun ? { gun: b.gun } : {}) });
const yonler = (k: Kam) => { const c = Math.cos(k.pitch), e: XYZ = [c * Math.cos(k.yaw), c * Math.sin(k.yaw), Math.sin(k.pitch)], u: XYZ = [-Math.sin(k.yaw), Math.cos(k.yaw), 0]; return { e, u, v: V.dis(e, u) }; };
export const aydDuzlemi = (k: Kam): Duzlem => { const { u, v } = yonler(k); return { o: [...k.t], u, v }; };
/** Gözün yeri */
export const gozu = (k: Kam): XYZ => V.art(k.t, yonler(k).e, k.r);

/** Nesnenin üstünde eşit aralıklı noktalar */
export function ornekle(e: El, n = 24): XY[] {
  const l: XY[] = e.k === 'stroke' ? unpackStroke(e.p, e.u).map((q): XY => [q.x, q.y]) : e.k === 'line' || e.k === 'area' || e.k === 'wall' ? ((e.k === 'area' || e.closed) && e.p.length ? [...e.p, e.p[0]] : e.p) : e.k === 'dim' ? [e.a, e.b] : e.k === 'hat' ? hatPlan(e) : [e.at]; if (l.length < 2) return l;
  const s = [0]; for (let i = 1; i < l.length; i++) s.push(s[i - 1] + Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1])); const L = s.at(-1)!; if (!L) return [l[0]]; const out: XY[] = []; let i = 1; for (let k = 0; k < n; k++) { const h = (L * k) / (n - 1); while (i < l.length - 1 && s[i] < h) i++; const d = s[i] - s[i - 1] || 1, t = Math.min(1, Math.max(0, (h - s[i - 1]) / d)); out.push([l[i - 1][0] + (l[i][0] - l[i - 1][0]) * t, l[i - 1][1] + (l[i][1] - l[i - 1][1]) * t]); } return out;
}
/** Çizginin ardında ne var: gözden çıkan ışınların yapıya ilk değdiği yüz ve değdiği yerin kutusu */
export interface Degen { ad: string; /** b:<guid>, e:<id>, zemin */ kim: string; yuz: string; a: XYZ; b: XYZ; n: number }
export function degenler(m: Model, k: Kam, e: El): Degen[] {
  const g = gozu(k), d = aydDuzlemi(k), l = new Map<string, Degen>(); let top = 0;
  for (const p of ornekle(e)) { const y = V.bir(V.cik(uzaya(d, p), g)), h = isabet(m, g, y), z = h ? null : isinKes(g, y, ZEMIN), t = h?.t ?? z?.t; if (t === undefined || t > 2e4) continue; top++; const w = V.art(g, y, t), key = h?.yuz.key ?? 'zemin', o = l.get(key); if (o) { o.n++; o.a = o.a.map((v, i) => Math.min(v, w[i])) as XYZ; o.b = o.b.map((v, i) => Math.max(v, w[i])) as XYZ; } else l.set(key, { ad: h?.yuz.ad ?? 'Zemin', kim: h ? nesnesi(key) : 'zemin', yuz: key.split('|').slice(1).join('|'), a: w, b: [...w], n: 1 }); }
  return [...l.values()].filter((q) => q.n >= top * 0.12).sort((a, b) => b.n - a.n).slice(0, 3).map((q) => ({ ...q, a: q.a.map(Math.round) as XYZ, b: q.b.map(Math.round) as XYZ }));
}
/** Çizilenin kapladığı yer */
export const cizimKutusu = (l: El[]) => boxOf(l.flatMap((e) => ornekle(e, 60)));
/** Kamera kayıtlı bakışta mı; altında görünen de aynı mı: güneş, duvar boyu, açılan dilim */
export const ayniBakis = (a: Kam, b: Kam) => a.t.every((v, i) => Math.abs(v - b.t[i]) < 1) && Math.abs(Math.sin((a.yaw - b.yaw) / 2)) < 1e-3 && Math.abs(a.pitch - b.pitch) < 2e-3 && Math.abs(a.r / b.r - 1) < 2e-3 && Math.abs(a.fov - b.fov) < 0.2 && !!a.goz === !!b.goz && [...(a.kesit ?? [])].sort().join() === [...(b.kesit ?? [])].sort().join() && (a.gun ?? []).join() === (b.gun ?? []).join() && (!!a.goz || !!a.tam === !!b.tam) && ((a.kesit?.length ?? 0) < 2 || !!a.dilim === !!b.dilim);
export type BakisSatir = BakisRec & { /** üstünde aydınger çizimi var */ cizili?: boolean; /** bakışı silinmiş, çizimi duruyor */ oksuz?: boolean };
