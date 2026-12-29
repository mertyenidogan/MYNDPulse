/** 3B'nin kartları: kesit ve görünüşler, kamera ve kayıtlı bakışlar, ayna ve tekrar. Buzlu cam; ilk ikisi tuvale dokununca kapanır. */
import { useRef, useState } from 'preact/hooks';
import type { BakisSatir } from '../core/aydinger';
import type { BakisRec } from '../core/types';
import { EKSEN_RENK, kesitOlcu, type Eksen } from '../core/kesit';
import { gunAdi, GUNLER, nerede, saatAdi, YERLER, type Yer } from '../core/gunes';
import type { UcEditor } from '../uc/uc';
import { Ikon } from './ikon';
import { Adim } from './MerdivenAyar';
import { Anahtar, IB, Sor, titre, useApp } from './parca';

const Dugme = ({ ad, on, cls = '', renk, children }: { ad: string; on: () => void; cls?: string; renk?: string; children: any }) => <button type="button" class={'uz-d ' + cls} aria-label={ad} title={ad} style={renk ? { '--r': renk } : undefined} onClick={() => { titre(); on(); }}>{children}</button>;

export function KesitKart({ uc }: { uc: UcEditor }) {
  const a = useApp(), l = a.kesitler, acik = a.acikKesitler;
  return <div class="uz-ic"><h4>Görünüş</h4><div class="uz-s">{a.cepheler.map((c) => <Dugme key={c.ref} ad={c.ad} on={() => uc.cepheAc(c)}>{c.kisa}</Dugme>)}</div>
    <h4>Kesit</h4><div class="uz-s">{(['x', 'y', 'z'] as Eksen[]).map((e) => <Dugme key={e} cls="ek" renk={EKSEN_RENK[e]} ad={e === 'z' ? 'Yatay kesit ekle' : `${e.toUpperCase()} yönüne dik kesit ekle`} on={() => uc.kesitEkle(e)}><i>+</i>{e.toUpperCase()}</Dugme>)}<Dugme cls="genis" ad="Bize bakan köşeyi pasta dilimi gibi aç" on={() => uc.pasta()}>Pasta dilimi</Dugme></div>
    <ul class="uz-l">{l.map((k) => { const on = a.kesitAcikMi(k.id), sabit = k.bim || k.id === 'boy' || k.id === 'en'; return <li key={k.id} class={on ? 'acik' : ''}>
      {k.gor ? <span class="uz-ad"><b>{k.ad}</b><small>BIM görünüşü</small></span> : <button type="button" class="uz-ad" aria-pressed={on} aria-label={`${k.ad} kesitini ${on ? 'kapat' : 'aç'}`} onClick={() => { titre(); uc.kesitGoster(k.id); }}><i class="uz-n" /><b>{k.ad.length > 3 ? k.ad : 'Kesit ' + k.ad}</b><small>{k.bim ? 'BIM' : kesitOlcu(k)}</small></button>}
      {!k.bim && on && <IB ikon="donus" b={16} ad={`${k.ad}: öbür yandan bak`} on={() => uc.kesitCevir(k.id)} />}<IB ikon="goz" b={18} ad={`${k.ad}: karşıdan bak ve çiz`} on={() => uc.kesitKarsi(k.id)} />{sabit ? (a.kesitOynak(k.id) && <IB ikon="gerial" b={15} ad={`${k.ad}: hazır yerine al`} on={() => uc.kesitSil(k.id)} />) : <IB ikon="sil" b={16} cls="kir" ad={`${k.ad} kesitini sil`} on={() => uc.kesitSil(k.id)} />}</li>; })}</ul>
    {acik.length > 1 && <Anahtar ad="Yalnız kesişen dilimi aç" acik={a.prefs.dilim} on={(v) => uc.dilimVer(v)} />}</div>;
}

/** Kaydırıcının yolu: dar açılar daha geniş yer tutar */
const KIN = 1.6, yol = (a: number) => Math.max(0, (a - 4) / 96) ** (1 / KIN), acisi = (y: number) => Math.round((4 + 96 * Math.pow(y, KIN)) * 10) / 10;
export function AciKart({ uc }: { uc: UcEditor }) {
  const a = useApp(), liste = a.bakisListe, [ad, setAd] = useState<BakisRec | null>(null), goz = uc.bakis === 'goz', aci = uc.aci, mm = Math.round(12 / Math.tan((aci * Math.PI) / 360));
  return <div class="uz-ic"><label class="uz-k"><span>Görüş açısı<em>{!goz && aci <= 5 ? 'Paralel' : `${Math.round(aci)}°  ${mm} mm`}</em></span><input type="range" min="0" max="1" step="0.005" aria-label="Görüş açısı" value={yol(aci)} onInput={(e) => { const v = acisi(+e.currentTarget.value); uc.aciVer(goz ? Math.max(20, v) : v); }} /></label>
    {goz && <label class="uz-k"><span>Göz yüksekliği<em>{a.prefs.goz} cm</em></span><input type="range" min="40" max="400" step="5" aria-label="Göz yüksekliği" value={a.prefs.goz} onInput={(e) => uc.gozVer(+e.currentTarget.value)} /></label>}
    <div class="uz-bas"><h4>Bakışlar</h4><Dugme ad="Şu anki bakışı kaydet" on={() => void uc.bakisKaydet()}>Kaydet</Dugme><Dugme ad={uc.ayd ? 'Aydıngeri kaldır (G)' : 'Şu anki bakışın üstüne aydınger ser (G)'} cls={uc.ayd ? 'acik' : ''} on={() => uc.aydBasla()}><Ikon ad="aydinger" b={16} />Aydınger</Dugme></div>
    {liste.length ? <ul class="uz-l">{liste.map((b) => <li key={b.id} class={uc.ayd?.bakis === b.id ? 'acik' : ''}><button type="button" class="uz-ad" onClick={() => { titre(); uc.bakisGit(b); }}><b>{b.ad}</b><small>{b.goz ? 'göz hizası' : b.kesit?.length ? `${b.kesit.length} kesit` : ''}</small></button>{!a.readonly || b.cizili ? <IB ikon="aydinger" b={17} cls={b.cizili ? 'dolu' : ''} ad={b.cizili ? `${b.ad}: aydıngeri aç` : `${b.ad}: üstüne aydınger ser`} on={() => uc.bakisGit(b, true)} /> : null}{!b.oksuz && <IB ikon="kalem" b={15} ad={`${b.ad}: adını değiştir`} on={() => setAd(b)} />}<IB ikon="sil" b={16} cls="kir" ad={`${b.ad} bakışını sil`} on={() => a.bakisSil(b)} /></li>)}</ul> : <p class="uz-bos">Beğendiğin açıyı kaydet; açık kesitleriyle geri gelir. Aydınger, o açının üstüne yüzey düşünmeden çizdirir.</p>}
    {ad && <Sor ad="Bakışın adı" etiket="Ad" deger={ad.ad} kapat={() => setAd(null)} on={(v) => { const { cizili: _c, oksuz: _o, ...b } = ad as BakisSatir; a.bakisYaz({ ...b, ad: v.slice(0, 40) }); }} />}</div>;
}

/** Kuzey kadranı: ok çevrilir, 5 dereceye tutunur; Shift ile serbest */
function Kadran({ uc }: { uc: UcEditor }) {
  const k = uc.kuzey, r = useRef<SVGSVGElement>(null), tut = useRef<number | null>(null), ver = (e: PointerEvent, bitti: boolean) => { const b = r.current!.getBoundingClientRect(), a = (Math.atan2(e.clientX - (b.left + b.right) / 2, (b.top + b.bottom) / 2 - e.clientY) * 180) / Math.PI; uc.kuzeyVer(e.shiftKey ? a : Math.round(a / 5) * 5, bitti); };
  return <svg ref={r} class="gn-kadran" viewBox="-44 -44 88 88" role="slider" tabIndex={0} aria-label="Kuzey yönü" aria-valuemin={0} aria-valuemax={359} aria-valuenow={Math.round(k)} aria-valuetext={`${k} derece`}
    onPointerDown={(e) => { e.preventDefault(); e.currentTarget.focus(); e.currentTarget.setPointerCapture(e.pointerId); tut.current = e.pointerId; titre(4); ver(e, false); }} onPointerMove={(e) => { if (tut.current === e.pointerId) ver(e, false); }} onPointerUp={(e) => { if (tut.current === e.pointerId) { tut.current = null; ver(e, true); } }} onPointerCancel={() => { tut.current = null; uc.kuzeyVer(uc.kuzey); }}
    onKeyDown={(e) => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); uc.kuzeyVer(k + d * (e.shiftKey ? 1 : 5)); } }}>
    <circle r="42" class="z" />{Array.from({ length: 24 }, (_, i) => <line key={i} y1={i % 6 ? -38 : -35} y2="-41" transform={`rotate(${i * 15})`} />)}<g transform={`rotate(${k})`}><path d="M0-29 8 9 0 4-8 9Z" class="ok" /><path d="M0 4V-29L8 9Z" class="ok2" /><text y="24" transform={`rotate(${-k} 0 21)`}>K</text></g></svg>;
}
export function GunesKart({ uc }: { uc: UcEditor }) {
  const a = useApp(), P = a.prefs, h = uc.gunesHal, y = a.yer, i = YERLER.findIndex((q) => q.ad === y.ad && q.enlem === y.enlem && q.boylam === y.boylam), yaz = (o: Partial<Yer>) => a.yerYaz({ yer: { ...y, ad: 'Arsa', ...o } }), [el, setEl] = useState(i < 0);
  return <div class="uz-ic"><Anahtar ad="Güneş ve gölge" acik={P.gunes} on={(v) => uc.gunesAc(v)} />
    {h ? <label class="uz-k"><span>Saat<em>{saatAdi(h.saat)}</em></span><input type="range" min={h.dog} max={h.bat} step="5" aria-label="Saat" aria-valuetext={saatAdi(h.saat)} value={h.saat} onInput={(e) => uc.gunesAyar({ saat: +e.currentTarget.value })} /><small class="gn-n"><span>{saatAdi(h.boy.dog)}</span><b>{nerede(h.az)}, {Math.round(h.yuk)}° yüksekte</b><span>{saatAdi(h.boy.bat)}</span></small></label> : <p class="uz-bos">O gün güneş doğmuyor.</p>}
    <label class="uz-k"><span>Gün<em>{gunAdi(P.gun)}</em></span><input type="range" min="1" max="365" step="1" aria-label="Gün" aria-valuetext={gunAdi(P.gun)} value={P.gun} onInput={(e) => uc.gunesAyar({ gun: +e.currentTarget.value })} /></label>
    <div class="uz-s">{GUNLER.map(([ad, n]) => <Dugme key={ad} ad={gunAdi(n)} cls={P.gun === n ? 'acik' : ''} on={() => uc.gunesAyar({ gun: n })}>{ad}</Dugme>)}</div>
    <div class="gn-y"><Kadran uc={uc} /><div><Adim ad="Kuzey" v={uc.kuzey} adim={5} min={-360} max={720} birim="°" on={(v) => uc.kuzeyVer(v)} /><label class="gn-s"><span>Yer</span><select aria-label="Yer" value={el ? 'el' : String(i)} onChange={(e) => { const v = e.currentTarget.value; setEl(v === 'el'); if (v !== 'el') a.yerYaz({ yer: YERLER[+v] }); }}>{YERLER.map((q, k) => <option key={q.ad} value={String(k)}>{q.ad}</option>)}<option value="el">{i < 0 ? y.ad : 'Enlem ve boylam'}</option></select></label></div></div>
    {el && <><Adim ad="Enlem" v={y.enlem} adim={0.1} min={-89} max={89} birim="°" on={(v) => yaz({ enlem: v })} /><Adim ad="Boylam" v={y.boylam} adim={0.1} min={-180} max={180} birim="°" on={(v) => yaz({ boylam: v })} /><Adim ad={y.tahmini ? 'Saat dilimi (tahmini)' : 'Saat dilimi (UTC+)'} v={y.dilim} adim={0.5} min={-12} max={14} on={(v) => yaz({ dilim: v, tahmini: undefined })} /></>}
    {uc.gunesEksik && <Anahtar ad="Çatı ve kesilen yer de gölge versin" acik={P.gunesTam} on={(v) => uc.gunesAyar({ gunesTam: v })} />}</div>;
}

/** Ayna ve tekrar. Bakış çevrilirken açık kalır: önizleme öbür cephede de görülür. */
export function CokluKart({ uc }: { uc: UcEditor }) {
  useApp(); const c = uc.cok; if (!c || !uc.cokluMu) return null; const K = uc.cokKatlar(), E = uc.cokEksenler(), Y = uc.cokYonler(), { n, dusen } = uc.cokKac, T: [typeof c.t, string][] = [...(K.length ? [['kat', 'Katlara'] as [typeof c.t, string]] : []), ['yana', 'Tekrarla'], ...(E.length ? [['ayna', 'Aynala'] as [typeof c.t, string]] : [])], sig = c.t === 'yana' ? uc.cokSigan() : 0, hepsi = K.every((k) => c.kat.includes(k.id));
  return <div class="uz-kart cam cok" role="group" aria-label="Ayna ve tekrar"><div class="uz-ic"><div class="uz-s cok-t" role="tablist">{T.map(([k, ad]) => <button key={k} type="button" role="tab" aria-selected={c.t === k} class={'uz-d' + (c.t === k ? ' acik' : '')} onClick={() => { titre(); uc.cokAyar({ t: k }); }}>{ad}</button>)}</div>
    {c.t === 'kat' && <div class="uz-s sar">{K.length > 2 && <Dugme ad={hepsi ? 'Hiçbiri' : 'Bütün katlar'} cls={hepsi ? 'acik' : ''} on={() => uc.cokAyar({ kat: hepsi ? [] : K.map((k) => k.id) })}>Hepsi</Dugme>}{K.map((k) => { const v = c.kat.includes(k.id); return <button key={k.id} type="button" class={'uz-d' + (v ? ' acik' : '')} aria-pressed={v} title={`${k.dz > 0 ? '+' : ''}${k.dz} cm`} onClick={() => { titre(); uc.cokAyar({ kat: v ? c.kat.filter((x) => x !== k.id) : [...c.kat, k.id] }); }}>{k.ad}</button>; })}</div>}
    {c.t === 'yana' && <><div class="uz-s sar">{Y.map((y, i) => <Dugme key={y.ad} ad={`${y.ad} tekrarla`} cls={c.yon === i ? 'acik' : ''} on={() => uc.cokAyar({ yon: i, ara: 0 })}>{y.ad}</Dugme>)}</div><Adim ad="Kopya" v={c.adet} min={1} max={40} on={(v) => uc.cokAyar({ adet: Math.round(v) })} /><Adim ad="Aralık" v={uc.cokAra()} adim={5} min={1} max={5000} birim="cm" on={(v) => uc.cokAyar({ ara: v })} />{sig > 0 && <div class="uz-s"><Dugme ad={`Yüzeyin kenarına kadar ${sig} kopya`} cls={c.adet === sig ? 'acik' : ''} on={() => uc.cokAyar({ adet: sig })}>Kenara kadar doldur ({sig})</Dugme></div>}</>}
    {c.t === 'ayna' && <><div class="uz-s sar">{E.map((e) => <Dugme key={e.k} ad={`Aynala: ${e.ad}`} cls={c.eksen === e.k ? 'acik' : ''} on={() => uc.cokAyar({ eksen: e.k, kay: 0 })}>{e.ad}</Dugme>)}</div><Adim ad="Ekseni kaydır" v={c.kay} adim={5} min={-3000} max={3000} birim="cm" on={(v) => uc.cokAyar({ kay: v })} /></>}
    {dusen > 0 && <p class="uz-bos">{dusen} çizim bu yönde kopyalanamıyor.</p>}{dusen < 0 && <p class="uz-bos">Bu kadar çok kopya bir kerede çıkmaz; sayıyı azalt.</p>}
    <div class="cok-a"><button type="button" class="d" onClick={() => uc.cokVer(false)}>Vazgeç</button><button type="button" class="d ana" disabled={!n} onClick={() => { titre(); uc.cokUygula(); }}>{n ? `Kopyala (${n})` : 'Kopya yok'}</button></div></div></div>;
}
