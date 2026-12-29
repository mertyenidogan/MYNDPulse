/**
 * BIM'in kendi gövdeleri. Üçgenlerden düz yüzler kurulur; aynı düzlemdeki üçgenler tek kâğıttır,
 * yan yana duran iki duvarın ek yeri çizilmez, kavisli duvarın dilimleri arasında çizgi olmaz.
 */
import type { BaseModel, BSolid, Box, BWall, XY, XYZ } from './types';
import { boxOf, boxUnion, dist, NOBOX, rot } from './geom';
import { ccw, duzleme, duzlemKur, normal, uzaya, V, type Duzlem, type Kati, type Kenar, type Sinif, type Yuz } from './hacim';
import { zincirle } from './serit';
import { kirp } from './kesit';

/** Kesilince içi dolan gövde: üçgenlerin köşeleri dokuzar dokuzar */
export interface Govde { id: string; s: Sinif; koyu: boolean; u: Float64Array; b: [XYZ, XYZ] }
export interface GovdeModel { yuz: Yuz[]; kenar: Kenar[]; govde: Govde[]; kati: Kati[]; kutu: Box; /** plan kâğıdıyla aynı düzlemdeki döşeme */ zemin: XY[][]; /** kavisli yüzlerin kâğıtları */ serit: Yuz[] }
/** Bütün katların üst üste durduğu pafta */
export const BINA = 'bina';
export const binaMi = (b: Pick<BaseModel, 'level'> | null | undefined) => b?.level.guid === BINA;
/** Bütün yapıda nesnenin kimliğine katı eklenir: aynı plan birkaç katta kullanılabilir */
export const asilKimlik = (g: string): { guid: string; level?: string } => { const i = g.lastIndexOf('@'); return i > 0 ? { guid: g.slice(0, i), level: g.slice(i + 1) } : { guid: g }; };

const AD: Record<BSolid['kind'], string> = { wall: 'Duvar', column: 'Kolon', beam: 'Kiriş', slab: 'Döşeme', floor: 'Döşeme', ceiling: 'Tavan', roof: 'Çatı', stair: 'Merdiven', railing: 'Korkuluk', door: 'Kapı', window: 'Pencere', glass: 'Cam', other: 'Yapı elemanı' };
const SINIF: Record<BSolid['kind'], Sinif> = { wall: 'duvar', column: 'duvar', beam: 'duvar', slab: 'duvar', floor: 'duvar', ceiling: 'duvar', roof: 'duvar', stair: 'merdiven', railing: 'merdiven', door: 'kapi', window: 'kapi', glass: 'cam', other: 'tefris' };
const TASIYICI = new Set<BSolid['kind']>(['wall', 'column', 'beam', 'slab', 'floor', 'roof', 'ceiling']), YATAY = new Set<BSolid['kind']>(['slab', 'floor', 'ceiling', 'roof']);
const YUMUSAK = Math.cos(0.62);

/* ---- üçgenlerden yüz ---- */
interface Duz { n: XYZ; /** başlangıçtan uzaklık */ c: number; /** köşeler uzayda */ p: XYZ[][]; alan: number }
interface Ham { g: BSolid; duz: Duz[]; u: Float64Array; b: [XYZ, XYZ] }

function duzler(g: BSolid): Ham {
  const n = g.t.length / 3, u = new Float64Array(n * 9), a: XYZ = [1e9, 1e9, 1e9], b: XYZ = [-1e9, -1e9, -1e9], duz: Duz[] = [], ev = new Map<string, Duz[]>(); let m = 0;
  for (let i = 0; i < n; i++) {
    const t = [0, 1, 2].map((j): XYZ => { const k = g.t[i * 3 + j] * 3; return [g.p[k], g.p[k + 1], g.p[k + 2]]; }), x = V.dis(V.cik(t[1], t[0]), V.cik(t[2], t[0])), l = V.boy(x); if (l < 0.02) continue;
    for (const q of t) for (let j = 0; j < 3; j++) { u[m++] = q[j]; a[j] = Math.min(a[j], q[j]); b[j] = Math.max(b[j], q[j]); }
    const d: XYZ = [x[0] / l, x[1] / l, x[2] / l], c = (V.ic(d, t[0]) + V.ic(d, t[1]) + V.ic(d, t[2])) / 3, K = d.map((v) => Math.round(v * 12 + 0.19)); let en: Duz | undefined;
    // Komşu kutulara da bakılır: yuvarlamanın sınırındaki yüz ikiye bölünmesin
    for (const x of [0, -1, 1]) { for (const y of [0, -1, 1]) { for (const z of [0, -1, 1]) { en = ev.get(`${K[0] + x},${K[1] + y},${K[2] + z}`)?.find((q) => V.ic(q.n, d) > 0.99995 && t.every((r) => Math.abs(V.ic(q.n, r) - q.c) < 0.15)); if (en) break; } if (en) break; } if (en) break; }
    if (!en) { en = { n: d, c, p: [], alan: 0 }; duz.push(en); const k = K.join(), l = ev.get(k); if (l) l.push(en); else ev.set(k, [en]); }
    en.p.push(t); en.alan += l / 2;
  }
  return { g, duz, u: u.slice(0, m), b: [a, b] };
}

/** Yan yana üçgenleri dışbükey kaldıkça birleştirir */
export function birlestir(l: XY[][]): XY[][] {
  const R = (p: XY) => Math.round(p[0] * 20 + 0.27) + ',' + Math.round(p[1] * 20 + 0.27), P: (XY[] | null)[] = l.map((p) => p.slice()), kenar = new Map<string, number>(), cr = (a: XY, b: XY, c: XY) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const yaz = (i: number) => { const p = P[i]!; for (let k = 0; k < p.length; k++) kenar.set(R(p[k]) + '|' + R(p[(k + 1) % p.length]), i); };
  P.forEach((_, i) => yaz(i)); const is = P.map((_, i) => i); let say = 0;
  while (is.length && say++ < l.length * 12) {
    const i = is.pop()!, p = P[i]; if (!p) continue;
    for (let k = 0; k < p.length; k++) {
      const a = p[k], b = p[(k + 1) % p.length], j = kenar.get(R(b) + '|' + R(a)); if (j === undefined || j === i || !P[j]) continue; const q = P[j]!, s = q.findIndex((x, m) => R(x) === R(b) && R(q[(m + 1) % q.length]) === R(a)); if (s < 0) continue;
      const y = [...Array.from({ length: p.length - 1 }, (_, m) => p[(k + 1 + m) % p.length]), ...Array.from({ length: q.length - 1 }, (_, m) => q[(s + 1 + m) % q.length])], c = y.filter((v, m) => { const o = y[(m + y.length - 1) % y.length], w = y[(m + 1) % y.length]; return Math.abs(cr(o, v, w)) > 0.02 * Math.max(1, dist(o, w)); });
      if (c.length < 3 || !c.every((v, m) => cr(v, c[(m + 1) % c.length], c[(m + 2) % c.length]) > 0)) continue; P[i] = c; P[j] = null; yaz(i); is.push(i); break;
    }
  }
  return P.filter((p): p is XY[] => !!p);
}

/** Yönlü parçaların çevirdiği yeri dolu dilimlere böler */
export function dolgu(l: [XY, XY][]): XY[][] {
  const S = l.filter(([a, b]) => Math.abs(a[0] - b[0]) > 1e-6).map(([a, b]): [XY, XY] => (a[0] < b[0] ? [a, b] : [b, a])), X = [...new Set(l.flatMap(([a, b]) => [a[0], b[0]]))].sort((a, b) => a - b).filter((x, i, y) => !i || x - y[i - 1] > 0.02), y = ([a, b]: [XY, XY], x: number) => a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]), o: { p: XY[]; a: number; b: number }[] = [];
  let acik = new Map<string, (typeof o)[number]>();
  for (let i = 1; i < X.length; i++) {
    const x0 = X[i - 1], x1 = X[i], m = (x0 + x1) / 2, v = S.map((s, k) => ({ k, s })).filter(({ s }) => s[0][0] <= m && s[1][0] >= m).map((q) => ({ ...q, y: y(q.s, m) })).sort((a, b) => a.y - b.y), yeni = new Map<string, (typeof o)[number]>();
    for (let k = 0; k + 1 < v.length; k += 2) { const A = v[k], B = v[k + 1]; if (B.y - A.y < 0.02) continue; const ad = A.k + ',' + B.k, e = acik.get(ad), sag: XY[] = [[x1, y(A.s, x1)], [x1, y(B.s, x1)]]; if (e) { e.p[1] = sag[0]; e.p[2] = sag[1]; yeni.set(ad, e); } else { const n = { p: [[x0, y(A.s, x0)], ...sag, [x0, y(B.s, x0)]] as XY[], a: A.k, b: B.k }; o.push(n); yeni.set(ad, n); } }
    acik = yeni;
  }
  return o.map(({ p }) => p.filter((q, i) => dist(q, p[(i + 1) % p.length]) > 0.01)).filter((p) => p.length > 2);
}
/** Gövdenin n·p = c düzlemindeki izi */
export function govdeIzi(g: Govde, d: Duzlem, n: XYZ, c: number): XY[][] {
  const [a, b] = g.b; let lo = 0, hi = 0; for (let j = 0; j < 3; j++) { const p = n[j] * a[j], q = n[j] * b[j]; lo += Math.min(p, q); hi += Math.max(p, q); } if (lo > c - 0.02 || hi < c + 0.02) return [];
  const s: [XY, XY][] = [], u = g.u; for (let i = 0; i < u.length; i += 9) {
    const f = [0, 3, 6].map((k) => n[0] * u[i + k] + n[1] * u[i + k + 1] + n[2] * u[i + k + 2] - c), ust = f.map((v) => v > 0); if (ust[0] === ust[1] && ust[1] === ust[2]) continue; const q: XY[] = [];
    for (let k = 0; k < 3; k++) { const j = (k + 1) % 3; if (ust[k] === ust[j]) continue; const t = f[k] / (f[k] - f[j]), A = i + k * 3, B = i + j * 3; q.push(duzleme(d, [u[A] + (u[B] - u[A]) * t, u[A + 1] + (u[B + 1] - u[A + 1]) * t, u[A + 2] + (u[B + 2] - u[A + 2]) * t])); } if (q.length === 2) s.push([q[0], q[1]]);
  }
  return dolgu(s);
}

/* ---- görünen kenarlar ---- */
interface Iz { s0: number; s1: number; n: XYZ; /** yüzün çizgiden hangi yana uzandığı */ ic: XYZ; s: Sinif; id: string; g: string }
/** Yüzlerin sınırlarını doğru doğru toplar: iki yanı aynı düzlem olan ek yeri, birbirine dayanan uç ve yumuşak dönüş çizilmez */
function kenarlar(F: { y: Yuz; id: string; g: string; koyu: boolean }[]): Kenar[] {
  const L = new Map<string, { o: XYZ; d: XYZ; l: Iz[] }>(), out: Kenar[] = [], R = (v: number, k: number) => Math.round(v * k + 0.137);
  for (const { y, id, g, koyu } of F) { const n = normal(y.d); for (const p of y.parca) { const w = p.map((q) => uzaya(y.d, q)); w.forEach((a, i) => {
    const b = w[(i + 1) % w.length], x = V.cik(b, a), l = V.boy(x); if (l < 0.05) return; const y0: XYZ = [x[0] / l, x[1] / l, x[2] / l], ters = y0[0] < -1e-4 || (Math.abs(y0[0]) <= 1e-4 && (y0[1] < -1e-4 || (Math.abs(y0[1]) <= 1e-4 && y0[2] < 0))), d = ters ? (y0.map((v) => -v) as XYZ) : y0, s = V.ic(a, d), o = V.art(a, d, -s), k = (koyu ? '' : g + '/') + [R(d[0], 200), R(d[1], 200), R(d[2], 200), R(o[0], 2), R(o[1], 2), R(o[2], 2)].join(); let e = L.get(k); if (!e) L.set(k, (e = { o, d, l: [] }));
    const t = V.ic(b, d); e.l.push({ s0: Math.min(s, t), s1: Math.max(s, t), n, ic: V.dis(n, y0), s: y.s === 'zemin' || y.s === 'kesit' || y.s === 'tavan' ? 'duvar' : y.s, id, g });
  }); } }
  for (const { o, d, l } of L.values()) {
    const T = [...new Set(l.flatMap((q) => [q.s0, q.s1]))].sort((a, b) => a - b).filter((v, i, a) => !i || v - a[i - 1] > 0.05); let bas = -1, son: Iz | null = null; const bit = (t: number) => { if (son && t - bas > 0.1) out.push({ a: V.art(o, d, bas), b: V.art(o, d, t), s: son.s, id: son.id }); son = null; };
    for (let i = 1; i < T.length; i++) {
      const m = (T[i - 1] + T[i]) / 2, a = l.filter((q) => q.s0 < m && q.s1 > m), yok = new Set<Iz>();
      for (let x = 0; x < a.length; x++) if (!yok.has(a[x])) for (let y = x + 1; y < a.length; y++) { if (yok.has(a[y])) continue; const c = V.ic(a[x].n, a[y].n), k = V.ic(a[x].ic, a[y].ic); if ((c > 0.999 && k < -0.9) || (c < -0.999 && k > 0.9)) { yok.add(a[x]); yok.add(a[y]); break; } }
      const k = a.filter((q) => !yok.has(q)), gor = k.length > 0 && !(k.length === 2 && k[0].g === k[1].g && V.ic(k[0].n, k[1].n) > YUMUSAK) ? (k.find((q) => q.s === 'duvar') ?? k[0]) : null;
      if (!gor || (son && son.s !== gor.s)) bit(T[i - 1]); if (gor && !son) { son = gor; bas = T[i - 1]; }
    }
    bit(T.at(-1)!);
  }
  return out;
}

/* ---- yüzlerin adı ---- */
/** Eğik yüzde u yatay, v eğim boyuncadır: çatı gerçek boyuyla kâğıda gelir */
function cerceve(n: XYZ, p: XYZ[]): Duzlem {
  if (Math.abs(n[2]) > 0.9995) return duzlemKur([0, 0, Math.sign(n[2])], [0, 0, p[0][2]]); const l = Math.hypot(n[0], n[1]), u: XYZ = [-n[1] / l, n[0] / l, 0], s = Math.min(...p.map((q) => V.ic(q, u))); let o = p[0]; for (const q of p) if (q[2] < o[2]) o = q; o = V.art(o, u, s - V.ic(o, u));
  if (Math.abs(n[2]) < 0.001) return duzlemKur([n[0], n[1], 0], o); return { o, u, v: V.dis(n, u) };
}
const yonAdi = (n: XYZ) => (n[2] > 0.9995 ? 'ust' : n[2] < -0.9995 ? 'alt' : 'y' + ((Math.round((Math.atan2(n[1], n[0]) * 180) / Math.PI) + 360) % 360) + (Math.abs(n[2]) < 0.01 ? '' : 'e' + Math.round((Math.asin(n[2]) * 180) / Math.PI)));

interface Yuzlu { h: Ham; id: string; s: Sinif; koyu: boolean; /** yalnız alttan görünür */ tavan: boolean; yuz: Yuz[] }
interface Kurulu { serit: Yuz[]; walls: BWall[]; tamH: number; bina: boolean; l: Yuzlu[]; kesik: Map<number, GovdeModel>; kati: Kati[]; kutu: Box }
const hazir = new WeakMap<BSolid[], Kurulu>();

function kur(S: BSolid[], walls: BWall[], tamH: number, bina: boolean): Kurulu {
  const W = new Map(walls.map((w) => [w.guid, w])), nes = new Map<string, Ham[]>(), l: Yuzlu[] = [], kati: Kati[] = [], serit: Yuz[] = []; let kutu: Box = NOBOX; for (const g of S) { const h = duzler(g); if (!h.duz.length) continue; const a = nes.get(g.guid); if (a) a.push(h); else nes.set(g.guid, [h]); }
  for (const [guid, hs] of nes) {
    const id = 'b:' + guid, w = W.get(guid), L = w ? dist(w.a, w.b) : 0, D = new Map<Duz, { key: string; d: Duzlem; en?: number }>();
    // Duvarın iki ana yüzü gövdeden gelse de adını ve eksenini korur: çizim yerinde kalır
    if (w && L > 0.5) { const x = (w.b[0] - w.a[0]) / L, y = (w.b[1] - w.a[1]) / L; for (const [k, n, u, o] of [['a', [y, -x, 0], [x, y, 0], w.a], ['b', [-y, x, 0], [-x, -y, 0], w.b]] as [string, XYZ, XYZ, XY][]) {
      const a = hs.flatMap((h) => h.duz).filter((q) => V.ic(q.n, n) > 0.9995 && !D.has(q)), en = Math.max(0, ...a.map((q) => q.alan)), dis = a.filter((q) => q.alan > en * 0.15).sort((p, q) => q.c - p.c)[0]; if (!dis) continue; const e = V.ic([o[0], o[1], 0], n), d: Duzlem = { o: V.art([o[0], o[1], 0], n, dis.c - e), u, v: [0, 0, 1] }; for (const q of a) if (Math.abs(q.c - dis.c) < 0.3) D.set(q, { key: `${id}|${k}`, d, en: L }); } }
    for (const h of hs) {
      const { g } = h, s = SINIF[g.kind], ad = g.name || AD[g.kind], tavan = !bina && h.b[0][2] > (YATAY.has(g.kind) ? Math.min(tamH * 0.7, 200) : tamH - 1), on = id + '|' + (g.part ? `p${g.part}|` : ''), sira = new Map<string, number>(), yuz: Yuz[] = []; kutu = boxUnion(kutu, [h.b[0][0], h.b[0][1], h.b[1][0], h.b[1][1]]);
      for (const q of [...h.duz].sort((a, b) => b.c - a.c)) {
        let { key, d, en } = D.get(q) ?? { key: '', d: null as Duzlem | null, en: undefined }; if (!d) { const y = yonAdi(q.n), k = sira.get(y) ?? 0; sira.set(y, k + 1); key = on + y + (k ? '.' + k : ''); d = cerceve(q.n, q.p.flat()); if (w && y === 'ust' && !k && !g.part) d = { o: [w.a[0], w.a[1], d.o[2]], u: [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L, 0], v: [-(w.b[1] - w.a[1]) / L, (w.b[0] - w.a[0]) / L, 0] }; }
        const D0 = d; yuz.push({ key, ad, s: YATAY.has(g.kind) && q.n[2] > 0.9995 ? 'zemin' : YATAY.has(g.kind) && q.n[2] < -0.5 ? 'tavan' : s, d, parca: birlestir(q.p.map((t) => ccw(t.map((r) => duzleme(D0, r))))), ...(en !== undefined ? { en } : {}), ...(s === 'cam' ? { bos: 1 as const } : {}) });
      }
      if (s === 'duvar' && yuz.length > 4) serit.push(...zincirle(yuz, (i) => `${on}ser${i}`));
      l.push({ h, id, s, koyu: TASIYICI.has(g.kind), tavan, yuz });
      // Plandaki karşılığı olmayan duvarın ayak izi: ana doğrultu ve dış görünüşler bundan bulunur
      if (g.kind === 'wall' && !w) { const y = h.duz.filter((q) => Math.abs(q.n[2]) < 0.01).sort((a, b) => b.alan - a.alan)[0]; if (y) { const a = Math.atan2(y.n[0], -y.n[1]), p: XY[] = []; for (let i = 0; i < h.u.length; i += 3) p.push(rot([h.u[i], h.u[i + 1]], (-a * 180) / Math.PI)); const b = boxOf(p); kati.push({ p: ccw(([[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]] as XY[]).map((q) => rot(q, (a * 180) / Math.PI))), z0: h.b[0][2], z1: h.b[1][2], s: 'duvar', gv: 1 }); } }
    }
  }
  return { serit, walls, tamH, bina, l, kesik: new Map(), kati, kutu };
}

/** H: duvarların kesildiği yükseklik; Infinity kesmez */
export function govdeModeli(S: BSolid[], walls: BWall[], tamH: number, H: number, bina: boolean): GovdeModel {
  let k = hazir.get(S); if (!k || k.walls !== walls || k.tamH !== tamH || k.bina !== bina) hazir.set(S, (k = kur(S, walls, tamH, bina))); const v = k.kesik.get(H); if (v) return v;
  const yuz: Yuz[] = [], zemin: XY[][] = [], govde: Govde[] = [], F: { y: Yuz; id: string; g: string; koyu: boolean }[] = [], T: typeof F = [], ust: XYZ = [0, 0, 1];
  k.l.forEach((q, no) => {
    const { h, id, s, koyu, tavan } = q, g = String(no); if (h.b[0][2] >= H - 0.05) return; const G: Govde = { id, s, koyu, u: h.u, b: h.b }; govde.push(G);
    for (const y0 of q.yuz) {
      const n = normal(y0.d); let y = y0; if (h.b[1][2] > H) { const f: [number, number, number] = [y.d.u[2], y.d.v[2], y.d.o[2] - H], parca = Math.abs(n[2]) > 0.9995 ? (y.d.o[2] < H ? y.parca : []) : y.parca.flatMap((p) => { const r = kirp(p, f); return r.length ? [r] : []; }); if (!parca.length) continue; y = { ...y, parca }; }
      (tavan ? T : F).push({ y, id, g, koyu }); if (tavan && n[2] > -0.05) continue;
      if (y.s === 'zemin' && Math.abs(y.d.o[2]) < 1) zemin.push(...y.parca.map((p) => p.map((r): XY => { const w = uzaya(y.d, r); return [w[0], w[1]]; }))); else yuz.push(y);
    }
    if (h.b[1][2] > H + 0.05 && s !== 'cam') { const d = duzlemKur(ust, [0, 0, H]), parca = govdeIzi(G, d, ust, H).map(ccw); if (parca.length) { const y: Yuz = { key: id + '|ust', ad: h.g.name || AD[h.g.kind], s: koyu ? 'kesit' : s, d, parca, bos: 1 }; yuz.push(y); F.push({ y, id, g, koyu }); } }
  });
  const m: GovdeModel = { yuz, kenar: [...kenarlar(F), ...kenarlar(T).map((e) => ({ ...e, s: 'tavan' as const }))], govde, kati: k.kati, kutu: k.kutu, zemin, serit: k.serit }; k.kesik.set(H, m); return m;
}

/* ---- bütün yapı ---- */
const kutuGovde = (guid: string, kind: BSolid['kind'], at: XY, r: number, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, part?: string): BSolid => { const k = ([[x0, y0], [x1, y0], [x1, y1], [x0, y1]] as XY[]).map((q) => rot(q, r)), p = [z0, z1].flatMap((z) => k.flatMap(([x, y]) => [at[0] + x, at[1] + y, z])); return { guid, kind, ...(part ? { part } : {}), p, t: [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7] }; };
/** Gövdesi olan katları kotlarına oturtup tek modelde toplar; plana zemin katın duvar izi konur */
export function butunYapi(L: BaseModel[]): BaseModel | null {
  const l = L.filter((m) => m.solids?.length); if (l.length < 2) return null; const S: BSolid[] = [], sifir = l.reduce((a, m) => (Math.abs(m.level.elevation ?? 0) < Math.abs(a.level.elevation ?? 0) ? m : a)); let ust = 0;
  l.forEach((m, i) => {
    const z = m.level.elevation ?? 0, ek = '@' + (m.level.guid ?? i + 1), kendi = new Set(m.solids!.map((g) => g.guid)), koy = (g: BSolid) => { const p = g.p.map((v, j) => (j % 3 === 2 ? v + z : v)); for (let j = 2; j < p.length; j += 3) if (p[j] > ust) ust = p[j]; S.push({ ...g, guid: g.guid + ek, p }); }; for (const g of m.solids!) koy(g);
    for (const o of m.openings) { if (kendi.has(o.guid) || o.kind === 'opening') continue; const p = o.kind === 'window', z0 = o.sill ?? (p ? 90 : 0), z1 = z0 + (o.height ?? (p ? 130 : 210)), w = o.width / 2; koy(kutuGovde(o.guid, p ? 'glass' : 'door', o.at, o.angle, -w, w, p ? -1.5 : -2, p ? 1.5 : 2, z0, z1)); }
  });
  const iz = sifir.walls.map((w) => { const L = dist(w.a, w.b) || 1, x = ((w.b[1] - w.a[1]) / L) * w.t * 0.5, y = (-(w.b[0] - w.a[0]) / L) * w.t * 0.5; return { l: 'duvar', closed: 1 as const, p: (w.outline ?? ([[w.a[0] + x, w.a[1] + y], [w.b[0] + x, w.b[1] + y], [w.b[0] - x, w.b[1] - y], [w.a[0] - x, w.a[1] - y]] as XY[])).flat().map((v) => Math.round(v * 10) / 10) }; });
  return { v: 1, src: { ...sifir.src }, level: { guid: BINA, name: 'Bütün yapı', elevation: 0, height: Math.round(ust) }, walls: [], openings: [], columns: [], stairs: [], rooms: [], furniture: [], axes: sifir.axes, lines: iz, texts: [], images: [], solids: S };
}
