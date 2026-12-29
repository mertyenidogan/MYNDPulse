/**
 * MYND Eskiz veri modeli.
 *
 * Bütün ölçüler santimetre, X sağa, Y yukarı: DXF, MYND BIM ve eski eskiz
 * sayfalarındaki plan_cm ile aynı koordinat. Ekrana çevirme yalnızca kamerada yapılır.
 *
 * Her şey bir "kayıt"tır (Rec). Kayıtlar tek tek eşitlenir; aynı kayda iki cihaz
 * yazarsa saati büyük olan kazanır (bkz. merge.ts).
 */
export type Clock = [lamport: number, actor: string];
export type XY = [number, number];
export type Box = [x0: number, y0: number, x1: number, y1: number];

export interface Rec {
  id: string;
  /** tür */
  k: string;
  c: Clock;
  /** silindi işareti */
  x?: 1;
}

/* ---- Çalışma alanı (docId = "ws") ---- */
export interface Folder extends Rec { k: 'folder'; name: string; parent: string | null; o: number }
export interface Project extends Rec { k: 'project'; name: string; code: string; folder: string | null; o: number; at: number }
export interface Sheet extends Rec {
  k: 'sheet'; project: string; name: string; o: number;
  /** pafta sınırı: açılış görünümü ve çıktı alanı */
  box?: Box; clip?: 1;
  /** gösterilen altlık kaydı; yoksa en yenisi */
  base?: string;
  /** BIM kat kimliği: aynı kata gelen yeni aktarım buraya düşer */
  level?: string;
}
/** Altlık sürümü: içeriği blob olarak saklanan BaseModel */
export interface BaseRec extends Rec { k: 'base'; sheet: string; hash: string; label: string; at: number; from: 'bim' | 'dxf' | 'resim' | 'eski' }
export type PropStatus = 'taslak' | 'onay' | 'ret';
export interface Prop extends Rec {
  k: 'prop'; sheet: string; name: string; title: string; o: number; at: number;
  status: PropStatus; origin: 'elle' | 'claude' | 'chatgpt' | 'ai';
  /** nereden çoğaltıldı */
  src?: string; why?: string;
}
export interface Rev extends Rec { k: 'rev'; prop: string; no: number; note: string; at: number; by: string; hash: string; n: number }
export type WsRec = Folder | Project | Sheet | BaseRec | Prop | Rev;

/* ---- Öneri içeriği (docId = "p-<öneri>") ---- */
interface ElBase extends Rec {
  /** katman */
  L: string;
  /** çizim sırası */
  z: number;
  /** BIM kimliği: nesne BIM'den geldiyse */
  ref?: string;
}
export interface Stroke extends ElBase {
  k: 'stroke'; m: 'kalem' | 'fosfor' | 'kursun'; col: string; w: number;
  /** [x,y,basınç, dx,dy,basınç…] 1/u cm tamsayı, basınç 0-100, ilk nokta mutlak */
  p: number[];
  /** 1 cm'deki adım sayısı; yoksa 10. Çok yakından çizilen çizgi 100 kullanır. */
  u?: number;
}
export interface Line extends ElBase { k: 'line'; col: string; w: number; p: XY[]; closed?: 1; dash?: 1 }
export interface Wall extends ElBase { k: 'wall'; p: XY[]; t: number; closed?: 1 }
export interface Area extends ElBase { k: 'area'; p: XY[]; col: string; name: string }
export interface Dim extends ElBase { k: 'dim'; a: XY; b: XY; off: number }
export interface Note extends ElBase { k: 'note'; at: XY; t: string; col: string; pin?: 1; s: number }
export interface Furn extends ElBase { k: 'furn'; f: string; at: XY; r: number; w: number; d: number; mx?: 1; lab?: string }
export interface Img extends ElBase { k: 'img'; hash: string; at: XY; w: number; h: number; r: number; op: number }
/** Katman ayarı da eşitlenir */
export interface LayerRec extends Rec { k: 'layer'; name: string; o: number; vis: 0 | 1; lock: 0 | 1; op: number }
export type El = Stroke | Line | Wall | Area | Dim | Note | Furn | Img;
export type PropRec = El | LayerRec;

export const isEl = (r: Rec): r is El => r.k !== 'layer';

/* ---- Altlık (değişmez blob) ---- */
export interface BWall { guid: string; a: XY; b: XY; t: number; type?: string; bearing?: boolean; outline?: XY[] }
export interface BOpening { guid: string; kind: 'door' | 'window' | 'opening'; wall?: string; at: XY; angle: number; width: number; depth: number; hinge?: 'left' | 'right'; side?: 1 | -1; leaf?: 'single' | 'double' | 'sliding' }
export interface BRoom { guid: string; no?: string; name: string; outline: XY[]; area?: number }
export interface BFurn { guid: string; type: string; name?: string; at: XY; angle: number; width: number; depth: number; mirrored?: boolean }
export interface BStair { guid: string; outline: XY[]; lines?: [XY, XY][]; up?: XY[] }
export interface BColumn { guid: string; outline: XY[] }
export interface BAxis { name: string; a: XY; b: XY }
export interface BPoly { l: string; p: number[]; closed?: 1; col?: string }
export interface BText { at: XY; t: string; h: number; r?: number }
export interface BImage { hash: string; x: number; y: number; w: number; h: number }
export interface BaseModel {
  v: 1;
  src: { app: string; file?: string; rev?: string; at?: string };
  level: { guid?: string; name: string; elevation?: number; height?: number };
  walls: BWall[]; openings: BOpening[]; columns: BColumn[]; stairs: BStair[];
  rooms: BRoom[]; furniture: BFurn[]; axes: BAxis[];
  lines: BPoly[]; texts: BText[]; images: BImage[];
}
export const emptyBase = (name: string, app: string): BaseModel => ({
  v: 1, src: { app }, level: { name }, walls: [], openings: [], columns: [], stairs: [],
  rooms: [], furniture: [], axes: [], lines: [], texts: [], images: [],
});

export const LAYERS = [
  { id: 'tefris', name: 'Tefriş', o: 10 },
  { id: 'yapi', name: 'Duvar ve ölçü', o: 20 },
  { id: 'eskiz', name: 'Eskiz', o: 30 },
  { id: 'notlar', name: 'Notlar', o: 40 },
] as const;

export const PALETTE = [
  { ad: 'Siyah', hex: '#1E1E1E' },
  { ad: 'Revizyon kırmızısı', hex: '#D7262B' },
  { ad: 'Mavi', hex: '#1F5FBF' },
  { ad: 'Yeşil', hex: '#2E8B57' },
  { ad: 'Turuncu', hex: '#E07B1A' },
  { ad: 'Mor', hex: '#7B3FA0' },
  { ad: 'Gri', hex: '#8A8A86' },
  { ad: 'Sarı', hex: '#F2C230' },
] as const;
