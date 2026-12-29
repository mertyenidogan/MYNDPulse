/**
 * Katmanlar ve grupları. Her ana katman aynı zamanda gruptur: içine alt katman eklenince kendi nesneleri
 * ilk alt katman sayılır, hiçbir nesne taşınmaz. Tefriş ve duvarda alt katmanlar seçenektir: biri açılınca
 * ötekiler kapanır ve yeni çizilen açık olana yazılır. Listede sonra gelen, çizimde üstte durur.
 */
import { LAYERS, type El, type LayerRec, type Rec } from './types';

/** Çizimin gördüğü katman: grubunun gizliliği, kilidi ve saydamlığı işlenmiş */
export interface Layer { id: string; name: string; o: number; vis: 0 | 1; lock: 0 | 1; op: number; /** ana katman */ grup: string }
export interface Yaprak { id: string; ad: string; acik: boolean }
export interface Grup { id: string; name: string; vis: 0 | 1; lock: 0 | 1; op: number; /** aynı anda bir alt katman açık */ tek: boolean; /** çizilenin yazıldığı alt katman */ ac: string; yaprak: Yaprak[] }
export type HamKatman = Omit<LayerRec, 'c' | 'x'>;
export interface Kat { gruplar: Grup[]; layers: Layer[]; /** seçenek olarak kapalı duranlar: çıktıya, AI'a ve BIM'e gitmez */ kapali: Set<string>; ham: Map<string, HamKatman> }

const ILK: Record<string, string> = { tefris: 'Yerleşim', yapi: 'Duvar', notlar: 'Not' };
/** Alt katmanın cins adı: Yerleşim 1, Yerleşim 2… */
export const cinsAd = (g: { id: string; name: string }) => ILK[g.id] ?? g.name;
const byO = (a: HamKatman, b: HamKatman) => a.o - b.o || (a.id < b.id ? -1 : 1);
const YERLI: HamKatman[] = [{ id: 'altresim', name: 'Altlık görseli', o: 0 }, ...LAYERS].map((l) => ({ ...l, k: 'layer', vis: 1, lock: 0, op: 1 }));
const yerli = new Set(YERLI.map((l) => l.id));
/** Alt katmanın kimliği ana katmanını da taşır: tefris~a1b2c3 */
const ustu = (l: { id: string; g?: string }) => l.g ?? (l.id.includes('~') ? l.id.slice(0, l.id.indexOf('~')) : '');

export function katKur(kayit: Iterable<Rec>): Kat {
  /* iki kez gezilir; Map.values() bir kez gezilebilir */ const recs = [...kayit];
  const ham = new Map(YERLI.map((l) => [l.id, l])); for (const r of recs) if (r.k === 'layer' && !r.x) { const { c: _c, ...l } = r as LayerRec; ham.set(l.id, l); }
  // Bir cihaz katmanı silerken öbürü içine çizdiyse çizilen kaybolmaz, ana listede görünür durur
  for (const r of recs) if (!r.x && r.k !== 'layer' && r.k !== 'yuzey' && !ham.has((r as El).L)) { const id = (r as El).L; if (id) ham.set(id, { id, k: 'layer', name: 'Kurtarılan', g: '', o: 1e6, vis: 1, lock: 0, op: 1 }); }
  // İki cihaz katmanları birbirinin içine aldıysa ikisi de ana katman kalır
  const kok = (id: string) => { const yol = new Set([id]); let l = ham.get(id)!; for (let g = ustu(l); g && !yerli.has(l.id) && ham.has(g); g = ustu(l)) { if (yol.has(g)) return id; yol.add(g); l = ham.get(g)!; } return l.id; };
  const alt = new Map<string, HamKatman[]>(), ana: HamKatman[] = []; for (const l of ham.values()) { const k = kok(l.id); if (k === l.id) ana.push(l); else { const q = alt.get(k); if (q) q.push(l); else alt.set(k, [l]); } }
  const gruplar: Grup[] = [], layers: Layer[] = [], kapali = new Set<string>();
  ana.sort(byO).forEach((g, sira) => {
    const c = (alt.get(g.id) ?? []).sort(byO), tek = c.length > 0 && !!(g.tek ?? (g.id === 'tefris' || g.id === 'yapi' ? 1 : 0)), ac = c.some((l) => l.id === g.ac) ? g.ac! : g.id;
    const yaprak = c.map((l) => ({ id: l.id, ad: l.name, acik: tek ? ac === l.id : l.vis === 1 })), k = g.o0 === undefined ? 0 : c.filter((l) => l.o < g.o0!).length;
    yaprak.splice(k, 0, { id: g.id, ad: c.length ? (g.ilk ?? cinsAd(g) + ' 1') : g.name, acik: tek ? ac === g.id : !c.length || g.v0 !== 0 });
    gruplar.push({ id: g.id, name: g.name, vis: g.vis, lock: g.lock, op: g.op, tek, ac, yaprak });
    yaprak.forEach((y, i) => { const l = y.id === g.id ? null : ham.get(y.id)!; if (tek && !y.acik) kapali.add(y.id); layers.push({ id: y.id, name: c.length ? `${g.name} · ${y.ad}` : g.name, o: sira + i / 1000, vis: g.vis && y.acik ? 1 : 0, lock: g.lock || l?.lock ? 1 : 0, op: g.op * (l?.op ?? 1), grup: g.id }); });
  });
  return { gruplar, layers, kapali, ham };
}
/** Kapalı seçeneklerin nesneleri çıkarılmış hâli */
export const acikta = (els: El[], k: Kat) => (k.kapali.size ? els.filter((e) => !k.kapali.has(e.L)) : els);
/** Sıradaki boş ad: Yerleşim 1 ve 3 varsa 2 değil 4 */
export function siradakiAd(g: Grup) { const a = cinsAd(g), n = g.yaprak.map((y) => (y.ad.startsWith(a + ' ') ? parseInt(y.ad.slice(a.length + 1), 10) || 0 : 0)); return `${a} ${Math.max(1, ...n) + 1}`; }
