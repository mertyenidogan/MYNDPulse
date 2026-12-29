import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bimDelta, parseBim } from '../../src/core/bim';
import { writeDxf } from '../../src/core/dxf';
import { dist, packStroke } from '../../src/core/geom';
import { acilim, ayniDuzlem, duzleme, isabet, isinKes, kayitDuzlemi, modelKur, normalde, otele, parcalari, seritKur, uzaklik, uzaya, V, yuzeyDuzlemi, type Duzlem } from '../../src/core/hacim';
import { bolumle, kapaliMi, perdeDuzlemi, tabani, uzayYolu } from '../../src/core/serit';
import { aiText } from '../../src/core/ai';
import { yuzeyOzetleri } from '../../src/core/hacim';
import { emptyBase, isEl, type El, type Line, type Stroke, type XY, type XYZ, type Yuzey } from '../../src/core/types';

const el = (o: object) => ({ id: 'x', c: [1, 'a'], L: 'eskiz', z: 1, col: '#D7262B', w: 3, ...o }) as unknown as El;
const yay = (R: number, a: number, b: number, n: number): XY[] => Array.from({ length: n + 1 }, (_, i) => { const t = ((a + ((b - a) * i) / n) * Math.PI) / 180; return [R * Math.cos(t), R * Math.sin(t)]; });
const cizgi = (p: XY[], o: object = {}) => el({ k: 'line', p, ...o }) as Line, kalem = (p: XY[], o: object = {}) => el({ k: 'stroke', m: 'kalem', p: packStroke(p.map(([x, y]) => ({ x, y, p: 0.5 }))), ...o }) as Stroke;
const zemin: Duzlem = { o: [0, 0, 0], u: [1, 0, 0], v: [0, 1, 0] };
const yakin = (a: number[], b: number[], n = 3) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], n));
const kayit = (d: Duzlem, ref: string): Yuzey => ({ id: 'y', k: 'yuzey', c: [1, 'a'], ad: 'Eğri', ref, o: d.o, u: d.u, v: d.v, ...(d.ser ? { ser: { q: d.ser.q.flat(), ...(d.ser.iki ? { iki: 1 as const } : {}) } } : {}) }) as Yuzey;

it('daha yeni sürümün yazdığı, tanınmayan tür çizim sayılmaz', () => { for (const k of ['stroke', 'line', 'wall', 'area', 'dim', 'note', 'furn', 'img', 'hat']) expect(isEl({ id: 'a', k, c: [1, 'a'] })).toBe(true); for (const k of ['layer', 'yuzey', 'yarinki', 'constructor', '__proto__', undefined as unknown as string]) expect(isEl({ id: 'a', k, c: [1, 'a'] })).toBe(false); });

describe('eğri kâğıt', () => {
  const d = seritKur(yay(500, 0, 90, 24).map(([x, y]): XYZ => [x, y, 0]), [0, 0, 1]), L = d.ser!.L.at(-1)!;
  it('sağa gitmek eğri boyunca yürümektir, yukarısı yüksekliktir', () => {
    expect(L).toBeCloseTo((Math.PI / 2) * 500, 0); for (const [u, v] of [[10, 0], [300, 120], [L - 5, 250], [L / 2, -40]] as XY[]) { const w = uzaya(d, [u, v]); expect(w[2]).toBeCloseTo(v, 6); expect(Math.hypot(w[0], w[1])).toBeGreaterThan(498.8); yakin(duzleme(d, w), [u, v], 4); }
    const n = normalde(d, [L / 2, 0]); expect(Math.hypot(n[0] - Math.SQRT1_2, n[1] - Math.SQRT1_2)).toBeLessThan(0.05); expect(uzaklik(d, V.art(uzaya(d, [200, 50]), normalde(d, [200, 50]), 30))).toBeCloseTo(30, 0);
  });
  it('ışın önde duran dilime değer, ucun dışında kâğıt düz uzar', () => {
    const h = isinKes([1500, 1500, 100], V.bir([-1, -1, 0]), d)!; expect(h.p[0]).toBeCloseTo(L / 2, 0); expect(h.p[1]).toBeCloseTo(100, 4); const g = isinKes([1500, -60, 80], [-1, 0, 0], d)!; expect(g.p[0]).toBeCloseTo(-60, 0); expect(isinKes([1500, 0, 100], [1, 0, 0], d)).toBeNull();
  });
  it('kaydırılınca koordinat değişmez, eğri büyür', () => { const k = otele(d, 100), w = uzaya(k, [L / 2, 60]); expect(Math.hypot(w[0], w[1])).toBeCloseTo(600, 0); yakin(duzleme(k, w), [L / 2, 60], 3); expect(ayniDuzlem(d, d)).toBe(true); expect(ayniDuzlem(d, k)).toBe(false); expect(ayniDuzlem(d, zemin)).toBe(false); });
  it('uzun çizgi dilim yerlerinde bölünür ve duvarı sarar', () => { const l = uzayYolu(d, [[0, 100], [L, 100]]); expect(l.length).toBe(25); for (const p of l) expect(Math.hypot(p[0], p[1])).toBeCloseTo(500, 1); expect(bolumle(zemin, [[0, 0], [9, 9]]).length).toBe(2); });
  it('kayıttan aynı kâğıt çıkar', () => { const r = kayitDuzlemi(kayit(d, 'yok|ser0')); expect(ayniDuzlem(r, d)).toBe(true); yakin(uzaya(yuzeyDuzlemi(null, kayit(d, 'yok|ser0')), [123, 45]), uzaya(d, [123, 45])); });
});

describe('BIM’in kavisli duvarı', () => {
  const m = modelKur(parseBim(JSON.parse(readFileSync('ornekler/ornek-yapi.mynd-bim.json', 'utf8'))).levels[0].model, [], { h: 300, kes: 0 }), S = [...m.bul.values()].filter((y) => y.d.ser);
  it('iç ve dış yüz ayrı ayrı tek kâğıttır; düz duvarda yoktur', () => { expect(S.map((y) => y.key)).toEqual(['b:YAPI-Y1|ser0', 'b:YAPI-Y1|ser1']); expect(S[0].d.ser!.L.at(-1)!).toBeGreaterThan(S[1].d.ser!.L.at(-1)!); for (const s of S) { const l = m.yuz.filter((y) => y.ser === s.key); expect(l.length).toBeGreaterThan(5); for (const y of l) for (const p of y.parca) for (const q of p) { const w = uzaya(y.d, q); expect(V.boy(V.cik(w, uzaya(s.d, duzleme(s.d, w))))).toBeLessThan(0.05); expect(Math.abs(uzaklik(s.d, w))).toBeLessThan(0.05); } } });
  it('açılmış hâlinde dört kenarı ve zemin çizgisi görünür', () => { const { cizgi: c } = acilim(m, S[0].d), n = S[0].d.ser!.L.at(-1)!, us = c.flat().map((p) => p[0]); expect(Math.min(...us)).toBeCloseTo(-60, 0); expect(Math.max(...us)).toBeCloseTo(n + 60, 0); expect(c.some(([a, b]) => Math.abs(a[0] - b[0]) < 0.1 && Math.abs(a[1] - b[1]) > 100)).toBe(true); expect(parcalari(m, S[0].key).length).toBe(m.yuz.filter((y) => y.ser === S[0].key).flatMap((y) => y.parca).length); });
});

describe('çizgiden perde', () => {
  it('plandaki çizgi yukarı çekilir: iki yüzü tek kâğıttır', () => {
    const e = cizgi(yay(400, 180, 0, 20), { h: 250 }), m = modelKur(null, [e], { h: 300, kes: 0 }), f = m.bul.get('e:x|ser')!; expect(f.ad).toBe('Perde'); expect(f.d.ser!.iki).toBe(1); expect(m.yuz.filter((y) => y.ser === 'e:x|ser').length).toBe(40);
    const on = isabet(m, [0, 1500, 100], [0, -1, 0])!, ic = isabet(m, [0, 0, 100], [0, 1, 0])!; expect([on.yuz.ser, ic.yuz.ser]).toEqual(['e:x|ser', 'e:x|ser']); const a = isinKes([0, 1500, 100], [0, -1, 0], f.d)!, b = isinKes([0, 0, 100], [0, 1, 0], f.d)!; expect(a.p[0]).toBeCloseTo(b.p[0], 3); expect(a.p[0]).toBeCloseTo(f.d.ser!.L.at(-1)! / 2, 0);
    // Yumuşak eğride dilim çizgisi yok: yalnız iki uç
    expect(m.kenar.filter((k) => k.id === 'e:x' && Math.abs(k.a[2] - k.b[2]) > 100).length).toBe(2); expect(modelKur(null, [cizgi([[0, 0], [300, 0], [300, 300]], { h: 250 })], { h: 300, kes: 0 }).kenar.filter((k) => Math.abs(k.a[2] - k.b[2]) > 100).length).toBe(3);
  });
  it('kesilen planda perde de kesilir', () => { const m = modelKur(null, [cizgi([[0, 0], [300, 0]], { h: 250 })], { h: 300, kes: 120 }); expect(Math.max(...m.yuz.flatMap((y) => y.parca.flatMap((p) => p.map((q) => uzaya(y.d, q)[2]))))).toBeCloseTo(120, 3); });
  it('duvara çizilen çizgi dışarı çekilir; duvar taşınınca perde de taşınır', () => {
    const w = (y: number) => ({ guid: 'w', a: [0, y] as XY, b: [600, y] as XY, t: 20 }), taban = (y: number) => ({ ...parseBim(JSON.parse(readFileSync('ornekler/ornek-yapi.mynd-bim.json', 'utf8'))).levels[0].model, solids: undefined, walls: [w(y)], openings: [], columns: [], stairs: [], rooms: [], furniture: [] }), ilk = modelKur(taban(0), [], { h: 300, kes: 0 }).bul.get('b:w|a')!, y: Yuzey = { ...kayit(ilk.d, 'b:w|a'), en: ilk.en };
    for (const k of [0, 200]) { const m = modelKur(taban(k), [cizgi([[100, 200], [400, 200]], { h: 80, yz: 'y' })], { h: 300, kes: 0, yuzeyler: [y] }), f = m.bul.get('e:x|ser')!, p = uzaya(f.d, [150, 80]); yakin(p, [250, k - 90, 200], 1); }
  });
  it('titreyen el çizgisi yumuşar, köşesi kalır, dilim sayısı sınırlıdır', () => {
    let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647 - 0.5) * 3, ham: XY[] = [...Array.from({ length: 100 }, (_, i): XY => [i * 4 + r(), r()]), ...Array.from({ length: 100 }, (_, i): XY => [400 + r(), i * 4 + r()])], t = tabani(kalem(ham)); expect(t.length).toBeLessThan(40); expect(Math.min(...t.map((p) => dist(p, [400, 0])))).toBeLessThan(5);
    const d = perdeDuzlemi(kalem(ham), zemin, 200)!; expect(d.ser!.L.at(-1)!).toBeGreaterThan(770); expect(d.ser!.L.at(-1)!).toBeLessThan(830); expect(tabani(kalem(Array.from({ length: 3000 }, (_, i): XY => [i, 90 * Math.sin(i / 25)]))).length).toBeLessThanOrEqual(120);
  });
  it('ucu ucuna gelen çizgi kapalı sayılır', () => { expect(kapaliMi(kalem(yay(200, 0, 356, 90)))).toBe(true); expect(kapaliMi(kalem(yay(200, 0, 200, 90)))).toBe(false); expect(kapaliMi(cizgi([[0, 0], [10, 0], [10, 10]], { closed: 1 }))).toBe(true); });
  it('elle çizilen perde BIM’e, DXF’e ve yapay zekâya ekrandaki tabanıyla gider', () => {
    const e = kalem(Array.from({ length: 81 }, (_, i): XY => [i * 5, 60 * Math.sin(i / 14) + (i % 2 ? 3 : -3)]), { h: 220 }), t = tabani(e), son = (l: number[][]) => Math.max(...l.map((q) => Math.min(...t.slice(1).map((b, i) => { const a = t[i], L = dist(a, b) || 1, k = Math.max(0, Math.min(1, ((q[0] - a[0]) * (b[0] - a[0]) + (q[1] - a[1]) * (b[1] - a[1])) / (L * L))); return Math.hypot(q[0] - a[0] - k * (b[0] - a[0]), q[1] - a[1] - k * (b[1] - a[1])); }))));
    const o = (bimDelta(emptyBase('K', 'test'), [e], { project: 'P', code: '', sheet: 'S', proposal: 'A', revision: '', at: '' }) as any).sketches[0].items[0]; expect(o).toMatchObject({ kind: 'curtain', height: 220, closed: false }); expect(o.points).toHaveLength(t.length); expect(son(o.points)).toBeLessThan(0.1);
    const x = writeDxf([e]).split(/\r?\n/).join('|'); expect(x.match(/\|VERTEX\|/g)).toHaveLength(t.length);
    // Ucu ucuna gelen çizgi kapalı gider, ilk nokta yinelenmez
    const d = kalem(yay(100, 0, 358, 60), { h: 100 }), c = (bimDelta(emptyBase('K', 'test'), [d], { project: 'P', code: '', sheet: 'S', proposal: 'A', revision: '', at: '' }) as any).sketches[0].items[0]; expect(c.closed).toBe(true); expect(dist(c.points[0], c.points.at(-1))).toBeGreaterThan(1);
  });
  it('DXF’te yükseklik çizginin kalınlığıdır', () => { const t = writeDxf([cizgi([[0, 0], [300, 0], [300, 200]], { h: 250 })]); expect(t.replace(/\r/g, '')).toMatch(/\n\s*39\n250/); });
  it('yapay zekâ metni perdeyi ve eğri kâğıdı söyler', () => {
    const e = cizgi(yay(400, 180, 0, 20), { h: 250 }), k = perdeDuzlemi(e, zemin)!, y = kayit(k, 'e:x|ser'), i = cizgi([[100, 50], [600, 50]], { id: 'z', yz: 'y' }), m = modelKur(null, [e], { h: 300, kes: 0, yuzeyler: [y] }), t = aiText({ project: 'P', code: '', sheet: 'S', proposal: 'A', revision: 'canlı', at: '', status: 'taslak', istek: '', adet: 1 }, null, [e], yuzeyOzetleri(m, [y], [i], () => ''));
    expect(t).toMatch(/PERDE \(yükseklik 250 cm\)/); expect(t).toMatch(/EĞRİ yüzey: u taban çizgisi boyunca/);
  });
  it('kütlenin yuvarlak yanı tek kâğıttır', () => { const m = modelKur(null, [el({ k: 'area', p: yay(150, 0, 345, 23), h: 200 })], { h: 300, kes: 0 }), l = [...m.bul.values()].filter((y) => y.d.ser); expect(l.length).toBe(1); expect(l[0].d.ser!.L.at(-1)!).toBeCloseTo(2 * Math.PI * 150, -1); expect(l[0].d.ser!.iki).toBeUndefined(); });
});
