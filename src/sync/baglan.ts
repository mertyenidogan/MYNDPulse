/** Eşitleme bağlantısını kurar: hangi depo, izin, sekmeler arası nöbet, canlı imleç. */
import type { App } from '../app';
import type { Canli, Editor, Peer } from '../canvas/editor';
import type { XY } from '../core/types';
import { yayinda, yetenek } from '../platform';
import { IzinHatasi, Sync, type Remote } from './engine';
import { ArtifactRemote, DriveRemote, FolderRemote } from './remotes';

export type Tur = 'yok' | 'drive' | 'klasor' | 'yayin';
const A = { tur: 'mynd-eskiz-esitleme', cid: 'mynd-eskiz-google-client', tok: 'mynd-eskiz-google-oturum' };
const oku = (k: string, s: Storage = localStorage) => { try { return s.getItem(k) ?? ''; } catch { return ''; } }, yaz = (k: string, v: string, s: Storage = localStorage) => { try { if (v) s.setItem(k, v); else s.removeItem(k); } catch { /* özel sekme */ } };
export const googleClient = () => oku(A.cid) || (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) || '';
export const googleClientYaz = (v: string) => yaz(A.cid, v.trim());
export const klasorVar = () => typeof (globalThis as any).showDirectoryPicker === 'function' && !yayinda();

/* ---- Google oturumu: jeton yalnızca bu sekmenin oturumunda durur ---- */
class Google {
  private t: { v: string; son: number } | null = null;
  constructor() { try { const j = JSON.parse(oku(A.tok, sessionStorage)); if (j?.v && j.son > Date.now() + 60_000) this.t = j; } catch { /* yok */ } }
  get gecerli() { return !!this.t && this.t.son > Date.now() + 30_000; }
  token = async () => { if (!this.gecerli) throw new IzinHatasi('Google oturumu bir saatte bir yenilenir. Yeniden bağlan.'); return this.t!.v; };
  private yukle: Promise<void> | null = null;
  hazirla(): Promise<void> { return (this.yukle ??= new Promise((ok, no) => { if ((globalThis as any).google?.accounts?.oauth2) return ok(); const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = () => ok(); s.onerror = () => { this.yukle = null; s.remove(); no(new Error('Google oturum sayfasına ulaşılamadı. İnternet bağlantısını kontrol et.')); }; document.head.append(s); })); }
  /** Bir dokunuşla çağrılmalı: açılır pencere kullanır */
  async giris(cid: string): Promise<void> {
    await this.hazirla(); const g = (globalThis as any).google.accounts.oauth2;
    await new Promise<void>((ok, no) => {
      const c = g.initTokenClient({ client_id: cid, scope: 'https://www.googleapis.com/auth/drive.file',
        callback: (r: any) => { if (r.error || !r.access_token) return no(new Error('Google girişi tamamlanmadı: ' + (r.error_description ?? r.error ?? 'izin yok'))); if (!g.hasGrantedAllScopes(r, 'https://www.googleapis.com/auth/drive.file')) return no(new Error('Drive kutusu işaretlenmedi. Yeniden bağlanıp Drive iznini aç.')); this.t = { v: r.access_token, son: Date.now() + Number(r.expires_in) * 1000 }; yaz(A.tok, JSON.stringify(this.t), sessionStorage); ok(); },
        error_callback: (e: any) => no(new Error(e?.type === 'popup_failed_to_open' ? 'Tarayıcı Google penceresini engelledi. Açılır pencereye izin ver.' : 'Google penceresi kapatıldı.')) });
      c.requestAccessToken({ prompt: '' });
    });
  }
  cikis() { this.t = null; yaz(A.tok, '', sessionStorage); }
}

export class Baglanti {
  tur: Tur = 'yok'; ad = ''; hesap = ''; nobetci = true; private g = new Google(); private birak: (() => void) | null = null; private n = 0;
  constructor(private app: App) {}

  async baslat() {
    if (yayinda()) return this.yayin();
    const t = oku(A.tur) as Tur; try { if (t === 'drive' && googleClient()) { this.tur = 'drive'; this.ad = 'Google Drive'; if (this.g.gecerli) await this.drive(); else this.durum('izin', 'Google Drive’a yeniden bağlan.'); void this.g.hazirla().catch(() => {}); } else if (t === 'klasor') await this.klasor(false); } catch (e) { this.durum('hata', (e as Error).message); }
  }
  private durum(hal: 'izin' | 'hata' | 'kapali' | 'calisiyor', hata?: string) { this.app.syncState = { hal, hata, bekleyen: 0 }; this.app.changed(); }

  /** Aynı cihazda birden çok sekme açıksa yalnızca biri eşitler; öbürleri onun getirdiğini görür */
  private async ac(r: Remote) {
    this.durdur(); const n = ++this.n, app = this.app; for (const x of app.repo.remotes) if (x !== r.id) await app.repo.dropRemote(x); await app.repo.addRemote(r.id); this.ad = r.ad;
    const calis = async (tut: Promise<void>) => { if (n !== this.n) return; this.nobetci = true; const s = new Sync(app.repo, r, (x) => { if (n !== this.n) return; app.syncState = x; app.changed(); }); s.bekle = (gecen) => app.kalemde || (app.mesgul && gecen < 4000); app.sync = s; await s.start(); await tut; s.stop(); };
    if (!navigator.locks) { let bitir!: () => void; const p = new Promise<void>((k) => (bitir = k)); this.birak = bitir; void calis(p); return; }
    let bitir!: () => void; const p = new Promise<void>((k) => (bitir = k)), ac = new AbortController(); this.birak = () => { bitir(); ac.abort(); };
    const uyar = setTimeout(() => { if (n === this.n && !app.sync) { this.nobetci = false; app.syncState = { hal: 'esit', bekleyen: 0 }; app.changed(); } }, 600);
    void navigator.locks.request('mynd-eskiz-esit-' + r.id, { signal: ac.signal }, () => { clearTimeout(uyar); return calis(p); }).catch((e) => { if (e?.name !== 'AbortError') this.durum('hata', e?.message ?? String(e)); });
  }
  durdur() { this.n++; this.birak?.(); this.birak = null; this.app.sync = null; }
  simdi() { if (this.app.syncState.hal === 'izin') return this.yenile(); return this.app.sync?.run(); }
  /** İzni bir dokunuşla yeniler */
  async yenile() { if (this.tur === 'drive') return this.driveBagla(); if (this.tur === 'klasor') return this.klasor(true); }

  async driveBagla() { const c = googleClient(); if (!c) throw new Error('Önce Google istemci kimliğini gir.'); await this.g.giris(c); yaz(A.tur, 'drive'); this.tur = 'drive'; await this.drive(); }
  private async drive() {
    this.durum('calisiyor'); const r = await fetch('https://www.googleapis.com/drive/v3/about?fields=user(permissionId,emailAddress)', { headers: { Authorization: 'Bearer ' + (await this.g.token()) } });
    if (!r.ok) { if (r.status === 401) this.g.cikis(); throw new Error(r.status === 403 ? 'Google Cloud projesinde Drive API açık değil.' : `Google Drive ${r.status} hatası`); } const u = (await r.json()).user; this.hesap = u.emailAddress ?? '';
    await this.ac(new DriveRemote(this.g.token, u.permissionId)); this.ad = 'Google Drive'; this.app.changed();
  }
  async klasor(dokunus: boolean, yeni = false) {
    const L = this.app.repo.local; let k = yeni ? undefined : await L.get<{ h: any; id: string }>('meta', 'klasor');
    if (!k) { if (!dokunus) return; const h = await (globalThis as any).showDirectoryPicker({ id: 'mynd-eskiz', mode: 'readwrite' }); k = { h, id: 'klasor:' + Math.random().toString(36).slice(2, 10) }; await this.app.repo.writeMeta([['meta', 'klasor', k]]); }
    yaz(A.tur, 'klasor'); this.tur = 'klasor'; this.ad = 'Klasör: ' + k.h.name; const izin = dokunus ? await FolderRemote.sor(k.h) : (await k.h.queryPermission({ mode: 'readwrite' })) === 'granted';
    if (!izin) { this.durum('izin', `“${k.h.name}” klasörüne erişim izni gerekiyor.`); return; } await this.ac(new FolderRemote(k.h, k.id)); this.app.changed();
  }
  async kapat() { const id = this.app.sync?.remote.id; this.durdur(); if (id) await this.app.repo.dropRemote(id); this.g.cikis(); this.tur = 'yok'; this.ad = this.hesap = ''; yaz(A.tur, ''); this.durum('kapali'); }

  private async yayin() {
    this.tur = 'yayin'; this.ad = 'claude.ai'; this.durum('calisiyor'); const db = await yetenek('db'); if (!db) { this.durum('hata', 'Yayın veritabanı açılamadı; çizimler yalnızca bu cihazda duruyor.'); return; } await this.ac(new ArtifactRemote(db, await yetenek('assets')));
  }
}

const RENK = ['#2563EB', '#0F9D76', '#B4530A', '#8B3FC7', '#C2185B'];
/** Aynı öneriye bakan öteki cihazların imlecini ve çizmekte olduğu çizgiyi gösterir (yalnızca claude.ai yayınında) */
export async function canliBagla(app: App, ed: Editor, cihaz: string) {
  const room = await yetenek('room'); if (!room?.presence) return; let peers: any[] = []; let t: ReturnType<typeof setTimeout> | undefined, son: any = null, bekler: (() => Canli | null) | null = null;
  const gonder = () => { t = undefined; try { void Promise.resolve(room.presence({ p: app.prefs.route.prop ?? null, c: cihaz, ad: app.prefs.ad || null, ...son })).catch(() => {}); } catch { /* bağlantı yok */ } };
  // Aynı öneriye bakan başka cihaz yoksa hiçbir şey gönderilmez
  const bakan = () => peers.some((x) => !x.sameTab && x.presence?.p === app.prefs.route.prop);
  ed.onLive = (f) => { if (t || !bakan()) { if (t) bekler = f; return; } bekler = f; t = setTimeout(() => { const l = bekler!(); son = { at: l?.at ? l.at.map(Math.round) : null, pts: l?.pts ?? null, w: l?.pts ? l.w : null }; gonder(); }, 110); };
  const ciz = () => { const p = app.prefs.route.prop; ed.peers = peers.filter((x) => !x.sameTab && x.presence?.p === p && x.presence?.at).map((x): Peer => ({ id: x.peer, ad: x.isMe ? x.presence.c ?? 'Cihaz' : x.presence.ad ?? x.by?.name ?? 'Konuk', col: RENK[[...String(x.peer)].reduce((a, c) => a + c.charCodeAt(0), 0) % RENK.length], at: x.presence.at as XY, pts: Array.isArray(x.presence.pts) ? x.presence.pts : undefined, w: x.presence.w })); ed.redrawLive(); };
  room.onPeers?.((e: any) => { peers = e.peers ?? []; ciz(); }); let sonP = app.prefs.route.prop; app.on(() => { if (sonP !== app.prefs.route.prop) { sonP = app.prefs.route.prop; son = { at: null, pts: null, w: null }; gonder(); ciz(); } }); gonder();
}
export const cihazAdi = () => { const u = navigator.userAgent; return /iPad|Tablet|SM-T|SM-X/i.test(u) || (/Android/i.test(u) && !/Mobile/i.test(u)) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1) ? 'Tablet' : /Mobi|iPhone|Android/i.test(u) ? 'Telefon' : 'Bilgisayar'; };
