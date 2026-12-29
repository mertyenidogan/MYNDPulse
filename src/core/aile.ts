/**
 * Tefriş aileleri: aynı işi gören nesnenin boyları ve biçimleri. İkili koltuk üçlüye, dört kişilik masa altı kişiliğe
 * tek dokunuşla döner; nesnenin yeri, yönü, BIM kimliği korunur.
 */
import { girme, normDeg, r1, rot } from './geom';
import { item } from './tefris';
import { merdivenDegis, merdivenMi, merdivenPlan, bicimle, yeniMerdiven } from './merdiven';
import type { BaseModel, El, Furn, XY } from './types';

export interface Uye { f: string; w: number; d: number; /** çubukta ve listede yazan boy */ et: string; /** kişi ya da kapak sayısı; yoksa boy yalnız ölçüdür */ n?: number }
export interface Bicim { ad: string; u: Uye[] }
export interface Aile { id: string; b: Bicim[] }

const kisi = (n: number, f: string, w?: number, d?: number): Uye => ({ f, n, et: n + ' kişi', w: w ?? item(f)!.w, d: d ?? item(f)!.d });
const boylar = (f: string, l: (number | [number, number])[], et = (w: number, d: number, c: boolean) => (c ? `${w} × ${d}` : w + ' cm')): Uye[] => l.map((x) => { const [w, d] = Array.isArray(x) ? x : [x, item(f)!.d]; return { f, w, d, et: et(w, d, Array.isArray(x)) }; });
const kapakli = (f: string, en: number, l: number[]): Uye[] => l.map((n) => ({ f, n, w: n * en, d: item(f)!.d, et: n + ' kapak' }));

export const AILELER: Aile[] = [
  { id: 'koltuk', b: [
    { ad: 'Düz', u: [kisi(1, 'koltuk-tekli'), kisi(2, 'koltuk-ikili'), kisi(3, 'koltuk-uclu'), kisi(4, 'koltuk-dortlu')] },
    { ad: 'Köşe', u: [kisi(4, 'koltuk-kose', 240, 170), kisi(5, 'koltuk-kose', 280, 200), kisi(6, 'koltuk-kose', 320, 240)] },
    { ad: 'U', u: [kisi(6, 'koltuk-u', 300, 180), kisi(7, 'koltuk-u', 320, 220), kisi(8, 'koltuk-u', 360, 240)] }] },
  { id: 'yemek', b: [
    { ad: 'Dikdörtgen', u: [2, 4, 6, 8, 10, 12].map((n) => kisi(n, 'masa-' + n)) },
    { ad: 'Başı boş', u: [6, 8, 10].map((n) => kisi(n, `masa-${n}-ince`)) },
    { ad: 'Yuvarlak', u: [2, 4, 5, 6, 8, 10].map((n) => kisi(n, n === 4 ? 'masa-yuvarlak' : 'yuvarlak-' + n)) }] },
  { id: 'toplanti', b: [{ ad: 'Toplantı', u: [6, 8, 10, 12, 14, 16].map((n) => kisi(n, 'toplanti-' + n)) }] },
  { id: 'ofis', b: [{ ad: 'Çalışma', u: [kisi(1, 'ofis-masa'), ...[2, 4, 6, 8].map((n) => kisi(n, 'ofis-' + n))] }] },
  { id: 'yatak', b: [{ ad: 'Yatak', u: [...boylar('yatak-tek', [90, 100, 120]), ...boylar('yatak-cift', [140, 160]), ...boylar('yatak-king', [180, 200])] }] },
  { id: 'gardirop', b: [{ ad: 'Kapaklı', u: kapakli('gardirop', 45, [2, 3, 4, 5, 6, 7, 8]) }, { ad: 'Sürgülü', u: boylar('gardirop-surgulu', [160, 200, 240, 280, 320]) }] },
  { id: 'kitaplik', b: [{ ad: 'Kitaplık', u: boylar('kitaplik', [80, 120, 160, 200, 240, 280]) }] },
  { id: 'vestiyer', b: [{ ad: 'Vestiyer', u: boylar('vestiyer', [90, 130, 170, 215]) }] },
  { id: 'tv', b: [{ ad: 'TV ünitesi', u: boylar('tv-unitesi', [120, 150, 180, 210, 240, 300]) }] },
  { id: 'sehpa', b: [{ ad: 'Dikdörtgen', u: boylar('sehpa', [[90, 50], [110, 60], [130, 70], [150, 80]]) }, { ad: 'Yuvarlak', u: boylar('sehpa-yuvarlak', [[60, 60], [80, 80], [100, 100], [120, 120]], (w) => 'Ø' + w) }] },
  { id: 'lavabo', b: [{ ad: 'Tek', u: boylar('lavabo-dolap', [60, 75, 90, 100, 120]) }, { ad: 'Çift', u: boylar('lavabo-cift', [120, 140, 160, 180]) }] },
  { id: 'dus', b: [{ ad: 'Kare', u: boylar('dus-90', [[80, 80], [90, 90], [100, 100]]) }, { ad: 'Uzun', u: boylar('dus-uzun', [[120, 80], [140, 80], [160, 90]]) }] },
  { id: 'kuvet', b: [{ ad: 'Küvet', u: boylar('kuvet', [[150, 70], [160, 70], [170, 75], [180, 80]]) }] },
  { id: 'buzdolabi', b: [{ ad: 'Buzdolabı', u: boylar('buzdolabi', [[60, 65], [70, 70], [90, 75]]) }] },
  { id: 'tezgah', b: [{ ad: 'Tezgâh', u: boylar('tezgah', [120, 180, 240, 300, 360, 420]) }] },
  { id: 'ada', b: [{ ad: 'Ada', u: boylar('ada', [120, 150, 180, 210, 240, 300]) }] },
  { id: 'kapi', b: [{ ad: 'Tek', u: boylar('kapi', [70, 80, 90, 100, 110]) }, { ad: 'Çift', u: boylar('kapi-cift', [120, 140, 160, 180]) }, { ad: 'Sürme', u: boylar('kapi-surme', [70, 80, 90, 100, 120]) }] },
  { id: 'pencere', b: [{ ad: 'Pencere', u: boylar('pencere', [60, 80, 100, 120, 140, 160, 180, 200, 240, 300]) }] },
];

type Olcu = Pick<Furn, 'f' | 'w' | 'd'>;
const uzak = (a: Olcu, b: Olcu) => Math.abs(a.w - b.w) + Math.abs(a.d - b.d) * 0.5;
export interface Yer { a: Aile; b: number; i: number; u: Uye }
/** Nesnenin ailesi, biçimi ve en yakın boyu */
export function aileBul(f: Olcu): Yer | null {
  let en: Yer | null = null, q = Infinity;
  for (const a of AILELER) a.b.forEach((b, bi) => b.u.forEach((u, i) => { if (u.f === f.f && uzak(u, f) < q) { q = uzak(u, f); en = { a, b: bi, i, u }; } }));
  return en;
}
/** Sandalyesi ayrı nesne olan BIM masası */
const tabla = (f: Olcu) => (f.d < 120 && /^(masa-\d|toplanti)/.test(f.f)) || (f.d < 130 && /^(masa-yuvarlak|yuvarlak)/.test(f.f));
/** Masanın şimdi kaç kişilik olduğu: çevresindeki sandalyeler, yoksa tablanın aldığı kadar */
const tablaKisi = (f: Furn, els: El[]) => gevsekSandalye(f, els).length || 2 * Math.max(1, Math.round(f.w / 70)) + (f.w > 170 ? 2 : 0);
/** Bir küçük ya da bir büyük boy. Ölçüsü elle değişmiş nesnede bir sonraki gerçek boya gider. */
export function komsu(f: Furn, yon: 1 | -1, els: El[]): Uye | null {
  const y = aileBul(f); if (!y) return null; const l = y.a.b[y.b].u, ayni = l.every((u) => u.f === f.f);
  if (tabla(f)) { const n = tablaKisi(f, els); return (yon > 0 ? l.find((u) => u.n! > n) : [...l].reverse().find((u) => u.n! < n)) ?? null; } if (!ayni) return l[y.i + yon] ?? null;
  return (yon > 0 ? l.find((u) => u.w > f.w + 1) : [...l].reverse().find((u) => u.w < f.w - 1)) ?? null;
}

export const kose = (f: Pick<Furn, 'at' | 'r' | 'w' | 'd'>): XY[] => ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([x, y]) => { const q = rot([(x * f.w) / 2, (y * f.d) / 2], f.r); return [f.at[0] + q[0], f.at[1] + q[1]]; });
/** Nesnenin plandaki izi, dışbükey parçalar hâlinde: L ve U koltuğun içindeki boşluk dolu sayılmaz */
export function iz(f: Pick<Furn, 'f' | 'at' | 'r' | 'w' | 'd' | 'mx' | 'mer'>): XY[][] {
  const x = f.w / 2, y = f.d / 2, D = (l: XY[]) => l.map(([a, b]): XY => { const q = rot([f.mx ? -a : a, b], f.r); return [f.at[0] + q[0], f.at[1] + q[1]]; }), R = (a: number, b: number, c: number, d: number) => D([[a, b], [c, b], [c, d], [a, d]]);
  if (f.mer) return merdivenPlan(f.f, f.mer).parca.map(D);
  if (f.f === 'koltuk-kose' || f.f === 'koltuk-u') { const g = Math.min(92, f.d * 0.6), l = [R(-x, y - g, x, y), R(-x, -y, -x + g, y - g)]; if (f.f === 'koltuk-u') l.push(R(x - g, -y, x, y - g)); return l; }
  if (/yuvarlak/.test(f.f)) return [D(Array.from({ length: 16 }, (_, i): XY => [x * Math.cos((i * Math.PI) / 8), y * Math.sin((i * Math.PI) / 8)]))];
  return [kose(f)];
}
const duvarKose = (a: XY, b: XY, t: number): XY[] => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = (-(b[1] - a[1]) / l) * (t / 2), y = ((b[0] - a[0]) / l) * (t / 2); return [[a[0] + x, a[1] + y], [b[0] + x, b[1] + y], [b[0] - x, b[1] - y], [a[0] - x, a[1] - y]]; };
/** Nesnenin çarpabileceği her şey: duvar, kolon, öteki tefriş */
export function engeller(els: El[], base: BaseModel | null, haric: Set<string>): XY[][] {
  const o: XY[][] = []; for (const w of base?.walls ?? []) o.push(duvarKose(w.a, w.b, w.t)); for (const k of base?.columns ?? []) if (k.outline.length > 2) o.push(k.outline);
  for (const e of els) { if (haric.has(e.id)) continue; if (e.k === 'wall') { const p = e.closed ? [...e.p, e.p[0]] : e.p; for (let i = 1; i < p.length; i++) o.push(duvarKose(p[i - 1], p[i], e.t)); } else if (e.k === 'furn') { const t = item(e.f); if (!t?.bosluk && !['otopark', 'agac', 'donus-150'].includes(e.f)) o.push(...iz(e)); } }
  return o;
}
/** Tablası ayrı gelen masanın çevresindeki ayrı sandalyeler */
export function gevsekSandalye(f: Furn, els: El[]): Furn[] {
  if (!tabla(f)) return []; return els.filter((e): e is Furn => { if (e.k !== 'furn' || e.f !== 'sandalye' || e.id === f.id) return false; const q = rot([e.at[0] - f.at[0], e.at[1] - f.at[1]], -f.r); return Math.abs(q[0]) < f.w / 2 + 55 && Math.abs(q[1]) < f.d / 2 + 55; });
}

/**
 * Nesneyi ailenin başka boyuna çevirir. Duvara yaslanan nesnenin arkası yerinde kalır; genişlerken yandaki duvara ya da
 * dolaba girmeyen taraf seçilir. sikisik: en iyi yerde bile kaç cm çakıştığı.
 */
export function cevir(f: Furn, u: Uye, els: El[], base: BaseModel | null, kat = 300): { yeni: Furn; silinen: Furn[]; sikisik: number } {
  if (merdivenMi(u.f)) { const { lab: _l, ...o } = f; return { yeni: f.mer ? merdivenDegis(o, u.f, bicimle(u.f, f.mer)) : merdivenYeni(o, u.f, kat), silinen: [], sikisik: 0 }; }
  const y = aileBul(f), silinen = gevsekSandalye(f, els), ayniBicim = !!y && y.a.b[y.b].u.includes(u) && !tabla(f); let w = u.w, d = u.d;
  // Elle ya da BIM'de verilmiş ölçü farkı yeni boya taşınır: 95 derinliğindeki koltuk 95 kalır
  if (y && ayniBicim && u.f !== f.f) { const k = f.w / y.u.w; if (Math.abs(k - 1) > 0.01 && k > 0.8 && k < 1.25) w = Math.round((u.w * k) / 5) * 5; if (Math.abs(f.d - y.u.d) < 30) d = r1(u.d + f.d - y.u.d); } else if (y && ayniBicim && Math.abs(f.d - y.u.d) < 30) d = r1(u.d + f.d - y.u.d);
  const t = item(u.f), sabitArka = !!(t?.duvar || t?.bosluk), dw = (w - f.w) / 2, dd = (d - f.d) / 2, eng = engeller(els, base, new Set([f.id, ...silinen.map((s) => s.id)])), eski = iz(f), gir = (p: XY[][], e: XY[]) => Math.max(...p.map((q) => girme(q, e))), once = eng.map((e) => gir(eski, e));
  const yan = (s: number) => { const q = rot([s * 8, 0], f.r), k = eski.map((p) => p.map(([X, Y]): XY => [X + q[0], Y + q[1]])); return eng.some((e, i) => gir(k, e) > once[i] + 1); }, sol = yan(-1), sag = yan(1);
  const xs = t?.bosluk ? [0] : sol && !sag ? [dw, 0, -dw] : sag && !sol ? [-dw, 0, dw] : [0, dw, -dw], ys = sabitArka ? [-dd] : [0, dd, -dd];
  let en = { at: f.at, s: Infinity, m: 0 }; for (const oy of ys) for (const ox of xs) { const q = rot([ox, oy], f.r), at: XY = [r1(f.at[0] + q[0]), r1(f.at[1] + q[1])]; let s = 0, m = 0; if (!t?.bosluk) { const k = iz({ f: u.f, at, r: f.r, w, d, mx: f.mx }); eng.forEach((e, i) => { const v = Math.max(0, gir(k, e) - once[i] - 1); s += v; m = Math.max(m, v); }); } if (s < en.s - 0.5) en = { at, s, m }; }
  const { lab, mer: _m, ...o } = f; return { yeni: { ...o, ...(lab && u.f === f.f ? { lab } : {}), f: u.f, w, d, at: en.at, r: normDeg(f.r) }, silinen, sikisik: Math.round(en.m) };
}
/** Ölçülü merdivene döner; yeri ortasından korunur */
export function merdivenYeni<T extends Pick<Furn, 'f' | 'w' | 'd'>>(e: T, f: string, h = 300): T & { mer: NonNullable<Furn['mer']> } { const mer = yeniMerdiven(f, h > 100 && h < 1500 ? h : 300), p = merdivenPlan(f, mer); return { ...e, f, mer, w: p.w, d: p.d }; }
/** Tutamaçla genişletilen koltuk ya da masa en yakın kişi sayısına oturur */
export function boyaOturt(once: Furn, simdi: Furn): Furn {
  const y = aileBul(once); if (!y || tabla(once) || Math.abs(simdi.w - once.w) < 1) return simdi; const l = y.a.b[y.b].u; if (l.every((u) => u.f === l[0].f)) return simdi;
  const k = once.w / y.u.w, o = k > 0.8 && k < 1.25 ? k : 1; let en = y.u; for (const u of l) if (Math.abs(u.w * o - simdi.w) < Math.abs(en.w * o - simdi.w)) en = u; if (en.f === simdi.f) return simdi; const { lab: _l, ...s } = simdi; return { ...s, f: en.f };
}
/** Çubuktaki boy yazısı: ölçüsü elle değişmişse gerçek ölçü */
export const boyYazi = (f: Furn, els: El[]) => { const y = aileBul(f); if (!y) return ''; const g = gevsekSandalye(f, els).length; if (g) return g + ' kişi'; if (tabla(f)) return Math.round(f.w) + ' cm'; return y.u.n || Math.abs(y.u.w - f.w) < 1 ? y.u.et : Math.round(f.w) + ' cm'; };
