import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { App } from '../../src/app';
import { katKur, siradakiAd } from '../../src/core/katman';

const L = (id: string, o: object = {}) => ({ id, k: 'layer', c: [1, 'a'], name: id, o: 50, vis: 1, lock: 0, op: 1, ...o }) as any;
const ad = (k: ReturnType<typeof katKur>) => Object.fromEntries(k.layers.map((l) => [l.id, l.vis]));
let n = 0; const uyg = async () => { const a = new App(); await a.open('kat' + ++n + Math.random()); await a.importBim(JSON.parse(readFileSync('ornekler/ornek-konut.mynd-bim.json', 'utf8'))); await a.go(a.project!.id, a.sheet!.id); return a; };
const mob = (a: App) => a.visible().filter((e) => e.k === 'furn').length;

describe('katman grupları', () => {
  it('grup yokken katmanlar eskisi gibidir', () => { const k = katKur([]); expect(k.layers.map((l) => l.id)).toEqual(k.gruplar.map((g) => g.id)); expect(k.layers.every((l) => l.vis === 1 && l.grup === l.id)).toBe(true); expect(k.layers.find((l) => l.id === 'tefris')!.name).toBe('Tefriş'); });
  it('tefrişte aynı anda bir yerleşim açıktır; ana katman ilk yerleşimdir', () => {
    const r = [L('y2', { g: 'tefris', name: 'Yerleşim 2' }), L('y3', { g: 'tefris', name: 'Yerleşim 3', o: 60 })], T = (o = {}) => L('tefris', { name: 'Tefriş', o: 10, ...o });
    expect(ad(katKur(r))).toMatchObject({ tefris: 1, y2: 0, y3: 0 }); const k = katKur([...r, T({ ac: 'y3' })]); expect(ad(k)).toMatchObject({ tefris: 0, y2: 0, y3: 1 }); expect([...k.kapali].sort()).toEqual(['tefris', 'y2']); expect(k.gruplar.find((g) => g.id === 'tefris')!.yaprak.map((y) => y.ad)).toEqual(['Yerleşim 1', 'Yerleşim 2', 'Yerleşim 3']);
    expect(ad(katKur([...r, T({ ac: 'silinmis' })]))).toMatchObject({ tefris: 1, y2: 0 }); expect(ad(katKur([...r, T({ tek: 0, v0: 0 })]))).toMatchObject({ tefris: 0, y2: 1, y3: 1 });
  });
  it('gizlilik, kilit ve saydamlık alt katmana geçer', () => { const k = katKur([L('eskiz', { op: 0.5, lock: 1 }), L('a', { g: 'eskiz', op: 0.5 })]), a = k.layers.find((l) => l.id === 'a')!; expect([a.lock, a.op, a.grup]).toEqual([1, 0.25, 'eskiz']); expect(ad(katKur([L('eskiz', { vis: 0 }), L('a', { g: 'eskiz' })]))).toMatchObject({ eskiz: 0, a: 0 }); });
  it('kayıp ya da birbirine bağlı üst katman çizimi kaybettirmez', () => { expect(ad(katKur([L('a', { g: 'yok' })]))).toMatchObject({ a: 1 }); const k = katKur([L('a', { g: 'b' }), L('b', { g: 'a' }), L('c', { g: 'a' })]); expect(k.layers.filter((l) => ['a', 'b', 'c'].includes(l.id))).toHaveLength(3); expect(ad(k)).toMatchObject({ a: 1, b: 1, c: 1 }); });
  it('sıradaki ad boşluğa değil sona eklenir', () => { const g = katKur([L('x', { g: 'tefris', name: 'Yerleşim 4' }), L('y', { g: 'tefris', name: 'L koltuklu' })]).gruplar.find((q) => q.id === 'tefris')!; expect(siradakiAd(g)).toBe('Yerleşim 5'); });
});
describe('yerleşim seçenekleri', () => {
  it('kopyala, boş ekle, geç, geri al', async () => {
    const a = await uyg(), n0 = mob(a), y2 = a.altEkle('tefris', true); expect(mob(a)).toBe(n0); expect(a.hepsi.filter((e) => e.k === 'furn')).toHaveLength(2 * n0); const y3 = a.altEkle('tefris'); expect(mob(a)).toBe(0); a.add({ k: 'furn', L: 'tefris', f: 'sehpa', at: [1, 1], r: 0, w: 60, d: 60 } as any); expect(a.hepsi.at(-1)!.L).toBe(y3); a.altSec('tefris'); expect(mob(a)).toBe(n0); a.altSec(y2); expect(mob(a)).toBe(n0); expect(a.layer(a.yazKat('tefris')).name).toBe('Tefriş · Yerleşim 2');
    a.undo(); a.undo(); expect(a.gruplar.find((g) => g.id === 'tefris')!.yaprak.map((y) => y.ad)).not.toContain('Yerleşim 3');
  });
  it('kapalı yerleşim BIM farkına, 3B’ye ve küçük resme girmez; kopyada BIM bağı durur', async () => {
    const a = await uyg(); a.altEkle('tefris', true); const d = () => JSON.parse(a.exportDelta()).furniture.length; expect(d()).toBe(0); const e = a.visible().find((x) => x.k === 'furn')! as any; a.commit([{ ...e, at: [e.at[0] + 50, e.at[1]] }]); expect(d()).toBe(1); a.altSec('tefris'); expect(d()).toBe(0); const m = a.model(0).yuz.length; a.altEkle('tefris'); expect(a.model(0).yuz.length).toBeLessThan(m); expect((await a.propEls(a.prop!.id)).filter((x) => x.k === 'furn')).toHaveLength(0);
  });
  it('ilk yerleşim silinince ikincisi onun yerine geçer', async () => {
    const a = await uyg(), n0 = mob(a), y2 = a.altEkle('tefris'); a.add({ k: 'furn', L: 'tefris', f: 'sehpa', at: [1, 1], r: 0, w: 60, d: 60 } as any); a.altSec('tefris'); expect(mob(a)).toBe(n0); a.katSil('tefris'); expect(mob(a)).toBe(1); expect(a.gruplar.find((g) => g.id === 'tefris')!.yaprak).toHaveLength(1); expect(a.layers.some((l) => l.id === y2)).toBe(false); a.undo(); expect(mob(a)).toBe(n0); a.altSec(y2); expect(mob(a)).toBe(1);
  });
  it('revizyon yerleşimleriyle açılır ve geri yüklenir', async () => {
    const a = await uyg(), n0 = mob(a); a.altEkle('tefris'); await a.addRev('Boş'); const r = a.revs(a.prop!.id)[0]; a.altSec('tefris'); expect(mob(a)).toBe(n0); await a.openRev(r); expect(mob(a)).toBe(0); a.altSec('tefris'); expect(mob(a)).toBe(n0); await a.openRev(null); expect(mob(a)).toBe(n0); a.katSil(a.gruplar.find((g) => g.id === 'tefris')!.yaprak[1].id); await a.restoreRev(r); expect(a.gruplar.find((g) => g.id === 'tefris')!.yaprak).toHaveLength(2); expect(mob(a)).toBe(0);
  });
  it('öneri kopyası bütün yerleşimleri taşır; AI eklediğini açık olana koyar', async () => {
    const a = await uyg(), y2 = a.altEkle('tefris'); await a.duplicate(); expect(a.gruplar.find((g) => g.id === 'tefris')!.yaprak).toHaveLength(2); expect(mob(a)).toBe(0);
    await a.addAi([{ title: 'x', why: '', bad: [], ops: [{ op: 'add', item: 'sehpa', at: [300, 300] }] } as any], 'claude' as any); expect(a.hepsi.find((e: any) => e.f === 'sehpa' && e.at[0] === 300)!.L).toBe(y2); expect(mob(a)).toBe(1);
  });
  it('kullanıcının katmanı gruba girer ve çıkar', async () => { const a = await uyg(), id = a.addLayer('Cephe'); expect(a.cizKat).toBe(id); a.grupla(id, 'eskiz'); expect(a.layer(id).name).toBe('Eskiz · Cephe'); expect(a.cizKat).toBe(id); a.grupla(id, null); expect(a.layer(id)).toMatchObject({ name: 'Cephe', grup: id }); });
});
