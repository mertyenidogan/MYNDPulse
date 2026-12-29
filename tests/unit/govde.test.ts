import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseBim } from '../../src/core/bim';
import { birlestir, dolgu, BINA } from '../../src/core/govde';
import { isabet, modelKur, normal, uzaya, V } from '../../src/core/hacim';
import { cepheler, hazirKesitler, kesModel } from '../../src/core/kesit';
import { gorunusTam } from '../../src/core/gorunus';
import type { XY } from '../../src/core/types';

const alan = (p: XY[]) => Math.abs(p.reduce((a, q, i) => { const r = p[(i + 1) % p.length]; return a + q[0] * r[1] - r[0] * q[1]; }, 0) / 2), top = (l: XY[][]) => l.reduce((a, p) => a + alan(p), 0);
const oku = (y = 'ornekler/ornek-yapi.mynd-bim.json') => parseBim(JSON.parse(readFileSync(y, 'utf8')));

describe('BIM gövdeleri', () => {
  it('üçgenler dışbükey parçada birleşir, alan değişmez', () => { const l: XY[][] = []; for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { const a: XY = [i * 10, j * 10], b: XY = [i * 10 + 10, j * 10], c: XY = [i * 10 + 10, j * 10 + 10], d: XY = [i * 10, j * 10 + 10]; l.push([a, b, c], [a, c, d]); } const r = birlestir(l); expect(top(r)).toBeCloseTo(2400, 3); expect(r.length).toBeLessThan(10); });
  it('kesit izi delikli biçimi delikli doldurur', () => { const k = (a: number, b: number, t = false): [XY, XY][] => { const p: XY[] = [[a, a], [b, a], [b, b], [a, b]]; const s = p.map((q, i): [XY, XY] => [q, p[(i + 1) % 4]]); return t ? s.map(([x, y]) => [y, x]) : s; }; expect(top(dolgu([...k(0, 100), ...k(30, 60, true)]))).toBeCloseTo(10000 - 900, 3); });
  const b = oku(), K = (ad: string) => b.levels.find((l) => l.model.level.name === ad)!.model;
  it('bütün yapı paftası katları kotuna oturtur', () => { expect(b.levels.map((l) => l.model.level.name)).toEqual(['Zemin kat', '1. kat', 'Bütün yapı']); const m = K('Bütün yapı'); expect(m.level.guid).toBe(BINA); expect(m.sections?.length).toBeGreaterThan(0); expect(m.level.height).toBeGreaterThan(850); expect(m.solids!.some((g) => g.guid === 'ORNEK-W01@YAPI-L2' && Math.min(...g.p.filter((_, i) => i % 3 === 2)) === 315)).toBe(true); });
  it('duvarın iki yüzü gövdeden gelse de adını ve düzlemini korur', () => {
    const m = K('Zemin kat'), g = modelKur(m, [], { h: 300, kes: 0 }), d = modelKur({ ...m, solids: undefined }, [], { h: 300, kes: 0 });
    for (const w of m.walls) for (const k of ['a', 'b']) { const x = g.bul.get(`b:${w.guid}|${k}`)!, y = d.bul.get(`b:${w.guid}|${k}`)!; expect(x, w.guid + k).toBeTruthy(); expect(V.boy(V.cik(x.d.o, y.d.o)), w.guid + k).toBeLessThan(0.05); expect(V.ic(x.d.u, y.d.u)).toBeGreaterThan(0.9999); expect(x.en).toBeCloseTo(y.en!, 1); }
    // Boşluklar açık, duvarın dolu alanı aynı
    const A = (q: typeof g) => top(q.yuz.filter((y) => y.key === 'b:ORNEK-W01|a' && !y.gizli).flatMap((y) => y.parca)); expect(Math.abs(A(g) - A(d))).toBeLessThan(20 * 300 + 1);
  });
  it('ek yeri ve kavis dilimi çizilmez', () => {
    const g = modelKur(K('Zemin kat'), [], { h: 300, kes: 0 }), yay = g.kenar.filter((e) => e.id === 'b:YAPI-Y1' && Math.abs(e.a[2] - e.b[2]) > 100); expect(yay.length).toBe(4);
    // Dış köşe tek çizgi, dış yüzde duvar uçlarının izi yok
    const dik = g.kenar.filter((e) => Math.abs(e.a[2] - e.b[2]) > 200 && Math.abs(e.a[1] + 10) < 0.5 && e.id.startsWith('b:ORNEK-W')); for (const e of dik) expect(e.a[0] < 0 || e.a[0] > 1200 || g.kati.some((k) => k.s === 'duvar' && k.p.some((p) => Math.abs(p[0] - e.a[0]) < 1)), JSON.stringify(e)).toBe(true);
  });
  it('eğik çatının kâğıdı gerçek eğimdedir', () => { const m = modelKur(K('Bütün yapı'), [], { h: 900, kes: 0 }), c = m.yuz.filter((y) => y.ad === 'Çatı' && normal(y.d)[2] > 0.5); expect(c.length).toBe(2); for (const y of c) { expect(Math.abs(y.d.u[2])).toBeLessThan(1e-6); expect(V.ic(y.d.u, y.d.v)).toBeCloseTo(0, 6); const boy = Math.max(...y.parca.flat().map((p) => p[1])) - Math.min(...y.parca.flat().map((p) => p[1])); expect(boy).toBeCloseTo(Math.hypot(520, 260), 0); expect(top(y.parca)).toBeCloseTo(1340 * Math.hypot(520, 260), -2); } const h = isabet(m, [600, 200, 2000], [0, 0, -1])!; expect(h.yuz.ad).toBe('Çatı'); expect(uzaya(h.yuz.d, h.p)[0]).toBeCloseTo(600, 3); });
  it('kesit gövdenin içini doldurur, paftada alçak kesim de', () => {
    const m = modelKur(K('Bütün yapı'), [], { h: 900, kes: 0 }), s = kesModel(m, [{ id: 'q', ad: '', o: [600, 0, 0], n: [1, 0, 0] }], false), k = s.yuz.filter((y) => y.key.startsWith('k:q') && y.s === 'kesit'); expect(k.length).toBeGreaterThan(0); const a = top(k.flatMap((y) => y.parca)); expect(a).toBeGreaterThan(3 * 920 * 15); expect(a).toBeLessThan(200000);
    for (const y of s.yuz) for (const p of y.parca) for (const q of p) expect(uzaya(y.d, q)[0]).toBeLessThan(600.1);
    const al = modelKur(K('Zemin kat'), [], { h: 300, kes: 120 }); for (const y of al.yuz) for (const p of y.parca) for (const q of p) expect(uzaya(y.d, q)[2]).toBeLessThan(120.1); const ust = al.yuz.filter((y) => y.s === 'kesit').flatMap((y) => y.parca), duz = modelKur({ ...K('Zemin kat'), solids: undefined }, [], { h: 300, kes: 120 }).yuz.filter((y) => y.s === 'kesit').flatMap((y) => y.parca); expect(top(ust)).toBeGreaterThan(top(duz) * 0.8);
  });
  it('görünüş ve kesit sayfası büyük yapıda da çabuk çıkar', () => { const m = modelKur(K('Bütün yapı'), [], { h: 900, kes: 0 }), t = performance.now(); const c = cepheler(m); expect(c.length).toBe(4); const g = c.map((q) => gorunusTam(m, q.d, { kes: false })); expect(g[0].cizgi.length + g[0].kalin.length).toBeGreaterThan(15); expect(hazirKesitler(m).length).toBe(2); expect(performance.now() - t).toBeLessThan(4000); });
  it('bozuk gövde atlanır ve söylenir', () => { const j = JSON.parse(readFileSync('ornekler/ornek-yapi.mynd-bim.json', 'utf8')); const n = j.levels[0].solids.length; j.levels[0].solids[0].triangles[0] = 99999; j.levels[0].solids[1].positions.pop(); delete j.levels[0].solids[2].guid; const r = parseBim(j); expect(r.levels[0].model.solids!.length).toBe(n - 3); expect(r.warnings.join()).toContain('3 nesne alınmadı'); });
});
