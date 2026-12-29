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
/** Z yukarı, kat döşemesi 0 */
export type XYZ = [number, number, number];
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
/** MYND Köprü açık olan bilgisayar ve yanıt verebildiği hesaplar */
export interface Kopru extends Rec { k: 'kopru'; ad: string; servis: ('claude' | 'chatgpt')[]; at: number }
/** Bir cihazın köprülü bilgisayara bıraktığı AI isteği; içerik blob, yanıt metni kaydın içinde döner */
export interface AiIstek extends Rec { k: 'istek'; servis: 'claude' | 'chatgpt'; ozet: string; icerik: string; /** proje, pafta, öneri */ yer: [string, string, string]; cihaz: string; at: number; hal: 'bekliyor' | 'calisiyor' | 'bitti' | 'hata'; alan?: string; alindi?: number; yanit?: string }
export type WsRec = Folder | Project | Sheet | BaseRec | Prop | Rev | Kopru | AiIstek;

/* ---- Öneri içeriği (docId = "p-<öneri>") ---- */
interface ElBase extends Rec {
  /** katman */
  L: string;
  /** çizim sırası */
  z: number;
  /** BIM kimliği: nesne BIM'den geldiyse */
  ref?: string;
  /** üstüne çizildiği yüzey (Yuzey.id); yoksa plan. Koordinatlar o yüzeyin (u,v) düzlemindedir. */
  yz?: string;
}
export interface Stroke extends ElBase {
  k: 'stroke'; /** kalem: keçe uçlu, kara: 6B, kece: kesik uçlu marker, sulu: suluboya */ m: 'kalem' | 'kursun' | 'kara' | 'komur' | 'firca' | 'kece' | 'sulu' | 'fosfor'; col: string; w: number;
  /** çizildiği yakınlıkta bir ekran noktası kaç cm; kâğıt dokusu bu ölçekte basılır */
  d?: number;
  /** kâğıda oturuşu 0-99: üst üste tarayınca çizgiler aynı tepelere basmaz, koyulaşır */
  f?: number;
  /** [x,y,basınç, dx,dy,basınç…] 1/u cm tamsayı, basınç 0-100 (kalem yatıksa + 101 × yatıklık 1-9), ilk nokta mutlak */
  p: number[];
  /** 1 cm'deki adım sayısı; yoksa 10. Çok yakından çizilen çizgi 100 kullanır. */
  u?: number;
}
export interface Line extends ElBase { k: 'line'; col: string; w: number; p: XY[]; closed?: 1; dash?: 1 }
export interface Wall extends ElBase { k: 'wall'; p: XY[]; t: number; closed?: 1 }
export interface Area extends ElBase { k: 'area'; p: XY[]; col: string; name: string; /** kütle yüksekliği: 3B'de çizildiği yüzeyden dışarı çıkar, eksi ise içeri girer */ h?: number }
export interface Dim extends ElBase { k: 'dim'; a: XY; b: XY; off: number }
export interface Note extends ElBase { k: 'note'; at: XY; t: string; col: string; pin?: 1; s: number }
/** Merdiven ölçüleri, cm. Biçimi nesnenin kodu söyler; rıht yüksekliği h / n'dir. */
export interface Merdiven {
  /** çıkılan yükseklik */ h: number; /** rıht sayısı */ n: number; /** basış */ b: number; /** kol genişliği */ g: number;
  /** ilk kolun rıhtı */ k?: number; /** üç kolluda orta kolun rıhtı */ k2?: number; /** U'da kollar arası boşluk */ bo?: number; /** sahanlık derinliği; düz merdivende ara sahanlık */ sh?: number;
  /** köşeler sahanlık değil dönel basamak */ don?: 1; /** döner merdivenin toplam açısı */ a?: number; /** döner merdivenin iç yarıçapı */ ic?: number; /** kesit çizgisi gizli */ kes?: 0;
}
export interface Furn extends ElBase { k: 'furn'; f: string; at: XY; r: number; w: number; d: number; mx?: 1; lab?: string; mer?: Merdiven }
export interface Img extends ElBase { k: 'img'; hash: string; at: XY; w: number; h: number; r: number; op: number }
/** Katman ayarı da eşitlenir */
export interface LayerRec extends Rec { k: 'layer'; name: string; o: number; vis: 0 | 1; lock: 0 | 1; op: number }
export type El = Stroke | Line | Wall | Area | Dim | Note | Furn | Img;
/**
 * Üstüne çizilen yüzey. `ref` 3B modeldeki yüzün anahtarıdır (nesne kimliği | yüz); yüz yerinden oynarsa çizim onunla gider.
 * o,u,v yüzeyin ilk çizildiği andaki düzlemidir: yüz artık yoksa çizim orada kalır, kaybolmaz.
 */
export interface Yuzey extends Rec { k: 'yuzey'; ad: string; ref: string; o: XYZ; u: XYZ; v: XYZ; /** yüze paralel kaydırma, cm; yüzün baktığı yönde artı */ d?: number; /** duvar yüzünün çizildiği andaki boyu */ en?: number }
export type PropRec = El | LayerRec | Yuzey;

export const isEl = (r: Rec): r is El => r.k !== 'layer' && r.k !== 'yuzey';

/* ---- Altlık (değişmez blob) ---- */
export interface BWall { guid: string; a: XY; b: XY; t: number; type?: string; bearing?: boolean; outline?: XY[] }
export interface BOpening { guid: string; kind: 'door' | 'window' | 'opening'; wall?: string; at: XY; angle: number; width: number; depth: number; hinge?: 'left' | 'right'; side?: 1 | -1; leaf?: 'single' | 'double' | 'sliding'; /** parapet: boşluğun altı, döşemeden cm */ sill?: number; /** boşluğun kendi yüksekliği */ height?: number }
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
  /** yalnız ekranda: karşıdan bakılan yüzeyin görünüşü, arkadan öne boyanır */
  gor?: { parca: { p: XY[]; t: 'kesit' | 'yuz' }[]; cizgi: [XY, XY][] };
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
/** Eskiz renk takımları */
export const TAKIMLAR: { id: string; ad: string; r: readonly { ad: string; hex: string }[] }[] = [
  { id: 'eskiz', ad: 'Eskiz', r: PALETTE },
  { id: 'gri', ad: 'Gri', r: [{ ad: 'Sıcak gri 1', hex: '#D9D6D0' }, { ad: 'Sıcak gri 3', hex: '#BDB8B0' }, { ad: 'Sıcak gri 5', hex: '#98928A' }, { ad: 'Sıcak gri 7', hex: '#6B665F' }, { ad: 'Soğuk gri 1', hex: '#D3D9DE' }, { ad: 'Soğuk gri 3', hex: '#AEB8C1' }, { ad: 'Soğuk gri 5', hex: '#808D99' }, { ad: 'Soğuk gri 7', hex: '#4F5B66' }] },
  { id: 'toprak', ad: 'Toprak', r: [{ ad: 'Sanguin', hex: '#A5432D' }, { ad: 'Sepya', hex: '#6B4A32' }, { ad: 'Umbra', hex: '#4A3728' }, { ad: 'Bordo', hex: '#7A2631' }, { ad: 'Terrakotta', hex: '#CC6B49' }, { ad: 'Aşı boyası', hex: '#C8892F' }, { ad: 'Kil', hex: '#A88A72' }, { ad: 'Kum', hex: '#D9BE94' }] },
  { id: 'peyzaj', ad: 'Peyzaj', r: [{ ad: 'Çim', hex: '#7FA650' }, { ad: 'Zeytin', hex: '#6E7B3A' }, { ad: 'Çam', hex: '#2F5D46' }, { ad: 'Adaçayı', hex: '#A3B59A' }, { ad: 'Gök', hex: '#A9CFE3' }, { ad: 'Su', hex: '#7FB4CC' }, { ad: 'Deniz', hex: '#2F7A94' }, { ad: 'Gölge', hex: '#6F6A9A' }] },
];
