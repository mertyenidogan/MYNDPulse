import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { veriyeUygula, type Islem } from './islem';
import { benimIsim, bitirebilir, degistirebilir, gorunum, type HamVeri, type Is, type Proje, type Toplanti } from './model';
import { ekle, fark, gunKisa, gunYap, haftaGunu, kisaTarih, uzunTarih, type Gun } from './tarih';
import { nabiz, YUKSEK } from './nabiz';
import { satirCoz } from './satir';
import { yazabilir, type Hal, type Kaynak } from './kaynak';
import { iste, kabukVar, olaylar, type Acilis, type Kapsam, type Mod, type Secim, type Sunucu } from './kabuk';
import { aksamSoz, doluYerler, isSoz, toplantiSoz } from './yazi';
import { aksamMi, bildirimler, ekipBugun, gunlukIsle, gunlukOku, gunlukSakla, type EkipSatir } from './gun';

const LOGO = 'M0 102.02L0 0.001L108.68 0.001L108.68 102.02L86.986 102.02L86.986 26.526L54.34 78.556L21.694 26.526L21.694 102.02ZM121.564 0.003L153.66 68.128L153.66 102.022L175.242 102.022L175.242 63.559L145.293 0ZM176.01 23.986L187.463 48.291L212.853 0.003L188.62 0.003ZM222.468 102.02L222.468 0.001L250.195 0.001L295.227 71.946L295.227 0.001L316.921 0.001L316.921 102.02L289.499 102.02L244.039 29.386L244.039 102.02ZM356.025 20.488L356.025 80.844L373.514 80.844C383.833 80.844 391.674 78.281 397.036 73.153C402.399 68.025 405.079 60.519 405.079 50.631C405.079 40.745 402.408 33.249 397.066 28.144C391.724 23.04 383.874 20.488 373.514 20.488ZM373.027 0.001C382.777 0.001 390.079 0.519 394.934 1.553C399.788 2.588 404.124 4.302 407.944 6.692C414.606 10.786 419.745 16.672 423.361 24.351C426.977 32.031 428.785 40.929 428.785 51.045C428.785 61.116 426.977 69.991 423.361 77.671C419.745 85.351 414.606 91.259 407.944 95.398C404.124 97.79 399.788 99.491 394.934 100.502C390.079 101.514 382.777 102.02 373.027 102.02L332.321 102.02L332.321 0.001Z';
const MODLAR: [Mod, string][] = [['ozet', 'Özet'], ['normal', 'Normal'], ['detay', 'Detaylı']];
const EN = { ozet: 380, normal: 380, detay: 1344 }, YAZI_EN = { ozet: 640, normal: 520, detay: 1344 };
const px = (n: number) => `${n}px`; // Preact 11 sayıya birim eklemez
const adi = (s: string) => s.split(/\s+/)[0] ?? '';
const BITEN_SURE = 5000, GERI_SURE = 9000;

const saatYaz = (ms: number, bugun: Gun) => { const d = new Date(ms), g = gunYap(d); return g === bugun ? `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : g === ekle(bugun, -1) ? 'dün' : kisaTarih(g, bugun); };
const kalanYaz = (g: Gun, bugun: Gun) => { if (!g) return 'Tarih yok'; const n = fark(g, bugun); return n < 0 ? `${-n} gün geçti` : n === 0 ? 'bugün' : n === 1 ? 'yarın' : n <= 15 ? `${n} gün` : kisaTarih(g, bugun); };

function Tik({ i, tik, kapali }: { i: Is; tik: () => void; kapali: boolean }) {
  return <button type="button" class={`tik${i.bitti ? ' bitti' : ''}`} disabled={kapali} aria-label={`${i.bitti ? 'Yeniden aç' : 'Tamamla'}: ${i.ad}`} onClick={tik}><span>{i.bitti && <svg aria-hidden="true" viewBox="0 0 12 12" width="11" height="11"><path d="M2.5 6.4l2.4 2.4 4.6-5.2" /></svg>}</span></button>;
}

interface GrupT { ad: string; gec?: boolean; tamam?: boolean; isler: Is[] }
const HEPSI: Secim = { toplanti: true, teslim: true, ekip: true, aksam: true };

export function Widget({ kaynak, acilis, bugunVer = () => gunYap(new Date()), simdiVer = Date.now }: { kaynak: Kaynak; acilis: Acilis; bugunVer?: () => Gun; simdiVer?: () => number }) {
  const [hal, setHal] = useState<Hal | null>(null), [mod, setMod] = useState<Mod>(acilis.mod), [kapsam, setKapsam] = useState<Kapsam>(acilis.kapsam), [ekran, setEkran] = useState({ en: acilis.en, boy: acilis.boy }), [sunucu, setSunucu] = useState<Sunucu | null>(acilis.sunucu), [stil, setStil] = useState(acilis.stil ?? 'kart'), [ton, setTon] = useState(acilis.ton ?? { yazi: 'acik' as const, doku: 0 }), [onde, setOnde] = useState(!!acilis.onde), [, setSimdi] = useState(0);
  const [bugun, setBugun] = useState(bugunVer), [suz, setSuz] = useState(''), [acik, setAcik] = useState(''), [sonraAcik, setSonraAcik] = useState(false), [ozetEkle, setOzetEkle] = useState(false), [metin, setMetin] = useState('');
  const [ust, setUst] = useState<{ no: number; i: Islem }[]>([]), [biten, setBiten] = useState<ReadonlySet<string>>(new Set()), [geri, setGeri] = useState<{ no: number; soz: string; ters: Islem | null } | null>(null), [hata, setHata] = useState(''), [giris, setGiris] = useState<'' | 'bekliyor'>('');
  const [gunluk, setGunluk] = useState(gunlukOku), [secim, setSecim] = useState<Secim>(acilis.secim ?? HEPSI), veriGeldi = useRef(0), sonBildirim = useRef(0);
  const kok = useRef<HTMLElement>(null), kutu = useRef<HTMLInputElement>(null), sayac = useRef(0);

  useEffect(() => kaynak.dinle(setHal), [kaynak]);
  useEffect(() => { const t = setInterval(() => { setBugun(bugunVer()); setSimdi((n) => n + 1); }, 20000); return () => clearInterval(t); }, []);
  const modSec = (m: Mod) => { setMod(m); setAcik(''); setOzetEkle(false); void iste('mod', { mod: m }); };
  const kapsamSec = (k: Kapsam) => { setKapsam(k); void iste('kapsam', { kapsam: k }); };
  const odaklan = () => setTimeout(() => kutu.current?.focus(), 60);
  useEffect(() => olaylar((o) => {
    if (o.olay === 'ekran') setEkran({ en: o.en, boy: o.boy });
    else if (o.olay === 'mod') { setMod(o.mod); setAcik(''); setOzetEkle(false); }
    else if (o.olay === 'kapsam') setKapsam(o.kapsam);
    else if (o.olay === 'sunucu') setSunucu(o.sunucu);
    else if (o.olay === 'odak') { setOzetEkle(true); odaklan(); }
    else if (o.olay === 'stil') setStil(o.stil);
    else if (o.olay === 'ton') setTon(o.ton);
    else if (o.olay === 'onde') setOnde(o.onde);
    else if (o.olay === 'secim') setSecim(o.secim);
    else if (o.olay === 'cikis') { setGiris(''); void kaynak.cikis(); }
    else if (o.olay === 'girisBitti') { setGiris(''); if (o.hata) setHata(o.hata); }
    else if (o.olay === 'kimlik') { setGiris(''); setHata(''); kaynak.giris(o).catch(() => setHata('Pulse girişi tamamlanamadı. Yeniden dene.')); }
  }), [kaynak]);
  // Pencere içeriğe uyar: sayfa kendi boyunu bildirir
  useLayoutEffect(() => {
    const e = kok.current; if (!e) return;
    let son = ''; const bildir = () => { const en = Math.ceil(e.offsetWidth), boy = Math.ceil(e.offsetHeight), k = `${en} ${boy}`; if (k !== son && boy > 40) { son = k; void iste('boy', { en, boy }); } };
    const g = new ResizeObserver(bildir); g.observe(e); bildir(); return () => g.disconnect();
  }, [!!hal]);
  // Yazı görünümünde boş yerler tıklamayı masaüstüne geçirir: dolu yerler her çizimden sonra bildirilir
  const yazi = stil === 'yazi', serbest = yazi && !onde, dolu = useRef('');
  useLayoutEffect(() => { const r = document.documentElement; if (serbest) r.dataset.ton = ton.yazi; else delete r.dataset.ton; r.style.setProperty('--golge', String(Math.min(1, .35 + ton.doku * 3))); }, [serbest, ton]);
  useEffect(() => { const e = kok.current; if (!e) return; const bildir = () => { const l = serbest ? doluYerler(e) : null, s = JSON.stringify(l); if (s !== dolu.current) { dolu.current = s; void iste('dolu', { yerler: l }); } }, t = setTimeout(bildir, 60); e.addEventListener('scroll', bildir, true); return () => { clearTimeout(t); e.removeEventListener('scroll', bildir, true); }; });
  useEffect(() => { if (!geri) return; const t = setTimeout(() => setGeri((g) => (g?.no === geri.no ? null : g)), GERI_SURE); return () => clearTimeout(t); }, [geri]);
  useEffect(() => { if (!hata) return; const t = setTimeout(() => setHata(''), 12000); return () => clearTimeout(t); }, [hata]);

  const ben = hal?.ben ?? null;
  /** Yazılmakta olan değişiklikler, Pulse'tan yanıt gelmeden ekrana konur */
  const veri = useMemo<HamVeri | null>(() => {
    if (!hal) return null; let v = hal.veri; for (const { i } of ust) v = veriyeUygula(v, i)?.veri ?? v; return v;
  }, [hal, ust]);
  const g = useMemo(() => (veri && ben ? gorunum(veri, ben, bugun) : null), [veri, ben, bugun]);

  const simdi = simdiVer();
  useEffect(() => { if (g && ben) setGunluk((x) => gunlukIsle(x, g.isler, bugun, ben.uid, simdiVer())); }, [g, bugun]);
  useEffect(() => { if (gunluk) gunlukSakla(gunluk); }, [gunluk]);
  // Açılışta önbellekteki eski kayda bakıp hatırlatmasın diye 10 saniye beklenir; birden çoksa sırayla gösterilir
  useEffect(() => {
    if (!g || !gunluk || gunluk.gun !== bugun) return; const t = Date.now(); veriGeldi.current ||= t; if (t - veriGeldi.current < 10000 || t - sonBildirim.current < 8000) return;
    const b = bildirimler(g, bugun, simdi, secim, gunluk.bildirilen)[0]; if (!b) return; sonBildirim.current = t; setGunluk((x) => x && { ...x, bildirilen: [...x.bildirilen, b.anahtar] }); iste('bildir', { baslik: b.baslik, metin: b.metin }).catch(() => {});
  });

  const yaz = (i: Islem, soz: string, geriAlinir = true) => {
    const no = ++sayac.current; setUst((u) => [...u, { no, i }]); setHata(''); setGeri(geriAlinir ? { no, soz, ters: null } : null);
    const birak = () => setUst((u) => u.filter((x) => x.no !== no));
    kaynak.yaz(i).then((ters) => { setGeri((y) => (y?.no === no ? { ...y, ters } : y)); setTimeout(birak, 1500); }, (e: Error) => { birak(); setGeri((y) => (y?.no === no ? null : y)); setHata(e.message); });
  };
  const menu = () => void iste('menu');
  const sagTik = (e: MouseEvent) => { if ((e.target as Element).closest('input')) return; e.preventDefault(); menu(); };

  const ust_ = <header class="ust">
    <div class="ad"><svg role="img" aria-label="MYND" viewBox="0 0 428.785 102.022" width="46" height="11"><path fill="currentColor" fill-rule="evenodd" d={LOGO} /></svg><span>Pulse</span></div>
    <div class="modlar" role="group" aria-label="Görünüm">{MODLAR.map(([k, ad]) => <button key={k} type="button" aria-pressed={k === mod} onClick={() => modSec(k)}>{ad}</button>)}
      <button type="button" class="menu" aria-label="Menü" onClick={menu}><svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16"><circle cx="3" cy="8" r="1.3" /><circle cx="8" cy="8" r="1.3" /><circle cx="13" cy="8" r="1.3" /></svg></button></div>
  </header>;
  const en = Math.min((yazi ? YAZI_EN : EN)[mod], ekran.en), kap = { width: px(en), maxHeight: px(ekran.boy) };
  const kabuk = (sinif: string, ad: string, ic: ComponentChildren) => <section ref={kok} class={`w ${sinif} ${yazi ? 'yazi' : 'kart'}${onde ? ' onde' : ''}${ton.karisik ? ' karisik' : ''}`} aria-label={ad} style={kap} onContextMenu={sagTik}>{ust_}{ic}{(hata || geri) && <div class={`bildirim${hata ? ' hata' : ''}`} role="status"><span>{hata || geri!.soz}</span>{hata ? <button type="button" onClick={() => setHata('')}>Tamam</button> : <button type="button" disabled={!geri!.ters} onClick={() => { const t = geri!.ters!; setBiten(new Set()); yaz(t, '', false); }}>Geri al</button>}</div>}</section>;

  if (!hal) return null;
  if (hal.durum === 'giris') return kabuk('sade', 'MYND Pulse girişi', <div class="orta"><h2>{giris ? 'Tarayıcıda hesabını seç' : 'Pulse’a bağlan'}</h2><p>{giris ? 'Seçtikten sonra bu pencere kendiliğinden dolar.' : 'Tarayıcın açılır. Pulse’a girdiğin Google hesabını seç; bir kez yeter.'}</p>{giris ? <button type="button" class="ikincil" onClick={() => { setGiris(''); void iste('girisVazgec'); }}>Vazgeç</button> : <button type="button" class="birincil" onClick={() => { setHata(''); if (!kabukVar) { void kaynak.giris({}); return; } setGiris('bekliyor'); iste('giris').catch((e: Error) => { setGiris(''); setHata(e.message); }); }}>Google ile giriş yap</button>}</div>);
  if (hal.durum === 'aciliyor' || !g || !ben) return kabuk('sade', 'MYND Pulse açılıyor', <div class="orta"><p role="status">{hal.hata || 'Pulse’tan işler alınıyor…'}</p></div>);

  /* ---- iş listesi ---- */
  const yazar = yazabilir(ben), secili = g.projeler.find((p) => p.id === suz) ?? null, kendi = kapsam === 'ben';
  const alan = g.isler.filter((i) => (!secili || i.yer.proje === secili.id) && (!kendi || benimIsim(i, ben))), goster = alan.filter((i) => !i.bitti || biten.has(i.anahtar)), aksam = secim.aksam && aksamMi(simdi);
  const bugunBiten = alan.filter((i) => i.bitti && gunluk?.gun === bugun && gunluk.biten.includes(i.anahtar));
  const acikIs = goster.filter((i) => !i.bitti), sirala = (l: Is[]) => l.sort((a, b) => (a.gun || '9').localeCompare(b.gun || '9') || (a.saat || '99').localeCompare(b.saat || '99') || a.ad.localeCompare(b.ad, 'tr'));
  const alanDisi = (id: string) => g.isler.filter((i) => i.yer.proje === id);
  const kalanGun = 6 - haftaGunu(bugun), dar = kalanGun < 3, sinir = ekle(bugun, dar ? 7 : kalanGun), detay = mod === 'detay', hepsi = detay || sonraAcik;
  const gecikmis = acikIs.filter((i) => i.gun && i.gun < bugun).length, bugunku = acikIs.filter((i) => i.gun === bugun).length, ileride = acikIs.filter((i) => i.gun > sinir), tarihsiz = acikIs.filter((i) => !i.gun);
  const gruplar: GrupT[] = [
    { ad: 'Gecikmiş', gec: true, isler: goster.filter((i) => i.gun && i.gun < bugun) }, { ad: 'Bugün', isler: goster.filter((i) => i.gun === bugun) }, { ad: 'Bugün biten', tamam: true, isler: aksam ? bugunBiten.filter((i) => !biten.has(i.anahtar)) : [] }, { ad: dar ? 'Önümüzdeki günler' : 'Bu hafta', isler: goster.filter((i) => i.gun > bugun && i.gun <= sinir) },
    ...(hepsi ? [{ ad: 'Sonra', isler: goster.filter((i) => i.gun > sinir) }, { ad: 'Tarihsiz', isler: goster.filter((i) => !i.gun) }] : []),
  ].map((x) => ({ ...x, isler: sirala(x.isler) })).filter((x) => x.isler.length);
  const toplanti = g.toplantilar.filter((t) => (!kendi || t.benim) && (!secili || t.proje === secili.id)), bugunT = toplanti.filter((t) => t.gun === bugun), ileriT = toplanti.filter((t) => t.gun > bugun).slice(0, 3);
  const sirada = sirala(acikIs.filter((i) => i.gun >= bugun))[0] ?? sirala(acikIs.slice())[0];

  const tikla = (i: Is) => { const b = !i.bitti; if (b) setGunluk((x) => x && { ...x, biten: [...x.biten.filter((k) => k !== i.anahtar), i.anahtar] }); setBiten((s) => { const n = new Set(s); if (b) n.add(i.anahtar); else n.delete(i.anahtar); return n; }); if (b) setTimeout(() => setBiten((s) => { const n = new Set(s); n.delete(i.anahtar); return n; }), BITEN_SURE); yaz({ tur: 'bitir', yer: i.yer, deger: b }, `Tamamlandı: ${i.ad}`, b); };
  const tarihVer = (i: Is, gun: Gun) => { setAcik(''); yaz(i.planli && i.yer.proje !== null ? { tur: 'plan', yer: i.yer, deger: { d: gun, h: null } } : { tur: 'tarih', yer: i.yer, deger: gun }, `${gun === ekle(bugun, 1) ? 'Yarına' : kisaTarih(gun, bugun) + ' gününe'} alındı: ${i.ad}`); };
  const satir = (i: Is, tamam = false) => {
    const ac = acik === i.anahtar, son = i.gun === bugun && i.teslim && i.teslim < bugun ? i.teslim : i.gun, gec = !!son && son < bugun && !i.bitti, n = i.gun ? fark(i.gun, bugun) : 0;
    const sag = [i.kod, kendi ? '' : adi(i.kisi) || (i.yer.proje ? 'atanmamış' : ''), i.gun === bugun && !gec ? i.saat : gec ? `${-fark(son, bugun)} gün` : i.gun ? (n < 7 ? gunKisa(i.gun) : kisaTarih(i.gun, bugun)) + (i.saat ? ' ' + i.saat : '') : ''].filter(Boolean).join(', ');
    const zaman = tamam ? '' : i.gun === bugun && !gec ? i.saat : gec ? `${-fark(son, bugun)} gün` : i.gun ? gunKisa(i.gun).replace(/(\S+) (\d+)/, n < 7 ? '$1 $2' : kisaTarih(i.gun, bugun)) : '';
    return <li key={i.anahtar} class={`${i.bitti ? 'bitti ' : ''}${gec ? 'gecti' : ''}`}><div class="satir">{yazi && <span class="zaman">{zaman}</span>}<Tik i={i} kapali={!bitirebilir(i, ben)} tik={() => tikla(i)} /><button type="button" class="is" aria-expanded={ac} onClick={() => setAcik(ac ? '' : i.anahtar)}>{i.ustAd && <small>{i.ustAd}</small>}{i.ad}</button><span class="sag">{yazi ? [i.kod, kendi ? '' : adi(i.kisi) || (i.yer.proje ? 'atanmamış' : '')].filter(Boolean).join(', ') : sag}</span></div>
      {ac && <div class="islemler">{degistirebilir(i, ben) || i.planli ? <>
        <button type="button" onClick={() => tarihVer(i, ekle(bugun, 1))}>Yarına al</button>
        <label class="gunsec">Gün seç<input type="date" value={i.gun} aria-label={`${i.planli ? 'Ajandadaki gün' : 'Son tarih'}: ${i.ad}`} onClick={(e) => { try { (e.currentTarget as HTMLInputElement).showPicker(); } catch { /* takvim açılamazsa yazılır */ } }} onChange={(e) => { const v = (e.currentTarget as HTMLInputElement).value; if (/^20\d\d-/.test(v) && v !== i.gun) tarihVer(i, v); }} /></label>
        {degistirebilir(i, ben) && <button type="button" class="sil" aria-label={`Sil: ${i.ad}`} onClick={() => { setAcik(''); yaz({ tur: 'sil', yer: i.yer }, `Silindi: ${i.ad}`); }}>Sil</button>}</> : <span class="not">Bu görevi yalnız görüntüleyebilirsin.</span>}</div>}</li>;
  };

  /* ---- görev ekleme ---- */
  const c = metin.trim() ? satirCoz(metin, g.projeler, bugun, secili) : null;
  const gonder = (e: Event) => {
    e.preventDefault(); if (!c || !c.ad || c.bilinmeyen) return;
    const id = c.proje ? Date.now().toString() : crypto.randomUUID(), kisi = ben.adlar[ben.adlar.length - 1]!, h = c.saat ? +c.saat.slice(0, 2) + (c.proje ? +c.saat.slice(3) / 60 : 0) : null, plan = h === null ? {} : { plan: { d: c.gun, h } };
    // Pulse'ın kendi kayıt biçimleri: görev listenin sonuna, kişisel iş başına eklenir. Saat ajandada durur; görev kaydında saat alanı yoktur
    yaz(c.proje ? { tur: 'ekle', proje: c.proje.id, kayit: { id, text: c.ad, isCompleted: false, subTasks: [], passiveAssignees: [], assignee: kisi, startDate: bugun < c.gun ? bugun : c.gun, deadline: c.gun, endDate: c.gun }, ...plan } : { tur: 'ekle', proje: null, sira: 0, kayit: { id, text: c.ad, remindAt: c.saat, plannedDate: c.gun, isCompleted: false, createdAt: Date.now() }, ...plan }, `Eklendi: ${c.ad}`);
    setMetin(''); if (c.gun > sinir) setSonraAcik(true);
  };
  const form = yazar && <div class="ekle"><form onSubmit={gonder}><label for="yeni" class="gizli">Yeni görev</label><input id="yeni" ref={kutu} autocomplete="off" value={metin} placeholder={secili ? `${secili.ad} için görev` : yazi ? `Görev ekle, #${g.projeler[0]?.kod ?? 'KOD'} yarın 15:00` : `Görev ekle: #${g.projeler[0]?.kod ?? 'KOD'} yarın 15:00`} onInput={(e) => setMetin((e.currentTarget as HTMLInputElement).value)} onKeyDown={(e) => { if (e.key === 'Escape') { setMetin(''); setOzetEkle(false); (e.currentTarget as HTMLInputElement).blur(); } }} /><button type="submit" aria-label="Görevi ekle"><svg aria-hidden="true" viewBox="0 0 18 18" width="18" height="18"><path d="M9 2v14M2 9h14" /></svg></button></form>
    {c && <p class={c.bilinmeyen ? 'yok' : ''}>{c.bilinmeyen ? `#${c.bilinmeyen} adında proje yok` : `${c.proje ? c.proje.ad : 'Kişisel'}, ${uzunTarih(c.gun)}${c.saat ? ' ' + c.saat : ''}`}</p>}</div>;

  /* ---- parçalar ---- */
  const as = aksam ? aksamSoz(bugunBiten.length, bugunku, acikIs.filter((i) => i.gun === ekle(bugun, 1)).length, kendi) : null, kapanis = as?.kapanis && <>{as.kapanis.duz}{as.kapanis.ek && <span>{as.kapanis.duz && ', '}{as.kapanis.ek}</span>}</>;
  const uyari = <>{kapanis && <div class="uyari">{kapanis}</div>}{gecikmis ? <div class="uyari gec">{gecikmis} iş gecikti</div> : !kapanis && <div class="uyari">{uzunTarih(bugun)}</div>}</>;
  const baslik = <div class="baslik"><h2><span>Bugün</span> {as?.baslik ? `${bugunBiten.length} iş bitti` : bugunku ? `${bugunku} iş` : 'boş'}</h2>{uyari}</div>;
  const ekipte = secim.ekip ? ekipBugun(secili ? alanDisi(secili.id) : g.isler, veri!.ekip, ben, bugun).filter((x) => x.is || !secili) : [], bosta = ekipte.filter((x) => !x.is).map((x) => x.ad), isli = ekipte.filter((x): x is EkipSatir & { is: Is } => !!x.is);
  const bostaSoz = bosta.length > 0 && <p class="not">Bugüne işi yok: {bosta.join(', ')}</p>, dahasi = (n: number) => n > 0 && <i aria-label={`ve ${n} iş daha`}>+{n}</i>;
  const ekipKisa = isli.length + bosta.length > 0 && <><h3>Ekip bugün</h3><ul class="toplanti ekipte">{isli.map((x) => <li key={x.ad}><b title={x.ad}>{x.ad}</b><span>{x.is.ad} {dahasi(x.dahasi)}<small class={x.is.gun < bugun ? 'gec' : ''}>{[x.is.kod, kalanYaz(x.is.gun, bugun)].filter(Boolean).join(', ')}</small></span></li>)}</ul>{bostaSoz}</>;
  const ekip = <button type="button" class="kapsam" onClick={() => kapsamSec(kendi ? 'ekip' : 'ben')} aria-label={kendi ? 'Bana atanan işler gösteriliyor; bütün ekibi göster' : 'Bütün ekip gösteriliyor; bana atananları göster'}>{kendi ? 'Benim işlerim' : 'Bütün ekip'}</button>;
  const ekipSay = kendi && !goster.length ? g.isler.filter((i) => !i.bitti && (!secili || i.yer.proje === secili.id)).length : 0;
  const liste = <div class="liste">{gruplar.map((x, n) => <div class="grup" key={x.ad}><div class="grupust"><h3 class={x.gec ? 'gec' : ''}>{x.ad}</h3>{n === 0 && ekip}</div><ul class={x.tamam ? 'tamam' : ''}>{x.isler.map((i) => satir(i, x.tamam))}</ul></div>)}
    {!gruplar.length && <div class="grup"><div class="grupust"><h3>{acikIs.length ? 'Bu hafta iş yok' : kendi ? 'Açık işin yok' : 'Açık iş yok'}</h3>{ekip}</div>{ekipSay > 0 && <p class="not">Ekipte {ekipSay} açık iş var.</p>}</div>}
    {!detay && ileride.length + tarihsiz.length > 0 && <button type="button" class="sonra" onClick={() => setSonraAcik(!sonraAcik)}>{sonraAcik ? 'Sonrakileri gizle' : [ileride.length && `Sonra ${ileride.length} iş`, tarihsiz.length && `tarihsiz ${tarihsiz.length}`].filter(Boolean).join(', ').replace(/^t/, 'T')}</button>}</div>;
  const nEn = detay ? Math.max(320, Math.round((en - 80) * .56)) : en - 52, nz = nabiz(acikIs, (secili ? [secili] : g.projeler).filter((p) => p.teslim >= bugun).map((p) => ({ gun: p.teslim, kod: p.kod })), bugun, nEn, detay ? 29 : 15);
  const nabizSvg = <div class="nabiz" role="img" aria-label={`Gün gün iş sayısı: bugün ${bugunku}, gecikmiş ${gecikmis}`} style={{ width: px(nEn) }}><svg aria-hidden="true" viewBox={`0 0 ${nEn} ${YUKSEK}`} width={nEn} height={YUKSEK}><path class="t" d={nz.teslim} /><path class="y" d={nz.yol} /><path class="g" d={nz.gecmis} /><path class="b" d={nz.bugun} /></svg>{nz.yazilar.map((y) => <span key={y.tur + y.x} class={y.tur} style={{ left: px(y.x), top: px(y.y) }}>{y.t}</span>)}</div>;
  const projeSatir = (p: Proje, buyuk: boolean) => {
    const sec = p.id === suz, kalan = p.teslim ? fark(p.teslim, bugun) : 99, k = sunucu?.klasorler.find((x) => (p.kod && x.kod === p.kod) || (p.no && +x.no === +p.no));
    return <div key={p.id} class={`proje${buyuk ? ' buyuk' : ''}${suz && !sec ? ' soluk' : ''}`}><button type="button" aria-pressed={sec} onClick={() => setSuz(sec ? '' : p.id)}><span class="pu"><b>{p.ad}</b><i class={kalan < 0 ? 'gec' : kalan <= 7 ? 'yakin' : ''}>{kalanYaz(p.teslim, bugun)}</i></span>{buyuk && <span class="pa"><span>{p.asama}</span><span>{p.acikIs ? `${p.acikIs} iş` : 'açık iş yok'}</span></span>}<span class="cubuk"><span style={{ width: `${p.ilerleme}%` }} /></span></button>{buyuk && sec && k && <button type="button" class="klasor" onClick={() => iste('ac', { yol: k.yol }).catch((e: Error) => setHata(e.message))}>Sunucu klasörünü aç</button>}</div>;
  };
  const toplantiYap = (l: Toplanti[], gunlu: boolean) => <ul class="toplanti">{l.map((t) => <li key={t.id} class={!gunlu && t.bitis < simdi ? 'oldu' : ''}><b>{gunlu ? gunKisa(t.gun) : t.saat || '–'}</b><span>{t.ad}{t.kod && <small>{t.kod}{gunlu && t.saat ? `, ${t.saat}` : ''}</small>}</span></li>)}</ul>;
  const dipnot = (kaynak.deneme || hal.cevrimdisi || !yazar || hal.hata) && <p class="dipnot">{hal.hata || (kaynak.deneme ? 'Deneme verisi. Pulse’a bağlı değil.' : hal.cevrimdisi ? 'İnternet yok, son bilinen durum gösteriliyor.' : 'Bu hesap Pulse’ta yalnız görüntüleyebiliyor.')}</p>;

  if (yazi) {
    const ts = toplantiSoz(bugunT, simdi), k = as?.baslik ?? isSoz(bugunku, kendi);
    const soz = <div class="soz"><p class="gun">{uzunTarih(bugun)}</p><h2 aria-label={k.duz}>{k.parca.map((x, n) => (n === 1 ? <b key={n}>{x}</b> : x))}</h2></div>;
    const gec = gecikmis > 0 && <p class="cumle gec">{isSoz(gecikmis, kendi, true).duz}</p>, kalan = kapanis && <p class="cumle">{kapanis}.</p>, top = <>{ts && <p class="cumle">{ts.ad} <span>{ts.ne}</span></p>}</>, soyle = !!(ts || kapanis || gecikmis);
    const ekipSatirlari = isli.length + bosta.length > 0 && <div class="grup"><h3>Ekip bugün</h3><ul class="ekipte">{isli.map((x) => <li key={x.ad} class={x.is.gun < bugun ? 'gecti' : ''}><div class="satir"><span class="zaman" title={x.ad}>{x.ad}</span><span class="is" title={x.is.ad}>{x.is.ad}</span>{dahasi(x.dahasi)}<span class="sag">{[x.is.kod, kalanYaz(x.is.gun, bugun)].filter(Boolean).join(', ')}</span></div></li>)}</ul>{bostaSoz}</div>;
    const teslim = (secili ? [secili] : g.projeler.filter((p) => p.teslim)).slice(0, 4);
    if (mod === 'ozet') return kabuk('ozet', 'MYND Pulse özet', <>{soz}<div class="cumleler">{kalan}{sirada && <div class="cumle sirada"><Tik i={sirada} kapali={!bitirebilir(sirada, ben)} tik={() => tikla(sirada)} /><span>Sırada </span>{sirada.saat && sirada.gun === bugun ? `${sirada.saat} ` : ''}{sirada.ad}</div>}{top}{gec}</div>{ozetEkle && form}{dipnot}</>);
    if (mod === 'normal') return kabuk('normal', 'MYND Pulse', <>{soz}{soyle && <div class="cumleler">{kalan}{top}{gec}</div>}<div class="kay">{liste}{ekipSatirlari}{teslim.length > 0 && <div class="grup"><h3>{secili ? 'Seçili proje' : 'Teslimler'}</h3><ul>{teslim.map((p) => { const n = fark(p.teslim, bugun); return <li key={p.id} class={n < 0 ? 'gecti' : ''}><div class="satir"><span class="zaman">{kalanYaz(p.teslim, bugun)}</span><button type="button" class="is" aria-pressed={p.id === suz} onClick={() => setSuz(p.id === suz ? '' : p.id)}>{p.ad}</button></div></li>; })}</ul></div>}</div>{form}{dipnot}</>);
    const ds = (sunucu?.dosyalar ?? []).filter((d) => !secili || d.kod === secili.kod).slice(0, 7);
    return kabuk('detay', 'MYND Pulse', <>{soz}{soyle && <div class="cumleler">{kalan}{top}{gec}</div>}<div class="kolon">
      <div class="k1"><h3>Projeler</h3><div class="kay"><ul>{g.projeler.map((p) => { const n = p.teslim ? fark(p.teslim, bugun) : 99, kl = p.id === suz && sunucu?.klasorler.find((x) => (p.kod && x.kod === p.kod) || (p.no && +x.no === +p.no)); return <li key={p.id} class={`${n < 0 ? 'gecti' : ''}${suz && p.id !== suz ? ' soluk' : ''}`}><button type="button" class="pj" aria-pressed={p.id === suz} onClick={() => setSuz(p.id === suz ? '' : p.id)}><b>{p.ad}</b><small>{[p.asama, `%${p.ilerleme}`, kalanYaz(p.teslim, bugun)].filter(Boolean).join(', ')}</small></button>{kl && <button type="button" class="klasor" onClick={() => iste('ac', { yol: kl.yol }).catch((e: Error) => setHata(e.message))}>Sunucu klasörünü aç</button>}</li>; })}</ul></div></div>
      <div class="k2"><div class="kay">{liste}</div>{form}</div>
      <div class="k3"><div class="kay"><h3>{bugunT.length || !ileriT.length ? 'Bugünkü toplantılar' : 'Sıradaki toplantılar'}</h3>{bugunT.length ? toplantiYap(bugunT, false) : ileriT.length ? toplantiYap(ileriT, true) : <p class="not">Toplantı yok.</p>}{ekipKisa}<h3>Sunucuda yeni</h3>{ds.map((d) => <button type="button" class="dosya" key={d.yol} title={d.yol} onClick={() => iste('ac', { yol: d.yol }).catch((e: Error) => setHata(e.message))}><b>{d.ad}</b><span><span>{d.yer}, {saatYaz(d.zaman, bugun)}</span></span></button>)}{!ds.length && <p class="not">{!sunucu || sunucu.durum === 'yok' ? `${sunucu?.kok ?? 'Sunucu'} klasörüne ulaşılamıyor.` : sunucu.durum === 'taraniyor' ? 'Sunucu taranıyor…' : 'Son iki haftada yeni dosya yok.'}</p>}</div></div>
    </div>{dipnot}</>);
  }
  if (mod === 'ozet') return kabuk('ozet', 'MYND Pulse özet', <><div class="tek"><span class="sayi" role="img" aria-label={as?.baslik ? `Bugün ${bugunBiten.length} iş bitti` : `Bugün ${bugunku} iş`}>{as?.baslik ? bugunBiten.length : bugunku}</span><div>{as?.baslik && <div class="uyari">{bugunku ? `iş bitti, ${bugunku} iş yarına kaldı` : 'iş bitti, bugün tamam'}</div>}{gecikmis ? <div class="uyari gec">{gecikmis} iş gecikti</div> : !as?.baslik && <div class="uyari">{bugunku ? 'bugünkü iş' : uzunTarih(bugun)}</div>}{sirada ? <div class="satir"><Tik i={sirada} kapali={!bitirebilir(sirada, ben)} tik={() => tikla(sirada)} /><span class="is">{sirada.ad}</span></div> : <div class="satir bosluk">Açık işin yok</div>}</div></div>{ozetEkle && form}{dipnot}</>);
  if (mod === 'normal') return kabuk('normal', 'MYND Pulse', <>{baslik}{nabizSvg}{form}<div class="kay">{liste}{bugunT.length > 0 && <div class="bolum"><h3>Bugünkü toplantılar</h3>{toplantiYap(bugunT, false)}</div>}{ekipKisa && <div class="bolum">{ekipKisa}</div>}<div class="bolum"><h3>{secili ? 'Seçili proje' : 'Teslimler'}</h3>{(secili ? [secili] : g.projeler.filter((p) => p.teslim).slice(0, 3)).map((p) => projeSatir(p, false))}</div></div>{dipnot}</>);
  const dosyalar = (sunucu?.dosyalar ?? []).filter((d) => !secili || d.kod === secili.kod).slice(0, 7);
  return kabuk('detay', 'MYND Pulse', <><div class="tepe">{baslik}{nabizSvg}</div><div class="kolon">
    <div class="k1"><div class="grupust"><h3>Projeler</h3>{secili && <button type="button" class="kapsam" onClick={() => setSuz('')}>Hepsini göster</button>}</div><div class="kay">{g.projeler.map((p) => projeSatir(p, true))}</div></div>
    <div class="k2">{form}<div class="kay">{liste}</div></div>
    <div class="k3"><div class="kay"><h3>{bugunT.length || !ileriT.length ? 'Bugünkü toplantılar' : 'Sıradaki toplantılar'}</h3>{bugunT.length ? toplantiYap(bugunT, false) : ileriT.length ? toplantiYap(ileriT, true) : <p class="not">Toplantı yok.</p>}
      {ekipKisa}<h3>Sunucuda yeni</h3>{dosyalar.map((d) => <button type="button" class="dosya" key={d.yol} title={d.yol} onClick={() => iste('ac', { yol: d.yol }).catch((e: Error) => setHata(e.message))}><b>{d.ad}</b><span><span>{d.yer}{d.sayi > 1 ? `, ${d.sayi} dosya` : ''}</span><span>{saatYaz(d.zaman, bugun)}</span></span></button>)}{!dosyalar.length && <p class="not">{!sunucu || sunucu.durum === 'yok' ? `${sunucu?.kok ?? 'Sunucu'} klasörüne ulaşılamıyor.` : sunucu.durum === 'taraniyor' ? 'Sunucu taranıyor…' : 'Son iki haftada yeni dosya yok.'}</p>}</div></div>
  </div>{dipnot}</>);
}
