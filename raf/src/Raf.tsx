import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { duz, grupla, type Dosya } from './ad';
import { Gecmis_ } from './Gecmis';
import { iste, olaylar, type Acilis, type Geri, type Sonuc } from './kabuk';
import type { MasaOge } from './oner';
import { dosyaMi, px, Satir, Ust, yeniGrup, type Bildiri } from './parca';
import { ProjeEkrani } from './Proje';
import { klasorBul, projeOku, type Proje } from './sablon';
import { gun8, yerAdi } from './oner';
import { zamanSoz } from './soz';
import { Toparla } from './Toparla';

export type Ekran = { ad: 'liste' } | { ad: 'proje'; yol: string } | { ad: 'toparla' } | { ad: 'gecmis' };
const EN = { liste: 400, proje: 640, toparla: 1040, gecmis: 640 } as const, ILK = 6;

export function Raf({ acilis, simdiVer = Date.now }: { acilis: Acilis; simdiVer?: () => number }) {
  const [yer, setYer] = useState({ en: acilis.en, boy: acilis.boy }), [raf, setRaf] = useState(acilis.raf), [masa, setMasa] = useState(acilis.masa), [ekran, setEkran] = useState<Ekran>({ ad: 'liste' }), [simdi, setSimdi] = useState(simdiVer), [bildiri, setBildiri] = useState<Bildiri | null>(null), [arsiv, setArsiv] = useState(acilis.arsiv), [gizli, setGizli] = useState(acilis.simgeGizli), [duzenli, setDuzenli] = useState(acilis.masaDuzeni);
  const w = useRef<HTMLDivElement>(null), projeler = useMemo(() => raf.projeler.map(projeOku).sort((a, b) => b.son - a.son || a.no.localeCompare(b.no)), [raf]), [araSay, setAraSay] = useState(0);
  const git = (e: Ekran) => { setBildiri(null); setEkran(e); if (e.ad !== 'liste') void iste('one'); };
  useEffect(() => olaylar((o) => { if (o.olay === 'ekran') setYer({ en: o.en, boy: o.boy }); else if (o.olay === 'raf') setRaf(o.raf); else if (o.olay === 'masa') setMasa(o.masa); else if (o.olay === 'arsiv') setArsiv(o.arsiv); else if (o.olay === 'simge') setGizli(o.gizli); else if (o.olay === 'masaDuzeni') setDuzenli(o.var); else if (o.olay === 'odak' || (o.olay === 'git' && o.yer === 'ara')) { setEkran({ ad: 'liste' }); setAraSay((n) => n + 1); } else if (o.olay === 'git') git({ ad: o.yer as 'toparla' | 'gecmis' }); }), []);
  useEffect(() => { const t = setInterval(() => setSimdi(simdiVer()), 6e4); return () => clearInterval(t); }, []);
  // Pencere sayfanın boyuna uyar
  useLayoutEffect(() => { const e = w.current!; let son = ''; const yolla = () => { const s = `${e.offsetWidth} ${e.offsetHeight}`; if (s !== son && e.offsetHeight > 0) { son = s; void iste('boy', { en: e.offsetWidth, boy: e.offsetHeight }); } }; const g = new ResizeObserver(yolla); g.observe(e); yolla(); return () => g.disconnect(); }, []);
  // Panelin dışına düşen dosya sayfayı açmasın
  useEffect(() => { const dur = (e: DragEvent) => { e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = 'none'; }; addEventListener('dragover', dur); addEventListener('drop', dur); return () => { removeEventListener('dragover', dur); removeEventListener('drop', dur); }; }, []);
  useEffect(() => { if (!bildiri || bildiri.kotu?.length) return; const t = setTimeout(() => setBildiri(null), bildiri.geri ? 15000 : 6000); return () => clearTimeout(t); }, [bildiri]);

  const dosyaAc = (yol: string) => iste('ac', { yol }).catch((e: Error) => setBildiri({ soz: e.message }));
  const birak = async (dosyalar: File[], klasor: string, tarih: string | undefined, nereye: string) => {
    if (!dosyalar.length) return; const grup = yeniGrup(); setBildiri({ soz: dosyalar.length === 1 ? `${dosyalar[0]!.name} konuyor…` : `${dosyalar.length} dosya konuyor…` });
    try { setBildiri(ozetle(await iste<Sonuc[]>('birak', { klasor, grup, ...(tarih ? { tarih } : {}) }, dosyalar), grup, nereye)); } catch (e) { setBildiri({ soz: (e as Error).message }); }
  };
  const geriAl = async (grup: string, id?: string) => { try { const l = await iste<Geri[]>('geriAl', id ? { grup, id } : { grup }), kotu = l.filter((x) => !x.oldu || x.mesaj).map((x) => `${x.ad}: ${x.mesaj}`), n = l.filter((x) => x.oldu).length; setBildiri({ soz: n ? `${n} dosya geri alındı` : 'Geri alınamadı', kotu }); } catch (e) { setBildiri({ soz: (e as Error).message }); } };

  const p = ekran.ad === 'proje' ? projeler.find((x) => x.yol === ekran.yol) : undefined, en = Math.min(EN[ekran.ad === 'proje' && !p ? 'liste' : ekran.ad], yer.en), boy = ekran.ad === 'liste' || (ekran.ad === 'proje' && !p) ? null : Math.min(yer.boy, 900);
  return <div ref={w} class={`w ${ekran.ad}`} style={{ width: px(en), ...(boy ? { height: px(boy) } : { maxHeight: px(yer.boy) }) }}>
    {p ? <ProjeEkrani key={p.yol} p={p} simdi={simdi} geri={() => git({ ad: 'liste' })} ac={dosyaAc} birak={birak} /> : ekran.ad === 'toparla' ? <Toparla projeler={projeler} masa={masa} simdi={simdi} arsiv={arsiv} geri={() => git({ ad: 'liste' })} gecmis={() => git({ ad: 'gecmis' })} geriAl={geriAl} ac={dosyaAc} /> : ekran.ad === 'gecmis' ? <Gecmis_ simdi={simdi} projeler={projeler} geri={() => git({ ad: 'liste' })} geriAl={geriAl} /> : <Liste projeler={projeler} masa={masa} raf={raf} simdi={simdi} gizli={gizli || duzenli} duzenli={duzenli} kisayol={acilis.kisayol} araSay={araSay} git={git} ac={dosyaAc} birak={birak} />}
    {bildiri && <div class="bildirim" role="status"><span>{bildiri.soz}{bildiri.kotu?.map((k) => <small key={k}>{k}</small>)}</span>{bildiri.geri && <button type="button" onClick={() => void geriAl(bildiri.geri!)}>Geri al</button>}<button type="button" class="kapat" aria-label="Kapat" onClick={() => setBildiri(null)}><svg aria-hidden="true" viewBox="0 0 12 12" width="12" height="12"><path d="M2.5 2.5l7 7M9.5 2.5l-7 7" /></svg></button></div>}
  </div>;
}

/** Taşımanın sonucu tek cümle; olmayanlar ve adı değişenler alt satırda */
export function ozetle(l: Sonuc[], grup: string, nereye = ''): Bildiri {
  const kondu = l.filter((x) => x.durum === 'tasindi' || x.durum === 'kopyalandi'), ayni = l.filter((x) => x.durum === 'ayni'), kotu = l.flatMap((x) => (x.mesaj ? [`${x.ad}: ${x.mesaj}`] : x.yeniAd ? [`${x.ad}: aynı ad vardı, “${x.yeniAd}” olarak kondu.`] : []));
  const s = [kondu.length && `${kondu.length === 1 ? kondu[0]!.yeniAd ?? kondu[0]!.ad : `${kondu.length} dosya`} ${kondu.every((x) => x.durum === 'kopyalandi') ? 'kopyalandı' : 'yerine kondu'}${nereye ? `: ${nereye}` : ''}`, ayni.length && `${ayni.length} dosya zaten vardı`].filter(Boolean).join(', ') || (l.length === 1 ? 'Dosya taşınmadı' : 'Hiçbir dosya taşınmadı');
  return { soz: s, kotu, ...(kondu.length || ayni.some((x) => x.mesaj?.startsWith('Birebir')) ? { geri: grup } : {}) };
}

function Liste({ projeler, masa, raf, simdi, gizli, duzenli, kisayol, araSay, git, ac, birak }: { projeler: Proje[]; masa: MasaOge[]; raf: Acilis['raf']; simdi: number; gizli: boolean; duzenli: boolean; kisayol: string; araSay: number; git: (e: Ekran) => void; ac: (yol: string) => void; birak: (d: File[], klasor: string, tarih: string | undefined, nereye: string) => void }) {
  const [metin, setMetin] = useState(''), [bulunan, setBulunan] = useState<Dosya[] | null>(null), [hepsi, setHepsi] = useState(false), [masaAcik, setMasaAcik] = useState(() => localStorage.getItem('masa') === '1'), [progHepsi, setProgHepsi] = useState(false), [ustunde, setUstunde] = useState(''), kutu = useRef<HTMLInputElement>(null), bekle = useRef(0);
  useEffect(() => { if (araSay) { kutu.current?.focus(); kutu.current?.select(); } }, [araSay]);
  const q = metin.trim(), k = duz(q);
  useEffect(() => { if (k.length < 2) { setBulunan(null); return; } let gecerli = true; const t = setTimeout(() => void iste<Dosya[]>('ara', { metin: q }).then((l) => { if (gecerli) setBulunan(l); }), 140); return () => { gecerli = false; clearTimeout(t); }; }, [q, raf]);
  const uyan = k ? projeler.filter((p) => duz(p.no + p.kod + p.ad).includes(k)) : [], sonuc = useMemo(() => { const g = new Map<string, Dosya[]>(); for (const d of bulunan ?? []) { const y = d.yol.slice(0, d.yol.lastIndexOf('\\')); g.set(y, [...(g.get(y) ?? []), d]); } return [...g.values()].flatMap((l) => grupla(l).gruplar).sort((x, y) => y.son.zaman - x.son.zaman).slice(0, 30); }, [bulunan]);
  const ilk = projeler.slice(0, ILK), kalan = projeler.slice(ILK), dosyalar = masa.filter((o) => o.tur !== 'kisayol').sort((a, b) => b.zaman - a.zaman), programlar = duzenli ? [] : masa.filter((o) => o.tur === 'kisayol').sort((a, b) => a.ad.localeCompare(b.ad, 'tr')), sayi = dosyalar.filter((o) => o.tur === 'dosya').length, PROG = 14;
  const hedef = (p: Proje) => { const a = klasorBul(p, 'alinan'), t = gun8(simdi); return a ? { klasor: a.yol, tarih: t, soz: `${a.ad}, ${t}` } : null; }, birakEkle = (p: Proje) => { const h = hedef(p); return { onDragOver: (e: DragEvent) => { if (!dosyaMi(e)) return; e.preventDefault(); e.stopPropagation(); e.dataTransfer!.dropEffect = h ? 'copy' : 'none'; if (ustunde !== p.yol) { setUstunde(p.yol); clearTimeout(bekle.current); bekle.current = window.setTimeout(() => git({ ad: 'proje', yol: p.yol }), 900); } }, onDragLeave: () => { clearTimeout(bekle.current); setUstunde(''); }, onDrop: (e: DragEvent) => { e.preventDefault(); e.stopPropagation(); clearTimeout(bekle.current); setUstunde(''); if (h) birak([...(e.dataTransfer?.files ?? [])], h.klasor, h.tarih, `${p.ad}, ${h.soz}`); } }; };
  const satir = (p: Proje, buyuk: boolean) => <li key={p.yol} {...birakEkle(p)}><button type="button" class={`pj${buyuk ? '' : ' ufak'}${p.yeni ? ' var' : ''}${ustunde === p.yol ? ' hedef' : ''}`} title={p.ad} onClick={() => git({ ad: 'proje', yol: p.yol })}><i>{p.no}</i><b>{p.ad}</b>{p.yeni > 0 && <span>{p.yeni} yeni</span>}</button>{ustunde === p.yol && <p class="iner">{hedef(p) ? `${hedef(p)!.soz} klasörüne koyar. Beklersen klasörleri açılır.` : 'Bu projede Alınan Dosyalar klasörü yok.'}</p>}</li>;
  return <>
    <Ust />
    <form class="ara" onSubmit={(e) => { e.preventDefault(); if (uyan[0]) git({ ad: 'proje', yol: uyan[0].yol }); else if (sonuc[0]) ac(sonuc[0].son.yol); }}><label for="ara" class="gizli">Dosya ya da proje ara</label><input id="ara" ref={kutu} autocomplete="off" spellcheck={false} value={metin} placeholder="Dosya ya da proje ara" title={kisayol && `Kısayol: ${kisayol}`} onInput={(e) => setMetin((e.currentTarget as HTMLInputElement).value)} onKeyDown={(e) => { if (e.key === 'Escape') { if (metin) setMetin(''); else (e.currentTarget as HTMLInputElement).blur(); } }} />{metin && <button type="button" aria-label="Aramayı temizle" onClick={() => { setMetin(''); kutu.current?.focus(); }}><svg aria-hidden="true" viewBox="0 0 12 12" width="13" height="13"><path d="M2.5 2.5l7 7M9.5 2.5l-7 7" /></svg></button>}</form>
    <div class="kay">
      {k.length > 1 ? <div role="region" aria-label="Arama sonucu">
        {uyan.length > 0 && <ul class="projeler">{uyan.slice(0, 5).map((p) => satir(p, false))}</ul>}
        {sonuc.map(({ son: d, surum, eskiler }) => { const n = eskiler.length + 1, p = projeler.find((x) => d.yol.startsWith(x.yol + '\\')); return <Satir key={d.yol} baslik={d.yol} ac={() => ac(d.yol)}><b>{d.ad}</b><span>{p ? `${p.ad}, ${yerAdi(p, d.yol.slice(0, d.yol.lastIndexOf('\\')))}` : ''}</span><span>{[surum, zamanSoz(d.zaman, simdi), n > 1 && `${n} sürüm`].filter(Boolean).join(', ')}</span></Satir>; })}
        {bulunan && !sonuc.length && !uyan.length && <p class="not bos">“{q}” sunucuda bulunamadı.</p>}
      </div> : <>
        {projeler.length === 0 ? <div class="orta"><h2>{raf.durum === 'yok' ? 'Sunucuya ulaşılamıyor' : raf.durum === 'taraniyor' ? 'Projeler okunuyor' : 'Proje bulunamadı'}</h2><p>{raf.durum === 'yok' ? `${raf.kok} şu an açılmıyor. Bağlantı gelince projeler kendiliğinden görünür; klasör başka yerdeyse menüden seçebilirsin.` : raf.durum === 'taraniyor' ? 'İlk açılışta biraz sürebilir.' : `${raf.kok} içinde “101_ABC_Proje Adı” biçiminde klasör yok. Doğru klasörü menüden seçebilirsin.`}</p></div> : <nav aria-label="Sunucudaki projeler"><ul class="projeler">{ilk.map((p) => satir(p, true))}{hepsi && kalan.map((p) => satir(p, false))}</ul>{kalan.length > 0 && <button type="button" class="daha" onClick={() => setHepsi(!hepsi)}>{hepsi ? 'Daha az göster' : `${kalan.length} proje daha`}</button>}</nav>}
        <section class="masa" aria-label="Masaüstü"><div class="masaust"><button type="button" aria-expanded={masaAcik} disabled={!dosyalar.length} onClick={() => { localStorage.setItem('masa', masaAcik ? '0' : '1'); setMasaAcik(!masaAcik); }}><h2>{sayi ? `Masada ${sayi} dosya` : 'Masa temiz'}</h2></button>{dosyalar.length > 0 && <button type="button" class="mavi" onClick={() => git({ ad: 'toparla' })}>Toparla</button>}</div>
          {masaAcik && dosyalar.length > 0 && <ul class="masadaki">{dosyalar.map((o) => <li key={o.yol}><button type="button" title={o.ad} onClick={() => ac(o.yol)}><b>{o.ad}</b><span>{o.tur === 'klasor' ? 'Klasör' : zamanSoz(o.zaman, simdi)}</span></button></li>)}</ul>}
          {programlar.length > 0 && <div class="programlar" role="group" aria-label="Programlar">{(progHepsi ? programlar : programlar.slice(0, PROG)).map((o) => <button type="button" key={o.yol} onClick={() => ac(o.yol)}>{o.ad.replace(/( - (Kısayol|Shortcut))?\.[^.]+$/, '')}</button>)}{programlar.length > PROG && <button type="button" class="mavi" onClick={() => setProgHepsi(!progHepsi)}>{progHepsi ? 'Daha az' : `${programlar.length - PROG} daha`}</button>}</div>}{!gizli && <button type="button" class="mavi gizle" title="Menüden istediğin an geri getirebilirsin" onClick={() => void iste('ikon', { goster: false })}>Windows simgelerini gizle</button>}</section>
      </>}
    </div>
  </>;
}
