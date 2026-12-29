/** Bir katmanın içi: ayarı ve alt katmanları (Yerleşim 1, 2, 3). Şeritten açılan camda ve katman panelinde aynıdır. */
import { useState } from 'preact/hooks';
import { app, SABIT } from '../app';
import { cinsAd, type Grup } from '../core/katman';
import { Ikon } from './ikon';
import { IB, Menu, MI, Sor, titre, useApp } from './parca';
import { useSurukle } from './surukle';

const KIKON: Record<string, string> = { tefris: 'tefris', yapi: 'duvar', eskiz: 'kalem', notlar: 'yazi', altresim: 'gorsel' };
const KAD: Record<string, string> = { yapi: 'Duvar', altresim: 'Görsel', notlar: 'Not' };
export const kisaAd = (g: Grup) => KAD[g.id] ?? g.name;

/** Kullanıcının kendi katmanı baş harfiyle durur: şeritte adını okumadan ayırt edilir */
export const KatIkon = ({ g, b }: { g: Grup; b: number }) => (KIKON[g.id] ? <Ikon ad={KIKON[g.id]} b={b} /> : <b class="harfi">{[...g.name.trim()][0]?.toLocaleUpperCase('tr') ?? '?'}</b>);

export type Tasi = ReturnType<typeof useSurukle>;
/** Katmanı ekranda bırakıldığı yere taşır. Ana listede ve birlikte görünen grupta üstteki satır çizimde de üsttedir. */
export function useKatTasi(basla?: () => void): Tasi {
  return useSurukle({ kapali: app.readonly, basla, girer: (id, kap) => app.katGirer(id, kap || null), bitti: (id, y) => {
    const g = y.ic ?? y.kap, G = g ? app.grup(g) : null; app.katTasi(id, g || null, y.ic ? G!.yaprak.at(-1)!.id : G?.tek ? y.ust : y.alt);
    if (y.ic && !app.layer(id).vis) app.toast(`“${app.layer(id).name}” seçeneklerden biri oldu, şimdi kapalı.`, undefined, { ad: 'Aç', f: () => app.altSec(id) });
  } });
}

export function AltKatmanlar({ g, tasi }: { g: Grup; tasi: Tasi }) {
  const a = useApp(), [ad, setAd] = useState<string | null>(null), sec = a.els.filter((e) => a.sel.has(e.id) && a.editable(e)), say = (id: string) => a.hepsi.reduce((n, e) => n + (e.L === id ? 1 : 0), 0), yer = g.id === 'tefris', y = g.yaprak.find((x) => x.id === ad), l = g.tek ? g.yaprak : [...g.yaprak].reverse();
  return <div class="altlar" role={g.tek ? 'radiogroup' : 'group'} aria-label={`${g.name} alt katmanları`} data-tk={g.id}>
    {l.length > 1 && l.map((x) => <div key={x.id} data-t={x.id} class={'altk' + (x.id === g.ac ? ' on' : '') + (x.acik ? '' : ' kapali')}>
      <button type="button" class="altk-d" role={g.tek ? 'radio' : undefined} {...(g.tek ? { 'aria-checked': x.acik } : { 'aria-pressed': x.id === g.ac })} {...tasi.tut(x.id)} onClick={() => { titre(); a.katSec(g.id, x.id); }}><i /><span>{x.ad}</span><small>{say(x.id) || ''}</small></button>
      {!g.tek && <IB ikon={x.acik ? 'goz' : 'gozyok'} b={16} ad={`${x.ad} ${x.acik ? 'gizle' : 'göster'}`} on={() => a.altGoster(x.id, x.acik ? 0 : 1)} />}
      {sec.length > 0 && !sec.every((e) => e.L === x.id) ? <button type="button" class="d kucuk-d" onClick={() => a.commit(sec.map((e) => ({ ...e, L: x.id })))}>Buraya al</button>
        : x.id === g.ac && !a.readonly && <Menu ad={`${x.ad} işlemleri`} dcls="ib" dugme={<Ikon ad="menu" b={16} />}>{(k) => <><MI ikon="yazi" ad="Adını değiştir" on={() => { k(); setAd(x.id); }} />{x.id !== g.id && a.katGirer(x.id, null) && <MI ikon="disa" ad="Gruptan çıkar" on={() => { k(); a.grupla(x.id, null); }} />}<MI ikon="sil" cls="kir" ad="Sil" on={() => { k(); a.katSil(x.id); }} /></>}</Menu>}</div>)}
    {!a.readonly && <div class="altk-ek"><button type="button" onClick={() => a.altEkle(g.id)}><Ikon ad="arti" b={14} />{yer ? 'Boş yerleşim' : 'Alt katman'}</button><button type="button" onClick={() => a.altEkle(g.id, true)}><Ikon ad="kopya" b={14} />{yer ? 'Bunu kopyala' : 'Kopyasıyla'}</button></div>}
    {y && <Sor ad={`${cinsAd(g)} adı`} etiket="Ad" deger={y.ad} kapat={() => setAd(null)} on={(v) => a.altAd(y.id, v)} />}</div>;
}
/** Göster, kilit, koyuluk ve alt katmanlar */
export function KatmanAyar({ g, tasi, ust }: { g: Grup; tasi: Tasi; /** kartın başlığı */ ust?: boolean }) {
  const a = useApp(), ozel = !SABIT.includes(g.id) && g.id !== 'eskiz' && !a.readonly;
  return <><div class="ks-ust">{ust && <b>{kisaAd(g)}</b>}
    {ust && <IB ikon={g.vis ? 'goz' : 'gozyok'} b={17} ad={g.vis ? 'Gizle' : 'Göster'} on={() => a.katGoster(g.id, g.vis ? 0 : 1)} />}
    <IB ikon={g.lock ? 'kilit' : 'acikkilit'} b={17} ad={g.lock ? 'Kilidi aç' : 'Kilitle'} acik={!!g.lock} on={() => a.setLayer({ id: g.id, lock: g.lock ? 0 : 1 })} />
    <input type="range" min="0.1" max="1" step="0.05" aria-label="Koyuluk" value={g.op} onChange={(e) => a.setLayer({ id: g.id, op: +e.currentTarget.value })} />
    {ozel && <Menu ad={`${g.name} işlemleri`} dcls="ib" dugme={<Ikon ad="menu" b={17} />}>{(k) => <>{a.gruplar.filter((x) => x.id !== g.id && a.katGirer(g.id, x.id)).map((x) => <MI key={x.id} ad={`${x.name} grubuna al`} on={() => { k(); a.grupla(g.id, x.id); }} />)}<MI ikon="sil" cls="kir" ad="Sil" on={() => { k(); a.katSil(g.id); }} /></>}</Menu>}</div>
    {g.id !== 'altresim' && <AltKatmanlar g={g} tasi={tasi} />}</>;
}
