/**
 * Uygulamanın tek veri kapısı. Belgeler (docId) kayıt haritalarıdır; her değişiklik
 * önce cihaza yazılır, sonra bağlı uzak depolara gönderilmek üzere işaretlenir.
 */
import { cmpClock, isRec, LamportClock, mergeInto, rid, type RecMap } from './merge';
import type { Clock, Rec } from './types';
import { recKey, type BlobRow, type Local } from './local';

export type Origin = 'local' | 'remote' | 'tab';
export type Change = { doc: string; recs: Rec[]; origin: Origin };
type NewRec = Omit<Rec, 'c'> & { c?: Clock };
type Op = Parameters<Local['write']>[0][number];

export const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

export class Repo {
  private docs = new Map<string, RecMap>();
  private loading = new Map<string, Promise<RecMap>>();
  private subs = new Set<(c: Change) => void>();
  private q: Promise<void> = Promise.resolve();
  private chan: BroadcastChannel | null = null;
  readonly actor = rid(8);
  clock = new LamportClock(0, this.actor);
  device = '';
  /** kayıtlı uzak depoların kimlikleri */
  remotes: string[] = [];
  /** cihaza yazılamadıysa kullanıcıya söylenecek hata */
  onError: (m: string) => void = () => {};
  /** blob yerelde yoksa uzak depodan ister */
  fetchBlob: ((hash: string) => Promise<BlobRow | null>) | null = null;

  constructor(readonly local: Local, chanName: string | null = 'mynd-eskiz') {
    if (chanName && typeof BroadcastChannel !== 'undefined') {
      this.chan = new BroadcastChannel(chanName);
      this.chan.onmessage = (e) => { const d = e.data; if (Array.isArray(d?.remotes)) this.remotes = d.remotes; else if (d?.doc && Array.isArray(d.recs)) void this.fromTab(d.doc, d.recs, !!d.uzak); };
    }
  }

  async open() {
    this.device = (await this.local.get<string>('meta', 'device')) ?? rid(10);
    this.clock.now = (await this.local.get<number>('meta', 'lamport')) ?? 0;
    this.remotes = (await this.local.get<string[]>('meta', 'remotes')) ?? [];
    await this.write([['meta', 'device', this.device]]);
    await this.load('ws');
  }

  on(f: (c: Change) => void) { this.subs.add(f); return () => void this.subs.delete(f); }
  private emit(c: Change) { if (c.recs.length) for (const f of this.subs) f(c); }

  get(doc: string): RecMap | undefined { return this.docs.get(doc); }
  async load(doc: string): Promise<RecMap> {
    const have = this.docs.get(doc); if (have) return have;
    let p = this.loading.get(doc);
    if (!p) {
      p = this.q.then(() => this.local.prefix<Rec>('recs', doc + '|')).then((rows) => {
        const m: RecMap = this.docs.get(doc) ?? new Map();
        for (const [, r] of rows) if (isRec(r)) { this.clock.see(r.c); const cur = m.get(r.id); if (!cur || cmpClock(r.c, cur.c) > 0) m.set(r.id, r); }
        this.docs.set(doc, m); this.loading.delete(doc); return m;
      });
      this.loading.set(doc, p);
    }
    return p;
  }

  /** Cihaza yazılamamış kayıt işlemleri: bir sonraki yazmadan önce yeniden denenir */
  private kalan: Op[] = []; private kalanT: ReturnType<typeof setTimeout> | undefined;
  /** `sakla`: başarısız olursa işlem atılmaz, sırada bekler (kayıtlar için; büyük dosyalar için değil) */
  private write(ops: Op[], sakla = false): Promise<void> {
    const r = this.q.then(async () => {
      if (this.kalan.length) try { await this.local.write(this.tazele(this.kalan)); this.kalan = []; } catch { /* aşağıda yeniden kurulur */ }
      try { if (ops.length) await this.local.write(ops); } catch (e) { if (sakla) this.kalan = [...new Map([...this.kalan, ...ops].map((o) => [o[0] + '|' + o[1], o])).values()]; throw e; }
      finally { clearTimeout(this.kalanT); if (this.kalan.length) { this.kalanT = setTimeout(() => void this.write([]).catch(() => {}), 20_000); (this.kalanT as { unref?: () => void }).unref?.(); } }
    });
    this.q = r.catch((e) => { this.onError(e?.name === 'QuotaExceededError' ? 'Cihazda yer kalmadı; son değişiklikler henüz kaydedilemedi. Yer açılınca yeniden denenecek, Eskiz’i kapatma.' : 'Cihaza kaydedilemedi, yeniden denenecek: ' + (e?.message ?? e)); });
    return r;
  }
  /** Bekleyen işlem yazılana kadar kayıt yeniden değişmiş olabilir: son hâli yazılır */
  private tazele(ops: Op[]): Op[] {
    return ops.map(([s, k, v]) => { if (s === 'meta' && k === 'lamport') return [s, k, this.clock.now]; if (s !== 'recs') return [s, k, v]; const i = k.indexOf('|'); return [s, k, this.docs.get(k.slice(0, i))?.get(k.slice(i + 1)) ?? v]; });
  }
  /** Bekleyen yazmaların bitmesini bekler */
  flush() { return this.q; }

  /** Yerel değişiklik. Belge önceden yüklenmiş olmalı. */
  commit(doc: string, recs: NewRec[]): Rec[] {
    const m = this.docs.get(doc); if (!m) throw new Error('Belge açık değil: ' + doc);
    if (!recs.length) return [];
    // Aynı kaydı iki kez taşıyan çağrıda sonuncusu geçerli
    const out = [...new Map(recs.map((r) => [r.id, r])).values()].map((r) => ({ ...r, c: this.clock.tick() }) as Rec);
    mergeInto(m, out);
    this.persist(doc, out, this.remotes);
    this.chan?.postMessage({ doc, recs: out });
    this.emit({ doc, recs: out, origin: 'local' });
    return out;
  }

  private persist(doc: string, recs: Rec[], dirtyFor: string[], extra: Parameters<Local['write']>[0] = []) {
    const ops: Parameters<Local['write']>[0] = recs.map((r) => ['recs', recKey(doc, r), r]);
    for (const rm of dirtyFor) for (const r of recs) ops.push(['dirty', `${rm}|${doc}|${r.id}`, r.c]);
    ops.push(['meta', 'lamport', this.clock.now], ...extra);
    return this.write(ops, true);
  }

  private async fromTab(doc: string, recs: unknown[], uzak: boolean) {
    const ok = recs.filter(isRec); ok.forEach((r) => this.clock.see(r.c));
    // Öteki sekme, bu sekmede sonradan bağlanan depoyu bilmeyebilir: gönderim işaretini burada da koy
    if (!uzak && this.remotes.length) await this.write(this.remotes.flatMap((rm) => ok.map((r) => ['dirty', `${rm}|${doc}|${r.id}`, r.c] as ['dirty', string, Clock]))).catch(() => {});
    // Belge o sırada yükleniyorsa bekle: okuma, bu kayıttan önceki hâli getirmiş olabilir
    const m = this.docs.get(doc) ?? (await this.loading.get(doc)); if (!m) { this.emit({ doc, recs: ok, origin: 'tab' }); return; }
    this.emit({ doc, recs: mergeInto(m, ok), origin: 'tab' });
  }

  /** Uzak depodan gelen kayıtlar. Kaydedilmeden "görüldü" işareti konmaz. */
  async applyRemote(remote: string, doc: string, recs: unknown[], seen?: [string, string]): Promise<number> {
    const ok = recs.filter(isRec), m = await this.load(doc);
    ok.forEach((r) => this.clock.see(r.c));
    const ch = mergeInto(m, ok), extra: Parameters<Local['write']>[0] = [];
    for (const r of ok) if (cmpClock(m.get(r.id)!.c, r.c) === 0) extra.push(['dirty', `${remote}|${doc}|${r.id}`, undefined]);
    if (seen) extra.push(['seen', `${remote}|${seen[0]}`, seen[1]]);
    await this.persist(doc, ch, this.remotes.filter((x) => x !== remote), extra);
    if (ch.length) this.chan?.postMessage({ doc, recs: ch, uzak: true });
    this.emit({ doc, recs: ch, origin: 'remote' });
    return ch.length;
  }

  /** Yeni uzak depo: eldeki her şey gönderilecek sayılır; ilk okumada zaten orada olanlar düşer. */
  async addRemote(id: string) {
    if (this.remotes.includes(id)) return;
    this.remotes = [...this.remotes, id]; this.chan?.postMessage({ remotes: this.remotes }); // öteki sekmeler de bundan sonrasını işaretler
    await this.flush();
    const ops: Parameters<Local['write']>[0] = [['meta', 'remotes', this.remotes]];
    for (const [k, r] of await this.local.prefix<Rec>('recs', '')) ops.push(['dirty', `${id}|${k}`, r.c]);
    for (const [h] of await this.local.prefix('blobs', '')) ops.push(['dirty', `${id}|#blob|${h}`, 1]);
    await this.write(ops);
  }
  async dropRemote(id: string) {
    this.remotes = this.remotes.filter((x) => x !== id); this.chan?.postMessage({ remotes: this.remotes });
    const ops: Parameters<Local['write']>[0] = [['meta', 'remotes', this.remotes]];
    for (const [k] of await this.local.prefix('dirty', id + '|')) ops.push(['dirty', k, undefined]);
    for (const [k] of await this.local.prefix('seen', id + '|')) ops.push(['seen', k, undefined]);
    await this.write(ops);
  }
  /** docId → gönderilecek kayıt kimlikleri */
  async dirty(remote: string): Promise<{ docs: Map<string, string[]>; blobs: string[] }> {
    await this.flush();
    const docs = new Map<string, string[]>(), blobs: string[] = [];
    for (const [k] of await this.local.prefix('dirty', remote + '|')) {
      const s = k.slice(remote.length + 1), i = s.indexOf('|'), d = s.slice(0, i), id = s.slice(i + 1);
      if (d === '#blob') blobs.push(id); else docs.set(d, [...(docs.get(d) ?? []), id]);
    }
    return { docs, blobs };
  }
  async clearDirty(remote: string, doc: string, sent: Rec[], extra: Parameters<Local['write']>[0] = []) {
    const m = await this.load(doc);
    // Gönderim sürerken yeniden değişen kayıt listede kalır
    const ops: Parameters<Local['write']>[0] = sent.filter((r) => cmpClock(m.get(r.id)?.c ?? r.c, r.c) <= 0).map((r) => ['dirty', `${remote}|${doc}|${r.id}`, undefined]);
    await this.write([...ops, ...extra]);
  }
  writeMeta(ops: Parameters<Local['write']>[0]) { return this.write(ops); }

  /* ---- değişmez dosyalar: altlık, görsel, revizyon ---- */
  async putBlob(data: ArrayBuffer | string, type: string): Promise<string> {
    const buf = typeof data === 'string' ? new TextEncoder().encode(data).buffer as ArrayBuffer : data;
    const h = hex(await crypto.subtle.digest('SHA-256', buf)).slice(0, 40);
    if (!(await this.local.get('blobs', h))) await this.write([['blobs', h, { type, data: buf } satisfies BlobRow], ...this.remotes.map((r) => ['dirty', `${r}|#blob|${h}`, 1] as ['dirty', string, number])]);
    return h;
  }
  async getBlob(h: string): Promise<BlobRow | null> {
    const l = await this.local.get<BlobRow>('blobs', h); if (l) return l;
    const r = await this.fetchBlob?.(h).catch(() => null); if (!r) return null;
    // Adı içeriğinin özetidir: yarım ya da değişmiş dosya kabul edilmez
    if (hex(await crypto.subtle.digest('SHA-256', r.data)).slice(0, 40) !== h) return null;
    await this.write([['blobs', h, r]]); return r;
  }
  async getJson<T>(h: string): Promise<T | null> { const b = await this.getBlob(h); if (!b) return null; try { return JSON.parse(new TextDecoder().decode(b.data)) as T; } catch { return null; } }
  /** Başka bir veritabanındaki her şeyi buraya katar; saat damgaları korunur, yinelense de sonuç aynıdır */
  async kat(l: Local): Promise<void> {
    for (const [, b] of await l.prefix<BlobRow>('blobs', '')) await this.putBlob(b.data, b.type);
    const by = new Map<string, Rec[]>(); for (const [k, r] of await l.prefix<Rec>('recs', '')) { const d = k.slice(0, k.indexOf('|')); by.set(d, [...(by.get(d) ?? []), r]); }
    // Önce öneri içerikleri: listede görünen proje boş açılmasın
    for (const [d, r] of [...by].sort((a, b) => Number(a[0] === 'ws') - Number(b[0] === 'ws'))) await this.applyRemote('kat', d, r);
  }
  close() { clearTimeout(this.kalanT); this.chan?.close(); this.local.close(); }
}
