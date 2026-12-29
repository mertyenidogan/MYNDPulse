/** Güneşin yeri: yön, saat ve gün. Kuzey, planın yukarısından saat yönünde derecedir; saat o yerin saatidir, dakika olarak. */
import type { Rec, XYZ } from './types';

export interface Yer { ad: string; enlem: number; boylam: number; /** UTC'den saat farkı */ dilim: number; /** saat farkı verilmedi, boylamdan bulundu */ tahmini?: 1 }
/** Projenin yeri ve kuzeyi: bütün cihazlarda ortak. bim: MYND BIM'den geldi, elle değiştirilmedi */
export interface GunesRec extends Rec { k: 'gunes'; project: string; kuzey: number; yer: Yer; bim?: 1 }
export const gunesKimlik = (proje: string) => 'gn-' + proje;

const tr = (ad: string, enlem: number, boylam: number): Yer => ({ ad, enlem, boylam, dilim: 3 });
export const YERLER: Yer[] = [tr('İstanbul', 41.01, 28.98), tr('Ankara', 39.93, 32.86), tr('İzmir', 38.42, 27.14), tr('Adana', 37, 35.32), tr('Antalya', 36.89, 30.71), tr('Bodrum', 37.03, 27.43), tr('Bursa', 40.19, 29.06), tr('Çanakkale', 40.15, 26.41), tr('Diyarbakır', 37.91, 40.24), tr('Erzurum', 39.9, 41.27), tr('Eskişehir', 39.78, 30.52), tr('Gaziantep', 37.07, 37.38), tr('Kayseri', 38.73, 35.49), tr('Konya', 37.87, 32.49), tr('Mersin', 36.8, 34.63), tr('Samsun', 41.29, 36.33), tr('Trabzon', 41, 39.72), tr('Van', 38.49, 43.38)];

const AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'], BOY = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
/** Yılın kaçıncı günü, 1–365 */
export const gunNo = (ay: number, gun: number) => BOY.slice(0, ay - 1).reduce((t, v) => t + v, 0) + Math.min(gun, BOY[ay - 1]);
export function gunAdi(n: number) { let k = Math.max(1, Math.min(365, Math.round(n))), a = 0; while (k > BOY[a]) k -= BOY[a++]; return `${k} ${AY[a]}`; }
export const saatAdi = (dk: number) => { const d = ((Math.round(dk) % 1440) + 1440) % 1440; return `${String(Math.floor(d / 60)).padStart(2, '0')}:${String(d % 60).padStart(2, '0')}`; };
/** Gölgenin en uzun, ortalama ve en kısa olduğu günler */
export const GUNLER: [string, number][] = [['21 Mar', gunNo(3, 21)], ['21 Haz', gunNo(6, 21)], ['23 Eyl', gunNo(9, 23)], ['21 Ara', gunNo(12, 21)]];

const R = Math.PI / 180;
/** NOAA'nın yaklaşık bağıntıları: eğim (radyan) ve saat düzeltmesi (dakika). Yanılgı derecenin yarısından az. */
function gunluk(gun: number, dk: number) {
  const g = ((2 * Math.PI) / 365) * (gun - 1 + (dk / 60 - 12) / 24);
  return { d: 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g), e: 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g)) };
}
export interface Gunes { /** ufkun üstünde kaç derece */ yuk: number; /** kuzeyden saat yönünde derece */ az: number; /** planda güneşe giden birim yön */ s: XYZ }
export function gunes(yer: Yer, kuzey: number, gun: number, dk: number): Gunes {
  const { d, e } = gunluk(gun, dk), f = yer.enlem * R, H = ((dk + e + 4 * yer.boylam - 60 * yer.dilim) / 4 - 180) * R, y = Math.asin(Math.max(-1, Math.min(1, Math.sin(f) * Math.sin(d) + Math.cos(f) * Math.cos(d) * Math.cos(H)))), a = Math.atan2(Math.sin(H) * Math.cos(d), Math.cos(H) * Math.cos(d) * Math.sin(f) - Math.sin(d) * Math.cos(f)) + Math.PI, t = a + kuzey * R;
  return { yuk: y / R, az: (a / R + 360) % 360, s: [Math.cos(y) * Math.sin(t), Math.cos(y) * Math.cos(t), Math.sin(y)] };
}
/** Gün doğumu, öğle ve gün batımı; güneş hiç batmıyorsa bütün gün, hiç doğmuyorsa null */
export function gunBoyu(yer: Yer, gun: number): { dog: number; ogle: number; bat: number } | null {
  const { d, e } = gunluk(gun, 720), f = yer.enlem * R, ogle = 720 - 4 * yer.boylam + 60 * yer.dilim - e, c = (Math.sin(-0.833 * R) - Math.sin(f) * Math.sin(d)) / (Math.cos(f) * Math.cos(d));
  if (c > 1) return null; if (c < -1) return { dog: 0, ogle, bat: 1439 }; const h = (Math.acos(c) / R) * 4; return { dog: Math.max(0, ogle - h), ogle, bat: Math.min(1439, ogle + h) };
}
const YON = ['kuzeyde', 'kuzeydoğuda', 'doğuda', 'güneydoğuda', 'güneyde', 'güneybatıda', 'batıda', 'kuzeybatıda'];
export const nerede = (az: number) => YON[Math.round(az / 45) % 8];
/** Planda kuzeyi gösteren birim yön */
export const kuzeyYonu = (k: number): [number, number] => [Math.sin(k * R), Math.cos(k * R)];
export const acisi = (k: number) => ((Math.round(k * 10) / 10) % 360 + 360) % 360;

/** Dışarıdan gelen yer kaydı: sayısı eksik ya da sınır dışı olan alınmaz */
export function yerOku(q: any): Yer | null {
  const n = (v: unknown, m: number) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= m; if (!q || !n(q.lat, 90) || !n(q.lon, 180)) return null;
  const tr = q.lat > 35.7 && q.lat < 42.2 && q.lon > 25.6 && q.lon < 44.9, var_ = n(q.utcOffset, 14); /* Türkiye boylamından bir saat ileridedir */
  return { ad: typeof q.name === 'string' && q.name.trim() ? q.name.trim().slice(0, 40) : 'BIM konumu', enlem: q.lat, boylam: q.lon, dilim: var_ ? q.utcOffset : tr ? 3 : Math.round(q.lon / 15), ...(var_ || tr ? {} : { tahmini: 1 as const }) };
}
