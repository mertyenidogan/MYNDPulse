/** Widget'ın veri kaynağı: gerçek Pulse (firebase.ts) ya da uydurma veriyle deneme (deneme.ts) */
import type { HamVeri, Kisi } from './model';
import type { Islem } from './islem';

export type Durum = 'aciliyor' | 'giris' | 'hazir';
export interface Hal { durum: Durum; ben: Kisi | null; veri: HamVeri; cevrimdisi: boolean; hata: string }
export interface Kaynak {
  deneme: boolean;
  dinle(f: (h: Hal) => void): void;
  /** Değişikliği Pulse'a yazar; geri alma işlemini verir. Yazılamazsa Türkçe hata atar. */
  yaz(i: Islem): Promise<Islem>;
  giris(k: { idToken?: string; accessToken?: string }): Promise<void>;
  cikis(): Promise<void>;
}
export const BOS: HamVeri = { projeler: [], kisisel: null, ayar: null, ekip: [] };
export const yazabilir = (k: Kisi | null) => !!k && k.rol !== 'guest';
