import { IzinHatasi, YokHatasi, type Remote, type RemoteFile } from './engine';

/* ---------------------------- bellek (test) ---------------------------- */
export class MemStore { files = new Map<string, { rev: number; data: Uint8Array }>(); n = 0; subs = new Set<() => void>(); }
export class MemRemote implements Remote {
  ad = 'Bellek'; pollMs = 1e9; bozuk = false;
  constructor(private s: MemStore, public id = 'mem') {}
  async changes() { if (this.bozuk) throw new Error('ağ yok'); return [...this.s.files].map(([name, f]) => ({ key: name, name, rev: String(f.rev) })); }
  async read(f: RemoteFile) { return this.s.files.get(f.name)!.data.slice().buffer; }
  async write(name: string, data: Uint8Array) { if (this.bozuk) throw new Error('ağ yok'); const rev = ++this.s.n; this.s.files.set(name, { rev, data: data.slice() }); this.s.subs.forEach((f) => f()); return { key: name, name, rev: String(rev) }; }
  async find(name: string) { const f = this.s.files.get(name); return f ? { key: name, name, rev: String(f.rev) } : null; }
}

/* ---------------------------- bilgisayardaki klasör ---------------------------- */
type Dir = FileSystemDirectoryHandle & { values(): AsyncIterable<FileSystemHandle>; queryPermission(o: { mode: string }): Promise<string>; requestPermission(o: { mode: string }): Promise<string> };
/** Az önce değişen dosya aynı milisaniyede bir daha değişmiş olabilir: durulunca bir kez daha okunur */
const surum = (f: File) => f.lastModified + '-' + f.size + (Date.now() - f.lastModified < 4000 ? '-yeni' : '');
export class FolderRemote implements Remote {
  pollMs = 4000; ad: string;
  constructor(private dir: Dir, public id: string) { this.ad = 'Klasör: ' + dir.name; }
  private async izin() { if ((await this.dir.queryPermission({ mode: 'readwrite' })) !== 'granted') throw new IzinHatasi('Klasör izni yenilenmeli.'); }
  async changes() {
    await this.izin(); const out: RemoteFile[] = [], hs: FileSystemFileHandle[] = [];
    for await (const h of this.dir.values()) if (h.kind === 'file' && /^(docs|blob)~/.test(h.name)) hs.push(h as FileSystemFileHandle);
    for (let i = 0; i < hs.length; i += 40) await Promise.all(hs.slice(i, i + 40).map(async (h) => { try { const f = await h.getFile(); out.push({ key: h.name, name: h.name, rev: surum(f) }); } catch { /* o sırada değişiyor */ } }));
    return out;
  }
  async read(f: RemoteFile) { return (await (await this.dir.getFileHandle(f.name)).getFile()).arrayBuffer(); }
  async write(name: string, data: Uint8Array) {
    await this.izin(); const h = await this.dir.getFileHandle(name, { create: true }), w = await h.createWritable();
    try { await w.write(data as unknown as BufferSource); await w.close(); } catch (e) { await w.abort().catch(() => {}); throw e; }
    return { key: name, name, rev: surum(await h.getFile()) };
  }
  async find(name: string) { try { const f = await (await this.dir.getFileHandle(name)).getFile(); return { key: name, name, rev: surum(f) }; } catch { return null; } }
  static async sor(d: Dir) { return (await d.queryPermission({ mode: 'readwrite' })) === 'granted' || (await d.requestPermission({ mode: 'readwrite' })) === 'granted'; }
}

/* ---------------------------- Google Drive ---------------------------- */
const API = 'https://www.googleapis.com/drive/v3', UP = 'https://www.googleapis.com/upload/drive/v3/files';
export const DRIVE_KLASOR = 'MYND Eskiz Verisi';
interface GFile { id: string; name: string; modifiedTime: string; md5Checksum?: string; size?: string; createdTime?: string; trashed?: boolean }
/** Yalnızca bu uygulamanın oluşturduğu dosyalara erişir (drive.file kapsamı). */
export class DriveRemote implements Remote {
  ad = 'Google Drive'; pollMs = 5000; id: string;
  yeni = false; private folders: GFile[] = []; private bakis = 0; private since = ''; private ids = new Map<string, GFile>();
  constructor(private token: (/** Drive'ın geri çevirdiği jeton */ eski?: string) => Promise<string>, hesap: string, private f: typeof fetch = (...a) => fetch(...a)) { this.id = 'drive:' + hesap; }

  private async call(url: string, init: RequestInit = {}, tekrar = 0, eski?: string): Promise<Response> {
    const tok = await this.token(eski), r = await this.f(url, { ...init, headers: { ...(init.headers as Record<string, string>), Authorization: 'Bearer ' + tok } });
    if (r.ok) return r;
    // Süresinden önce düşmüş jeton bir kez yenilenir
    if (r.status === 401) { if (!eski) return this.call(url, init, tekrar, tok); throw new IzinHatasi('Google oturumu sona erdi.'); }
    const t = await r.text().catch(() => '');
    if ((r.status === 429 || r.status >= 500 || /rateLimit/i.test(t)) && tekrar < 4) { await new Promise((ok) => setTimeout(ok, 500 * 2 ** tekrar + Math.random() * 300)); return this.call(url, init, tekrar + 1); }
    if (r.status === 403 && /insufficient|appNotAuthorized/i.test(t)) throw new IzinHatasi('Drive izni verilmemiş.');
    if (r.status === 403 && /storageQuota/i.test(t)) throw new Error('Google Drive’da yer kalmadı.');
    if (r.status === 404) throw new YokHatasi('Dosya Google Drive’da bulunamadı.');
    throw new Error(`Google Drive ${r.status} hatası`);
  }
  private async list(q: string): Promise<GFile[]> {
    const out: GFile[] = []; let page = '';
    do {
      const u = new URL(API + '/files'); u.searchParams.set('q', q); u.searchParams.set('pageSize', '1000'); u.searchParams.set('orderBy', 'modifiedTime');
      u.searchParams.set('fields', 'nextPageToken,files(id,name,modifiedTime,createdTime,md5Checksum,size)'); if (page) u.searchParams.set('pageToken', page);
      const j = await (await this.call(u.href)).json(); out.push(...(j.files ?? [])); page = j.nextPageToken ?? '';
    } while (page);
    return out;
  }
  /** Veri klasörlerini bulur. Başka cihaz aynı anda kendi klasörünü açmış ya da klasör silinmiş olabilir: dakikada bir yeniden bakılır */
  private async klasor(tazele = false) {
    if (this.folders.length && !(tazele && Date.now() - this.bakis > 60_000)) return;
    const q = "mimeType='application/vnd.google-apps.folder' and trashed=false and appProperties has { key='myndEskiz' and value='veri' }";
    const l = await this.list(q); this.bakis = Date.now(); let silinen = false;
    // Listede görünmeyen bilinen klasör: dizin gecikmiş ya da klasör silinmiş olabilir
    for (const f of this.folders) if (!l.some((x) => x.id === f.id)) { const g = await this.dosya(f.id); if (g && !g.trashed) l.push(f); else silinen = true; }
    if (!l.length) {
      const f = await (await this.call(API + '/files?fields=id,name,createdTime,modifiedTime', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: DRIVE_KLASOR, mimeType: 'application/vnd.google-apps.folder', appProperties: { myndEskiz: 'veri' } }) })).json();
      l.push(f); this.bakis = 0; silinen = true;
    }
    // İki cihaz aynı anda ilk kez bağlanırsa iki klasör oluşabilir: hepsi okunur, en eskisine yazılır
    l.sort((a, b) => (a.createdTime ?? '').localeCompare(b.createdTime ?? '') || a.id.localeCompare(b.id));
    if (l.map((x) => x.id).join() !== this.folders.map((x) => x.id).join()) this.since = '';
    if (silinen) { this.ids.clear(); this.yeni = true; }
    this.folders = l;
  }
  private async dosya(id: string): Promise<GFile | null> { try { return await (await this.call(`${API}/files/${encodeURIComponent(id)}?fields=id,name,trashed`)).json(); } catch (e) { if (e instanceof YokHatasi) return null; throw e; } }
  private get icinde() { return `(${this.folders.map((f) => `'${f.id}' in parents`).join(' or ')}) and trashed=false`; }
  private remember(g: GFile): RemoteFile { const cur = this.ids.get(g.name); if (!cur || cur.id === g.id || cur.modifiedTime < g.modifiedTime) this.ids.set(g.name, g); return { key: g.id, name: g.name, rev: g.md5Checksum ?? g.modifiedTime }; }
  async changes() {
    await this.klasor(true);
    const l = await this.list(`${this.icinde}${this.since ? ` and modifiedTime > '${this.since}'` : ''}`);
    // Drive dizini birkaç saniye geriden gelebilir: her turda son iki dakikaya yeniden bakılır
    const last = l.at(-1)?.modifiedTime; if (last) { const t = new Date(Date.parse(last) - 120_000).toISOString(); if (t > this.since) this.since = t; }
    return l.map((g) => this.remember(g));
  }
  async read(f: RemoteFile) { return (await this.call(`${API}/files/${encodeURIComponent(f.key)}?alt=media`)).arrayBuffer(); }
  async write(name: string, data: Uint8Array, type: string) {
    await this.klasor(); const F = 'fields=id,name,modifiedTime,createdTime,md5Checksum,size,trashed', cur = this.ids.get(name);
    // Dosya Drive arayüzünden silinmişse yenisi açılır
    if (cur) try { const g: GFile = await (await this.call(`${UP}/${cur.id}?uploadType=media&${F}`, { method: 'PATCH', headers: { 'Content-Type': type }, body: data as BodyInit })).json(); if (!g.trashed) return this.remember(g); this.ids.delete(name); } catch (e) { if (!(e instanceof YokHatasi)) throw e; this.ids.delete(name); }
    const b = 'mynd' + Math.random().toString(36).slice(2), meta = JSON.stringify({ name, parents: [this.folders[0].id] });
    const body = new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${b}\r\nContent-Type: ${type}\r\n\r\n`, data as BlobPart, `\r\n--${b}--`]);
    return this.remember(await (await this.call(`${UP}?uploadType=multipart&${F}`, { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${b}` }, body })).json());
  }
  async find(name: string) {
    await this.klasor(); const c = this.ids.get(name); if (c) return this.remember(c);
    const l = await this.list(`${this.icinde} and name='${name.replace(/['\\]/g, '\\$&')}'`);
    return l.length ? this.remember(l[0]) : null;
  }
}

/* ---------------------------- claude.ai yayını ---------------------------- */
const PARCA = 60_000; // karakter; Türkçe harf ve JSON kaçışıyla da 256 KiB belge sınırının altında kalır
const kod = (n: string) => n.replace(/[^A-Za-z0-9_\-.~]/g, '_');
/** Yayınlanan sayfanın kendi veritabanı: tablet, telefon ve bilgisayar kurulum yapmadan eşitlenir. */
export class ArtifactRemote implements Remote {
  id = 'yayin'; ad = 'claude.ai'; pollMs = 20_000;
  private heads = new Map<string, any>(); private ready: Promise<void>; private cb: () => void = () => {}; private dead = ''; private un: () => void = () => {};
  constructor(private db: any, private assets: any) {
    this.ready = new Promise((ok, no) => {
      const t = setTimeout(() => no(new Error('Yayın veritabanına henüz ulaşılamadı.')), 15_000);
      this.un = db.collection('dosya').onSnapshot((s: any) => {
        for (const c of s.docChanges()) { const d = c.doc.data(); if (c.type === 'removed') this.heads.delete(c.doc.id); else if (d && typeof d.n === 'string') this.heads.set(c.doc.id, d); }
        if (!s.metadata.fromCache) { clearTimeout(t); ok(); } this.cb();
      }, (e: any) => { clearTimeout(t); this.dead = e.code; no(new Error('Yayın veritabanı kapandı (' + e.code + '). Sayfayı yenile.')); });
    });
    this.ready.catch(() => {});
  }
  watch(cb: () => void) { this.cb = cb; return () => this.un(); }
  private async ok() {
    if (this.dead) throw new Error('Yayın veritabanı bağlantısı kesildi. Sayfayı yenile.');
    await this.ready.catch(async (e) => { if (!this.heads.size) throw e; });
  }
  private f = (id: string, d: any): RemoteFile => ({ key: id, name: d.n, rev: String(d.r) });
  async changes() { await this.ok(); return [...this.heads].map(([id, d]) => this.f(id, d)); }
  async find(name: string) { await this.ok(); const d = this.heads.get(kod(name)); return d ? this.f(kod(name), d) : null; }
  async read(f: RemoteFile): Promise<ArrayBuffer> {
    const d = this.heads.get(f.key); if (!d) throw new Error('Dosya bulunamadı.');
    if (d.a) { const r = await fetch('/_blob/' + encodeURIComponent(String(d.a))); if (!r.ok) throw new Error('Görsel indirilemedi (' + r.status + ')'); return r.arrayBuffer(); }
    let t = d.t ?? '';
    if (d.s) { const c = await this.db.doc(`dosya/${f.key}/parca/son`).get(); if (!c.exists) throw new Error('Dosyanın içeriği henüz gelmedi.'); t = c.data().t; }
    else if (d.p) { const l = await Promise.all(Array.from({ length: Math.min(400, d.p) }, (_, i) => this.db.doc(`dosya/${f.key}/parca/${d.r}-${i}`).get())); if (l.some((s: any) => !s.exists)) throw new Error('Dosyanın bir parçası henüz gelmedi.'); t = l.map((s: any) => s.data().t).join(''); }
    if (!d.b) return new TextEncoder().encode(t).buffer as ArrayBuffer;
    const b = atob(t), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer;
  }
  async write(name: string, data: Uint8Array, type: string) {
    await this.ok(); const id = kod(name), r = Date.now().toString(36) + Math.random().toString(36).slice(2, 7), doc = this.db.doc('dosya/' + id), eski = this.heads.get(id);
    let head: any = { n: name, r };
    const image = type.startsWith('image/');
    if (image && this.assets) { const a = await this.assets.upload(new Blob([data as BlobPart], { type }), { type }); head.a = a.id; }
    else {
      let t: string; if (image) { let s = ''; for (let i = 0; i < data.length; i += 8192) s += String.fromCharCode(...data.subarray(i, i + 8192)); t = btoa(s); head.b = 1; } else t = new TextDecoder().decode(data);
      // Liste belgesi hafif kalır: içerik büyükse ayrı belgede durur
      if (t.length <= 6000) head.t = t;
      else if (name.startsWith('docs~') && new TextEncoder().encode(JSON.stringify(t)).length < 240_000) { await this.db.doc(`dosya/${id}/parca/son`).set({ r, t }); head.s = 1; }
      else { const n = Math.ceil(t.length / PARCA); if (n > 400) throw new Error('Bu dosya yayın veritabanı için çok büyük (24 MB sınırı).'); for (let i = 0; i < n; i++) await this.db.doc(`dosya/${id}/parca/${r}-${i}`).set({ t: t.slice(i * PARCA, (i + 1) * PARCA) }); head.p = n; }
    }
    await doc.set(head); this.heads.set(id, head);
    if (eski?.p) for (let i = 0; i < eski.p; i++) this.db.doc(`dosya/${id}/parca/${eski.r}-${i}`).delete().catch(() => {});
    return this.f(id, head);
  }
}
