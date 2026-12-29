/** Büyütme, döndürme, aynalama ve çizginin noktalarından düzenlenmesi. Tuvalden bağımsız, saf geometri. */
import { dist, normDeg, packStroke, r1, rot, thinStroke, unpackStroke, type PP } from './geom';
import { item } from './tefris';
import { hatNok, hatYaz } from './hat';
import type { Box, El, Stroke, XY } from './types';

/** c çevresinde k kat büyütür, a derece döndürür; ayna: önce düşey eksene göre aynalar */
export interface Donusum { c: XY; k?: number; a?: number; ayna?: boolean; /** en son eklenen öteleme */ t?: XY }
export const donNokta = ({ c, k = 1, a = 0, ayna, t = [0, 0] }: Donusum) => { const [ux, uy] = rot([k, 0], a), s = ayna ? -1 : 1; return (p: XY): XY => { const x = (p[0] - c[0]) * s, y = p[1] - c[1]; return [c[0] + x * ux - y * uy + t[0], c[1] + x * uy + y * ux + t[1]]; }; };
const kis = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** Boyu gerçek hayatta değişmeyen nesne: klozet, ölçülü merdiven. Büyütülünce yalnız yeri değişir. */
export const boyuSabit = (e: El) => e.k === 'furn' && (!!e.mer || !!item(e.f)?.sabit);

export function donustur(e: El, d: Donusum): El {
  const f = donNokta(d), k = d.k ?? 1, a = d.a ?? 0, m = (p: XY): XY => { const q = f(p); return [r1(q[0]), r1(q[1])]; }, w = (v: number) => Math.max(0.05, Math.round(v * k * 100) / 100);
  switch (e.k) {
    case 'stroke': { // Küçülen çizgi daha ince adımla saklanır, yoksa kademeli görünür
      const eu = e.u ?? 10; let u = eu; while (k < 1 && u < 1000 && (u * k < eu * 0.3 || u * w(e.w) < 12)) u *= 10; const p = unpackStroke(e.p, eu).map((q) => { const [x, y] = f([q.x, q.y]); return { ...q, x, y }; }), { u: _u, ...o } = e; return { ...o, w: w(e.w), ...(e.d ? { d: +(e.d * k).toPrecision(3) } : {}), ...(u === 10 ? {} : { u }), p: packStroke(p, u) } as Stroke; }
    case 'line': return { ...e, p: e.p.map(m), w: w(e.w) };
    case 'wall': case 'area': return { ...e, p: e.p.map(m) };
    // Havadaki eğri planda döner ve büyür, kotu değişmez
    case 'hat': { const { goz: _g, bas: _b, son: _s, ...o } = e; return { ...o, w: w(e.w), p: hatYaz(hatNok(e).map(([x, y, z]) => { const q = f([x, y]); return [q[0], q[1], z]; })) }; }
    case 'dim': return { ...e, a: m(e.a), b: m(e.b), off: Math.round(e.off * k * (d.ayna ? -1 : 1)) };
    case 'note': return { ...e, at: m(e.at), s: k === 1 ? e.s : kis(r1(e.s * k), 2, 900) };
    case 'img': return { ...e, at: m(e.at), r: r1(normDeg(e.r + a)), w: r1(e.w * k), h: r1(e.h * k) };
    case 'furn': { const s = boyuSabit(e) ? 1 : k, { mx, ...o } = e, y = { ...o, at: m(e.at), r: r1(normDeg((d.ayna ? -e.r : e.r) + a)), w: r1(e.w * s), d: r1(e.d * s) }; return (d.ayna ? !mx : mx) ? { ...y, mx: 1 } : y; }
  }
}

/* ================= noktadan düzenleme ================= */
/** Serbest çizginin düzenlenen hâli: sık noktalar ve bunların tutulabilen birkaçı */
export interface Dugumlu { pts: PP[]; /** pts içindeki sıraları; ilk ve son her zaman düğümdür */ n: number[] }
const xy = (p: PP): XY => [p.x, p.y], ara = (a: PP, b: PP, t: number): PP => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, p: a.p + (b.p - a.p) * t, ...(a.e || b.e ? { e: (a.e ?? 0) + ((b.e ?? 0) - (a.e ?? 0)) * t } : {}) });
/** Uzun doğruların arasına nokta koyar: çekince bükülecek bir şey olsun */
export function siklastir(p: PP[], m: number): PP[] { const o: PP[] = [p[0]]; for (let i = 1; i < p.length; i++) { const n = Math.min(200, Math.max(1, Math.ceil(dist(xy(p[i - 1]), xy(p[i])) / m))); for (let k = 1; k <= n; k++) o.push(k === n ? p[i] : ara(p[i - 1], p[i], k / n)); } return o; }
/** Çizginin biçimini taşıyan noktalar: en çok sapan nokta eklenerek ilerler (Douglas–Peucker), en çok `cok` düğüm */
export function dugumle(ham: PP[], tol: number, cok = 24): Dugumlu {
  const kutu = ham.reduce((b, p) => [Math.min(b[0], p.x), Math.min(b[1], p.y), Math.max(b[2], p.x), Math.max(b[3], p.y)], [1e9, 1e9, -1e9, -1e9]), boy = Math.hypot(kutu[2] - kutu[0], kutu[3] - kutu[1]), pts = siklastir(ham, Math.max(tol / 2, boy / 160, 0.05)), n = [0, pts.length - 1];
  const sap = (a: number, b: number): [number, number] => { let en = 0, k = -1; const A = pts[a], B = pts[b], L = Math.hypot(B.x - A.x, B.y - A.y); for (let i = a + 1; i < b; i++) { const p = pts[i], d = L < tol / 4 ? Math.hypot(p.x - A.x, p.y - A.y) : Math.abs((B.x - A.x) * (p.y - A.y) - (B.y - A.y) * (p.x - A.x)) / L; if (d > en) { en = d; k = i; } } return [en, k]; };
  while (n.length < cok) { let en = tol, k = -1, yer = 0; for (let i = 1; i < n.length; i++) { const [d, j] = sap(n[i - 1], n[i]); if (d > en) { en = d; k = j; yer = i; } } if (k < 0) break; n.splice(yer, 0, k); }
  return { pts, n };
}
const yumusak = (t: number) => t * t * (3 - 2 * t);
/** i. düğümü p'ye çeker: komşu düğümlere kadar olan çizgi yumuşakça peşinden gelir */
export function dugumCek(s: Dugumlu, i: number, p: XY): Dugumlu {
  const k = s.n[i], dx = p[0] - s.pts[k].x, dy = p[1] - s.pts[k].y, a = s.n[i - 1] ?? k, b = s.n[i + 1] ?? k, pts = s.pts.slice(); pts[k] = { ...pts[k], x: p[0], y: p[1] };
  const yan = (uc: number, y: 1 | -1) => { if (uc === k) return; let L = 0; const yol: [number, number][] = []; for (let j = k + y; j !== uc; j += y) { L += dist(xy(s.pts[j - y]), xy(s.pts[j])); yol.push([j, L]); } L += dist(xy(s.pts[uc - y]), xy(s.pts[uc])); for (const [j, l] of yol) { const w = yumusak(1 - l / (L || 1)), q = s.pts[j]; pts[j] = { ...q, x: q.x + dx * w, y: q.y + dy * w }; } };
  yan(a, -1); yan(b, 1); return { pts, n: s.n };
}
/** Çizginin üstüne düğüm koyar; dönen sayı yeni düğümün sırası. Çok yakında düğüm varsa onu verir. */
export function dugumEkle(s: Dugumlu, p: XY): { s: Dugumlu; i: number } {
  let k = 0, en = Infinity; s.pts.forEach((q, j) => { const d = (q.x - p[0]) ** 2 + (q.y - p[1]) ** 2; if (d < en) { en = d; k = j; } }); const v = s.n.indexOf(k); if (v >= 0) return { s, i: v }; const i = s.n.findIndex((x) => x > k); return { s: { pts: s.pts, n: [...s.n.slice(0, i), k, ...s.n.slice(i)] }, i };
}
/** Düğümü kaldırır: iki yanındaki düğümlerin arası düzgün bir eğriyle birleşir. Uçtaki silinince çizgi kısalır. İki düğüm kalınca null. */
export function dugumSil(s: Dugumlu, i: number): Dugumlu | null {
  const { pts, n } = s; if (n.length < 3) return null; if (i === 0) return { pts: pts.slice(n[1]), n: n.slice(1).map((x) => x - n[1]) }; if (i === n.length - 1) return { pts: pts.slice(0, n[i - 1] + 1), n: n.slice(0, -1) };
  const a = n[i - 1], b = n[i + 1], A = pts[a], B = pts[b], O = pts[n[i - 2] ?? a], S = pts[n[i + 2] ?? b], say = b - a, L = dist(xy(A), xy(B)), teg = (p: PP, q: PP) => { const l = Math.hypot(q.x - p.x, q.y - p.y) || 1; return [((q.x - p.x) / l) * L * 0.5, ((q.y - p.y) / l) * L * 0.5]; }, t0 = teg(O, B), t1 = teg(A, S), orta: PP[] = [];
  for (let j = 1; j < say; j++) { const t = j / say, t2 = t * t, t3 = t2 * t, h = [2 * t3 - 3 * t2 + 1, t3 - 2 * t2 + t, -2 * t3 + 3 * t2, t3 - t2]; orta.push({ ...ara(A, B, t), x: h[0] * A.x + h[1] * t0[0] + h[2] * B.x + h[3] * t1[0], y: h[0] * A.y + h[1] * t0[1] + h[2] * B.y + h[3] * t1[1] }); }
  return { pts: [...pts.slice(0, a + 1), ...orta, ...pts.slice(b)], n: n.filter((_, j) => j !== i) };
}
/** El titremesini alır; uçlar yerinde kalır */
export function yumusat(s: Dugumlu, kez = 3): Dugumlu { let p = s.pts; for (let t = 0; t < kez; t++) p = p.map((q, i) => { if (!i || i === p.length - 1) return q; const a = p[i - 1], b = p[i + 1]; return { ...q, x: (a.x + 2 * q.x + b.x) / 4, y: (a.y + 2 * q.y + b.y) / 4 }; }); return { pts: p, n: s.n }; }
export const dugumluCizgi = (e: Stroke, s: Dugumlu): Stroke => ({ ...e, p: packStroke(thinStroke(s.pts, 0.5 / (e.u ?? 10)), e.u) });
export const kutuKose = (b: Box): XY[] => [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]];
