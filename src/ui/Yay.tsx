/** Başlık şeridi ve başlıktan açılan buzlu daire. Daire tamdır; bir bölümü şeridin altından ekranın dışına taşar.
 *  Kenarı iletki gibi bölünür: kalınlık orada ayarlanır, örneği ortada gerçek boyuyla görünür. */
import type { ComponentChildren } from 'preact';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { app, type ToolId } from '../app';
import { dokuHazir } from '../canvas/doku';
import { cizgiBas, cizgiYolu, uc, type Mod } from '../canvas/murekkep';
import { KAGIT, murekkep } from '../canvas/render';
import { araTefris, item, KATEGORILER, type Item } from '../core/tefris';
import { RENKLER, renkAdi } from '../core/types';
import { Ikon } from './ikon';
import { Sembol, titre, useApp, useUi } from './parca';

/** Hangi kenardan açıldığı: sol → sağa doğru, sag → sola doğru, alt → yukarı doğru */
export type Yon = 'sol' | 'sag' | 'alt';
/** t: 0 yayın başı (üst ya da sol), 1 sonu */
export const yayNokta = (y: Yon, r: number, t: number): [number, number] => { const q = t * Math.PI; return y === 'alt' ? [-r * Math.cos(q), -r * Math.sin(q)] : [(y === 'sol' ? 1 : -1) * r * Math.sin(q), -r * Math.cos(q)]; };
export const yayYeri = (y: Yon, x: number, d: number) => { const q = y === 'alt' ? Math.atan2(-d, -x) : Math.atan2(y === 'sol' ? x : -x, -d); return (q < 0 ? (q < -Math.PI / 2 ? Math.PI : 0) : q) / Math.PI; };
/** Halka ekrandan büyükse yalnız ekranda kalan yayı kullanılır. sinir: merkezden ekran kenarına, kenar boyunca */
const kirp = (r: number, sinir = Infinity) => (r > sinir ? Math.acos(sinir / r) / Math.PI : 0);
const yer = (y: Yon, r: number, i: number, n: number, sinir?: number, pay = 0.02): Record<string, string> => { const k = kirp(r, sinir), [a, b] = yayNokta(y, r, k + (1 - 2 * k) * (pay + ((i + 0.5) / n) * (1 - 2 * pay))).map((q) => q.toFixed(1) + 'px'); return { left: a, top: b, '--x': a, '--y': b, '--i': String(i) }; };

/* ================= daire ================= */
interface YayP { yon: Yon; R: number; ad: string; x: number; y: number; id?: string; /** klavyeyle açıldıysa odak içeri girer, kapanınca düğmesine döner */ klavye?: boolean; donus?: () => HTMLElement | null | undefined; children: ComponentChildren }
/** Açılan daire tuvale dokunana, Esc'e ya da başka başlığa basana kadar durur */
export function Yay({ yon, R, ad, x, y, id, klavye, donus, children }: YayP) {
  const k = useRef<HTMLDivElement>(null), son = useRef(donus); son.current = donus;
  useLayoutEffect(() => { const d = k.current!; if (klavye) d.querySelector<HTMLElement>('.ys:not(:disabled)')?.focus(); return () => { if (d.contains(document.activeElement)) son.current?.()?.focus(); }; }, []);
  return <div ref={k} id={id} class={'yay yay-' + yon} role="group" aria-label={ad} style={{ left: x + 'px', top: y + 'px', '--R': R + 'px' }}><div class="yay-zemin" />{children}</div>;
}
export const YaySec = ({ yon, r, i, n, sinir, ikon, ad, on, acik, off, cls = '', children, ...d }: { yon: Yon; r: number; i: number; n: number; sinir?: number; ikon?: string; ad: string; on?: () => void; acik?: boolean; off?: boolean; cls?: string; children?: ComponentChildren } & Record<`on${string}`, any>) => <button type="button" class={'ys ' + cls} style={yer(yon, r, i, n, sinir)} title={cls ? ad : undefined} aria-label={ad} aria-pressed={acik} disabled={off} onClick={on} {...d}>{children ?? <>{ikon && <Ikon ad={ikon} b={20} />}<span>{ad}</span></>}</button>;

/** Siyah kâğıtta siyah kalem beyaz çizer; düğmesi de öyle görünür */
const goster = (hex: string) => murekkep(hex, KAGIT[app.prefs.paper]);
const say = (v: number) => v.toFixed(v < 10 ? 1 : 0).replace('.', ',').replace(',0', '');
/** Yayın kenarındaki bölüntü: sürüklenen değer ibresi */
function Kadran({ yon, R, sinir, v, min, max, adim, on, tut, ad, renk }: { yon: Yon; R: number; sinir?: number; v: number; min: number; max: number; adim?: number; on: (v: number) => void; /** ayar sürüyor: ortadaki örnek büyür */ tut?: (v: boolean) => void; ad: string; renk?: string }) {
  const g = useRef<SVGSVGElement>(null), son = useRef<number | null>(null), S = R + 26, us = adim ? 1 : 2, A = Math.max(0.045, kirp(R, sinir) + 0.01), sure = useRef<ReturnType<typeof setTimeout>>(undefined), tv = (x: number) => A + (1 - 2 * A) * Math.pow((x - min) / (max - min), 1 / us), n = adim ? Math.round((max - min) / adim) : 40, P = (r: number, t: number) => yayNokta(yon, r, t).map((q) => q.toFixed(1)).join(' ');
  const ayarla = (e: PointerEvent) => { const b = g.current!.getBoundingClientRect(), t = yayYeri(yon, e.clientX - b.left - S, e.clientY - b.top - S), k = Math.pow(Math.min(1, Math.max(0, (t - A) / (1 - 2 * A))), us), x = min + k * (max - min), y = adim ? Math.round(x / adim) * adim : Math.round(x * 5) / 5, dis = adim ? y : Math.round(k * n); if (dis !== son.current) { if (son.current !== null) titre(3); son.current = dis; } on(y); };
  const tus = (e: KeyboardEvent) => { const k = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (!k) return; e.preventDefault(); e.stopPropagation(); tut?.(true); clearTimeout(sure.current); sure.current = setTimeout(() => tut?.(false), 900); on(Math.min(max, Math.max(min, Math.round((v + k * (adim ?? 0.4)) * 10) / 10))); };
  useEffect(() => () => clearTimeout(sure.current), []);
  const t = tv(Math.min(max, Math.max(min, v))), yol = (a: number, b: number, r: number) => `M${P(r, a)}A${r} ${r} 0 0 ${yon === 'sag' ? 0 : 1} ${P(r, b)}`;
  return <svg ref={g} class="kadran" style={{ left: -S + 'px', top: -S + 'px' }} width={2 * S} height={2 * S} viewBox={`${-S} ${-S} ${2 * S} ${2 * S}`}>
    {Array.from({ length: n + 1 }, (_, i) => { const x = adim ? min + i * adim : 0, q = A + (1 - 2 * A) * (i / n), buyuk = adim ? x % (adim * 2) === 0 : i % 5 === 0; return <g key={i}><path d={`M${P(R - 5, q)}L${P(R - (buyuk ? 14 : 10), q)}`} class={'bolum' + (q <= t + 1e-6 ? ' dolu' : '')} style={adim ? undefined : { strokeWidth: 0.8 + (i / n) * 2.4 }} />{adim && buyuk && yon !== 'alt' && (() => { const [a, b] = yayNokta(yon, R - 23, q); return <text x={a} y={b + 3.5}>{x}</text>; })()}</g>; })}
    <path d={yol(A, Math.max(A + 0.001, t), R - 1)} class="dolgu" style={{ stroke: renk }} /><g class="ibre"><path d={`M${P(R - 18, t)}L${P(R - 1, t)}`} /><circle cx={yayNokta(yon, R - 1, t)[0]} cy={yayNokta(yon, R - 1, t)[1]} r="7" style={{ fill: renk }} /></g>
    <path d={yol(A - 0.04, 1.04 - A, R - 4)} class="tut" role="slider" tabindex={0} aria-label={ad} aria-valuemin={min} aria-valuemax={max} aria-valuenow={v} onKeyDown={tus} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); son.current = null; clearTimeout(sure.current); tut?.(true); ayarla(e); }} onLostPointerCapture={() => tut?.(false)} onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) ayarla(e); }} /></svg>;
}
const Orta = ({ yon, tek, children }: { yon: Yon; tek?: boolean; children: ComponentChildren }) => <div class={'yay-orta o-' + yon + (tek ? ' tek' : '')}>{children}</div>;

/** Kalemin gerçek izi: düğmedeki örnek de tuvaldeki motorla çizilir */
function Iz({ m, w, col, b }: { m: Mod; w: number; col: string; b: number }) {
  const r = useRef<HTMLCanvasElement>(null), h = 24, k = KAGIT[app.prefs.paper], renk = uc(m).carp ? col : murekkep(col, k), hazir = dokuHazir();
  useEffect(() => { const c = r.current!, D = Math.min(3, devicePixelRatio || 1), x = c.getContext('2d')!, pay = 5 + w / 2; c.width = b * D; c.height = h * D; x.setTransform(D, 0, 0, -D, 0, h * D); cizgiBas(x, cizgiYolu(Array.from({ length: 25 }, (_, i) => { const t = i / 24; return { x: pay + (b - 2 * pay) * t, y: h / 2 + (h / 2 - 3 - w / 2) * Math.sin(t * Math.PI * 2 + 0.3) * 0.9, p: 0.3 + 0.55 * Math.sin(t * Math.PI) }; }), w, m), w, m, renk, k.bg, 1, 1, 23); }, [m, w, renk, b, hazir, k]);
  return <canvas ref={r} class="iz" style={{ width: b + 'px', height: h + 'px', background: !!k.koyu === (document.documentElement.dataset.theme === 'dark') ? undefined : k.bg }} aria-hidden="true" />;
}

/** Kalınlığın örneği: elindeki kalemin izi, planda çıkacağı boyda. Ayar sürerken büyür, dairenin içini kaplar. */
type OrnekP = { yon: Yon; /** ortadaki boşluğun yarıçapı */ ic: number; R: number; sinir?: number; tip: Mod | 'cizgi' | 'silgi' | 'duvar'; w: number; col?: string; buyuk: boolean; deger: string; ad?: string; dash?: boolean };
function Ornek({ yon, ic, R, sinir = Infinity, tip, w, col = '#1E1E1E', buyuk, deger, ad, dash }: OrnekP) {
  const r = useRef<HTMLCanvasElement>(null), ui = useUi(), k = KAGIT[app.prefs.paper], alt = yon === 'alt', z = ui.ed?.cam.z ?? 1, px = Math.max(tip === 'duvar' ? w * z : w, 0.8), hazir = dokuHazir();
  const b = Math.round(buyuk ? (alt ? 2 * Math.min(R, sinir) - 56 : R - 52) : alt ? ic * 1.25 : ic * 0.92 - 4), h = Math.round(buyuk ? Math.min(alt ? R * 0.72 : R * 1.1, px * 1.35 + 90) : Math.min(alt ? ic * 0.52 : ic * 0.8, Math.max(34, px + 22)));
  const m: Mod | null = tip === 'cizgi' || tip === 'silgi' || tip === 'duvar' ? null : tip, renk = m && uc(m).carp ? col : murekkep(col, k);
  useEffect(() => {
    const c = r.current!, D = Math.min(3, devicePixelRatio || 1), x = c.getContext('2d')!; c.width = b * D; c.height = h * D; x.setTransform(D, 0, 0, -D, 0, h * D);
    if (m) { const pay = Math.min(b * 0.24, 6 + px * 0.4), A = Math.max(3, Math.min(h / 2 - 4 - px * 0.68, b * 0.13)); cizgiBas(x, cizgiYolu(Array.from({ length: 49 }, (_, i) => { const t = i / 48; return { x: pay + (b - 2 * pay) * t, y: h / 2 + A * Math.sin(t * Math.PI * 2 + 0.3), p: 0.18 + 0.67 * Math.sin(t * Math.PI) }; }), px, m), px, m, renk, k.bg, 1, 1, 23); return; }
    x.lineCap = 'round'; if (tip === 'silgi') { x.strokeStyle = k.soft; x.lineWidth = 1.4; x.beginPath(); x.arc(b / 2, h / 2, Math.min(px / 2, Math.min(b, h) / 2 - 1), 0, 7); x.stroke(); return; }
    x.strokeStyle = renk; x.lineWidth = px; if (tip === 'duvar') x.lineCap = 'butt'; if (dash) x.setLineDash([4 * px + 8 * z, 3 * px + 6 * z]); const p = tip === 'duvar' ? 0 : 4 + px / 2; x.beginPath(); x.moveTo(p, h / 2); x.lineTo(b - p, h / 2); x.stroke();
  }, [m, tip, px, renk, b, h, dash, z, hazir, k]);
  const X = alt ? 0 : (yon === 'sag' ? -1 : 1) * (buyuk ? 14 + b / 2 : ic * 0.47), Y = alt ? -(buyuk ? R * 0.52 : ic * 0.6) : 0, yaz = alt ? -(buyuk ? 26 : ic * 0.2) : -(h / 2 + (buyuk ? 20 : 15));
  return <div class={'ornek' + (buyuk ? ' buyuk' : '')} aria-hidden="true"><canvas ref={r} style={{ width: b + 'px', height: h + 'px', left: X + 'px', top: Y + 'px' }} /><b style={{ left: (alt && ad && !buyuk ? X - ic * 0.42 : X) + 'px', top: yaz + 'px' }}>{deger}</b>{ad && !buyuk && <small style={alt ? { left: X + ic * 0.14 + 'px', top: yaz + 'px', width: ic * 0.95 + 'px' } : { left: X + 'px', top: h / 2 + 17 + 'px', width: ic * 0.84 + 'px' }}>{ad}</small>}</div>;
}

/** Bütün renkler bir arada: her dilim bir renk ailesi, dıştan içe koyudan açığa. Üstünde kaydırınca renk canlı değişir. */
const KENDI = 7, ARA = 0.3;
function Kartela({ yon, dis, ic, col, ozel, on, ekle }: { yon: Yon; dis: number; ic: number; col: string; ozel: string[]; on: (hex: string) => void; ekle: (hex: string) => void }) {
  const g = useRef<SVGGElement>(null), F = RENKLER.length, h = (dis - ic) / 4, kendi = [...ozel].reverse().slice(0, KENDI), U = F + ARA + Math.ceil((kendi.length + 1) / 4), T = (u: number) => 0.012 + (u / U) * 0.976, son = useRef('');
  const P = (r: number, t: number) => yayNokta(yon, r, t).map((q) => q.toFixed(2)).join(' '), yon_ = yon === 'sag' ? 0 : 1;
  /** bosluk: hücre kenarından içeri pay; köşeler çevre çizgisiyle yuvarlanır */
  const hucre = (u: number, j: number, bosluk: number) => { const r2 = dis - j * h - bosluk, r1 = dis - (j + 1) * h + bosluk, k = (r: number) => bosluk / (Math.PI * r), a = T(u), b = T(u + 1); return `M${P(r2, a + k(r2))}A${r2} ${r2} 0 0 ${yon_} ${P(r2, b - k(r2))}L${P(r1, b - k(r1))}A${r1} ${r1} 0 0 ${1 - yon_} ${P(r1, a + k(r1))}Z`; };
  const l = [...RENKLER.flatMap((s, u) => s.map((c, j) => ({ ...c, u, j }))), ...kendi.map((hex, i) => ({ ad: hex, hex, u: F + ARA + Math.floor((i + 1) / 4), j: (i + 1) % 4 }))], sec = l.find((c) => c.hex === col), odak = sec ?? l[0];
  const bul = (e: PointerEvent) => { const b = g.current!.ownerSVGElement!.getBoundingClientRect(), x = e.clientX - b.left - dis - 6, y = e.clientY - b.top - dis - 6, u = ((yayYeri(yon, x, y) - 0.012) / 0.976) * U, j = Math.min(3, Math.max(0, Math.floor((dis - Math.hypot(x, y)) / h))), s = u < F + ARA / 2 ? Math.min(F - 1, Math.max(0, Math.floor(u))) : F + ARA + Math.min(Math.ceil(U - F - ARA) - 1, Math.max(0, Math.floor(u - F - ARA))); return l.find((c) => c.j === j && Math.abs(c.u - s) < 0.01); };
  const ver = (e: PointerEvent) => { const c = bul(e); if (!c || c.hex === son.current) return; if (son.current) titre(3); son.current = c.hex; on(c.hex); };
  const tus = (e: KeyboardEvent) => { const d = ({ ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, 1], ArrowRight: [0, -1] } as Record<string, [number, number]>)[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); const n = l.find((c) => c.j === odak.j + d[1] && Math.abs(c.u - odak.u - d[0]) < 0.4); if (n) { on(n.hex); g.current!.querySelector<SVGElement>(`[data-h="${n.hex}"]`)?.focus(); } };
  const S = dis + 6;
  return <><svg class="kartela" style={{ left: -S + 'px', top: -S + 'px' }} width={2 * S} height={2 * S} viewBox={`${-S} ${-S} ${2 * S} ${2 * S}`}>
    <g ref={g} role="radiogroup" aria-label="Renkler" onKeyDown={tus} onPointerDown={(e) => { if (e.button) return; g.current!.setPointerCapture(e.pointerId); son.current = ''; ver(e); }} onPointerMove={(e) => { if (g.current!.hasPointerCapture(e.pointerId)) ver(e); }}>
      {l.map((c) => <path key={c.hex} d={hucre(c.u, c.j, 4.5)} data-h={c.hex} role="radio" aria-label={c.ad} aria-checked={c === sec} tabindex={c === odak ? 0 : -1} style={{ fill: goster(c.hex), stroke: goster(c.hex) }}><title>{c.ad}</title></path>)}</g>
    {sec && <g class="secili-renk" key={sec.hex}><path d={hucre(sec.u, sec.j, -0.5)} class="cevre" /><path d={hucre(sec.u, sec.j, -0.5)} style={{ fill: goster(sec.hex) }} /></g>}</svg>
    <label class="ys renk ekle" style={(() => { const [a, b] = yayNokta(yon, dis - h / 2, T(F + ARA + 0.5)); return { left: a + 'px', top: b + 'px', '--x': a + 'px', '--y': b + 'px', '--i': '14' }; })()} title="Kendi rengini ekle"><Ikon ad="arti" b={18} /><input type="color" aria-label="Renk ekle" value={col} onChange={(e) => ekle(e.currentTarget.value.toUpperCase())} /></label></>;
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
      if (a.degis && a.sel.size) { const t = item(id)!; a.degistir(a.sel, (f) => { const k = !item(f.f) && !t.sabit && Math.abs(Math.log(f.w / f.d / (t.w / t.d))) < 0.45; return { f: id, w: k ? f.w : t.w, d: k ? f.d : t.d, et: t.ad }; }); a.degis = false; if (ui.dar) ui.ac(null); a.changed('ustte'); return; } a.sel = new Set(); a.place = a.place === id ? null : id; a.tool(a.place ? 'tefris' : 'sec'); if (liste && ui.dar) ui.ac(null); },
  });
}

/* ================= başlıklar ================= */
const KISA: Record<string, [string, string]> = { Sık: ['Sık', 'yildiz'], Oturma: ['Oturma', 'tefris'], Yemek: ['Yemek', 'yemek'], Yatak: ['Yatak', 'yatak'], Mutfak: ['Mutfak', 'mutfak'], 'Islak hacim': ['Islak', 'islak'], 'Antre ve depo': ['Antre', 'antre'], Ofis: ['Ofis', 'ofis'], 'Dış alan': ['Dış', 'dis'], 'İnsan ve ağaç': ['Ağaç', 'agac'], Siluet: ['Siluet', 'insan'] };
const TKAT = ['Sık', ...KATEGORILER.filter((k) => k !== 'Yapı')], YAPI: [string, string, string][] = [['kapi', 'Kapı', 'kapi'], ['kapi-cift', 'Çift kapı', 'kapi2'], ['kapi-surme', 'Sürme', 'surme'], ['pencere', 'Pencere', 'pencere']], YAPI2: [string, string, string][] = [['kolon', 'Kolon', 'kolon'], ['merdiven', 'Merdiven', 'merdiven'], ['asansor', 'Asansör', 'asansor'], ['donus-150', 'Ø150', 'donus']];
/** Kalemler: araç, ad, simge, örnek izin kalınlığı */
const KALEMLER: [Mod, string, string, number][] = [['kalem', 'Kalem', 'kalem', 2.4], ['kursun', 'Kurşun', 'kursun', 2.6], ['kara', 'Kara kalem', 'kara', 5.5], ['komur', 'Kömür', 'komur', 11], ['firca', 'Fırça', 'firca', 6], ['kece', 'Marker', 'kece', 10], ['sulu', 'Suluboya', 'sulu', 13], ['fosfor', 'Fosforlu', 'fosfor', 10]];
export interface BaslikT { id: string; ad: string; ikon: string; arac: ToolId[]; R: number }
export const BASLIKLAR: BaslikT[] = [
  { id: 'sec', ad: 'Seç', ikon: 'sec', arac: ['sec', 'el', 'kalibre'], R: 146 }, { id: 'ciz', ad: 'Çiz', ikon: 'kalem', arac: KALEMLER.map((k) => k[0]), R: 236 }, { id: 'yapi', ad: 'Yapı', ikon: 'duvar', arac: ['duvar'], R: 212 },
  { id: 'tefris', ad: 'Tefriş', ikon: 'tefris', arac: [], R: 252 }, { id: 'olcu', ad: 'Şekil', ikon: 'olcu', arac: ['cizgi', 'dikdortgen', 'alan', 'olcu', 'not'], R: 178 }, { id: 'silgi', ad: 'Silgi', ikon: 'silgi', arac: ['silgi'], R: 158 }, { id: 'proje', ad: 'Proje', ikon: 'oneri', arac: [], R: 164 },
];
/** Klavye: harf → araç */
export const TUSLAR: Record<string, ToolId> = { k: 'kalem', p: 'kursun', b: 'kara', m: 'kece', u: 'sulu', f: 'fosfor', ç: 'cizgi', c: 'cizgi', d: 'duvar', a: 'alan', o: 'olcu', n: 'not', e: 'silgi', v: 'sec', h: 'el' };
const ALET: Partial<Record<ToolId, [string, string]>> = { ...Object.fromEntries(KALEMLER.slice(1).map(([id, ad, ikon]) => [id, [ad, ikon]])), cizgi: ['Çizgi', 'cizgi'], olcu: ['Ölçü', 'olcu'], el: ['Kaydır', 'el'], not: ['Not', 'yazi'], alan: ['Alan', 'alan'], dikdortgen: ['Dikdörtgen', 'dikdortgen'] };
const KISAYOL: Record<string, string> = { sec: 'V', ciz: 'K', yapi: 'D', tefris: 'T', olcu: 'O', silgi: 'E' };
/** Parmakla kullanılan ekran: hedefler 44 px'e büyür */
const KABA = matchMedia('(pointer: coarse)').matches;
const NESNESIL: [string, string] = ['Nesne sil', 'nesnesil'], KEMENT: [string, string] = ['Kement', 'kement'];
const KALIN: Partial<Record<ToolId, [number, number]>> = { kalem: [0.8, 14], kursun: [0.8, 10], kara: [2, 24], komur: [5, 50], firca: [2, 32], kece: [6, 60], sulu: [10, 120], fosfor: [6, 44], cizgi: [0.8, 12], silgi: [8, 80] };

/** Kalem dairesi, dıştan içe: kadran, kalemler, renkler, örnek. PAY: kadran ile kalemlerin eni */
const PAY = (dar: boolean) => (dar ? 74 : 88), cizR = (dar: boolean, S: number, en: number) => { const p = PAY(dar); return Math.min((KABA && !dar ? 312 : 294) - p, S - 5, en - p) + p; };

export function Basliklar() {
  const a = useApp(), ui = useUi(), p = a.prefs, nav = useRef<HTMLElement>(null), yon: Yon = ui.dar ? 'alt' : p.sag ? 'sag' : 'sol', [, ciz] = useState(0), klavye = useRef(false), yapiMi = !!a.place && item(a.place)?.kat === 'Yapı', cizim = !!a.prop && !a.viewRev;
  const aktif = a.place ? (yapiMi ? 'yapi' : 'tefris') : BASLIKLAR.find((b) => b.arac.includes(p.tool))?.id;
  // Pencere boyu ya da tabletin yönü değişince daire başlığını izler
  useEffect(() => { const f = () => ciz((n) => n + 1); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  const bas = (b: BaslikT, e: MouseEvent) => { titre(); klavye.current = e.detail === 0; if (a.kagit && b.id === 'yapi') { ui.yayAc(null); a.planaCagir(); return; } if (b.id === 'tefris' && innerHeight < 480) { ui.ac(ui.panel === 'tefris' ? null : 'tefris'); return; } if (ui.yay === b.id) { ui.yayAc(null); return; } ui.yayAc(b.id); if (b.arac.length && (aktif !== b.id || a.place)) { const s = p.son[b.id]; a.tool(s && b.arac.includes(s) ? s : b.arac[0]); } };
  // Başlığın son aracı hatırlanır: bir dahaki dokunuşta doğrudan o gelir
  useEffect(() => { const b = BASLIKLAR.find((x) => x.arac.includes(p.tool)); if (b && b.arac.length > 1 && p.tool !== 'kalibre' && p.tool !== 'el' && p.son[b.id] !== p.tool) a.setPrefs({ son: { ...p.son, [b.id]: p.tool } }); }, [p.tool]);
  const acik = BASLIKLAR.find((b) => b.id === ui.yay), o = (() => {
    const n = acik && nav.current, d = n && n.querySelector<HTMLElement>(`[data-b="${acik.id}"]`); if (!n || !d) return null; const N = n.getBoundingClientRect(), D = d.getBoundingClientRect(), W = innerWidth, H = innerHeight, ciz = acik.id === 'ciz';
    // Kalem dairesi ekrandan geniş olabilir: renkler ekrana sığar, kalemler ve kadran görünen yaya dizilir
    if (yon === 'alt') { const S = W / 2 - 4, R = ciz ? cizR(true, S, N.top - 58) : Math.min(acik.id === 'tefris' ? 186 : acik.R, S - 2, N.top - 60); return { R, S, y: N.top - 4, x: R > S ? W / 2 : Math.min(W - R - 6, Math.max(R + 6, (D.left + D.right) / 2)) }; }
    const ust = ciz ? 62 : 8, S = (H - ust - 8) / 2, R = ciz ? cizR(false, S, W - (yon === 'sol' ? N.right : W - N.left) - 24) : Math.min(acik.R, H / 2 - 8); return { R, S: ciz ? S : H / 2 - 8, x: yon === 'sol' ? N.right + 5 : N.left - 5, y: R > S ? ust + S : Math.max(R + 8, Math.min(H - R - 8, Math.max(R + 70, (D.top + D.bottom) / 2))) };
  })();
  // Mercek açık başlığın, yoksa etkin aracın altında durur
  const sira = BASLIKLAR.findIndex((b) => b.id === (ui.yay ?? aktif)), n = ui.dar && p.sag ? 6 - sira : sira;
  return <><nav ref={nav} class={'basliklar yuzen' + (p.yazili ? ' yazili' : '')} aria-label="Ana başlıklar"><em class={'mercek' + (ui.yay ? ' dolu' : '') + (sira < 0 ? ' yok' : '')} style={{ '--n': String(Math.max(0, n)) }} aria-hidden="true" />{BASLIKLAR.map((b) => { const t = b.id === 'silgi' && p.silNesne ? NESNESIL : b.id === 'sec' && p.kement && p.tool !== 'el' ? KEMENT : b.id === aktif && ALET[p.tool] && !a.place ? ALET[p.tool]! : null, on = b.id === aktif; return <button key={b.id} type="button" data-b={b.id} class={'bs' + (on ? ' on' : '') + (ui.yay === b.id ? ' acik' : '')} aria-expanded={ui.yay === b.id} aria-controls={ui.yay === b.id ? 'yay' : undefined} aria-label={b.ad} data-ad={ui.dar ? undefined : (t?.[0] ?? b.ad) + (KISAYOL[b.id] ? '  ' + KISAYOL[b.id] : '')} disabled={!cizim && b.id !== 'proje' && b.id !== 'sec'} onClick={(e) => bas(b, e)}><Ikon ad={t?.[1] ?? b.ikon} b={21} />{p.yazili && <span>{t?.[0] ?? b.ad}</span>}{b.id === 'ciz' && <i style={{ background: goster(p.renk[p.tool] ?? p.renk[p.son.ciz ?? 'kalem'] ?? p.col) }} />}</button>; })}</nav>
    {acik && o && <Yay yon={yon} R={o.R} x={o.x} y={o.y} ad={acik.ad} key={acik.id} id="yay" klavye={klavye.current} donus={() => nav.current?.querySelector<HTMLElement>(`[data-b="${acik.id}"]`)}><Icerik key={acik.id} b={acik.id} yon={yon} R={o.R} S={o.S} /></Yay>}</>;
}

function Icerik({ b, yon, R, S: sinir }: { b: string; yon: Yon; R: number; S: number }) {
  const a = useApp(), ui = useUi(), p = a.prefs, sur = useTefSur(), [ayar, setAyar] = useState(false), arac = (t: ToolId, x: Partial<typeof p> = {}) => () => { a.tool(t); if (Object.keys(x).length) a.setPrefs(x); }, S = { yon }, alt = yon === 'alt';
  const kalin = (t: ToolId) => { const k = KALIN[t]; return k && <Kadran yon={yon} R={R} sinir={sinir - 12} v={p.w[t]} min={k[0]} max={k[1]} ad="Kalınlık" renk={t === 'silgi' ? undefined : goster(p.col)} tut={setAyar} on={(v) => a.setPrefs({ w: { ...p.w, [t]: v } })} />; };
  const sar = (x: ComponentChildren) => <div class={'yay-ic' + (ayar ? ' ayarli' : '')}>{x}</div>;
  if (b === 'sec') { const sec = p.tool === 'sec' && !a.place, r = R - 50, uc3 = a.uc && !a.kagit; return <><YaySec {...S} r={r} i={0} n={4} ikon="kutusec" ad="Kutu seç" acik={sec && !p.kement} on={() => { a.setPrefs({ kement: false }); a.tool('sec'); }} /><YaySec {...S} r={r} i={1} n={4} ikon="kement" ad="Kement" off={uc3} acik={sec && p.kement} on={() => { a.setPrefs({ kement: true }); a.tool('sec'); }} /><YaySec {...S} r={r} i={2} n={4} ikon="tumu" ad="Tümü" off={a.readonly || uc3} on={() => a.hepsiniSec()} /><YaySec {...S} r={r} i={3} n={4} ikon="el" ad="Kaydır" acik={p.tool === 'el'} on={() => a.tool('el')} /><Kapsam yon={yon} a="sec" /></>; }
  if (b === 'ciz') return sar(<KalemIc yon={yon} R={R} sinir={sinir} ayar={ayar} kadran={kalin} />);
  if (b === 'yapi') { const dis = R - (alt ? 54 : 66); return sar(<><Kadran yon={yon} R={R} v={p.wallT} min={5} max={50} adim={5} ad="Duvar kalınlığı, cm" tut={setAyar} on={(v) => { a.setPrefs({ wallT: v }); if (p.tool !== 'duvar') a.tool('duvar'); }} />
    <YaySec {...S} r={dis} i={0} n={5} ikon="duvar" ad="Duvar" acik={p.tool === 'duvar'} on={arac('duvar')} />{YAPI.map(([id, ad, ikon], i) => <YaySec {...S} key={id} r={dis} i={i + 1} n={5} ikon={ikon} ad={ad} acik={a.place === id} {...sur(id)} />)}
    {R < 185 && !alt ? <YaySec {...S} r={R - 122} i={1} n={3} ikon="arti" ad="Diğer" on={() => { ui.tefKatSec('Yapı'); ui.ac('tefris'); }} /> : YAPI2.map(([id, ad, ikon], i) => <YaySec {...S} key={id} r={alt ? R - 105 : R - 128} i={i} n={4} ikon={ikon} ad={ad} acik={a.place === id} {...sur(id)} />)}{ayar ? <Ornek yon={yon} ic={R - 150} R={R} tip="duvar" w={p.wallT} buyuk deger={p.wallT + ' cm'} /> : <Orta yon={yon} tek><b>{p.wallT}</b><small>cm</small></Orta>}</>); }
  if (b === 'tefris') return <TefYay yon={yon} R={R} sur={sur} />;
  if (b === 'olcu') { const l: [ToolId, string, string, boolean?][] = [['cizgi', 'Çizgi', 'cizgi', false], ['cizgi', 'Kesik', 'kesik', true], ['dikdortgen', 'Dikdörtgen', 'dikdortgen'], ['alan', 'Alan', 'alan'], ['olcu', 'Ölçü', 'olcu'], ['not', 'Not', 'yazi']]; return sar(<>{p.tool === 'cizgi' && kalin('cizgi')}{l.map(([id, ad, ikon, dash], i) => <YaySec {...S} key={ad} r={R - 58} i={i} n={l.length} ikon={ikon} ad={ad} acik={p.tool === id && (dash === undefined || p.dash === dash)} on={() => { a.tool(id); if (dash !== undefined) a.setPrefs({ dash }); }} />)}{p.tool === 'cizgi' && <Ornek yon={yon} ic={R - 94} R={R} tip="cizgi" w={p.w.cizgi} col={p.col} dash={p.dash} buyuk={ayar} deger={say(p.w.cizgi)} />}</>); }
  if (b === 'silgi') return sar(<>{p.silNesne ? null : kalin('silgi')}<YaySec {...S} r={R - 58} i={0} n={5} ikon="nesnesil" ad="Nesne sil" acik={p.silNesne} on={() => a.setPrefs({ silNesne: true })} />{[12, 26, 54].map((w, i) => <YaySec {...S} key={w} cls="boy" r={R - 58} i={i + 1} n={5} ad={['İnce silgi', 'Orta silgi', 'Geniş silgi'][i]} acik={!p.silNesne && p.w.silgi === w} on={() => a.setPrefs({ silNesne: false, w: { ...p.w, silgi: w } })}><i style={{ width: [10, 18, 30][i] + 'px', height: [10, 18, 30][i] + 'px' }} /></YaySec>)}{!p.silNesne && ayar ? <Ornek yon={yon} ic={R - 90} R={R} tip="silgi" w={p.w.silgi} buyuk deger={say(p.w.silgi)} /> : <Kapsam yon={yon} a="sil" />}</>);
  return <>{([['oneri', 'Öneriler', () => ui.ac('oneri'), false], ['revizyon', 'Revizyon', () => ui.ac('revizyon'), !a.prop], ['kopya', 'Çoğalt', () => void a.duplicate(), !a.prop], ['ice', 'Dosya aç', () => ui.dosyaSec(), false], ['disa', 'Dışa aktar', () => ui.pen('cikti'), !a.prop], ['ayar', 'Ayarlar', () => ui.pen('ayar'), false]] as [string, string, () => void, boolean][]).map(([ikon, ad, f, off], i) => <YaySec {...S} key={ad} r={R * 0.7} i={i} n={6} ikon={ikon} ad={ad} off={off} on={f} />)}</>;
}

/** Seçim ve silgi yalnız aktif katmanda mı, bütün katmanlarda mı çalışsın */
function Kapsam({ yon, a: k }: { yon: Yon; a: 'sec' | 'sil' }) {
  const a = useApp(), tek = k === 'sec' ? a.prefs.kapSec : a.prefs.kapSil; return <Orta yon={yon}><button type="button" class={'ara-d kapsam' + (tek ? ' on' : '')} aria-pressed={tek} aria-label="Yalnız aktif katman" title={(tek ? 'Yalnız aktif katman' : 'Bütün katmanlar') + ' (L)'} onClick={() => { titre(); a.kapsamDegis(k); }}><Ikon ad={tek ? 'tekkat' : 'katman'} b={22} /><small>{tek ? 'Aktif katman' : 'Bütün katmanlar'}</small></button></Orta>;
}

/** Kalemler, bütün renkler ve ortada elindeki kalemin gerçek boyda izi */
function KalemIc({ yon, R, sinir, ayar, kadran }: { yon: Yon; R: number; sinir: number; ayar: boolean; kadran: (t: ToolId) => ComponentChildren }) {
  const a = useApp(), p = a.prefs, alt = yon === 'alt', t = (KALIN[p.tool] && p.renk[p.tool] ? p.tool : 'kalem') as Mod, dis = R - PAY(alt), ic = dis - 4 * Math.min(30, Math.max(18, dis * 0.13));
  const sec = useCallback((hex: string) => { if (!app.prefs.renk[app.prefs.tool]) app.tool('kalem'); app.renkSec(hex); }, []), ekle = useCallback((hex: string) => { app.setPrefs({ ozel: [...app.prefs.ozel.filter((x) => x !== hex), hex].slice(-KENDI) }); sec(hex); }, []);
  // Kalınlık sürüklenirken renk yelpazesi yeniden kurulmaz
  const kartela = useMemo(() => <Kartela yon={yon} dis={dis} ic={ic} col={p.col} ozel={p.ozel} on={sec} ekle={ekle} />, [yon, dis, ic, p.col, p.ozel, p.paper]);
  return <>{kadran(t)}{KALEMLER.map(([id, ad, , w], i) => <YaySec yon={yon} key={id} cls="kal" r={dis + (alt ? 28 : 34)} i={i} n={KALEMLER.length} sinir={sinir - (alt ? 20 : 26)} ad={ad} acik={p.tool === id && !a.place} on={() => a.tool(id)}><Iz m={id} w={w} col={p.renk[id]!} b={alt ? 40 : 52} /><span>{ad}</span></YaySec>)}{kartela}
    <Ornek yon={yon} ic={ic} R={R} sinir={sinir} tip={t} w={p.w[t]} col={p.renk[t]} buyuk={ayar} deger={say(p.w[t])} ad={renkAdi(p.renk[t] ?? '') ?? p.renk[t]} /></>;
}

/** Tefriş: iç yayda oda, dış yayda o odanın sembolleri. Sembol doğrudan plana sürüklenir. */
function TefYay({ yon, R, sur }: { yon: Yon; R: number; sur: ReturnType<typeof useTefSur> }) {
  const a = useApp(), ui = useUi(), K = a.kagit ? ['Siluet'] : TKAT, k = a.kagit ? 'Siluet' : ui.tefKat, l = useMemo(() => (k === 'Sık' ? a.prefs.fav.map(item).filter((x): x is Item => !!x) : araTefris('', k)).slice(0, 10), [k, a.prefs.fav]), dar = yon === 'alt';
  return <>{K.map((x, i) => <YaySec yon={yon} key={x} cls="oda genis" r={dar ? R - 46 : R - 118} i={i} n={K.length} ad={x} acik={!dar && x === k} on={() => { ui.tefKatSec(x); if (dar) { ui.yayAc(null); ui.ac('tefris'); } }}><Ikon ad={KISA[x][1]} b={19} /><span>{KISA[x][0]}</span></YaySec>)}
    {!dar && l.map((t, i) => <YaySec yon={yon} key={t.id} cls="tef-y" r={R - 46} i={i} n={Math.max(l.length, 5)} ad={`${t.ad}, ${t.w} × ${t.d} cm`} acik={a.place === t.id} {...sur(t.id)}><Sembol id={t.id} b={l.length > 7 ? 38 : 46} /><span>{t.ad}</span></YaySec>)}
    <Orta yon={yon}><button type="button" class="ara-d" aria-label="Tefriş ara" title="Tefriş ara (T)" onClick={() => { ui.yayAc(null); ui.ac('tefris'); }}><Ikon ad="ara" b={20} />{!dar && <small>{KISA[k]?.[0]}</small>}</button></Orta></>;
}

/** Kapanınca da yerini koruyan küçük durum: çizim sürerken görünür düğmeler */
export function PolyCubuk() { const ui = useUi(); useApp(); if (!ui.ed?.poly) return null; return <div class="poly yuzen"><button class="d" onClick={() => ui.ed!.polyGeri()}><Ikon ad="gerial" b={18} />Son nokta</button><button class="d ana" onClick={() => ui.ed!.bitir()}>Bitir</button></div>; }
