/** Uygulama durumu ve bütün kullanıcı işlemleri. Arayüz bunu dinler, tuval bunu çizer. */
import { acisi, gunesKimlik, YERLER, type GunesRec, type Yer } from './core/gunes';
import { Repo } from './core/repo';
import { openLocal, type BlobRow } from './core/local';
import { nextLetter, revLabels, rid, cmpClock } from './core/merge';
import type { AiIstek, BakisRec, BaseModel, BaseRec, Box, El, Folder, Furn, BSection, Kam, KesitRec, Kopru, LayerRec, Project, Prop, PropRec, PropStatus, Rec, Rev, Sheet, XY, XYZ, Yuzey } from './core/types';
import { emptyBase, isEl } from './core/types';
import { acikta, katKur, siradakiAd, type HamKatman, type Kat, type Layer } from './core/katman';
import { cevir, merdivenYeni, type Uye } from './core/aile';
import { merdivenMi } from './core/merdiven';
import { item, type Item } from './core/tefris';
import { bimDelta, furnFromBase, isBimExchange, parseBim } from './core/bim';
import { decodeDxf, looksDxf, parseDxf, writeDxf } from './core/dxf';
import { isLegacy, legacyFromHtml, parseLegacy, type NewEl } from './core/legacy';
import { applyAi, odaBul, type AiProposal } from './core/ai';
import { baseBox, snapPoints, SnapIndex, wallAxes, wallFaces, type Seg } from './core/base';
import { boxOf, boxOk, boxUnion, boxGrow, r1 } from './core/geom';
import { acilim, bugunkuYuz, gorunusCiz, modelKur, normal, otele, parcalari, yuzeyBul, yuzeyDuzlemi, yuzeyKimligi, yuzeyOzetleri, type Duzlem, type Model, type YuzeyOzet } from './core/hacim';
import { ALCAK, aydRef, degenler, type BakisSatir } from './core/aydinger';
import { govdeli } from './core/serit';
import { cizimYuzu, kesitliModel, kesitRef, kesModel, SABIT_KESIT, type Cephe, type Kesit } from './core/kesit';
import { gorunusTam } from './core/gorunus';
import { yansiyanlar } from './core/coklu';
import { binaMi } from './core/govde';
import { elsBox, type Kagit } from './canvas/render';
import type { Basinc } from './canvas/murekkep';
import { KABUK } from './kabuk';
import type { Sync, SyncState } from './sync/engine';

export type ToolId = 'sec' | 'el' | 'kalem' | 'kursun' | 'kara' | 'komur' | 'firca' | 'kece' | 'sulu' | 'fosfor' | 'cizgi' | 'duvar' | 'alan' | 'dikdortgen' | 'olcu' | 'not' | 'silgi' | 'tefris' | 'kalibre';
export interface Prefs {
  tool: ToolId; col: string; w: Record<string, number>; wallT: number; paper: Kagit; /** adım, cm; 0: serbest */ grid: number; /** son girilen merdiven yüksekliği */ merH: number; /** çizilenlere yapış */ snap: boolean; /** altlık planına da yapış */ snapBase: boolean; /** yalnız yatay ve düşey */ dik: boolean; showGrid: boolean; gridTip: 'nokta' | 'cizgi'; /** simgelerin altında ad */ yazili: boolean; /** kadran ve düğmelerde hafif titreşim */ titre: boolean; /** silgi çizgiyi bölmez, dokunduğu nesneyi bütün siler */ silNesne: boolean; /** silgi yalnız aktif katmandakini siler */ kapSil: boolean; /** seçim yalnız aktif katmandakini tutar */ kapSec: boolean; /** seçim kutu değil, elle çizilen kementtir */ kement: boolean; /** açık kesitler: pafta:kesit */ kesitAcik: string[]; /** açık kesitler yalnız kesiştikleri dilimi kaldırır */ dilim: boolean; /** dış bakışın ve göz hizasının düşey görüş açısı, derece */ aci: number; icAci: number; /** göz yüksekliği, cm */ goz: number; /** kalemin tutacağı yönü seçen X-Y-Z okları görünür */ yon: boolean; /** kalemin yazdığı katman */ kat: string; /** altlığın saydamlığı */ baseOp: number; /** altlık planı görünür */ baseGor: boolean; /** başlık başına son araç */ son: Record<string, ToolId>; /** her kalem kendi rengini hatırlar */ renk: Partial<Record<ToolId, string>>; /** kullanıcının kendi renkleri */ ozel: string[]; /** parmak tuvali yalnız kaydırır ya da kalem gibi çizer */ parmak: 'kaydir' | 'ciz'; /** kalem basıncının eğrisi */ basinc: Basinc; /** “parmak kaydırır” bir kez söylendi */ parmakSoy: boolean; /** 3B'de duvarlar tam boy; değilse 120 cm'de kesik */ tamDuvar: boolean; /** 3B'nin nasıl çalıştığı bir kez söylendi */ ucSoy: boolean; /** aydıngerin altındaki görünümü örtüşü: 0 açık, 1 hiç görünmez */ aydOrtu: number; /** göz hizasında ve aydıngerde çizgi kaçış noktalarına oturur */ kacis: boolean; /** güneş açık: gölge taranır */ gunes: boolean; /** yılın günü ve o yerin saati, dakika */ gun: number; saat: number; /** gölgeyi kesilmemiş yapı düşürür */ gunesTam: boolean;
  route: { project?: string; sheet?: string; prop?: string }; fav: string[]; ad: string; sag: boolean; dash: boolean; baseVis: { tefris: boolean; mekan: boolean; cizgi: boolean; aks: boolean; yazi: boolean; duvar: boolean };
}
const PREFS: Prefs = {
  tool: 'kalem', col: '#D7262B', w: { kalem: 3, kursun: 2.6, kara: 6, komur: 16, firca: 7, kece: 18, sulu: 34, fosfor: 16, cizgi: 2.4, silgi: 22 }, wallT: 10, paper: 'beyaz', grid: 5, merH: 300, snap: true, snapBase: true, dik: false, showGrid: true, gridTip: 'nokta', yazili: false, titre: true, silNesne: false, kapSil: false, kapSec: false, kement: false, kesitAcik: [], dilim: false, kacis: true, gunes: false, gun: 172, saat: 960, gunesTam: false, aci: 38, icAci: 60, goz: 160, yon: false, kat: 'eskiz', baseOp: 1, baseGor: true, son: {}, renk: { kalem: '#D7262B', kursun: '#1E1E1E', kara: '#1E1E1E', komur: '#1E1E1E', firca: '#1E1E1E', kece: '#AEB8C1', sulu: '#7FB4CC', fosfor: '#F2C230' }, ozel: [], parmak: 'kaydir', basinc: 'normal', parmakSoy: false, tamDuvar: false, ucSoy: false, aydOrtu: 0.5, route: {}, fav: ['koltuk-uclu', 'masa-6', 'yatak-cift', 'gardirop', 'klozet', 'lavabo'], ad: '', sag: false, dash: false,
  baseVis: { tefris: false, mekan: true, cizgi: true, aks: true, yazi: true, duvar: true },
};
const loadPrefs = (): Prefs => { try { const p = JSON.parse(localStorage.getItem('mynd-eskiz-tercih') ?? '{}'); return { ...PREFS, ...(p.pen === 'off' ? { parmak: 'ciz' } : {}), ...p, w: { ...PREFS.w, ...p.w }, renk: { ...PREFS.renk, ...p.renk }, baseVis: { ...PREFS.baseVis, ...p.baseVis } }; } catch { return structuredClone(PREFS); } };

export interface Toast { id: number; t: string; tip?: 'hata' | 'tamam'; is?: { ad: string; f: () => void } }
export interface Snapshot { v: 1; recs: PropRec[] }
/** Revizyonun içi: katmanları da kaydedildiği andaki gibidir */
interface RevIc { els: El[]; yuz: Map<string, Yuzey>; kat: Kat }
export interface Edit { at: XY; id?: string; t: string; pin?: 1 }
/** Kendi nesnesi olan katmanlar; kalem bunlara yazmaz */
/** Yalnız planda çalışan araçlar */
const PLANDA: ToolId[] = ['duvar', 'tefris', 'kalibre'];
export const SABIT = ['altresim', 'tefris', 'yapi', 'notlar'];
const docOf = (prop: string) => 'p-' + prop;
const live = <T extends Rec>(m: Iterable<Rec> | undefined, k: string): T[] => { const o: T[] = []; for (const r of m ?? []) if (r.k === k && !r.x) o.push(r as T); return o; };
const byO = (a: { o: number; id: string }, b: { o: number; id: string }) => a.o - b.o || (a.id < b.id ? -1 : 1);
const imgLoad = async (b: BlobRow) => { const u = URL.createObjectURL(new Blob([b.data], { type: b.type })); try { const i = new Image(); i.src = u; await i.decode(); return i; } finally { setTimeout(() => URL.revokeObjectURL(u), 30_000); } };
export const dataUrlBytes = (d: string): { type: string; data: ArrayBuffer } => { const [h, b] = d.split(','), s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return { type: /data:([^;]+)/.exec(h)?.[1] ?? 'image/png', data: u.buffer }; };

/** Kesit ve görünüşleri de taşıyan 3B model */
/** Geri alma adımı: önce ve sonra */
type Adim = [Rec[], Rec[]];
export type KesitliModel = Model & { kesit: Kesit[]; cephe: Cephe[]; hazir: Kesit[] };
const OZET = /"hash":"([0-9a-f]{40})"/g;
export class App {
  repo!: Repo; sync: Sync | null = null; syncState: SyncState = { hal: 'kapali', bekleyen: 0 };
  prefs = loadPrefs(); hazir = false;
  /** açık öneri içeriği */
  /** açık kâğıttaki nesneler: plan ya da bir yüzey */ els: El[] = []; /** önerinin bütün nesneleri */ hepsi: El[] = []; /** canlı önerinin katmanları */ private canliKat: Kat = katKur([]);
  /** üstüne çizilen yüzeyler */ yuzeyler = new Map<string, Yuzey>(); /** açık kâğıt: null plan, yoksa karşıdan bakılan yüzey */ kagit: string | null = null; /** 3B görünüm açık */ uc = false; base: BaseModel | null = null; baseState: 'yok' | 'yukleniyor' | 'hazir' | 'bekliyor' = 'yok';
  /** Tefriş panelinden seçilen, seçili nesnenin yerine geçer */ degis = false;
  sel = new Set<string>(); edit: Edit | null = null; place: string | null = null; viewRev: string | null = null;
  ghost: { ad: string; els: El[] } | null = null;
  toasts: Toast[] = []; ver = 0;
  private subs = new Set<() => void>(); private canvasSubs = new Set<(k: 'icerik' | 'sayfa' | 'ustte', hasar?: Box) => void>();
  private hist = new Map<string, { undo: Adim[]; redo: Adim[] }>(); private images = new Map<string, CanvasImageSource | null | 'bekle'>();
  private geo: { faces: Seg[]; axes: { a: XY; b: XY; t: number }[]; snap: SnapIndex } | null = null; private geoKey: unknown[] = [];
  private yak: { faces: Seg[]; axes: { a: XY; b: XY; t: number }[]; snap: SnapIndex } | null = null; private yakKey: unknown[] = [];
  private revEls = new Map<string, RevIc>(); private aday = new Map<string, Yuzey>(); private modN = 0; private kutY = ''; private modeller = new Map<number, { k: unknown[]; m: Model; ek: string; b: unknown; s: KesitliModel }>(); private gor: { k: unknown[]; m: BaseModel } | null = null; private sho: { k: unknown[]; e: El[] } | null = null;

  /* ---- bildirim ---- */
  on = (f: () => void) => { this.subs.add(f); return () => void this.subs.delete(f); };
  onCanvas = (f: (k: 'icerik' | 'sayfa' | 'ustte', hasar?: Box) => void) => { this.canvasSubs.add(f); return () => void this.canvasSubs.delete(f); };
  private q = false; private bekleyen = false;
  /** Kalem kâğıttayken ve hemen sonrasında true: arayüz ve eşitleme çizimin önüne geçmez */
  mesgul = false; kalemde = false;
  setMesgul(v: boolean) { this.mesgul = v; if (!v && this.bekleyen) { this.bekleyen = false; this.changed(); } }
  /** hasar: tuvalde yalnız bu kutu değişti */
  changed(k?: 'icerik' | 'sayfa' | 'ustte', hasar?: Box) {
    if (k) for (const f of this.canvasSubs) f(k, hasar); if (this.mesgul) { this.bekleyen = true; return; } if (this.q) return; this.q = true;
    queueMicrotask(() => { this.q = false; if (this.mesgul) { this.bekleyen = true; return; } this.ver++; for (const f of this.subs) f(); });
  }
  toast(t: string, tip?: Toast['tip'], is?: Toast['is']) { const x = { id: Math.random(), t, tip, is }; /* aynı söz üst üste yığılmaz */ this.toasts = [...this.toasts.filter((y) => y.t !== t).slice(-2), x]; this.changed(); setTimeout(() => this.kapat(x.id), is || tip === 'hata' ? 9000 : 4200); }
  kapat(id: number) { this.toasts = this.toasts.filter((x) => x.id !== id); this.changed(); }
  hata(e: unknown, on = '') { console.error(e); this.toast((on ? on + ' ' : '') + (e instanceof Error ? e.message : (e as any)?.message ?? String(e)), 'hata'); }

  setPrefs(p: Partial<Prefs>, k: 'ustte' | 'icerik' = 'ustte') { this.prefs = { ...this.prefs, ...p }; try { localStorage.setItem('mynd-eskiz-tercih', JSON.stringify(this.prefs)); } catch { /* özel sekme */ } this.changed(k); }
  /** Görünüşe yalnız siluet konur */ siluetMi = (f: unknown) => typeof f === 'string' && !!item(f)?.siluet;
  tool(t: ToolId) { if (this.kagit && PLANDA.includes(t) && !(t === 'tefris' && this.siluetMi(this.place))) { this.planaCagir(); return; } if (t !== 'tefris') this.place = null; if (t !== 'sec' && t !== 'tefris') this.sel = new Set(); const c = this.prefs.renk[t]; this.setPrefs(c ? { tool: t, col: c } : { tool: t }); }
  /** Karşıdan bakılan yüzeyde duvar ve tefriş olmaz: planda çizilir */
  planaCagir() { this.toast('Duvar ve tefriş planda çizilir; görünüşe siluet konur.', undefined, { ad: 'Plana dön', f: () => this.uzay(false) }); }
  /** Rengi seçer; elde kalem varsa renk o kalemin olur */
  renkSec(col: string) { const { tool, renk } = this.prefs; this.setPrefs(renk[tool] ? { col, renk: { ...renk, [tool]: col } } : { col }); }

  /* ---- açılış ---- */
  async open(dbName?: string) {
    this.repo = new Repo(await openLocal(dbName), dbName); this.repo.onError = (m) => this.toast(m, 'hata');
    await this.repo.open(); this.repo.on((c) => this.onChange(c.doc, c.recs, c.origin));
    if (!this.repo.local.kalici) this.toast((KABUK ? 'Bu cihazda kayıt tutulamıyor. Eşitlenmeyen çizimler Eskiz kapanınca silinir. Eskiz’i kapatıp yeniden aç.' : 'Bu tarayıcı cihazda kayıt tutmuyor. Eşitlenmeyen çizimler sayfa kapanınca silinir; tarayıcının site verisi iznini aç.'), 'hata');
    else void navigator.storage?.persist?.().catch(() => {});
    this.hazir = true; const r = this.prefs.route; await this.go(r.project, r.sheet, r.prop); this.changed();
  }
  private onChange(doc: string, recs: Rec[], origin: string) {
    if (doc === 'ws') {
      this.harfler = null; this.wsN++;
      const p = this.prefs.route; if (origin !== 'local' && recs.some((r) => (r.k === 'kesit' && (r as KesitRec).sheet === p.sheet) || (r.k === 'gunes' && (r as GunesRec).project === p.project))) this.changed('icerik'); if (origin !== 'local' && recs.some((r) => r.id === p.prop || r.id === p.sheet || r.id === p.project || r.k === 'base' || (r as any).sheet === p.sheet)) void this.go(p.project, p.sheet, p.prop, true);
    } else if (this.prop && doc === docOf(this.prop.id)) { if (this.hafif && recs.length === 1 && isEl(recs[0])) this.ekle(recs[0] as unknown as El); else this.refresh(); }
    this.changed();
  }

  /* ---- ağaç ---- */
  get ws() { return this.repo?.get('ws')?.values(); }
  rec<T extends Rec>(id?: string | null): T | undefined { const r = id ? this.repo?.get('ws')?.get(id) : undefined; return r && !r.x ? (r as T) : undefined; }
  folders(parent: string | null) { return live<Folder>(this.ws, 'folder').filter((f) => (this.rec(f.parent) ? f.parent : null) === parent).sort((a, b) => a.name.localeCompare(b.name, 'tr')); }
  projects(folder: string | null) { return live<Project>(this.ws, 'project').filter((f) => (this.rec(f.folder) ? f.folder : null) === folder).sort((a, b) => b.at - a.at); }
  allProjects() { return live<Project>(this.ws, 'project').sort((a, b) => b.at - a.at); }
  sheets(project: string) { return live<Sheet>(this.ws, 'sheet').filter((s) => s.project === project).sort(byO); }
  props(sheet: string) { return live<Prop>(this.ws, 'prop').filter((s) => s.sheet === sheet).sort(byO).map((p) => this.harfli(p)); }
  /** İki cihaz çevrimdışıyken aynı harfi verdiyse sonraki B2, B3 diye görünür; kayıt değişmez */
  private harfler: Map<string, string> | null = null;
  private harfli(p: Prop): Prop {
    if (!this.harfler) {
      this.harfler = new Map(); const say = new Map<string, number>();
      for (const q of live<Prop>(this.ws, 'prop').sort((a, b) => a.o - b.o || (a.id < b.id ? -1 : 1))) { const k = q.sheet + '|' + q.name, n = (say.get(k) ?? 0) + 1; say.set(k, n); if (n > 1) this.harfler.set(q.id, q.name + n); }
    }
    const h = this.harfler.get(p.id); return h ? { ...p, name: h } : p;
  }
  oneri(id?: string | null): Prop | undefined { const p = this.rec<Prop>(id); return p && this.harfli(p); }
  revs(prop: string) { return live<Rev>(this.ws, 'rev').filter((r) => r.prop === prop).sort((a, b) => cmpClock(b.c, a.c)); }
  revLabel(r: Rev) { return revLabels(this.revs(r.prop)).get(r.id) ?? 'R' + r.no; }
  bases(sheet: string) { return live<BaseRec>(this.ws, 'base').filter((b) => b.sheet === sheet).sort((a, b) => cmpClock(b.c, a.c)); }
  get project() { return this.rec<Project>(this.prefs.route.project); }
  get sheet() { return this.rec<Sheet>(this.prefs.route.sheet); }
  get prop() { return this.oneri(this.prefs.route.prop); }
  get baseRec(): BaseRec | undefined { const s = this.sheet; return s && (this.rec<BaseRec>(s.base) ?? this.bases(s.id)[0]); }
  trash() { const m = this.repo?.get('ws'); return m ? ([...m.values()].filter((r) => r.x && ['project', 'sheet', 'prop', 'folder'].includes(r.k)) as (Project | Sheet | Prop | Folder)[]).sort((a, b) => cmpClock(b.c, a.c)) : []; }

  kopruler() { return live<Kopru>(this.ws, 'kopru'); }
  istekler() { return live<AiIstek>(this.ws, 'istek').sort((a, b) => b.at - a.at); }
  /** Çalışma alanı kaydı (köprü ve AI istekleri) */
  kaydet(r: object[]) { this.put(r); }
  private put(r: object[]) { return this.repo.commit('ws', r as any); }
  patch(id: string, p: object) { const r = this.repo.get('ws')!.get(id); if (r) this.put([{ ...r, ...p }]); }
  remove(id: string, ad: string) { const r = this.repo.get('ws')!.get(id); if (!r) return; this.put([{ ...r, x: 1 }]); const p = this.prefs.route; if ([p.project, p.sheet, p.prop].includes(id)) void this.go(id === p.project ? undefined : p.project, id === p.sheet ? undefined : p.sheet); this.toast(`${ad} çöp kutusuna taşındı.`, undefined, { ad: 'Geri al', f: () => this.restore(id) }); }
  restore(id: string) { const r = this.repo.get('ws')!.get(id); if (r) { const { x: _x, ...o } = r; this.put([o]); } }

  addFolder(name: string, parent: string | null) { const id = rid(); this.put([{ id, k: 'folder', name, parent, o: Date.now() }]); return id; }
  addProject(name: string, code: string, folder: string | null) { const id = rid(); this.put([{ id, k: 'project', name, code, folder, o: Date.now(), at: Date.now() }]); return id; }
  addSheet(project: string, name: string, extra: Partial<Sheet> = {}) { const id = rid(); this.put([{ id, k: 'sheet', project, name, o: Date.now() + this.sheets(project).length / 1000, ...extra }]); return id; }
  async addProp(sheet: string, o: { title?: string; els?: NewEl[]; /** katman ayarları ve yüzeyler */ kayit?: Rec[]; origin?: Prop['origin']; src?: string; why?: string; status?: PropStatus; ac?: boolean } = {}) {
    // Çöp kutusundaki harf de sayılır: geri alınan öneri aynı harfle çakışmaz
    const used = [...(this.ws ?? [])].filter((r) => r.k === 'prop' && (r as Prop).sheet === sheet).map((r) => (r as Prop).name), id = rid();
    await this.repo.load(docOf(id));
    if (o.kayit?.length) this.repo.commit(docOf(id), o.kayit.map(({ c: _c, ...l }) => l));
    // Kopyada nesne kimliği aynı kalır: yüzeye çizilenler bağlı oldukları duvarı ve masayı yeni öneride de bulur
    if (o.els?.length) this.repo.commit(docOf(id), o.els.map((e) => ({ ...e, id: (e.id as string | undefined) ?? rid() })) as any);
    this.put([{ id, k: 'prop', sheet, name: nextLetter(used), title: o.title ?? '', o: Date.now(), at: Date.now(), status: o.status ?? 'taslak', origin: o.origin ?? 'elle', ...(o.src ? { src: o.src } : {}), ...(o.why ? { why: o.why } : {}) }]);
    if (o.ac !== false) { const s = this.rec<Sheet>(sheet); await this.go(s?.project, sheet, id, true); }
    return id;
  }
  /** Öneri kopyalanınca nesnelerle birlikte gidenler: katman ayarları, yüzeyler */
  private yanKayit(): Rec[] { return [...(this.viewRev ? ([...this.kat.ham.values()] as unknown as Rec[]) : live<LayerRec>(this.repo.get(docOf(this.prop!.id))?.values(), 'layer')), ...this.yuzler.values()]; }
  /** Açık öneriyi (ya da revizyonunu) kopyalayıp yeni öneri açar */
  async duplicate(title = '') { const p = this.prop, s = this.sheet; if (!p || !s) return; const els = this.tum.map(({ c: _c, ...e }) => e as NewEl); await this.addProp(s.id, { title, els, kayit: this.yanKayit(), src: p.id }); this.toast(`Öneri ${this.prop?.name} açıldı. Öneri ${p.name} olduğu gibi duruyor.`, 'tamam'); }

  /* ---- gezinme ---- */
  private goN = 0;
  async go(project?: string, sheet?: string, prop?: string, keepView = false) {
    const n = ++this.goN, P = this.rec<Project>(project), S = P && (this.rec<Sheet>(sheet) ?? this.sheets(P.id)[0]), ps = S ? this.props(S.id) : [], Q = ps.find((p) => p.id === prop) ?? ps.at(-1), old = this.prefs.route;
    const same = old.prop === Q?.id && old.sheet === S?.id;
    this.setPrefs({ route: { project: P?.id, sheet: S?.id, prop: Q?.id } });
    if (!same) { this.sel = new Set(); this.edit = null; this.viewRev = null; this.ghost = null; this.aday.clear(); }
    if (Q) { await this.repo.load(docOf(Q.id)); if (n !== this.goN) return; }
    // Karşıdan bakılan yüzey yeni öneride de varsa bakış orada kalır: öneriler aynı duvarda karşılaştırılır
    const yz = this.kagit && old.sheet === S?.id && Q ? this.repo.get(docOf(Q.id))?.get(this.kagit) : undefined, dustu = !!this.kagit && !(yz && !yz.x) && !this.aday.has(this.kagit); if (dustu) this.kagit = null;
    this.refresh(); await this.loadBase(n); if (n !== this.goN) return;
    if ((!same && !keepView) || dustu) this.changed('sayfa'); else if (old.sheet !== S?.id) this.changed('sayfa'); else this.changed('icerik');
    if (old.sheet !== S?.id && !this.uc && binaMi(this.base)) this.uzay(true); /* bütün yapının planı yoktur, 3B açılır */
  }
  private baseHash = '';
  private async loadBase(n: number) {
    const b = this.baseRec; if (!b) { this.base = null; this.baseHash = ''; this.baseState = 'yok'; return; }
    if (b.hash === this.baseHash && this.base) return;
    this.base = null; this.baseHash = b.hash; this.baseState = 'yukleniyor'; this.changed();
    const m = await this.repo.getJson<BaseModel>(b.hash); if (n !== this.goN || this.baseHash !== b.hash) return;
    if (m && m.v === 1 && Array.isArray(m.walls)) { this.base = m; this.baseState = 'hazir'; }
    else { this.baseState = 'bekliyor'; this.baseHash = ''; setTimeout(() => { if (this.baseRec?.hash === b.hash && !this.base) void this.loadBase(this.goN).then(() => this.changed('sayfa')); }, 3000); }
  }

  private hafif = false; private geoN = 0;
  /** Kalem çizgisi en üste eklenir: sıralama, geometri ve tuval baştan kurulmaz; çizgiyi tuvale çağıran basar. */
  addStroke(e: NewEl): El | null { this.hafif = true; let id = ''; try { id = this.add(e); } finally { this.hafif = false; } return this.hepsi.find((x) => x.id === id) ?? null; }
  private ekle(e: El) { const o = new Map(this.canliKat.layers.map((l, i) => [l.id, i])), s = o.get(e.L) ?? 99, sok = (l: El[]) => { let i = l.length; while (i && (o.get(l[i - 1].L) ?? 99) > s) i--; return [...l.slice(0, i), e, ...l.slice(i)]; }; this.hepsi = sok(this.hepsi); if (this.kagitta(e)) this.els = sok(this.els); }
  private kagitta = (e: El) => (e.yz ?? null) === this.kagit;
  refresh() {
    const eskiEls = this.els, eskiHepsi = this.hepsi, eskiKat = JSON.stringify(this.canliKat.layers), p = this.prop, m = p ? this.repo.get(docOf(p.id)) : undefined;
    this.canliKat = katKur(m?.values() ?? []); const kat = JSON.stringify(this.canliKat.layers), ord = new Map(this.canliKat.layers.map((l, i) => [l.id, i]));
    this.yuzeyler = new Map(live<Yuzey>(m?.values(), 'yuzey').map((y) => [y.id, y]));
    this.hepsi = [...(m?.values() ?? [])].filter((r): r is El => !r.x && isEl(r as PropRec)).sort((a, b) => (ord.get(a.L) ?? 99) - (ord.get(b.L) ?? 99) || a.z - b.z || (a.id < b.id ? -1 : 1)); this.els = this.hepsi.filter(this.kagitta);
    this.secimTaze();
    // Yalnız çizgi değiştiyse tuvalin o parçası yenilenir; tefriş ve not mekân adlarının yerini de oynatır
    this.geoN++; const a = new Set(eskiEls), b = new Set(this.els), fark = [...eskiEls.filter((e) => !b.has(e)), ...this.els.filter((e) => !a.has(e))];
    const A = new Set(eskiHepsi), B = new Set(this.hepsi), duz = (e: El) => e.k === 'stroke' || e.k === 'line' || e.k === 'dim' || e.k === 'note' || e.k === 'img' || e.k === 'hat', govde = (e: El) => !duz(e) || govdeli(e), model = eskiKat !== kat || eskiHepsi.some((e) => !B.has(e) && govde(e)) || this.hepsi.some((e) => !A.has(e) && govde(e)); /* yüzeydeki kütlenin yüzey kaydı sonradan da inebilir */ const ky = this.hepsi.flatMap((e) => (govdeli(e) && e.yz ? [e.yz + this.yuzeyler.has(e.yz)] : [])).join(); if (model || ky !== this.kutY) this.modN++; this.kutY = ky;
    const parca = !(model && this.kagit) && fark.length < 400 && eskiKat === kat && fark.every((e) => e.k === 'stroke' || e.k === 'line' || e.k === 'hat'); this.changed('icerik', parca ? elsBox(fark) : undefined);
  }
  /** Silinen ya da katmanı gizlenen nesne seçili kalmaz */
  private secimTaze() { if (!this.sel.size) return; const v = new Map(this.layers.map((l) => [l.id, l.vis])), ids = new Set(this.els.filter((e) => v.get(e.L) !== 0).map((e) => e.id)); this.sel = new Set([...this.sel].filter((i) => ids.has(i))); }
  /** Ekranda görünen: canlı öneri ya da açılan revizyon */
  get shown(): El[] { if (!this.viewRev) return this.els; const k = [this.viewRev, this.kagit]; if (!this.sho || k.some((v, i) => v !== this.sho!.k[i])) this.sho = { k, e: this.tum.filter(this.kagitta) }; return this.sho.e; }
  /** Bütün kâğıtlardaki nesneler */
  get tum(): El[] { return this.viewRev ? this.revEls.get(this.viewRev)?.els ?? [] : this.hepsi; }
  get yuzler(): Map<string, Yuzey> { return this.viewRev ? this.revEls.get(this.viewRev)?.yuz ?? new Map() : this.yuzeyler; }
  /** Kapalı seçenekler dışındaki her şey; elle gizlenen katmanlar da girer */
  get gecerli(): El[] { return acikta(this.tum, this.kat); }
  /** Plandaki bütün nesneler */
  get planTum() { return this.kagit ? this.gecerli.filter((e) => !e.yz) : acikta(this.shown, this.kat); }
  /** Plandaki görünen nesneler, hangi kâğıt açık olursa olsun */
  plan() { return this.gorunen().filter((e) => !e.yz); }
  gorunen() { const v = new Map(this.layers.map((l) => [l.id, l.vis])); return this.tum.filter((e) => v.get(e.L) !== 0); }
  get readonly() { return !this.prop || !!this.viewRev; }
  layer(id: string): Layer { return this.layers.find((l) => l.id === id) ?? { id, name: id, o: 99, vis: 1, lock: 0, op: 1, grup: id }; }
  visible() { const v = new Map(this.layers.map((l) => [l.id, l.vis])); return this.shown.filter((e) => v.get(e.L) !== 0); }
  editable(e: El) { const l = this.layer(e.L); return l.vis === 1 && l.lock === 0; }
  /** Seçimin ve silginin tuttuğu nesneler: bütün açık katmanlar ya da yalnız aktif olan. Gizli ve kilitli katman hep dışarıdadır. */
  kapsam(a: 'sec' | 'sil') { const L = (a === 'sec' ? this.prefs.kapSec : this.prefs.kapSil) ? this.aktifKat : null; return (e: El) => (L === null || e.L === L) && this.editable(e); }
  kapsamDegis(a: 'sec' | 'sil') { const v = !(a === 'sec' ? this.prefs.kapSec : this.prefs.kapSil); this.setPrefs(a === 'sec' ? { kapSec: v } : { kapSil: v }); if (v && a === 'sec' && this.sel.size) { const k = this.kapsam('sec'); this.sel = new Set(this.els.filter((e) => this.sel.has(e.id) && k(e)).map((e) => e.id)); this.changed('ustte'); } }
  kapsamDisi(e: El, a: 'sec' | 'sil') { this.toast(`Bu nesne “${this.layer(e.L).name}” katmanında. ${a === 'sec' ? 'Seçim' : 'Silgi'} yalnız aktif katmanda çalışıyor.`, undefined, { ad: 'Bütün katmanlar', f: () => this.setPrefs(a === 'sec' ? { kapSec: false } : { kapSil: false }) }); }
  /** Seçime girebilecek her şey */
  hepsiniSec() { this.tool('sec'); const k = this.kapsam('sec'); this.sel = new Set(this.visible().filter((e) => k(e) && e.k !== 'img').map((e) => e.id)); this.changed('ustte'); }

  /* ---- katmanlar ---- */
  private get kat(): Kat { return (this.viewRev && this.revEls.get(this.viewRev)?.kat) || this.canliKat; }
  /** Çizim sırasıyla bütün alt katmanlar */
  get layers() { return this.kat.layers; } /** Ana katmanlar ve içindekiler */ get gruplar() { return this.kat.gruplar; }
  grup(id: string) { const k = this.kat; return k.gruplar.find((g) => g.id === id) ?? k.gruplar.find((g) => g.id === this.layer(id).grup) ?? k.gruplar[0]; }
  /** Ana katmana çizilen nesnenin gerçekten yazıldığı alt katman */
  yazKat(id: string) { const g = this.kat.gruplar.find((x) => x.id === id); return g ? g.ac : id; }
  private hamKat({ id, name, o, vis, lock, op, g, tek, ac, ilk, v0, o0 }: Partial<HamKatman> & { id: string }): HamKatman { const e = this.kat.ham.get(id), y = { name, o, vis, lock, op, tek, ac, ilk, v0, o0 }; return { k: 'layer', name: id, o: 99, vis: 1, lock: 0, op: 1, ...e, ...Object.fromEntries(Object.entries(y).filter(([, v]) => v !== undefined)), ...(g ? { g } : {}), id }; }
  /** Katmanın verilen ayarlarını değiştirir. Açık revizyonda yalnız görünüş değişir, kayda girmez. */
  setLayer(...l: (Partial<HamKatman> & { id: string })[]) {
    if (!this.prop) return; const y = l.map((q) => this.hamKat(q)); if (!this.viewRev) { this.commit(y as any, false); return; }
    const r = this.revEls.get(this.viewRev)!; r.kat = katKur([...r.kat.ham.values(), ...y] as any); this.modN++; this.geoN++; this.changed('icerik');
  }
  private sonO(l: HamKatman[]) { return Math.max(0, ...l.map((x) => x.o)) + 10; }
  addLayer(name: string) { const id = rid(6); this.setLayer({ id, name, o: this.sonO([...this.kat.ham.values()].filter((l) => !l.g)) }); this.setPrefs({ kat: id }); this.sonGrup = id; return id; }
  /** Alt katmana geçer: tefriş ve duvarda ötekiler kapanır, yeni çizilen buraya yazılır */
  altSec(id: string) { const g = this.grup(id); /* başka katmana geçince eski katmandaki seçim bırakılır, yoksa aktif katman ona döner */ if (this.sel.size && this.els.some((e) => this.sel.has(e.id) && e.L !== id)) this.sel = new Set(); this.sonGrup = g.id; if (!SABIT.includes(g.id) && this.prefs.kat !== g.id) this.setPrefs({ kat: g.id }); this.setLayer({ id: g.id, ac: id, vis: 1, ...(!g.tek && id === g.id ? { v0: 1 } : {}) }, ...(!g.tek && id !== g.id ? [{ id, vis: 1 as const }] : [])); }
  /** Katmana dokununca her şey onun olur: kalem oraya çizer, seçim ve silgi orada çalışır. Elde başka katmanın aracı varsa kaleme dönülür. */
  katSec(gid: string, alt = this.grup(gid).ac) {
    const g = this.grup(gid), once = this.grup(this.cizKat).id; if (g.id === 'altresim') return; if (once !== g.id) this.onceKat = once; this.altSec(alt); if (this.prefs.kat !== g.id) this.setPrefs({ kat: g.id });
    if (this.grup(this.aktifKat).id !== g.id) this.tool(this.prefs.son.ciz ?? 'kalem');
  }
  /** Kalemin bir önceki katmanı */ private onceKat = '';
  /** Aktif katman gizlenince kalem bir önceki görünen katmana döner: gizli katmana çizmeye kalkılmaz */
  katGoster(gid: string, vis: 0 | 1) {
    const g = this.grup(gid), aktif = this.grup(this.aktifKat).id === g.id; this.setLayer({ id: g.id, vis }); if (vis || !aktif || g.id !== this.grup(this.cizKat).id) return;
    const o = this.gruplar.find((x) => x.id === this.onceKat && x.id !== g.id && x.vis && !x.lock); if (o) { this.sonGrup = o.id; this.sel = new Set(); this.setPrefs({ kat: o.id }); }
  }
  altGoster(id: string, vis: 0 | 1) { const g = this.grup(id); if (g.tek) { if (vis) this.altSec(id); return; } this.setLayer(id === g.id ? { id, v0: vis } : { id, vis }); }
  /** Gizli ya da kilitli katmanı çizilebilir yapar */
  katAc(id: string) { const g = this.grup(id); this.setLayer({ id: g.id, vis: 1, lock: 0, ...(g.tek ? { ac: id } : id === g.id ? { v0: 1 } : {}) }, ...(id !== g.id ? [{ id, vis: 1 as const, lock: 0 as const }] : [])); }
  /** Katmana çizilebilir mi; değilse nedenini söyler ve açmayı önerir */
  cizilir(id: string) { const L = this.layer(id); if (L.vis && !L.lock) return true; this.toast(`“${L.name}” katmanı ${L.vis ? 'kilitli' : 'gizli'}. Çizmek için katmanı aç.`, 'hata', { ad: 'Aç', f: () => this.katAc(id) }); return false; }
  /** Gruba boş ya da açık olanın kopyasıyla alt katman ekler ve ona geçer. Kopya BIM bağını korur: aynı nesnenin başka yeridir. */
  altEkle(gid: string, kopya = false, ad?: string) {
    if (this.readonly) return ''; const g = this.grup(gid), id = g.id + '~' + rid(6), l = [...this.kat.ham.values()].filter((x) => x.id !== g.id && this.layer(x.id).grup === g.id); let z = this.zTop();
    const k = kopya ? this.hepsi.filter((e) => e.L === g.ac).map((e) => ({ ...e, id: rid(), L: id, z: z++ })) : []; this.sonGrup = g.id; if (!SABIT.includes(g.id)) this.setPrefs({ kat: g.id });
    this.commit([this.hamKat({ id, name: ad ?? siradakiAd(g), o: this.sonO(l), g: g.id }), this.hamKat({ id: g.id, ac: id, vis: 1 }), ...k] as any); return id;
  }
  altAd(id: string, ad: string) { const g = this.grup(id); this.setLayer(id === g.id && g.yaprak.length > 1 ? { id, ilk: ad } : { id, name: ad }); }
  /** Alt katmanı ya da kullanıcının ana katmanını içindekilerle siler; tek adımda geri alınır */
  katSil(id: string) {
    const g = this.grup(id), y = g.yaprak.find((x) => x.id === id)!; if (this.readonly || (g.yaprak.length < 2 && SABIT.concat('eskiz').includes(id))) return; if (this.layer(id).lock) { this.toast(`“${y.ad}” kilitli.`, 'hata'); return; }
    const sil = (L: string) => this.hepsi.filter((e) => e.L === L).map((e) => ({ id: e.id, k: e.k, x: 1 })), out: any[] = sil(id);
    // İlk alt katman silinince yerine sonraki geçer: ana katmanın kimliği durur
    const i = g.yaprak.indexOf(y), n = g.yaprak[i ? i - 1 : 1];
    if (id === g.id && n) { out.push(...this.hepsi.filter((e) => e.L === n.id).map((e) => ({ ...e, L: id })), { id: n.id, k: 'layer', x: 1 }, this.hamKat({ id, ilk: n.ad, o0: this.kat.ham.get(n.id)!.o, v0: n.acik ? 1 : 0, ac: g.ac === n.id ? id : g.ac })); }
    else { out.push({ id, k: 'layer', x: 1 }); if (g.ac === id && id !== g.id) out.push(this.hamKat({ id: g.id, ac: n.id })); }
    this.commit(out); this.toast(`${y.ad} silindi.`, undefined, { ad: 'Geri al', f: () => this.undo() });
  }
  /** Kullanıcının katmanını başka bir ana katmanın içine alır; null: gruptan çıkarır */
  grupla(id: string, gid: string | null) { const l = (gid ? this.grup(gid).yaprak : this.gruplar).filter((x) => x.id !== id); this.katTasi(id, gid, l.at(-1)?.id ?? null); }
  /** Taşınabilir mi: yerleşik katmanlar yalnız sıralanır, altlık görseli hep en alttadır, yerleşim tefrişin içinde kalır */
  katGirer(id: string, gid: string | null) { const g = this.grup(id).id; if (id === 'altresim' || gid === 'altresim') return false; if (id === g) return gid === null || gid === g || !(SABIT.includes(id) || id === 'eskiz'); return gid === g || !(g === 'tefris' && id.startsWith('tefris~')); }
  /** Katmanı `alt` katmanının hemen üstüne koyar (null: en alta); gid başkaysa o gruba girer, null ise gruptan çıkar. Tek adımda geri alınır. */
  katTasi(id: string, gid: string | null, alt: string | null) {
    /* sürüklerken başka cihaz silmiş olabilir */ const varMi = (x: string | null) => x === null || this.kat.ham.has(x); if (this.readonly || !varMi(id) || !varMi(gid) || !varMi(alt) || !this.katGirer(id, gid)) return; const G = gid ? this.grup(gid) : null, ham = this.kat.ham, l = (G ? G.yaprak : this.gruplar).map((x) => x.id).filter((x) => x !== id), i = alt === null ? Math.max(0, l.indexOf('altresim') + 1) : l.indexOf(alt) + 1;
    const ilk = Math.min(0, ...l.filter((x) => x !== gid).map((x) => ham.get(x)!.o)) - 10, o = (x: string) => (x === gid ? ham.get(x)!.o0 ?? ilk : ham.get(x)!.o), a = i ? o(l[i - 1]) : null, b = i < l.length ? o(l[i]) : null, y = a === null ? (b ?? 20) - 10 : b === null ? a + 10 : (a + b) / 2, m = new Map<string, any>();
    const yaz = (x: string, v: number) => { const { g: g0, ...k } = m.get(x) ?? this.hamKat({ id: x }), eski = this.layer(x).grup; m.set(x, x === gid ? { ...k, o0: v } : { ...k, ...(x === id ? { g: gid ?? '' } : eski !== x ? { g: eski } : /* gruptan çıkarılmış olduğu unutulmasın */ g0 === '' ? { g: '' } : {}), o: v }); };
    if ((a !== null && y <= a) || (b !== null && y >= b)) [...l.slice(0, i), id, ...l.slice(i)].forEach((x, n) => yaz(x, (n + 1) * 10)); else { yaz(id, y); /* grubun kendi çiziminin altına inen varsa onun da yeri yazılır */ if (gid && l[i] === gid && ham.get(gid)!.o0 === undefined) yaz(gid, b!); }
    // Kalem bu katmandaysa yeni yerinde de oraya çizer
    const cizilen = this.cizKat === id && this.layer(id).grup !== (gid ?? id); if (cizilen && gid && !SABIT.includes(gid)) m.set(gid, { ...(m.get(gid) ?? this.hamKat({ id: gid })), ac: id }); this.commit([...m.values()], true); if (cizilen && !gid) { this.sonGrup = id; this.setPrefs({ kat: id }); }
  }
  /** Son çalışılan ana katman: seçim ve silgi elindeyken de aktif katman bellidir */ sonGrup = 'eskiz';
  /** Şimdi çizilse nereye yazılacağı; nesne seçiliyse onun katmanı */
  get aktifKat(): string {
    const t = this.prefs.tool; if (this.sel.size) { const l = new Set(this.els.filter((e) => this.sel.has(e.id)).map((e) => e.L)); if (l.size === 1) { const [q] = l; this.sonGrup = this.layer(q).grup; return q; } }
    const g = this.place || t === 'tefris' ? 'tefris' : t === 'duvar' || t === 'olcu' ? 'yapi' : t === 'not' ? 'notlar' : ['sec', 'el', 'silgi', 'kalibre'].includes(t) ? null : this.grup(this.cizKat).id; if (g) this.sonGrup = g; return this.yazKat(this.kat.gruplar.some((x) => x.id === this.sonGrup) ? this.sonGrup : 'eskiz');
  }

  get geometry() { const b = this.kagit ? null : this.base, k = [b, this.geoN]; if (!this.geo || k.some((v, i) => v !== this.geoKey[i])) { this.geoKey = k; const e = acikta(this.els, this.kat); this.geo = { faces: wallFaces(b, e), axes: wallAxes(b, e), snap: snapPoints(b, e) }; } return this.geo; }
  /** Ekranda ve çıktıda görünen altlık: plan, yüzeyde görünüş */
  get altlik() { return this.kagit ? (this.prefs.baseGor ? this.gorunus : null) : this.prefs.baseGor ? this.base : null; }

  /* ---- yüzeyler ---- */
  /** Planın 3B karşılığı. kes: duvarların kesildiği yükseklik, 0 tam boy */
  model(kes = 0): KesitliModel {
    const { baseGor, baseVis: v } = this.prefs, b = baseGor ? this.base : null, k = [b, this.modN, this.viewRev, this.katH, v.duvar, v.tefris, v.mekan], e = this.modeller.get(kes), l = this.kesitKayit, ek = l.map((q) => q.id + q.c.join()).join('|'), ayni = !!e && k.every((x, i) => x === e.k[i]); if (e && ayni && e.ek === ek && e.b === this.base) return e.s;
    const m = ayni ? e!.m : modelKur(b && { ...b, ...(v.duvar ? {} : { walls: [], columns: [], openings: [], stairs: [], solids: undefined }) }, this.gorunen().filter((x) => !x.yz || govdeli(x)), { h: this.katH, kes, tefris: v.tefris, yuzeyler: this.yuzler.values() }), s = kesitliModel(m, this.base, l); this.modeller.set(kes, { k, m, ek, b: this.base, s }); return s;
  }

  /* ---- kuzey ve yer ---- */
  get gunesKayit(): GunesRec | undefined { const p = this.prefs.route.project; return p ? this.rec<GunesRec>(gunesKimlik(p)) : undefined; }
  get kuzey() { return this.gunesKayit?.kuzey ?? 0; }
  get yer(): Yer { return this.gunesKayit?.yer ?? YERLER[0]; }
  /** Bütün paftalarda ve cihazlarda ortaktır */
  yerYaz(o: { kuzey?: number; yer?: Yer }) { const p = this.prefs.route.project; if (!p) return; this.put([{ id: gunesKimlik(p), k: 'gunes', project: p, kuzey: acisi(o.kuzey ?? this.kuzey), yer: o.yer ?? this.yer }]); this.changed('icerik'); }

  /* ---- kesitler ve görünüşler ---- */
  private wsN = 0; private kesK: { k: unknown[]; l: KesitRec[] } | null = null;
  private get kesitKayit() { const s = this.prefs.route.sheet, k = [this.repo.get('ws'), this.wsN, s]; if (!this.kesK || k.some((v, i) => v !== this.kesK!.k[i])) this.kesK = { k, l: live<KesitRec>(this.ws, 'kesit').filter((r) => r.sheet === s).sort((a, b) => a.ad.localeCompare(b.ad, 'tr') || (a.id < b.id ? -1 : 1)) }; return this.kesK.l; }
  /** Paftanın bütün kesitleri: BIM'de tanımlılar, hazır iki kesit ve çizilenler */
  get kesitler(): Kesit[] { return this.model(0).kesit; }
  get cepheler(): Cephe[] { return this.model(0).cephe; }
  /** Modeli şu an kesenler */
  get acikKesitler(): Kesit[] { const v = this.prefs.kesitAcik; return v.length ? this.kesitler.filter((k) => !k.gor && v.includes(this.kesAnah(k.id))) : []; }
  /** Açık kesitlerin plandaki çizgisi. 3B modeli kurulmaz: plan çizimi hızlı kalsın */
  get kesitIzleri(): BSection[] { if (!this.prefs.kesitAcik.length) return []; const B = this.planKutu(); return this.kesitKayit.filter((k) => Math.abs(k.n[2]) < 0.7 && this.kesitAcikMi(k.id.split(':').at(-1)!)).map((k) => { const u: XY = [-k.n[1], k.n[0]], s = [[B[0], B[1]], [B[2], B[1]], [B[2], B[3]], [B[0], B[3]]].map((p) => p[0] * u[0] + p[1] * u[1]), c = k.o[0] * k.n[0] + k.o[1] * k.n[1], P = (t: number): XY => [k.n[0] * c + u[0] * t, k.n[1] * c + u[1] * t]; return { guid: k.id, name: k.ad, a: P(Math.min(...s) + 20), b: P(Math.max(...s) - 20), look: [-k.n[0], -k.n[1]] }; }); }
  /** Hazır kesitlerin adı her paftada aynıdır: açık olanlar pafta ile birlikte tutulur */
  private kesAnah = (id: string) => (this.prefs.route.sheet ?? '') + ':' + id;
  kesitAc(id: string, v = !this.kesitAcikMi(id)) { /* açılan hazır kesitin yeri yazılır: planda çizgisi görünür, plan değişince kaymaz */ if (v && !this.viewRev && SABIT_KESIT.includes(id) && !this.kesitKayit.some((r) => r.id === this.kesAnah(id))) { const h = this.kesitler.find((q) => q.id === id); if (h) this.kesitYaz(h, false); } const k = this.kesAnah(id), l = this.prefs.kesitAcik.filter((x) => x !== k); this.setPrefs({ kesitAcik: v ? [...l, k].slice(-60) : l }, 'icerik'); }
  kesitAcikMi(id: string) { return this.prefs.kesitAcik.includes(this.kesAnah(id)); }
  /** Kesiti yazar; hazır kesit yerinden oynatılınca kaydı olur */
  kesitYaz(k: Omit<Kesit, 'id'> & { id?: string }, geriAl = true): string { const s = this.prefs.route.sheet; if (!s || this.kesitKilitli()) return ''; const id = k.id ?? rid(), R = (p: XYZ): XYZ => p.map((q) => Math.round(q * 1e5) / 1e5 || 0) as XYZ; this.kesitIsle({ id: SABIT_KESIT.includes(id) ? s + ':' + id : id, k: 'kesit', sheet: s, ad: k.ad, o: R(k.o), n: R(k.n), ...(k.der ? { der: k.der } : {}) }, geriAl); return id; }
  /** Eski revizyona bakarken kesit oynamaz */
  kesitKilitli() { if (!this.viewRev) return false; this.toast('Eski revizyona bakıyorsun; kesitler burada değişmez.'); return true; }
  /** Kesitin yeri de geri alınır: önerinin adımlarıyla aynı sırada durur */
  private kesitIsle(r: Omit<KesitRec, 'c'>, geriAl = true): Adim { const eski = this.repo.get('ws')!.get(r.id) ?? ({ id: r.id, k: r.k, x: 1 } as Rec), adim: Adim = [[eski], this.put([r])], d = this.prop && docOf(this.prop.id); if (geriAl && d) { const h = this.hist.get(d) ?? { undo: [], redo: [] }; this.hist.set(d, h); h.undo.push(adim); if (h.undo.length > 200) h.undo.shift(); h.redo = []; } this.changed('icerik'); return adim; }
  kesitSil(id: string) { const r = this.kesitKayit.find((k) => k.id === id || k.id.endsWith(':' + id)); if (!r || this.kesitKilitli()) return; const h = this.model(0).hazir.find((k) => k.id === id); if (h && this.kesitAcikMi(id)) { this.kesitYaz(h); return; }
    this.kesitAc(id, false); const { c: _c, ...o } = r, adim = this.kesitIsle({ ...o, x: 1 }); if (r.id === id) this.toast(`Kesit ${r.ad} silindi.`, undefined, { ad: 'Geri al', f: () => { if (this.prop && this.hist.get(docOf(this.prop.id))?.undo.at(-1) === adim) this.undo(); else { this.restore(r.id); this.kesitAc(id, true); this.changed('icerik'); } } }); }
  /** Hazır kesit bugünkü hazır yerinde değil mi */
  kesitOynak(id: string) { const r = this.kesitKayit.find((k) => k.id.endsWith(':' + id)), h = r && this.model(0).hazir.find((k) => k.id === id); return !!r && !!h && (r.n.some((v, i) => Math.abs(v - h.n[i]) > 1e-3) || Math.abs(r.n.reduce((t, v, i) => t + v * (r.o[i] - h.o[i]), 0)) > 0.5); }
  /** Kayıtlı bakışlar */
  get bakislar(): BakisRec[] { const s = this.prefs.route.sheet; return live<BakisRec>(this.ws, 'bakis').filter((k) => k.sheet === s).sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1)); }
  bakisYaz(b: Omit<BakisRec, 'c' | 'k' | 'sheet' | 'id'> & { id?: string }): string { const s = this.prefs.route.sheet; if (!s) return ''; const id = b.id ?? rid(); this.put([{ ...b, id, k: 'bakis', sheet: s }]); this.changed(); return id; }
  /** Bakışla birlikte üstündeki aydınger de gider; ikisi birden geri gelir */
  bakisSil(b: BakisRec) {
    const y = this.aydId(b.id), l = this.readonly ? [] : this.hepsi.filter((e) => e.yz === y && this.editable(e)), kayit = this.repo.get('ws')!.get(b.id); if (kayit) this.put([{ ...kayit, x: 1 }]); if (l.length) this.commit(l.map((e) => ({ id: e.id, k: e.k, x: 1 }) as any)); this.changed(l.length ? 'icerik' : undefined);
    this.toast(`${b.ad}${l.length ? ' ve aydıngeri' : ''} silindi.`, undefined, { ad: 'Geri al', f: () => { if (kayit) this.restore(b.id); if (l.length) this.commit(l.map(({ c: _c, ...e }) => e as any)); this.changed(l.length ? 'icerik' : undefined); } });
  }
  /* ---- bakışa aydınger ---- */
  /** Bakışın üstüne serilen kâğıdın kimliği */
  aydId = (bakis: string) => yuzeyKimligi(aydRef(bakis), 0);
  aydCizili(bakis: string) { const y = this.aydId(bakis); return this.gecerli.some((e) => e.yz === y); }
  /** Kayıtlı bakışlar, sonda da bakışı silinmiş ama bu öneride çizimi duran aydıngerler */
  get bakisListe(): BakisSatir[] {
    const l = this.bakislar, dolu = new Set(this.gecerli.flatMap((e) => (e.yz ? [e.yz] : []))), v = new Set(l.map((b) => aydRef(b.id))), s = this.prefs.route.sheet ?? '';
    return [...l.map((b) => ({ ...b, cizili: dolu.has(this.aydId(b.id)) })), ...[...this.yuzler.values()].filter((y) => y.kam && !v.has(y.ref) && dolu.has(y.id)).map((y): BakisSatir => ({ ...y.kam!, id: y.ref.slice(2), k: 'bakis', c: y.c, sheet: s, ad: y.ad, at: 0, cizili: true, oksuz: true }))];
  }
  /** Kayıtlı bakışta görünen yapı: o andaki kesitleri ve duvar boyuyla */
  bakisModeli(k: Kam): Model { const l = this.kesitler.filter((q) => !q.gor && k.kesit?.includes(q.id) && (!k.goz || Math.abs(q.n[2]) < 0.7)), m = this.model(binaMi(this.base) || k.tam || k.goz || l.length ? 0 : ALCAK); return l.length ? kesModel(m, l, !!k.dilim) : m; }
  yuzey(id: string | null | undefined): Yuzey | undefined { return id ? this.yuzler.get(id) ?? this.aday.get(id) : undefined; }
  /** Yüzeyi tanıtır; kaydı ilk çizgiyle yazılır, bakılıp geçilen yüzey iz bırakmaz. Aynı yüz ve kaydırma her cihazda aynı kimliği alır. */
  yuzeyAday(ref: string, ad: string, d: Duzlem, kay = 0, en?: number, kam?: Kam): string { const { id, ref: r } = yuzeyBul(this.model(0), this.yuzler, ref, kay); if (!this.yuzler.has(id)) { const R = (a: XYZ): XYZ => a.map((q) => Math.round(q * 1e6) / 1e6) as XYZ; this.aday.set(id, { id, k: 'yuzey', c: [0, ''], ad, ref: r, o: R(d.o), u: R(d.u), v: R(d.v), ...(d.ser ? { ser: { q: d.ser.q.flat().map(r1), ...(d.ser.iki ? { iki: 1 as const } : {}) } } : {}), ...(kay ? { d: kay } : {}), ...(en !== undefined ? { en: r1(en) } : {}), ...(kam ? { kam } : {}) }); } return id; }
  /** Yüzeyin bugünkü düzlemi */
  duzlem(id: string): Duzlem | null { const y = this.yuzey(id); return y ? yuzeyDuzlemi(this.model(0), y) : null; }
  /** Karşıdan bakış: yüzey kâğıt olur, plan araçları onun üstünde çalışır. null plana döner. */
  kagitAc(id: string | null) {
    if (id === this.kagit || (id && !this.yuzey(id))) return; this.kagit = id; this.sel = new Set(); this.edit = null; this.els = this.hepsi.filter(this.kagitta); this.geoN++; if (id && PLANDA.includes(this.prefs.tool)) this.tool('kalem'); else if (id) this.place = null; this.changed('sayfa');
  }
  /** Planı ayağa kaldırır ya da yatırır */
  uzay(v = !this.uc) { if (v === this.uc) return; this.uc = v; if (!v) this.kagitAc(null); this.edit = null; this.sel = new Set(); this.changed('ustte'); }
  /** Karşıdan bakılan yüzeyin çevresi: boşluklar, döşeme ve tavan, önündeki eşya, kesilen duvarlar */
  get gorunus(): BaseModel | null { const y = this.yuzey(this.kagit); if (!y) return null; const m = this.model(0), k = [y, m]; if (this.gor && k.every((v, i) => v === this.gor!.k[i])) return this.gor.m; const b = this.gorunusu(y); this.gor = { k, m: b }; return b; }
  /** Açık görünüş ya da kesitte, arkadaki duvarların üstüne çizilmiş olanlar */
  get yansiyan(): El[] { const y = this.yuzey(this.kagit); if (!y || !cizimYuzu(y.ref) || !this.prefs.baseGor) return []; const m = this.model(0), k = [y, m, this.tum, this.layers]; if (this.yan && k.every((v, i) => v === this.yan!.k[i])) return this.yan.l; const d = this.duzlem(y.id), l = d ? yansiyanlar(this.gorunen().filter((e) => e.yz !== y.id), d, m, (yz) => this.duzlem(yz), y.ref.startsWith('k:')) : []; this.yan = { k, l }; return l; } private yan: { k: unknown[]; l: El[] } | null = null;
  gorunusu(y: Yuzey): BaseModel {
    const m = this.model(0), yuz = m.bul.has(y.ref) && !cizimYuzu(y.ref), D = yuzeyDuzlemi(m, y);
    // Kesit, dış görünüş ve havada duran düzlem: arkasında görünen her şey, gizli çizgiler ayıklanmış
    if (!yuz) { const k = m.kesit.find((q) => kesitRef(q) === y.ref), g = gorunusTam(m, D, { der: k?.der, kes: !y.ref.startsWith('g:') || !!y.d }); return { ...emptyBase(y.ad, 'MYND Eskiz'), gor: g, lines: [...g.parca.filter((q) => q.t === 'kesit').map((q) => ({ l: q.t, p: q.p.flat(), closed: 1 as const })), ...[...g.kalin, ...g.cizgi, ...g.ince].map((q) => ({ l: 'yuz', p: q.flat() }))] }; }
    const g: NonNullable<BaseModel['gor']> = D.ser ? acilim(m, y.d ? otele(D, -y.d) : D) : m.govde?.length && Math.abs(normal(D)[2]) < 0.7 ? gorunusTam(m, otele(D, 130), { der: 170 + Math.max(0, y.d ?? 0) }) : gorunusCiz(m, D, 130, Math.max(0, y.d ?? 0)); /* kaydırılmış yüzeyde asıl duvar arkada görünür */ if (yuz && y.d && !D.ser) g.cizgi.push(...gorunusCiz(m, otele(D, -y.d), 0, 0).cizgi); const b: BaseModel = { ...emptyBase(y.ad, 'MYND Eskiz'), gor: g, lines: [...g.parca.map((q) => ({ l: q.t, p: q.p.flat(), closed: 1 as const })), ...[...(g.kalin ?? []), ...g.cizgi].map((q) => ({ l: 'yuz', p: q.flat() }))] }; return b;
  }
  /** Yüzeylere çizilenler; hepsi: gizli katmanlar da. Yüzler, ekranda gizli duvar ve tefrişle birlikte aranır. */
  yuzeyOzeti(hepsi = false): YuzeyOzet[] { const ad = new Map(this.bakislar.map((b) => [aydRef(b.id), b.ad])), bul = new Map<string, Model>(); return this.yuzeyOzetiHam(hepsi).map((y) => { const k = y.kam; if (!k) return y; const a = JSON.stringify([k.kesit, k.dilim, k.tam, k.goz]), m = bul.get(a) ?? this.bakisModeli(k); bul.set(a, m); return { ...y, ad: ad.get(this.yuzey(y.id)!.ref) ?? y.ad, degen: new Map(y.els.map((e) => [e.id, degenler(m, k, e)])) }; }).sort((a, b) => +!!a.kam - +!!b.kam); }
  private yuzeyOzetiHam(hepsi: boolean) { const l = (hepsi ? this.gecerli : this.gorunen()).filter((e) => e.yz), { baseGor: g, baseVis: v } = this.prefs; return l.length ? yuzeyOzetleri(g && v.duvar && v.tefris && this.gruplar.every((x) => x.vis && x.yaprak.every((q) => q.acik || x.tek)) ? this.model(0) : kesitliModel(modelKur(this.base, this.gecerli.filter((x) => !x.yz || govdeli(x)), { h: this.katH, kes: 0, tefris: true, yuzeyler: this.yuzler.values() }), this.base, this.kesitKayit), this.yuzler.values(), l, (p) => odaBul(this.base, p)) : []; }
  /** Yakalamanın baktığı yerler: görünen çizimler ve açıksa altlığın görünen parçaları */
  get yakalama() {
    const { snapBase, baseVis: v } = this.prefs, k = [this.altlik, this.geoN, snapBase, v]; if (this.yak && k.every((x, i) => x === this.yakKey[i])) return this.yak; this.yakKey = k;
    const b = snapBase && this.altlik ? { ...this.altlik, ...(v.duvar ? {} : { walls: [], columns: [], openings: [], stairs: [], rooms: [] }), ...(v.cizgi ? {} : { lines: [] }) } : null, e = this.visible(); return (this.yak = { faces: wallFaces(b, e), axes: wallAxes(b, e), snap: snapPoints(b, e) });
  }
  /** Kalem, çizgi ve alanın yazıldığı katman: silinmiş ya da başka öneride kalmış katman yerine Eskiz */
  get cizKat() { const K = this.prefs.kat, k = this.layers.find((l) => l.id === K)?.grup; return this.yazKat(k && (!SABIT.includes(k) || (k === K && k !== 'altresim')) ? k : 'eskiz'); }
  /** Paftanın açılış alanı */
  home(): Box { if (this.kagit) { const g = this.gorunus?.gor, e = elsBox(this.shown), q = g ? boxOf([...g.parca.flatMap((x) => x.p), ...(g.kalin ?? []).flat(), ...g.cizgi.flat()]) : e, y = this.yuzey(this.kagit), r = y && bugunkuYuz(this.model(0), y)?.key, f = r ? parcalari(this.model(0), r).flat() : undefined, k = f?.length ? boxOf(f) : boxOk(q) ? q : e, t = boxOk(e) ? (boxOk(k) ? boxUnion(k, e) : e) : k; return boxOk(t) ? boxGrow(t, 40) : [-200, -20, 200, 320]; }
    let b = this.sheet?.box; if (b && boxOk(b)) return b; b = this.base ? baseBox(this.base) : elsBox(this.shown); if (this.base && this.shown.length) { const e = elsBox(this.shown); if (boxOk(e)) b = boxOk(b) ? boxUnion(b, e) : e; } return boxOk(b) ? boxGrow(b, Math.max(20, (b[2] - b[0]) * 0.02)) : [-300, -200, 300, 200]; }

  private planKutu(): Box { const k = this.kagit; this.kagit = null; try { return this.home(); } finally { this.kagit = k; } }
  image(h: string): CanvasImageSource | null {
    const i = this.images.get(h); if (i && i !== 'bekle') return i; if (i === 'bekle') return null; this.images.set(h, 'bekle');
    void this.repo.getBlob(h).then(async (b) => { if (!b) { setTimeout(() => { this.images.delete(h); this.changed('icerik'); }, 4000); return; } this.images.set(h, await imgLoad(b)); this.changed('icerik'); }).catch(() => this.images.set(h, null)); return null;
  }

  /* ---- içerik değişikliği, geri al ---- */
  zTop() { return this.hepsi.reduce((m, e) => Math.max(m, e.z), 0) + 1; }
  /** Kayıtları yazar; silmek için x:1 gönder */
  commit(recs: (Partial<PropRec> & { id: string; k: string })[], undoable = true) {
    const p = this.prop; if (!p || this.viewRev || !recs.length) return; const d = docOf(p.id), m = this.repo.get(d); if (!m) return;
    // Yüzeyin kaydı ilk çizgiyle, geri alınmaz olarak yazılır: bir cihazın geri alması öbürünün çizimini yüzeysiz bırakmaz
    for (const y of new Set(recs.map((r) => (r.x ? undefined : (r as El).yz)))) { const a = y && !this.yuzeyler.has(y) ? this.aday.get(y) : undefined; if (a) { const { c: _c, ...k } = a; this.repo.commit(d, [k]); this.aday.delete(y!); } }
    const before = recs.map((r) => m.get(r.id) ?? ({ id: r.id, k: r.k, x: 1 } as Rec));
    const out = this.repo.commit(d, recs.map((r) => (r.x ? { id: r.id, k: r.k, x: 1 } : r)) as any);
    if (undoable) { const h = this.hist.get(d) ?? { undo: [], redo: [] }; this.hist.set(d, h); h.undo.push([before, out]); if (h.undo.length > 200) h.undo.shift(); h.redo = []; }
  }
  add(e: NewEl): string { if (this.kagit && (e.k === 'wall' || (e.k === 'furn' && !this.siluetMi(e.f)))) { this.planaCagir(); return ''; } const id = rid(); this.commit([{ z: this.zTop(), ...(this.kagit ? { yz: this.kagit } : {}), ...(e as object), L: this.yazKat(e.L as string), id } as any]); return id; }
  /** Merdivenin çıkacağı yükseklik: BIM'den gelen kat yüksekliği, yoksa son kullanılan */
  get katH() { const h = this.base?.level.height; return h && h > 150 && (h < 1500 || binaMi(this.base)) ? r1(h) : this.prefs.merH; }
  /** Kütüphaneden plana gelecek nesne */
  tefrisYeni(t: Item, at: XY, r: number): Furn { const f: Furn = { id: '', k: 'furn', c: [0, ''], L: 'tefris', z: 0, f: t.id, at, r, w: t.w, d: t.d }; return merdivenMi(t.id) ? merdivenYeni(f, t.id, this.katH) : f; }
  /** Tefrişi yerinde başka boya ya da türe çevirir; tek geri alma adımı */
  degistir(ids: Iterable<string>, u: Uye | ((f: Furn) => Uye | null)) {
    const l = new Set(ids), out: any[] = []; let els = this.visible(), sik = 0, san = 0; for (const e of this.els) { if (!l.has(e.id) || e.k !== 'furn' || !this.editable(e)) continue; const h = typeof u === 'function' ? u(e) : u; if (!h) continue; const c = cevir(e, h, els, this.base, this.katH), y = c.yeni; sik = Math.max(sik, c.sikisik); san += c.silinen.length; const at = new Set(c.silinen.map((s) => s.id)); els = els.filter((x) => !at.has(x.id)).map((x) => (x.id === e.id ? y : x)); out.push(y, ...c.silinen.map((s) => ({ id: s.id, k: s.k, x: 1 }))); }
    if (!out.length) return; this.commit(out); if (sik > 3) this.toast(`Yer dar: ${sik} cm çakışıyor.`); else if (san) this.toast(`Çevredeki ${san} sandalye masaya katıldı.`);
  }
  del(ids: Iterable<string>) { const m = new Map(this.hepsi.map((e) => [e.id, e])); const r = [...ids].map((i) => m.get(i)).filter((e): e is El => !!e && this.editable(e)); this.commit(r.map((e) => ({ id: e.id, k: e.k, x: 1 }) as any)); this.sel = new Set(); this.changed('ustte'); }
  private step(from: 'undo' | 'redo', to: 'undo' | 'redo') {
    const p = this.prop; if (!p || this.viewRev) return; const d = docOf(p.id), h = this.hist.get(d), s = h?.[from].pop(); if (!h || !s) return; const [before, after] = s, kes = after[0]?.k === 'kesit', yer = kes ? 'ws' : d, m = this.repo.get(yer)!;
    // Bu sırada başka cihaz aynı nesneyi değiştirdiyse onun değişikliği korunur
    const ok = after.map((a, i) => [a, before[i]] as const).filter(([a]) => { const c = m.get(a.id)?.c; return !!c && cmpClock(c, a.c) === 0; });
    if (ok.length) { const out = this.repo.commit(yer, ok.map(([, b]) => { const { c: _c, ...r } = b; return r; })); h[to].push([ok.map(([a]) => a), out]);
      // Geri yazılan kayıt yeni saat alır; aynı nesnenin öteki adımları bu saati tanımalı, yoksa zincir kopar
      const eski = new Map(ok.flatMap(([, b], i) => (b.c ? [[b.id, [b.c, out[i]]] as const] : []))); for (const l of [h.undo, h.redo]) for (const adim of l) adim[1] = adim[1].map((a) => { const y = eski.get(a.id); return y && a.c && cmpClock(a.c, y[0]) === 0 ? y[1] : a; }); }
    if (after.some((a) => isEl(a as PropRec) && !ok.some(([q]) => q.id === a.id))) this.toast('Başka cihazda değişen nesneler geri alınmadı.');
    else if (!this.uc && ok.some(([a]) => isEl(a as PropRec))) { const y = new Set(ok.filter(([a]) => isEl(a as PropRec)).map(([a, b]) => ((b.x ? a : b) as El).yz ?? null)); if (!y.has(this.kagit)) { const q = [...y][0]; this.toast(`${q ? (this.yuzey(q)?.ad ?? 'Yüzey') + ' üstündeki' : 'Plandaki'} son işlem ${from === 'undo' ? 'geri alındı' : 'yinelendi'}.`); } }
    // Geri gelen kesit açık gelir
    if (kes) { for (const [a, b] of ok) if (a.x && !b.x) this.kesitAc(a.id.split(':').at(-1)!, true); this.changed('icerik'); }
    // Duran nesne seçili kalır: ölçü ayarlarken geri alınca panel kapanmaz
    if (this.sel.size) { const duran = new Set(this.els.map((e) => e.id)); this.sel = new Set([...this.sel].filter((i) => duran.has(i))); this.changed('ustte'); }
  }
  undo() { this.step('undo', 'redo'); } redo() { this.step('redo', 'undo'); }
  can(w: 'undo' | 'redo') { return !this.viewRev && !!this.prop && !!this.hist.get(docOf(this.prop.id))?.[w].length; }

  /* ---- revizyon ---- */
  async addRev(note: string) {
    const p = this.prop; if (!p) return; const recs = [...(this.repo.get(docOf(p.id))?.values() ?? [])].filter((r) => !r.x) as PropRec[], n = recs.filter(isEl).length;
    const hash = await this.repo.putBlob(JSON.stringify({ v: 1, recs } satisfies Snapshot), 'application/json'), no = Math.max(0, ...this.revs(p.id).map((r) => r.no)) + 1;
    const id = rid(); this.put([{ id, k: 'rev', prop: p.id, no, note, at: Date.now(), by: this.prefs.ad, hash, n }]); this.toast(`${this.revLabel(this.rec<Rev>(id)!)} kaydedildi.`, 'tamam'); return id;
  }
  async revContent(r: Rev): Promise<RevIc | null> { const s = await this.repo.getJson<Snapshot>(r.hash); return s?.v === 1 ? { kat: katKur(s.recs), els: s.recs.filter(isEl), yuz: new Map(live<Yuzey>(s.recs, 'yuzey').map((y) => [y.id, y])) } : null; }
  async openRev(r: Rev | null) { if (!r) { this.viewRev = null; if (this.kagit && !this.yuzey(this.kagit)) this.kagitAc(null); this.changed('icerik'); return; } const e = await this.revContent(r); if (!e) { this.toast('Bu revizyon henüz bu cihaza inmedi. Eşitleme bitince yeniden dene.', 'hata'); return; } this.revEls.set(r.id, e); if (this.kagit && !e.yuz.has(this.kagit)) this.kagitAc(null); this.viewRev = r.id; this.sel = new Set(); this.ghost = null; this.changed('icerik'); }
  async restoreRev(r: Rev) {
    const e = await this.revContent(r); if (!e) return; this.viewRev = null; const now = new Map(this.hepsi.map((x) => [x.id, x])), want = new Map(e.els.map((x) => [x.id, x])); this.commit([...e.yuz.values()].filter((y) => !this.yuzeyler.has(y.id)).map(({ c: _c, ...y }) => y), false);
    const kr = [...e.kat.ham.values()], ka = this.canliKat.ham; this.commit([...kr.filter((l) => JSON.stringify(l) !== JSON.stringify(ka.get(l.id))), ...[...ka.values()].filter((l) => l.g && !e.kat.ham.has(l.id)).map((l) => ({ id: l.id, k: 'layer', x: 1 }) as any), ...this.hepsi.filter((x) => !want.has(x.id)).map((x) => ({ id: x.id, k: x.k, x: 1 }) as any), ...e.els.filter((x) => { const y = now.get(x.id); return !y || cmpClock(x.c, y.c) !== 0; }).map(({ c: _c, ...x }) => x as any)]);
    this.toast(`Öneri ${this.prop?.name}, ${this.revLabel(r)} hâline döndü.`, 'tamam', { ad: 'Geri al', f: () => this.undo() });
  }
  async compare(k: { prop?: string; rev?: string } | null) {
    if (!k) { this.ghost = null; this.changed('icerik'); return; }
    if (k.rev) { const r = this.rec<Rev>(k.rev)!, e = await this.revContent(r); if (e) this.ghost = { ad: this.revLabel(r), els: acikta(e.els, e.kat) }; }
    else if (k.prop) { const p = this.oneri(k.prop)!, m = await this.repo.load(docOf(p.id)); this.ghost = { ad: 'Öneri ' + p.name, els: acikta([...m.values()].filter((r): r is El => !r.x && isEl(r as PropRec)), katKur(m.values())).sort((a, b) => a.z - b.z) }; }
    this.changed('icerik');
  }
  /** Önerinin planı; yüzeylere çizilenler girmez */
  async propEls(id: string): Promise<El[]> { const m = await this.repo.load(docOf(id)); return acikta([...m.values()].filter((r): r is El => !r.x && isEl(r as PropRec) && !(r as El).yz), katKur(m.values())); }
  /** Karşılaştırılan çizimin açık kâğıttaki bölümü */
  get golge(): El[] { return this.ghost?.els.filter(this.kagitta) ?? []; }

  /* ---- içe aktarma ---- */
  private async putBase(sheet: string, m: BaseModel, label: string, from: BaseRec['from']) {
    const hash = await this.repo.putBlob(JSON.stringify(m), 'application/json'); if (this.bases(sheet)[0]?.hash === hash) return false;
    this.put([{ id: rid(), k: 'base', sheet, hash, label, at: Date.now(), from }]); const s = this.rec<Sheet>(sheet); if (s?.base) { const { base: _b, ...o } = s; this.put([o]); } return true;
  }
  async importFile(f: File, hedef: 'yeni' | 'altlik' = 'yeni'): Promise<void> {
    const ad = f.name; if (f.size > 220e6) throw new Error('Dosya çok büyük (220 MB sınırı).');
    if (/^image\/(png|jpeg|webp)$/.test(f.type) || /\.(png|jpe?g|webp)$/i.test(ad)) return this.importImage(f);
    const buf = await f.arrayBuffer();
    if (/\.dwg$/i.test(ad)) throw new Error('DWG doğrudan açılmıyor. ZWCAD’den “DXF olarak kaydet” ile ver.');
    if (/\.dxf$/i.test(ad)) return this.importDxf(decodeDxf(buf), ad, hedef);
    const t = new TextDecoder().decode(buf); if (looksDxf(t)) return this.importDxf(t, ad, hedef);
    let j: any; if (/<script|<html/i.test(t.slice(0, 5000))) { j = legacyFromHtml(t); if (!j) throw new Error('Bu HTML dosyasında MYND eskiz verisi bulunamadı.'); } else { try { j = JSON.parse(t); } catch { throw new Error('Dosya okunamadı: ' + ad); } }
    if (isBimExchange(j)) return this.importBim(j); if (isLegacy(j)) return this.importLegacy(j); if (j?.format === 'mynd-eskiz-yedek') return this.importBackup(j);
    throw new Error('Bu dosya türü tanınmadı: ' + ad);
  }
  private target(): string { return this.project?.id ?? this.addProject('Adsız proje', '', null); }
  async importDxf(t: string, ad: string, hedef: 'yeni' | 'altlik') {
    const { model, skipped, birimsiz } = parseDxf(t, ad); let s = hedef === 'altlik' ? this.sheet?.id : undefined; const p = this.target();
    if (!s) { s = this.addSheet(p, model.level.name); await this.putBase(s, model, ad, 'dxf'); await this.addProp(s); } else { await this.putBase(s, model, ad, 'dxf'); await this.go(p, s, this.prop?.id); }
    const sk = Object.entries(skipped).map(([k, n]) => `${n} ${k}`).join(', '); this.toast(`${ad} altlık olarak açıldı (${model.lines.length} çizgi).${sk ? ' Çizilmeyenler: ' + sk + '.' : ''}`, 'tamam');
    if (birimsiz) this.toast('Dosyada birim yazmıyor; santimetre sayıldı.', undefined, { ad: 'Milimetreydi', f: () => void this.putBase(s!, parseDxf(t, ad, { scale: 0.1 }).model, ad, 'dxf').then(() => this.go(p, s, this.prop?.id)) });
  }
  async importBim(j: unknown) {
    const b = parseBim(j); let pr = this.allProjects().find((p) => b.project.code && p.code.toLocaleLowerCase('tr') === b.project.code.toLocaleLowerCase('tr')) ?? this.allProjects().find((p) => !b.project.code && p.name === b.project.name); const pid = pr?.id ?? this.addProject(b.project.name, b.project.code, null);
    /* elle verilen kuzey ve yer korunur */ { const g = this.rec<GunesRec>(gunesKimlik(pid)), { kuzey, yer } = b.project; if ((kuzey !== undefined || yer) && (!g || g.bim)) this.put([{ id: gunesKimlik(pid), k: 'gunes', project: pid, kuzey: kuzey ?? g?.kuzey ?? 0, yer: yer ?? g?.yer ?? YERLER[0], bim: 1 }]); }
    let first = '', yeni = 0, gun = 0, bina = 0; const elde = new Set<string>(), acik = this.project?.id === pid ? this.sheet?.id : undefined, onceki = this.prop?.id;
    for (const { model, images } of b.levels) {
      for (const im of images) { const d = dataUrlBytes(im.data); model.images.push({ hash: await this.repo.putBlob(d.data, d.type), x: im.x, y: im.y, w: im.w, h: im.h }); }
      const label = [model.src.rev, model.src.file].filter(Boolean).join(' · ') || 'BIM aktarımı'; const old = this.sheets(pid).find((s) => (model.level.guid && s.level === model.level.guid) || (!model.level.guid && s.name === model.level.name));
      if (old) { if (await this.putBase(old.id, model, label, 'bim')) gun++; first ||= old.id; elde.add(old.id); }
      else { const s = this.addSheet(pid, model.level.name, model.level.guid ? { level: model.level.guid } : {}); await this.putBase(s, model, label, 'bim'); await this.addProp(s, { title: binaMi(model) ? 'Eskiz' : 'BIM yerleşimi', els: furnFromBase(model) as NewEl[], ac: false }); if (binaMi(model)) { bina++; first = s; } else yeni++; first ||= s; }
    }
    /* yenilenen katta çalışılıyorsa yerinde kalınır */ if (acik && elde.has(acik)) await this.go(pid, acik, onceki, true); else await this.go(pid, first); this.changed('sayfa'); this.toast([yeni && `${yeni} yeni kat açıldı`, bina && 'Bütün yapı paftası eklendi', gun && `${gun} katın altlığı yenilendi, öneriler korundu`, !yeni && !gun && 'Bu aktarım zaten yüklüydü'].filter(Boolean).join('; ') + '.' + (b.warnings.length ? ' ' + b.warnings.join(' ') : ''), 'tamam');
  }
  async importLegacy(j: any) {
    const l = parseLegacy(j); let pid = this.allProjects().find((p) => l.code && p.code === l.code)?.id; pid ??= this.addProject(l.name, l.code, null); let first = '', n = 0;
    for (const s of l.sheets) {
      let sid = this.sheets(pid).find((x) => x.level === 'eski:' + s.key)?.id;
      if (!sid) { if (!s.image && !s.els.length) continue; sid = this.addSheet(pid, s.name, { level: 'eski:' + s.key }); }
      if (s.image) { const d = dataUrlBytes(s.image.data), m: BaseModel = { v: 1, src: { app: 'Eski eskiz', file: l.source, rev: l.revision }, level: { name: s.name }, walls: [], openings: [], columns: [], stairs: [], rooms: [], furniture: [], axes: [], lines: [], texts: [], images: [{ hash: await this.repo.putBlob(d.data, d.type), x: s.image.x, y: s.image.y, w: s.image.w, h: s.image.h }] }; await this.putBase(sid, m, l.revision || l.source || 'Eski eskiz', 'eski'); }
      if (s.els.length || !this.props(sid).length) await this.addProp(sid, { title: l.revision ? 'Eski eskiz ' + l.revision : 'Eski eskiz', els: s.els, status: s.status, why: s.note, ac: false }); n += s.els.length; first ||= sid;
    }
    if (!first) throw new Error('Dosyada pafta ya da çizim yok.'); await this.go(pid, first); this.changed('sayfa'); const bad = l.sheets.reduce((a, s) => a + s.bad, 0); this.toast(`Eski eskiz açıldı: ${l.sheets.length} pafta, ${n} işaret.${bad ? ` ${bad} işaret okunamadı.` : ''}`, 'tamam');
  }
  async importImage(f: File) {
    if (!this.prop) { const p = this.target(); const s = this.sheet?.id ?? this.addSheet(p, f.name.replace(/\.\w+$/, '')); await this.addProp(s); }
    const type = f.type || (/png$/i.test(f.name) ? 'image/png' : /webp$/i.test(f.name) ? 'image/webp' : 'image/jpeg'); let bytes = await f.arrayBuffer(), im = await imgLoad({ type, data: bytes }), t = type; const M = 4096, big = Math.max(im.naturalWidth, im.naturalHeight);
    if (big > M || bytes.byteLength > 12e6) { const k = Math.min(1, M / big), c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); c.getContext('2d')!.drawImage(im, 0, 0, c.width, c.height); const b = await new Promise<Blob>((ok, no) => c.toBlob((x) => (x ? ok(x) : no(new Error('Görsel küçültülemedi.'))), 'image/jpeg', 0.88)); bytes = await b.arrayBuffer(); t = 'image/jpeg'; im = await imgLoad({ type: t, data: bytes }); }
    const hash = await this.repo.putBlob(bytes, t), b = this.home(), w = (b[2] - b[0]) * 0.8, h = (w * im.naturalHeight) / im.naturalWidth; const id = this.add({ k: 'img', L: 'altresim', hash, at: [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], w, h, r: 0, op: 1 } as any);
    this.sel = new Set([id]); this.tool('sec'); this.sel = new Set([id]); this.changed('sayfa'); this.toast('Görsel eklendi. Gerçek ölçüye getirmek için “Ölçekle”ye dokun.', 'tamam');
  }

  /* ---- AI önerileri ---- */
  async addAi(list: AiProposal[], origin: Prop['origin']) {
    const s = this.sheet, p = this.prop; if (!s || !p) return; const src = this.tum.slice(), warn: string[] = [], kayit = this.yanKayit(); let first = '';
    for (const q of list) { const r = applyAi(src, q, this.planKutu(), this.katH, this.yuzler.values()); warn.push(...r.warnings); /* AI'ın eklediği tefriş açık yerleşime girer */ const els = r.els.map((e) => (e.id ? e : { ...e, L: this.yazKat(e.L as string) })), id = await this.addProp(s.id, { title: q.title, why: q.why, els, kayit, origin, src: p.id, ac: false }); first ||= id; }
    await this.go(s.project, s.id, first, true); await this.compare({ prop: p.id }); this.toast(`${list.length} öneri eklendi.${this.uc ? '' : ` Soluk çizgiler Öneri ${p.name}.`}${warn.length ? ` ${warn.length} uyarı: ${warn.slice(0, 2).join('; ')}` : ''}`, warn.length ? undefined : 'tamam'); return warn;
  }

  /* ---- dışa aktarma ---- */
  fileBase() { const P = this.project, s = this.sheet, p = this.prop, r = this.viewRev ? this.rec<Rev>(this.viewRev) : undefined; return [P?.code || P?.name, s?.name, p && 'Oneri-' + p.name, this.kagit && this.yuzey(this.kagit)?.ad, r && this.revLabel(r)].filter(Boolean).join('_').replace(/ı/g, 'i').replace(/İ/g, 'I').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w\-]+/g, '-').slice(0, 90) || 'eskiz'; }
  meta() { const g = this.gunesKayit, p = this.prop!, rs = this.revs(p.id), r = this.viewRev ? this.rec<Rev>(this.viewRev) : rs[0]; return { ...(g ? { kuzey: `Kuzey: planın yukarısından saat yönünde ${String(g.kuzey).replace('.', ',')}°. Yer: ${g.yer.ad} (${g.yer.enlem.toFixed(2)}, ${g.yer.boylam.toFixed(2)}).` } : {}), project: this.project?.name ?? '', code: this.project?.code ?? '', sheet: this.sheet?.name ?? '', proposal: p.name, title: p.title, revision: r ? this.revLabel(r) + (this.viewRev ? '' : ' sonrası canlı hâl') : '', status: { taslak: 'taslak', onay: 'onaylandı', ret: 'reddedildi' }[p.status], at: new Date().toLocaleString('tr-TR') }; }
  exportDxf() { return writeDxf(this.visible()); }
  exportDelta() { const m = this.meta(); return JSON.stringify(bimDelta(this.base, this.gecerli.filter((e) => !e.yz), { ...m, at: new Date().toISOString() }, this.yuzeyOzeti(true)), null, 1); }
  async exportBackup(): Promise<string> {
    await this.repo.flush(); const recs = await this.repo.local.prefix<Rec>('recs', '');
    // Başka cihazda yüklenmiş altlık, görsel ve revizyonlar bu cihazda açılmamış olabilir: önce onlar getirilir
    const bak = new Set<string>(), eksik: string[] = []; let sira = [...JSON.stringify(recs).matchAll(OZET)].map((m) => m[1]);
    while (sira.length) { const l = [...new Set(sira)].filter((h) => !bak.has(h)); sira = []; for (let i = 0; i < l.length; i += 6) await Promise.all(l.slice(i, i + 6).map(async (h) => { bak.add(h); const b = await this.repo.getBlob(h); if (!b) eksik.push(h); else if (!b.type.startsWith('image/')) sira.push(...[...new TextDecoder().decode(b.data).matchAll(OZET)].map((m) => m[1])); })); }
    if (eksik.length) this.toast(`${eksik.length} dosya bu cihazda yok ve şu an getirilemedi; yedek onlarsız alındı. Eşitleme açıkken yeniden yedek al.`, 'hata');
    const blobs = await this.repo.local.prefix<BlobRow>('blobs', ''); const b64 = (b: ArrayBuffer) => { const u = new Uint8Array(b); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
    return JSON.stringify({ format: 'mynd-eskiz-yedek', version: 1, at: new Date().toISOString(), eksik: eksik.length, recs: recs.map(([k, r]) => [k.slice(0, k.indexOf('|')), r]), blobs: blobs.map(([h, b]) => [h, b.type, b64(b.data)]) });
  }
  async importBackup(j: any) {
    if (j.version !== 1 || !Array.isArray(j.recs) || !Array.isArray(j.blobs)) throw new Error('Yedek dosyası bozuk.'); for (const [, t, b] of j.blobs) await this.repo.putBlob(dataUrlBytes(`data:${t};base64,${b}`).data, t);
    const by = new Map<string, Rec[]>(); for (const [d, r] of j.recs) if (typeof d === 'string' && /^(ws|p-[\w-]+)$/.test(d)) by.set(d, [...(by.get(d) ?? []), r]); let n = 0, ileri = 0; const ust = this.repo.clock.now + 1e9; for (const [d, r] of by) { const uy = r.filter((x: any) => !(x?.c?.[0] > ust)); ileri += r.length - uy.length; n += await this.repo.applyRemote('yedek', d, uy); }
    if (ileri) this.toast(`${ileri} kaydın sıra numarası bozuk; alınmadı.`, 'hata');
    this.toast(`Yedek birleştirildi: ${n} kayıt yenilendi. Cihazdaki daha yeni değişiklikler korundu.`, 'tamam'); if (!this.project) { const p = this.allProjects()[0]; if (p) await this.go(p.id); }
  }
}
export const app = new App();
