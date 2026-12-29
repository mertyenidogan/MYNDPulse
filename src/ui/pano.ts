/**
 * Kes, kopyala, yapıştır. Pano sistemin panosudur: başka pencerede açık projeye de yapışır.
 * Aynı yerde imlecin altına, başka öneriye ya da yerleşime ise aynı koordinata yapıştırır.
 */
import { app } from '../app';
import { tasi, type Editor } from '../canvas/editor';
import { elsBox } from '../canvas/render';
import { boxOk } from '../core/geom';
import { rid } from '../core/merge';
import { item } from '../core/tefris';
import type { El } from '../core/types';

const TUR = 'application/x-mynd-eskiz', KAY = 20;
interface Pano { v: 1; els: El[]; /** alt katmanın ana katmanı */ grup: Record<string, string>; /** kopyalandığı ya da son yapıştığı yer */ yer: string; pafta: string; yz: string | null }
const SAKLI = 'mynd-eskiz-pano';
let ic: Pano | null = null, /** ic'in yazılı hâli */ metin = '', son = '';
export const secili = () => app.els.filter((e) => app.sel.has(e.id) && app.editable(e));
/** 3B öndeyken planın görünmeyen seçimi üstünde iş yapılmaz */
const kapali = () => app.uc && !app.kagit;
const yer = (gruplar: Iterable<string>) => [app.prop?.id, app.kagit, ...[...new Set(gruplar)].sort().map((g) => app.yazKat(g))].join();

export function kopyala(d: DataTransfer | null, kes = false): boolean {
  const l = kapali() || (kes && app.readonly) ? [] : app.readonly ? app.shown.filter((e) => app.sel.has(e.id)) : secili(); if (!l.length) return false;
  const grup = Object.fromEntries(l.map((e) => [e.L, app.layer(e.L).grup])); ic = { v: 1, els: l, grup, yer: yer(Object.values(grup)), pafta: String(app.sheet?.id), yz: app.kagit }; son = ''; metin = JSON.stringify(ic);
  d?.setData(TUR, metin); try { if (metin.length < 2e6) localStorage.setItem(SAKLI, metin); else localStorage.removeItem(SAKLI); } catch { /* yer yok */ } if (kes) app.del(l.map((e) => e.id)); return true;
}
const say = (...v: unknown[]) => v.every((x) => typeof x === 'number' && Number.isFinite(x)), yazi = (...v: unknown[]) => v.every((x) => typeof x === 'string'), xy = (p: any) => Array.isArray(p) && p.length === 2 && say(...p), nok = (p: any, n: number) => Array.isArray(p) && p.length >= n && p.every(xy);
/** Panodan gelen nesne eksiksiz mi: başka pencere, eski sürüm ya da elle yazılmış olabilir */
const ALAN: Record<El['k'], (e: any) => boolean> = {
  stroke: (e) => Array.isArray(e.p) && e.p.length > 2 && e.p.every((x: unknown) => say(x)) && say(e.w) && yazi(e.m, e.col), line: (e) => nok(e.p, 2) && say(e.w) && yazi(e.col), wall: (e) => nok(e.p, 2) && say(e.t), area: (e) => nok(e.p, 3) && yazi(e.col, e.name),
  hat: (e) => Array.isArray(e.p) && e.p.length > 5 && e.p.length % 3 === 0 && say(...e.p) && say(e.w) && yazi(e.col),
  dim: (e) => xy(e.a) && xy(e.b) && say(e.off), note: (e) => xy(e.at) && yazi(e.t, e.col) && say(e.s), furn: (e) => yazi(e.f) && xy(e.at) && say(e.r, e.w, e.d), img: (e) => yazi(e.hash) && xy(e.at) && say(e.w, e.h, e.r, e.op),
};
const saglam = (e: any): e is El => !!e && yazi(e.id, e.L) && Object.hasOwn(ALAN, e.k) && ALAN[e.k as El['k']](e);
export function coz(t: string | null): Pano | null { try { const p = JSON.parse(t!), els = p?.v === 1 && Array.isArray(p.els) ? p.els.filter(saglam) : []; return els.length ? { v: 1, els, grup: p.grup && typeof p.grup === 'object' ? p.grup : {}, yer: String(p.yer), pafta: String(p.pafta), yz: typeof p.yz === 'string' ? p.yz : null } : null; } catch { return null; } }
/** Ctrl+Shift+V'de tarayıcı kendi türümüzü vermez, pano boş görünür: son kopya bu tarayıcıda da saklıdır */
function oku(d: DataTransfer | null): Pano | null {
  if (!d || !d.types.length) { let t: string | null = null; try { t = localStorage.getItem(SAKLI); } catch { /* özel sekme */ } if (t && t !== metin) { metin = t; ic = coz(t); } return ic; }
  const t = d.getData(TUR); if (!t) return null; if (ic && t === metin) return ic; metin = t; return (ic = coz(t));
}
let iste = -1e9;
/** Ctrl+Shift+V: ardından gelen yapıştırma aynı koordinata düşer */
export const yerinde = () => { iste = performance.now(); };
/** yerinde: nesneler kopyalandıkları koordinata gelir */
export function yapistir(ed: Editor, d: DataTransfer | null): boolean {
  const yerinde = performance.now() - iste < 600; iste = -1e9;
  const p = oku(d); if (!p || kapali() || app.readonly) return false; let l = p.els; if (app.kagit) { l = l.filter((e) => e.k !== 'wall' && e.k !== 'hat' && (e.k !== 'furn' || !!item(e.f)?.siluet)); if (l.length < p.els.length) app.planaCagir(); } if (!l.length) return true;
  const kat = (L: string) => app.yazKat(app.gruplar.some((g) => g.id === (p.grup[L] ?? L)) ? (p.grup[L] ?? L) : 'eskiz'), hedef = new Set(l.map((e) => kat(e.L))); for (const k of hedef) if (!app.cizilir(k)) return true;
  const Y = yer(l.map((e) => app.layer(kat(e.L)).grup)), ayniDuzlem = p.yz === app.kagit, ayniPafta = p.pafta === String(app.sheet?.id), b = elsBox(l), G = app.prefs.grid || 1, im = ed.imlec; let dx = 0, dy = 0;
  if (!(ayniDuzlem && (yerinde || (ayniPafta && Y !== p.yer))) && boxOk(b)) { const h = im ?? (ayniDuzlem && ayniPafta ? null : ed.orta); if (h) { dx = Math.round((h[0] - (b[0] + b[2]) / 2) / G) * G; dy = Math.round((h[1] - (b[1] + b[3]) / 2) / G) * G; } else { dx = KAY; dy = -KAY; } }
  while (!yerinde && `${Y}|${dx},${dy}` === son) { dx += KAY; dy -= KAY; son = ''; } son = `${Y}|${dx},${dy}`; if (Y !== p.yer) { p.yer = Y; p.pafta = String(app.sheet?.id); } if (!im && (dx || dy)) p.els = p.els.map((e) => tasi(e, dx, dy));
  // Nesne bu öneride yoksa BIM bağı korunur; duruyorsa kopya yeni nesnedir
  const bagli = new Set(app.gecerli.map((e) => e.ref).filter(Boolean)); let z = app.zTop(); const yeni = l.map((e) => { const { c: _c, ref, yz: _y, ...r } = tasi(e, dx, dy) as El & { yz?: string }; return { ...r, id: rid(), L: kat(e.L), z: z++, ...(ref && !bagli.has(ref) ? { ref } : {}), ...(app.kagit ? { yz: app.kagit } : {}) }; });
  app.commit(yeni as any); app.tool('sec'); app.sel = new Set(yeni.map((e) => e.id)); app.changed('ustte'); return true;
}
export function cogalt() { const l = secili(); if (!l.length) return; let z = app.zTop(); const y = l.map((e) => { const { ref: _r, c: _c, ...r } = tasi(e, KAY, -KAY); return { ...r, id: rid(), z: z++ }; }); app.commit(y as any); app.sel = new Set(y.map((e) => e.id)); app.changed('ustte'); }
