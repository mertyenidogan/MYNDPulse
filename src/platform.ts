/** Çalıştığı yer: tarayıcı, kurulu program (bkz. kabuk.ts) ya da claude.ai yayını. */
import { dosyaVer, KABUK, kabuk } from './kabuk';
declare const __TEK__: boolean;
declare const __SURUM__: string;
export const TEK = __TEK__;
export const SURUM = __SURUM__;
const claude = (): any => (globalThis as any).claude;
export const yayinda = () => TEK && typeof claude()?.use === 'function';

const bekleyen = new Map<string, Promise<any>>();
/** Yayın yeteneği; yoksa ya da izin verilmediyse null */
export function yetenek(ad: string): Promise<any> {
  if (!yayinda()) return Promise.resolve(null);
  let p = bekleyen.get(ad); if (!p) { p = Promise.resolve().then(() => claude().use(ad)).catch(() => null); bekleyen.set(ad, p); } return p;
}
let indirme: any = null;
if (typeof window !== 'undefined') void yetenek('downloads').then((d) => (indirme = d));

/** Çıktı klasörü ayarlıysa dosyayı oraya yazan ve yerini dönen; yoksa '' (bkz. src/cikti-yeri.ts) */
let klasore: ((ad: string, veri: Blob) => Promise<string>) | null = null; export const klasoreYaz = (f: typeof klasore) => { klasore = f; };
/** Dosyayı kaydeder; çıktı klasörüne yazıldıysa yerini, tarayıcı indirdiyse '' döner */
export async function dosyaKaydet(ad: string, veri: Blob): Promise<string> {
  if (yayinda()) { const d = indirme ?? (await yetenek('downloads')); if (!d) throw new Error('Bu görünümde dosya kaydedilemiyor. Sayfayı claude.ai içinde aç.'); await d.save({ filename: ad, data: veri }); return ''; } const yer = await klasore?.(ad, veri); if (yer) return yer;
  const u = URL.createObjectURL(veri), a = document.createElement('a'); a.href = u; a.download = ad; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60_000); return '';
}
export async function kopyala(t: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(t); return true; } catch { /* eski yol */ }
  const x = document.createElement('textarea'); x.value = t; x.style.cssText = 'position:fixed;opacity:0'; document.body.append(x); x.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { /* olmadı */ } x.remove(); return ok;
}
/** Panodaki metin */
export const panoOkunur = () => !!KABUK || (!yayinda() && typeof navigator.clipboard?.readText === 'function');
export const panoOku = () => (KABUK ? kabuk<string>('pano') : navigator.clipboard.readText());
export async function gorselKopyala(p: Promise<Blob>): Promise<boolean> { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': p })]); return true; } catch { return false; } }
export const paylasilir = () => KABUK ? KABUK === 'android' : !yayinda() && typeof navigator.canShare === 'function' && navigator.canShare({ files: [new File(['x'], 'x.png', { type: 'image/png' })] });
export async function paylas(baslik: string, metin: string, dosyalar: File[]): Promise<boolean> { if (KABUK) { await kabuk('paylas', { baslik, metin, dosyalar: await Promise.all(dosyalar.map((f) => dosyaVer(f.name, f))) }); return true; } try { await navigator.share({ title: baslik, text: metin, files: dosyalar }); return true; } catch (e) { if ((e as Error).name === 'AbortError') return false; throw e; } }
