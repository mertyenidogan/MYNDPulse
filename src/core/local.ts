/** Cihazdaki kalıcı kayıt (IndexedDB). Tarayıcı izin vermezse bellekte çalışır ve bunu bildirir. */
import type { Rec } from './types';

type StoreName = 'recs' | 'blobs' | 'meta' | 'dirty' | 'seen';
const STORES: StoreName[] = ['recs', 'blobs', 'meta', 'dirty', 'seen'];
export interface BlobRow { type: string; data: ArrayBuffer }

export interface Local {
  kalici: boolean;
  get<T>(s: StoreName, key: string): Promise<T | undefined>;
  prefix<T>(s: StoreName, pre: string): Promise<[string, T][]>;
  write(ops: [StoreName, string, unknown][]): Promise<void>;
  close(): void;
}

export class MemLocal implements Local {
  kalici = false;
  private m = new Map<StoreName, Map<string, unknown>>(STORES.map((s) => [s, new Map()]));
  async get<T>(s: StoreName, k: string) { return this.m.get(s)!.get(k) as T | undefined; }
  async prefix<T>(s: StoreName, p: string) { return [...this.m.get(s)!].filter(([k]) => k.startsWith(p)) as [string, T][]; }
  async write(ops: [StoreName, string, unknown][]) { for (const [s, k, v] of ops) if (v === undefined) this.m.get(s)!.delete(k); else this.m.get(s)!.set(k, v); }
  close() {}
}

class IdbLocal implements Local {
  kalici = true;
  constructor(private db: IDBDatabase) {}
  get<T>(s: StoreName, k: string) {
    return new Promise<T | undefined>((ok, no) => { const r = this.db.transaction(s).objectStore(s).get(k); r.onsuccess = () => ok(r.result as T); r.onerror = () => no(r.error); });
  }
  prefix<T>(s: StoreName, p: string) {
    return new Promise<[string, T][]>((ok, no) => {
      const st = this.db.transaction(s).objectStore(s), rg = IDBKeyRange.bound(p, p + '\uffff'), a = st.getAllKeys(rg), b = st.getAll(rg);
      b.onsuccess = () => ok((a.result as string[]).map((k, i) => [k, b.result[i] as T])); b.onerror = () => no(b.error);
    });
  }
  write(ops: [StoreName, string, unknown][]) {
    if (!ops.length) return Promise.resolve();
    return new Promise<void>((ok, no) => {
      const t = this.db.transaction([...new Set(ops.map((o) => o[0]))], 'readwrite', { durability: 'relaxed' } as IDBTransactionOptions);
      for (const [s, k, v] of ops) if (v === undefined) t.objectStore(s).delete(k); else t.objectStore(s).put(v, k);
      t.oncomplete = () => ok(); t.onabort = t.onerror = () => no(t.error ?? new Error('Kayıt tamamlanamadı'));
    });
  }
  close() { this.db.close(); }
}

export async function openLocal(name = 'mynd-eskiz'): Promise<Local> {
  try {
    const db = await new Promise<IDBDatabase>((ok, no) => {
      const r = indexedDB.open(name, 1);
      r.onupgradeneeded = () => { for (const s of STORES) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s); };
      r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('blocked'));
      setTimeout(() => no(new Error('timeout')), 8000);
    });
    db.onversionchange = () => db.close();
    return new IdbLocal(db);
  } catch { return new MemLocal(); }
}

/** Cihazdaki bir veritabanını bütünüyle siler; açık sekmeler bağlantıyı bırakır */
export const silLocal = (name: string) => new Promise<void>((ok, no) => { setTimeout(() => no(new Error('timeout')), 5000); const r = indexedDB.deleteDatabase(name); r.onsuccess = () => ok(); r.onerror = () => no(r.error); });

export const recKey = (doc: string, r: { id: string }) => `${doc}|${r.id}`;
export type { Rec };
