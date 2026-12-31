/**
 * Masa düzeni: masaüstündekilerin hangi grupta durduğu, grupların yeri ve görünüşü. Yalnız görünümdür; hiçbir dosya taşınmaz.
 * Bir öğe elle bir gruba konmadıysa yeri kuraldan çıkar; bu yüzden masaya yeni düşen dosya kendiliğinden doğru gruba girer.
 */
import { kucuk } from '../ad';
import { projeBul, type MasaOge } from '../oner';
import type { Proje } from '../sablon';

export type Tur = 'program' | 'klasor' | 'cizim' | 'belge' | 'gorsel' | 'diger';
export type Kural = { t: 'tur'; v: Tur } | { t: 'proje'; v: string } | { t: 'zaman'; v: 'bugun' | 'hafta' | 'eski' } | { t: 'klasor'; v: string };
export type Gorunum = 'simge' | 'liste' | 'yazi';
export type Sirala = 'ad' | 'zaman' | 'elle';
export interface Grup { id: string; ad: string; kural: Kural | null; gorunum: Gorunum; sirala: Sirala; kapali?: boolean; gizli?: boolean; sira?: string[] }
/** Ölçeksiz piksel, masanın sol üstünden. boy 0: içeriği kadar */
export interface Yer { x: number; y: number; en: number; boy: number }
export interface Duzen { surum: 1; gruplar: Grup[]; yerler: Record<string, Record<string, Yer>>; oge: Record<string, string>; gizli: string[]; gorulen: Record<string, number>; cam: boolean; sakin: boolean; basliklar: boolean; onceki?: Pick<Duzen, 'gruplar' | 'yerler' | 'oge'> }
export interface Oge extends Omit<MasaOge, 'tur'> { tur: MasaOge['tur'] | 'ozel' }

const CIZIM = /^(dwg|dxf|dgn|rvt|rfa|ifc|skp|skb|layout|3dm|max|blend|glb|obj|fbx|stl|step|stp|psd|psb|ai|indd|rcs|rcp|e57|pln|vwx|ls\d*|d5a|drs|bak|dwl\d?|sv\$|plt|ctb|stb)$/, GORSEL = /^(png|jpe?g|webp|gif|bmp|heic|tiff?|svg|mp4|mov|avi|exr|hdr)$/, BELGE = /^(pdf|docx?|xls[xmb]?|pptx?|odt|ods|txt|rtf|csv|html?|md|eml|msg)$/, PROGRAM = /^(exe|msi|bat|cmd|appref-ms|url|lnk)$/;
export const TUR_AD: Record<Tur, string> = { program: 'Programlar', klasor: 'Klasörler', cizim: 'Çizimler', belge: 'Belgeler', gorsel: 'Görseller', diger: 'Diğer' };
const ZAMAN_AD = { bugun: 'Bugün', hafta: 'Bu hafta', eski: 'Daha eski' } as const, GUN = 864e5;
export const uzanti = (ad: string) => /\.([^.\\]{1,10})$/.exec(ad)?.[1]?.toLowerCase() ?? '';
export const turBul = (o: Oge): Tur => { if (o.tur === 'kisayol' || o.tur === 'ozel') return 'program'; if (o.tur === 'klasor') return 'klasor'; const u = uzanti(o.ad); return PROGRAM.test(u) ? 'program' : CIZIM.test(u) ? 'cizim' : GORSEL.test(u) ? 'gorsel' : BELGE.test(u) ? 'belge' : 'diger'; };
const gunBasi = (t: number) => { const d = new Date(t); return +new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
const zamanBul = (z: number, simdi: number) => (z >= gunBasi(simdi) ? 'bugun' : z >= gunBasi(simdi) - 6 * GUN ? 'hafta' : 'eski');
/** Masada görünen ad: kısayolun uzantısı yazılmaz */
export const gorunenAd = (o: Oge) => (o.tur === 'kisayol' ? o.ad.replace(/( - (Kısayol|Shortcut))?\.[^.]+$/, '') : o.ad);

let say = 0; export const yeniId = () => `g${Date.now().toString(36)}${(say++).toString(36)}`;
const grup = (ad: string, kural: Kural | null, gorunum: Gorunum, sirala: Sirala): Grup => ({ id: yeniId(), ad, kural, gorunum, sirala });
const turGrubu = (t: Tur) => grup(TUR_AD[t], { t: 'tur', v: t }, t === 'program' ? 'simge' : 'liste', t === 'program' || t === 'klasor' ? 'ad' : 'zaman');

/** Türe göre: tek öğelik türler Diğer’de toplanır, boş tür grup olmaz */
export function tureGore(l: Oge[]): Grup[] {
  const n = new Map<Tur, number>(); for (const o of l) { const t = turBul(o); n.set(t, (n.get(t) ?? 0) + 1); }
  const turler = (Object.keys(TUR_AD) as Tur[]).filter((t) => t !== 'diger' && (n.get(t) ?? 0) >= (t === 'program' || n.size < 4 ? 1 : 2)), kalan = l.filter((o) => !turler.includes(turBul(o))).length;
  return [...turler.map(turGrubu), ...(kalan ? [turGrubu('diger')] : [])];
}
/** Hiçbir gruba uymayanın yeri: "Diğer" hep vardır, boşken görünmez */
export const digerli = (l: Grup[]): Grup[] => (l.some((g) => g.kural?.t === 'tur' && g.kural.v === 'diger') ? l : [...l, turGrubu('diger')]);
/** Projeye göre: adından hangi projeye ait olduğu anlaşılan dosyalar proje adı altında, kalanlar türüne göre */
export function projeyeGore(l: Oge[], projeler: Proje[]): Grup[] {
  const n = new Map<string, number>(); for (const o of l) { const p = projesi(o, projeler); if (p) n.set(p.yol, (n.get(p.yol) ?? 0) + 1); }
  const var_ = projeler.filter((p) => n.has(p.yol)).sort((a, b) => n.get(b.yol)! - n.get(a.yol)!).slice(0, 8), kalan = l.filter((o) => { const p = projesi(o, projeler); return !p || !var_.includes(p); });
  const pr = kalan.some((o) => turBul(o) === 'program'); return [...(pr ? [turGrubu('program')] : []), ...var_.map((p) => grup(p.ad, { t: 'proje', v: p.yol }, 'liste', 'zaman')), ...(kalan.some((o) => turBul(o) !== 'program') || !pr && !var_.length ? [turGrubu('diger')] : [])];
}
export function zamanaGore(l: Oge[]): Grup[] { return [...(l.some((o) => turBul(o) === 'program') ? [turGrubu('program')] : []), ...(['bugun', 'hafta', 'eski'] as const).map((v) => grup(ZAMAN_AD[v], { t: 'zaman', v }, 'liste', 'zaman'))]; }
const projesi = (o: Oge, projeler: Proje[]) => { if (o.tur !== 'dosya' && o.tur !== 'klasor') return null; const b = projeBul(o.ad, projeler); return b.adaylar.length === 1 ? b.adaylar[0]! : null; };

export const anahtar = (o: Oge) => (o.tur === 'ozel' ? o.yol : kucuk(o.ad));
/** Her öğeyi grubuna koyar: önce elle seçilen, sonra kural, en son Diğer (o da yoksa sonuncu grup) */
export function dagit(d: Duzen, l: Oge[], projeler: Proje[], simdi: number): Map<string, Oge[]> {
  const y = new Map<string, Oge[]>(d.gruplar.map((g) => [g.id, []])), normal = d.gruplar.filter((g) => g.kural?.t !== 'klasor'), gizli = new Set(d.gizli), diger = normal.find((g) => g.kural?.t === 'tur' && g.kural.v === 'diger'), kural = (t: Kural['t']) => normal.filter((g) => g.kural?.t === t), pr = kural('proje'), za = kural('zaman'), tu = kural('tur');
  for (const o of l) {
    const a = anahtar(o); if (gizli.has(a)) continue; let id = d.oge[a]; if (!id || !normal.some((g) => g.id === id)) {
      const t = turBul(o), p = pr.length ? projesi(o, projeler) : null, z = o.tur === 'dosya' || o.tur === 'klasor' ? zamanBul(o.zaman, simdi) : null;
      id = (p && pr.find((g) => g.kural!.v === p.yol)?.id) ?? (t === 'program' ? tu.find((g) => g.kural!.v === 'program')?.id : undefined) ?? (z && za.find((g) => g.kural!.v === z)?.id) ?? tu.find((g) => g.kural!.v === t)?.id ?? diger?.id;
    }
    if (id) y.get(id)!.push(o);
  }
  for (const g of d.gruplar) y.set(g.id, sirala(y.get(g.id)!, g)); return y;
}
export function sirala(l: Oge[], g: Pick<Grup, 'sirala' | 'sira'>): Oge[] {
  const ad = (a: Oge, b: Oge) => +(b.tur === 'ozel') - +(a.tur === 'ozel') || gorunenAd(a).localeCompare(gorunenAd(b), 'tr', { numeric: true }); if (g.sirala === 'ad') return l.toSorted(ad); if (g.sirala === 'zaman') return l.toSorted((a, b) => b.zaman - a.zaman || ad(a, b));
  const s = new Map((g.sira ?? []).map((x, i) => [x, i])); return l.toSorted((a, b) => (s.get(anahtar(a)) ?? 1e9) - (s.get(anahtar(b)) ?? 1e9) || ad(a, b));
}

/* ---- ölçüler: her satırın boyu belli, grubun boyu içeriği çizmeden bilinir ---- */
export const ARA = 20, KEN = 28, SUTUN = 368, BAS = 60, ALT = 14, DOLGU = 16, KARE = { en: 84, boy: 96 }, SATIR: Record<Exclude<Gorunum, 'simge'>, number> = { liste: 32, yazi: 32 };
export const sutunSay = (en: number) => Math.max(1, Math.floor((en - 2 * DOLGU) / KARE.en));
export const icBoy = (g: Pick<Grup, 'gorunum'>, n: number, en: number) => (g.gorunum === 'simge' ? Math.ceil(n / sutunSay(en)) * KARE.boy : Math.max(1, n) * SATIR[g.gorunum]);
/** Grubun açık boyu: verilmişse o, değilse içeriği kadar; uzun liste kayar */
export const grupBoy = (g: Pick<Grup, 'gorunum'>, n: number, yer: Pick<Yer, 'en' | 'boy'>) => BAS + (n ? Math.min(icBoy(g, n, yer.en), yer.boy || (g.gorunum === 'simge' ? 4 * KARE.boy : 12 * SATIR.liste)) : SATIR.liste) + ALT;
/** Grupları soldan sağa, en kısa sütunun altına dizer; Raf paneli ve Pulse widget’ının durduğu yerleri boş bırakır */
export function yerlestir(gruplar: Grup[], boylar: Record<string, number>, masa: { en: number; boy: number }, engeller: Yer[], dolu: Yer[] = []): Record<string, Yer> {
  const n = Math.max(1, Math.floor((masa.en - 2 * KEN + ARA) / (SUTUN + ARA))), hepsi = [...engeller, ...dolu], kes = (x: number, y: number, boy: number) => hepsi.find((e) => e.x < x + SUTUN + ARA / 2 && e.x + e.en > x - ARA / 2 && e.y < y + boy && e.y + e.boy > y - ARA / 2), y: Record<string, Yer> = {};
  // Panel sütunun yalnız ucuna değiyorsa sütunlar panelin sağından başlar
  let bas = KEN; const solda = engeller.filter((e) => e.x < masa.en / 3).map((e) => e.x + e.en + ARA); if (solda.length && Math.max(...solda) + SUTUN + KEN <= masa.en) bas = Math.max(...solda);
  const alan = Math.max(1, Math.floor((masa.en - bas - KEN + ARA) / (SUTUN + ARA))), sut = Array.from({ length: Math.min(n, alan) }, (_, i) => ({ x: bas + i * (SUTUN + ARA), y: KEN }));
  for (const g of gruplar) {
    const boy = Math.min(boylar[g.id] ?? 200, masa.boy - 2 * KEN); let iyi: { s: (typeof sut)[number]; y: number } | null = null;
    for (const s of sut) { let t = s.y; for (let e = kes(s.x, t, boy), i = 0; e && i < 9; e = kes(s.x, t, boy), i++) t = e.y + e.boy + ARA; if (!iyi || t < iyi.y - 8) iyi = { s, y: t }; }
    const k = iyi!; y[g.id] = { x: k.s.x, y: Math.min(k.y, Math.max(KEN, masa.boy - KEN - 60)), en: SUTUN, boy: 0 }; k.s.y = k.y + boy + ARA;
  }
  return y;
}
/** Üst üste binen gruplar aşağı iner; saklanan yer değişmez, yalnız çizilirken */
export function ayir(l: { id: string; yer: Yer; boy: number }[], masaBoy: number): Record<string, number> {
  const y: Record<string, number> = {}, kondu: { x: number; en: number; y: number; alt: number }[] = [];
  for (const g of l.toSorted((a, b) => a.yer.y - b.yer.y || a.yer.x - b.yer.x)) { let t = g.yer.y; for (let i = 0; i < 40; i++) { const c = kondu.find((k) => k.x < g.yer.x + g.yer.en && k.x + k.en > g.yer.x && k.y < t + g.boy && k.alt > t); if (!c) break; t = c.alt + 12; } if (t > masaBoy - 40) t = g.yer.y; y[g.id] = t; kondu.push({ x: g.yer.x, en: g.yer.en, y: t, alt: t + g.boy }); } return y;
}
/** Taşırken kenarlara oturtma: öbür grupların ve masanın kenarları */
export function otur(x: number, y: number, en: number, digerleri: Yer[], masa: { en: number; boy: number }): { x: number; y: number } {
  const P = 9, bul = (v: number, l: number[]) => { const k = l.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a), 1e9); return Math.abs(k - v) <= P ? k : Math.round(v / 4) * 4; };
  const a = bul(x, [KEN, masa.en - KEN - en, ...digerleri.flatMap((d) => [d.x, d.x + d.en + ARA, d.x - ARA - en, d.x + d.en - en])]), b = bul(y, [KEN, ...digerleri.map((d) => d.y)]); return { x: Math.max(0, Math.min(masa.en - Math.min(en, 120), a)), y: Math.max(0, Math.min(masa.boy - 44, b)) };
}

export const ilkDuzen = (l: Oge[]): Duzen => ({ surum: 1, gruplar: digerli(tureGore(l)), yerler: {}, oge: {}, gizli: [], gorulen: Object.fromEntries(l.map((o) => [anahtar(o), 0])), cam: false, sakin: false, basliklar: false });
/** Dosyadan okunan düzen bozuksa baştan kurulur, masa hiç boş kalmaz */
export function duzenOku(s: string | null, l: Oge[]): Duzen {
  try { const d = JSON.parse(s ?? '') as Duzen; if (d.surum === 1 && Array.isArray(d.gruplar) && d.gruplar.every((g) => typeof g.id === 'string' && typeof g.ad === 'string') && d.oge && d.yerler && Array.isArray(d.gizli)) return { ...ilkDuzen([]), ...d, gruplar: digerli(d.gruplar.length ? d.gruplar : tureGore(l)) }; } catch { /* aşağıda baştan kurulur */ } return ilkDuzen(l);
}
/** İlk kez görülenler işaretlenir; silinen dosyanın izi kalır ki geri gelirse yerini bulsun */
export function gorulenler(d: Duzen, l: Oge[], simdi: number): Duzen['gorulen'] | null {
  let degisti = false; const y = { ...d.gorulen }; for (const o of l) { const a = anahtar(o); if (y[a] === undefined) { y[a] = simdi; degisti = true; } } return degisti ? y : null;
}
export const yeniMi = (d: Duzen, o: Oge, simdi: number) => { const g = d.gorulen[anahtar(o)]; return !!g && simdi - g < GUN; };
