/** Seçili merdivenin ölçüleri: çubukta 18 × 16,7 / 28, dokununca yandaki panelde biçim, rıht, basış, kol ve sahanlık ayarı. */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { app } from '../app';
import { bicimle, donusu, merdivenBilgi, merdivenDegis, MERDIVENLER, merdivenMi, yeniMerdiven } from '../core/merdiven';
import { item } from '../core/tefris';
import type { Furn, Merdiven } from '../core/types';
import { Ikon } from './ikon';
import { boxOf } from '../core/geom';
import { furnCorners } from '../canvas/render';
import { Baslik } from './paneller';
import { Sembol, titre, useApp, useUi } from './parca';

const yaz = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',');
/** Ölçüsüz eski merdiven nesnesi kutusundan okunur */
const olculeri = (e: Furn): Merdiven => { if (e.mer) return e.mer; if (e.f !== 'merdiven') return yeniMerdiven(e.f, app.katH); const n = Math.max(3, Math.round(e.d / 28) + 1); return { h: app.katH, n, b: Math.round((e.d / (n - 1)) * 10) / 10, g: e.w }; };

export function Adim({ ad, v, adim = 1, min, max, birim = '', on }: { ad: string; v: number; adim?: number; min: number; max: number; birim?: string; on: (v: number) => void }) {
  const [t, s] = useState(yaz(v)), sinir = (n: number) => Math.max(min, Math.min(max, n)); useLayoutEffect(() => s(yaz(v)), [v]);
  const git = () => { const n = parseFloat(t.replace(',', '.')); if (Number.isFinite(n) && Math.abs(n - v) > 0.04) on(sinir(n)); s(yaz(v)); }, kay = (k: 1 | -1) => { const n = sinir(Math.round(((k > 0 ? Math.floor(v / adim + 1e-6) : Math.ceil(v / adim - 1e-6)) + k) * adim * 10) / 10); if (n !== v) { titre(4); on(n); } };
  return <div class="adim-s"><span>{ad}</span><div class="adim-k"><button type="button" aria-label={ad + ' azalt'} disabled={v <= min} onClick={() => kay(-1)}><Ikon ad="eksi" b={16} /></button><label><input type="text" inputMode="decimal" aria-label={ad} value={t} onInput={(e) => s(e.currentTarget.value)} onBlur={git} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); kay(e.key === 'ArrowUp' ? 1 : -1); } }} />{birim && <i>{birim}</i>}</label><button type="button" aria-label={ad + ' artır'} disabled={v >= max} onClick={() => kay(1)}><Ikon ad="arti" b={16} /></button></div></div>;
}

export function MerdivenDugme({ e }: { e: Furn }) {
  const ui = useUi(), q = merdivenBilgi(e.f, olculeri(e)), acik = ui.panel === 'merdiven';
  return <button type="button" class={'mer-d' + (q.uyari.length ? ' uyar' : '')} aria-label="Merdiven ölçüleri" title={q.uyari.join(' ') || 'Merdiven ölçüleri'} aria-expanded={acik} onClick={() => ui.ac(acik ? null : 'merdiven')}><b key={q.yazi}>{q.yazi}</b></button>;
}
export function MerdivenPanel() {
  const a = useApp(), ui = useUi(), e = a.readonly || a.sel.size !== 1 ? undefined : a.els.find((x): x is Furn => x.k === 'furn' && a.sel.has(x.id) && merdivenMi(x.f)), r = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!e) ui.ac(null); }, [!e]);
  // Ayarlanan merdiven panelin altında kalmaz: tuval gerektiği kadar kayar
  useEffect(() => { const p = r.current?.closest('.panel')?.getBoundingClientRect(); if (e && p && ui.ed) { const d = ui.ed.pad(); ui.ed.gorunsun(boxOf(furnCorners(e)), ui.dar ? [d[0], d[1], innerHeight - p.top + 14, d[3]] : d); } }, [e?.id, e?.w, e?.d]);
  return e ? <><Baslik ad="Merdiven" not={item(e.f)?.ad} /><div class="cam-ic" ref={r}><Ayar e={e} /></div></> : null;
}
function Ayar({ e }: { e: Furn }) {
  const m = olculeri(e), q = merdivenBilgi(e.f, m), doner = e.f === 'merdiven-doner', koseli = e.f === 'merdiven-l' || e.f === 'merdiven-u' || e.f === 'merdiven-uc';
  const kur = (f: string, y: Merdiven) => { app.commit([merdivenDegis({ ...e, mer: m }, f, y)]); }, d = (x: Partial<Merdiven>) => kur(e.f, { ...m, ...x });
  const rihtN = (n: number, x: Partial<Merdiven> = {}) => d({ n, ...(m.k ? { k: Math.round((m.k * n) / m.n) } : {}), ...(m.k2 ? { k2: Math.max(2, Math.round((m.k2 * n) / m.n)) } : {}), ...(doner ? { a: donusu({ ...m, n }, q.b) } : {}), ...x });
  const kat = (h: number) => { const r = h / m.n; app.setPrefs({ merH: h }); if (r > 17.6 || r < 15) rihtN(Math.ceil(h / 17.5 - 1e-6), { h }); else d({ h }); };
  return <div class="mer">
    <div class="mer-b" role="radiogroup" aria-label="Biçim">{MERDIVENLER.map((x) => <button type="button" role="radio" key={x.f} aria-checked={x.f === e.f} onClick={() => { if (x.f !== e.f) { titre(5); kur(x.f, bicimle(x.f, m)); } }}><Sembol id={x.f} b={46} /><span>{x.ad}</span></button>)}</div>
    <div class={'mer-n' + (q.uyari.length ? ' uyar' : '')} role="status"><b>Rıht {yaz(q.r)} · 2R + B = {yaz(q.kural)}</b>{q.uyari.length ? q.uyari.map((u) => <span key={u}>{u}</span>) : <span>{doner ? `Basış yürüme hattında; kolun ortasında ${yaz(q.orta!)}, göbekte ${yaz(q.dar!)} cm.` : `${q.kol.length > 1 ? q.kol.join(' + ') + ' rıht. ' : ''}Rahat aralıkta.`}</span>}</div>
    <Adim ad="Çıkılan yükseklik" v={m.h} adim={5} min={20} max={2000} birim="cm" on={kat} />
    <Adim ad="Rıht sayısı" v={q.n} min={2} max={80} on={(n) => rihtN(n)} />
    <Adim ad="Basış" v={Math.round(q.b * 10) / 10} adim={doner ? 0.5 : 1} min={15} max={60} birim="cm" on={(b) => d(doner ? { a: donusu(m, b) } : { b })} />
    <Adim ad="Kol genişliği" v={m.g} adim={5} min={50} max={600} birim="cm" on={(g) => d({ g, ...(doner ? { a: donusu({ ...m, g }, q.b) } : {}) })} />
    {koseli && <><Adim ad="İlk kolun rıhtı" v={q.kol[0]} min={2} max={q.kol[0] + q.kol.at(-1)! - 2} on={(k) => d({ k, ...(e.f === 'merdiven-uc' ? { k2: q.kol[1] } : {}) })} />
      {e.f === 'merdiven-uc' && <Adim ad="Orta kolun rıhtı" v={q.kol[1]} min={2} max={q.kol[0] + q.kol[1] + q.kol[2] - 4} on={(k2) => d({ k2, k: Math.ceil((q.kol[0] + q.kol[1] + q.kol[2] - k2) / 2) })} />}
      {e.f === 'merdiven-u' && <Adim ad="Kollar arası boşluk" v={m.bo ?? 10} adim={5} min={0} max={1000} birim="cm" on={(bo) => d({ bo })} />}
      {e.f === 'merdiven-u' && !m.don && <Adim ad="Sahanlık derinliği" v={m.sh ?? m.g} adim={5} min={50} max={600} birim="cm" on={(sh) => d({ sh })} />}
      <Ikili ad="Köşeler" l={['Sahanlık', 'Dönel basamak']} v={m.don ? 1 : 0} on={(v) => { const { don: _d, k: _k, k2: _k2, ...o } = m; kur(e.f, v ? { ...o, don: 1 } : o); }} /></>}
    {e.f === 'merdiven' && <><Ikili ad="Ara sahanlık" l={['Yok', 'Var']} v={m.sh ? 1 : 0} on={(v) => { const { sh: _s, k: _k, ...o } = m; kur(e.f, v ? { ...o, sh: m.g } : o); }} />{!!m.sh && <><Adim ad="Sahanlığa kadar rıht" v={q.kol[0]} min={2} max={q.n - 2} on={(k) => d({ k })} /><Adim ad="Sahanlık boyu" v={m.sh} adim={5} min={60} max={1000} birim="cm" on={(sh) => d({ sh })} /></>}</>}
    {doner && <><Adim ad="Toplam dönüş" v={m.a ?? 330} adim={15} min={30} max={540} birim="°" on={(a) => d({ a })} /><Adim ad="İç yarıçap" v={m.ic ?? 15} adim={5} min={0} max={1500} birim="cm" on={(ic) => d({ ic, a: donusu({ ...m, ic }, q.b) })} /></>}
    <Ikili ad="Kesit çizgisi" l={['Gizli', 'Görünür']} v={m.kes === 0 ? 0 : 1} on={(v) => { const { kes: _k, ...o } = m; kur(e.f, v ? o : { ...o, kes: 0 }); }} /></div>;
}
const Ikili = ({ ad, l, v, on }: { ad: string; l: [string, string]; v: 0 | 1; on: (v: 0 | 1) => void }) => <div class="adim-s"><span>{ad}</span><div class="ikili" role="radiogroup" aria-label={ad}>{l.map((x, i) => <button type="button" role="radio" key={x} aria-checked={i === v} onClick={() => { if (i !== v) { titre(4); on(i as 0 | 1); } }}>{x}</button>)}</div></div>;
