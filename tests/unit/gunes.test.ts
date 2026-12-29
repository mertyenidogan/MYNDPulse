import { describe, expect, it } from 'vitest';
import { acisi, gunAdi, gunBoyu, gunes, gunNo, GUNLER, kuzeyYonu, nerede, saatAdi, YERLER, yerOku } from '../../src/core/gunes';

const IST = YERLER[0], HAZ = gunNo(6, 21), ARA = gunNo(12, 21), MAR = gunNo(3, 21), dk = (s: string) => +s.slice(0, 2) * 60 + +s.slice(3);
describe('güneşin yeri', () => {
  it('öğle yüksekliği enlemden bulunur', () => {
    for (const [g, d] of [[HAZ, 23.44], [ARA, -23.44], [MAR, 0.1]] as const) { const o = gunBoyu(IST, g)!.ogle, s = gunes(IST, 0, g, o); expect(Math.abs(s.yuk - (90 - IST.enlem + d))).toBeLessThan(0.6); expect(Math.abs(s.az - 180)).toBeLessThan(0.6); }
  });
  it('İstanbul gün doğumu ve batımı', () => {
    for (const [g, a, b] of [[HAZ, '05:32', '20:39'], [ARA, '08:25', '17:38']] as const) { const q = gunBoyu(IST, g)!; expect(Math.abs(q.dog - dk(a))).toBeLessThan(4); expect(Math.abs(q.bat - dk(b))).toBeLessThan(4); }
  });
  it('ekinoksta tam doğudan doğar, tam batıdan batar', () => {
    const q = gunBoyu(IST, MAR)!; expect(Math.abs(gunes(IST, 0, MAR, q.dog).az - 90)).toBeLessThan(1.5); expect(Math.abs(gunes(IST, 0, MAR, q.bat).az - 270)).toBeLessThan(1.5); expect(Math.abs(gunes(IST, 0, MAR, q.bat).yuk)).toBeLessThan(1.1);
  });
  it('yön birimdir; öğlen güneş güneydedir, kuzey dönünce o da döner', () => {
    const o = gunBoyu(IST, MAR)!.ogle, a = gunes(IST, 0, MAR, o).s, b = gunes(IST, 90, MAR, o).s; expect(Math.hypot(...a)).toBeCloseTo(1, 9); expect(a[1]).toBeLessThan(-0.6); expect(Math.abs(a[0])).toBeLessThan(0.01);
    expect(b[0]).toBeCloseTo(a[1], 3); expect(b[2]).toBeCloseTo(a[2], 9); const n = kuzeyYonu(90); expect(n[0]).toBeCloseTo(1); expect(n[1]).toBeCloseTo(0); expect(b[0] * n[0] + b[1] * n[1]).toBeLessThan(-0.6);
  });
  it('sabah doğuda, akşam batıda', () => { expect(nerede(gunes(IST, 0, HAZ, 480).az)).toBe('doğuda'); expect(nerede(gunes(IST, 0, HAZ, 1140).az)).toBe('batıda'); expect(gunes(IST, 0, HAZ, 480).s[0]).toBeGreaterThan(0.5); expect(gunes(IST, 0, HAZ, 60).yuk).toBeLessThan(0); });
  it('kutupta gün hiç bitmez ya da hiç başlamaz', () => { const k = { ad: 'k', enlem: 80, boylam: 0, dilim: 0 }; expect(gunBoyu(k, HAZ)).toMatchObject({ dog: 0, bat: 1439 }); expect(gunBoyu(k, ARA)).toBeNull(); expect(gunes(k, 0, ARA, 720).yuk).toBeLessThan(0); });
  it('güney yarıkürede öğle güneşi kuzeydedir', () => { const y = { ad: 's', enlem: -33.87, boylam: 151.2, dilim: 10 }, o = gunBoyu(y, HAZ)!.ogle; expect(nerede(gunes(y, 0, HAZ, o).az)).toBe('kuzeyde'); });
  it('gün ve saat adları', () => { expect(gunAdi(HAZ)).toBe('21 Haziran'); expect(gunAdi(1)).toBe('1 Ocak'); expect(gunAdi(365)).toBe('31 Aralık'); expect(gunNo(2, 29)).toBe(59); expect(saatAdi(965)).toBe('16:05'); expect(GUNLER.map(([a, n]) => a.slice(0, 2) === gunAdi(n).slice(0, 2) && gunAdi(n).includes(a.slice(3))).every(Boolean)).toBe(true); expect(acisi(-90)).toBe(270); expect(acisi(359.98)).toBe(0); });
  it('saat farkı verilmeyen yerde boylamdan bulunur ve tahmini diye işaretlenir', () => {
    const B = yerOku({ lat: 52.5, lon: 13.4, name: 'Berlin' })!; expect(B).toMatchObject({ dilim: 1, tahmini: 1 }); const q = gunBoyu(B, HAZ)!; expect(Math.abs(q.ogle - 727)).toBeLessThan(5); expect(yerOku({ lat: 40.7, lon: -74 })).toMatchObject({ dilim: -5, tahmini: 1 });
    for (const [lat, lon] of [[41, 29], [36.9, 30.7], [38.5, 43.4], [40.1, 26.4]]) expect(yerOku({ lat, lon })).toMatchObject({ dilim: 3 }); expect(yerOku({ lat: 41, lon: 29 })).not.toHaveProperty('tahmini'); expect(yerOku({ lat: 52.5, lon: 13.4, utcOffset: 2 })).toEqual({ ad: 'BIM konumu', enlem: 52.5, boylam: 13.4, dilim: 2 });
  });
  it('BIM konumu okunur, bozuk olan alınmaz', () => { expect(yerOku({ lat: 40.1, lon: 29, name: ' Arsa ' })).toEqual({ ad: 'Arsa', enlem: 40.1, boylam: 29, dilim: 3 }); expect(yerOku({ lat: 40.1, lon: 29, utcOffset: 2 })?.dilim).toBe(2); for (const q of [null, {}, { lat: 'a', lon: 3 }, { lat: 91, lon: 3 }, { lat: 40, lon: NaN }]) expect(yerOku(q)).toBeNull(); });
});
