/** Kurulu program denemelerinin ortak araçları. Sonuçlar GitHub'da iş sayfasına not olarak da düşer. */
import http from 'node:http';
export const YER = 'https://mynd-eskiz.example/', dur = (ms) => new Promise((r) => setTimeout(r, ms));
export const bekle = async (ad, f, ms = 30000) => { const t = Date.now(); let v, h; for (;;) { try { v = await f(); h = null; } catch (e) { h = e; } if (v) return v; if (Date.now() - t > ms) throw new Error(`Beklenen olmadı: ${ad}${h ? ' (' + h.message.split('\n')[0] + ')' : ''}`); await dur(250); } };
const kac = (s) => String(s).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A'), not = (t, b, s) => console.log(process.env.GITHUB_ACTIONS ? `::${t} title=${b}::${kac(s)}` : `[${b}] ${s}`);
const satir = []; let kaldi = 0;
export async function adim(ad, f) { const t = Date.now(); try { const v = await f(); satir.push(`GEÇTİ  ${ad}${v ? ': ' + v : ''} (${((Date.now() - t) / 1000).toFixed(1)} sn)`); } catch (e) { kaldi++; satir.push(`KALDI  ${ad}: ${e.message.slice(0, 700)}`); } console.log(satir.at(-1)); }
export const bitir = (b) => { not(kaldi ? 'error' : 'notice', b, satir.join('\n')); process.exit(kaldi ? 1 : 0); };
/** Google'ın giriş sayfası yerine geçer: gelen kişiyi hemen programın dinlediği adrese yollar */
export const sahteGiris = (kapi) => new Promise((ok) => { const s = http.createServer((q, r) => { const u = new URL(q.url, 'http://x'); if (u.pathname !== '/giris') { r.writeHead(404); return r.end(); } r.writeHead(302, { location: `${u.searchParams.get('don')}/?state=${u.searchParams.get('state')}&code=deneme-kodu` }); r.end(); }); s.listen(kapi, '127.0.0.1', () => ok(s)); });
/** Sayfadan kabuğa doğrudan iş verir (program yanıtları kendi numaralarıyla bekler, karışmaz) */
export const iste = (p, is, v = {}) => p.evaluate(([is, v]) => new Promise((ok, no) => { const n = 1e6 + Math.floor(Math.random() * 1e6), al = (m) => { if (m?.n !== n) return; if (m.hata !== undefined) no(new Error(m.hata || 'vazgeçildi')); else ok(m.ok ?? null); }, m = JSON.stringify({ n, is, ...v }); if (window.MyndKabuk) { const o = window.__kabuk; window.__kabuk = (x) => { al(x); o(x); }; window.MyndKabuk.cagir(m); } else { window.chrome.webview.addEventListener('message', (e) => al(e.data)); window.chrome.webview.postMessage(m); } }), [is, v]);
export const hazir = (p) => bekle('program açılır', () => p.evaluate(() => !!window.__mynd?.app.hazir), 60000), say = (p) => p.evaluate(() => __mynd.app.els.reduce((o, e) => ((o[e.k] = (o[e.k] ?? 0) + 1), o), {}));
