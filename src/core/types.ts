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
export interface Kopru extends Rec { k: 'kopru'; ad: string; /** bim: MYND BIM klasörüne yazabilir */ servis: ('claude' | 'chatgpt' | 'bim')[]; at: number }
/** Bir cihazın köprülü bilgisayara bıraktığı AI isteği; içerik blob, yanıt metni kaydın içinde döner */
export interface AiIstek extends Rec { k: 'istek'; servis: 'claude' | 'chatgpt' | 'bim'; ozet: string; icerik: string; /** proje, pafta, öneri */ yer: [string, string, string]; cihaz: string; at: number; hal: 'bekliyor' | 'calisiyor' | 'bitti' | 'hata'; alan?: string; alindi?: number; yanit?: string }
/** Paftanın kesiti: n yanında kalan kaldırılır. Bütün önerilerde ortaktır. */
export interface KesitRec extends Rec { k: 'kesit'; sheet: string; ad: string; o: XYZ; n: XYZ; der?: number }
/** Kayıtlı 3B bakış: kamera ve o anda açık kesitler */
export interface BakisRec extends Rec, Kam { k: 'bakis'; sheet: string; ad: string; at: number }
/** Bakışın kamerası: t bakılan nokta, r göze uzaklık, fov düşey görüş açısı (derece), en ekranın en / boy oranı */
export interface Kam { t: XYZ; yaw: number; pitch: number; r: number; fov: number; goz?: 1; kesit?: string[]; dilim?: 0 | 1; tam?: 0 | 1; en?: number; /** açık güneşin günü ve saati (dakika) */ gun?: [number, number] }
export type WsRec = Folder | Project | Sheet | BaseRec | Prop | Rev | Kopru | AiIstek | KesitRec | BakisRec | import('./gunes').GunesRec;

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
  /** perde yüksekliği: çizgi çizildiği yüzeyden dışarı çekilmiş, üstüne çizilen eğri bir yüzey olmuştur; eksi ise öbür yana */
  h?: number;
}
export interface Line extends ElBase { k: 'line'; col: string; w: number; p: XY[]; closed?: 1; dash?: 1; /** perde yüksekliği */ h?: number }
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
export interface LayerRec extends Rec {
  k: 'layer'; name: string; o: number; vis: 0 | 1; lock: 0 | 1; op: number;
  /** alt katmansa ana katmanı; boş yazı: gruptan çıkarıldı. Yoksa kimliğin ~ öncesi: eski sürüm bu alanı silse de yerleşim grubunda kalır. */ g?: string;
  /** ana katmanda: aynı anda bir alt katman açık */ tek?: 0 | 1; /** açık ya da çizilen alt katman; ana katmanın kendisi ilk alt katmandır */ ac?: string; /** ilk alt katmanın adı */ ilk?: string; /** ilk alt katman gizli */ v0?: 0 | 1; /** ilk alt katmanın ötekiler arasındaki sırası; yoksa başta */ o0?: number;
}
/** Eğrinin değdiği yüz: 3B modeldeki anahtarı ve adı */
export interface HatUcu { ref: string; ad: string }
/** Havada çizgi: uzayda duran eğri. Plandaki görünüşü üstten izidir; hiçbir yüzeye bağlı değildir. */
export interface Hat extends ElBase { k: 'hat'; col: string; /** kalınlık, cm */ w: number; /** x,y,z, x,y,z… cm */ p: number[]; /** köşeli: noktaların arası düzdür */ duz?: 1; /** son çizildiği bakıştaki göz: ikinci açıdan düzeltirken gerekir */ goz?: XYZ; /** başladığı ve bittiği yüzey */ bas?: HatUcu; son?: HatUcu }
export type El = Stroke | Line | Wall | Area | Dim | Note | Furn | Img | Hat;
/**
 * Üstüne çizilen yüzey. `ref` 3B modeldeki yüzün anahtarıdır (nesne kimliği | yüz); yüz yerinden oynarsa çizim onunla gider.
 * o,u,v yüzeyin ilk çizildiği andaki düzlemidir: yüz artık yoksa çizim orada kalır, kaybolmaz.
 */
export interface Yuzey extends Rec { k: 'yuzey'; ad: string; ref: string; o: XYZ; u: XYZ; v: XYZ; /** yüze paralel kaydırma, cm; yüzün baktığı yönde artı */ d?: number; /** duvar yüzünün çizildiği andaki boyu */ en?: number; /** eğri yüzeyin taban çizgisi: x,y,z… cm */ ser?: { q: number[]; iki?: 1 }; /** aydıngerse üstüne serildiği bakış: bakış silinse de çizim yerini bilir */ kam?: Kam }
export type PropRec = El | LayerRec | Yuzey;

const TURLER: Record<El['k'], 1> = { stroke: 1, line: 1, wall: 1, area: 1, dim: 1, note: 1, furn: 1, img: 1, hat: 1 };
/** Bilinen bir çizim mi. Daha yeni sürümün yazdığı, burada tanınmayan tür çizilmez ama kaydı durur ve eşitlenmeye devam eder. */
export const isEl = (r: Rec): r is El => Object.prototype.hasOwnProperty.call(TURLER, r.k);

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
/** BIM'de tanımlı kesit ya da görünüş çizgisi; look: baktığı yön */
/** BIM'in kendi gövdesi: kapalı üçgen ağ, cm; z katın bitmiş döşemesinden */
export interface BSolid { guid: string; kind: 'wall' | 'column' | 'beam' | 'slab' | 'floor' | 'ceiling' | 'roof' | 'stair' | 'railing' | 'door' | 'window' | 'glass' | 'other'; part?: string; name?: string; p: number[]; t: number[] }
export interface BSection { guid: string; name: string; kind?: 'elevation'; a: XY; b: XY; look: XY; depth?: number }
export interface BImage { hash: string; x: number; y: number; w: number; h: number }
export interface BaseModel {
  v: 1;
  src: { app: string; file?: string; rev?: string; at?: string };
  level: { guid?: string; name: string; elevation?: number; height?: number };
  walls: BWall[]; openings: BOpening[]; columns: BColumn[]; stairs: BStair[];
  rooms: BRoom[]; furniture: BFurn[]; axes: BAxis[];
  lines: BPoly[]; texts: BText[]; images: BImage[]; sections?: BSection[]; solids?: BSolid[];
  /** yalnız ekranda: karşıdan bakılan yüzeyin görünüşü, arkadan öne boyanır */
  gor?: { parca: { p: XY[]; t: 'kesit' | 'yuz' | 'cam'; /** elle çizilmiş figür */ govde?: XY[][]; iz?: { p: XY[]; w: number; o: number }[] }[]; cizgi: [XY, XY][]; /** dış çizgi ve zemin */ kalin?: [XY, XY][]; /** geride kalan, ince çizgiler */ ince?: [XY, XY][] };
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

/** Eskiz renkleri: her sütun bir renk ailesi, koyudan açığa dört ton. Hepsi aynı anda görünür. */
const aile = (...r: [string, string][]) => r.map(([ad, hex]) => ({ ad, hex }));
export const RENKLER: readonly (readonly { ad: string; hex: string }[])[] = [
  aile(['Siyah', '#1E1E1E'], ['Grafit', '#4B4B49'], ['Gri', '#8A8A86'], ['Açık gri', '#C6C6C2']),
  aile(['Sıcak gri 7', '#6B665F'], ['Sıcak gri 5', '#98928A'], ['Sıcak gri 3', '#BDB8B0'], ['Sıcak gri 1', '#D9D6D0']),
  aile(['Soğuk gri 7', '#4F5B66'], ['Soğuk gri 5', '#808D99'], ['Soğuk gri 3', '#AEB8C1'], ['Soğuk gri 1', '#D3D9DE']),
  aile(['Umbra', '#4A3728'], ['Sepya', '#6B4A32'], ['Kil', '#A88A72'], ['Kum', '#D9BE94']),
  aile(['Bordo', '#7A2631'], ['Sanguin', '#A5432D'], ['Terrakotta', '#CC6B49'], ['Somon', '#EDB79E']),
  aile(['Koyu kırmızı', '#A31621'], ['Revizyon kırmızısı', '#D7262B'], ['Mercan', '#F0736A'], ['Pudra', '#F6C0BA']),
  aile(['Kiremit', '#B4530A'], ['Turuncu', '#E07B1A'], ['Kayısı', '#F3A85F'], ['Şeftali', '#FAD5AE']),
  aile(['Aşı boyası', '#C8892F'], ['Sarı', '#F2C230'], ['Limon', '#F7DC6F'], ['Krem', '#F5E6B3']),
  aile(['Zeytin', '#6E7B3A'], ['Çim', '#7FA650'], ['Filiz', '#AECB7E'], ['Nane', '#D6E6BF']),
  aile(['Çam', '#2F5D46'], ['Yeşil', '#2E8B57'], ['Adaçayı', '#A3B59A'], ['Buğu', '#CFE3D3']),
  aile(['Deniz', '#2F7A94'], ['Turkuaz', '#3BA6B5'], ['Su', '#7FB4CC'], ['Gök', '#A9CFE3']),
  aile(['Lacivert', '#1B3766'], ['Mavi', '#1F5FBF'], ['Bulut mavisi', '#6C9BE3'], ['Buz mavisi', '#BFD4F4']),
  aile(['Patlıcan', '#4A2A63'], ['Mor', '#7B3FA0'], ['Gölge', '#6F6A9A'], ['Leylak', '#CDBBE0']),
  aile(['Vişne', '#8E1F54'], ['Fuşya', '#C7397F'], ['Pembe', '#E88DB5'], ['Gül', '#F7D0DF']),
];
export const renkAdi = (hex: string) => RENKLER.flat().find((c) => c.hex.toUpperCase() === hex.toUpperCase())?.ad;
