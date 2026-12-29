/** Sağdaki katman şeridi ile alttaki ızgara ve yakalama anahtarları. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { SABIT } from '../app';
import { Ikon } from './ikon';
import { Anahtar, Menu, Secim, useApp, useUi } from './parca';
import { Yay, YaySec } from './Yay';

const KIKON: Record<string, string> = { tefris: 'tefris', yapi: 'duvar', eskiz: 'kalem', notlar: 'yazi', altresim: 'gorsel' }, KAD: Record<string, string> = { yapi: 'Duvar', altresim: 'Görsel', notlar: 'Not' };
export function KatmanSerit() {
  const a = useApp(), ui = useUi(), [acik, s] = useState(false), p = a.prefs, resim = a.els.some((e) => e.k === 'img'), l = [...a.layers].reverse().filter((x) => x.id !== 'altresim' || resim), tam = ui.panel === 'katman';
  if (ui.dar && !acik) return <button type="button" class="ks-ac yuzen" aria-label="Katmanlar" title="Katmanlar" onClick={() => s(true)}><Ikon ad="katman" b={21} /></button>;
  return <nav class={'katmanlar yuzen' + (p.adlar || ui.dar ? '' : ' adsiz')} aria-label="Katmanlar">
    <button type="button" class={'ks bas' + (tam ? ' on' : '')} aria-label="Katman ayarları" title="Saydamlık, kilit, yeni katman" aria-expanded={tam} onClick={() => ui.ac(tam ? null : 'katman')}><Ikon ad="katman" b={20} /></button>
    {l.map((x) => <button key={x.id} type="button" class={'ks' + (x.lock ? ' kilitli' : '')} aria-pressed={!!x.vis} aria-label={`${x.name} katmanı`} title={`${x.name}: ${x.vis ? 'gizle' : 'göster'}${x.lock ? ' (kilitli)' : ''}`} onClick={() => a.setLayer({ ...x, vis: x.vis ? 0 : 1 })}><span class="ks-i"><Ikon ad={KIKON[x.id] ?? 'katman'} b={20} />{x.id === a.cizKat && !SABIT.includes(x.id) && <i style={{ background: p.col }} />}</span>{(p.adlar || ui.dar) && <span class="ks-ad">{KAD[x.id] ?? x.name}</span>}</button>)}
    {a.base && <button type="button" class="ks" aria-pressed={p.baseGor} aria-label="Altlık katmanı" title={p.baseGor ? 'Altlık planını gizle' : 'Altlık planını göster'} onClick={() => a.setPrefs({ baseGor: !p.baseGor }, 'icerik')}><span class="ks-i"><Ikon ad="plan" b={20} /></span>{(p.adlar || ui.dar) && <span class="ks-ad">Altlık</span>}</button>}
    {ui.dar && <button type="button" class="ks bas" aria-label="Katman şeridini kapat" onClick={() => { s(false); if (tam) ui.ac(null); }}><Ikon ad="sag" b={18} /></button>}</nav>;
}

const ADIM = [1, 5, 10, 25, 50, 100, 0], adimAd = (n: number) => (n ? (n < 100 ? n + ' cm' : n / 100 + ' m') : 'Serbest');
/** IZGARA, YAKALA, ALTLIK, DİK ve adım */
export function Anahtarlar() {
  const a = useApp(), ui = useUi(), p = a.prefs, [yer, setYer] = useState<{ x: number; y: number } | null>(null), kok = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!yer) return; const f = (e: Event) => { if (!kok.current?.contains(e.target as Node)) setYer(null); }, k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setYer(null); } }; addEventListener('pointerdown', f, true); addEventListener('keydown', k, true); return () => { removeEventListener('pointerdown', f, true); removeEventListener('keydown', k, true); }; }, [yer]);
  const T: [string, string, string, boolean, () => void, boolean?][] = [
    ['IZGARA', 'Izgarayı göster', 'F7', p.showGrid, () => a.setPrefs({ showGrid: !p.showGrid }, 'icerik')],
    ['YAKALA', 'Köşelere, duvarlara ve yöne yapış', 'F3', p.snap, () => a.setPrefs({ snap: !p.snap })],
    ['ALTLIK', 'Altlık planına yapış', 'F4', p.snapBase && p.snap, () => a.setPrefs(p.snap ? { snapBase: !p.snapBase } : { snap: true, snapBase: true }), !a.altlik],
    ['DİK', 'Yalnız yatay ve düşey çiz', 'F8', p.dik, () => a.setPrefs({ dik: !p.dik })],
  ];
  const Gor = <Secim ad="Izgara görünümü" v={p.gridTip} on={(v) => a.setPrefs({ gridTip: v, showGrid: true }, 'icerik')} sec={[['nokta', 'Nokta'], ['cizgi', 'Çizgi']]} />, adim = (n: number) => a.setPrefs({ grid: n }, 'icerik');
  if (ui.dar) return <div class="anahtarlar yuzen"><Menu ad="Izgara ve yakalama" cls="ank-menu" dcls="adim-d" dugme={<><Ikon ad="izgara" b={18} /><b>{adimAd(p.grid)}</b></>}>{() => <div class="ank-ic"><Secim ad="Adım" v={String(p.grid)} on={(v) => adim(+v)} sec={[['0', 'Serbest'], ['1', '1'], ['5', '5'], ['10', '10'], ['25', '25'], ['50', '50 cm']]} />{T.filter((t) => !t[5]).map(([k, ad, , on, f]) => <Anahtar key={k} ad={ad} acik={on} on={f} />)}{Gor}</div>}</Menu></div>;
  return <div ref={kok}><div class="anahtarlar yuzen" role="toolbar" aria-label="Izgara ve yakalama">{T.map(([k, ad, tus, on, f, off]) => <button key={k} type="button" class="ank" aria-pressed={on} disabled={off} title={`${ad} (${tus})`} aria-label={ad} onClick={f}>{k}</button>)}
    <button type="button" class={'ank adim-d' + (yer ? ' acik' : '')} aria-label={`Çizim adımı ${adimAd(p.grid)}`} title="Boylar bu adımın katlarında ilerler (F9)" aria-expanded={!!yer} onClick={(e) => { const b = e.currentTarget.getBoundingClientRect(); setYer(yer ? null : { x: Math.min(innerWidth - 150, Math.max(150, (b.left + b.right) / 2)), y: b.top - 9 }); }}><b>{adimAd(p.grid)}</b></button></div>
    {yer && <Yay yon="alt" R={138} x={yer.x} y={yer.y} ad="Çizim adımı">{ADIM.map((n, i) => <YaySec yon="alt" key={n} cls={n ? 'adim' : 'adim yazili'} r={108} i={i} n={ADIM.length} ad={n ? `${n} cm` : 'Serbest'} acik={p.grid === n} on={() => { adim(n); setYer(null); }}>{n || 'Serbest'}</YaySec>)}<div class="yay-orta o-alt genis">{Gor}</div></Yay>}</div>;
}
