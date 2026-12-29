/**
 * MYND BIM ⇄ MYND Eskiz değişim biçimi.
 * Biçimin tarifi: docs/BIM-AKTARIM.md, şema: docs/mynd-bim-exchange.schema.json
 */
import { acisi, yerOku, type Yer } from './gunes';
import { merdivenOzet, merdivenPlan } from './merdiven';
import { primPath } from './dxf';
import type { BaseModel, BAxis, BColumn, BFurn, BOpening, BPoly, BRoom, BSection, BSolid, BStair, BText, BWall, El, Furn, HatUcu, Merdiven, Note, Wall, Area, XY } from './types';
import { emptyBase } from './types';
import { area, dist, normDeg, r1, rot, simplify, unpackStroke } from './geom';
import { nesnesi, uzaya, type YuzeyOzet } from './hacim';
import { hatBoy, hatMi, hatNok } from './hat';
import { gozu } from './aydinger';
import { kapaliMi, tabani } from './serit';
import { asilKimlik, butunYapi } from './govde';
import { insanMi } from './siluet';
import { eslestir, item } from './tefris';

export const BIM_FORMAT = 'mynd-bim-exchange';
export const DELTA_FORMAT = 'mynd-eskiz-bim-delta';
const TUR = new Set<string>(['wall', 'column', 'beam', 'slab', 'floor', 'ceiling', 'roof', 'stair', 'railing', 'door', 'window', 'glass', 'other']);

export interface BimImport {
  project: { name: string; code: string; guid?: string; /** kuzey, planın yukarısından saat yönünde derece */ kuzey?: number; yer?: Yer };
  levels: { model: BaseModel; images: { data: string; x: number; y: number; w: number; h: number }[] }[];
  warnings: string[];
}

type J = Record<string, unknown>;
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e8;
const str = (v: unknown, d = '') => (typeof v === 'string' ? v.slice(0, 400) : typeof v === 'number' ? String(v) : d);
const xy = (v: unknown): XY | null => (Array.isArray(v) && num(v[0]) && num(v[1]) ? [v[0], v[1]] : null);
const ring = (v: unknown): XY[] | null => {
  if (!Array.isArray(v)) return null;
  const p = v.map(xy); if (p.some((q) => !q)) return null;
  const out = p as XY[];
  if (out.length > 3 && dist(out[0], out[out.length - 1]) < 0.01) out.pop();
  return out.length >= 3 ? out : null;
};
const list = (v: unknown): J[] => (Array.isArray(v) ? v.filter((q): q is J => !!q && typeof q === 'object') : []);

export function isBimExchange(j: unknown): boolean {
  return !!j && typeof j === 'object' && (j as J).format === BIM_FORMAT;
}

export function parseBim(j: unknown): BimImport {
  if (!isBimExchange(j)) throw new Error('Bu dosya bir MYND BIM aktarımı değil.');
  const o = j as J;
  if (o.version !== 1) throw new Error(`Bu aktarımın biçim sürümü ${str(o.version, '?')}. Eskiz programı sürüm 1 okuyor.`);
  const birim = str(o.units, 'cm');
  const k = { cm: 1, mm: 0.1, m: 100 }[birim];
  if (!k) throw new Error(`Birim tanınmadı: ${birim}. cm, mm ya da m olmalı.`);
  const S = (p: XY): XY => [p[0] * k, p[1] * k], SR = (p: XY[]) => p.map(S);
  const warnings: string[] = [];
  const pr = (o.project ?? {}) as J, yer = yerOku(pr.location), kz = xy(pr.north), src = (o.source ?? {}) as J;
  /** Kesit ve görünüş çizgisi: bakış yönünün yalnız hangi yana olduğu önemlidir, çizgiye dik alınır */
  const kesitler = (l: unknown, kotu: () => void): BSection[] => list(l).flatMap((q, i) => {
    const a = xy(q.a), b = xy(q.b), y = xy(q.look), L = a && b ? dist(a, b) : 0; if (!a || !b || L * k < 1) { kotu(); return []; } const n: XY = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L], c = y ? n[0] * y[0] + n[1] * y[1] : 1; if (Math.abs(c) < 1e-6) { kotu(); return []; }
    return [{ guid: str(q.guid) || `kesit-${i}`, name: str(q.name, 'Kesit').slice(0, 40), ...(q.kind === 'elevation' ? { kind: 'elevation' as const } : {}), a: S(a), b: S(b), look: n.map((v) => (c > 0 ? v : -v) || 0) as XY, ...(num(q.depth) && q.depth > 0 ? { depth: q.depth * k } : {}) }];
  });
  let ucgen = 0, kotuKesit = 0; const ortak = kesitler(o.sections, () => kotuKesit++); if (kotuKesit) warnings.push(`Çizgisi ya da bakış yönü eksik ${kotuKesit} kesit alınmadı.`);
  const levels = list(o.levels).map((lv, li) => {
    const m = emptyBase(str(lv.name, `Kat ${li + 1}`), str(src.app, 'MYND BIM'));
    m.src.file = str(src.file) || undefined; m.src.rev = str(src.revision) || undefined; m.src.at = str(src.exportedAt) || undefined;
    m.level.guid = str(lv.guid) || undefined;
    if (num(lv.elevation)) m.level.elevation = lv.elevation * k;
    if (num(lv.height)) m.level.height = lv.height * k;
    let atlanan = 0, no = 0;
    const gid = (q: J, t: string) => str(q.guid) || `${t}-${li}-${no++}`;
    const need = <T>(v: T | null, f: (v: T) => void) => { if (v === null) atlanan++; else f(v); };
    for (const q of list(lv.walls)) {
      const a = xy(q.a), b = xy(q.b);
      need(a && b && num(q.thickness) && q.thickness > 0 ? ([a, b] as const) : null, ([p, r]) => {
        const w: BWall = { guid: gid(q, 'w'), a: S(p), b: S(r), t: (q.thickness as number) * k };
        if (q.type) w.type = str(q.type); if (q.bearing) w.bearing = true;
        const out = ring(q.outline); if (out) w.outline = SR(out);
        m.walls.push(w);
      });
    }
    for (const q of list(lv.openings)) need(num(q.width) && q.width > 0 ? xy(q.at) : null, (at) => {
      const kind = q.kind === 'window' ? 'window' : q.kind === 'opening' ? 'opening' : 'door';
      const wall = q.wall ? m.walls.find((w) => w.guid === q.wall) : undefined;
      const angle = num(q.angle) ? q.angle : wall ? (Math.atan2(wall.b[1] - wall.a[1], wall.b[0] - wall.a[0]) * 180) / Math.PI : 0;
      const op: BOpening = { guid: gid(q, 'o'), kind, at: S(at), angle, width: (q.width as number) * k, depth: num(q.depth) ? q.depth * k : wall?.t ?? 20 };
      if (q.wall) op.wall = str(q.wall);
      op.hinge = q.hinge === 'right' ? 'right' : 'left'; op.side = q.side === -1 ? -1 : 1;
      op.leaf = q.leaf === 'double' ? 'double' : q.leaf === 'sliding' ? 'sliding' : 'single';
      // Parapet ve yükseklik verilirse 3B ölçüsünü bunlardan alır; verilmezse tipik değer kullanılır
      if (num(q.sill) && q.sill >= 0) op.sill = q.sill * k; if (num(q.height) && q.height > 0) op.height = q.height * k;
      m.openings.push(op);
    });
    for (const q of list(lv.columns)) need(ring(q.outline), (p) => m.columns.push({ guid: gid(q, 'c'), outline: SR(p) } satisfies BColumn));
    for (const q of list(lv.stairs)) need(ring(q.outline), (p) => {
      const s: BStair = { guid: gid(q, 's'), outline: SR(p) };
      if (Array.isArray(q.lines)) s.lines = q.lines.map((l) => (Array.isArray(l) ? [xy(l[0]), xy(l[1])] : [null, null])).filter((l): l is [XY, XY] => !!l[0] && !!l[1]).map(([a, b]) => [S(a), S(b)]);
      if (Array.isArray(q.up)) { const u = q.up.map(xy).filter((v): v is XY => !!v); if (u.length > 1) s.up = SR(u); }
      m.stairs.push(s);
    });
    for (const q of list(lv.rooms)) need(ring(q.outline), (p) => {
      const out = SR(p);
      m.rooms.push({ guid: gid(q, 'r'), no: str(q.no) || undefined, name: str(q.name, 'Mekân'), outline: out, area: num(q.area) ? q.area : area(out) / 1e4 } satisfies BRoom);
    });
    for (const q of list(lv.furniture)) need(num(q.width) && num(q.depth) && q.width > 0 && q.depth > 0 ? xy(q.at) : null, (at) => {
      const ad = str(q.type), f = eslestir(ad) ?? (q.name ? eslestir(str(q.name)) : undefined);
      m.furniture.push({ guid: gid(q, 'f'), type: f ?? ad, name: str(q.name) || ad, at: S(at), angle: num(q.angle) ? q.angle : 0, width: (q.width as number) * k, depth: (q.depth as number) * k, mirrored: q.mirrored === true || undefined } satisfies BFurn);
    });
    for (const q of list(lv.axes)) { const a = xy(q.a), b = xy(q.b); need(a && b ? [a, b] : null, ([p, r]) => m.axes.push({ name: str(q.name), a: S(p), b: S(r) } satisfies BAxis)); }
    for (const q of list(lv.lines)) {
      const p = Array.isArray(q.points) ? q.points.map(xy) : [];
      need(p.length > 1 && p.every(Boolean) ? (p as XY[]) : null, (v) => {
        const l: BPoly = { l: str(q.layer, '0'), p: SR(v).flat().map(r1) }; if (q.closed) l.closed = 1; if (typeof q.color === 'string' && /^#[0-9a-f]{6}$/i.test(q.color)) l.col = q.color; m.lines.push(l);
      });
    }
    for (const q of list(lv.texts)) need(xy(q.at), (at) => m.texts.push({ at: S(at), t: str(q.text), h: num(q.height) ? q.height * k : 15, r: num(q.angle) ? q.angle : undefined } satisfies BText));
    const kendi = kesitler(lv.sections, () => atlanan++), hepsi = [...kendi, ...ortak.filter((s) => !kendi.some((q) => q.guid === s.guid))]; if (hepsi.length) m.sections = hepsi;
    const govde = list(lv.solids).flatMap((q): BSolid[] => {
      const p = q.positions, t = q.triangles, kind = TUR.has(q.kind as string) ? (q.kind as BSolid['kind']) : 'other'; if (!str(q.guid) || !Array.isArray(p) || !Array.isArray(t) || p.length < 9 || p.length % 3 || t.length < 3 || t.length % 3 || !p.every(num) || !t.every((i) => Number.isInteger(i) && i >= 0 && i < p.length / 3)) { atlanan++; return []; }
      ucgen += t.length / 3; return [{ guid: str(q.guid), kind, ...(str(q.part) ? { part: str(q.part).replace(/\|/g, '/') } : {}), ...(str(q.name) ? { name: str(q.name) } : {}), p: p.map((v: number) => Math.round(v * k * 100) / 100), t }];
    }); if (govde.length) m.solids = govde;
    const images = list(lv.underlays).flatMap((q) => {
      const at = xy(q.at);
      return at && num(q.width) && num(q.height) && typeof q.data === 'string' && /^data:image\/(png|jpeg|webp);base64,/.test(q.data)
        ? [{ data: q.data, x: at[0] * k, y: at[1] * k, w: q.width * k, h: q.height * k }] : (atlanan++, []);
    });
    if (atlanan) warnings.push(`${m.level.name}: ölçüsü ya da noktası eksik ${atlanan} nesne alınmadı.`);
    return { model: m, images };
  });
  if (!levels.length) throw new Error('Aktarımda kat yok (levels boş).');
  if (ucgen > 400_000) warnings.push(`Yapı çok ayrıntılı (${Math.round(ucgen / 1000)} bin üçgen); 3B tablette ağırlaşabilir.`);
  const bina = butunYapi(levels.map((l) => l.model)); if (bina) { if (ortak.length) bina.sections = ortak; levels.push({ model: bina, images: [] }); }
  return { project: { name: str(pr.name, 'Adsız proje'), code: str(pr.code), guid: str(pr.guid) || undefined, ...(kz && Math.hypot(...kz) > 1e-6 ? { kuzey: acisi((Math.atan2(kz[0], kz[1]) * 180) / Math.PI) } : {}), ...(yer ? { yer } : {}) }, levels, warnings };
}

/** BIM mobilyasını önerinin Tefriş katmanına düzenlenebilir nesne olarak açar. */
export function furnFromBase(m: BaseModel): Omit<Furn, 'c' | 'id'>[] {
  return m.furniture.map((f, i) => ({
    k: 'furn', L: 'tefris', z: i + 1, f: f.type, at: [r1(f.at[0]), r1(f.at[1])], r: normDeg(f.angle), w: r1(f.width), d: r1(f.depth),
    ...(f.mirrored ? { mx: 1 as const } : {}), ref: f.guid, ...(f.name && f.name !== f.type ? { lab: f.name } : {}),
  }));
}

export interface DeltaMeta { project: string; code: string; sheet: string; proposal: string; revision: string; at: string; status?: string }

/** Kâğıda çizilenler. Yüzeyde points u,v; world aynı noktaların uzaydaki yeri (x, y, z; z bu katın döşemesinden) */
function cizimler(els: El[], W: ((p: XY) => number[]) | null, boydan: string[] = []) {
  const N = (l: XY[]) => { const q = l.map((v): XY => [r1(v[0]), r1(v[1])]); return { points: q, ...(W ? { world: q.map((v) => W(v).map(r1)) } : {}) }; };
  return els.flatMap((e): J[] => { const o = { id: e.id };
    /* perdenin tabanı ekrandakidir: el titremesi alınmış, ucu ucuna geldiyse kapanmış */
    if (e.k === 'stroke' && e.h) { const l = tabani(e), kap = kapaliMi(e); return [{ ...o, kind: 'curtain', height: r1(e.h), tool: e.m, color: e.col, width: r1(e.w), closed: kap, ...N(kap ? l.slice(0, -1) : l) }]; }
    if (e.k === 'stroke') return [{ ...o, kind: 'stroke', tool: e.m, color: e.col, width: r1(e.w), ...N(simplify(unpackStroke(e.p, e.u).map((q): XY => [q.x, q.y]), 0.8)) }];
    if (e.k === 'line') return [{ ...o, kind: e.h ? 'curtain' : 'line', ...(e.h ? { height: r1(e.h) } : {}), color: e.col, closed: !!e.closed, ...N(e.p) }]; if (e.k === 'area') return [{ ...o, kind: !e.h ? 'area' : e.h > 0 ? 'mass' : boydan.includes(e.id) ? 'opening' : 'niche', name: e.name, ...(e.h ? (e.h > 0 ? { height: r1(e.h) } : { depth: r1(-e.h) }) : {}), ...N(e.p) }];
    if (e.k === 'dim') return [{ ...o, kind: 'dimension', length: r1(dist(e.a, e.b)), ...N([e.a, e.b]) }]; if (e.k === 'note') return [{ ...o, kind: 'note', text: e.t, ...N([e.at]) }]; return []; });
}

/** İnsan ve siluet yalnız çizim içindir, yapıya eşya olarak gitmez */
const figuran = (f: string) => { const t = item(f); return !!t?.siluet || (!!t?.eskiz && insanMi(t.eskiz)); };
/** Önerinin BIM'e göre farkı: eklenen, taşınan, silinen tefriş; eklenen duvar, alan ve notlar; plana ve yüzeylere çizilenler. */
export function bimDelta(base: BaseModel | null, els: El[], meta: DeltaMeta, yuz: YuzeyOzet[] = []) {
  const src = new Map((base?.furniture ?? []).map((f) => [f.guid, f]));
  const furn = els.filter((e): e is Furn => e.k === 'furn' && !e.mer && (!!e.ref || !figuran(e.f))), basamak = els.filter((e): e is Furn & { mer: Merdiven } => e.k === 'furn' && !!e.mer);
  const kalan = new Set(furn.map((f) => f.ref).filter(Boolean));
  const p = (q: XY): XY => [r1(q[0]), r1(q[1])];
  const geo = (f: Furn) => ({ type: f.f, name: f.lab, at: p(f.at), angle: r1(normDeg(f.r)), width: r1(f.w), depth: r1(f.d), mirrored: !!f.mx });
  const furniture: J[] = [];
  const gorulen = new Set<string>();
  for (const f of furn) {
    const s = f.ref ? src.get(f.ref) : undefined;
    // Çoğaltılmış nesne aynı BIM kimliğini taşımaz: ilki asıl, sonrakiler eklenen sayılır
    if (!s || gorulen.has(s.guid)) { furniture.push({ op: 'add', id: f.id, ...geo(f) }); continue; }
    gorulen.add(s.guid);
    const da = Math.abs(normDeg(f.r - s.angle + 180) - 180);
    if (dist(f.at, s.at) > 0.5 || da > 0.5 || Math.abs(f.w - s.width) > 0.5 || Math.abs(f.d - s.depth) > 0.5 || !!f.mx !== !!s.mirrored || f.f !== s.type)
      furniture.push({ op: 'update', guid: s.guid, ...geo(f) });
  }
  for (const s of src.values()) if (!kalan.has(s.guid)) furniture.push({ op: 'delete', guid: s.guid, type: s.type, name: s.name });
  return {
    format: DELTA_FORMAT, version: 1, units: 'cm', yUp: true,
    source: { app: 'MYND Eskiz', exportedAt: meta.at },
    project: { name: meta.project, code: meta.code },
    level: { guid: base?.level.guid, name: base?.level.name ?? meta.sheet },
    basedOn: base ? { file: base.src.file, revision: base.src.rev, exportedAt: base.src.at } : undefined,
    proposal: { name: meta.proposal, revision: meta.revision, status: meta.status },
    furniture,
    // Ölçülü merdivenler: parametreleri ve plan izi (dış çizgi, basamak çizgileri, çıkış yönü)
    stairs: basamak.map((e) => { const q = merdivenPlan(e.f, { ...e.mer, kes: 0 }), W = ([x, y]: XY): XY => { const v = rot([e.mx ? -x : x, y], e.r); return p([e.at[0] + v[0], e.at[1] + v[1]]); }; return { op: 'add', id: e.id, ...merdivenOzet(e.f, e.mer), at: p(e.at), angle: r1(normDeg(e.r)), mirrored: !!e.mx, outline: primPath(q.o[0]).pts.map(W), lines: q.i.filter((l) => l[0] === 'l').map((l) => [W([l[1] as number, l[2] as number]), W([l[3] as number, l[4] as number])]), up: q.yol.map(W) }; }),
    walls: els.filter((e): e is Wall => e.k === 'wall').map((w) => ({ op: 'add', id: w.id, points: w.p.map(p), thickness: r1(w.t), closed: !!w.closed })),
    areas: els.filter((e): e is Area => e.k === 'area').map((a) => ({ id: a.id, name: a.name, points: a.p.map(p), area: Math.round(area(a.p) / 100) / 100, ...(a.h ? (a.h > 0 ? { height: r1(a.h) } : { depth: r1(-a.h) }) : {}) })),
    notes: els.filter((e): e is Note => e.k === 'note').map((n) => ({ id: n.id, at: p(n.at), text: n.t })),
    // Eskizin kendisi: BIM bunları yüzün üstünde gösterir, revizyonu isteyen çizgiyi nesnesine bağlar
    sketches: [...(els.some((e) => e.k === 'stroke' || e.k === 'line' || e.k === 'dim') ? [{ surface: 'plan', items: cizimler(els.filter((e) => e.k !== 'area' && e.k !== 'note'), null) }] : []),
      // Havada çizgi: noktalar doğrudan uzayda; from ve to uçlarının değdiği yüz
      ...(els.some(hatMi) ? [{ surface: 'space', items: els.filter(hatMi).map((e) => { const uc = (u?: HatUcu) => (u ? { name: u.ad, ...(u.ref.startsWith('b:') ? asilKimlik(nesnesi(u.ref).slice(2)) : u.ref.startsWith('e:') ? { element: nesnesi(u.ref).slice(2) } : {}), ...(u.ref.includes('|') ? { face: u.ref.split('|').slice(1).join('|') } : {}) } : null), a = uc(e.bas), b = uc(e.son); return { id: e.id, kind: 'curve3d', color: e.col, width: r1(e.w), length: r1(hatBoy(hatNok(e))), world: hatNok(e), ...(a ? { from: a } : {}), ...(b ? { to: b } : {}) }; }) }] : []),
      ...yuz.map((y) => ({ surface: y.id, name: y.ad, ...(y.guid ? asilKimlik(y.guid) : {}), ...(y.nesne ? { element: y.nesne } : {}), face: y.yuz, ...(y.kopuk ? { lost: true } : {}), offset: y.kay, ...(y.mekan ? { room: y.mekan } : {}), ...(y.kam ? { view: { eye: gozu(y.kam).map(r1), target: y.d.o.map(r1), up: y.d.v.map((v) => Math.round(v * 1e6) / 1e6), fov: r1(y.kam.fov), ...(y.kam.en ? { aspect: y.kam.en } : {}) }, behind: Object.fromEntries(y.els.flatMap((e) => { const l = y.degen?.get(e.id); return l?.length ? [[e.id, l.map((q) => ({ name: q.ad, ...(q.kim.startsWith('b:') ? asilKimlik(q.kim.slice(2)) : q.kim.startsWith('e:') ? { element: q.kim.slice(2) } : {}), ...(q.yuz ? { face: q.yuz } : {}), min: q.a, max: q.b }))]] : []; })) } : {}), origin: y.d.o.map(r1), u: y.d.u.map((v) => Math.round(v * 1e6) / 1e6), v: y.d.v.map((v) => Math.round(v * 1e6) / 1e6), ...(y.d.ser ? { curve: y.d.ser.q.map((q) => q.map(r1)) } : {}), items: cizimler(y.els, (q) => uzaya(y.d, q), y.boydan) }))],
  };
}
