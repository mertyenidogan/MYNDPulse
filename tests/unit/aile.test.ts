import { describe, expect, it } from 'vitest';
import { AILELER, boyaOturt, boyYazi, cevir, komsu, kose } from '../../src/core/aile';
import { applyAi, parseAi } from '../../src/core/ai';
import { boxOf, girme } from '../../src/core/geom';
import { item } from '../../src/core/tefris';
import { emptyBase, type BaseModel, type El, type Furn } from '../../src/core/types';

const F = (f: string, o: Partial<Furn> = {}): Furn => ({ id: 'a', c: '1', k: 'furn', L: 'tefris', z: 1, f, at: [0, 0], r: 0, w: item(f)?.w ?? 100, d: item(f)?.d ?? 60, ...o }) as Furn;
const oda = (w: number, d: number): BaseModel => { const b = emptyBase('Zemin', 't'), x = w / 2 + 10, y = d / 2 + 10, k: [number, number][] = [[-x, -y], [x, -y], [x, y], [-x, y]]; b.walls = k.map((a, i) => ({ guid: 'w' + i, a, b: k[(i + 1) % 4], t: 20 })); return b; };
const buyut = (f: Furn, els: El[] = [f], base: BaseModel | null = null) => cevir(f, komsu(f, 1, els)!, els, base);

describe('tefriş aileleri', () => {
  it('her boy kütüphanede var, boylar biçim içinde küçükten büyüğe gider', () => {
    for (const a of AILELER) for (const b of a.b) b.u.forEach((u, i) => { expect(item(u.f), u.f).toBeTruthy(); expect(u.w > 0 && u.d > 0).toBe(true); if (i) expect(u.w, `${a.id} ${b.ad} ${u.et}`).toBeGreaterThanOrEqual(b.u[i - 1].w); });
  });
  it('ikili koltuk üçlü olur: arkası duvarda, BIM kimliği yerinde, eski adı düşer', () => {
    const f = F('koltuk-ikili', { at: [0, 55], ref: 'G1', lab: 'İkili koltuk krem', d: 95 }), { yeni } = buyut(f);
    expect(yeni).toMatchObject({ f: 'koltuk-uclu', w: 220, d: 95, ref: 'G1', id: 'a' }); expect(yeni.lab).toBeUndefined(); expect(yeni.at[1] + yeni.d / 2).toBeCloseTo(55 + 95 / 2); expect(yeni.at[0]).toBe(0);
    expect(boyYazi(yeni, [])).toBe('3 kişi'); expect(komsu(F('koltuk-dortlu'), 1, [])).toBeNull(); expect(komsu(F('koltuk-tekli'), -1, [])).toBeNull();
  });
  it('dönmüş nesnede de arka kenar oynamaz', () => {
    for (const r of [90, 180, 270, 33]) { const f = F('koltuk-ikili', { r }), y = buyut(f).yeni, arka = (e: Furn) => { const k = kose(e); return [(k[2][0] + k[3][0]) / 2, (k[2][1] + k[3][1]) / 2]; }; const a = arka(f), b = arka(y); expect(b[0]).toBeCloseTo(a[0], 0); expect(b[1]).toBeCloseTo(a[1], 0); }
  });
  it('köşeye yaslı koltuk boş tarafa uzar, duvara girmez; küçülürken köşede kalır', () => {
    const b = oda(500, 400), f = F('koltuk-ikili', { at: [-250 + 82.5, 155] }), { yeni, sikisik } = buyut(f, [f], b);
    expect(sikisik).toBe(0); expect(boxOf(kose(yeni))[0]).toBeCloseTo(-250, 0); expect(boxOf(kose(yeni))[3]).toBeCloseTo(200, 0);
    const k = cevir(yeni, komsu(yeni, -1, [yeni])!, [yeni], b).yeni; expect(k.w).toBe(165); expect(boxOf(kose(k))[0]).toBeCloseTo(-250, 0);
  });
  it('yan tefrişe çarpmayan tarafı seçer, sığmazsa kaç cm çakıştığını söyler', () => {
    const f = F('koltuk-ikili'), komodin = F('komodin', { id: 'k', at: [82.5 + 25, 0] }); const y = buyut(f, [f, komodin]); expect(y.sikisik).toBe(0); expect(girme(kose(y.yeni), kose(komodin))).toBeLessThan(1);
    const dar = oda(170, 300); expect(buyut(F('koltuk-ikili'), [], dar).sikisik).toBeGreaterThan(15);
  });
  it('L koltuğun iç boşluğundaki sehpa çakışma sayılmaz', () => {
    const f = F('koltuk-uclu'), sehpa = F('sehpa', { id: 's', at: [40, -110], w: 110, d: 60 }), kose5 = AILELER[0].b[1].u[1]; expect(cevir(f, kose5, [f, sehpa], null).sikisik).toBe(0); expect(cevir(f, kose5, [f, { ...sehpa, at: [-90, -110] }], null).sikisik).toBeGreaterThan(10);
  });
  it('dört kişilik masa altı kişilik olur, ortası yerinde kalır', () => {
    const f = F('masa-4', { at: [300, 200] }), y = buyut(f).yeni; expect(y).toMatchObject({ f: 'masa-6', at: [300, 200], w: 236, d: 166 });
    const yuv = AILELER.find((a) => a.id === 'yemek')!.b[2].u.find((u) => u.n === 6)!; expect(cevir(y, yuv, [y], null).yeni).toMatchObject({ f: 'yuvarlak-6', w: 206, d: 206 });
  });
  it('BIM’den sandalyesi ayrı gelen masa: çevresindeki sandalyeler sayılır ve masaya katılır', () => {
    const f = F('masa-6', { w: 140, d: 80, ref: 'M' }), s = [[-35, 55], [35, 55], [-35, -55], [35, -55]].map((at, i) => F('sandalye', { id: 's' + i, at: at as [number, number] })), uzak = F('sandalye', { id: 'u', at: [400, 0] }), els = [f, ...s, uzak];
    expect(boyYazi(f, els)).toBe('4 kişi'); const c = cevir(f, komsu(f, 1, els)!, els, null); expect(c.yeni.f).toBe('masa-6'); expect(c.yeni.w).toBe(236); expect(c.yeni.ref).toBe('M'); expect(c.silinen.map((x) => x.id)).toEqual(['s0', 's1', 's2', 's3']);
  });
  it('dolap ve kapı ölçüyle büyür; elle değişmiş ölçüden sonraki gerçek boya gider', () => {
    expect(komsu(F('gardirop', { w: 200 }), 1, [])!.w).toBe(225); expect(komsu(F('gardirop', { w: 200 }), -1, [])!.w).toBe(180); expect(boyYazi(F('pencere', { w: 133 }), [])).toBe('133 cm');
    const k = cevir(F('kapi', { d: 15, r: 90 }), komsu(F('kapi'), 1, [])!, [], oda(300, 300)).yeni; expect(k).toMatchObject({ w: 100, d: 15, at: [0, 0] });
  });
  it('tutamaçla genişleyen koltuk en yakın kişi sayısına oturur, dolap yalnız uzar', () => {
    const f = F('koltuk-ikili'); expect(boyaOturt(f, { ...f, w: 215 }).f).toBe('koltuk-uclu'); expect(boyaOturt(f, { ...f, w: 175 }).f).toBe('koltuk-ikili'); expect(boyaOturt(f, { ...f, w: 290 }).f).toBe('koltuk-dortlu'); expect(boyaOturt(f, { ...f, d: 100 }).f).toBe('koltuk-ikili');
    const g = F('gardirop'); expect(boyaOturt(g, { ...g, w: 270 })).toEqual({ ...g, w: 270 });
  });
  it('AI bir nesneyi yerinde başka tefrişe çevirebilir', () => {
    const f = F('koltuk-uclu', { id: 'abcdef', at: [0, 55], ref: 'G', lab: 'eski ad' }), [p] = parseAi('```json\n' + JSON.stringify({ format: 'mynd-eskiz-oneri', version: 1, proposals: [{ title: 't', ops: [{ op: 'move', id: 'abcdef', item: 'koltuk-ikili' }, { op: 'move', id: 'abcdef', item: 'olmayan' }] }] }) + '\n```');
    const r = applyAi([f], p, null), y = r.els[0] as any; expect(y).toMatchObject({ f: 'koltuk-ikili', w: 165, ref: 'G', at: [0, 55] }); expect(y.lab).toBeUndefined(); expect(r.warnings.length).toBe(1);
  });
});
