/** Masa düzeni penceresi: duvar kâğıdının üstünde, zeminsiz. Boş yerler tıklamayı Windows masaüstüne geçirir. */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { iste, olaylar, type Listeleme, type MasaAcilis, type Madde, type Sonuc } from '../kabuk';
import { ozetle } from '../Raf';
import { px, yeniGrup } from '../parca';
import { projeOku } from '../sablon';
import { zamanSoz } from '../soz';
import { anahtar, ayir, BAS, dagit, duzenOku, DOLGU, gorulenler, gorunenAd, grupBoy, KARE, otur, projeyeGore, sutunSay, SUTUN, tureGore, yeniId, yeniMi, yerlestir, zamanaGore, type Duzen, type Grup, type Oge, type Yer } from './duzen';
import { ikonAdres, isikOku, olc, type Isik } from './ikon';
import './masa.css';

type Surukleme = { tur: 'tasi' | 'boy'; id: string; x: number; y: number; ilk: Yer; oldu: boolean };
export function Masa({ acilis, simdiVer = Date.now }: { acilis: MasaAcilis; simdiVer?: () => number }) {
  const [alan, setAlan] = useState({ en: acilis.en, boy: acilis.boy, ekran: acilis.ekran, engeller: acilis.engeller }), [ogeler, setOgeler] = useState<Oge[]>(acilis.ogeler), [ham, setHam] = useState(acilis.raf.projeler), [duvar, setDuvar] = useState(acilis.duvar), [isik, setIsik] = useState<Isik | null>(null), [simdi, setSimdi] = useState(simdiVer);
  const [d, setD] = useState<Duzen>(() => duzenOku(acilis.duzen, acilis.ogeler)), [hepsiGizli, setHepsiGizli] = useState(false), [gizliler, setGizliler] = useState(false), [bakilan, setBakilan] = useState(''), [sabit, setSabit] = useState(''), [secili, setSecili] = useState<Set<string>>(new Set()), [adlanan, setAdlanan] = useState(''), [hedef, setHedef] = useState<{ id: string; sira: number } | null>(null), [gecici, setGecici] = useState<{ id: string; yer: Yer } | null>(null), [mesaj, setMesaj] = useState<{ id: string; soz: string; geri?: string } | null>(null), [sunucu, setSunucu] = useState<Record<string, Oge[] | null>>({});
  const kok = useRef<HTMLDivElement>(null), bek = useRef(0), sur = useRef<Surukleme | null>(null), son = useRef(''), dolu = useRef(''), suruklenen = useRef<{ yol: string; a: string; x: number; y: number; cok: boolean } | null>(null);
  const projeler = useMemo(() => ham.map(projeOku), [ham]), degis = useCallback((f: (d: Duzen) => Duzen) => setD((x) => f(x)), []);
  const gorunen = useMemo(() => (gizliler ? { ...d, gizli: [] } : d), [d, gizliler]), icerik = useMemo(() => { const m = dagit(gorunen, ogeler, projeler, simdi); for (const g of d.gruplar) if (g.kural?.t === 'klasor') m.set(g.id, sunucu[g.kural.v] ?? []); return m; }, [gorunen, ogeler, projeler, simdi, sunucu]);
  const gruplar = d.gruplar.filter((g) => gizliler || !g.gizli), kayitli = d.yerler[alan.ekran] ?? {}, acikMi = (g: Grup) => (!g.kapali && !d.basliklar) || bakilan === g.id || sabit === g.id;
  const yeniYer = (e: DOMRect | { x: number; y: number }) => ({ x: Math.max(0, Math.min(alan.en - SUTUN, Math.round(e.x))), y: Math.max(0, Math.min(alan.boy - 120, Math.round(e.y))), en: SUTUN, boy: 0 });

  /* yeri olmayan gruplar kendiliğinden dizilir ve yeri saklanır */
  useLayoutEffect(() => { const yok = gruplar.filter((g) => !kayitli[g.id]); if (!yok.length) return; const boylar = Object.fromEntries(yok.map((g) => [g.id, grupBoy(g, icerik.get(g.id)?.length ?? 0, { en: SUTUN, boy: 0 })])), dolular = gruplar.flatMap((g) => { const y = kayitli[g.id]; return y ? [{ ...y, boy: grupBoy(g, icerik.get(g.id)?.length ?? 0, y) }] : []; }), y = yerlestir(yok, boylar, alan, alan.engeller, dolular); degis((x) => ({ ...x, yerler: { ...x.yerler, [alan.ekran]: { ...x.yerler[alan.ekran], ...y } } })); }, [d, alan]);
  useEffect(() => { const g = gorulenler(d, ogeler, simdiVer()); if (g) degis((x) => ({ ...x, gorulen: { ...g, ...x.gorulen } })); }, [ogeler]);
  // Kuralı olmayan (elle açılmış) grup boşalınca kendiliğinden kalkar
  useEffect(() => { const bos = d.gruplar.filter((g) => !g.kural && g.id !== adlanan && !Object.values(d.oge).includes(g.id)); if (bos.length) degis((x) => ({ ...x, gruplar: x.gruplar.filter((g) => !bos.some((b) => b.id === g.id)) })); }, [d, adlanan]);
  useEffect(() => { const s = JSON.stringify(d); if (s === son.current) return; const t = setTimeout(() => { son.current = s; void iste('masaYaz', { duzen: s, durum: { basliklar: d.basliklar, sakin: d.sakin, cam: d.cam, gizli: d.gizli.length + d.gruplar.filter((g) => g.gizli).length, onceki: !!d.onceki } }); }, 300); return () => clearTimeout(t); }, [d]);
  useEffect(() => { if (duvar) void isikOku(duvar).then(setIsik); }, [duvar]);
  useEffect(() => { const t = setInterval(() => setSimdi(simdiVer()), 6e4); return () => clearInterval(t); }, []);
  useEffect(() => { if (!mesaj) return; const t = setTimeout(() => setMesaj(null), mesaj.geri ? 15000 : 7000); return () => clearTimeout(t); }, [mesaj]);
  // Sunucu klasörü gösteren gruplar
  const klasorler = d.gruplar.flatMap((g) => (g.kural?.t === 'klasor' ? [g.kural.v] : [])).join('|');
  useEffect(() => { for (const yol of klasorler.split('|').filter(Boolean)) void iste<Listeleme>('listele', { yol }).then((l) => setSunucu((s) => ({ ...s, [yol]: [...l.klasorler.map((k): Oge => ({ ad: k.ad, yol: k.yol, tur: 'klasor', boy: 0, zaman: 0 })), ...l.dosyalar.map((x): Oge => ({ ad: x.ad, yol: x.yol, tur: 'dosya', boy: x.boy, zaman: x.zaman }))].slice(0, 200) })), () => setSunucu((s) => ({ ...s, [yol]: null }))); }, [klasorler, ham, Math.floor(simdi / 3e5)]);

  const boyu = (g: Grup, y: Yer) => (acikMi(g) ? grupBoy(g, icerik.get(g.id)?.length ?? 0, y) : BAS), yerler = gruplar.flatMap((g) => { const y = gecici?.id === g.id ? gecici.yer : kayitli[g.id]; return y ? [{ g, yer: y, boy: boyu(g, y) }] : []; });
  const kalici = ayir(yerler.map(({ g, yer }) => ({ id: g.id, yer, boy: g.kapali || d.basliklar ? BAS : grupBoy(g, icerik.get(g.id)?.length ?? 0, yer) })), alan.boy), cizim = yerler.map((x) => ({ ...x, y: gecici?.id === x.g.id ? x.yer.y : kalici[x.g.id]! }));
  const altinda = (x: number, y: number) => cizim.findLast((c) => x >= c.yer.x && x <= c.yer.x + c.yer.en && y >= c.y && y <= c.y + c.boy);
  // Yalnız grupların durduğu yer pencereye aittir
  useEffect(() => { const o = devicePixelRatio, l = hepsiGizli ? [] : cizim.map((c) => [c.yer.x, c.y, c.yer.en, Math.min(c.boy, alan.boy - c.y)].map((v) => Math.round(v * o))), s = JSON.stringify(l); if (s !== dolu.current) { dolu.current = s; void iste('dolu', { yerler: l }); } });

  const yaz = (id: string, f: (g: Grup) => Partial<Grup>) => degis((x) => ({ ...x, gruplar: x.gruplar.map((g) => (g.id === id ? { ...g, ...f(g) } : g)) }));
  const grubaKoy = (l: string[], id: string, sira = -1) => degis((x) => { const g = x.gruplar.find((k) => k.id === id); if (!g) return x; const oge = { ...x.oge }; for (const a of l) oge[a] = id; if (g.gorunum !== 'simge' || sira < 0) return { ...x, oge }; const eski = (icerik.get(id) ?? []).map(anahtar), once = eski.slice(0, sira).filter((a) => !l.includes(a)), sonra = eski.slice(sira).filter((a) => !l.includes(a)); return { ...x, oge, gruplar: x.gruplar.map((k) => (k.id === id ? { ...k, sirala: 'elle', sira: [...once, ...l, ...sonra] } : k)) }; });
  const grupAc = (l: string[], yer: { x: number; y: number } | null, ek: Partial<Grup> = {}) => { const g: Grup = { id: yeniId(), ad: 'Yeni grup', kural: null, gorunum: 'liste', sirala: 'ad', ...ek }; degis((x) => ({ ...x, gruplar: [...x.gruplar, g], oge: { ...x.oge, ...Object.fromEntries(l.map((a) => [a, g.id])) }, yerler: yer ? { ...x.yerler, [alan.ekran]: { ...x.yerler[alan.ekran], [g.id]: yeniYer(yer) } } : x.yerler })); return g; };
  const yeniden = (f: (l: Oge[]) => Grup[]) => degis((x) => ({ ...x, onceki: { gruplar: x.gruplar, yerler: x.yerler, oge: x.oge }, gruplar: [...f(ogeler.filter((o) => !x.gizli.includes(anahtar(o)))), ...x.gruplar.filter((g) => g.kural?.t === 'klasor')], oge: {}, yerler: {}, basliklar: false }));
  const komut = (ne: string) => {
    if (ne === 'tur') yeniden(tureGore); else if (ne === 'proje') yeniden((l) => projeyeGore(l, projeler)); else if (ne === 'zaman') yeniden(zamanaGore);
    else if (ne === 'onceki') degis((x) => (x.onceki ? { ...x, ...x.onceki, onceki: { gruplar: x.gruplar, yerler: x.yerler, oge: x.oge } } : x)); else if (ne === 'basliklar') { setSabit(''); setBakilan(''); degis((x) => ({ ...x, basliklar: !x.basliklar })); }
    else if (ne === 'sakin' || ne === 'cam') degis((x) => ({ ...x, [ne]: !x[ne] })); else if (ne === 'gizliler') setGizliler((x) => !x); else if (ne === 'diz') degis((x) => ({ ...x, yerler: { ...x.yerler, [alan.ekran]: {} } })); else if (ne === 'hepsi') setHepsiGizli((x) => !x);
    else if (ne === 'sunucu') void iste<string | null>('klasorSec').then((yol) => { if (yol) grupAc([], null, { ad: yol.slice(yol.lastIndexOf('\\') + 1).replace(/_/g, ' ') || yol, kural: { t: 'klasor', v: yol }, sirala: 'zaman' }); });
  };
  const komutRef = useRef(komut); komutRef.current = komut;
  const ac = (o: Oge) => { degis((x) => (yeniMi(x, o, simdi) ? { ...x, gorulen: { ...x.gorulen, [anahtar(o)]: 1 } } : x)); void iste('ac', { yol: o.yol }).catch((e: Error) => setMesaj({ id: '', soz: e.message })); };
  const hangiler = (l: Oge[], o: Oge) => { const a = secili.has(o.yol) ? l.filter((x) => secili.has(x.yol)) : [o]; if (!secili.has(o.yol)) setSecili(new Set([o.yol])); return a; };

  /* ---- masaüstünden, sunucudan ya da başka programdan sürükleme (Windows'un kendi sürüklemesi) ---- */
  const sirasi = (id: string, x: number, y: number) => { const c = cizim.find((k) => k.g.id === id); if (!c || c.g.gorunum !== 'simge') return -1; const ic = kok.current?.querySelector(`[data-g="${id}"] .ic`), s = sutunSay(c.yer.en), sut = Math.max(0, Math.min(s, Math.round((x - c.yer.x - DOLGU) / KARE.en))), sat = Math.max(0, Math.floor((y - c.y - BAS + (ic?.scrollTop ?? 0)) / KARE.boy)); return Math.min(icerik.get(id)?.length ?? 0, sat * s + sut); };
  const ustu = (x: number, y: number) => { const c = altinda(x, y); setHedef(c ? { id: c.g.id, sira: sirasi(c.g.id, x, y) } : null); if (c && !acikMi(c.g) && bakilan !== c.g.id) setBakilan(c.g.id); };
  const birakti = (x: number, y: number, kendi: boolean, yollar: string[]) => {
    setHedef(null); const c = altinda(x, y), ad = (p: string) => p.slice(p.lastIndexOf('\\') + 1), l = kendi ? ogeler.filter((o) => yollar.includes(o.yol)).map(anahtar) : yollar.map((p) => anahtar({ ad: ad(p), yol: p, tur: 'dosya', boy: 0, zaman: 0 }));
    if (c?.g.kural?.t === 'klasor') { if (kendi && l.length) void sunucuya(c.g.id, c.g.kural.v, yollar.filter((p) => ogeler.some((o) => o.yol === p && o.tur !== 'ozel'))); return; } if (!l.length) return;
    if (c) grubaKoy(l, c.g.id, sirasi(c.g.id, x, y)); else if (kendi) { const g = grupAc(l, { x: x - SUTUN / 3, y: y - 20 }); setAdlanan(g.id); }
  };
  const sunucuya = async (id: string, klasor: string, yollar: string[]) => { const grup = yeniGrup(); setMesaj({ id, soz: yollar.length === 1 ? 'Taşınıyor…' : `${yollar.length} dosya taşınıyor…` }); try { const o = ozetle(await iste<Sonuc[]>('tasi', { isler: yollar.map((yol) => ({ yol, klasor })), grup }), grup); setMesaj({ id, soz: [o.soz, ...(o.kotu ?? [])].join('. '), ...(o.geri ? { geri: o.geri } : {}) }); setHam((h) => [...h]); } catch (e) { setMesaj({ id, soz: (e as Error).message }); } };
  const el = useRef({ ustu, birakti }); el.current = { ustu, birakti };
  useEffect(() => olaylar((o) => {
    if (o.olay === 'masa') { setOgeler(o.masa); setSimdi(simdiVer()); } else if (o.olay === 'masaEkran') setAlan({ en: o.en, boy: o.boy, ekran: o.ekran, engeller: o.engeller }); else if (o.olay === 'duvar') setDuvar(o.duvar); else if (o.olay === 'raf') setHam(o.raf.projeler); else if (o.olay === 'komut') komutRef.current(o.ne);
    else if (o.olay === 'ust') el.current.ustu(o.x, o.y); else if (o.olay === 'ustBitti') { setHedef(null); setBakilan(''); } else if (o.olay === 'birakti') el.current.birakti(o.x, o.y, o.kendi, o.yollar);
  }), []);

  /* ---- grubu taşıma ve boyutlama ---- */
  const tut = (e: PointerEvent, g: Grup, tur: 'tasi' | 'boy') => { if (e.button !== 0 || (e.target as Element).closest('input, .menu')) return; const c = cizim.find((x) => x.g.id === g.id)!; sur.current = { tur, id: g.id, x: e.clientX, y: e.clientY, ilk: { ...c.yer, y: c.y, boy: tur === 'boy' ? c.boy - BAS - 14 : c.yer.boy }, oldu: false }; (e.currentTarget as Element).setPointerCapture(e.pointerId); };
  const cek = (e: PointerEvent) => { const s = sur.current; if (!s) return; const dx = e.clientX - s.x, dy = e.clientY - s.y; if (!s.oldu && Math.hypot(dx, dy) < 5) return; s.oldu = true; clearTimeout(bek.current); const digerleri = cizim.filter((c) => c.g.id !== s.id).map((c) => ({ ...c.yer, y: c.y })), g = d.gruplar.find((x) => x.id === s.id)!, adim = g.gorunum === 'simge' ? KARE : { en: 4, boy: 32 };
    setGecici({ id: s.id, yer: s.tur === 'tasi' ? { ...s.ilk, ...otur(s.ilk.x + dx, s.ilk.y + dy, s.ilk.en, digerleri, alan) } : { ...s.ilk, en: Math.max(2 * KARE.en + 2 * DOLGU, Math.min(alan.en - s.ilk.x, 2 * DOLGU + Math.round((s.ilk.en - 2 * DOLGU + dx) / adim.en) * adim.en)), boy: Math.abs(dy) < 10 ? d.yerler[alan.ekran]?.[s.id]?.boy ?? 0 : Math.max(adim.boy, Math.round((s.ilk.boy + dy) / adim.boy) * adim.boy) } }); };
  const birakGrup = (g: Grup) => { const s = sur.current; sur.current = null; if (!s) return; if (!s.oldu) { if (s.tur === 'tasi') { if (d.basliklar) setSabit(sabit === g.id ? '' : g.id); else { setBakilan(''); yaz(g.id, (x) => ({ kapali: !x.kapali })); } } return; } const y = gecici?.yer; setGecici(null); if (y) degis((x) => ({ ...x, yerler: { ...x.yerler, [alan.ekran]: { ...x.yerler[alan.ekran], [g.id]: s.tur === 'boy' && y.boy >= Math.ceil((icerik.get(g.id)?.length ?? 0) / (g.gorunum === 'simge' ? sutunSay(y.en) : 1)) * (g.gorunum === 'simge' ? KARE.boy : 32) ? { ...y, boy: 0 } : y } }, gruplar: [...x.gruplar.filter((k) => k.id !== g.id), ...x.gruplar.filter((k) => k.id === g.id)] })); };
  const baktir = (g: Grup, var_: boolean) => { clearTimeout(bek.current); if (var_ ? acikMi(g) : bakilan !== g.id) return; bek.current = window.setTimeout(() => setBakilan(var_ ? g.id : ''), var_ ? 160 : 320); };

  const grupMenu = async (g: Grup) => {
    const m = (id: string, ad: string, isaret = false): Madde => ({ id, ad, isaret }), cizgi: Madde = { id: '', ad: '-' }, sn = d.gizli.length + d.gruplar.filter((x) => x.gizli).length;
    const s = await iste<string | null>('secim', { maddeler: [
      { id: '', ad: 'Görünüm', alt: [m('g:simge', 'Simge', g.gorunum === 'simge'), m('g:liste', 'Liste', g.gorunum === 'liste'), m('g:yazi', 'Yalnız yazı', g.gorunum === 'yazi')] }, { id: '', ad: 'Sırala', alt: [m('s:ad', 'Ada göre', g.sirala === 'ad'), m('s:zaman', 'En yeni üstte', g.sirala === 'zaman'), ...(g.kural?.t === 'klasor' ? [] : [m('s:elle', 'Elle', g.sirala === 'elle')])] }, cizgi,
      m('ad', 'Adını değiştir'), ...(d.basliklar ? [] : [m('topla', g.kapali ? 'Aç' : 'Başlığına topla')]), m('gizle', g.gizli ? 'Yeniden göster' : 'Bu grubu gizle'), m('sil', g.kural?.t === 'klasor' ? 'Masadan kaldır' : 'Grubu dağıt'), cizgi,
      m('yeni', 'Yeni grup'), m('m:sunucu', 'Sunucudan klasör göster…'), { id: '', ad: 'Yeniden grupla', alt: [m('m:tur', 'Türe göre'), m('m:proje', 'Projeye göre'), m('m:zaman', 'Zamana göre'), ...(d.onceki ? [cizgi, m('m:onceki', 'Önceki düzene dön')] : [])] }, m('m:diz', 'Grupları hizala'), cizgi,
      m('m:basliklar', 'Yalnız başlıklar', d.basliklar), m('m:sakin', 'Sakin simgeler', d.sakin), m('m:cam', 'Cam zemin', d.cam), ...(sn ? [m('m:gizliler', `Gizlenenleri göster (${sn})`, gizliler)] : []), m('m:hepsi', 'Hepsini gizle    boş yere çift tık'),
    ] });
    if (!s) return; const [a, b] = s.split(':') as [string, string]; if (a === 'g') yaz(g.id, () => ({ gorunum: b as Grup['gorunum'] })); else if (a === 's') yaz(g.id, () => ({ sirala: b as Grup['sirala'], ...(b === 'elle' ? { sira: (icerik.get(g.id) ?? []).map(anahtar) } : {}) })); else if (a === 'm') komut(b); else if (a === 'ad') setAdlanan(g.id); else if (a === 'topla') yaz(g.id, (x) => ({ kapali: !x.kapali })); else if (a === 'gizle') yaz(g.id, (x) => ({ gizli: !x.gizli }));
    else if (a === 'sil') degis((x) => ({ ...x, gruplar: x.gruplar.length > 1 ? x.gruplar.filter((k) => k.id !== g.id) : x.gruplar, oge: Object.fromEntries(Object.entries(x.oge).filter(([, v]) => v !== g.id)) })); else if (a === 'yeni') { const c = cizim.find((k) => k.g.id === g.id)!, n = grupAc([], { x: c.yer.x + 24, y: c.y + 24 }); setAdlanan(n.id); }
  };
  const ogeMenu = async (g: Grup, l: Oge[], o: Oge) => {
    const s = hangiler(l, o), sunucuda = g.kural?.t === 'klasor', gz = s.every((x) => d.gizli.includes(anahtar(x))), y = await iste<string | null>('sagTik', { yollar: s.map((x) => x.yol), maddeler: sunucuda ? [] : [{ id: '', ad: 'Gruba koy', alt: [...d.gruplar.filter((k) => k.kural?.t !== 'klasor').map((k): Madde => ({ id: `g:${k.id}`, ad: k.ad, isaret: k.id === g.id })), { id: '', ad: '-' }, { id: 'yeni', ad: 'Yeni grup' }] }, { id: 'gizle', ad: gz ? 'Yeniden göster' : 'Masadan gizle' }] satisfies Madde[] });
    if (!y) return; const a = s.map(anahtar); if (y.startsWith('g:')) grubaKoy(a, y.slice(2)); else if (y === 'yeni') { const c = cizim.find((k) => k.g.id === g.id)!, n = grupAc(a, { x: c.yer.x + 40, y: c.y + 40 }); setAdlanan(n.id); } else if (y === 'gizle') degis((x) => ({ ...x, gizli: gz ? x.gizli.filter((k) => !a.includes(k)) : [...new Set([...x.gizli, ...a])] })); else if (y === 'ad') setAdlanan(o.yol);
  };
  const adVer = async (o: Oge, yeni: string) => { setAdlanan(''); const t = yeni.trim(); if (!t || t === gorunenAd(o)) return; const uz = o.tur === 'kisayol' ? /\.[^.]+$/.exec(o.ad)![0] : ''; try { await iste('adDegistir', { yol: o.yol, ad: t + uz }); const e = anahtar(o), y = anahtar({ ...o, ad: t + uz }); degis((x) => { const tas = <T,>(m: Record<string, T>) => (m[e] === undefined ? m : { ...m, [y]: m[e]! }); return { ...x, oge: tas(x.oge), gorulen: tas(x.gorulen), gizli: x.gizli.map((k) => (k === e ? y : k)), gruplar: x.gruplar.map((g) => (g.sira?.includes(e) ? { ...g, sira: g.sira.map((k) => (k === e ? y : k)) } : g)) }; }); } catch (h) { setMesaj({ id: '', soz: (h as Error).message }); } };
  const adKutusu = (ad: string, bitti: (s: string) => void, sec = ad.length) => <input class="adver" aria-label="Yeni ad" spellcheck={false} defaultValue={ad} ref={(e) => { if (e && document.activeElement !== e && !e.dataset.on) { e.dataset.on = '1'; e.focus(); e.setSelectionRange(0, sec); } }} onPointerDown={(e) => e.stopPropagation()} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') e.currentTarget.blur(); else if (e.key === 'Escape') { e.currentTarget.value = ad; e.currentTarget.blur(); } }} onBlur={(e) => bitti(e.currentTarget.value)} />;

  const oge = (g: Grup, l: Oge[], o: Oge, i: number) => {
    const a = anahtar(o), ad = gorunenAd(o), dc = g.gorunum === 'simge' ? 48 : 20, nokta = o.tur === 'dosya' ? ad.lastIndexOf('.') : -1;
    if (adlanan === o.yol) return <li key={o.yol} class="oge">{g.gorunum !== 'yazi' && <img alt="" width={dc} height={dc} src={ikonAdres(acilis.ikon, o, dc * 2)} />}{adKutusu(ad, (s) => void adVer(o, s), nokta > 0 ? nokta : ad.length)}</li>;
    return <li key={o.yol}><button type="button" class={`oge${secili.has(o.yol) ? ' sec' : ''}${d.gizli.includes(a) ? ' soluk' : ''}${hedef?.id === g.id && hedef.sira === i ? ' once' : ''}`} title={ad} aria-pressed={secili.has(o.yol)}
      onPointerDown={(e) => { if (e.button !== 0) return; suruklenen.current = { yol: o.yol, a, x: e.clientX, y: e.clientY, cok: secili.has(o.yol) }; if (e.ctrlKey) setSecili((s) => { const y = new Set(s); if (!y.delete(o.yol)) y.add(o.yol); return y; }); else if (e.shiftKey) { const b = l.findIndex((x) => secili.has(x.yol)); setSecili(new Set(l.slice(Math.min(b < 0 ? i : b, i), Math.max(b, i) + 1).map((x) => x.yol))); } else if (!secili.has(o.yol)) setSecili(new Set([o.yol])); }}
      onPointerMove={(e) => { const s = suruklenen.current; if (!s || Math.hypot(e.clientX - s.x, e.clientY - s.y) < 6) return; suruklenen.current = null; const y = secili.has(o.yol) ? l.filter((x) => secili.has(x.yol)) : [o]; void iste('surukle', { yollar: y.map((x) => x.yol) }).catch((h: Error) => setMesaj({ id: g.id, soz: h.message })); }}
      onPointerUp={(e) => { const s = suruklenen.current; suruklenen.current = null; if (s?.cok && !e.ctrlKey && !e.shiftKey) setSecili(new Set([o.yol])); }}
      onDblClick={() => ac(o)} onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); void ogeMenu(g, l, o); }}
      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); ac(o); } else if (e.key === 'F2' && o.tur !== 'ozel' && g.kural?.t !== 'klasor') setAdlanan(o.yol); else if (e.key === 'Delete' && g.kural?.t !== 'klasor') void iste('sil', { yollar: hangiler(l, o).map((x) => x.yol) }); }}>
      {g.gorunum !== 'yazi' && <img alt="" draggable={false} loading="lazy" width={dc} height={dc} src={ikonAdres(acilis.ikon, o, dc * 2)} />}<b>{ad}</b>{g.gorunum !== 'simge' && <span>{yeniMi(d, o, simdi) ? <em>yeni</em> : o.tur === 'dosya' ? zamanSoz(o.zaman, simdi) : ''}</span>}{g.gorunum === 'simge' && yeniMi(d, o, simdi) && <i class="nokta" />}
    </button></li>;
  };
  return <main ref={kok} class={`masam${hepsiGizli ? ' yok' : ''}${d.sakin ? ' sakin' : ''}${d.cam ? ' cam' : ''}`} style={{ width: px(alan.en), height: px(alan.boy) }} onPointerDown={(e) => { if (!(e.target as Element).closest('.oge')) setSecili(new Set()); }} onContextMenu={(e) => e.preventDefault()}>
    {cizim.map(({ g, yer, y, boy }) => {
      const l = icerik.get(g.id) ?? [], acik = acikMi(g), { isik: k, doku } = olc(isik, { x: yer.x, y, en: yer.en, boy }, alan), sn = g.kural?.t === 'klasor' && sunucu[g.kural.v] === null;
      return <section key={g.id} data-g={g.id} data-ton={k < .25 ? 'acik' : 'koyu'} aria-label={g.ad} class={`kume ${g.gorunum}${acik ? '' : ' kapali'}${hedef?.id === g.id ? ' hedef' : ''}${g.gizli ? ' soluk' : ''}${gecici?.id === g.id ? ' tutulan' : ''}${bakilan === g.id || sabit === g.id ? ' one' : ''}`} style={{ left: px(yer.x), top: px(y), width: px(yer.en), height: px(Math.min(boy, alan.boy - y)), '--golge': Math.min(1, .4 + doku * 3) }} onPointerEnter={() => baktir(g, true)} onPointerLeave={() => baktir(g, false)}>
        {d.cam && duvar && <div class="buz"><i style={{ left: px(-yer.x), top: px(-y), width: px(alan.en), height: px(alan.boy), backgroundImage: `url("${duvar}")` }} /></div>}
        <header onPointerDown={(e) => tut(e, g, 'tasi')} onPointerMove={cek} onPointerUp={() => birakGrup(g)} onContextMenu={(e) => { e.preventDefault(); void grupMenu(g); }}>
          {adlanan === g.id ? adKutusu(g.ad, (s) => { setAdlanan(''); if (s.trim()) yaz(g.id, () => ({ ad: s.trim() })); }) : <h2><button type="button" aria-expanded={acik} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (d.basliklar) setSabit(sabit === g.id ? '' : g.id); else yaz(g.id, (x) => ({ kapali: !x.kapali })); } }}>{g.ad}</button>{l.length > 0 && <small>{l.length}</small>}{l.some((o) => yeniMi(d, o, simdi)) && <small class="yeni">{l.filter((o) => yeniMi(d, o, simdi)).length} yeni</small>}</h2>}
          <button type="button" class="menu" aria-label={`${g.ad} menüsü`} onPointerDown={(e) => e.stopPropagation()} onClick={() => void grupMenu(g)}><svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16"><circle cx="3" cy="8" r="1.3" /><circle cx="8" cy="8" r="1.3" /><circle cx="13" cy="8" r="1.3" /></svg></button>
        </header>
        <div class="ic" inert={!acik}>{mesaj && (mesaj.id === g.id || (!mesaj.id && g === cizim[0]?.g)) && <p class="soz" role="status">{mesaj.soz}{mesaj.geri && <button type="button" onClick={() => void iste('geriAl', { grup: mesaj.geri }).then(() => setMesaj({ id: g.id, soz: 'Geri alındı' }), (e: Error) => setMesaj({ id: g.id, soz: e.message }))}>Geri al</button>}</p>}
          {l.length ? <ul>{l.map((o, i) => oge(g, l, o, i))}</ul> : <p class="soz">{sn ? 'Sunucuya ulaşılamıyor.' : g.kural?.t === 'klasor' && sunucu[g.kural.v] === undefined ? 'Okunuyor…' : g.kural ? 'Şimdilik boş.' : 'Dosyaları buraya sürükle.'}</p>}</div>
        {acik && <div class="boyut" onPointerDown={(e) => tut(e, g, 'boy')} onPointerMove={cek} onPointerUp={() => birakGrup(g)} />}
      </section>;
    })}
  </main>;
}
