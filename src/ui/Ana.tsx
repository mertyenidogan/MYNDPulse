/** Ana ekran: tuval ve çevresindeki araçlar. */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { app } from '../app';
import { Editor, tasi, yaziyor } from '../canvas/editor';
import type { UcEditor } from '../uc/uc';
import { normal, otele } from '../core/hacim';
import { kesitOlcu } from '../core/kesit';
import { hatBoy, hatNok } from '../core/hat';
import { cekilir, type Cekilir } from '../core/serit';
import type { Area, Furn, Hat, Img, Note } from '../core/types';
import { area, dist, m2, mt, pathLen, r1, rot } from '../core/geom';
import { aileBul, boyYazi, komsu } from '../core/aile';
import { merdivenMi } from '../core/merdiven';
import { item } from '../core/tefris';
import type { Baglanti } from '../sync/baglan';
import { canliBagla, cihazAdi } from '../sync/baglan';
import { dosyaKaydet, yayinda } from '../platform';
import { KABUK, kabuk, kabukDinle } from '../kabuk';
import { AiKopru } from '../mcp';
import { aiGorsel } from '../out/cikti';
import { Ikon } from './ikon';
import { cogalt, kopyala, secili, yapistir, yerinde } from './pano';
import { DURUM, KAYNAK, KatmanPanel, OneriPanel, RevizyonPanel, TefrisPanel } from './paneller';
import { Bildirimler, IB, Menu, Sembol, Sor, titre, UiCtx, useApp, useDar, useUi, type Ui } from './parca';
import { AiPencere, AyarPencere, CiktiPencere } from './pencereler';
import { GidisSor, GirissizSor, HesapDugme } from './Hesap';
import { MerdivenDugme, MerdivenPanel } from './MerdivenAyar';
import { CokluKart } from './Uzay';
import { Logo, PaftaMenu, Projeler } from './Projeler';
import { Anahtarlar, KatmanSerit } from './Serit';
import { Basliklar, BASLIKLAR, PolyCubuk, TUSLAR } from './Yay';

export function Ana({ bag }: { bag: Baglanti }) {
  const a = useApp(), dar = useDar(), [ed, setEd] = useState<Editor | null>(null), [panel, acHam] = useState<string | null>(null), [yay, yayHam] = useState<string | null>(null), [tefKat, tefKatSec] = useState('Sık'), [pencere, pen] = useState<string | null>(null), [har, setHar] = useState<{ w: 'undo' | 'redo'; at: [number, number]; ol: boolean; n: number } | null>(null), [pr, setPr] = useState(!a.project), host = useRef<HTMLDivElement>(null), dosya = useRef<HTMLInputElement>(null), alt = useRef(false), son = useRef(5), [bir, setBir] = useState(false), [kal, setKal] = useState<{ d: number; f: (cm: number) => void } | null>(null);
  const al = useCallback(async (l: File[]) => { for (const f of l) { try { await app.importFile(f, alt.current ? 'altlik' : 'yeni'); setPr(!app.project); } catch (e) { app.hata(e); } } alt.current = false; }, []);
  const dosyaSec = useCallback((altlik = false) => { alt.current = altlik; dosya.current!.value = ''; dosya.current!.click(); }, []);
  // Açılan daire tuvale dokunana kadar durur. Aynı yere açılan panel (tefriş, telefonda hepsi) ile yer değiştirir
  const ac = useCallback((p: string | null | ((x: string | null) => string | null)) => { acHam((x) => { const n = typeof p === 'function' ? p(x) : p; if (n && (n === 'tefris' || ref.current.dar)) yayHam(null); return n; }); }, []), yayAc = useCallback((b: string | null) => { yayHam(b); if (b) acHam((x) => (x === 'tefris' || ref.current.dar ? null : x)); }, []);
  const edR = useRef(ed); edR.current = ed; const ref = useRef({ dar, panel, yay, sag: a.prefs.sag }); ref.current = { dar, panel, yay, sag: a.prefs.sag };
  useEffect(() => {
    const e = new Editor(host.current!, app); e.tik = () => titre(5); e.hareket = (w, at, ol) => { titre(ol ? 8 : 0); setHar({ w, at, ol, n: performance.now() }); }; e.pad = () => { const r = ref.current; if (r.dar) return innerHeight < 480 ? [58, 16, 66, 16] : [112, 16, 122, 16]; const g = 386, sol = (r.panel === 'tefris') !== r.sag; return [66, r.panel && !sol ? g : 76, 62, r.panel && sol ? g : 76]; };
    e.kalibre = (p, q) => { const g = app.els.find((x) => app.sel.has(x.id) && x.k === 'img') as Img | undefined ?? app.els.filter((x) => x.k === 'img').at(-1) as Img | undefined; if (!g) return; setKal({ d: dist(p, q), f: (cm) => { const k = cm / dist(p, q); app.commit([{ ...g, at: [r1(p[0] + (g.at[0] - p[0]) * k), r1(p[1] + (g.at[1] - p[1]) * k)], w: r1(g.w * k), h: r1(g.h * k) }]); app.tool('sec'); app.changed('sayfa'); } }); };
    setEd(e); e.fit(); (window as any).__mynd = { app, ed: e, bag, dosyaKaydet }; void canliBagla(app, e, cihazAdi()); return () => e.destroy();
  }, []);
  // 3B görünüm ilk istendiğinde yüklenir, sonra hazır bekler
  const [uc, setUc] = useState<UcEditor | null>(null), ucR = useRef<UcEditor | null>(null);
  const ucAl = useCallback(async () => { const { UcEditor } = await import('../uc/uc'); const u = (ucR.current ??= new UcEditor(host.current!, app, edR.current!)); (window as any).__mynd.uc = u; return u; }, []);
  /** Kayıtlı bakışın aydıngerli resmi; plan açıkken de alınır */
  const aydResim = useCallback(async (id: string) => { try { return (await ucAl()).aydResim(id); } catch (e) { console.warn(e); return null; } }, []);
  // Claude ve ChatGPT'nin bilgisayar programları: istekleri kabuk getirir
  useEffect(() => {
    if (KABUK !== 'windows' || !ed) return; const k = new AiKopru(app); k.ekran = { gorsel: () => aiGorsel(app, ucR.current?.resim() ?? null, aydResim), goster: (oneri) => { setPr(false); if (oneri) ac(ref.current.dar ? null : 'oneri'); } };
    kabukDinle('ai', (m: { no: number; istek: string }) => void k.yanit(JSON.parse(m.istek)).then((y) => kabuk('aiYanit', { no: m.no, yanit: JSON.stringify(y) }))); void kabuk('aiHazir');
  }, [ed]);
  useEffect(() => {
    if (!ed) return; let on = true; if (!a.uc) { ucR.current?.kapat(() => {}); return; }
    void (async () => { try { const u = await ucAl(); if (!on) return; setUc(u); u.ac(); if (!app.prefs.ucSoy) { app.setPrefs({ ucSoy: true }); app.toast('Kalem neye değerse ona çizer. Bir yüzeye dokununca kilitlenir, karşısına geçebilirsin.'); } } catch (e) { console.error(e); if (on) { app.uzay(false); app.toast('3B görünüm bu cihazda açılamadı.', 'hata'); } } })(); return () => { on = false; };
  }, [a.uc, ed]);
  useEffect(() => () => { ucR.current?.destroy(); ucR.current = null; }, []);
  useEffect(() => { if (!a.project) setPr(true); }, [a.project?.id]);
  // Dosya bırakma, yapıştırma, kısayollar
  useEffect(() => {
    let n = 0; const var_ = (e: DragEvent) => [...(e.dataTransfer?.types ?? [])].includes('Files');
    const g = (e: DragEvent) => { if (var_(e)) { e.preventDefault(); n++; setBir(true); } }, c = (e: DragEvent) => { if (var_(e) && --n <= 0) { n = 0; setBir(false); } }, u = (e: DragEvent) => { if (var_(e)) e.preventDefault(); }, b = (e: DragEvent) => { if (!var_(e)) return; e.preventDefault(); n = 0; setBir(false); void al([...e.dataTransfer!.files]); };
    const y = (e: ClipboardEvent) => { if (yaziyor(e.target) || document.querySelector('dialog[open], .projeler')) return; const f = [...(e.clipboardData?.files ?? [])].filter((x) => x.type.startsWith('image/')); if (f.length) { e.preventDefault(); void al(f); } else if (edR.current && yapistir(edR.current, e.clipboardData)) e.preventDefault(); };
    const kop = (e: ClipboardEvent) => { if (yaziyor(e.target) || document.querySelector('dialog[open], .projeler') || !getSelection()?.isCollapsed) return; if (kopyala(e.clipboardData, e.type === 'cut')) e.preventDefault(); };
    addEventListener('copy', kop); addEventListener('cut', kop);
    addEventListener('dragenter', g); addEventListener('dragleave', c); addEventListener('dragover', u); addEventListener('drop', b); addEventListener('paste', y);
    (window as any).launchQueue?.setConsumer(async (p: any) => { if (p.files?.length) void al(await Promise.all(p.files.map((h: any) => h.getFile()))); });
    return () => { removeEventListener('dragenter', g); removeEventListener('dragleave', c); removeEventListener('dragover', u); removeEventListener('drop', b); removeEventListener('paste', y); removeEventListener('copy', kop); removeEventListener('cut', kop); };
  }, []);
  useEffect(() => {
    // CAD alışkanlığı: F3 yakala, F4 altlık, F7 ızgara, F8 dik, F9 adım
    const F: Record<string, () => void> = { F3: () => app.setPrefs({ snap: !app.prefs.snap }), F4: () => app.setPrefs(app.prefs.snap ? { snapBase: !app.prefs.snapBase } : { snap: true, snapBase: true }), F7: () => app.setPrefs({ showGrid: !app.prefs.showGrid }, 'icerik'), F8: () => app.setPrefs({ dik: !app.prefs.dik }), F9: () => { son.current = app.prefs.grid || son.current; app.setPrefs({ grid: app.prefs.grid ? 0 : son.current }, 'icerik'); } };
    const k = (e: KeyboardEvent) => {
      if (yaziyor(e.target) || document.querySelector('dialog[open], .projeler')) return; const z = e.ctrlKey || e.metaKey, t = e.key.toLocaleLowerCase('tr');
      const u = app.uc && !app.kagit ? ucR.current : null; if (u && !z && !e.altKey && u.yuruTus(e)) { e.preventDefault(); return; } if (u && !z && !e.altKey) { const d = app.prefs.grid || 1, f = ({ Escape: () => u.geri(), Delete: () => !!u.secili && (u.noktaSil() || u.silSecili(), true), Backspace: () => !!u.secili && (u.noktaSil() || u.silSecili(), true), Enter: () => (u.noktalanirMi ? (u.noktaVer(), true) : !!u.kilit && (u.karsidan(), true)), '0': () => (u.sigdir(), true), '+': () => (u.yakinlas(1.25), true), '-': () => (u.yakinlas(0.8), true), '.': () => !!u.kilit && (u.kaydirYuzey(d), true), ',': () => !!u.kilit && (u.kaydirYuzey(-d), true), ...(e.repeat ? {} : { g: () => (u.aydBasla(), true), j: () => (u.havaVer(!u.hava), true), F10: () => u.kacisVar && (app.setPrefs({ kacis: !app.prefs.kacis }), true), x: () => (u.yonTut('x'), true), y: () => (u.yonTut('y'), true), z: () => (u.yonTut('z'), true) }) } as Record<string, () => boolean>)[e.key.length === 1 ? t : e.key]; if (f?.()) { e.preventDefault(); return; } }
      // 3B öndeyken planın görünmeyen seçimi üstünde iş yapılmaz
      if (app.uc && !app.kagit && (z ? t === 'a' || t === 'd' : ['Delete', 'Backspace', 'r', '.', ','].includes(e.key) || e.key.startsWith('Arrow'))) { if (z) e.preventDefault(); return; }
      if (F[e.key] && !e.repeat && !z && !e.altKey) { e.preventDefault(); F[e.key](); ed?.redrawLive(); } else if (!z && !e.altKey && ed?.yaz(e.key)) e.preventDefault();
      else if (z && t === 'z') { e.preventDefault(); if (e.shiftKey) app.redo(); else if (!ed?.polyGeri()) app.undo(); } else if (z && t === 'y') { e.preventDefault(); app.redo(); }
      else if (z && t === 'd') { e.preventDefault(); cogalt(); } else if (z && e.shiftKey && t === 'v') yerinde(); else if (z && t === 'a') { e.preventDefault(); app.hepsiniSec(); }
      else if (z || e.altKey) return;
      else if (e.key === 'Escape') { if (ed?.vazgec()) return; if (ref.current.yay) yayAc(null); else if (ed?.poly) { ed.cancel(); app.changed('ustte'); } else if (app.place) app.tool('sec'); else if (app.sel.size) { app.sel = new Set(); app.changed('ustte'); } else if (app.ghost && !ref.current.panel) void app.compare(null); else if (ref.current.panel) ac(null); else if (app.kagit) ucR.current?.don(); }
      else if (e.key === 'Enter' && ed?.poly) ed.bitir(); else if ((e.key === 'Delete' || e.key === 'Backspace') && app.sel.size) { e.preventDefault(); if (!ed?.noktaSil()) app.del(app.sel); }
      else if (e.key === 'Enter' && ed && app.sel.size === 1) ed.noktaAc();
      else if (e.key.startsWith('Arrow') && app.sel.size) { e.preventDefault(); const s = e.shiftKey ? 50 : app.prefs.grid || 1; kaydir(e.key === 'ArrowLeft' ? -s : e.key === 'ArrowRight' ? s : 0, e.key === 'ArrowUp' ? s : e.key === 'ArrowDown' ? -s : 0); }
      else if (t === 'r' && ed?.koyDondur(e.shiftKey ? -90 : 90)) return; else if (t === 'r' && app.sel.size) dondur(e.shiftKey ? -90 : 90); else if ((t === '.' || t === ',') && app.sel.size) boyla(t === '.' ? 1 : -1); else if (/^[:;<>]$/.test(t) && app.sel.size) ed?.donusum({ k: /[:>]/.test(t) ? 1.1 : 1 / 1.1 }); else if (t === 's' && app.sel.size && !e.repeat && ed?.olcekBasla(true)) return; else if (t === 'l' && !e.repeat && ['sec', 'silgi'].includes(app.prefs.tool)) app.kapsamDegis(app.prefs.tool === 'sec' ? 'sec' : 'sil'); else if (t === '3') app.uzay(); else if (t === 't') ac((x) => (x === 'tefris' ? null : 'tefris')); else if (t === '0') ed?.fit(); else if (t === '+') ed?.zoom(1.25); else if (t === '-') ed?.zoom(0.8); else if (TUSLAR[t] && !e.repeat) { if (ref.current.yay) yayAc(BASLIKLAR.find((b) => b.arac.includes(TUSLAR[t]))?.id ?? null); if (ref.current.panel === 'tefris') ac(null); if (t === 'e' && app.prefs.tool === 'silgi') app.setPrefs({ silNesne: !app.prefs.silNesne }); else if (t === 'v' && app.prefs.tool === 'sec' && !app.place && !(app.uc && !app.kagit)) app.setPrefs({ kement: !app.prefs.kement }); else app.tool(TUSLAR[t]); }
    }; addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, [ed]);
  useLayoutEffect(() => { document.documentElement.dataset.theme = a.prefs.paper === 'siyah' ? 'dark' : 'light'; }, [a.prefs.paper]);
  const ui = useMemo<Ui>(() => ({ ed, uc, bag, panel, ac, pencere, pen, dosyaSec, dar, yay, yayAc, tefKat, tefKatSec, aydResim }), [ed, uc, panel, pencere, dar, dosyaSec, yay, tefKat]);
  const P = a.kagit && panel === 'merdiven' ? null : panel === 'tefris' ? <TefrisPanel /> : panel === 'katman' ? <KatmanPanel /> : panel === 'oneri' ? <OneriPanel /> : panel === 'revizyon' ? <RevizyonPanel key={a.prop?.id} /> : panel === 'merdiven' ? <MerdivenPanel /> : null;
  // Daire tuvale dokununca kapanır; 3B tuvali de tuvaldir
  useEffect(() => { if (!yay) return; const f = (e: Event) => { if ((e.target as Element).closest?.('.tuval')) yayAc(null); }; addEventListener('pointerdown', f, true); return () => removeEventListener('pointerdown', f, true); }, [yay]);
  // Kalem kâğıttayken ekrana değen avuç düğmelere basmasın
  const avuc = (e: Event) => { if ((e as PointerEvent).pointerType === 'touch' && ed?.avuc(e as PointerEvent) && !(e.target as Element).closest('.tuval')) { e.stopPropagation(); e.preventDefault(); } };
  return <UiCtx.Provider value={ui}><div class={`uyg kagit-${a.prefs.paper}${a.prefs.sag ? ' sag' : ''}${panel ? ' panelli' : ''}${dar ? ' dar' : ''}`} onPointerDownCapture={avuc} onClickCapture={avuc}>
    <div class="tuval" ref={host} aria-hidden={a.uc && !a.kagit} role="application" aria-label="Çizim alanı" tabIndex={-1} />
    {!pr && a.project && <>
      <header class="ust"><div class="ust-sol yuzen"><button class="marka" aria-label="MYND Eskiz, projeler" title="Projeler" onClick={() => setPr(true)}><Logo h={12} /></button><PaftaMenu projeler={() => setPr(true)} /></div>
        {!dar && <OneriSekme />}
        <div class="ust-sag yuzen">{!dar && <Gecmis ed={ed} />}<HesapDugme /><button class="ai-d" disabled={!a.prop} onClick={() => pen('ai')}><Ikon ad="gonder" b={18} /><span>AI’a sor</span></button></div></header>
      {dar && <OneriSekme />}{dar && <div class="gecmis yuzen"><Gecmis ed={ed} /></div>}
      <Basliklar /><KatmanSerit /><Anahtarlar /><PolyCubuk />{ed && <Olcek ed={ed} />}<YuzeyCubuk />{a.uc && !a.kagit && ucR.current && <CokluKart uc={ucR.current} />}
      {P && <aside class={'panel yuzen' + ' cam' + (panel === 'tefris' ? ' yan' : panel === 'katman' ? ' orta' : '')} aria-label="Panel">{P}</aside>}
      {har && <div key={har.n} class={'hareket' + (har.ol ? '' : ' yok')} style={{ left: har.at[0] + 'px', top: har.at[1] + 'px' }} aria-hidden="true" onAnimationEnd={() => setHar(null)}><Ikon ad={har.w === 'undo' ? 'gerial' : 'yinele'} b={26} /></div>}<Bilgi />{ed && <SecimCubugu ed={ed} />}{ed && a.edit && <YaziKutusu ed={ed} key={a.edit.id ?? 'yeni'} />}</>}
    {pr && <Projeler kapat={a.project ? () => setPr(false) : null} git={() => { setPr(false); requestAnimationFrame(() => ed?.fit()); }} />}
    {pencere === 'ai' && a.prop && <AiPencere />}{pencere === 'cikti' && a.prop && <CiktiPencere />}{pencere === 'ayar' && <AyarPencere />}<GidisSor /><GirissizSor git={() => { if (app.project) { setPr(false); requestAnimationFrame(() => ed?.fit()); } }} />
    {kal && <Sor ad="Görseli ölçekle" etiket="Bu çizginin gerçek uzunluğu (cm)" deger={String(Math.round(kal.d))} tip="number" tamam="Ölçekle" kapat={() => setKal(null)} on={(v) => { const n = parseFloat(v.replace(',', '.')); if (n > 0) kal.f(n); }} />}
    {bir && <div class="birak"><b>Bırak, açılsın</b><span>MYND BIM paketi, DXF, eski eskiz HTML’i, görsel ya da yedek</span></div>}
    <Bildirimler />
    <input ref={dosya} type="file" class="gizli" tabIndex={-1} aria-hidden="true" multiple accept=".json,.dxf,.html,.htm,.png,.jpg,.jpeg,.webp,image/*,application/json,text/html" onChange={(e) => { const l = [...(e.currentTarget.files ?? [])]; if (l.length) void al(l); }} /></div></UiCtx.Provider>;
}

/* ---- üst çubuk ---- */
function OneriSekme() {
  const a = useApp(), ui = useUi(), s = a.sheet; if (!s) return null; const l = a.props(s.id);
  return <div class="sekmeler yuzen" role="tablist" aria-label="Öneriler">{l.map((p) => <button key={p.id} role="tab" aria-selected={p.id === a.prop?.id} class={'sekme st-' + p.status} title={`Öneri ${p.name}${p.title ? ': ' + p.title : ''} · ${DURUM[p.status]} · ${KAYNAK[p.origin]}`} onClick={() => (p.id === a.prop?.id ? ui.ac(ui.panel === 'oneri' ? null : 'oneri') : void a.go(s.project, s.id, p.id, true))}><b>{p.name}</b>{p.id === a.prop?.id && p.title && <span>{p.title}</span>}{p.status !== 'taslak' && <Ikon ad={p.status === 'onay' ? 'tamam' : 'x'} b={14} />}</button>)}<IB ikon="arti" b={18} ad={a.prop ? `Öneri ${a.prop.name} çizimini çoğalt` : 'Öneri ekle'} on={() => void (a.prop ? a.duplicate() : a.addProp(s.id))} /></div>;
}
const Gecmis = ({ ed }: { ed: Editor | null }) => { const a = useApp(); return <><IB ikon="gerial" b={20} ad="Geri al" off={!a.can('undo') && !ed?.poly} on={() => { if (!ed?.polyGeri()) a.undo(); }} /><IB ikon="yinele" b={20} ad="Yinele" off={!a.can('redo')} on={() => a.redo()} /></>; };
/* ---- ölçek çubuğu ve yakınlaştırma ---- */
function Olcek({ ed }: { ed: Editor }) {
  const [, s] = useState(0), im = useRef<HTMLElement>(null); useEffect(() => { let r = 0; ed.onImlec = (w) => { if (im.current) im.current.textContent = `X ${(w[0] / 100).toFixed(2)}  Y ${(w[1] / 100).toFixed(2)}`.replaceAll('.', ','); }; ed.onCam = () => { r ||= requestAnimationFrame(() => { r = 0; s((n) => n + 1); }); }; return () => { ed.onCam = ed.onImlec = null; cancelAnimationFrame(r); }; }, [ed]);
  const a = useApp(), ui = useUi(); if (a.uc && !a.kagit) return <div class="olcek yuzen"><IB ikon="sigdir" b={19} ad="Hepsini göster (0)" on={() => ui.uc?.sigdir()} /></div>;
  const z = ed.cam.z, adim = [1, 5, 10, 50, 100, 200, 500, 1000, 2000, 5000, 10000].find((x) => x * z >= 48) ?? 10000;
  return <div class="olcek yuzen"><IB ikon="sigdir" b={19} ad="Paftayı sığdır (0)" on={() => ed.fit()} /><span class="cizgisel" style={{ width: adim * z + 'px' }}>{adim >= 100 ? adim / 100 + ' m' : adim + ' cm'}</span><span class="imlec" ref={im} /></div>;
}
/** Ortadaki durum şeridi: revizyon, bindirme, yerleştirme */
function Bilgi() {
  const a = useApp(), t = a.place ? item(a.place) : null;
  const ui = useUi(); if (a.kagit) return <div class="bilgi yuzen gorunus"><b>{a.yuzey(a.kagit)?.ad ?? 'Yüzey'}</b>{!!a.yuzey(a.kagit)?.d && <span>{a.yuzey(a.kagit)!.d} cm önünde</span>}<button onClick={() => ui.uc?.don()}>3B’ye dön</button><button onClick={() => a.uzay(false)}>Plan</button></div>; if (a.uc && (ui.uc?.ayd || ui.uc?.kilit || ui.uc?.secili || ui.uc?.kur)) return null;
  if (a.viewRev) return <div class="bilgi rev yuzen"><b>{a.meta().revision}</b><span>Salt okunur</span><button onClick={() => void a.duplicate(a.meta().revision + ' üzerinden')}>Öneri olarak aç</button><button onClick={() => void a.openRev(null)}>Canlıya dön</button></div>;
  if (t) return <div class="bilgi yuzen"><b>{t.ad}</b><span>Yerine dokun{t.duvar ? '; duvara kendi yaslanır' : t.bosluk ? '; duvarın içine oturur' : ''}</span><button onClick={() => a.tool('sec')}>Vazgeç</button></div>;
  if (a.ghost && !a.uc) return <div class="bilgi yuzen"><b>{a.ghost.ad}</b><span>Mavi ve soluk</span><button onClick={() => void a.compare(null)}>Kaldır</button></div>;
  if (a.baseState === 'yukleniyor' || a.baseState === 'bekliyor') return <div class="bilgi yuzen"><span>{a.baseState === 'bekliyor' ? 'Altlık öbür cihazdan bekleniyor…' : 'Altlık açılıyor…'}</span></div>; return null;
}

/** 3B'de tutulan yüzey ya da seçilen kütle */
function YuzeyCubuk() {
  const a = useApp(), { uc, dar } = useUi(); if (!uc || !a.uc || a.kagit) return null; const Y = (ad: string, kisa: string, on: () => void) => <button aria-label={ad} onClick={on}>{dar ? kisa : ad}</button>; const y = uc.kilit, d = a.prefs.grid || 1, e = uc.secili ? a.hepsi.find((x): x is Cekilir => x.id === uc.secili && cekilir(x)) : undefined;
  if (uc.ayd) { const o = a.prefs.aydOrtu; return <div class="bilgi yuzen yuzey ayd" role="toolbar" aria-label="Aydınger"><Ikon ad="aydinger" b={18} /><b>{a.bakislar.find((b) => b.id === uc.ayd!.bakis)?.ad ?? uc.ayd.y.ad}</b><button aria-label="Kâğıdın altı: soluk, boş, açık" onClick={() => { titre(4); uc.aydAlt(); }}>{o >= 1 ? 'Altı boş' : o > 0 ? 'Altı soluk' : 'Altı açık'}</button><IB ikon="sigdir" b={17} ad="Kâğıdı yerine oturt (0)" on={() => uc.sigdir()} /><IB ikon="x" b={17} ad="Aydıngeri kaldır (Esc)" on={() => uc.aydKapat()} /></div>; }
  if (uc.kur) return <div class="bilgi yuzen"><b>Yeni düzlem</b><span>Yüzeyde bir çizgi çek; üstüne dik düzlem kalkar</span><button onClick={() => uc.kurBasla()}>Vazgeç</button></div>;
  if (uc.duzelt) return <div class="bilgi yuzen"><b>Öbür açıdan</b><span>{dar ? 'Bakışı çevir, yeniden çiz' : 'Bakışı çevir, aynı çizgiyi buradan nasıl görünecekse öyle çiz'}</span><button onClick={() => uc.duzeltVer(false)}>Vazgeç</button></div>;
  const h = uc.secili ? a.hepsi.find((x): x is Hat => x.id === uc.secili && x.k === 'hat') : undefined;
  if (h) return <div class="bilgi yuzen yuzey" role="toolbar" aria-label="Havada çizgi">{!dar && <b>Havada çizgi</b>}<span class="ks-b"><em>{mt(hatBoy(hatNok(h)))}</em></span>{!a.readonly && <>{h.goz && Y('Öbür açıdan düzelt', 'Öbür açı', () => uc.duzeltVer(true))}{uc.ucDurum && <button aria-label={uc.ucDurum === 'serbest' ? 'Ucunu yüzeye değdir' : 'Ucunu boşlukta bırak'} onClick={() => { titre(4); uc.ucDegis(); }}>{uc.ucDurum === 'serbest' ? 'Ucu boşlukta' : 'Ucu yüzeyde'}</button>}{uc.noktalanirMi && <><IB ikon="nokta" b={18} ad="Noktalarından düzenle (Enter)" acik={uc.noktali} on={() => { titre(4); uc.noktaVer(); }} />{uc.noktaSecili && <IB ikon="noktasil" cls="kir" b={18} ad="Noktayı sil (Del)" on={() => uc.noktaSil()} />}</>}{uc.cokluMu && <IB ikon="ayna" b={18} ad="Aynala, tekrarla" acik={!!uc.cok} on={() => { titre(4); uc.cokVer(); }} />}<IB ikon="sil" cls="kir" b={18} ad="Sil" on={() => uc.silSecili()} /></>}<IB ikon="x" b={17} ad="Bırak (Esc)" on={() => uc.geri()} /></div>;
  if (e) return <div class="bilgi yuzen yuzey" role="toolbar" aria-label={e.k === 'area' ? 'Seçili alan' : 'Seçili çizgi'}><b>{e.k === 'area' ? e.name || (!e.h ? 'Alan' : e.h > 0 ? 'Kütle' : uc.boydan(e) ? 'Boşluk' : 'Niş') : e.h ? 'Perde' : 'Çizgi'}</b>{uc.cekilirMi && (e.k === 'area' || !!e.h) && <span class="ks-b"><IB ikon="eksi" b={16} ad="Alçalt" on={() => uc.boyVer(e, (e.h ?? 0) - d)} /><em>{e.h ?? 0} cm</em><IB ikon="arti" b={16} ad="Yükselt" on={() => uc.boyVer(e, (e.h ?? 0) + d)} /></span>}{uc.cekilirMi && e.k !== 'area' && !e.h && (uc.kapali(e) ? <>{Y(e.yz ? 'Dışarı çek' : 'Yukarı çek', 'Çek', () => { titre(4); uc.kutleYap(e); })}{Y('Perde', 'Perde', () => { titre(4); uc.perdeYap(e); })}</> : Y(e.yz ? 'Dışarı çek' : 'Yukarı çek', 'Çek', () => { titre(4); uc.perdeYap(e); }))}{uc.cekilirMi && (e.h ?? 0) <= 0 && !uc.boydan(e) && !!uc.kalinligi(e) && Y('Boşluk aç', 'Boşluk', () => { titre(4); uc.boslukAc(e); })}{uc.noktalanirMi && <><IB ikon="nokta" b={18} ad="Noktalarından düzenle (Enter)" acik={uc.noktali} on={() => { titre(4); uc.noktaVer(); }} />{uc.noktaSecili && <IB ikon="noktasil" cls="kir" b={18} ad="Noktayı sil (Del)" on={() => uc.noktaSil()} />}</>}{uc.cokluMu && <IB ikon="ayna" b={18} ad="Aynala, tekrarla" acik={!!uc.cok} on={() => { titre(4); uc.cokVer(); }} />}<IB ikon="sil" cls="kir" b={18} ad="Sil" on={() => uc.silSecili()} /></div>;
  if (!y) return uc.hava ? <div class="bilgi yuzen"><b>Havada çizgi</b><span>Bir yüzeyde başla, öbüründe bitir</span><button onClick={() => uc.havaVer(false)}>Kapat</button></div> : null; const k = uc.kesitSecili;
  if (k) return <div class="bilgi yuzen yuzey dz" role="toolbar" aria-label={`Kesit: ${k.ad}`}><b>{k.ad.length > 3 ? k.ad : 'Kesit ' + k.ad}</b>{k.bim ? <span class="ks-b"><em>BIM</em></span> : <span class="ks-b"><IB ikon="eksi" b={16} ad="Kesiti geri it (,)" on={() => { titre(4); uc.kesitKaydir(k.id, -d); }} /><em>{kesitOlcu(k)}</em><IB ikon="arti" b={16} ad="Kesiti öne çek (.)" on={() => { titre(4); uc.kesitKaydir(k.id, d); }} /></span>}{!k.bim && <button onClick={() => uc.kesitCevir(k.id)}>Çevir</button>}{Y('Karşıdan bak', 'Karşıdan', () => uc.karsidan())}<IB ikon="gozyok" b={17} ad="Kesiti kapat" on={() => uc.kesitGoster(k.id, false)} /><IB ikon="x" b={17} ad="Bırak (Esc)" on={() => uc.tut(null)} /></div>;
  const yer = uc.basilir(y), duz = Math.abs(y.tab.v[2]) > 0.999 || Math.abs(y.tab.v[2]) < 0.001;
  return <div class="bilgi yuzen yuzey dz" role="toolbar" aria-label={`Tutulan yüzey: ${y.ad}`}><b>{y.ad}</b><span class="ks-b"><IB ikon="eksi" b={16} ad="Geri it (,)" on={() => { titre(4); uc.kaydirYuzey(-d); }} /><em>{y.ref.startsWith('s:') ? kesitOlcu({ o: otele(y.tab, y.d).o, n: normal(y.tab) }) : y.d + ' cm'}</em><IB ikon="arti" b={16} ad="Öne çek (.)" on={() => { titre(4); uc.kaydirYuzey(d); }} /></span>{(y.ref !== 'zemin' || !!y.d) && Y('Karşıdan bak', 'Karşıdan', () => uc.karsidan())}{yer && uc.bakis !== 'goz' ? Y('İçine gir', 'İçine gir', () => uc.icineGir()) : duz && !yer && Y('Buradan kes', 'Kes', () => uc.buradanKes())}{Y('Dik düzlem', 'Dik düzlem', () => uc.kurBasla())}{uc.cokluMu && <IB ikon="ayna" b={18} ad="Aynala, tekrarla" acik={!!uc.cok} on={() => { titre(4); uc.cokVer(); }} />}<IB ikon="x" b={17} ad="Yüzeyi bırak (Esc)" on={() => uc.tut(null)} /></div>;
}

/* ---- seçim ---- */
function kaydir(dx: number, dy: number) { app.commit(secili().map((e) => tasi(e, dx, dy))); }
/** Tefriş kendi merkezinde, çoklu seçim ortak merkezde döner */
const dondur = (d: number) => edRef?.donusum({ a: d });
let edRef: Editor | null = null;
function SecimCubugu({ ed }: { ed: Editor }) {
  edRef = ed; const a = useApp(), ui = useUi(), r = useRef<HTMLDivElement>(null), l = a.readonly ? [] : a.els.filter((e) => a.sel.has(e.id)), e = l.length === 1 ? l[0] : null, nk = ed.noktaSec, cz = e?.k === 'stroke' && ed.noktali;
  useLayoutEffect(() => { if (!l.length) return; let f = 0; const y = () => { f = requestAnimationFrame(y); const n = r.current, b = ed.selBox(); if (!n || !b) return; const g = ed.busy; n.classList.toggle('sakli', g); if (g || document.querySelector('.uyg.dar')) return; const w = n.offsetWidth, h = n.offsetHeight, W = innerWidth, H = innerHeight, bos = ed.pad(), sol = bos[3], sag = Math.max(sol + w, W - bos[1]); let t = b[1] - h - 18; if (t < 64) t = b[3] + 48; if (t + h > H - 62) t = Math.max(64, H - h - 62); const s = `translate(${Math.round(Math.max(sol, Math.min(sag - w, (b[0] + b[2]) / 2 - w / 2)))}px,${Math.round(t)}px)`; if (n.style.transform !== s) n.style.transform = s; }; y(); return () => cancelAnimationFrame(f); });
  if (!l.length || a.edit || a.prefs.tool !== 'sec' || (a.uc && !a.kagit)) return null; const f = e?.k === 'furn' ? e : null, t = f && item(f.f), mob = l.filter((x): x is Furn => x.k === 'furn');
  return <div class="secim-cubuk yuzen" ref={r} role="toolbar" aria-label="Seçim">
    <span class="sc-ad"><b>{f ? t?.ad ?? f.lab ?? f.f : e ? { stroke: 'Kalem çizgisi', line: 'Çizgi', wall: 'Duvar', area: (e as Area).name || 'Alan', dim: 'Ölçü', note: 'Not', img: 'Görsel', hat: 'Havada çizgi' }[e.k as 'line'] : `${l.length} nesne`}</b>{e?.k === 'wall' || e?.k === 'line' ? <small>{mt(pathLen(e.p, !!e.closed))}</small> : e?.k === 'hat' ? <small>{mt(hatBoy(hatNok(e)))}</small> : e?.k === 'area' ? <small>{m2(area(e.p))}</small> : null}</span>
    {mob.length > 0 && mob.length === l.length && <Boy l={mob} />}{f && (merdivenMi(f.f) ? <MerdivenDugme e={f} /> : <Olcu f={f} sabit={!!t?.sabit} />)}{e?.k === 'wall' && <label class="sayi"><span>Kalınlık</span><Sayi v={e.t} on={(v) => a.commit([{ ...e, t: v }])} ad="Duvar kalınlığı" /></label>}{e?.k === 'note' && <label class="sayi"><span>Yazı</span><Sayi v={e.s} on={(v) => a.commit([{ ...e, s: v }])} ad="Yazı yüksekliği" /></label>}
    {!f && <Olcekle ed={ed} />}
    <div class="sc-d">{cz && <IB ikon="yumusat" ad="Çizgiyi yumuşat" on={() => ed.yumusat()} />}{nk && <IB ikon="noktasil" cls="kir" ad="Noktayı sil (Del)" on={() => ed.noktaSil()} />}{e?.k === 'stroke' && <IB ikon="nokta" ad="Noktalarından düzenle (Enter)" acik={cz} on={() => ed.noktaAc()} />}{f && !merdivenMi(f.f) && !t?.sabit && <IB ikon="olcek" ad="Büyüt, küçült (S)" on={() => ed.olcekBasla(true)} />}{(e?.k === 'note' || e?.k === 'area') && <IB ikon="yazi" ad={e.k === 'note' ? 'Notu düzenle' : 'Alana ad ver'} on={() => ed.openText(e)} />}{e?.k === 'img' && <button class="d kucuk-d" onClick={() => { a.setPrefs({ tool: 'kalibre' }); }}>Ölçekle</button>}{mob.some((x) => !merdivenMi(x.f)) && <IB ikon="degis" ad="Başka tefrişle değiştir" acik={a.degis && ui.panel === 'tefris'} on={() => { const k = item(mob[0].f)?.kat; if (k) ui.tefKatSec(k); a.degis = true; ui.ac('tefris'); }} />}<IB ikon="dondur" ad="90° döndür (R)" on={() => dondur(90)} />{e?.k !== 'img' && e?.k !== 'note' && <IB ikon="ayna" ad="Aynala" on={() => { if (f) { const { mx, ...o } = f; a.commit([mx ? o : { ...o, mx: 1 }]); } else ed.donusum({ ayna: true }); }} />}<IB ikon="kopya" ad="Çoğalt (Ctrl D)" on={cogalt} /><IB ikon="one" ad="Öne getir" on={() => { const z = a.zTop(); a.commit(l.map((x, i) => ({ ...x, z: z + i }))); }} /><IB ikon="sil" cls="kir" ad="Sil" on={() => a.del(a.sel)} /></div></div>;
}
/** Büyütme: düğmeler ve yazılan yüzde seçimin ortasından; yüzdenin üstünde sağa sola sürükleyince canlı büyür */
function Olcekle({ ed }: { ed: Editor }) {
  const a = useApp(), [k, s] = useState(100), r = useRef<HTMLInputElement>(null), sur = useRef<{ x: number; on: boolean } | null>(null); useEffect(() => { ed.onOlcek = (v) => s(Math.round(v * 100)); return () => { ed.onOlcek = null; }; }, [ed]);
  const yaz = () => { const n = parseFloat(r.current!.value.replace(',', '.').replace('%', '')); r.current!.value = '%' + k; if (n > 0 && n <= 5000 && Math.abs(n - 100) > 0.05) ed.donusum({ k: n / 100 }); };
  return <span class="boyu olc" role="group" aria-label="Ölçek"><IB ikon="eksi" b={17} ad="%10 küçült (Shift ,)" on={() => ed.donusum({ k: 1 / 1.1 })} /><input ref={r} type="text" inputMode="decimal" aria-label="Ölçek, yüzde" title="Yaz ya da sürükle (S)" value={'%' + k} key={a.sel.size + [...a.sel][0]!}
    onPointerDown={(e) => { if (e.button) return; if (document.activeElement !== r.current) { e.preventDefault(); sur.current = { x: e.clientX, on: false }; e.currentTarget.setPointerCapture(e.pointerId); } }}
    onPointerMove={(e) => { const q = sur.current; if (!q) return; const d = e.clientX - q.x; if (!q.on) { if (Math.abs(d) < 5 || !ed.olcekBasla()) return; q.on = true; } ed.olcekVer(Math.exp(d / 160)); }}
    onPointerUp={() => { const q = sur.current; sur.current = null; if (q?.on) ed.olcekBitir(); else if (q) { r.current!.focus(); r.current!.select(); } }} onPointerCancel={() => { if (sur.current?.on) ed.vazgec(); sur.current = null; }}
    onKeyDown={(e) => { if (e.key === 'Enter') { yaz(); e.currentTarget.blur(); } else if (e.key === 'Escape') { e.currentTarget.value = '%' + k; e.currentTarget.blur(); } }} onBlur={() => { if (r.current) r.current.value = '%' + k; }} /><IB ikon="arti" b={17} ad="%10 büyüt (Shift .)" on={() => ed.donusum({ k: 1.1 })} /></span>;
}
function Sayi({ v, on, ad }: { v: number; on: (v: number) => void; ad: string }) { const [t, s] = useState(String(Math.round(v))); useLayoutEffect(() => s(String(Math.round(v))), [v]); const git = () => { const n = parseFloat(t.replace(',', '.')); if (n > 0 && n < 5000 && Math.abs(n - v) > 0.05) on(r1(n)); else s(String(Math.round(v))); }; return <input type="text" inputMode="decimal" aria-label={ad} value={t} onInput={(e) => s(e.currentTarget.value)} onBlur={git} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />; }
/** Tefrişi yerinde çevirir: − 3 kişi +, ortadaki yazı bütün boyları ve biçimleri açar */
function Boy({ l }: { l: Furn[] }) {
  const a = useApp(), y = aileBul(l[0]); if (!y || l.some((x) => aileBul(x)?.a !== y.a)) return null; const id = l.map((x) => x.id), gor = a.visible(), var_ = (n: 1 | -1) => l.some((f) => komsu(f, n, gor));
  return <span class="boyu" role="group" aria-label="Boy"><IB ikon="eksi" b={17} ad="Bir boy küçült (,)" off={!var_(-1)} on={() => boyla(-1)} /><Menu cls="cevir" dcls="boy-d" ad="Bütün boylar ve biçimler" dugme={<b key={boyYazi(l[0], gor)}>{boyYazi(l[0], gor)}</b>}>{(kapat) => y.a.b.map((b, bi) => { const yazi = b.u.every((u) => !u.n), en = Math.max(...b.u.map((u) => Math.max(u.w, u.d))); return <div key={b.ad} role="group" aria-label={b.ad}>{y.a.b.length > 1 && <h4>{b.ad}</h4>}<div class={'cevir-iz' + (yazi ? ' yazi' : '')}>{b.u.map((u, i) => <button type="button" role="menuitem" key={u.et} aria-current={bi === y.b && i === y.i} aria-label={`${b.ad}, ${u.et}`} onClick={() => { kapat(); titre(5); a.degistir(id, u); }}>{!yazi && <Sembol id={u.f} b={46} boy={[u.w, u.d, en]} />}<span>{u.et}</span></button>)}</div></div>; })}</Menu><IB ikon="arti" b={17} ad="Bir boy büyüt (.)" off={!var_(1)} on={() => boyla(1)} /></span>;
}
/** Seçili tefrişleri kendi ailesinde bir boy büyütür ya da küçültür; seçimde çizgi varsa bütünü %10 ölçekler */
const boyla = (n: 1 | -1) => { if (app.readonly) return; titre(5); if (secili().some((e) => e.k !== 'furn')) { edRef?.donusum({ k: n > 0 ? 1.1 : 1 / 1.1 }); return; } const gor = app.visible(); app.degistir(app.sel, (f) => komsu(f, n, gor)); };
/** Boyut değişince arka kenar yerinde kalır: duvara yaslı dolap duvardan kopmaz */
function Olcu({ f, sabit }: { f: Furn; sabit: boolean }) {
  const d = (w: number, h: number) => { const s = rot([0, (f.d - h) / 2], f.r); app.commit([{ ...f, w, d: h, at: [r1(f.at[0] + s[0]), r1(f.at[1] + s[1])] }]); };
  return sabit ? <small class="sayi">{f.w} × {f.d} cm</small> : <span class="sayi"><Sayi ad="Genişlik, cm" v={f.w} on={(v) => d(v, f.d)} />×<Sayi ad="Derinlik, cm" v={f.d} on={(v) => d(f.w, v)} /><i class="cm">cm</i></span>;
}

/** Notu yerinde yazma */
function YaziKutusu({ ed }: { ed: Editor }) {
  const a = useApp(), e = a.edit!, r = useRef<HTMLTextAreaElement>(null), p = ed.cam.toScreen(e.at), old = e.id ? a.els.find((x) => x.id === e.id) : undefined, alan = old?.k === 'area', [pin, setPin] = useState(!!e.pin), son = useRef(false);
  useEffect(() => { r.current?.focus(); r.current?.setSelectionRange(1e6, 1e6); return () => bitir(); }, []);
  const bitir = () => {
    if (son.current) return; son.current = true; const t = (r.current?.value ?? deger.current).trim(); app.edit = null; app.changed('ustte');
    if (old?.k === 'area') { if (t !== old.name) app.commit([{ ...old, name: t }]); return; } if (old?.k === 'note') { const n = old as Note; if (!t) app.commit([{ id: n.id, k: 'note', x: 1 }]); else if (t !== n.t || !!n.pin !== pinRef.current) { const { pin: _p, ...o } = n; app.commit([{ ...o, t, ...(pinRef.current ? { pin: 1 as const } : {}) }]); } return; }
    if (t) { const id = app.add({ k: 'note', L: 'notlar', at: e.at, t, col: app.prefs.col, s: Math.max(8, Math.min(60, Math.round(16 / ed.cam.z))), ...(pinRef.current ? { pin: 1 } : {}) } as any); app.tool('sec'); app.sel = new Set([id]); app.changed('ustte'); }
  };
  const deger = useRef(e.t), pinRef = useRef(pin); pinRef.current = pin;
  return <div class="yazi-kutu" style={{ left: Math.max(10, Math.min(p[0], ed.cam.w - 270)) + 'px', top: Math.max(70, Math.min(p[1] - 20, ed.cam.h - 190)) + 'px' }}><textarea ref={r} rows={alan ? 1 : 3} aria-label={alan ? 'Alanın adı' : 'Not'} placeholder={alan ? 'Alanın adı, ör. Mutfak' : 'Not yaz'} defaultValue={e.t} onInput={(x) => { deger.current = x.currentTarget.value; }} onKeyDown={(x) => { if (x.key === 'Escape') { x.preventDefault(); son.current = true; app.edit = null; app.changed('ustte'); } else if ((x.key === 'Enter' && (alan || x.ctrlKey || x.metaKey))) { x.preventDefault(); bitir(); } }} /><div>{!alan && <button type="button" class="d kucuk-d" aria-pressed={pin} onClick={() => setPin(!pin)}><Ikon ad="igne" b={16} />İğne</button>}<span class="bosluk" /><button type="button" class="d ana kucuk-d" onClick={bitir}>Tamam</button></div></div>;
}
export { yayinda };
