/** Kurulu program denemelerinin ortak araçları. Sonuçlar GitHub'da iş sayfasına not olarak da düşer. */
import http from 'node:http';
export const YER = 'https://mynd-eskiz.example/', dur = (ms) => new Promise((r) => setTimeout(r, ms));
export const bekle = async (ad, f, ms = 30000) => { const t = Date.now(); let v, h; for (;;) { try { v = await f(); h = null; } catch (e) { h = e; } if (v) return v; if (Date.now() - t > ms) throw new Error(`Beklenen olmadı: ${ad}${h ? ' (' + h.message.split('\n')[0] + ')' : ''}`); await dur(250); } };
const kac = (s) => String(s).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A'), not = (t, b, s) => console.log(process.env.GITHUB_ACTIONS ? `::${t} title=${b}::${kac(s)}` : `[${b}] ${s}`);
/** Görüntüyü küçültüp iş günlüğüne yazar: GitHub'ın dosya deposuna ulaşamayan da görebilsin */
export const gunluge = (ad, jpg) => { const s = jpg.toString('base64'); for (let i = 0; i < s.length; i += 16000) console.log(`@@${ad} ${i / 16000} ${s.slice(i, i + 16000)}`); };
const satir = []; let kaldi = 0;
export async function adim(ad, f) { const t = Date.now(); try { const v = await Promise.race([f(), dur(100_000).then(() => { throw new Error('100 saniyede bitmedi'); })]); satir.push(`GEÇTİ  ${ad}${v ? ': ' + v : ''} (${((Date.now() - t) / 1000).toFixed(1)} sn)`); } catch (e) { kaldi++; satir.push(`KALDI  ${ad}: ${e.message.slice(0, 3500)}`); const y = await teshis?.().catch((x) => 'teşhis alınamadı: ' + x.message); if (y) { console.log(satir.at(-1)); satir.push('Sayfa dondu, kalan adımlar denenmedi. ' + y); console.log(satir.at(-1)); bitir('Donma'); } } console.log(satir.at(-1)); }
/** Bir adım kalınca sorulur: sayfa donduysa nerede kaldığını söyler; o zaman kalan adımlar boşuna beklenmez */
let teshis = null; export const takilinca = (f) => { teshis = f; };
export const bitir = (b) => { not(kaldi ? 'error' : 'notice', b, satir.join('\n')); process.exit(kaldi ? 1 : 0); };
/** Google'ın giriş sayfası yerine geçer: gelen kişiyi hemen programın dinlediği adrese yollar */
export const sahteGiris = (kapi) => new Promise((ok) => { const s = http.createServer((q, r) => { const u = new URL(q.url, 'http://x'); if (u.pathname !== '/giris') { r.writeHead(404); return r.end(); } r.writeHead(302, { location: `${u.searchParams.get('don')}/?state=${u.searchParams.get('state')}&code=deneme-kodu` }); r.end(); }); s.listen(kapi, '127.0.0.1', () => ok(s)); });
/** Sayfadan kabuğa doğrudan iş verir (program yanıtları kendi numaralarıyla bekler, karışmaz) */
export const iste = (p, is, v = {}) => p.evaluate(([is, v]) => new Promise((ok, no) => { const n = 1e6 + Math.floor(Math.random() * 1e6), al = (m) => { if (m?.n !== n) return; if (m.hata !== undefined) no(new Error(m.hata || 'vazgeçildi')); else ok(m.ok ?? null); }, m = JSON.stringify({ n, is, ...v }); if (window.MyndKabuk) { const o = window.__kabuk; window.__kabuk = (x) => { al(x); o(x); }; window.MyndKabuk.cagir(m); } else { window.chrome.webview.addEventListener('message', (e) => al(e.data)); window.chrome.webview.postMessage(m); } }), [is, v]);
/** Dosyayı sayfanın kendi yoluyla (parça parça) kabuğa verir */
export const kaydet = (p, ad, boy = 6, c = 100) => p.evaluate(([ad, boy, c]) => { const u = new Uint8Array(boy).fill(c); for (let i = 0; i < boy; i += 97) u[i] = i % 251; return __mynd.dosyaKaydet(ad, new Blob([u])); }, [ad, boy, c]);
export const ozet = (b) => { let h = 0; for (let i = 0; i < b.length; i += 97) if (b[i] !== i % 251) h++; return h; };
export const depo = (p) => p.evaluate(async () => { const e = await navigator.storage?.estimate?.(); return `kalıcı izin ${await navigator.storage?.persisted?.()}, yer ${Math.round((e?.quota ?? 0) / 1e9)} GB`; });
/** Açık proje varken gelen DXF o projeye yeni kat olur */
export const kat = (p) => p.evaluate(() => __mynd.app.allProjects().reduce((n, x) => n + __mynd.app.sheets(x.id).length, 0));
export const hazir = (p) => bekle('program açılır', () => p.evaluate(() => !!window.__mynd?.app.hazir), 60000), say = (p) => p.evaluate(() => __mynd.app.els.reduce((o, e) => ((o[e.k] = (o[e.k] ?? 0) + 1), o), {}));
