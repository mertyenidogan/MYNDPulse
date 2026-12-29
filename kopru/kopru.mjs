#!/usr/bin/env node
/**
 * MYND Köprü: MYND Eskiz'i bu bilgisayardaki Claude Code ve Codex CLI ile konuşturur.
 *
 * İki aracı da kendi hesabınla (Google ile girilebilir) sen açarsın: `claude auth login` ve `codex login`.
 * Köprü şifre, oturum ya da anahtar okumaz ve saklamaz; yalnızca resmî aracı çalıştırıp yazdığını geri verir.
 * Yalnızca bu bilgisayardan (127.0.0.1) ve aşağıda yazan kodla ulaşılır.
 *
 * Çıktı klasörü de buradadır: dışa aktarılanlar `cikti` klasörüne iner; MYND BIM ile alışverişte eskiz `gelen` klasörünü okur, `donen` klasörüne yazar.
 * Yer her bilgisayarda aynı kuralla bulunur: Ayarlar'da seçilen klasör, yoksa F:\outputs varsa F:\outputs\eskiz, o da yoksa kullanıcı klasöründe “MYND Eskiz”.
 * Seçilen yer kullanıcı klasöründeki .mynd-eskiz.json dosyasına yazılır; MYND BIM oradan okur. Köprü bu üç klasörün dışına yazmaz, dosya silmez.
 *
 *   node kopru.mjs            başlat
 *   node kopru.mjs --yeni     yeni kod üret
 */
import { createServer } from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { homedir, tmpdir } from 'node:os';
import { dirname, isAbsolute, join, normalize } from 'node:path';

const SURUM = 2, KAPI = Number(process.env.MYND_KOPRU_KAPI ?? 47826), WIN = process.platform === 'win32', AYAR = process.env.MYND_KOPRU_AYAR ?? join(homedir(), '.mynd-kopru.json'), EN_COK = 30e6, SURE = 15 * 60_000;

const ayarOku = () => { try { const j = JSON.parse(readFileSync(AYAR, 'utf8')); return j && typeof j === 'object' ? j : {}; } catch { return {}; /* ilk çalıştırma */ } };
/** Yarım dosya hiç görünmez: yanına yazılır, tek hamlede yerine geçer. Dosyayı o an başka program tutuyorsa (Windows) doğrudan yazılır. */
const saglamYaz = (yol, veri, o) => { const g = `${yol}.${process.pid}.yaz`; writeFileSync(g, veri, o); try { renameSync(g, yol); } catch { rmSync(g, { force: true }); writeFileSync(yol, veri, o); } };
const ayarYaz = (o) => saglamYaz(AYAR, JSON.stringify({ ...ayarOku(), ...o }), { mode: 0o600 });

/* ---- bağlantı kodu ---- */
function kodOku() {
  if (!process.argv.includes('--yeni')) { const k = ayarOku().kod; if (/^[a-z2-7]{5}(-[a-z2-7]{5}){3}$/.test(k)) return k; }
  const H = 'abcdefghijklmnopqrstuvwxyz234567', k = [...randomBytes(20)].map((b) => H[b & 31]).join('').replace(/(.{5})(?=.)/g, '$1-'); ayarYaz({ kod: k }); return k;
}
const KOD = kodOku(), esit = (v) => { const a = Buffer.from(String(v ?? '')), b = Buffer.from(KOD); return a.length === b.length && timingSafeEqual(a, b); };

/* ---- resmî araçlar ---- */
/** Windows'ta npm ile kurulan araç .cmd dosyasıdır; kabuk ister. Bağımsız değişkenlerde bu yüzden boşluk ve özel karakter yoktur. */
function yer(ad) {
  if (process.env['MYND_KOPRU_' + ad.toUpperCase()]) return { yol: process.env['MYND_KOPRU_' + ad.toUpperCase()], kabuk: false };
  const r = spawnSync(WIN ? 'where' : 'which', [ad], { encoding: 'utf8', windowsHide: true }), l = (r.stdout ?? '').split(/\r?\n/).filter(Boolean); if (!l.length) return null;
  if (!WIN) return { yol: l[0], kabuk: false }; const exe = l.find((x) => /\.exe$/i.test(x)); if (exe) return { yol: exe, kabuk: false }; const cmd = l.find((x) => /\.cmd$/i.test(x)); return cmd ? { yol: `"${cmd}"`, kabuk: true } : null;
}
const ARAC = {
  claude: {
    ad: 'Claude Code', giris: ['auth', 'status'],
    // Araçlardan yalnız dosya okuma açık; o da eskizin durduğu geçici klasörde
    komut: () => ['-p', '--output-format', 'stream-json', '--verbose', '--include-partial-messages', '--safe-mode', '--strict-mcp-config', '--tools', 'Read', '--no-session-persistence'],
    istem: (m) => `Önce bu klasördeki eskiz.png dosyasını Read aracıyla aç; isteğin görseli odur.\n\n${m}`,
    olay(e, d) {
      if (e.type === 'stream_event' && e.event?.type === 'content_block_delta' && e.event.delta?.type === 'text_delta') { d.t += e.event.delta.text; return true; }
      if (e.type === 'stream_event' && e.event?.type === 'message_start') { d.t = ''; return true; }
      if (e.type === 'result') { if (e.is_error) d.hata = String(e.result ?? e.errors?.join(' ') ?? e.subtype ?? 'Claude yanıtı tamamlayamadı.'); else d.son = String(e.result ?? ''); }
    },
  },
  chatgpt: {
    ad: 'Codex CLI', giris: ['login', 'status'],
    komut: () => ['exec', '--image', 'eskiz.png', '--skip-git-repo-check', '--ephemeral', '--ignore-user-config', '--sandbox', 'read-only', '--web-search', 'disabled', '--color', 'never', '--json'],
    istem: (m) => `Bu bir tasarım sorusu: komut çalıştırma, dosya arama, yalnızca ekli görsele ve aşağıdaki metne bakıp yanıtla.\n\n${m}`,
    olay(e, d) {
      if (e.type === 'item.completed' && e.item?.type === 'agent_message') { d.t = d.son = String(e.item.text ?? ''); return true; }
      if (e.type === 'turn.failed') d.hata = String(e.error?.message ?? 'ChatGPT yanıtı tamamlayamadı.'); else if (e.type === 'error') d.hata = String(e.message ?? '');
      else if (e.type === 'turn.completed') d.hata = '';
    },
  },
};
const KOMUT = { claude: 'claude', chatgpt: 'codex' }, GIRIS = { claude: 'claude auth login', chatgpt: 'codex login' };
/** Bilgisayarda tanımlı API anahtarı varsa araçlar aboneliğin yerine onu harcar; hesabın kullanılsın diye ayrılır */
const ORTAM = Object.fromEntries(Object.entries(process.env).filter(([k]) => process.env.MYND_KOPRU_ANAHTAR === '1' || !/^(ANTHROPIC_API_KEY|ANTHROPIC_AUTH_TOKEN|OPENAI_API_KEY|CODEX_API_KEY)$/.test(k)));
const cikis = (yer, arg, sure = 20_000) => new Promise((ok) => { const c = spawn(yer.yol, arg, { shell: yer.kabuk, env: ORTAM, windowsHide: true, stdio: 'ignore' }), t = setTimeout(() => oldur(c), sure); c.on('error', () => { clearTimeout(t); ok(-1); }); c.on('exit', (k) => { clearTimeout(t); ok(k ?? -1); }); });
function oldur(c) { if (c.exitCode !== null || c.signalCode) return; if (WIN && c.pid) spawn('taskkill', ['/pid', String(c.pid), '/t', '/f'], { windowsHide: true, stdio: 'ignore' }); else c.kill('SIGTERM'); }
let son = null, sonT = 0;
async function durum(taze = false) {
  if (!taze && son && Date.now() - sonT < 60_000) return son;
  const r = {}; await Promise.all(Object.keys(ARAC).map(async (s) => { const y = yer(KOMUT[s]); r[s] = { kurulu: !!y, giris: !!y && (await cikis(y, ARAC[s].giris)) === 0, komut: GIRIS[s] }; })); sonT = Date.now(); return (son = r);
}

/** Aracı geçici klasörde çalıştırır; yaz(toplam) akan metni verir */
function sor(servis, metin, gorsel, yaz, sinyal) {
  const A = ARAC[servis], y = yer(KOMUT[servis]); if (!y) return Promise.reject(new Error(`${A.ad} bu bilgisayarda kurulu değil.`));
  const kok = mkdtempSync(join(tmpdir(), 'mynd-kopru-')), is = join(kok, 'eskiz'); mkdirSync(is); writeFileSync(join(is, 'eskiz.png'), gorsel);
  return new Promise((ok, no) => {
    const c = spawn(y.yol, A.komut(), { cwd: is, shell: y.kabuk, env: ORTAM, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] }), d = { t: '', son: '', hata: '' }; let kalan = '', err = '', bitti = false;
    const bit = (e, v) => { if (bitti) return; bitti = true; clearTimeout(t); sinyal.removeEventListener('abort', kes); const sil = () => { try { rmSync(kok, { recursive: true, force: true }); return true; } catch { return false; } }; if (!sil()) setTimeout(sil, 1500).unref(); if (e) no(e); else ok(v); };
    const kes = () => { oldur(c); bit(new Error('Durduruldu.')); }, t = setTimeout(() => { oldur(c); bit(new Error('Yanıt 15 dakikada gelmedi.')); }, SURE); sinyal.addEventListener('abort', kes);
    c.on('error', (e) => bit(new Error(`${A.ad} çalıştırılamadı: ${e.message}`)));
    c.stdout.setEncoding('utf8').on('data', (p) => { kalan += p; let i; while ((i = kalan.indexOf('\n')) >= 0) { const l = kalan.slice(0, i).trim(); kalan = kalan.slice(i + 1); if (l[0] !== '{') continue; try { if (A.olay(JSON.parse(l), d)) yaz(d.t); } catch { /* araç başka satır da yazabilir */ } } });
    c.stderr.setEncoding('utf8').on('data', (p) => { err = (err + p).slice(-4000); });
    c.on('close', (k) => { if (!d.hata && (d.son || (k === 0 && d.t))) return bit(null, d.son || d.t); son = null; const m = d.hata || err.trim().split('\n').filter(Boolean).pop() || `${A.ad} ${k} koduyla kapandı.`; bit(new Error(/not logged in|login|authenticat|401/i.test(m) ? `${A.ad} hesabına giriş yok. Bilgisayarda “${GIRIS[servis]}” yaz.` : m.slice(0, 400))); });
    c.stdin.on('error', () => {}); c.stdin.end(A.istem(metin));
  });
}

/* ---- çıktı klasörü ---- */
const BOLUM = ['gelen', 'donen', 'cikti'], GELEN_EN_COK = 300e6, OFIS = 'F:\\outputs', IZ = join(dirname(AYAR), '.mynd-eskiz.json');
const varsayilan = () => process.env.MYND_KOPRU_KLASOR || (WIN && existsSync(OFIS) ? join(OFIS, 'eskiz') : join(homedir(), 'MYND Eskiz'));
let KLASOR = '', GELEN = '', DONEN = '', CIKTI = '', klasorHata = 'Klasör açılmadı.';
/** Klasörü açar ve gerçekten yazılabildiğine bakar; yeri MYND BIM'in okuduğu dosyaya yazar */
function klasorAc(yol) {
  for (const b of BOLUM) mkdirSync(join(yol, b), { recursive: true }); const d = join(yol, 'cikti', `.deneme.${process.pid}`); writeFileSync(d, ''); rmSync(d);
  KLASOR = yol; [GELEN, DONEN, CIKTI] = BOLUM.map((b) => join(yol, b)); klasorHata = ''; saglamYaz(IZ, JSON.stringify({ klasor: KLASOR, gelen: GELEN, donen: DONEN, cikti: CIKTI }, null, 2));
}
const HATA = { EACCES: 'yazma izni yok', EPERM: 'yazma izni yok', EROFS: 'yazma izni yok', ENOENT: 'sürücü ya da klasör yok', ENOTDIR: 'bu ad bir dosya', EEXIST: 'bu ad bir dosya', ENOSPC: 'disk dolu' }, neden = (e) => HATA[e.code] ?? e.code ?? e.message;
/** Ayardaki klasör o an yoksa (çıkarılmış disk) başka yere yazılmaz: söylenir, takılınca yeniden denenir */
function klasorBul() { const s = ayarOku().klasor, y = typeof s === 'string' && s ? s : varsayilan(); try { klasorAc(y); } catch (e) { KLASOR = y; klasorHata = `${y} açılamadı: ${neden(e)}.`; } return !klasorHata; }
const klasorHazir = () => (!klasorHata && existsSync(CIKTI) ? true : klasorBul());
/** Elle yazılan yol: tırnak ve boşluk ayıklanır, tam yol istenir */
const yolOku = (v) => { const y = String(v).trim().replace(/^"(.*)"$/, '$1').trim(); return y && y.length < 230 && !/[\0-\x1f]/.test(y) && isAbsolute(y) && (!WIN || /^([a-z]:[\\/]|\\\\)/i.test(y)) ? normalize(y) : null; };
/** İşletim sisteminin klasör penceresi; seçilmezse boş döner */
const SECICI = process.env.MYND_KOPRU_SECICI ? [process.env.MYND_KOPRU_SECICI, []] : WIN ? ['powershell.exe', ['-NoProfile', '-STA', '-Command', "[Console]::OutputEncoding=[Text.Encoding]::UTF8; Add-Type -AssemblyName System.Windows.Forms; $f=New-Object System.Windows.Forms.FolderBrowserDialog; $f.Description='MYND Eskiz çıktı klasörü'; $f.SelectedPath=$env:MYND_ILK; $p=New-Object System.Windows.Forms.Form; $p.TopMost=$true; if($f.ShowDialog($p) -eq 'OK'){[Console]::Write($f.SelectedPath)}"]] : process.platform === 'darwin' ? ['osascript', ['-e', 'POSIX path of (choose folder with prompt "MYND Eskiz çıktı klasörü")']] : null;
let seciyor = false; const klasorSor = () => new Promise((ok, no) => { seciyor = true; const c = spawn(SECICI[0], SECICI[1], { env: { ...ORTAM, MYND_ILK: KLASOR }, /* gizli açılan sürecin penceresi de gizli kalır */ windowsHide: false, stdio: ['ignore', 'pipe', 'ignore'] }), t = setTimeout(() => oldur(c), 10 * 60_000), bit = () => { clearTimeout(t); seciyor = false; }; let y = ''; c.stdout.setEncoding('utf8').on('data', (d) => { y += d; }); c.on('error', (e) => { bit(); no(e); }); c.on('close', () => { bit(); ok(y.trim()); }); });
const klasorGoster = () => { const c = spawn(WIN ? 'explorer.exe' : process.platform === 'darwin' ? 'open' : 'xdg-open', [KLASOR], { detached: true, stdio: 'ignore' }); c.on('error', () => {}); c.unref(); };
const klasorHali = () => { const acik = klasorHazir(); return { yol: KLASOR, secilmis: !!ayarOku().klasor, acik, secici: !!SECICI, ...(acik ? {} : { hata: klasorHata }) }; };
/** Dışa aktarılan dosya: yalnız bilinen türler, var olanın üstüne yazılmaz */
const ciktiAdi = (a) => adUygun(a) && /\.(png|jpe?g|svg|pdf|dxf|json|md)$/i.test(a);
async function ciktiYaz(ad, akis) {
  const g = join(CIKTI, `.${randomBytes(6).toString('hex')}.yaz`); try { let n = 0; await pipeline(akis, async function* (k) { for await (const p of k) { n += p.length; if (n > GELEN_EN_COK) throw Object.assign(new Error('Dosya çok büyük.'), { code: 'EFBIG' }); yield p; } }, createWriteStream(g, { flags: 'wx' })); } catch (e) { rmSync(g, { force: true }); throw e; }
  const [, b, u] = /^(.*?)((?:\.bim)?\.[^.]+)$/i.exec(ad); let y = join(CIKTI, ad); for (let i = 2; existsSync(y); i++) y = join(CIKTI, `${b} (${i})${u}`); renameSync(g, y); return y;
}

/* ---- MYND BIM alışverişi ---- */
/** Tek parça ad: yol ayırıcı, sürücü harfi, gizli dosya ve Windows'un ayrılmış adları geçmez */
const adUygun = (a) => typeof a === 'string' && /^[\p{L}\p{N}][\p{L}\p{N} ._()+&-]{0,140}$/u.test(a) && !/[. ]$/.test(a) && !/\.\./.test(a) && !/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(a);
const bimAdi = (a) => adUygun(a) && /\.mynd-bim\.json$/i.test(a);
/** Kısayol ve bağ izlenmez */
const dosyaMi = (y) => { try { const s = lstatSync(y); return s.isFile() ? s : null; } catch { return null; } };
const gelenler = () => { try { return readdirSync(GELEN).filter(bimAdi).flatMap((ad) => { const s = dosyaMi(join(GELEN, ad)); return s && s.size ? [{ ad, boy: s.size, t: Math.round(s.mtimeMs) }] : []; }).sort((a, b) => b.t - a.t).slice(0, 50); } catch { return []; } };
const PAKET = ['eskiz.png', 'istek.md', 'fark.bim.json'];
/** Paket yazılır: önce geçici ada, sonra yerine. Fark en sona kalır; BIM onu görünce paket tamamdır. */
function donenYaz(ad, d) {
  const kl = join(DONEN, ad); mkdirSync(kl, { recursive: true }); if (!lstatSync(kl).isDirectory()) throw new Error('Paket klasörü açılamadı.');
  for (const n of PAKET) { if (typeof d[n] !== 'string') continue; const g = join(kl, `.${n}.${process.pid}.yaz`); writeFileSync(g, n.endsWith('.png') ? Buffer.from(d[n], 'base64') : d[n]); renameSync(g, join(kl, n)); } return kl;
}

/* ---- sunucu ---- */
const calisan = new Set();
const sunucu = createServer(async (q, r) => {
  // Başka siteden adres oyunuyla gelinmesin: yalnızca bu bilgisayarın adresi
  if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(q.headers.host ?? '')) return r.writeHead(403).end();
  const k = q.headers.origin; if (k) { r.setHeader('Access-Control-Allow-Origin', k); r.setHeader('Vary', 'Origin'); }
  if (q.method === 'OPTIONS') { r.setHeader('Access-Control-Allow-Headers', 'content-type, x-mynd-kopru'); r.setHeader('Access-Control-Allow-Methods', 'GET, POST'); r.setHeader('Access-Control-Allow-Private-Network', 'true'); r.setHeader('Access-Control-Max-Age', '600'); return r.writeHead(204).end(); }
  const js = (kod, j) => r.writeHead(kod, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }).end(JSON.stringify(j));
  if (!esit(q.headers['x-mynd-kopru'])) { await new Promise((x) => setTimeout(x, 400)); return js(401, { hata: 'Bağlantı kodu yanlış.' }); }
  const u = new URL(q.url, 'http://x');
  if (q.method === 'GET' && u.pathname === '/durum') return js(200, { kopru: SURUM, ...((k) => ({ bim: k.acik, klasor: k }))(klasorHali()), servis: await durum(u.searchParams.has('taze')) });
  if (q.method === 'POST' && u.pathname.startsWith('/klasor')) {
    try {
      if (u.pathname === '/klasor/ac') { if (!klasorHazir()) return js(409, { hata: klasorHata }); klasorGoster(); return js(200, klasorHali()); } let yol;
      if (u.pathname === '/klasor/sec') { if (!SECICI) return js(400, { hata: 'Bu bilgisayarda klasör penceresi yok; yolu yaz.' }); if (seciyor) return js(409, { hata: 'Klasör penceresi zaten açık; tarayıcının arkasında kalmış olabilir.' }); yol = await klasorSor(); if (!yol) return js(200, { ...klasorHali(), vazgecti: true }); }
      else if (u.pathname === '/klasor') { let g = ''; for await (const p of q) { g += p; if (g.length > 4000) return js(413, { hata: 'Yol çok uzun.' }); } yol = JSON.parse(g).yol; if (yol === '') { ayarYaz({ klasor: '' }); klasorBul(); console.log(`${saat()}  Çıktı klasörü: ${KLASOR}`); return js(200, klasorHali()); } } else return js(404, { hata: 'Böyle bir adres yok.' });
      const t = yolOku(yol ?? ''); if (!t) return js(400, { hata: WIN ? 'Tam yol yaz: örneğin F:\\outputs\\eskiz' : 'Tam yol yaz: örneğin /Users/ad/MYND Eskiz' }); try { klasorAc(t); } catch (e) { return js(400, { hata: `${t} açılamadı: ${neden(e)}.` }); } ayarYaz({ klasor: t }); console.log(`${saat()}  Çıktı klasörü: ${KLASOR}`); return js(200, klasorHali());
    } catch (e) { return js(400, { hata: `Klasör değişmedi: ${neden(e)}` }); }
  }
  const [, bol, ham] = /^\/(gelen|donen|cikti)(?:\/([^/]*))?$/.exec(u.pathname) ?? []; let ad; if (bol) { if (!klasorHazir()) return js(404, { hata: klasorHata }); try { ad = ham && decodeURIComponent(ham).normalize('NFC'); } catch { ad = null; } if (ham && !adUygun(ad)) return js(400, { hata: 'Dosya adı uygun değil.' }); }
  if (q.method === 'GET' && bol === 'gelen') {
    if (!ad) return js(200, { dosyalar: gelenler() }); const y = gelenler().find((x) => x.ad.normalize('NFC') === ad); if (!y) return js(404, { hata: 'Dosya artık klasörde yok.' }); if (y.boy > GELEN_EN_COK) return js(413, { hata: 'BIM dosyası çok büyük. Katları ayrı aktar.' });
    r.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': y.boy, 'Cache-Control': 'no-store' }); console.log(`${saat()}  BIM’den alındı: ${y.ad}`); return createReadStream(join(GELEN, y.ad), { end: y.boy - 1 }).on('error', () => r.destroy()).pipe(r);
  }
  if (q.method === 'POST' && bol === 'cikti') { if (!ciktiAdi(ad)) return js(400, { hata: 'Dosya adı uygun değil.' }); try { const yol = await ciktiYaz(ad, q); console.log(`${saat()}  Kaydedildi: ${yol}`); return js(200, { yol }); } catch (e) { return q.destroyed ? undefined : js(500, { hata: `Dosya yazılamadı: ${neden(e)}` }); } }
  if (q.method !== 'POST' || (u.pathname !== '/sor' && !(bol === 'donen' && ad))) return js(404, { hata: 'Böyle bir adres yok.' });
  let n = 0; const l = []; try { for await (const p of q) { n += p.length; if (n > EN_COK) return js(413, { hata: 'Eskiz çok büyük.' }); l.push(p); } } catch { return; }
  let j; try { j = JSON.parse(Buffer.concat(l).toString('utf8')); } catch { return js(400, { hata: 'İstek okunamadı.' }); }
  if (bol) { if (typeof j?.['fark.bim.json'] !== 'string') return js(400, { hata: 'Paket eksik.' }); try { const yol = donenYaz(ad, j); console.log(`${saat()}  BIM’e verildi: ${yol}`); return js(200, { yol }); } catch (e) { return js(500, { hata: `Paket yazılamadı: ${e.code ?? e.message}` }); } }
  if (!Object.hasOwn(ARAC, j?.servis) || typeof j.metin !== 'string' || typeof j.gorsel !== 'string') return js(400, { hata: 'İstek eksik.' });
  if (calisan.size >= 3) return js(429, { hata: 'Köprü üç istekle meşgul; biri bitince yeniden dene.' });
  const ac = new AbortController(); calisan.add(ac); r.writeHead(200, { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store' }); r.on('close', () => ac.abort());
  const gonder = (o) => { if (!r.writableEnded && !r.destroyed) r.write(JSON.stringify(o) + '\n'); }; let sy = 0; const nabiz = setInterval(() => gonder({ nabiz: 1 }), 15_000), t0 = Date.now(); console.log(`${saat()}  ${ARAC[j.servis].ad} soruldu`);
  try { const y = await sor(j.servis, j.metin, Buffer.from(j.gorsel, 'base64'), (t) => { if (Date.now() - sy > 150) { sy = Date.now(); gonder({ yaz: t }); } }, ac.signal); gonder({ bitti: y }); console.log(`${saat()}  ${ARAC[j.servis].ad} yanıtladı, ${Math.round((Date.now() - t0) / 1000)} sn`); }
  catch (e) { gonder({ hata: e.message }); console.log(`${saat()}  ${ARAC[j.servis].ad}: ${e.message}`); } finally { clearInterval(nabiz); calisan.delete(ac); r.end(); }
});
const saat = () => new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
sunucu.on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? 'MYND Köprü zaten açık (ya da kapıyı başka program kullanıyor: ' + KAPI + ').' : e.message); process.exit(1); });
sunucu.listen(KAPI, '127.0.0.1', async () => {
  console.log(`\nMYND Köprü açık. Bu pencere açık kaldıkça çalışır.\n\n  Bağlantı kodu:  ${KOD}\n\nMYND Eskiz → Ayarlar → AI hesapları alanına yapıştır.\n`); if (WIN) try { spawnSync('clip', { input: KOD, windowsHide: true }); console.log('Kod panoya kopyalandı.\n'); } catch { /* elle kopyalanır */ }
  const d = await durum(); for (const s of Object.keys(ARAC)) console.log(`  ${d[s].giris ? '✓' : '✗'} ${ARAC[s].ad}${d[s].giris ? ' hazır' : d[s].kurulu ? `: giriş yok, “${GIRIS[s]}” yaz` : ': kurulu değil'}`); console.log(klasorHazir() ? `  ✓ Çıktı klasörü: ${KLASOR}` : `  ✗ Çıktı klasörü: ${klasorHata}`); console.log('');
});
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { for (const a of calisan) a.abort(); sunucu.close(); setTimeout(() => process.exit(0), 200); });
