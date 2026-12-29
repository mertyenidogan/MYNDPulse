/**
 * Eşitleme motoru. Uzak depo yalnızca "dosya" bilir; içerik bölüt dosyalarında durur:
 *   docs~<belge>~<bölüt>.json   kayıt demeti; bir bölütü yalnızca onu açan oturum yazar
 *   blob~<özet>                 değişmez dosya
 * Hiçbir cihaz başkasının dosyasına yazmadığı için aynı anda çalışmak çakışma üretmez.
 */
import type { Repo } from '../core/repo';
import type { BlobRow } from '../core/local';
import type { Rec } from '../core/types';
import { rid } from '../core/merge';

export interface RemoteFile { key: string; name: string; rev: string }
export interface Remote {
  id: string; ad: string;
  /** Son çağrıdan beri değişen dosyalar; ilk çağrıda hepsi */
  changes(): Promise<RemoteFile[]>;
  read(f: RemoteFile): Promise<ArrayBuffer>;
  /** Yazar ve yeni sürümü döndürür */
  write(name: string, data: Uint8Array, type: string): Promise<RemoteFile>;
  find(name: string): Promise<RemoteFile | null>;
  /** Uzak değişikliği bekletmeden bildirir (varsa) */
  watch?(cb: () => void): () => void;
  /** Uzak klasör yeni açıldıysa true olur: eldeki her şey yeniden gönderilir */
  yeni?: boolean;
  pollMs: number;
}
export type SyncState = { hal: 'kapali' | 'esit' | 'calisiyor' | 'cevrimdisi' | 'hata' | 'izin'; bekleyen: number; son?: number; hata?: string };
export class IzinHatasi extends Error {}
/** Uzak depoda artık olmayan dosya */
export class YokHatasi extends Error {}

const SEG_MAX = 90_000; // bayt: bölüt bu boyu geçince kapanır, yenisi açılır
interface Seg { id: string; ids: Set<string>; bytes: number }
const enc = new TextEncoder(), dec = new TextDecoder();
export const segName = (doc: string, seg: string) => `docs~${doc}~${seg}.json`;
export const blobName = (h: string) => `blob~${h}`;

export class Sync {
  state: SyncState = { hal: 'esit', bekleyen: 0 };
  private segs = new Map<string, Seg>(); private okunamayan = new Map<string, RemoteFile>();
  private busy: Promise<void> | null = null; private again = false; private stopped = false;
  private timer: ReturnType<typeof setTimeout> | undefined; private off: (() => void)[] = []; private fails = 0; private first = true;
  constructor(readonly repo: Repo, readonly remote: Remote, private onState: (s: SyncState) => void = () => {}) {}

  async start() {
    await this.repo.addRemote(this.remote.id);
    this.repo.fetchBlob = (h) => this.fetchBlob(h);
    this.off.push(this.repo.on((c) => { this.canli = Date.now(); if (c.origin !== 'remote') this.soon(700); }));
    if (this.remote.watch) this.off.push(this.remote.watch(() => this.soon(60)));
    await this.run();
  }
  stop() { this.stopped = true; clearTimeout(this.timer); this.off.forEach((f) => f()); this.set({ hal: 'kapali' }); }
  /** Çizim sürerken true döner: zamanlanmış turlar kalemin kalkmasını bekler */
  bekle: (gecen: number) => boolean = () => false; private ilk = 0;
  private kur(ms: number) { clearTimeout(this.timer); this.timer = setTimeout(() => { if (!this.busy && this.bekle((this.ilk ||= Date.now()) && Date.now() - this.ilk)) { this.kur(250); return; } this.ilk = 0; void this.run(); }, ms); }
  soon(ms: number) { if (!this.stopped) this.kur(ms); }
  private set(p: Partial<SyncState>) { this.state = { ...this.state, ...p }; this.onState(this.state); }

  private canli = Date.now();
  /** Çalışılırken sık, boştayken seyrek bakar; hata sürerse aralığı açar */
  private ara() { const p = this.remote.pollMs; if (this.fails) return Math.min(60_000, p * 2 ** Math.min(4, this.fails)); if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return p * 6; return Date.now() - this.canli < 180_000 ? p / 2 : p * 2; }
  /** Bir tur: önce al, sonra gönder. Üst üste çağrılar tek tura iner. */
  run(): Promise<void> {
    if (this.stopped) return Promise.resolve();
    if (this.busy) { this.again = true; return this.busy; }
    clearTimeout(this.timer);
    this.busy = (async () => {
      this.set({ hal: 'calisiyor' });
      try { do { this.again = false; await this.pull(); await this.push(); } while (this.again && !this.stopped); this.fails = 0; const k = this.okunamayan.size; if (!this.stopped) this.set({ hal: k ? 'hata' : 'esit', bekleyen: 0, son: Date.now(), hata: k ? `${k} dosya okunamadı, yeniden denenecek. Bu cihazın değişiklikleri gönderildi.` : undefined }); }
      catch (e) {
        this.fails++; const n = await this.repo.dirty(this.remote.id).then((d) => d.blobs.length + [...d.docs.values()].reduce((a, b) => a + b.length, 0)).catch(() => this.state.bekleyen);
        if (this.stopped) return;
        const off = typeof navigator !== 'undefined' && navigator.onLine === false;
        this.set({ hal: e instanceof IzinHatasi ? 'izin' : off ? 'cevrimdisi' : 'hata', hata: e instanceof Error ? e.message : (e as any)?.message ?? String(e), bekleyen: n });
      } finally {
        this.busy = null;
        if (!this.stopped) this.kur(this.ara());
      }
    })();
    return this.busy;
  }

  private async pull() {
    const rm = this.remote.id, files = await this.remote.changes();
    let seen = new Map((await this.repo.local.prefix<string>('seen', rm + '|')).map(([k, v]) => [k.slice(rm.length + 1), v]));
    // Uzak klasör silinip yeniden açıldıysa "gönderildi" işaretleri geçersizdir
    if (this.remote.yeni) { this.remote.yeni = false; if (seen.size) { await this.repo.dropRemote(rm); await this.repo.addRemote(rm); this.segs.clear(); this.okunamayan.clear(); seen = new Map(); } }
    const hepsi = new Map(this.okunamayan); for (const f of files) hepsi.set(f.key, f);
    const todo = [...hepsi.values()].filter((f) => f.name.startsWith('docs~') && f.name.endsWith('.json') && seen.get(f.key) !== f.rev);
    let bad = 0, i = 0, tamam = 0, kotu = 0;
    const work = async () => {
      while (i < todo.length) {
        const f = todo[i++]; let raw: ArrayBuffer;
        // Tek okunamayan dosya bu cihazın gönderimini durdurmasın; hiçbiri okunamıyorsa bağlantı yoktur
        try { raw = await this.remote.read(f); tamam++; this.okunamayan.delete(f.key); }
        catch (e) { if (e instanceof IzinHatasi) throw e; if (e instanceof YokHatasi) { this.okunamayan.delete(f.key); continue; } this.okunamayan.set(f.key, f); if (++kotu >= 4 && !tamam) throw e; continue; }
        let j: any; try { j = JSON.parse(dec.decode(raw)); } catch { bad++; continue; } // yarım yazılmış dosya: sürümü değişince yeniden okunur
        if (j?.f !== 'mynd-eskiz-bolut' || typeof j.doc !== 'string' || !Array.isArray(j.recs)) { bad++; continue; }
        await this.repo.applyRemote(rm, j.doc, j.recs, [f.key, f.rev]);
      }
    };
    await Promise.all(Array.from({ length: this.first ? 6 : 3 }, work)); this.first = false;
    if (bad) this.set({ hata: `${bad} dosya okunamadı, yeniden denenecek` });
  }

  private async push() {
    const rm = this.remote.id, d = await this.repo.dirty(rm);
    this.set({ bekleyen: d.blobs.length + [...d.docs.values()].reduce((a, b) => a + b.length, 0) });
    // Önce dosyalar: karşı taraf kaydı gördüğünde altlığı da bulsun
    for (const h of d.blobs) {
      const b = await this.repo.local.get<BlobRow>('blobs', h);
      if (b && !(await this.remote.find(blobName(h)))) await this.remote.write(blobName(h), new Uint8Array(b.data), b.type);
      await this.repo.writeMeta([['dirty', `${rm}|#blob|${h}`, undefined]]);
    }
    for (const [doc, ids] of d.docs) {
      const m = await this.repo.load(doc); let rest = ids.filter((i) => m.has(i));
      while (rest.length) {
        let s = this.segs.get(doc); if (!s || s.bytes > SEG_MAX) { s = { id: `${this.repo.device}-${rid(8)}`, ids: new Set(), bytes: 0 }; this.segs.set(doc, s); }
        let size = s.bytes; const take: string[] = [];
        while (rest.length && (!take.length || size < SEG_MAX)) { const id = rest.shift()!; take.push(id); size += JSON.stringify(m.get(id)).length; }
        take.forEach((id) => s!.ids.add(id));
        const recs = [...s.ids].map((id) => m.get(id)).filter((r): r is Rec => !!r);
        const body = enc.encode(JSON.stringify({ f: 'mynd-eskiz-bolut', v: 1, doc, dev: this.repo.device, recs })); s.bytes = body.length;
        const f = await this.remote.write(segName(doc, s.id), body, 'application/json');
        await this.repo.clearDirty(rm, doc, recs, [['seen', `${rm}|${f.key}`, f.rev]]);
      }
    }
  }

  private async fetchBlob(h: string): Promise<BlobRow | null> {
    const f = await this.remote.find(blobName(h)); if (!f) return null;
    const data = await this.remote.read(f), b = new Uint8Array(data.slice(0, 4));
    const type = b[0] === 0x89 ? 'image/png' : b[0] === 0xff && b[1] === 0xd8 ? 'image/jpeg' : b[0] === 0x52 && b[1] === 0x49 ? 'image/webp' : 'application/json';
    return { type, data };
  }
}
