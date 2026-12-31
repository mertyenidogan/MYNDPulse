/** Dosya ve klasör adlarını okur: proje kodu, tarih, sürüm. Yalnız ada bakar, dosyaya dokunmaz. */
export const kucuk = (s: string) => s.toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i');
/** Karşılaştırma biçimi: küçük harf, Türkçe işaretsiz, yalnız harf ve rakam. Windows tarafındaki Dizin.Duz ile aynı sonucu verir. */
export const duz = (s: string) => kucuk(s).replace(/[^\p{L}\d]/gu, '');
/** Sözcükler: ayraçta, küçükten büyük harfe geçişte ve harf ile rakam arasında bölünür (107Ada → 107, ada) */
export const parcala = (s: string) => s.replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2').replace(/(\p{L})(\d)/gu, '$1 $2').replace(/(\d)(\p{L})/gu, '$1 $2').split(/[^\p{L}\d]+/u).filter(Boolean).map(kucuk);
const iki = (n: number | string) => String(n).padStart(2, '0');

export interface Gun8 { gun: string; bas: number; son: number }
/** Addaki ilk geçerli tarih, 'yyyyMMdd': 20270111, 2027.01.11, 2027-1-11, 11.01.2027, 11012027 */
export function tarihBul(s: string): Gun8 | null {
  const gecer = (y: string, a: string, g: string) => { const d = new Date(+y, +a - 1, +g, 12); return +y > 1999 && +y < 2100 && d.getMonth() === +a - 1 && d.getDate() === +g ? `${y}${iki(a)}${iki(g)}` : ''; };
  const desen: [RegExp, (m: RegExpExecArray) => string][] = [
    [/(?<!\d)(20\d\d)(\d\d)(\d\d)(?!\d)/g, (m) => gecer(m[1]!, m[2]!, m[3]!)], [/(?<!\d)(20\d\d)([.\-_])(\d{1,2})\2(\d{1,2})(?!\d)/g, (m) => gecer(m[1]!, m[3]!, m[4]!)],
    [/(?<!\d)(\d{1,2})([.\-_])(\d{1,2})\2(20\d\d)(?!\d)/g, (m) => gecer(m[4]!, m[3]!, m[1]!)], [/(?<!\d)(\d\d)(\d\d)(20\d\d)(?!\d)/g, (m) => gecer(m[3]!, m[2]!, m[1]!)],
  ];
  let ilk: Gun8 | null = null;
  for (const [r, f] of desen) for (const m of s.matchAll(r)) { const gun = f(m as RegExpExecArray); if (gun && (!ilk || m.index < ilk.bas)) ilk = { gun, bas: m.index, son: m.index + m[0].length }; }
  return ilk;
}

export interface Ad { baslik: string; anahtar: string; uzanti: string; surum: number; surumYazi: string; gun: string; sira: number; yan: boolean }
/** Programların kendi bıraktığı yan dosyalar: yedek, kilit, geçici */
export const YAN = /(^~\$|^~|\.(bak|dwl2?|sv\$|ac\$|tmp|temp|skb|err|dmp|lck|laccdb|rvt\.slog)$|_recover\d*\.(dwg|bak)$|\.\d{4}\.(rvt|rfa)$|^(thumbs\.db|desktop\.ini|\.ds_store)$)/i;
const ON_EK = /^\d{2,4}[_\-](?!ada[_\-]|parsel[_\-])(?=\d*\p{L})[\p{L}\d]{2,6}(?:[_\- ]\p{L}\d?(?=[_\- ]))*[_\- ]+/iu;
const duzelt = (s: string) => s.replace(/[_\s]+/g, ' ').replace(/\s*-\s*(?=-|$)/g, ' ').replace(/^[\s\-.,()]+|[\s\-.,(]+$/g, '').replace(/ {2,}/g, ' ').trim();

export function adCoz(ad: string): Ad {
  const n = ad.lastIndexOf('.'), uzanti = n > 0 ? kucuk(ad.slice(n + 1)) : ''; let g = n > 0 ? ad.slice(0, n) : ad, sira = 0, surum = -1, surumYazi = '';
  g = g.replace(/\s*(?:\((\d{1,3})\)|- (?:kopya|copy)(?: \(\d+\))?)\s*$/i, (_, k: string | undefined) => { sira = k ? +k / 1000 : .0005; return ''; });
  const t = tarihBul(g); if (t) { let son = t.son; const s = /^[-_ ](\d{1,2})(?=$|[_\- .])/.exec(g.slice(son)); if (s) { sira += +s[1]!; son += s[0].length; } g = `${g.slice(0, t.bas)}\u0001${g.slice(son)}`; }
  g = g.replace(/(?<![\p{L}\d])(v|ver|rev|rv|r)([ ._-]?)(\d{1,3})(?:[._](\d{1,2})(?!\d))?(?![\p{L}\d])/iu, (x, h: string, _a, b: string, k: string | undefined) => { surum = +b + (k ? +k / 100 : 0); surumYazi = h.length > 1 || h === 'R' ? x : `v${+b}${k ? '.' + +k : ''}`; return '\u0001'; });
  g = g.replace(/[_\- .]*\u0001[_\- .]*/g, (_, i: number, h: string) => (i === 0 || h.slice(i).replace(/[_\- .\u0001]/g, '') === '' ? '' : ' '));
  const on = ON_EK.exec(g + ' ')?.[0] ?? '', govde = duzelt(g.slice(on.trimEnd().length)); const harf = /\p{L}/u.test(govde);
  return { baslik: harf || !on ? govde || ad : [on.replace(/[_\- ]+$/, ''), govde].filter(Boolean).join(' '), anahtar: `${duz(g)}.${uzanti}`, uzanti, surum, surumYazi, gun: t?.gun ?? '', sira, yan: YAN.test(ad) };
}
/** Sunucuda aynı işin başka sürümünü aramak için adın baştan değişmeyen kısmı ('Kat Planı_v3' → 'katplani') */
export function kokBul(ad: string): string { const n = ad.lastIndexOf('.'), g = (n > 0 ? ad.slice(0, n) : ad), t = tarihBul(g)?.bas ?? g.length, v = /(?<![\p{L}\d])(?:v|ver|rev|rv|r)[ ._-]?\d{1,3}(?![\p{L}\d])/iu.exec(g)?.index ?? g.length; return duz(g.slice(0, Math.min(t, v)).replace(/\s*(\(\d{1,3}\)|- (kopya|copy))\s*$/i, '')); }

export interface Dosya { ad: string; yol: string; boy: number; zaman: number; yeni?: boolean }
export interface Grup { anahtar: string; baslik: string; uzanti: string; son: Dosya; surum: string; eskiler: Dosya[]; yeni: boolean }
/** Aynı işin sürümleri tek satırda toplanır; en yenisi öndedir. Yedek ve kilit dosyaları ayrılır. */
export function grupla(l: Dosya[]): { gruplar: Grup[]; yan: Dosya[] } {
  const g = new Map<string, { d: Dosya; a: Ad }[]>(), yan: Dosya[] = [];
  for (const d of l) { const a = adCoz(d.ad); if (a.yan) { yan.push(d); continue; } const x = g.get(a.anahtar); if (x) x.push({ d, a }); else g.set(a.anahtar, [{ d, a }]); }
  const gruplar = [...g].map(([anahtar, x]) => { x.sort((p, q) => q.a.surum - p.a.surum || q.a.gun.localeCompare(p.a.gun) || q.a.sira - p.a.sira || q.d.zaman - p.d.zaman); const s = x[0]!; return { anahtar, baslik: s.a.baslik, uzanti: s.a.uzanti, son: s.d, surum: s.a.surumYazi, eskiler: x.slice(1).map((y) => y.d), yeni: x.some((y) => y.d.yeni) }; });
  return { gruplar: gruplar.sort((a, b) => b.son.zaman - a.son.zaman || a.baslik.localeCompare(b.baslik, 'tr')), yan };
}
