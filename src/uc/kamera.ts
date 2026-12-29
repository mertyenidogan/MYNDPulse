/** 3B görünümün kamerası: ekran (CSS piksel, Y aşağı) ⇄ uzay (cm, Z yukarı). Çizim kitaplığını bilmez. */
import type { Box, XY, XYZ } from '../core/types';
import { duzleme, isinKes, normal, normalde, uzaya, V, yerel, type Duzlem } from '../core/hacim';

export interface Durus { t: XYZ; yaw: number; pitch: number; r: number; /** düşey görüş açısı; verilmezse dış bakışınki */ fov?: number }
const DIK = Math.PI / 2, kis = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** Göz hizasında göz yüksekliği, cm */
export const GOZ = 160;
const ACI = (38 * Math.PI) / 180, /** oda içinde geniş açı */ IC = (60 * Math.PI) / 180; export const ICFOV = IC;

export class Kamera implements Durus {
  /** bakılan nokta */ t: XYZ = [0, 0, 0]; /** gözün hedefe göre yönü */ yaw = -Math.PI / 3; pitch = 0.65; /** gözün hedefe uzaklığı */ r = 1500;
  w = 1; h = 1; /** düşey görüş açısı */ fov = ACI; /** göz hizası: dönünce göz yerinde kalır, yakınlaşma yürümedir */ goz = false; /** bundan yakını çizilmez */ kes = 0; /** göz yüksekliği, cm */ gozY = GOZ; /** dış bakışın görüş açısı */ dis = ACI; /** aydınger serilince kamera yerinden oynamaz: kâğıt, altındaki görünümle birlikte büyür ve kayar */ mk = 1; by: XY = [0, 0];
  /** hedeften göze */ get e(): XYZ { const c = Math.cos(this.pitch); return [c * Math.cos(this.yaw), c * Math.sin(this.yaw), Math.sin(this.pitch)]; }
  get goz3(): XYZ { return V.art(this.t, this.e, this.r); }
  get sag(): XYZ { return [-Math.sin(this.yaw), Math.cos(this.yaw), 0]; }
  get ust(): XYZ { return V.dis(this.e, this.sag); }
  /** odak, piksel */ get F() { return (this.mk * this.h) / 2 / Math.tan(this.fov / 2); }
  /** bakış ekseninin ekrandaki yeri */ get mx() { return this.w / 2 + this.by[0]; } get my() { return this.h / 2 + this.by[1]; }
  get durus(): Durus { return { t: this.t, yaw: this.yaw, pitch: this.pitch, r: this.r, fov: this.fov }; }
  koy(d: Durus) { this.fov = d.fov ?? this.dis; this.t = [...d.t]; this.yaw = d.yaw; this.pitch = d.pitch; this.r = d.r; }

  isin(s: XY): { o: XYZ; y: XYZ } { const F = this.F, x = (s[0] - this.mx) / F, y = (this.my - s[1]) / F; return { o: this.goz3, y: V.bir(V.art(V.art(V.art([0, 0, 0], this.e, -1), this.sag, x), this.ust, y)) }; }
  /** Noktanın ekrandaki yeri; gözün arkasındaysa null */
  ekran(p: XYZ): XY | null { const q = V.cik(p, this.goz3), z = -V.ic(q, this.e); if (z < 1) return null; const F = this.F; return [this.mx + (F * V.ic(q, this.sag)) / z, this.my - (F * V.ic(q, this.ust)) / z]; }
  derinlik(p: XYZ) { return -V.ic(V.cik(p, this.goz3), this.e); }
  /**
   * Düzlemdeki noktanın çevresinde cm → piksel dönüşümü, tuvale verilecek biçimde [a b c d e f].
   * Perspektif küçük bir parçada düz dönüşüme eşittir; canlı mürekkep parça parça bununla basılır.
   */
  yama(d0: Duzlem, p: XY): [number, number, number, number, number, number] | null {
    const d = yerel(d0, p), q = V.cik(uzaya(d, p), this.goz3), z = -V.ic(q, this.e); if (z < 1) return null; const F = this.F, x = V.ic(q, this.sag), y = V.ic(q, this.ust), T = (k: XYZ): XY => { const kz = -V.ic(k, this.e); return [(F * (V.ic(k, this.sag) * z - x * kz)) / (z * z), (-F * (V.ic(k, this.ust) * z - y * kz)) / (z * z)]; };
    const u = T(d.u), v = T(d.v), sx = this.mx + (F * x) / z, sy = this.my - (F * y) / z; return [u[0], u[1], v[0], v[1], sx - u[0] * p[0] - v[0] * p[1], sy - u[1] * p[0] - v[1] * p[1]];
  }
  /** Noktanın derinliğinde bir cm kaç piksel */
  olcek(p: XYZ) { return this.F / Math.max(1, this.derinlik(p)); }

  /** Aydıngeri s çevresinde k kat büyütür, dx dy kadar kaydırır; kâğıt ekrandan kaçmaz */
  kagit(k: number, s: XY, dx = 0, dy = 0) { const m = kis(this.mk * k, 0.4, 16), q = m / this.mk, x = s[0] - this.w / 2, y = s[1] - this.h / 2, X = (this.w * (1 + m)) / 2 - 90, Y = (this.h * (1 + m)) / 2 - 90; this.by = [kis(x - (x - this.by[0]) * q + dx, -X, X), kis(y - (y - this.by[1]) * q + dy, -Y, Y)]; this.mk = m; }
  kagitDuz() { this.mk = 1; this.by = [0, 0]; }

  /** p çevresinde döner; göz hizasında baş çevrilir */
  dondur(dx: number, dy: number, p: XYZ | null) {
    const k = 0.0052, yaw = this.yaw - dx * k * (this.goz ? -0.6 : 1), pitch = kis(this.pitch + dy * k * (this.goz ? -0.6 : 1), this.goz ? -1.3 : -0.12, this.goz ? 1.3 : DIK), c = this.goz ? this.goz3 : p ?? this.t, q = V.cik(c, this.goz3), x = V.ic(q, this.sag), y = V.ic(q, this.ust), z = V.ic(q, this.e);
    this.yaw = yaw; this.pitch = pitch; const g = V.art(V.art(V.art(c, this.sag, -x), this.ust, -y), this.e, -z); this.t = V.art(g, this.e, -this.r);
  }
  /** Ekranda kaydırır; tutulan nokta parmağın altında kalır */
  kaydir(dx: number, dy: number, p: XYZ | null) { const z = Math.max(20, p ? this.derinlik(p) : this.r) / this.F; this.t = V.art(V.art(this.t, this.sag, -dx * z), this.ust, dy * z); if (this.goz) this.yere(); }
  /** p ekranda yerinde kalarak yaklaşır */
  yaklas(k: number, p: XYZ | null) {
    if (this.goz) { const y: XYZ = V.bir([-this.e[0], -this.e[1], 0]); this.t = V.art(this.t, y, Math.log(k) * 260); this.yere(); return; }
    const n = kis(this.r / k, 30, 4e5), q = this.r / n, c = p ?? this.t; this.t = V.art(c, V.cik(this.t, c), 1 / q); this.r = n;
  }
  /** Göz hizasında göz hep aynı yükseklikte */
  yere() { this.t[2] += this.gozY - this.goz3[2]; }
  /** Göz hizasında yürür: ileri ve sağa cm */
  yuru(ileri: number, sag: number) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw); this.t = [this.t[0] - c * ileri - s * sag, this.t[1] - s * ileri + c * sag, this.t[2]]; }
  /** Görüş açısını değiştirir. Dışarıdan bakarken bakılan yerin boyu ekranda aynı kalır: yalnız perspektif açılır ya da yassılır. */
  aciVer(f: number) { if (!this.goz) this.r *= Math.tan(this.fov / 2) / Math.tan(f / 2); this.fov = f; }
  /** Kutuyu ekrana sığdırır; pad: üst, sağ, alt, sol piksel */
  sigdir(b: Box, z1: number, yaw: number, pitch: number, pad: [number, number, number, number] = [60, 30, 60, 30]): Durus {
    const k = new Kamera(); Object.assign(k, { w: this.w, h: this.h, fov: this.dis, dis: this.dis, yaw, pitch, t: [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2, z1 / 2], r: 1e4 }); const kose: XYZ[] = [0, z1].flatMap((z) => [[b[0], b[1], z], [b[2], b[1], z], [b[2], b[3], z], [b[0], b[3], z]] as XYZ[]), W = Math.max(80, k.w - pad[1] - pad[3]), H = Math.max(80, k.h - pad[0] - pad[2]);
    for (let i = 0; i < 12; i++) { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of kose) { const s = k.ekran(p); if (!s) { x0 = -1e5; x1 = 1e5; continue; } x0 = Math.min(x0, s[0]); x1 = Math.max(x1, s[0]); y0 = Math.min(y0, s[1]); y1 = Math.max(y1, s[1]); } const q = Math.max((x1 - x0) / W, (y1 - y0) / H); k.kaydir((pad[3] + W / 2) - (x0 + x1) / 2, (pad[0] + H / 2) - (y0 + y1) / 2, null); k.r = Math.max(60, k.r * q); if (Math.abs(q - 1) < 0.002) break; }
    return k.durus;
  }
  /** Düzleme tam karşıdan: 2B kameranın (x, y, ölçek) gördüğünün aynısı */
  karsi(d0: Duzlem, x: number, y: number, z: number): Durus { const d = yerel(d0, [x, y]), n = normalde(d0, [x, y]), yaw = Math.abs(n[2]) > 0.7 ? Math.atan2(-d.u[0], d.u[1]) : Math.atan2(n[1], n[0]); return { t: uzaya(d, [x, y]), yaw, pitch: Math.abs(n[2]) > 0.7 ? (n[2] > 0 ? DIK : -DIK) : 0, r: this.h / 2 / Math.tan(ACI / 2) / z, fov: ACI }; }
  /** Düzlemin ekranda görünen bölümü; bir köşe ufkun üstündeyse null */
  gorunen(d: Duzlem, pay = 0.15): Box | null {
    if (d.ser) { // Eğri kâğıtta: ekrana düşen dilimlerin kapladığı yer
      const { L } = d.ser, X = this.w * pay, Y = this.h * pay; let b: Box | null = null; for (let i = 0; i <= 12; i++) for (let j = 0; j <= 12; j++) { const { o, y } = this.isin([-X + ((this.w + 2 * X) * i) / 12, -Y + ((this.h + 2 * Y) * j) / 12]), h = isinKes(o, y, d); if (!h) continue; const [u, v] = h.p; b = b ? [Math.min(b[0], u), Math.min(b[1], v), Math.max(b[2], u), Math.max(b[3], v)] : [u, v, u, v]; }
      if (!b) return null; const q = Math.max(20, (b[2] - b[0]) / 6), r = Math.max(20, (b[3] - b[1]) / 6); return [Math.max(-300, b[0] - q), b[1] - r, Math.min(L.at(-1)! + 300, b[2] + q), b[3] + r];
    }
    const px = this.w * pay, py = this.h * pay, n = normal(d), g = this.goz3; let b: Box = [Infinity, Infinity, -Infinity, -Infinity]; for (const s of [[-px, -py], [this.w + px, -py], [this.w + px, this.h + py], [-px, this.h + py]] as XY[]) { const { y } = this.isin(s), c = V.ic(n, y), t = c ? V.ic(V.cik(d.o, g), n) / c : -1; if (t <= 0) return null; const p = duzleme(d, V.art(g, y, t)); b = [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])]; } return b;
  }
}
/** İki duruş arası; açı kısa yoldan döner */
export function araDurus(a: Durus, b: Durus, k: number): Durus { const L = (x: number, y: number) => x + (y - x) * k, dy = ((((b.yaw - a.yaw) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI; return { t: [L(a.t[0], b.t[0]), L(a.t[1], b.t[1]), L(a.t[2], b.t[2])], yaw: a.yaw + dy * k, pitch: L(a.pitch, b.pitch), r: Math.exp(L(Math.log(a.r), Math.log(b.r))), fov: L(a.fov ?? ACI, b.fov ?? ACI) }; }
