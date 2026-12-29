import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseBim } from '../../src/core/bim';
import { area, dist } from '../../src/core/geom';
import { ayniDuzlem, duzleme, gorunusCiz, isinKes, kutular, modelKur, normal, otele, ucgenle, uzaya, V, yuzeyDuzlemi, yuzeyKimligi, type Yuz, yuzeyBul } from '../../src/core/hacim';
import { basamaklar, MERDIVENLER, merdivenPlan, yeniMerdiven } from '../../src/core/merdiven';
import { TEFRIS } from '../../src/core/tefris';
import { emptyBase, type BaseModel, type El, type XY, type XYZ, type Yuzey } from '../../src/core/types';

const el = (o: object) => ({ id: 'x', c: [1, 'a'], L: 'yapi', z: 1, ...o }) as unknown as El;
const duvarli = (w: [XY, XY, number][], o: Partial<BaseModel> = {}): BaseModel => ({ ...emptyBase('Kat', 'test'), walls: w.map(([a, b, t], i) => ({ guid: 'w' + i, a, b, t })), ...o });
const alan = (y: Yuz) => y.parca.reduce((s, p) => s + area(p), 0);
const yuzler = (m: ReturnType<typeof modelKur>, k: string) => m.yuz.filter((y) => y.key === k && !y.gizli);
const kayit = (y: Yuz, o: Partial<Yuzey> = {}): Yuzey => ({ id: 'y', k: 'yuzey', c: [1, 'a'], ad: 'Duvar', ref: y.key, o: y.d.o, u: y.d.u, v: y.d.v, ...(y.en ? { en: y.en } : {}), ...o });
const yakin = (a: XYZ, b: XYZ) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 4));

describe('duvar', () => {
  it('iki yüzü dışarı bakar; v doğrudan yüksekliktir', () => {
    const m = modelKur(duvarli([[[0, 0], [400, 0], 20]]), [], { h: 300, kes: 0 }), a = m.bul.get('b:w0|a')!, b = m.bul.get('b:w0|b')!;
    yakin(normal(a.d), [0, -1, 0]); yakin(normal(b.d), [0, 1, 0]); expect(alan(a)).toBeCloseTo(400 * 300);
    yakin(uzaya(a.d, [100, 90]), [100, -10, 90]); yakin(uzaya(b.d, [100, 90]), [300, 10, 90]); expect(m.bul.has('b:w0|u0')).toBe(true); expect(m.bul.has('b:w0|ust')).toBe(true);
  });
  it('kapı duvarı yere kadar, pencere parapetin üstünde keser; pencerenin içi de çizilebilir', () => {
    const b = duvarli([[[0, 0], [600, 0], 20]], { openings: [{ guid: 'k', kind: 'door', wall: 'w0', at: [100, 0], angle: 0, width: 90, depth: 20 }, { guid: 'p', kind: 'window', wall: 'w0', at: [400, 0], angle: 0, width: 150, depth: 20, sill: 100, height: 120 }] });
    const m = modelKur(b, [], { h: 300, kes: 0 }); expect(yuzler(m, 'b:w0|a').reduce((s, y) => s + alan(y), 0)).toBeCloseTo(600 * 300 - 90 * 210 - 150 * 120);
    const g = m.yuz.find((y) => y.key === 'b:w0|a' && y.gizli)!; expect(alan(g)).toBeCloseTo(150 * 120); expect(m.yuz.some((y) => y.s === 'kapi')).toBe(true); expect(m.yuz.some((y) => y.s === 'cam')).toBe(true);
  });
  it('eskizde konan kapı da BIM duvarını deler', () => {
    const m = modelKur(duvarli([[[0, 0], [400, 0], 20]]), [el({ k: 'furn', f: 'kapi', at: [200, 0], r: 180, w: 90, d: 20 })], { h: 300, kes: 0 }); expect(yuzler(m, 'b:w0|a').reduce((s, y) => s + alan(y), 0)).toBeCloseTo(400 * 300 - 90 * 210);
  });
  it('alçak görünümde duvar kesilir, kapı üstü kalkar', () => {
    const m = modelKur(duvarli([[[0, 0], [400, 0], 20]], { openings: [{ guid: 'k', kind: 'door', at: [100, 0], angle: 0, width: 90, depth: 20 }] }), [], { h: 300, kes: 120 }); expect(alan(m.bul.get('b:w0|a')!)).toBeCloseTo(310 * 120); expect(m.bul.get('b:w0|ust')!.s).toBe('kesit');
  });
  it('köşede dolu birleşir; iç ek yeri çizilmez', () => {
    const m = modelKur(duvarli([[[0, 0], [400, 0], 20], [[400, 0], [400, 300], 20], [[200, 0], [200, 300], 10]]), [], { h: 300, kes: 0 }), dik = m.kenar.filter((k) => k.s === 'duvar' && Math.abs(k.a[2] - k.b[2]) > 1).map((k) => k.a[0].toFixed(0) + ',' + k.a[1].toFixed(0));
    expect(new Set(dik)).toEqual(new Set(['0,-10', '0,10', '410,-10', '390,10', '390,300', '410,300', '195,10', '205,10', '195,300', '205,300'])); expect(dik.length).toBe(10);
  });
});

describe('yüzeye bağlı çizim', () => {
  const b1 = duvarli([[[0, 0], [400, 0], 20]]), m1 = modelKur(b1, [], { h: 300, kes: 0 }), y = kayit(m1.bul.get('b:w0|a')!), yer = (b: BaseModel) => uzaya(yuzeyDuzlemi(modelKur(b, [], { h: 300, kes: 0 }), y), [100, 90]);
  it('duvar taşınınca çizim onunla gider', () => yakin(yer(duvarli([[[30, 50], [430, 50], 20]])), [130, 40, 90]));
  it('BIM duvarı ters yönde verse de çizim baktığı tarafta kalır', () => yakin(yer(duvarli([[[400, 0], [0, 0], 20]])), [100, -10, 90]));
  it('duvar uzayınca çizim ucuyla sürüklenmez, kalınlaşınca yüzünde kalır', () => { yakin(yer(duvarli([[[-150, 0], [400, 0], 20]])), [100, -10, 90]); yakin(yer(duvarli([[[0, 0], [400, 0], 40]])), [100, -20, 90]); });
  it('taşınıp uzayan duvarda çizim duvarla gider; iki ucundan uzayanda yerinde kalır', () => { yakin(yer(duvarli([[[100, 0], [501, 0], 20]])), [200, -10, 90]); yakin(yer(duvarli([[[100, 30], [380, 30], 20]])), [100, 20, 90]); yakin(yer(duvarli([[[-5, 0], [405, 0], 20]])), [100, -10, 90]); });
  it('ekseni ters gelen duvarda her yüz kendi kaydını bulur; yeni çizgi arkaya düşmez', () => {
    const m2 = modelKur(duvarli([[[400, 0], [0, 0], 20]]), [], { h: 300, kes: 0 }), y1 = { ...y, id: yuzeyKimligi(y.ref, 0) }, l = new Map([[y1.id, y1]]); expect(yuzeyBul(m1, l, 'b:w0|a', 0)).toEqual({ id: y1.id, ref: 'b:w0|a' }); expect(yuzeyBul(m1, l, 'b:w0|b', 0).ref).toBe('b:w0|b');
    // Güney yüzü şimdi b adını taşır ama eski kâğıt odur; kuzey yüzü adı alınmış olduğundan boştaki adı alır
    expect(yuzeyBul(m2, l, 'b:w0|b', 0).id).toBe(y1.id); const k = yuzeyBul(m2, l, 'b:w0|a', 0), f = m2.bul.get('b:w0|a')!; expect(k.id).not.toBe(y1.id); const y2 = { ...kayit(f), ...k }; yakin(normal(yuzeyDuzlemi(m2, y2)), [0, 1, 0]); l.set(k.id, y2); expect(yuzeyBul(m2, l, 'b:w0|a', 0).id).toBe(k.id); expect(yuzeyBul(m2, l, 'b:w0|b', 0).id).toBe(y1.id);
    // Duvar eski yönüne dönerse de ikisi de tarafında kalır
    yakin(normal(yuzeyDuzlemi(m1, y2)), [0, 1, 0]); yakin(normal(yuzeyDuzlemi(m1, y1)), [0, -1, 0]); expect(yuzeyBul(m1, l, 'b:w0|b', 0).id).toBe(k.id);
  });
  it('eskiz duvarı döndürülünce çizim duvarla döner', () => { const d = (p: XY[]) => modelKur(null, [el({ id: 'd', k: 'wall', p, t: 10 })], { h: 300, kes: 0 }), a = d([[0, 0], [400, 0]]), w = kayit(a.yuz.find((f) => f.en !== undefined && normal(f.d)[1] < -0.9)!), n = normal(yuzeyDuzlemi(d([[400, 0], [0, 0]]), w)); yakin(n, [0, 1, 0]); });
  it('aynalanan dolapta önündeki çizim önde kalır', () => { for (const f of ['gardirop', 'koltuk-kose', 'masa-4']) { const M = (mx?: 1) => modelKur(null, [el({ id: 'm', k: 'furn', f, at: [0, 0], r: 0, w: 120, d: 60, ...(mx ? { mx } : {}) })], { h: 300, kes: 0 }), a = M(), b = M(1); let n = 0; for (const q of a.yuz) if (/\|y\d+$/.test(q.key)) { const t = b.bul.get(q.key)!, u = normal(q.d), v = normal(t.d); yakin(v, [-u[0], u[1], u[2]]); n++; } expect(n).toBeGreaterThan(3); } });
  it('duvar silinince çizim çizildiği yerde durur', () => yakin(yer(emptyBase('Kat', 't')), [100, -10, 90]));
  it('paralel kaydırma yüzün baktığı yöndedir', () => { const d = yuzeyDuzlemi(m1, { ...y, d: 50 }); yakin(uzaya(d, [100, 90]), [100, -60, 90]); expect(ayniDuzlem(d, otele(m1.bul.get('b:w0|a')!.d, 50))).toBe(true); });
  it('kimlik iki cihazda aynıdır, kaydırmayla değişir', () => { expect(yuzeyKimligi('b:w0|a', 0)).toBe(yuzeyKimligi('b:w0|a', 0)); expect(yuzeyKimligi('b:w0|a', 0)).not.toBe(yuzeyKimligi('b:w0|a', 5)); });
  it('masanın üstü masayla döner', () => {
    const k = (at: XY, r: number) => modelKur(null, [el({ id: 'm', k: 'furn', f: 'masa-4', at, r, w: 120, d: 160 })], { h: 300, kes: 0 }), a = k([200, 200], 0), u = a.bul.get('e:m|0|ust')!, p = duzleme(u.d, [230, 210, u.d.o[2]]), q = uzaya(yuzeyDuzlemi(k([500, 100], 90), kayit(u)), p); yakin(q, [490, 130, u.d.o[2]]);
  });
});

describe('geometri', () => {
  it('içbükey çokgen alanı korunarak bölünür', () => { const p: XY[] = [[0, 0], [300, 0], [300, 100], [100, 100], [100, 300], [0, 300]]; for (const q of [p, [...p].reverse()]) expect(ucgenle(q).reduce((s, t) => s + area(t), 0)).toBeCloseTo(area(p)); });
  it('ışın düzlemi önden de arkadan da bulur', () => { const d = otele({ o: [0, 0, 0], u: [1, 0, 0], v: [0, 0, 1] }, 0); expect(isinKes([50, -300, 100], [0, 1, 0], d)!.p).toEqual([50, 100]); expect(isinKes([50, 300, 100], [0, 1, 0], d)).toBeNull(); });
  it('duvardaki alan dışarı, eksi yükseklik içeri kütle olur', () => {
    const b = duvarli([[[0, 0], [400, 0], 20]]), f = modelKur(b, [], { h: 300, kes: 0 }).bul.get('b:w0|a')!, y = kayit(f), a = (h: number) => modelKur(b, [el({ id: 'n', k: 'area', yz: 'y', p: [[50, 80], [150, 80], [150, 200], [50, 200]], col: '#888', name: 'Niş', h })], { h: 300, kes: 0, yuzeyler: [y] }).bul.get('e:n|ust')!;
    yakin(uzaya(a(40).d, [50, 80]), [50, -50, 80]); yakin(uzaya(a(-10).d, [50, 80]), [50, 0, 80]); yakin(normal(a(40).d), [0, -1, 0]);
  });
});

describe('merdiven basamakları', () => {
  for (const { f, ad } of MERDIVENLER) for (const don of [0, 1]) it(`${ad}${don ? ', dönel' : ''}: her rıhta bir basamak, plan izini doldurur`, () => {
    const mer = { ...yeniMerdiven(f, 306), ...(don ? { don: 1 as const } : {}) }, p = merdivenPlan(f, mer), l = basamaklar({ f, w: p.w, d: p.d, mer }); expect(l.map((b) => Math.round(b.z / b.r))).toEqual(Array.from({ length: mer.n - 1 }, (_, i) => i + 1));
    const s = l.reduce((t, b) => t + ucgenle(b.p).reduce((q, u) => q + area(u), 0), 0), iz = p.parca.reduce((t, q) => t + area(q), 0); if (f !== 'merdiven-doner') expect(s).toBeCloseTo(iz, 0); else expect(s).toBeGreaterThan(1e4);
    // Ardışık basamaklar birbirine değer
    for (let i = 1; i < l.length; i++) expect(Math.min(...l[i].p.flatMap((a) => l[i - 1].p.map((b) => dist(a, b)))), `${i}. basamak`).toBeLessThan(0.1);
  });
});

describe('model', () => {
  const b = parseBim(JSON.parse(readFileSync('ornekler/ornek-konut.mynd-bim.json', 'utf8'))).levels[0].model, m = modelKur(b, [], { h: 300, kes: 0, tefris: true });
  it('her yüz düzgün: birim ve dik eksen, dışbükey parça, artı yön', () => {
    for (const y of m.yuz) { expect(V.boy(y.d.u)).toBeCloseTo(1); expect(V.boy(y.d.v)).toBeCloseTo(1); expect(V.ic(y.d.u, y.d.v)).toBeCloseTo(0); for (const p of y.parca) { let a = 0; p.forEach((q, i) => { const r = p[(i + 1) % p.length]; a += q[0] * r[1] - r[0] * q[1]; }); expect(a, y.key).toBeGreaterThan(0); } }
  });
  it('kütlelerin yüzleri dışarı bakar', () => { const orta = new Map<string, XYZ>(); for (const y of m.yuz) if (/\|(ust|alt|y\d+)$/.test(y.key) && !y.key.includes('|o:') && !/^b:w/.test(y.key)) { const k = y.key.replace(/\|[^|]+$/, ''); if (!orta.has(k)) { const l = m.yuz.filter((q) => q.key.startsWith(k + '|') && q.key.slice(k.length + 1).indexOf('|') < 0).flatMap((q) => q.parca.flat().map((p) => uzaya(q.d, p))); orta.set(k, V.art([0, 0, 0], l.reduce((a, p) => V.art(a, p), [0, 0, 0] as XYZ), 1 / l.length)); } expect(V.ic(normal(y.d), V.cik(uzaya(y.d, y.parca[0][0]), orta.get(k)!)), y.key).toBeGreaterThan(-1e-6); } });
  it('kütüphanedeki her tefrişin kütlesi plan izinden taşmaz', () => { for (const t of TEFRIS) { if (t.bosluk || t.id.startsWith('merdiven')) continue; for (const k of kutular({ f: t.id, w: t.w, d: t.d })) { expect(k.z1, t.id).toBeGreaterThan(k.z0); expect(area(k.p), t.id).toBeGreaterThan(0); for (const [x, y] of k.p) { expect(Math.abs(x), t.id).toBeLessThanOrEqual(t.w / 2 * 1.16 + 2); expect(Math.abs(y), t.id).toBeLessThanOrEqual(t.d / 2 * 1.16 + 2); } } } });
  it('görünüşte arkadaki duvar kesilmez, dik duvar kesit olur', () => {
    const k = duvarli([[[0, 0], [400, 0], 20], [[0, 0], [0, 300], 20], [[400, 0], [400, 300], 20]]), q = modelKur(k, [], { h: 280, kes: 0 }), g = gorunusCiz(q, q.bul.get('b:w0|b')!.d, 100, 0); expect(g.parca.filter((p) => p.t === 'kesit').length).toBe(2); expect(g.cizgi.length).toBeGreaterThan(2);
  });
});
