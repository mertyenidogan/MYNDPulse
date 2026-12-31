import { describe, expect, it } from 'vitest';
import { ARA, anahtar, ayir, dagit, digerli, duzenOku, gorulenler, grupBoy, ilkDuzen, KEN, otur, projeyeGore, sirala, SUTUN, tureGore, turBul, yeniMi, yerlestir, zamanaGore, type Duzen, type Oge } from '../../src/masa/duzen';
import { olc } from '../../src/masa/ikon';
import { projeOku } from '../../src/sablon';
import { denemeDoluMasa, denemeProjeleri } from '../../src/veri';

const simdi = +new Date('2027-01-11T14:00'), P = denemeProjeleri(simdi).map(projeOku), M = denemeDoluMasa(simdi), o = (ad: string, tur: Oge['tur'] = 'dosya', saat = 1): Oge => ({ ad, yol: 'C:\\Masa\\' + ad, tur, boy: 1, zaman: simdi - saat * 36e5 });
const adlar = (d: Duzen, l: Oge[]) => Object.fromEntries([...dagit(d, l, P, simdi)].map(([id, x]) => [d.gruplar.find((g) => g.id === id)!.ad, x.map((y) => y.ad)]));

describe('gruplama', () => {
  it('uzantıdan türü bilir', () => { for (const [a, t] of [['a.DWG', 'cizim'], ['a.bak', 'cizim'], ['b.pdf', 'belge'], ['c.JPG', 'gorsel'], ['d.zip', 'diger'], ['kurulum.exe', 'program'], ['adsız', 'diger']] as const) expect(turBul(o(a)), a).toBe(t); expect(turBul(o('x.dwg', 'klasor'))).toBe('klasor'); expect(turBul(o('x.lnk', 'kisayol'))).toBe('program'); });
  it('masadaki her öğe tam bir gruptadır, hiçbiri kaybolmaz', () => { for (const g of [tureGore(M), projeyeGore(M, P), zamanaGore(M), []].map(digerli)) { const d = { ...ilkDuzen(M), gruplar: g }, l = [...dagit(d, M, P, simdi).values()].flat(); expect(l.length).toBe(M.length); expect(new Set(l.map((x) => x.yol)).size).toBe(M.length); } });
  it('tek öğelik türler Diğer’de toplanır', () => { const l = [o('a.dwg'), o('b.dwg'), o('c.pdf'), o('d.png'), o('e', 'klasor'), o('f.lnk', 'kisayol')]; expect(adlar({ ...ilkDuzen(l) }, l)).toEqual({ Programlar: ['f.lnk'], Çizimler: ['a.dwg', 'b.dwg'], Diğer: ['c.pdf', 'd.png', 'e'] }); });
  it('boş masada da bir grup vardır', () => { expect(duzenOku('bozuk', []).gruplar.length).toBe(1); expect(duzenOku('{"surum":1}', M).gruplar.length).toBeGreaterThan(3); });
  it('projeye göre: adından anlaşılanlar proje adı altında', () => { const y = adlar({ ...ilkDuzen(M), gruplar: projeyeGore(M, P) }, M); expect(y['Sahil Konutları']).toContain('SHL_Cephe_Son_V8.skp'); expect(y['Kütüphane']).toContain('302_KTP_M_ALT_2_20270108 Model.pdf'); expect(y['Programlar']!.length).toBe(13); expect(y['Diğer']).toContain('Yazı Tipleri.zip'); });
  it('elle konan yerinde kalır, grubu silinince kurala döner', () => { const l = [o('a.dwg'), o('b.dwg'), o('c.pdf'), o('d.pdf')], d = ilkDuzen(l), belge = d.gruplar.find((g) => g.ad === 'Belgeler')!; d.oge = { [anahtar(l[0]!)]: belge.id }; expect(adlar(d, l)['Belgeler']).toEqual(['a.dwg', 'c.pdf', 'd.pdf']); d.gruplar = d.gruplar.filter((g) => g !== belge); expect(adlar(d, l)).toEqual({ Çizimler: ['a.dwg', 'b.dwg'], Diğer: ['c.pdf', 'd.pdf'] }); });
  it('gizlenen öğe hiçbir grupta görünmez', () => { const d = ilkDuzen(M); d.gizli = [anahtar(M[13]!)]; expect([...dagit(d, M, P, simdi).values()].flat().some((x) => x === M[13])).toBe(false); });
  it('ilk açılışta hiçbir şey yeni değildir, sonradan gelen bir gün yenidir', () => { const d = ilkDuzen(M), y = o('Gelen.dwg'); expect(M.some((x) => yeniMi(d, x, simdi))).toBe(false); expect(gorulenler(d, M, simdi)).toBe(null); d.gorulen = gorulenler(d, [...M, y], simdi)!; expect(yeniMi(d, y, simdi)).toBe(true); expect(yeniMi(d, y, simdi + 25 * 36e5)).toBe(false); });
  it('elle sıra korunur, sırası olmayan sona eklenir', () => { const l = [o('a.x'), o('b.x'), o('c.x')]; expect(sirala(l, { sirala: 'elle', sira: ['c.x', 'a.x'] }).map((x) => x.ad)).toEqual(['c.x', 'a.x', 'b.x']); });
});
describe('yerleşim', () => {
  const kes = (a: { x: number; y: number; en: number; boy: number }, b: typeof a) => a.x < b.x + b.en && a.x + a.en > b.x && a.y < b.y + b.boy && a.y + a.boy > b.y;
  it.each([[3440, 1392], [1920, 1032], [1512, 900], [1280, 672]])('%i × %i: gruplar üst üste ve panelin altına gelmez, ekrandan taşmaz', (en, boy) => {
    const d = ilkDuzen(M), n = dagit(d, M, P, simdi), boylar = Object.fromEntries(d.gruplar.map((g) => [g.id, grupBoy(g, n.get(g.id)!.length, { en: SUTUN, boy: 0 })])), engel = [{ x: 24, y: 24, en: 400, boy: 600 }, { x: en - 544, y: 24, en: 520, boy: boy - 60 }], y = yerlestir(d.gruplar, boylar, { en, boy }, en > 1300 ? engel : []); const l = d.gruplar.map((g) => ({ ...y[g.id]!, boy: boylar[g.id]! }));
    for (const [i, a] of l.entries()) { expect(a.x).toBeGreaterThanOrEqual(KEN); expect(a.x + a.en).toBeLessThanOrEqual(en); if (en > 1900) for (const b of [...l.slice(i + 1), ...engel]) expect(kes(a, b), JSON.stringify([a, b])).toBe(false); }
  });
  it('büyüyen grup altındakini iter', () => { const y = ayir([{ id: 'a', yer: { x: 0, y: 0, en: 300, boy: 0 }, boy: 400 }, { id: 'b', yer: { x: 10, y: 200, en: 300, boy: 0 }, boy: 100 }, { id: 'c', yer: { x: 400, y: 200, en: 300, boy: 0 }, boy: 100 }], 1000); expect(y).toEqual({ a: 0, b: 412, c: 200 }); });
  it('taşırken komşunun kenarına oturur, masadan çıkmaz', () => { const m = { en: 1900, boy: 1000 }; expect(otur(420, 33, 368, [{ x: 28, y: 28, en: 368, boy: 0 }], m)).toEqual({ x: 28 + 368 + ARA, y: 28 }); expect(otur(-90, 5000, 368, [], m)).toEqual({ x: 0, y: 956 }); });
  it('yazı rengi arkasına göre; yarısı açık yarısı koyu ise altına gölge gelir', () => {
    const v = new Float32Array(100), k = { en: 10, boy: 10, v }, r = { x: 0, y: 0, en: 100, boy: 100 }, m = { en: 100, boy: 100 }, bak = (f: (x: number) => number) => { for (let i = 0; i < 100; i++) v[i] = f(i % 10); const { ton, karisik } = olc(k, r, m); return [ton, karisik]; };
    expect(bak(() => .04)).toEqual(['acik', false]); expect(bak(() => .7)).toEqual(['koyu', false]); expect(bak((x) => (x < 5 ? .04 : .7))[1]).toBe(true); expect(bak((x) => (x < 1 ? .5 : .05))).toEqual(['acik', false]); expect(bak(() => .22)).toEqual(['acik', false]); expect(olc(null, r, m).ton).toBe('acik');
  });
});
