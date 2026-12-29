import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseBim } from '../../src/core/bim';
import { packStroke, unpackStroke } from '../../src/core/geom';
import { aynalama, cokla, hedefYuz, izi, karsiYer, katlari, oteleme, tekrar, uzayIzi, yansiyanlar, yapiOrtasi, type Cevre } from '../../src/core/coklu';
import { duzleme, modelKur, normal, otele, uzaya, V, yuzeyDuzlemi, ZEMIN, type Duzlem, type Model, type Yuz } from '../../src/core/hacim';
import { hatNok } from '../../src/core/hat';
import { butunYapi } from '../../src/core/govde';
import type { Area, BaseModel, BSolid, Dim, El, Furn, Hat, Line, Stroke, XY, XYZ, Yuzey } from '../../src/core/types';

const ORNEK = () => parseBim(JSON.parse(readFileSync('ornekler/ornek-yapi.mynd-bim.json', 'utf8'))).levels[0].model;
/** 6 × 4 m kutu yapı, 20 cm duvar; ön yüz y = -10'da */
const kutu = (): BaseModel => ({ ...ORNEK(), solids: undefined, openings: [], columns: [], stairs: [], rooms: [], furniture: [], walls: [{ guid: 'on', a: [0, 0], b: [600, 0], t: 20 }, { guid: 'arka', a: [600, 400], b: [0, 400], t: 20 }, { guid: 'sol', a: [0, 400], b: [0, 0], t: 20 }, { guid: 'sag', a: [600, 0], b: [600, 400], t: 20 }] }) as unknown as BaseModel;
const el = <T extends El>(o: object) => ({ id: 'e', c: [1, 'a'], L: 'eskiz', z: 4, col: '#D7262B', w: 2, ...o }) as unknown as T;
/** Uygulamanın yüzey kaydını taklit eder */
function cevre(m: Model): Cevre & { kayit: Map<string, Yuzey>; tut: (n: XYZ, w: XYZ, kay?: number) => string } {
  const kayit = new Map<string, Yuzey>(), yaz = (ref: string, d: Duzlem, kay: number) => { const id = `${ref}~${kay}`; if (!kayit.has(id)) kayit.set(id, { id, k: 'yuzey', c: [1, 'a'], ad: ref, ref, o: d.o, u: d.u, v: d.v, ...(kay ? { d: kay } : {}) } as unknown as Yuzey); return id; };
  const c = { m, kayit, duzlem: (yz?: string) => (yz ? yuzeyDuzlemi(m, kayit.get(yz)!) : ZEMIN), yuzey: (yz: string) => kayit.get(yz), gorunus: () => undefined, ac: (f: Yuz, kay: number) => yaz(f.key, f.d, kay), serbest: (n: XYZ, w: XYZ) => (n[2] > 0.99 && Math.abs(w[2]) < 0.1 ? undefined : yaz('s:' + n.join(), { o: w, u: V.bir([-n[1], n[0], 0]), v: [0, 0, 1] }, 0)), tut: (n: XYZ, w: XYZ, kay = 0) => { const f = hedefYuz(m, n, w)!; return yaz(f.key, f.d, kay); } }; return c;
}
const dunya = (c: Cevre, e: El) => uzayIzi(e, c.duzlem((e as El & { yz?: string }).yz)), kur = (b = kutu()) => { const m = modelKur(b, [], { h: 300, kes: 0 }); return { m, c: cevre(m) }; };
const pencere = (c: Cevre, yz: string, x: number, z = 100) => { const d = c.duzlem(yz)!; return el<Line>({ k: 'line', yz, closed: 1, p: ([[x, z], [x + 80, z], [x + 80, z + 120], [x, z + 120]] as XY[]).map(([a, b]) => duzleme(d, [a, -10, b])) }); };
const yakin = (a: XYZ[], b: XYZ[], t = 0.12) => { expect(a).toHaveLength(b.length); a.forEach((p, i) => p.forEach((v, k) => expect(Math.abs(v - b[i][k])).toBeLessThan(t))); };

describe('ayna ve tekrar', () => {
  it('yana tekrar aynı duvarın kaydında kalır', () => {
    const { m, c } = kur(), yz = c.tut([0, -1, 0], [100, -10, 150]), e = pencere(c, yz, 60), { l, dusen } = cokla([e], tekrar([1, 0, 0], 130, 3), c); expect(dusen).toBe(0); expect(l).toHaveLength(3); for (const [i, k] of l.entries()) { expect((k.e as Line).yz).toBe(yz); yakin(dunya(c, k.e), dunya(c, e).map((p) => [p[0] + 130 * (i + 1), p[1], p[2]])); } expect(c.kayit.size).toBe(1); expect(yapiOrtasi(m, [1, 0, 0])).toBeCloseTo(300, 0);
  });
  it('karşı cepheye aynalanan çizim arka duvarın dış yüzüne oturur', () => {
    const { m, c } = kur(), yz = c.tut([0, -1, 0], [100, -10, 150]), e = pencere(c, yz, 60), { l } = cokla([e], [aynalama([0, -1, 0], yapiOrtasi(m, [0, -1, 0]))], c, 80), k = l[0].e as Line; expect(k.yz).not.toBe(yz); const d = c.duzlem(k.yz)!; expect(V.ic(normal(d), [0, 1, 0])).toBeCloseTo(1, 6); yakin(dunya(c, k), dunya(c, e).map((p) => [p[0], 410, p[2]])); expect(k.closed).toBe(1);
  });
  it('yapı ortasına göre ayna sırayı ters çevirir, kalem çizgisi ve ölçü bozulmaz', () => {
    const { c, m } = kur(), yz = c.tut([0, -1, 0], [100, -10, 150]), d = c.duzlem(yz)!, x = (p: XYZ) => duzleme(d, p), s = el<Stroke>({ k: 'stroke', m: 'kalem', yz, p: packStroke([[80, 100], [120, 130], [150, 190]].map(([a, b], i) => ({ x: x([a, -10, b])[0], y: b, p: 0.2 + i * 0.3, e: 0 }))) }), o = el<Dim>({ k: 'dim', yz, a: x([50, -10, 90]), b: x([170, -10, 90]), off: 25 }), T = [aynalama([1, 0, 0], yapiOrtasi(m, [1, 0, 0]))], { l } = cokla([s, o], T, c, 4);
    yakin(dunya(c, l[0].e), [[520, -10, 100], [480, -10, 130], [450, -10, 190]]); expect(unpackStroke((l[0].e as Stroke).p).map((q) => +q.p.toFixed(1))).toEqual([0.2, 0.5, 0.8]); yakin(dunya(c, l[1].e), [[550, -10, 90], [430, -10, 90]]); expect((l[1].e as Dim).off).toBe(-25);
  });
  it('önde duran yüzeyin kaydırması kopyada da korunur; niş içeri bakmayı sürdürür', () => {
    const { m, c } = kur(), yz = c.tut([0, -1, 0], [100, -10, 150], 30), d = c.duzlem(yz)!; expect(uzaya(d, [0, 0])[1]).toBeCloseTo(-40, 6); const e = el<Area>({ k: 'area', name: '', yz, h: -15, p: ([[60, 100], [140, 100], [140, 200]] as XY[]).map(([a, b]) => duzleme(d, [a, -40, b])) }), k = cokla([e], [aynalama([0, 1, 0], yapiOrtasi(m, [0, 1, 0]))], c, 80).l[0].e as Area; expect(c.yuzey(k.yz!)!.d).toBe(30); expect(k.h).toBe(-15); for (const p of dunya(c, k)) expect(p[1]).toBeCloseTo(440, 1);
  });
  it('duvarın dışına düşen kopya boşta düzleme, sırası gelen çizgi komşularının yüzüne gider', () => {
    const { c } = kur(), yz = c.tut([0, -1, 0], [100, -10, 150]), a = pencere(c, yz, 60), sag = cokla([a], [oteleme([0, -200, 0])], c).l[0].e as Line; expect(sag.yz).toMatch(/^s:/); yakin(dunya(c, sag), dunya(c, a).map((p) => [p[0], -210, p[2]]));
    // Aynı düzlemde duvarın ucunu geçen çizgi aynı kayıtta kalır
    const u = cokla([a], [oteleme([900, 0, 0])], c).l[0].e as Line; expect(u.yz).toBe(yz);
  });
  it('plandaki çizim ve tefriş yerde kalır; tefriş aynalanınca döner', () => {
    const { c } = kur(), f = el<Furn>({ k: 'furn', f: 'koltuk2', at: [100, 100], r: 30, w: 160, d: 85 }), { l } = cokla([f], [aynalama([1, 0, 0], 300), oteleme([0, 50, 0])], c); expect(l[0].e).toMatchObject({ at: [500, 100], r: 330, mx: 1 }); expect(l[1].e).toMatchObject({ at: [100, 150], r: 30 }); expect(l.every((k) => !(k.e as { yz?: string }).yz)).toBe(true); expect(izi(f)).toHaveLength(5);
  });
  it('havada çizgi uzayda aynalanır, bağını bırakır', () => {
    const { c } = kur(), h = el<Hat>({ k: 'hat', p: [0, 0, 100, 50, 20, 200], bas: { ref: 'b:on|a', ad: 'Duvar' }, goz: [0, -500, 160] }), k = cokla([h], [aynalama([1, 0, 0], 300)], c).l[0].e as Hat; expect(hatNok(k)).toEqual([[600, 0, 100], [550, 20, 200]]); expect(k).not.toHaveProperty('bas'); expect(k.goz).toEqual([600, -500, 160]);
  });
  it('bütün yapıda katlar ve üst katın duvarı bulunur', () => {
    const duvar = (guid: string, y: number, nx = 600): BSolid => { const p = ([[0, y - 10], [nx, y - 10], [nx, y + 10], [0, y + 10]] as XY[]); return { guid, kind: 'wall', p: [0, 300].flatMap((z) => p.flatMap(([a, b]) => [a, b, z])), t: [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7] } as unknown as BSolid; }, kat = (g: string, z: number): BaseModel => ({ ...kutu(), walls: [], level: { guid: g, name: g, elevation: z, height: 300 }, solids: [duvar(g + 'on', 0), duvar(g + 'arka', 400)] }) as unknown as BaseModel;
    const b = butunYapi([kat('k0', 0), kat('k1', 300), kat('k2', 620)])!; expect(katlari(b)).toEqual([{ id: 'k0', z: 0 }, { id: 'k1', z: 300 }, { id: 'k2', z: 620 }]); expect(katlari(kutu())).toEqual([]);
    const { c } = kur(b), yz = c.tut([0, -1, 0], [100, -10, 150]), e = pencere(c, yz, 60), { l } = cokla([e], [oteleme([0, 0, 300]), oteleme([0, 0, 620])], c, 4), ref = l.map((k) => c.yuzey((k.e as Line).yz!)!.ref); expect(c.yuzey(yz)!.ref).toContain('k0on'); expect(ref[0]).toContain('k1on'); expect(ref[1]).toContain('k2on'); yakin(dunya(c, l[1].e), dunya(c, e).map((p) => [p[0], p[1], p[2] + 620]));
  });
  it('eğri kâğıtta yalnız dik ötelenir', () => {
    const { m } = kur(), d = otele(ZEMIN, 0), c = { ...cevre(m), duzlem: () => ({ ...d, u: [1, 0, 0], v: [0, 0, 1], ser: { q: [], L: [] } }) as unknown as Duzlem }, e = el<Line>({ k: 'line', yz: 'q', p: [[0, 0], [50, 40]] }); expect((cokla([e], [oteleme([0, 0, 100])], c).l[0].e as Line).p).toEqual([[0, 100], [50, 140]]); expect(cokla([e], [oteleme([50, 0, 0])], c)).toEqual({ l: [], dusen: 1 });
  });
  it('görünüşte duvardaki çizim çıkar; arkasını dönen, önü kapalı ya da kesitin önünde kalan çıkmaz', () => {
    const { m, c } = kur(), on = pencere(c, c.tut([0, -1, 0], [100, -10, 150]), 60), icArka = c.tut([0, -1, 0], [300, 390, 150]), ic = el<Line>({ id: 'ic', k: 'line', yz: icArka, p: [[100, 100], [200, 100]] }), arka = el<Line>({ id: 'ar', k: 'line', yz: c.tut([0, 1, 0], [300, 410, 150]), p: [[100, 100], [200, 100]] }), h = el<Hat>({ id: 'h', k: 'hat', p: [100, -60, 50, 200, -40, 90] }), D: Duzlem = { o: [0, -10, 0], u: [1, 0, 0], v: [0, 0, 1] }, l = yansiyanlar([on, ic, arka, h], D, m, (yz) => c.duzlem(yz), false);
    expect(l.map((e) => e.id)).toEqual(['e', 'h']); expect((l[0] as Line).p).toEqual([[60, 100], [140, 100], [140, 220], [60, 220]]); expect(l[1]).toMatchObject({ k: 'line', p: [[100, 50], [200, 90]] }); expect(l[0]).not.toHaveProperty('yz');
    // Yapının ortasından kesince içerideki duvarın çizimi görünür, öndeki cephe atılır
    expect(yansiyanlar([on, ic, arka, h], { ...D, o: [0, 200, 0] }, m, (yz) => c.duzlem(yz), true).map((e) => e.id)).toEqual(['ic']);
  });
  it('ayrı duran bahçe duvarı yapının ortasını kaydırmaz; karşı cephe en dış yüzdür', () => {
    const b = kutu(); b.walls.push({ guid: 'bahce', a: [0, -400], b: [900, -400], t: 20 } as never, { guid: 'ara', a: [0, 200], b: [600, 200], t: 10 } as never); const { m, c } = kur(b); expect(yapiOrtasi(m, [0, 1, 0])).toBeCloseTo(200, 0); expect(yapiOrtasi(m, [1, 0, 0])).toBeCloseTo(300, 0);
    const e = pencere(c, c.tut([0, -1, 0], [100, -10, 150]), 60); expect(karsiYer(m, [0, -1, 0], dunya(c, e))).toBeCloseTo(-410, 1); expect(karsiYer(m, [0, -1, 0], [[2000, -10, 100]])).toBeNull();
  });
  it('duvarın pencere boşluğuna gelen kopya cama değil duvara oturur', () => {
    const b = { ...kutu(), openings: [{ guid: 'p', wall: 'on', kind: 'window', at: [300, 0], angle: 0, width: 120, sill: 80, height: 150 }] } as unknown as BaseModel, { m } = kur(b); expect(hedefYuz(m, [0, -1, 0], [300, -10, 150], 80)!.key).toMatch(/^b:on\|/); expect(hedefYuz(m, [0, -1, 0], [300, -10, 700], 80)).toBeNull();
  });
});
