/** Günün akışı: bugün bitenler, ekipte kimin hangi işte olduğu, hatırlatmalar */
import { yazi, type Gorunum, type Ham, type Is, type Kisi } from './model';
import { fark, type Gun } from './tarih';
import type { Secim } from './kabuk';

/* ---- bugün bitenler ----
   Pulse, proje görevinin ne zaman bittiğini saklamaz. Widget gün içinde açık gördüğü işlerin bittiğini kendisi not eder; not yalnız bu bilgisayardadır. */
export interface Gunluk { gun: Gun; uid: string; bas: number; acik: string[]; biten: string[]; bildirilen: string[] }
/** Gün başında ekrana önce dünkü önbellek gelebilir: bu sürede başka yerde bitmiş görünen iş bugüne sayılmaz */
const ISINMA = 12e4;
export function gunlukIsle(o: Gunluk | null, isler: Is[], bugun: Gun, uid: string, simdi: number): Gunluk {
  const g = o && o.gun === bugun && o.uid === uid ? o : { gun: bugun, uid, bas: simdi, acik: [], biten: [], bildirilen: [] };
  const acik = new Set(g.acik), biten = new Set(g.biten), isinma = simdi - g.bas < ISINMA;
  for (const { anahtar: k, bitti, bittigi } of isler) if (!bitti) { acik.add(k); biten.delete(k); } else if (bittigi === bugun || (!isinma && acik.has(k))) biten.add(k); else if (!biten.has(k)) acik.delete(k);
  return g === o && acik.size === g.acik.length && biten.size === g.biten.length && g.biten.every((k) => biten.has(k)) && g.acik.every((k) => acik.has(k)) ? g : { ...g, acik: [...acik], biten: [...biten] };
}
const YER = 'mynd-gun';
export const gunlukOku = (): Gunluk | null => { try { const g = JSON.parse(localStorage.getItem(YER) ?? 'null') as Gunluk | null; return g && [g.acik, g.biten, g.bildirilen].every(Array.isArray) ? g : null; } catch { return null; } };
export const gunlukSakla = (g: Gunluk) => { try { localStorage.setItem(YER, JSON.stringify(g)); } catch { /* yer yoksa yalnız bu oturumda bilinir */ } };

/** 17.30'dan sonra gün özetlenir */
export const aksamMi = (simdi: number) => { const d = new Date(simdi); return d.getHours() * 60 + d.getMinutes() >= 1050; };

/* ---- ekip bugün ---- */
export interface EkipSatir { ad: string; is: Is | null; dahasi: number }
/** Bugünkü iş önce, sonra en yeni geciken, sonra başlamış ya da bir hafta içinde bitecek olan. Kalanlar bugünün işi değildir */
function sira(i: Is, bugun: Gun): [number, number] | null {
  if (!i.gun) return null; const n = fark(i.gun, bugun); return n === 0 ? [0, 0] : n < 0 ? [1, -n] : n <= 7 || (i.basla && i.basla <= bugun) ? [2, n] : null;
}
/** Kişi başına bir satır; oturumu açan kişi yoktur, onun işleri zaten listededir */
export function ekipBugun(isler: Is[], ekip: unknown[], ben: Kisi, bugun: Gun): EkipSatir[] {
  const kisiler: { ad: string; adlar: string[]; isler: Is[] }[] = [], kucult = (s: string) => s.trim().toLowerCase(), on = (e: string) => e.split('@')[0]!, benim = new Set([...ben.adlar, ben.eposta, on(ben.eposta), ben.uid].map(kucult).filter(Boolean));
  const kisi = (ad: string, eposta = '') => { const adlar = [ad, eposta, on(eposta)].map(kucult).filter(Boolean); if (!adlar.length || adlar.some((x) => benim.has(x))) return null; const k = kisiler.find((x) => x.adlar.some((a) => adlar.includes(a))); if (k) return k; const y = { ad: ad.includes('@') || !ad ? on(ad || eposta) : ad, adlar, isler: [] as Is[] }; kisiler.push(y); return y; };
  for (const u of ekip) { if (typeof u === 'string') kisi(yazi(u)); else if (u && typeof u === 'object') { const o = u as Ham; if (yazi(o.role) !== 'guest') kisi(yazi(o.name), yazi(o.email)); } }
  for (const i of isler) if (!i.bitti && i.kisi && sira(i, bugun)) kisi(i.kisi)?.isler.push(i);
  const ilk = (s: string) => s.split(/\s+/)[0]!, kisa = (ad: string) => { const p = ad.split(/\s+/), es = kisiler.filter((x) => ilk(x.ad) === p[0]).length > 1; return es && p.length > 1 ? `${p[0]} ${p[p.length - 1]!.charAt(0)}.` : p[0]!; };
  return kisiler.map((k) => { const l = k.isler.map((i) => ({ i, s: sira(i, bugun)! })).sort((a, b) => a.s[0] - b.s[0] || a.s[1] - b.s[1] || (a.i.saat || '99').localeCompare(b.i.saat || '99')); return { ad: kisa(k.ad), is: l[0]?.i ?? null, dahasi: l[0] && l[0].s[0] < 2 ? l.filter((x) => x.s[0] === l[0]!.s[0]).length - 1 : 0 }; })
    .sort((a, b) => +!a.is - +!b.is || a.ad.localeCompare(b.ad, 'tr'));
}

/* ---- Windows bildirimleri ---- */
export interface Bildirim { anahtar: string; baslik: string; metin: string }
/** Şu an gösterilmesi gerekenler. Saati ya da günü değişen olay yeniden hatırlatılır */
export function bildirimler(g: Gorunum, bugun: Gun, simdi: number, secim: Secim, gosterilen: string[]): Bildirim[] {
  const l: Bildirim[] = [], d = new Date(simdi), saat = d.getHours() * 60 + d.getMinutes(), proje = (id: string) => g.projeler.find((p) => p.id === id);
  if (secim.toplanti) for (const t of g.toplantilar) {
    if (!t.benim || t.gun !== bugun || !t.saat) continue; const dk = Math.ceil((+new Date(`${t.gun}T${t.saat}`) - simdi) / 6e4);
    if (dk >= 1 && dk <= 10) l.push({ anahtar: `t|${t.id}|${t.gun}|${t.saat}`, baslik: t.ad, metin: [`${dk} dakika sonra, saat ${t.saat}`, proje(t.proje)?.ad].filter(Boolean).join('\n') });
  }
  if (secim.teslim && saat >= 510 && saat < 1050) for (const p of g.projeler) if (p.teslim === bugun) l.push({ anahtar: `p|${p.id}|${bugun}`, baslik: `Bugün teslim: ${p.ad}`, metin: [p.asama, p.acikIs ? `${p.acikIs} açık iş var` : 'Açık iş kalmadı'].filter(Boolean).join('\n') });
  return l.filter((x) => !gosterilen.includes(x.anahtar));
}
