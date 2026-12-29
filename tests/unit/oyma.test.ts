import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { aiMd, aiText } from '../../src/core/ai';
import { bimDelta, parseBim } from '../../src/core/bim';
import { area, packStroke } from '../../src/core/geom';
import { isabet, modelKur, normal, uzaya, V, yuzeyOzetleri, type Model } from '../../src/core/hacim';
import { kesModel } from '../../src/core/kesit';
import { gorunusTam } from '../../src/core/gorunus';
import { basit, poligonu } from '../../src/core/serit';
import type { Area, BaseModel, El, Stroke, XY, XYZ, Yuzey } from '../../src/core/types';

const ORNEK = () => parseBim(JSON.parse(readFileSync('ornekler/ornek-yapi.mynd-bim.json', 'utf8'))).levels[0].model;
/** 6 m uzunluğunda, 20 cm kalın tek duvar; a yüzü y = -10'da, dışarı (-y) bakar */
const duvar = (): BaseModel => ({ ...ORNEK(), solids: undefined, walls: [{ guid: 'w', a: [0, 0], b: [600, 0], t: 20 }], openings: [], columns: [], stairs: [], rooms: [], furniture: [] }) as unknown as BaseModel;
const yuzey = (o: object = {}): Yuzey => ({ id: 'y', k: 'yuzey', c: [1, 'a'], ad: 'Duvar', ref: 'b:w|a', o: [0, -10, 0], u: [1, 0, 0], v: [0, 0, 1], ...o }) as unknown as Yuzey;
const alan = (id: string, p: XY[], h: number, o: object = {}) => ({ id, c: [1, 'a'], L: 'eskiz', z: 1, k: 'area', col: '#D7262B', name: '', p, h, yz: 'y', ...o }) as unknown as Area;
const kare = (x0: number, y0: number, x1: number, y1: number): XY[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], kur = (els: El[], o: object = {}) => modelKur(duvar(), els, { h: 300, kes: 0, yuzeyler: [yuzey()], ...o });
const alani = (m: Model, key: string) => m.yuz.filter((y) => y.key === key && !y.gizli).reduce((t, y) => t + y.parca.reduce((s, p) => s + area(p), 0), 0), vur = (m: Model, x: number, z: number) => isabet(m, [x, -500, z], [0, 1, 0]);
const yildiz: XY[] = Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5, r = i % 2 ? 30 : 70; return [300 + r * Math.cos(a), 150 + r * Math.sin(a)]; }), daire: XY[] = Array.from({ length: 24 }, (_, i) => [300 + 60 * Math.cos((i * Math.PI) / 12), 150 + 60 * Math.sin((i * Math.PI) / 12)]);

describe('niş ve boşluk', () => {
  it('niş duvarın yüzünü oyar: yüz delinir, dip ve yanlar içeride kalır', () => {
    const m = kur([alan('n', kare(200, 80, 320, 200), -12)]); expect(alani(m, 'b:w|a')).toBeCloseTo(600 * 300 - 120 * 120, 0); expect(alani(m, 'b:w|b')).toBeCloseTo(600 * 300, 0); expect(alani(m, 'e:n|ust')).toBeCloseTo(120 * 120, 0);
    const d = vur(m, 260, 140)!; expect(d.yuz.key).toBe('e:n|ust'); expect(d.t).toBeCloseTo(500 - 10 + 12, 3); expect(vur(m, 100, 140)!.t).toBeCloseTo(490, 3); expect(d.yuz.ad).toBe('Niş');
    // Yan yüzler oyuğun içine bakar
    for (const y of m.yuz.filter((q) => /^e:n\|y/.test(q.key))) { const p = y.parca[0], o = uzaya(y.d, [p.reduce((t, q) => t + q[0], 0) / p.length, p.reduce((t, q) => t + q[1], 0) / p.length]); expect(V.ic(normal(y.d), V.cik([260, -4, 140], o))).toBeGreaterThan(50); expect(o[1]).toBeCloseTo(-4, 3); } expect(m.oyuk).toHaveLength(1); expect(m.oyuk![0]).toMatchObject({ boydan: false, derin: 12, kim: ['b:w'], kalin: 20 });
  });
  it('kalınlığa ulaşınca iki yüz de açılır ve ışın arkaya geçer', () => {
    for (const h of [-20, -80]) { const m = kur([alan('n', yildiz, h)]), A = area(yildiz); expect(m.oyuk![0]).toMatchObject({ boydan: true, derin: 20 }); expect(alani(m, 'b:w|a')).toBeCloseTo(180000 - A, 0); expect(alani(m, 'b:w|b')).toBeCloseTo(180000 - A, 0); expect(m.bul.get('e:n|ust')).toBeUndefined(); expect(vur(m, 300, 150)).toBeNull(); expect(vur(m, 60, 150)!.yuz.key).toBe('b:w|a'); expect(m.yuz.filter((y) => /^e:n\|y/.test(y.key))).toHaveLength(10); }
  });
  it('kendisine çizilen yüzeyin düzlemi yerinde kalır', () => { const a = kur([]).bul.get('b:w|a')!, b = kur([alan('n', yildiz, -20)]).bul.get('b:w|a')!; expect(b.d).toEqual(a.d); });
  it('yuvarlak niş dilim çizgisi göstermez', () => { const m = kur([alan('n', daire, -12)]); expect(m.kenar.filter((k) => k.id === 'e:n' && Math.abs(k.a[1] - k.b[1]) > 5)).toHaveLength(0); expect(alani(m, 'e:n|ust')).toBeCloseTo(area(daire), 0); });
  it('üst üste binen iki niş birleşir: arada zar kalmaz', () => {
    const m = kur([alan('n', kare(200, 100, 300, 200), -12), alan('k', kare(260, 140, 360, 240), -12)]); expect(alani(m, 'b:w|a')).toBeCloseTo(180000 - (20000 - 40 * 60), 0); const iz: XYZ[] = [[230, -4, 150], [340, -4, 180]], y = V.bir(V.cik(iz[1], iz[0])), h = isabet(m, iz[0], y); expect(!h || h.t > V.boy(V.cik(iz[1], iz[0]))).toBe(true);
  });
  it('duvarın kenarından taşan niş yalnız duvarın dolu yerinde yan yüz bırakır', () => { const m = kur([alan('n', kare(560, 250, 700, 400), -12)]); expect(alani(m, 'b:w|a')).toBeCloseTo(180000 - 40 * 50, 0); expect(m.yuz.filter((y) => /^e:n\|y/.test(y.key))).toHaveLength(2); expect(alani(m, 'e:n|ust')).toBeCloseTo(40 * 50, 0); });
  it('kütlenin yüzü de oyulur, kütleyle birlikte taşınır', () => {
    for (const x of [0, 250]) { const k = alan('k', kare(x, -400, x + 100, -300), 200, { yz: undefined }), y = (() => { const m = modelKur(null, [alan('k', kare(0, -400, 100, -300), 200, { yz: undefined })], { h: 300, kes: 0 }), f = m.yuz.find((q) => q.key.startsWith('e:k|') && normal(q.d)[1] < -0.9)!; return yuzey({ ref: f.key, o: f.d.o, u: f.d.u, v: f.d.v }); })();
      const m = modelKur(null, [alan('n', kare(30, 50, 70, 120), -100), k], { h: 300, kes: 0, yuzeyler: [y] }); expect(m.oyuk![0]).toMatchObject({ boydan: true, derin: 100, kim: ['e:k'] }); expect(isabet(m, [x + 50, -900, 80], [0, 1, 0])).toBeNull(); expect(isabet(m, [x + 10, -900, 80], [0, 1, 0])!.yuz.key).toBe(y.ref); }
  });
  it('BIM gövdesinin yüzü önbellekte bozulmaz', () => {
    const b = ORNEK(), m0 = modelKur(b, [], { h: 300, kes: 0 }), f = m0.yuz.filter((y) => /^b:.*\|[ab]$/.test(y.key) && !y.gizli && y.parca.length).sort((p, q) => q.parca.reduce((t, r) => t + area(r), 0) - p.parca.reduce((t, r) => t + area(r), 0))[0], us = f.parca[0].map((q) => q[0]), o = (Math.min(...us) + Math.max(...us)) / 2, vs = f.parca[0].map((q) => q[1]), v = (Math.min(...vs) + Math.max(...vs)) / 2, y = yuzey({ ref: f.key, o: f.d.o, u: f.d.u, v: f.d.v }), once = alani(m0, f.key);
    const m = modelKur(b, [alan('n', kare(o - 8, v - 8, o + 8, v + 8), -5)], { h: 300, kes: 0, yuzeyler: [y] }); expect(alani(m, f.key)).toBeCloseTo(once - 256, 0); expect(alani(modelKur(b, [], { h: 300, kes: 0 }), f.key)).toBeCloseTo(once, 3);
  });
  it('altında yüz kalmayan niş kutu olarak durur, kaybolmaz', () => { const m = kur([alan('n', kare(900, 80, 1000, 180), -12)]); expect(m.oyuk).toBeUndefined(); expect(m.bul.get('e:n|ust')).toBeDefined(); });
  it('kesitte oyuk boş kalır, yüzeyden çıkan kütle dolar', () => {
    const K = (els: El[]) => { const m = kesModel(kur(els), [{ id: 'q', ad: 'A', o: [260, 0, 0], n: [-1, 0, 0] }], false), S = (s: string) => m.yuz.filter((y) => y.key.startsWith('k:') && y.s === s).reduce((t, y) => t + y.parca.reduce((a, p) => a + area(p), 0), 0); return [S('kesit'), S('kutle')]; };
    expect(K([])[0]).toBeCloseTo(20 * 300, 0); expect(Math.abs(K([alan('n', kare(200, 80, 320, 200), -12)])[0] - (6000 - 12 * 120))).toBeLessThan(10); expect(K([alan('n', kare(200, 80, 320, 200), -20)])[0]).toBeCloseTo(6000 - 20 * 120, 0); expect(K([alan('n', kare(200, 80, 320, 200), 30)])).toEqual([expect.closeTo(6000, 0), expect.closeTo(3600, 0)]);
  });
  it('görünüşte boşluğun kenarı çizilir', () => { const d = { o: [0, -200, 0] as XYZ, u: [1, 0, 0] as XYZ, v: [0, 0, 1] as XYZ }, say = (els: El[]) => { const g = gorunusTam(kur(els), d); return [...g.kalin, ...g.cizgi, ...g.ince].filter(([a, b]) => [a, b].every((p) => p[0] > 199 && p[0] < 321 && p[1] > 79 && p[1] < 201)).length; }; expect(say([])).toBe(0); expect(say([alan('n', kare(200, 80, 320, 200), -20)])).toBeGreaterThanOrEqual(4); expect(say([alan('n', kare(200, 80, 320, 200), -12)])).toBeGreaterThanOrEqual(4); });
  it('yapay zekâ metni ve BIM dosyası nişi boşluktan ayırır', () => {
    const l = [alan('nis', kare(200, 80, 320, 200), -12), alan('bos', kare(400, 80, 460, 200), -20)], oz = yuzeyOzetleri(kur(l), [yuzey()], l, () => 'Salon'), meta = { project: 'P', code: '', sheet: 'S', proposal: 'A', revision: '', at: '', status: 'taslak', istek: '', adet: 1 } as any, t = aiText(meta, null, [], oz), md = aiMd(meta, null, [], oz);
    expect(oz[0].boydan).toEqual(['bos']); expect(t).toMatch(/NİŞ · yüzeyden 12 cm içeri/); expect(t).toMatch(/BOŞLUK · gövdeyi delip geçer, kalınlık 20 cm/); expect(md).toMatch(/Niş, 12 cm derin/); expect(md).toMatch(/Boydan boşluk/);
    const d = bimDelta(duvar(), [], meta, oz) as any; expect(d.sketches[0].items.map((i: any) => [i.kind, i.depth])).toEqual([['niche', 12], ['opening', 20]]);
    // Plandaki alan: kütlenin yüksekliği, nişin derinliği artıdır
    const pl = (bimDelta(duvar(), [alan('k', kare(0, 0, 50, 50), 90, { yz: undefined }), alan('n', kare(0, 0, 50, 50), -15, { yz: undefined }), alan('d', kare(0, 0, 50, 50), 0, { yz: undefined })], meta) as any).areas; expect(pl.map((q: any) => [q.height, q.depth])).toEqual([[90, undefined], [undefined, 15], [undefined, undefined]]);
  });
});

describe('kapalı çizgiden biçim', () => {
  const kalem = (p: XY[]) => ({ id: 's', c: [1, 'a'], L: 'eskiz', z: 1, k: 'stroke', m: 'kalem', col: '#111111', w: 3, p: packStroke(p.map(([x, y]) => ({ x, y, p: 0.5 }))) }) as unknown as Stroke;
  it('ucu başlangıcını aşan halka temiz kapanır', () => { const l = Array.from({ length: 80 }, (_, i): XY => { const a = (i / 79) * 2.06 * Math.PI, r = 150 + i * 0.12; return [r * Math.cos(a), r * Math.sin(a)]; }), p = poligonu(kalem(l)); expect(p.length).toBeGreaterThan(12); expect(p.length).toBeLessThan(80); expect(basit(p)).toHaveLength(p.length); expect(Math.abs(area(p) / (Math.PI * 154 * 154) - 1)).toBeLessThan(0.05); });
  it('sekiz çizilince büyük halka kalır', () => { const p = basit([[0, 0], [100, 100], [100, 0], [0, 100], [-60, 50]]); expect(basit(p)).toHaveLength(p.length); expect(area(p)).toBeGreaterThan(4000); });
  it('köşeli çizilen biçimin köşesi kalır', () => { const k = kare(0, 0, 300, 200), l = k.flatMap((a, i) => { const b = k[(i + 1) % 4]; return Array.from({ length: 20 }, (_, j): XY => [a[0] + ((b[0] - a[0]) * j) / 20, a[1] + ((b[1] - a[1]) * j) / 20]); }), p = poligonu(kalem([...l, [2, 1]])); expect(area(p)).toBeGreaterThan(300 * 200 * 0.97); for (const q of k.slice(1)) expect(Math.min(...p.map((r) => Math.hypot(r[0] - q[0], r[1] - q[1])))).toBeLessThan(6); });
});
