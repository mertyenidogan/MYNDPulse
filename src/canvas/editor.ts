/** Tuval: çizim, kalem/parmak/fare girişi, seçim ve yakalama. */
import type { App } from '../app';
import type { Area, Box, Dim, El, Furn, Hat, Img, Line, Note, Stroke, Wall, XY } from '../core/types';
import { area, boxGrow, boxHit, boxOf, boxOk, boxUnion, closestOnSeg, dist, girme, inPoly, m2, mt, normDeg, ortho, packStroke, pathDist, pathLen, r1, rad, rot, segHit, snapGrid, thinStroke, type PP } from '../core/geom';
import { boyaOturt, boyYazi, iz } from '../core/aile';
import { donNokta, donustur, dugumCek, dugumEkle, dugumle, dugumluCizgi, dugumSil, kutuKose, yumusat, type Donusum, type Dugumlu } from '../core/donusum';
import { merdivenBilgi, merdivenCek, merdivenPlan } from '../core/merdiven';
import { hatBol, hatNok, hatPlan, hatYaz } from '../core/hat';
import { item } from '../core/tefris';
import { snapIntoWall, snapToWall, wallAxes } from '../core/base';
import { Camera } from './camera';
import { dimPts, drawBase, drawDim, drawEl, drawEls, drawFurn, drawGrid, elBox, elsBox, furnCorners, imgCorners, KAGIT, kesitIzi, murekkep, strokePts, wallPoly, type Draw } from './render';
import { CanliCizgi, BasincOku, ortu, uc, type Mod } from './murekkep';

const MAVI = '#2563EB', UYARI = '#D7262B', /** uç tuvalinin kenarı, piksel */ UC = 200;
/** ara: iki noktanın ortası, çekince yeni nokta olur */
type Handle = { t: 'don' | 'kose' | 'uc' | 'olcu' | 'ara'; i: number; p: XY };
/** Çoklu seçimin ortak kutusu */
interface Grup { els: El[]; b: Box }
type Drag =
  | { t: 'ciz'; id: number; cz: CanliCizgi; tahmin: PP[]; bs: BasincOku; m: Stroke['m']; col: string; w: number; pen: boolean; at: number; hold?: ReturnType<typeof setTimeout>; duz?: [XY, XY]; from: XY }
  | { t: 'sekil'; id: number; k: 'cizgi' | 'dikdortgen' | 'olcu' | 'kalibre'; a: XY; b: XY; moved: boolean }
  | { t: 'tasi'; id: number; from: XY; els: El[]; now: El[]; moved: boolean; esik: number; tek?: string; yeni?: boolean; /** Shift ya da Ctrl basılı: dokunuş seçime ekler ya da çıkarır, sürükleyiş kopyalar */ ek?: boolean }
  | { t: 'tutamac'; id: number; h: Handle; e: El; now: El; /** çekilen hâlin başlangıcı: yeni nokta eklenmiş olabilir */ b: El; s0?: Dugumlu; from: XY; moved: boolean; esik: number }
  | { t: 'grup'; id: number; kip: 'olcek' | 'don'; g: Grup; d: Donusum; bas: XY; /** sabit kalan köşe ve ilk tutulan köşe */ c0: XY; k0: XY; moved: boolean; /** S tuşu: düğme basılı değilken fareyi izler */ tus?: boolean }
  | { t: 'sil'; id: number; last: XY; hit: Map<string, El[] | null>; /** nesne silgisi: silinecekler */ nesne?: El[]; bas: XY; tol: number }
  | { t: 'kement'; id: number; pts: XY[]; rect: boolean; add: boolean; /** üstünde başladığı nesne: çizmeden kaldırınca o seçilir */ tek?: string }
  | { t: 'kaydir'; id: number; last: XY; from: XY; tap?: boolean; /** parmak bu kadar gitmeden tuval kıpırdamaz */ esik?: number }
  | { t: 'koy'; id: number };
/** Öbür cihaza canlı gösterilen: imleç ve çizilmekte olan çizgi */
export interface Canli { at?: XY; pts?: XY[]; col?: string; w?: number }
export interface Peer { id: string; ad: string; col: string; at?: XY; pts?: XY[]; w?: number }

export const tasi = (e: El, dx: number, dy: number): El => {
  const m = (p: XY): XY => [r1(p[0] + dx), r1(p[1] + dy)];
  switch (e.k) {
    case 'stroke': return { ...e, p: [e.p[0] + Math.round(dx * (e.u ?? 10)), e.p[1] + Math.round(dy * (e.u ?? 10)), ...e.p.slice(2)] };
    case 'line': case 'wall': case 'area': return { ...e, p: e.p.map(m) };
    case 'dim': return { ...e, a: m(e.a), b: m(e.b) };
    case 'hat': { const { bas: _b, son: _s, ...o } = e; return { ...o, p: hatYaz(hatNok(e).map(([x, y, z]) => [x + dx, y + dy, z])), ...(e.goz ? { goz: [e.goz[0] + dx, e.goz[1] + dy, e.goz[2]] } : {}) }; }
    default: return { ...e, at: m(e.at) };
  }
};
export function hitEl(e: El, p: XY, tol: number): boolean {
  if (!boxHit(elBox(e), [p[0] - tol, p[1] - tol, p[0] + tol, p[1] + tol])) return false;
  switch (e.k) {
    case 'stroke': return pathDist(p, strokePts(e).map((q) => [q.x, q.y] as XY)) < tol + e.w / 2;
    case 'line': return pathDist(p, e.p, !!e.closed) < tol + e.w / 2;
    case 'hat': return pathDist(p, hatPlan(e)) < tol + e.w / 2;
    case 'wall': return pathDist(p, e.p, !!e.closed) < tol + e.t / 2;
    case 'area': return inPoly(p, e.p) || pathDist(p, e.p, true) < tol;
    case 'dim': { const [a, b] = dimPts(e); return closestOnSeg(p, a, b).d < tol * 1.4; }
    case 'note': return true;
    // L, U ve merdivenin iç boşluğu nesne değildir: dokunuş altındakini bulur
    case 'furn': { const q = iz(e); if (q.length > 1) return q.some((k) => inPoly(p, k)) || q.some((k) => pathDist(p, k, true) < tol / 3); } return inPoly(p, furnCorners({ ...e, w: Math.max(e.w, tol), d: Math.max(e.d, tol) }));
    case 'img': return inPoly(p, imgCorners(e));
  }
}
export class Editor {
  cam = new Camera();
  /**
   * s: plan ve bitmiş çizgiler · m: yeni mürekkep, yalnız eklenir · u: çizginin kesinleşmemiş ucu, kalemi izleyen küçük tuval · l: seçim ve yardımcılar.
   * Çizerken yalnız m ve u değişir. Biten çizgi m'de kalır, kalem durunca s'ye işlenir.
   */
  private s: HTMLCanvasElement; private m: HTMLCanvasElement; private u: HTMLCanvasElement; private l: HTMLCanvasElement; private ust: HTMLElement; private sc: CanvasRenderingContext2D; private mc: CanvasRenderingContext2D; private uk: CanvasRenderingContext2D; private lc: CanvasRenderingContext2D; private dpr = 1; private yer = { x: 0, y: 0 };
  private hasar: Box | null = null; private dirtyU = false; private mDolu = false; private asili: El[] = []; private bos: ReturnType<typeof setTimeout> | undefined;
  /** Ölçüm: baştan çizim, parça çizim ve doğrudan eklenen çizgi sayısı */
  sayac = { tam: 0, parca: 0, ek: 0 };
  private dirtyS = true; private dirtyL = true; private raf = 0; private cost = 0; private drawn = { x: 0, y: 0, z: 1 }; private settle: ReturnType<typeof setTimeout> | undefined;
  private drag: Drag | null = null; private touches = new Map<number, XY>(); private pinch: { d: number; c: XY } | null = null; private tap: { n: number; t: number; /** son parmağın değdiği an */ son: number; moved: boolean; bas: Map<number, XY>; cam: [number, number, number] } | null = null;
  private penSeen = false; private penAt = -1e9; private penTemas = -1e9; private hover: XY | null = null; private snapAt: XY | null = null; private space = false; private clean: (() => void)[] = [];
  /** tıkla tıkla çizilen duvar ve alan */
  poly: { k: 'duvar' | 'alan'; p: XY[]; cur: XY } | null = null; ghostFurn: Furn | null = null; private lastTap = { t: 0, p: [0, 0] as XY };
  peers: Peer[] = []; onLive: ((f: () => Canli | null) => void) | null = null; pad: () => [number, number, number, number] = () => [24, 24, 24, 24];

  constructor(private host: HTMLElement, private app: App) {
    const mk = (n: string, k: HTMLElement) => { const c = document.createElement('canvas'); c.className = n; c.setAttribute('aria-hidden', 'true'); k.append(c); return c; };
    this.s = mk('tuval-sabit', host); this.ust = document.createElement('div'); this.ust.className = 'tuval-ust'; host.append(this.ust); this.m = mk('tuval-murekkep', this.ust); this.u = mk('tuval-uc', this.ust); this.l = mk('tuval-canli', this.ust);
    this.sc = this.s.getContext('2d', { alpha: false })!; this.mc = this.m.getContext('2d')!; this.uk = this.u.getContext('2d')!; this.lc = this.l.getContext('2d')!;
    const ro = new ResizeObserver(() => this.resize()); ro.observe(host); this.clean.push(() => ro.disconnect());
    this.clean.push(app.onCanvas((k, h) => { if (k === 'sayfa') { this.cancel(); this.fit(); } if (this.poly && this.poly.k !== app.prefs.tool) this.bitir(); if (k !== 'ustte') { if (h) this.hasarla(h); else this.dirtyS = true; } this.dirtyL = true; this.ask(); }));
    const on = (t: EventTarget, e: string, f: (x: any) => void, o?: AddEventListenerOptions) => { t.addEventListener(e, f, o); this.clean.push(() => t.removeEventListener(e, f, o)); };
    on(this.ust, 'pointerdown', (e) => { this.down(e); if (this.drag || this.pinch) this.cekil(true); }); on(this.ust, 'pointermove', (e) => this.mv(e)); on(this.ust, 'pointerup', (e) => { this.up(e); if (!this.drag) this.cekil(false); }); on(this.ust, 'pointercancel', (e) => { this.up(e, true); if (!this.drag) this.cekil(false); }); on(this.ust, 'lostpointercapture', (e) => { if (this.drag?.id === e.pointerId || this.touches.has(e.pointerId)) this.up(e, true); });
    on(this.ust, 'pointerleave', () => { this.hover = null; this.snapAt = null; if (this.app.place) this.ghostFurn = null; this.onLive?.(() => null); this.redrawLive(); }); on(this.ust, 'wheel', (e) => this.wheel(e), { passive: false }); on(this.ust, 'contextmenu', (e) => e.preventDefault()); on(this.ust, 'dblclick', (e) => this.dbl(e));
    on(this.ust, 'touchstart', (e) => e.preventDefault(), { passive: false });
    on(window, 'keydown', (e) => { if (e.code === 'Space' && !yaziyor(e.target)) { this.space = true; if (e.target === document.body || this.ust.contains(e.target as Node)) e.preventDefault(); } }); on(window, 'keyup', (e) => { if (e.code === 'Space') this.space = false; }); on(window, 'blur', () => { this.space = false; });
    // Arayüze dokunulunca bekletilen yenileme hemen yapılır
    on(document, 'pointerdown', (e) => { if (app.mesgul && !app.kalemde && !this.ust.contains(e.target)) this.birak(0); }, { capture: true });
    this.resize();
  }
  destroy() { this.clean.forEach((f) => f()); cancelAnimationFrame(this.raf); clearTimeout(this.bos); clearTimeout(this.cekT); document.body.classList.remove('ciziyor'); this.app.kalemde = false; this.app.setMesgul(false); this.s.remove(); this.ust.remove(); }
  private resize() { const r = this.host.getBoundingClientRect(); if (!r.width || !r.height) return; const first = this.cam.w === 1; this.yer = { x: r.left, y: r.top }; this.dpr = Math.min(3, window.devicePixelRatio || 1, Math.max(1, Math.sqrt(9e6 / (r.width * r.height)))); for (const c of [this.s, this.m, this.l]) { c.width = Math.round(r.width * this.dpr); c.height = Math.round(r.height * this.dpr); } this.u.width = this.u.height = Math.round(UC * this.dpr); this.u.style.cssText = `width:${UC}px;height:${UC}px;visibility:hidden`; this.cam.w = r.width; this.cam.h = r.height; if (first) this.fit(); this.dirtyS = this.dirtyL = true; this.yenidenMurekkep(); this.ask(); }
  fit(b = this.app.home()) { this.cam.fit(b, this.pad()); this.camChanged(); }
  /** Kutu görünen alanda değilse kaydırır, sığmıyorsa uzaklaşır; pad: panellerin kapladığı kenarlar */
  gorunsun(b: Box, pad: [number, number, number, number]) {
    const c = this.cam, [t, r, bt, l] = pad, W = Math.max(60, c.w - l - r), H = Math.max(60, c.h - t - bt), p = c.toScreen([b[0], b[3]]), q = c.toScreen([b[2], b[1]]); if (p[0] >= l && p[1] >= t && q[0] <= c.w - r && q[1] <= c.h - bt) return;
    c.z = Math.min(c.z, W / (b[2] - b[0] + 1), H / (b[3] - b[1] + 1)); c.x = (b[0] + b[2]) / 2 - (l - r) / 2 / c.z; c.y = (b[1] + b[3]) / 2 + (t - bt) / 2 / c.z; this.camChanged();
  }
  zoom(k: number) { this.cam.zoomAt([this.cam.w / 2, this.cam.h / 2], k); this.camChanged(); }
  private camChanged() { this.dirtyL = true; this.isle(); this.yenidenMurekkep(); if (this.cost > 28) { clearTimeout(this.settle); this.settle = setTimeout(() => { this.dirtyS = true; this.ask(); }, 110); const c = this.cam, d = this.drawn, k = c.z / d.z; this.s.style.transform = `translate(${(d.x - c.x) * c.z + (c.w / 2) * (1 - k)}px,${(c.y - d.y) * c.z + (c.h / 2) * (1 - k)}px) scale(${k})`; this.ask(); } else { this.dirtyS = true; this.ask(); } this.onCam?.(); }
  onCam: (() => void) | null = null; /** farenin plandaki yeri */ onImlec: ((w: XY) => void) | null = null;
  /** Kalem kâğıttayken ya da kalkar kalkmaz düğmeye değen el avuçtur. Kalem yalnız havada geziyorsa parmak geçer; geniş temas yine avuçtur. */
  avuc(e: PointerEvent) { const t = performance.now(); return this.app.kalemde || t - this.penTemas < 150 || (t - this.penAt < 500 && Math.max(e.width || 0, e.height || 0) > 44); }
  /* ---- klavyeden uzunluk: yönü imleç, boyu yazılan sayı verir ---- */
  girdi = '';
  private boy(from: XY | undefined, p: XY): XY { const n = parseFloat(this.girdi.replace(',', '.')); if (!from || !(n > 0)) return p; const L = dist(from, p); return L < 0.01 ? p : [r1(from[0] + ((p[0] - from[0]) * n) / L), r1(from[1] + ((p[1] - from[1]) * n) / L)]; }
  /** Boy yazılıyorsa yön ızgaraya yuvarlanmaz: yakalanan nokta, yoksa eksen (7° içinde), yoksa imlecin kendisi */
  private hedef(from: XY | undefined, w: XY, alt = false): XY { const p = this.snap(w, from, alt); if (!from || !this.girdi) return p; const P = this.app.prefs; return this.boy(from, this.snapAt ? p : alt ? w : P.dik ? ortho(from, w, 180, 90) : P.snap ? ortho(from, w, 7) : w); }
  /** true: tuş uzunluk olarak alındı */
  yaz(k: string): boolean {
    const g = this.drag, P = this.poly, s = g?.t === 'sekil' && (g.k === 'cizgi' || g.k === 'olcu') ? g : null;
    if (g?.t === 'grup' && g.tus) { if (k === 'Enter') { this.grupBitir(g); return true; } if (k === 'Backspace') this.girdi = this.girdi.slice(0, -1); else if (/^[0-9]$/.test(k)) this.girdi = (this.girdi + k).slice(0, 4); else return false; const n = +this.girdi; if (n > 0) this.grupVer(g, { c: g.c0, k: Math.max(0.02, n / 100) }); else if (this.hover) this.grupSur(g, this.hover); this.redrawLive(); return true; }
    if (!P && !s) return false;
    if (k === 'Enter') { if (!this.girdi) return false; if (P) { if (dist(P.cur, P.p.at(-1)!) > 0.5) P.p.push(P.cur); this.girdi = ''; this.app.changed(); } this.redrawLive(); return true; }
    if (k === 'Backspace') { if (!this.girdi) return false; this.girdi = this.girdi.slice(0, -1); } else if (/^[0-9]$/.test(k) || ((k === ',' || k === '.') && this.girdi && !/[.,]/.test(this.girdi))) this.girdi = (this.girdi + k).slice(0, 7); else return false;
    const w = this.hover; if (P) { const f = P.p.at(-1)!; P.cur = this.hedef(f, w ?? P.cur); } else if (s) s.b = this.hedef(s.a, w ?? s.b); this.redrawLive(); return true;
  }
  redrawLive() { this.dirtyL = true; this.ask(); }
  /** 3B görünüm üstteyken plan boyanmaz */
  get uyku() { return this._uyku; } set uyku(v) { if (v === this._uyku) return; this._uyku = v; if (v) this.cancel(); else { this.dirtyS = this.dirtyL = true; this.ask(); } } private _uyku = false;
  private ask() { if (!this.raf && !this._uyku) this.raf = requestAnimationFrame(() => { this.raf = 0; if (this.dirtyS) this.paintS(); else if (this.hasar) this.paintS(this.hasar); if (this.dirtyL) this.paintL(); else if (this.dirtyU) this.paintU(); }); }
  private hasarla(b: Box) { if (!boxOk(b)) return; this.hasar = this.hasar ? boxUnion(this.hasar, b) : b; this.ask(); }
  /** Sabit tuval şu anki görünümle mi çizilmiş (yakınlaştırma sırasında gerilmiş olabilir) */
  private get guncel() { const c = this.cam, d = this.drawn; return !this.dirtyS && c.x === d.x && c.y === d.y && c.z === d.z; }
  private mk(c: CanvasRenderingContext2D): Draw { return { c, z: this.cam.z, t: KAGIT[this.app.prefs.paper], img: (h) => this.app.image(h) }; }

  /* ================= çizim ================= */
  /** Planı çizer. h verilirse yalnız o kutunun kapladığı pikseller yenilenir. */
  private paintS(h?: Box) {
    if (h && !this.guncel) h = undefined; if (h) { this.isle(); if (this.hasar) h = boxUnion(h, this.hasar); } else this.asili = []; this.dirtyS = false; this.hasar = null; if (!h) this.yenidenMurekkep(); const t0 = performance.now(), { app, sc: c, cam } = this, d = this.mk(c), D = this.dpr; let v = cam.box(), px = [0, 0, this.s.width, this.s.height];
    if (h) {
      const a = cam.toScreen([h[0], h[3]]), b = cam.toScreen([h[2], h[1]]); px = [Math.max(0, Math.floor(a[0] * D) - 4), Math.max(0, Math.floor(a[1] * D) - 4), Math.min(this.s.width, Math.ceil(b[0] * D) + 4), Math.min(this.s.height, Math.ceil(b[1] * D) + 4)];
      if (px[2] <= px[0] || px[3] <= px[1]) return; const p = cam.toWorld([px[0] / D, px[3] / D]), q = cam.toWorld([px[2] / D, px[1] / D]); v = [p[0], p[1], q[0], q[1]]; this.sayac.parca++;
    } else { this.s.style.transform = ''; this.sayac.tam++; }
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); if (h) { c.beginPath(); c.rect(px[0], px[1], px[2] - px[0], px[3] - px[1]); c.clip(); }
    c.globalAlpha = 1; c.fillStyle = d.t.bg; c.fillRect(px[0], px[1], px[2] - px[0], px[3] - px[1]); cam.apply(c, D);
    if (app.prefs.showGrid) drawGrid(d, v, app.prefs.grid, app.prefs.gridTip, cam, D); const s = app.kagit ? undefined : app.sheet; c.save(); this.kirp(c);
    const ops = new Map(app.layers.map((l) => [l.id, l.op])), sira = new Map(app.layers.map((l, i) => [l.id, i])), els = app.visible(), gizli = this.hidden();
    for (const e of els) if (e.k === 'img' && !gizli.has(e.id)) { c.globalAlpha = ops.get(e.L) ?? 1; drawEl(d, e, v); } c.globalAlpha = 1;
    if (app.altlik) { c.globalAlpha = app.prefs.baseOp; drawBase(d, app.altlik, app.prefs.baseVis, v); c.globalAlpha = 1; } if (!app.kagit) { const l = app.kesitIzleri; if (l.length) kesitIzi(d, l, MAVI); }
    for (const e of app.yansiyan) { c.globalAlpha = ops.get(e.L) ?? 1; drawEl(d, e, v); } c.globalAlpha = 1;
    if (app.ghost) { c.save(); c.globalAlpha = 0.32; for (const e of app.golge) if (e.k === 'furn') drawFurn(d, e, { col: MAVI }); else if (e.k !== 'img') drawEl(d, e, v); c.restore(); }
    drawEls(d, els, { base: app.prefs.baseVis.mekan ? app.altlik : null, hepsi: app.planTum, op: (l) => ops.get(l) ?? 1, sira: (l) => sira.get(l) ?? 99, view: v, gizli }); c.restore();
    if (s?.box) { c.strokeStyle = d.t.faint; c.lineWidth = 1 / cam.z; c.setLineDash([10 / cam.z, 6 / cam.z]); c.strokeRect(s.box[0], s.box[1], s.box[2] - s.box[0], s.box[3] - s.box[1]); c.setLineDash([]); } c.restore();
    // Boyama komuttan sonra sürer: gerçek süre bir sonraki kareye kadar geçendir
    if (!h) { this.drawn = { x: cam.x, y: cam.y, z: cam.z }; requestAnimationFrame(() => { this.cost = this.cost * 0.6 + (performance.now() - t0) * 0.4; }); }
  }
  private kirp(c: CanvasRenderingContext2D) { const s = this.app.kagit ? undefined : this.app.sheet; if (s?.clip && s.box) { c.beginPath(); c.rect(s.box[0], s.box[1], s.box[2] - s.box[0], s.box[3] - s.box[1]); c.clip(); } }
  /** Mürekkep tuvalinde bekleyen çizgileri plana işler. Üstünde başka nesne yoksa plan yenilenmez, çizgi doğrudan basılır. */
  private isle() {
    const l = this.asili; if (!l.length) return; this.asili = []; if (!this.dirtyS) {
      // Plan hangi görünümle çizildiyse o görünümle basılır: yakınlaştırma sürerken de doğru yere oturur
      const v = this.app.visible(), n = new Map(v.map((e, i) => [e, i])), c = this.sc, k = Object.assign(new Camera(), { w: this.cam.w, h: this.cam.h }, this.drawn), d = { ...this.mk(c), z: k.z }; c.save(); k.apply(c, this.dpr); this.kirp(c);
      for (const e of l) { const i = n.get(e); if (i === undefined) continue; const b = elBox(e); if (v.some((x, k) => k > i && x.k !== 'stroke' && boxHit(elBox(x), b))) { this.hasar = this.hasar ? boxUnion(this.hasar, b) : b; this.ask(); } else { c.globalAlpha = this.app.layer(e.L).op; drawEl(d, e); this.sayac.ek++; } }
      c.restore();
    }
    this.yenidenMurekkep();
  }
  private hidden(): Set<string> { const g = this.drag; if (g?.t === 'tasi' && g.moved) return new Set(g.els.map((e) => e.id)); if (g?.t === 'tutamac') return new Set([g.e.id]); if (g?.t === 'grup' && g.moved) return new Set(g.g.els.map((e) => e.id)); if (g?.t === 'sil') return new Set(g.hit.keys()); return new Set(); }

  private renk(g: Extract<Drag, { t: 'ciz' }>) { return uc(g.m).carp ? g.col : murekkep(g.col, KAGIT[this.app.prefs.paper]); }
  /** Kalemin yatıklığı: 48° altında ucun yanı değmeye başlar, 20°’de tam yan */
  yatik(e: PointerEvent) { let a = (e as any).altitudeAngle as number | undefined; if (a === undefined || (!e.tiltX && !e.tiltY && !a)) { const x = Math.tan(rad(e.tiltX || 0)), y = Math.tan(rad(e.tiltY || 0)); a = Math.atan(1 / Math.max(1e-6, Math.hypot(x, y))); } return Math.max(0, Math.min(1, (0.84 - a) / 0.49)); }
  /** Çizginin kesinleşmemiş ucu: küçük tuval kalemin altına taşınır ve yalnız o yenilenir */
  private paintU() {
    this.dirtyU = false; const g = this.drag, c = this.uk, D = this.dpr, cam = this.cam; if (g?.t !== 'ciz' || g.duz) { this.ucGizle(); return; }
    const l = g.cz.uclar, [x, y] = cam.toScreen([l[1].x, l[1].y]), X = Math.round(x - UC / 2), Y = Math.round(y - UC / 2); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.u.width, this.u.height);
    c.setTransform(cam.z * D, 0, 0, -cam.z * D, (cam.w / 2 - cam.x * cam.z - X) * D, (cam.h / 2 + cam.y * cam.z - Y) * D); g.cz.uc(c, [...l, ...g.tahmin]); this.u.style.transform = `translate(${X}px,${Y}px)`; this.u.style.visibility = 'visible';
  }
  private ucGizle() { if (this.u.style.visibility !== 'hidden') this.u.style.visibility = 'hidden'; }
  private murekkepSil() { if (this.mDolu) { this.mc.setTransform(1, 0, 0, 1, 0, 0); this.mc.clearRect(0, 0, this.m.width, this.m.height); this.mDolu = false; } }
  /** Mürekkep tuvalini boşaltır; sürmekte olan çizgi varsa baştan basar */
  private yenidenMurekkep() { this.murekkepSil(); const g = this.drag; if (g?.t === 'ciz' && !g.duz) { this.cam.apply(this.mc, this.dpr); g.cz.hepsi(this.mc); this.mDolu = true; } }
  /** Saydam kalemlerde çizgi kendi üstünden geçince koyulaşmasın: opak çizilir, katman bütün olarak saydamlaşır */
  private katman(m: Stroke['m'] | null) { const o = m && ortu(m) < 1 ? String(ortu(m)) : '', b = m && uc(m).carp ? (KAGIT[this.app.prefs.paper].koyu ? 'screen' : 'multiply') : ''; if (this.ust.style.opacity !== o) this.ust.style.opacity = o; if (this.ust.style.mixBlendMode !== b) this.ust.style.mixBlendMode = b; }
  private cekT?: ReturnType<typeof setTimeout>;
  /** Çizerken kenar şeritleri geri çekilir. Dokunuşta kıpırdamaz, art arda çizgide titremez, ilk mürekkebi bekletmez. */
  private cekil(v: boolean) { clearTimeout(this.cekT); this.cekT = setTimeout(() => document.body.classList.toggle('ciziyor', v), v ? 120 : 420); }
  /** Kalem kalktı: plan ve arayüz kısa bir sessizlikten sonra yenilenir, ardışık çizgiler birbirini beklemez */
  private cizBitti() { this.ucGizle(); this.katman(null); this.app.kalemde = false; this.birak(320); }
  private birak(ms: number) { clearTimeout(this.bos); const f = () => { this.isle(); this.app.setMesgul(false); }; if (ms) this.bos = setTimeout(f, ms); else f(); }

  private paintL() {
    this.dirtyL = false; const { app, lc: c, cam } = this, d = this.mk(c), g = this.drag, z = cam.z;
    // Boş tuval gizlenir: ekran kartı her karede fazladan bir katman birleştirmesin
    const dolu = !!(this.poly || app.sel.size || this.snapAt || this.peers.length || (this.ghostFurn && app.place) || (app.prefs.tool === 'silgi' && this.hover) || (g && (g.t === 'ciz' ? g.duz : g.t !== 'kaydir'))), gor = dolu ? '' : 'hidden'; if (this.l.style.visibility !== gor) this.l.style.visibility = gor; if (!dolu) { if (g?.t === 'ciz') this.paintU(); return; }
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.l.width, this.l.height); cam.apply(c, this.dpr); c.globalAlpha = 1;
    if (g?.t === 'ciz') { if (g.duz) { c.strokeStyle = this.renk(g); c.lineWidth = g.w; c.lineCap = 'round'; c.beginPath(); c.moveTo(...g.duz[0]); c.lineTo(...g.duz[1]); c.stroke(); } else this.paintU(); }
    if (g?.t === 'tasi' && g.moved) for (const e of g.now) drawEl(d, e); if (g?.t === 'grup' && g.moved) this.grupCiz(d, g); if (g?.t === 'tutamac') drawEl(d, g.now); if (g?.t === 'sil') for (const l of g.hit.values()) if (l) for (const e of l) drawEl(d, e);
    if (g?.t === 'sil' && g.nesne) for (const e of g.nesne) { c.save(); c.globalAlpha = 0.35; drawEl(d, e); c.restore(); this.silIsareti(d, e); }
    if (app.prefs.tool === 'silgi' && app.prefs.silNesne && this.hover && !g) { const e = this.pickSil(this.hover, 7 / z); if (e) this.silIsareti(d, e); }
    if (g?.t === 'sekil') this.shape(d, g); if (this.poly) this.drawPoly(d);
    if (this.ghostFurn && app.place) { c.save(); c.globalAlpha = 0.75; drawFurn(d, this.ghostFurn, { col: MAVI }); c.restore(); this.kontrol(d, this.ghostFurn); }
    if (g?.t === 'kement') { c.strokeStyle = MAVI; c.fillStyle = 'rgba(37,99,235,.08)'; c.lineWidth = 1.4 / z; c.setLineDash([6 / z, 4 / z]); c.beginPath(); (g.rect ? rectPts(g.pts[0], g.pts.at(-1)!) : g.pts).forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); c.fill(); c.stroke(); c.setLineDash([]); }
    this.selection(d);
    if (this.snapAt) { const [x, y] = this.snapAt, r = 5 / z; c.strokeStyle = MAVI; c.lineWidth = 2 / z; c.strokeRect(x - r, y - r, 2 * r, 2 * r); }
    if (app.prefs.tool === 'silgi' && this.hover && !app.prefs.silNesne) { c.strokeStyle = d.t.soft; c.lineWidth = 1.2 / z; c.beginPath(); c.arc(...this.hover, app.prefs.w.silgi / 2 / z, 0, 7); c.stroke(); }
    for (const p of this.peers) {
      if (p.pts && p.pts.length > 1) { c.strokeStyle = p.col; c.globalAlpha = 0.7; c.lineWidth = p.w ?? 3; c.lineCap = c.lineJoin = 'round'; c.beginPath(); p.pts.forEach((q, i) => (i ? c.lineTo(...q) : c.moveTo(...q))); c.stroke(); c.globalAlpha = 1; }
      if (p.at) { const [x, y] = cam.toScreen(p.at); c.save(); c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.fillStyle = p.col; c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); c.font = "600 12px 'Archivo Variable', system-ui"; const w = c.measureText(p.ad).width; c.beginPath(); c.roundRect(x + 9, y - 10, w + 14, 20, 6); c.fill(); c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.fillText(p.ad, x + 16, y + 0.5); c.restore(); }
    }
  }
  /** Çizerken imlecin yanında ölçü */
  private label(d: Draw, p: XY, s: string, yazilan = false) { const { c } = d, [x, y] = this.cam.toScreen(p); c.save(); c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.font = "500 13px 'IBM Plex Mono', monospace"; const w = c.measureText(s).width + 16, X = Math.min(x + 16, this.cam.w - w - 6), Y = Math.max(8, y - 38); c.fillStyle = yazilan ? MAVI : '#1E2530'; c.beginPath(); c.roundRect(X, Y, w, 26, 7); c.fill(); c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.fillText(s, X + 8, Y + 13.5); c.restore(); }
  private shape(d: Draw, g: Extract<Drag, { t: 'sekil' }>) {
    const { c, z } = d, { a, b } = g, col = murekkep(this.app.prefs.col, d.t); if (g.k === 'olcu' || g.k === 'kalibre') { drawDim(d, a, b, 0, g.k === 'kalibre' ? MAVI : undefined); this.label(d, b, mt(dist(a, b))); return; }
    c.strokeStyle = col; c.lineCap = c.lineJoin = 'round';
    if (g.k === 'cizgi') { c.lineWidth = Math.max(this.app.prefs.w.cizgi / z, 0.8 / z); if (this.app.prefs.dash) c.setLineDash([10 / z, 7 / z]); c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke(); c.setLineDash([]); this.label(d, b, this.girdi ? this.girdi + ' cm' : mt(dist(a, b)), !!this.girdi); }
    else { c.lineWidth = 1.8 / z; c.fillStyle = col; c.beginPath(); rectPts(a, b).forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); c.save(); c.globalAlpha = 0.15; c.fill(); c.restore(); c.stroke(); const w = Math.abs(b[0] - a[0]), h = Math.abs(b[1] - a[1]); this.label(d, b, `${mt(w)} × ${mt(h)} · ${m2(w * h)}`); }
  }
  private drawPoly(d: Draw) {
    const P = this.poly!, { c, z } = d, pts = [...P.p, P.cur]; if (P.k === 'duvar') { if (pts.length > 1 && dist(pts[0], pts.at(-1)!) > 0.1) { c.fillStyle = d.t.wall; c.globalAlpha = 0.8; c.fill(wallPoly({ p: dedupe(pts), t: this.app.prefs.wallT }).path); c.globalAlpha = 1; } }
    else { const col = murekkep(this.app.prefs.col, d.t); c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 1.8 / z; c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); if (pts.length > 2) { c.save(); c.globalAlpha = 0.13; c.fill(); c.restore(); } c.stroke(); }
    c.fillStyle = MAVI; for (const p of P.p) { c.beginPath(); c.arc(...p, 4 / z, 0, 7); c.fill(); } const s = mt(dist(P.p.at(-1)!, P.cur)); this.label(d, P.cur, this.girdi ? this.girdi + ' cm' : P.k === 'alan' && pts.length > 2 ? `${s} · ${m2(area(pts))}` : s, !!this.girdi);
  }
  private selection(d: Draw) {
    const sel = this.selEls(); if (!sel.length) return; const { c, z } = d; c.strokeStyle = MAVI; c.lineWidth = 1.6 / z;
    if (this.drag?.t === 'grup') { this.grupKutu(d); return; }
    if (sel.length === 1) {
      const e = sel[0]; if (e.k === 'furn') this.kontrol(d, e); if (e.k === 'furn' || e.k === 'img') { const q = e.k === 'furn' ? furnCorners(e) : imgCorners(e); c.strokeStyle = MAVI; c.lineWidth = 1.6 / z; c.beginPath(); q.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); c.stroke(); }
      else if (e.k === 'line' || e.k === 'wall' || e.k === 'area') { c.beginPath(); e.p.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); if (e.k === 'area' || e.closed) c.closePath(); c.stroke(); } else if (e.k === 'stroke' || e.k === 'hat') { c.save(); c.globalAlpha = 0.3; c.lineCap = c.lineJoin = 'round'; c.lineWidth = e.w + 4 / z; c.stroke(this.izYolu(e)); c.restore(); } else this.boxRect(c, elBox(e), z);
      if (this.drag?.t === 'tasi' && this.drag.moved) return;
      const sn = this.noktaSec?.id === e.id ? this.noktaSec.i : -1; for (const h of this.handles(e)) { c.beginPath(); if (h.t === 'ara') { c.arc(...h.p, 3.4 / z, 0, 7); c.save(); c.globalAlpha = 0.75; c.fillStyle = '#fff'; c.fill(); c.lineWidth = 1.1 / z; c.stroke(); c.restore(); continue; } if (h.t === 'uc' && h.i === sn) { c.arc(...h.p, 7 / z, 0, 7); c.fillStyle = MAVI; c.fill(); c.strokeStyle = '#fff'; c.stroke(); c.strokeStyle = MAVI; continue; } if (h.t === 'don') { const t = this.rotBase(e); c.moveTo(...t); c.lineTo(...h.p); c.stroke(); c.beginPath(); c.arc(...h.p, 7.5 / z, 0, 7); c.fillStyle = MAVI; } else { c.arc(...h.p, 6 / z, 0, 7); c.fillStyle = '#fff'; } c.fill(); c.stroke(); }
      if (this.drag?.t === 'tutamac') { const n = this.drag.now; if (n.k === 'furn') this.label(d, this.drag.h.p, this.drag.h.t === 'don' ? `${Math.round(normDeg(n.r))}°` : n.mer ? `${merdivenBilgi(n.f, n.mer).yazi} · kol ${Math.round(n.mer.g)}` : `${/kişi$/.test(boyYazi(n, [])) ? boyYazi(n, []) + ' · ' : ''}${Math.round(n.w)} × ${Math.round(n.d)} cm`); else if (n.k === 'line' || n.k === 'wall') this.label(d, this.drag.h.p, mt(pathLen(n.p, !!n.closed))); else if (n.k === 'area') this.label(d, this.drag.h.p, m2(area(n.p))); else if (n.k === 'dim') this.label(d, this.drag.h.p, mt(dist(n.a, n.b))); }
    } else {
      // Seçilen çizgiler kendi izinden mavi parlar; öbür nesneler kutusuyla
      c.save(); c.lineCap = c.lineJoin = 'round'; for (const e of sel) if (e.k === 'stroke' || e.k === 'line' || e.k === 'hat') { c.globalAlpha = 0.34; c.lineWidth = e.w + 4 / z; c.stroke(this.izYolu(e)); } c.restore();
      c.lineWidth = 1.2 / z; c.setLineDash([5 / z, 3 / z]); for (const e of sel) if (e.k !== 'stroke' && e.k !== 'line' && e.k !== 'hat') this.boxRect(c, elBox(e), z); c.setLineDash([]);
    }
    this.grupKutu(d);
  }
  private izler = new WeakMap<El, Path2D>();
  private izYolu(e: Stroke | Line | Hat) { let p = this.izler.get(e); if (!p) { p = new Path2D(); (e.k === 'line' ? e.p : e.k === 'hat' ? hatPlan(e) : strokePts(e).map((q) => [q.x, q.y] as XY)).forEach((q, i) => (i ? p!.lineTo(...q) : p!.moveTo(...q))); if (e.k === 'line' && e.closed) p.closePath(); this.izler.set(e, p); } return p; }

  /* ---- ortak kutu: büyütme ve döndürme ---- */
  /** Birden çok nesne ya da tek bir kalem çizgisi köşelerinden büyür, altındaki tutamaçtan döner */
  private grup(hepsi = false): Grup | null {
    const { app } = this; if (app.readonly || !app.sel.size) return null; const els = app.els.filter((e) => app.sel.has(e.id) && app.editable(e)); if (!els.length || (!hepsi && els.length === 1 && (els[0].k !== 'stroke' || this.nok?.id === els[0].id))) return null;
    const b = els.length === 1 && els[0].k === 'furn' ? boxOf([[els[0].at[0], els[0].at[1]]]) : elsBox(els); return boxOk(b) ? { els, b } : null;
  }
  private grupTut(g: Grup): Handle[] { const p = 7 / this.cam.z, b = boxGrow(g.b, p); return [...kutuKose(b).map((q, i): Handle => ({ t: 'kose', i, p: q })), { t: 'don', i: 0, p: [(b[0] + b[2]) / 2, b[1] - 26 / this.cam.z] }]; }
  private grupKutu(d: Draw) {
    const { c, z } = d, D = this.drag, s = D?.t === 'grup' ? D : null, g = s?.g ?? (D && D.t !== 'kaydir' ? null : this.grup()); if (!g) return; const f = donNokta(s?.d ?? { c: [0, 0] }), H = this.grupTut(g), q = H.slice(0, 4).map((h) => f(h.p)), don = f(H[4].p), alt = f([H[4].p[0], H[0].p[1]]);
    c.save(); c.strokeStyle = MAVI; c.lineWidth = 1.4 / z; c.beginPath(); q.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); c.moveTo(...alt); c.lineTo(...don); c.stroke(); for (const p of q) { c.beginPath(); c.arc(...p, 6 / z, 0, 7); c.fillStyle = '#fff'; c.fill(); c.stroke(); } c.beginPath(); c.arc(...don, 7.5 / z, 0, 7); c.fillStyle = MAVI; c.fill(); c.restore();
    if (s) { const k = s.d.k ?? 1, b = g.b; this.label(d, s.kip === 'don' ? don : s.tus ? this.hover ?? q[2] : q[(kutuKose(b).findIndex((p) => dist(p, s.k0) < 0.01) + 4) % 4], s.kip === 'don' ? `${Math.round(s.d.a ?? 0)}°` : `%${this.girdi || Math.round(k * 100)} · ${mt((b[2] - b[0]) * k)} × ${mt((b[3] - b[1]) * k)}`, !!this.girdi); }
  }
  /** Sürerken çizgiler yeniden kurulmaz, tuvalin ölçeği değişir */
  private grupCiz(d: Draw, g: Extract<Drag, { t: 'grup' }>) {
    const { c } = d, o = g.d, k = o.k ?? 1, [x, y] = rot([k, 0], o.a ?? 0), D = { ...d, z: d.z * k }; for (const e of g.g.els) { if (e.k !== 'stroke' && e.k !== 'line' && e.k !== 'img') { drawEl(d, donustur(e, o)); continue; } c.save(); c.translate(...o.c); c.transform(x, y, -y, x, 0, 0); c.translate(-o.c[0], -o.c[1]); drawEl(D, e); c.restore(); }
  }
  private grupBasla(id: number, kip: 'olcek' | 'don', g: Grup, bas: XY, c0: XY, k0: XY, tus = false): Extract<Drag, { t: 'grup' }> { this.girdi = ''; const d = { t: 'grup' as const, id, kip, g, d: { c: c0, k: 1, a: 0 }, bas, c0, k0, moved: false, tus }; this.drag = d; return d; }
  private grupSur(g: Extract<Drag, { t: 'grup' }>, w: XY, shift = false, alt = false) {
    if (g.kip === 'don') { const A = (p: XY) => (Math.atan2(p[1] - g.c0[1], p[0] - g.c0[0]) * 180) / Math.PI; let a = ((A(w) - A(g.bas) + 540) % 360) - 180; const n = Math.round(a / 15) * 15; if (!alt && (shift || Math.abs(a - n) < 3)) a = n; this.grupVer(g, { c: g.c0, a: r1(a) }); return; }
    if (this.girdi) return; const orta: XY = [(g.g.b[0] + g.g.b[2]) / 2, (g.g.b[1] + g.g.b[3]) / 2], c = alt && !g.tus ? orta : g.c0; let k: number;
    if (g.tus) { const r = dist(g.bas, c); k = 1 + (dist(w, c) - r) / Math.max(r, 60 / this.cam.z); } else { const u: XY = [g.k0[0] - c[0], g.k0[1] - c[1]], v: XY = [g.k0[0] + w[0] - g.bas[0] - c[0], g.k0[1] + w[1] - g.bas[1] - c[1]], L = u[0] ** 2 + u[1] ** 2; k = L > 1e-6 ? (u[0] * v[0] + u[1] * v[1]) / L : 1; }
    this.grupVer(g, { c, k: oranla(k, shift ? 0.1 : 0.01) });
  }
  private grupVer(g: Extract<Drag, { t: 'grup' }>, d: Donusum) { g.d = d; if (!g.moved && ((d.k ?? 1) !== 1 || d.a)) { g.moved = true; this.hasarla(elsBox(g.g.els)); } this.redrawLive(); this.onOlcek?.(d.k ?? 1); }
  private grupBitir(g: Extract<Drag, { t: 'grup' }>) { this.girdi = ''; this.gizliydi(g); if (this.drag === g) this.drag = null; this.donusumYaz(g.g.els, g.d); this.onOlcek?.(1); this.redrawLive(); }
  private donusumYaz(els: El[], d: Donusum) { if ((d.k ?? 1) === 1 && !d.a && !d.ayna) return; this.app.commit(els.map((e) => donustur(e, d)).filter((n, i) => JSON.stringify(n) !== JSON.stringify(els[i])) as any); }
  /** Büyütme sürerken yüzdeyi çubuğa bildirir */ onOlcek: ((k: number) => void) | null = null;
  private ortasi(g: Grup): XY { return [(g.b[0] + g.b[2]) / 2, (g.b[1] + g.b[3]) / 2]; }
  /** Seçimi ortasından büyütür, döndürür ya da aynalar; tek adımda geri alınır */
  donusum(d: Omit<Donusum, 'c'>) { const g = this.grup(true); if (!g) return; if (this.drag?.t === 'grup') this.vazgec(); this.donusumYaz(g.els, { ...d, c: this.ortasi(g) }); this.redrawLive(); }
  /** Çubuktaki yüzdeden ya da S tuşuyla canlı büyütme. imlec: fare seçimden uzaklaştıkça büyür, tıklayınca biter */
  olcekBasla(imlec = false): boolean { if (this.drag || this.poly) return false; const g = this.grup(true); if (!g) return false; const c = this.ortasi(g); this.grupBasla(-1, 'olcek', g, this.hover ?? c, c, c, imlec); this.redrawLive(); return true; }
  olcekVer(k: number) { const g = this.drag; if (g?.t === 'grup') this.grupVer(g, { c: g.c0, k: oranla(k, 0.01) }); }
  olcekBitir() { const g = this.drag; if (g?.t === 'grup') this.grupBitir(g); }
  /** Süren büyütmeyi, sonra nokta düzenlemeyi bırakır; bırakacak bir şey yoksa false */
  vazgec(): boolean { const g = this.drag; if (g?.t === 'grup') { this.girdi = ''; this.cancelDrag(); this.onOlcek?.(1); return true; } if (this.noktaSec) { this.noktaSec = null; this.app.changed('ustte'); return true; } if (this.nok) { this.nok = null; this.app.changed('ustte'); return true; } return false; }

  /* ---- noktadan düzenleme ---- */
  /** Noktalarından düzenlenen serbest çizgi */ private nok: { id: string; e: Stroke; s: Dugumlu } | null = null; /** seçili nokta: Sil onu siler */ private nSec: { id: string; i: number } | null = null;
  get noktaSec() { const s = this.nSec; return s && this.app.sel.size === 1 && this.app.sel.has(s.id) ? s : null; } set noktaSec(v) { this.nSec = v; }
  /** Bu çizginin noktaları açık mı */
  get noktali() { const n = this.nok; return !!n && this.app.sel.size === 1 && this.app.sel.has(n.id); }
  /** Serbest çizgide noktaları açar ya da kapatır */
  noktaAc(v = !this.noktali) { const e = this.app.sel.size === 1 ? this.app.els.find((x) => this.app.sel.has(x.id)) : undefined; this.nSec = null; this.nok = v && e?.k === 'stroke' && this.app.editable(e) ? { id: e.id, e, s: dugumle(strokePts(e), 5 / this.cam.z) } : null; this.app.changed('ustte'); }
  private dugum(e: Stroke): Dugumlu | null { const n = this.nok; if (!n || n.id !== e.id) return null; if (n.e !== e && this.drag?.t !== 'tutamac') { n.e = e; n.s = dugumle(strokePts(e), 5 / this.cam.z); this.nSec = null; } return n.s; }
  /** Düzenlenen çizgiyi yazar; düğümler yerinde kalır */
  private nokYaz(e: Stroke, s: Dugumlu) { this.app.commit([dugumluCizgi(e, s) as any]); const y = this.app.els.find((x) => x.id === e.id); this.nok = y?.k === 'stroke' ? { id: y.id, e: y, s } : null; }
  /** Seçili noktayı siler. false: seçili nokta yok */
  noktaSil(): boolean {
    const s = this.noktaSec, e = s && this.app.els.find((x) => x.id === s.id); if (!s || !e || !this.app.editable(e)) return false; const az = () => { this.app.toast('Bu çizginin daha az noktası olamaz.'); return true; };
    if (e.k === 'stroke') { const d = this.dugum(e); if (!d) return false; const y = dugumSil(d, s.i); if (!y) return az(); this.nSec = null; this.nokYaz(e, y); } else if (e.k === 'line' || e.k === 'wall' || e.k === 'area') { if (e.p.length <= (e.k === 'area' || e.closed ? 3 : 2)) return az(); this.nSec = null; this.app.commit([{ ...e, p: e.p.filter((_, i) => i !== s.i) } as any]); } else return false; this.app.changed('ustte'); return true;
  }
  /** Çizginin el titremesini alır */
  yumusat() { const e = this.nok && this.app.els.find((x) => x.id === this.nok!.id); if (e?.k !== 'stroke') return; const s = this.dugum(e); if (s) { this.nokYaz(e, yumusat(s, 6)); this.app.changed('ustte'); } }
  private boxRect(c: CanvasRenderingContext2D, b: [number, number, number, number], z: number) { const p = 4 / z; c.strokeRect(b[0] - p, b[1] - p, b[2] - b[0] + 2 * p, b[3] - b[1] + 2 * p); }
  /** Kullanım payı ve çakışma uyarısı */
  private kontrol(d: Draw, e: Furn) {
    const { c, z } = d, t = item(e.f); if (t?.pay) { const q = [[-e.w / 2, -e.d / 2], [e.w / 2, -e.d / 2], [e.w / 2, -e.d / 2 - t.pay], [-e.w / 2, -e.d / 2 - t.pay]].map(([x, y]) => { const v = rot([x, y], e.r); return [e.at[0] + v[0], e.at[1] + v[1]] as XY; }); c.save(); c.strokeStyle = MAVI; c.fillStyle = 'rgba(37,99,235,.06)'; c.lineWidth = 1 / z; c.setLineDash([5 / z, 4 / z]); c.beginPath(); q.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); c.fill(); c.stroke(); c.restore(); }
    if (this.cakisma(e)) { c.save(); c.fillStyle = 'rgba(215,38,43,.14)'; c.strokeStyle = UYARI; c.lineWidth = 2.4 / z; c.beginPath(); const q = iz(e); for (const k of q) { k.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); } c.fill(); if (q.length === 1) c.stroke(); c.restore(); }
  }
  cakisma(e: Furn): boolean {
    const t = item(e.f); if (t?.bosluk || t?.gecirgen) return false; const P = iz(e), carp = (k: XY[]) => P.some((q) => girme(q, k) > 1.5); for (const w of this.app.geometry.axes) { const L = dist(w.a, w.b); if (L < 1) continue; if (carp(furnCorners({ at: [(w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2], w: L, d: w.t, r: (Math.atan2(w.b[1] - w.a[1], w.b[0] - w.a[0]) * 180) / Math.PI }))) return true; }
    for (const o of this.app.visible()) if (o.k === 'furn' && o.id !== e.id && !item(o.f)?.bosluk && !item(o.f)?.gecirgen && iz(o).some(carp)) return !(altUst(e.f) && altUst(o.f) && altUst(e.f) !== altUst(o.f)); return false;
  }

  /* ================= seçim tutamaçları ================= */
  selEls(): El[] { const g = this.drag; if (g?.t === 'tasi' && g.moved) return g.now; if (g?.t === 'tutamac') return [g.now]; return this.app.sel.size ? this.app.shown.filter((e) => this.app.sel.has(e.id)) : []; }
  private rotBase(e: El): XY { const h = e.k === 'furn' ? e.d : (e as Img).h, q = rot([0, -h / 2], (e as Furn).r), at = (e as Furn).at; return [at[0] + q[0], at[1] + q[1]]; }
  private handles(e: El): Handle[] {
    if (this.app.readonly || !this.app.editable(e)) return []; const z = this.cam.z;
    if (e.k === 'furn' || e.k === 'img') { const c = e.k === 'furn' ? furnCorners(e) : imgCorners(e), h = e.k === 'furn' ? e.d : e.h, q = rot([0, -h / 2 - 30 / z], e.r), out: Handle[] = [{ t: 'don', i: 0, p: [e.at[0] + q[0], e.at[1] + q[1]] }]; if (!(e.k === 'furn' && item(e.f)?.sabit)) c.forEach((p, i) => out.push({ t: 'kose', i, p })); return out; }
    if (e.k === 'stroke') { const s = this.dugum(e); return s ? s.n.map((k, i) => ({ t: 'uc' as const, i, p: [s.pts[k].x, s.pts[k].y] as XY })) : []; }
    if (e.k === 'line' || e.k === 'wall' || e.k === 'area') {
      if (e.p.length > 60) return []; const out: Handle[] = e.p.map((p, i) => ({ t: 'uc' as const, i, p })), n = e.p.length, kapa = e.k === 'area' || !!e.closed; if (this.drag?.t !== 'tutamac') for (let i = 0; i < (kapa ? n : n - 1); i++) { const a = e.p[i], b = e.p[(i + 1) % n]; if (dist(a, b) * z > 46) out.push({ t: 'ara', i, p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }); } return out;
    } if (e.k === 'dim') { const [a, b] = dimPts(e); return [{ t: 'uc', i: 0, p: e.a }, { t: 'uc', i: 1, p: e.b }, { t: 'olcu', i: 0, p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }]; } return [];
  }

  /* ================= yakalama ================= */
  /** Uç nokta > yön > adım. Bir noktadan giderken boy, adımın katlarında ilerler: köşeden başlayan duvar da 5, 10, 15… uzar. */
  private snap(p: XY, from?: XY, skip = false): XY {
    this.snapAt = null; if (skip) return p; const P = this.app.prefs, r = 12 / this.cam.z, dik = from && P.dik ? ortho(from, p, 180, 90) : null; if (P.snap) { let q = this.app.yakalama.snap.near(p, r); if (this.poly) for (const v of this.poly.p) if (dist(v, p) < r && (!q || dist(v, p) < dist(q, p))) q = v; if (q && !(from && dist(q, from) < 0.01)) {
      // Yatay ya da düşey giderken yakalanan nokta yalnız boyu belirler, çizgi eğrilmez
      const o = dik ?? (from && ortho(from, p, 4)); if (from && o && o !== p) { const yatay = Math.abs(o[1] - from[1]) < 1e-6, dusey = Math.abs(o[0] - from[0]) < 1e-6; if ((yatay && Math.abs(q[1] - from[1]) > 0.5) || (dusey && Math.abs(q[0] - from[0]) > 0.5)) { this.snapAt = q; return yatay ? [r1(q[0]), from[1]] : [from[0], r1(q[1])]; } }
      this.snapAt = q; return [q[0], q[1]]; } }
    if (from) {
      const o = dik ?? (P.snap ? ortho(from, p, 4) : p); if (o !== p) { const L = dist(from, o); if (P.grid && L > 0) { const k = (Math.round(L / P.grid) * P.grid) / L; return [r1(from[0] + (o[0] - from[0]) * k), r1(from[1] + (o[1] - from[1]) * k)]; } return [r1(o[0]), r1(o[1])]; }
      const g = snapGrid([p[0] - from[0], p[1] - from[1]], P.grid); return [r1(from[0] + g[0]), r1(from[1] + g[1])];
    }
    const g = snapGrid(p, P.grid); return [r1(g[0]), r1(g[1])];
  }
  private snapFurn(f: Furn, at: XY, keepR = false): Furn {
    const t = item(f.f), P = this.app.prefs, G = this.app.yakalama; if (P.snap && t?.bosluk) { const s = snapIntoWall(at, f.r, G.axes, 30 / this.cam.z + 10); if (s) return { ...f, at: [r1(s.at[0]), r1(s.at[1])], r: r1(s.r), d: s.d }; }
    if (P.snap && t?.duvar) { const s = snapToWall(at, f.d, G.faces, Math.min(35, 14 / this.cam.z + 8)); if (s && (!keepR || Math.abs(((s.r - f.r + 540) % 360) - 180) < 1)) { const k = this.komsu(f, s.at, s.r, s.uc); return { ...f, at: [r1(k[0]), r1(k[1])], r: r1(s.r) }; } }
    // Görünüşte figür zemine basar
    if (t?.siluet && this.app.kagit && Math.abs(at[1] - f.d / 2) < 14 / this.cam.z + 8) return { ...f, at: [r1(snapGrid(at, P.grid)[0]), r1(f.d / 2)] };
    const g = snapGrid(at, P.grid); if (P.snap && t?.kat === 'Yapı' && !t.bosluk && !t.duvar) { const k = this.yanas(f, at, g); if (k) return { ...f, at: k }; } return { ...f, at: [r1(g[0]), r1(g[1])] };
  }
  /** Merdiven, kolon, asansör: her kenarı en yakın duvar yüzüne ayrı ayrı oturur; oturmayan yön adımda kalır */
  private yanas(f: Furn, at: XY, g: XY): XY | null {
    const u = rot([1, 0], f.r), v = rot([0, 1], f.r), tol = Math.min(35, 14 / this.cam.z + 6), en = [tol, tol], kay = [0, 0], iki: [XY, number, XY, number][] = [[u, f.w / 2, v, f.d / 2], [v, f.d / 2, u, f.w / 2]];
    for (const F of this.app.yakalama.faces) { if (!F.n) continue; iki.forEach(([x, h, y, h2], i) => { const c = F.n![0] * x[0] + F.n![1] * x[1]; if (Math.abs(c) < 0.9998) return; const boy = [F.a, F.b].map((q) => (q[0] - at[0]) * y[0] + (q[1] - at[1]) * y[1]); if (Math.min(...boy) > h2 - 5 || Math.max(...boy) < 5 - h2) return; const m = (F.a[0] - at[0]) * x[0] + (F.a[1] - at[1]) * x[1] + Math.sign(c) * h; if (Math.abs(m) < en[i]) { en[i] = Math.abs(m); kay[i] = m; } }); }
    if (en[0] === tol && en[1] === tol) return null; const s: XY = [g[0] - at[0], g[1] - at[1]], a = en[0] < tol ? kay[0] : s[0] * u[0] + s[1] * u[1], b = en[1] < tol ? kay[1] : s[0] * v[0] + s[1] * v[1]; return [r1(at[0] + u[0] * a + v[0] * b), r1(at[1] + u[1] * a + v[1] * b)];
  }
  /** Duvar boyunca kayarken komşu nesnenin ya da köşenin tam yanına oturur; yoksa duvar ucundan adımın katlarında durur */
  private komsu(f: Furn, at: XY, r: number, uc: XY): XY {
    const u = rot([1, 0], r), tol = 8 / this.cam.z + 2; let best = tol, dx = 0; const s0 = at[0] * u[0] + at[1] * u[1], n: XY = [-u[1], u[0]], h0 = at[0] * n[0] + at[1] * n[1], yan = (p: XY) => { const s = p[0] * u[0] + p[1] * u[1]; for (const k of [-1, 1]) { const e = s - (s0 + (k * f.w) / 2); if (Math.abs(e) < Math.abs(best)) { best = Math.abs(e); dx = e; } } };
    for (const o of this.app.visible()) if (o.k === 'furn' && o.id !== f.id) for (const c of furnCorners(o)) if (Math.abs(c[0] * n[0] + c[1] * n[1] - h0) < f.d / 2 + 6) yan(c);
    for (const w of this.app.yakalama.faces) if (w.n && Math.abs(w.n[0] * n[0] + w.n[1] * n[1]) < 0.05) { const q = closestOnSeg(at, w.a, w.b).q; if (Math.abs(q[0] * n[0] + q[1] * n[1] - h0) < f.d / 2 + 15) yan(q); }
    const G = this.app.prefs.grid; if (!dx && best === tol && G) { const bas = s0 - f.w / 2 - (uc[0] * u[0] + uc[1] * u[1]); dx = Math.round(bas / G) * G - bas; } return [at[0] + u[0] * dx, at[1] + u[1] * dx];
  }

  /* ================= giriş ================= */
  private pos(e: { clientX: number; clientY: number }): XY { return [e.clientX - this.yer.x, e.clientY - this.yer.y]; }
  private yerOlc() { const r = this.host.getBoundingClientRect(); this.yer = { x: r.left, y: r.top }; }
  private down(e: PointerEvent) {
    if (!this.drag) this.yerOlc(); const s = this.pos(e), w = this.cam.toWorld(s), odak = document.activeElement; if (odak instanceof HTMLElement && odak !== document.body) odak.blur();
    if (e.pointerType === 'pen') { this.penSeen = true; this.penAt = this.penTemas = performance.now(); if (this.drag && this.touches.has(this.drag.id)) this.cancelDrag(); if (this.touches.size) { if (this.tap && performance.now() - this.tap.t < 700) { [this.cam.x, this.cam.y, this.cam.z] = this.tap.cam; this.camChanged(); } this.touches.clear(); this.pinch = null; this.tap = null; } }
    if (e.pointerType === 'touch') {
      // Kalem kâğıttayken avuç yok sayılır; kalem havada dururken öbür elin parmağı çalışır
      const t = performance.now(); if ((this.drag && (this.drag as any).pen) || t - this.penTemas < 250 || (t - this.penAt < 500 && Math.max(e.width || 0, e.height || 0) > 44)) return;
      this.touches.set(e.pointerId, s); try { this.ust.setPointerCapture(e.pointerId); } catch { /* bitti */ }
      if (this.touches.size === 1) this.tap = { n: 1, t, son: t, moved: false, bas: new Map(), cam: [this.cam.x, this.cam.y, this.cam.z] }; else if (this.tap) { this.tap.n = Math.max(this.tap.n, this.touches.size); this.tap.son = t; } this.tap?.bas.set(e.pointerId, s);
      if (this.touches.size >= 2) { const g = this.drag; if (g && !(g.t === 'ciz' && g.cz.pts.length > 25 && performance.now() - g.at > 350)) this.cancelDrag(); if (!this.drag) { const [a, b] = [...this.touches.values()]; this.pinch = { d: dist(a, b), c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; } return; }
    } else { try { this.ust.setPointerCapture(e.pointerId); } catch { /* bitti */ } }
    if (this.drag?.t === 'grup' && this.drag.tus) { if (e.button === 2) this.vazgec(); else this.grupBitir(this.drag); return; }
    if (this.drag) return;
    const pan = e.button === 1 || this.space || (e.pointerType === 'mouse' && e.button === 2) || this.app.prefs.tool === 'el'; if (pan) { this.drag = { t: 'kaydir', id: e.pointerId, last: s, from: s }; return; }
    const barrel = e.pointerType === 'pen' && (e.button === 5 || e.button === 2 || (e.buttons & 34) !== 0), tool = barrel ? 'silgi' : this.app.prefs.tool, finger = e.pointerType === 'touch';
    if (this.app.edit) { this.app.edit = null; this.app.changed('ustte'); return; }
    if (this.app.readonly) { this.drag = { t: 'kaydir', id: e.pointerId, last: s, from: s }; if (this.app.viewRev && !finger) this.app.toast('Revizyon salt okunur. Çizmek için canlı hâle dön ya da öneri olarak çoğalt.'); return; }
    if (finger && this.app.prefs.parmak === 'kaydir' && !['sec', 'tefris'].includes(tool)) { this.drag = { t: 'kaydir', id: e.pointerId, last: s, from: s, esik: 9 }; return; }
    this.begin(e, s, w, tool, finger);
  }
  private begin(e: PointerEvent, s: XY, w: XY, tool: string, finger: boolean) {
    const { app } = this, P = app.prefs, id = e.pointerId; if (!this.poly) this.girdi = '';
    switch (tool) {
      case 'kalem': case 'kursun': case 'kara': case 'komur': case 'firca': case 'kece': case 'sulu': case 'fosfor': { if (!this.canDraw(this.app.cizKat)) return; const pen = e.pointerType === 'pen', kal = Math.max(0.02, Math.round((P.w[tool] / this.cam.z) * 100) / 100), g: Drag = { t: 'ciz', id, m: tool, col: P.col, w: kal, pen, at: performance.now(), cz: this.yeniCizgi(kal, tool), tahmin: [], from: s, bs: new BasincOku(tool, P.basinc, pen) }; this.drag = g; clearTimeout(this.bos); app.kalemde = true; app.setMesgul(true);
        if (ortu(tool) < 1 || !this.guncel) this.isle(); this.katman(tool); this.cam.apply(this.mc, this.dpr); this.mDolu = true; g.cz.ekle(this.mc, { x: w[0], y: w[1], p: g.bs.oku(e.pressure, e.timeStamp, 0), e: pen ? this.yatik(e) : 0 }); this.dirtyU = true; if (app.sel.size) this.dirtyL = true; this.ask(); return; }
      case 'cizgi': case 'dikdortgen': case 'olcu': case 'kalibre': { if (tool !== 'kalibre' && !this.canDraw(tool === 'olcu' ? 'yapi' : this.app.cizKat)) return; const a = this.snap(w, undefined, e.altKey); this.drag = { t: 'sekil', id, k: tool, a, b: a, moved: false }; break; }
      case 'duvar': case 'alan': { if (!this.canDraw(tool === 'duvar' ? 'yapi' : this.app.cizKat)) return; if (this.poly && this.poly.k !== tool) this.bitir(); const f = this.poly?.p.at(-1), p = this.hedef(f, w, e.altKey); if (!this.poly) this.poly = { k: tool, p: [p], cur: p }; else this.poly.cur = p; this.drag = { t: 'koy', id }; app.changed(); break; }
      case 'silgi': { this.drag = { t: 'sil', id, last: w, hit: new Map(), bas: s, tol: finger ? 13 : 7, ...(P.silNesne ? { nesne: [] } : {}) }; this.erase(w, w); break; }
      case 'not': { if (!this.canDraw('notlar')) return; this.drag = { t: 'koy', id }; break; }
      case 'tefris': { if (!this.canDraw('tefris')) return; this.preview(w); this.drag = { t: 'koy', id }; break; }
      case 'sec': {
        const one = app.sel.size === 1 ? this.selEls()[0] : undefined, rr = (finger ? 22 : 13) / this.cam.z; if (one) {
          // Köşe ile ara nokta yan yanaysa köşe tutulur
          const hs = this.handles(one).filter((h) => dist(h.p, w) < rr).sort((a, b) => dist(a.p, w) + (a.t === 'ara' ? rr / 2 : 0) - dist(b.p, w) - (b.t === 'ara' ? rr / 2 : 0)); let h = hs[0], b: El = one; const s0 = one.k === 'stroke' ? this.dugum(one) ?? undefined : undefined;
          if (h?.t === 'ara') { const p = (one as Line).p; h = { t: 'uc', i: h.i + 1, p: h.p }; b = { ...one, p: [...p.slice(0, h.i), [r1(h.p[0]), r1(h.p[1])], ...p.slice(h.i)] } as El; }
          else if (!h && s0 && one.k === 'stroke' && hitEl(one, w, rr * 0.7)) { const y = dugumEkle(s0, w), q = y.s.pts[y.s.n[y.i]]; this.nok!.s = y.s; h = { t: 'uc', i: y.i, p: [q.x, q.y] }; this.drag = { t: 'tutamac', id, h, e: one, now: one, b: one, s0: y.s, from: w, moved: false, esik: (finger ? 9 : 4) / this.cam.z }; this.hasarla(elBox(one)); break; }
          if (h) { this.drag = { t: 'tutamac', id, h, e: one, now: b, b, s0, from: w, moved: false, esik: (finger ? 9 : 4) / this.cam.z }; this.hasarla(elBox(one)); break; }
        }
        const gr = this.grup(), gh = gr && this.grupTut(gr).filter((h) => dist(h.p, w) < rr).sort((a, b) => dist(a.p, w) - dist(b.p, w))[0]; if (gr && gh) { const K = kutuKose(gr.b), c = this.ortasi(gr); this.grupBasla(id, gh.t === 'don' ? 'don' : 'olcek', gr, w, gh.t === 'don' ? c : K[(gh.i + 2) % 4], gh.t === 'don' ? c : K[gh.i]); break; }
        const hit = this.pick(w, (finger ? 14 : 7) / this.cam.z), on = hit && app.sel.has(hit.id) ? hit : null, esik = finger ? 9 : 4;
        const ek = e.shiftKey || e.ctrlKey || e.metaKey;
        /* Kementte seçili olmayan nesnenin üstünden de çizilir; taşımak için önce dokunulur */ const kem = P.kement && !on && !ek && (!finger || !this.penSeen); if (hit && !kem && (ek || on || !finger)) { if (!on && !ek) app.sel = new Set([hit.id]); const els = (ek && !on ? [hit] : this.selEls()).filter((x) => app.editable(x)); app.changed('ustte'); this.drag = { t: 'tasi', id, from: w, els, now: els, moved: false, esik: esik / this.cam.z, tek: hit.id, ek }; break; }
        if (finger && !kem) { this.drag = { t: 'kaydir', id, last: s, from: s, tap: true, esik: 9 }; break; }
        this.drag = { t: 'kement', id, pts: [w], rect: P.kement === e.altKey, add: e.shiftKey, ...(hit ? { tek: hit.id } : {}) }; if (!e.shiftKey) { app.sel = new Set(); app.changed('ustte'); } break;
      }
    }
    this.redrawLive();
  }
  /** İki parmak geri alır, üç parmak yineler; açık duvarda iki parmak son noktayı geri alır */
  private dokunus(w: 'undo' | 'redo', at: XY) { const { app } = this, ol = (w === 'undo' && this.polyGeri()) || (app.can(w) && (app[w](), true)); this.hareket?.(w, at, ol); }
  hareket: ((w: 'undo' | 'redo', at: XY, oldu: boolean) => void) | null = null;
  /** Çizim aracı elindeyken parmakla çizmeyi deneyene bir kez söylenir */
  private parmakSoyle() { const { app } = this, P = app.prefs; if (P.parmakSoy || P.parmak !== 'kaydir' || this.penSeen || app.readonly || ['sec', 'el', 'tefris'].includes(P.tool)) return; app.setPrefs({ parmakSoy: true }); app.toast('Parmak kaydırır, kalem çizer.', undefined, { ad: 'Parmak da çizsin', f: () => app.setPrefs({ parmak: 'ciz' }) }); }
  private canDraw(l: string) { return this.app.cizilir(this.app.yazKat(l)); }
  /** Farenin ya da kalemin tuvalde durduğu yer */ get imlec(): XY | null { return this.hover; }
  get orta(): XY { return this.cam.toWorld([this.cam.w / 2, this.cam.h / 2]); }

  private mv(e: PointerEvent) {
    const s = this.pos(e), w = this.cam.toWorld(s); if (e.pointerType === 'pen') { this.penAt = performance.now(); if (e.buttons) this.penTemas = this.penAt; this.penSeen = true; }
    if (this.touches.has(e.pointerId)) {
      this.touches.set(e.pointerId, s); const T = this.tap, bas = T?.bas.get(e.pointerId), ilk = !!T && !T.moved && !!bas && dist(s, bas) > 14; if (T && ilk) T.moved = true;
      if (this.pinch && this.touches.size >= 2) { const [a, b] = [...this.touches.values()], d = dist(a, b), c: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (ilk) this.pinch = { d, c }; else if (!T || T.moved) { this.cam.pan(c[0] - this.pinch.c[0], c[1] - this.pinch.c[1]); if (this.pinch.d > 1) this.cam.zoomAt(c, d / this.pinch.d); this.pinch = { d, c }; this.camChanged(); } return; }
    }
    this.hover = w; if (e.pointerType === 'mouse') this.onImlec?.(w); const g = this.drag; if (g?.t === 'grup' && g.tus) { this.grupSur(g, w, e.shiftKey, e.altKey); return; }
    if (!g) { if (e.pointerType !== 'touch') { const t = this.app.prefs.tool; if (this.poly) { const f = this.poly.p.at(-1); this.poly.cur = this.hedef(f, w, e.altKey); } else if (this.app.place) this.preview(w); else if (['cizgi', 'duvar', 'alan', 'dikdortgen', 'olcu', 'kalibre'].includes(t)) this.snap(w, undefined, e.altKey); else { const vardi = this.snapAt; this.snapAt = null; if (t !== 'silgi' && t !== 'sec' && !vardi) { this.cursor(w); this.onLive?.(() => ({ at: w })); return; } } this.cursor(w); this.onLive?.(() => ({ at: w })); this.redrawLive(); } return; }
    if (g.id !== e.pointerId) return;
    switch (g.t) {
      case 'kaydir': if (g.esik) { if (dist(s, g.from) < g.esik) return; g.esik = 0; g.last = s; g.tap = false; if (this.tap) this.tap.moved = true; this.parmakSoyle(); return; } this.cam.pan(s[0] - g.last[0], s[1] - g.last[1]); g.last = s; this.camChanged(); return;
      case 'ciz': {
        if (g.duz) { g.duz[1] = this.snap(w, g.duz[0]); break; }
        const co = e.getCoalescedEvents?.(), P = g.cz.pts, z = this.cam.z; for (const q of co?.length ? co : [e]) { const v = this.cam.toWorld(this.pos(q)), l = P.at(-1)!; const y = Math.hypot(v[0] - l.x, v[1] - l.y) * z, p = g.bs.oku(q.pressure, q.timeStamp, y); if (y < 0.6) { /* yerinde bastırınca nokta büyür */ if (g.pen && P.length === 1) l.p = Math.max(l.p, p); continue; } g.cz.ekle(this.mc, { x: v[0], y: v[1], p, e: g.pen ? this.yatik(q) : 0 }); }
        // Tarayıcının tahmin ettiği sonraki noktalar ucu kaleme yaklaştırır; kayda girmez
        const son = P.at(-1)!; g.tahmin = []; if (g.pen) for (const q of (e.getPredictedEvents?.() ?? []).slice(0, 2)) { const v = this.cam.toWorld(this.pos(q)); if (Math.hypot(v[0] - son.x, v[1] - son.y) * z < 16) g.tahmin.push({ x: v[0], y: v[1], p: son.p, e: son.e }); }
        // Çizginin sonunda bekleyince düz çizgiye döner
        if (dist(s, g.from) > 5) { g.from = s; clearTimeout(g.hold); g.hold = setTimeout(() => { const Q = g.cz.pts; if (this.drag !== g || g.duz || Q.length < 8) return; const a = Q[0], b = Q.at(-1)!, A: XY = [a.x, a.y], B: XY = [b.x, b.y], L = dist(A, B); if (L * this.cam.z < 40 || Q.some((q) => closestOnSeg([q.x, q.y], A, B).d > L * 0.09)) return; const a2 = this.snap(A); g.duz = [a2, this.snap(B, a2)]; this.snapAt = null; navigator.vibrate?.(12); this.isle(); this.murekkepSil(); this.redrawLive(); }, 520); }
        if (P.length > 4000) { const once = g.cz; g.cz = this.yeniCizgi(g.w, g.m); this.finishStroke(g, once); this.cam.apply(this.mc, this.dpr); this.mDolu = true; g.cz.ekle(this.mc, son); }
        this.onLive?.(() => ({ at: w, pts: g.cz.pts.slice(-40).map((q) => [Math.round(q.x), Math.round(q.y)] as XY), col: g.col, w: g.w })); this.dirtyU = true; this.ask(); return;
      }
      case 'sekil': g.b = this.hedef(g.a, w, e.altKey); if (g.k === 'dikdortgen') g.b = this.snap(w, undefined, e.altKey); g.moved ||= dist(g.a, g.b) * this.cam.z > 4; break;
      case 'koy': if (this.poly) { const f = this.poly.p.length > 1 || dist(this.poly.p[0], w) * this.cam.z > 10 ? this.poly.p.at(-1) : undefined; this.poly.cur = this.hedef(f, w, e.altKey); } else if (this.app.place) this.preview(w); break;
      case 'sil': this.erase(g.last, w); g.last = w; break;
      case 'kement': g.pts.push(w); break;
      case 'tasi': {
        if (!g.moved) { if (dist(w, g.from) < g.esik) return; if (!g.els.length) { this.app.toast('Seçili nesnenin katmanı kilitli.'); this.drag = null; return; } g.moved = true; if (g.ek && !this.app.sel.has(g.tek!)) this.app.sel = new Set([g.tek!]); this.hasarla(elsBox(g.els)); } if (!g.yeni && (e.altKey || e.shiftKey || e.ctrlKey || e.metaKey)) this.kopya(g); let dx = w[0] - g.from[0], dy = w[1] - g.from[1]; const one = g.els.length === 1 ? g.els[0] : null;
        if (one?.k === 'furn') g.now = [this.snapFurn(one, [one.at[0] + dx, one.at[1] + dy])]; else { const G = this.app.prefs.grid; if (G) { dx = Math.round(dx / G) * G; dy = Math.round(dy / G) * G; } g.now = g.els.map((x) => tasi(x, dx, dy)); } this.onLive?.(() => ({ at: w })); break;
      }
      case 'grup': this.grupSur(g, w, e.shiftKey, e.altKey); return;
      case 'tutamac': { if (!g.moved) { if (dist(w, g.from) < g.esik) return; g.moved = true; } if (g.s0 && g.e.k === 'stroke') { const s = dugumCek(g.s0, g.h.i, [w[0] + g.h.p[0] - g.from[0], w[1] + g.h.p[1] - g.from[1]]); this.nok!.s = s; g.now = dugumluCizgi(g.e, s); break; } const o = g.now; g.now = this.pull(g.b, g.h, w, e.shiftKey, e.altKey); if (g.now.k === 'furn' && g.e.k === 'furn' && g.h.t !== 'don') { g.now = boyaOturt(g.e, g.now); if (g.now.f !== (o as Furn).f) this.tik?.(); } } g.h = { ...g.h, p: this.handles(g.now).find((h) => h.t === g.h.t && h.i === g.h.i)?.p ?? w }; break;
    }
    this.redrawLive();
  }
  /** Shift, Ctrl ya da Alt ile sürükle: tuşa sürüklerken basmak da yeter; kopyalar bırakılınca tek adımda kaydedilir */
  private kopya(g: Extract<Drag, { t: 'tasi' }>) { let z = this.app.zTop(); g.els = g.els.map((e) => { const { ref: _r, ...r } = e as any; return { ...r, id: newId(), z: z++ } as El; }); g.now = g.els; g.yeni = true; this.ust.style.cursor = 'copy'; }
  /** Boy ya da kişi sayısı değişince parmağa duyurur */ tik: (() => void) | null = null;
  private pull(e: El, h: Handle, w: XY, shift: boolean, alt: boolean): El {
    if (h.t === 'don') { const at = (e as Furn).at; let a = (Math.atan2(w[1] - at[1], w[0] - at[0]) * 180) / Math.PI + 90; const n = Math.round(a / 15) * 15; if (!alt && (shift || Math.abs(a - n) < 4)) a = n; return { ...e, r: r1(normDeg(a)) } as El; }
    if (h.t === 'uc') { const p = this.snap(w, e.k === 'dim' ? (h.i ? e.a : e.b) : (e as Line).p[h.i ? h.i - 1 : 1], alt); if (e.k === 'dim') return h.i ? { ...e, b: p } : { ...e, a: p }; const P = (e as Line).p.slice(); P[h.i] = p; return { ...e, p: P } as El; }
    if (h.t === 'olcu') { const d = e as Dim, L = dist(d.a, d.b) || 1, n: XY = [-(d.b[1] - d.a[1]) / L, (d.b[0] - d.a[0]) / L]; let o = (w[0] - d.a[0]) * n[0] + (w[1] - d.a[1]) * n[1]; if (Math.abs(o) * this.cam.z < 8) o = 0; return { ...d, off: Math.round(o) }; }
    const f = e.k === 'furn', W = (e as Furn).w, H = f ? (e as Furn).d : (e as Img).h, at = (e as Furn).at, r = (e as Furn).r, sx = [-1, 1, 1, -1][h.i], sy = [-1, -1, 1, 1][h.i], o = rot([(-sx * W) / 2, (-sy * H) / 2], r), A: XY = [at[0] + o[0], at[1] + o[1]], q = rot([w[0] - A[0], w[1] - A[1]], -r);
    if (e.k === 'furn' && e.mer) { const mer = merdivenCek(e.f, e.mer, Math.max(5, q[0] * sx), Math.max(5, q[1] * sy)), p = merdivenPlan(e.f, mer), c = rot([(sx * p.w) / 2, (sy * p.d) / 2], r); return { ...e, mer, w: p.w, d: p.d, at: [r1(A[0] + c[0]), r1(A[1] + c[1])] }; }
    let nw = Math.max(5, q[0] * sx), nh = Math.max(5, q[1] * sy); const oran = !f || shift || !!item((e as Furn).f)?.oran; if (oran) { const k = Math.max(nw / W, nh / H); nw = W * k; nh = H * k; } if (f && !(oran && !shift)) { const G = this.app.prefs.grid || 1; nw = Math.max(G, Math.round(nw / G) * G); nh = Math.max(G, Math.round(nh / G) * G); } const c = rot([(sx * nw) / 2, (sy * nh) / 2], r);
    return { ...e, at: [r1(A[0] + c[0]), r1(A[1] + c[1])], w: r1(nw), ...(f ? { d: r1(nh) } : { h: r1(nh) }) } as El;
  }

  private up(e: PointerEvent, cancel = false) {
    const s = this.pos(e), w = this.cam.toWorld(s), wasTouch = this.touches.delete(e.pointerId); if (this.touches.size < 2) this.pinch = null;
    if (wasTouch && this.tap && this.touches.size === 0) { const t = this.tap; this.tap = null; const an = performance.now(); if (!cancel && t.n >= 2 && t.n < 4 && !t.moved && an - t.son < 400 && an - t.t < 800) { this.cancelDrag(); const l = [...t.bas.values()]; this.dokunus(t.n === 2 ? 'undo' : 'redo', [l.reduce((o, q) => o + q[0], 0) / l.length, l.reduce((o, q) => o + q[1], 0) / l.length]); return; } if (t.n >= 2 && this.drag?.t !== 'ciz') { if (this.drag?.id === e.pointerId) this.cancelDrag(); return; } }
    const g = this.drag; if (!g || g.id !== e.pointerId) return; this.drag = null; this.gizliydi(g); const { app } = this;
    if (cancel && g.t !== 'ciz') { this.ghostFurn = null; this.redrawLive(); return; }
    switch (g.t) {
      case 'ciz': clearTimeout(g.hold); if (g.duz) { this.dirtyL = true; this.ask(); if (dist(...g.duz) > 1) app.add((ortu(g.m) < 1 || uc(g.m).kuru ? { k: 'stroke', L: this.app.cizKat, m: g.m, col: g.col, w: g.w, p: packStroke(g.duz.map(([x, y]) => ({ x, y, p: 0.5 }))), ...this.dokusu(g.cz) } : { k: 'line', L: this.app.cizKat, col: g.col, w: g.w, p: g.duz }) as any); } else if (!cancel || g.cz.pts.length > 12) this.finishStroke(g); else this.isle(), this.yenidenMurekkep(); this.onLive?.(() => ({ at: w })); this.snapAt = null; this.cizBitti(); return;
      case 'kaydir': if (g.tap) { const h = this.pick(w, 14 / this.cam.z); if (!h) this.disarda(w, 'sec', 14); app.sel = new Set(h ? [h.id] : []); this.tapSel(h, w); app.changed('ustte'); } break;
      case 'sekil': {
        if (!g.moved) break; if (g.k === 'cizgi') app.add({ k: 'line', L: this.app.cizKat, col: app.prefs.col, w: r1(app.prefs.w.cizgi / this.cam.z), p: [g.a, g.b], ...(app.prefs.dash ? { dash: 1 } : {}) } as any); else if (g.k === 'dikdortgen') { if (Math.abs(g.a[0] - g.b[0]) > 0.5 && Math.abs(g.a[1] - g.b[1]) > 0.5) app.add({ k: 'area', L: this.app.cizKat, col: app.prefs.col, name: '', p: rectPts(g.a, g.b) } as any); }
        else if (g.k === 'olcu') app.add({ k: 'dim', L: 'yapi', a: g.a, b: g.b, off: 0 } as any); else { this.kalibre?.(g.a, g.b); } break;
      }
      case 'koy': {
        if (this.poly) { const P = this.poly, q = P.cur, dt = performance.now() - this.lastTap.t, dbl = dt < 350 && dist(this.lastTap.p, s) < 18; this.lastTap = { t: performance.now(), p: s }; const close = P.p.length > 2 && dist(q, P.p[0]) * this.cam.z < 14; if (close || dbl) { this.bitir(close); break; } if (dist(q, P.p.at(-1)!) > 0.5) P.p.push(q); this.girdi = ''; app.changed(); }
        else if (app.place) this.placeAt(w); else if (app.prefs.tool === 'not') { app.edit = { at: this.snap(w), t: '' }; app.changed('ustte'); } break;
      }
      case 'sil': { if (!g.hit.size && dist(s, g.bas) < 9 && !this.disarda(w, 'sil', g.tol) && g.nesne) this.silDokun(w, g); const recs: any[] = []; for (const [id, l] of g.hit) { const o = app.els.find((x) => x.id === id); if (!o) continue; recs.push({ id, k: o.k, x: 1 }); l?.forEach((n) => recs.push(n)); } app.commit(recs); break; }
      case 'kement': { if (dist(g.pts[0], g.pts.at(-1)!) * this.cam.z < 5 && pathLen(g.pts) * this.cam.z < 14) { const h = g.tek ? app.els.find((x) => x.id === g.tek) : undefined; app.sel = new Set([...(g.add ? app.sel : []), ...(h ? [h.id] : [])]); if (h) this.tapSel(h, w); else this.disarda(w, 'sec', 14); app.changed('ustte'); break; } const hit = this.lasso(g); app.sel = new Set(g.add ? [...app.sel, ...hit] : hit); app.changed('ustte'); break; }
      case 'tasi': if (g.moved) { const ch = g.now.filter((n, i) => g.yeni || JSON.stringify(n) !== JSON.stringify(g.els[i])); app.commit(ch as any); if (g.yeni) { app.sel = new Set(ch.map((x) => x.id)); app.changed('ustte'); } } else if (g.ek) { const n = new Set(app.sel); if (!n.delete(g.tek!)) n.add(g.tek!); app.sel = n; app.changed('ustte'); } else { const h = app.els.find((x) => x.id === g.tek); if (app.sel.size > 1 && h) app.sel = new Set([h.id]); this.tapSel(h ?? null, w); app.changed('ustte'); } break;
      case 'grup': this.grupBitir(g); return;
      case 'tutamac': {
        const nokta = g.h.t === 'uc' && g.e.k !== 'dim', ayni = this.nSec?.id === g.e.id && this.nSec.i === g.h.i; if (g.s0 && g.e.k === 'stroke') { if (g.moved) this.nokYaz(g.e, this.nok!.s); } else if (JSON.stringify(g.now) !== JSON.stringify(g.e)) app.commit([g.now as any]);
        if (nokta) { this.nSec = !g.moved && ayni ? null : { id: g.e.id, i: g.h.i }; app.changed('ustte'); } break;
      }
    }
    this.snapAt = null; this.redrawLive();
  }
  kalibre: ((a: XY, b: XY) => void) | null = null;
  /** Aynı nota ya da alana ikinci dokunuş metni açar */
  private tapSel(h: El | null | undefined, _w: XY) { const now = performance.now(), dbl = now - this.lastTap.t < 380 && this.lastId === h?.id; this.lastTap = { t: now, p: [0, 0] }; this.lastId = h?.id ?? ''; if (h && dbl) this.openText(h); }
  private lastId = '';
  openText(h: El) { if (this.app.readonly || !this.app.editable(h)) return; if (h.k === 'note') { this.app.edit = { at: h.at, id: h.id, t: h.t, pin: h.pin }; this.app.changed('ustte'); } else if (h.k === 'area') { const b = boxOf(h.p); this.app.edit = { at: [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], id: h.id, t: h.name }; this.app.changed('ustte'); } }
  private dbl(_e: MouseEvent) { if (this.poly) this.bitir(); }
  private yeniCizgi(w: number, m: Mod) { return new CanliCizgi(w, m, this.renk({ m, col: this.app.prefs.col } as any), KAGIT[this.app.prefs.paper].bg, 1 / this.cam.z, this.dpr, Math.floor(Math.random() * 100)); }
  private dokusu(cz: CanliCizgi) { const k = uc(cz.m); return k.kuru || k.sulu ? { d: +cz.olcek.toPrecision(3), f: cz.f } : {}; }
  private finishStroke(g: Extract<Drag, { t: 'ciz' }>, cz = g.cz) {
    // Yakından çizilen çizgi daha ince adımla saklanır, yoksa kademeli görünür
    const u = this.cam.z > 3 ? 100 : 10; let p = cz.pts; if (p.length === 1) p = [p[0], { ...p[0], x: p[0].x + 1 / u }]; p = thinStroke(p, Math.max(0.5 / u, 0.15 / this.cam.z));
    const e = this.app.addStroke({ k: 'stroke', L: this.app.cizKat, m: g.m, col: g.col, w: g.w, p: packStroke(p, u), ...(u === 10 ? {} : { u }), ...this.dokusu(cz) } as any); cz.uc(this.mc); if (e) this.asili.push(e); if (ortu(g.m) < 1) this.isle();
  }
  /** Sürüklenirken plandan kaldırılan nesnelerin yeri yenilenir */
  private gizliydi(g: Drag) { if (g.t === 'tasi' && g.moved) this.hasarla(elsBox(g.els)); else if (g.t === 'tutamac') this.hasarla(elBox(g.e)); else if (g.t === 'grup' && g.moved) this.hasarla(elsBox(g.g.els)); else if (g.t === 'sil' && g.hit.size) this.hasarla(elsBox(this.app.els.filter((e) => g.hit.has(e.id)))); }
  /** Açık duvar ya da alanı tamamlar */
  bitir(close = false) {
    this.girdi = '';
    const P = this.poly; this.poly = null; if (P) { const p = dedupe(P.p); if (P.k === 'duvar' && p.length > 1) this.app.add({ k: 'wall', L: 'yapi', t: this.app.prefs.wallT, p, ...(close && p.length > 2 ? { closed: 1 } : {}) } as any); else if (P.k === 'alan' && p.length > 2) { const id = this.app.add({ k: 'area', L: this.app.cizKat, col: this.app.prefs.col, name: '', p } as any); const e = this.app.els.find((x) => x.id === id); if (e) this.openText(e); } } this.snapAt = null; this.app.changed('ustte');
  }
  polyGeri() { if (!this.poly) return false; this.poly.p.pop(); if (!this.poly.p.length) this.poly = null; this.app.changed('ustte'); return true; }
  private cancelDrag() { const g = this.drag; this.drag = null; if (g?.t === 'ciz') { clearTimeout(g.hold); this.isle(); this.murekkepSil(); this.cizBitti(); this.dirtyL = true; } else if (g) this.gizliydi(g); if (g?.t === 'tutamac' && g.s0 && this.nok) this.nok.s = g.s0; this.snapAt = null; if (g?.t === 'koy' && this.poly?.p.length === 1) this.poly = null; if (this.app.place) this.ghostFurn = null; this.redrawLive(); }
  cancel() { this.girdi = ''; this.cancelDrag(); this.poly = null; this.ghostFurn = null; this.touches.clear(); this.pinch = null; this.snapAt = null; }

  /* ---- tefriş koyma ---- */
  private preview(w: XY) { const t = item(this.app.place ?? ''); if (!t) return; if (this.ghostFurn?.f !== t.id && this.koyId !== t.id) { this.koyR = 0; this.koyId = t.id; } this.koyAt = w; this.ghostFurn = this.snapFurn(this.app.tefrisYeni(t, w, this.koyR), w); }
  private koyR = 0; private koyId = ''; private koyAt: XY | null = null;
  /** Yerleştirirken R: parçayı koymadan döndürür */
  koyDondur(d: number) { if (!this.app.place) return false; this.koyR = normDeg(this.koyR + d); if (this.koyAt) this.preview(this.koyAt); this.redrawLive(); return true; }
  placeAt(w: XY, id = this.app.place) { const t = item(id ?? ''); if (!t || this.app.readonly || !this.canDraw('tefris')) return; this.app.place = t.id; this.preview(w); const { id: _i, c: _c, z: _z, ...f } = this.ghostFurn!; const n = this.app.add(f as any); this.app.place = null; this.ghostFurn = null; this.koyId = ''; this.app.tool('sec'); this.app.sel = new Set([n]); this.app.changed('ustte'); }
  /** 3B önde iken bırakılan tefriş */ ucDus: ((id: string, ev: { clientX: number; clientY: number }, end: 'surukle' | 'birak' | 'iptal') => void) | null = null;
  /** Kütüphaneden sürükle-bırak */
  dragFrom(id: string, ev: { clientX: number; clientY: number }, end: 'surukle' | 'birak' | 'iptal') { if (this._uyku) { this.ucDus?.(id, ev, end); return; } this.yerOlc(); const r = this.host.getBoundingClientRect(), s = this.pos(ev), ic = this.ust.contains(document.elementFromPoint(ev.clientX, ev.clientY)) && s[0] >= 0 && s[1] >= 0 && s[0] <= r.width && s[1] <= r.height; if (this.app.readonly) return; this.app.place = id; if (end === 'iptal' || (end === 'birak' && !ic)) { this.app.place = null; this.ghostFurn = null; } else if (end === 'birak') this.placeAt(this.cam.toWorld(s), id); else if (ic) this.preview(this.cam.toWorld(s)); else this.ghostFurn = null; this.redrawLive(); }

  /* ---- seçim ve silme ---- */
  private pick(p: XY, tol: number, kap = this.app.kapsam('sec')): El | null { const v = this.app.visible(); let alan: El | null = null; for (let i = v.length - 1; i >= 0; i--) { const e = v[i]; if (!kap(e) || !hitEl(e, p, tol)) continue; if (e.k === 'area' || e.k === 'img') { alan ??= pathHit(e, p, tol) ? e : alan ?? e; if (e.k === 'area' && pathHit(e, p, tol)) return e; continue; } return e; } return alan; }
  private lasso(g: Extract<Drag, { t: 'kement' }>): string[] {
    const q = g.rect ? rectPts(g.pts[0], g.pts.at(-1)!) : g.pts; if (q.length < 3) return []; const bx = boxOf(q); if ((bx[2] - bx[0]) * this.cam.z < 5 && (bx[3] - bx[1]) * this.cam.z < 5) return [];
    const kap = this.app.kapsam('sec'); return this.app.visible().filter((e) => { if (!kap(e) || e.k === 'img') return false; const b = elBox(e); if (!boxHit(b, bx)) return false; const pts = e.k === 'stroke' ? strokePts(e).map((v) => [v.x, v.y] as XY) : e.k === 'furn' ? [...furnCorners(e), e.at] : e.k === 'dim' ? [e.a, e.b]  : e.k === 'note' ? [e.at] : e.k === 'hat' ? hatPlan(e) : (e as Wall | Area | Line).p; const n = pts.filter((v) => inPoly(v, q)).length; return e.k === 'stroke' ? n > pts.length * 0.5 : e.k === 'furn' ? inPoly(e.at, q) : n > 0; }).map((e) => e.id);
  }
  /** Nesne silgisinin altındaki en üst nesne. Alan yalnızca kenarından tutulur; altlık görseli silinmez. */
  private pickSil(p: XY, tol: number, atla?: Map<string, unknown>, kap = this.app.kapsam('sil')): El | null { const v = this.app.visible(); for (let i = v.length - 1; i >= 0; i--) { const e = v[i]; if (e.k === 'img' || atla?.has(e.id) || !kap(e)) continue; if (e.k === 'area' ? boxHit(boxGrow(elBox(e), tol), [...p, ...p]) && pathHit(e, p, tol) : hitEl(e, p, tol)) return e; } return null; }
  /** Kapsam yalnız aktif katmansa, dokunulan öbür katmandaki nesnenin neden tutulmadığını söyler */
  private disarda(w: XY, a: 'sec' | 'sil', px: number): boolean { const P = this.app.prefs; if (!(a === 'sec' ? P.kapSec : P.kapSil)) return false; const e = a === 'sec' ? this.pick(w, px / this.cam.z, (x) => this.app.editable(x)) : this.pickSil(w, px / this.cam.z, undefined, (x) => this.app.editable(x)); if (!e || this.app.kapsam(a)(e)) return false; this.app.kapsamDisi(e, a); return true; }
  private silEkle(g: Extract<Drag, { t: 'sil' }>, e: El) { g.nesne!.push(e); g.hit.set(e.id, null); this.hasarla(elBox(e)); }
  /** Boşa dokunuş: alanın içiyse alanı siler; kilitli katman ya da altlıksa nedenini söyler */
  private silDokun(w: XY, g: Extract<Drag, { t: 'sil' }>) {
    const { app } = this, tol = g.tol / this.cam.z, v = app.visible(), e = [...v].reverse().find((x) => x.k !== 'img' && hitEl(x, w, tol)); if (e && app.editable(e)) { this.silEkle(g, e); return; }
    if (e) { this.app.cizilir(e.L); return; } const m = app.altlik; if (m && wallAxes(m, []).some((x) => closestOnSeg(w, x.a, x.b).d < x.t / 2 + tol)) app.toast('Bu duvar altlık planından geliyor; eskizde silinmez. Katmanlardaki Altlık düğmesiyle gizleyebilirsin.');
  }
  private silIsareti(d: Draw, e: El) {
    const { c } = d, z = this.cam.z, yol = (p: XY[], kapa: boolean) => { c.beginPath(); p.forEach((q, i) => (i ? c.lineTo(...q) : c.moveTo(...q))); if (kapa) c.closePath(); }; c.save(); c.strokeStyle = UYARI; c.lineJoin = c.lineCap = 'round';
    if (e.k === 'stroke' || e.k === 'line' || e.k === 'wall' || e.k === 'dim' || e.k === 'hat') { yol(e.k === 'hat' ? hatPlan(e) : e.k === 'stroke' ? strokePts(e).map((q) => [q.x, q.y] as XY) : e.k === 'dim' ? dimPts(e) : e.p, 'closed' in e && !!e.closed); c.globalAlpha = 0.4; if (e.k === 'wall') c.lineCap = 'butt'; c.lineWidth = (e.k === 'wall' ? e.t : e.k === 'dim' ? 0 : e.w) + 5 / z; c.stroke(); }
    else { const b = elBox(e); yol(e.k === 'furn' ? furnCorners(e) : e.k === 'area' ? e.p : rectPts([b[0], b[1]], [b[2], b[3]]), true); c.fillStyle = 'rgba(215,38,43,.13)'; c.fill(); c.lineWidth = 1.6 / z; c.stroke(); } c.restore();
  }
  /** Parça silgisi kalem çizgisini böler; çizgi, alan, ölçü ve notu bütün siler, tefriş ve duvara dokunmaz. Nesne silgisi dokunduğu her şeyi bütün siler. */
  private erase(a: XY, b: XY) {
    const g = this.drag; if (g?.t !== 'sil') return; const kap = this.app.kapsam('sil');
    if (g.nesne) { const n = Math.max(1, Math.ceil((dist(a, b) * this.cam.z) / 6)); for (let i = 1; i <= n; i++) { const e = this.pickSil([a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n], g.tol / this.cam.z, g.hit, kap); if (e) this.silEkle(g, e); } return; }
    const r = this.app.prefs.w.silgi / 2 / this.cam.z;
    for (const e0 of this.app.visible()) {
      if (e0.k === 'furn' || e0.k === 'wall' || e0.k === 'img' || !kap(e0)) continue; const cur = g.hit.has(e0.id) ? g.hit.get(e0.id)! : [e0], next = cur && silgiBol(cur, a, b, r);
      if (next) { if (!g.hit.has(e0.id)) this.hasarla(elBox(e0)); g.hit.set(e0.id, next.length ? next : null); }
    }
  }
  private wheel(e: WheelEvent) { e.preventDefault(); const k = e.deltaMode === 1 ? 30 : 1; if (e.shiftKey && !e.ctrlKey) this.cam.pan(-(e.deltaY || e.deltaX) * k, 0); else this.cam.zoomAt(this.pos(e), Math.exp(-e.deltaY * k * (e.ctrlKey ? 0.01 : 0.0016))); this.camChanged(); }
  private cursor(w: XY) { const t = this.app.prefs.tool; let c = 'crosshair'; if (t === 'el' || this.space) c = 'grab'; else if (t === 'silgi') c = this.app.prefs.silNesne ? 'crosshair' : 'none'; else if (t === 'sec') { const one = this.app.sel.size === 1 ? this.selEls()[0] : undefined, gr = this.grup(), yak = (x: Handle) => dist(x.p, w) < 13 / this.cam.z; const h = (one && this.handles(one).find(yak)) || (gr && this.grupTut(gr).find(yak)); c = h ? (h.t === 'don' ? 'grab' : gr && h.t === 'kose' ? (h.i % 2 ? 'nwse-resize' : 'nesw-resize') : 'pointer') : this.pick(w, 7 / this.cam.z) ? 'move' : 'default'; } if (this.ust.style.cursor !== c) this.ust.style.cursor = c; }
  /** Seçimin ekrandaki kutusu: bağlam çubuğu bunun yanına oturur */
  selBox(): [number, number, number, number] | null { const s = this.selEls(); if (!s.length) return null; const p = s.flatMap((e) => { const b = elBox(e); return [this.cam.toScreen([b[0], b[1]]), this.cam.toScreen([b[2], b[3]])]; }); if (s.length === 1) for (const h of this.handles(s[0])) if (h.t === 'don') p.push(this.cam.toScreen(h.p)); const g = this.grup(); if (g) for (const h of this.grupTut(g)) p.push(this.cam.toScreen(h.p)); return boxOf(p); }
  get busy() { return !!this.drag && this.drag.t !== 'kaydir'; }
}
/** Silginin a'dan b'ye geçişi: kalem çizgisini böler, öbür çizimi bütün kaldırır. Hiçbirine değmediyse null. */
export function silgiBol(cur: El[], a: XY, b: XY, r: number): El[] | null {
  const box = boxOf([a, b]), v: Box = [box[0] - r, box[1] - r, box[2] + r, box[3] + r], next: El[] = []; let ch = false;
  for (const e of cur) {
    if (!boxHit(elBox(e), v)) { next.push(e); continue; }
    if (e.k === 'hat') { const l = hatBol(e, Math.max(0.5, r / 2), (q) => closestOnSeg([q[0], q[1]], a, b).d < r + e.w / 4); if (l) { ch = true; next.push(...l); } else next.push(e); continue; }
    if (e.k !== 'stroke') { const hit = e.k === 'note' ? closestOnSeg(e.at, a, b).d < r + 12 : e.k === 'dim' ? closestOnSeg([(e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2], a, b).d < r + 6 || pathHit(e, b, r) : pathHit(e, b, r) || (e as Line).p.some((p, i, A) => i > 0 && segHit(A[i - 1], p, a, b)); if (hit) ch = true; else next.push(e); continue; }
    const pts = sik(strokePts(e), Math.max(0.5, r / 2)), parts: PP[][] = []; let p: PP[] = [], hit = false; for (const q of pts) { if (closestOnSeg([q.x, q.y], a, b).d < r + e.w / 4) { hit = true; if (p.length > 1) parts.push(p); p = []; } else p.push(q); } if (p.length > 1) parts.push(p); if (!hit) { next.push(e); continue; }
    ch = true; for (const q of parts) next.push({ ...e, id: newId(), p: packStroke(thinStroke(q, 0.5 / (e.u ?? 10)), e.u) });
  }
  return ch ? next : null;
}
/** Büyütme oranı: yüzde birlere, %100 ve %50’nin katlarına yakınken onlara oturur */
const oranla = (k: number, adim: number) => { const y = Math.round(k * 2) / 2; return Math.min(50, Math.max(0.02, y && Math.abs(k - y) < 0.018 * Math.max(1, y) ? y : Math.round(k / adim) * adim)); };
const altUst = (f: string) => (/^(sandalye|bar-taburesi|puf)$/.test(f) ? 1 : /^(masa|ada|tezgah|calisma|ofis-masa|toplanti|makyaj)/.test(f) ? 2 : /^(evye|ocak|bulasik)$/.test(f) ? 1 : 0);
const pathHit = (e: El, p: XY, tol: number) => (e.k === 'area' ? pathDist(p, e.p, true) < tol : e.k === 'line' ? pathDist(p, e.p, !!e.closed) < tol + e.w / 2 : e.k === 'hat' ? pathDist(p, hatPlan(e)) < tol + e.w / 2 : e.k === 'dim' ? closestOnSeg(p, ...dimPts(e)).d < tol : false);
const rectPts = (a: XY, b: XY): XY[] => [[a[0], a[1]], [b[0], a[1]], [b[0], b[1]], [a[0], b[1]]];
const dedupe = (p: XY[]) => p.filter((q, i) => !i || dist(q, p[i - 1]) > 0.2);
/** Seyreltilmiş çizgide silgi arası atlamasın diye ara nokta koyar */
const sik = (p: PP[], m: number): PP[] => { const o: PP[] = [p[0]]; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], n = Math.min(200, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / m)); for (let k = 1; k <= n; k++) o.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n, p: a.p + ((b.p - a.p) * k) / n, e: (a.e ?? 0) + (((b.e ?? 0) - (a.e ?? 0)) * k) / n }); } return o; };
import { rid as newId } from '../core/merge';
export const yaziyor = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
export type { Note };
export { rad };
