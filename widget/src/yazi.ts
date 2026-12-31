/** Yazı görünümünün cümleleri ve tıklanır yerleri */
import type { Toplanti } from './model';

const SAYI = ['', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz', 'on'], sayi = (n: number) => SAYI[n] ?? String(n);
const buyuk = (s: string) => s.charAt(0).toLocaleUpperCase('tr') + s.slice(1);
/** Günün durumu tek cümle; ortadaki parça vurgulanır */
export function isSoz(n: number, kendi: boolean, gec = false): { duz: string; parca: string[] } {
  const parca = gec ? ['', buyuk(sayi(n)), ` ${kendi ? 'işin' : 'iş'} gecikti.`] : n ? ['Bugün ', kendi ? `${sayi(n)} işin` : `ekipte ${sayi(n)} iş`, ' var.'] : ['Bugün ', kendi ? 'işin yok' : 'ekipte iş yok', '.']; return { duz: parca.join(''), parca };
}
/** Akşam: başlıkta bitenler, altında yarına kalanlar. Hiç iş bitmediyse başlık gündüzki gibi kalır */
export function aksamSoz(biten: number, kalan: number, yarin: number, kendi: boolean): { baslik: { duz: string; parca: string[] } | null; kapanis: { duz: string; ek: string } | null } {
  const parca = kendi ? ['Bugün ', `${sayi(biten)} iş`, ' bitirdin.'] : ['Ekip bugün ', `${sayi(biten)} iş`, ' bitirdi.'];
  const duz = kalan ? `${buyuk(sayi(kalan))} iş yarına kaldı` : biten ? 'Bugünün işleri tamam' : '', ek = yarin ? (duz ? `yarın ${sayi(yarin)} iş${kalan ? ' daha' : ''} var` : `Yarın ${sayi(yarin)} ${kendi ? 'işin' : 'iş'} var`) : '';
  return { baslik: biten ? { duz: parca.join(''), parca } : null, kapanis: duz || ek ? { duz, ek } : null };
}
/** Süren ya da bugün sıradaki toplantı */
export function toplantiSoz(l: Toplanti[], simdi: number): { ad: string; ne: string } | null {
  const s = l.map((t) => ({ t, bas: +new Date(`${t.gun}T${t.saat || '00:00'}`) })).filter((x) => x.t.saat && x.t.bitis > simdi).sort((a, b) => a.bas - b.bas)[0]; if (!s) return null; const dk = Math.ceil((s.bas - simdi) / 6e4);
  return { ad: s.t.ad, ne: dk <= 0 ? 'şimdi sürüyor' : dk < 60 ? `${dk} dakika sonra` : `saat ${s.t.saat}` };
}
/** Yazı olan yerler, pencerenin gerçek pikseliyle [x, y, en, boy]. Kalanı masaüstüne aittir */
export function doluYerler(kok: Element): number[][] {
  const o = devicePixelRatio, l: number[][] = [], pay = 5; for (const e of kok.querySelectorAll('h2, h3, p, li, .cumle, .ekle, .kapsam, .sonra, .dosya, .bildirim, .orta')) { const r = e.getBoundingClientRect(), u = e.closest('.kay')?.getBoundingClientRect(), ust = Math.max(r.top, u?.top ?? 0), alt = Math.min(r.bottom, u?.bottom ?? 1e5); if (r.width < 2 || alt - ust < 2) continue; l.push([r.left - pay, ust - pay, r.width + 2 * pay, alt - ust + 2 * pay].map((x) => Math.round(x * o))); } return l.slice(0, 200);
}
