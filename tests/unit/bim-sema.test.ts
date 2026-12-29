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
  it('eksik ölçü şemadan geçmez', () => { const j = ornek(); delete j.levels[0].walls[0].thickness; expect(gecerli(j)).toBe(false); });
  it('mm ve m paketleri aynı plana çıkar', () => {
    const cevir = (k: number, birim: string) => { const j = ornek(); j.units = birim; const l = j.levels[0], c = (p: number[]) => p.map((v) => v * k); l.walls.forEach((w: any) => { w.a = c(w.a); w.b = c(w.b); w.thickness *= k; }); return parseBim(j).levels[0].model.walls.map((w) => [...w.a, ...w.b, w.t].map((v) => Math.round(v * 100) / 100)); };
    expect(cevir(10, 'mm')).toEqual(cevir(1, 'cm')); expect(cevir(0.01, 'm')).toEqual(cevir(1, 'cm'));
  });
  it('dokunulmamış tefriş BIM’e fark göndermez', () => { const m = parseBim(ornek()).levels[0].model, els = furnFromBase(m).map((f, i) => ({ ...f, id: 'e' + i, c: [1, 'a'] })) as any; expect(bimDelta(m, els, { project: '', code: '', sheet: '', proposal: 'A', revision: 'R01', at: '' }).furniture).toEqual([]); });
});
