import { readFileSync } from 'node:fs';
import Ajv from 'ajv/dist/2020';
import formats from 'ajv-formats';
import { describe, expect, it } from 'vitest';
import { bimDelta, furnFromBase, parseBim } from '../../src/core/bim';

const oku = (p: string) => JSON.parse(readFileSync(new URL('../../' + p, import.meta.url), 'utf8'));
const ajv = new Ajv({ allErrors: true }); formats(ajv); const gecerli = ajv.compile(oku('docs/mynd-bim-exchange.schema.json')), ornek = () => oku('ornekler/ornek-konut.mynd-bim.json');

describe('BIM paketi şeması', () => {
  it('örnek paket şemaya uyar ve eksiksiz okunur', () => {
    expect(gecerli(ornek()), JSON.stringify(gecerli.errors)).toBe(true); const b = parseBim(ornek()); expect(b.warnings).toEqual([]); const m = b.levels[0].model, l = ornek().levels[0];
    for (const k of ['walls', 'openings', 'columns', 'rooms', 'furniture', 'axes'] as const) expect(m[k]).toHaveLength(l[k].length);
  });
  it('kesitler her kata gelir; yönü çizgiye dik alınır, birimle ölçeklenir, bozuğu söylenir', () => {
    const j = ornek(), m = parseBim(j).levels[0].model; expect(m.sections!.map((s) => [s.name, s.kind ?? 'section', s.look.map((v) => Math.round(v) || 0)])).toEqual([['A', 'section', [0, 1]], ['B', 'section', [-1, 0]], ['Giriş cephesi', 'elevation', [-1, 0]]]);
    j.sections = [{ guid: 'x', name: 'X', a: [0, 0], b: [0, 500], look: [3, 1], depth: 400 }]; j.levels[0].sections = [{ guid: 'x', name: 'Kat', a: [0, 0], b: [500, 0], look: [0, -9] }, { guid: 'y', name: 'Y', a: [0, 0], b: [0, 0], look: [1, 0] }]; expect(gecerli(j)).toBe(true); let b = parseBim(j); expect(b.levels[0].model.sections).toEqual([{ guid: 'x', name: 'Kat', a: [0, 0], b: [500, 0], look: [0, -1] }]); expect(b.warnings).toHaveLength(1);
    delete j.levels[0].sections; j.units = 'm'; b = parseBim(j); expect(b.levels[0].model.sections![0]).toMatchObject({ b: [0, 50000], look: [1, 0], depth: 40000 }); j.sections[0].look = [0, 1]; expect(parseBim(j).warnings[0]).toMatch(/1 kesit/); delete j.sections[0].look; expect(gecerli(j)).toBe(false);
  });
  it('gövdeli örnek yapı şemaya uyar', () => { const j = oku('ornekler/ornek-yapi.mynd-bim.json'); expect(gecerli(j), JSON.stringify(gecerli.errors)).toBe(true); expect(parseBim(j).warnings).toEqual([]); delete j.levels[0].solids[0].positions; expect(gecerli(j)).toBe(false); });
  it('kuzey yön olarak, konum enlem ve boylam olarak gelir', () => {
    const j = ornek(); expect(parseBim(j).project).not.toHaveProperty('kuzey'); j.project.north = [1, 1]; j.project.location = { lat: 38.42, lon: 27.14, name: 'Arsa', utcOffset: 3 }; expect(gecerli(j), JSON.stringify(gecerli.errors)).toBe(true); expect(parseBim(j).project).toMatchObject({ kuzey: 45, yer: { ad: 'Arsa', enlem: 38.42, boylam: 27.14, dilim: 3 } });
    j.project.north = [-1, 0]; expect(parseBim(j).project.kuzey).toBe(270); for (const n of [[0, 0], 30, 'k']) { j.project.north = n; expect(parseBim(j).project).not.toHaveProperty('kuzey'); } j.project.location = { lat: 200, lon: 1 }; expect(gecerli(j)).toBe(false); expect(parseBim(j).project).not.toHaveProperty('yer');
  });
  it('eksik ölçü şemadan geçmez', () => { const j = ornek(); delete j.levels[0].walls[0].thickness; expect(gecerli(j)).toBe(false); });
  it('mm ve m paketleri aynı plana çıkar', () => {
    const cevir = (k: number, birim: string) => { const j = ornek(); j.units = birim; const l = j.levels[0], c = (p: number[]) => p.map((v) => v * k); l.walls.forEach((w: any) => { w.a = c(w.a); w.b = c(w.b); w.thickness *= k; }); return parseBim(j).levels[0].model.walls.map((w) => [...w.a, ...w.b, w.t].map((v) => Math.round(v * 100) / 100)); };
    expect(cevir(10, 'mm')).toEqual(cevir(1, 'cm')); expect(cevir(0.01, 'm')).toEqual(cevir(1, 'cm'));
  });
  it('dokunulmamış tefriş BIM’e fark göndermez', () => { const m = parseBim(ornek()).levels[0].model, els = furnFromBase(m).map((f, i) => ({ ...f, id: 'e' + i, c: [1, 'a'] })) as any; expect(bimDelta(m, els, { project: '', code: '', sheet: '', proposal: 'A', revision: 'R01', at: '' }).furniture).toEqual([]); });
});
