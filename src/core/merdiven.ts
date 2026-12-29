/**
 * Ölçülü merdiven. Biçimi nesnenin kodu söyler (merdiven, -l, -u, -uc, -doner), ölçüleri `mer` alanı taşır.
 *
 * Yerel koordinat: çıkış ilk kolun alt kenarından +Y'ye doğru başlar, dönüşler sağadır (sola dönen merdiven aynalanır).
 * n rıhtlı kolda n-1 basamak vardır; sahanlık bir basamak, dönel köşe üç basamak sayılır.
 */
import { boxOf, deg, r1, rad, rot } from './geom';
import type { Prim, Sym } from './tefris';
import type { Furn, Merdiven, XY } from './types';

export const MERDIVENLER = [
  { f: 'merdiven', ad: 'Düz' }, { f: 'merdiven-l', ad: 'L' }, { f: 'merdiven-u', ad: 'U' }, { f: 'merdiven-uc', ad: 'Üç kollu' }, { f: 'merdiven-doner', ad: 'Döner' },
] as const;
export const merdivenMi = (f: string) => MERDIVENLER.some((m) => m.f === f);

const sinir = (v: number, a: number, b: number) => Math.max(a, Math.min(Math.max(a, b), v));
/** Dönel basamaklı köşelerin sahanlığa göre fazladan kattığı rıht */
const ek = (f: string, m: Merdiven) => (!m.don ? 0 : f === 'merdiven-l' ? 2 : f === 'merdiven-u' ? 5 : f === 'merdiven-uc' ? 4 : 0);
const enAz = (f: string, m: Merdiven) => ek(f, m) + (f === 'merdiven-l' || f === 'merdiven-u' ? 4 : f === 'merdiven-uc' ? 6 : 2);

/** Konforlu başlangıç: rıht 17,5'i geçmez, 2R+B 60-64 arasında kalır */
export function yeniMerdiven(f: string, h = 300): Merdiven {
  const n = Math.ceil(h / 17.5 - 1e-6);
  if (f === 'merdiven-doner') { const m = { h, n, b: 28, g: 100, ic: 15 }; return { ...m, a: donusu(m, 27.5) }; }
  return { h, n, b: 28, g: f === 'merdiven' ? 120 : 110, ...(f === 'merdiven-u' ? { bo: 10 } : {}) };
}
/** Biçim değişince ortak ölçüler kalır */
export function bicimle(f: string, m: Merdiven): Merdiven {
  const y = yeniMerdiven(f, m.h), { h, n, b, g, kes } = m; return { ...y, h, n, ...(f === 'merdiven-doner' ? {} : { b, g }), ...(kes === 0 ? { kes: 0 as const } : {}) };
}

/** Eksik ve sınır dışı değerleri tamamlar */
function tam(f: string, m: Merdiven) {
  const n = Math.round(sinir(m.n, enAz(f, m), 80)), b = sinir(m.b, 15, 60), g = sinir(m.g, 50, 600), don = !!m.don && f !== 'merdiven' && f !== 'merdiven-doner', kalan = n - ek(f, m);
  let kol: number[];
  if (f === 'merdiven') kol = m.sh ? [Math.round(sinir(m.k ?? Math.ceil(n / 2), 2, n - 2)), 0] : [n];
  else if (f === 'merdiven-uc') { const k2 = Math.round(sinir(m.k2 ?? Math.max(2, Math.round(kalan * 0.24)), 2, kalan - 4)), k = Math.round(sinir(m.k ?? Math.ceil((kalan - k2) / 2), 2, kalan - k2 - 2)); kol = [k, k2, kalan - k2 - k]; }
  else if (f === 'merdiven-doner') kol = [n];
  else { const k = Math.round(sinir(m.k ?? Math.ceil(kalan / 2), 2, kalan - 2)); kol = [k, kalan - k]; }
  if (f === 'merdiven' && m.sh) kol[1] = n - kol[0];
  return { h: sinir(m.h, 20, 2000), n, b, g, don, kol, bo: sinir(m.bo ?? 10, 0, 1000), sh: don ? g : Math.max(f === 'merdiven' ? 60 : 50, m.sh ?? g), ic: sinir(m.ic ?? 10, 0, 1500), a: sinir(m.a ?? 330, 30, 540), kes: m.kes !== 0 };
}

interface Plan { w: number; d: number; o: Prim[]; i: Prim[]; /** dışbükey parçalar, yerel */ parca: XY[][]; /** basamak ve sahanlıklar; n: kaçıncı rıhtın üstünde */ ba: { p: XY[]; n: number }[]; /** çıkış hattı, aşağıdan yukarı */ yol: XY[]; /** ilk basamağın dış köşesi: ölçü değişince yerinde kalır */ bas: XY; /** ölçü yazısının yeri ve açısı */ yazi: { at: XY; r: number; en: number } }
const L = (a: XY, b: XY): Prim => ['l', a[0], a[1], b[0], b[1]];
const kutu = (x0: number, y0: number, x1: number, y1: number): XY[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

function ham(f: string, m: Merdiven): Omit<Plan, 'w' | 'd'> {
  const t = tam(f, m), { g, b, kol, bo, sh, n } = t, i: Prim[] = [], parca: XY[][] = [], ba: Plan['ba'] = [], kesR = Math.round(120 / (t.h / n));
  if (f === 'merdiven-doner') {
    const R = t.ic + g, A = t.a / (n - 1), q = (r: number, a: number): XY => [r * Math.cos(rad(180 - a)), r * Math.sin(rad(180 - a))], son = Math.min(t.a, 360), tamDaire = t.a >= 360, S = Math.max(6, Math.ceil(son / 6)), dis = Array.from({ length: S + 1 }, (_, k) => q(R, (son * k) / S)), ic = Array.from({ length: S + 1 }, (_, k) => q(t.ic, (son * k) / S)).reverse();
    for (let k = tamDaire ? 0 : 1; k < n - 1 && A * k < 359.9; k++) i.push(L(q(t.ic, A * k), q(R, A * k)));
    const o: Prim[] = tamDaire ? [['c', 0, 0, R], ...(t.ic > 0.5 ? [['c', 0, 0, t.ic] as Prim] : [])] : [['p', (t.ic > 0.5 ? [...dis, ...ic] : [...dis, [0, 0] as XY]).flat(), 1]]; if (!tamDaire && t.ic > 0.5 && t.ic <= 20) o.push(['c', 0, 0, t.ic]);
    // Çakışma için: turun çoğunu dönen merdiven dolu daire, ötekiler 15°'lik dilimler
    if (son >= 270) parca.push(Array.from({ length: 24 }, (_, k) => q(R, k * 15))); else for (let k = 0, S = Math.ceil(son / 15); k < S; k++) parca.push([q(R, (son * k) / S), q(R, (son * (k + 1)) / S), q(t.ic, (son * (k + 1)) / S), q(t.ic, (son * k) / S)]);
    for (let k = 0; k < n - 1; k++) { const s = Math.max(1, Math.ceil(A / 12)), d = Array.from({ length: s + 1 }, (_, j) => A * (k + j / s)); ba.push({ p: [...d.map((a) => q(R, a)), ...(t.ic > 0.5 ? d.map((a) => q(t.ic, a)).reverse() : [[0, 0] as XY])], n: k + 1 }); }
    const rh = yurume(t.ic, g), bit = Math.min(t.a, 350), yol = Array.from({ length: 41 }, (_, k) => q(rh, A / 2 + ((bit - A / 2) * k) / 40));
    if (t.kes && kesR < n - 2 && A * kesR < 340) for (const s of [0, 4]) i.push(L(q(t.ic, A * kesR + s - 5), q(R, A * kesR + s + 5)));
    const y = q(t.ic + g * (t.ic < 40 ? 0.3 : 0.75), A * 2.5); return { o, i, parca, ba, yol, bas: q(R, 0), yazi: { at: y, r: 0, en: 0 } };
  }
  /** kol: başlangıç kenarının sol ucu, çıkış yönü, sağ yön; basla: ilk rıhtın sırası */
  const kollar: { p: XY; u: XY; v: XY; c: number; basla: number }[] = [], ileri = (p: XY, u: XY, s: number): XY => [p[0] + u[0] * s, p[1] + u[1] * s];
  const ekle = (p: XY, u: XY, v: XY, rihtN: number, basla: number, ilk: boolean, son: boolean) => {
    const c = rihtN - 1; kollar.push({ p, u, v, c, basla }); for (let j = ilk ? 1 : 0; j <= (son ? c - 1 : c); j++) { const a = ileri(p, u, j * b); i.push(L(a, ileri(a, v, g))); }
    for (let j = 0; j < c; j++) { const a = ileri(p, u, j * b), d = ileri(p, u, (j + 1) * b); ba.push({ p: [a, d, ileri(d, v, g), ileri(a, v, g)], n: basla + j + (ilk ? 1 : 0) }); }
    const e = ileri(p, u, c * b); if (c > 0) parca.push([p, e, ileri(e, v, g), ileri(p, v, g)]);
  };
  const Y: XY = [0, 1], X: XY = [1, 0], ey: XY = [0, -1], ex: XY = [-1, 0], y1 = (kol[0] - 1) * b, T3 = g * Math.tan(rad(30)); let o: Prim[], yol: XY[];
  ekle([0, 0], Y, X, kol[0], 0, true, f === 'merdiven' && kol.length === 1);
  /** Dönel köşe: iç köşeden çıkan iki basamak çizgisi */
  const donel1 = (x: number) => i.push(L([x, y1], [x - g, y1 + T3]), L([x, y1], [x - T3, y1 + g])), donel2 = (x: number) => i.push(L([x, y1], [x + T3, y1 + g]), L([x, y1], [x + g, y1 + T3]));
  /** Köşenin üç basamağı; orta: U'da iki kolun arasındaki dilim */
  const kose1 = (x: number, k: number, orta = 0) => ba.push({ p: [[x, y1], [x - g, y1 + T3], [x - g, y1]], n: k }, { p: [[x, y1], [x - T3, y1 + g], [x - g, y1 + g], [x - g, y1 + T3]], n: k + 1 }, { p: orta ? [[x, y1], [x + orta, y1], [x + orta, y1 + g], [x - T3, y1 + g]] : [[x, y1], [x, y1 + g], [x - T3, y1 + g]], n: k + 2 });
  const kose2 = (x: number, k: number, orta = 0) => ba.push({ p: orta ? [[x, y1], [x + T3, y1 + g], [x - orta, y1 + g], [x - orta, y1]] : [[x, y1], [x + T3, y1 + g], [x, y1 + g]], n: k }, { p: [[x, y1], [x + g, y1 + T3], [x + g, y1 + g], [x + T3, y1 + g]], n: k + 1 }, { p: [[x, y1], [x + g, y1], [x + g, y1 + T3]], n: k + 2 });
  if (f === 'merdiven') {
    const top = kol.length === 1 ? y1 : y1 + sh + (kol[1] - 1) * b; if (kol.length > 1) { parca.push(kutu(0, y1, g, y1 + sh)); ba.push({ p: kutu(0, y1, g, y1 + sh), n: kol[0] }); ekle([0, y1 + sh], Y, X, kol[1], kol[0] + 1, false, true); }
    o = [['r', 0, 0, g, top]]; yol = [[g / 2, b / 2], [g / 2, top]];
  } else if (f === 'merdiven-l') {
    const son = g + (kol[1] - 1) * b; parca.push(kutu(0, y1, g, y1 + g)); if (t.don) { donel1(g); kose1(g, kol[0]); } else ba.push({ p: kutu(0, y1, g, y1 + g), n: kol[0] }); ekle([g, y1 + g], X, ey, kol[1], kol[0] + (t.don ? 3 : 1), false, true);
    o = [['p', [0, 0, 0, y1 + g, son, y1 + g, son, y1, g, y1, g, 0], 1]]; yol = [[g / 2, b / 2], [g / 2, y1 + g / 2], [son, y1 + g / 2]];
  } else if (f === 'merdiven-u') {
    const W = 2 * g + bo, y2 = y1 - (kol[1] - 1) * b; parca.push(kutu(0, y1, W, y1 + sh)); if (t.don) { donel1(g); donel2(g + bo); i.push(L([g + bo / 2, y1], [g + bo / 2, y1 + sh])); kose1(g, kol[0], bo / 2); kose2(g + bo, kol[0] + 3, bo / 2); } else ba.push({ p: kutu(0, y1, W, y1 + sh), n: kol[0] }); ekle([W, y1], ey, ex, kol[1], kol[0] + (t.don ? 6 : 1), false, true);
    o = [['p', [0, 0, 0, y1 + sh, W, y1 + sh, W, y2, g + bo, y2, g + bo, y1, g, y1, g, 0], 1]]; yol = [[g / 2, b / 2], [g / 2, y1 + sh / 2], [W - g / 2, y1 + sh / 2], [W - g / 2, y2]];
  } else {
    const x2 = g + (kol[1] - 1) * b, W = x2 + g, T = y1 + g, y3 = y1 - (kol[2] - 1) * b, k1 = kol[0] + (t.don ? 3 : 1); parca.push(kutu(0, y1, g, T), kutu(x2, y1, W, T)); if (t.don) { donel1(g); donel2(x2); kose1(g, kol[0]); kose2(x2, k1 + kol[1] - 1); } else ba.push({ p: kutu(0, y1, g, T), n: kol[0] }, { p: kutu(x2, y1, W, T), n: k1 + kol[1] - 1 });
    ekle([g, T], X, ey, kol[1], k1, false, false); ekle([W, y1], ey, ex, kol[2], k1 + kol[1] + (t.don ? 2 : 0), false, true);
    o = [['p', [0, 0, 0, T, W, T, W, y3, x2, y3, x2, y1, g, y1, g, 0], 1]]; yol = [[g / 2, b / 2], [g / 2, y1 + g / 2], [W - g / 2, y1 + g / 2], [W - g / 2, y3]];
  }
  if (t.kes) { const k = kollar.find((q) => kesR >= q.basla && kesR < q.basla + q.c) ?? (n > kesR ? kollar.find((q) => q.basla > kesR && q.c > 2) : undefined); if (k && k.c > 2) { const s = Math.min(b, g * 0.2), j = sinir(kesR - k.basla, 1, k.c - 1.6) * b; for (const kay of [0, 8]) i.push(L(ileri(ileri(k.p, k.u, j + kay - s * 0.6), k.v, 0), ileri(ileri(k.p, k.u, j + kay + s), k.v, g))); } }
  const ilkY = Math.min(y1, 9 * b); return { o, i, parca, ba, yol, bas: [0, 0], yazi: { at: [g * 0.24, ilkY / 2], r: 90, en: ilkY } };
}
/** Basışın ölçüldüğü yarıçap: dar göbekli döner merdivende dışa doğru üçte iki, geniş kavislide kol ortası */
const yurume = (ic: number, g: number) => ic + g * (ic < 40 ? 2 / 3 : 0.5);

const bellek = new Map<string, Plan>();
/** Merkezi sınır kutusunun ortasında olan plan */
export function merdivenPlan(f: string, m: Merdiven): Plan {
  const key = f + JSON.stringify(m), v = bellek.get(key); if (v) return v;
  const h = ham(f, m), n = h.o.flatMap((p): XY[] => (p[0] === 'c' ? [[p[1] - p[3], p[2] - p[3]], [p[1] + p[3], p[2] + p[3]]] : p[0] === 'r' ? [[p[1], p[2]], [p[3], p[4]]] : p[0] === 'p' ? p[1].reduce<XY[]>((a, _, k, l) => (k % 2 ? a : [...a, [l[k], l[k + 1]]]), []) : [])), q = boxOf(n), cx = (q[0] + q[2]) / 2, cy = (q[1] + q[3]) / 2, K = ([x, y]: XY): XY => [x - cx, y - cy];
  const kay = (p: Prim): Prim => { switch (p[0]) { case 'l': return L(K([p[1], p[2]]), K([p[3], p[4]])); case 'r': return ['r', p[1] - cx, p[2] - cy, p[3] - cx, p[4] - cy]; case 'c': return ['c', p[1] - cx, p[2] - cy, p[3]]; case 'p': return ['p', p[1].map((x, k) => x - (k % 2 ? cy : cx)), p[2]]; default: return p; } };
  const yol = h.yol.map(K), [s0, s1] = [yol.at(-2)!, yol.at(-1)!], u = Math.atan2(s1[1] - s0[1], s1[0] - s0[0]), ok = (k: number): XY => [s1[0] - 15 * Math.cos(u + k * 0.42), s1[1] - 15 * Math.sin(u + k * 0.42)];
  const r: Plan = { w: r1(q[2] - q[0]), d: r1(q[3] - q[1]), o: h.o.map(kay), i: [...h.i.map(kay), ['c', yol[0][0], yol[0][1], 4], ['p', yol.flat(), 0], ['p', [...ok(1), ...s1, ...ok(-1)], 0]], parca: h.parca.map((p) => p.map(K)), ba: h.ba.map((q) => ({ p: q.p.map(K), n: q.n })).sort((a, b) => a.n - b.n), yol, bas: K(h.bas), yazi: { ...h.yazi, at: K(h.yazi.at) } };
  if (bellek.size > 400) bellek.clear(); bellek.set(key, r); return r;
}
/** Basamakların plandaki yeri ve üst kotu, yerel koordinatta; r: rıht yüksekliği. Ölçüsü bilinmeyen merdiven, planda göründüğü gibi varsayılan ölçüyle kurulur. */
export function basamaklar(e: Pick<Furn, 'f' | 'w' | 'd' | 'mer'>, kat = 300): { p: XY[]; z: number; r: number }[] {
  if (e.mer) { const t = tam(e.f, e.mer), r = t.h / t.n; return merdivenPlan(e.f, e.mer).ba.map((b) => ({ p: b.p, z: b.n * r, r })); }
  const m: Merdiven = e.f === 'merdiven' ? { ...yeniMerdiven(e.f, kat), g: e.w } : yeniMerdiven(e.f, kat); if (e.f === 'merdiven') { m.n = Math.max(3, Math.round(e.d / 28) + 1); m.b = e.d / (m.n - 1); }
  const p = merdivenPlan(e.f, m), x = e.w / p.w, y = e.d / p.d, r = kat / m.n; return p.ba.map((b) => ({ p: b.p.map(([a, c]): XY => [a * x, c * y]), z: b.n * r, r }));
}
export const merdivenSembol = (f: string, m: Merdiven): Sym => { const p = merdivenPlan(f, m); return { o: p.o, i: p.i }; };
/** Ölçüsü yalnız en ve boyla bilinen merdiven (BIM, eski kayıt, kütüphane resmi): varsayılan plan kutuya oturur */
export function merdivenKutuda(f: string, w: number, d: number): Sym {
  if (f === 'merdiven') { const n = Math.max(3, Math.round(d / 28) + 1); return merdivenSembol(f, { h: n * 17, n, b: d / (n - 1), g: w }); }
  const p = merdivenPlan(f, yeniMerdiven(f)), x = w / p.w, y = d / p.d, k = Math.min(x, y), c = (q: Prim): Prim => { switch (q[0]) { case 'l': return ['l', q[1] * x, q[2] * y, q[3] * x, q[4] * y]; case 'c': return ['c', q[1] * x, q[2] * y, q[3] * k]; case 'r': return ['r', q[1] * x, q[2] * y, q[3] * x, q[4] * y]; case 'p': return ['p', q[1].map((v, i) => v * (i % 2 ? y : x)), q[2]]; default: return q; } };
  return { o: p.o.map(c), i: p.i.map(c) };
}

export interface Bilgi { /** rıht yüksekliği */ r: number; /** basış; dönerde yürüme hattında */ b: number; /** 2R + B */ kural: number; kol: number[]; n: number; uyari: string[]; yazi: string; /** dönerde kolun ortasındaki basış */ orta?: number; dar?: number }
const s1 = (v: number) => String(r1(v)).replace('.', ',');
export function merdivenBilgi(f: string, m: Merdiven): Bilgi {
  const t = tam(f, m), r = t.h / t.n, doner = f === 'merdiven-doner', yay = (R: number) => 2 * R * Math.sin(rad(t.a / (t.n - 1) / 2)), b = doner ? yay(yurume(t.ic, t.g)) : t.b, kural = 2 * r + b, u: string[] = [];
  if (r > 18.05) u.push(`Rıht ${s1(r)} cm: 18’den yüksek, dik gelir.`); else if (r < 13) u.push(`Rıht ${s1(r)} cm: çok alçak.`);
  if (b < 26.95) u.push(`Basış ${s1(b)} cm: 27’den dar.`);
  if (kural < 59.95 || kural > 64.05) u.push(`2R + B = ${s1(kural)}: 60–64 aralığının dışında.`);
  const uz = Math.max(...t.kol); if (!doner && uz > 18) u.push(`Bir kolda ${uz} rıht var; araya sahanlık düşün.`);
  if (!doner && f !== 'merdiven' && t.sh < t.g - 0.5) u.push(`Sahanlık (${s1(t.sh)}) koldan (${s1(t.g)}) dar.`);
  if (doner && t.a > 360) u.push('Bir turdan fazla: üst basamaklar alttakinin üstüne gelir, baş yüksekliğine bak.');
  return { r, b, kural, kol: t.kol, n: t.n, uyari: u, yazi: `${t.n} × ${s1(r)} / ${s1(b)}`, ...(doner ? { orta: yay(t.ic + t.g / 2), dar: yay(t.ic) } : {}) };
}

/** Biçimi ya da ölçüsü değişen merdiven: ilk basamağın dış köşesi yerinden oynamaz */
export function merdivenDegis<T extends Pick<Furn, 'f' | 'at' | 'r' | 'w' | 'd' | 'mx' | 'mer'>>(e: T, f: string, m: Merdiven): T {
  const p = merdivenPlan(f, m), eski: XY = e.mer ? merdivenPlan(e.f, e.mer).bas : [-e.w / 2, -e.d / 2], c = ([x, y]: XY) => rot([e.mx ? -x : x, y], e.r), a = c(eski), b = c(p.bas);
  return { ...e, f, mer: m, w: p.w, d: p.d, at: [r1(e.at[0] + a[0] - b[0]), r1(e.at[1] + a[1] - b[1])] };
}
/** Kutusu tutamaçtan w × d'ye çekilen merdiven: en kolu, boy basışı ya da kolların rıht dağılımını değiştirir */
export function merdivenCek(f: string, m: Merdiven, w: number, d: number): Merdiven {
  const p = merdivenPlan(f, m), t = tam(f, m), enCok = Math.abs(w - p.w) >= Math.abs(d - p.d), y5 = (v: number) => Math.round(v * 2) / 2, kalan = t.n - ek(f, m), boy = p.d;
  if (f === 'merdiven') return enCok ? { ...m, g: sinir(Math.round(w), 50, 600) } : { ...m, b: sinir(y5((d - (m.sh ? t.sh : 0)) / (t.n - (m.sh ? 2 : 1))), 22, 45) };
  if (f === 'merdiven-l') { const k = enCok ? kalan - Math.round((w - t.g) / t.b) - 1 : Math.round((d - t.g) / t.b) + 1; return { ...m, k: sinir(k, 2, kalan - 2) }; }
  if (f === 'merdiven-u') { const uz = Math.max(...t.kol) - 1; return enCok ? { ...m, g: sinir(Math.round((w - t.bo) / 2), 50, 600), ...(m.sh !== undefined ? { sh: Math.max(m.sh, Math.round((w - t.bo) / 2)) } : {}) } : { ...m, b: sinir(y5((d - t.sh) / uz), 22, 45) }; }
  if (f === 'merdiven-uc') { if (enCok) { const k2 = sinir(Math.round((w - 2 * t.g) / t.b) + 1, 2, kalan - 4); return { ...m, k2, k: Math.ceil((kalan - k2) / 2) }; } const k = sinir(Math.round((d - t.g) / t.b) + 1, 2, Math.floor((kalan - 2) / 2)); return { ...m, k, k2: kalan - 2 * k }; }
  return { ...m, g: sinir(Math.round((t.ic + t.g) * (enCok ? w / p.w : d / boy) - t.ic), 50, 600) };
}
/** Döner merdivende istenen basışı veren toplam dönüş */
export const donusu = (m: Merdiven, b: number) => r1(sinir(2 * deg(Math.asin(sinir(b / (2 * yurume(m.ic ?? 10, m.g)), 0, 0.9))) * (m.n - 1), 30, 540));
/** Yazılan ya da dışa verilen ölçüler */
export const merdivenOzet = (f: string, m: Merdiven) => { const t = tam(f, m), q = merdivenBilgi(f, m); return { shape: ({ merdiven: 'straight', 'merdiven-l': 'L', 'merdiven-u': 'U', 'merdiven-uc': 'three-flight', 'merdiven-doner': 'spiral' } as Record<string, string>)[f], height: r1(t.h), risers: t.n, riser: Math.round(q.r * 100) / 100, tread: r1(q.b), width: r1(t.g), ...(f === 'merdiven-doner' ? { turn: r1(t.a), inner: t.ic } : { flights: t.kol, winders: t.don }), ...(f === 'merdiven-u' ? { gap: t.bo } : {}), ...(f === 'merdiven-u' || m.sh ? { landing: r1(t.sh) } : {}) }; };
