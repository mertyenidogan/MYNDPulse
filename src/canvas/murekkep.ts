/**
 * Mürekkep: kalem çizgisinin biçimi.
 * Canlı çizgi parça parça eklenir, bitmiş çizgi aynı parçaların birleşimidir; kalem kalkınca çizgi yer değiştirmez.
 * Nokta düzeltmesi (streamline) yoktur: düzeltme mürekkebi kalem ucunun gerisinde bırakır.
 */
import type { Stroke } from '../core/types';
import type { PP } from '../core/geom';
import { DUZEY, UZAK, kapsam, kuruBoya, type DokuAd } from './doku';

export type Mod = Stroke['m'];
interface Uc {
  /** bütün çizginin örtücülüğü */ ortu: number;
  /** alttakiyle çarpılır: boya altındaki çizgiyi kapatmaz */ carp?: 1;
  /** yarıçap / kalınlık; p basınç, e yatıklık 0-1 */ r: (p: number, e: number) => number;
  /** kuru kalem: doku, dokunun sıklığı, basınca göre düzey, iç içe halkalar [yarıçap oranı, düzey farkı] */ kuru?: { doku: DokuAd; sik: number; duzey: (p: number, e: number) => number; halka: [number, number][]; /** kâğıt rengine karışma */ acik: number };
  /** kenarın dalgalanması */ titrek?: number;
  /** kesik uç: açı (derece) ve ucun kalınlığa oranı */ kesik?: [number, number];
  /** kuruyunca kenarı koyulaşır */ sulu?: 1;
  /** eğri köşeden en çok bu kadar uzaklaşır */ sapma: number;
  /** fare ve parmakta basınç yerine hız */ hizli?: [number, number];
}
const UC: Record<Mod, Uc> = {
  kalem: { ortu: 1, r: (p) => 0.15 + 0.95 * p, sapma: 0.25 },
  kursun: { ortu: 1, r: (p, e) => 0.46 * (0.46 + 1.12 * p) * (1 + 5 * e), sapma: 0.25, hizli: [0.68, 0.36], kuru: { doku: 'ince', sik: 0.5, duzey: (p, e) => 2.8 + 6 * Math.pow(p, 0.8) - 3.8 * e, halka: [[1, -1.6], [0.62, 0]], acik: 0.2 } },
  kara: { ortu: 1, r: (p, e) => 0.5 * (0.35 + 1.35 * p) * (1 + 4.5 * e), sapma: 0.25, hizli: [0.72, 0.34], titrek: 0.1, kuru: { doku: 'ince', sik: 0.78, duzey: (p, e) => 2.4 + 6.6 * Math.pow(p, 0.75) - 3 * e, halka: [[1.12, -3], [0.86, -0.8], [0.52, 0.6]], acik: 0.05 } },
  komur: { ortu: 1, r: (p, e) => 0.5 * (0.5 + p) * (1 + 1.6 * e), sapma: 0.2, hizli: [0.66, 0.36], titrek: 0.16, kuru: { doku: 'kaba', sik: 0.85, duzey: (p, e) => 1.6 + 6 * p - 1.8 * e, halka: [[1.24, -3.2], [0.98, -1], [0.62, 0.4]], acik: 0.08 } },
  firca: { ortu: 1, r: (p) => 0.5 * Math.max(0.07, 1.75 * Math.pow(p, 1.5)), sapma: 0.25, hizli: [0.78, 0.3] },
  kece: { ortu: 0.5, carp: 1, r: (p) => 0.5 * (0.7 + 0.6 * p), sapma: 0.08, kesik: [38, 0.26] },
  sulu: { ortu: 0.52, carp: 1, r: (p) => 0.5 * (0.45 + 1.1 * p), sapma: 0.08, titrek: 0.07, sulu: 1 },
  fosfor: { ortu: 0.38, carp: 1, r: (p) => 0.5 * (0.75 + 0.5 * p), sapma: 0.06 },
};
export const uc = (m: Mod): Uc => UC[m] ?? UC.kalem;
/** Basınca göre yarıçap; p = 0,5 orta basınç */
export const yaricap = (p: number, w: number, m: Mod, e = 0) => w * uc(m).r(p, e);
/** Kalem türünün örtücülüğü */
export const ortu = (m: Mod) => uc(m).ortu;
/** Çizginin boyandığı alan, noktaların bu kadar dışına taşabilir */
export const tasma = (pts: PP[], w: number, m: Mod) => { const u = uc(m); let r = 0; for (const q of pts) r = Math.max(r, u.r(q.p, q.e ?? 0)); return w * r * (u.kuru?.halka[0][0] ?? 1) * (1 + (u.titrek ?? 0)) + w * 0.1; };

type Ornek = [x: number, y: number, r: number, d: number];
const arae = (a?: number, b?: number, t = 0.5) => (a || b ? (a ?? 0) + ((b ?? 0) - (a ?? 0)) * t : undefined);
const orta = (a: PP, b: PP): PP => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, p: (a.p + b.p) / 2, e: arae(a.e, b.e) });
const ara = (k: PP, a: PP, t: number): PP => ({ x: k.x + (a.x - k.x) * t, y: k.y + (a.y - k.y) * t, p: k.p + (a.p - k.p) * t, e: arae(k.e, a.e, t) });

const ornek = (x: number, y: number, p: number, e: number, w: number, u: Uc): Ornek => {
  // Kenar dalgası yere bağlıdır: canlı ve bitmiş çizgi aynı yerde aynı dalgayı görür
  let r = w * u.r(p, e); if (u.titrek) { const f = 4.2 / w; r *= 1 + u.titrek * (Math.sin(x * f + 1.3 * Math.sin(y * f * 0.7)) * 0.6 + Math.sin(y * f * 2.3 + x * f * 1.7) * 0.4); }
  return [x, y, r, u.kuru ? Math.max(0, Math.min(DUZEY - 1, u.kuru.duzey(p, e))) : 0];
};
/** k köşesinde eğrinin başlayıp bittiği yer; uzak kenarların kalanı düz çizilir. Seyreltilmiş çizgide sert köşe yuvarlanmaz. */
function kose(a: PP, k: PP, b: PP, w: number, u: Uc): [PP, PP] {
  const s = Math.hypot(k.x - (a.x + b.x) / 2, k.y - (a.y + b.y) / 2) / 2, e = w * u.sapma; if (s <= e) return [a, b]; const t = e / s; return [ara(k, a, t), ara(k, b, t)];
}
/** Düz giden uzun parça: dalgalı ya da basıncı değişen kalemde ara örnek ister */
function duz(a: PP, b: PP, w: number, u: Uc, cikti: Ornek[]) {
  const L = Math.hypot(b.x - a.x, b.y - a.y), n = u.titrek ? Math.min(400, Math.max(1, Math.ceil(L / (w * 0.7)))) : u.kuru && a.p !== b.p ? Math.min(12, Math.max(1, Math.ceil(Math.abs(a.p - b.p) * 16))) : 1;
  for (let i = 1; i <= n; i++) { const q = ara(a, b, i / n); cikti.push(ornek(q.x, q.y, q.p, q.e ?? 0, w, u)); }
}
/** a→b eğrisi (kontrol k): dönüş ne kadar keskinse o kadar sık örnek. a dışarıda bırakılır. */
function egri(a0: PP, k: PP, b0: PP, w: number, u: Uc, cikti: Ornek[]) {
  const [a, b] = kose(a0, k, b0, w, u); if (a !== a0) duz(a0, a, w, u, cikti);
  const ux = k.x - a.x, uy = k.y - a.y, vx = b.x - k.x, vy = b.y - k.y, sap = Math.abs(ux * vy - uy * vx) / (Math.hypot(ux + vx, uy + vy) || 1), n = Math.max(sap < w * 0.02 ? 1 : Math.min(8, 1 + Math.ceil(Math.sqrt(sap / w) * 5)), u.titrek ? Math.min(60, Math.ceil((Math.hypot(ux, uy) + Math.hypot(vx, vy)) / (w * 0.7))) : 1);
  for (let i = 1; i <= n; i++) { const t = i / n, s = 1 - t, f = (A: number, K: number, B: number) => s * s * A + 2 * s * t * K + t * t * B; cikti.push(ornek(f(a.x, k.x, b.x), f(a.y, k.y, b.y), f(a.p, k.p, b.p), a.e || k.e || b.e ? f(a.e ?? 0, k.e ?? 0, b.e ?? 0) : 0, w, u)); }
  if (b !== b0) duz(b, b0, w, u, cikti);
}

/** Örnekleri dolu bir şerit olarak yola ekler. Yumuşak giden her bölüm tek dış hat, sert köşeler yuvarlak; bütün alt yollar aynı yönde döner, üst üste binince delik açılmaz. */
function serit(path: Path2D, o: Ornek[], w: number, oran = 1) {
  const daire = ([x, y, r]: Ornek) => { r *= oran; path.moveTo(x + r, y); path.arc(x, y, r, 0, 2 * Math.PI, true); path.closePath(); };
  let sol: [number, number][] = [], sag: [number, number][] = [], px = 0, py = 0, kural = false;
  const koy = (q: Ornek, x: number, y: number) => { const r = q[2] * oran; sol.push([q[0] - y * r, q[1] + x * r]); sag.push([q[0] + y * r, q[1] - x * r]); };
  const kapat = () => { if (sol.length > 1) { [...sol, ...sag.reverse()].forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y))); path.closePath(); } sol = []; sag = []; };
  let A = o[0];
  for (let i = 1; i < o.length; i++) {
    const B = o[i], dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy); if (L < w * 0.02 && i < o.length - 1) continue; if (L < 1e-9) break;
    const ux = dx / L, uy = dy / L, cos = ux * px + uy * py;
    // Dönüş yarıçapı kalınlıktan küçükse iç kenar katlanır; orası köşe sayılır
    if (kural && cos > 0.9 && Math.acos(Math.min(1, cos)) * A[2] * oran < L * 0.8) { const m = Math.hypot(ux + px, uy + py); koy(A, (ux + px) / m, (uy + py) / m); }
    else { if (kural) koy(A, px, py); kapat(); daire(A); koy(A, ux, uy); }
    px = ux; py = uy; kural = true; A = B;
  }
  if (kural) koy(A, px, py); kapat(); daire(o[o.length - 1]);
}
/** Kesik ucun süpürdüğü alan: iki konumdaki ucun dışbükey zarfı. Ucun boyu parçanın ortalama basıncından gelir. */
function kesikParca(path: Path2D | CanvasRenderingContext2D, A: Ornek, B: Ornek, [aci, kal]: [number, number]) {
  const c = Math.cos((aci * Math.PI) / 180), s = Math.sin((aci * Math.PI) / 180), h = (A[2] + B[2]) / 2, k = h * kal, uclar = [[h, k * 0.4], [h * 0.93, k], [-h * 0.93, k], [-h, k * 0.4], [-h, -k * 0.4], [-h * 0.93, -k], [h * 0.93, -k], [h, -k * 0.4]].map(([x, y]) => [x * c - y * s, x * s + y * c]);
  const dx = B[0] - A[0], dy = B[1] - A[1], n = uclar.length; let ilk = true;
  // Dışbükey uç, gidiş yönüne göre ikiye ayrılır: ön yarısı B'de, arka yarısı A'da kalır
  const on = uclar.map(([x, y], i) => { const [q, z] = uclar[(i + 1) % n]; return dx * (z - y) - dy * (q - x) > 0; });
  const git = (x: number, y: number) => { if (ilk) { path.moveTo(x, y); ilk = false; } else path.lineTo(x, y); };
  for (let i = 0; i < n; i++) { const [x, y] = uclar[i], once = on[(i + n - 1) % n], bu = on[i]; git((once ? B : A)[0] + x, (once ? B : A)[1] + y); if (once !== bu) git((bu ? B : A)[0] + x, (bu ? B : A)[1] + y); }
  path.closePath();
}

export interface CizgiYolu { yol: { path: Path2D; /** doluysa yol bu kalınlıkta çekilir, boşsa içi doldurulur */ kalin?: number; /** doku düzeyi */ d?: number }[]; /** suluboyada içeri çekilmiş yollar ve boyanan kutu */ ic?: Path2D[]; kutu?: [number, number, number, number]; /** kuru kalem uzaktan: tek yol, ortalama ton */ uzak?: { path: Path2D; kalin?: number; ton: number } }
const fazi = (f: number): [number, number] => [(f * 0.6180339) % 1, (f * 0.4142135) % 1];

const uzakOran = (u: Uc) => u.kuru!.halka[Math.floor(u.kuru!.halka.length / 2)][0];
/** Bitmiş çizginin yolları */
export function cizgiYolu(pts: PP[], w: number, m: Mod): CizgiYolu {
  const n = pts.length, u = uc(m); if (!n) return { yol: [] }; const esit = pts.every((q) => q.p === pts[0].p && !q.e);
  // Fare ve parmakta basınç sabittir: tek kalınlık, tek yol
  if (esit && !u.titrek && !u.kesik) {
    const path = new Path2D(); path.moveTo(pts[0].x, pts[0].y);
    for (let i = 1, s = pts[0]; i < n - 1; i++) { const o = orta(pts[i], pts[i + 1]), [a, b] = kose(s, pts[i], o, w, u); path.lineTo(a.x, a.y); path.quadraticCurveTo(pts[i].x, pts[i].y, b.x, b.y); s = o; }
    path.lineTo(pts[n - 1].x + (n === 1 ? w * 0.01 : 0), pts[n - 1].y); const r = ornek(pts[0].x, pts[0].y, pts[0].p, 0, w, u);
    return { ...(u.kuru ? { uzak: { path, kalin: 2 * r[2] * uzakOran(u), ton: kapsam(r[3]) } } : {}), yol: u.kuru ? u.kuru.halka.map(([k, f]) => ({ path, kalin: 2 * r[2] * k, d: Math.round(r[3] + f) })).filter((x) => x.d >= 0) : [{ path, kalin: 2 * r[2] }] };
  }
  const o: Ornek[] = [ornek(pts[0].x, pts[0].y, pts[0].p, pts[0].e ?? 0, w, u)]; let a = pts[0];
  for (let i = 1; i < n; i++) { const b = i === n - 1 ? pts[i] : orta(pts[i], pts[i + 1]); egri(a, pts[i], b, w, u, o); a = b; }
  if (u.kesik) { const path = new Path2D(); if (o.length === 1) kesikParca(path, o[0], [o[0][0] + w * 0.01, o[0][1], o[0][2], 0], u.kesik); for (let i = 1; i < o.length; i++) kesikParca(path, o[i - 1], o[i], u.kesik); return { yol: [{ path }] }; }
  if (u.kuru) {
    // Aynı düzeyde giden bölümler tek yolda toplanır: çizgi başına birkaç boyama yeter
    const y = new Map<string, { path: Path2D; d: number }>();
    for (const [k, f] of u.kuru.halka) { let i = 0; while (i < o.length) { const d = Math.round(o[i][3] + f); let j = i + 1; while (j < o.length && Math.round(o[j][3] + f) === d) j++; if (d >= 0) { const a = k + ':' + d; let q = y.get(a); if (!q) y.set(a, (q = { path: new Path2D(), d })); serit(q.path, o.slice(i, Math.min(o.length, j + 1)), w, k); } i = j; } }
    const path = new Path2D(); serit(path, o, w, uzakOran(u)); return { yol: [...y.values()], uzak: { path, ton: o.reduce((t, q) => t + kapsam(q[3]), 0) / o.length } };
  }
  const yol = (k: number) => { const p = new Path2D(); serit(p, o, w, k); return p; }; return { yol: [{ path: yol(1) }], ...(u.sulu ? { ic: [yol(0.93), yol(0.84), yol(0.7)], kutu: o.reduce((k, [x, y, r]) => [Math.min(k[0], x - r), Math.min(k[1], y - r), Math.max(k[2], x + r), Math.max(k[3], y + r)] as [number, number, number, number], [Infinity, Infinity, -Infinity, -Infinity]) } : {}) };
}

/** Kuru kalemin rengi kâğıdınkine biraz karışır: grafit hiçbir zaman mürekkep kadar koyu değildir */
export function karis(a: string, b: string, t: number) { const f = (s: string, i: number) => parseInt(s.slice(i, i + 2), 16); return '#' + [1, 3, 5].map((i) => Math.round(f(a, i) + (f(b, i) - f(a, i)) * t).toString(16).padStart(2, '0')).join(''); }

/** Ara tuval, çizilen tuvalle aynı bellektedir: biri ekran kartında öbürü işlemcide olsaydı her çizgide arada taşınırdı */
const ara_: Record<string, HTMLCanvasElement> = {};
/**
 * Bitmiş çizgiyi basar. z: piksel/cm, doku: çizildiği yakınlıkta bir ekran noktası kaç cm, f: kâğıda oturuşu.
 */
export function cizgiBas(c: CanvasRenderingContext2D, y: CizgiYolu, w: number, m: Mod, renk: string, zemin: string, z: number, doku: number, f = 0) {
  const u = uc(m), M = c.getTransform(), P = Math.hypot(M.a, M.b), faz = fazi(f); c.lineCap = c.lineJoin = 'round';
  if (u.kuru) { const k = u.kuru, r = /^#[0-9a-f]{6}$/i.test(renk) ? karis(renk, zemin, k.acik) : renk, ol = doku * k.sik;
    if (ol * P < UZAK && y.uzak) { const q = y.uzak; c.globalAlpha *= q.ton; if (q.kalin) { c.strokeStyle = r; c.lineWidth = Math.max(q.kalin, 0.6 / z); c.stroke(q.path); } else { c.fillStyle = r; c.fill(q.path); } return; }
    for (const q of y.yol) { const b = kuruBoya(c, k.doku, q.d!, r, ol, faz); if (q.kalin) { c.strokeStyle = b; c.lineWidth = Math.max(q.kalin, 0.6 / z); c.stroke(q.path); } else { c.fillStyle = b; c.fill(q.path); } } return; }
  c.globalAlpha *= u.ortu;
  if (u.sulu && y.ic && w * z > 5) {
    // Suluboya kuruyunca boya kenarda toplanır, ortası kâğıdın dokusuyla açılır
    const T = c.canvas, wr = !!c.getContextAttributes?.().willReadFrequently, k = (ara_[+wr] ??= document.createElement('canvas')); if (k.width !== T.width || k.height !== T.height) { k.width = T.width; k.height = T.height; } const x = k.getContext('2d', { willReadFrequently: wr })!;
    // Yalnız çizginin ekrandaki kutusu işlenir
    const q = y.kutu!, ks = [[q[0], q[1]], [q[2], q[1]], [q[0], q[3]], [q[2], q[3]]].map(([X, Y]) => [M.a * X + M.c * Y + M.e, M.b * X + M.d * Y + M.f]), X0 = Math.max(0, Math.floor(Math.min(...ks.map((n) => n[0]))) - 2), Y0 = Math.max(0, Math.floor(Math.min(...ks.map((n) => n[1]))) - 2), W = Math.min(k.width, Math.ceil(Math.max(...ks.map((n) => n[0]))) + 2) - X0, H = Math.min(k.height, Math.ceil(Math.max(...ks.map((n) => n[1]))) + 2) - Y0; if (W <= 0 || H <= 0) return;
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.clearRect(X0, Y0, W, H); x.setTransform(M); x.fillStyle = renk; x.fill(y.yol[0].path); x.globalCompositeOperation = 'destination-out'; x.fillStyle = '#000000'; for (const p of y.ic) { x.globalAlpha = 0.14; x.fill(p); }
    x.globalAlpha = 0.2; x.fillStyle = kuruBoya(x, 'kaba', 4, '#000000', doku * 1.6, faz); x.fill(y.yol[0].path);
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(k, X0, Y0, W, H, X0, Y0, W, H); c.restore(); return;
  }
  for (const q of y.yol) if (q.kalin) { c.strokeStyle = renk; c.lineWidth = Math.max(q.kalin, 0.6 / z); c.stroke(q.path); } else { c.fillStyle = renk; c.fill(q.path); }
}

/** Çizilmekte olan çizgi: her noktada yalnızca yeni parçayı basar */
export class CanliCizgi {
  readonly pts: PP[] = []; private son: PP | null = null; private readonly u: Uc; private readonly faz: [number, number];
  /** olcek: bir ekran noktası kaç cm · D: ekran çarpanı */
  constructor(readonly w: number, readonly m: Mod, readonly renk: string, readonly zemin: string, readonly olcek: number, readonly D: number, readonly f: number) { this.u = uc(m); this.faz = fazi(f); if (this.u.kuru && /^#[0-9a-f]{6}$/i.test(renk)) this.renk = karis(renk, zemin, this.u.kuru.acik); }
  /** Noktayı ekler ve kesinleşen parçayı çizer */
  ekle(c: CanvasRenderingContext2D, q: PP) {
    const n = this.pts.push(q); if (n === 1) { this.son = q; return; }
    const k = this.pts[n - 2], b = orta(k, q); this.parca(c, this.son!, k, b); this.son = b;
  }
  private bir(q: PP): Ornek { return ornek(q.x, q.y, q.p, q.e ?? 0, this.w, this.u); }
  private parca(c: CanvasRenderingContext2D, a: PP, k: PP, b: PP) { const o: Ornek[] = [this.bir(a)]; egri(a, k, b, this.w, this.u, o); this.bas(c, o); }
  /** kuru kalemde son parçanın yönü */ private yon: number | null = null;
  private bas(c: CanvasRenderingContext2D, o: Ornek[], kalici = true) {
    const { u } = this; c.lineCap = c.lineJoin = 'round';
    if (u.kesik) { c.fillStyle = this.renk; c.beginPath(); for (let i = 1; i < o.length; i++) kesikParca(c, o[i - 1], o[i], u.kesik); c.fill(); return; }
    if (u.kuru) { const k = u.kuru, ol = this.olcek * k.sik; 
      // Parçalar uç uca değer, üst üste binmez: dokunun yumuşak kenarı birikirse çizgi kalem kalkınca açılmış görünür
      for (let i = 1; i < o.length; i++) {
        const A = o[i - 1], B = o[i], dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy); if (L < 1e-9 && o.length > 2) continue; const yon = Math.atan2(dy, dx), don = this.yon === null ? 9 : Math.abs(Math.atan2(Math.sin(yon - this.yon), Math.cos(yon - this.yon))), sert = don > 0.7, geri = sert || !L ? 0 : (Math.max(A[2], B[2]) * Math.tan(don / 2) + 0.4 * this.olcek) / L;
        c.lineCap = sert || L < 1e-9 ? 'round' : 'butt';
        for (const [oran, f] of k.halka) { const d = Math.round(B[3] + f); if (d < 0) continue; c.strokeStyle = kuruBoya(c, k.doku, d, this.renk, ol, this.faz); c.lineWidth = (A[2] + B[2]) * oran; c.beginPath(); c.moveTo(A[0] - dx * geri, A[1] - dy * geri); c.lineTo(B[0], B[1]); c.stroke(); }
        if (kalici && L) this.yon = yon;
      }
      return;
    }
    c.strokeStyle = this.renk; for (let i = 0; i < o.length - 1; i++) { const A = o[i], B = o[i + 1]; c.lineWidth = A[2] + B[2]; c.beginPath(); c.moveTo(A[0], A[1]); c.lineTo(B[0], B[1]); c.stroke(); }
  }
  /** Kesinleşmemiş ucun noktaları: son parça ve tahmin edilen birkaç nokta */
  get uclar(): PP[] { return [this.son!, this.pts[this.pts.length - 1]]; }
  /** Ucu basar; kalem kalkınca aynı işlev çizgiyi kapatır */
  uc(c: CanvasRenderingContext2D, l = this.uclar) { const o = l.map((q) => this.bir(q)); if (this.pts.length === 1) o[1][0] += this.w * 0.01; this.bas(c, o, false); }
  /** Tuval silindiyse baştan basar. kur: 3B yüzeyde her parçanın önünde tuvalin dönüşümünü yeniler */
  hepsi(c: CanvasRenderingContext2D, kur?: (q: PP) => void) { this.yon = null; let s = this.pts[0]; for (let i = 1; i < this.pts.length; i++) { const b = orta(this.pts[i - 1], this.pts[i]); kur?.(b); this.parca(c, s, this.pts[i - 1], b); s = b; } }
}
export type Basinc = 'hafif' | 'normal' | 'sert' | 'sabit';
/** S Pen yazarken çoğunlukla %15-45 basınç verir; eğri bu aralığı kalemin bütün kalınlığına yayar. Üs büyüdükçe daha çok bastırmak gerekir. */
const EGRI: Record<Basinc, number> = { hafif: 0.43, normal: 0.58, sert: 0.87, sabit: 0 };
/** Basınç bilmeyen kalemler hep 0, 0,5 ya da 1 bildirir */
let geldi = false; export const basincGeldi = () => geldi;
/** Bir çizgi boyunca kalemden gelen basıncı okur: ayara göre eğriler, titremesini süzer. Kalem basınç vermiyorsa hıza bakar. */
export class BasincOku {
  private p = -1; private t = 0; private th = 0;
  constructor(private m: Mod, private ayar: Basinc, private kalem: boolean) {}
  /** ham: tarayıcının bildirdiği basınç, t: olayın anı (ms), yol: son noktadan uzaklık (ekran noktası) */
  oku(ham: number, t: number, yol: number): number {
    if (this.kalem && ham > 0 && ham < 1 && ham !== 0.5) geldi = true; if (this.kalem && this.ayar === 'sabit') return 0.5;
    if (!this.kalem || !geldi) { if (this.p < 0) { this.t = this.th = t; return (this.p = 0.5); } if (yol >= 0.6) { this.p = hizBasinci(this.m, this.p, yol / Math.max(1, t - this.th)); this.th = t; } this.t = t; return this.p; }
    const h = Math.pow(Math.min(1, Math.max(0.02, ham)), EGRI[this.ayar]); this.p = this.p < 0 ? h : this.p + (h - this.p) * (1 - Math.exp(-Math.min(40, Math.max(4, t - this.t)) / 12)); this.t = t; return this.p;
  }
}
/** Fare ve parmak basınç vermez: ifadeli kalemlerde hız basınç yerine geçer */
export function hizBasinci(m: Mod, onceki: number, pxms: number) { const h = uc(m).hizli; if (!h) return 0.5; const p = h[0] - (h[0] - h[1]) * Math.min(1, pxms / 2.4); return onceki + (p - onceki) * 0.22; }
