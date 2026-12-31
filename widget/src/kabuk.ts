/** Windows programıyla (windows/Program.cs) konuşur. Tarayıcıda açılınca program yoktur; istekler sessizce geçilir. */
export interface Dosya { ad: string; yer: string; kod: string; zaman: number; sayi: number; yol: string }
export interface Sunucu { kok: string; durum: 'yok' | 'taraniyor' | 'hazir'; dosyalar: Dosya[]; klasorler: { kod: string; no: string; yol: string }[] }
/** yazi: zeminsiz, duvar kâğıdının üstüne yazılmış gibi. kart: eski, zeminli görünüm */
export type Stil = 'yazi' | 'kart';
/** Duvar kâğıdına göre yazı rengi; doku: arkası ne kadar karışık (0-1), gölge ona göre güçlenir. karisik: yarısı açık yarısı koyu, altına yumuşak gölge gerekir */
export interface Ton { yazi: 'acik' | 'koyu'; doku: number; karisik?: boolean }
/** Sağ tık menüsünden açılıp kapananlar: iki bildirim, iki bölüm */
export interface Secim { toplanti: boolean; teslim: boolean; ekip: boolean; aksam: boolean }
export interface Acilis { mod: Mod; kapsam: Kapsam; en: number; boy: number; sunucu: Sunucu | null; stil?: Stil; ton?: Ton; onde?: boolean; secim?: Secim }
export type Mod = 'ozet' | 'normal' | 'detay';
export type Kapsam = 'ben' | 'ekip';
export type Olay = { olay: 'ekran'; en: number; boy: number } | { olay: 'mod'; mod: Mod } | { olay: 'kapsam'; kapsam: Kapsam } | { olay: 'odak' } | { olay: 'stil'; stil: Stil } | { olay: 'ton'; ton: Ton } | { olay: 'onde'; onde: boolean } | { olay: 'secim'; secim: Secim } | { olay: 'cikis' } | { olay: 'sunucu'; sunucu: Sunucu } | { olay: 'kimlik'; idToken?: string; accessToken?: string } | { olay: 'girisBitti'; hata?: string };

interface Webview { postMessage(s: unknown): void; addEventListener(t: 'message', f: (e: { data: unknown }) => void): void }
const w = (globalThis as { chrome?: { webview?: Webview } }).chrome?.webview;
const bekleyen = new Map<number, { ok: (v: unknown) => void; no: (e: Error) => void }>(), dinleyen = new Set<(o: Olay) => void>();
let no = 0;
w?.addEventListener('message', (e) => {
  const m = e.data as { n?: number; ok?: unknown; hata?: string } & Partial<Olay>;
  if (typeof m?.n === 'number') { const b = bekleyen.get(m.n); bekleyen.delete(m.n); if (m.hata !== undefined) b?.no(new Error(m.hata)); else b?.ok(m.ok ?? null); }
  else if (m?.olay) dinleyen.forEach((f) => f(m as Olay));
});
export const kabukVar = !!w;
export const olaylar = (f: (o: Olay) => void) => { dinleyen.add(f); return () => { dinleyen.delete(f); }; };
export function iste<T = null>(is: string, v: Record<string, unknown> = {}): Promise<T> {
  if (!w) return Promise.resolve(null as T);
  return new Promise<T>((ok, no_) => { const n = ++no; bekleyen.set(n, { ok: ok as (v: unknown) => void, no: no_ }); w.postMessage(JSON.stringify({ n, is, ...v })); });
}
