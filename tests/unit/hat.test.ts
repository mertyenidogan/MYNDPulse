import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { aiMd, aiText, applyAi, parseAi } from '../../src/core/ai';
import { bimDelta } from '../../src/core/bim';
import { donustur } from '../../src/core/donusum';
import { writeDxf } from '../../src/core/dxf';
import { V } from '../../src/core/hacim';
import { bakisArasi, esitHat, hatBol, hatBoy, hatNok, hatPlan, hatYaz, havaDuzlemi, havaya, ikiAci, sadeHat, type Isin } from '../../src/core/hat';
import type { El, Hat, XYZ } from '../../src/core/types';

const uzak = (a: XYZ, b: XYZ) => V.boy(V.cik(a, b)), isin = (g: XYZ, l: XYZ[]): Isin[] => l.map((p) => ({ o: g, y: V.bir(V.cik(p, g)) }));
/** Noktanın eğriye uzaklığı */
const egriye = (p: XYZ, l: XYZ[]) => Math.min(...esitHat(l, 1500).map((q) => uzak(p, q))), sapma = (a: XYZ[], b: XYZ[]) => Math.max(...a.map((p) => egriye(p, b)));
const hat = (l: XYZ[], o: object = {}): Hat => ({ id: 'hat1aaaa', k: 'hat', c: [1, 'a'], L: 'eskiz', z: 1, col: '#D7262B', w: 3, p: hatYaz(l), ...o }) as unknown as Hat;
const N = 60, t = (i: number) => i / (N - 1), dizi = (f: (t: number) => XYZ) => Array.from({ length: N }, (_, i) => f(t(i)));

describe('ekrandan uzaya', () => {
  const g: XYZ = [300, -1200, 700];
  it('iki duvar arasına sarkan gergi düşey düzlemde kalır ve uçları yerindedir', () => {
    const a: XYZ = [0, 0, 250], b: XYZ = [600, 0, 250], asil = dizi((s) => [600 * s, 0, 250 - 240 * s * (1 - s)]), l = havaya(isin(g, asil), a, b)!; expect(uzak(l[0], a)).toBeLessThan(1e-6); expect(uzak(l.at(-1)!, b)).toBeLessThan(1e-6); expect(sapma(l, asil)).toBeLessThan(1);
  });
  it('merdiven korkuluğu gibi eğimli çizgi dik düzlemde durur', () => { const a: XYZ = [0, 0, 90], b: XYZ = [300, 100, 370], asil = dizi((s) => [300 * s, 100 * s, 90 + 280 * s + 25 * Math.sin(s * Math.PI)]); expect(sapma(havaya(isin(g, asil), a, b)!, asil)).toBeLessThan(1); });
  it('üstten bakınca saçağın kenarı yatay kıvrılır', () => { const ust: XYZ = [300, -80, 2500], a: XYZ = [0, 0, 280], b: XYZ = [600, 0, 280], asil = dizi((s) => [600 * s, -150 * Math.sin(s * Math.PI), 280]); const l = havaya(isin(ust, asil), a, b)!; l.forEach((p) => expect(p[2]).toBeCloseTo(280, 0)); expect(sapma(l, asil)).toBeLessThan(1); });
  it('bir ucu boştaysa başladığı yerden geçen, bakana dönük dik düzleme oturur', () => { const a: XYZ = [0, 0, 200], n = havaDuzlemi(a, null, V.bir(g))!, l = havaya(isin(g, dizi((s) => V.art(a, [n[1], -n[0], 0.4], 300 * s))), a, null)!; expect(n[2]).toBe(0); l.forEach((p) => expect(Math.abs(V.ic(V.cik(p, a), n))).toBeLessThan(0.01)); });
  it('uçları birbirine değen halka da çözülür', () => { const a: XYZ = [0, 0, 200], n = havaDuzlemi(a, null, V.bir(V.cik(g, a)))!, u: XYZ = [n[1], -n[0], 0], asil = dizi((s) => [u[0] * 80 * Math.sin(s * 6.28), u[1] * 80 * Math.sin(s * 6.28), 280 - 80 * Math.cos(s * 6.28)]); expect(sapma(havaya(isin(g, asil), asil[0], asil.at(-1)!)!, asil)).toBeLessThan(3); });
  it('göze doğru giden çizgide nokta uçlardan çok uzağa kaçmaz', () => { const a: XYZ = [300, -200, 200], b: XYZ = V.art(g, V.cik(a, g), 0.55), l = havaya(isin(g, dizi((s) => V.art(V.art(a, V.cik(b, a), s), [6 * Math.sin(s * 9), 0, 5]))), a, b)!; l.forEach((p) => { expect(uzak(p, a)).toBeLessThan(uzak(a, b) * 1.8); }); });
  it('hiçbir ucu yüzeye değmeyen çizgi yer bulamaz', () => { expect(havaya(isin(g, [[0, 0, 0], [10, 0, 0]]), null, null)).toBeNull(); });
});

describe('iki açıdan tek eğri', () => {
  const g1: XYZ = [300, -1400, 600], g2: XYZ = [1500, -600, 500], asil = dizi((s) => [600 * s, 160 * Math.sin(s * Math.PI), 250 + 90 * Math.sin(s * Math.PI * 2)]);
  // İlk çizim derinliği bilmez: eğri iki ucun düzleminde görünür
  const ilk = havaya(isin(g1, asil), asil[0], asil.at(-1)!)!;
  it('ikinci bakış derinliği geri getirir', () => { expect(sapma(ilk, asil)).toBeGreaterThan(60); const l = ikiAci(ilk, g1, isin(g2, asil))!; /* 6 metrelik eğride en çok 8 cm: ışınların çizgiye teğet kaldığı yerde derinlik komşusundan gelir */ expect(sapma(l, asil)).toBeLessThan(8); expect(sapma(asil, l)).toBeLessThan(8); });
  it('ters yönde çizilince de aynı eğriyi verir', () => { const l = ikiAci(ilk, g1, isin(g2, [...asil].reverse()))!; expect(sapma(l, asil)).toBeLessThan(8); expect(uzak(l[0], asil[0])).toBeLessThan(6); });
  it('beş eğri, altı bakış, titreyen el: çizginin yönü kameranın dönüşüne paralelken de yerini bulur', () => {
    const kam = (yaw: number, pitch: number): XYZ => V.art([300, 200, 0], [Math.cos(pitch) * Math.cos(yaw), Math.cos(pitch) * Math.sin(yaw), Math.sin(pitch)], 1700), k1 = kam(-1.05, 0.72), P = Math.PI, son: number[] = [];
    const egri: ((s: number) => XYZ)[] = [(s) => [600 * s, -150 * Math.sin(s * P), 280], (s) => [60 + 270 * s, 500 - 90 * s - 70 * Math.sin(s * P), 95 * (1 - s) + 45 * Math.sin(s * P)], (s) => [300 * s, 100 * s + 40 * Math.sin(s * 2 * P), 90 + 280 * s], (s) => [150 * Math.cos(s * 5), 150 * Math.sin(s * 5), 280 * s], (s) => [600 * s, 160 * Math.sin(s * P), 250 + 90 * Math.sin(s * 2 * P)]];
    for (const f of egri) for (const [dy, dp] of [[0.5, 0], [1.09, 0.13], [1.57, 0], [0.6, -0.5], [-1, 0], [0.1, 0.7]]) for (const el of [0, 2]) { const T = dizi(f), l = ikiAci(havaya(isin(k1, T), T[0], T.at(-1)!)!, k1, isin(kam(-1.05 - dy, 0.72 + dp), T.map((p, i) => V.art(p, [el * Math.sin(i * 1.3), 0, el * Math.cos(i * 0.9)]))))!; son.push(sapma(l, T)); }
    expect(son).toHaveLength(60); expect(Math.max(...son)).toBeLessThan(12); expect(son.reduce((a, b) => a + b) / son.length).toBeLessThan(3.5); if (process.env.OLC) writeFileSync(process.env.OLC, `en çok ${Math.max(...son)} ortalama ${son.reduce((a, b) => a + b) / son.length}`);
  });
  it('elin birkaç piksellik titremesi eğriyi dağıtmaz', () => { const l = ikiAci(ilk, g1, isin(g2, asil.map((p, i) => V.art(p, [2.5 * Math.sin(i * 7), 0, 2.5 * Math.cos(i * 5)]))))!; expect(sapma(l, asil)).toBeLessThan(16); });
  it('yeni bakıştan görünüş çizilenin aynısıdır', () => { const cizilen = asil.map((p): XYZ => [p[0], p[1], p[2] + 30 * Math.sin((p[0] / 600) * Math.PI)]), I = isin(g2, cizilen), l = ikiAci(ilk, g1, I)!; for (const p of l) expect(Math.max(...I.map((q) => V.ic(q.y, V.bir(V.cik(p, g2)))))).toBeGreaterThan(Math.cos(0.012)); });
  it('bakışların arasındaki açıyı ölçer', () => { expect(bakisArasi([[0, 0, 0]], [100, 0, 0], [0, 100, 0])).toBeCloseTo(90); expect(bakisArasi(asil, g1, V.art(g1, [20, 0, 0]))).toBeLessThan(2); });
});

describe('havada çizgi nesnesi', () => {
  const l: XYZ[] = [[0, 0, 100], [100, 0, 100], [200, 0, 200]], e = hat(l, { bas: { ref: 'b:guid1@k2|a', ad: 'Güney duvarı' }, son: { ref: 'zemin', ad: 'Zemin' }, goz: [0, -900, 300] });
  it('yazılır, okunur, sadeleşir', () => { expect(hatNok(e)).toEqual(l); expect(hatPlan(e)).toEqual([[0, 0], [100, 0], [200, 0]]); expect(hatBoy(l)).toBeCloseTo(100 + Math.SQRT2 * 100); expect(sadeHat(dizi((s) => [100 * s, 0, 50]), 0.1)).toHaveLength(2); });
  it('silgi böler; uçta kalan parça değdiği yüzeyi bilir', () => { const p = hatBol(e, 1, (q) => Math.abs(q[0] - 50) < 10)!; expect(p).toHaveLength(2); expect(p[0].bas).toEqual(e.bas); expect(p[0].son).toBeUndefined(); expect(p[1].son).toEqual(e.son); expect(new Set(p.map((q) => q.id)).size).toBe(2); expect(hatBol(e, 1, () => false)).toBeNull(); });
  it('planda dönünce kot değişmez', () => { const y = donustur(e, { c: [0, 0], a: 90 }) as Hat; expect(hatNok(y)[2].map(Math.round)).toEqual([0, 200, 200]); expect(y.goz).toBeUndefined(); });
  it('DXF’e üç boyutlu çoklu çizgi olarak çıkar', () => { const t = writeDxf([e]); expect(t).toContain('MYND_ESKIZ_HAVA'); const s = t.split(/\r?\n/).map((x) => x.trim()), i = s.indexOf('POLYLINE'); expect(s.slice(i, i + 16).join(' ')).toMatch(/POLYLINE 8 MYND_ESKIZ_HAVA 66 1 .* 70 8/); expect(s.filter((x) => x === 'VERTEX')).toHaveLength(3); });
  const meta = { project: 'P', code: 'K', sheet: 'Zemin', proposal: 'A', revision: 'R01', at: '2026-12-29', status: 'taslak', istek: 'Bak', adet: 1 };
  it('AI metni kotu ve uçlarını söyler; md dosyası makineye okunur verir', () => { const t = aiText(meta, null, [e]); expect(t).toContain('Havada çizgiler (1)'); expect(t).toMatch(/2\.41 m · kot 100–200 · Güney duvarı \(BIM guid1@k2\) → Zemin/); expect(t).toContain('[200,0,200]'); const d = aiMd(meta, null, [e]); expect(d).toContain('## Havada çizgiler (1)'); expect(d).toMatch(/"havada":\[[\s\S]*"xyz":\[\[0,0,100\]/); });
  it('BIM farkında uzay noktaları ve değdiği elemanlar vardır', () => { const [s] = (bimDelta(null, [e], meta) as any).sketches; expect(s.surface).toBe('space'); expect(s.items[0]).toMatchObject({ kind: 'curve3d', world: l, from: { guid: 'guid1', level: 'k2', face: 'a' }, to: { name: 'Zemin' } }); });
  it('AI üç sayılı noktalarla havada çizgi önerebilir', () => { const [p] = parseAi('```json\n' + JSON.stringify({ format: 'mynd-eskiz-oneri', version: 1, proposals: [{ title: 'x', ops: [{ op: 'line', points: [[0, 0, 280], [300, 0, 280]], color: '#1F5FBF' }, { op: 'line', points: [[0, 0], [300, 0]] }] }] }) + '\n```'), s = applyAi([] as El[], p, null).els as any[]; expect(s[0]).toMatchObject({ k: 'hat', p: [0, 0, 280, 300, 0, 280], col: '#1F5FBF' }); expect(s[1].k).toBe('line'); });
});
