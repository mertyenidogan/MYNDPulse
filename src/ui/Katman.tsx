/** Bir ana katmanın içi: Yerleşim 1, 2, 3. Şeritteki küçük kartta ve katman panelinde aynıdır. */
import { useState } from 'preact/hooks';
import { cinsAd, type Grup } from '../core/katman';
import { Ikon } from './ikon';
import { IB, Sor, titre, useApp } from './parca';

export function AltKatmanlar({ g }: { g: Grup }) {
  const a = useApp(), [ad, setAd] = useState<string | null>(null), sec = a.els.filter((e) => a.sel.has(e.id) && a.editable(e)), say = (id: string) => a.hepsi.reduce((n, e) => n + (e.L === id ? 1 : 0), 0), yer = g.id === 'tefris', y = g.yaprak.find((x) => x.id === ad);
  return <div class="altlar" role={g.tek ? 'radiogroup' : 'group'} aria-label={`${g.name} alt katmanları`}>
    {g.yaprak.length > 1 && g.yaprak.map((x) => <div key={x.id} class={'altk' + (x.id === g.ac ? ' on' : '') + (x.acik ? '' : ' kapali')}>
      <button type="button" class="altk-d" role={g.tek ? 'radio' : undefined} {...(g.tek ? { 'aria-checked': x.acik } : { 'aria-pressed': x.id === g.ac })} onClick={() => { titre(); a.altSec(x.id); }}><i /><span>{x.ad}</span><small>{say(x.id)}</small></button>
      {!g.tek && <IB ikon={x.acik ? 'goz' : 'gozyok'} b={17} ad={`${x.ad} ${x.acik ? 'gizle' : 'göster'}`} on={() => a.altGoster(x.id, x.acik ? 0 : 1)} />}
      {sec.length > 0 && !sec.every((e) => e.L === x.id) ? <button type="button" class="d kucuk-d" onClick={() => a.commit(sec.map((e) => ({ ...e, L: x.id })))}>Buraya al</button>
        : x.id === g.ac && !a.readonly && <><IB ikon="yazi" b={17} ad={`${x.ad} adını değiştir`} on={() => setAd(x.id)} />{x.id !== g.id && !yer && <IB ikon="disa" b={17} ad={`${x.ad} gruptan çıkar`} on={() => a.grupla(x.id, null)} />}<IB ikon="sil" cls="kir" b={17} ad={`${x.ad} sil`} on={() => a.katSil(x.id)} /></>}</div>)}
    {!a.readonly && <div class="altk-ek"><button type="button" class="d kucuk-d" onClick={() => a.altEkle(g.id)}><Ikon ad="arti" b={15} />{yer ? 'Boş yerleşim' : 'Alt katman'}</button><button type="button" class="d kucuk-d" onClick={() => a.altEkle(g.id, true)}><Ikon ad="kopya" b={15} />{yer ? 'Bunu kopyala' : 'Kopyasıyla'}</button></div>}
    {y && <Sor ad={`${cinsAd(g)} adı`} etiket="Ad" deger={y.ad} kapat={() => setAd(null)} on={(v) => a.altAd(y.id, v)} />}</div>;
}
