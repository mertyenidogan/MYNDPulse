/** Günler Pulse'taki gibi 'YYYY-AA-GG' metnidir; hesap hep yerel saatle yapılır */
export type Gun = string;
const iki = (n: number) => String(n).padStart(2, '0');
export const GUN_AD = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
export const GUN_KISA = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
export const AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
export const gunYap = (d: Date): Gun => `${d.getFullYear()}-${iki(d.getMonth() + 1)}-${iki(d.getDate())}`;
export const saatYap = (d: Date) => `${iki(d.getHours())}:${iki(d.getMinutes())}`;
/** Öğlen alınır: yaz saati geçişinde gün kaymaz */
export const tarihYap = (g: Gun) => { const [y, a, b] = g.split('-').map(Number); return new Date(y!, a! - 1, b!, 12); };
export const ekle = (g: Gun, n: number): Gun => { const d = tarihYap(g); d.setDate(d.getDate() + n); return gunYap(d); };
export const fark = (a: Gun, b: Gun) => Math.round((tarihYap(a).getTime() - tarihYap(b).getTime()) / 864e5);
/** Pazartesi 0 … Pazar 6 */
export const haftaGunu = (g: Gun) => (tarihYap(g).getDay() + 6) % 7;
export const gecerliGun = (y: number, a: number, b: number): Gun | '' => { const d = new Date(y, a - 1, b, 12); return d.getMonth() === a - 1 && d.getDate() === b && y > 1999 && y < 2100 ? gunYap(d) : ''; };
/** Pulse'ta tarih alanı metin, ISO zaman, sayı ya da Firestore zamanı olabilir; gün ve varsa saat */
export function coz(v: unknown): { gun: Gun; saat: string } {
  const bos = { gun: '', saat: '' };
  if (!v) return bos;
  if (typeof v === 'object') { const o = v as { toDate?: () => Date; seconds?: number }; const d = v instanceof Date ? v : o.toDate ? o.toDate() : typeof o.seconds === 'number' ? new Date(o.seconds * 1000) : null; return d && !isNaN(+d) ? { gun: gunYap(d), saat: saatYap(d) } : bos; }
  if (typeof v === 'number') { const d = new Date(v); return isNaN(+d) ? bos : { gun: gunYap(d), saat: saatYap(d) }; }
  const s = String(v).trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  if (m) return { gun: gecerliGun(+m[1]!, +m[2]!, +m[3]!), saat: '' };
  m = /^(\d{1,2})[./](\d{1,2})[./](\d{4})$/.exec(s);
  if (m) return { gun: gecerliGun(+m[3]!, +m[2]!, +m[1]!), saat: '' };
  const d = new Date(s);
  return isNaN(+d) || !/^\d{4}-/.test(s) ? bos : { gun: gunYap(d), saat: saatYap(d) };
}
export const kisaTarih = (g: Gun, bugun: Gun) => { const d = tarihYap(g); return `${d.getDate()} ${AY[d.getMonth()]}${g.slice(0, 4) === bugun.slice(0, 4) || Math.abs(fark(g, bugun)) < 120 ? '' : ' ' + d.getFullYear()}`; };
export const uzunTarih = (g: Gun) => { const d = tarihYap(g); return `${d.getDate()} ${AY[d.getMonth()]} ${GUN_AD[d.getDay()]}`; };
export const gunKisa = (g: Gun) => { const d = tarihYap(g); return `${GUN_KISA[d.getDay()]} ${d.getDate()}`; };
