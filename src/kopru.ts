/**
 * MYND Köprü bağlantısı ve cihazlar arası AI posta kutusu.
 *
 * Bilgisayarda köprü (kopru/kopru.mjs) açıksa istek doğrudan oradaki Claude Code ya da Codex CLI'ye gider.
 * Tablet ve telefon isteği eşitlemeye bırakır (`istek` kaydı); köprülü bilgisayar alır, yanıtı aynı kayda yazar,
 * öneriyi isteği yapan cihaz ekler.
 */
import { app as APP, type App } from './app';
import type { Istek, Servis } from './ai-servis';
import { parseAi, YONERGE } from './core/ai';
import { bimMd } from './core/ai';
import type { AiIstek, Kopru, Prop } from './core/types';
import { yayinda } from './platform';

const K = 'mynd-eskiz-kopru', ADRES = 'http://127.0.0.1:47826', BAYAT = 3 * 86_400_000;
export interface ServisHali { kurulu: boolean; giris: boolean; komut: string }
/** Bu bilgisayarın çıktı klasörü; gelen, donen ve cikti bölümleri onun içindedir */
export interface KlasorHali { yol: string; /** ayarlardan seçildi; değilse kendiliğinden bulundu */ secilmis: boolean; acik: boolean; /** işletim sisteminin klasör penceresi açılabilir */ secici: boolean; hata?: string; vazgecti?: boolean }
export interface KopruHali { acik: boolean; /** MYND BIM klasörü bu bilgisayarda */ bim?: boolean; klasor?: KlasorHali; servis: Partial<Record<Servis, ServisHali>>; hata?: string }
export const kopruKodu = () => { try { return localStorage.getItem(K) ?? ''; } catch { return ''; } };
export const kopruKoduYaz = (v: string) => { const t = v.toLowerCase().replace(/[^a-z2-7]/g, '').replace(/(.{5})(?=.)/g, '$1-'); try { if (t) localStorage.setItem(K, t); else localStorage.removeItem(K); } catch { /* özel sekme */ } hal = null; return t; };
const bas = () => ({ 'x-mynd-kopru': kopruKodu() }), YOK = 'Köprüye ulaşılamadı. Bu bilgisayarda “MYND Köprü” penceresi açık mı? Tarayıcı yerel ağ izni sorarsa izin ver.';

let hal: { h: KopruHali; t: number } | null = null;
export async function kopruDurum(taze = false): Promise<KopruHali> {
  if (yayinda() || !kopruKodu()) return { acik: false, servis: {} }; if (!taze && hal && Date.now() - hal.t < 60_000) return hal.h;
  let h: KopruHali; try { const r = await fetch(ADRES + '/durum' + (taze ? '?taze' : ''), { headers: bas(), signal: AbortSignal.timeout(25_000) }), j = await r.json().catch(() => null); h = r.ok ? { acik: true, bim: !!j?.bim, ...(j?.klasor ? { klasor: j.klasor } : {}), servis: j?.servis ?? {} } : { acik: false, servis: {}, hata: j?.hata ?? `Köprü ${r.status} hatası verdi.` }; }
  catch { h = { acik: false, servis: {}, hata: YOK }; }
  hal = { h, t: Date.now() }; return h;
}
/** Çıktı klasörü: yol verilirse o olur, '' varsayılana döner; 'sec' bilgisayarda klasör penceresini, 'ac' klasörün kendisini açar */
export async function kopruKlasor(is: { yol: string } | 'sec' | 'ac'): Promise<KlasorHali> {
  let r: Response; try { r = await fetch(ADRES + '/klasor' + (typeof is === 'string' ? '/' + is : ''), { method: 'POST', headers: { ...bas(), 'Content-Type': 'application/json' }, body: typeof is === 'string' ? '' : JSON.stringify(is) }); } catch { throw new Error(YOK); }
  const j = await r.json().catch(() => null); if (!r.ok) throw new Error(j?.hata ?? `Köprü ${r.status} hatası verdi.`); hal = null; return j;
}
/** Dosyayı çıktı klasörüne yazar, yerini döner */
export async function kopruYaz(ad: string, veri: Blob): Promise<string> { const r = await fetch(ADRES + '/cikti/' + encodeURIComponent(ad), { method: 'POST', headers: { ...bas(), 'Content-Type': 'application/octet-stream' }, body: veri }), j = await r.json().catch(() => null); if (!r.ok) throw new Error(j?.hata ?? `Köprü ${r.status} hatası verdi.`); return String(j.yol); }
const b64 = (b: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] ?? ''); r.onerror = () => no(r.error); r.readAsDataURL(b); });

export async function kopruSor(s: Servis, q: Istek): Promise<string> {
  let r: Response; try { r = await fetch(ADRES + '/sor', { method: 'POST', headers: { ...bas(), 'Content-Type': 'application/json' }, signal: q.sinyal, body: JSON.stringify({ servis: s, metin: YONERGE + '\n\n' + q.metin, gorsel: await b64(q.gorsel) }) }); } catch (e) { if ((e as Error).name === 'AbortError') throw e; hal = null; throw new Error(YOK); }
  if (!r.ok) throw new Error((await r.json().catch(() => null))?.hata ?? `Köprü ${r.status} hatası verdi.`);
  const rd = r.body!.pipeThrough(new TextDecoderStream()).getReader(); let buf = '';
  for (;;) {
    const { done, value } = await rd.read(); if (done) break; buf += value; let i: number;
    while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 1); if (!l) continue; const j = JSON.parse(l); if (typeof j.yaz === 'string') q.yaz(j.yaz); else if (typeof j.bitti === 'string') return j.bitti; else if (j.hata) { hal = null; throw new Error(j.hata); } }
  }
  throw new Error('Köprü yanıt bitmeden kapandı.');
}

/* ================= posta kutusu ================= */
export class AiPosta {
  private bildirilen = new Set<string>(); private isliyor = false; private t: ReturnType<typeof setInterval> | undefined;
  constructor(private app: App) {}
  baslat() {
    if (yayinda()) return; const bak = () => { this.haber(); void this.isle(); }; this.app.repo.on((c) => { if (c.doc === 'ws' && c.recs.some((r) => r.k === 'istek')) setTimeout(bak, 0); });
    this.t = setInterval(bak, 45_000); bak(); void this.tanit();
  }
  dur() { clearInterval(this.t); }

  /** Bu bilgisayarın hangi hesaplarla yanıt verebildiğini öteki cihazlara duyurur */
  async tanit(taze = false) {
    if (yayinda()) return; const a = this.app, id = 'kopru-' + a.repo.device, e = a.rec<Kopru>(id); if (!kopruKodu()) { if (e) a.kaydet([{ ...e, x: 1 }]); return; }
    const d = await kopruDurum(taze), l: Kopru['servis'] = [...(['claude', 'chatgpt'] as Servis[]).filter((s) => d.servis[s]?.giris), ...(d.bim ? ['bim' as const] : [])]; if (!d.acik) return;
    if (!e || e.servis.join() !== l.join() || Date.now() - e.at > 3_600_000) a.kaydet([{ id, k: 'kopru', ad: a.prefs.ad ? `${a.prefs.ad}, bilgisayar` : 'Bilgisayar', servis: l, at: Date.now() }]);
  }
  /** Yanıtlayabilecek başka bilgisayar: en son görülen */
  ofis(s: Kopru['servis'][number]): Kopru | undefined { return this.app.kopruler().filter((k) => k.id !== 'kopru-' + this.app.repo.device && k.servis.includes(s) && Date.now() - k.at < 30 * 86_400_000).sort((x, y) => y.at - x.at)[0]; }
  benim() { return this.app.istekler().filter((i) => i.cihaz === this.app.repo.device); }

  gonder(s: Servis, metin: string, gorsel: Blob, ozet: string) { return b64(gorsel).then((g) => this.birak(s, { metin, gorsel: g }, ozet)); }
  /** Eşitlemeye bırakılan iş: köprülü bilgisayar alır */
  async birak(s: AiIstek['servis'], ic: object, ozet: string) {
    const a = this.app, r = a.prefs.route; if (!r.project || !r.sheet || !r.prop) throw new Error('Önce bir öneri aç.');
    const icerik = await a.repo.putBlob(JSON.stringify(ic), 'application/json');
    a.kaydet([{ id: 'istek-' + Math.random().toString(36).slice(2, 12), k: 'istek', servis: s, ozet: ozet.slice(0, 120), icerik, yer: [r.project, r.sheet, r.prop], cihaz: a.repo.device, at: Date.now(), hal: 'bekliyor' }]); void a.sync?.run();
  }
  sil(i: AiIstek) { const { yanit: _y, ...o } = i; this.app.kaydet([{ ...o, x: 1 }]); }
  /** Gelen yanıtı, sorulduğu öneriye göre yeni öneri olarak ekler */
  async ekle(i: AiIstek) {
    const l = parseAi(i.yanit ?? ''), a = this.app, [p, s, o] = i.yer; if (!a.rec<Prop>(o)) throw new Error('Sorulan öneri silinmiş.'); await a.go(p, s, o, true); await a.addAi(l, i.servis === 'bim' ? 'ai' : i.servis); this.sil(i);
  }

  /** Yanıtı gelen isteği bir kez haber verir; çizimin ortasında ekranı değiştirmez */
  private haber() {
    for (const i of this.benim()) { if (this.bildirilen.has(i.id) || (i.hal !== 'bitti' && i.hal !== 'hata')) continue; this.bildirilen.add(i.id); const ad = i.servis === 'bim' ? 'MYND BIM' : i.servis === 'claude' ? 'Claude' : 'ChatGPT';
      if (i.servis === 'bim' && i.hal === 'bitti') { this.app.toast(`${i.ozet} ofis bilgisayarında BIM’e verildi.`, 'tamam'); this.sil(i); } else if (i.hal === 'hata') this.app.toast(`${ad}: ${i.yanit ?? 'yanıt gelmedi.'}`, 'hata'); else this.app.toast(`${ad} yanıtladı.`, 'tamam', { ad: 'Öneriyi aç', f: () => void this.ekle(i).catch((e) => this.app.hata(e)) }); }
  }

  /** Köprülü bilgisayar: bekleyen istekleri sırayla yanıtlar. İki sekme açıksa yalnız biri çalışır. */
  private async isle() {
    if (this.isliyor || !kopruKodu() || !this.bekleyen().length) return; this.isliyor = true;
    const calis = async () => { await this.tanit(); const d = await kopruDurum(); let i: AiIstek | undefined; while (d.acik && (i = this.bekleyen().find((x) => (x.servis === 'bim' ? d.bim : d.servis[x.servis]?.giris)))) await this.yanitla(i); };
    try { if (navigator.locks) await navigator.locks.request('mynd-eskiz-kopru', { ifAvailable: true }, (l) => (l ? calis() : undefined)); else await calis(); } catch (e) { console.error(e); } finally { this.isliyor = false; }
  }
  private bekleyen() { const ben = this.app.repo.device; return this.app.istekler().filter((i) => i.cihaz !== ben && Date.now() - i.at < BAYAT && (i.hal === 'bekliyor' || (i.hal === 'calisiyor' && (i.alan === ben ? !this.elde.has(i.id) : Date.now() - (i.alindi ?? 0) > 20 * 60_000)))).sort((x, y) => x.at - y.at); }
  private elde = new Set<string>();
  private async yanitla(i: AiIstek) {
    const a = this.app, yaz = (o: Partial<AiIstek>) => { const s = a.rec<AiIstek>(i.id); if (s && (s.alan === undefined || s.alan === a.repo.device)) { a.kaydet([{ ...s, ...o }]); void a.sync?.run(); } };
    this.elde.add(i.id); a.kaydet([{ ...i, hal: 'calisiyor', alan: a.repo.device, alindi: Date.now() }]); void a.sync?.run();
    try {
      const c = await a.repo.getJson<{ metin: string; gorsel: string; ad?: string; dosyalar?: Record<string, string> }>(i.icerik); if (!c) throw new Error('İstek dosyası bilgisayara ulaşmadı.'); if (i.servis === 'bim') { yaz({ hal: 'bitti', yanit: await donenYaz(c.ad!, c.dosyalar!) }); return; }
      const g = new Blob([Uint8Array.from(atob(c.gorsel), (x) => x.charCodeAt(0))], { type: 'image/png' }), t = await kopruSor(i.servis, { metin: c.metin, gorsel: g, sinyal: new AbortController().signal, yaz: () => {} }); yaz({ hal: 'bitti', yanit: t });
    } catch (e) { yaz({ hal: 'hata', yanit: (e as Error).message }); } finally { this.elde.delete(i.id); }
  }
}
export const posta = new AiPosta(APP);

/* ================= MYND BIM klasörü ================= */
export interface GelenDosya { ad: string; boy: number; t: number }
const GK = 'mynd-eskiz-gelen', kisa = (ad: string) => ad.replace(/\.mynd-bim\.json$/i, '');
async function donenYaz(ad: string, d: Record<string, string>): Promise<string> {
  let r: Response; try { r = await fetch(ADRES + '/donen/' + encodeURIComponent(ad), { method: 'POST', headers: { ...bas(), 'Content-Type': 'application/json' }, body: JSON.stringify(d) }); } catch { throw new Error(YOK); }
  const j = await r.json().catch(() => null); if (!r.ok) throw new Error(j?.hata ?? `Köprü ${r.status} hatası verdi.`); return String(j?.yol ?? ad);
}
/** “Eskize At” ile gelen dosyaları haber verir, “BIM’e geri ver” paketini yazar. Dosyaya köprü ulaşır; köprü kapalıysa sessiz kalır. */
export class BimKlasor {
  dosyalar: GelenDosya[] = []; /** klasör bu bilgisayarda */ acik = false; private t: ReturnType<typeof setInterval> | undefined; private sonraki = 0; private bakiyor = false; private soylenen = new Set<string>();
  constructor(private app: App) {}
  baslat() { if (yayinda()) return; const f = () => { if (document.visibilityState === 'visible') void this.bak(); }; this.t = setInterval(f, 4000); document.addEventListener('visibilitychange', f); f(); }
  dur() { clearInterval(this.t); }
  private gorulen(): Record<string, number> { try { return JSON.parse(localStorage.getItem(GK) ?? '{}') ?? {}; } catch { return {}; } }
  /** Açılmamış ya da yeniden aktarılmış olanlar */
  yeni() { const g = this.gorulen(); return this.dosyalar.filter((d) => !(g[d.ad] >= d.t)); }
  gorduk(d: GelenDosya) { const g = this.gorulen(), l = Object.entries({ ...g, [d.ad]: d.t }).sort((a, b) => b[1] - a[1]).slice(0, 200); try { localStorage.setItem(GK, JSON.stringify(Object.fromEntries(l))); } catch { /* özel sekme */ } this.app.changed(); }
  async bak(hemen = false) {
    if (this.bakiyor || !kopruKodu() || (!hemen && Date.now() < this.sonraki)) return; this.bakiyor = true; const once = this.acik + JSON.stringify(this.dosyalar);
    try { const r = await fetch(ADRES + '/gelen', { headers: bas(), signal: AbortSignal.timeout(5000) }); this.acik = r.ok; this.dosyalar = r.ok ? (await r.json()).dosyalar ?? [] : []; if (!r.ok) this.sonraki = Date.now() + 300_000; }
    catch { this.acik = false; this.sonraki = Date.now() + 60_000; } finally { this.bakiyor = false; }
    if (once !== this.acik + JSON.stringify(this.dosyalar)) this.app.changed();
    for (const d of this.yeni().slice(0, 2)) { const k = d.ad + d.t; if (this.soylenen.has(k)) continue; this.soylenen.add(k); this.app.toast(this.soz(d), 'tamam', { ad: 'Aç', f: () => void this.al(d).catch((e) => this.app.hata(e)) }); }
  }
  private soz = (d: GelenDosya) => `MYND BIM’den geldi: ${kisa(d.ad)}`;
  async al(d: GelenDosya) {
    let r: Response; try { r = await fetch(ADRES + '/gelen/' + encodeURIComponent(d.ad), { headers: bas() }); } catch { throw new Error(YOK); } if (!r.ok) throw new Error((await r.json().catch(() => null))?.hata ?? `Köprü ${r.status} hatası verdi.`);
    let j: unknown; try { j = await r.json(); } catch { throw new Error(`${d.ad} okunamadı. MYND BIM’den yeniden aktar.`); } for (const t of this.app.toasts) if (t.t === this.soz(d)) this.app.kapat(t.id); await this.app.importBim(j); this.gorduk(d);
  }
  /** Paketi yazar; klasör başka bilgisayardaysa eşitlemeye bırakır. Söylenecek sözü döner. */
  async ver(istek: string, gorsel: Blob): Promise<string> {
    const a = this.app, ad = a.fileBase(), d = { 'eskiz.png': await b64(gorsel), 'istek.md': bimMd({ ...a.meta(), istek, adet: 1 }, a.base, a.plan(), a.yuzeyOzeti()), 'fark.bim.json': a.exportDelta() };
    if (this.acik) return `BIM’e verildi: ${await donenYaz(ad, d)}`; const o = posta.ofis('bim'); if (!o) throw new Error('MYND BIM klasörüne ulaşan bilgisayar yok.'); await posta.birak('bim', { ad, dosyalar: d }, `${a.sheet?.name}, Öneri ${a.prop?.name}`); return `${o.ad} BIM klasörüne yazacak.`;
  }
}
export const bimKl = new BimKlasor(APP);

/* ================= paylaşım menüsünden gelen ================= */
const P = 'mynd-eskiz-ai-bekleyen';
/** Elden gönderilen sorunun hangi öneriye ait olduğunu hatırlar: yanıt sonra gelince doğru yere eklenir */
export const eldenYaz = (yer: [string, string, string], servis: Servis) => { try { localStorage.setItem(P, JSON.stringify({ yer, servis, at: Date.now() })); } catch { /* özel sekme */ } };
export const eldenOku = (): { yer: [string, string, string]; servis: Servis } | null => { try { const j = JSON.parse(localStorage.getItem(P) ?? 'null'); return j && Date.now() - j.at < 86_400_000 ? j : null; } catch { return null; } };

/** Android paylaşım menüsünden “MYND Eskiz” seçildiyse metni ve dosyaları alır (sw.js bırakır) */
export async function paylasilanAl(): Promise<{ metin: string; dosyalar: File[] } | null> {
  const u = new URL(location.href); if (!u.searchParams.has('paylasim')) return null; u.searchParams.delete('paylasim'); history.replaceState(null, '', u.href);
  try { const c = await caches.open('mynd-paylasim'), metin = (await (await c.match('./paylasim/metin'))?.text()) ?? '', dosyalar: File[] = []; for (const k of await c.keys()) if (/\/paylasim\/\d+$/.test(k.url)) { const r = (await c.match(k))!, b = await r.blob(); dosyalar.push(new File([b], decodeURIComponent(r.headers.get('x-ad') ?? 'dosya'), { type: b.type })); } await caches.delete('mynd-paylasim'); return { metin, dosyalar }; } catch { return null; }
}
export async function paylasilanEkle(app: App, metin: string): Promise<void> {
  const l = parseAi(metin), b = eldenOku(); if (b && app.rec<Prop>(b.yer[2])) await app.go(...b.yer, true); if (!app.prop) throw new Error('Yanıtın ekleneceği öneri açık değil. Önce projeyi aç, sonra yeniden paylaş.'); await app.addAi(l, b?.servis ?? 'ai');
}
