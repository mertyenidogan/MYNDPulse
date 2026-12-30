/**
 * Dışa aktarılan dosyaların yeri. Bilgisayarda köprü açıksa onun çıktı klasörü; değilse tarayıcıda seçilen klasör;
 * o da yoksa tarayıcının İndirilenler'i. Yer cihaza aittir, eşitlenmez: her bilgisayar kendininkini bilir.
 */
import type { App } from './app';
import { openLocal, type Local } from './core/local';
import { bimKl, kopruYaz } from './kopru';
import { klasoreYaz, yayinda } from './platform';

type Dir = FileSystemDirectoryHandle & { queryPermission(o: { mode: string }): Promise<string>; requestPermission(o: { mode: string }): Promise<string> };
const K = 'cikti', RW = { mode: 'readwrite' }; let app: App, dir: Dir | null = null;
/** Cihazın kendi kaydı: hangi hesap açık olursa olsun klasör aynıdır */
let kayit: Promise<Local> | null = null; const cihaz = () => (kayit ??= openLocal('mynd-eskiz-cihaz'));
/** Tarayıcı klasör seçtirebiliyor mu: bilgisayarda Chrome ve Edge */
export const secilir = () => !yayinda() && typeof (globalThis as any).showDirectoryPicker === 'function';
/** Tarayıcıda seçilmiş klasörün adı; tarayıcı tam yolunu vermez */
export const seciliKlasor = () => dir?.name ?? '';
export async function klasorSec() { const d: Dir = await (globalThis as any).showDirectoryPicker({ id: 'mynd-cikti', mode: 'readwrite' }); dir = d; await (await cihaz()).write([['meta', K, d]]); app.changed(); }
export async function klasorBirak() { dir = null; await (await cihaz()).write([['meta', K, undefined]]); app.changed(); }

/** Var olan dosyanın üstüne yazılmaz: “ad (2).png” */
async function bosAd(d: Dir, ad: string) { const [, b, u] = /^(.*?)((?:\.bim)?\.[^.]+)$/i.exec(ad) ?? [, ad, '']; for (let i = 1; ; i++) { const n = i > 1 ? `${b} (${i})${u}` : ad; try { await d.getFileHandle(n); } catch (e) { if ((e as Error).name === 'NotFoundError') return n; throw e; } } }
async function yaz(ad: string, veri: Blob): Promise<string> {
  if (bimKl.acik) try { return await kopruYaz(ad, veri); } catch (e) { console.warn(e); app.toast(`Çıktı klasörüne yazılamadı, dosya İndirilenler’e indi. ${(e as Error).message}`, 'hata'); return ''; }
  if (!dir) return ''; try { if ((await dir.queryPermission(RW)) !== 'granted' && (await dir.requestPermission(RW)) !== 'granted') return ''; const n = await bosAd(dir, ad), w = await (await dir.getFileHandle(n, { create: true })).createWritable(); await w.write(veri); await w.close(); return `${dir.name} › ${n}`; }
  catch (e) { console.warn(e); app.toast(`“${dir.name}” klasörüne yazılamadı, dosya İndirilenler’e indi. Ayarlar’dan klasörü yeniden seç.`, 'hata'); return ''; }
}
export async function baslat(a: App) { app = a; if (yayinda()) return; klasoreYaz(yaz); dir = (await (await cihaz()).get<Dir>('meta', K).catch(() => undefined)) ?? null; }
