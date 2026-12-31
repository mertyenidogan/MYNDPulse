/** Tarayıcıda, Windows programı olmadan deneme: uydurma sunucu ve masa bellekte durur, hiçbir dosyaya dokunmaz. Adres: ?bugun=2027-01-11T14:00&en=1500&boy=900&acik=Kapı.dxf */
import { duyur, type Acilis, type Gecmis, type Geri, type Is, type Izler, type Listeleme, type MasaAcilis, type Sonuc } from './kabuk';
import { adCoz } from './ad';
import { denemeBenzer, denemeDoluMasa, denemeDosyalari, denemeMasa, denemeProjeleri } from './veri';

const s = new URLSearchParams(location.search), simdi = s.has('bugun') ? +new Date(s.get('bugun')!) : Date.now();
let masa = s.has('temiz') ? denemeMasa(simdi).filter((o) => o.tur === 'kisayol') : denemeMasa(simdi), projeler = s.has('yok') ? [] : denemeProjeleri(simdi); const gecmis: Gecmis[] = [], eski = new Map<string, typeof masa>();
const raf = (): Acilis['raf'] => ({ kok: 'F:\\Ornek', durum: s.has('yok') ? 'yok' : 'hazir', tamam: true, sayi: 4210, projeler }), bek = (ms: number) => new Promise((r) => setTimeout(r, ms));
export const kayit: { is: string; v: Record<string, unknown> }[] = []; (globalThis as { __raf?: unknown }).__raf = { kayit, duyur };
async function tasi(l: Is[], grup: string): Promise<Sonuc[]> {
  const y: Sonuc[] = [], once = masa; for (const [i, x] of l.entries()) { const ad = x.yol.slice(x.yol.lastIndexOf('\\') + 1); duyur({ olay: 'tasima', grup, sira: i, toplam: l.length, ad, oran: .5 }); await bek(+(s.get('hiz') ?? 30)); if (ad === s.get('acik')) { y.push({ yol: x.yol, ad, durum: 'atlandi', hedef: null, yeniAd: null, mesaj: 'Dosya açık. Kapatıp yeniden dene.' }); continue; } y.push({ yol: x.yol, ad, durum: 'tasindi', hedef: `${x.arsiv ? 'F:\\_Masaüstü EX\\20270111' : x.klasor + (x.tarih ? '\\' + x.tarih : '')}\\${ad}`, yeniAd: null, mesaj: null }); }
  const g = new Set(y.filter((x) => x.durum !== 'atlandi').map((x) => x.yol)); if (g.size) { eski.set(grup, once.filter((o) => g.has(o.yol))); gecmis.unshift({ grup, t: simdi, ogeler: y.filter((x) => x.hedef).map((x) => ({ id: grup + x.ad, ad: x.ad, hedef: x.hedef!, ne: x.durum, geri: false })) }); } masa = masa.filter((o) => !g.has(o.yol)); duyur({ olay: 'masa', masa }); return y;
}
export async function yanitla(is: string, v: Record<string, unknown>, dosyalar?: File[]): Promise<unknown> {
  kayit.push({ is, v });
  switch (is) {
    case 'basla': return { en: +(s.get('en') ?? innerWidth), boy: +(s.get('boy') ?? innerHeight), raf: raf(), masa, kisayol: 'Win+Alt+R', arsiv: 'F:\\_Masaüstü EX', simgeGizli: s.has('gizli'), masaDuzeni: s.has('duzenli') } satisfies Acilis;
    case 'masaBasla': return { en: +(s.get('en') ?? innerWidth), boy: +(s.get('boy') ?? innerHeight), ekran: 'deneme', engeller: s.has('engel') ? (JSON.parse(s.get('engel')!) as MasaAcilis['engeller']) : [], ogeler: s.has('dolu') ? denemeDoluMasa(simdi) : masa, raf: raf(), duzen: s.get('duzen'), duvar: s.get('duvar') ?? '', ikon: '' } satisfies MasaAcilis;
    case 'secim': case 'sagTik': case 'klasorSec': { const c = (globalThis as { __cevap?: Record<string, unknown> }).__cevap; return c?.[is] ?? null; }
    case 'adDegistir': { const y = v.yol as string, yeni = v.ad as string; if (masa.some((o) => o.ad === yeni)) throw new Error('Bu adda bir dosya zaten var.'); masa = masa.map((o) => (o.yol === y ? { ...o, ad: yeni, yol: y.slice(0, y.lastIndexOf('\\') + 1) + yeni } : o)); duyur({ olay: 'masa', masa }); return null; }
    case 'listele': { const d = denemeDosyalari(v.yol as string, simdi); return { klasorler: d.klasorler.map((k) => ({ ...k, yeni: /Autocad$/.test(k.yol) ? 2 : 0 })), dosyalar: d.dosyalar } satisfies Listeleme; }
    case 'baktim': projeler = projeler.map((p) => ({ ...p, klasorler: p.klasorler.map((k) => (k.yol === v.yol ? { ...k, yeni: 0 } : k)) })); duyur({ olay: 'raf', raf: raf() }); return null;
    case 'ara': { const m = (v.metin as string).toLocaleLowerCase('tr').split(' ').filter(Boolean); return projeler.slice(0, 3).flatMap((p) => p.klasorler.filter((k) => k.altlar?.length).flatMap((k) => denemeDosyalari(k.altlar![0]!.yol, simdi).dosyalar)).filter((d) => !adCoz(d.ad).yan && m.every((x) => d.ad.toLocaleLowerCase('tr').includes(x))); }
    case 'iz': return { benzer: denemeBenzer, izler: [{ sozcuk: '7315', proje: projeler[2]?.yol ?? '' }] } satisfies Izler;
    case 'tasi': return tasi(v.isler as Is[], v.grup as string);
    case 'birak': return tasi((dosyalar ?? []).map((d) => ({ yol: `C:\\Masa\\${d.name}`, klasor: v.klasor as string, ...(v.tarih ? { tarih: v.tarih as string } : {}) })), v.grup as string);
    case 'ikon': duyur({ olay: 'simge', gizli: v.goster === false }); return null;
    case 'gecmis': return gecmis;
    case 'geriAl': { const g = gecmis.find((x) => x.grup === v.grup)!, l = g.ogeler.filter((o) => !o.geri && (!v.id || o.id === v.id)); l.forEach((o) => { o.geri = true; }); masa = [...(eski.get(g.grup) ?? []).filter((o) => l.some((x) => x.ad === o.ad)), ...masa]; duyur({ olay: 'masa', masa }); return l.map((o) => ({ id: o.id, ad: o.ad, oldu: true, mesaj: null })) satisfies Geri[]; }
    default: return null;
  }
}
