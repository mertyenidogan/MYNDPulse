import { describe, expect, it } from 'vitest';
import { aiMd, aiText } from '../../src/core/ai';
import { aydDuzlemi, aydRef, ayniBakis, cizimKutusu, degenler, gozu, kamera, ornekle } from '../../src/core/aydinger';
import { bimDelta } from '../../src/core/bim';
import { packStroke } from '../../src/core/geom';
import { isinKes, modelKur, uzaya, V, yuzeyKimligi, yuzeyOzetleri, ZEMIN } from '../../src/core/hacim';
import { emptyBase, type BaseModel, type El, type Kam, type XY, type XYZ, type Yuzey } from '../../src/core/types';
import { Kamera } from '../../src/uc/kamera';

const yakin = (a: readonly number[], b: readonly number[], n = 4) => { expect(a).toHaveLength(b.length); a.forEach((v, i) => expect(v).toBeCloseTo(b[i], n)); };
const oda = (): BaseModel => ({ ...emptyBase('Kat', 'test'), walls: [{ guid: 'g', a: [0, 0], b: [400, 0], t: 20 }, { guid: 'k', a: [0, 300], b: [400, 300], t: 20 }], rooms: [{ guid: 'r', name: 'Salon', outline: [[0, 10], [400, 10], [400, 290], [0, 290]] }] });
const el = (o: object) => ({ id: 'x', c: [1, 'a'], L: 'eskiz', z: 1, ...o }) as unknown as El;
const kam: Kam = { t: [200, 150, 100], yaw: -Math.PI / 2, pitch: 0.2, r: 1400, fov: 38, en: 1.5 };
const kur = () => { const k = Object.assign(new Kamera(), { w: 1200, h: 800 }); k.koy({ t: kam.t, yaw: kam.yaw, pitch: kam.pitch, r: kam.r, fov: (kam.fov * Math.PI) / 180 }); return k; };

describe('aydınger kamerası', () => {
  it('kâğıt düzlemi kameranın baktığı düzlemdir', () => { const k = kur(), d = aydDuzlemi(kam); yakin(d.u, k.sag); yakin(d.v, k.ust); yakin(gozu(kam), k.goz3); });
  it('kâğıt büyüyüp kayınca ışın, ekran ve yama birlikte gider; tutulan nokta yerinde kalır', () => {
    const k = kur(), d = aydDuzlemi(kam), tut: XY = [900, 200], once = isinKes(k.goz3, k.isin(tut).y, d)!.p; k.kagit(2.5, tut); yakin(isinKes(k.goz3, k.isin(tut).y, d)!.p, once, 3); k.kagit(1, tut, 35, -20); yakin(k.ekran(uzaya(d, once))!, [935, 180], 3);
    for (const p of [[0, 0, 0], [350, 290, 200]] as XYZ[]) { const s = k.ekran(p)!, { o, y } = k.isin(s); yakin(V.art(o, y, V.ic(V.cik(p, o), y)), p, 3); } const q: XY = [40, -25], m = k.yama(d, q)!, s = k.ekran(uzaya(d, q))!; yakin([m[0] * q[0] + m[2] * q[1] + m[4], m[1] * q[0] + m[3] * q[1] + m[5]], s, 2); k.kagitDuz(); yakin(k.ekran(kam.t)!, [600, 400]);
  });
  it('kâğıt ekrandan kaçmaz', () => { const k = kur(); for (let i = 0; i < 60; i++) k.kagit(1.3, [0, 0], 500, 500); expect(k.mk).toBe(16); k.kagitDuz(); for (let i = 0; i < 60; i++) k.kagit(1, [0, 0], 500, 0); expect(k.by[0]).toBeLessThan(1200); });
  it('aynı bakış tam turdan ve kesit sırasından etkilenmez', () => { expect(ayniBakis(kam, { ...kam, yaw: kam.yaw + 2 * Math.PI, kesit: [] })).toBe(true); expect(ayniBakis({ ...kam, kesit: ['a', 'b'] }, { ...kam, kesit: ['b', 'a'] })).toBe(true); expect(ayniBakis(kam, { ...kam, goz: 1 })).toBe(false); expect(ayniBakis(kam, { ...kam, r: 1500 })).toBe(false); });
  it('gölgesi, duvar boyu ya da dilimi değişen açı yeni bakıştır', () => {
    const g: Kam = { ...kam, gun: [172, 960] }; expect(ayniBakis(kam, g)).toBe(false); expect(ayniBakis(g, { ...g, gun: [172, 965] })).toBe(false); expect(ayniBakis(g, { ...g, gun: [172, 960] })).toBe(true);
    expect(ayniBakis(kam, { ...kam, tam: 0 })).toBe(true); expect(ayniBakis(kam, { ...kam, tam: 1 })).toBe(false); expect(ayniBakis({ ...kam, goz: 1 }, { ...kam, goz: 1, tam: 1 })).toBe(true);
    expect(ayniBakis({ ...kam, kesit: ['a'] }, { ...kam, kesit: ['a'], dilim: 1 })).toBe(true); expect(ayniBakis({ ...kam, kesit: ['a', 'b'] }, { ...kam, kesit: ['a', 'b'], dilim: 1 })).toBe(false);
  });
});

describe('aydınger çizimi dışarı', () => {
  // Güney duvarının dış yüzündeki iki nokta, kâğıda gözden izdüşürülür
  const m = modelKur(oda(), [], { h: 280, kes: 0 }), D = aydDuzlemi(kam), g = gozu(kam), at = (w: XYZ): XY => isinKes(g, V.bir(V.cik(w, g)), D)!.p, id = yuzeyKimligi(aydRef('b1'), 0), Y: Yuzey = { id, k: 'yuzey', c: [1, 'a'], ad: 'Bakış 1', ref: aydRef('b1'), o: D.o, u: D.u, v: D.v, kam };
  const a = at([100, -10, 120]), b = at([300, -10, 120]), els = [el({ id: 'cizgi1aa', k: 'line', yz: id, col: '#D7262B', w: 2, p: [a, b] }), el({ id: 'alan1aaa', k: 'area', yz: id, name: 'Saçak', col: '#1F5FBF', p: [at([100, -10, 180]), at([300, -10, 180]), at([300, -10, 230]), at([100, -10, 230])] }), el({ id: 'cizim1aa', k: 'stroke', yz: id, m: 'kalem', col: '#1E1E1E', w: 2, p: packStroke([{ x: a[0], y: a[1], p: 0.5 }, { x: b[0], y: b[1], p: 0.5 }]) })];
  const ozet = yuzeyOzetleri(m, [Y], els, () => 'Salon').map((y) => ({ ...y, degen: new Map(y.els.map((e) => [e.id, degenler(m, kam, e)])) })), meta = { project: 'P', code: 'K', sheet: 'Zemin', proposal: 'A', revision: 'R01', at: '2026-12-29', status: 'taslak', istek: 'Bak', adet: 1 };
  it('çizginin ardındaki yüzü ve değdiği yeri bulur', () => { const [q] = degenler(m, kam, els[0]); expect(q).toMatchObject({ kim: 'b:g', yuz: 'a' }); yakin(q.a, [100, -10, 120], 0); yakin(q.b, [300, -10, 120], 0); });
  it('boşluğa çizilen hiçbir yüze değmez, yere bakan zemine değer', () => { expect(degenler(m, kam, el({ k: 'line', p: [at([0, 5000, 3000]), at([400, 5000, 3000])] }))).toEqual([]); const [z] = degenler(m, kam, el({ k: 'line', p: [at([100, -300, 0]), at([300, -300, 0])] })); expect(z.kim).toBe('zemin'); void ZEMIN; });
  it('kopuk sayılmaz, odası yoktur, kamerasını taşır', () => { expect(ozet).toHaveLength(1); expect(ozet[0].kopuk).toBeUndefined(); expect(ozet[0]).toMatchObject({ yuz: 'bakış', mekan: '', kam }); });
  it('AI metni kamerayı, ışın kuralını ve ardındaki BIM nesnesini söyler; ölçü uydurmaz', () => { const t = aiText(meta, oda(), [], ozet); expect(t).toContain('üstüne serilmiş aydınger kâğıtları (1)'); expect(t).toContain(`Aydınger [${ozet[0].no}] Bakış 1 · E [${gozu(kam).map(Math.round).join(',')}] · O [200,150,100]`); expect(t).toMatch(/ardında .*\(BIM g\) \[100,-10,120\]–\[300,-10,120\]/); expect(t).toContain('ALAN · “Saçak”'); expect(t).not.toMatch(/ALAN · [\d.,]+ m2/); expect(t).not.toContain('Yüzeylere çizilen'); });
  it('md dosyası aydıngeri ayrı bölümde, makineye okunur yazar', () => { const t = aiMd(meta, oda(), [], ozet); expect(t).toContain('## Bakışa aydınger (1)'); const j = JSON.parse(/"aydingerler"[\s\S]*?```/.test(t) ? t.split('```').find((x) => x.includes('"aydingerler"'))!.replace(/^json\n/, '') : '{}'); const y = j.aydingerler[0]; expect(y.isaretler).toHaveLength(3); expect(y.isaretler[0].ardinda[0]).toMatchObject({ bim: 'g', en_az: [100, -10, 120], en_cok: [300, -10, 120] }); });
  it('BIM farkı bakışı ve ardındaki elemanı verir', () => { const [s] = (bimDelta(oda(), [], meta, ozet) as any).sketches; expect(s.view).toMatchObject({ target: [200, 150, 100], fov: 38, aspect: 1.5 }); yakin(s.view.eye, gozu(kam), 0); expect(s.behind.cizgi1aa[0]).toMatchObject({ guid: 'g', face: 'a', min: [100, -10, 120] }); expect(s.lost).toBeUndefined(); });
  it('kamera kaydı bakıştan yalnız kameraya ait olanı alır', () => { expect(kamera({ ...kam, goz: 1, kesit: [], id: 'x', ad: 'B' } as any)).toEqual({ ...kam, goz: 1 }); });
  it('örnekleme kapalı şekli kapatır, kutu çizimi sarar', () => { const k = el({ k: 'area', p: [[0, 0], [10, 0], [10, 10], [0, 10]] }), l = ornekle(k, 41); yakin(l[0], l.at(-1)!); expect(cizimKutusu([k])).toEqual([0, 0, 10, 10]); });
});
