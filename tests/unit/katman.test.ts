import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { App } from '../../src/app';
import { katKur, siradakiAd } from '../../src/core/katman';
import { coz } from '../../src/ui/pano';

const L = (id: string, o: object = {}) => ({ id, k: 'layer', c: [1, 'a'], name: id, o: 50, vis: 1, lock: 0, op: 1, ...o }) as any;
const ad = (k: ReturnType<typeof katKur>) => Object.fromEntries(k.layers.map((l) => [l.id, l.vis]));
let n = 0; const uyg = async () => { const a = new App(); await a.open('kat' + ++n + Math.random()); await a.importBim(JSON.parse(readFileSync('ornekler/ornek-konut.mynd-bim.json', 'utf8'))); await a.go(a.project!.id, a.sheet!.id); return a; };
const sira = (a: App) => a.gruplar.map((g) => (g.yaprak.length > 1 ? `${g.name}(${g.yaprak.map((y) => y.ad).join(',')})` : g.name)).filter((x) => x !== 'Altlık görseli').join(' ');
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
  it('dokunulan katman seçilir: kalem oraya çizer; gizlenince önceki katmana döner', async () => {
    const a = await uyg(); expect(a.grup(a.cizKat).id).toBe('eskiz'); a.tool('duvar'); a.katSec('tefris'); expect(a.prefs.tool).toBe('kalem'); expect(a.aktifKat).toBe(a.yazKat('tefris')); expect(a.cizKat).toBe(a.yazKat('tefris')); const y2 = a.altEkle('tefris'); expect(a.cizKat).toBe(y2); a.katSec('tefris', 'tefris'); expect(a.cizKat).toBe('tefris');
    a.katGoster('tefris', 0); expect(a.grup(a.cizKat).id).toBe('eskiz'); expect(a.grup('tefris').vis).toBe(0); a.katSec('tefris'); expect(a.grup('tefris').vis).toBe(1); a.katSec('altresim'); expect(a.grup(a.cizKat).id).toBe('tefris'); a.katGoster('yapi', 0); expect(a.grup(a.cizKat).id).toBe('tefris');
  });
  it('kullanıcının katmanı gruba girer ve çıkar', async () => { const a = await uyg(), id = a.addLayer('Cephe'); expect(a.cizKat).toBe(id); a.grupla(id, 'eskiz'); expect(a.layer(id).name).toBe('Eskiz · Cephe'); expect(a.cizKat).toBe(id); a.grupla(id, null); expect(a.layer(id)).toMatchObject({ name: 'Cephe', grup: id }); });
});
describe('katmanı taşıma', () => {
  it('istenen katmanın hemen üstüne oturur, çizim sırası da değişir, geri alınır', async () => {
    const a = await uyg(), c = a.addLayer('Cephe'), p = a.addLayer('Peyzaj'); expect(sira(a)).toBe('Tefriş Duvar ve ölçü Eskiz Notlar Cephe Peyzaj'); a.katTasi(c, null, 'tefris'); expect(sira(a)).toBe('Tefriş Cephe Duvar ve ölçü Eskiz Notlar Peyzaj');
    a.katTasi('tefris', null, 'eskiz'); expect(sira(a)).toBe('Cephe Duvar ve ölçü Eskiz Tefriş Notlar Peyzaj'); expect(a.layers.map((l) => l.id).indexOf('tefris')).toBeGreaterThan(a.layers.map((l) => l.id).indexOf('eskiz')); a.katTasi(p, null, null); expect(sira(a)).toBe('Peyzaj Cephe Duvar ve ölçü Eskiz Tefriş Notlar'); a.undo(); expect(sira(a)).toBe('Cephe Duvar ve ölçü Eskiz Tefriş Notlar Peyzaj'); expect(a.gruplar[0].id).toBe('altresim');
  });
  it('araya sıkışınca yeniden numaralanır, sıra bozulmaz', async () => { const a = await uyg(), c = a.addLayer('C'), p = a.addLayer('P'); for (let i = 0; i < 70; i++) { a.katTasi(i % 2 ? p : c, null, 'tefris'); expect(sira(a).split(' ')[1]).toBe(i % 2 ? 'P' : 'C'); } expect(sira(a)).toBe('Tefriş P C Duvar ve ölçü Eskiz Notlar'); });
  it('gruptan çıkarılan alt katman yeniden numaralamada geri girmez', async () => { const a = await uyg(), e = a.altEkle('eskiz'); a.grupla(e, null); const u = a.addLayer('U'), v = a.addLayer('V'); for (let i = 0; i < 70; i++) { a.katTasi(i % 2 ? v : u, null, 'eskiz'); expect(a.layer(e).grup).toBe(e); } });
  it('grup içinde kendi çizimi de sıralanır; gruptan gruba geçer ve çıkar', async () => {
    const a = await uyg(), c = a.addLayer('Cephe'); a.tool('kalem'); a.katTasi(c, 'eskiz', 'eskiz'); expect(sira(a)).toContain('Eskiz(Eskiz 1,Cephe)'); a.katTasi('eskiz', 'eskiz', c); expect(sira(a)).toContain('Eskiz(Cephe,Eskiz 1)'); a.katTasi(c, 'eskiz', null); expect(sira(a)).toContain('Eskiz(Cephe,Eskiz 1)');
    { const t = a.altEkle('tefris'), u = a.altEkle('tefris'); a.katTasi(u, 'tefris', null); expect(sira(a)).toContain('Tefriş(Yerleşim 3,Yerleşim 1,Yerleşim 2)'); a.undo(); expect(sira(a)).toContain('Tefriş(Yerleşim 1,Yerleşim 2,Yerleşim 3)'); a.katSil(u); a.katSil(t); }
    a.katTasi(c, 'yapi', 'yapi'); expect(sira(a)).toBe('Tefriş Duvar ve ölçü(Duvar 1,Cephe) Eskiz Notlar'); a.katTasi(c, null, 'eskiz'); expect(sira(a)).toBe('Tefriş Duvar ve ölçü Eskiz Cephe Notlar');
  });
  it('yerleşik katman gruba girmez, yerleşim tefrişten çıkmaz, altlık görseli taşınmaz', async () => { const a = await uyg(), y = a.altEkle('tefris'), s = sira(a); a.katTasi('notlar', 'eskiz', 'eskiz'); a.katTasi(y, null, null); a.katTasi('altresim', null, 'notlar'); const c = a.addLayer('Silinen'); a.katSil(c); a.katTasi(c, null, 'eskiz'); a.katTasi('notlar', null, c); expect(sira(a)).toBe(s); expect([a.katGirer(y, null), a.katGirer('eskiz', 'tefris'), a.katGirer(a.addLayer('C'), 'tefris')]).toEqual([false, false, true]); });
  it('üst katman bilgisini düşüren eski sürüm yerleşimi gruptan koparmaz', async () => { const a = await uyg(), y = a.altEkle('tefris'); const k = katKur([L(y, { name: 'Yerleşim 2' }), L('tefris', { name: 'Tefriş', o: 10 })]); expect(k.gruplar.find((g) => g.id === 'tefris')!.yaprak.map((x) => x.ad)).toEqual(['Yerleşim 1', 'Yerleşim 2']); });
  it('başka cihazda silinen katmanın çizimi “Kurtarılan” içinde bulunur', async () => { const a = await uyg(), c = a.addLayer('Cephe'); a.commit([{ id: 'yetim', k: 'line', L: c, z: 9, p: [[0, 0], [10, 10]], w: 1, col: '#000' } as any]); a.commit([{ id: c, k: 'layer', x: 1 } as any]); expect(a.visible().some((e) => e.id === 'yetim')).toBe(true); const l = a.layers.find((q) => q.id === c)!; expect(l.name).toContain('Kurtarılan'); a.setLayer({ id: c, vis: 0 }); expect(a.visible().some((e) => e.id === 'yetim')).toBe(false); a.setLayer({ id: c, vis: 1 }); a.katSil(c); expect(a.hepsi.some((e) => e.id === 'yetim')).toBe(false); a.commit([{ id: 'yetim2', k: 'furn', L: 'tefris~zz', z: 9, f: 'sehpa', at: [0, 0], r: 0, w: 60, d: 60 } as any]); expect(a.visible().some((e) => e.id === 'yetim2')).toBe(true); });
});
describe('pano', () => {
  const P = (els: unknown) => JSON.stringify({ v: 1, els, grup: { a: 'eskiz' }, yer: '', pafta: '1', yz: null }), sehpa = { id: 'x', k: 'furn', L: 'tefris', z: 1, f: 'sehpa', at: [1, 2], r: 0, w: 60, d: 60 };
  it('bozuk ya da eksik nesneyi almaz', () => {
    expect(coz(P([sehpa]))!.els).toHaveLength(1); for (const t of [null, '', '{', '[]', '{"v":2}', P([]), P('x'), P([null]), P([{ ...sehpa, at: [1] }]), P([{ ...sehpa, w: 'NaN' }]), P([{ ...sehpa, k: 'toString' }]), P([{ ...sehpa, k: 'layer' }]), P([{ id: 'a', L: 'eskiz', k: 'wall', p: [[0, 0]], t: 10 }]), P([{ id: 'a', L: 'eskiz', k: 'stroke', w: 1, m: 'kalem', col: '#000' }])]) expect(coz(t)).toBeNull();
    expect(coz(P([sehpa, { ...sehpa, r: null }]))!.els).toHaveLength(1);
  });
  it('uygulamanın çizdiği her tür geçer', async () => { const a = await uyg(), z = { L: 'eskiz' }; for (const e of [{ k: 'stroke', m: 'kalem', col: '#000', w: 1, p: [0, 0, 0.5, 5, 5, 0.5] }, { k: 'line', col: '#000', w: 1, p: [[0, 0], [1, 1]] }, { k: 'wall', t: 10, p: [[0, 0], [1, 1]] }, { k: 'area', name: '', col: '#000', p: [[0, 0], [1, 1], [2, 0]] }, { k: 'dim', a: [0, 0], b: [1, 1], off: 5 }, { k: 'note', at: [0, 0], t: 'a', s: 12, col: '#000' }, { k: 'img', hash: 'h', at: [0, 0], w: 1, h: 1, r: 0, op: 1 }]) a.add({ ...z, ...e } as any); const l = [...a.hepsi.filter((e) => e.k !== 'furn'), ...a.hepsi.filter((e) => e.k === 'furn').slice(0, 2)]; expect(coz(P(l))!.els).toHaveLength(l.length); });
});
