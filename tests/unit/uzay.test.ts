import { describe, expect, it } from 'vitest';
import { aiText, applyAi, parseAi } from '../../src/core/ai';
import { bimDelta, parseBim } from '../../src/core/bim';
import { packStroke } from '../../src/core/geom';
import { dikDuzlem, isabet, isinKes, modelKur, nesnesi, normal, otele, uzaya, V, yuzeyKimligi, yuzeyOzetleri, ZEMIN, type Duzlem } from '../../src/core/hacim';
import { emptyBase, type BaseModel, type El, type XY, type XYZ, type Yuzey } from '../../src/core/types';
import { araDurus, GOZ, Kamera } from '../../src/uc/kamera';

const yakin = (a: readonly number[], b: readonly number[], n = 4) => { expect(a).toHaveLength(b.length); a.forEach((v, i) => expect(v).toBeCloseTo(b[i], n)); };
const kam = (o: object = {}) => Object.assign(new Kamera(), { w: 1200, h: 800, ...o });
const oda = (): BaseModel => ({ ...emptyBase('Kat', 'test'), walls: [{ guid: 'g', a: [0, 0], b: [400, 0], t: 20 }, { guid: 'k', a: [0, 300], b: [400, 300], t: 20 }], rooms: [{ guid: 'r', name: 'Salon', outline: [[0, 10], [400, 10], [400, 290], [0, 290]] }] });
const model = (els: El[] = []) => modelKur(oda(), els, { h: 280, kes: 0 });
const el = (o: object) => ({ id: 'x', c: [1, 'a'], L: 'eskiz', z: 1, ...o }) as unknown as El;

describe('kamera', () => {
  it('ışın ve ekran birbirinin tersidir', () => { const k = kam({ t: [100, 50, 20] }); for (const p of [[0, 0, 0], [200, 90, 140], [-60, 300, 10]] as XYZ[]) { const s = k.ekran(p)!, { o, y } = k.isin(s), t = V.ic(V.cik(p, o), y); yakin(V.art(o, y, t), p); } });
  it('gözün arkası ekranda yoktur', () => { const k = kam(); expect(k.ekran(V.art(k.goz3, k.e, 50))).toBeNull(); });
  it('üstten karşı bakış 2B kameranın aynısıdır', () => { const k = kam(); k.koy(k.karsi(ZEMIN, 120, 80, 1.7)); yakin(k.ekran([120, 80, 0])!, [600, 400]); yakin(k.ekran([220, 80, 0])!, [770, 400]); yakin(k.ekran([120, 180, 0])!, [600, 230]); });
  it('duvara karşıdan bakınca sağa gidiş sağda, yukarı yukarıdadır; arkadan bakan yüzde de', () => { const m = model(); for (const f of ['b:g|a', 'b:g|b']) { const d = m.bul.get(f)!.d, k = kam(); k.koy(k.karsi(d, 200, 140, 2)); yakin(k.ekran(uzaya(d, [200, 140]))!, [600, 400], 3); yakin(k.ekran(uzaya(d, [300, 190]))!, [800, 300], 3); } });
  it('yama, düzlemdeki küçük parçayı ekranla aynı yere basar', () => { const k = kam({ t: [200, 150, 0], yaw: -1, pitch: 0.6, r: 900 }), d = model().bul.get('b:k|a')!.d, p: XY = [150, 90], y = k.yama(d, p)!, at = (q: XY): XY => [y[0] * q[0] + y[2] * q[1] + y[4], y[1] * q[0] + y[3] * q[1] + y[5]]; yakin(at(p), k.ekran(uzaya(d, p))!); const q: XY = [152, 91.5], s = k.ekran(uzaya(d, q))!; expect(Math.hypot(at(q)[0] - s[0], at(q)[1] - s[1])).toBeLessThan(0.05); });
  it('tutulan nokta dönerken, yaklaşırken ve kayarken parmağın altında kalır', () => { const k = kam({ t: [200, 150, 0], r: 1100 }), p: XYZ = [90, 40, 70], s = k.ekran(p)!; k.dondur(80, -30, p); yakin(k.ekran(p)!, s, 3); k.yaklas(1.6, p); yakin(k.ekran(p)!, s, 3); k.kaydir(35, -20, p); yakin(k.ekran(p)!, [s[0] + 35, s[1] - 20], 3); });
  it('göz hizasında baş dönse de yürüse de göz 160’tadır', () => { const k = kam({ t: [200, 150, 150], r: 200, pitch: 0.05 }); k.goz = true; k.yere(); expect(k.goz3[2]).toBeCloseTo(GOZ); const g = k.goz3; k.dondur(120, 40, null); yakin(k.goz3, g, 3); k.yaklas(1.5, null); expect(k.goz3[2]).toBeCloseTo(GOZ); expect(Math.hypot(k.goz3[0] - g[0], k.goz3[1] - g[1])).toBeGreaterThan(20); });
  it('sığdırınca kutunun bütün köşeleri ekranda kalır', () => { const k = kam(); k.koy(k.sigdir([0, 0, 1200, 800], 280, -1, 0.7, [60, 40, 90, 70])); for (const x of [0, 1200]) for (const y of [0, 800]) for (const z of [0, 280]) { const s = k.ekran([x, y, z])!; expect(s[0]).toBeGreaterThan(67); expect(s[0]).toBeLessThan(1163); expect(s[1]).toBeGreaterThan(57); expect(s[1]).toBeLessThan(713); } });
  it('geçiş kısa yoldan döner', () => { const a = { t: [0, 0, 0] as XYZ, yaw: 3, pitch: 0, r: 100 }, b = { ...a, yaw: -3 }; expect(Math.abs(araDurus(a, b, 0.5).yaw)).toBeGreaterThan(3); });
});

describe('kalemin değdiği yüz', () => {
  it('önde olan yüze değer, arkası dönük yüz ve boş yer sayılmaz', () => { const m = model(); expect(isabet(m, [200, -500, 100], [0, 1, 0])).toMatchObject({ yuz: { key: 'b:g|a' }, t: 490 }); expect(isabet(m, [200, 150, 100], [0, 1, 0])?.yuz.key).toBe('b:k|a'); expect(isabet(m, [200, 150, 100], [0, -1, 0])?.yuz.key).toBe('b:g|b'); expect(isabet(m, [2000, -500, 100], [0, 1, 0])).toBeNull(); });
  it('kesik duvarın kesitine ve kesilen dolabın üstüne tutunmaz', () => { const f = el({ id: 'dolap', k: 'furn', f: 'gardirop', at: [200, 250], r: 0, w: 100, d: 60 }), m = modelKur(oda(), [f], { h: 280, kes: 120 }); const k = isabet(m, [200, 0, 500], [0, 0, -1]); expect(k === null || !k.yuz.key.startsWith('b:g')).toBe(true); expect(m.kati.every((q) => q.z1 <= 120.5)).toBe(true); const u = isabet(m, [200, 250, 500], [0, 0, -1]); expect(u?.yuz.key ?? 'zemin').toBe('zemin'); });
  it('pencerenin içi duvar yüzüdür', () => { const b = oda(); b.openings = [{ guid: 'p', kind: 'window', wall: 'g', at: [200, 0], angle: 0, width: 120, depth: 20, sill: 90, height: 130 }]; const m = modelKur(b, [], { h: 280, kes: 0 }), h = isabet(m, [200, -400, 150], [0, 1, 0])!; expect(nesnesi(h.yuz.key)).toBe('b:g'); });
});

describe('dik düzlem', () => {
  it('zemindeki çizgide düşey düzlem kurar, yukarısı kottur, yüzü göze bakar', () => { const d = dikDuzlem(ZEMIN, [100, 50], [300, 50], [200, -900, 400]); yakin(normal(d), [0, -1, 0]); yakin(d.v, [0, 0, 1]); expect(uzaya(d, [0, 120])[2]).toBeCloseTo(120); const h = isinKes([200, -900, 400], V.bir([0, 950, -300]), d)!; expect(h.t).toBeGreaterThan(0); });
  it('duvardaki yatay çizgide yatay düzlem kurar', () => { const f = model().bul.get('b:g|b')!.d, d = dikDuzlem(f, [50, 90], [250, 90], [200, 600, 400]); yakin(normal(d), [0, 0, 1]); expect(d.o[2]).toBeCloseTo(90); });
  it('eğik çizgide düzlem de eğiktir ve çizgiyi içerir', () => { const f = model().bul.get('b:g|b')!.d, a: XY = [50, 0], b: XY = [250, 200], d = dikDuzlem(f, a, b, [200, 600, 900]); for (const q of [a, b]) expect(Math.abs(V.ic(normal(d), V.cik(uzaya(f, q), d.o)))).toBeLessThan(1e-6); expect(Math.abs(V.ic(d.u, d.v))).toBeLessThan(1e-9); expect(d.v[2]).toBeGreaterThan(0); });
});

describe('yüzey çizimi dışarı', () => {
  const m = model(), f = m.bul.get('b:k|a')!, D: Duzlem = f.d, Y: Yuzey = { id: yuzeyKimligi(f.key, 0), k: 'yuzey', c: [1, 'a'], ad: 'Duvar', ref: f.key, o: D.o, u: D.u, v: D.v, en: f.en };
  const els = [el({ id: 'ciz1aaaa', k: 'stroke', yz: Y.id, m: 'kalem', col: '#D7262B', w: 2, p: packStroke([{ x: 50, y: 90, p: 0.5 }, { x: 150, y: 90, p: 0.5 }, { x: 150, y: 160, p: 0.5 }]) }), el({ id: 'nis1aaaa', k: 'area', yz: Y.id, name: 'Niş', col: '#1F5FBF', h: -15, p: [[200, 80], [260, 80], [260, 160], [200, 160]] })], ozet = yuzeyOzetleri(m, [Y], els, () => 'Salon');
  const meta = { project: 'P', code: 'K', sheet: 'Zemin', proposal: 'A', revision: 'R01', at: '2026-12-29', status: 'taslak', istek: 'Bak', adet: 1 };
  it('AI metni yüzeyi BIM nesnesi, yüzü ve uzaydaki yeriyle anlatır', () => { const t = aiText(meta, oda(), [], ozet); expect(ozet).toHaveLength(1); expect(t).toContain(`Yüzey [${ozet[0].no}] Duvar · BIM nesnesi k · yüz a · Salon tarafı · yüzün baktığı yön planda -Y`); expect(t).toContain('uv_cm(3/3 nokta) [[50,90],[150,90],[150,160]]'); expect(t).toContain('NİŞ · yüzeyden 15 cm içeri oyulur'); expect(t).toContain('“surface”'); expect(aiText(meta, oda(), [])).not.toContain('surface'); });
  it('AI yanıtı yüzeye çizer; tanımadığı yüzeyi söyler, planın kutusuna takılmaz', () => {
    const [p] = parseAi(JSON.stringify({ format: 'mynd-eskiz-oneri', version: 1, proposals: [{ title: 't', ops: [{ op: 'area', surface: `[${ozet[0].no}]`, name: 'Raf', height: 30, points: [[10, 100], [90, 100], [90, 104]] }, { op: 'line', surface: 'y-yok99', points: [[0, 0], [5, 5]] }, { op: 'delete', id: 'ciz1' }, { op: 'area', points: [[0, 0], [50, 0], [50, 50]], height: 90 }] }] }));
    const r = applyAi(els, p, [900, 900, 950, 950], 300, [Y]) as any; expect(r.els.map((e: any) => [e.name, e.yz === Y.id, e.h])).toEqual([['Niş', true, -15], ['Raf', true, 30], ['', false, 90]]); expect(r.warnings).toEqual(['“y-yok99” yüzeyi bu öneride yok']);
  });
  it('BIM farkı yüzey çizimini duvar kimliği, yüz ve dünya noktalarıyla verir', () => {
    const d = bimDelta(oda(), [], meta, ozet) as any; expect(d.sketches).toHaveLength(1); expect(d.sketches[0]).toMatchObject({ guid: 'k', face: 'a', offset: 0, room: 'Salon', v: [0, 0, 1] }); const [s, n] = d.sketches[0].items; expect(s).toMatchObject({ kind: 'stroke', points: [[50, 90], [150, 90], [150, 160]] }); yakin(s.world[2], uzaya(D, [150, 160]), 1); expect(n).toMatchObject({ kind: 'niche', depth: 15 });
  });
  it('duvar kaydırılınca çizim onunla gider, silinince yerinde kalır', () => { const b = oda(); b.walls[1].a = [0, 340]; b.walls[1].b = [400, 340]; const o = yuzeyOzetleri(modelKur(b, [], { h: 280, kes: 0 }), [Y], els, () => '')[0]; expect(uzaya(o.d, [0, 0])[1]).toBeCloseTo(330); b.walls.pop(); expect(uzaya(yuzeyOzetleri(modelKur(b, [], { h: 280, kes: 0 }), [{ ...Y, d: 20 }], els, () => '')[0].d, [0, 0])[1]).toBeCloseTo(290 - 20); void otele; });
  it('BIM duvarı ters çevirince çizim kendi tarafında kalır, dosyada doğru yüz yazar', () => { const b = oda(); b.walls[1].a = [400, 300]; b.walls[1].b = [0, 300]; const o = yuzeyOzetleri(modelKur(b, [], { h: 280, kes: 0 }), [Y], els, () => '')[0]; expect(o.yuz).toBe('b'); yakin(normal(o.d), normal(D)); yakin(uzaya(o.d, [50, 90]), uzaya(D, [50, 90])); });
  it('yüzü silinen çizim artık olmayan duvarı göstermez', () => { const b = oda(); b.walls.pop(); const o = yuzeyOzetleri(modelKur(b, [], { h: 280, kes: 0 }), [Y], els, () => 'Salon'); expect(o[0].kopuk).toBe(1); expect(ozet[0].kopuk).toBeUndefined(); const t = aiText(meta, b, [], o); expect(t).toContain('çizildiği yüz artık yok'); expect(t).not.toContain('BIM nesnesi k'); expect((bimDelta(b, [], meta, o) as any).sketches[0]).toMatchObject({ guid: 'k', lost: true }); });
  it('görselde gösterilmeyen yüzey olduğunu metin söyler', () => { const cok = Array.from({ length: 10 }, (_, i) => ({ ...ozet[0], no: 'y-' + i })); expect(aiText(meta, oda(), [], cok)).toContain('Görselde ilk 8 yüzeyin'); expect(aiText(meta, oda(), [], ozet)).toContain('Görselde her yüzeyin'); });
  it('BIM boşluğunun parapeti ve yüksekliği birimle birlikte okunur', () => { const j = { format: 'mynd-bim-exchange', version: 1, units: 'm', levels: [{ name: 'Z', walls: [{ guid: 'g', a: [0, 0], b: [4, 0], thickness: 0.2 }], openings: [{ guid: 'p', kind: 'window', wall: 'g', at: [2, 0], width: 1.2, sill: 0.9, height: 1.3 }] }] }; expect(parseBim(j).levels[0].model.openings[0]).toMatchObject({ sill: 90, height: 130 }); });
});
