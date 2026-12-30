/** Claude ve ChatGPT'nin bilgisayar programlarını MYND Eskiz'e bağlayan düğmelerin işi (yalnız Windows kabuğu) */
import { tomlBol, type TomlParca } from './core/toml';
import { kabuk } from './kabuk';

const AD = 'mynd-eskiz';
/**
 * ChatGPT'nin ayar dosyasına (config.toml) MYND Eskiz'i ekler ya da yolunu yeniler. Dosyanın kalanına dokunmaz.
 * Kişi bağlantıları başka biçimde elle yazmışsa bozma ihtimali vardır: o zaman hata verir, el yapımı yol gösterilir.
 */
export function tomlEkle(metin: string, exe: string): string {
  const nl = metin.includes('\r\n') ? '\r\n' : '\n', yol = exe.includes("'") ? JSON.stringify(exe) : `'${exe}'`, bizim = `command = ${yol}${nl}args = ['--mcp', 'chatgpt']${nl}`, elle = 'ChatGPT’nin bağlantı ayarı elle değiştirilmiş; bozmamak için dokunmadım. Aşağıdaki “Elle ekle” adımlarını izle.';
  let L: TomlParca[]; try { L = tomlBol(metin); } catch { throw new Error(elle); }
  const bizde = (y: string[]) => y[0] === 'mcp_servers' && y[1] === AD, b = L.filter((x) => x.tur === 'tablo' && bizde(x.yol) && x.yol.length === 2), kendi = (x: TomlParca) => bizde(x.tablo) && x.tablo.length === 2;
  if (b.length > 1 || L.some((x) => { const y = x.tur === 'deger' ? [...x.tablo, ...x.yol] : x.yol; return x.tur !== 'tablo' && y[0] === 'mcp_servers' && (y.length === 1 || x.tur === 'deger' && !x.tablo[1] && y[1] === AD || x.tur === 'dizi' && y.length === 2 && y[1] === AD); })) throw new Error(elle);
  if (!b.length) return `${metin.trim() ? metin.trimEnd() + nl + nl : ''}[mcp_servers.${AD}]${nl}${bizim}`;
  const sil = L.filter((x) => x.tur === 'deger' && kendi(x) && x.yol.length === 1 && (x.yol[0] === 'command' || x.yol[0] === 'args' || x.yol[0] === 'enabled' && x.deger === 'false')); let y = metin; for (const x of sil.reverse()) y = y.slice(0, x.bas) + y.slice(x.son);
  const s = b[0].son; return y.slice(0, s) + (y[s - 1] === '\n' ? '' : nl) + bizim + y.slice(s);
}

export const claudeBagla = () => kabuk('claudeBagla');
export const claudeDosya = () => kabuk('claudeDosya');
/** ChatGPT kurulu görünmüyorsa false */
export async function gptBagla(): Promise<boolean> { const d = await kabuk<{ exe: string; var: boolean; metin: string }>('gptOku'); if (!d.var) return false; const y = tomlEkle(d.metin, d.exe); if (y !== d.metin) await kabuk('gptYaz', { eski: d.metin, yeni: y }); return true; }
export const programYolu = () => kabuk<{ exe: string }>('gptOku').then((d) => d.exe);
