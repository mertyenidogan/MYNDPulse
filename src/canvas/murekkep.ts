/**
 * Mürekkep: kalem çizgisinin biçimi.
 * Canlı çizgi parça parça eklenir, bitmiş çizgi aynı parçaların birleşimidir; kalem kalkınca çizgi yer değiştirmez.
 * Nokta düzeltmesi (streamline) yoktur: düzeltme mürekkebi kalem ucunun gerisinde bırakır.
 */
import type { Stroke } from '../core/types';
import type { PP } from '../core/geom';

type Mod = Stroke['m'];
/** Basınca göre yarıçap; p = 0,5 orta basınç */
export const yaricap = (p: number, w: number, m: Mod) => m === 'fosfor' ? w / 2 : w * 1.25 * Math.max(0.09, 0.5 - (m === 'kursun' ? 0.35 : 0.55) * (0.5 - p));
/** Kalem türünün örtücülüğü */
export const ortu = (m: Mod) => (m === 'fosfor' ? 0.38 : m === 'kursun' ? 0.72 : 1);

type Ornek = [x: number, y: number, r: number];
const orta = (a: PP, b: PP): PP => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, p: (a.p + b.p) / 2 });

const ara = (k: PP, a: PP, t: number): PP => ({ x: k.x + (a.x - k.x) * t, y: k.y + (a.y - k.y) * t, p: k.p + (a.p - k.p) * t });
/** Eğri köşeden en çok bu kadar uzaklaşır; seyreltilmiş çizgide sert köşe yuvarlanmaz */
const enSapma = (w: number, m: Mod) => w * (m === 'fosfor' ? 0.06 : 0.25);
/** k köşesinde eğrinin başlayıp bittiği yer; uzak kenarların kalanı düz çizilir */
function kose(a: PP, k: PP, b: PP, w: number, m: Mod): [PP, PP] {
  const s = Math.hypot(k.x - (a.x + b.x) / 2, k.y - (a.y + b.y) / 2) / 2, e = enSapma(w, m); if (s <= e) return [a, b]; const t = e / s; return [ara(k, a, t), ara(k, b, t)];
}

/** a→b eğrisi (kontrol k): dönüş ne kadar keskinse o kadar sık örnek. a dışarıda bırakılır. */
function egri(a0: PP, k: PP, b0: PP, w: number, m: Mod, cikti: Ornek[]) {
  const [a, b] = kose(a0, k, b0, w, m); if (a !== a0) cikti.push([a.x, a.y, yaricap(a.p, w, m)]);
  const ux = k.x - a.x, uy = k.y - a.y, vx = b.x - k.x, vy = b.y - k.y, sap = Math.abs(ux * vy - uy * vx) / (Math.hypot(ux + vx, uy + vy) || 1), n = sap < w * 0.02 ? 1 : Math.min(8, 1 + Math.ceil(Math.sqrt(sap / w) * 5));
  for (let i = 1; i <= n; i++) { const t = i / n, s = 1 - t; cikti.push([s * s * a.x + 2 * s * t * k.x + t * t * b.x, s * s * a.y + 2 * s * t * k.y + t * t * b.y, yaricap(s * s * a.p + 2 * s * t * k.p + t * t * b.p, w, m)]); }
  if (b !== b0) cikti.push([b0.x, b0.y, yaricap(b0.p, w, m)]);
}

/** Bitmiş çizginin yolu. kalin doluysa yol o kalınlıkta çekilir, boşsa içi doldurulur. */
export function cizgiYolu(pts: PP[], w: number, m: Mod): { path: Path2D; kalin?: number } {
  const path = new Path2D(), n = pts.length; if (!n) return { path };
  // Fare ve parmakta basınç sabittir: tek kalınlık, tek yol
  if (m === 'fosfor' || pts.every((q) => q.p === pts[0].p)) {
    path.moveTo(pts[0].x, pts[0].y);
    for (let i = 1, s = pts[0]; i < n - 1; i++) { const o = orta(pts[i], pts[i + 1]), [a, b] = kose(s, pts[i], o, w, m); path.lineTo(a.x, a.y); path.quadraticCurveTo(pts[i].x, pts[i].y, b.x, b.y); s = o; }
    path.lineTo(pts[n - 1].x + (n === 1 ? w * 0.01 : 0), pts[n - 1].y); return { path, kalin: 2 * yaricap(pts[0].p, w, m) };
  }
  const o: Ornek[] = [[pts[0].x, pts[0].y, yaricap(pts[0].p, w, m)]]; let a = pts[0];
  for (let i = 1; i < n; i++) { const b = i === n - 1 ? pts[i] : orta(pts[i], pts[i + 1]); egri(a, pts[i], b, w, m, o); a = b; }
  // Şerit: yumuşak giden her bölüm tek dış hat, sert köşeler yuvarlak. Bütün alt yollar aynı yönde döner; üst üste binince delik açılmaz.
  const daire = ([x, y, r]: Ornek) => { path.moveTo(x + r, y); path.arc(x, y, r, 0, 2 * Math.PI, true); path.closePath(); };
  let sol: [number, number][] = [], sag: [number, number][] = [], px = 0, py = 0, kural = false;
  const koy = (q: Ornek, x: number, y: number) => { sol.push([q[0] - y * q[2], q[1] + x * q[2]]); sag.push([q[0] + y * q[2], q[1] - x * q[2]]); };
  const kapat = () => { if (sol.length > 1) { [...sol, ...sag.reverse()].forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y))); path.closePath(); } sol = []; sag = []; };
  let A = o[0];
  for (let i = 1; i < o.length; i++) {
    const B = o[i], dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy); if (L < w * 0.02 && i < o.length - 1) continue; if (L < 1e-9) break;
    const ux = dx / L, uy = dy / L, cos = ux * px + uy * py;
    // Dönüş yarıçapı kalınlıktan küçükse iç kenar katlanır; orası köşe sayılır
    if (kural && cos > 0.9 && Math.acos(Math.min(1, cos)) * A[2] < L * 0.8) { const m = Math.hypot(ux + px, uy + py); koy(A, (ux + px) / m, (uy + py) / m); }
    else { if (kural) koy(A, px, py); kapat(); daire(A); koy(A, ux, uy); }
    px = ux; py = uy; kural = true; A = B;
  }
  if (kural) koy(A, px, py); kapat();
  daire(o[o.length - 1]); return { path };
}

/** Çizilmekte olan çizgi: her noktada yalnızca yeni parçayı basar */
export class CanliCizgi {
  readonly pts: PP[] = []; private son: PP | null = null;
  constructor(readonly w: number, readonly m: Mod) {}
  /** Noktayı ekler ve kesinleşen parçayı çizer */
  ekle(c: CanvasRenderingContext2D, q: PP) {
    const n = this.pts.push(q); if (n === 1) { this.son = q; return; }
    const k = this.pts[n - 2], b = orta(k, q); this.parca(c, this.son!, k, b); this.son = b;
  }
  private parca(c: CanvasRenderingContext2D, a: PP, k: PP, b: PP) {
    const o: Ornek[] = [[a.x, a.y, yaricap(a.p, this.w, this.m)]]; egri(a, k, b, this.w, this.m, o); this.bas(c, o);
  }
  private bas(c: CanvasRenderingContext2D, o: Ornek[]) {
    c.lineCap = c.lineJoin = 'round';
    for (let i = 0; i < o.length - 1; i++) { const A = o[i], B = o[i + 1]; c.lineWidth = A[2] + B[2]; c.beginPath(); c.moveTo(A[0], A[1]); c.lineTo(B[0], B[1]); c.stroke(); }
  }
  /** Kesinleşmemiş ucun noktaları: son parça ve tahmin edilen birkaç nokta */
  get uclar(): PP[] { return [this.son!, this.pts[this.pts.length - 1]]; }
  /** Ucu basar; kalem kalkınca aynı işlev çizgiyi kapatır */
  uc(c: CanvasRenderingContext2D, l = this.uclar) { const o = l.map((q): Ornek => [q.x, q.y, yaricap(q.p, this.w, this.m)]); if (this.pts.length === 1) o[1][0] += this.w * 0.01; this.bas(c, o); }
  /** Tuval silindiyse baştan basar */
  hepsi(c: CanvasRenderingContext2D) { let s = this.pts[0]; for (let i = 1; i < this.pts.length; i++) { const b = orta(this.pts[i - 1], this.pts[i]); this.parca(c, s, this.pts[i - 1], b); s = b; } }
}
