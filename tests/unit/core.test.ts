import { describe, expect, it } from 'vitest';
import { mergeInto, revLabels, nextLetter, isRec, type RecMap } from '../../src/core/merge';
import type { BaseModel, El, Furn, Rec, XY } from '../../src/core/types';
import { emptyBase } from '../../src/core/types';
import { area, centroid, offsetPath, ortho, packStroke, unpackStroke, rot } from '../../src/core/geom';
import { TEFRIS, symbol, eslestir, araTefris } from '../../src/core/tefris';
import { snapIntoWall, snapPoints, snapToWall, wallAxes, wallFaces } from '../../src/core/base';
import { bimDelta, furnFromBase, parseBim } from '../../src/core/bim';
import { parseDxf, writeDxf, decodeDxf, primPath } from '../../src/core/dxf';
import { legacyFromHtml, parseLegacy } from '../../src/core/legacy';
import { aiMd, aiText, applyAi, fark, parseAi } from '../../src/core/ai';

const rec = (id: string, n: number, a: string, v = 0): Rec => ({ id, k: 'folder', c: [n, a], v } as Rec);

describe('birleştirme', () => {
  it('sıra, tekrar ve gruplama sonucu değiştirmez', () => {
    const all: Rec[] = [];
    for (let i = 0; i < 400; i++) all.push(rec('r' + (i % 23), (i * 7919) % 61, 'abc'[i % 3], i));
    // aynı saat iki farklı içerik taşıyamaz: ilk geleni tut
    const uniq = [...new Map(all.map((r) => [r.id + r.c, r])).values()];
    const run = (l: Rec[]) => { const m: RecMap = new Map(); mergeInto(m, l); return JSON.stringify([...m].sort()); };
    const ref = run(uniq);
    for (let k = 0; k < 20; k++) {
      const s = [...uniq, ...uniq.slice(0, 50)].map((v) => [Math.sin(k * 97 + (v as any).v * 13), v] as const).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
      expect(run(s)).toBe(ref);
    }
  });
  it('bozuk kayıt ve saat zehirlemesi reddedilir', () => {
    expect(isRec({ id: 'a', k: 'x', c: [1, 'z'] })).toBe(true);
    for (const b of [null, [], {}, { id: '', k: 'x', c: [1, 'a'] }, { id: 'a', k: 'x', c: [2 ** 53, 'a'] }, { id: 'a', k: 'x', c: [-1, 'a'] }, { id: 'a', k: 'x', c: ['1', 'a'] }, { id: 'a', k: 1, c: [1, 'a'] }]) expect(isRec(b)).toBe(false);
  });
  it('çevrimdışı çakışan revizyon numarası kaymaz', () => {
    const l = revLabels([{ id: 'x', no: 1, c: [1, 'a'] }, { id: 'z', no: 2, c: [9, 'b'] }, { id: 'y', no: 2, c: [5, 'a'] }]);
    expect([l.get('x'), l.get('y'), l.get('z')]).toEqual(['R01', 'R02', 'R02b']);
  });
  it('öneri harfleri', () => {
    expect(nextLetter([])).toBe('A'); expect(nextLetter(['A', 'B'])).toBe('C');
    expect(nextLetter([...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'])).toBe('AA');
  });
});

describe('geometri', () => {
  it('alan ve ağırlık merkezi, büyük koordinatta da', () => {
    const o = 9e6, p: XY[] = [[o, o], [o + 400, o], [o + 400, o + 300], [o, o + 300]];
    expect(area(p) / 1e4).toBeCloseTo(12, 6); expect(centroid(p)[0]).toBeCloseTo(o + 200, 3); expect(centroid(p)[1]).toBeCloseTo(o + 150, 3);
  });
  it('kalem basıncı ve yatıklığı aynı sayıda saklanır', () => {
    const r = unpackStroke(packStroke([{ x: 0, y: 0, p: 0, e: 0 }, { x: 5, y: 0, p: 1, e: 0 }, { x: 10, y: 0, p: 0.37, e: 1 }, { x: 15, y: 0, p: 1, e: 0.56 }])); expect(r.map((q) => q.p)).toEqual([0, 1, 0.37, 1]); expect(r.map((q) => Math.round((q.e ?? 0) * 9))).toEqual([0, 0, 9, 5]); expect(r[0].e).toBeUndefined();
  });
  it('kalem sıkıştırma 0,05 cm içinde geri açılır, hata birikmez', () => {
    const pts = Array.from({ length: 500 }, (_, i) => ({ x: 1234.567 + i * 0.333, y: -987.654 + Math.sin(i / 9) * 40, p: (i % 10) / 10 }));
    unpackStroke(packStroke(pts)).forEach((q, i) => { expect(Math.abs(q.x - pts[i].x)).toBeLessThan(0.0501); expect(Math.abs(q.y - pts[i].y)).toBeLessThan(0.0501); expect(q.p).toBeCloseTo(pts[i].p, 2); });
  });
  it('duvar gönyesi', () => {
    const o = offsetPath([[0, 0], [100, 0], [100, 100]], 10);
    expect(o[1][0]).toBeCloseTo(90); expect(o[1][1]).toBeCloseTo(10);
  });
  it('ortho', () => { const q = ortho([0, 0], [100, 4]); expect(q[1]).toBeCloseTo(0); const r = ortho([0, 0], [100, 30], 3); expect(r).toEqual([100, 30]); });
});

describe('tefriş', () => {
  it('her sembol sonlu ve kendi ölçüsünün içinde (kapı kanadı hariç)', () => {
    for (const t of TEFRIS) for (const k of [0.6, 1, 1.7]) {
      const w = t.w * k, d = t.d * k, s = symbol(t.id, w, d);
      expect(s.o.length, t.id).toBeGreaterThan(0);
      for (const p of [...s.o, ...(s.i ?? [])]) for (const [x, y] of primPath(p).pts) {
        expect(Number.isFinite(x) && Number.isFinite(y), t.id).toBe(true);
        if (!t.bosluk) { expect(Math.abs(x), `${t.id} x${k}`).toBeLessThanOrEqual(w / 2 + 0.6); expect(Math.abs(y), `${t.id} y${k}`).toBeLessThanOrEqual(d / 2 + 0.6); }
      }
    }
  });
  it('kodlar tekil, arama Türkçe harfe takılmaz', () => {
    expect(new Set(TEFRIS.map((t) => t.id)).size).toBe(TEFRIS.length);
    expect(araTefris('gardirop').length).toBe(2); expect(araTefris('DUŞ').length).toBeGreaterThan(1); expect(araTefris('tezgah').length).toBeGreaterThan(0);
  });
  it('BIM adları kütüphaneye eşlenir', () => {
    expect(eslestir('Çift Kişilik Yatak 160x200')).toBe('yatak-cift'); expect(eslestir('SOFA_3')).toBe('koltuk-uclu'); expect(eslestir('Klozet')).toBe('klozet');
    expect(eslestir('klozet')).toBe('klozet'); expect(eslestir('Xyz 12')).toBeUndefined(); expect(eslestir('Mutfak Eviyesi')).toBe('evye');
  });
});

const oda = (): BaseModel => { const m = emptyBase('Kat', 'test'); m.walls = [
  { guid: 'g', a: [0, 0], b: [500, 0], t: 20 }, { guid: 's', a: [500, 0], b: [500, 400], t: 20 }, { guid: 'k', a: [500, 400], b: [0, 400], t: 20 }, { guid: 'b', a: [0, 400], b: [0, 0], t: 20 }]; return m; };

describe('duvara yaslama', () => {
  const f = wallFaces(oda(), []);
  it.each([['kuzey', [250, 335], 0, [250, 345]], ['güney', [250, 60], 180, [250, 55]], ['batı', [60, 200], 90, [55, 200]], ['doğu', [440, 200], 270, [445, 200]]] as [string, XY, number, XY][])('%s duvarı', (_n, at, r, son) => {
    const s = snapToWall(at, 90, f, 30)!;
    expect(s.r).toBeCloseTo(r); expect(s.at[0]).toBeCloseTo(son[0]); expect(s.at[1]).toBeCloseTo(son[1]);
    const sirt = rot([0, 45], s.r); // sırt gerçekten duvar yüzünde
    const p: XY = [s.at[0] + sirt[0], s.at[1] + sirt[1]];
    expect(Math.min(Math.abs(p[0] - 10), Math.abs(p[0] - 490), Math.abs(p[1] - 10), Math.abs(p[1] - 390))).toBeLessThan(0.01);
  });
  it('odanın ortasında yapışmaz', () => expect(snapToWall([250, 200], 90, f, 30)).toBeNull());
  it('kapı duvar eksenine oturur ve kalınlığı alır', () => { const s = snapIntoWall([250, 12], 0, wallAxes(oda(), []), 30)!; expect(s.at).toEqual([250, 0]); expect(s.d).toBe(20); expect(s.r).toBeCloseTo(0); });
  it('uç nokta yakalama', () => { const s = snapPoints(oda(), []); expect(s.near([497, 398], 10)).toEqual([500, 400]); expect(s.near([250, 200], 10)).toBeNull(); });
});

const bim = () => ({
  format: 'mynd-bim-exchange', version: 1, units: 'mm', source: { app: 'MYND BIM', file: 'ornek.mbim', revision: 'R4' }, project: { name: 'Örnek', code: 'ORN' },
  levels: [{ guid: 'L1', name: 'Zemin', elevation: 0, walls: [{ guid: 'w1', a: [0, 0], b: [5000, 0], thickness: 200 }, { guid: 'bozuk', a: [0, 0], thickness: 200 }],
    openings: [{ guid: 'd1', kind: 'door', wall: 'w1', at: [1000, 0], width: 900 }], rooms: [{ guid: 'r1', name: 'Salon', outline: [[0, 0], [5000, 0], [5000, 4000], [0, 4000], [0, 0]] }],
    furniture: [{ guid: 'f1', type: 'Üçlü koltuk', at: [2500, 3500], angle: 0, width: 2200, depth: 900 }, { guid: 'f2', type: 'Özel vitrin', at: [100, 100], width: 800, depth: 400 }] }],
});

describe('BIM', () => {
  it('birim çevirir, bozuk nesneyi sayar, halkayı kapatmaz', () => {
    const b = parseBim(bim()), m = b.levels[0].model;
    expect(m.walls).toHaveLength(1); expect(m.walls[0].b).toEqual([500, 0]); expect(m.walls[0].t).toBe(20);
    expect(b.warnings[0]).toContain('1 nesne'); expect(m.rooms[0].outline).toHaveLength(4); expect(m.rooms[0].area).toBeCloseTo(20);
    expect(m.openings[0].depth).toBe(20); expect(m.furniture[0].type).toBe('koltuk-uclu'); expect(m.furniture[1].type).toBe('Özel vitrin');
  });
  it('yanlış biçim, sürüm ve birim açık hata verir', () => {
    expect(() => parseBim({})).toThrow(); expect(() => parseBim({ ...bim(), version: 2 })).toThrow(/sürüm/); expect(() => parseBim({ ...bim(), units: 'inch' })).toThrow(/Birim/);
  });
  it('geri dönüş farkı: taşınan, silinen, eklenen, çoğaltılan', () => {
    const m = parseBim(bim()).levels[0].model; const els = furnFromBase(m).map((e, i) => ({ ...e, id: 'e' + i, c: [1, 'a'] }) as Furn);
    const meta = { project: 'Ö', code: 'O', sheet: 'Z', proposal: 'A', revision: '', at: '' };
    expect(bimDelta(m, els, meta).furniture).toEqual([]);
    const y: El[] = [{ ...els[0], at: [300, 350] }, { ...els[0], id: 'kopya' }, { ...els[0], id: 'yeni', ref: undefined, f: 'berjer' }];
    const d = bimDelta(m, y, meta).furniture.map((q: any) => [q.op, q.guid ?? q.id]);
    expect(d).toEqual([['update', 'f1'], ['add', 'kopya'], ['add', 'yeni'], ['delete', 'f2']]);
  });
});

describe('DXF', () => {
  it('yazılan dosya geri okunur, ölçü korunur', () => {
    const c = [1, 'a'] as [number, string];
    const els: El[] = [{ id: '1', k: 'wall', c, L: 'yapi', z: 1, p: [[0, 0], [500, 0]], t: 20 }, { id: '2', k: 'note', c, L: 'n', z: 2, at: [10, 20], t: 'Çalışma ığüş', col: '#000000', s: 15 }, { id: '3', k: 'furn', c, L: 't', z: 3, f: 'yatak-tek', at: [1000, 1000], r: 90, w: 90, d: 200 }];
    const t = writeDxf(els), r = parseDxf(t, 'x.dxf');
    expect(r.model.texts[0].t).toBe('Çalışma ığüş');
    const duvar = r.model.lines.find((l) => l.l === 'MYND_ESKIZ_DUVAR')!; expect([...duvar.p].sort((a, b) => a - b)).toEqual([-10, -10, 0, 0, 10, 10, 500, 500]);
    const x = r.model.lines.filter((l) => l.l === 'MYND_ESKIZ_TEFRIS').flatMap((l) => l.p.filter((_, i) => i % 2 === 0)); expect(Math.min(...x)).toBeCloseTo(900); expect(Math.max(...x)).toBeCloseTo(1100);
  });
  it('blok, kapalı katman, yay çoklu çizgi', () => {
    const g = (...a: (string | number)[]) => a.join('\n');
    const t = [g(0, 'SECTION', 2, 'TABLES', 0, 'LAYER', 2, 'GIZLI', 62, -3, 0, 'ENDSEC'), g(0, 'SECTION', 2, 'BLOCKS', 0, 'BLOCK', 2, 'K', 10, 5, 20, 0, 0, 'LINE', 8, 0, 10, 5, 20, 0, 11, 15, 21, 0, 0, 'ENDBLK', 0, 'ENDSEC'),
      g(0, 'SECTION', 2, 'ENTITIES', 0, 'INSERT', 8, 'MOB', 2, 'K', 10, 100, 20, 100, 41, 2, 42, 2, 50, 90, 0, 'LINE', 8, 'GIZLI', 10, 0, 20, 0, 11, 9, 21, 9, 0, 'LWPOLYLINE', 8, 'A', 90, 2, 70, 0, 10, 0, 20, 0, 42, 1, 10, 10, 20, 0, 0, 'ENDSEC', 0, 'EOF')].join('\n');
    const m = parseDxf(t, 'b.dxf').model; expect(m.lines).toHaveLength(2);
    expect(m.lines[0]).toMatchObject({ l: 'MOB', p: [100, 100, 100, 120] });
    const y = m.lines[1].p.filter((_, i) => i % 2); expect(Math.min(...y)).toBeCloseTo(-5); // artı bulge: saat yönü tersine, alttan geçer
  });
  it('ANSI 1254 Türkçe harf', () => {
    const b = Uint8Array.from([...'9\n$DWGCODEPAGE\n3\nANSI_1254\n'].map((c) => c.charCodeAt(0)).concat([0xde, 0xfd, 0xf0])); expect(decodeDxf(b.buffer)).toContain('Şığ');
  });
});

describe('eski eskiz', () => {
  const v = { id: 'P1', title: 'Tip A', w: 2220, h: 1880, plan: { sx: 2, sy: 2, s: 2, x0: -40, y1: 745, x1: 1070, y0: -195, ox: 0, hdr: 0 }, data: 'data:image/png;base64,AA==', findings: [{ text: 'Dar', sev: 'Kritik', cm: [[5, 6]] }], decision: 'ONAY',
    marks: [{ type: 'pen', color: '#d7262b', points: [{ x: 0, y: 0 }, { x: 1, y: 1 }], width_cm: 4 }, { type: 'rect', plan_cm: [[0, 0], [100, 50]], volume: 'Salon' }, { type: 'pin', plan_cm: [7, 8], note: 'bak' }, { type: 'zzz' }] };
  it('görsel ve işaretler plan koordinatına oturur', () => {
    const h = `<html><script id="assets" type="application/json">${JSON.stringify({ format: 'mynd-kat-plani-eskiz', project: { code: 'U', name: 'N' }, views: [v] })}</script></html>`;
    const s = parseLegacy(legacyFromHtml(h)!).sheets[0];
    expect(s.image).toMatchObject({ x: -40, y: -195, w: 1110, h: 940 }); expect(s.status).toBe('onay'); expect(s.bad).toBe(1);
    const p = unpackStroke((s.els[0] as any).p); expect([p[0].x, p[0].y, p[1].x, p[1].y]).toEqual([-40, 745, 1070, -195]);
    expect((s.els[1] as any).p).toHaveLength(4); expect((s.els[2] as any).t).toBe('bak'); expect((s.els[3] as any).t).toBe('Kritik: Dar');
  });
});

describe('AI', () => {
  const c = [1, 'a'] as [number, string];
  const els: El[] = [{ id: 'abcd1111zzzz', k: 'furn', c, L: 'tefris', z: 1, f: 'koltuk-uclu', at: [250, 345], r: 0, w: 220, d: 90 }, { id: 'efgh2222zzzz', k: 'furn', c, L: 'tefris', z: 2, f: 'sehpa', at: [250, 200], r: 0, w: 110, d: 60 }];
  const meta = { project: 'P', code: 'K', sheet: 'Zemin', proposal: 'A', revision: 'R01', at: '2026-12-29', status: 'taslak', istek: 'Koltuğu çevir', adet: 2 };
  it('metin kimlik, mekân ve isteği taşır', () => { const m = oda(); m.rooms = [{ guid: 'r', name: 'Salon', outline: [[0, 0], [500, 0], [500, 400], [0, 400]] }]; const t = aiText(meta, m, els); expect(t).toContain('[abcd]'); expect(t).toContain('mekân: Salon'); expect(t).toContain('Koltuğu çevir'); expect(t).toContain('20.00 m2'); });
  const yanit = 'Bence {iyi} olur.\n```json\n' + JSON.stringify({ format: 'mynd-eskiz-oneri', version: 1, proposals: [{ title: 'Ters', why: 'ışık', ops: [{ op: 'move', id: '[abcd]', at: [250, 55], angle: 180 }, { op: 'delete', id: 'efgh' }, { op: 'add', item: 'berjer', at: [100, 100] }, { op: 'delete', id: 'yok1' }, { op: 'add', item: 'berjer', at: [99999, 0] }, { op: 'patla' }] }] }) + '\n```\nKolay gelsin }';
  it('yanıtı okur, kopyada uygular, sorunları söyler', () => {
    const p = parseAi(yanit)[0], r = applyAi(els, p, [0, 0, 500, 400]) as { els: any[]; warnings: string[] };
    expect(r.els.map((e) => e.f)).toEqual(['koltuk-uclu', 'berjer']); expect(r.els[0]).toMatchObject({ at: [250, 55], r: 180 }); expect(els[0]).toMatchObject({ at: [250, 345] });
    expect(r.warnings).toHaveLength(3); /* var olan nesne kimliğini korur: yüzeyine çizilenler kopyada da bağlı kalır */ expect(r.els.map((e) => e.id)).toEqual(['abcd1111zzzz', undefined]); expect(r.els.every((e) => e.c === undefined)).toBe(true);
  });
  it('bloksuz yanıt açık hata verir', () => expect(() => parseAi('Güzel olmuş')).toThrow(/bulunamadı/));
  it('metindeki örnek blok kendi okuyucusundan geçer', () => { const p = parseAi(aiText(meta, null, els))[0]; expect(p.bad).toEqual([]); expect(p.ops).toHaveLength(8); });
  it('yüklenecek .md: okunur bölüm, geçerli JSON, programın okuyacağı yanıt biçimi', () => {
    const m = oda(); m.rooms = [{ guid: 'r', name: 'Salon | büyük', outline: [[0, 0], [500, 0], [500, 400], [0, 400]] }]; const l = [...els, { id: 'nott3333zzzz', k: 'note', c, L: 'notlar', z: 3, at: [100, 100], t: 'Masa `yaklaşsın`', col: '#D7262B', s: 15 }, { id: 'cizg4444zzzz', k: 'stroke', c, L: 'eskiz', z: 4, m: 'kalem', w: 3, col: '#1E1E1E', p: packStroke([{ x: 100, y: 100, p: 0.5 }, { x: 200, y: 150, p: 0.5 }]) }] as El[], t = aiMd(meta, m, l, [], 'x.png');
    expect(t).toMatch(/^# P \(K\) · Zemin · Öneri A\n/); expect(t).toContain('## İstek\n\nKoltuğu çevir'); expect(t).toContain('| Salon \\| büyük | 20,00 m² | 5,00 × 4,00 m |'); expect(t).toMatch(/\*\*Salon \\\| büyük:\*\* Üçlü koltuk 220 × 90 `abcd`/); expect(t).toContain('`x.png`'); expect(t).toContain('“Masa \\`yaklaşsın\\`”');
    const j = [...t.matchAll(/```json\n([\s\S]*?)\n```/g)].map((x) => JSON.parse(x[1])); expect(j.map((x) => x.format)).toEqual(['mynd-eskiz-cizim', 'mynd-eskiz-oneri']); expect(j[0].tefris[0]).toEqual({ id: 'abcd', kod: 'koltuk-uclu', at: [250, 345], aci: 0, w: 220, d: 90 }); expect(j[0].isaretler.map((x: any) => [x.id, x.tur])).toEqual([['nott', 'not'], ['cizg', 'el çizgisi']]); expect(j[0].isaretler[1].nokta[1]).toEqual([200, 150]); expect(j[0].mekanlar[0].koseler).toHaveLength(4); expect(parseAi(t)[0].bad).toEqual([]);
    expect(() => JSON.parse(/```json\n([\s\S]*?)\n```/.exec(aiMd(meta, null, []))![1])).not.toThrow();
  });
  it('fark', () => { const f = fark(els, [{ ...els[0], id: 'x', at: [250, 55] } as Furn, { ...els[1], id: 'y', f: 'puf' } as Furn]); expect([f.degisen.length, f.eklenen.length, f.silinen.length]).toEqual([1, 1, 1]); });
});
