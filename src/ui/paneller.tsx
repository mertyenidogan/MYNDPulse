/** Yan paneller: tefriş, katmanlar, öneriler, revizyonlar. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Grup } from '../core/katman';
import { KatIkon, KatmanAyar, useKatTasi } from './Katman';
import type { El, Prop, PropStatus, Rev } from '../core/types';
import { araTefris, item, KATEGORILER } from '../core/tefris';
import { fark } from '../core/ai';
import { Ikon } from './ikon';
import { Anahtar, IB, Menu, MI, OneriKucuk, Sembol, Sor, tarih, titre, useApp, useUi } from './parca';
import { useTefSur } from './Yay';

export const Baslik = ({ ad, not }: { ad: string; not?: string }) => { const ui = useUi(); return <header class="panel-bas"><h2>{ad}{not && <small>{not}</small>}</h2><IB ikon="x" ad="Paneli kapat" on={() => ui.ac(null)} /></header>; };

/* ================= tefriş ================= */
export function TefrisPanel() {
  const a = useApp(), ui = useUi(), [q, setQ] = useState(''), kat = a.kagit ? 'Siluet' : ui.tefKat, setKat = ui.tefKatSec, liste = useMemo(() => (q ? araTefris(q, a.kagit ? 'Siluet' : undefined) : kat === 'Sık' ? a.prefs.fav.map(item).filter((x) => !!x) : araTefris('', kat)), [q, kat, a.prefs.fav, a.kagit]), sur = useTefSur(true), ara = useRef<HTMLInputElement>(null);
  // Klavyeli cihazda aramaya hemen yazılır; dokunmatikte ekran klavyesi kendiliğinden açılmaz
  useEffect(() => { if (matchMedia('(pointer: fine)').matches) ara.current?.focus(); }, []);
  const ilk = () => { if (!liste[0]) return; sur(liste[0].id).onClick(); ara.current?.blur(); };
  useEffect(() => () => { a.degis = false; }, []);
  return <><Baslik ad="Tefriş" not={a.degis && a.sel.size ? 'Dokunduğun, seçili nesnenin yerine geçer' : 'Sürükle ya da dokunup plana yerleştir'} />
    <div class="cam-sab"><div class="ara"><Ikon ad="ara" b={18} /><input ref={ara} type="search" placeholder="Koltuk, evye, 160…" aria-label="Tefriş ara" value={q} onInput={(e) => setQ(e.currentTarget.value)} onKeyDown={(e) => { if (e.key === 'Enter' && q) ilk(); else if (e.key === 'Escape') { e.preventDefault(); if (q) setQ(''); else { e.currentTarget.blur(); ui.ac(null); } } }} /></div>
    {!q && <div class="seritler" role="tablist" aria-label="Tefriş türü">{(a.kagit ? ['Siluet'] : ['Sık', ...KATEGORILER]).map((k) => <button key={k} role="tab" aria-selected={k === kat} onClick={() => setKat(k)}>{k}</button>)}</div>}</div>
    <div class="cam-ic"><div class="tef-izgara">{liste.map((t) => { const fav = a.prefs.fav.includes(t.id); return <div key={t.id} class={'tef' + (a.place === t.id ? ' on' : '')}>
      <button type="button" class="tef-d" aria-pressed={a.place === t.id} aria-label={`${t.ad}, ${t.w} × ${t.d} cm`} {...sur(t.id)}><Sembol id={t.id} /><span>{t.ad}</span><small>{t.w} × {t.d}</small></button>
      <button type="button" class={'yildiz' + (fav ? ' on' : '')} aria-label={fav ? 'Sık kullanılanlardan çıkar' : 'Sık kullanılanlara ekle'} aria-pressed={fav} onClick={() => a.setPrefs({ fav: fav ? a.prefs.fav.filter((x) => x !== t.id) : [t.id, ...a.prefs.fav] })}><Ikon ad="yildiz" b={16} /></button></div>; })}</div>
    {!liste.length && <p class="bos-not">{q ? `“${q}” bulunamadı.` : 'Yıldıza dokunduğun tefrişler burada durur.'}</p>}</div></>;
}

/* ================= katmanlar ================= */
export function KatmanPanel() {
  const a = useApp(), [yeni, setYeni] = useState(false), v = a.prefs.baseVis, aktif = a.grup(a.aktifKat).id, [ac, setAc] = useState<string | null>(aktif), tasi = useKatTasi(), n = (g: Grup) => a.hepsi.filter((e) => g.yaprak.some((y) => y.id === e.L)).length, sec = a.els.filter((e) => a.sel.has(e.id));
  // Aktif katman değişince onun ayarı açılır
  useEffect(() => setAc(aktif), [aktif]);
  return <><Baslik ad="Katmanlar" /><div class="cam-ic" onTouchMove={tasi.onTouchMove}><ul class="katman" data-tk="">{[...a.gruplar].reverse().filter((g) => g.id !== 'altresim' || a.els.some((e) => e.k === 'img')).map((g) => { const T = g.id === 'altresim' ? {} : tasi.tut(g.id); return <li key={g.id} {...(g.id === 'altresim' ? {} : { 'data-t': g.id })} class={(g.vis ? '' : 'gizli-k') + (g.id === aktif ? ' aktif' : '') + (ac === g.id ? ' acik' : '')}>
      <div class="kat-ust" data-ic={g.id}><button type="button" class="yaprak kat-ik" aria-pressed={!!g.vis} aria-current={g.id === aktif || undefined} aria-label={`${g.name} katmanını seç`} disabled={g.id === 'altresim'} {...T} onClick={() => { titre(); a.katSec(g.id); }}><span class="ks-i"><KatIkon g={g} b={18} /></span></button>
        <button type="button" class="kat-ad" aria-expanded={ac === g.id} aria-label={`${g.name} ayarları`} {...T} onClick={() => { if (g.id === aktif || g.id === 'altresim') setAc(ac === g.id ? null : g.id); else { titre(); a.katSec(g.id); } }}><b>{g.name}</b>{!!g.lock && <Ikon ad="kilit" b={13} />}<small>{g.yaprak.length > 1 ? g.yaprak.find((y) => y.id === g.ac)?.ad : n(g) || ''}</small></button>
        {sec.length > 0 && !sec.every((e) => a.layer(e.L).grup === g.id) && g.id !== 'altresim' && <button class="d kucuk-d" onClick={() => a.commit(sec.map((e) => ({ ...e, L: g.ac })))}>Buraya al</button>}
        <IB ikon={g.vis ? 'goz' : 'gozyok'} b={17} ad={g.vis ? `${g.name} katmanını gizle` : `${g.name} katmanını göster`} on={() => { titre(); a.katGoster(g.id, g.vis ? 0 : 1); }} /></div>
      {ac === g.id && <div class="kat-ic"><KatmanAyar g={g} tasi={tasi} />{g.yaprak.length > 1 && <Anahtar ad="Aynı anda biri açık" acik={g.tek} on={() => a.setLayer({ id: g.id, tek: g.tek ? 0 : 1 })} />}</div>}</li>; })}</ul>
    {!a.readonly && <button class="kat-ekle" disabled={!a.prop} onClick={() => setYeni(true)}><Ikon ad="arti" b={17} />Katman ekle</button>}
    {a.base && <section class="kat-altlik"><label class="kaydir satir"><b>Altlık</b><input type="range" min="0.15" max="1" step="0.05" value={a.prefs.baseOp} aria-label="Altlık koyuluğu" onInput={(e) => a.setPrefs({ baseOp: +e.currentTarget.value }, 'icerik')} /></label><div class="altlik-sec">{([['duvar', 'Duvar ve boşluk', a.base.walls.length + a.base.columns.length], ['mekan', 'Mekân adı ve m²', a.base.rooms.length], ['aks', 'Akslar', a.base.axes.length], ['tefris', 'BIM tefrişi (soluk)', a.base.furniture.length], ['cizgi', 'DXF çizgileri', a.base.lines.length], ['yazi', 'DXF yazıları', a.base.texts.length]] as const).filter(([, , c]) => c).map(([k, ad]) => <label key={k} class="anahtar"><span>{ad}</span><input type="checkbox" role="switch" checked={v[k]} onChange={(e) => a.setPrefs({ baseVis: { ...v, [k]: e.currentTarget.checked } }, 'icerik')} /></label>)}</div></section>}</div>
    {yeni && <Sor ad="Katman ekle" etiket="Katman adı" tamam="Ekle" kapat={() => setYeni(false)} on={(x) => a.addLayer(x)} />}</>;
}

/* ================= öneriler ================= */
export const DURUM: Record<PropStatus, string> = { taslak: 'Taslak', onay: 'Onaylandı', ret: 'Reddedildi' };
export const KAYNAK: Record<Prop['origin'], string> = { elle: 'Ofis', claude: 'Claude', chatgpt: 'ChatGPT', ai: 'AI' };
export function OneriPanel() {
  const a = useApp(), s = a.sheet, [ad, setAd] = useState<Prop | null>(null); if (!s) return <Baslik ad="Öneriler" />;
  const l = a.props(s.id);
  return <><Baslik ad="Öneriler" not={s.name} /><div class="cam-ic"><div class="oneri-liste">{l.map((p) => { const on = p.id === a.prop?.id, g = a.ghost?.ad === 'Öneri ' + p.name; return <article key={p.id} class={'oneri' + (on ? ' on' : '')}>
    <button type="button" class="oneri-res" aria-label={`Öneri ${p.name} aç`} onClick={() => void a.go(s.project, s.id, p.id, true)}><OneriKucuk prop={p.id} base={a.baseRec} box={s.box} w={264} h={150} /></button>
    <div class="oneri-ad"><b class="harf">{p.name}</b><span>{p.title || 'Adsız'}<small>{KAYNAK[p.origin]}{p.src && a.oneri(p.src) ? ` · ${a.oneri(p.src)!.name} üzerinden` : ''} · {a.revs(p.id).length} revizyon</small></span>
      <Menu ad={`Öneri ${p.name} işlemleri`} dcls="ib" dugme={<Ikon ad="menu" b={20} />}>{(k) => <><MI ikon="yazi" ad="Adını değiştir" on={() => { k(); setAd(p); }} /><MI ikon="sil" cls="kir" ad="Çöp kutusuna taşı" on={() => { k(); a.remove(p.id, 'Öneri ' + p.name); }} /></>}</Menu></div>
    {p.why && <p class="neden">{p.why}</p>}
    <div class="oneri-alt"><div class="secim" role="radiogroup" aria-label={`Öneri ${p.name} durumu`}>{(['taslak', 'onay', 'ret'] as PropStatus[]).map((d) => <button key={d} role="radio" aria-checked={p.status === d} class={'st-' + d} onClick={() => a.patch(p.id, { status: d })}>{d === 'taslak' ? 'Taslak' : d === 'onay' ? 'Onay' : 'Ret'}</button>)}</div>{!on && <button class="d kucuk-d" aria-pressed={g} onClick={() => void a.compare(g ? null : { prop: p.id })}><Ikon ad="bindir" b={18} />{g ? 'Kaldır' : 'Bindir'}</button>}</div></article>; })}</div>
    <div class="panel-alt"><button class="d" onClick={() => void a.addProp(s.id)}><Ikon ad="arti" b={18} />Boş öneri</button><button class="d ana" disabled={!a.prop} onClick={() => void a.duplicate()}><Ikon ad="kopya" b={18} />Bunu çoğalt</button></div>
    <FarkOzet /></div>{ad && <Sor ad={`Öneri ${ad.name}`} etiket="Kısa ad" deger={ad.title} kapat={() => setAd(null)} on={(v) => a.patch(ad.id, { title: v })} />}</>;
}
const adi = (e: El) => (e.k === 'furn' ? item(e.f)?.ad ?? e.lab ?? e.f : { stroke: 'Kalem çizgisi', line: 'Çizgi', wall: 'Duvar', area: 'Alan', dim: 'Ölçü', note: 'Not', img: 'Görsel', hat: 'Havada çizgi' }[e.k]);
const topla = (l: El[]) => { const m = new Map<string, number>(); l.forEach((e) => m.set(adi(e), (m.get(adi(e)) ?? 0) + 1)); return [...m].map(([k, n]) => (n > 1 ? `${n} ${k.toLocaleLowerCase('tr')}` : k)).join(', '); };
/** Bindirilen öneri ya da revizyonla açık olan arasındaki fark */
export function FarkOzet() { const a = useApp(), g = a.ghost; const f = useMemo(() => g && fark(g.els, a.gecerli), [g, a.tum, a.layers]); if (!g || !f) return null; return <section class="fark"><h3>{g.ad} ile fark</h3>{!f.eklenen.length && !f.silinen.length && !f.degisen.length ? <p>İki çizim aynı.</p> : <dl>{f.eklenen.length > 0 && <><dt>Eklenen</dt><dd>{topla(f.eklenen)}</dd></>}{f.silinen.length > 0 && <><dt>Kaldırılan</dt><dd>{topla(f.silinen)}</dd></>}{f.degisen.length > 0 && <><dt>Değişen</dt><dd>{topla(f.degisen.map(([, y]) => y))}</dd></>}</dl>}<button class="d kucuk-d" onClick={() => void a.compare(null)}>Bindirmeyi kaldır</button></section>; }

/* ================= revizyonlar ================= */
export function RevizyonPanel() {
  const a = useApp(), p = a.prop, [not, setNot] = useState(''), [mesgul, setM] = useState(false); if (!p) return <Baslik ad="Revizyonlar" />;
  const l = a.revs(p.id), al = async () => { setM(true); try { await a.addRev(not.trim()); setNot(''); } catch (e) { a.hata(e, 'Revizyon alınamadı.'); } finally { setM(false); } };
  return <><Baslik ad="Revizyonlar" not={`Öneri ${p.name}`} /><div class="cam-ic">
    <form class="rev-al" onSubmit={(e) => { e.preventDefault(); void al(); }}><label class="alan"><span>Ne değişti?</span><textarea rows={2} value={not} placeholder="Mutfak adası kaldırıldı" onInput={(e) => setNot(e.currentTarget.value)} /></label><button class="d ana gen" disabled={mesgul || !!a.viewRev}><Ikon ad="revizyon" b={18} />Revizyon al</button></form>
    <ol class="rev-liste"><li class={a.viewRev ? '' : 'on'}><button class="rev-d" onClick={() => void a.openRev(null)}><b class="canli">Canlı</b><span>Üzerinde çalışılan çizim<small>{a.hepsi.length} nesne</small></span></button></li>
      {l.map((r: Rev) => { const lb = a.revLabel(r), g = a.ghost?.ad === lb; return <li key={r.id} class={a.viewRev === r.id ? 'on' : ''}><button class="rev-d" onClick={() => void a.openRev(r)}><b>{lb}</b><span>{r.note || 'Not yazılmadı'}<small>{tarih(r.at)}{r.by ? ' · ' + r.by : ''} · {r.n} nesne</small></span></button>
        <Menu ad={lb + ' işlemleri'} dcls="ib" dugme={<Ikon ad="menu" b={20} />}>{(k) => <><MI ikon="bindir" ad={g ? 'Bindirmeyi kaldır' : 'Canlı çizime bindir'} on={() => { k(); void a.openRev(null).then(() => a.compare(g ? null : { rev: r.id })); }} /><MI ikon="oneri" ad="Yeni öneri olarak aç" on={() => { k(); void a.openRev(r).then(() => a.duplicate(lb + ' üzerinden')); }} /><MI ikon="gerial" ad="Bu hâle dön" not="Geri alınabilir" on={() => { k(); void a.restoreRev(r); }} /></>}</Menu></li>; })}</ol>
    {!l.length && <p class="bos-not">Revizyon, çizimin o anki hâlini dondurur. Sonra açabilir, karşılaştırabilir ya da geri dönebilirsin.</p>}<FarkOzet /></div></>;
}
