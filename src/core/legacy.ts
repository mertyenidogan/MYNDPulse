/** Eski tek dosyalık HTML eskizler ve onların JSON kayıtları (mynd-kat-plani-eskiz). */
import type { El, PropStatus, XY } from './types';
import { packStroke, r1 } from './geom';

export const LEGACY = 'mynd-kat-plani-eskiz';
type J = Record<string, any>;
export type NewEl = Omit<El, 'id' | 'c'> & Record<string, unknown>;

export interface LegacySheet {
  key: string; name: string; status: PropStatus; note: string; els: NewEl[];
  image?: { data: string; x: number; y: number; w: number; h: number };
  bad: number;
}
export interface LegacyImport { code: string; name: string; revision: string; source: string; sheets: LegacySheet[] }

export const isLegacy = (j: unknown) => !!j && typeof j === 'object' && (j as J).format === LEGACY;

/** HTML içindeki veri bloğunu bulur. Sayfanın betiği çalıştırılmaz, yalnızca JSON okunur. */
export function legacyFromHtml(html: string): J | null {
  const m = /<script[^>]*id=["']assets["'][^>]*>/i.exec(html); if (!m) return null;
  const s = m.index + m[0].length, e = html.indexOf('</script>', s); if (e < 0) return null;
  try { const j = JSON.parse(html.slice(s, e)); return isLegacy(j) ? j : null; } catch { return null; }
}

const COL = /^#[0-9a-f]{6}$/i;
const n = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function toCm(v: J, p: J): XY | null {
  const t = v.plan ?? v.plan_transform, w = v.w ?? v.width, h = v.h ?? v.height;
  if (!t || !n(w) || !n(h) || !n(p?.x) || !n(p?.y)) return null;
  const sx = t.sx || t.s, sy = t.sy || t.s;
  const q: XY = [t.x0 + (p.x * w - (t.ox || 0)) / sx, t.y1 - (p.y * h - (t.hdr || 0)) / sy]; return n(q[0]) && n(q[1]) ? q : null;
}

function mark(v: J, m: J, z: number): NewEl | null {
  let pts: XY[] = [];
  if (Array.isArray(m.plan_cm)) {
    const a = n(m.plan_cm[0]) ? [m.plan_cm] : m.plan_cm;
    pts = a.filter((q: unknown): q is XY => Array.isArray(q) && n(q[0]) && n(q[1])).map((q: XY) => [q[0], q[1]]);
  }
  if (!pts.length && Array.isArray(m.points)) pts = m.points.map((q: J) => toCm(v, q)).filter((q: XY | null): q is XY => !!q);
  if (!pts.length) return null;
  const col = COL.test(m.color) ? m.color.toUpperCase() : '#1F5FBF', w = n(m.width_cm) && m.width_cm > 0 ? m.width_cm : m.type === 'marker' ? 14 : 3;
  const ad = [m.volume ?? m.daire, m.surface ?? m.mekan, m.note ?? m.not].map((q) => String(q ?? '').trim()).filter(Boolean).join(' · ').slice(0, 1500);
  const eskiz = { L: 'eskiz', z };
  switch (m.type) {
    case 'pen': case 'marker': return { k: 'stroke', ...eskiz, m: m.type === 'pen' ? 'kalem' : 'fosfor', col, w: r1(w), p: packStroke(pts.map(([x, y]) => ({ x, y, p: 0.5 }))) } as NewEl;
    case 'line': return pts.length > 1 ? ({ k: 'line', ...eskiz, col, w: r1(w), p: pts.slice(0, 2) } as NewEl) : null;
    case 'dim': return pts.length > 1 ? ({ k: 'dim', L: 'yapi', z, a: pts[0], b: pts[1], off: 0 } as NewEl) : null;
    case 'rect': { if (pts.length < 2) return null; const [a, b] = pts; return { k: 'area', ...eskiz, col, name: ad, p: [a, [b[0], a[1]], b, [a[0], b[1]]] } as NewEl; }
    case 'polygon': return pts.length > 2 ? ({ k: 'area', ...eskiz, col, name: ad, p: pts } as NewEl) : null;
    case 'pin': return { k: 'note', L: 'notlar', z, at: pts[0], t: ad || 'Not', col, pin: 1, s: 15 } as NewEl;
  }
  return null;
}

export function parseLegacy(d: J): LegacyImport {
  if (!isLegacy(d)) throw new Error('Bu dosya eski MYND eskiz biçiminde değil.');
  const pr = typeof d.project === 'object' && d.project ? d.project : { name: d.project, code: d.project_code };
  const entries: [string, J][] = Array.isArray(d.views) ? d.views.map((v: J) => [String(v.id), v]) : Object.entries(d.views ?? {});
  const sheets = entries.filter(([, v]) => v && typeof v === 'object').map(([key, v]): LegacySheet => {
    const els: NewEl[] = []; let bad = 0, z = 1;
    for (const m of [...(Array.isArray(v.seed) ? v.seed : []), ...(Array.isArray(v.marks) ? v.marks : [])]) { const e = mark(v, m, z); if (e) { els.push(e); z++; } else bad++; }
    for (const f of Array.isArray(v.findings) ? v.findings : []) for (const c of (Array.isArray(f.cm) ? f.cm : []).slice(0, 1))
      if (n(c?.[0]) && n(c?.[1])) els.push({ k: 'note', L: 'notlar', z: z++, at: [c[0], c[1]], t: `${f.sev ? f.sev + ': ' : ''}${f.text ?? ''}`.slice(0, 1500), col: '#E07B1A', pin: 1, s: 15 } as NewEl);
    const t = v.plan, out: LegacySheet = {
      key, name: String(v.title ?? key), status: v.decision === 'ONAY' ? 'onay' : v.decision === 'RET' ? 'ret' : 'taslak', note: String(v.note ?? ''), els, bad,
    };
    if (t && typeof v.data === 'string' && /^data:image\/(png|jpeg|webp);base64,/.test(v.data) && n(v.w) && n(v.h)) {
      const sx = t.sx || t.s, sy = t.sy || t.s, x0 = t.x0 - (t.ox || 0) / sx, top = t.y1 + (t.hdr || 0) / sy;
      const im = { data: v.data, x: x0, y: top - v.h / sy, w: v.w / sx, h: v.h / sy }; if ([im.x, im.y, im.w, im.h].every(n)) out.image = im; else out.bad++;
    }
    return out;
  });
  return { code: String(pr?.code ?? ''), name: String(pr?.name ?? 'Eski eskiz'), revision: String(d.revision ?? ''), source: String(pr?.source ?? d.source_html ?? ''), sheets };
}
