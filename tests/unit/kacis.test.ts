import { describe, expect, it } from 'vitest';
import { cevir, duzMu, kacislar, noktasi, oturt, yapiYonleri, yonu, yuzdekiler } from '../../src/core/kacis';
import { uzaya, V, ZEMIN, type Duzlem, type Kati } from '../../src/core/hacim';
import { Kamera } from '../../src/uc/kamera';
import type { XY, XYZ } from '../../src/core/types';

/** Göz hizasında, köşeye 30° bakan kamera */
const kam = (yaw = -Math.PI / 2 + 0.5, pitch = 0) => { const K = new Kamera(); K.w = 1200; K.h = 800; K.fov = (60 * Math.PI) / 180; K.koy({ t: [0, 0, 160], yaw, pitch, r: 500, fov: K.fov }); return K; };
const duvar = (a: XY, b: XY): Kati => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n: XY = [(-(b[1] - a[1]) / L) * 10, ((b[0] - a[0]) / L) * 10]; return { s: 'duvar', p: [[a[0] + n[0], a[1] + n[1]], [a[0] - n[0], a[1] - n[1]], [b[0] - n[0], b[1] - n[1]], [b[0] + n[0], b[1] + n[1]]], z0: 0, z1: 300 } as unknown as Kati; };
const uzak = (s: XY, a: XY, b: XY) => Math.abs((s[0] - a[0]) * (b[1] - a[1]) - (s[1] - a[1]) * (b[0] - a[0])) / Math.hypot(b[0] - a[0], b[1] - a[1]);

describe('perspektif kılavuzu', () => {
  it('kaçış noktası o yöndeki bütün çizgilerin birleştiği yerdir', () => {
    for (const K of [kam(), kam(-1.9, 0.35), kam(0.7, -0.2)]) for (const k of kacislar(K, yapiYonleri(null))) for (const o of [[0, 0, 0], [80, -60, 250], [-120, 40, 90]] as XYZ[]) { const a = K.ekran(o)!, b = K.ekran(V.art(o, k.u, 70))!, u = yonu(k.s, a)!; expect(uzak([a[0] + u[0] * 300, a[1] + u[1] * 300], a, b)).toBeLessThan(0.05); }
  });
  it('göz hizasında yatay yönler ufukta, düşey sonsuzdadır', () => {
    const K = kam(), [x, y, z] = kacislar(K, yapiYonleri(null)); expect(noktasi(x.s)![1]).toBeCloseTo(400, 6); expect(noktasi(y.s)![1]).toBeCloseTo(400, 6); expect(noktasi(z.s)).toBeNull(); expect(yonu(z.s, [100, 700])!.map(Math.abs)).toEqual([expect.closeTo(0, 9), expect.closeTo(1, 9)]);
  });
  it('kaçışa yakın çizgi oturur, uzak çizgi olduğu gibi kalır', () => {
    const K = kam(), l = kacislar(K, yapiYonleri(null)), a: XY = [300, 650], u = yonu(l[1].s, a)!, don = (d: number): XY => { const r = (d * Math.PI) / 180; return [a[0] + 200 * (u[0] * Math.cos(r) - u[1] * Math.sin(r)), a[1] + 200 * (u[0] * Math.sin(r) + u[1] * Math.cos(r))]; };
    const r = oturt(l, a, don(4))!; expect(r.k.e).toBe('y'); expect(r.fark).toBeCloseTo(4, 6); expect(uzak(r.b, a, [a[0] + u[0], a[1] + u[1]])).toBeLessThan(1e-6); expect(oturt(l, a, don(-4))!.k.e).toBe('y'); expect(oturt(l, a, don(25))).toBeNull();
    // Ters yöne çekilen de oturur; boyu korunur
    const ters = oturt(l, a, [2 * a[0] - don(3)[0], 2 * a[1] - don(3)[1]])!; expect(Math.hypot(ters.b[0] - a[0], ters.b[1] - a[1])).toBeCloseTo(200 * Math.cos((3 * Math.PI) / 180), 6);
  });
  it('çizgi kaçış noktasını aşmaz', () => { const K = kam(-Math.PI / 2 + 0.1), l = kacislar(K, yapiYonleri(null)), n = noktasi(l[1].s)!, a: XY = [n[0] - 60, n[1] + 80], b: XY = [a[0] + 60 * 3, a[1] - 80 * 3]; expect(oturt(l, a, b)!.b).toEqual(n); });
  it('yüzeyde yalnız o yüzeyde yatan yönler aranır; eğri duvarın kendi yönü de sayılır', () => {
    const l = yapiYonleri(null), on: Duzlem = { o: [0, 0, 0], u: [1, 0, 0], v: [0, 0, 1] }; expect(yuzdekiler(l, on).map((y) => y.e)).toEqual(['x', 'z']); expect(yuzdekiler(l, ZEMIN).map((y) => y.e)).toEqual(['x', 'y']);
    const c = Math.SQRT1_2, e = yuzdekiler(l, { o: [0, 0, 0], u: [c, c, 0], v: [0, 0, 1] }); expect(e.map((y) => y.e)).toEqual(['z', undefined]); expect(yuzdekiler(l, { ...on, ser: { q: [], L: [] } } as unknown as Duzlem)).toEqual([]);
  });
  it('yapının eğri kolu ayrı bir yön olur, kısa pah olmaz', () => {
    const k = [duvar([0, 0], [900, 0]), duvar([0, 600], [900, 600]), duvar([0, 0], [0, 600]), duvar([900, 0], [900, 600]), duvar([900, 0], [1300, -400]), duvar([0, 600], [70, 670])], l = yapiYonleri({ kati: k }); expect(l).toHaveLength(4); expect(Math.abs(V.ic(l[3].u, [Math.SQRT1_2, -Math.SQRT1_2, 0]))).toBeCloseTo(1, 4); expect(yapiYonleri({ kati: k.slice(0, 4) })).toHaveLength(3);
  });
  it('titrek düz çizgi düzdür; yay, kısa çizgi ve git-gel değildir', () => {
    const p = Array.from({ length: 60 }, (_, i): XY => [i * 5, i * 2 + Math.sin(i) * 2]); expect(duzMu(p)).toBe(true); expect(duzMu(p.slice(0, 6))).toBe(false); expect(duzMu(p.map(([x, y]) => [x, y + 40 * Math.sin((x / 295) * Math.PI)]))).toBe(false); expect(duzMu([...p, ...p.slice(0, 30).reverse(), ...p.slice(30)])).toBe(false);
  });
  it('oturan çizginin titremesi, basıncı ve başı aynı kalır', () => {
    const p = [{ x: 10, y: 10, p: 0.2 }, { x: 60, y: 14, p: 0.5 }, { x: 110, y: 10, p: 0.8 }], q = cevir(p, [110, 20]); expect(q[0]).toEqual(p[0]); expect(q[2].x).toBeCloseTo(110, 9); expect(q[2].y).toBeCloseTo(20, 9); expect(q[1].p).toBe(0.5); expect(uzak([q[1].x, q[1].y], [10, 10], [110, 20])).toBeCloseTo(4 * Math.hypot(100, 10) / 100, 6);
  });
  it('yüzeyde oturan nokta uzayda o yöne paraleldir', () => {
    const K = kam(), d: Duzlem = { o: [-200, 50, 0], u: [1, 0, 0], v: [0, 0, 1] }, l = kacislar(K, yuzdekiler(yapiYonleri(null), d)), A = uzaya(d, [100, 100]), a = K.ekran(A)!, b = K.ekran(uzaya(d, [260, 108]))!, r = oturt(l, a, b)!; expect(r.k.e).toBe('x'); const { o, y } = K.isin(r.b), t = V.ic(V.cik(d.o, o), [0, 1, 0]) / y[1], w = V.art(o, y, t); expect(w[2]).toBeCloseTo(100, 6);
  });
});
