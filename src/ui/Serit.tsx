/** Sağdaki katman şeridi ile alttaki ızgara ve yakalama anahtarları. */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Ikon } from './ikon';
import { KatIkon, KatmanAyar, kisaAd, useKatTasi } from './Katman';
import { Anahtar, Menu, Secim, titre, useApp, useUi } from './parca';
import { Yay, YaySec } from './Yay';

const no = (ad: string) => /\d+$/.exec(ad)?.[0].slice(-2) ?? ad.slice(0, 2);
/**
 * Katmanlar soldaki başlıklar gibi yalın simgelerdir, üstteki çizimde de üsttedir. Dokun: göster ya da gizle. Sürükle: sırasını değiştir,
 * kendi katmanını bir grubun ortasına bırakınca içine girer. Basılı tut ya da adına dokun: buzlu camda ayarı açılır.
 * Çizilenin gittiği katman mavi dairedir ve adı yanında yazar.
 */
export function KatmanSerit() {
  const a = useApp(), ui = useUi(), [acik, s] = useState(false), [soyle, setSoyle] = useState(''), [ince, setInce] = useState<string | null>(null), kok = useRef<HTMLElement>(null), liste = useRef<HTMLDivElement>(null), etiket = useRef<HTMLButtonElement>(null), kart = useRef<HTMLDivElement>(null), sure = useRef<ReturnType<typeof setTimeout>>(undefined), bekle = useRef<ReturnType<typeof setTimeout>>(undefined), uzun = useRef(false), p = a.prefs, resim = a.els.some((e) => e.k === 'img'), l = [...a.gruplar].reverse().filter((x) => x.id !== 'altresim' || resim), tam = ui.panel === 'katman', Y = p.yazili, sec = ince ? l.find((x) => x.id === ince) : undefined;
  const tasi = useKatTasi(() => { clearTimeout(bekle.current); uzun.current = false; setInce(null); setSoyle(''); }), kartTasi = useKatTasi();
  // Tefriş ya da Yapı dairesi açıkken sıradaki nesne oraya gider
  const hedef = ui.yay === 'tefris' || ui.panel === 'tefris' ? a.yazKat('tefris') : ui.yay === 'yapi' ? a.yazKat('yapi') : a.aktifKat, H = a.grup(hedef), hedefAd = (H.yaprak.length > 1 ? `${kisaAd(H)} · ${H.yaprak.find((y) => y.id === hedef)?.ad}` : kisaAd(H)) + (H.vis ? '' : ' gizli') + (H.lock ? ' kilitli' : '');
  // Dokununca ne olduğu bir an yazar: “Tefriş gizli”
  const de = (id: string) => { titre(); clearTimeout(sure.current); setSoyle(id); sure.current = setTimeout(() => setSoyle(''), 900); };
  const ac = (id: string) => { uzun.current = true; titre(9); setSoyle(''); setInce(id); };
  const yaprak = (id: string, f: () => void) => { const t = id === 'altlik' || id === 'altresim' ? null : tasi.tut(id); return {
    onPointerDown: (e: PointerEvent) => { t?.onPointerDown(e); uzun.current = false; if (e.button) return; clearTimeout(bekle.current); bekle.current = setTimeout(() => ac(id), 380); },
    onPointerUp: () => clearTimeout(bekle.current), onPointerLeave: () => clearTimeout(bekle.current), onPointerCancel: () => clearTimeout(bekle.current), ...(t ? { onKeyDown: t.onKeyDown } : {}),
    onContextMenu: (e: Event) => { e.preventDefault(); clearTimeout(bekle.current); if (!uzun.current) ac(id); },
    onClick: () => { if (uzun.current) { uzun.current = false; return; } setInce(null); f(); de(id); },
  }; };
  useEffect(() => { if (!ince) return; const f = (e: Event) => { if ((e.target as Element).closest?.('.tuval')) setInce(null); }, k = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.body.classList.contains('tasima') && !document.querySelector('dialog[open], .ks-ince .menu-liste')) { e.stopPropagation(); setInce(null); } }; addEventListener('pointerdown', f, true); addEventListener('keydown', k, true); return () => { removeEventListener('pointerdown', f, true); removeEventListener('keydown', k, true); }; }, [ince]);
  // Etiket etkin simgenin, cam kart açıldığı simgenin yanında durur; şerit sığmazsa içi kayar
  const yerles = () => {
    const n = kok.current, L = liste.current; if (!n || !L) return; const N = n.getBoundingClientRect(), R = L.getBoundingClientRect(), orta = (id: string) => { const r = n.querySelector(`[data-ks="${CSS.escape(id)}"]`)?.getBoundingClientRect(); return r ? Math.min(Math.max((r.top + r.bottom) / 2, id === 'altlik' ? 0 : R.top + 12), id === 'altlik' ? innerHeight : R.bottom - 12) : (N.top + N.bottom) / 2; };
    L.classList.toggle('kay', L.scrollHeight > L.clientHeight + 1); if (etiket.current) etiket.current.style.top = orta(H.id) - N.top - 1 + 'px';
    const k = kart.current; if (k) { const sag = N.left > innerWidth / 2, h = k.offsetHeight; Object.assign(k.style, { top: Math.max(8, Math.min(innerHeight - h - 8, orta(ince!) - 26)) + 'px', left: sag ? 'auto' : N.right + 9 + 'px', right: sag ? innerWidth - N.left + 9 + 'px' : 'auto', transformOrigin: sag ? '100% 26px' : '0 26px' }); }
  }, son = useRef(yerles); son.current = yerles; useLayoutEffect(yerles);
  useEffect(() => { const f = () => son.current(); addEventListener('resize', f); return () => { removeEventListener('resize', f); clearTimeout(sure.current); clearTimeout(bekle.current); }; }, []);
  if (ui.dar && !acik) return <button type="button" class="ks-ac yuzen" aria-label={`Katmanlar, aktif: ${hedefAd}`} title="Katmanlar" onClick={() => s(true)}><KatIkon g={H} b={19} /><b>{hedefAd}</b></button>;
  const S = (id: string) => (soyle === id && !ince ? ' soyle' : '') + (ince === id ? ' ince' : '');
  return <><nav ref={kok} class={'katmanlar yuzen' + (Y ? ' yazili' : '')} aria-label="Katmanlar">
    <button type="button" class={'ks bas' + (tam ? ' on' : '')} aria-label="Katman ayarları" data-ad="Bütün katmanlar" aria-expanded={tam} onClick={() => { setInce(null); ui.ac(tam ? null : 'katman'); }}><Ikon ad="katman" b={19} /></button>
    <div class="ks-liste" ref={liste} data-tk="" onTouchMove={tasi.onTouchMove} onScroll={yerles}>{l.map((x) => { const on = x.id === H.id; return <div key={x.id} class={'ks-s' + (on ? ' aktif' : '')} {...(x.id === 'altresim' ? {} : { 'data-t': x.id })}>
      <button type="button" class={'ks yaprak' + S(x.id)} data-ks={x.id} data-ic={x.id} aria-pressed={!!x.vis} aria-label={`${x.name} katmanı`} aria-current={on || undefined} data-ad={`${kisaAd(x)}${x.vis ? '' : ' gizli'}${x.lock ? ', kilitli' : ''}`} {...yaprak(x.id, () => a.setLayer({ id: x.id, vis: x.vis ? 0 : 1 }))}><span class="ks-i"><KatIkon g={x} b={19} />{!!x.lock && <em class="kl"><Ikon ad="kilit" b={10} /></em>}</span>{Y && <span class="ks-ad">{kisaAd(x)}</span>}</button>
      {x.yaprak.length > 1 && <div class="ks-alt" role="group" aria-label={`${x.name} alt katmanları`}>{(x.tek ? x.yaprak : [...x.yaprak].reverse()).map((y) => <button key={y.id} type="button" class={y.id === x.ac ? 'ac' : ''} aria-pressed={y.acik} aria-label={y.ad} data-ad={y.ad + (y.acik ? '' : ' kapalı')} onClick={() => { titre(); if (!x.tek && y.id === x.ac && y.acik && x.vis) a.altGoster(y.id, 0); else a.altSec(y.id); }}>{no(y.ad)}</button>)}</div>}</div>; })}</div>
    {a.base && <button type="button" class={'ks yaprak altlik' + S('altlik')} data-ks="altlik" aria-pressed={p.baseGor} aria-label="Altlık katmanı" data-ad={p.baseGor ? 'Altlık' : 'Altlık gizli'} {...yaprak('altlik', () => a.setPrefs({ baseGor: !p.baseGor }, 'icerik'))}><span class="ks-i"><Ikon ad="plan" b={19} /></span>{Y && <span class="ks-ad">Altlık</span>}</button>}
    {ui.dar && <button type="button" class="ks bas" aria-label="Katman şeridini kapat" onClick={() => { s(false); setInce(null); if (tam) ui.ac(null); }}><Ikon ad="sag" b={18} /></button>}
    <button ref={etiket} key={H.id} type="button" class="ks-aktif" hidden={ince === H.id || tam || (Y && H.yaprak.length < 2)} aria-label={`Aktif katman: ${hedefAd}. Ayarları aç`} onClick={() => { ac(H.id); uzun.current = false; }}>{hedefAd}</button></nav>
    {ince && (sec || ince === 'altlik') && <div ref={kart} key={ince} class="ks-ince cam" role="group" aria-label={`${sec ? sec.name : 'Altlık'} katmanı ayarı`} onTouchMove={kartTasi.onTouchMove}>{sec ? <KatmanAyar g={sec} tasi={kartTasi} ust /> : <div class="ks-ust"><b>Altlık</b><input type="range" min="0.15" max="1" step="0.05" aria-label="Koyuluk" value={p.baseOp} onInput={(e) => a.setPrefs({ baseOp: +e.currentTarget.value }, 'icerik')} /></div>}</div>}</>;
}

const ADIM = [1, 5, 10, 25, 50, 100, 0], adimAd = (n: number) => (n ? (n < 100 ? n + ' cm' : n / 100 + ' m') : 'Serbest');
/** IZGARA, YAKALA, ALTLIK, DİK ve adım */
export function Anahtarlar() {
  const a = useApp(), ui = useUi(), p = a.prefs, [yer, setYer] = useState<{ x: number; y: number; k: boolean } | null>(null), kok = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!yer) return; const f = (e: Event) => { if ((e.target as Element).closest?.('.tuval, .basliklar')) setYer(null); }, k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setYer(null); } }; const kapa = () => setYer(null); addEventListener('pointerdown', f, true); addEventListener('keydown', k, true); addEventListener('resize', kapa); return () => { removeEventListener('pointerdown', f, true); removeEventListener('keydown', k, true); removeEventListener('resize', kapa); }; }, [yer]);
  const T: [string, string, string, boolean, () => void, boolean?][] = [
    ['IZGARA', 'Izgarayı göster', 'F7', p.showGrid, () => a.setPrefs({ showGrid: !p.showGrid }, 'icerik')],
    ['YAKALA', 'Köşelere, duvarlara ve yöne yapış', 'F3', p.snap, () => a.setPrefs({ snap: !p.snap })],
    ['ALTLIK', 'Altlık planına yapış', 'F4', p.snapBase && p.snap, () => a.setPrefs(p.snap ? { snapBase: !p.snapBase } : { snap: true, snapBase: true }), !a.altlik],
    ['DİK', 'Yalnız yatay ve düşey çiz', 'F8', p.dik, () => a.setPrefs({ dik: !p.dik })],
  ];
  const kapA = p.tool === 'sec' && !a.place ? 'sec' : p.tool === 'silgi' ? 'sil' : null; if (kapA) T.push(['TEK KATMAN', kapA === 'sec' ? 'Yalnız aktif katmandan seç' : 'Yalnız aktif katmandan sil', 'L', kapA === 'sec' ? p.kapSec : p.kapSil, () => a.kapsamDegis(kapA)]);
  const U = a.uc && !a.kagit ? ui.uc : null, uc3 = <button type="button" class="ank uc-d" aria-pressed={a.uc} disabled={!a.prop} data-ad={a.uc ? 'Plana dön  3' : '3B çiz  3'} aria-label="3B görünüm" onClick={() => { titre(); a.uzay(); }}>3B<i /></button>;
  const B: [string, string, boolean, () => void][] = U ? [['İZO', 'Kuşbakışı', U.bakis === 'izo', () => U.bak('izo')], ['ÜST', 'Tam üstten', U.bakis === 'ust', () => U.bak('ust')], ['GÖZ', 'Göz hizası, 160 cm', U.bakis === 'goz', () => U.bak('goz')], ['DUVAR', 'Duvarlar tam boy', p.tamDuvar || U.bakis === 'goz', () => U.duvarBoy()]] : [];
  if (U) T.splice(2, 1); if (a.kagit) T.splice(2, 1, ['GÖRÜNÜŞ', 'Çevresini göster', '', p.baseGor, () => a.setPrefs({ baseGor: !p.baseGor }, 'icerik')]);
  const Gor = <Secim ad="Izgara görünümü" v={p.gridTip} on={(v) => a.setPrefs({ gridTip: v, showGrid: true }, 'icerik')} sec={[['nokta', 'Nokta'], ['cizgi', 'Çizgi']]} />, adim = (n: number) => a.setPrefs({ grid: n }, 'icerik');
  if (ui.dar) return <div class="anahtarlar yuzen">{uc3}<Menu ad="Izgara ve yakalama" cls="ank-menu" dcls="adim-d" dugme={<><Ikon ad="izgara" b={18} /><b>{adimAd(p.grid)}</b></>}>{() => <div class="ank-ic">{U && <Secim ad="Bakış" v={U.bakis} on={(v) => U.bak(v)} sec={[['izo', 'Kuşbakışı'], ['ust', 'Üst'], ['goz', 'Göz hizası']]} />}{U && <Anahtar ad="Duvarlar tam boy" acik={p.tamDuvar} on={() => U.duvarBoy()} />}<Secim ad="Adım" v={String(p.grid)} on={(v) => adim(+v)} sec={[['0', 'Serbest'], ['1', '1'], ['5', '5'], ['10', '10'], ['25', '25'], ['50', '50 cm']]} />{T.filter((t) => !t[5]).map(([k, ad, , on, f]) => <Anahtar key={k} ad={ad} acik={on} on={f} />)}{Gor}</div>}</Menu></div>;
  return <div ref={kok}><div class="anahtarlar yuzen" role="toolbar" aria-label="Izgara ve yakalama">{uc3}{B.map(([k, ad, on, f]) => <button key={k} type="button" class="ank bakis" aria-pressed={on} data-ad={ad} aria-label={ad} onClick={() => { titre(); f(); }}>{k}<i /></button>)}{U && <s class="ank-ara" />}{T.map(([k, ad, tus, on, f, off]) => <button key={k} type="button" class="ank" aria-pressed={on} disabled={off} data-ad={`${ad}  ${tus}`} aria-label={ad} onClick={() => { titre(); f(); }}>{k}<i /></button>)}
    <button type="button" class={'ank adim-d' + (yer ? ' acik' : '')} aria-label={`Çizim adımı ${adimAd(p.grid)}`} data-ad="Çizim adımı  F9" aria-expanded={!!yer} onClick={(e) => { const b = e.currentTarget.getBoundingClientRect(); ui.yayAc(null); setYer(yer ? null : { k: e.detail === 0, x: Math.min(innerWidth - 150, Math.max(150, (b.left + b.right) / 2)), y: b.top - 9 }); }}><b>{adimAd(p.grid)}</b></button></div>
    {yer && <Yay yon="alt" R={142} x={yer.x} y={yer.y} ad="Çizim adımı" klavye={yer.k} donus={() => kok.current?.querySelector<HTMLElement>('.adim-d')}>{ADIM.map((n, i) => <YaySec yon="alt" key={n} cls={n ? 'adim' : 'adim yazili'} r={111} i={i} n={ADIM.length} ad={n ? `${n} cm` : 'Serbest'} acik={p.grid === n} on={() => adim(n)}>{n || 'Serbest'}</YaySec>)}<div class="yay-orta o-alt genis">{Gor}</div></Yay>}</div>;
}
