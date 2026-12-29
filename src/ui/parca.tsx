/** Ortak arayüz parçaları */
import { createContext, type ComponentChildren } from 'preact';
import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { app, type App } from '../app';
import type { Editor } from '../canvas/editor';
import type { UcEditor } from '../uc/uc';
import type { Baglanti } from '../sync/baglan';
import type { BaseModel, BaseRec, Box, El } from '../core/types';
import { drawBase, drawEl, drawFurn, elsBox, KAGIT, symPaths, type Draw } from '../canvas/render';
import { baseBox } from '../core/base';
import { boxGrow, boxOk, boxUnion } from '../core/geom';
import { item } from '../core/tefris';
import { Ikon } from './ikon';

export interface Ui { ed: Editor | null; /** 3B görünüm; açılmadıysa null */ uc: UcEditor | null; bag: Baglanti; panel: string | null; ac: (p: string | null) => void; pencere: string | null; pen: (p: string | null) => void; dosyaSec: (altlik?: boolean) => void; dar: boolean; /** açık yarım daire */ yay: string | null; yayAc: (b: string | null) => void; tefKat: string; tefKatSec: (k: string) => void; /** kayıtlı bakışın aydıngerli resmi */ aydResim: (id: string) => Promise<HTMLCanvasElement | null> }
export const UiCtx = createContext<Ui>(null as unknown as Ui);
export const useUi = () => useContext(UiCtx);
/** Uygulama her değiştiğinde yeniden çizer */
export function useApp(): App { const [, s] = useState(0); useEffect(() => app.on(() => s((n) => n + 1)), []); return app; }
export function useDar(q = '(max-width: 719px), (max-height: 480px)') { const m = useMemo(() => matchMedia(q), [q]), [d, s] = useState(m.matches); useEffect(() => { const f = () => s(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, [m]); return d; }

type BP = { ikon?: string; ad: string; on: () => void; acik?: boolean; yazi?: boolean; cls?: string; off?: boolean; b?: number; ref?: any };
/** Yalnız ikonlu düğme: adı hem ipucu hem ekran okuyucu etiketi */
export const IB = ({ ikon, ad, on, acik, yazi, cls = '', off, b }: BP) => <button type="button" class={`ib ${cls}`} title={yazi ? undefined : ad} aria-label={ad} aria-pressed={acik === undefined ? undefined : acik} disabled={off} onClick={on}>{ikon && <Ikon ad={ikon} b={b} />}{yazi && <span>{ad}</span>}</button>;

/** Bildirimler: pencere açıkken arkada kalmasın diye pencerenin içinde de çizilir */
export function Bildirimler() { const a = useApp(); return <div class="bildirimler" role="status">{a.toasts.map((t) => <div key={t.id} class={'bildirim ' + (t.tip ?? '')}><span>{t.t}</span>{t.is && <button onClick={() => { t.is!.f(); a.kapat(t.id); }}>{t.is.ad}</button>}<IB ikon="x" b={16} ad="Bildirimi kapat" on={() => a.kapat(t.id)} /></div>)}</div>; }
export function Pencere({ ad, on, children, cls = '', alt }: { ad: string; on: () => void; children: ComponentChildren; cls?: string; alt?: ComponentChildren }) {
  const r = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = r.current!, once = document.activeElement; if (!d.open) d.showModal(); return () => { d.close(); if (once instanceof HTMLElement && once.isConnected) once.focus(); }; }, []);
  return <dialog ref={r} class={'pencere ' + cls} aria-label={ad} onCancel={(e) => { e.preventDefault(); on(); }} onPointerDown={(e) => { if (e.target === r.current) on(); }}>
    <div class="pencere-ic"><header><h2>{ad}</h2><IB ikon="x" ad="Kapat" on={on} /></header><div class="govde">{children}</div>{alt && <footer>{alt}</footer>}</div><Bildirimler /></dialog>;
}
/** Tek satırlık soru: ad ver, yeniden adlandır */
export function Sor({ ad, etiket, deger = '', tamam = 'Kaydet', on, kapat, tip = 'text', not }: { ad: string; etiket: string; deger?: string; tamam?: string; on: (v: string) => void; kapat: () => void; tip?: 'text' | 'number'; not?: string }) {
  const [v, s] = useState(deger), r = useRef<HTMLInputElement>(null); useEffect(() => { r.current?.focus(); r.current?.select(); }, []);
  const git = () => { if (!v.trim()) return; kapat(); on(v.trim()); };
  return <Pencere ad={ad} on={kapat} cls="dar" alt={<><button class="d" onClick={kapat}>Vazgeç</button><button class="d ana" disabled={!v.trim()} onClick={git}>{tamam}</button></>}><label class="alan"><span>{etiket}</span><input ref={r} {...({ type: tip } as object)} inputMode={tip === 'number' ? 'decimal' : undefined} value={v} onInput={(e) => s(e.currentTarget.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); git(); } }} /></label>{not && <p class="ipucu">{not}</p>}</Pencere>;
}
export const Anahtar = ({ ad, on, acik, not }: { ad: string; on: (v: boolean) => void; acik: boolean; not?: string }) => <label class="anahtar"><span>{ad}{not && <small>{not}</small>}</span><input type="checkbox" role="switch" checked={acik} onChange={(e) => on(e.currentTarget.checked)} /></label>;
export const Secim = <T extends string>({ ad, sec, on, v }: { ad: string; sec: [T, ComponentChildren][]; on: (v: T) => void; v: T }) => <div class="secim" role="radiogroup" aria-label={ad}>{sec.map(([k, t]) => <button type="button" key={k} role="radio" aria-checked={v === k} onClick={() => on(k)}>{t}</button>)}</div>;

/** Açılır menü: dışarı dokununca kapanır */
export function Menu({ dugme, ad, children, cls = '', dcls = '' }: { dugme: ComponentChildren; ad: string; children: (kapat: () => void) => ComponentChildren; cls?: string; dcls?: string }) {
  const [a, s] = useState(false), r = useRef<HTMLDivElement>(null), l = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!a) return; /* tuvale dokunana ya da başka menü açana kadar durur */ const f = (e: Event) => { if (!r.current?.contains(e.target as Node) && (e.target as Element).closest?.('.tuval, [aria-haspopup], .basliklar, .projeler, dialog')) s(false); }, k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); s(false); } }; addEventListener('pointerdown', f, true); addEventListener('keydown', k, true); return () => { removeEventListener('pointerdown', f, true); removeEventListener('keydown', k, true); }; }, [a]);
  useLayoutEffect(() => { const e = l.current; if (!a || !e) return; e.style.translate = ''; const b = e.getBoundingClientRect(); const dx = b.left < 8 ? 8 - b.left : b.right > innerWidth - 8 ? innerWidth - 8 - b.right : 0, dy = b.bottom > innerHeight - 8 ? -(b.height + (r.current?.offsetHeight ?? 0) + 12) : 0; if (dx || dy) e.style.translate = `${dx}px ${Math.max(dy, 8 - b.top)}px`; });
  return <div class={'menu ' + cls} ref={r}><button type="button" class={dcls} aria-haspopup="menu" aria-expanded={a} aria-label={ad} title={ad} onClick={() => s(!a)}>{dugme}</button>{a && <div class="menu-liste" role="menu" ref={l}>{children(() => s(false))}</div>}</div>;
}
export const MI = ({ ikon, ad, not, on, cls = '', off }: { ikon?: string; ad: string; not?: string; on: () => void; cls?: string; off?: boolean }) => <button type="button" role="menuitem" class={'mi ' + cls} disabled={off} onClick={on}>{ikon && <Ikon ad={ikon} b={20} />}<span>{ad}{not && <small>{not}</small>}</span></button>;

/* ---- küçük resimler ---- */
export function Kucuk({ base, els, w = 200, h = 130, box }: { base: BaseModel | null; els: El[]; w?: number; h?: number; box?: Box }) {
  const r = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = r.current; if (!c) return; const D = Math.min(2, devicePixelRatio || 1); c.width = w * D; c.height = h * D; const x = c.getContext('2d')!, t = KAGIT.beyaz; x.fillStyle = t.bg; x.fillRect(0, 0, c.width, c.height);
    let b = box ?? (base ? baseBox(base) : elsBox(els)); if (base && !box) { const e = elsBox(els); if (boxOk(e)) b = boxOk(b) ? boxUnion(b, e) : e; } if (!boxOk(b)) return; b = boxGrow(b, Math.max(10, (b[2] - b[0]) * 0.04));
    const k = Math.min(w / (b[2] - b[0]), h / (b[3] - b[1])), d: Draw = { c: x, z: k, t, img: (q) => app.image(q) }; x.setTransform(k * D, 0, 0, -k * D, (w / 2 - ((b[0] + b[2]) / 2) * k) * D, (h / 2 + ((b[1] + b[3]) / 2) * k) * D);
    try { if (base) drawBase(d, base, { yazi: false, aks: false }); for (const e of els) drawEl(d, e); } catch { /* bozuk kayıt küçük resmi durdurmasın */ }
  });
  return <canvas ref={r} class="kucuk" style={{ width: '100%', aspectRatio: `${w}/${h}` }} aria-hidden="true" />;
}
const altlik = new Map<string, Promise<BaseModel | null>>();
/** Bir önerinin küçük resmi: içeriği gerektiğinde yüklenir */
export function OneriKucuk({ prop, base, box, w, h }: { prop?: string; base?: BaseRec; box?: Box; w?: number; h?: number }) {
  const a = useApp(), [s, set] = useState<{ b: BaseModel | null; e: El[] } | null>(null), m = prop ? a.repo.get('p-' + prop) : undefined, v = m ? m.size + ':' + (prop === a.prop?.id ? a.ver : 0) : 0;
  useEffect(() => { let on = true; void (async () => { let p = base && altlik.get(base.hash); if (base && !p) { p = a.repo.getJson<BaseModel>(base.hash); altlik.set(base.hash, p); void p.then((x) => { if (!x) altlik.delete(base.hash); }); } const b = p ? await p : null, e = prop ? await a.propEls(prop) : []; if (on) set({ b, e }); })(); return () => { on = false; }; }, [prop, base?.hash, v]);
  return s ? <Kucuk base={s.b} els={s.e} box={box} w={w} h={h} /> : <div class="kucuk bos" style={{ aspectRatio: `${w ?? 200}/${h ?? 130}` }} />;
}
/** Tefriş sembolü, ortak ölçekte değil kutuya sığdırılmış */
/** boy: [genişlik, derinlik, ortak ölçeğin en büyük kenarı]; yan yana duran boylar aynı ölçekte görünür */
export function Sembol({ id, b = 76, boy }: { id: string; b?: number; boy?: [number, number, number] }) {
  const r = useRef<HTMLCanvasElement>(null), T = item(id), t = T && boy ? { ...T, w: boy[0], d: boy[1] } : T;
  useEffect(() => { const c = r.current; if (!c || !t) return; const D = Math.min(3, devicePixelRatio || 1); c.width = b * D; c.height = b * D; const x = c.getContext('2d')!, st = getComputedStyle(c), renk = st.color, H = t.bosluk ? t.w + t.d : t.d, k = (b - (boy ? 4 : 12)) / Math.max(boy?.[2] ?? 0, t.w, H, 70); symPaths({ f: t.id, w: t.w, d: t.d }); x.setTransform(k * D, 0, 0, -k * D, (b / 2) * D, (b / 2) * D); const y = t.bosluk ? t.w / 2 : 0; drawFurn({ c: x, z: k, t: { ...KAGIT.beyaz, ink: renk, fill: 'transparent', bg: 'transparent' }, img: () => null }, { f: t.id, at: [0, y], r: 0, w: t.w, d: t.d }, { col: renk }); });
  return <canvas ref={r} style={{ width: b + 'px', height: b + 'px' }} aria-hidden="true" />;
}
/** Dokunmatikte bölüntü geçişini parmağa duyuran kısa titreşim */
export const titre = (ms = 4) => { if (!app.prefs.titre) return; try { navigator.vibrate?.(ms); } catch { /* yok */ } };
export const tarih = (t: number) => new Date(t).toLocaleString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
