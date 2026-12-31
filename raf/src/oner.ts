/**
 * Masadaki dosyaya yer önerir. Önce sunucuda aynı işin başka sürümü aranır, sonra addaki proje kodu, ada/parsel numarası ve
 * proje adından sözcükler, en son dosya türü. Emin değilse tahmin etmez, sorar. Hiçbir şeyi taşımaz: karar kullanıcının.
 */
import { adCoz, kokBul, kucuk, parcala, tarihBul, YAN } from './ad';
import { klasorBul, type Anahtar, type Klasor, type Proje } from './sablon';

export interface MasaOge { ad: string; yol: string; tur: 'dosya' | 'klasor' | 'kisayol'; boy: number; zaman: number }
/** Sunucuda aynı adla başlayan dosyalar (Windows tarafı bulur) */
export interface Benzer { ad: string; yol: string; zaman: number }
export interface Hedef { klasor: string; tarih?: string; ad: string }
export type Oneri = { tur: 'proje'; proje: Proje; hedef: Hedef; neden: string } | { tur: 'arsiv'; neden: string } | { tur: 'soru'; adaylar: Proje[]; neden: string };

const GENEL = new Set('proje projesi projeler mimari mimarlik plan plani planlari kat kati zemin bodrum villa hotel otel konut konutlari konutu evleri parsel ada merkezi merkez spor tesisi tesis salon salonu yolu restoran rest kentsel donusum donusumu teslim alan alani calisma ornek yeni eski son bina binasi blok kesit gorunus cephe rapor cetvel liste vaziyet yapi yapisi sosyal rapor model kopya final revize sunum katalog teknik tablo ruhsat uygulama avan rolove etut mekanik elektrik statik peyzaj'.split(' '));
const MEDYA = /^(png|jpe?g|webp|gif|bmp|heic|tiff?)$/, CIZIM = /^(dwg|dxf|dgn|rvt|rfa|ifc|skp|layout|3dm|max|blend|glb|obj|fbx|stl|step|stp|psd|psb|ai|indd|rcs|rcp|e57|tm|pln|vwx|ls\d*|d5a|drs)$/, BELGE = /^(pdf|docx?|xlsx?|xlsm|pptx?|odt|ods|txt|rtf|csv|html?|md)$/, PAKET = /^(zip|rar|7z|eml|msg)$/, KURULUM = /^(exe|msi|msix|iso|torrent|appx)$/;
const EKRAN = /^(ekran (goruntusu|alintisi|resmi)|screenshot|screen shot|tmscreenshot|snip|adsiz$|untitled$)/, KARMA = /^[0-9a-f]{24,}$/;
const PROGRAM: [RegExp, RegExp][] = [[/^(dwg|dxf|dgn)$/, /autocad|cizim|dwg/], [/^(skp|layout)$/, /sketch|model/], [/^max$/, /3ds|max/], [/^psd|psb$/, /photoshop/], [/^(rvt|rfa|ifc)$/, /revit|bim/], [/^blend$/, /blender/], [/^(mp4|mov|avi)$/, /video/], [/^(ls\d*|d5a|drs)$/, /lumion|d5|render/], [MEDYA, /gorsel|render/]];

/** Dosyanın o projedeki klasörü */
export function klasorSec(ad: string, zaman: number, p: Proje, kendi: boolean): { hedef: Hedef; k: Anahtar | ''; ek: string } | null {
  const a = adCoz(ad), s = parcala(ad), var_ = (...x: string[]) => x.some((y) => s.some((z) => z.startsWith(y))), tam = (...x: string[]) => x.some((y) => s.includes(y));
  const asama: Anahtar = tam('up') || var_('uygulama') ? 'uygulama' : 'avan'; let sira: Anahtar[], ek = '';
  if (s[0] === 'ornek') sira = ['ornek', 'bilgi']; else if (var_('toplanti', 'tutanak')) sira = ['toplanti', 'bilgi'];
  else if (PAKET.test(a.uzanti)) { sira = ['alinan']; ek = 'paket olarak gelmiş'; } else if (CIZIM.test(a.uzanti)) sira = [asama, 'avan', 'uygulama'];
  else if (MEDYA.test(a.uzanti)) sira = /^(img|dsc|dji|pxl|whatsapp|foto|p\d{7})/.test(kucuk(ad)) ? ['foto', 'bilgi'] : [asama, 'avan', 'foto'];
  else if (/^(mp4|mov|avi)$/.test(a.uzanti)) sira = [asama, 'avan']; else if (var_('sartname', 'sozlesme', 'tapu', 'imar', 'zeminetu', 'ihale')) sira = ['alinan', 'bilgi'];
  else if (var_('rapor')) sira = ['rapor', 'bilgi']; else if (var_('teslim', 'sunum', 'katalog')) sira = ['teslim', asama];
  else if (BELGE.test(a.uzanti)) sira = kendi || var_('plan', 'kesit', 'gorunus', 'cephe', 'vaziyet', 'kat', 'cetvel', 'pafta', 'model') ? [asama, 'avan'] : ['bilgi', 'alinan']; else sira = ['alinan', 'bilgi'];
  const k: Klasor | null = klasorBul(p, ...sira, 'avan', 'alinan', 'bilgi'); if (!k) return null;
  if (k.k === 'alinan') { const g = tarihBul(ad)?.gun ?? gun8(zaman); return { hedef: { klasor: k.yol, tarih: g, ad: `${k.ad}, ${g}` }, k: k.k, ek }; }
  const alt = k.k === 'avan' || k.k === 'uygulama' ? altBul(k, a.uzanti) : null; return { hedef: alt ? { klasor: alt.yol, ad: `${k.ad}, ${alt.ad}` } : { klasor: k.yol, ad: k.ad }, k: k.k, ek };
}
export const altBul = (k: Klasor, uzanti: string) => { const r = PROGRAM.find(([u]) => u.test(uzanti))?.[1]; return r ? k.altlar.find((x) => r.test(kucuk(x.ad))) ?? null : null; };
export const gun8 = (ms: number) => { const d = new Date(ms); return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`; };

/** Sunucuda sorulacaklar: aynı işin sürümleri için adın kökü, tek projede geçiyorsa iz sayılan sözcükler */
export const izSorusu = (l: MasaOge[]) => ({ kokler: [...new Set(l.filter((o) => o.tur === 'dosya').map((o) => kokBul(o.ad)).filter((x) => x.length > 3))], sozcukler: [...new Set(l.filter((o) => o.tur !== 'kisayol').flatMap((o) => { const t = tarihBul(o.ad); return parcala(t ? o.ad.slice(0, t.bas) + ' ' + o.ad.slice(t.son) : o.ad); }).filter((x) => !GENEL.has(x) && x.length > (/^\d/.test(x) ? 2 : 3)))] });

/** Projeyi addaki izlerden bulur; eşit güçte iki proje varsa ikisini de verir */
export function projeBul(ad: string, projeler: Proje[]): { adaylar: Proje[]; neden: string; kodlu: boolean } {
  const govde = ad.replace(/\.[^.]{1,8}$/, ''), t = tarihBul(govde), s = new Set(parcala(t ? govde.slice(0, t.bas) + ' ' + govde.slice(t.son) : govde)), butun = new Set(govde.split(/[^\p{L}\d]+/u).map(kucuk));
  const sozcuk = new Map<string, Proje[]>(); for (const p of projeler) for (const x of new Set(parcala(p.ad))) sozcuk.set(x, [...(sozcuk.get(x) ?? []), p]);
  const puan = projeler.map((p) => {
    let n = 0, neden = '', kodlu = false; const kod = kucuk(p.kod);
    if (kod && (butun.has(kod) || s.has(kod))) { n = 20; kodlu = true; const no = new RegExp(`(\\d{2,4})[_ \\-]${kod}(?![\\p{L}\\d])`, 'u').exec(kucuk(govde))?.[1]; neden = no && +no !== +p.no ? `${no}_${p.kod}, sunucuda ${p.no}_${p.kod} olarak duruyor` : `Adında ${p.kod} kodu var`; }
    for (const x of new Set(parcala(p.ad))) {
      if (!s.has(x) || GENEL.has(x)) continue; const kac = sozcuk.get(x)!.length;
      if (/^\d+$/.test(x)) { if (x.length < 3 && kac > 0) continue; n += x.length > 3 ? 9 : s.has('ada') || s.has('parsel') ? 8 : 3; neden ||= `${x} numarası bu projenin adında`; }
      else if (x.length > 3) { n += kac === 1 ? 6 : 3; neden ||= `Adında “${p.ad.split(' ').find((y) => kucuk(y) === x) ?? x}” geçiyor`; }
    }
    for (const x of p.izler) if (s.has(x) && !GENEL.has(x)) { n += /^\d/.test(x) ? 5 : 4; neden ||= `“${x}” sunucuda yalnız bu projede geçiyor`; }
    return { p, n, neden, kodlu };
  }).filter((x) => x.n >= 3).sort((a, b) => b.n - a.n);
  const ilk = puan[0]; if (!ilk) return { adaylar: [], neden: 'Adında proje izi yok', kodlu: false };
  const yakin = puan.filter((x) => ilk.n - x.n < 3); if (yakin.length > 1 || ilk.n < 5) return { adaylar: yakin.map((x) => x.p), neden: yakin.length > 1 ? 'Adı birden çok projeye uyuyor' : ilk.neden + ', emin değilim', kodlu: false };
  return { adaylar: [ilk.p], neden: ilk.neden, kodlu: ilk.kodlu };
}

export function oner(o: MasaOge, projeler: Proje[], benzer: Benzer[] = []): Oneri {
  const a = adCoz(o.ad), k = kucuk(o.ad.replace(/\.[^.]{1,8}$/, '')), sonCalisilan = projeler.slice().sort((x, y) => y.son - x.son).slice(0, 2);
  if (o.tur === 'dosya') {
    if (YAN.test(o.ad) || /^(plot|acad|error|debug)\.(log|err|txt)$/i.test(o.ad) || a.uzanti === 'log') return { tur: 'arsiv', neden: 'Programın bıraktığı dosya' };
    if (KURULUM.test(a.uzanti)) return { tur: 'arsiv', neden: 'Kurulum dosyası' };
    if (EKRAN.test(k)) return { tur: 'arsiv', neden: 'Ekran görüntüsü' };
    if (MEDYA.test(a.uzanti) && KARMA.test(k)) return { tur: 'arsiv', neden: 'İnternetten inen görsel' };
  }
  const b = projeBul(o.ad, projeler);
  // Sunucuda aynı işin başka sürümü varsa yeri orasıdır; adda başka bir projenin izi varsa öne geçmez
  const ayni = o.tur === 'dosya' ? benzer.filter((x) => adCoz(x.ad).anahtar === a.anahtar && !YAN.test(x.ad)).sort((x, y) => y.zaman - x.zaman).flatMap((x) => { const p = projeler.find((q) => x.yol.startsWith(q.yol + '\\')); return p && (!b.adaylar.length || b.adaylar.includes(p)) ? [{ x, p }] : []; }) : [];
  if (ayni.length && new Set(ayni.map((x) => x.p)).size === 1) { const { x, p } = ayni[0]!, d = x.yol.slice(0, x.yol.lastIndexOf('\\')); return { tur: 'proje', proje: p, hedef: { klasor: d, ad: yerAdi(p, d) }, neden: a.surumYazi ? `${a.surumYazi} yeni sürüm olarak eklenir` : 'Öbür sürümleri bu klasörde' }; }
  if (b.adaylar.length !== 1) return { tur: 'soru', adaylar: b.adaylar.length ? b.adaylar.slice(0, 3) : sonCalisilan, neden: b.neden };
  const p = b.adaylar[0]!, y = klasorSec(o.ad, o.zaman, p, b.kodlu && /^\d{2,4}[_\- ]/.test(o.ad)); if (!y) return { tur: 'soru', adaylar: [p], neden: `${b.neden}, klasörünü sen seç` };
  return { tur: 'proje', proje: p, hedef: y.hedef, neden: y.ek ? `${b.neden}, ${y.ek}` : b.neden };
}
/** Klasör yolunu okunur ada çevirir: 'Avan Proje, Autocad' */
export function yerAdi(p: Proje, yol: string): string {
  const k = p.klasorler.find((x) => yol === x.yol || yol.startsWith(x.yol + '\\')); if (!k) return yol === p.yol ? 'Proje klasörü' : yol.slice(p.yol.length + 1);
  const alt = yol.slice(k.yol.length + 1); return alt ? `${k.ad}, ${k.altlar.find((x) => x.yol === yol)?.ad ?? alt.replace(/\\/g, ', ')}` : k.ad;
}
