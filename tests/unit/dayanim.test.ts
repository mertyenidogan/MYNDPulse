/** Fable 5.2 denetiminde bulunan kayıp ve takılma durumları: bir daha geri gelmesin */
import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { App } from '../../src/app';
import { Repo } from '../../src/core/repo';
import { MemLocal } from '../../src/core/local';
import { parseDxf } from '../../src/core/dxf';
import { parseLegacy } from '../../src/core/legacy';
import { Sync } from '../../src/sync/engine';
import { DriveRemote, MemRemote, MemStore } from '../../src/sync/remotes';
import { sahteDrive } from './sync.test';

const E = (id: string, v: unknown) => ({ id, k: 'folder', v }) as any;
const uzakta = (s: MemStore, id: string) => [...s.files.values()].some((f) => new TextDecoder().decode(f.data).includes(`"id":"${id}"`));
const bekle = (ms: number) => new Promise((r) => setTimeout(r, ms));
const ornek = () => JSON.parse(readFileSync('ornekler/ornek-konut.mynd-bim.json', 'utf8'));
let n = 0; const uyg = async () => { const a = new App(); await a.open('day' + ++n + Math.random()); return a; };

describe('sekmeler ve cihaz kaydı', () => {
  it('depo bir sekmede bağlanınca öteki sekmenin işi de gönderilir', async () => {
    const L = new MemLocal(), s = new MemStore(), B = new Repo(L, 'day-d1'); await B.open(); const A = new Repo(L, 'day-d1'); await A.open();
    const ya = new Sync(A, new MemRemote(s)); await ya.start(); await bekle(30); ya.stop(); A.close();
    B.commit('ws', [E('b-isi', 1)]); await B.flush(); B.close();
    const C = new Repo(L, null); await C.open(); const yc = new Sync(C, new MemRemote(s)); await yc.start(); expect(uzakta(s, 'b-isi')).toBe(true); yc.stop();
  });
  it('cihaza yazılamayan kayıt sonraki yazmada son hâliyle yazılır', async () => {
    const L = new MemLocal(), w = L.write.bind(L); let bozuk = false; L.write = async (o) => { if (bozuk) { const e = new Error('q'); e.name = 'QuotaExceededError'; throw e; } return w(o); };
    const r = new Repo(L, null); await r.open(); const m: string[] = []; r.onError = (x) => m.push(x);
    bozuk = true; r.commit('ws', [E('a', 1)]); r.commit('ws', [E('a', 2), E('b', 1)]); await r.flush(); bozuk = false; r.commit('ws', [E('c', 1)]); await r.flush(); expect(m.length).toBeGreaterThan(0);
    const r2 = new Repo(L, null); await r2.open(); expect([...r2.get('ws')!.keys()].sort()).toEqual(['a', 'b', 'c']); expect((r2.get('ws')!.get('a') as any).v).toBe(2); r.close();
  });
  it('belge yüklenirken öteki sekmeden gelen kayıt kaybolmaz', async () => {
    const L = new MemLocal(), p0 = L.prefix.bind(L), A = new Repo(L, 'day-r1'); await A.open(); await A.load('p-x'); const B = new Repo(L, 'day-r1'); await B.open();
    (L as any).prefix = async (s: any, p: string) => { const r = await p0(s, p); if (p === 'p-x|') await bekle(40); return r; };
    const y = B.load('p-x'); await bekle(5); A.commit('p-x', [E('a-cizdi', 1)]); await A.flush(); const m = await y; await bekle(30); expect(m.has('a-cizdi')).toBe(true); A.close(); B.close();
  });
  it('büyük sayaçlı kayıttan sonra yapılan iş yenilemede durur', async () => {
    const L = new MemLocal(), r = new Repo(L, null); await r.open(); await r.applyRemote('yedek', 'ws', [{ id: 'z', k: 'folder', c: [999_999_999_999, 'z'] }]); const o = r.commit('ws', [E('is', 1)]); await r.flush();
    const r2 = new Repo(L, null); await r2.open(); expect(r2.get('ws')!.has('is')).toBe(true); const b = new Repo(new MemLocal(), null); await b.open(); expect(await b.applyRemote('mem', 'ws', o)).toBe(1);
  });
});

describe('uzak depo', () => {
  it('okunamayan tek dosya gönderimi durdurmaz, düzelince okunur', async () => {
    const s = new MemStore(), src = new Repo(new MemLocal(), null); await src.open(); const ys = new Sync(src, new MemRemote(s)); await ys.start(); src.commit('ws', [E('karsi', 1)]); await ys.run(); ys.stop();
    let kilit = true; class R extends MemRemote { ilk = true; async read(f: any) { if (kilit) throw new Error('NotReadableError'); return super.read(f); } async changes() { const l = await super.changes(); if (!this.ilk) return []; this.ilk = false; return l; } }
    const r = new Repo(new MemLocal(), null); await r.open(); const y = new Sync(r, new R(s)); await y.start(); r.commit('ws', [E('benim', 1)]); await y.run(); expect(y.state.hal).toBe('hata'); expect(uzakta(s, 'benim')).toBe(true);
    kilit = false; await y.run(); expect(r.get('ws')!.has('karsi')).toBe(true); expect(y.state).toMatchObject({ hal: 'esit', hata: undefined }); y.stop();
  });
  const surucu = (g: ReturnType<typeof sahteDrive>) => async () => { const r = new Repo(new MemLocal(), null); await r.open(); return { r, y: new Sync(r, new DriveRemote(async () => 'tok', 'h', g.f)) }; };
  it('Drive: iki cihaz aynı anda ilk kez bağlansa da birbirini görür', async () => {
    const g = sahteDrive(), yap = surucu(g), a = await yap(), b = await yap(); await Promise.all([a.y.start(), b.y.start()]); expect([...g.files.values()].filter((x) => x.folder)).toHaveLength(2);
    a.r.commit('ws', [E('a1', 1)]); b.r.commit('ws', [E('b1', 1)]); for (let i = 0; i < 3; i++) { await a.y.run(); await b.y.run(); }
    expect(a.r.get('ws')!.has('b1')).toBe(true); expect(b.r.get('ws')!.has('a1')).toBe(true); a.y.stop(); b.y.stop();
  });
  it('Drive: silinen dosya yeniden açılır; silinen klasörde her şey yeniden gönderilir', async () => {
    const g = sahteDrive(), { r, y } = await surucu(g)(); await y.start(); r.commit('ws', [E('1', 1)]); await y.run();
    for (const [k, x] of g.files) if (x.name?.startsWith('docs~')) g.files.delete(k); r.commit('ws', [E('2', 1)]); await y.run(); expect(y.state.hal).toBe('esit');
    const icerik = () => [...g.files.values()].filter((x) => x.name?.startsWith('docs~')).map((x) => x.data.toString()).join(); expect(icerik()).toContain('"id":"1"'); expect(icerik()).toContain('"id":"2"');
    vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(Date.now() + 120_000); g.files.clear(); await y.run(); vi.useRealTimers(); expect(y.state.hal).toBe('esit'); expect(icerik()).toContain('"id":"1"'); y.stop();
  });
});

describe('uygulama', () => {
  it('altlık sırası cihaz saatine değil değişiklik sırasına bakar', async () => {
    vi.useFakeTimers({ toFake: ['Date'] }); const a = await uyg(); vi.setSystemTime(new Date('2027-01-05')); await a.importBim(ornek()); const s = a.sheet!; vi.setSystemTime(new Date('2026-12-29'));
    const j = ornek(); j.levels[0].walls[0].thickness += 5; j.source.revision = 'YENI'; await a.importBim(j); expect(a.bases(s.id)).toHaveLength(2); expect(a.baseRec!.label).toMatch(/YENI/); vi.useRealTimers();
  });
  it('tefriş katmanı gizliyken BIM farkı mobilyayı silmez', async () => {
    const a = await uyg(); await a.importBim(ornek()); await a.go(a.project!.id, a.sheet!.id); a.setLayer({ ...a.layer('tefris'), vis: 0 }); expect(JSON.parse(a.exportDelta()).furniture).toHaveLength(0);
  });
  it('yedek, bu cihazda açılmamış altlık ve revizyonu da taşır; iki kez alınınca değişmez', async () => {
    const s = new MemStore(), yeni = async () => { const a = await uyg(), y = new Sync(a.repo, new MemRemote(s)); await y.start(); return { a, y }; }, A = await yeni();
    await A.a.importBim(ornek()); await A.a.go(A.a.project!.id, A.a.sheet!.id); A.a.add({ k: 'note', L: 'notlar', z: 1, at: [1, 1], t: 'çğıöşü', col: '#000', s: 15 } as any); await A.a.addRev('R1'); await A.y.run();
    const B = await yeni(); await B.y.run(); const y = JSON.parse(await B.a.exportBackup()), ger = y.recs.map((r: any) => r[1]).filter((r: any) => (r.k === 'base' || r.k === 'rev') && !r.x).map((r: any) => r.hash);
    expect(ger).toHaveLength(2); expect(y.eksik).toBe(0); for (const h of ger) expect(y.blobs.some((b: any) => b[0] === h)).toBe(true);
    const c = await uyg(); y.recs.push(['ws', { id: 'bozuk', k: 'folder', c: [8e15, 'z'] }]); await c.importBackup(y); await c.importBackup(y); await c.go(c.allProjects()[0].id); expect(c.els).toHaveLength(A.a.els.length); expect(c.repo.get('ws')!.has('bozuk')).toBe(false); A.y.stop(); B.y.stop();
  });
  it('çevrimdışı açılan iki öneri ayrı harfle görünür', async () => {
    const s = new MemStore(), yeni = async () => { const a = await uyg(), y = new Sync(a.repo, new MemRemote(s)); await y.start(); return { a, y }; }, A = await yeni(), sh = A.a.addSheet(A.a.addProject('P', 'K', null), 'Zemin'); await A.a.addProp(sh); await A.y.run();
    const B = await yeni(); await A.a.addProp(sh, { ac: false }); await B.a.addProp(sh, { ac: false }); for (let i = 0; i < 2; i++) { await A.y.run(); await B.y.run(); }
    expect(A.a.props(sh).map((x) => x.name)).toEqual(['A', 'B', 'B2']); expect(B.a.props(sh).map((x) => x.id + x.name)).toEqual(A.a.props(sh).map((x) => x.id + x.name)); A.y.stop(); B.y.stop();
  });
});

describe('dosya okuyucular', () => {
  const ent = (...o: (string | number)[]) => ['0', 'SECTION', '2', 'ENTITIES', ...o, '0', 'ENDSEC', '0', 'EOF'].join('\r\n'), cizgi = [0, 'LINE', 8, 0, 10, 0, 20, 0, 11, 100, 21, 0];
  it('sonda boş satır olabilir; birim yazmıyorsa söylenir', () => { for (const s of ['', '\r\n', '\r\n\r\n', '\r\n\x1a']) expect(parseDxf(ent(...cizgi) + s, 'a.dxf')).toMatchObject({ birimsiz: true }); });
  it('MTEXT açısı: radyan, derece ve yön vektörü', () => {
    const r = (...o: (string | number)[]) => parseDxf(ent(0, 'MTEXT', 8, 0, 10, 5, 20, 5, 40, 20, 1, 'SALON', ...o), 'a.dxf').model.texts[0].r; expect(r(50, Math.PI / 2)).toBeCloseTo(90, 0); expect(r(50, 90)).toBeCloseTo(90, 0); expect(r(11, 0, 21, 1)).toBeCloseTo(90, 0);
  });
  it('SPLINE eğrisi kontrol noktalarından değil eğriden geçer', () => {
    const p = parseDxf(ent(0, 'SPLINE', 8, 0, 71, 2, 40, 0, 40, 0, 40, 0, 40, 1, 40, 1, 40, 1, 10, 0, 20, 0, 10, 50, 20, 100, 10, 100, 20, 0), 'a.dxf').model.lines[0].p; expect(p.slice(0, 2)).toEqual([0, 0]); expect(p.slice(-2)).toEqual([100, 0]); expect(Math.max(...p.filter((_, i) => i % 2))).toBeCloseTo(50, 0);
  });
  it('kendini çağıran blok bitmez hâle gelmez', () => {
    const o: (string | number)[] = [0, 'SECTION', 2, 'BLOCKS', 0, 'BLOCK', 2, 'A', 10, 0, 20, 0, ...cizgi]; for (let i = 0; i < 10; i++) o.push(0, 'INSERT', 2, 'A', 10, i, 20, 0); o.push(0, 'ENDBLK', 0, 'ENDSEC'); expect(parseDxf(o.join('\n') + '\n' + ent(0, 'INSERT', 2, 'A', 10, 0, 20, 0), 'a.dxf').model.lines).toHaveLength(1);
  });
  it('ölçeği eksik eski eskiz atlanır ve sayılır', () => { const l = parseLegacy({ format: 'mynd-kat-plani-eskiz', views: { a: { w: 100, h: 100, plan: { x0: 0, y1: 0 }, marks: [{ type: 'pen', points: [{ x: 0.1, y: 0.1 }, { x: 0.2, y: 0.2 }] }] } } }); expect(l.sheets[0]).toMatchObject({ bad: 1, els: [] }); });
});
