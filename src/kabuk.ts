/**
 * Kurulu program (Windows .exe, Android .apk) içinde çalışırken kabukla konuşur: dosya kaydetme, paylaşma, tarayıcıda Google girişi.
 * Kabukların kodu kabuk/ altındadır. Tarayıcıda KABUK null'dur ve buradaki hiçbir şey çağrılmaz.
 */
const W = globalThis as any;
/** Kabuğun içindeki sayfanın adresi. .example alan adı kimseye verilmez, internete çıkmaz. */
export const KABUK_YER = 'mynd-eskiz.example';
export const KABUK: 'windows' | 'android' | null = W.MyndKabuk ? 'android' : W.chrome?.webview && W.location?.host === KABUK_YER ? 'windows' : null;

const bekler = new Map<number, [(v: any) => void, (e: Error) => void]>(), dinler = new Map<string, () => void>(); let n = 0;
function geldi(m: any) { if (m?.olay) { dinler.get(m.olay)?.(); return; } const b = bekler.get(m?.n); if (!b) return; bekler.delete(m.n); if (m.hata !== undefined) b[1](Object.assign(new Error(m.hata || 'Yapılamadı.'), m.vazgecti ? { name: 'AbortError' } : {})); else b[0](m.ok ?? null); }
if (KABUK === 'windows') W.chrome.webview.addEventListener('message', (e: any) => geldi(e.data)); else if (KABUK) W.__kabuk = geldi;
/** Kabuktan bir iş ister */
export function kabuk<T = void>(is: string, v: object = {}): Promise<T> { return new Promise<T>((ok, no) => { const m = JSON.stringify({ n: ++n, is, ...v }); bekler.set(n, [ok, no]); if (KABUK === 'windows') W.chrome.webview.postMessage(m); else W.MyndKabuk.cagir(m); }); }
/** Kabuğun kendiliğinden verdiği haberler: 'gelen' dosya açıldı, 'kapan' pencere kapanıyor */
export const kabukDinle = (olay: string, f: () => void) => { dinler.set(olay, f); };

export const b64 = (b: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] ?? ''); r.onerror = () => no(r.error); r.readAsDataURL(b); });
export const b64Coz = (s: string) => { const t = atob(s), u = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); return u; };
export interface KabukDosya { ad: string; tur: string; b64: string }
export const dosyaVer = async (ad: string, b: Blob): Promise<KabukDosya> => ({ ad, tur: b.type, b64: await b64(b) });
/** Başka programdan açılan ya da paylaşılan dosyalar */
export async function kabukGelen(): Promise<{ metin: string; dosyalar: File[] } | null> { const g = await kabuk<{ metin?: string; dosyalar?: KabukDosya[] } | null>('gelen'); return g && (g.metin || g.dosyalar?.length) ? { metin: g.metin ?? '', dosyalar: (g.dosyalar ?? []).map((d) => new File([b64Coz(d.b64)], d.ad, { type: d.tur })) } : null; }

// Android geri tuşu: açık pencere ya da menü varsa onu kapatır; yoksa kabuk ikinci basışta programdan çıkar
if (KABUK === 'android') W.__geri = () => { const d = [...document.querySelectorAll('dialog[open]')].at(-1); if (d) { d.dispatchEvent(new Event('cancel', { cancelable: true })); return true; } const acik = !!document.querySelector('.menu-liste, .yay, .ks-ince'); dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return acik; };
