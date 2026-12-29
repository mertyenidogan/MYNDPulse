/** Sağdaki katman şeridi ile alttaki ızgara ve yakalama anahtarları. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { SABIT } from '../app';
import { Ikon } from './ikon';
import { Anahtar, Menu, Secim, titre, useApp, useUi } from './parca';
import { Yay, YaySec } from './Yay';

const KIKON: Record<string, string> = { tefris: 'tefris', yapi: 'duvar', eskiz: 'kalem', notlar: 'yazi', altresim: 'gorsel' }, KAD: Record<string, string> = { yapi: 'Duvar', altresim: 'Görsel', notlar: 'Not' };
/** Katmanlar üst üste yapraklar gibi durur: dolu yaprak görünür, boş yaprak gizli. Dokun: göster ya da gizle. Basılı tut: burada çiz, kilit, saydamlık. */
export function KatmanSerit() {
  const a = useApp(), ui = useUi(), [acik, s] = useState(false), [soyle, setSoyle] = useState(''), [ince, setInce] = useState<{ id: string; y: number } | null>(null), kok = useRef<HTMLElement>(null), sure = useRef<ReturnType<typeof setTimeout>>(undefined), bekle = useRef<ReturnType<typeof setTimeout>>(undefined), uzun = useRef(false), p = a.prefs, resim = a.els.some((e) => e.k === 'img'), l = [...a.layers].reverse().filter((x) => x.id !== 'altresim' || resim), tam = ui.panel === 'katman', Y = p.yazili, sec = ince && l.find((x) => x.id === ince.id);
  // Dokununca ne olduğu bir an yazar: “Tefriş gizli”
  const de = (id: string) => { titre(); clearTimeout(sure.current); setSoyle(id); sure.current = setTimeout(() => setSoyle(''), 900); };
  const ac = (id: string, e: Event) => { const d = e.currentTarget as HTMLElement; uzun.current = true; titre(9); setSoyle(''); setInce({ id, y: d.offsetTop + d.offsetHeight / 2 }); };
  const yaprak = (id: string, f: () => void) => ({
    onPointerDown: (e: PointerEvent) => { uzun.current = false; if (e.button) return; const d = e.currentTarget; clearTimeout(bekle.current); bekle.current = setTimeout(() => ac(id, { currentTarget: d } as any), 380); },
    onPointerUp: () => clearTimeout(bekle.current), onPointerLeave: () => clearTimeout(bekle.current), onPointerCancel: () => clearTimeout(bekle.current),
    onContextMenu: (e: Event) => { e.preventDefault(); clearTimeout(bekle.current); if (!uzun.current) ac(id, e); },
    onClick: () => { if (uzun.current) { uzun.current = false; return; } setInce(null); f(); de(id); },
  });
  useEffect(() => { if (!ince) return; const f = (e: Event) => { if (!kok.current?.contains(e.target as Node)) setInce(null); }, k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setInce(null); } }; addEventListener('pointerdown', f, true); addEventListener('keydown', k, true); return () => { removeEventListener('pointerdown', f, true); removeEventListener('keydown', k, true); }; }, [ince]);
  if (ui.dar && !acik) return <button type="button" class="ks-ac yuzen" aria-label="Katmanlar" title="Katmanlar" onClick={() => s(true)}><Ikon ad="katman" b={21} /></button>;
  const S = (id: string) => (soyle === id && !ince ? ' soyle' : '') + (ince?.id === id ? ' ince' : '');
  return <nav ref={kok} class={'katmanlar yuzen' + (Y ? ' yazili' : '')} aria-label="Katmanlar">
    <button type="button" class={'ks bas' + (tam ? ' on' : '')} aria-label="Katman ayarları" data-ad="Bütün katman ayarları" aria-expanded={tam} onClick={() => ui.ac(tam ? null : 'katman')}><Ikon ad="katman" b={20} /></button>
    {l.map((x) => <button key={x.id} type="button" class={'ks yaprak' + S(x.id)} aria-pressed={!!x.vis} aria-label={`${x.name} katmanı`} data-ad={`${KAD[x.id] ?? x.name}${x.vis ? '' : ' gizli'}${x.lock ? ', kilitli' : ''}`} {...yaprak(x.id, () => a.setLayer({ ...x, vis: x.vis ? 0 : 1 }))}><span class="ks-i"><Ikon ad={KIKON[x.id] ?? 'katman'} b={17} />{!!x.lock && <em class="kl"><Ikon ad="kilit" b={11} /></em>}{x.id === a.cizKat && !SABIT.includes(x.id) && <i style={{ background: p.col }} />}</span>{Y && <span class="ks-ad">{KAD[x.id] ?? x.name}</span>}</button>)}
    {a.base && <button type="button" class={'ks yaprak' + S('altlik')} aria-pressed={p.baseGor} aria-label="Altlık katmanı" data-ad={p.baseGor ? 'Altlık' : 'Altlık gizli'} {...yaprak('altlik', () => a.setPrefs({ baseGor: !p.baseGor }, 'icerik'))}><span class="ks-i"><Ikon ad="plan" b={17} /></span>{Y && <span class="ks-ad">Altlık</span>}</button>}
    {ui.dar && <button type="button" class="ks bas" aria-label="Katman şeridini kapat" onClick={() => { s(false); if (tam) ui.ac(null); }}><Ikon ad="sag" b={18} /></button>}
    {ince && (sec || ince.id === 'altlik') && <div class="ks-ince" role="group" aria-label={`${sec ? sec.name : 'Altlık'} katmanı ayarı`} style={{ top: ince.y + 'px' }}><b>{sec ? (KAD[sec.id] ?? sec.name) : 'Altlık'}</b>
      {sec && !SABIT.includes(sec.id) && <button type="button" class="ib" aria-pressed={sec.id === a.cizKat} aria-label="Bu katmana çiz" onClick={() => { a.setPrefs({ kat: sec.id }); setInce(null); }}><Ikon ad="kalem" b={18} /></button>}
      {sec && <button type="button" class="ib" aria-pressed={!!sec.lock} aria-label={sec.lock ? 'Kilidi aç' : 'Kilitle'} onClick={() => a.setLayer({ ...sec, lock: sec.lock ? 0 : 1 })}><Ikon ad={sec.lock ? 'kilit' : 'acikkilit'} b={18} /></button>}
      <input type="range" min="0.1" max="1" step="0.05" aria-label="Koyuluk" value={sec ? sec.op : p.baseOp} onInput={(e) => { if (!sec) a.setPrefs({ baseOp: +e.currentTarget.value }, 'icerik'); }} onChange={(e) => { if (sec) a.setLayer({ ...sec, op: +e.currentTarget.value }); }} /></div>}</nav>;
}

const ADIM = [1, 5, 10, 25, 50, 100, 0], adimAd = (n: number) => (n ? (n < 100 ? n + ' cm' : n / 100 + ' m') : 'Serbest');
/** IZGARA, YAKALA, ALTLIK, DİK ve adım */
export function Anahtarlar() {
  const a = useApp(), ui = useUi(), p = a.prefs, [yer, setYer] = useState<{ x: number; y: number; k: boolean } | null>(null), kok = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!yer) return; const f = (e: Event) => { if (!kok.current?.contains(e.target as Node)) setYer(null); }, k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setYer(null); } }; const kapa = () => setYer(null); addEventListener('pointerdown', f, true); addEventListener('keydown', k, true); addEventListener('resize', kapa); return () => { removeEventListener('pointerdown', f, true); removeEventListener('keydown', k, true); removeEventListener('resize', kapa); }; }, [yer]);
  const T: [string, string, string, boolean, () => void, boolean?][] = [
    ['IZGARA', 'Izgarayı göster', 'F7', p.showGrid, () => a.setPrefs({ showGrid: !p.showGrid }, 'icerik')],
    ['YAKALA', 'Köşelere, duvarlara ve yöne yapış', 'F3', p.snap, () => a.setPrefs({ snap: !p.snap })],
    ['ALTLIK', 'Altlık planına yapış', 'F4', p.snapBase && p.snap, () => a.setPrefs(p.snap ? { snapBase: !p.snapBase } : { snap: true, snapBase: true }), !a.altlik],
    ['DİK', 'Yalnız yatay ve düşey çiz', 'F8', p.dik, () => a.setPrefs({ dik: !p.dik })],
  ];
  const U = a.uc && !a.kagit ? ui.uc : null, uc3 = <button type="button" class="ank uc-d" aria-pressed={a.uc} disabled={!a.prop} data-ad={a.uc ? 'Plana dön  3' : '3B çiz  3'} aria-label="3B görünüm" onClick={() => { titre(); a.uzay(); }}>3B<i /></button>;
  const B: [string, string, boolean, () => void][] = U ? [['İZO', 'Kuşbakışı', U.bakis === 'izo', () => U.bak('izo')], ['ÜST', 'Tam üstten', U.bakis === 'ust', () => U.bak('ust')], ['GÖZ', 'Göz hizası, 160 cm', U.bakis === 'goz', () => U.bak('goz')], ['DUVAR', 'Duvarlar tam boy', p.tamDuvar || U.bakis === 'goz', () => U.duvarBoy()]] : [];
  if (U) T.splice(2, 1); if (a.kagit) T.splice(2, 1, ['GÖRÜNÜŞ', 'Çevresini göster', '', p.baseGor, () => a.setPrefs({ baseGor: !p.baseGor }, 'icerik')]);
  const Gor = <Secim ad="Izgara görünümü" v={p.gridTip} on={(v) => a.setPrefs({ gridTip: v, showGrid: true }, 'icerik')} sec={[['nokta', 'Nokta'], ['cizgi', 'Çizgi']]} />, adim = (n: number) => a.setPrefs({ grid: n }, 'icerik');
  if (ui.dar) return <div class="anahtarlar yuzen">{uc3}<Menu ad="Izgara ve yakalama" cls="ank-menu" dcls="adim-d" dugme={<><Ikon ad="izgara" b={18} /><b>{adimAd(p.grid)}</b></>}>{() => <div class="ank-ic">{U && <Secim ad="Bakış" v={U.bakis} on={(v) => U.bak(v)} sec={[['izo', 'Kuşbakışı'], ['ust', 'Üst'], ['goz', 'Göz hizası']]} />}{U && <Anahtar ad="Duvarlar tam boy" acik={p.tamDuvar} on={() => U.duvarBoy()} />}<Secim ad="Adım" v={String(p.grid)} on={(v) => adim(+v)} sec={[['0', 'Serbest'], ['1', '1'], ['5', '5'], ['10', '10'], ['25', '25'], ['50', '50 cm']]} />{T.filter((t) => !t[5]).map(([k, ad, , on, f]) => <Anahtar key={k} ad={ad} acik={on} on={f} />)}{Gor}</div>}</Menu></div>;
  return <div ref={kok}><div class="anahtarlar yuzen" role="toolbar" aria-label="Izgara ve yakalama">{uc3}{B.map(([k, ad, on, f]) => <button key={k} type="button" class="ank bakis" aria-pressed={on} data-ad={ad} aria-label={ad} onClick={() => { titre(); f(); }}>{k}<i /></button>)}{U && <s class="ank-ara" />}{T.map(([k, ad, tus, on, f, off]) => <button key={k} type="button" class="ank" aria-pressed={on} disabled={off} data-ad={`${ad}  ${tus}`} aria-label={ad} onClick={() => { titre(); f(); }}>{k}<i /></button>)}
    <button type="button" class={'ank adim-d' + (yer ? ' acik' : '')} aria-label={`Çizim adımı ${adimAd(p.grid)}`} data-ad="Çizim adımı  F9" aria-expanded={!!yer} onClick={(e) => { const b = e.currentTarget.getBoundingClientRect(); setYer(yer ? null : { k: e.detail === 0, x: Math.min(innerWidth - 150, Math.max(150, (b.left + b.right) / 2)), y: b.top - 9 }); }}><b>{adimAd(p.grid)}</b></button></div>
    {yer && <Yay yon="alt" R={142} x={yer.x} y={yer.y} ad="Çizim adımı" klavye={yer.k} donus={() => kok.current?.querySelector<HTMLElement>('.adim-d')}>{ADIM.map((n, i) => <YaySec yon="alt" key={n} cls={n ? 'adim' : 'adim yazili'} r={111} i={i} n={ADIM.length} ad={n ? `${n} cm` : 'Serbest'} acik={p.grid === n} on={() => { adim(n); setYer(null); }}>{n || 'Serbest'}</YaySec>)}<div class="yay-orta o-alt genis">{Gor}</div></Yay>}</div>;
}
