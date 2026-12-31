/** Windows programıyla (windows/Pencere.cs) konuşur. Tarayıcıda açılınca program yoktur; uydurma veriyle çalışan bir benzeri (deneme.ts) yanıt verir. */
import type { Dosya } from './ad';
import type { Benzer, MasaOge } from './oner';
import type { HamProje } from './sablon';

export interface Raf { kok: string; durum: 'yok' | 'taraniyor' | 'hazir'; tamam: boolean; sayi: number; projeler: HamProje[] }
export interface Acilis { en: number; boy: number; raf: Raf; masa: MasaOge[]; kisayol: string; arsiv: string; simgeGizli: boolean }
export interface Listeleme { klasorler: { ad: string; yol: string; yeni: number }[]; dosyalar: Dosya[]; cok?: boolean }
export interface Is { yol: string; klasor?: string; tarih?: string; arsiv?: boolean }
export interface Sonuc { yol: string; ad: string; durum: 'tasindi' | 'kopyalandi' | 'ayni' | 'atlandi'; hedef: string | null; yeniAd: string | null; mesaj: string | null }
export interface Geri { id: string; ad: string; oldu: boolean; mesaj: string | null }
export interface Gecmis { grup: string; t: number; ogeler: { id: string; ad: string; hedef: string; ne: string; geri: boolean }[] }
export interface Izler { benzer: Benzer[]; izler: { sozcuk: string; proje: string }[] }
export type Yer = 'ara' | 'toparla' | 'gecmis';
export type Olay = { olay: 'ekran'; en: number; boy: number } | { olay: 'raf'; raf: Raf } | { olay: 'masa'; masa: MasaOge[] } | { olay: 'odak' } | { olay: 'git'; yer: Yer } | { olay: 'arsiv'; arsiv: string } | { olay: 'simge'; gizli: boolean } | { olay: 'tasima'; grup: string; sira: number; toplam: number; ad: string; oran: number };

interface Webview { postMessage(s: unknown): void; postMessageWithAdditionalObjects(s: unknown, l: unknown[]): void; addEventListener(t: 'message', f: (e: { data: unknown }) => void): void }
const w = (globalThis as { chrome?: { webview?: Webview } }).chrome?.webview;
const bekleyen = new Map<number, { ok: (v: unknown) => void; no: (e: Error) => void }>(), dinleyen = new Set<(o: Olay) => void>(); let no = 0;
export const kabukVar = !!w;
export const duyur = (o: Olay) => dinleyen.forEach((f) => f(o));
export const olaylar = (f: (o: Olay) => void) => { dinleyen.add(f); return () => { dinleyen.delete(f); }; };
w?.addEventListener('message', (e) => {
  const m = e.data as { n?: number; ok?: unknown; hata?: string } & Partial<Olay>;
  if (typeof m?.n === 'number') { const b = bekleyen.get(m.n); bekleyen.delete(m.n); if (m.hata !== undefined) b?.no(new Error(m.hata)); else b?.ok(m.ok ?? null); } else if (m?.olay) duyur(m as Olay);
});
export async function iste<T = null>(is: string, v: Record<string, unknown> = {}, dosyalar?: File[]): Promise<T> {
  if (!w) return (await import('./deneme')).yanitla(is, v, dosyalar) as T;
  return new Promise<T>((ok, no_) => { const n = ++no, s = JSON.stringify({ n, is, ...v }); bekleyen.set(n, { ok: ok as (v: unknown) => void, no: no_ }); if (dosyalar) w.postMessageWithAdditionalObjects(s, dosyalar); else w.postMessage(s); });
}
