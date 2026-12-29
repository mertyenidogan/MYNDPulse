/** Başlık şeridi ve başlıktan açılan yarım daire. Yarım dairenin kenarı iletki gibi bölünür: kalınlık orada ayarlanır. */
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { app, type ToolId } from '../app';
import { dokuHazir } from '../canvas/doku';
import { cizgiBas, cizgiYolu, uc, type Mod } from '../canvas/murekkep';
import { KAGIT, murekkep } from '../canvas/render';
import { araTefris, item, KATEGORILER, type Item } from '../core/tefris';
import { TAKIMLAR } from '../core/types';
import { Ikon } from './ikon';
import { Sembol, titre, useApp, useUi } from './parca';

/** Hangi kenardan açıldığı: sol → sağa doğru, sag → sola doğru, alt → yukarı doğru */
export type Yon = 'sol' | 'sag' | 'alt';
/** t: 0 yayın başı (üst ya da sol), 1 sonu */
export const yayNokta = (y: Yon, r: number, t: number): [number, number] => { const q = t * Math.PI; return y === 'alt' ? [-r * Math.cos(q), -r * Math.sin(q)] : [(y === 'sol' ? 1 : -1) * r * Math.sin(q), -r * Math.cos(q)]; };
export const yayYeri = (y: Yon, x: number, d: number) => { const q = y === 'alt' ? Math.atan2(-d, -x) : Math.atan2(y === 'sol' ? x : -x, -d); return (q < 0 ? (q < -Math.PI / 2 ? Math.PI : 0) : q) / Math.PI; };
const yer = (y: Yon, r: number, i: number, n: number, pay = 0.02): Record<string, string> => { const [a, b] = yayNokta(y, r, pay + ((i + 0.5) / n) * (1 - 2 * pay)).map((q) => q.toFixed(1) + 'px'); return { left: a, top: b, '--x': a, '--y': b, '--i': String(i) }; };

/* ================= yarım daire ================= */
interface YayP { yon: Yon; R: number; ad: string; x: number; y: number; id?: string; /** klavyeyle açıldıysa odak içeri girer, kapanınca düğmesine döner */ klavye?: boolean; donus?: () => HTMLElement | null | undefined; /** fare ya da kalem daireden çıkıp plana geçti */ cikis?: () => void; children: ComponentChildren }
export function Yay({ yon, R, ad, x, y, id, klavye, donus, cikis, children }: YayP) {
  const k = useRef<HTMLDivElement>(null), son = useRef(donus); son.current = donus;
  useLayoutEffect(() => { const d = k.current!; if (klavye) d.querySelector<HTMLElement>('.ys:not(:disabled)')?.focus(); return () => { if (d.contains(document.activeElement)) son.current?.()?.focus(); }; }, []);
  // İşi biten daire kendiliğinden toplanır: imleç daireye girip plana geri dönünce plan yeniden açılır
  useEffect(() => { if (!cikis) return; let girdi = false, t: ReturnType<typeof setTimeout> | undefined; const f = (e: PointerEvent) => { if (e.pointerType === 'touch') return; const u = Math.hypot(e.clientX - x, e.clientY - y), ic = (e.target as Element | null)?.closest?.('.yay, .basliklar'); if (ic) { girdi = true; clearTimeout(t); t = undefined; } else if (girdi && !e.buttons && u > R + 36 && !t) t = setTimeout(cikis, 260); }; addEventListener('pointermove', f, { passive: true }); return () => { removeEventListener('pointermove', f); clearTimeout(t); }; }, [x, y, R]);
  return <div ref={k} id={id} class={'yay yay-' + yon} role="group" aria-label={ad} style={{ left: x + 'px', top: y + 'px', '--R': R + 'px' }}><div class="yay-zemin" />{children}</div>;
}
export const YaySec = ({ yon, r, i, n, ikon, ad, on, acik, off, cls = '', children, ...d }: { yon: Yon; r: number; i: number; n: number; ikon?: string; ad: string; on?: () => void; acik?: boolean; off?: boolean; cls?: string; children?: ComponentChildren } & Record<`on${string}`, any>) => <button type="button" class={'ys ' + cls} style={yer(yon, r, i, n)} title={cls ? ad : undefined} aria-label={ad} aria-pressed={acik} disabled={off} onClick={on} {...d}>{children ?? <>{ikon && <Ikon ad={ikon} b={20} />}<span>{ad}</span></>}</button>;

/** Siyah kâğıtta siyah kalem beyaz çizer; düğmesi de öyle görünür */
const goster = (hex: string) => murekkep(hex, KAGIT[app.prefs.paper]);
const say = (v: number) => v.toFixed(v < 10 ? 1 : 0).replace('.', ',').replace(',0', '');
/** Yayın kenarındaki bölüntü: sürüklenen değer ibresi */
function Kadran({ yon, R, v, min, max, adim, on, ad, renk }: { yon: Yon; R: number; v: number; min: number; max: number; adim?: number; on: (v: number) => void; ad: string; renk?: string }) {
  const g = useRef<SVGSVGElement>(null), son = useRef<number | null>(null), S = R + 26, us = adim ? 1 : 2, A = 0.045, tv = (x: number) => A + (1 - 2 * A) * Math.pow((x - min) / (max - min), 1 / us), n = adim ? Math.round((max - min) / adim) : 40, P = (r: number, t: number) => yayNokta(yon, r, t).map((q) => q.toFixed(1)).join(' ');
  const ayarla = (e: PointerEvent) => { const b = g.current!.getBoundingClientRect(), t = yayYeri(yon, e.clientX - b.left - S, e.clientY - b.top - S), k = Math.pow(Math.min(1, Math.max(0, (t - A) / (1 - 2 * A))), us), x = min + k * (max - min), y = adim ? Math.round(x / adim) * adim : Math.round(x * 5) / 5, dis = adim ? y : Math.round(k * n); if (dis !== son.current) { if (son.current !== null) titre(3); son.current = dis; } on(y); };
  const tus = (e: KeyboardEvent) => { const k = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (!k) return; e.preventDefault(); e.stopPropagation(); on(Math.min(max, Math.max(min, Math.round((v + k * (adim ?? 0.4)) * 10) / 10))); };
  const t = tv(Math.min(max, Math.max(min, v))), yol = (a: number, b: number, r: number) => `M${P(r, a)}A${r} ${r} 0 0 ${yon === 'sag' ? 0 : 1} ${P(r, b)}`;
  return <svg ref={g} class="kadran" style={{ left: -S + 'px', top: -S + 'px' }} width={2 * S} height={2 * S} viewBox={`${-S} ${-S} ${2 * S} ${2 * S}`}>
    {Array.from({ length: n + 1 }, (_, i) => { const x = adim ? min + i * adim : 0, q = A + (1 - 2 * A) * (i / n), buyuk = adim ? x % (adim * 2) === 0 : i % 5 === 0; return <g key={i}><path d={`M${P(R - 5, q)}L${P(R - (buyuk ? 14 : 10), q)}`} class={'bolum' + (q <= t + 1e-6 ? ' dolu' : '')} style={adim ? undefined : { strokeWidth: 0.8 + (i / n) * 2.4 }} />{adim && buyuk && yon !== 'alt' && (() => { const [a, b] = yayNokta(yon, R - 23, q); return <text x={a} y={b + 3.5}>{x}</text>; })()}</g>; })}
    <path d={yol(A, Math.max(A + 0.001, t), R - 1)} class="dolgu" style={{ stroke: renk }} /><g class="ibre"><path d={`M${P(R - 18, t)}L${P(R - 1, t)}`} /><circle cx={yayNokta(yon, R - 1, t)[0]} cy={yayNokta(yon, R - 1, t)[1]} r="7" style={{ fill: renk }} /></g>
    <path d={yol(0.005, 0.995, R - 4)} class="tut" role="slider" tabindex={0} aria-label={ad} aria-valuemin={min} aria-valuemax={max} aria-valuenow={v} onKeyDown={tus} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); son.current = null; ayarla(e); }} onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) ayarla(e); }} /></svg>;
}
const Orta = ({ yon, tek, children }: { yon: Yon; tek?: boolean; children: ComponentChildren }) => <div class={'yay-orta o-' + yon + (tek ? ' tek' : '')}>{children}</div>;

/** Kalemin gerçek izi: düğmedeki örnek de tuvaldeki motorla çizilir */
function Iz({ m, w, col, b }: { m: Mod; w: number; col: string; b: number }) {
  const r = useRef<HTMLCanvasElement>(null), h = 24, k = KAGIT[app.prefs.paper], renk = uc(m).carp ? col : murekkep(col, k), hazir = dokuHazir();
  useEffect(() => { const c = r.current!, D = Math.min(3, devicePixelRatio || 1), x = c.getContext('2d')!, pay = 5 + w / 2; c.width = b * D; c.height = h * D; x.setTransform(D, 0, 0, -D, 0, h * D); cizgiBas(x, cizgiYolu(Array.from({ length: 25 }, (_, i) => { const t = i / 24; return { x: pay + (b - 2 * pay) * t, y: h / 2 + (h / 2 - 3 - w / 2) * Math.sin(t * Math.PI * 2 + 0.3) * 0.9, p: 0.3 + 0.55 * Math.sin(t * Math.PI) }; }), w, m), w, m, renk, k.bg, 1, 1, 23); }, [m, w, renk, b, hazir, k]);
  return <canvas ref={r} class="iz" style={{ width: b + 'px', height: h + 'px', background: !!k.koyu === (document.documentElement.dataset.theme === 'dark') ? undefined : k.bg }} aria-hidden="true" />;
}

/* ================= tefrişi plana sürükleme ================= */
/** Sembolü sürükle ya da dokunup plana yerleştir. liste: parmakla kaydırılan panelde sürükleme yönü ayrılır */
export function useTefSur(liste = false) {
  const a = useApp(), ui = useUi(), birakti = useRef(-1e9), sur = useRef<{ id: string; x: number; y: number; on: boolean; pid: number } | null>(null), soluk = (v: boolean) => document.body.classList.toggle('surukle', v);
  return (id: string) => ({
    onPointerDown: (e: PointerEvent) => { if (e.button) return; sur.current = { id, x: e.clientX, y: e.clientY, on: false, pid: e.pointerId }; },
    onPointerMove: (e: PointerEvent) => { const s = sur.current; if (!s || s.pid !== e.pointerId) return; const dx = e.clientX - s.x, dy = e.clientY - s.y; if (!s.on) { if (Math.hypot(dx, dy) < 9) return; if (liste && e.pointerType === 'touch' && (ui.dar ? dy > -Math.abs(dx) : Math.abs(dy) > Math.abs(dx))) { sur.current = null; return; } s.on = true; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); if (!liste || ui.dar) soluk(true); } ui.ed?.dragFrom(s.id, e, 'surukle'); },
    onPointerUp: (e: PointerEvent) => { const s = sur.current; sur.current = null; soluk(false); if (s?.on) { birakti.current = performance.now(); ui.ed?.dragFrom(s.id, e, 'birak'); } },
    onPointerCancel: () => { soluk(false); const s = sur.current; sur.current = null; if (s?.on) ui.ed?.dragFrom(s.id, { clientX: -1, clientY: -1 }, 'iptal'); },
    onClick: () => { if (performance.now() - birakti.current < 400) return; /* sürükleyip bırakınca gelen tıklama */ if (a.readonly) { a.toast(a.prop ? 'Revizyon salt okunur.' : 'Önce bir pafta aç.'); return; }
      if (a.degis && a.sel.size) { const t = item(id)!; a.degistir(a.sel, (f) => { const k = !item(f.f) && !t.sabit && Math.abs(Math.log(f.w / f.d / (t.w / t.d))) < 0.45; return { f: id, w: k ? f.w : t.w, d: k ? f.d : t.d, et: t.ad }; }); a.degis = false; if (ui.dar) ui.ac(null); a.changed('ustte'); return; } a.sel = new Set(); a.place = a.place === id ? null : id; a.tool(a.place ? 'tefris' : 'sec'); if (liste && ui.dar) ui.ac(null); if (!liste) ui.yayAc(null); },
  });
}

/* ================= başlıklar ================= */
const KISA: Record<string, [string, string]> = { Sık: ['Sık', 'yildiz'], Oturma: ['Oturma', 'tefris'], Yemek: ['Yemek', 'yemek'], Yatak: ['Yatak', 'yatak'], Mutfak: ['Mutfak', 'mutfak'], 'Islak hacim': ['Islak', 'islak'], 'Antre ve depo': ['Antre', 'antre'], Ofis: ['Ofis', 'ofis'], 'Dış alan': ['Dış', 'dis'] };
const TKAT = ['Sık', ...KATEGORILER.filter((k) => k !== 'Yapı')], YAPI: [string, string, string][] = [['kapi', 'Kapı', 'kapi'], ['kapi-cift', 'Çift kapı', 'kapi2'], ['kapi-surme', 'Sürme', 'surme'], ['pencere', 'Pencere', 'pencere']], YAPI2: [string, string, string][] = [['kolon', 'Kolon', 'kolon'], ['merdiven', 'Merdiven', 'merdiven'], ['asansor', 'Asansör', 'asansor'], ['donus-150', 'Ø150', 'donus']];
/** Kalemler: araç, ad, simge, örnek izin kalınlığı */
const KALEMLER: [Mod, string, string, number][] = [['kalem', 'Kalem', 'kalem', 2.4], ['kursun', 'Kurşun', 'kursun', 2.6], ['kara', 'Kara kalem', 'kara', 5.5], ['komur', 'Kömür', 'komur', 11], ['firca', 'Fırça', 'firca', 6], ['kece', 'Marker', 'kece', 10], ['sulu', 'Suluboya', 'sulu', 13], ['fosfor', 'Fosforlu', 'fosfor', 10]];
export interface BaslikT { id: string; ad: string; ikon: string; arac: ToolId[]; R: number }
export const BASLIKLAR: BaslikT[] = [
  { id: 'sec', ad: 'Seç', ikon: 'sec', arac: ['sec', 'el', 'kalibre'], R: 128 }, { id: 'ciz', ad: 'Çiz', ikon: 'kalem', arac: KALEMLER.map((k) => k[0]), R: 236 }, { id: 'yapi', ad: 'Yapı', ikon: 'duvar', arac: ['duvar'], R: 212 },
  { id: 'tefris', ad: 'Tefriş', ikon: 'tefris', arac: [], R: 252 }, { id: 'olcu', ad: 'Şekil', ikon: 'olcu', arac: ['cizgi', 'dikdortgen', 'alan', 'olcu', 'not'], R: 178 }, { id: 'silgi', ad: 'Silgi', ikon: 'silgi', arac: ['silgi'], R: 158 }, { id: 'proje', ad: 'Proje', ikon: 'oneri', arac: [], R: 164 },
];
/** Klavye: harf → araç */
export const TUSLAR: Record<string, ToolId> = { k: 'kalem', p: 'kursun', b: 'kara', m: 'kece', u: 'sulu', f: 'fosfor', ç: 'cizgi', c: 'cizgi', d: 'duvar', a: 'alan', o: 'olcu', n: 'not', e: 'silgi', v: 'sec', h: 'el' };
const ALET: Partial<Record<ToolId, [string, string]>> = { ...Object.fromEntries(KALEMLER.slice(1).map(([id, ad, ikon]) => [id, [ad, ikon]])), cizgi: ['Çizgi', 'cizgi'], olcu: ['Ölçü', 'olcu'], el: ['Kaydır', 'el'], not: ['Not', 'yazi'], alan: ['Alan', 'alan'], dikdortgen: ['Dikdörtgen', 'dikdortgen'] };
const KISAYOL: Record<string, string> = { sec: 'V', ciz: 'K', yapi: 'D', tefris: 'T', olcu: 'O', silgi: 'E' };
/** Parmakla kullanılan ekran: hedefler 44 px'e büyür */
const KABA = matchMedia('(pointer: coarse)').matches;
const NESNESIL: [string, string] = ['Nesne sil', 'nesnesil'];
const KALIN: Partial<Record<ToolId, [number, number]>> = { kalem: [0.8, 14], kursun: [0.8, 10], kara: [2, 24], komur: [5, 50], firca: [2, 32], kece: [6, 60], sulu: [10, 120], fosfor: [6, 44], cizgi: [0.8, 12], silgi: [8, 80] };

export function Basliklar() {
  const a = useApp(), ui = useUi(), p = a.prefs, nav = useRef<HTMLElement>(null), yon: Yon = ui.dar ? 'alt' : p.sag ? 'sag' : 'sol', [, ciz] = useState(0), klavye = useRef(false), yapiMi = !!a.place && item(a.place)?.kat === 'Yapı', cizim = !!a.prop && !a.viewRev;
  const aktif = a.place ? (yapiMi ? 'yapi' : 'tefris') : BASLIKLAR.find((b) => b.arac.includes(p.tool))?.id;
  // Pencere boyu ya da tabletin yönü değişince daire başlığını izler
  useEffect(() => { const f = () => ciz((n) => n + 1); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  const bas = (b: BaslikT, e: MouseEvent) => { titre(); klavye.current = e.detail === 0; if (a.kagit && (b.id === 'yapi' || b.id === 'tefris')) { ui.yayAc(null); a.planaCagir(); return; } if (b.id === 'tefris' && innerHeight < 480) { ui.ac(ui.panel === 'tefris' ? null : 'tefris'); return; } if (ui.yay === b.id) { ui.yayAc(null); return; } ui.yayAc(b.id); if (b.arac.length && (aktif !== b.id || a.place)) { const s = p.son[b.id]; a.tool(s && b.arac.includes(s) ? s : b.arac[0]); } };
  // Başlığın son aracı hatırlanır: bir dahaki dokunuşta doğrudan o gelir
  useEffect(() => { const b = BASLIKLAR.find((x) => x.arac.includes(p.tool)); if (b && b.arac.length > 1 && p.tool !== 'kalibre' && p.tool !== 'el' && p.son[b.id] !== p.tool) a.setPrefs({ son: { ...p.son, [b.id]: p.tool } }); }, [p.tool]);
  const acik = BASLIKLAR.find((b) => b.id === ui.yay), o = (() => {
    const n = acik && nav.current, d = n && n.querySelector<HTMLElement>(`[data-b="${acik.id}"]`); if (!n || !d) return null; const N = n.getBoundingClientRect(), D = d.getBoundingClientRect(), W = innerWidth, H = innerHeight;
    if (yon === 'alt') { const R = Math.min(acik.id === 'tefris' ? 186 : acik.R, W / 2 - 6, N.top - 60); return { R, y: N.top - 4, x: Math.min(W - R - 6, Math.max(R + 6, (D.left + D.right) / 2)) }; }
    const R = Math.min(acik.R + (KABA && acik.id === 'ciz' ? 24 : 0), H / 2 - 8); return { R, x: yon === 'sol' ? N.right + 5 : N.left - 5, y: Math.max(R + 8, Math.min(H - R - 8, Math.max(R + 70, (D.top + D.bottom) / 2))) };
  })();
  // Mercek açık başlığın, yoksa etkin aracın altında durur
  const sira = BASLIKLAR.findIndex((b) => b.id === (ui.yay ?? aktif)), n = ui.dar && p.sag ? 6 - sira : sira;
  return <><nav ref={nav} class={'basliklar yuzen' + (p.yazili ? ' yazili' : '')} aria-label="Ana başlıklar"><em class={'mercek' + (ui.yay ? ' dolu' : '') + (sira < 0 ? ' yok' : '')} style={{ '--n': String(Math.max(0, n)) }} aria-hidden="true" />{BASLIKLAR.map((b) => { const t = b.id === 'silgi' && p.silNesne ? NESNESIL : b.id === aktif && ALET[p.tool] && !a.place ? ALET[p.tool]! : null, on = b.id === aktif; return <button key={b.id} type="button" data-b={b.id} class={'bs' + (on ? ' on' : '') + (ui.yay === b.id ? ' acik' : '')} aria-expanded={ui.yay === b.id} aria-controls={ui.yay === b.id ? 'yay' : undefined} aria-label={b.ad} data-ad={ui.dar ? undefined : (t?.[0] ?? b.ad) + (KISAYOL[b.id] ? '  ' + KISAYOL[b.id] : '')} disabled={!cizim && b.id !== 'proje' && b.id !== 'sec'} onClick={(e) => bas(b, e)}><Ikon ad={t?.[1] ?? b.ikon} b={21} />{p.yazili && <span>{t?.[0] ?? b.ad}</span>}{b.id === 'ciz' && <i style={{ background: goster(p.renk[p.tool] ?? p.renk[p.son.ciz ?? 'kalem'] ?? p.col) }} />}</button>; })}</nav>
    {acik && o && <Yay yon={yon} R={o.R} x={o.x} y={o.y} ad={acik.ad} key={acik.id} id="yay" klavye={klavye.current} donus={() => nav.current?.querySelector<HTMLElement>(`[data-b="${acik.id}"]`)} cikis={() => ui.yayAc(null)}><Icerik b={acik.id} yon={yon} R={o.R} /></Yay>}</>;
}

function Icerik({ b, yon, R }: { b: string; yon: Yon; R: number }) {
  const a = useApp(), ui = useUi(), p = a.prefs, sur = useTefSur(), kapat = () => ui.yayAc(null), arac = (t: ToolId, x: Partial<typeof p> = {}) => () => { a.tool(t); if (Object.keys(x).length) a.setPrefs(x); }, S = { yon };
  const kalin = (t: ToolId) => { const k = KALIN[t]; return k && <Kadran yon={yon} R={R} v={p.w[t]} min={k[0]} max={k[1]} ad="Kalınlık" renk={t === 'silgi' ? undefined : goster(p.col)} on={(v) => a.setPrefs({ w: { ...p.w, [t]: v } })} />; };
  if (b === 'sec') return <><YaySec {...S} r={R * 0.66} i={0} n={3} ikon="sec" ad="Seç" acik={p.tool === 'sec' && !a.place} on={() => { a.tool('sec'); kapat(); }} /><YaySec {...S} r={R * 0.66} i={1} n={3} ikon="el" ad="Kaydır" acik={p.tool === 'el'} on={() => { a.tool('el'); kapat(); }} /><YaySec {...S} r={R * 0.66} i={2} n={3} ikon="tumu" ad="Tümü" off={a.readonly || (a.uc && !a.kagit)} on={() => { a.tool('sec'); a.sel = new Set(a.visible().filter((x) => a.editable(x) && x.k !== 'img').map((x) => x.id)); a.changed('ustte'); kapat(); }} /></>;
  if (b === 'ciz') {
    const t = KALIN[p.tool] && p.renk[p.tool] ? p.tool : 'kalem', ic = yon === 'alt' ? 96 : 118, takim = TAKIMLAR.find((x) => x.id === p.takim), renkler = takim?.r ?? p.ozel.map((hex) => ({ ad: hex, hex })), sira = [...TAKIMLAR.map((x) => x.id), 'kendi'], sonraki = sira[(sira.indexOf(takim?.id ?? 'kendi') + 1) % sira.length], ornek = TAKIMLAR.find((x) => x.id === sonraki)?.r.map((x) => x.hex) ?? p.ozel, n = Math.max(9, renkler.length + (takim ? 1 : 2));
    const sec = (hex: string) => { if (!p.renk[p.tool]) a.tool('kalem'); a.renkSec(hex); };
    return <>{kalin(t)}{KALEMLER.map(([id, ad, , w], i) => <YaySec {...S} key={id} cls="kal" r={R - (yon === 'alt' ? 45 : 58)} i={i} n={KALEMLER.length} ad={ad} acik={p.tool === id && !a.place} on={arac(id)}><Iz m={id} w={w} col={p.renk[id]!} b={yon === 'alt' ? 42 : 52} /><span>{ad}</span></YaySec>)}
      {renkler.map((c, i) => <YaySec {...S} key={p.takim + c.hex} cls="renk" r={R - ic} i={i} n={n} ad={c.ad} acik={p.col === c.hex} on={() => sec(c.hex)}><i style={{ background: goster(c.hex) }} /></YaySec>)}
      {!takim && <label class="ys renk ekle" style={yer(yon, R - ic, renkler.length, n)} title="Renk ekle"><Ikon ad="arti" b={18} /><input type="color" aria-label="Renk ekle" value={p.col} onChange={(e) => { const hex = e.currentTarget.value.toUpperCase(); a.setPrefs({ ozel: [...p.ozel.filter((x) => x !== hex), hex].slice(-8) }); sec(hex); }} /></label>}
      <YaySec {...S} cls="renk takim" r={R - ic} i={n - 1} n={n} ad={`Renk takımı: ${TAKIMLAR.find((x) => x.id === sonraki)?.ad ?? 'Kendi renklerim'}`} on={() => a.setPrefs({ takim: sonraki })}>{ornek.length ? <i>{[0, 2, 4, 6].map((k) => <b key={k} style={{ background: goster(ornek[k % ornek.length]) }} />)}</i> : <Ikon ad="arti" b={16} />}</YaySec>
      <Orta yon={yon}><b>{say(p.w[t])}</b><small>{takim?.ad ?? 'Kendi'}</small></Orta></>;
  }
  if (b === 'yapi') { const dis = R - (yon === 'alt' ? 54 : 66); return <><Kadran yon={yon} R={R} v={p.wallT} min={5} max={50} adim={5} ad="Duvar kalınlığı, cm" on={(v) => { a.setPrefs({ wallT: v }); if (p.tool !== 'duvar') a.tool('duvar'); }} />
    <YaySec {...S} r={dis} i={0} n={5} ikon="duvar" ad="Duvar" acik={p.tool === 'duvar'} on={arac('duvar')} />{YAPI.map(([id, ad, ikon], i) => <YaySec {...S} key={id} r={dis} i={i + 1} n={5} ikon={ikon} ad={ad} acik={a.place === id} {...sur(id)} />)}
    {R < 185 && yon !== 'alt' ? <YaySec {...S} r={R - 122} i={1} n={3} ikon="arti" ad="Diğer" on={() => { ui.tefKatSec('Yapı'); ui.ac('tefris'); }} /> : YAPI2.map(([id, ad, ikon], i) => <YaySec {...S} key={id} r={yon === 'alt' ? R - 105 : R - 128} i={i} n={4} ikon={ikon} ad={ad} acik={a.place === id} {...sur(id)} />)}<Orta yon={yon} tek><b>{p.wallT}</b><small>cm</small></Orta></>; }
  if (b === 'tefris') return <TefYay yon={yon} R={R} sur={sur} />;
  if (b === 'olcu') { const l: [ToolId, string, string, boolean?][] = [['cizgi', 'Çizgi', 'cizgi', false], ['cizgi', 'Kesik', 'kesik', true], ['dikdortgen', 'Dikdörtgen', 'dikdortgen'], ['alan', 'Alan', 'alan'], ['olcu', 'Ölçü', 'olcu'], ['not', 'Not', 'yazi']]; return <>{p.tool === 'cizgi' && kalin('cizgi')}{l.map(([id, ad, ikon, dash], i) => <YaySec {...S} key={ad} r={R - 58} i={i} n={l.length} ikon={ikon} ad={ad} acik={p.tool === id && (dash === undefined || p.dash === dash)} on={() => { a.tool(id); if (dash !== undefined) a.setPrefs({ dash }); else kapat(); }} />)}{p.tool === 'cizgi' && <Orta yon={yon}><b>{say(p.w.cizgi)}</b></Orta>}</>; }
  if (b === 'silgi') return <>{p.silNesne ? null : kalin('silgi')}<YaySec {...S} r={R - 58} i={0} n={4} ikon="nesnesil" ad="Nesne sil" acik={p.silNesne} on={() => { a.setPrefs({ silNesne: true }); kapat(); }} />{[12, 26, 54].map((w, i) => <YaySec {...S} key={w} cls="boy" r={R - 58} i={i + 1} n={4} ad={['İnce silgi', 'Orta silgi', 'Geniş silgi'][i]} acik={!p.silNesne && p.w.silgi === w} on={() => a.setPrefs({ silNesne: false, w: { ...p.w, silgi: w } })}><i style={{ width: [10, 18, 30][i] + 'px', height: [10, 18, 30][i] + 'px' }} /></YaySec>)}{!p.silNesne && <Orta yon={yon}><b>{say(p.w.silgi)}</b></Orta>}</>;
  const git = (f: () => void) => () => { kapat(); f(); };
  return <>{([['oneri', 'Öneriler', () => ui.ac('oneri'), false], ['revizyon', 'Revizyon', () => ui.ac('revizyon'), !a.prop], ['kopya', 'Çoğalt', () => void a.duplicate(), !a.prop], ['ice', 'Dosya aç', () => ui.dosyaSec(), false], ['disa', 'Dışa aktar', () => ui.pen('cikti'), !a.prop], ['ayar', 'Ayarlar', () => ui.pen('ayar'), false]] as [string, string, () => void, boolean][]).map(([ikon, ad, f, off], i) => <YaySec {...S} key={ad} r={R * 0.7} i={i} n={6} ikon={ikon} ad={ad} off={off} on={git(f)} />)}</>;
}

/** Tefriş: iç yayda oda, dış yayda o odanın sembolleri. Sembol doğrudan plana sürüklenir. */
function TefYay({ yon, R, sur }: { yon: Yon; R: number; sur: ReturnType<typeof useTefSur> }) {
  const a = useApp(), ui = useUi(), k = ui.tefKat, l = useMemo(() => (k === 'Sık' ? a.prefs.fav.map(item).filter((x): x is Item => !!x) : araTefris('', k)).slice(0, 10), [k, a.prefs.fav]), dar = yon === 'alt';
  return <>{TKAT.map((x, i) => <YaySec yon={yon} key={x} cls="oda genis" r={dar ? R - 46 : R - 118} i={i} n={TKAT.length} ad={x} acik={!dar && x === k} on={() => { ui.tefKatSec(x); if (dar) { ui.yayAc(null); ui.ac('tefris'); } }}><Ikon ad={KISA[x][1]} b={19} /><span>{KISA[x][0]}</span></YaySec>)}
    {!dar && l.map((t, i) => <YaySec yon={yon} key={t.id} cls="tef-y" r={R - 46} i={i} n={Math.max(l.length, 5)} ad={`${t.ad}, ${t.w} × ${t.d} cm`} acik={a.place === t.id} {...sur(t.id)}><Sembol id={t.id} b={l.length > 7 ? 38 : 46} /><span>{t.ad}</span></YaySec>)}
    <Orta yon={yon}><button type="button" class="ara-d" aria-label="Tefriş ara" title="Tefriş ara (T)" onClick={() => { ui.yayAc(null); ui.ac('tefris'); }}><Ikon ad="ara" b={20} />{!dar && <small>{KISA[k]?.[0]}</small>}</button></Orta></>;
}

/** Kapanınca da yerini koruyan küçük durum: çizim sürerken görünür düğmeler */
export function PolyCubuk() { const ui = useUi(); useApp(); if (!ui.ed?.poly) return null; return <div class="poly yuzen"><button class="d" onClick={() => ui.ed!.polyGeri()}><Ikon ad="gerial" b={18} />Son nokta</button><button class="d ana" onClick={() => ui.ed!.bitir()}>Bitir</button></div>; }
