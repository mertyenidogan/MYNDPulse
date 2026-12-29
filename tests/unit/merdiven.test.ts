import { describe, expect, it } from 'vitest';
import { cevir, iz, merdivenYeni } from '../../src/core/aile';
import { aiText, applyAi, parseAi } from '../../src/core/ai';
import { bimDelta } from '../../src/core/bim';
import { primPath, writeDxf } from '../../src/core/dxf';
import { boxOf, inPoly, rot } from '../../src/core/geom';
import { bicimle, donusu, merdivenBilgi, merdivenCek, merdivenDegis, MERDIVENLER, merdivenPlan, yeniMerdiven } from '../../src/core/merdiven';
import { sembol } from '../../src/core/tefris';
import type { Furn, Merdiven, XY } from '../../src/core/types';

const F = (f: string, m: Partial<Merdiven> = {}, o: Partial<Furn> = {}): Furn => { const mer = { ...yeniMerdiven(f, 300), ...m }, p = merdivenPlan(f, mer); return { id: 'a', c: [1, 'x'], k: 'furn', L: 'tefris', z: 1, f, at: [0, 0], r: 0, w: p.w, d: p.d, mer, ...o } as Furn; };
/** İlk basamağın dış köşesi, planda */
const bas = (e: Furn): XY => { const q = merdivenPlan(e.f, e.mer!).bas, v = rot([e.mx ? -q[0] : q[0], q[1]], e.r); return [e.at[0] + v[0], e.at[1] + v[1]]; };
const meta = { project: 'P', code: '', sheet: 'Zemin', proposal: 'A', revision: '', at: '2026-01-01' };

describe('merdiven', () => {
  it('300 cm için 18 rıht, 16,7 / 28 ve 2R+B rahat aralıkta', () => { for (const { f } of MERDIVENLER) { const b = merdivenBilgi(f, yeniMerdiven(f, 300)); expect(b.n, f).toBe(18); expect(b.r).toBeCloseTo(16.67, 1); expect(b.uyari, f).toEqual([]); } expect(merdivenBilgi('merdiven', yeniMerdiven('merdiven', 290)).n).toBe(17); });
  it('boylar: n rıhtlı kolda n-1 basamak, sahanlık bir basamak', () => {
    const p = (f: string, m: Partial<Merdiven> = {}) => { const q = merdivenPlan(f, { h: 300, n: 18, b: 28, g: 110, ...m }); return [q.w, q.d]; };
    expect(p('merdiven')).toEqual([110, 17 * 28]); expect(p('merdiven', { sh: 120, k: 10 })).toEqual([110, 9 * 28 + 120 + 7 * 28]);
    expect(p('merdiven-l', { k: 8 })).toEqual([110 + 9 * 28, 7 * 28 + 110]); expect(p('merdiven-u', { bo: 20, sh: 130 })).toEqual([240, 8 * 28 + 130]); expect(p('merdiven-uc', { k: 7, k2: 4 })).toEqual([220 + 3 * 28, 6 * 28 + 110]);
    expect(p('merdiven-doner', { g: 90, ic: 10, a: 360 })).toEqual([200, 200]);
  });
  it('dönel köşe yerden kazandırır, toplam rıht değişmez', () => {
    for (const f of ['merdiven-l', 'merdiven-u', 'merdiven-uc']) { const m = yeniMerdiven(f, 300), a = merdivenPlan(f, m), b = merdivenPlan(f, { ...m, don: 1 }); expect(b.w * b.d, f).toBeLessThan(a.w * a.d); const k = merdivenBilgi(f, { ...m, don: 1 }); expect(k.kol.reduce((x, y) => x + y) + { 'merdiven-l': 2, 'merdiven-u': 5, 'merdiven-uc': 4 }[f]!).toBe(18); }
  });
  it('basamak çizgileri kolun içinde ve eşit aralıklı', () => {
    const p = merdivenPlan('merdiven', { h: 300, n: 18, b: 28, g: 100, kes: 0 }), y = p.i.filter((q) => q[0] === 'l').map((q) => q[2] as number).sort((a, b) => a - b); expect(y).toHaveLength(16); y.forEach((v, i) => i && expect(v - y[i - 1]).toBeCloseTo(28));
    for (const { f } of MERDIVENLER) for (const x of [{}, { don: 1 as const }, { n: 9 }, { n: 31, b: 24 }, { bo: 0 }, { a: 90, ic: 150 }, { a: 500 }]) { const q = merdivenPlan(f, { ...yeniMerdiven(f, 300), ...x }), s = sembol({ f, w: q.w, d: q.d, mer: { ...yeniMerdiven(f, 300), ...x } }); for (const r of [...s.o, ...s.i!]) for (const [a, b] of primPath(r).pts) { expect(Number.isFinite(a + b)).toBe(true); expect(Math.abs(a), f + JSON.stringify(x)).toBeLessThan(q.w / 2 + 9); expect(Math.abs(b), f + JSON.stringify(x)).toBeLessThan(q.d / 2 + 9); } }
  });
  it('sınır dışı ve eksik ölçü bozmaz', () => { for (const { f } of MERDIVENLER) for (const m of [{ h: 0, n: 0, b: 0, g: 0 }, { h: 300, n: 3, b: 28, g: 100, k: 40, k2: 99, don: 1 as const }]) { const p = merdivenPlan(f, m); expect(p.w > 0 && p.d > 0, f).toBe(true); expect(merdivenBilgi(f, m).kol.every((k) => k >= 1), f).toBe(true); } });
  it('biçim ve ölçü değişince ilk basamağın köşesi yerinde kalır (dönük ve aynalı da)', () => {
    for (const r of [0, 90, 215]) for (const mx of [undefined, 1 as const]) { let e = F('merdiven', {}, { at: [500, 300], r, mx }); const b = bas(e); for (const { f } of MERDIVENLER.slice(1, 4)) { e = merdivenDegis(e, f, bicimle(f, e.mer!)); const q = bas(e); expect(q[0]).toBeCloseTo(b[0], 0); expect(q[1]).toBeCloseTo(b[1], 0); } e = merdivenDegis(e, e.f, { ...e.mer!, g: 150, n: 20 }); expect(bas(e)[0]).toBeCloseTo(b[0], 0); }
  });
  it('uyarılar: dik rıht, dar basış, uzun kol', () => { const u = (m: Partial<Merdiven>) => merdivenBilgi('merdiven', { h: 300, n: 18, b: 28, g: 100, ...m }).uyari.join(' '); expect(u({ n: 15 })).toMatch(/Rıht 20/); expect(u({ b: 25 })).toMatch(/27’den dar/); expect(u({ h: 400, n: 23 })).toMatch(/sahanlık/); expect(u({ h: 400, n: 23, sh: 120 })).toBe(''); });
  it('döner merdivende istenen basış toplam dönüşü verir', () => { const m = yeniMerdiven('merdiven-doner', 300), a = donusu(m, 26); expect(merdivenBilgi('merdiven-doner', { ...m, a }).b).toBeCloseTo(26, 0); });
  it('tutamaç: en kolu, boy basışı; L’de kolların payını değiştirir', () => {
    const d = yeniMerdiven('merdiven', 300); expect(merdivenCek('merdiven', d, 150, 476).g).toBe(150); expect(merdivenCek('merdiven', d, 120, 510).b).toBe(30);
    const l = yeniMerdiven('merdiven-l', 300), c = merdivenCek('merdiven-l', l, 334 + 56, 334); expect(merdivenBilgi('merdiven-l', c).kol).toEqual([7, 11]);
  });
  it('L ve U’nun iç boşluğu nesne sayılmaz', () => { const e = F('merdiven-l'), q = boxOf(iz(e).flat()); expect(q[2] - q[0]).toBeCloseTo(e.w); expect(iz(e).some((k) => inPoly([e.w / 2 - 20, -e.d / 2 + 20], k))).toBe(false); expect(iz(e).some((k) => inPoly([-e.w / 2 + 20, 0], k))).toBe(true); });
  it('tefrişten merdivene ve merdivenden tefrişe çevirme', () => { const y = cevir({ ...F('merdiven'), f: 'kolon', mer: undefined, w: 30, d: 60 }, { f: 'merdiven-u', w: 1, d: 1, et: '' }, [], null, 290).yeni; expect(y.mer!.n).toBe(17); expect(y.w).toBe(merdivenPlan('merdiven-u', y.mer!).w); const k = cevir(y, { f: 'asansor', w: 160, d: 175, et: '' }, [], null).yeni; expect(k.mer).toBeUndefined(); expect(k.w).toBe(160); expect(merdivenYeni({ f: 'x', w: 0, d: 0 }, 'merdiven', 280).mer.n).toBe(16); });
  it('BIM farkında merdiven ayrı listelenir, tefrişe karışmaz', () => {
    const e = F('merdiven-u', {}, { at: [1000, 500], r: 90 }), d = bimDelta(null, [e], meta) as any; expect(d.furniture).toEqual([]); expect(d.stairs).toHaveLength(1); const s = d.stairs[0]; expect(s).toMatchObject({ op: 'add', shape: 'U', height: 300, risers: 18, tread: 28, width: 110, flights: [9, 9], gap: 10, landing: 110, angle: 90 }); const b = boxOf(s.outline); expect(b[2] - b[0]).toBeCloseTo(e.d, 0); expect((b[0] + b[2]) / 2).toBeCloseTo(1000, 0); expect(s.up.length).toBe(4); expect(s.lines).toHaveLength(16);
    const y = (bimDelta(null, [F('merdiven-doner', { a: 300 }, { r: 45 })], meta) as any).stairs[0]; expect(y).toMatchObject({ shape: 'spiral', angle: 45, turn: 300, inner: 15 });
  });
  it('DXF’te basamaklar ve ölçü yazısı', () => { const t = writeDxf([F('merdiven')]); expect(t).toContain('18 x 16,7 / 28'); expect((t.match(/\nLINE\r?\n/g) ?? []).length).toBeGreaterThan(16); });
  it('AI merdiven ekler, ölçüsünü ve biçimini değiştirir', () => {
    const e = F('merdiven', {}, { id: 'abcdef' }); expect(aiText({ ...meta, title: '', status: 'taslak', adet: 2, istek: 'x' } as any, null, [e])).toContain('"risers":18');
    const [p] = parseAi('```json\n' + JSON.stringify({ format: 'mynd-eskiz-oneri', version: 1, proposals: [{ title: 't', ops: [{ op: 'add', item: 'merdiven-u', at: [500, 500], stair: { height: 320, width: 120 } }, { op: 'move', id: 'abcdef', item: 'merdiven-l', stair: { first: 6, winders: true } }] }] }) + '\n```'), r = applyAi([e], p, null).els as any[];
    const u = r.find((x) => x.f === 'merdiven-u'), l = r.find((x) => x.f === 'merdiven-l'); expect(u.mer).toMatchObject({ h: 320, n: 19, g: 120 }); expect(u.w).toBe(250); expect(l.mer).toMatchObject({ k: 6, don: 1, n: 18 }); expect(l.w).toBe(merdivenPlan('merdiven-l', l.mer).w);
  });
});
