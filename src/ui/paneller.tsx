/** Yan paneller: tefriş, katmanlar, öneriler, revizyonlar. */
import { useMemo, useRef, useState } from 'preact/hooks';
import type { El, Prop, PropStatus, Rev } from '../core/types';
import { araTefris, item, KATEGORILER } from '../core/tefris';
import { fark } from '../core/ai';
import { Ikon } from './ikon';
import { IB, Menu, MI, OneriKucuk, Sembol, Sor, tarih, useApp, useUi } from './parca';

const Baslik = ({ ad, not }: { ad: string; not?: string }) => { const ui = useUi(); return <header class="panel-bas"><h2>{ad}{not && <small>{not}</small>}</h2><IB ikon="x" ad="Paneli kapat" on={() => ui.ac(null)} /></header>; };

/* ================= tefriş ================= */
export function TefrisPanel() {
  const a = useApp(), ui = useUi(), [q, setQ] = useState(''), [kat, setKat] = useState<string>('Sık'), liste = useMemo(() => (q ? araTefris(q) : kat === 'Sık' ? a.prefs.fav.map(item).filter((x) => !!x) : araTefris('', kat)), [q, kat, a.prefs.fav]);
  const birakti = useRef(-1e9), sur = useRef<{ id: string; x: number; y: number; on: boolean; pid: number; yatay: boolean } | null>(null);
  const cik = () => { const s = sur.current; sur.current = null; if (s?.on) ui.ed?.dragFrom(s.id, { clientX: -1, clientY: -1 }, 'iptal'); };
  return <><Baslik ad="Tefriş" not="Sürükle ya da dokunup plana yerleştir" />
    <div class="ara"><Ikon ad="ara" b={18} /><input type="search" placeholder="Koltuk, evye, 160…" aria-label="Tefriş ara" value={q} onInput={(e) => setQ(e.currentTarget.value)} /></div>
    {!q && <div class="seritler" role="tablist" aria-label="Tefriş türü">{['Sık', ...KATEGORILER].map((k) => <button key={k} role="tab" aria-selected={k === kat} onClick={() => setKat(k)}>{k}</button>)}</div>}
    <div class="tef-izgara">{liste.map((t) => { const fav = a.prefs.fav.includes(t.id); return <div key={t.id} class={'tef' + (a.place === t.id ? ' on' : '')}>
      <button type="button" class="tef-d" aria-pressed={a.place === t.id} aria-label={`${t.ad}, ${t.w} × ${t.d} cm`}
        onPointerDown={(e) => { if (e.button) return; sur.current = { id: t.id, x: e.clientX, y: e.clientY, on: false, pid: e.pointerId, yatay: false }; }}
        onPointerMove={(e) => { const s = sur.current; if (!s || s.pid !== e.pointerId) return; const dx = e.clientX - s.x, dy = e.clientY - s.y; if (!s.on) { if (Math.hypot(dx, dy) < 9) return; if (e.pointerType === 'touch' && !ui.dar && Math.abs(dy) > Math.abs(dx)) { sur.current = null; return; } if (e.pointerType === 'touch' && ui.dar && dy > -Math.abs(dx)) { sur.current = null; return; } s.on = true; e.currentTarget.setPointerCapture(e.pointerId); if (ui.dar) document.body.classList.add('surukle'); } ui.ed?.dragFrom(s.id, e, 'surukle'); }}
        onPointerUp={(e) => { const s = sur.current; sur.current = null; document.body.classList.remove('surukle'); if (s?.on) { birakti.current = performance.now(); ui.ed?.dragFrom(s.id, e, 'birak'); } }} onPointerCancel={() => { document.body.classList.remove('surukle'); cik(); }}
        onClick={() => { if (performance.now() - birakti.current < 400) return; /* sürükleyip bırakınca gelen tıklama */ if (a.readonly) { a.toast(a.prop ? 'Revizyon salt okunur.' : 'Önce bir pafta aç.'); return; } a.sel = new Set(); a.place = a.place === t.id ? null : t.id; a.tool(a.place ? 'tefris' : 'sec'); if (ui.dar) ui.ac(null); }}>
        <Sembol id={t.id} /><span>{t.ad}</span><small>{t.w} × {t.d}</small></button>
      <button type="button" class={'yildiz' + (fav ? ' on' : '')} aria-label={fav ? 'Sık kullanılanlardan çıkar' : 'Sık kullanılanlara ekle'} aria-pressed={fav} onClick={() => a.setPrefs({ fav: fav ? a.prefs.fav.filter((x) => x !== t.id) : [t.id, ...a.prefs.fav] })}><Ikon ad="yildiz" b={16} /></button></div>; })}</div>
    {!liste.length && <p class="bos-not">{q ? `“${q}” bulunamadı.` : 'Yıldıza dokunduğun tefrişler burada durur.'}</p>}</>;
}

/* ================= katmanlar ================= */
export function KatmanPanel() {
  const a = useApp(), [yeni, setYeni] = useState(false), v = a.prefs.baseVis, sec = [...a.layers].reverse(), n = (id: string) => a.els.filter((e) => e.L === id).length;
  const tasi = a.els.filter((e) => a.sel.has(e.id));
  return <><Baslik ad="Katmanlar" /><ul class="katman">{sec.map((l) => <li key={l.id} class={l.vis ? '' : 'gizli-k'}><IB ikon={l.vis ? 'goz' : 'gozyok'} b={20} ad={l.vis ? `${l.name} katmanını gizle` : `${l.name} katmanını göster`} on={() => a.setLayer({ ...l, vis: l.vis ? 0 : 1 })} /><div><b>{l.name}</b><small>{n(l.id)} nesne</small><input type="range" min="0.1" max="1" step="0.05" value={l.op} aria-label={l.name + ' saydamlığı'} onChange={(e) => a.setLayer({ ...l, op: +e.currentTarget.value })} /></div>{tasi.length > 0 && !tasi.every((e) => e.L === l.id) && l.id !== 'altresim' && <button class="d kucuk-d" onClick={() => a.commit(tasi.map((e) => ({ ...e, L: l.id })))}>Buraya al</button>}<IB ikon={l.lock ? 'kilit' : 'acikkilit'} b={20} ad={l.lock ? `${l.name} kilidini aç` : `${l.name} katmanını kilitle`} acik={!!l.lock} on={() => a.setLayer({ ...l, lock: l.lock ? 0 : 1 })} /></li>)}</ul>
    <button class="d gen" disabled={!a.prop} onClick={() => setYeni(true)}><Ikon ad="arti" b={18} />Katman ekle</button>
    {a.base && <><h3>Altlık</h3><div class="altlik-sec">{([['duvar', 'Duvar ve boşluk', a.base.walls.length + a.base.columns.length], ['mekan', 'Mekân adı ve m²', a.base.rooms.length], ['aks', 'Akslar', a.base.axes.length], ['tefris', 'BIM tefrişi (soluk)', a.base.furniture.length], ['cizgi', 'DXF çizgileri', a.base.lines.length], ['yazi', 'DXF yazıları', a.base.texts.length]] as const).filter(([, , c]) => c).map(([k, ad]) => <label key={k} class="anahtar"><span>{ad}</span><input type="checkbox" role="switch" checked={v[k]} onChange={(e) => a.setPrefs({ baseVis: { ...v, [k]: e.currentTarget.checked } }, 'icerik')} /></label>)}</div></>}
    {yeni && <Sor ad="Katman ekle" etiket="Katman adı" tamam="Ekle" kapat={() => setYeni(false)} on={(x) => a.addLayer(x)} />}</>;
}

/* ================= öneriler ================= */
export const DURUM: Record<PropStatus, string> = { taslak: 'Taslak', onay: 'Onaylandı', ret: 'Reddedildi' };
export const KAYNAK: Record<Prop['origin'], string> = { elle: 'Ofis', claude: 'Claude', chatgpt: 'ChatGPT', ai: 'AI' };
export function OneriPanel() {
  const a = useApp(), ui = useUi(), s = a.sheet, [ad, setAd] = useState<Prop | null>(null); if (!s) return <Baslik ad="Öneriler" />;
  const l = a.props(s.id);
  return <><Baslik ad="Öneriler" not={s.name} /><div class="oneri-liste">{l.map((p) => { const on = p.id === a.prop?.id, g = a.ghost?.ad === 'Öneri ' + p.name; return <article key={p.id} class={'oneri' + (on ? ' on' : '')}>
    <button type="button" class="oneri-res" aria-label={`Öneri ${p.name} aç`} onClick={() => void a.go(s.project, s.id, p.id, true)}><OneriKucuk prop={p.id} base={a.baseRec} box={s.box} w={264} h={150} /></button>
    <div class="oneri-ad"><b class="harf">{p.name}</b><span>{p.title || 'Adsız'}<small>{KAYNAK[p.origin]}{p.src && a.rec<Prop>(p.src) ? ` · ${a.rec<Prop>(p.src)!.name} üzerinden` : ''} · {a.revs(p.id).length} revizyon</small></span>
      <Menu ad={`Öneri ${p.name} işlemleri`} dcls="ib" dugme={<Ikon ad="menu" b={20} />}>{(k) => <><MI ikon="yazi" ad="Adını değiştir" on={() => { k(); setAd(p); }} /><MI ikon="sil" cls="kir" ad="Çöp kutusuna taşı" on={() => { k(); a.remove(p.id, 'Öneri ' + p.name); }} /></>}</Menu></div>
    {p.why && <p class="neden">{p.why}</p>}
    <div class="oneri-alt"><div class="secim" role="radiogroup" aria-label={`Öneri ${p.name} durumu`}>{(['taslak', 'onay', 'ret'] as PropStatus[]).map((d) => <button key={d} role="radio" aria-checked={p.status === d} class={'st-' + d} onClick={() => a.patch(p.id, { status: d })}>{d === 'taslak' ? 'Taslak' : d === 'onay' ? 'Onay' : 'Ret'}</button>)}</div>{!on && <button class="d kucuk-d" aria-pressed={g} onClick={() => void a.compare(g ? null : { prop: p.id })}><Ikon ad="bindir" b={18} />{g ? 'Kaldır' : 'Bindir'}</button>}</div></article>; })}</div>
    <div class="panel-alt"><button class="d" onClick={() => void a.addProp(s.id)}><Ikon ad="arti" b={18} />Boş öneri</button><button class="d ana" disabled={!a.prop} onClick={() => void a.duplicate()}><Ikon ad="kopya" b={18} />Bunu çoğalt</button></div>
    <FarkOzet />{ad && <Sor ad={`Öneri ${ad.name}`} etiket="Kısa ad" deger={ad.title} kapat={() => setAd(null)} on={(v) => a.patch(ad.id, { title: v })} />}{ui.dar ? null : null}</>;
}
const adi = (e: El) => (e.k === 'furn' ? item(e.f)?.ad ?? e.lab ?? e.f : { stroke: 'Kalem çizgisi', line: 'Çizgi', wall: 'Duvar', area: 'Alan', dim: 'Ölçü', note: 'Not', img: 'Görsel' }[e.k]);
const topla = (l: El[]) => { const m = new Map<string, number>(); l.forEach((e) => m.set(adi(e), (m.get(adi(e)) ?? 0) + 1)); return [...m].map(([k, n]) => (n > 1 ? `${n} ${k.toLocaleLowerCase('tr')}` : k)).join(', '); };
/** Bindirilen öneri ya da revizyonla açık olan arasındaki fark */
export function FarkOzet() { const a = useApp(), g = a.ghost; const f = useMemo(() => g && fark(g.els, a.shown), [g, a.shown]); if (!g || !f) return null; return <section class="fark"><h3>{g.ad} ile fark</h3>{!f.eklenen.length && !f.silinen.length && !f.degisen.length ? <p>İki çizim aynı.</p> : <dl>{f.eklenen.length > 0 && <><dt>Eklenen</dt><dd>{topla(f.eklenen)}</dd></>}{f.silinen.length > 0 && <><dt>Kaldırılan</dt><dd>{topla(f.silinen)}</dd></>}{f.degisen.length > 0 && <><dt>Değişen</dt><dd>{topla(f.degisen.map(([, y]) => y))}</dd></>}</dl>}<button class="d kucuk-d" onClick={() => void a.compare(null)}>Bindirmeyi kaldır</button></section>; }

/* ================= revizyonlar ================= */
export function RevizyonPanel() {
  const a = useApp(), p = a.prop, [not, setNot] = useState(''), [mesgul, setM] = useState(false); if (!p) return <Baslik ad="Revizyonlar" />;
  const l = a.revs(p.id), al = async () => { setM(true); try { await a.addRev(not.trim()); setNot(''); } catch (e) { a.hata(e, 'Revizyon alınamadı.'); } finally { setM(false); } };
  return <><Baslik ad="Revizyonlar" not={`Öneri ${p.name}`} />
    <form class="rev-al" onSubmit={(e) => { e.preventDefault(); void al(); }}><label class="alan"><span>Ne değişti?</span><textarea rows={2} value={not} placeholder="Mutfak adası kaldırıldı" onInput={(e) => setNot(e.currentTarget.value)} /></label><button class="d ana gen" disabled={mesgul || !!a.viewRev}><Ikon ad="revizyon" b={18} />Revizyon al</button></form>
    <ol class="rev-liste"><li class={a.viewRev ? '' : 'on'}><button class="rev-d" onClick={() => void a.openRev(null)}><b class="canli">Canlı</b><span>Üzerinde çalışılan çizim<small>{a.els.length} nesne</small></span></button></li>
      {l.map((r: Rev) => { const lb = a.revLabel(r), g = a.ghost?.ad === lb; return <li key={r.id} class={a.viewRev === r.id ? 'on' : ''}><button class="rev-d" onClick={() => void a.openRev(r)}><b>{lb}</b><span>{r.note || 'Not yazılmadı'}<small>{tarih(r.at)}{r.by ? ' · ' + r.by : ''} · {r.n} nesne</small></span></button>
        <Menu ad={lb + ' işlemleri'} dcls="ib" dugme={<Ikon ad="menu" b={20} />}>{(k) => <><MI ikon="bindir" ad={g ? 'Bindirmeyi kaldır' : 'Canlı çizime bindir'} on={() => { k(); void a.openRev(null).then(() => a.compare(g ? null : { rev: r.id })); }} /><MI ikon="oneri" ad="Yeni öneri olarak aç" on={() => { k(); void a.openRev(r).then(() => a.duplicate(lb + ' üzerinden')); }} /><MI ikon="gerial" ad="Bu hâle dön" not="Geri alınabilir" on={() => { k(); void a.restoreRev(r); }} /></>}</Menu></li>; })}</ol>
    {!l.length && <p class="bos-not">Revizyon, çizimin o anki hâlini dondurur. Sonra açabilir, karşılaştırabilir ya da geri dönebilirsin.</p>}<FarkOzet /></>;
}
