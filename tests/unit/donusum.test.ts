import { describe, expect, it } from 'vitest';
import { donustur, dugumCek, dugumEkle, dugumle, dugumluCizgi, dugumSil, siklastir, yumusat } from '../../src/core/donusum';
import { dist, packStroke, unpackStroke, type PP } from '../../src/core/geom';
import type { El, Stroke, XY } from '../../src/core/types';

const T = { c: [0, ''] as any, L: 'eskiz', z: 0 }, dalga: PP[] = Array.from({ length: 81 }, (_, i) => ({ x: i * 4, y: 40 * Math.sin((i / 80) * Math.PI * 2), p: 0.2 + 0.6 * (i / 80) }));
const cizgi = (p: PP[], u = 10): Stroke => ({ ...T, id: 's', k: 'stroke', m: 'kalem', col: '#000', w: 2, p: packStroke(p, u), ...(u === 10 ? {} : { u }) } as Stroke);
const yakin = (a: number[], b: number[], t = 0.11) => a.forEach((v, i) => expect(Math.abs(v - b[i])).toBeLessThan(t));

describe('dönüşüm', () => {
  it('çizgiyi kalınlığıyla büyütür, basıncı korur, küçültürken ayrıntıyı yitirmez', () => {
    const e = cizgi(dalga), b = donustur(e, { c: [0, 0], k: 2 }) as Stroke, q = unpackStroke(b.p, b.u); expect(b.w).toBe(4); yakin([q[20].x, q[20].y, q[20].p], [160, 80, dalga[20].p]);
    const k = donustur(e, { c: [0, 0], k: 0.05 }) as Stroke; expect(k.u).toBe(1000); const geri = donustur(k, { c: [0, 0], k: 20 }) as Stroke, g = unpackStroke(geri.p, geri.u); g.forEach((v, i) => expect(dist([v.x, v.y], [dalga[i].x, dalga[i].y])).toBeLessThan(0.3));
    expect(unpackStroke((donustur(b, { c: [0, 0], k: 0.5 }) as Stroke).p).length).toBe(81);
  });
  it('90° dört kez dönünce, iki kez aynalanınca yerine gelir', () => {
    const l: El[] = [cizgi(dalga), { ...T, id: 'f', k: 'furn', f: 'koltuk-ikili', at: [100, 40], r: 30, w: 160, d: 90 } as El, { ...T, id: 'a', k: 'area', col: '#000', name: '', p: [[0, 0], [50, 0], [50, 20]] } as El, { ...T, id: 'd', k: 'dim', a: [0, 0], b: [100, 0], off: 20 } as El];
    for (const e of l) { let q = e; for (let i = 0; i < 4; i++) q = donustur(q, { c: [30, 10], a: 90 }); const J = JSON.stringify; expect(J(q)).toBe(J(e)); expect(donustur(donustur(e, { c: [30, 10], ayna: true }), { c: [30, 10], ayna: true })).toEqual(JSON.parse(J(e))); }
  });
  it('aynalanan tefrişin köşeleri aynada görünen yere gider', () => {
    const f = donustur({ ...T, id: 'f', k: 'furn', f: 'koltuk-kose', at: [100, 40], r: 30, w: 240, d: 170 } as El, { c: [0, 0], ayna: true }) as any; expect([f.at, f.r, f.mx]).toEqual([[-100, 40], 330, 1]);
  });
  it('duvarın kalınlığı ve ölçülü merdivenin boyu büyütülünce değişmez', () => {
    expect((donustur({ ...T, id: 'w', k: 'wall', t: 20, p: [[0, 0], [100, 0]] } as El, { c: [0, 0], k: 3 }) as any)).toMatchObject({ t: 20, p: [[0, 0], [300, 0]] });
    expect((donustur({ ...T, id: 'o', k: 'furn', f: 'otomobil', at: [10, 0], r: 0, w: 180, d: 450 } as El, { c: [0, 0], k: 2 }) as any)).toMatchObject({ at: [20, 0], w: 180, d: 450 });
  });
});

describe('noktadan düzenleme', () => {
  it('düğümler biçimi taşır; çekilen düğüm gider, komşu düğümler ve ötesi kıpırdamaz', () => {
    const s = dugumle(dalga, 4); expect(s.n.length).toBeGreaterThan(4); expect(s.n.length).toBeLessThan(16); expect([s.n[0], s.n.at(-1)]).toEqual([0, s.pts.length - 1]);
    const i = 2, y = dugumCek(s, i, [s.pts[s.n[i]].x + 30, s.pts[s.n[i]].y + 50]); s.pts.forEach((p, j) => { if (j <= s.n[i - 1] || j >= s.n[i + 1]) expect(y.pts[j]).toEqual(p); }); expect(y.pts[s.n[i]].y).toBeCloseTo(s.pts[s.n[i]].y + 50);
    for (let j = 1; j < y.pts.length; j++) expect(dist([y.pts[j].x, y.pts[j].y], [y.pts[j - 1].x, y.pts[j - 1].y])).toBeLessThan(16);
    expect(dugumCek(s, 0, [-50, 0]).pts[0]).toMatchObject({ x: -50, y: 0 });
  });
  it('araya düğüm eklenir, silinince iki yanı düzgün birleşir', () => {
    const s = dugumle(dalga, 4), a = dugumEkle(s, [dalga[13].x, dalga[13].y + 1]); expect(a.s.n.length).toBe(s.n.length + 1); expect(a.s.n).toEqual([...a.s.n].sort((x, y) => x - y)); expect(dugumEkle(a.s, [a.s.pts[a.s.n[a.i]].x, a.s.pts[a.s.n[a.i]].y]).s.n.length).toBe(a.s.n.length);
    const x = dugumSil(s, 2)!; expect(x.n.length).toBe(s.n.length - 1); expect(x.pts.length).toBe(s.pts.length); expect(dugumSil(s, 0)!.pts.length).toBeLessThan(s.pts.length); expect(dugumSil(dugumle([dalga[0], dalga[1]], 4), 0)).toBeNull();
    for (const p of x.pts) expect(Number.isFinite(p.x + p.y)).toBe(true);
  });
  it('iki noktalı uzun çizgi de bükülür; yumuşatma uçları oynatmaz', () => {
    const d: PP[] = [{ x: 0, y: 0, p: 0.5 }, { x: 400, y: 0, p: 0.5 }]; expect(siklastir(d, 10).length).toBe(41); const s = dugumle(d, 4), a = dugumEkle(s, [200, 3]), y = dugumCek(a.s, a.i, [200, 80] as XY), e = dugumluCizgi(cizgi(d), y), q = unpackStroke(e.p); expect(q.length).toBeGreaterThan(10); expect(Math.max(...q.map((p) => p.y))).toBeCloseTo(80, 0);
    const t = dalga.map((p, i) => ({ ...p, y: p.y + (i % 2 ? 2 : -2) })), n = yumusat({ pts: t, n: [0, 80] }, 6); expect(n.pts[0]).toEqual(t[0]); expect(Math.max(...n.pts.slice(5, 75).map((p, i) => Math.abs(p.y - dalga[i + 5].y)))).toBeLessThan(0.8);
  });
});
