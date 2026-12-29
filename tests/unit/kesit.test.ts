import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseBim } from '../../src/core/bim';
import { area, boxOf } from '../../src/core/geom';
import { gorunusTam } from '../../src/core/gorunus';
import { isabet, modelKur, normal, uzaya, type Model } from '../../src/core/hacim';
import { anaYon, bosYer, cepheler, cevrik, kesitId, kesitRef, hazirKesitler, kesitDuzlemi, kesitHarfi, kesitleri, kesitliModel, kesModel, kirp, type Kesit } from '../../src/core/kesit';
import { emptyBase, type BaseModel, type El, type XY, type XYZ } from '../../src/core/types';

const K = (id: string, o: XYZ, n: XYZ): Kesit => ({ id, ad: id, o, n });
/** 600 × 400 oda, 20 cm duvar, 280 yükseklik, ortada 100 × 100 × 100 kütle */
const oda = (): BaseModel => ({ ...emptyBase('Kat', 'test'), walls: ([[[0, 0], [600, 0]], [[600, 0], [600, 400]], [[600, 400], [0, 400]], [[0, 400], [0, 0]]] as [XY, XY][]).map(([a, b], i) => ({ guid: 'w' + i, a, b, t: 20 })), rooms: [{ guid: 'r', name: 'Salon', outline: [[10, 10], [590, 10], [590, 390], [10, 390]] }] });
const kutle = { id: 'k', c: [1, 'a'], k: 'area', L: 'eskiz', z: 1, col: '#ffffff', name: '', p: [[250, 150], [350, 150], [350, 250], [250, 250]], h: 100 } as unknown as El;
const model = (b = oda()) => modelKur(b, [kutle], { h: 280, kes: 0 });
const alan = (m: Model, k: string) => m.yuz.filter((y) => y.key === k && !y.gizli).reduce((s, y) => s + y.parca.reduce((t, p) => t + area(p), 0), 0);
const ornek = () => parseBim(JSON.parse(readFileSync('ornekler/ornek-konut.mynd-bim.json', 'utf8'))).levels[0].model;

describe('kesit düzlemi', () => {
  it('kaydırınca başlangıç yana kaymaz: üstündeki çizim kesitle birlikte gider', () => { const a = kesitDuzlemi(K('a', [100, 40, 0], [1, 0, 0])), b = kesitDuzlemi(K('a', [260, -90, 0], [1, 0, 0])); expect(a.u).toEqual(b.u); expect(b.o[0] - a.o[0]).toBeCloseTo(160); expect(b.o[1]).toBeCloseTo(a.o[1]); expect(normal(a)[0]).toBeCloseTo(1); });
  it('yeni kesit duvarın içinden boydan boya geçmez', () => { const m = model(); expect(bosYer(m, [0, 1, 0], 200)).toBe(200); const c = bosYer(m, [0, 1, 0], 5); expect(Math.abs(c)).toBeGreaterThan(10); expect(Math.abs(c)).toBeLessThan(30); });
  it('çevrilen kesitin kâğıdı ayrıdır', () => { const k = K('A', [0, 200, 0], [0, -1, 0]); expect(kesitRef(k)).toBe('k:A~'); expect(kesitRef(cevrik(k))).toBe('k:A'); expect(kesitId('k:A~')).toBe('A'); expect(kesitId('zemin')).toBeNull(); expect(cevrik(k).n).toEqual([0, 1, 0]); });
  it('kırpma kalan ve giden parçaya böler', () => { const p: XY[] = [[0, 0], [100, 0], [100, 50], [0, 50]]; expect(area(kirp(p, [1, 0, -30]))).toBeCloseTo(1500); expect(area(kirp(p, [1, 0, -30], true))).toBeCloseTo(3500); expect(kirp(p, [1, 0, -200])).toBe(p); expect(kirp(p, [1, 0, 10])).toEqual([]); });
});
describe('modeli kesmek', () => {
  it('göze bakan yan kalkar, kesilen duvar dolu yüz olur ve kalem ona tutunur', () => {
    const m = kesModel(model(), [K('A', [0, 200, 0], [0, -1, 0])], false); expect(m.yuz.some((y) => y.key.startsWith('b:w0'))).toBe(false); expect(alan(m, 'k:A~')).toBeCloseTo(2 * 20 * 280 + 100 * 100);
    const h = isabet(m, [0, -500, 100], [0, 1, 0])!; expect(h.yuz.key).toBe('k:A~'); expect(h.t).toBeCloseTo(700); expect(isabet(m, [100, -500, 100], [0, 1, 0])!.yuz.key.startsWith('b:w2')).toBe(true); expect(alan(m, 'zemin')).toBeLessThan(alan(model(), 'zemin') * 0.55);
  });
  it('iki kesit: ayrı ayrı ya da yalnız kesiştikleri dilim', () => {
    const l = [K('A', [0, 200, 0], [0, -1, 0]), K('B', [300, 0, 0], [1, 0, 0])], iki = kesModel(model(), l, false), dilim = kesModel(model(), l, true), tam = alan(model(), 'b:w0|a');
    expect(alan(iki, 'b:w0|a')).toBe(0); expect(alan(iki, 'b:w1|a')).toBe(0); expect(alan(dilim, 'b:w0|a')).toBeCloseTo(tam / 2); expect(alan(dilim, 'b:w1|a') / alan(model(), 'b:w1|a')).toBeCloseTo(0.5); /* dilimin iki yüzünde de yalnız açılan yarı dolu */ expect(alan(dilim, 'k:A~')).toBeCloseTo(20 * 280 + 50 * 100); expect(alan(dilim, 'k:B')).toBeCloseTo(20 * 280 + 50 * 100);
    // Kütlenin üstü dilimde L biçiminde kalır
    expect(alan(dilim, 'e:k|ust')).toBeCloseTo(7500);
  });
  it('yatay kesit planı istenen kotta açar', () => { const m = kesModel(model(), [K('Z', [0, 0, 90], [0, 0, 1])], false); expect(alan(m, 'k:Z')).toBeCloseTo(620 * 420 - 580 * 380 + /* köşelerde iki duvar üst üste */ 4 * 400 + 100 * 100, -1); expect(m.yuz.every((y) => y.parca.every((p) => p.every((q) => uzaya(y.d, q)[2] <= 90.01)))).toBe(true); expect(m.kenar.every((e) => Math.max(e.a[2], e.b[2]) <= 90.03)).toBe(true); });
  it('kesit yokken model aynen kalır; değmeyen yüz yeniden kurulmaz', () => { const m = model(); expect(kesModel(m, [], false)).toBe(m); const k = kesModel(m, [K('A', [0, -100, 0], [0, -1, 0])], false); expect(k.yuz[0]).toBe(m.yuz[0]); expect(k.yuz.filter((y) => y.key.startsWith('k:'))).toHaveLength(0); });
  it('ağaç ve insan kesilen yanda kalıyorsa kalkar', () => { const f = { id: 'f', c: [1, 'a'], k: 'furn', L: 'tefris', z: 1, f: 'insan', at: [100, 100], r: 0, w: 50, d: 30 } as unknown as El, m = modelKur(oda(), [f], { h: 280, kes: 0 }); expect(m.figur).toHaveLength(1); expect(kesModel(m, [K('A', [0, 200, 0], [0, -1, 0])], false).figur).toHaveLength(0); expect(kesModel(m, [K('A', [0, 50, 0], [0, -1, 0])], false).figur).toHaveLength(1); });
});
describe('yön, cephe ve hazır kesit', () => {
  it('eğik duran binada yönler bina ile döner', () => { const a = (17 * Math.PI) / 180, d = (p: XY): XY => [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a)], b = oda(); b.walls = b.walls.map((w) => ({ ...w, a: d(w.a), b: d(w.b) })); expect(anaYon(modelKur(b, [], { h: 280, kes: 0 }))).toBeCloseTo(a, 5); expect(anaYon(model())).toBe(0); });
  it('dört cephe en dıştaki yüzdedir ve dışarı bakar', () => { const c = Object.fromEntries(cepheler(model()).map((k) => [k.ref, k.d])); expect(c['g:on'].o[1]).toBeCloseTo(-10); expect(normal(c['g:on'])[1]).toBeCloseTo(-1); expect(c['g:sag'].o[0]).toBeCloseTo(610); expect(normal(c['g:sol'])[0]).toBeCloseTo(-1); expect(c['g:arka'].o[1]).toBeCloseTo(410); });
  it('hazır iki kesit yapının içinden geçer, duvarın içinde kalmaz', () => { const m = modelKur(ornek(), [], { h: 280, kes: 0, tefris: true }), l = hazirKesitler(m); expect(l.map((k) => k.id)).toEqual(['boy', 'en']); for (const k of l) { const d = kesModel(m, [k], false).yuz.filter((y) => y.key === kesitRef(k) && y.s === 'kesit').flatMap((y) => y.parca), en = d.map((p) => { const b = boxOf(p); return b[2] - b[0]; }); expect(d.length).toBeGreaterThan(1); expect(Math.max(...en)).toBeLessThan(60); } });
  it('BIM kesiti yeri ve bakışıyla gelir; oynatılan hazır kesit kendi adıyla kalır', () => { const b = oda(); b.sections = [{ guid: 's1', name: 'A-A', a: [0, 120], b: [600, 120], look: [0, 1], depth: 500 }, { guid: 's2', name: 'Giriş cephesi', kind: 'elevation', a: [0, -200], b: [600, -200], look: [0, 1] }]; const [k, g] = kesitleri(b, []); expect(k).toMatchObject({ id: 'b.s1', ad: 'A-A', n: [0, -1, 0], der: 500, bim: 1 }); expect(k.en![1] - k.en![0]).toBeCloseTo(600); expect(g.gor).toBe(1);
    const m = kesitliModel(model(b), b, [{ id: 'pafta:boy', k: 'kesit', c: [1, 'a'], sheet: 'pafta', ad: 'Boy kesiti', o: [0, 77, 0], n: [0, -1, 0] }]); expect(m.kesit.map((q) => q.id)).toEqual(['b.s1', 'b.s2', 'boy', 'en']); expect(m.bul.get('k:boy~')!.d.o[1]).toBeCloseTo(77); expect(m.bul.has('g:on')).toBe(true); });
  it('sıradaki harf boştakidir', () => { expect(kesitHarfi([{ ad: 'A' }, { ad: 'C' }])).toBe('B'); expect(kesitHarfi(Array.from({ length: 26 }, (_, i) => ({ ad: String.fromCharCode(65 + i) })))).toBe('A2'); });
});
describe('görünüş çizimi', () => {
  const boy = (l: [XY, XY][]) => l.reduce((s, [a, b]) => s + Math.hypot(a[0] - b[0], a[1] - b[1]), 0);
  it('cephede yalnız öndeki duvar görünür, arkası ve içerisi gizlenir', () => { const m = model(), d = cepheler(m)[0].d, g = gorunusTam(m, d, { kes: false }), b = boxOf([...g.kalin.slice(0, -1) /* zemin çizgisi */, ...g.cizgi, ...g.ince].flat()); expect(b[2] - b[0]).toBeCloseTo(620, 0); expect(b[3] - b[1]).toBeCloseTo(280, 0); expect(g.parca).toHaveLength(0); expect(boy(g.kalin.slice(0, -1))).toBeCloseTo(2 * (620 + 280), 0); expect(boy(g.cizgi) + boy(g.ince)).toBeLessThan(1); });
  it('camın önünü duvarın seçim parçası kapatmaz; kolon duvarla aynı yüzdeyse çizgisi çıkmaz', () => { const b = oda(); b.openings = [{ guid: 'o', kind: 'window', wall: 'w0', at: [275, 0], angle: 0, width: 150, depth: 20, sill: 90, height: 140 }]; b.columns = [{ guid: 'c', outline: [[450, -10], [480, -10], [480, 20], [450, 20]] }]; const m = model(b), g = gorunusTam(m, cepheler(m)[0].d, { kes: false }); expect(g.parca.filter((p) => p.t === 'cam').reduce((s, p) => s + area(p.p), 0)).toBeCloseTo(150 * 140, -1); expect(g.ince.length).toBeGreaterThan(0); const u = boxOf(g.kalin.slice(0, -1).flat()); expect(g.cizgi.some(([p, q]) => Math.abs(p[0] - q[0]) < 0.1 && Math.abs(Math.abs(p[1] - q[1]) - 280) < 1 && p[0] > u[0] + 1 && p[0] < u[2] - 1)).toBe(false); });
  it('kesitte kesilen duvar dolu, arkadaki kütlenin duvarda örttüğü yer boş', () => { const m = model(), g = gorunusTam(m, kesitDuzlemi(K('A', [0, 100, 0], [0, -1, 0]))); expect(g.parca.filter((p) => p.t === 'kesit').reduce((s, p) => s + area(p.p), 0)).toBeCloseTo(2 * 20 * 280); const c = [...g.cizgi, ...g.ince]; expect(c.some(([a, b]) => Math.abs(a[1] - 100) < 0.5 && Math.abs(b[1] - 100) < 0.5 && Math.abs(Math.abs(a[0] - b[0]) - 100) < 1)).toBe(true); });
  it('derinlik verilirse gerisi çizilmez', () => { const m = model(), d = kesitDuzlemi(K('A', [0, 100, 0], [0, -1, 0])), g = gorunusTam(m, d, { der: 30 }); expect([...g.cizgi, ...g.ince].some(([a, b]) => Math.abs(a[1] - 100) < 0.5 && Math.abs(b[1] - 100) < 0.5)).toBe(false); });
  it('örnek konutta hızlıdır', () => { const m = modelKur(ornek(), [], { h: 280, kes: 0, tefris: true }), t = performance.now(); for (const c of cepheler(m)) gorunusTam(m, c.d, { kes: false }); for (const k of hazirKesitler(m)) gorunusTam(m, kesitDuzlemi(k)); const s = performance.now() - t; console.log('6 görünüş', Math.round(s), 'ms'); const q = performance.now(); for (let i = 0; i < 20; i++) kesModel(m, hazirKesitler(m).slice(0, 2), true); console.log('kes', ((performance.now() - q) / 20).toFixed(1), 'ms', m.yuz.length, m.kenar.length); expect(s).toBeLessThan(1500); });
});
