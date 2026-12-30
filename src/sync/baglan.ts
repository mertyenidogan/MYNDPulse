/** Eşitleme bağlantısını kurar: hangi depo, izin, sekmeler arası nöbet, canlı imleç. */
import type { App } from '../app';
import type { Canli, Editor, Peer } from '../canvas/editor';
import { openLocal, silLocal } from '../core/local';
import type { Project, XY } from '../core/types';
import { KABUK } from '../kabuk';
import { yayinda, yetenek } from '../platform';
import { IzinHatasi, Sync, type Remote } from './engine';
import { depoAdi, GIRISSIZ, girisOlur, Google, googleaGit, googleClient, hesapDegisince, hesapKapat, kabukGiris, kabukUnut, silinecek, type Hesap } from './google';
import { ArtifactRemote, DriveRemote, FolderRemote } from './remotes';

export type Tur = 'yok' | 'drive' | 'klasor' | 'yayin';
const TUR = 'mynd-eskiz-esitleme';
const turOku = () => { try { return localStorage.getItem(TUR) ?? ''; } catch { return ''; } }, turYaz = (v: Tur | '') => { try { if (v) localStorage.setItem(TUR, v); else localStorage.removeItem(TUR); } catch { /* özel sekme */ } };
export const klasorVar = () => typeof (globalThis as any).showDirectoryPicker === 'function' && !yayinda() && KABUK !== 'android';

export class Baglanti {
  tur: Tur = 'yok'; ad = ''; hesap: Hesap | null = null; nobetci = true; private g: Google | null = null; private birak: (() => void) | null = null; private n = 0;
  /** hesap: açık deponun sahibi. Etkin hesap yeniden okunmaz: depo ile Drive hep aynı kişinindir */
  constructor(private app: App, private sahip: Hesap | null) { if (girisOlur()) hesapDegisince(sahip?.id, () => void this.hesapDegisti()); }
  private degisti = false;
  private async hesapDegisti() { this.degisti = true; this.durdur(); if (!this.app.repo.local.kalici && this.app.allProjects().length) return this.durum('hata', 'Hesap başka pencerede değişti. Çizimlerini dışa aktar, sonra Eskiz’i yeniden aç.'); await this.app.repo.flush().finally(() => location.reload()); }

  async baslat() {
    if (this.degisti) return; if (yayinda()) return this.yayin();
    try { if (this.sahip) await this.drive(this.sahip); else if (turOku() === 'klasor') await this.klasor(false); } catch (e) { this.durum('hata', (e as Error).message); }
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
  async yenile() { if (this.g) try { await this.g.yenile(true); return await this.app.sync?.run(); } catch (e) { if (e instanceof IzinHatasi) return void (await this.gir(true)); throw e; } if (this.tur === 'klasor') return this.klasor(true); }

  /** Sayfadan ayrılınca kaybolacak ya da geride kalacak bir şey varsa önce sorulur */
  gidis: { not: string; ayni: boolean } | null = null;
  gidisBirak() { this.gidis = null; this.app.changed(); }
  private async gidisNotu(ayni: boolean) {
    const a = this.app, n = await this.bekleyen(); if (!a.repo.local.kalici) return (this.hesap ? n : a.allProjects().length) ? 'Bu tarayıcı cihazda kayıt tutmuyor. Google’a gidince eşitlenmemiş çizimler silinir. Önce Ayarlar’dan bütün projeleri yedekle.' : '';
    if (ayni || !n) return ''; if (a.syncState.hal !== 'izin') await Promise.race([a.sync?.run(), new Promise((k) => setTimeout(k, 4000))]); const k = await this.bekleyen(); return k ? `${k} değişiklik henüz ${this.hesap!.eposta} hesabının Drive’ına gitmedi. Hesap değiştirirsen bu cihazda bekler; bu hesapla yeniden girince gider.` : '';
  }
  /** Sayfa Google'a gider, dönünce program girilen hesapla açılır. ayni: hesap sorulmadan oturum yenilenir. Sorulacak bir şey varsa gitmez, false döner. */
  async gir(ayni = false, soruldu = false) {
    if (!googleClient()) throw new Error('Google girişi bu kurulumda henüz açılmadı. Bir kerelik ayar gerekiyor: Ayarlar → Hesap.'); await this.app.repo.flush();
    const not = soruldu ? '' : await this.gidisNotu(ayni); this.gidis = not ? { not, ayni } : null; if (not) { this.app.changed(); return false; }
    if (KABUK) { this.app.changed(); const h = await kabukGiris(ayni ? this.hesap?.eposta : ''); if (h.id === this.sahip?.id) { await this.app.sync?.run(); return false; } this.durdur(); await this.app.repo.flush(); location.reload(); return true; } googleaGit(ayni ? this.hesap?.eposta : ''); return true;
  }
  private async drive(h: Hesap) { this.hesap = h; this.tur = 'drive'; this.g = new Google(h); this.durum('calisiyor'); await this.ac(new DriveRemote(this.g.token, h.id)); this.app.changed(); }
  /** Bu tarayıcı oturumu kendi kendine yenileyebiliyor mu: ilk girişten sonra öğrenilir, bir saat sonra sürpriz olmaz */
  yokla() { if (!KABUK) void this.g?.yenile().catch(() => {}); }
  /** Drive'a henüz gitmemiş değişiklik sayısı */
  async bekleyen() { if (!this.hesap) return 0; const d = await this.app.repo.dirty('drive:' + this.hesap.id); return d.blobs.length + [...d.docs.values()].reduce((a, b) => a + b.length, 0); }
  /** Hesaptan çıkar. Çizimler hesabın Drive'ında durur; bu cihazdaki kopya istenirse silinir, istenmezse aynı hesapla girilince geri gelir */
  async cikis(sil = false) {
    const h = this.hesap; if (!h) return; await this.app.repo.flush(); if (sil && (await this.bekleyen())) throw new Error('Drive’a gitmemiş değişiklikler var; bu cihazdaki kopya silinmedi.');
    this.durdur(); if (KABUK) await kabukUnut(h).catch(() => {}); if (sil && this.app.repo.local.kalici) silinecek(depoAdi(h)); hesapKapat(sil ? h.id : undefined); this.app.setPrefs({ route: {}, ...(this.app.prefs.ad === h.ad ? { ad: '' } : {}) }); this.app.repo.close(); location.reload();
  }

  /** Girmeden önce bu cihazda çizilmiş projelerin adları */
  girissiz: string[] = []; /** Girişten önce açık olan yer: eklenince oraya dönülür */ onceki: { project?: string; sheet?: string; prop?: string } = {};
  async girissizBak() { const l = await openLocal(GIRISSIZ); try { this.girissiz = (await l.prefix<Project>('recs', 'ws|')).map(([, r]) => r).filter((r) => r.k === 'project' && !r.x).map((r) => r.name); } finally { l.close(); } if (this.girissiz.length) this.app.changed(); }
  girissizBirak() { this.girissiz = []; this.app.changed(); }
  /** Girişsiz çizilenleri hesaba katar; hepsi yazıldıktan sonra eski yerinden kaldırılır */
  async girissizKat() { const l = await openLocal(GIRISSIZ); if (!l.kalici || !this.app.repo.local.kalici) { l.close(); throw new Error('Bu cihazdaki çizimler şu an okunamadı; yerlerinde duruyorlar. Eskiz’i kapatıp yeniden aç, sonra yeniden dene.'); } try { await this.app.repo.kat(l); await this.app.repo.flush(); } finally { l.close(); } this.girissizBirak(); await silLocal(GIRISSIZ).catch(() => {}); void this.app.sync?.run(); const o = this.onceki; if (this.app.rec(o.project)) await this.app.go(o.project, o.sheet, o.prop); }

  async klasor(dokunus: boolean, yeni = false) {
    const L = this.app.repo.local; let k = yeni ? undefined : await L.get<{ h: any; id: string }>('meta', 'klasor');
    if (!k) { if (!dokunus) return; const h = await (globalThis as any).showDirectoryPicker({ id: 'mynd-eskiz', mode: 'readwrite' }); k = { h, id: 'klasor:' + Math.random().toString(36).slice(2, 10) }; await this.app.repo.writeMeta([['meta', 'klasor', k]]); }
    turYaz('klasor'); this.tur = 'klasor'; this.ad = 'Klasör: ' + k.h.name; const izin = dokunus ? await FolderRemote.sor(k.h) : (await k.h.queryPermission({ mode: 'readwrite' })) === 'granted';
    if (!izin) { this.durum('izin', `“${k.h.name}” klasörüne erişim izni gerekiyor.`); return; } await this.ac(new FolderRemote(k.h, k.id)); this.app.changed();
  }
  async kapat() { const id = this.app.sync?.remote.id; this.durdur(); if (id) await this.app.repo.dropRemote(id); this.tur = 'yok'; this.ad = ''; turYaz(''); this.durum('kapali'); }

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
