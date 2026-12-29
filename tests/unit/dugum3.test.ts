import { describe, expect, it } from 'vitest';
import { packStroke, unpackStroke, type PP } from '../../src/core/geom';
import { aralari, araEkle, ayrilir, cekKagitta, cekUzayda, dugumler, noktaAc, noktaCikar, noktaEkle, noktalanir, noktaYaz, ortasi3, yoldaki, yolu } from '../../src/core/dugum3';
import { hatNok, hatYaz } from '../../src/core/hat';
import { uzaya, type Duzlem } from '../../src/core/hacim';
import type { Area, El, Hat, Line, Stroke, XYZ } from '../../src/core/types';

/** y = -10'da duran, dışarı (-y) bakan duvar yüzü */
const D: Duzlem = { o: [0, -10, 0], u: [1, 0, 0], v: [0, 0, 1] };
const el = <T extends El>(o: object) => ({ id: 'e', c: [1, 'a'], L: 'eskiz', z: 4, col: '#D7262B', w: 2, ...o }) as unknown as T;
const yay: PP[] = Array.from({ length: 41 }, (_, i) => ({ x: i * 5, y: 60 * Math.sin((i / 40) * Math.PI), p: 0.6, e: 0 }));
const cizik = () => el<Stroke>({ k: 'stroke', m: 'kalem', yz: 'y', p: packStroke(yay) }), cizgi = (o: object = {}) => el<Line>({ k: 'line', yz: 'y', p: [[0, 0], [100, 0], [100, 80]], ...o }), hat = (l: XYZ[], o: object = {}) => el<Hat>({ k: 'hat', p: hatYaz(l), ...o });
const yakin = (a: XYZ, b: XYZ, t = 0.15) => a.forEach((v, i) => expect(Math.abs(v - b[i])).toBeLessThan(t));

describe('3B nokta düzenleme', () => {
  it('kâğıtta çekilen nokta çizgiyi kâğıtta tutar, öbür uçlar oynamaz', () => {
    const a = noktaAc(cizik(), D, 3)!, n = dugumler(a), i = n.findIndex((p) => p[2] > 55); expect(i).toBeGreaterThan(0); const b = cekKagitta(a, i, [10, 25]), m = dugumler(b); yakin(m[i], [n[i][0] + 10, -10, n[i][2] + 25]); yakin(m[0], n[0], 1e-6); yakin(m.at(-1)!, n.at(-1)!, 1e-6);
    const { yaz, id } = noktaYaz(b); expect(id).toBe('e'); expect(yaz).toHaveLength(1); expect(yaz[0]).toMatchObject({ id: 'e', k: 'stroke', yz: 'y' }); const p = unpackStroke((yaz[0] as unknown as Stroke).p); expect(Math.max(...p.map((q) => q.y))).toBeGreaterThanOrEqual(n[i][2] + 24.8); expect(p[0].p).toBeCloseTo(0.6, 1);
  });
  it('kâğıttan dışarı çekilen çizgi yüzeyden ayrılır, havada çizgi olur', () => {
    const e = cizik(), a = noktaAc(e, D, 3)!, n = dugumler(a), i = n.findIndex((p) => p[2] > 55), b = cekUzayda(a, i, [0, -40, 0]), { yaz, id } = noktaYaz(b); expect(yaz).toHaveLength(1); expect(id).toBe('e'); expect(yaz[0]).toMatchObject({ id: 'e', k: 'hat' }); expect(yaz[0]).not.toHaveProperty('x');
    const h = yaz[0] as unknown as Hat; expect(h).toMatchObject({ k: 'hat', L: 'eskiz', z: 4, col: '#D7262B' }); expect(h).not.toHaveProperty('yz'); const l = hatNok(h); yakin(l[0], [0, -10, 0]); yakin(l.at(-1)!, [200, -10, 0], 0.3); expect(Math.min(...l.map((p) => p[1]))).toBeCloseTo(-50, 0);
    // Geçiş yumuşaktır: arada sıçrama yok
    const u = b.u!.pts; for (let k = 1; k < u.length; k++) expect(Math.abs(u[k][1] - u[k - 1][1])).toBeLessThan(6);
  });
  it('düz çizgide yalnız köşe gider, havaya çıkınca köşeli kalır', () => {
    const a = noktaAc(cizgi(), D, 3)!; expect(dugumler(a)).toEqual([[0, -10, 0], [100, -10, 0], [100, -10, 80]]); expect(aralari(a).map((q) => q.p)).toEqual([[50, -10, 0], [100, -10, 40]]); const { yaz } = noktaYaz(cekUzayda(a, 1, [0, -30, 5])), h = yaz[0] as unknown as Hat; expect(h.duz).toBe(1); expect(hatNok(h)).toEqual([[0, -10, 0], [100, -40, 5], [100, -10, 80]]);
    const b = noktaAc(h, null, 3)!; expect(b.duz).toBe(true); expect(dugumler(b)).toHaveLength(3);
  });
  it('kapalı çizgi havada da kapalı kalır', () => {
    const a = noktaAc(cizgi({ p: [[0, 0], [100, 0], [100, 80], [0, 80]], closed: 1 }), D, 3)!; expect(aralari(a)).toHaveLength(4); expect(yolu(a)).toHaveLength(5); const h = noktaYaz(cekUzayda(a, 0, [0, -20, 0])).yaz[0] as unknown as Hat, l = hatNok(h); expect(l).toHaveLength(5); expect(l[0]).toEqual(l[4]);
    const b = noktaAc(h, null, 3)!; expect(b.kapali).toBe(true); expect(dugumler(b)).toHaveLength(4); const l2 = hatNok(noktaYaz(cekUzayda(b, 0, [5, 0, 0])).yaz[0] as unknown as Hat); expect(l2[0]).toEqual([5, -30, 0]); expect(l2[4]).toEqual([5, -30, 0]);
  });
  it('köşe eklenir, silinir; alan üçten az köşeye inmez', () => {
    const a = noktaAc(el<Area>({ k: 'area', name: '', yz: 'y', p: [[0, 0], [100, 0], [100, 80], [0, 80]] }), D, 3)!; expect(ayrilir(a)).toBe(false); const b = araEkle(a, 4); expect(dugumler(b)).toHaveLength(5); expect(dugumler(b)[4]).toEqual([0, -10, 40]); const c = noktaCikar(noktaCikar(b, 4)!, 0)!; expect(dugumler(c)).toHaveLength(3); expect(noktaCikar(c, 0)).toBeNull(); expect(noktaYaz(c).yaz[0].p).toEqual([[100, 0], [100, 80], [0, 80]]);
    expect(ayrilir(noktaAc(cizgi(), D, 3)!)).toBe(true); expect(ayrilir(noktaAc(cizgi({ h: 40 }), D, 3)!)).toBe(false);
  });
  it('havadaki eğriye nokta eklenir ve silinir', () => {
    const l: XYZ[] = Array.from({ length: 41 }, (_, i) => [i * 5, 20 * Math.sin(i / 8), 60 * Math.sin((i / 40) * Math.PI)]), a = noktaAc(hat(l), null, 3)!, n = dugumler(a).length, w = l[13], q = noktaEkle(a, w); yakin(dugumler(q.a)[q.i], w, 1); expect(dugumler(q.a).length).toBeLessThanOrEqual(n + 1); const k = dugumler(noktaEkle(q.a, w).a).length; expect(k).toBe(dugumler(q.a).length);
    const s = noktaCikar(q.a, q.i)!; expect(dugumler(s)).toHaveLength(dugumler(q.a).length - 1); yakin(yolu(s)[0], l[0]); yakin(yolu(s).at(-1)!, l.at(-1)!); for (const p of yolu(s)) expect(p.every(Number.isFinite)).toBe(true); let x = s; while (dugumler(x).length > 2) x = noktaCikar(x, 1)!; expect(noktaCikar(x, 0)).toBeNull(); const bas = noktaCikar(a, 0)!; yakin(yolu(bas)[0], dugumler(a)[1], 1e-6);
  });
  it('yerinden oynayan uç yüzeye bağlı sayılmaz, öbürü sayılır', () => {
    const e = hat([[0, 0, 0], [50, 0, 60], [100, 0, 0]], { duz: 1, bas: { ref: 'b:w|a', ad: 'Duvar' }, son: { ref: 'zemin', ad: 'Zemin' }, goz: [0, -500, 160] }), y = noktaYaz(cekUzayda(noktaAc(e, null, 3)!, 0, [0, 0, 30])).yaz[0] as unknown as Hat; expect(y).not.toHaveProperty('bas'); expect(y.son).toEqual({ ref: 'zemin', ad: 'Zemin' }); expect(y.goz).toEqual([0, -500, 160]);
    const t = noktaYaz(cekUzayda(noktaAc(e, null, 3)!, null, [10, 0, 0])).yaz[0] as unknown as Hat; expect(hatNok(t)).toEqual([[10, 0, 0], [60, 0, 60], [110, 0, 0]]); expect(t).not.toHaveProperty('son');
  });
  it('yolun ekranda en yakın yeri bulunur; yüzeyi olmayan çizgi açılmaz', () => {
    const S: Duzlem = { o: [0, 0, 0], u: [1, 0, 0], v: [0, 0, 1] }; const a = noktaAc(cizgi(), S, 3)!; yakin(ortasi3(a), [200 / 3, 0, 80 / 3]); expect(uzaya(S, [100, 80])).toEqual([100, 0, 80]);
    const y = yoldaki(a, (p) => [p[0], -p[2]], [60, 4])!; expect(y.u).toBeCloseTo(4, 6); yakin(y.w, [60, 0, 0]);
    expect(noktalanir(el({ k: 'dim' }) as El)).toBe(false); expect(noktaAc(cizgi(), null, 3)).toBeNull();
  });
});
