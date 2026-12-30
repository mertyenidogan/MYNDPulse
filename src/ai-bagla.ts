/** Claude ve ChatGPT'nin bilgisayar programlarını MYND Eskiz'e bağlayan düğmelerin işi (yalnız Windows kabuğu) */
import { kabuk } from './kabuk';

const AD = 'mynd-eskiz';
/**
 * ChatGPT'nin ayar dosyasına (config.toml) MYND Eskiz'i ekler ya da yolunu yeniler. Dosyanın kalanına dokunmaz.
 * Kişi bağlantıları başka biçimde elle yazmışsa bozma ihtimali vardır: o zaman hata verir, el yapımı yol gösterilir.
 */
export function tomlEkle(metin: string, exe: string): string {
  const nl = metin.includes('\r\n') ? '\r\n' : '\n', L = metin.split(/\r?\n/), yol = exe.includes("'") ? JSON.stringify(exe) : `'${exe}'`, bizim = [`command = ${yol}`, `args = ['--mcp', 'chatgpt']`], bas = /^\s*\[\s*mcp_servers\s*\.\s*(["']?)mynd-eskiz\1\s*\]\s*(#.*)?$/, i = L.findIndex((s) => bas.test(s));
  let tablo = ''; for (const s of L) { const h = /^\s*\[\[?\s*([^\]]*?)\s*\]/.exec(s); if (h) { tablo = h[1].replace(/["'\s]/g, ''); continue; } if (!tablo && /^\s*["']?mcp_servers["']?\s*(=|\.\s*["']?mynd-eskiz)/.test(s) || tablo === 'mcp_servers' && /^\s*["']?mynd-eskiz["']?\s*[.=]/.test(s)) throw new Error('ChatGPT’nin bağlantı ayarı elle değiştirilmiş; bozmamak için dokunmadım. Aşağıdaki “Elle ekle” adımlarını izle.'); }
  if (i < 0) return [...(metin.trim() ? [metin.trimEnd(), ''] : []), `[mcp_servers.${AD}]`, ...bizim, ''].join(nl);
  const j = L.findIndex((s, k) => k > i && /^\s*\[\[?\s*[A-Za-z"']/.test(s)), son = j < 0 ? L.length : j, kal: string[] = []; let dizi = false;
  for (const s of L.slice(i + 1, son)) { if (dizi) { dizi = !s.includes(']'); continue; } if (/^\s*args\s*=/.test(s)) { dizi = !s.includes(']'); continue; } if (/^\s*(command\s*=|enabled\s*=\s*false)/.test(s)) continue; kal.push(s); }
  return [...L.slice(0, i + 1), ...bizim, ...kal, ...L.slice(son)].join(nl);
}

export const claudeBagla = () => kabuk('claudeBagla');
export const claudeDosya = () => kabuk('claudeDosya');
/** ChatGPT kurulu görünmüyorsa false */
export async function gptBagla(): Promise<boolean> { const d = await kabuk<{ exe: string; var: boolean; metin: string }>('gptOku'); if (!d.var) return false; const y = tomlEkle(d.metin, d.exe); if (y !== d.metin) await kabuk('gptYaz', { eski: d.metin, yeni: y }); return true; }
export const programYolu = () => kabuk<{ exe: string }>('gptOku').then((d) => d.exe);
