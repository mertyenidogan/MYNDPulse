import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { Repo } from '../../src/core/repo';
import { MemLocal, openLocal } from '../../src/core/local';
import { Sync } from '../../src/sync/engine';
import { ArtifactRemote, DriveRemote, MemRemote, MemStore } from '../../src/sync/remotes';

const dump = (r: Repo, d = 'ws') => JSON.stringify([...(r.get(d) ?? [])].sort((a, b) => (a[0] < b[0] ? -1 : 1)));
async function cihaz(s: MemStore, local = new MemLocal() as any) { const r = new Repo(local, null); await r.open(); const m = new MemRemote(s), y = new Sync(r, m); await y.start(); return { r, m, y }; }
const E = (id: string, v: unknown) => ({ id, k: 'folder', v }) as any;

describe('eşitleme', () => {
  it('iki cihaz çevrimdışı çalışıp birleşir; silme ve son yazan kazanır', async () => {
    const s = new MemStore(), a = await cihaz(s), b = await cihaz(s);
    a.r.commit('ws', [E('1', 'a'), E('2', 'a')]); await a.y.run(); await b.y.run(); expect(dump(b.r)).toBe(dump(a.r));
    a.m.bozuk = b.m.bozuk = true;
    a.r.commit('ws', [E('1', 'a2')]); a.r.commit('ws', [{ ...E('2', 'a'), x: 1 }]);
    b.r.commit('ws', [E('3', 'b')]); b.r.commit('ws', [E('1', 'b1')]); b.r.commit('ws', [E('1', 'b2')]); b.r.commit('ws', [E('1', 'b3')]);
    await a.y.run(); expect(a.y.state.hal).toBe('hata'); expect(a.y.state.bekleyen).toBe(2);
    a.m.bozuk = b.m.bozuk = false;
    for (let i = 0; i < 2; i++) { await a.y.run(); await b.y.run(); }
    await a.y.run(); expect(dump(a.r)).toBe(dump(b.r)); expect((a.r.get('ws')!.get('1') as any).v).toBe('b3'); expect(a.r.get('ws')!.get('2')!.x).toBe(1); expect(a.y.state).toMatchObject({ hal: 'esit', bekleyen: 0 });
    a.y.stop(); b.y.stop();
  });
  it('rastgele 3 cihaz, 300 işlem: hepsi aynı sonuca varır', async () => {
    const s = new MemStore(), d = [await cihaz(s), await cihaz(s), await cihaz(s)]; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 300; i++) { const c = d[Math.floor(rnd() * 3)]; await c.r.load('p-x'); if (rnd() < 0.75) c.r.commit('p-x', [{ ...E('e' + Math.floor(rnd() * 20), i), ...(rnd() < 0.2 ? { x: 1 } : {}) }]); else await c.y.run(); }
    for (let k = 0; k < 2; k++) for (const c of d) await c.y.run();
    for (const c of d) await c.r.load('p-x');
    expect(dump(d[0].r, 'p-x')).toBe(dump(d[1].r, 'p-x')); expect(dump(d[1].r, 'p-x')).toBe(dump(d[2].r, 'p-x')); d.forEach((c) => c.y.stop());
  });
  it('sonradan bağlanan boş cihaz her şeyi alır; dosya özeti doğrulanır', async () => {
    const s = new MemStore(), a = await cihaz(s); const h = await a.r.putBlob('{"v":1}', 'application/json'); a.r.commit('ws', [E('1', h)]); await a.y.run();
    const b = await cihaz(s); expect(dump(b.r)).toBe(dump(a.r)); expect(await b.r.getJson(h)).toEqual({ v: 1 });
    s.files.get('blob~' + h)!.data = new TextEncoder().encode('{"v":2}'); const c = await cihaz(s); expect(await c.r.getBlob(h)).toBeNull();
    a.y.stop(); b.y.stop(); c.y.stop();
  });
  it('uygulama kapanınca bekleyen değişiklik kaybolmaz (IndexedDB)', async () => {
    const s = new MemStore(), l = await openLocal('t1'); expect(l.kalici).toBe(true);
    const a = await cihaz(s, l); a.m.bozuk = true; a.r.commit('ws', [E('1', 'bekleyen')]); await a.r.flush(); a.y.stop(); a.r.close();
    const a2 = await cihaz(s, await openLocal('t1')); expect((a2.r.get('ws')!.get('1') as any).v).toBe('bekleyen');
    const b = await cihaz(s); expect((b.r.get('ws')!.get('1') as any).v).toBe('bekleyen'); a2.y.stop(); b.y.stop();
  });
  it('büyük belge bölütlere ayrılır, tek değişiklik hepsini yeniden göndermez', async () => {
    const s = new MemStore(), a = await cihaz(s); await a.r.load('p-b');
    a.r.commit('p-b', Array.from({ length: 200 }, (_, i) => E('k' + i, 'x'.repeat(2000)))); await a.y.run(); const n = s.files.size; expect(n).toBeGreaterThan(3);
    for (const f of s.files.values()) expect(f.data.length).toBeLessThan(120_000);
    const w = s.n; a.r.commit('p-b', [E('k1', 'yeni')]); await a.y.run(); expect(s.n - w).toBe(1);
    const b = await cihaz(s); expect((b.r.get('p-b')!.get('k1') as any).v).toBe('yeni'); expect(b.r.get('p-b')!.size).toBe(200); a.y.stop(); b.y.stop();
  });
  it('yarım yazılmış ya da yabancı dosya eşitlemeyi durdurmaz', async () => {
    const s = new MemStore(); s.files.set('docs~ws~z.json', { rev: 1, data: new TextEncoder().encode('{"f":"mynd-esk') }); s.files.set('docs~ws~y.json', { rev: 1, data: new TextEncoder().encode('{"a":1}') });
    const a = await cihaz(s); a.r.commit('ws', [E('1', 1)]); await a.y.run(); expect(a.y.state.hal).toBe('esit'); a.y.stop();
  });
  it('ikinci depoya geçince eldeki her şey taşınır', async () => {
    const s1 = new MemStore(), s2 = new MemStore(), a = await cihaz(s1), b = await cihaz(s1); b.r.commit('ws', [E('b', 1)]); await b.y.run(); await a.y.run(); a.y.stop();
    const y2 = new Sync(a.r, new MemRemote(s2, 'mem2')); await y2.start(); const c = new Repo(new MemLocal(), null); await c.open(); const yc = new Sync(c, new MemRemote(s2, 'mem2')); await yc.start();
    expect((c.get('ws')!.get('b') as any).v).toBe(1); y2.stop(); yc.stop(); b.y.stop();
  });
});

/** Drive REST'in kullandığımız kadarının sahtesi */
export function sahteDrive() {
  const files = new Map<string, any>(); let n = 0, t = Date.parse('2026-01-01');
  const f = async (u: string | URL | Request, i: RequestInit = {}) => {
    const url = new URL(String(u)), m = i.method ?? 'GET'; if ((i.headers as any)?.Authorization !== 'Bearer tok') return new Response('', { status: 401 });
    const pub = (x: any) => ({ id: x.id, name: x.name, modifiedTime: x.modifiedTime, createdTime: x.createdTime, md5Checksum: x.md5 }), now = () => new Date((t += 1000)).toISOString();
    if (m === 'GET' && url.pathname.endsWith('/files')) {
      const q = url.searchParams.get('q')!; let l = [...files.values()];
      if (q.includes('appProperties has')) l = l.filter((x) => x.folder); else { const ps = [...q.matchAll(/'([^']+)' in parents/g)].map((x) => x[1]); l = l.filter((x) => ps.includes(x.parent)); const a = /modifiedTime > '([^']+)'/.exec(q); if (a) l = l.filter((x) => x.modifiedTime > a[1]); const b = /name='([^']+)'/.exec(q); if (b) l = l.filter((x) => x.name === b[1]); }
      l.sort((x, y) => (x.modifiedTime < y.modifiedTime ? -1 : 1)); return Response.json({ files: l.map(pub) });
    }
    const tek = files.get(url.pathname.split('/').pop()!); if ((m === 'GET' || m === 'PATCH') && !tek) return new Response('', { status: 404 });
    if (m === 'GET') return url.searchParams.get('alt') === 'media' ? new Response(tek.data) : Response.json(pub(tek));
    const id = 'g' + ++n;
    if (m === 'POST' && !url.pathname.includes('upload')) { const j = JSON.parse(String(i.body)); const x = { id, name: j.name, folder: true, createdTime: now(), modifiedTime: now() }; files.set(id, x); return Response.json(pub(x)); }
    const buf = Buffer.from(await new Response(i.body).arrayBuffer());
    if (m === 'PATCH') { const x = files.get(url.pathname.split('/').pop()!); x.data = buf; x.md5 = 'm' + ++n; x.modifiedTime = now(); return Response.json(pub(x)); }
    const s = buf.toString('latin1'), b = /boundary=(.+)/.exec((i.headers as any)['Content-Type'])![1], p = s.split('--' + b), meta = JSON.parse(p[1].slice(p[1].indexOf('\r\n\r\n') + 4)), d = p[2].slice(p[2].indexOf('\r\n\r\n') + 4, -2);
    const x = { id, name: meta.name, parent: meta.parents[0], data: Buffer.from(d, 'latin1'), md5: 'm' + n, createdTime: now(), modifiedTime: now() }; files.set(id, x); return Response.json(pub(x));
  };
  return { files, f: f as typeof fetch };
}
describe('Google Drive bağdaştırıcısı', () => {
  it('klasörü bir kez açar, iki cihaz arasında kayıt ve dosya taşır', async () => {
    const g = sahteDrive(); const yap = async () => { const r = new Repo(new MemLocal(), null); await r.open(); const y = new Sync(r, new DriveRemote(async () => 'tok', 'hesap', g.f)); await y.start(); return { r, y }; };
    const a = await yap(), b = await yap(); const h = await a.r.putBlob(new Uint8Array([0x89, 0x50, 0, 255, 13, 10]).buffer, 'image/png');
    a.r.commit('ws', [E('1', 'Türkçe ışık')]); await a.y.run(); a.r.commit('ws', [E('1', 'son')]); await a.y.run(); await b.y.run();
    expect((b.r.get('ws')!.get('1') as any).v).toBe('son'); const bl = (await b.r.getBlob(h))!; expect([...new Uint8Array(bl.data)]).toEqual([0x89, 0x50, 0, 255, 13, 10]); expect(bl.type).toBe('image/png');
    expect([...g.files.values()].filter((x) => x.folder)).toHaveLength(1); expect([...g.files.values()].filter((x) => x.name.startsWith('docs~'))).toHaveLength(1); a.y.stop(); b.y.stop();
  });
  it('oturum bitince izin ister, veri bekler', async () => {
    const g = sahteDrive(); let tok = 'tok'; const r = new Repo(new MemLocal(), null); await r.open(); const y = new Sync(r, new DriveRemote(async () => tok, 'h', g.f)); await y.start();
    tok = 'eski'; r.commit('ws', [E('1', 1)]); await y.run(); expect(y.state).toMatchObject({ hal: 'izin', bekleyen: 1 }); tok = 'tok'; await y.run(); expect(y.state).toMatchObject({ hal: 'esit', bekleyen: 0 }); y.stop();
  });
  it('süresinden önce düşen jeton bir kez yenilenir, kimseye sorulmaz', async () => {
    const g = sahteDrive(), istek: (string | undefined)[] = []; let tok = 'tok'; const r = new Repo(new MemLocal(), null); await r.open(); const y = new Sync(r, new DriveRemote(async (eski) => { if (eski) { istek.push(eski); tok = 'tok'; } return tok; }, 'h', g.f)); await y.start(); expect(istek).toEqual([]);
    tok = 'düştü'; r.commit('ws', [E('1', 1)]); await y.run(); expect(y.state).toMatchObject({ hal: 'esit', bekleyen: 0 }); expect(new Set(istek)).toEqual(new Set(['düştü'])); y.stop();
  });
});

describe('girişsiz çizimleri hesaba katma', () => {
  it('kayıtları ve görselleri taşır, hesapta daha yeni olanı ezmez, eşitlenecek diye işaretler', async () => {
    const l = await openLocal('kat-eski'), e = new Repo(l, null); await e.open(); await e.load('p-1'); e.commit('ws', [E('ortak', 'eski'), E('yeni', 'a')]); e.commit('p-1', [E('c', 'çizgi')]); const h = await e.putBlob(new Uint8Array([1, 2, 3]).buffer, 'image/png'); await e.flush();
    const s = new MemStore(), a = await cihaz(s), b = await cihaz(s); for (let i = 0; i < 4; i++) a.r.commit('ws', [E('ortak', 'hesap' + i)]); a.r.commit('ws', [E('hesapta', 1)]); await a.y.run();
    await a.r.kat(l); await a.r.flush(); await a.y.run(); await b.y.run(); await b.r.load('p-1');
    expect((b.r.get('ws')!.get('ortak') as any).v).toBe('hesap3'); expect((b.r.get('ws')!.get('yeni') as any).v).toBe('a'); expect(b.r.get('ws')!.has('hesapta')).toBe(true); expect((b.r.get('p-1')!.get('c') as any).v).toBe('çizgi'); expect([...new Uint8Array((await b.r.getBlob(h))!.data)]).toEqual([1, 2, 3]);
    // Bir daha katmak bir şey değiştirmez
    const once = dump(a.r); await a.r.kat(l); expect(dump(a.r)).toBe(once); a.y.stop(); b.y.stop(); l.close();
  });
});

/** Yayın veritabanının kullandığımız kadarının sahtesi */
export function sahteDb() {
  const docs = new Map<string, any>(), subs = new Set<() => void>(); let max = 0;
  const snap = (id: string, d: any) => ({ id: id.split('/').pop(), exists: d !== undefined, data: () => (d === undefined ? undefined : Object.freeze(structuredClone(d))) });
  return {
    docs, get max() { return max; },
    doc: (p: string) => ({ get: async () => snap(p, docs.get(p)), set: async (d: any) => { const n = new TextEncoder().encode(JSON.stringify(d)).length; max = Math.max(max, n); if (n > 262144) throw { code: 'invalid_argument', message: 'büyük' }; docs.set(p, structuredClone(d)); subs.forEach((f) => f()); }, delete: async () => { docs.delete(p); subs.forEach((f) => f()); } }),
    collection: (c: string) => ({ onSnapshot: (cb: any) => { let prev = new Map<string, string>(); const f = () => { const cur = new Map([...docs].filter(([k]) => k.startsWith(c + '/') && k.split('/').length === 2)); const ch: any[] = []; for (const [k, v] of cur) { const s = JSON.stringify(v); if (prev.get(k) !== s) ch.push({ type: 'modified', doc: snap(k, v) }); } for (const k of prev.keys()) if (!cur.has(k)) ch.push({ type: 'removed', doc: snap(k, undefined) }); prev = new Map([...cur].map(([k, v]) => [k, JSON.stringify(v)])); cb({ docs: [], docChanges: () => ch, metadata: { fromCache: false } }); }; subs.add(f); queueMicrotask(f); return () => subs.delete(f); } }),
  };
}
describe('yayın veritabanı bağdaştırıcısı', () => {
  it('kayıt anında karşıya geçer; büyük dosya parçalanır, eski parçalar silinir', async () => {
    const db = sahteDb(); const yap = async () => { const r = new Repo(new MemLocal(), null); await r.open(); const y = new Sync(r, new ArtifactRemote(db, null)); await y.start(); return { r, y }; };
    const a = await yap(), b = await yap(); const buyuk = JSON.stringify({ t: 'ışığı'.repeat(60000) }), h = await a.r.putBlob(buyuk, 'application/json'); const png = new Uint8Array(200_000).map((_, i) => (i === 0 ? 0x89 : i % 251)), hp = await a.r.putBlob(png.buffer, 'image/png');
    a.r.commit('ws', [E('1', h)]); await a.y.run(); await new Promise((r) => setTimeout(r, 300)); await b.y.run();
    expect((b.r.get('ws')!.get('1') as any).v).toBe(h); expect(new TextDecoder().decode((await b.r.getBlob(h))!.data)).toBe(buyuk); expect(new Uint8Array((await b.r.getBlob(hp))!.data)).toEqual(png); expect(db.max).toBeLessThan(262144); a.y.stop(); b.y.stop();
  });
});
