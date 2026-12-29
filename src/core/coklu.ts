/**
 * Ayna ve tekrar: bir yüzeydeki çizim uzayda ötelenir ya da aynalanır, vardığı yerdeki yüze oturur.
 * Kopya kendi yüzünün kaydına yazılır; o duvar yerinden oynarsa çizim onunla gider.
 */
import type { BaseModel, Box, El, Hat, XY, XYZ, Yuzey } from './types';
import { boxGrow, boxHit, boxOf, boxUnion, inPoly, r1, unpackStroke } from './geom';
import { donustur } from './donusum';
import { asilKimlik, binaMi } from './govde';
import { bugunkuYuz, duzleme, isabet, normal, uzaya, V, type Duzlem, type Model, type Yuz } from './hacim';
import { hatNok, hatYaz } from './hat';

export interface Esleme { yer: (w: XYZ) => XYZ; yon: (n: XYZ) => XYZ }
export const oteleme = (v: XYZ): Esleme => ({ yer: (w) => V.art(w, v), yon: (n) => n });
/** n·w = c düzlemine göre ayna */
export const aynalama = (n: XYZ, c: number): Esleme => ({ yer: (w) => V.art(w, n, 2 * (c - V.ic(n, w))), yon: (y) => V.art(y, n, -2 * V.ic(n, y)) });
export const tekrar = (y: XYZ, ara: number, adet: number): Esleme[] => Array.from({ length: adet }, (_, i) => oteleme(V.art([0, 0, 0], y, ara * (i + 1))));

/** Çizimin düzlemindeki izi: önizleme ve ölçü bundan alınır */
export function izi(e: El): XY[] {
  switch (e.k) {
    case 'stroke': return unpackStroke(e.p, e.u).map((q) => [q.x, q.y]);
    case 'line': case 'wall': return e.closed ? [...e.p, e.p[0]] : e.p; case 'area': return [...e.p, e.p[0]]; case 'dim': return [e.a, e.b]; case 'note': return [e.at, [e.at[0] + e.s * 3, e.at[1]]];
    case 'furn': case 'img': { const a = (e.r * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), h = 'd' in e ? e.d : e.h; return ([[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]] as XY[]).map(([x, y]) => { const u = (x * e.w) / 2, v = (y * h) / 2; return [e.at[0] + u * c - v * s, e.at[1] + u * s + v * c]; }); }
    default: return [];
  }
}
export const uzayIzi = (e: El, d: Duzlem | null): XYZ[] => (e.k === 'hat' ? hatNok(e) : d ? izi(e).map((p) => uzaya(d, p)) : []);
/** Noktaların bir yöndeki en küçük ve en büyük yeri */
export const araligi = (l: XYZ[], y: XYZ): [number, number] => l.reduce(([a, b], p) => { const q = V.ic(p, y); return [Math.min(a, q), Math.max(b, q)] as [number, number]; }, [Infinity, -Infinity]);
const ortasi = (l: XYZ[]): XYZ => { const o = ([[1, 0, 0], [0, 1, 0], [0, 0, 1]] as XYZ[]).map((y) => { const [a, b] = araligi(l, y); return (a + b) / 2; }); return o as XYZ; };

/** n yönüne bakan ve w'yi içinde tutan yüz. Önce tam o düzlemdeki aranır (duvardaki pencere boşluğu da duvardan sayılır), sonra pay kadar öndeki ve arkadaki. */
export function hedefYuz(m: Pick<Model, 'yuz' | 'bul'>, n: XYZ, w: XYZ, pay = 1.5): Yuz | null {
  let en: { f: Yuz; u: number } | null = null; const dik = Math.abs(n[2]) < 0.7, kutu = new Map<string, { f: Yuz; b: Box }>();
  for (const f of m.yuz) { if (f.bos || f.ser || f.d.ser) continue; const a = normal(f.d); if (V.ic(a, n) < 0.999) continue; const u = Math.abs(V.ic(V.cik(w, f.d.o), a)); if (u > pay) continue; const p = duzleme(f.d, w), ic = f.parca.some((q) => inPoly(p, q)), s = ic ? u : Infinity; if (dik && u <= 1.5 && f.parca.length) { const b = boxOf(f.parca.flat()), k = kutu.get(f.key); kutu.set(f.key, { f, b: k ? boxUnion(k.b, b) : b }); } if (s < (en?.u ?? Infinity) - 1e-6) en = { f, u: s }; }
  if (!en || en.u > 1.5) for (const { f, b } of kutu.values()) { const p = duzleme(f.d, w); if (p[0] > b[0] && p[0] < b[2] && p[1] > b[1] && p[1] < b[3]) { en = { f, u: 0 }; break; } } return en && (m.bul.get(en.f.key) ?? en.f);
}
/** Çizimin tam arkasında, ters yöne bakan en dış yüzün n boyunca yeri: karşı cephe. Pencere boşluğu da duvardan sayılır. */
export function karsiYer(m: Pick<Model, 'yuz'>, n: XYZ, iz: XYZ[]): number | null {
  const F = m.yuz.filter((f) => !f.bos && !f.ser && !f.d.ser && f.parca.length && V.ic(normal(f.d), n) < -0.999).map((f) => ({ d: f.d, q: V.ic(f.d.o, n), b: boxOf(f.parca.flat()), key: f.key })), kutu = new Map<string, (typeof F)[0]>(); for (const f of F) { const k = kutu.get(f.key); if (k) k.b = boxUnion(k.b, f.b); else kutu.set(f.key, f); }
  const say = new Map<number, number>(), adim = Math.max(1, Math.floor(iz.length / 40)); for (let i = 0; i < iz.length; i += adim) { const w = iz[i], c = V.ic(w, n); let en = Infinity; for (const f of kutu.values()) { if (f.q >= c - 20 || f.q >= en) continue; const p = duzleme(f.d, w); if (p[0] > f.b[0] && p[0] < f.b[2] && p[1] > f.b[1] && p[1] < f.b[3]) en = f.q; } if (en < Infinity) say.set(r1(en), (say.get(r1(en)) ?? 0) + 1); }
  return [...say].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] ?? null;
}
export interface Cevre { m: Pick<Model, 'yuz' | 'bul'>; duzlem: (yz: string | undefined) => Duzlem | null; yuzey: (yz: string) => Yuzey | undefined; /** o yöne bakan dış görünüş */ gorunus: (n: XYZ) => Yuz | undefined; /** yüzün kaydı */ ac: (f: Yuz, kay: number) => string; /** yüz yoksa boşta düzlem; plan zeminiyse undefined */ serbest: (n: XYZ, w: XYZ) => string | undefined }
/** Düzlemden düzleme eşlemeyi çizime uygular */
function esle(e: El, f: (p: XY) => XY): El {
  const o = f([0, 0]), x = f([1, 0]), y = f([0, 1]), a: XY = [x[0] - o[0], x[1] - o[1]], b: XY = [y[0] - o[0], y[1] - o[1]], ayna = a[0] * b[1] - a[1] * b[0] < 0, k = ayna ? -1 : 1;
  return donustur(e, { c: [0, 0], a: (Math.atan2(a[1] * k, a[0] * k) * 180) / Math.PI, ayna, t: o });
}
export interface Kopya { e: El; d: Duzlem | null }
/** Çizimlerin kopyaları; kimlikleri ve sıraları yazılırken verilir. pay: karşı cephe tam simetride değilse ne kadar yana bakılır */
export function cokla(els: El[], T: Esleme[], c: Cevre, pay = 1.5): { l: Kopya[]; dusen: number } {
  const l: Kopya[] = []; let dusen = 0;
  for (const t of T) {
    const bosta: { e: El; d0: Duzlem; n: XYZ; w: XYZ }[] = [], hedef = new Map<string, { yz?: string; d: Duzlem; kac: number }>(), koy = (e: El, d0: Duzlem, yz: string | undefined, d: Duzlem) => { const { yz: _y, ...o } = e, y = esle(o as El, (p) => duzleme(d, t.yer(uzaya(d0, p)))); l.push({ e: (yz ? { ...y, yz } : y) as El, d }); };
    for (const e of els) {
      if (e.k === 'hat') { const { bas: _b, son: _s, ...o } = e; l.push({ e: { ...o, p: hatYaz(hatNok(e).map(t.yer)), ...(e.goz ? { goz: t.yer(e.goz).map(r1) as XYZ } : {}) } as Hat, d: null }); continue; }
      const d0 = c.duzlem(e.yz); if (!d0) { dusen++; continue; }
      if (d0.ser) { /* eğri kâğıtta yalnız kâğıdın dik yönünde ötelenir */ const v = V.cik(t.yer(d0.o), d0.o), b = V.ic(v, d0.v); if (V.boy(V.art(v, d0.v, -b)) > 0.05 || V.boy(V.cik(t.yon(d0.v), d0.v)) > 1e-6) { dusen++; continue; } l.push({ e: donustur(e, { c: [0, 0], t: [0, r1(b)] }), d: d0 }); continue; }
      const y = e.yz ? c.yuzey(e.yz) : undefined, kay = y?.d ?? 0, n = t.yon(normal(d0)), w = t.yer(ortasi(uzayIzi(e, d0))), serbest = !!y && !/^[be]:/.test(y.ref), f = serbest ? (y.ref.startsWith('g:') ? c.gorunus(n) : undefined) : hedefYuz(c.m, n, V.art(w, n, -kay), !e.yz && n[2] > 0.9 ? Math.max(pay, 8) : pay), o = t.yer(d0.o), ayni = V.ic(n, normal(d0)) > 0.9999 && Math.abs(V.ic(V.cik(o, d0.o), n)) < 0.5;
      if (ayni && (!e.yz || !f || serbest || (y && bugunkuYuz(c.m as Model, y)?.key === f.key))) { koy(e, d0, e.yz, d0); continue; }
      const yz = f ? c.ac(f, kay) : undefined, d = yz ? c.duzlem(yz) : null; if (!yz || !d) { bosta.push({ e, d0, n, w }); continue; } const h = hedef.get(yz); if (h) h.kac++; else hedef.set(yz, { yz, d, kac: 1 }); koy(e, d0, yz, d);
    }
    // Yüzün kenarından taşan çizgi, öbürlerinin oturduğu yüze gider; hiç yüz yoksa boşta düzleme
    for (const { e, d0, n, w } of bosta) { const h = [...hedef.values()].filter((q) => V.ic(normal(q.d), n) > 0.999 && Math.abs(V.ic(V.cik(w, q.d.o), n)) <= pay + 0.1).sort((a, b) => b.kac - a.kac)[0], yz = h ? h.yz : c.serbest(n, w), d = h ? h.d : c.duzlem(yz); if (d) koy(e, d0, yz, d); else dusen++; }
  }
  return { l, dusen };
}

/** Bütün yapının katları, aşağıdan yukarı. Kot duvarların oturduğu yerdir. */
export function katlari(b: BaseModel | null): { id: string; z: number }[] {
  if (!binaMi(b)) return []; const m = new Map<string, { d: number[]; o: number }>(); for (const g of b!.solids ?? []) { const { level } = asilKimlik(g.guid); if (!level) continue; let z = Infinity; for (let i = 2; i < g.p.length; i += 3) z = Math.min(z, g.p[i]); const k = m.get(level) ?? { d: [], o: Infinity }; m.set(level, k); if (g.kind === 'wall') k.d.push(z); k.o = Math.min(k.o, z); }
  return [...m].map(([id, k]) => ({ id, z: r1(k.d.length ? k.d.sort((a, b) => a - b)[k.d.length >> 1] : k.o) })).sort((a, b) => a.z - b.z);
}
/** Birbirine değen duvarların en büyük öbeği: bahçe duvarı yapıdan sayılmaz */
const obekler = new WeakMap<object, XYZ[]>();
function yapi(m: Pick<Model, 'kati' | 'kutu'>): XYZ[] {
  let l = obekler.get(m.kati); if (l) return l; const D = m.kati.filter((k) => k.s === 'duvar'), K = D.length ? D : m.kati, B = K.map((k) => boxGrow(boxOf(k.p), 4)), ata = K.map((_, i) => i), kok = (i: number): number => (ata[i] === i ? i : (ata[i] = kok(ata[i]))); for (let i = 0; i < K.length; i++) for (let j = 0; j < i; j++) if (kok(i) !== kok(j) && boxHit(B[i], B[j])) ata[kok(i)] = kok(j);
  const g = new Map<number, Box>(); K.forEach((_, i) => { const k = kok(i), b = g.get(k); g.set(k, b ? boxUnion(b, B[i]) : B[i]); }); const en = [...g].sort(([, a], [, b]) => (b[2] - b[0]) * (b[3] - b[1]) - (a[2] - a[0]) * (a[3] - a[1]))[0]?.[0]; l = K.flatMap((k, i) => (kok(i) === en ? k.p.map(([x, y]): XYZ => [x, y, 0]) : [])); if (!l.length && isFinite(m.kutu[0])) l = [[m.kutu[0], m.kutu[1], 0], [m.kutu[2], m.kutu[3], 0]]; obekler.set(m.kati, l); return l;
}
/** Yapının n yönündeki ortası */
export function yapiOrtasi(m: Pick<Model, 'kati' | 'kutu'>, n: XYZ): number { const p = yapi(m); if (!p.length) return 0; const [a, b] = araligi(p, n); return (a + b) / 2; }
/** Görünüş ya da kesit sayfasında, arkadaki yüzeylerin üstündeki çizimler. Önünde bir şey duran çıkmaz. d: sayfanın düzlemi; kes: sayfa kesitse önünde kalan atılır */
export function yansiyanlar(els: El[], d: Duzlem, m: Model, duzlem: (yz: string) => Duzlem | null, kes: boolean): El[] {
  const n = normal(d), t = V.art([0, 0, 0], n, -1), l: El[] = []; if (d.ser) return l;
  for (const e of els) {
    if (e.k !== 'hat' && (!e.yz || ((e.k === 'area' || e.k === 'line' || e.k === 'stroke') && e.h))) continue; const d0 = e.k === 'hat' ? null : duzlem(e.yz!); if (e.k !== 'hat' && (!d0 || d0.ser || V.ic(normal(d0), n) < 0.999)) continue;
    const iz = uzayIzi(e, d0); if (iz.length < 2) continue; const w = ortasi(iz), on = V.ic(V.cik(w, d.o), n); if (kes && on > 0.6) continue; const uzak = kes ? -on + 0.5 : 5000, h = isabet(m, V.art(w, n, uzak), t); if (h && h.t < uzak - 2.5) continue;
    if (e.k === 'hat') l.push({ id: e.id, c: e.c, L: e.L, z: e.z, k: 'line', col: e.col, w: e.w, p: iz.map((p) => duzleme(d, p).map(r1) as XY) } as El); else { const { yz: _y, ...o } = e; l.push(esle(o as El, (p) => duzleme(d, uzaya(d0!, p)))); }
  } return l;
}
