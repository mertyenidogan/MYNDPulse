/** Ekranda görünen kısa zaman ve yer sözleri */
const AY = 'Ocak Şubat Mart Nisan Mayıs Haziran Temmuz Ağustos Eylül Ekim Kasım Aralık'.split(' '), iki = (n: number) => String(n).padStart(2, '0');
const gunBasi = (ms: number) => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return +d; };
export function zamanSoz(ms: number, simdi: number): string { if (!ms) return ''; const d = new Date(ms), f = Math.round((gunBasi(simdi) - gunBasi(ms)) / 864e5), sa = `${iki(d.getHours())}:${iki(d.getMinutes())}`; return f === 0 ? `bugün ${sa}` : f === 1 ? `dün ${sa}` : `${d.getDate()} ${AY[d.getMonth()]}${d.getFullYear() === new Date(simdi).getFullYear() || f < 120 ? '' : ' ' + d.getFullYear()}`; }
/** '20270111' → '11 Ocak 2027'; tarih değilse boş */
export function gunSoz(s: string): string { const m = /^(20\d\d)(\d\d)(\d\d)(?!\d)/.exec(s); return m && +m[2]! > 0 && +m[2]! < 13 && +m[3]! > 0 && +m[3]! < 32 ? `${+m[3]!} ${AY[+m[2]! - 1]} ${m[1]}` : ''; }
export const buyuk = (s: string) => s.charAt(0).toLocaleUpperCase('tr') + s.slice(1);
