#!/usr/bin/env node
/**
 * Örnek konuttan gövdeli örnek yapıyı üretir: iki kat, döşemeler, kirişler, yay duvar, korkuluk ve beşik çatı.
 *   node scripts/ornek-yapi.mjs            ornekler/ornek-yapi.mynd-bim.json
 *   node scripts/ornek-yapi.mjs 8 dosya    8 katlı (hız denemesi)
 */
import { readFileSync, writeFileSync } from 'node:fs';

const kat = Number(process.argv[2] ?? 2), hedef = process.argv[3] ?? 'ornekler/ornek-yapi.mynd-bim.json', K = JSON.parse(readFileSync('ornekler/ornek-konut.mynd-bim.json', 'utf8')), L0 = K.levels[0], H = 300, D = 15;
const r = (v) => Math.round(v * 100) / 100, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
class Ag {
  p = []; t = []; m = new Map();
  n(q) { const k = q.map((v) => Math.round(v * 100)).join(); let i = this.m.get(k); if (i === undefined) { i = this.p.length / 3; this.m.set(k, i); this.p.push(...q.map(r)); } return i; }
  yuz(...q) { const i = q.map((x) => this.n(x)); for (let k = 2; k < i.length; k++) this.t.push(i[0], i[k - 1], i[k]); }
  cik(o) { return { ...o, positions: this.p, triangles: this.t }; }
}
/** Düşey prizma; p saat yönünün tersine, dışbükey */
const prizma = (o, p, z0, z1) => { const a = new Ag(); a.yuz(...p.map((q) => [...q, z1])); a.yuz(...[...p].reverse().map((q) => [...q, z0])); p.forEach((q, i) => { const s = p[(i + 1) % p.length]; a.yuz([...q, z0], [...s, z0], [...s, z1], [...q, z1]); }); return a.cik(o); };
const kutu = (o, x0, y0, x1, y1, z0, z1) => prizma(o, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], z0, z1);

/** Boşlukları açılmış, köşede birbirine dayanan duvar */
function duvar(w, i, W, O, z1) {
  const L = dist(w.a, w.b), x = [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L], h = w.thickness / 2, uc = (p) => { let e = 0; W.forEach((q, j) => { if (j === i) return; const l = dist(q.a, q.b), y = [(q.b[0] - q.a[0]) / l, (q.b[1] - q.a[1]) / l]; if (Math.abs(x[0] * y[1] - x[1] * y[0]) < 0.2) return; const s = (p[0] - q.a[0]) * y[0] + (p[1] - q.a[1]) * y[1], d = Math.abs((p[0] - q.a[0]) * -y[1] + (p[1] - q.a[1]) * y[0]); if (d > q.thickness / 2 + 0.5 || s < -1 || s > l + 1) return; const kose = s < 1 || s > l - 1; e = kose && i < j ? q.thickness / 2 : d - q.thickness / 2; }); return e; };
  const s0 = -uc(w.a), s1 = L + uc(w.b), bos = O.filter((o) => o.wall === w.guid).map((o) => { const s = (o.at[0] - w.a[0]) * x[0] + (o.at[1] - w.a[1]) * x[1], z = o.sill ?? (o.kind === 'window' ? 90 : 0); return [s - o.width / 2, s + o.width / 2, z, z + (o.height ?? (o.kind === 'window' ? 130 : 210))]; });
  const S = [...new Set([s0, s1, ...bos.flatMap((b) => [b[0], b[1]])])].sort((a, b) => a - b), Z = [...new Set([0, z1, ...bos.flatMap((b) => [b[2], b[3]])])].sort((a, b) => a - b), dolu = (i, j) => i >= 0 && j >= 0 && i < S.length - 1 && j < Z.length - 1 && !bos.some((b) => (S[i] + S[i + 1]) / 2 > b[0] && (S[i] + S[i + 1]) / 2 < b[1] && (Z[j] + Z[j + 1]) / 2 > b[2] && (Z[j] + Z[j + 1]) / 2 < b[3]);
  const a = new Ag(), P = (s, q, z) => [w.a[0] + x[0] * s - x[1] * q, w.a[1] + x[1] * s + x[0] * q, z];
  for (let i = 0; i < S.length - 1; i++) for (let j = 0; j < Z.length - 1; j++) if (dolu(i, j)) { const [u, v, c, d] = [S[i], S[i + 1], Z[j], Z[j + 1]]; a.yuz(P(u, -h, c), P(v, -h, c), P(v, -h, d), P(u, -h, d)); a.yuz(P(v, h, c), P(u, h, c), P(u, h, d), P(v, h, d)); if (!dolu(i - 1, j)) a.yuz(P(u, h, c), P(u, -h, c), P(u, -h, d), P(u, h, d)); if (!dolu(i + 1, j)) a.yuz(P(v, -h, c), P(v, h, c), P(v, h, d), P(v, -h, d)); if (!dolu(i, j - 1)) a.yuz(P(u, h, c), P(v, h, c), P(v, -h, c), P(u, -h, c)); if (!dolu(i, j + 1)) a.yuz(P(u, -h, d), P(v, -h, d), P(v, h, d), P(u, h, d)); }
  return a.cik({ guid: w.guid, kind: 'wall', name: w.type });
}
const levels = Array.from({ length: kat }, (_, n) => {
  const l = JSON.parse(JSON.stringify(L0)); l.guid = 'YAPI-L' + (n + 1); l.name = n ? n + '. kat' : 'Zemin kat'; l.elevation = n * (H + D); l.height = H; const son = n === kat - 1;
  l.solids = [
    ...l.walls.map((w, i) => duvar(w, i, l.walls, l.openings, H)),
    ...l.columns.map((c) => prizma({ guid: c.guid, kind: 'column', name: 'Kolon' }, c.outline, 0, H)),
    // döşeme, üst katta güneye balkon
    kutu({ guid: 'YAPI-D' + n, kind: 'slab', name: 'Döşeme 15' }, -10, -10, 1210, 910, -D, 0),
    ...(n ? [kutu({ guid: 'YAPI-B' + n, kind: 'slab', name: 'Balkon' }, 300, -150, 900, -10, -D, 0), ...[0, 1, 2, 3, 4, 5, 6].map((i) => kutu({ guid: 'YAPI-K' + n, kind: 'railing', part: 'd' + i, name: 'Korkuluk' }, 300 + i * 99.3, -150, 304 + i * 99.3, -146, 0, 90)), kutu({ guid: 'YAPI-K' + n, kind: 'railing', part: 'ust', name: 'Korkuluk' }, 300, -152, 900, -144, 90, 95)] : []),
    kutu({ guid: 'YAPI-R' + n, kind: 'beam', name: 'Kiriş 25/50' }, 10, 427, 1190, 452, 250, 300),
  ];
  if (!n) { // bahçede yay duvar
    const a = new Ag(), N = 14, q = (i, R, z) => { const t = Math.PI * (1.05 + (0.45 * i) / N); return [560 + R * Math.cos(t), -160 + R * Math.sin(t), z]; }; for (let i = 0; i < N; i++) { a.yuz(q(i, 320, 0), q(i + 1, 320, 0), q(i + 1, 320, 180), q(i, 320, 180)); a.yuz(q(i + 1, 300, 0), q(i, 300, 0), q(i, 300, 180), q(i + 1, 300, 180)); a.yuz(q(i, 300, 180), q(i, 320, 180), q(i + 1, 320, 180), q(i + 1, 300, 180)); a.yuz(q(i, 320, 0), q(i, 300, 0), q(i + 1, 300, 0), q(i + 1, 320, 0)); } a.yuz(q(0, 300, 0), q(0, 320, 0), q(0, 320, 180), q(0, 300, 180)); a.yuz(q(N, 320, 0), q(N, 300, 0), q(N, 300, 180), q(N, 320, 180)); l.solids.push(a.cik({ guid: 'YAPI-Y1', kind: 'wall', name: 'Yay duvar 20' }));
  }
  if (son) { // beşik çatı: iki eğik yüzey, 15 cm kalın, 60 cm saçak
    l.solids.push(kutu({ guid: 'YAPI-T', kind: 'slab', name: 'Tavan döşemesi 15' }, -10, -10, 1210, 910, H, H + D)); const z = H + D, e = 260, x0 = -70, x1 = 1270, yo = 450, y0 = -70, y1 = 970, m = e / (yo - y0), s = z - 0.1;
    for (const [part, a0, a1] of [['guney', y0, yo], ['kuzey', yo, y1]]) { const a = new Ag(), Z = (y) => s + e - Math.abs(y - yo) * m, k = 18, q = [[x0, a0], [x1, a0], [x1, a1], [x0, a1]]; a.yuz(...q.map(([x, y]) => [x, y, Z(y) + k])); a.yuz(...[...q].reverse().map(([x, y]) => [x, y, Z(y)])); q.forEach((b, i) => { const c = q[(i + 1) % 4]; a.yuz([...b, Z(b[1])], [...c, Z(c[1])], [...c, Z(c[1]) + k], [...b, Z(b[1]) + k]); }); l.solids.push(a.cik({ guid: 'YAPI-C', kind: 'roof', part, name: 'Çatı' })); }
    for (const [part, x] of [['bati', -10], ['dogu', 1190]]) { const a = new Ag(), Z = (y) => s + e - Math.abs(y - yo) * m, u = [[-10, z], [910, z], [910, Z(910)], [450, Z(450)], [-10, Z(-10)]], P = (i, d) => [x + d, u[i][0], u[i][1]]; a.yuz(...u.map((_, i) => P(i, 20))); a.yuz(...u.map((_, i) => P(4 - i, 0))); for (const [i, j] of [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]]) a.yuz(P(i, 0), P(j, 0), P(j, 20), P(i, 20)); l.solids.push(a.cik({ guid: 'YAPI-U', kind: 'wall', part, name: 'Kalkan duvar 20' })); }
  }
  return l;
});
const cik = { ...K, project: { name: 'Örnek yapı', code: 'ORNEK-02', guid: 'YAPI-P' }, levels }; writeFileSync(hedef, JSON.stringify(cik)); console.log(hedef, levels.flatMap((l) => l.solids).length, 'gövde', levels.flatMap((l) => l.solids).reduce((a, s) => a + s.triangles.length / 3, 0), 'üçgen', Math.round(JSON.stringify(cik).length / 1024), 'KB');
