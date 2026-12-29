/**
 * Listede sürükleyerek taşıma. Öğe parmağın altında gider, ötekiler yer açar; grubun ortasına gelince grup yanar
 * ve bırakınca içine girer. Liste [data-tk], öğe [data-t], içine bırakılabilen başlık [data-ic] ile işaretlenir.
 * Her karede yalnız `translate` yazılır; bileşen ancak bırakınca yeniden çizilir.
 */
import { useEffect, useMemo, useRef } from 'preact/hooks';
import { titre } from './parca';

export interface Birak { /** girdiği liste: '' ana liste, yoksa grubun kimliği */ kap: string; /** ekranda hemen üstünde ve altında kalan */ ust: string | null; alt: string | null; /** listenin arasına değil bu grubun içine */ ic?: string }
interface Ayar { kapali?: boolean; /** bu listeye ya da gruba girebilir mi */ girer: (id: string, kap: string) => boolean; /** sürükleme başladı */ basla?: () => void; bitti: (id: string, y: Birak) => void }
interface Oge { id: string; el: HTMLElement; ust: number; alt: number; ic: [number, number] | null }
interface Is { id: string; no: number; el: HTMLElement; kap: HTMLElement; x: number; y: number; /** dokunuşta liste kayabiliyorsa önce basılı tutulur */ hazir: boolean; sure?: ReturnType<typeof setTimeout>; l?: Oge[]; ben?: number; kay?: HTMLElement | null; kay0: number; hedef?: Birak | null; yak?: HTMLElement; dis?: Oge[]; bas?: { gid: string; el: HTMLElement; ust: number; alt: number }[] }

const kayan = (e: HTMLElement | null): HTMLElement | null => { for (; e; e = e.parentElement) if (e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY)) return e; return null; };
const ogeler = (kap: HTMLElement, k: number): Oge[] => [...kap.querySelectorAll<HTMLElement>('[data-t]')].filter((e) => e.parentElement!.closest('[data-tk]') === kap).map((el) => { const r = el.getBoundingClientRect(), b = el.querySelector<HTMLElement>('[data-ic]')?.getBoundingClientRect(); return { id: el.dataset.t!, el, ust: r.top + k, alt: r.bottom + k, ic: b ? [b.top + k, b.bottom + k] : null }; });
let cizgi: HTMLElement | null = null;

export function useSurukle(ayar: Ayar) {
  const A = useRef(ayar); A.current = ayar; const s = useMemo(() => kur(A), []); useEffect(() => s.temiz, []); return s;
}
function kur(A: { current: Ayar }) {
  const is: { current: Is | null } = { current: null };
  const temiz = () => { const s = is.current; is.current = null; removeEventListener('pointermove', git, true); removeEventListener('pointerup', birak, true); removeEventListener('pointercancel', vaz, true); removeEventListener('keydown', esc, true); if (!s) return; clearTimeout(s.sure); s.el.classList.remove('tasinan'); if (!s.l) return; document.body.classList.remove('tasima'); s.yak?.classList.remove('icine'); for (const o of s.l) o.el.style.translate = ''; cizgi?.remove(); cizgi = null; };
  const vaz = () => temiz(), esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && is.current?.l) { e.stopPropagation(); e.preventDefault(); temiz(); /* tuş bırakılana dek beklenir: tıklama ondan sonra gelir */ addEventListener('pointerup', yut, { capture: true, once: true }); } };
  /** Sürüklemenin ardından gelen dokunuş düğmeyi çalıştırmasın */
  const yut = () => { const f = (e: Event) => { e.stopPropagation(); e.preventDefault(); }; addEventListener('click', f, true); setTimeout(() => removeEventListener('click', f, true), 60); };
  const basla = (s: Is) => {
    A.current.basla?.(); s.kay = kayan(s.kap); s.kay0 = s.kay?.scrollTop ?? 0; s.l = ogeler(s.kap, 0); s.ben = s.l.findIndex((o) => o.id === s.id); if (s.ben < 0) { temiz(); return false; }
    /* grubun kendi çizimi gruptan çıkamaz */ const kok = s.kap.dataset.tk && s.kap.dataset.tk !== s.id ? s.kap.parentElement?.closest<HTMLElement>('[data-tk=""]') : null; if (kok) { s.dis = ogeler(kok, 0); s.bas = s.dis.filter((o) => o.ic && o.id !== s.kap.dataset.tk && A.current.girer(s.id, o.id)).map((o) => { const p = (o.ic![1] - o.ic![0]) / 5; return { gid: o.id, el: o.el, ust: o.ic![0] + p, alt: o.ic![1] - p }; }); }
    document.body.classList.add('tasima'); s.el.classList.add('tasinan'); titre(7); return true;
  };
  const git = (e: PointerEvent) => {
    const s = is.current; if (!s || e.pointerId !== s.no) return;
    if (!s.l) { if (Math.hypot(e.clientX - s.x, e.clientY - s.y) < (e.pointerType === 'mouse' ? 5 : 12)) return; if (!s.hazir || !basla(s)) { temiz(); return; } }
    e.preventDefault(); const K = s.kay; if (K) { const r = K.getBoundingClientRect(); if (e.clientY < r.top + 30) K.scrollTop -= 7; else if (e.clientY > r.bottom - 30) K.scrollTop += 7; }
    const kay = (K?.scrollTop ?? 0) - s.kay0, y = e.clientY + kay, l = s.l!, b = l[s.ben!], h = b.alt - b.ust, kap = s.kap.dataset.tk!; let ic: string | undefined, yak: HTMLElement | undefined, n = s.ben!, dis: Birak | null = null;
    // Gruptan taşıp başka grubun başlığına ya da ana listenin arasına
    if (s.dis && (y < l[0].ust - 6 || y > l.at(-1)!.alt + 6)) {
      const g = s.bas!.find((o) => y >= o.ust && y <= o.alt); if (g) { ic = g.gid; yak = g.el; }
      else if (A.current.girer(s.id, '')) { const D = s.dis, i = D.filter((o) => (o.ust + o.alt) / 2 < y).length; dis = { kap: '', ust: D[i - 1]?.id ?? null, alt: D[i]?.id ?? null }; const r = s.kap.parentElement!.closest<HTMLElement>('[data-t]')!.getBoundingClientRect(); cizgi ??= document.body.appendChild(Object.assign(document.createElement('div'), { className: 'tasi-cizgi' })); Object.assign(cizgi.style, { left: r.left + 'px', width: r.width + 'px', top: (D[i] ? D[i].ust : D[i - 1].alt) - kay + 'px' }); }
    } else l.forEach((o, i) => {
      if (i === s.ben) return; const a = i > s.ben!, g = !s.dis && o.ic && A.current.girer(s.id, o.id) ? o.ic : null, p = g ? (g[1] - g[0]) / 4 : 0, sinir = g ? (a ? g[1] - p : g[0] + p) : (o.ust + o.alt) / 2;
      if (g && y > g[0] + p && y < g[1] - p) { ic = o.id; yak = o.el; } else if (a ? y > sinir : y < sinir) n = a ? Math.max(n, i) : Math.min(n, i);
    });
    if (!dis) { cizgi?.remove(); cizgi = null; }
    s.el.style.translate = `0 ${e.clientY - s.y + kay}px`; l.forEach((o, i) => { if (i !== s.ben) o.el.style.translate = i > s.ben! && i <= n ? `0 ${-h}px` : i < s.ben! && i >= n ? `0 ${h}px` : ''; });
    if (yak !== s.yak) { s.yak?.classList.remove('icine'); yak?.classList.add('icine'); if (yak) titre(5); s.yak = yak; }
    const kalan = l.filter((_, i) => i !== s.ben); s.hedef = ic ? { kap, ust: null, alt: null, ic } : dis ?? (n === s.ben ? null : { kap, ust: kalan[n - 1]?.id ?? null, alt: kalan[n]?.id ?? null });
  };
  const birak = (e: PointerEvent) => { const s = is.current; if (!s || e.pointerId !== s.no) return; const l = !!s.l, h = s.hedef; if (l) yut(); temiz(); if (l && h) { titre(9); A.current.bitti(s.id, h); } };
  /** Öğenin tutulan yerine: farede hemen, liste kayıyorsa dokunuşta basılı tutunca. Klavyede Alt + ok. */
  const tut = (id: string) => ({
    onPointerDown: (e: PointerEvent) => {
      if (e.button || !e.isPrimary || A.current.kapali) return; temiz(); const el = (e.currentTarget as HTMLElement).closest<HTMLElement>('[data-t]'), kap = el?.parentElement?.closest<HTMLElement>('[data-tk]'); if (!el || !kap) return;
      const s: Is = { id, no: e.pointerId, el, kap, x: e.clientX, y: e.clientY, hazir: e.pointerType === 'mouse' || !kayan(kap), kay0: 0 }; is.current = s; if (!s.hazir) s.sure = setTimeout(() => { s.hazir = true; titre(9); el.classList.add('tasinan'); }, 320);
      addEventListener('pointermove', git, true); addEventListener('pointerup', birak, true); addEventListener('pointercancel', vaz, true); addEventListener('keydown', esc, true);
    },
    onKeyDown: (e: KeyboardEvent) => {
      if (!e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') || A.current.kapali) return; e.preventDefault(); e.stopPropagation(); const el = (e.currentTarget as HTMLElement).closest<HTMLElement>('[data-t]'), kap = el?.parentElement?.closest<HTMLElement>('[data-tk]'); if (!kap) return;
      const l = ogeler(kap, 0).map((o) => o.id), i = l.indexOf(id), n = i + (e.key === 'ArrowUp' ? -1 : 1); if (i < 0 || n < 0 || n >= l.length) return; l.splice(i, 1); A.current.bitti(id, { kap: kap.dataset.tk!, ust: l[n - 1] ?? null, alt: l[n] ?? null });
    },
  });
  /** Kayan listede tutulan öğe sürüklenirken tarayıcı listeyi kaydırmasın */
  const onTouchMove = (e: TouchEvent) => { if (is.current && (is.current.l || is.current.hazir) && e.cancelable) e.preventDefault(); };
  return { tut, onTouchMove, temiz };
}
