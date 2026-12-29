import { useEffect, useRef, useState } from 'preact/hooks';
import type { PP } from '../core/geom';
import { BasincOku, basincGeldi, cizgiBas, cizgiYolu, uc, type Basinc, type Mod } from '../canvas/murekkep';
import { KAGIT, murekkep } from '../canvas/render';
import { useApp } from './parca';

const KALEM = ['kalem', 'kursun', 'kara', 'komur', 'firca', 'kece', 'sulu', 'fosfor'];
/** Ham okuma saklanır: ayar değişince aynı çizgi yeni ayarla yeniden görünür */
type Ham = [x: number, y: number, basinc: number, an: number, yatik: number];
const ORNEK: Ham[] = Array.from({ length: 90 }, (_, i) => { const t = i / 89; return [24 + t * 150, 42 - Math.sin(t * 9) * 16, 0.03 + 0.72 * Math.sin(t * Math.PI) ** 2, i * 8, 0]; });

/** Ayarlardaki deneme alanı: seçili kalem, seçili basınç ayarıyla */
export function BasincDene() {
  const a = useApp(), p = a.prefs, cv = useRef<HTMLCanvasElement>(null), no = useRef<HTMLElement>(null), l = useRef<{ kalem: boolean; n: Ham[] }[]>([{ kalem: true, n: ORNEK }]), ilk = useRef(true), [yok, setYok] = useState(false), [bos, setBos] = useState(true);
  const m = (KALEM.includes(p.tool) ? p.tool : 'kalem') as Mod, w = Math.max(5, p.w[m] ?? 5), ayar = p.basinc;
  const ciz = () => {
    const c = cv.current; if (!c) return; const D = devicePixelRatio || 1, W = c.clientWidth, H = c.clientHeight; if (c.width !== Math.round(W * D)) { c.width = Math.round(W * D); c.height = Math.round(H * D); } const x = c.getContext('2d')!, K = KAGIT[p.paper]; x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = K.bg; x.fillRect(0, 0, c.width, c.height);
    const renk = p.renk[m] ?? p.col; for (const q of l.current) { x.save(); x.setTransform(D, 0, 0, D, 0, 0); cizgiBas(x, cizgiYolu(noktalar(q, m, ayar), w, m), w, m, uc(m).carp ? renk : murekkep(renk, K), K.bg, D, 1); x.restore(); }
  };
  useEffect(ciz);
  const nokta = (e: PointerEvent): Ham => { const r = cv.current!.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top, e.pressure, e.timeStamp, 0]; }, yaz = (v: number) => { if (no.current) no.current.textContent = `%${Math.round(v * 100)}`; };
  return <div class="dene"><canvas ref={cv} aria-label="Kalem basıncı deneme alanı"
    onPointerDown={(e) => { e.preventDefault(); cv.current!.setPointerCapture(e.pointerId); if (ilk.current) { ilk.current = false; l.current = []; setBos(false); } l.current = [...l.current.slice(-5), { kalem: e.pointerType === 'pen', n: [nokta(e)] }]; yaz(e.pressure); ciz(); }}
    onPointerMove={(e) => { const q = l.current.at(-1); if (!e.buttons || ilk.current || !q) return; const co = e.getCoalescedEvents?.(); for (const x of co?.length ? co : [e]) q.n.push(nokta(x)); yaz(e.pressure); ciz(); }}
    onPointerUp={(e) => { yaz(0); setYok(e.pointerType === 'pen' && !basincGeldi()); }} />{bos && <span>Burada dene</span>}<b ref={no}>%0</b>{yok && <p class="hata">Bu kalemden basınç bilgisi gelmiyor; çizgi hıza göre incelir.</p>}</div>;
}
function noktalar(q: { kalem: boolean; n: Ham[] }, m: Mod, ayar: Basinc): PP[] {
  const o = new BasincOku(m, ayar, q.kalem), out: PP[] = []; for (const [x, y, h, t, e] of q.n) { const s = out.at(-1), yol = s ? Math.hypot(x - s.x, y - s.y) : 0, p = o.oku(h, t, yol); if (s && yol < 0.6) { if (out.length === 1) s.p = Math.max(s.p, p); continue; } out.push({ x, y, p, e }); } return out;
}
