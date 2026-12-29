/**
 * 3B çizim: plan ayağa kalkar, her yüzey bir kâğıt olur.
 * Kalem neye değerse onun üstüne çizer; dokunulan yüzey kilitlenir, paraleline kaydırılabilir, karşısına geçilebilir.
 * Canlı mürekkep 2B tuvale basılır: çizerken 3B sahne yeniden çizilmez.
 */
import { acisi, gunBoyu, gunes } from '../core/gunes';
import type { App } from '../app';
import type { BakisRec, Box, El, Hat, HatUcu, Kam, Stroke, XY, XYZ } from '../core/types';
import { ACI_AZ, bakisArasi, hatBol, hatMi, hatNok, hatYaz, havaya, ikiAci, sadeHat } from '../core/hat';
import { area, boxGrow, boxHit, boxOf, boxOk, boxUnion, closestOnSeg, dist, inPoly, mt, ortho, packStroke, r1, snapGrid, thinStroke, unpackStroke, type PP } from '../core/geom';
import { ALCAK, aydDuzlemi, aydMi, aydRef, ayniBakis, cizimKutusu, kamera } from '../core/aydinger';
import { ayniDuzlem, bugunkuYuz, dikDuzlem, duzleme, duzlemKur, isabet, isinKes, kayitDuzlemi, modelKutusu, nesnesi, normal, normalde, otele, parcalari, ucgenle, uzaklik, uzaya, V, yerel, zemindeKalir, ZEMIN, type Duzlem, type Kenar, type Model, type Yuz } from '../core/hacim';
import { cekilir, govdeli, kapaliMi, ortasi, poligonu, tabani, ustunde, uzayYolu, type Cekilir } from '../core/serit';
import { zemini } from '../core/oyma';
import { aralari, araEkle, ayrilir, cekKagitta, cekUzayda, dugumler, noktaAc, noktaCikar, noktaEkle, noktalanir, noktaYaz, ortasi3, yoldaki, yolu, type Acik } from '../core/dugum3';
import { aynalama, araligi, cokla, karsiYer, katlari, oteleme, tekrar, uzayIzi, yapiOrtasi, type Esleme, type Kopya } from '../core/coklu';
import { rid } from '../core/merge';
import { drawBase, drawEl, drawEls, drawFurn, elsBox, KAGIT, murekkep, type Draw } from '../canvas/render';
import { BasincOku, CanliCizgi, ortu, uc as ucBilgi } from '../canvas/murekkep';
import { hitEl, silgiBol, yaziyor, type Editor } from '../canvas/editor';
import { item, TEFRIS } from '../core/tefris';
import { binaMi } from '../core/govde';
import { cevir, duzMu, kacislar, noktasi, oturt, yapiYonleri, yonu as kacisa, yuzdekiler, type Kacis, type Yon } from '../core/kacis';
import { bosYer, cevrik, cizimYuzu, eksenYonu, EKSEN_RENK, anaYon, kesitDuzlemi, kesitHarfi, kesitId, kesitOlcu, kesitRef, kesModel, type Cephe, type Eksen, type Kesit } from '../core/kesit';
import { araDurus, Kamera, type Durus } from './kamera';
import { BUTUN_ARA, Sahne, type Yaprak } from './sahne';

const MAVI = '#2563EB', UYARI = '#D7262B', UC = 200, KALEMLER = ['kalem', 'kursun', 'kara', 'komur', 'firca', 'kece', 'sulu', 'fosfor'], /** uzaktan çizilen çizgi yakından kalas gibi görünmesin: kalınlık en az bu ölçekte sayılır, piksel/cm */ INCE = 1.25;
/** Harf olmayan ad kısalır: “Boy kesiti” → Boy */
const kisaAd = (k: Kesit) => (k.ad.length <= 4 ? k.ad : k.ad.split(' ')[0].slice(0, 3));
/** Kalemin tuttuğu yüzey. d: yüze paralel kaydırma */
export interface Tutulan { ref: string; ad: string; tab: Duzlem; d: number; en?: number; kam?: Kam }
type Bakis = 'izo' | 'ust' | 'goz';
/** Ayna ve tekrar ayarı. ara: 0 ise kendiliğinden; kay: ayna ekseninin kaydırması */
export interface Coklu { t: 'kat' | 'yana' | 'ayna'; kat: string[]; yon: number; ara: number; adet: number; eksen: 'duvar' | 'yapi' | 'karsi' | 'sag' | 'sol' | 'x' | 'y'; kay: number }
/** Havadaki çizginin değdiği yer */
interface Uc3 { w: XYZ; ad: HatUcu; y: Tutulan; d: Duzlem; p: XY }
type Drag =
  | { t: 'ciz'; id: number; cz: CanliCizgi; tahmin: PP[]; bs: BasincOku; m: Stroke['m']; col: string; w: number; pen: boolean; at: number; hold?: ReturnType<typeof setTimeout>; duz?: [XY, XY]; from: XY; y: Tutulan; d: Duzlem; z: number; uzak: number; /** havada çizgi: canlı mürekkep göze dönük düzlemdedir, bırakınca uzaya oturur */ hava?: { a: Uc3 | null; b: Uc3 | null; t: number; /** öbür açıdan düzeltilen */ e?: Hat } }
  | { t: 'hat'; id: number; a: Uc3; b: Uc3; d: Duzlem; moved: boolean; from: XY }
  | { t: 'sekil'; id: number; k: 'cizgi' | 'dikdortgen' | 'olcu' | 'kur'; a: XY; b: XY; moved: boolean; y: Tutulan; d: Duzlem; z: number }
  | { t: 'sil'; id: number; last: XY; hit: Map<string, El[] | null>; tol: number }
  /** p: kolun yeri; mer: kesit seçiliyse yön okları da onunla yürür */
  | { t: 'kesit'; id: number; k: Kesit; p: XYZ; mer: XYZ | null; s0: number; from: XY; moved: boolean }
  | { t: 'yon'; id: number; e: Eksen; y: Tutulan | null; mer: XYZ; ilk: [Tutulan | null, Tutulan | null]; s0: number; from: XY; moved: boolean }
  | { t: 'cek'; id: number; e: Cekilir; o: XYZ; n: XYZ; s0: number; h: number; kap: boolean; kalin: number | null }
  /** a0: basıldığı andaki hâli; ilk: yeni nokta eklenmeden önceki. w: tutulan yer, eks: çekilen ok */
  | { t: 'nokta'; id: number; a: Acik; a0: Acik; ilk: Acik; i: number | null; w: XYZ; d: Duzlem; from: XY; moved: boolean; esik: number; eks: Eksen | null; s0: number; yeni?: boolean }
  | { t: 'dondur' | 'kaydir'; id: number; last: XY; from: XY; p: XYZ | null; tap: boolean; esik: number };

export class UcEditor {
  K = new Kamera(); readonly kok: HTMLElement; private s: Sahne; private ust: HTMLElement; private m: HTMLCanvasElement; private u: HTMLCanvasElement; private l: HTMLCanvasElement; private mc: CanvasRenderingContext2D; private uk: CanvasRenderingContext2D; private lc: CanvasRenderingContext2D;
  private D = 1; private raf = 0; private dM = true; private dY = true; private dC = true; private dL = true; private dU = false; private hareket = false; private durT?: ReturnType<typeof setTimeout>; private bos?: ReturnType<typeof setTimeout>; private yavas?: ReturnType<typeof setTimeout>; private asili = false; private temiz: (() => void)[] = []; private yer = { x: 0, y: 0 };
  private mod: Model | null = null; private onbellek = new Map<string, { els: El[]; ek: string; kutu: Box; imza: object; A: App['base']; hasar?: Box; onceki?: object }>(); private drag: Drag | null = null; private touches = new Map<number, XY>(); private pinch: { d: number; c: XY; p: XYZ | null } | null = null; private tap: { n: number; t: number; son: number; moved: boolean; bas: Map<number, XY>; k: Durus; mk: number; by: XY } | null = null;
  private penAt = -1e9; private penTemas = -1e9; private hover: { y: Tutulan; p: XY; s: XY } | null = null; private hoverS: XY | null = null; private space = false; private anim = 0; private snapAt: XY | null = null; private noktalar: { d: Duzlem; l: XY[] } | null = null;
  /** dokunarak tutulan yüzey: kalem nereye değerse değsin buna çizer */ kilit: Tutulan | null = null; /** son çizilen yüzey: aynı düzlemdeki komşu yüzde de sürer */ private son: Tutulan | null = null; /** çekilecek alan ya da kütle */ secili: string | null = null; /** çizilecek çizgiden yeni düzlem kurulur */ kur = false; bakis: Bakis = 'izo';
  /** kalem havada çizer: bir yüzeyde başlar, öbüründe biter */ hava = false; /** öbür açıdan yeniden çizilecek çizgi */ duzelt: string | null = null; /** az önce çizilen: ucu yüzeye değdirilir ya da boşlukta bırakılır */ private sonHava: { id: string; yuzey: number[]; serbest: number[]; son: HatUcu } | null = null;
  /** true: 3B önde; false: plan ya da karşıdan bakılan yüzey önde */ onde = false; private sakla: { d: Durus; goz: boolean } | null = null;
  /** serili aydınger: kamera durur, kalem yalnız kâğıda çizer */ ayd: { /** yüzey kaydı */ id: string; bakis: string; y: Tutulan } | null = null; /** resmi alınan kayıtlı bakış */ private gec: Kam | null = null; private aydKose: { m: Model | null; l: { p: XY; w: XYZ }[] } | null = null; /** süren geçişi hemen bitirir */ private kesin: (() => void) | null = null;

  constructor(host: HTMLElement, private app: App, private ed: Editor) {
    const mk = (n: string, k: HTMLElement) => { const c = document.createElement('canvas'); c.className = n; c.setAttribute('aria-hidden', 'true'); k.append(c); return c; };
    this.kok = document.createElement('div'); this.kok.className = 'tuval uc gizle'; this.kok.setAttribute('role', 'application'); this.kok.setAttribute('aria-label', '3B çizim alanı'); host.after(this.kok); const c = mk('uc-sahne', this.kok);
    try { this.s = new Sahne(c, this.K); } catch (e) { this.kok.remove(); throw e; }
    this.ust = document.createElement('div'); this.ust.className = 'tuval-ust'; this.kok.append(this.ust); this.m = mk('tuval-murekkep', this.ust); this.u = mk('tuval-uc', this.ust); this.l = mk('tuval-canli', this.ust); this.mc = this.m.getContext('2d')!; this.uk = this.u.getContext('2d')!; this.lc = this.l.getContext('2d')!;
    const ro = new ResizeObserver(() => this.resize()); ro.observe(this.kok); this.temiz.push(() => ro.disconnect(), () => { ed.ucDus = null; }); ed.ucDus = (id, e, son) => { app.place = son === 'surukle' ? id : null; if (son === 'birak' && this.ust.contains(document.elementFromPoint(e.clientX, e.clientY))) this.tefrisKoy(this.pos(e), id); };
    this.K.dis = app.prefs.aci * (Math.PI / 180); this.K.gozY = app.prefs.goz; this.temiz.push(app.onCanvas((k) => { if (k === 'sayfa') { this.birak(); this.onbellek.clear(); if (this.anim !== -1 && !app.kagit) { this.sakla = null; if (app.uc) { /* öneri değişince ya da yüzey kapanınca 3B öne gelir; süren geçiş varsa kesilir */ cancelAnimationFrame(this.anim); clearTimeout(this.solT); this.kok.classList.remove('solan'); this.anim = 0; this.hareket = this.tamGecici = false; this.K.kes = 0; this.goster(true); this.yeniSayfa(); } else if (!this.anim) this.yeniSayfa(); } } if (k !== 'ustte') { this.dM = this.dY = true; if (this.asili && app.mesgul) return; } if (k === 'ustte' && this.kur && !['cizgi', 'sec', 'el'].includes(app.prefs.tool)) this.kur = false; this.dL = this.dC = true; this.ask(); }));
    const on = (t: EventTarget, e: string, f: (x: any) => void, o?: AddEventListenerOptions) => { t.addEventListener(e, f, o); this.temiz.push(() => t.removeEventListener(e, f, o)); }, cek = (v: boolean) => { clearTimeout(this.yavas); this.yavas = setTimeout(() => document.body.classList.toggle('ciziyor', v), v ? 120 : 420); };
    on(this.ust, 'pointerdown', (e) => { this.down(e); if (this.drag || this.pinch) cek(true); }); on(this.ust, 'pointermove', (e) => this.mv(e)); on(this.ust, 'pointerup', (e) => { this.up(e); if (!this.drag) cek(false); }); on(this.ust, 'pointercancel', (e) => { this.up(e, true); if (!this.drag) cek(false); }); on(this.ust, 'lostpointercapture', (e) => { if (this.drag?.id === e.pointerId || this.touches.has(e.pointerId)) this.up(e, true); });
    on(this.ust, 'pointerleave', () => { this.hover = this.hoverS = null; this.dC = this.dL = true; this.ask(); }); on(this.ust, 'wheel', (e) => this.wheel(e), { passive: false }); on(this.ust, 'contextmenu', (e) => e.preventDefault()); on(this.ust, 'touchstart', (e) => e.preventDefault(), { passive: false }); 
    on(window, 'keydown', (e) => { if (e.code === 'Space' && this.onde && !yaziyor(e.target)) { this.space = true; e.preventDefault(); } /* Mac: Cmd basılıyken bırakılan tuşun haberi gelmez */ if (e.metaKey) this.basili.clear(); }); on(window, 'keyup', (e) => { if (e.code === 'Space') this.space = false; this.basili.delete(e.code); if (!e.shiftKey) this.kos = false; }); on(window, 'blur', () => { this.space = false; this.basili.clear(); });
    on(c, 'webglcontextlost', (e) => e.preventDefault()); on(c, 'webglcontextrestored', () => { this.mod = null; this.dM = this.dY = this.dC = true; this.onbellek.clear(); this.ask(); });
    on(document, 'pointerdown', (e) => { if (this.asili && !app.kalemde && !this.ust.contains(e.target)) this.isle(); }, { capture: true }); this.resize();
  }
  destroy() { this.temiz.forEach((f) => f()); cancelAnimationFrame(this.raf); cancelAnimationFrame(this.anim); clearTimeout(this.durT); clearTimeout(this.bos); clearTimeout(this.yavas); clearTimeout(this.solT); clearTimeout(this.bellekT); clearTimeout(this.butunT); document.body.classList.remove('ciziyor'); this.app.kalemde = false; this.app.setMesgul(false); this.s.yok(); this.kok.remove(); this.ed.uyku = false; }
  private resize() { const r = this.kok.getBoundingClientRect(); if (!r.width || !r.height) return; this.yer = { x: r.left, y: r.top }; this.D = Math.min(3, devicePixelRatio || 1, Math.max(1, Math.sqrt(7e6 / (r.width * r.height)))); this.K.w = r.width; this.K.h = r.height; this.s.boy(r.width, r.height, this.D); for (const c of [this.m, this.l]) { c.width = Math.round(r.width * this.D); c.height = Math.round(r.height * this.D); } this.u.width = this.u.height = Math.round(UC * this.D); this.u.style.cssText = `width:${UC}px;height:${UC}px;visibility:hidden`; this.dC = this.dL = true; this.ask(); }
  get sayac() { return this.s.sayac; } private readonly rad = Math.PI / 180;
  private get tema() { return KAGIT[this.app.prefs.paper]; }
  private get kes() { if (this.gec) return binaMi(this.app.base) || this.gec.tam || this.gec.goz || this.kesikler().length ? 0 : ALCAK; return binaMi(this.app.base) || this.app.prefs.tamDuvar || this.K.goz || this.app.kagit || this.tamGecici || this.app.acikKesitler.length ? 0 : ALCAK; } private tamGecici = false; /** plana iniş sürüyor */ private kapaniyor = false; private solT: ReturnType<typeof setTimeout> | undefined; private bellekT: ReturnType<typeof setTimeout> | undefined;
  /** Arayüz durumu değişti */ private haber() { if (this.cok) { /* çoğaltılan bırakıldıysa kart kapanır, başkası seçildiyse geçersiz seçenekler düzelir */ const c = this.cok; if (!this.cokKaynak()) this.cok = null; else { const E = this.cokEksenler(), K = this.cokKatlar(); if (c.yon >= this.cokYonler().length) c.yon = 0; if (E.length && !E.some((e) => e.k === c.eksen)) c.eksen = E[0].k; if ((c.t === 'ayna' && !E.length) || (c.t === 'kat' && !K.length)) c.t = 'yana'; } } this.dL = this.dC = true; this.ask(); this.app.changed(); }

  /* ================= kare ================= */
  private ask() { if (!this.raf && this.onde) this.raf = requestAnimationFrame(() => { this.raf = 0; this.kare(); }); }
  private butunT: ReturnType<typeof setTimeout> | undefined; private temaAd = ''; /** tepeden bakış: ağaç ve insan plandaki iziyle görünür */ private yatik = false;
  private kare() {
    if (this.dM) { this.dM = false; const m = this.kesikModel(), t = this.app.prefs.paper; if (t !== this.temaAd) { this.temaAd = t; this.s.tema(this.tema); this.mod = null; this.onbellek.clear(); this.dY = true; } if (m !== this.mod) { this.mod = m; this.s.model(m, this.kutu(), m.h); this.dY = this.dC = true; this.noktalar = null; this.kilitTaze(); } }
    { const y = !!this.mod?.figur.length && !this.K.goz && this.K.pitch > 1.15; if (y !== this.yatik) { this.yatik = y; this.s.figurGorunur = !y; this.dY = this.dC = true; } }
    if (this.dY) { this.dY = false; this.s.yaprakKoy(this.yaprakListe()); this.hatKoy(); this.dC = true; }
    this.gunesKoy(); if (this.dC) { this.dC = false; this.s.tavanGorunur = this.K.goz || this.K.pitch < 0; this.vurgula(); this.s.canli = this.drag?.t === 'ciz'; this.s.geciyor = this.asili; this.s.uydur(this.hareket, this.solukId()); if (this.s.bekleyen && !this.s.canli) { clearTimeout(this.butunT); this.butunT = setTimeout(() => { /* kalem sürüyorsa bırakınca zaten gönderilir */ if (this.drag?.t !== 'ciz') { this.dC = true; this.ask(); } }, BUTUN_ARA + 20); } this.s.aydinger = this.ayd ? this.app.prefs.aydOrtu : 0; this.s.kilavuz(this.kilavuz()); this.s.ciz(); if (!this.drag || this.drag.t !== 'ciz') this.murekkepSil(); this.dL = true; }
    if (this.dL) { this.dL = false; this.paintL(); } if (this.dU) this.paintU();
  }
  /** Sahnenin kapladığı yer */
  private kutu(): Box { const m = this.app.model(this.kes); let b = modelKutusu(m); const e = elsBox(this.app.plan()); if (boxOk(e)) b = boxOk(m.kutu) ? boxUnion(b, e) : e; return boxOk(b) ? b : [-300, -200, 300, 200]; }

  /* ---- yüzeylerin resmi ---- */
  private yaprakListe(): Yaprak[] {
    const { app } = this, P = app.prefs, gr = new Map<string, El[]>(), sil = this.drag?.t === 'sil' ? this.drag.hit : null, out: Yaprak[] = []; for (const e0 of app.gorunen()) { if (!e0.yz && !(e0.k === 'stroke' || e0.k === 'line' || e0.k === 'dim' || e0.k === 'note' || e0.k === 'img' || e0.k === 'area' || zemindeKalir(e0))) continue; if (e0.k === 'area' && e0.h) continue; const l = sil?.has(e0.id) ? sil.get(e0.id) ?? [] : [e0], k = e0.yz ?? ''; if (l.length) { const g = gr.get(k); if (g) g.push(...l); else gr.set(k, [...l]); } }
    const A = P.baseGor ? app.base : null, vis = { ...P.baseVis, duvar: false, tefris: false, kesit: false }, altta = !!A && (A.lines.length > 0 || A.images.length > 0 || A.texts.length > 0 || A.axes.length > 0 || (P.baseVis.mekan && A.rooms.length > 0)); const fig = this.yatik ? this.mod!.figur : []; if ((altta || fig.length) && !gr.has('')) gr.set('', []);
    for (const [id, els] of gr) {
      const kr = id ? app.yuzey(id)?.ref : undefined, d = id ? this.duzlem(id) : ZEMIN; /* kesit kapalıyken üstüne çizilen de görünmez; aydınger yalnız kendi bakışında */ if (!d || (kr && (this.kesitSakli(kr) || (aydMi(kr) && id !== this.ayd?.id)))) continue; const ek = [P.paper, P.baseOp, id ? '' : JSON.stringify(vis) + altta + fig.map((f) => [f.id, f.w, f.e.at, f.e.r]).join(), app.layers.map((l) => l.id + l.op).join(), els.filter((e) => e.k === 'img').map((e) => !!app.image((e as { hash: string }).hash)).join()].join('|'), once = this.onbellek.get(id); let o = once;
      if (!o || o.ek !== ek || o.els.length !== els.length || o.els.some((e, i) => e !== els[i]) || (!id && o.A !== A)) { let b = elsBox(els); if (!id && fig.length) { const k = boxOf(fig.flatMap((f): XY[] => [[f.at[0] - f.w, f.at[1] - f.w], [f.at[0] + f.w, f.at[1] + f.w]])); b = boxOk(b) ? boxUnion(b, k) : k; } if (!id && altta) { const q = [...A!.rooms.flatMap((r) => r.outline), ...A!.images.flatMap((i): XY[] => [[i.x, i.y], [i.x + i.w, i.y + i.h]]), ...A!.texts.flatMap((t): XY[] => [[t.at[0] - 50, t.at[1] - 50], [t.at[0] + 300, t.at[1] + t.h * 2]]), ...A!.axes.flatMap((a) => [a.a, a.b]), ...A!.lines.flatMap((l) => { const p: XY[] = []; for (let i = 0; i + 1 < l.p.length; i += 2) p.push([l.p[i], l.p[i + 1]]); return p; })]; if (q.length) { const k = boxOf(q); b = boxOk(b) ? boxUnion(b, k) : k; } } if (!boxOk(b)) continue; const ayni = once && once.ek === ek && (id || once.A === A) ? once : null, yuv = (q: Box) => q.map((v, i) => (i < 2 ? Math.floor(v / 10) : Math.ceil(v / 10)) * 10) as Box, dar = yuv(boxGrow(b, 6)), bol = this.payli(id, b, dar), al = (q: Box) => (q[2] - q[0]) * (q[3] - q[1]), kutu = ayni && boxUnion(ayni.kutu, dar).every((v, i) => v === ayni.kutu[i]) && al(ayni.kutu) < 6 * al(bol) ? ayni.kutu : yuv(bol); let hasar: Box | undefined;
        // Yalnız bir iki çizgi değiştiyse yeri bildirilir; planda not ve tefriş mekân adını da oynatır, bütün resim yenilenir
        if (ayni && kutu === ayni.kutu) { const a = new Set(ayni.els), c = new Set(els), f = [...ayni.els.filter((e) => !c.has(e)), ...els.filter((e) => !a.has(e))]; if (f.length < 400 && f.every((e) => id || e.k === 'stroke' || e.k === 'line' || e.k === 'dim')) hasar = elsBox(f); }
        o = { els, ek, kutu, imza: {}, A, ...(hasar && boxOk(hasar) ? { hasar, onceki: ayni!.imza } : {}) }; this.onbellek.set(id, o); }
      const kopya = o; out.push({ id, d: id ? d : { ...ZEMIN, o: [0, 0, 0.2] }, kutu: kopya.kutu, imza: kopya.imza, hasar: kopya.hasar, onceki: kopya.onceki, ustte: !!id && id === this.ayd?.id, ciz: (c, b, k, gor) => this.yaprakCiz(c, b, k, kopya.els, id ? null : altta ? A : null, gor, id ? [] : fig) });
    }
    for (const id of this.onbellek.keys()) if (!out.some((y) => y.id === id)) this.onbellek.delete(id); return out;
  }
  /** Resme çizimin çevresinde pay bırakılır ki yandaki çizgi resmi yeniden kurdurmasın; pay yüzün dışına taşmaz */
  private payli(id: string, b: Box, dar: Box): Box { const g = boxGrow(b, 60), y = id ? this.app.yuzey(id) : undefined, r = y && bugunkuYuz(this.app.model(0), y)?.key, f = r ? parcalari(this.app.model(0), r).flat() : []; if (!f.length) return g; const q = boxOf(f), k: Box = [Math.max(g[0], q[0]), Math.max(g[1], q[1]), Math.min(g[2], q[2]), Math.min(g[3], q[3])]; return boxOk(k) ? boxUnion(dar, k) : dar; }
  private yaprakCiz(c: CanvasRenderingContext2D, b: Box, k: number, els: El[], A: App['base'], gor: Box = b, fig: Model['figur'] = []) {
    const { app } = this, P = app.prefs, ops = new Map(app.layers.map((l) => [l.id, l.op])), sira = new Map(app.layers.map((l, i) => [l.id, i])), d: Draw = { c, z: k / this.D, t: this.tema, img: (h) => app.image(h) }; c.save(); c.setTransform(k, 0, 0, -k, -b[0] * k, b[3] * k); c.lineCap = c.lineJoin = 'round';
    for (const e of els) if (e.k === 'img') { c.globalAlpha = ops.get(e.L) ?? 1; drawEl(d, e, gor); } c.globalAlpha = 1; if (A) { c.globalAlpha = P.baseOp; drawBase(d, A, { ...P.baseVis, duvar: false, tefris: false, kesit: false }, gor); c.globalAlpha = 1; }
    drawEls(d, els, { base: A && P.baseVis.mekan ? A : null, hepsi: app.planTum, op: (l) => ops.get(l) ?? 1, sira: (l) => sira.get(l) ?? 99, view: gor }); for (const f of fig) drawFurn(d, f.e); c.restore();
  }

  /* ================= havada çizgi ================= */
  private hatOnce: { l: Hat[]; ek: string } = { l: [], ek: '-' };
  private hatKoy() {
    const { app } = this, sil = this.drag?.t === 'sil' ? this.drag.hit : null, l = app.gorunen().filter(hatMi).flatMap((e) => (sil?.has(e.id) ? (sil.get(e.id) ?? []).filter(hatMi) : [e])), ek = app.prefs.paper + app.layers.map((k) => k.id + k.op).join() + this.kutu().join(), o = this.hatOnce;
    if (o.ek === ek && o.l.length === l.length && l.every((e, i) => e === o.l[i])) return; this.hatOnce = { l, ek }; const op = new Map(app.layers.map((k) => [k.id, k.op])); this.s.hatlar(l.map((e) => ({ p: hatNok(e), col: murekkep(e.col, this.tema), w: e.w, op: op.get(e.L) ?? 1 })));
  }
  havaVer(v: boolean) { this.aydKapat(); this.hava = v; this.duzelt = null; this.kur = false; if (v) { this.kilit = null; this.secili = null; const t = this.app.prefs.tool; if (!KALEMLER.includes(t) && t !== 'cizgi') this.app.tool('kalem'); } this.haber(); }
  /** Seçili çizgi yeni bir bakıştan yeniden çizilir; iki bakış birleşir */
  duzeltVer(v: boolean) { this.duzelt = v ? this.secili : null; if (v) { const t = this.app.prefs.tool; if (!KALEMLER.includes(t) && t !== 'cizgi') this.app.tool('kalem'); } this.haber(); }
  /** Az önce çizilen çizginin ucu: yüzeyde mi, boşlukta mı; değiştirilemiyorsa null */
  get ucDurum(): 'yuzey' | 'serbest' | null {
    const s = this.sonHava, e = s && s.id === this.secili ? this.app.hepsi.find((x) => x.id === s.id) : null; if (!s || e?.k !== 'hat') return null; /* noktasından düzenlenen, taşınan ya da kesilen çizgi ilk hâline döndürülmez */
    const ayni = (p: number[]) => p.length === e.p.length && p.every((v, i) => v === e.p[i]); return e.son && ayni(s.yuzey) ? 'yuzey' : !e.son && ayni(s.serbest) ? 'serbest' : null;
  }
  ucDegis() { const s = this.sonHava, d = this.ucDurum, e = d && this.app.hepsi.find((x): x is Hat => x.id === s!.id && x.k === 'hat'); if (!s || !e) return; const { son: _s, ...o } = e; this.app.commit([{ ...o, ...(d === 'yuzey' ? { p: s.serbest } : { p: s.yuzey, son: s.son }) }]); this.haber(); }
  /** Kalemin değdiği yer: başka bir havada çizginin ucu, yoksa altındaki yüzey */
  private ucBul(s: XY, kilitli: boolean): Uc3 | null {
    const h = this.altinda(s, kilitli && !!this.kilit); let w = h && uzaya(h.d, h.p), en = 11; for (const e of this.app.gorunen()) if (e.k === 'hat' && e.id !== this.duzelt && e.p.length > 5) for (const [i, q] of [[0, e.p.slice(0, 3)], [1, e.p.slice(-3)]] as [number, XYZ][]) { const v = this.K.ekran(q), u = v ? dist(v, s) : 99; if (u < en) { en = u; w = [...q]; if (!h) { const d: Duzlem = { o: w, u: this.K.sag, v: this.K.ust }; return { w, ad: (i ? e.son : e.bas) ?? { ref: '', ad: 'Havada çizgi' }, y: { ref: 'hava', ad: '', tab: d, d: 0 }, d, p: [0, 0] }; } } }
    return h && w ? { w, ad: { ref: h.y.ref, ad: h.y.ad }, y: h.y, d: h.d, p: h.p } : null;
  }
  /** Kalem havada basıldı. Canlı mürekkep başlangıçtan geçen, göze dönük düzlemdedir. */
  private havaBasla(s: XY, e: PointerEvent, tool: string, t: number) {
    const { app } = this, P = app.prefs, eski = this.duzelt ? app.hepsi.find((x): x is Hat => x.id === this.duzelt && x.k === 'hat') : undefined; this.hoverS = s;
    if (eski) { if (!eski.goz || bakisArasi(hatNok(eski), eski.goz, this.K.goz3) < ACI_AZ) { app.toast('Önce bakışı çevir. Aynı açıdan bakınca derinlik okunmaz.'); return; } } const a = this.ucBul(s, true); if (this.secili && !eski) this.secili = null;
    if (tool === 'cizgi' && !eski) { if (!a) { app.toast('Çizginin başı bir yüzeye değmeli.'); return; } const w = this.havaYakala(a, e.altKey); this.drag = { t: 'hat', id: e.pointerId, a: w, b: w, d: w.d, moved: false, from: s }; this.dC = this.dL = true; this.ask(); return; }
    const l = eski && hatNok(eski), orta = l ? l[l.length >> 1] : a?.w ?? (() => { const { o, y } = this.K.isin(s); return V.art(o, y, this.K.r); })(), d: Duzlem = { o: orta, u: this.K.sag, v: this.K.ust }, z = this.K.olcek(orta), pen = e.pointerType === 'pen', m: Stroke['m'] = 'kalem', zi = this.ince(z), w = eski ? eski.w / 1.25 : Math.max(0.02, Math.round((P.w[KALEMLER.includes(tool) ? tool : 'kalem'] / zi) * 100) / 100);
    this.isle(); clearTimeout(this.bos); this.drag = { t: 'ciz', id: e.pointerId, m, col: eski?.col ?? P.col, w, pen, at: t, cz: this.yeniCizgi(w, m, zi), tahmin: [], from: s, bs: new BasincOku(m, 'sabit', pen), y: { ref: 'hava', ad: '', tab: d, d: 0 }, d, z, uzak: Infinity, hava: { a, b: null, t, ...(eski ? { e: eski } : {}) } }; app.kalemde = true; app.setMesgul(true); this.katman(m); this.mDolu = true; this.nokta(this.drag, s, e); this.dU = this.dL = true; this.ask();
  }
  /** Düz çizginin ucu, değdiği yüzeyde köşeye ya da ızgaraya oturur */
  private havaYakala(u: Uc3, serbest: boolean): Uc3 { if (u.y.ref === 'hava' || V.boy(V.cik(u.w, uzaya(u.d, u.p))) > 0.01) return u; const p = this.yakala(u.p, u.d, u.y, this.K.olcek(u.w), undefined, serbest); return { ...u, p, w: uzaya(u.d, p) }; }
  private havaBitir(g: Extract<Drag, { t: 'ciz' }>, s: XY) {
    const { app, K } = this, h = g.hava!, p = g.duz ?? thinStroke(g.cz.pts, 0.8 / g.z).map((q): XY => [q.x, q.y]), S = p.map((q) => K.ekran(uzaya(g.d, q))).filter((q): q is XY => !!q), I = S.map((q) => K.isin(q)), tol = Math.max(0.1, Math.min(2, 0.45 / g.z)); this.mDolu = true; this.asili = true; if (S.length < 2 || S.reduce((t, q, i) => (i ? t + dist(q, S[i - 1]) : 0), 0) < 8) return;
    if (h.e) { const l = ikiAci(hatNok(h.e), h.e.goz!, I); if (!l) { app.toast('Bu çizgi öbür açıdakiyle eşleşmedi. Aynı uçtan başlayıp yeniden dene.'); return; } const { duz: _d, ...o } = h.e; app.commit([{ ...o, p: hatYaz(sadeHat(l, tol)), goz: K.goz3.map(r1) as XYZ }]); this.duzelt = null; this.sonHava = null; this.secili = h.e.id; app.changed(); return; }
    const b = this.ucBul(s, false), l = havaya(I, h.a?.w ?? null, b?.w ?? null); if (!l) { app.toast('Çizginin en az bir ucu bir yüzeye değmeli.'); return; }
    const yuzey = hatYaz(sadeHat(l, tol)), bos = h.a && b?.ad.ref ? havaya(I, h.a.w, null) : null; this.hatEkle({ col: g.col, w: Math.round(g.w * 125) / 100, p: yuzey }, h.a, b); if (bos) this.sonHava = { id: this.secili!, yuzey, serbest: hatYaz(sadeHat(bos, tol)), son: b!.ad };
  }
  private hatEkle(o: Pick<Hat, 'col' | 'w' | 'p' | 'duz'>, a: Uc3 | null, b: Uc3 | null) { this.sonHava = null; this.secili = this.app.add({ k: 'hat', L: this.app.cizKat, ...o, goz: this.K.goz3.map(r1), ...(a?.ad.ref ? { bas: a.ad } : {}), ...(b?.ad.ref ? { son: b.ad } : {}) } as any); this.app.changed(); }
  /** Dokunulan havada çizgi; önünde gövde varsa tutulmaz */
  private hatAlti(s: XY, tMax: number, tol: number, kap: (e: El) => boolean): Hat | null { const g = this.K.goz3; let en: { e: Hat; u: number } | null = null; for (const e of this.app.gorunen()) if (e.k === 'hat' && kap(e)) { const l = hatNok(e), S = l.map((q) => this.K.ekran(q)); for (let i = 1; i < l.length; i++) { const a = S[i - 1], b = S[i]; if (!a || !b) continue; const { d: u, t } = closestOnSeg(s, a, b); if (u < tol && (!en || u < en.u) && V.boy(V.cik(V.art(l[i - 1], V.cik(l[i], l[i - 1]), t), g)) < tMax) en = { e, u }; } } return en && en.e; }
  private paintHat(c: CanvasRenderingContext2D) {
    const g = this.drag, halka = (w: XYZ | undefined, dolu: boolean) => { const s = w && this.K.ekran(w); if (!s) return; c.beginPath(); c.arc(...s, 5, 0, 7); c.fillStyle = dolu ? MAVI : '#fff'; c.fill(); c.strokeStyle = dolu ? '#fff' : MAVI; c.lineWidth = 1.8; c.stroke(); };
    const e = this.secili && !(g?.t === 'ciz' && g.hava?.e) ? this.app.hepsi.find((x): x is Hat => x.id === this.secili && x.k === 'hat') : undefined; if (e) { const l = hatNok(e), z = this.K.olcek(l[l.length >> 1]); c.save(); c.globalAlpha = this.duzelt ? 0.5 : 0.32; c.strokeStyle = MAVI; c.lineWidth = Math.max(2, e.w * z) + 5; if (this.duzelt) { c.lineWidth = 2; c.setLineDash([5, 5]); } this.yol(c, l); c.stroke(); /* arkada kalan yeri de seçilir */ if (!this.duzelt) { c.globalAlpha = 0.45; c.strokeStyle = murekkep(e.col, this.tema); c.lineWidth = Math.max(1, e.w * z); c.stroke(); } c.restore(); halka(l[0], false); halka(l.at(-1), false); }
    if (g?.t === 'ciz' && g.hava && !g.hava.e) { halka(g.hava.a?.w, true); halka(g.hava.b?.w, false); } if (g?.t === 'hat') { c.strokeStyle = murekkep(this.app.prefs.col, this.tema); c.lineWidth = Math.max(1.4, this.app.prefs.w.cizgi); this.yol(c, [g.a.w, g.b.w]); c.stroke(); halka(g.a.w, true); halka(g.b.w, false); const s = this.K.ekran(g.b.w); if (s && g.moved) this.etiket(c, s, `${mt(V.boy(V.cik(g.a.w, g.b.w)))} · kot ${Math.round(g.b.w[2])}`); }
    if (!g && this.hava && this.hover && this.ciziyorMu) halka(uzaya(this.hover.y.ref === 'zemin' && !this.hover.y.d ? ZEMIN : this.duz(this.hover.y), this.hover.p), true);
  }
  /** Çizilecek ya da seçili havada çizgi var mı */
  private hatVar() { const g = this.drag; return g?.t === 'hat' || (g?.t === 'ciz' && !!g.hava) || (this.hava && !!this.hover && !g) || (!!this.secili && this.app.hepsi.some((e) => e.id === this.secili && e.k === 'hat')); }

  /* ================= noktalar ================= */
  /** Noktaları açık çizgi. t: düğümleri kurarken kullanılan sapma */ private nok: { id: string; a: Acik; sec: number | null; t: number } | null = null;
  /** Çizginin noktaları açık mı */ get noktali() { return !!this.nokA(); }
  /** Seçili nokta var mı */ get noktaSecili() { const n = this.nokA(); return !!n && n.sec !== null; }
  /** Seçili çizimin noktaları 3B'de açılabilir mi */
  get noktalanirMi() { const e = this.secili && !this.app.readonly && !this.ayd ? this.app.hepsi.find((x) => x.id === this.secili) : undefined; return !!e && noktalanir(e) && this.app.editable(e); }
  private nokDuz(e: El): Duzlem | null { const d = e.yz ? this.duzlem(e.yz) : ZEMIN; /* kütlenin noktaları görünen üst yüzünde durur */ return d && e.k === 'area' && e.h && e.h > 0 && !d.ser ? otele(d, e.h) : d; }
  /** Açık noktalar; çizim başka yerden değiştiyse yeniden kurulur, silindiyse kapanır */
  private nokA() {
    const n = this.nok; if (!n) return null; if (n.id !== this.secili || this.app.readonly || this.ayd) return (this.nok = null); if (this.drag?.t === 'nokta') return n; const e = this.app.hepsi.find((x) => x.id === n.id); if (!e || !noktalanir(e)) return (this.nok = null);
    const d = e.k === 'hat' ? null : this.nokDuz(e); if (e === n.a.e && (!d || (n.a.d && ayniDuzlem(d, n.a.d)))) return n; const a = noktaAc(e, d, n.t); if (!a) return (this.nok = null); if (n.sec !== null && n.sec >= dugumler(a).length) n.sec = null; n.a = a; return n;
  }
  noktaVer(v = !this.nok) {
    const e = v && this.noktalanirMi ? this.app.hepsi.find((x) => x.id === this.secili) : undefined; this.nok = null; if (e && noktalanir(e)) { const d = e.k === 'hat' ? null : this.nokDuz(e), p = e.k === 'hat' ? hatNok(e)[0] : d && uzaya(d, e.k === 'stroke' ? [e.p[0] / (e.u ?? 10), e.p[1] / (e.u ?? 10)] : e.p[0]), t = p ? 5 / this.K.olcek(p) : 2, a = noktaAc(e, d, t); if (a) this.nok = { id: e.id, a, sec: null, t }; } this.dC = true; this.haber();
  }
  noktaSil() { const n = this.nokA(); if (!n || n.sec === null) return false; const a = noktaCikar(n.a, n.sec); if (!a) { this.app.toast('Bu çizginin daha az noktası olamaz.'); return true; } n.sec = null; this.nokYaz(n, a); return true; }
  private nokYaz(n: NonNullable<UcEditor['nok']>, a: Acik) { const { yaz, id } = noktaYaz(a); this.app.commit(yaz as any); const e = this.app.hepsi.find((x) => x.id === id); if (e && noktalanir(e)) { this.secili = n.id = id; /* düğümler yerinde kalsın: çizgi yeniden örneklenmez */ n.a = { ...a, e, ...(a.u ? { d: null, s: null } : {}) }; } else this.nok = null; this.app.changed(); this.haber(); }
  /** Tutulan noktanın, yoksa bütün çizginin okları */
  private nokOklari(): { e: Eksen; s: XY; o: XY; w: XYZ }[] {
    const n = this.nokA(); if (!n || this.drag?.t === 'nokta') return []; const w = n.sec !== null ? dugumler(n.a)[n.sec] : ortasi3(n.a), o = w && this.K.ekran(w); if (!o) return []; const z = 58 / this.K.olcek(w), d = n.a.u ? null : n.a.d, nn = d && !ayrilir(n.a) ? normal(d) : null;
    return (['x', 'y', 'z'] as Eksen[]).flatMap((e) => { const y = this.yonu(e); if (nn && (d!.ser || Math.abs(V.ic(nn, y)) > 0.02)) return []; const u = this.K.ekran(V.art(w, y, z)) ?? o, L = dist(o, u); return [{ e, w, o, s: L < 26 ? [o[0] + (L > 1 ? (u[0] - o[0]) / L : 0) * 26, o[1] + (L > 1 ? (u[1] - o[1]) / L : 1) * 26] as XY : u }]; });
  }
  private tutNoktasi(s: XY, id: number, finger: boolean): boolean {
    const n = this.nokA(); if (!n) return false; const r = finger ? 24 : 13, bas = (o: Partial<Extract<Drag, { t: 'nokta' }>>, a = n.a, i = n.sec) => { const w = i === null ? ortasi3(a) : dugumler(a)[i], d = a.u ? this.nokHava(w) : a.d!; this.noktalar = null; this.drag = { t: 'nokta', id, a, a0: a, i, w, d, from: s, moved: false, esik: finger ? 8 : 3, eks: null, s0: 0, ilk: n.a, ...o }; this.dL = true; this.ask(); return true; };
    const yakin = <T,>(l: T[], f: (q: T) => XY | null, r: number) => l.map((q) => { const v = f(q); return { q, u: v ? dist(v, s) : 1e9 }; }).filter((q) => q.u < r).sort((a, b) => a.u - b.u)[0]?.q, ok = yakin(this.nokOklari(), (q) => q.s, finger ? 25 : 15); if (ok) return bas({ eks: ok.e, s0: this.eksende(s, ok.w, this.yonu(ok.e)) });
    const D = dugumler(n.a), i = yakin(D.map((p, i) => ({ p, i })), (q) => this.K.ekran(q.p), r)?.i; if (i !== undefined) return bas({ i }, n.a, i); const ara = yakin(aralari(n.a), (q) => this.K.ekran(q.p), r); if (ara) { const a = araEkle(n.a, ara.i); return bas({ yeni: true }, a, ara.i); }
    if (!n.a.duz) { const y = yoldaki(n.a, (p) => this.K.ekran(p), s); if (y && y.u < r * 0.8) { const q = noktaEkle(n.a, y.w); return bas({}, q.a, q.i); } } return false;
  }
  /** Havadaki noktanın çekildiği düzlem: göze dönük, tepeden bakınca yatık */
  private nokHava(w: XYZ): Duzlem { const e = this.K.e; return Math.abs(e[2]) > 0.8 ? { o: w, u: [1, 0, 0], v: [0, 1, 0] } : duzlemKur(V.bir([-e[0], -e[1], 0]), w); }
  private noktaSur(g: Extract<Drag, { t: 'nokta' }>, s: XY, serbest: boolean) {
    if (!g.moved) { if (dist(s, g.from) < g.esik) return; g.moved = true; } const G = this.app.prefs.grid || 1; let v: XYZ | null = null;
    if (g.eks) { const y = this.yonu(g.eks), c0 = V.ic(g.w, y), c = c0 + this.eksende(s, g.w, y) - g.s0; v = V.art([0, 0, 0], y, (serbest ? c : Math.round(c / G) * G) - c0); }
    else { const h = this.uzakta(g, s), h0 = this.uzakta(g, g.from); if (!h || !h0) return; const p0 = duzleme(g.d, g.w); let p: XY = [p0[0] + h.p[0] - h0.p[0], p0[1] + h.p[1] - h0.p[1]]; if (!g.a0.u) { const y = this.nokYuzey(g.a0.e); if (!this.noktalar) { const l = g.i === null ? [] : this.adaylar(g.d, y).filter((q) => dist(q, p0) > 0.05); this.noktalar = { d: g.d, l }; } p = this.yakala(p, g.d, y, this.K.olcek(g.w), undefined, serbest); g.a = cekKagitta(g.a0, g.i, [p[0] - p0[0], p[1] - p0[1]]); this.dL = true; this.ask(); return; } v = V.cik(uzaya(g.d, p), g.w); }
    // Ok kâğıdın içindeyse çizgi kâğıtta kalır, dışına çıkıyorsa yüzeyden ayrılır
    const d = g.a0.u ? null : g.a0.d; g.a = d && !d.ser && Math.abs(V.ic(normal(d), this.yonu(g.eks!))) < 0.02 ? cekKagitta(g.a0, g.i, [V.ic(v, d.u), V.ic(v, d.v)]) : cekUzayda(g.a0, g.i, v); this.dL = true; this.ask();
  }
  private nokYuzey(e: El): Tutulan { const y = this.app.yuzey(e.yz); return y ? { ref: y.ref, ad: y.ad, tab: this.mod?.bul.get(y.ref)?.d ?? kayitDuzlemi(y), d: y.d ?? 0, ...(y.en !== undefined ? { en: y.en } : {}) } : this.zemin(); }
  private paintNok(c: CanvasRenderingContext2D) {
    const g = this.drag?.t === 'nokta' ? this.drag : null, n = this.nokA(); if (!n) return; const a = g?.a ?? n.a, l = yolu(a), sec = g ? g.i : n.sec, D = dugumler(a), e = a.e, z = this.K.olcek(D[0]); c.save(); c.strokeStyle = g?.moved ? murekkep('col' in e ? e.col : MAVI, this.tema) : MAVI; c.lineWidth = g?.moved && e.k !== 'area' ? Math.max(1.4, e.w * z) : 1.2; this.yol(c, l); c.stroke();
    if (g?.moved && g.eks) { const y = this.yonu(g.eks), p = g.i === null ? ortasi3(a) : D[g.i]; c.strokeStyle = EKSEN_RENK[g.eks]; c.lineWidth = 1.2; c.setLineDash([5, 5]); this.yol(c, [V.art(p, y, -170 / z), V.art(p, y, 170 / z)]); c.stroke(); c.setLineDash([]); }
    const daire = (p: XYZ, r: number, dolu: boolean) => { const s = this.K.ekran(p); if (!s) return; c.beginPath(); c.arc(...s, r, 0, 7); c.fillStyle = dolu ? MAVI : '#fff'; c.fill(); c.strokeStyle = dolu ? '#fff' : MAVI; c.lineWidth = r < 4 ? 1.1 : 1.8; c.stroke(); };
    if (!g) { c.globalAlpha = 0.75; for (const q of aralari(a)) daire(q.p, 3.2, false); c.globalAlpha = 1; } for (const q of this.nokOklari()) { const r = EKSEN_RENK[q.e]; c.strokeStyle = r; c.lineWidth = 2; c.beginPath(); c.moveTo(...q.o); c.lineTo(...q.s); c.stroke(); c.beginPath(); c.arc(...q.s, 11, 0, 7); c.fillStyle = this.tema.bg; c.fill(); c.stroke(); c.fillStyle = r; c.font = "700 12px 'IBM Plex Sans', sans-serif"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(q.e.toLocaleUpperCase('tr'), q.s[0], q.s[1] + 0.5); } c.textAlign = 'start';
    D.forEach((p, i) => daire(p, i === sec ? 7 : 5, i === sec)); c.restore(); if (g?.moved) { const p = g.i === null ? ortasi3(a) : D[g.i], s = this.K.ekran(p), v = V.cik(p, g.w); if (s) this.etiket(c, s, g.eks === 'z' ? `Z ${Math.round(p[2])} cm` : g.eks ? `${g.eks.toLocaleUpperCase('tr')} ${V.ic(v, this.yonu(g.eks)) < 0 ? '−' : '+'}${Math.round(V.boy(v))} cm` : `${mt(V.boy(v))}${Math.abs(v[2]) > 0.5 ? ` · kot ${Math.round(p[2])}` : ''}`); }
  }

  /* ================= ayna ve tekrar ================= */
  /** Açık ayar; sonuç yazılmadan önce mavi görünür */ cok: Coklu | null = null; private cokB: { k: unknown[]; l: Kopya[]; dusen: number; iz: { l: XYZ[]; e: El; ark: XYZ | null }[]; eks: [XYZ, XYZ] | null } | null = null;
  /** Çoğaltılacak çizim: seçili olan, yoksa tutulan yüzeyin üstündekiler */
  private cokKaynak(): { els: El[]; d: Duzlem | null; yuz: Yuz | null } | null {
    const { app } = this; if (app.readonly || this.ayd || !app.uc || app.kagit) return null; if (this.secili) { const e = app.hepsi.find((x) => x.id === this.secili); if (!e || !app.editable(e)) return null; const y = app.yuzey(e.yz); return { els: [e], d: e.k === 'hat' ? null : e.yz ? app.duzlem(e.yz) : ZEMIN, yuz: (y && this.mod?.bul.get(y.ref)) ?? null }; }
    const y = this.kilit, id = y && this.yid(y); if (!id) return null; const els = app.gorunen().filter((e) => e.yz === id && app.editable(e)); return els.length ? { els, d: this.duz(y), yuz: this.mod?.bul.get(y.ref) ?? null } : null;
  }
  get cokluMu() { return !!this.cokKaynak(); }
  /** Yüzeyin kendi yönleri; yatayda yapının X ve Y'si */
  cokYonler(): { ad: string; y: XYZ }[] { const d = this.cokKaynak()?.d, t = (v: XYZ): XYZ => V.art([0, 0, 0], v, -1); if (d && Math.abs(normal(d)[2]) < 0.7) { const u = d.ser ? null : d.u; return [...(u ? [{ ad: 'Sağa', y: u }, { ad: 'Sola', y: t(u) }] : []), { ad: 'Yukarı', y: d.v }, { ad: 'Aşağı', y: t(d.v) }]; } const x = this.yonu('x'), y = this.yonu('y'); return [{ ad: 'X', y: x }, { ad: '−X', y: t(x) }, { ad: 'Y', y }, { ad: '−Y', y: t(y) }, { ad: 'Yukarı', y: [0, 0, 1] }]; }
  cokEksenler(): { ad: string; k: Coklu['eksen'] }[] { const d = this.cokKaynak()?.d; if (d?.ser) return []; if (d && Math.abs(normal(d)[2]) < 0.7) return [...(this.cokKaynak()!.yuz?.parca.length ? [{ ad: 'Duvarın ortası', k: 'duvar' as const }] : []), { ad: 'Yapının ortası', k: 'yapi' }, { ad: 'Karşı cephe', k: 'karsi' }, { ad: 'Sağ yanı', k: 'sag' }, { ad: 'Sol yanı', k: 'sol' }]; return [{ ad: 'Yapının X ortası', k: 'x' }, { ad: 'Yapının Y ortası', k: 'y' }, { ad: 'Sağ yanı', k: 'sag' }, { ad: 'Sol yanı', k: 'sol' }]; }
  /** Bütün yapıda çizimin katı ve öbür katlar */
  cokKatlar(): { id: string; ad: string; dz: number }[] { const s = this.cokKaynak(), l = katlari(this.app.base); if (!s || l.length < 2) return []; const z = this.cokOlcu(s, [0, 0, 1]), c = (z[0] + z[1]) / 2, k = [...l].reverse().find((q) => q.z <= c + 5) ?? l[0], P = this.app.project; return l.filter((q) => q !== k).map((q) => ({ id: q.id, ad: (P && this.app.sheets(P.id).find((x) => x.level === q.id)?.name) || `Kot ${q.z}`, dz: r1(q.z - k.z) })); }
  private cokOlcu(s: NonNullable<ReturnType<UcEditor['cokKaynak']>>, y: XYZ): [number, number] { return araligi(s.els.flatMap((e) => uzayIzi(e, s.d)), y); }
  /** Aralığın kendiliğinden değeri: yanda çizimin bir buçuk katı, yukarıda kat yüksekliği */
  cokAra(): number { const s = this.cokKaynak(), c = this.cok; if (!s || !c) return 100; if (c.ara) return c.ara; const y = this.cokYonler()[c.yon]?.y; if (!y) return 100; if (Math.abs(y[2]) > 0.7) return this.app.katH; const [a, b] = this.cokOlcu(s, y); return Math.max(10, Math.round(((b - a) * 1.5) / 5) * 5); }
  /** Aynı yüzde kenara kadar kaç kopya sığar */
  cokSigan(): number { const s = this.cokKaynak(), c = this.cok, y = c && this.cokYonler()[c.yon]?.y, f = s?.yuz; if (!s || !y || !f || f.d.ser || !f.parca.length) return 0; const ust = araligi(f.parca.flat().map((p) => uzaya(f.d, p)), y)[1], [, b] = this.cokOlcu(s, y); return Math.max(0, Math.min(40, Math.floor((ust - b + 0.5) / this.cokAra()))); }
  cokVer(v = !this.cok) { const k = v && this.cokKaynak() ? this.cokKatlar() : []; this.cok = v && this.cokKaynak() ? { t: k.length ? 'kat' : 'yana', kat: k.map((q) => q.id), yon: 0, ara: 0, adet: 2, eksen: this.cokEksenler()[0]?.k ?? 'sag', kay: 0 } : null; if (this.cok) this.nok = null; this.haber(); }
  cokAyar(o: Partial<Coklu>) { if (this.cok) this.cok = { ...this.cok, ...o }; this.haber(); }
  private cokEslemeler(s: NonNullable<ReturnType<UcEditor['cokKaynak']>>, c: Coklu): { T: Esleme[]; pay?: number; n?: XYZ; c?: number } {
    if (c.t === 'kat') return { T: this.cokKatlar().filter((k) => c.kat.includes(k.id)).map((k) => oteleme([0, 0, k.dz])), pay: 4 }; if (c.t === 'yana') { const y = this.cokYonler()[c.yon]?.y; return { T: y ? tekrar(y, this.cokAra(), c.adet) : [] }; }
    const m = this.app.model(0), d = s.d, duvar = !!d && Math.abs(normal(d)[2]) < 0.7, yan: XYZ = duvar ? d!.u : this.yonu('x'), e = c.eksen, n = e === 'karsi' ? (d ? normal(d) : yan) : e === 'y' ? this.yonu('y') : e === 'x' ? this.yonu('x') : yan; let o: number;
    if (e === 'sag' || e === 'sol') { const [a, b] = this.cokOlcu(s, n); o = e === 'sag' ? b : a; } else if (e === 'duvar' && s.yuz) { const [a, b] = araligi(s.yuz.parca.flat().map((p) => uzaya(s.yuz!.d, p)), n); o = (a + b) / 2; } else { const iz = e === 'karsi' ? s.els.flatMap((x) => uzayIzi(x, s.d)) : [], k = iz.length ? karsiYer(m, n, iz) : null; o = k !== null ? (k + V.ic(d ? d.o : iz[0], n)) / 2 : yapiOrtasi(m, n); } o += c.kay; return { T: [aynalama(n, o)], ...(e === 'karsi' ? { pay: 80 } : e === 'yapi' ? { pay: 4 } : {}), n, c: o };
  }
  /** Kopyalar; ayar, çizim ya da model değişince yeniden kurulur */
  private cokHesap() {
    const c = this.cok, s = c && this.cokKaynak(); if (!c || !s) return null; const m = this.app.model(0), k = [c, m, s.d, this.app.katH, ...s.els]; if (this.cokB && this.cokB.k.length === k.length && k.every((v, i) => v === this.cokB!.k[i] || (i === 2 && !!v && !!this.cokB!.k[i] && ayniDuzlem(v as Duzlem, this.cokB!.k[i] as Duzlem)))) return this.cokB; const { T, pay, n, c: o } = this.cokEslemeler(s, c);
    const { l, dusen } = s.els.length * T.length > 3000 ? { l: [], dusen: -1 } : cokla(s.els, T, { m, duzlem: (yz) => (yz ? this.app.duzlem(yz) : ZEMIN), yuzey: (yz) => this.app.yuzey(yz), gorunus: (n) => { const q = this.app.cepheler.find((x) => V.ic(normal(x.d), n) > 0.999); return q && m.bul.get(q.ref); }, ac: (f, kay) => this.yid({ ...this.tutulan(f), d: kay }) ?? '', serbest: (n, w) => { if (n[2] > 0.999) return this.yid(this.zemin(r1(w[2]))) ?? undefined; const q = [0, 0, 0, ...n].map((v) => Math.round(v * 1e5) / 1e5 || 0); return this.yid({ ref: 's:' + q.join(','), ad: 'Boşta düzlem', tab: duzlemKur(n, [0, 0, 0]), d: r1(V.ic(w, n)) }) ?? undefined; } }, pay);
    let eks: [XYZ, XYZ] | null = null; if (n && o !== undefined && c.eksen !== 'karsi') { const y: XYZ = s.d && Math.abs(normal(s.d)[2]) < 0.7 ? s.d.v : [-n[1], n[0], 0], P = s.els.flatMap((e) => uzayIzi(e, s.d)), [a, b] = araligi(P, y), w = P[0], w0 = V.art(w, n, o - V.ic(w, n)), h = V.ic(w0, y); eks = [V.art(w0, y, a - h - 40), V.art(w0, y, b - h + 40)]; }
    return (this.cokB = { k, l, dusen, eks, iz: l.slice(0, 1500).map(({ e, d }) => ({ e, l: uzayIzi(e, d), ark: d && !d.ser ? normal(d) : null })) });
  }
  /** Kaç kopya çıkacak */ get cokKac() { const h = this.cokHesap(); return h ? { n: h.l.length, dusen: h.dusen } : { n: 0, dusen: 0 }; }
  cokUygula() {
    const h = this.cokHesap(), { app } = this; if (!h?.l.length) return; let z = app.zTop(); const son = h.l.map(({ e }) => ({ ...e, id: rid(), z: z++ })); app.commit(son as any); this.cok = this.cokB = null; app.changed(); this.haber(); app.toast(`${son.length} çizim kopyalandı.${h.dusen > 0 ? ` ${h.dusen} çizim bu yönde kopyalanamadı.` : ''}`, undefined, { ad: 'Geri al', f: () => app.undo() });
  }
  private paintCok(c: CanvasRenderingContext2D) {
    const h = this.cokHesap(); if (!h) return; c.save(); c.lineJoin = c.lineCap = 'round'; for (const { l, e, ark } of h.iz) { if (!l.length) continue; const z = this.K.olcek(l[0]); /* bize arkasını dönen yüzdeki soluk kalır */ c.globalAlpha = ark && V.ic(ark, V.cik(this.K.goz3, l[0])) < 0 ? 0.28 : 0.85; c.strokeStyle = MAVI; c.lineWidth = Math.max(1.3, Math.min(8, 'w' in e && e.k !== 'furn' && e.k !== 'img' ? e.w * z : 0)); this.yol(c, l); if (e.k === 'area') { const a = c.globalAlpha; c.globalAlpha = a * 0.16; c.fillStyle = MAVI; c.fill(); c.globalAlpha = a; } c.stroke(); }
    if (h.eks) { c.globalAlpha = 1; c.setLineDash([9, 4, 2, 4]); c.lineWidth = 1.4; c.strokeStyle = UYARI; this.yol(c, h.eks); c.stroke(); } c.restore();
  }

  /* ================= perspektif kılavuzu ================= */
  private yonB: { m: Model; l: Yon[] } | null = null; /** çizginin oturduğu kaçış; t: sönmeye başladığı an */ private oturan: { a: XYZ; k: Kacis; t: number } | null = null; /** çıktıya giden görünüm */ private resimde = false;
  /** Göz hizasında ve serili kâğıtta anlamlıdır */ get kacisVar() { return this.bakis === 'goz' || !!this.ayd; }
  private get kacisMi() { return this.app.prefs.kacis && this.kacisVar && !this.app.readonly; }
  private get yonler() { const m = this.app.model(0); if (this.yonB?.m !== m) this.yonB = { m, l: yapiYonleri(m) }; return this.yonB.l; }
  /** Ekrana basılacak yelpaze: kaçışı uzaklaşan yön söner, tutulan yüzeyde yatmayan yön soluk kalır */
  private kilavuz() {
    if (!this.kacisMi || !this.ciziyorMu || this.anim || this.gec || this.resimde || this.hava || this.duzelt) return null; const K = this.K, y = this.kilit, yat = y && !this.ayd ? yuzdekiler(this.yonler, this.duz(y)) : null, W = Math.max(K.w, K.h) * K.mk;
    return kacislar(K, this.yonler).map((k) => { const n = noktasi(k.s), u = n ? Math.hypot(n[0] - K.mx, n[1] - K.my) / W : 9, d = Math.min(1, Math.max(0, (2.6 - u) / 1.6)); return { ...k, op: d * (yat && !yat.some((q) => q.u === k.u) ? 0.3 : 1) }; });
  }
  /** from'dan p'ye giden çizgi ekranda bir kaçışa yakınsa oraya oturan nokta */
  private kacisOtur(from: XY, p: XY, d: Duzlem, esik = 6): XY | null {
    this.oturan = null; if (!this.kacisMi || d.ser) return null; const w = uzaya(d, from), a = this.K.ekran(w), b = this.K.ekran(uzaya(d, p)); if (!a || !b) return null; const r = oturt(kacislar(this.K, this.ayd ? this.yonler : yuzdekiler(this.yonler, d)), a, b, esik); if (!r) return null; const h = this.uzakta({ d }, r.b); if (!h) return null; this.oturan = { a: w, k: r.k, t: 0 }; if (this.ayd) return h.p;
    /* yüzeyde yön kesindir: yuvarlama çizgiyi kaçıştan ayırmaz */ const x = V.ic(r.k.u, d.u), y = V.ic(r.k.u, d.v), t = (h.p[0] - from[0]) * x + (h.p[1] - from[1]) * y; return [from[0] + x * t, from[1] + y * t];
  }
  /** Çizginin yönü: önce kaçış, sonra yatay ve düşey */
  private yone(from: XY, p: XY, d: Duzlem, tol: number, snap: boolean): XY { return this.kacisOtur(from, p, d) ?? (snap ? ortho(from, p, tol) : p); }
  /** Kalemle çekilen düz çizgi, kalem kalkınca kaçışa döner; elin titremesi kalır */
  private yasla(g: Extract<Drag, { t: 'ciz' }>): boolean {
    const P = g.cz.pts; if (!this.kacisMi || g.d.ser || P.length < 4) return false; const l: XY[] = []; for (const q of P) { const s = this.K.ekran(uzaya(g.d, [q.x, q.y])); if (!s) return false; l.push(s); } if (!duzMu(l)) return false; const son = P.at(-1)!, b = this.kacisOtur([P[0].x, P[0].y], [son.x, son.y], g.d), s = b && this.K.ekran(uzaya(g.d, b)); if (!b || !s || dist(s, l.at(-1)!) < 1) return false;
    cevir(P, b).forEach((q, i) => (P[i] = q)); return true;
  }
  private paintOturan(c: CanvasRenderingContext2D) {
    const o = this.oturan; if (!o) return; const op = o.t ? 1 - (performance.now() - o.t) / 320 : 1, a = this.K.ekran(o.a), u = a && kacisa(o.k.s, a); if (op <= 0 || !u) { this.oturan = null; return; } const n = noktasi(o.k.s), L = 2 * (this.K.w + this.K.h), bas: XY = n && dist(n, a) < L ? n : [a[0] + u[0] * L, a[1] + u[1] * L], yon = n && (n[0] - a[0]) * u[0] + (n[1] - a[1]) * u[1] < 0 ? 1 : -1;
    c.save(); c.globalAlpha = 0.7 * op; c.strokeStyle = o.k.renk; c.lineWidth = 1.2; c.beginPath(); c.moveTo(...bas); c.lineTo(a[0] + u[0] * L * yon, a[1] + u[1] * L * yon); c.stroke(); c.restore(); if (o.t) { this.dL = true; this.ask(); }
  }

  /* ================= yüzey ================= */
  /** Yüzeyin kaydı; plan zemini için null */
  private yid(y: Tutulan): string | null { return y.ref === 'zemin' && !y.d ? null : this.app.yuzeyAday(y.ref, y.ad, y.tab, y.d, y.en, y.kam); }
  /** Kaydı olan yüzey kayıttaki başlangıca göre ölçülür: duvar uzamışsa eski çizimle aynı koordinat kullanılır */
  private duz(y: Tutulan): Duzlem { const id = this.yid(y); return id ? this.duzlem(id) ?? otele(y.tab, y.d) : ZEMIN; }
  /** Yüzeyin şu anki düzlemi: sürüklenen kesitin üstündeki çizim onunla gider */
  private duzlem(id: string): Duzlem | null { const g = this.gecici, y = g && this.app.yuzey(id); return y && y.ref === kesitRef(g) ? otele(kesitDuzlemi(g), y.d ?? 0) : this.app.duzlem(id); }
  private tutulan = (f0: Yuz): Tutulan => { const f = (f0.ser && this.mod?.bul.get(f0.ser)) || f0; return ({ ref: f.key, ad: f.ad, tab: f.d, d: 0, ...(f.en !== undefined ? { en: f.en } : {}) }); };
  private zemin = (d = 0): Tutulan => ({ ref: 'zemin', ad: 'Zemin', tab: ZEMIN, d });
  /** Plan değişince tutulan yüzey yeni yerine gider; nesnesi silindiyse bırakılır */
  private kilitTaze() { const f = (y: Tutulan | null) => { if (!y || y.ref === 'zemin' || y.ref.startsWith('s:')) return y; const n = bugunkuYuz(this.mod, { ref: y.ref, ...y.tab }); return n ? { ...y, ref: n.key, tab: n.d, ...(n.en !== undefined ? { en: n.en } : {}) } : null; }; this.kilit = f(this.kilit); this.son = f(this.son); if (this.secili && !this.app.hepsi.some((e) => e.id === this.secili)) this.secili = this.duzelt = null; }
  /** Tutulan ya da son çizilen yüzeyde eşyanın arkasında kalan çizgi soluk görünür */
  private solukId() { if (this.ayd) return null; const y = this.kilit ?? this.son; return y ? this.yid(y) : null; }
  /** Kalemin altındaki yüzey ve üstündeki yeri. Kilit varsa hep odur; yoksa ilk değen yüz, hiçbiri yoksa zemin. */
  private altinda(s: XY, kilitli = true): { y: Tutulan; d: Duzlem; p: XY; t: number } | null {
    const { o, y } = this.K.isin(s), ver = (k: Tutulan) => { const d = this.duz(k), h = isinKes(o, y, d); return h && { y: k, d, p: h.p, t: h.t }; }; if (this.ayd) return ver(this.ayd.y); if (kilitli && this.kilit) return ver(this.kilit); if (kilitli && this.surer(s)) { const k = ver(this.suren!.y), b = k && this.yuzKutusu(k.y); if (k && (!b || boxHit(boxGrow(b, 5), [...k.p, ...k.p]))) return k; }
    const h = this.mod && isabet(this.mod, o, y); if (h) { const w = V.art(o, y, h.t), n = h.yuz, k = this.tutulan(n); if (this.son && !this.son.d && !k.tab.ser) { const d = this.duz(this.son); if (!d.ser && Math.abs(uzaklik(d, w)) < 0.4 && ayniDuzlem(d, n.d)) return ver(this.son); } return ver(k); }
    const z = ver(this.zemin()); return z && z.t < Math.max(6000, this.K.r * 6) ? z : null;
  }
  /** Süren çizim: az önceki çizginin dibinden başlayan yeni çizgi, önünde eşya da dursa aynı yüzeyde kalır */
  private suren: { y: Tutulan; at: number; n: number; l: XYZ[] } | null = null;
  private surer(s: XY) { const q = this.suren; if (!q || performance.now() - q.at > 3500 || this.app.hepsi.length < q.n) return false; return q.l.some((w) => { const v = this.K.ekran(w); return !!v && dist(v, s) < 26; }); }
  private surdur(y: Tutulan, d: Duzlem, l: XY[]) { const a = Math.max(1, Math.ceil(l.length / 40)); this.suren = { y, at: performance.now(), n: this.app.hepsi.length, l: l.filter((_, i) => i % a === 0 || i === l.length - 1).map((p) => uzaya(d, p)) }; }
  /** Kaydırılmış ya da serbest yüzeydeki çizime dokunuldu mu */
  private asiliYuzey(s: XY, tMax: number): { y: Tutulan; t: number } | null {
    const { o, y } = this.K.isin(s); let en: { y: Tutulan; t: number } | null = null; for (const [id, g] of this.onbellek) { const k = id && this.app.yuzey(id); if (!k || (!k.d && !cizimYuzu(k.ref) && this.mod?.bul.has(k.ref))) continue; const d = this.duzlem(id)!, h = isinKes(o, y, d); if (!h || h.t > tMax || (en && en.t < h.t)) continue; const tol = 12 / this.K.olcek(uzaya(d, h.p)); if (g.els.some((e) => hitEl(e, h.p, tol))) { const f = bugunkuYuz(this.mod, k); en = { y: { ref: f?.key ?? k.ref, ad: k.ad, tab: f?.d ?? kayitDuzlemi(k), d: k.d ?? 0, en: k.en }, t: h.t }; } } return en;
  }
  /** Yüzeyi kilitler; null bırakır */
  tut(y: Tutulan | null, mer?: XYZ) { this.kilit = y; if (y) this.mer = mer ?? uzaya(this.duz(y), this.kon); this.kur = false; this.hover = null; this.noktalar = null; if (y) this.son = y; this.suren = null; this.haber(); }
  /** Kilitli yüzeyi baktığı yönde kaydırır */
  kaydirYuzey(k: number) { const y = this.kilit; if (!y) return; const k0 = kesitId(y.ref); if (k0) { this.kesitKaydir(k0, k); return; } this.kilit = this.son = { ...y, d: r1(y.d + k) }; this.mer = V.art(this.mer, normalde(y.tab, this.kon), k); this.noktalar = null; this.haber(); }
  kurBasla() { this.kur = !this.kur; this.haber(); }
  private duzlemKurBitir(d: Duzlem, a: XY, b: XY) { const n = dikDuzlem(d, a, b, this.K.goz3), k = [...n.o, ...normal(n)].map((v) => Math.round(v * 100) / 100); this.kur = false; const Y = Math.abs(normal(n)[2]) > 0.99; this.tut({ ref: 's:' + k.join(','), ad: Y ? 'Yatay düzlem' : 'Düzlem', tab: n, d: 0 }); this.kon = duzleme(n, uzaya(d, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])); }
  private kon: XY = [0, 0];
  private yuzKenari(y: Tutulan, d: Duzlem): Kenar[] { return this.mod && !y.d ? this.mod.kenar.filter((k) => y.ref.startsWith(k.id) && k.s !== 'cam' && ustunde(d, k.a, k.b)) : []; }
  private vurAd = ''; private vurMod: Model | null = null; /** ızgaranın son çizildiği yer */ private izgS: XY = [-1e9, 0];
  private vurgula() {
    if (this.ayd) { if (this.vurAd !== 'a') { this.vurAd = 'a'; this.s.vurgu([]); } this.s.izgara(null); return; }
    const l: Parameters<Sahne['vurgu']>[0] = [], ek = (y: Tutulan, koyu: boolean) => { if (y.ref === 'zemin') return; const f = this.mod?.yuz.filter((q) => q.key === y.ref || q.ser === y.ref) ?? []; l.push({ yuz: y.d ? f.map((q) => ({ ...q, d: otele(q.d, y.d) })) : f, kenar: this.yuzKenari(y, otele(y.tab, y.d)), koyu }); };
    // Aynı yüzün üstünde gezinen kalem vurguyu yeniden kurmaz
    const v = this.kilit ?? (this.hover && !this.drag && !this.hareket ? this.hover.y : null), ad = v ? `${v.ref}@${v.d}${v === this.kilit}` : ''; if (ad !== this.vurAd || this.mod !== this.vurMod) { this.vurAd = ad; this.vurMod = this.mod; if (v) ek(v, v === this.kilit); this.s.vurgu(l); }
    const g = this.drag, y = this.kilit ?? (g && 'y' in g ? g.y : this.ciziyorMu ? this.hover?.y ?? null : null); if (!y || !this.app.prefs.showGrid || (this.hareket && !this.kilit) || ((this.hava || this.duzelt) && !this.kilit)) { this.s.izgara(null); return; } const d = this.duz(y), h = this.hoverS && isinKes(this.K.isin(this.hoverS).o, this.K.isin(this.hoverS).y, d); this.s.izgara(d, h ? h.p : this.kon, this.app.prefs.grid, this.app.prefs.gridTip === 'cizgi', this.yuzKutusu(y));
  }
  /** Izgara yüzün dışına taşmaz: kesik duvarda da tam boyu gösterir */
  private yuzKutusu(y: Tutulan): Box | null { const l = y.ref === 'zemin' ? [] : parcalari(this.app.model(0), y.ref).flat(); return l.length ? boxOf(l) : null; }
  private get ciziyorMu() { const t = this.app.prefs.tool; return this.kur || KALEMLER.includes(t) || ['cizgi', 'dikdortgen', 'olcu'].includes(t); }

  /* ================= bakış ================= */
  private pad(): [number, number, number, number] { const p = this.ed.pad(); return [p[0] + 14, p[1] + 14, p[2] + 14, p[3] + 14]; }
  private sigar(yaw: number, pitch: number) { return this.K.sigdir(this.kutu(), this.kes || this.app.katH, yaw, pitch, this.pad()); }
  private animate(b: Durus, ms: number, o: { kes?: [number, number]; son?: () => void; kapan?: boolean; tam?: boolean; /** dokununca yarım kalmaz, sonuna gider */ kesin?: boolean } = {}) {
    if (this.ayd) this.aydBirak(); cancelAnimationFrame(this.anim); this.anim = 0; this.kesin = null; clearTimeout(this.solT); this.kok.classList.remove('solan'); this.kapaniyor = !!o.kapan; if (this.tamGecici !== !!o.tam) { this.tamGecici = !!o.tam; this.dM = true; } const a = this.K.durus, t0 = performance.now(), K = this.K, mk = K.mk, by = K.by; if (matchMedia('(prefers-reduced-motion: reduce)').matches) ms = 0; const bit = () => { this.anim = 0; this.kesin = null; K.koy(b); K.kagitDuz(); K.kes = o.kes?.[1] ?? 0; this.hareket = false; this.dC = this.dL = true; o.son?.(); this.ask(); }; if (!ms) { bit(); return; } this.isle(); this.hareket = true; if (o.kesin) this.kesin = () => { cancelAnimationFrame(this.anim); bit(); };
    const f = () => { const k = Math.min(1, (performance.now() - t0) / ms); if (k >= 1) { bit(); return; } const q = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2; K.koy(araDurus(a, b, q)); K.mk = mk + (1 - mk) * q; K.by = [by[0] * (1 - q), by[1] * (1 - q)]; K.kes = o.kes ? o.kes[0] + (o.kes[1] - o.kes[0]) * q : 0; this.dC = this.dL = true; this.anim = requestAnimationFrame(f); this.kareHemen(); }; this.anim = requestAnimationFrame(f);
  }
  private kareHemen() { if (this.raf) { cancelAnimationFrame(this.raf); this.raf = 0; } this.kare(); }
  private goster(v: boolean) { this.onde = v; this.kok.classList.toggle('gizle', !v); this.ed.uyku = v; clearTimeout(this.bellekT); if (v) { this.dM = this.dY = this.dC = true; this.ask(); } else { if (this.ayd) this.aydBirak(); this.K.kagitDuz(); this.iptal(); this.murekkepSil(); this.bellekT = setTimeout(() => this.s.birakHepsi(), 20000); } }
  /** Planın üstünden ayağa kalkar */
  ac() { const c = this.ed.cam; this.K.goz = false; this.bakis = 'izo'; this.kilit = this.son = this.hover = null; this.secili = null; this.mer = this.orta(); this.app.sel = new Set(); this.goster(true); this.K.koy(this.K.karsi(ZEMIN, c.x, c.y, c.z)); this.kareHemen(); this.animate(this.sakla && !this.sakla.goz ? this.sakla.d : this.sigar(-Math.PI / 2 + 0.52, 0.72), 620); this.app.changed('ustte'); }
  /** Plana iner */
  kapat(bitti: () => void) { if (!this.onde) { bitti(); return; } this.kilit = null; if (!this.K.goz) this.sakla = { d: this.K.durus, goz: false }; const c = this.ed.cam; this.K.goz = false; this.dM = true; this.animate(this.K.karsi(ZEMIN, c.x, c.y, c.z), 420, { kapan: true, son: () => { this.goster(false); bitti(); } }); }
  private yeniSayfa() { if (this.ayd) this.aydBirak(); this.K.kagitDuz(); this.kilit = this.son = this.hover = null; this.secili = this.duzelt = null; this.sonHava = null; this.sakla = null; this.mod = null; if (!this.onde) return; this.mer = this.orta(); this.K.goz = false; this.bakis = 'izo'; this.dM = this.dY = true; this.K.koy(this.sigar(-Math.PI / 2 + 0.52, 0.72)); }
  /** Kilitli yüzeyin karşısına geçer: orada bütün 2B araçlar çalışır */
  karsidan() {
    const y = this.kilit; if (!y) return; const id = this.yid(y); if (!id) return; this.isle(); this.sakla = { d: this.K.durus, goz: this.K.goz }; const d = this.duz(y); this.K.goz = false; this.tamGecici = true; this.dM = true; this.anim = -1; this.app.kagitAc(id); this.anim = 0; this.ed.uyku = false; const B = cizimYuzu(y.ref) ? null : this.bolum(d); if (B) this.ed.fit(B); const c = this.ed.cam, b = this.K.karsi(d, c.x, c.y, c.z);
    this.animate(b, 460, { tam: true, kes: [0, Math.max(3, b.r - this.onu(y.ref))], son: () => { this.kok.classList.add('solan'); this.solT = setTimeout(() => { this.kok.classList.remove('solan'); this.tamGecici = false; this.goster(!this.app.kagit); }, 130); } });
  }
  /** Uzun duvarda yalnız dokunulan odanın bölümüne bakılır: iki yandaki kesilen duvarların arası */
  private bolum(d: Duzlem): Box | null {
    const g = this.app.gorunus?.gor; if (!g || d.ser || Math.abs(normal(d)[2]) > 0.1) return null; const u = this.kon[0]; let a = -Infinity, b = Infinity; for (const k of g.parca) if (k.t === 'kesit') { const q = boxOf(k.p); if (q[2] <= u + 1) a = Math.max(a, q[2]); else if (q[0] >= u - 1) b = Math.min(b, q[0]); } return isFinite(a) && isFinite(b) && b - a > 60 ? [a - 25, -25, b + 25, this.app.katH + 25] : null;
  }
  /** Karşıdan bakıştan 3B'ye döner */
  don() { const id = this.app.kagit; if (!id) return; const d = this.app.duzlem(id), c = { ...this.ed.cam }, ref = this.app.yuzey(id)?.ref ?? ''; if (this.kilit && cizimYuzu(ref) && !(kesitId(ref) && this.app.kesitAcikMi(kesitId(ref)!))) this.kilit = this.son = null; this.anim = -1; this.app.kagitAc(null); this.anim = 0; const s = this.sakla; this.goster(true); if (!d) { this.yeniSayfa(); this.ask(); return; } const b = this.K.karsi(d, c.x, c.y, c.z); this.K.goz = false; this.K.koy(b); this.K.kes = Math.max(3, b.r - this.onu(ref)); this.K.goz = !!s?.goz; this.kareHemen(); this.animate(s?.d ?? this.sigar(-Math.PI / 2 + 0.52, 0.72), 460, { kes: [Math.max(3, b.r - this.onu(ref)), 0] }); this.app.changed(); }
  /** Karşıdan bakınca düzlemin önünde görünen derinlik: duvarda önündeki eşya, kesitte hiçbir şey */
  private onu = (ref: string) => (cizimYuzu(ref) ? 1 : 130);
  bak(b: Bakis) {
    this.isle(); const K = this.K, once = K.goz; this.bakis = b; K.goz = false; this.dM = true; if (b === 'izo') { const y = once || K.pitch > 1.4 ? -Math.PI / 2 + 0.52 : (Math.floor((K.yaw - 0.52) / (Math.PI / 2) + 1.001) * Math.PI) / 2 + 0.52; this.animate(this.sigar(y, 0.72), 420); } else if (b === 'ust') this.animate(this.sigar(-Math.PI / 2, Math.PI / 2), 420);
    else { this.taban = 0; K.gozY = this.app.prefs.goz; this.girdi(this.odaIci()); } this.haber();
  }
  /** Göz hizası: bakılan odada, en uzağı gören yerde durur; koridordaysa en büyük odaya geçer */
  private odaIci(): Durus {
    const od = this.app.base?.rooms ?? [], t = this.K.t, b = this.kutu(), G = (y: number, c: XY, s: number): Durus => { const u: XY = [Math.cos(y), Math.sin(y)]; return this.gozDurus(y, [c[0] + u[0] * s, c[1] + u[1] * s]); };
    if (!od.length) return G(this.K.yaw, [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], 0.55 * Math.hypot(b[2] - b[0], b[3] - b[1])); const buyuk = [...od].sort((x, y) => area(y.outline) - area(x.outline))[0], alt = od.find((o) => inPoly([t[0], t[1]], o.outline)), dar = (o: XY[]) => { const q = boxOf(o); return Math.min(q[2] - q[0], q[3] - q[1]) < 200; }, r = (alt && !dar(alt.outline) ? alt : buyuk).outline, q = boxOf(r); let c: XY = [(q[0] + q[2]) / 2, (q[1] + q[3]) / 2]; if (!inPoly(c, r)) c = [t[0], t[1]]; if (!inPoly(c, r)) c = r.reduce((a, p) => [a[0] + p[0] / r.length, a[1] + p[1] / r.length] as XY, [0, 0] as XY);
    const esya = this.app.model(0).kati.filter((k) => k.s !== 'duvar' && k.s !== 'cam' && k.z1 > 95 && k.z0 < this.K.gozY).map((k) => ({ p: k.p, b: boxGrow(boxOf(k.p), 25) })), bos = (p: XY) => !esya.some(({ p: l, b }) => p[0] > b[0] && p[0] < b[2] && p[1] > b[1] && p[1] < b[3] && (inPoly(p, l) || l.some((a, i) => closestOnSeg(p, a, l[(i + 1) % l.length]).d < 25))), at = (y: number, s: number): XY => [c[0] + Math.cos(y) * s, c[1] + Math.sin(y) * s], kac = (y: number) => { let s = 0, son = 0; while (s < 1500 && inPoly(at(y, s + 45), r)) { s += 15; if (bos(at(y, s))) son = s; } return son; }; let en = { p: -1, y: 0, s: 0 }; for (let i = 0; i < 24; i++) { const y = this.K.yaw + (i * Math.PI) / 12, s = kac(y), p = s + kac(y + Math.PI) - 60 * Math.min(i, 24 - i) / 12; if (p > en.p) en = { p, y, s }; } return G(en.y, c, en.s);
  }
  sigdir() { if (this.ayd) { this.aydSigdir(); return; } if (this.K.goz) { this.bak('izo'); return; } this.animate(this.sigar(this.K.yaw, this.K.pitch), 320); }
  yakinlas(k: number) { if (this.ayd) this.K.kagit(k, [this.K.w / 2, this.K.h / 2]); else this.K.yaklas(k, null); this.oynadi(); }
  private oynadi() { this.isle(); if (this.bakis === 'ust' && this.K.pitch < 1.5) { this.bakis = 'izo'; this.app.changed(); } this.hareket = true; this.dC = this.dL = true; this.ask(); clearTimeout(this.durT); this.durT = setTimeout(() => { this.hareket = false; this.dC = true; this.ask(); }, 150); }
  duvarBoy() { this.aydKapat(); this.app.setPrefs({ tamDuvar: !this.app.prefs.tamDuvar }); this.dM = true; this.haber(); }

  /* ================= mürekkep ================= */
  private kurTuval(c: CanvasRenderingContext2D, d: Duzlem, q: XY, kx = 0, ky = 0) { const y = this.K.yama(d, q); if (!y) return false; const D = this.D; c.setTransform(y[0] * D, y[1] * D, y[2] * D, y[3] * D, (y[4] - kx) * D, (y[5] - ky) * D); return true; }
  private murekkepSil() { if (!this.asili && !this.mDolu) return; this.asili = this.mDolu = false; this.mc.setTransform(1, 0, 0, 1, 0, 0); this.mc.clearRect(0, 0, this.m.width, this.m.height); } private mDolu = false;
  /** Bekleyen çizgileri yüzeyin resmine işler */
  private isle() { clearTimeout(this.bos); if (this.asili) { this.dM = this.dY = this.dC = true; this.kareHemen(); } if (this.app.mesgul && !this.app.kalemde) this.app.setMesgul(false); }
  private katman(m: Stroke['m'] | null) { const o = m && ortu(m) < 1 ? String(ortu(m)) : '', b = m && ucBilgi(m).carp ? (this.tema.koyu ? 'screen' : 'multiply') : ''; if (this.ust.style.opacity !== o) this.ust.style.opacity = o; if (this.ust.style.mixBlendMode !== b) this.ust.style.mixBlendMode = b; }
  private yeniCizgi(w: number, m: Stroke['m'], z: number) { const t = this.tema, col = this.app.prefs.col; return new CanliCizgi(w, m, ucBilgi(m).carp ? col : murekkep(col, t), t.bg, 1 / z, this.D, Math.floor(Math.random() * 100)); }
  private paintU() {
    this.dU = false; const g = this.drag; if (g?.t !== 'ciz' || g.duz) { this.u.style.visibility = 'hidden'; return; } const l = g.cz.uclar, c = this.uk, s = this.K.ekran(uzaya(g.d, [l[1].x, l[1].y])); if (!s) return; const X = Math.round(s[0] - UC / 2), Y = Math.round(s[1] - UC / 2);
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.u.width, this.u.height); if (this.kurTuval(c, g.d, [l[1].x, l[1].y], X, Y)) g.cz.uc(c, [...l, ...g.tahmin]); this.u.style.transform = `translate(${X}px,${Y}px)`; this.u.style.visibility = 'visible';
  }
  private bitirCizgi(g: Extract<Drag, { t: 'ciz' }>, cz = g.cz, yas = false) {
    const u = g.z > 3 ? 100 : 10, b = ucBilgi(g.m), dk = b.kuru || b.sulu ? { d: +cz.olcek.toPrecision(3), f: cz.f } : {}; let p = cz.pts; if (p.length === 1) p = [p[0], { ...p[0], x: p[0].x + 1 / u }]; p = thinStroke(p, Math.max(0.5 / u, 0.15 / g.z)); const id = this.yid(g.y);
    const son = cz.uclar[1]; if (this.kurTuval(this.mc, g.d, [son.x, son.y])) cz.uc(this.mc); if (yas) this.murekkepSil(); this.asili = true; this.app.addStroke({ k: 'stroke', L: this.app.cizKat, m: g.m, col: g.col, w: g.w, p: packStroke(p, u), ...(u === 10 ? {} : { u }), ...dk, ...(id ? { yz: id } : {}) } as any); if (ortu(g.m) < 1) this.isle();
  }

  /* ================= yakalama ================= */
  private adaylar(d: Duzlem, y: Tutulan): XY[] { if (this.noktalar && ayniDuzlem(this.noktalar.d, d) && this.noktalar.d.o.every((v, i) => v === d.o[i])) return this.noktalar.l; const l: XY[] = []; /* eşyanın köşesi yalnız o eşyaya çizerken yakalar */ for (const k of this.mod?.kenar ?? []) if (k.s === 'duvar' || k.s === 'kutle' || k.s === 'merdiven' || y.ref.startsWith(k.id)) for (const p of [k.a, k.b]) if (Math.abs(uzaklik(d, p)) < 0.6) l.push(duzleme(d, p)); const id = this.yid(y); for (const e of this.app.gorunen()) if ((e.yz ?? null) === id) { if (e.k === 'line' || e.k === 'area') l.push(...e.p); else if (e.k === 'dim') l.push(e.a, e.b); } this.noktalar = { d, l }; return l; }
  private yakala(p: XY, d: Duzlem, y: Tutulan, z: number, from?: XY, serbest = false): XY {
    this.snapAt = this.oturan = null; if (serbest) return p; if (this.ayd) return this.aydYakala(p, z, from); const P = this.app.prefs, dik = from && P.dik ? ortho(from, p, 180, 90) : null; if (P.snap) { let en = 10 / z, q: XY | null = null; for (const a of this.adaylar(d, y)) { const u = dist(a, p); if (u < en && !(from && dist(a, from) < 0.01)) { en = u; q = a; } } if (q) { const o = dik ?? (from && this.yone(from, p, d, 4, true)); if (from && o && o !== p) { const yat = Math.abs(o[1] - from[1]) < 1e-6, dus = Math.abs(o[0] - from[0]) < 1e-6; if ((yat && Math.abs(q[1] - from[1]) > 0.5) || (dus && Math.abs(q[0] - from[0]) > 0.5)) { this.snapAt = q; return yat ? [r1(q[0]), from[1]] : [from[0], r1(q[1])]; } } this.snapAt = q; this.oturan = null; return q; } }
    if (from) { const o = dik ?? this.yone(from, p, d, 4, P.snap); if (o !== p) { const L = dist(from, o); if (P.grid && L > 0) { const k = (Math.round(L / P.grid) * P.grid) / L; return [r1(from[0] + (o[0] - from[0]) * k), r1(from[1] + (o[1] - from[1]) * k)]; } return [r1(o[0]), r1(o[1])]; } } const g = snapGrid(p, P.grid); return [r1(g[0]), r1(g[1])];
  }

  /* ================= yardımcı katman ================= */
  private yol(c: CanvasRenderingContext2D, l: XYZ[], kapa = false) { c.beginPath(); let ilk = true; for (const p of kapa ? [...l, l[0]] : l) { const s = this.K.ekran(p); if (!s) { ilk = true; continue; } if (ilk) c.moveTo(...s); else c.lineTo(...s); ilk = false; } }
  private etiket(c: CanvasRenderingContext2D, s: XY, t: string) { c.font = "500 13px 'IBM Plex Mono', monospace"; const w = c.measureText(t).width + 16, x = Math.min(Math.max(6, s[0] + 16), this.K.w - w - 6), y = Math.max(8, s[1] - 38); c.fillStyle = '#1E2530'; c.beginPath(); c.roundRect(x, y, w, 26, 7); c.fill(); c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.fillText(t, x + 8, y + 13.5); }
  /** Seçili alanın ya da kütlenin çekme kolu */
  private kol(): { e: Cekilir; o: XYZ; n: XYZ; uc: XYZ; l: XY[]; /** çekilince dolu gövde olur */ kap: boolean } | null { const e = this.secili && !this.app.readonly ? this.app.hepsi.find((x) => x.id === this.secili) : undefined; if (!e || !cekilir(e) || this.nokA()) return null; const d = e.yz ? this.duzlem(e.yz) : ZEMIN; if (!d || d.ser || aydMi(this.app.yuzey(e.yz)?.ref ?? '')) return null; const kap = e.k === 'area' || (!e.h && kapaliMi(e)), t = kap ? poligonu(e) : null; if (t && t.length < 3) return null; const l = t ? [...t, t[0]] : tabani(e), p = t ? t.reduce((a, q) => [a[0] + q[0] / t.length, a[1] + q[1] / t.length] as XY, [0, 0] as XY) : ortasi(l), n = normal(d), o = uzaya(d, p), h = this.drag?.t === 'cek' ? this.drag.h : e.h ?? 0; return { e, o, n, uc: V.art(o, n, h), l, kap }; }
  /** Seçili çizim yüzeyinden dışarı çekilebilir mi: düz bir yüzeydeyse evet */
  get cekilirMi() { return !!this.kol(); }
  /** Çizgiyi kat boyu perdeye çevirir; duvara çizilmişse bir metre dışarı çeker */
  perdeYap(e: Cekilir) { const d = e.yz ? this.duzlem(e.yz) : ZEMIN; if (d) this.boyVer(e, Math.abs(normal(d)[2]) > 0.7 ? this.app.katH : 100, true); }
  /** Kapalı çizgiyi dolu gövdeye çevirir */
  kutleYap(e: Cekilir) { const d = e.yz ? this.duzlem(e.yz) : ZEMIN; if (d) this.boyVer(e, !e.yz ? this.app.katH : 40); }
  /** Çekilince kütle mi olur, perde mi */
  kapali(e: Cekilir) { return kapaliMi(e); }
  private kalinB: { e: Cekilir; m: Model; k: number | null } | null = null;
  /** Biçimin altındaki gövdenin kalınlığı: bu kadar oyulunca boydan açılır */
  kalinligi(e: Cekilir): number | null {
    const m = this.mod, b = this.kalinB; if (!m || !kapaliMi(e)) return null; if (b && b.e === e && b.m === m) return b.k; const o = m.oyuk?.find((q) => q.id === 'e:' + e.id), d = e.yz ? this.duzlem(e.yz) : ZEMIN, k = o ? o.kalin : d && !d.ser ? zemini(m.yuz, d, ucgenle(poligonu(e)))?.kalin ?? null : null; this.kalinB = { e, m, k }; return k;
  }
  /** Oyuk gövdeyi delip geçiyor mu */
  boydan(e: Cekilir) { const k = e.h && e.h < 0 ? this.kalinligi(e) : null; return !!k && -e.h! >= k - 0.5; }
  boslukAc(e: Cekilir) { const k = this.kalinligi(e); if (k) this.boyVer(e, -r1(k)); }
  private paintL() {
    const c = this.lc, D = this.D, g = this.drag, K = this.K, kol = this.anim || this.ayd ? null : this.kol(), z = this.app.prefs.tool === 'silgi' && !this.app.prefs.silNesne && this.hoverS; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.l.width, this.l.height); const kes = this.anim || this.ayd ? [] : this.kesitKollari(), yon = this.anim || this.ayd ? null : this.yonKollari(), dolu = !!(kol || z || kes.length || yon || this.kilitCerceve() || (!this.anim && !this.ayd && (this.hatVar() || !!this.nokA() || !!this.cok)) || !!this.oturan || (g && g.t !== 'dondur' && g.t !== 'kaydir') || this.snapAt); this.l.style.visibility = dolu ? '' : 'hidden'; if (!dolu) return; c.setTransform(D, 0, 0, D, 0, 0); c.lineCap = c.lineJoin = 'round';
    const d = g && 'd' in g ? g.d : null; if (g?.t === 'ciz' && g.duz) { c.strokeStyle = murekkep(g.col, this.tema); c.lineWidth = g.w * g.z; this.yol(c, uzayYolu(g.d, g.duz)); c.stroke(); }
    if (g?.t === 'sekil' && d) { const b = g.k === 'dikdortgen', l: XY[] = b ? [g.a, [g.b[0], g.a[1]], g.b, [g.a[0], g.b[1]]] : [g.a, g.b], S = K.ekran(uzaya(d, g.b)); c.strokeStyle = g.k === 'kur' || g.k === 'olcu' ? MAVI : murekkep(this.app.prefs.col, this.tema); c.lineWidth = g.k === 'cizgi' ? Math.max(1, this.app.prefs.w.cizgi) : 1.8; if (g.k === 'kur') c.setLineDash([7, 5]); this.yol(c, uzayYolu(d, l, b)); if (b) { c.save(); c.globalAlpha = 0.13; c.fillStyle = c.strokeStyle as string; c.fill(); c.restore(); } c.stroke(); c.setLineDash([]); const dv = Math.abs(d.v[2]) > 0.9; if (S && g.moved && !this.ayd) this.etiket(c, S, b ? `${Math.round(Math.abs(g.b[0] - g.a[0]))} × ${Math.round(Math.abs(g.b[1] - g.a[1]))}` : `${mt(dist(g.a, g.b))}${dv ? ` · kot ${Math.round(g.b[1])}` : ''}`); }
    if (this.oturan) { if (!g && !this.oturan.t) this.oturan.t = performance.now(); this.paintOturan(c); } this.paintKesit(c, kes); if (yon) this.paintYon(c, yon); if (!this.anim && !this.ayd) { this.paintHat(c); this.paintNok(c); if (this.cok) this.paintCok(c); }
    if (kol) {
      const h = g?.t === 'cek' ? g.h : null, d0 = kol.e.yz ? this.app.duzlem(kol.e.yz)! : ZEMIN, alt = kol.l.map((p) => uzaya(d0, p)); c.strokeStyle = MAVI; c.lineWidth = 1.8; if (h !== null) { const ust = alt.map((p) => V.art(p, kol.n, h)); c.fillStyle = 'rgba(37,99,235,.1)'; if (kol.kap) { this.yol(c, alt); c.stroke(); this.yol(c, ust); c.fill(); c.stroke(); alt.forEach((p, i) => { this.yol(c, [p, ust[i]]); c.stroke(); }); } else { for (let i = 1; i < alt.length; i++) { this.yol(c, [alt[i - 1], alt[i], ust[i], ust[i - 1]], true); c.fill(); } this.yol(c, alt); c.stroke(); this.yol(c, ust); c.stroke(); for (const i of [0, alt.length - 1]) { this.yol(c, [alt[i], ust[i]]); c.stroke(); } } } else { this.yol(c, alt.map((p) => V.art(p, kol.n, kol.e.h ?? 0))); if (!kol.kap && !kol.e.h) { c.save(); c.globalAlpha = 0.32; c.lineWidth = Math.max(2, (kol.e.k === 'area' ? 1 : kol.e.w) * K.olcek(kol.o)) + 5; c.stroke(); c.restore(); } else c.stroke(); }
      const u = K.ekran(kol.uc), v = this.kolUcu(kol); if (u && v) { c.beginPath(); c.moveTo(...u); c.lineTo(...v); c.stroke(); c.fillStyle = MAVI; c.beginPath(); c.arc(...v, 8, 0, 7); c.fill(); const a = Math.atan2(v[1] - u[1], v[0] - u[0]); c.strokeStyle = '#fff'; c.beginPath(); for (const q of [-1, 1]) { c.moveTo(v[0] + 3.5 * Math.cos(a), v[1] + 3.5 * Math.sin(a)); c.lineTo(v[0] + 3.5 * Math.cos(a + (q * 2.3)), v[1] + 3.5 * Math.sin(a + (q * 2.3))); } c.stroke(); if (h !== null) this.etiket(c, v, h >= 0 || !kol.kap ? `${Math.round(h)} cm` : g?.t === 'cek' && g.kalin && -h >= g.kalin - 0.5 ? 'Boşluk' : `Niş ${Math.round(-h)} cm`); }
    }
    if (this.snapAt && d) { const s = K.ekran(uzaya(d, this.snapAt)); if (s) { c.strokeStyle = MAVI; c.lineWidth = 2; c.strokeRect(s[0] - 5, s[1] - 5, 10, 10); } }
    if (z) { c.strokeStyle = this.tema.soft; c.lineWidth = 1.2; c.beginPath(); c.arc(...z, this.app.prefs.w.silgi / 2, 0, 7); c.stroke(); } if (g?.t === 'sil' && this.app.prefs.silNesne) { c.strokeStyle = UYARI; c.lineWidth = 1.4; c.beginPath(); c.arc(...g.last, 9, 0, 7); c.stroke(); }
  }
  /** Kolun ekrandaki ucu: yüzeyden dışarı 34 piksel; yön göze bakıyorsa yukarı */
  private kolUcu(k: { uc: XYZ; n: XYZ }): XY | null { const a = this.K.ekran(k.uc), b = this.K.ekran(V.art(k.uc, k.n, 20)); if (!a) return null; const L = b ? dist(a, b) : 0, u: XY = b && L > 2 ? [(b[0] - a[0]) / L, (b[1] - a[1]) / L] : [0, -1]; return [a[0] + u[0] * 34, a[1] + u[1] * 34]; }

  /* ================= kesit ================= */
  /** sürüklenen kesit; bırakınca yazılır */ private gecici: Kesit | null = null; private kesM: { m: Model; ek: string; s: Model } | null = null; private ciftD: { s: XY; t: number } | null = null;
  /** Modeli şu an kesenler. Göz hizasında yatay kesit uygulanmaz: odanın duvarı tam boy durur. */
  private kesikler(): Kesit[] { const g = this.gecici, q = this.gec; return (q ? this.app.kesitler.filter((k) => !k.gor && q.kesit?.includes(k.id)) : this.app.acikKesitler).map((k) => (g?.id === k.id ? g : k)).filter((k) => !this.K.goz || Math.abs(k.n[2]) < 0.7); }
  private kesitAcik = (id: string) => this.kesikler().some((k) => k.id === id);
  /** Kapalı kesitin kâğıdı saklanır; kesiti silinenin çizimi yerinde kalır */
  private kesitSakli(ref: string) { const id = kesitId(ref); return !!id && !this.kesitAcik(id) && this.app.kesitler.some((k) => k.id === id); }
  private kesikModel(): Model { const m = this.app.model(this.kes), l = this.kesikler(), dl = this.gec ? !!this.gec.dilim : this.app.prefs.dilim; if (!l.length) return m; const ek = JSON.stringify([dl, l]); if (this.kesM?.m !== m || this.kesM.ek !== ek) this.kesM = { m, ek, s: kesModel(m, l, dl) }; return this.kesM.s; }
  private kesitOl() { this.aydKapat(); this.dM = this.dY = true; const id = this.kilit && kesitId(this.kilit.ref); if (id && !this.kesitAcik(id)) this.kilit = this.son = null; this.haber(); }
  /** Seçili kesit: kalem onun düzlemine çizer */ get kesitSecili(): Kesit | undefined { const id = this.kilit && kesitId(this.kilit.ref); return id ? this.app.kesitler.find((k) => k.id === id) : undefined; }
  private kesitTutulan = (k: Kesit): Tutulan => ({ ref: kesitRef(k), ad: k.ad, tab: kesitDuzlemi(k), d: 0 });
  kesitTut(id: string) { const k = this.app.kesitler.find((q) => q.id === id); if (!k) return; if (this.kilit && kesitId(this.kilit.ref) === id) { this.tut(null); return; } const d = kesitDuzlemi(k), b = this.kutu(); this.tut(this.kesitTutulan(k), uzaya(d, duzleme(d, [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2, Math.min(150, this.app.katH / 2)]))); }
  kesitGoster(id: string, v?: boolean) { this.app.kesitAc(id, v); this.kesitOl(); }
  /** Yöne dik yeni kesit: yapının ortasından, bize bakan yanı kaldırır */
  kesitEkle(e: Eksen): string {
    const n0 = eksenYonu(e, anaYon(this.app.model(0))), n = V.ic(n0, this.K.e) < 0 ? cevrik({ n: n0 }).n : n0, b = this.kutu(), G = this.app.prefs.grid || 1, c = e === 'z' ? 120 : Math.round(V.ic([(b[0] + b[2]) / 2, (b[1] + b[3]) / 2, 0], n0) / G) * G; if (e === 'z') return this.kesitKoy({ o: [0, 0, c], n: [0, 0, 1] }); return this.kesitKoy({ o: V.art([0, 0, 0], n0, bosYer(this.app.model(0), n0, c, G)), n });
  }
  private kesitKoy(k: Pick<Kesit, 'o' | 'n'>) { const id = this.app.kesitYaz({ ...k, ad: kesitHarfi(this.app.kesitler) }); if (!id) return ''; this.app.kesitAc(id, true); this.kesitOl(); return id; }
  /** Tutulan yüzeyden keser */
  buradanKes() { const y = this.kilit; if (!y) return; const d = yerel(this.duz(y), this.kon), n = V.bir(normal(d)); this.kilit = this.son = null; this.kesitKoy({ o: d.o, n: n.map((v) => Math.round(v * 1e5) / 1e5) as XYZ }); }
  /** Pasta dilimi: birbirine dik iki kesit bize bakan köşeyi açar */
  pasta() {
    const { app } = this, m = app.model(0), a = anaYon(m), say = (['x', 'y'] as Eksen[]).map((e) => { const n = eksenYonu(e, a), l = app.kesitler.filter((k) => !k.bim && !k.gor && Math.abs(V.ic(k.n, n)) > 0.999); return l.find((k) => app.kesitAcikMi(k.id)) ?? l.find((k) => !['boy', 'en'].includes(k.id)) ?? null; }), e = this.K.e;
    for (const k of app.acikKesitler) app.kesitAc(k.id, false); say.forEach((k, i) => { if (!k) { this.kesitEkle(i ? 'y' : 'x'); return; } if (V.ic(k.n, e) < 0) app.kesitYaz(cevrik(k)); app.kesitAc(k.id, true); }); app.setPrefs({ dilim: true }); this.kesitOl();
  }
  dilimVer(v: boolean) { this.app.setPrefs({ dilim: v }); this.kesitOl(); }
  kesitCevir(id: string) { const k = this.app.kesitler.find((q) => q.id === id); if (!k || k.bim) return; const tutulu = !!this.kilit && kesitId(this.kilit.ref) === id, y = cevrik(k); if (!this.app.kesitYaz(y)) return; if (tutulu) this.tut(this.kesitTutulan(y), this.mer); this.kesitOl(); }
  kesitKaydir(id: string, d: number) { const k = this.app.kesitler.find((q) => q.id === id); if (!k || k.bim) return; if (!this.app.kesitYaz({ ...k, o: V.art(k.o, k.n, d) })) return; this.mer = V.art(this.mer, k.n, d); this.dM = this.dY = true; this.haber(); }
  kesitSil(id: string) { if (this.kilit && kesitId(this.kilit.ref) === id) this.kilit = this.son = null; this.app.kesitSil(id); this.kesitOl(); }
  /** Kesiti ya da cepheyi kâğıt gibi karşıya alır */
  kesitKarsi(id: string) { const k = this.app.kesitler.find((q) => q.id === id); if (k) this.sayfaAc(this.kesitTutulan(k)); }
  cepheAc(c: Cephe) { this.sayfaAc({ ref: c.ref, ad: c.ad, tab: c.d, d: 0 }); }
  private sayfaAc(y: Tutulan) { if (this.app.kagit || this.anim) return; this.kilit = this.son = y; this.kur = false; this.secili = null; this.karsidan(); }
  /** Kesitin yapıyı saran çerçevesi ve tutma harfi */
  private cerceve(d: Duzlem, pay: number): { k: XYZ[]; b: Box } { const b = this.kutu(), h = this.app.katH, q = boxOf([b[0], b[2]].flatMap((x) => [b[1], b[3]].flatMap((y) => [0, h].map((z) => duzleme(d, [x, y, z]))))), g = boxGrow(q, pay); return { b: g, k: ([[g[0], g[1]], [g[2], g[1]], [g[2], g[3]], [g[0], g[3]]] as XY[]).map((p) => uzaya(d, p)) }; }
  private kesitKollari(): { k: Kesit; d: Duzlem; c: XYZ[]; p: XYZ; s: XY; renk: string; sec: boolean }[] {
    if (this.app.kagit) return []; const sec = this.kilit && kesitId(this.kilit.ref), a = anaYon(this.app.model(0)); return this.kesikler().flatMap((k) => { const d = kesitDuzlemi(k), dik = Math.abs(k.n[2]) < 0.7, { k: c, b } = this.cerceve(d, 30), kose = dik ? [uzaya(d, [b[0], b[3]]), uzaya(d, [b[2], b[3]])] : c, g = this.K.goz3, p = dik ? kose.reduce((x, y) => (V.boy(V.cik(y, g)) < V.boy(V.cik(x, g)) ? y : x)) : kose.reduce((x, y) => ((this.K.ekran(y)?.[0] ?? -1e9) > (this.K.ekran(x)?.[0] ?? -1e9) ? y : x)), s = this.K.ekran(p); return s ? [{ k, d, c, p, s, sec: k.id === sec, renk: this.yonRengi(k.n, a) }] : []; });
  }
  private yonRengi(n: XYZ, a: number) { for (const e of ['x', 'y', 'z'] as Eksen[]) if (Math.abs(V.ic(n, eksenYonu(e, a))) > 0.999) return EKSEN_RENK[e]; return '#7C3AED'; }
  private paintKesit(c: CanvasRenderingContext2D, l: ReturnType<UcEditor['kesitKollari']>) {
    for (const { k, c: q, p, s, renk, sec } of l) {
      const cek = this.drag?.t === 'kesit' && this.drag.k.id === k.id; c.save(); c.strokeStyle = c.fillStyle = renk; c.lineWidth = sec || cek ? 1.8 : 1.1; c.globalAlpha = sec || cek ? 1 : 0.5; c.setLineDash([10, 4, 2, 4]); this.yol(c, q, true); if (sec || cek) { c.save(); c.globalAlpha = 0.05; c.fill(); c.restore(); } c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
      // Bakılan yan ince okla, tutma yeri harfle
      const z = 30 / this.K.olcek(p), u = this.K.ekran(V.art(p, k.n, -z)), v = u && dist(u, s) > 4 ? ([(u[0] - s[0]) / dist(u, s), (u[1] - s[1]) / dist(u, s)] as XY) : null; if (v) { c.beginPath(); c.moveTo(s[0] + v[0] * 25, s[1] + v[1] * 25); c.lineTo(s[0] + v[0] * 15 - v[1] * 9, s[1] + v[1] * 15 + v[0] * 9); c.lineTo(s[0] + v[0] * 15 + v[1] * 9, s[1] + v[1] * 15 - v[0] * 9); c.fill(); }
      c.beginPath(); c.arc(...s, 15, 0, 7); c.fillStyle = sec || cek ? renk : this.tema.bg; c.fill(); c.lineWidth = 2; c.stroke(); c.fillStyle = sec || cek ? '#fff' : renk; const ad = kisaAd(k); c.font = `600 ${ad.length > 2 ? 10 : 13}px 'IBM Plex Sans', sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ad, s[0], s[1] + 0.5); c.restore(); if (cek) this.etiket(c, s, `${ad} · ${kesitOlcu(k)}`);
    }
    const f = this.kilitCerceve(); if (f) { c.save(); c.strokeStyle = f.renk; c.lineWidth = 1.4; c.globalAlpha = 0.75; c.setLineDash([3, 5]); this.yol(c, f.k, true); c.stroke(); c.restore(); }
  }
  /** Havada duran kilitli düzlemin yapı üstündeki izi */
  private kilitCerceve() { const y = this.kilit; if (!y || !y.ref.startsWith('s:') || this.anim) return null; const d = otele(y.tab, y.d); return { k: this.cerceve(d, 0).k, renk: this.yonRengi(normal(d), anaYon(this.app.model(0))) }; }

  /* ================= X-Y-Z okları ================= */
  /** Okların çıktığı yer */ private mer: XYZ = [0, 0, 0]; private orta(): XYZ { const b = this.kutu(); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2, 0]; }
  yonVer(v: boolean) { this.aydKapat(); this.app.setPrefs({ yon: v }); if (v && !this.kilit) this.mer = this.son ? uzaya(this.duz(this.son), this.kon) : this.orta(); this.haber(); }
  private yonu = (e: Eksen) => eksenYonu(e, anaYon(this.app.model(0)));
  /** Kilitli yüzey bu yöne dik mi */
  yonKilitli(): Eksen | null { const y = this.kilit; if (!y) return null; const n = normal(y.tab); return (['x', 'y', 'z'] as Eksen[]).find((e) => Math.abs(V.ic(n, this.yonu(e))) > 0.9995) ?? null; }
  /** Çizim yüzeyi bu yöne dik, okların çıktığı yerden geçer. Aynı yöne yeniden dokununca bırakılır. */
  yonTut(e: Eksen, mer?: XYZ) {
    if (this.ayd) return; const k = this.kilit; if (k && !mer && this.yonKilitli() === e) { this.tut(null); return; } if (!k && !mer && !this.app.prefs.yon) { const h = this.hover; mer = h ? uzaya(this.duz(h.y), h.p) : this.son ? uzaya(this.duz(this.son), this.kon) : undefined; mer ??= this.orta(); }
    const M = mer ?? this.mer; this.tut(this.yonYuzeyi(e, M), M); this.kon = duzleme(this.duz(this.kilit!), M);
  }
  private yonYuzeyi(e: Eksen, M: XYZ): Tutulan { const n0 = this.yonu(e), n = (e === 'z' ? this.K.e[2] < -0.02 : V.ic(n0, this.K.e) < 0) ? cevrik({ n: n0 }).n : n0, x = this.yonu('x'), k = [0, 0, 0, ...n].map((v) => Math.round(v * 1e5) / 1e5 || 0), d = r1(V.ic(M, n)); return e === 'z' && Math.abs(d) < 0.1 && n[2] > 0 ? this.zemin() : { ref: 's:' + k.join(','), ad: e.toLocaleUpperCase('tr') + ' yönüne dik', tab: duzlemKur(n, [0, 0, 0], [x[0], x[1]]), d }; }
  private yonKollari(): { e: Eksen; s: XY; acik: boolean }[] | null {
    if (!this.app.prefs.yon || this.app.kagit || this.app.readonly || this.nokA()) return null; const o = this.K.ekran(this.mer), t = this.yonKilitli(); if (!o) return null; const z = 66 / this.K.olcek(this.mer); return (['x', 'y', 'z'] as Eksen[]).map((e) => { const u = this.K.ekran(V.art(this.mer, this.yonu(e), z)) ?? o, L = dist(o, u); /* göze doğru kısalan ok da tutulabilir kalır */ return { e, acik: e === t, s: L < 24 ? [o[0] + (L > 1 ? (u[0] - o[0]) / L : 0) * 24, o[1] + (L > 1 ? (u[1] - o[1]) / L : 1) * 24] as XY : u }; });
  }
  private paintYon(c: CanvasRenderingContext2D, l: NonNullable<ReturnType<UcEditor['yonKollari']>>) {
    const o = this.K.ekran(this.mer)!, cek = this.drag?.t === 'yon' ? this.drag : null; c.save(); if (this.drag?.t === 'ciz' || this.drag?.t === 'sekil') c.globalAlpha = 0.15;
    for (const { e, s, acik } of l) { const r = EKSEN_RENK[e]; c.strokeStyle = r; c.lineWidth = acik ? 3 : 2; c.beginPath(); c.moveTo(...o); c.lineTo(...s); c.stroke(); c.beginPath(); c.arc(...s, acik ? 13 : 11, 0, 7); c.fillStyle = acik ? r : this.tema.bg; c.fill(); c.lineWidth = 2; c.stroke(); c.fillStyle = acik ? '#fff' : r; c.font = "700 12px 'IBM Plex Sans', sans-serif"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(e.toLocaleUpperCase('tr'), s[0], s[1] + 0.5); }
    c.beginPath(); c.arc(...o, 3.5, 0, 7); c.fillStyle = this.tema.ink; c.fill(); c.restore(); if (cek?.moved && this.kilit) { const q = l.find((x) => x.e === cek.e)!; this.etiket(c, q.s, `${cek.e.toLocaleUpperCase('tr')} ${Math.round(V.ic(this.mer, this.yonu(cek.e)))} cm`); }
  }
  /** Kesit harfi ya da yön oku tutuldu mu */
  private tutKol(s: XY, id: number, finger: boolean): boolean {
    if (this.ayd) return false; const r = finger ? 26 : 19, y = this.yonKollari()?.map((q) => ({ q, u: dist(q.s, s) })).filter((q) => q.u < r).sort((a, b) => a.u - b.u)[0]; if (y) { const n = this.yonu(y.q.e), ks = this.yonKilitli() === y.q.e ? this.kesitSecili : undefined; /* seçili kesitin kendi oku kesiti yürütür */ this.drag = ks ? { t: 'kesit', id, k: ks, p: this.mer, mer: this.mer, s0: this.eksende(s, this.mer, ks.n), from: s, moved: false } : { t: 'yon', id, e: y.q.e, y: this.kilit, mer: this.mer, ilk: [this.kilit, this.son], s0: this.eksende(s, this.mer, n), from: s, moved: false }; this.dL = true; this.ask(); return true; }
    const k = this.kesitKollari().map((q) => ({ q, u: dist(q.s, s) })).filter((q) => q.u < r).sort((a, b) => a.u - b.u)[0]; if (!k) return false; this.drag = { t: 'kesit', id, k: k.q.k, p: k.q.p, mer: k.q.sec ? this.mer : null, s0: this.eksende(s, k.q.p, k.q.k.n), from: s, moved: false }; this.dL = true; this.ask(); return true;
  }
  private kolCek(g: Extract<Drag, { t: 'kesit' | 'yon' }>, s: XY) {
    if (!g.moved) { if (dist(s, g.from) < 5) return; if (g.t === 'kesit' && g.k.bim) { this.drag = null; this.app.toast('Bu kesit MYND BIM’de tanımlı; yeri orada değişir.', undefined, { ad: 'Kopyasını al', f: () => { this.kesitKoy({ o: g.k.o, n: g.k.n }); } }); return; } if (g.t === 'kesit' && this.app.kesitKilitli()) { this.drag = null; return; } g.moved = true; if (g.t === 'yon' && this.yonKilitli() !== g.e) { this.kilit = this.yonYuzeyi(g.e, g.mer); g.y = this.kilit; } } const G = this.app.prefs.grid || 1;
    if (g.t === 'kesit') { const c0 = V.ic(g.k.o, g.k.n), c = Math.round((c0 + this.eksende(s, g.p, g.k.n) - g.s0) / G) * G; this.gecici = { ...g.k, o: V.art(g.k.o, g.k.n, c - c0) }; if (g.mer) this.mer = V.art(g.mer, g.k.n, c - c0); this.dM = this.dY = true; }
    else { const n = this.yonu(g.e), c0 = V.ic(g.mer, n), h = Math.round((c0 + this.eksende(s, g.mer, n) - g.s0) / G) * G - c0, y = g.y ?? this.kilit; this.mer = V.art(g.mer, n, h); if (y) this.kilit = this.son = { ...y, d: r1(y.d + h * Math.sign(V.ic(normal(y.tab), n))) }; this.noktalar = null; this.dC = true; }
    this.dL = true; this.ask();
  }
  /** Yarıda kalan sürükleme: kesit, kilit ve oklar eski yerine döner */
  private kolBirak(g: Drag) { if (g.t === 'nokta') this.noktalar = null; if (g.t === 'kesit') { this.gecici = null; if (g.mer) this.mer = g.mer; this.dM = true; } if (g.t === 'yon') { [this.kilit, this.son] = g.ilk; this.mer = g.mer; this.noktalar = null; this.haber(); } }

  /* ================= göz hizası ================= */
  private basili = new Set<string>(); private kos = false; private yurR = 0; /** ayakta durulan döşemenin kotu: bütün yapıda üst katlara da girilir */ private taban = 0;
  private gozDurus(yaw: number, p: XY): Durus { const f = 0.03; return { t: [p[0] - 200 * Math.cos(yaw) * Math.cos(f), p[1] - 200 * Math.sin(yaw) * Math.cos(f), this.K.gozY - 200 * Math.sin(f)], yaw, pitch: f, r: 200, fov: this.app.prefs.icAci * this.rad }; }
  private girdi(d: Durus) { this.bakis = 'goz'; this.animate(d, 620, { son: () => { this.K.goz = true; this.K.yere(); this.dM = true; } }); }
  /** Planda gösterilen yere girer, baktığı yöne bakmayı sürdürür */
  gir(p: XY, z = 0) { this.isle(); const y = this.K.yaw; this.taban = z; this.K.goz = false; this.K.gozY = z + this.app.prefs.goz; this.dM = true; this.girdi(this.gozDurus(y, p)); this.haber(); }
  /** Tutulan zeminden içeri */
  icineGir() { const p = this.kilit && uzaya(this.duz(this.kilit), this.kon); this.tut(null); if (p) this.gir([p[0], p[1]], this.kot(p[2])); }
  /** Üstünde durulabilen yüzey: zemin, bütün yapıda her katın döşemesi */
  basilir(y: Tutulan) { return !y.d && (y.ref === 'zemin' || (binaMi(this.app.base) && y.ref.startsWith('b:') && normal(y.tab)[2] > 0.99)); }
  private kot = (z: number) => (binaMi(this.app.base) ? Math.round(z) : 0);
  /** Çift dokunuş: zeminde içeri girer, yüzeyin karşısına geçer */
  private ciftDokun(s: XY): boolean { if (this.ayd) { this.aydSigdir(); return true; } const y = this.altinda(s, false); if (!y) return false; if (this.basilir(y.y)) { const w = uzaya(y.d, y.p), z = this.kot(w[2]); if (this.K.goz && z === this.taban) return false; const b = boxGrow(this.kutu(), 300); if (!boxHit(b, [w[0], w[1], w[0], w[1]])) return false; this.kilit = null; this.gir([w[0], w[1]], z); return true; } this.kon = y.p; this.tut(y.y); this.karsidan(); return true; }
  /** W-A-S-D ve oklar: göz hizasında yürür. true: tuş burada kullanıldı */
  yuruTus(e: KeyboardEvent): boolean {
    if (!this.onde || !this.K.goz || this.anim || this.ayd) return false; const k = e.code; if (k === 'PageUp' || k === 'PageDown') { this.gozVer(this.K.gozY - this.taban + (k === 'PageUp' ? 10 : -10)); return true; } if (!/^(Key[WASD]|Arrow(Up|Down|Left|Right))$/.test(k)) return false; this.kos = e.shiftKey; if (this.basili.has(k)) return true; this.basili.add(k); if (!this.yurR) { this.isle(); let t0 = performance.now(); const f = (t: number) => { this.yurR = 0; const B = this.basili, v = (a: string, b: string) => +(B.has(a) || B.has(b)); if (!B.size || !this.K.goz || !this.onde || this.anim) { this.basili.clear(); return; } const dt = Math.min(0.06, Math.max(0, t - t0) / 1000); t0 = t; const i = v('KeyW', 'ArrowUp') - v('KeyS', 'ArrowDown'), y = v('KeyD', '') - v('KeyA', ''), don = v('ArrowLeft', '') - v('ArrowRight', ''), L = Math.hypot(i, y) || 1, h = (this.kos ? 480 : 210) * dt; if (this.drag?.t !== 'ciz') { if (don) this.K.dondur((-don * 1.5 * dt) / (0.0052 * -0.6), 0, null); this.K.yuru((i / L) * h, (y / L) * h); this.K.yere(); this.oynadi(); } this.yurR = requestAnimationFrame(f); }; this.yurR = requestAnimationFrame(f); } return true;
  }
  gozVer(cm: number) { this.aydKapat(); const y = Math.min(1200, Math.max(20, Math.round(cm))); this.K.gozY = this.taban + y; if (this.K.goz) this.K.yere(); this.app.setPrefs({ goz: y }); this.oynadi(); }
  /** Görüş açısı, derece */
  get aci() { return this.K.goz || this.bakis === 'goz' ? this.app.prefs.icAci : this.app.prefs.aci; }
  aciVer(a: number) { this.aydKapat(); const f = a * this.rad; if (this.K.goz) this.app.setPrefs({ icAci: a }); else { this.app.setPrefs({ aci: a }); this.K.dis = f; } this.K.aciVer(f); this.oynadi(); }

  /* ---- güneş ve gölge ---- */
  /** kadran çevrilirken kuzey */ private kuzeyG: number | null = null; private gunesEk = '-'; private gunesTam: Model | null = null;
  get kuzey() { return this.kuzeyG ?? this.app.kuzey; }
  kuzeyVer(k: number, bitti = true) { if (bitti) { this.kuzeyG = null; if (acisi(k) !== this.app.kuzey) this.app.yerYaz({ kuzey: k }); } else this.kuzeyG = acisi(k); this.haber(); }
  gunesAc(v: boolean) { this.app.setPrefs({ gunes: v }); this.haber(); }
  gunesAyar(o: { gun?: number; saat?: number; gunesTam?: boolean }) { this.app.setPrefs({ gunes: true, ...o }); this.haber(); }
  /** Güneşin o gün görünen saatleri ve seçili saatteki yeri; o gün doğmuyorsa null */
  get gunesHal() { const P = this.app.prefs, [gun, dk] = this.gec ? this.gec.gun ?? [P.gun, P.saat] : [P.gun, P.saat], b = gunBoyu(this.app.yer, gun); if (!b) return null; const dog = Math.ceil((b.dog + 12) / 5) * 5, bat = Math.floor((b.bat - 12) / 5) * 5, saat = Math.min(bat, Math.max(dog, dk)); return { ...gunes(this.app.yer, this.kuzey, gun, saat), gun, saat, dog, bat, boy: b }; }
  /** Kesik ya da çatısı görünmeyen yapıda gölge eksik kalır */
  get gunesEksik() { return !binaMi(this.app.base) || this.app.acikKesitler.length > 0; }
  private ic = 0; private icT = 0; private icK: { m: Model | null; p: XYZ; v: boolean } | null = null;
  /** Göz bir çatının altındaysa tarama seyrelir: her duvar gölgededir, okunacak olan güneşin girdiği yerdir */
  private icerdeKoy() {
    const K = this.K, m = this.mod; let v = false; if (this.app.prefs.gunes && K.goz && m) { const p = K.goz3, k = this.icK; if (k && k.m === m && V.boy(V.cik(k.p, p)) < 25) v = k.v; else { v = !!isabet(m, p, [0, 0, 1]); this.icK = { m, p, v }; } }
    const h = +v; if (this.ic === h) { this.icT = 0; return; } const t = performance.now(), dt = this.icT ? t - this.icT : 16; this.icT = t; this.ic = this.gec || this.resimde || Math.abs(h - this.ic) < 0.04 ? h : this.ic + (h - this.ic) * (1 - Math.exp(-dt / 60)); this.s.icerde = this.ic; this.dC = true; if (this.ic !== h) this.ask();
  }
  private gunesKoy() {
    this.icerdeKoy(); const P = this.app.prefs, h = (this.gec ? !!this.gec.gun : P.gunes) ? this.gunesHal : null, tam = h && P.gunesTam && this.gunesEksik ? this.app.model(0) : null, ek = h ? [...h.s.map((v) => v.toFixed(4)), this.kuzey].join() : ''; if (ek === this.gunesEk && tam === this.gunesTam) return;
    this.gunesEk = ek; this.gunesTam = tam; this.s.gunesVer(h && { s: h.s, kuzey: this.kuzey, tam }); this.dC = true;
  }

  /* ---- kayıtlı bakışlar ---- */
  private suAn(): Kam { const d = this.K.durus; return { t: d.t.map((v) => Math.round(v * 10) / 10) as XYZ, yaw: +d.yaw.toFixed(4), pitch: +d.pitch.toFixed(4), r: r1(d.r), fov: +(this.K.fov / this.rad).toFixed(1), ...(this.K.goz ? { goz: 1 as const } : {}), kesit: this.app.acikKesitler.map((k) => k.id), dilim: this.app.prefs.dilim ? 1 : 0, tam: this.app.prefs.tamDuvar ? 1 : 0, en: +(this.K.w / this.K.h).toFixed(3), ...(this.app.prefs.gunes && this.gunesHal ? { gun: [this.app.prefs.gun, this.gunesHal.saat] as [number, number] } : {}) }; }
  bakisKaydet(): string { const l = this.app.bakislar, no = Math.max(0, ...l.map((b) => +(/^Bakış (\d+)$/.exec(b.ad)?.[1] ?? 0))) + 1; return this.app.bakisYaz({ ad: 'Bakış ' + no, at: Date.now(), ...this.suAn() }); }
  /** Bakışa gider; üstünde aydınger çizimi varsa kâğıt da serilir */
  bakisGit(b0: BakisRec, ayd = this.app.aydCizili(b0.id)) {
    if (this.ayd?.bakis === b0.id) { this.aydSigdir(); return; } const b = { ...b0, ...(this.app.yuzey(this.app.aydId(b0.id))?.kam ?? {}) };
    const { app, K } = this; this.isle(); for (const k of app.kesitler) if (app.kesitAcikMi(k.id) !== !!b.kesit?.includes(k.id)) app.kesitAc(k.id, !!b.kesit?.includes(k.id)); app.setPrefs({ gunes: !!b.gun, ...(b.gun ? { gun: b.gun[0], saat: b.gun[1] } : {}), dilim: !!b.dilim, tamDuvar: !!b.tam, ...(b.goz ? { icAci: b.fov } : { aci: b.fov }) }); K.goz = false; if (!b.goz) K.dis = b.fov * this.rad; this.bakis = b.goz ? 'goz' : 'izo'; this.kesitOl(); const d: Durus = { t: b.t, yaw: b.yaw, pitch: b.pitch, r: b.r, fov: b.fov * this.rad };
    this.animate(d, 620, { kesin: ayd, son: () => { if (b.goz) { K.goz = true; K.gozY = K.goz3[2]; const m = binaMi(app.base) ? app.model(0) : null, h = m && isabet(m, K.goz3, [0, 0, -1]); this.taban = h ? this.kot(K.gozY - h.t) : 0; app.setPrefs({ goz: Math.min(1200, Math.max(20, Math.round(K.gozY - this.taban))) }); this.dM = true; } if (ayd) this.aydSer(b); } });
  }

  /* ---- aydınger ---- */
  /** Şu anki bakışın üstüne aydınger serer; bakış kayıtlı değilse kaydeder. Seriliyse kaldırır. */
  aydBasla() {
    if (this.ayd) { this.aydKapat(); return; } const { app } = this; this.kesin?.(); if (this.anim || app.readonly || !this.onde) return; this.isle(); const su = this.suAn(), var_ = app.bakisListe.find((b) => ayniBakis(b, su)), id = var_ ? '' : this.bakisKaydet(), b = var_ ?? app.bakislar.find((x) => x.id === id); if (!b) return; this.K.koy({ t: b.t, yaw: b.yaw, pitch: b.pitch, r: b.r, fov: b.fov * this.rad }); this.aydSer(b);
  }
  private aydSer(b: BakisRec) { const kam = kamera(b), y: Tutulan = { ref: aydRef(b.id), ad: b.ad, tab: aydDuzlemi(kam), d: 0, kam }; this.kilit = this.son = this.hover = null; this.secili = this.duzelt = null; this.kur = false; this.suren = null; this.noktalar = null; this.ayd = { id: this.yid(y)!, bakis: b.id, y }; this.aydKose = null; this.kok.classList.add('aydingerli'); this.aydSigdir(true); this.dM = this.dY = true; this.haber(); }
  private aydBirak() { this.isle(); this.ayd = this.son = this.hover = null; this.aydKose = null; this.kok.classList.remove('aydingerli'); this.dM = this.dY = this.dC = true; }
  /** Kâğıdı kaldırır; kamera olduğu yerde kalır */
  aydKapat() { if (!this.ayd) return; const { mk, by } = this.K, d = this.K.durus, goz = this.K.goz; this.aydBirak(); if (mk !== 1 || by[0] || by[1]) { this.K.mk = mk; this.K.by = by; this.animate(d, 200, { kesin: true }); } this.K.goz = goz; this.haber(); }
  /** Kâğıdın altı: soluk, olduğu gibi, boş */
  aydAlt() { const l = [0.5, 1, 0], v = this.app.prefs.aydOrtu; this.app.setPrefs({ aydOrtu: l[(l.indexOf(v) + 1) % l.length] }); this.dC = true; this.haber(); }
  /** Kâğıt bakıştaki yerine döner; başka ekranda çizilip taşan çizim de ekrana sığar */
  private aydSigdir(hemen = false) {
    const { K } = this, a = this.ayd; if (!a) return; const mk = K.mk, by = K.by; K.kagitDuz(); const l = this.app.gecerli.filter((e) => e.yz === a.id), p = this.gec ? [20, 20, 20, 20] : this.pad(); if (l.length) { const q = cizimKutusu(l), d = this.duz(a.y), s = [[q[0], q[1]], [q[2], q[1]], [q[2], q[3]], [q[0], q[3]]].map((v) => K.ekran(uzaya(d, v as XY))).filter((v): v is XY => !!v), k = boxOf(s); if (s.length && (k[0] < -8 || k[1] < -8 || k[2] > K.w + 8 || k[3] > K.h + 8)) { const c: XY = [K.w / 2, K.h / 2], W = Math.min(k[0], p[3]), H = Math.min(k[1], p[0]), E = Math.max(k[2], K.w - p[1]), B = Math.max(k[3], K.h - p[2]), m = Math.min((K.w - p[1] - p[3]) / (E - W), (K.h - p[0] - p[2]) / (B - H), 1); K.kagit(m, c); K.kagit(1, c, p[3] + (K.w - p[1] - p[3]) / 2 - (c[0] + ((W + E) / 2 - c[0]) * m), p[0] + (K.h - p[0] - p[2]) / 2 - (c[1] + ((H + B) / 2 - c[1]) * m)); } }
    if (hemen || (K.mk === mk && K.by.every((v, i) => v === by[i]))) return; const m1 = K.mk, b1 = K.by, t0 = performance.now(), f = () => { const k = Math.min(1, (performance.now() - t0) / 180), q = 1 - (1 - k) ** 3; if (this.ayd !== a || this.drag || this.pinch) return; K.mk = mk + (m1 - mk) * q; K.by = [by[0] + (b1[0] - by[0]) * q, by[1] + (b1[1] - by[1]) * q]; this.oynadi(); if (k < 1) requestAnimationFrame(f); }; f();
  }
  /** Aydınger bakıştaki yerinden büyütülmüş ya da kaydırılmış mı */ get aydOynak() { return !!this.ayd && (Math.abs(this.K.mk - 1) > 0.01 || Math.hypot(...this.K.by) > 3); }
  /** Kâğıtta ızgara yoktur: çizimin kendi noktaları ve yapının görünen köşeleri tutar */
  private aydYakala(p: XY, z: number, from?: XY): XY {
    const P = this.app.prefs, a = this.ayd!, r2 = (q: XY): XY => [Math.round(q[0] * 100) / 100, Math.round(q[1] * 100) / 100], g = this.K.goz3; if (P.snap) {
      if (!this.aydKose || this.aydKose.m !== this.mod) this.aydKose = { m: this.mod, l: (this.mod?.kenar ?? []).filter((k) => k.s !== 'cam').flatMap((k) => [k.a, k.b]).flatMap((w) => { const h = isinKes(g, V.bir(V.cik(w, g)), a.y.tab); return h && this.K.derinlik(w) > 1 ? [{ p: h.p, w }] : []; }) };
      const t = 9 / z, l: { p: XY; u: number; w?: XYZ }[] = this.aydKose.l.flatMap((k) => { const u = dist(k.p, p); return u < t ? [{ ...k, u }] : []; }); for (const e of this.app.gorunen()) if (e.yz === a.id) for (const q of e.k === 'line' || e.k === 'area' ? e.p : e.k === 'stroke' ? this.strokeUcu(e) : []) { const u = dist(q, p); if (u < t && !(from && dist(q, from) < 0.01)) l.push({ p: q, u: u * 0.8 }); }
      for (const q of l.sort((x, y) => x.u - y.u).slice(0, 12)) { if (q.w && this.mod) { const y = V.cik(q.w, g), h = isabet(this.mod, g, V.bir(y)); if (h && h.t < V.boy(y) - 3) continue; } this.snapAt = q.p; return q.p; }
    }
    return r2(from ? (P.dik ? ortho(from, p, 180, 90) : this.yone(from, p, this.duz(a.y), 3, P.snap)) : p);
  }
  private ucBel = new WeakMap<El, XY[]>(); private strokeUcu(e: Stroke): XY[] { let l = this.ucBel.get(e); if (!l) { const q = unpackStroke(e.p, e.u); this.ucBel.set(e, (l = q.length ? [[q[0].x, q[0].y], [q.at(-1)!.x, q.at(-1)!.y]] : [])); } return l; }
  /** Bakışın aydıngerli resmi. 3B arkada dursa da, hangi cihazda olursa olsun aynı kadrajı verir */
  aydResim(id: string): HTMLCanvasElement | null {
    const { app, K } = this, y = app.yuzey(id), k = y?.kam; if (!y || !k || this.anim || this.s.kayip) return null; this.isle(); const es = { d: K.durus, goz: K.goz, kes: K.kes, mk: K.mk, by: K.by, w: K.w, h: K.h, D: this.D, ayd: this.ayd, kilit: this.kilit, son: this.son, hover: this.hover }, en = Math.min(2.2, Math.max(0.5, k.en ?? 1.5)), w = Math.round(en > 1 ? 1100 : 900 * en), h = Math.round(w / en), out = document.createElement('canvas');
    try { this.gec = k; this.kilit = this.son = this.hover = null; this.hareket = false; K.w = w; K.h = h; this.D = 1.5; this.s.boy(w, h, 1.5); K.koy({ t: k.t, yaw: k.yaw, pitch: k.pitch, r: k.r, fov: k.fov * this.rad }); K.goz = !!k.goz; K.kes = 0; this.ayd = { id, bakis: y.ref.slice(2), y: { ref: y.ref, ad: y.ad, tab: aydDuzlemi(k), d: 0, kam: k } }; this.aydSigdir(true); const o = app.prefs.aydOrtu; this.dM = this.dY = this.dC = true; app.prefs.aydOrtu = Math.min(o, 0.35); try { this.kareHemen(); } finally { app.prefs.aydOrtu = o; } out.width = this.s.c.width; out.height = this.s.c.height; out.getContext('2d')!.drawImage(this.s.c, 0, 0); out.dataset.ayd = id; }
    finally { this.gec = null; K.w = es.w; K.h = es.h; this.D = es.D; this.s.boy(es.w, es.h, es.D); K.koy(es.d); K.goz = es.goz; K.kes = es.kes; K.mk = es.mk; K.by = es.by; this.ayd = es.ayd; this.kilit = es.kilit; this.son = es.son; this.hover = es.hover; this.dM = this.dY = this.dC = true; if (this.onde) this.kareHemen(); else { clearTimeout(this.bellekT); this.bellekT = setTimeout(() => this.s.birakHepsi(), 20000); } } return out;
  }

  /* ================= giriş ================= */
  private pos(e: { clientX: number; clientY: number }): XY { return [e.clientX - this.yer.x, e.clientY - this.yer.y]; }
  private tutNokta(s: XY): XYZ | null { const { o, y } = this.K.isin(s), h = (this.mod && isabet(this.mod, o, y)) || isinKes(o, y, ZEMIN); return h && h.t < this.K.r * 3 ? V.art(o, y, h.t) : null; }
  private down(e: PointerEvent) {
    this.kesin?.(); if (this.anim) { if (this.app.kagit || this.kapaniyor) return; cancelAnimationFrame(this.anim); this.anim = 0; this.hareket = false; this.K.kes = 0; if (this.bakis === 'goz') { this.K.goz = true; this.K.yere(); this.dM = true; } } const { app } = this, s = this.pos(e), P = app.prefs, t = performance.now(), odak = document.activeElement; if (odak instanceof HTMLElement && odak !== document.body) odak.blur();
    if (e.pointerType === 'pen') { this.penAt = this.penTemas = t; if (this.drag && this.touches.has(this.drag.id)) this.iptal(); if (this.touches.size) { if (this.tap && t - this.tap.t < 700) { this.K.koy(this.tap.k); this.K.mk = this.tap.mk; this.K.by = this.tap.by; this.oynadi(); } this.touches.clear(); this.pinch = null; this.tap = null; } }
    try { this.ust.setPointerCapture(e.pointerId); } catch { /* bitti */ }
    if (e.pointerType === 'touch') {
      if ((this.drag as any)?.pen || t - this.penTemas < 250 || (t - this.penAt < 500 && Math.max(e.width || 0, e.height || 0) > 44)) return; this.touches.set(e.pointerId, s); if (this.touches.size === 1) this.tap = { n: 1, t, son: t, moved: false, bas: new Map(), k: this.K.durus, mk: this.K.mk, by: this.K.by }; else if (this.tap) { this.tap.n = Math.max(this.tap.n, this.touches.size); this.tap.son = t; } this.tap?.bas.set(e.pointerId, s);
      if (this.touches.size >= 2) { const g = this.drag; if (g && !(g.t === 'ciz' && g.cz.pts.length > 25 && t - g.at > 350)) this.iptal(); if (!this.drag) { const [a, b] = [...this.touches.values()], c: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; this.pinch = { d: dist(a, b), c, p: this.tutNokta(c) }; } return; }
    }
    if (this.drag) return; const finger = e.pointerType === 'touch', id = e.pointerId, don = (k: 'dondur' | 'kaydir', tap: boolean) => { this.drag = { t: k, id, last: s, from: s, p: this.tutNokta(s), tap, esik: finger ? 9 : 4 }; };
    if (e.pointerType === 'mouse' && (e.button === 1 || this.space || (e.button === 2 && e.shiftKey))) { don('kaydir', false); return; } if (e.pointerType === 'mouse' && e.button === 2) { don('dondur', false); return; }
    if (this.tutNoktasi(s, id, finger) || this.tutKol(s, id, finger)) return; const kol = this.kol(), kv = kol && this.kolUcu(kol); if (kol && kv && dist(kv, s) < (finger ? 26 : 18)) { this.drag = { t: 'cek', id, e: kol.e, o: kol.o, n: kol.n, s0: this.eksende(s, kol.o, kol.n) - (kol.e.h ?? 0), h: kol.e.h ?? 0, kap: kol.kap, kalin: kol.kap ? this.kalinligi(kol.e) : null }; this.dL = true; this.ask(); return; }
    const barrel = e.pointerType === 'pen' && (e.button === 5 || e.button === 2 || (e.buttons & 34) !== 0), tool = barrel ? 'silgi' : this.kur ? 'kur' : P.tool; if (app.readonly || tool === 'sec' || tool === 'el' || (finger && P.parmak === 'kaydir' && tool !== 'kur')) { don(P.tool === 'el' && e.pointerType !== 'touch' && !this.kur ? 'kaydir' : 'dondur', true); return; }
    if (tool === 'silgi') { this.drag = { t: 'sil', id, last: s, hit: new Map(), tol: finger ? 13 : 8 }; this.sil(s, s); return; }
    if (this.ayd && !KALEMLER.includes(tool) && tool !== 'cizgi' && tool !== 'dikdortgen') { app.toast('Aydıngerde kalem, çizgi, alan ve silgi çalışır.', undefined, { ad: 'Aydıngeri kapat', f: () => this.aydKapat() }); don('kaydir', true); return; }
    if (tool === 'tefris' && app.place) { this.tefrisKoy(s, app.place); return; }
    if (!KALEMLER.includes(tool) && !['cizgi', 'dikdortgen', 'olcu', 'kur'].includes(tool)) { const y = this.altinda(s); app.toast(tool === 'duvar' ? 'Duvar planda çizilir; 3B’de hemen ayağa kalkar.' : 'Bu araç planda ve karşıdan bakışta çalışır.', undefined, y && y.y.ref !== 'zemin' && tool !== 'duvar' ? { ad: 'Karşıdan bak', f: () => { this.tut(y.y); this.karsidan(); } } : { ad: 'Plana dön', f: () => app.uzay(false) }); don('dondur', true); return; }
    if (!app.cizilir(tool === 'olcu' ? app.yazKat('yapi') : app.cizKat)) return;
    if (!this.ayd && ((this.hava && (KALEMLER.includes(tool) || tool === 'cizgi')) || this.duzelt)) { this.havaBasla(s, e, tool, t); return; }
    const y = this.altinda(s); if (!y) { app.toast('Kalemin altında yüzey yok. Bir duvara, zemine ya da eşyaya çiz.'); return; } this.son = y.y; this.kon = y.p; const w = uzaya(y.d, y.p), z = this.K.olcek(w); this.hoverS = s; if (this.secili) { this.secili = null; this.dL = true; }
    if (!KALEMLER.includes(tool)) { const a = this.yakala(y.p, y.d, y.y, z, undefined, e.altKey); this.drag = { t: 'sekil', id, k: tool as 'cizgi', a, b: a, moved: false, y: y.y, d: y.d, z }; this.dC = this.dL = true; this.ask(); return; }
    const m = tool as Stroke['m'], pen = e.pointerType === 'pen', zi = this.ince(z), kal = Math.max(0.02, Math.round((P.w[tool] / zi) * 100) / 100), g: Extract<Drag, { t: 'ciz' }> = { t: 'ciz', id, m, col: P.col, w: kal, pen, at: t, cz: this.yeniCizgi(kal, m, zi), tahmin: [], from: s, bs: new BasincOku(m, P.basinc, pen), y: y.y, d: y.d, z, uzak: y.t * 5 }; if (ortu(m) < 1) this.isle(); clearTimeout(this.bos); this.drag = g; app.kalemde = true; app.setMesgul(true); this.katman(m); this.mDolu = true; this.nokta(g, s, e); this.dU = true; this.ask();
  }
  /** Çizginin kalınlığı bu ölçekle sayılır: aydıngerde kâğıttaki kalem kadar */ private ince = (z: number) => (this.ayd ? z : Math.max(z, INCE));
  private uzakta(g: { d: Duzlem }, s: XY): { p: XY; t: number } | null { const { o, y } = this.K.isin(s); return isinKes(o, y, g.d); }
  private nokta(g: Extract<Drag, { t: 'ciz' }>, s: XY, e: PointerEvent, yol = 0) { const h = this.uzakta(g, s); if (!h || h.t > g.uzak) return; if (g.d.ser) { const l = g.cz.pts.at(-1); if (l && dist([l.x, l.y], h.p) * g.z > 60 + 14 * dist(s, this.sonS)) return; } const q: PP = { x: h.p[0], y: h.p[1], p: g.bs.oku(e.pressure, e.timeStamp, yol), e: g.pen ? this.ed.yatik(e) : 0 }, k = g.cz.pts.at(-1); if (this.kurTuval(this.mc, g.d, k ? [(k.x + q.x) / 2, (k.y + q.y) / 2] : h.p)) g.cz.ekle(this.mc, q); this.sonS = s; }
  private sonS: XY = [0, 0];
  /** Işının düşey ya da yatay bir eksene en yakın yeri: kolu çekerken boy */
  private eksende(s: XY, o: XYZ, n: XYZ) { const { o: O, y } = this.K.isin(s), w = V.cik(o, O), b = V.ic(n, y), c = 1 - b * b; return c < 1e-4 ? 0 : (V.ic(y, w) * b - V.ic(n, w)) / c; }

  private mv(e: PointerEvent) {
    const s = this.pos(e), K = this.K; if (e.pointerType === 'pen') { this.penAt = performance.now(); if (e.buttons) this.penTemas = this.penAt; }
    if (this.touches.has(e.pointerId)) {
      this.touches.set(e.pointerId, s); const T = this.tap, bas = T?.bas.get(e.pointerId), ilk = !!T && !T.moved && !!bas && dist(s, bas) > 14; if (T && ilk) T.moved = true;
      if (this.pinch && this.touches.size >= 2) { const [a, b] = [...this.touches.values()], d = dist(a, b), c: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], p = this.pinch; if (ilk) this.pinch = { d, c, p: p.p }; else if (!T || T.moved) { if (this.ayd) K.kagit(p.d > 1 ? d / p.d : 1, p.c, c[0] - p.c[0], c[1] - p.c[1]); else { K.kaydir(c[0] - p.c[0], c[1] - p.c[1], p.p); if (p.d > 1) K.yaklas(d / p.d, p.p); } this.pinch = { d, c, p: p.p }; this.oynadi(); } return; }
    }
    const g = this.drag; if (!g) { if (e.pointerType === 'mouse' && this.basili.size && this.K.goz && this.hoverS) { this.K.dondur(this.hoverS[0] - s[0], this.hoverS[1] - s[1], null); this.hoverS = s; this.oynadi(); return; } if (e.pointerType !== 'touch') { this.hoverS = s; const y = this.altinda(s), eski = this.hover?.y, yeni = eski?.ref !== y?.y.ref || eski?.d !== y?.y.d || (this.app.prefs.showGrid && (!!this.kilit || this.ciziyorMu) && dist(s, this.izgS) > 8); this.hover = y && { y: y.y, p: y.p, s }; if (y) this.kon = y.p; const im = this.app.prefs.tool, c = this.space ? 'grab' : im === 'silgi' && !this.app.prefs.silNesne ? 'none' : im === 'sec' || im === 'el' ? 'default' : 'crosshair'; if (this.ust.style.cursor !== c) this.ust.style.cursor = c; if (!this.asili && yeni) { this.dC = true; this.izgS = s; } this.dL = true; this.ask(); } return; }
    if (g.id !== e.pointerId) return; this.hoverS = s;
    switch (g.t) {
      case 'dondur': case 'kaydir': { if (g.esik) { if (dist(s, g.from) < g.esik) return; g.esik = 0; g.last = s; g.tap = false; if (this.tap) this.tap.moved = true; return; } if (this.ayd) K.kagit(1, s, s[0] - g.last[0], s[1] - g.last[1]); else if (g.t === 'dondur') K.dondur(s[0] - g.last[0], s[1] - g.last[1], g.p); else K.kaydir(s[0] - g.last[0], s[1] - g.last[1], g.p); g.last = s; this.oynadi(); return; }
      case 'ciz': {
        if (g.hava && !g.hava.e && performance.now() - g.hava.t > 45) { g.hava.t = performance.now(); g.hava.b = this.ucBul(s, false); this.dL = true; }
        if (g.duz) { const h = this.uzakta(g, s); if (h) g.duz[1] = g.hava ? h.p : this.yakala(h.p, g.d, g.y, g.z, g.duz[0]); this.dL = true; this.ask(); return; }
        const co = e.getCoalescedEvents?.(); for (const q of co?.length ? co : [e]) { const v = this.pos(q), y = dist(v, this.sonS); if (y < 0.6) { const l = g.cz.pts.at(-1); if (g.pen && l && g.cz.pts.length === 1) l.p = Math.max(l.p, g.bs.oku(q.pressure, q.timeStamp, y)); continue; } this.nokta(g, v, q, y); }
        const son = g.cz.pts.at(-1); g.tahmin = []; if (g.pen && son) for (const q of (e.getPredictedEvents?.() ?? []).slice(0, 2)) { const v = this.pos(q), h = dist(v, this.sonS) < 16 ? this.uzakta(g, v) : null; if (h && h.t < g.uzak) g.tahmin.push({ x: h.p[0], y: h.p[1], p: son.p, e: son.e }); }
        if (dist(s, g.from) > 5) { g.from = s; clearTimeout(g.hold); g.hold = setTimeout(() => this.duzle(g), 520); }
        if (g.cz.pts.length > 4000 && son && !g.hava) { const once = g.cz; g.cz = this.yeniCizgi(g.w, g.m, this.ince(g.z)); this.bitirCizgi(g, once); if (this.kurTuval(this.mc, g.d, [son.x, son.y])) g.cz.ekle(this.mc, son); this.mDolu = true; } this.dU = true; this.ask(); return;
      }
      case 'sekil': { const h = this.uzakta(g, s); if (!h) return; g.b = this.yakala(h.p, g.d, g.y, g.z, g.k === 'dikdortgen' ? undefined : g.a, e.altKey); g.moved ||= dist(s, K.ekran(uzaya(g.d, g.a)) ?? s) > 5; this.dL = true; this.ask(); return; }
      case 'hat': { const b = this.ucBul(s, false); g.moved ||= dist(s, g.from) > 5; if (b) { this.snapAt = null; g.b = this.havaYakala(b, e.altKey); g.d = g.b.d; } this.dL = true; this.ask(); return; }
      case 'sil': this.sil(g.last, s); g.last = s; this.dL = true; this.ask(); return;
      case 'kesit': case 'yon': this.kolCek(g, s); return;
      case 'nokta': this.noktaSur(g, s, e.altKey); return;
      case 'cek': { const G = this.app.prefs.grid || 1, h = this.eksende(s, g.o, g.n) - g.s0; g.h = Math.max(!g.kap && !g.e.yz ? 0 : -600, Math.min(2000, Math.round(h / G) * G)); /* karşı yüze gelince boydan açılır */ if (g.kalin && -g.h > g.kalin - Math.max(2, G / 2)) g.h = -r1(g.kalin); this.dL = true; this.ask(); }
    }
  }
  /** Çizginin sonunda bekleyince düz çizgiye döner */
  private duzle(g: Extract<Drag, { t: 'ciz' }>) { const Q = g.cz.pts; if (this.drag !== g || g.duz || Q.length < 8) return; const A: XY = [Q[0].x, Q[0].y], B: XY = [Q.at(-1)!.x, Q.at(-1)!.y], L = dist(A, B); if (L * g.z < 40 || Q.some((q) => closestOnSeg([q.x, q.y], A, B).d > L * 0.09)) return; if (g.hava) g.duz = [A, B]; else { const a = this.yakala(A, g.d, g.y, g.z); g.duz = [a, this.yakala(B, g.d, g.y, g.z, a)]; } this.snapAt = null; navigator.vibrate?.(12); const as = this.asili; this.mDolu = true; if (as) this.isle(); else this.murekkepSil(); this.u.style.visibility = 'hidden'; this.dL = true; this.ask(); }

  private up(e: PointerEvent, iptal = false) {
    const s = this.pos(e), touch = this.touches.delete(e.pointerId), { app } = this; if (this.touches.size < 2) this.pinch = null;
    if (touch && this.tap && !this.touches.size) { const t = this.tap; this.tap = null; const an = performance.now(); if (!iptal && t.n >= 2 && t.n < 4 && !t.moved && an - t.son < 400 && an - t.t < 800) { this.iptal(); const l = [...t.bas.values()], w = t.n === 2 ? 'undo' : 'redo', ol = app.can(w) && (app[w](), true); this.ed.hareket?.(w, [l.reduce((o, q) => o + q[0], 0) / l.length, l.reduce((o, q) => o + q[1], 0) / l.length], ol); return; } if (t.n >= 2 && this.drag?.t !== 'ciz') { if (this.drag?.id === e.pointerId) this.iptal(); return; } }
    const g = this.drag; if (!g || g.id !== e.pointerId) return; this.drag = null; this.dL = true; if (iptal && g.t !== 'ciz') { if (g.t === 'sil') this.dY = true; this.kolBirak(g); this.snapAt = null; this.dC = true; this.ask(); return; }
    switch (g.t) {
      case 'dondur': case 'kaydir': if (g.tap) this.dokun(s); break;
      case 'ciz': { let yas = false; clearTimeout(g.hold); if (g.hava) { this.u.style.visibility = 'hidden'; if (!iptal) this.havaBitir(g, s); this.snapAt = null; this.katman(null); app.kalemde = false; this.asili = true; this.isle(); break; } const id = this.yid(g.y), yz = id ? { yz: id } : {}; this.u.style.visibility = 'hidden'; if (g.duz) { if (dist(...g.duz) > 1) app.add((ortu(g.m) < 1 || ucBilgi(g.m).kuru ? { k: 'stroke', L: app.cizKat, m: g.m, col: g.col, w: g.w, p: packStroke(g.duz.map(([x, y]) => ({ x, y, p: 0.5 }))), ...(ucBilgi(g.m).kuru || ucBilgi(g.m).sulu ? { d: +g.cz.olcek.toPrecision(3), f: g.cz.f } : {}), ...yz } : { k: 'line', L: app.cizKat, col: g.col, w: g.w, p: g.duz, ...yz }) as any); this.asili = true; } else if (g.cz.pts.length && (!iptal || g.cz.pts.length > 12)) this.bitirCizgi(g, g.cz, (yas = !iptal && !e.altKey && this.yasla(g))); else this.murekkepSil(); if (this.asili) { const q = g.duz; this.surdur(g.y, g.d, q ? Array.from({ length: 13 }, (_, i) => [q[0][0] + ((q[1][0] - q[0][0]) * i) / 12, q[0][1] + ((q[1][1] - q[0][1]) * i) / 12] as XY) : g.cz.pts.map((v) => [v.x, v.y] as XY)); } this.snapAt = null; this.katman(null); app.kalemde = false; clearTimeout(this.bos); this.bos = setTimeout(() => this.isle(), 320); if (!this.asili || yas) this.isle(); break; }
      case 'sekil': {
        this.snapAt = null; if (!g.moved) break; const id = this.yid(g.y), yz = id ? { yz: id } : {}, P = app.prefs; if (g.k === 'kur') { this.duzlemKurBitir(g.d, g.a, g.b); return; } this.noktalar = null; if (g.k === 'cizgi') { if (dist(g.a, g.b) > 0.5) app.add({ k: 'line', L: app.cizKat, col: P.col, w: this.ayd ? Math.max(0.02, Math.round((P.w.cizgi / g.z) * 100) / 100) : r1(P.w.cizgi / Math.max(g.z, INCE)), p: [g.a, g.b], ...(P.dash ? { dash: 1 } : {}), ...yz } as any); }
        else if (g.k === 'olcu') app.add({ k: 'dim', L: 'yapi', a: g.a, b: g.b, off: 0, ...yz } as any); else if (Math.abs(g.a[0] - g.b[0]) > 0.5 && Math.abs(g.a[1] - g.b[1]) > 0.5) { const yeni = app.add({ k: 'area', L: app.cizKat, col: P.col, name: '', p: [g.a, [g.b[0], g.a[1]], g.b, [g.a[0], g.b[1]]], ...yz } as any); if (!this.ayd) this.secili = yeni; app.changed(); } { const L: XY[] = g.k === 'dikdortgen' ? [g.a, [g.b[0], g.a[1]], g.b, [g.a[0], g.b[1]], g.a] : [g.a, g.b]; this.surdur(g.y, g.d, L.slice(1).flatMap((p, i) => Array.from({ length: 9 }, (_, k): XY => [L[i][0] + ((p[0] - L[i][0]) * k) / 8, L[i][1] + ((p[1] - L[i][1]) * k) / 8]))); } break;
      }
      case 'hat': this.snapAt = null; if (g.moved && V.boy(V.cik(g.a.w, g.b.w)) > 1) this.hatEkle({ duz: 1, col: app.prefs.col, w: r1(app.prefs.w.cizgi / Math.max(this.K.olcek(g.a.w), INCE)), p: hatYaz([g.a.w, g.b.w]) }, g.a, g.b); break;
      case 'sil': { const recs: any[] = []; for (const [id, l] of g.hit) { const o = app.hepsi.find((x) => x.id === id); if (!o) continue; recs.push({ id, k: o.k, x: 1 }); l?.forEach((n) => recs.push(n)); } this.dY = true; app.commit(recs); break; }
      case 'cek': this.boyVer(g.e, g.h); break;
      case 'nokta': { this.snapAt = this.noktalar = null; const n = this.nok; if (!n) break; if (g.moved) { n.sec = g.i; this.nokYaz(n, g.a); } else { if (!g.yeni) n.a = g.a0; n.sec = g.eks || g.yeni ? n.sec : n.sec === g.i ? null : g.i; this.haber(); } break; }
      case 'kesit': { const k = this.gecici; this.gecici = null; if (g.moved && k) this.app.kesitYaz(k); else this.kesitTut(g.k.id); this.dM = true; break; }
      case 'yon': if (!g.moved) this.yonTut(g.e); this.haber(); break;
    }
    this.dC = !this.asili; this.ask();
  }
  /** Alanın yüzeyden çıkma boyu; 0 düz alan */
  boyVer(e: Cekilir, h: number, perde = !!e.h) {
    const kap = e.k === 'area' || (!perde && kapaliMi(e)); if (!kap && !e.yz) h = Math.max(0, h); { const k = kap && h < 0 ? this.kalinligi(e) : null; if (k && -h > k) h = -r1(k); } if (h === (e.h ?? 0)) return; this.suren = null;
    if (kap && e.k !== 'area') { /* kapalı çizgi dolu gövdenin tabanı olur; tek geri alışla döner */ const id = rid(); this.app.commit([{ id: e.id, k: e.k, x: 1 }, { id, k: 'area', L: e.L, z: e.z, col: e.col, name: '', p: poligonu(e), h, ...(e.yz ? { yz: e.yz } : {}) } as any]); this.secili = id; this.app.changed(); this.haber(); return; }
    const { h: _h, ...o } = e; this.app.commit([(h ? { ...o, h } : o) as any]); this.app.changed(); }
  /** Dokunuş: kütle ya da alan seçilir, yüzey kilitlenir; boşa ya da aynı yüzeye dokununca bırakılır */
  private dokun(s: XY) {
    const an = performance.now(), cift = this.ciftD && an - this.ciftD.t < 380 && dist(this.ciftD.s, s) < 26 ? this.ciftD : null; this.ciftD = cift ? null : { s, t: an }; if (cift && this.ciftDokun(s)) return; if (this.ayd) return;
    const { app } = this, { o, y } = this.K.isin(s), h = this.mod && isabet(this.mod, o, y), as = this.asiliYuzey(s, h ? h.t + 1 : Infinity);
    { const q = this.hatAlti(s, (h?.t ?? Infinity) + 4, 11, (e) => app.editable(e)); if (q) { this.secili = this.secili === q.id ? null : q.id; this.duzelt = null; this.kilit = null; this.haber(); return; } } this.duzelt = null;
    if (!as && h?.yuz.s === 'kutle') { const id = nesnesi(h.yuz.key).slice(2); if (this.secili !== id) { this.secili = id; this.kilit = null; this.haber(); return; } this.secili = null; this.tut(this.tutulan(h.yuz)); return; }
    const a = as ? this.duzVer(as.y, s) : this.altinda(s, false); if (this.K.goz && !as && a?.y.ref === 'zemin') { const w = uzaya(ZEMIN, a.p), g = this.K.goz3, d = this.K.durus; this.animate({ ...d, t: [d.t[0] + w[0] - g[0], d.t[1] + w[1] - g[1], d.t[2]] }, 420, { son: () => this.K.yere() }); return; }
    const ayni = a && this.kilit && this.kilit.ref === a.y.ref && this.kilit.d === a.y.d, tutulur = a && (h || as);
    if (a) { const id = this.yid(a.y), tol = 10 / this.K.olcek(uzaya(a.d, a.p)), e = [...app.gorunen()].reverse().find((x) => x.k === 'area' && !x.h && (x.yz ?? null) === id && app.editable(x) && hitEl(x, a.p, tol)) ?? (a.y.ref === 'hava' || (/* kalemdeyken ilk dokunuş yüzeyi tutar, ikincisi üstündeki çizgiyi seçer */ app.prefs.tool !== 'sec' && tutulur && !ayni) ? undefined : [...app.gorunen()].reverse().find((x) => (x.k === 'line' || x.k === 'stroke') && (x.yz ?? null) === id && app.editable(x) && hitEl(x, a.p, tol))); if (e && this.secili !== e.id) { this.secili = e.id; this.kilit = null; this.haber(); return; } this.kon = a.p; }
    this.secili = null; this.tut((ayni && !app.prefs.yon) || !a || !tutulur ? null : a.y);
  }
  private duzVer(k: Tutulan, s: XY) { const d = this.duz(k), h = this.uzakta({ d }, s); return h && { y: k, d, p: h.p, t: h.t }; }

  /** Tefriş 3B'de de zeminde dokunulan yere konur, duvara yaslanır */
  private tefrisKoy(s: XY, id0: string) { /* siluet burada ayakta duran eskizidir */ const sil = item(id0)?.siluet, id = sil ? TEFRIS.find((t) => t.eskiz === sil)?.id ?? id0 : id0; const { o, y } = this.K.isin(s), h = this.mod && isabet(this.mod, o, y), w = h ? V.art(o, y, h.t) : null, z = w ? [w[0], w[1]] as XY : isinKes(o, y, ZEMIN)?.p; if (z) this.ed.placeAt(z, id); this.app.sel = new Set(); this.haber(); }
  /** Silgi her yüzeyde çalışır; önünde gövde duran çizgiye ulaşmaz */
  private sil(a: XY, b: XY) {
    const g = this.drag; if (g?.t !== 'sil') return; const { app } = this, { o, y } = this.K.isin(b), h = this.ayd ? null : this.mod && isabet(this.mod, o, y), tM = (h?.t ?? Infinity) + 3, nesne = app.prefs.silNesne, kap = app.kapsam('sil'); let degisti = false;
    if (nesne && h?.yuz.s === 'kutle') { const id = nesnesi(h.yuz.key).slice(2), e = app.hepsi.find((x) => x.id === id); if (e && kap(e) && !g.hit.has(id)) { g.hit.set(id, null); degisti = true; } }
    const liste = [...this.onbellek].filter(([id]) => !this.ayd || id === this.ayd.id).map(([id, k]) => ({ id, d: id ? app.duzlem(id) : ZEMIN, els: k.els })); let en: { e: El; t: number } | null = null;
    for (const { id, d } of liste) {
      if (!d) continue; const q = isinKes(o, y, d); if (!q || q.t > tM) continue; const p = this.uzakta({ d }, a)?.p ?? q.p, z = this.K.olcek(uzaya(d, q.p)), r = app.prefs.w.silgi / 2 / z;
      for (const e of app.gorunen()) { if ((e.yz ?? '') !== id || e.k === 'hat' || (e.k === 'furn' && !(nesne && e.yz)) || e.k === 'wall' || e.k === 'img' || govdeli(e) || !kap(e)) continue; if (nesne) { if (!g.hit.has(e.id) && hitEl(e, q.p, g.tol / z) && (e.k !== 'area' || !inPoly(q.p, e.p)) && (!en || q.t <= en.t)) en = { e, t: q.t }; continue; } const cur = g.hit.has(e.id) ? g.hit.get(e.id)! : [e], n = cur && silgiBol(cur, p, q.p, r); if (n) { g.hit.set(e.id, n.length ? n : null); degisti = true; } }
    }
    if (!this.ayd) { if (nesne) { const q = en ? null : this.hatAlti(b, tM, g.tol, (e) => kap(e) && !g.hit.has(e.id)); if (q) { g.hit.set(q.id, null); degisti = true; } } else { const G = this.K.goz3, r = app.prefs.w.silgi / 2; for (const e of app.gorunen()) if (e.k === 'hat' && kap(e)) { const cur = (g.hit.has(e.id) ? g.hit.get(e.id) ?? [] : [e]).filter(hatMi); let ch = false; const n = cur.flatMap((q): Hat[] => { const l = hatNok(q), m = Math.max(0.5, r / 2 / this.K.olcek(l[l.length >> 1])), k = hatBol(q, m, (w) => { const v = this.K.ekran(w); return !!v && closestOnSeg(v, a, b).d < r && V.boy(V.cik(w, G)) < tM + 2; }); if (k) ch = true; return k ?? [q]; }); if (ch) { g.hit.set(e.id, n.length ? n : null); degisti = true; } } } }
    if (en) { g.hit.set(en.e.id, null); degisti = true; } if (degisti && !this.silT) this.silT = setTimeout(() => { this.silT = undefined; this.dY = true; this.ask(); }, 40); this.dL = true; this.ask();
  }
  private silT?: ReturnType<typeof setTimeout>;
  private wheel(e: WheelEvent) { e.preventDefault(); if (this.anim) return; const k = e.deltaMode === 1 ? 30 : 1, s = this.pos(e); if (this.ayd) { if (e.shiftKey && !e.ctrlKey) this.K.kagit(1, s, -(e.deltaY || e.deltaX) * k); else this.K.kagit(Math.exp(-e.deltaY * k * (e.ctrlKey ? 0.01 : 0.0016)), s); } else if (e.shiftKey && !e.ctrlKey) this.K.kaydir(-(e.deltaY || e.deltaX) * k, 0, null); else this.K.yaklas(Math.exp(-e.deltaY * k * (e.ctrlKey ? 0.01 : 0.0016)), this.tutNokta(s)); this.oynadi(); }
  private iptal() { const g = this.drag; this.drag = null; this.snapAt = this.oturan = null; if (g?.t === 'ciz') { clearTimeout(g.hold); this.u.style.visibility = 'hidden'; this.katman(null); this.app.kalemde = false; const as = this.asili; if (as) this.isle(); else { this.mDolu = true; this.murekkepSil(); } this.app.setMesgul(false); } if (g?.t === 'sil') this.dY = true; if (g) this.kolBirak(g); this.dC = this.dL = true; this.ask(); }
  private birak() { this.iptal(); clearTimeout(this.bos); this.murekkepSil(); this.touches.clear(); this.pinch = null; this.app.setMesgul(false); }
  /** Esc: adım adım bırakır. false: bırakacak bir şey yok */
  geri(): boolean { if (this.ayd) { this.aydKapat(); return true; } if (this.cok) { this.cokVer(false); return true; } { const n = this.nokA(); if (n) { if (n.sec !== null) n.sec = null; else this.nok = null; this.haber(); return true; } } if (this.kur) { this.kur = false; this.haber(); return true; } if (this.duzelt) { this.duzeltVer(false); return true; } if (this.secili) { this.secili = null; this.haber(); return true; } if (this.kilit) { this.tut(null); return true; } if (this.hava) { this.havaVer(false); return true; } return false; }
  silSecili() { const id = this.secili; if (!id) return; this.secili = null; this.app.del(new Set([id])); this.haber(); }
  /** Görünümün resmi: AI'a ve çıktıya */
  resim(): HTMLCanvasElement | null { if (!this.onde) return null; if (this.ayd) return this.aydResim(this.ayd.id); const v = this.hover, k = this.kilit; this.hover = this.kilit = null; this.dM = this.dY = this.dC = true; this.hareket = false; this.resimde = true; try { this.kareHemen(); } finally { this.resimde = false; } /* boş kenarlar atılır: dik telefonda model resmin ortasında ufak kalmasın */ let q: Box = [0, 0, this.K.w, this.K.h]; if (!this.K.goz) { const b = this.kutu(), l = [b[0], b[2]].flatMap((x) => [b[1], b[3]].flatMap((y) => [0, this.kes || this.app.katH].map((z) => this.K.ekran([x, y, z])))); if (l.every((s) => s)) { const k = boxGrow(boxOf(l as XY[]), 30); q = [Math.max(0, k[0]), Math.max(0, k[1]), Math.min(this.K.w, k[2]), Math.min(this.K.h, k[3])]; if (q[2] - q[0] < 60 || q[3] - q[1] < 60) q = [0, 0, this.K.w, this.K.h]; } }
    const X = this.s.c.width / this.K.w, W = Math.round((q[2] - q[0]) * X), H = Math.round((q[3] - q[1]) * X), c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d')!.drawImage(this.s.c, q[0] * X, q[1] * X, W, H, 0, 0, W, H); this.hover = v; this.kilit = k; this.dC = true; this.ask(); return c; }
}
