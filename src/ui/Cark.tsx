/** Araç çarkı: dış halka araç, iç halka renk, orta kalınlık. */
import { useState } from 'preact/hooks';
import type { ToolId } from '../app';
import { PALETTE } from '../core/types';
import { Ikon, ikonYol } from './ikon';
import { Secim, useApp, useUi } from './parca';

export const ARACLAR: { id: ToolId; ad: string; ikon: string; tus: string; grup?: ToolId[] }[] = [
  { id: 'kalem', ad: 'Kalem', ikon: 'kalem', tus: 'K', grup: ['kalem', 'kursun', 'fosfor'] }, { id: 'cizgi', ad: 'Çizgi', ikon: 'cizgi', tus: 'Ç' }, { id: 'duvar', ad: 'Duvar', ikon: 'duvar', tus: 'D' }, { id: 'alan', ad: 'Alan', ikon: 'alan', tus: 'A', grup: ['alan', 'dikdortgen'] },
  { id: 'olcu', ad: 'Ölçü', ikon: 'olcu', tus: 'O' }, { id: 'not', ad: 'Not', ikon: 'yazi', tus: 'N' }, { id: 'silgi', ad: 'Silgi', ikon: 'silgi', tus: 'E' }, { id: 'sec', ad: 'Seç', ikon: 'sec', tus: 'V', grup: ['sec', 'el', 'tefris', 'kalibre'] },
];
const S = 240, M = S / 2, R0 = 119, R1 = 74, R2 = 70, R3 = 43;
const nokta = (r: number, a: number) => { const q = ((a - 90) * Math.PI) / 180; return [M + r * Math.cos(q), M + r * Math.sin(q)]; };
/** Halka dilimi */
const dilim = (a0: number, a1: number, r0: number, r1: number) => { const [x0, y0] = nokta(r0, a0), [x1, y1] = nokta(r0, a1), [x2, y2] = nokta(r1, a1), [x3, y3] = nokta(r1, a0); return `M${x0} ${y0}A${r0} ${r0} 0 0 1 ${x1} ${y1}L${x2} ${y2}A${r1} ${r1} 0 0 0 ${x3} ${y3}Z`; };
const KALIN: Partial<Record<ToolId, { ad: string; min: number; max: number }>> = { kalem: { ad: 'kalem', min: 0.8, max: 14 }, kursun: { ad: 'kursun', min: 0.8, max: 10 }, fosfor: { ad: 'fosfor', min: 6, max: 44 }, cizgi: { ad: 'cizgi', min: 0.8, max: 12 }, silgi: { ad: 'silgi', min: 8, max: 80 } };

export function Cark({ secildi }: { secildi?: () => void }) {
  const a = useApp(), p = a.prefs, aktif = ARACLAR.find((t) => t.id === p.tool || t.grup?.includes(p.tool)) ?? ARACLAR[7], [ust, setUst] = useState<string | null>(null), kl = KALIN[p.tool], w = kl ? p.w[kl.ad] : 0;
  const son = (t: (typeof ARACLAR)[number]): ToolId => (t.id === 'kalem' && ['kalem', 'kursun', 'fosfor'].includes(p.tool) ? p.tool : t.id), renkli = !['silgi', 'duvar', 'olcu', 'el', 'sec', 'tefris', 'kalibre'].includes(p.tool);
  const tus = (f: () => void) => (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); f(); } };
  return <svg class="cark" viewBox={`0 0 ${S} ${S}`} width={S} height={S} role="group" aria-label="Araç çarkı">
    <circle cx={M} cy={M} r={R0} class="cark-dis" />
    {ARACLAR.map((t, i) => { const a0 = i * 45 - 22.5, [x, y] = nokta((R0 + R1) / 2 + 1, i * 45), on = t === aktif, f = () => { a.tool(son(t)); secildi?.(); }; return <g key={t.id} class={'arac' + (on ? ' on' : '')} role="button" tabIndex={0} aria-label={`${t.ad} (${t.tus})`} aria-pressed={on} onClick={f} onKeyDown={tus(f)} onPointerEnter={() => setUst(t.ad)} onPointerLeave={() => setUst(null)}>
      <title>{`${t.ad} (${t.tus})`}</title><path d={dilim(a0, a0 + 45, R0 - 1.5, R1)} class="yuz" /><g transform={`translate(${x - 12} ${y - 12})`} class="im">{ikonYol(t.id === 'kalem' && on ? (p.tool === 'fosfor' ? 'fosfor' : p.tool === 'kursun' ? 'kursun' : 'kalem') : t.ikon)}</g></g>; })}
    {PALETTE.map((c, i) => { const a0 = i * 45 - 22.5, on = p.col === c.hex, f = () => { a.setPrefs({ col: c.hex }); if (a.sel.size) boya(c.hex); else if (!renkli) a.tool('kalem'); }; return <g key={c.hex} class={'renk' + (on ? ' on' : '')} role="button" tabIndex={0} aria-label={c.ad} aria-pressed={on} onClick={f} onKeyDown={tus(f)}><title>{c.ad}</title><path d={dilim(a0 + 0.9, a0 + 44.1, on ? R2 + 3 : R2 - 1, R3 + 1)} fill={c.hex} />{on && (() => { const [x, y] = nokta(57, i * 45); return <circle cx={x} cy={y} r="4.5" fill={c.hex === '#F2C230' ? '#111' : '#fff'} />; })()}</g>; })}
    <circle cx={M} cy={M} r={R3 - 3} class="cark-orta" />
    {kl ? <><circle cx={M} cy={M - 7} r={Math.min(15, Math.max(0.8, w / 2))} fill={p.tool === 'silgi' ? 'none' : p.col} stroke={p.tool === 'silgi' ? 'currentColor' : 'none'} opacity={p.tool === 'fosfor' ? 0.5 : 1} /><text x={M} y={M + 25} class="cark-yazi">{ust ?? w.toFixed(1).replace('.', ',')}</text></> : <text x={M} y={M + 4} class="cark-yazi b">{ust ?? (p.tool === 'duvar' ? p.wallT + ' cm' : aktif.ad)}</text>}
  </svg>;
  function boya(hex: string) { const l = a.els.filter((e) => a.sel.has(e.id) && 'col' in e && a.editable(e)); if (l.length) a.commit(l.map((e) => ({ ...e, col: hex }))); }
}

/** Seçili aracın ayarları */
export function AracAyari() {
  const a = useApp(), ui = useUi(), p = a.prefs, kl = KALIN[p.tool];
  const ayar = <>
    {['kalem', 'kursun', 'fosfor'].includes(p.tool) && <Secim ad="Kalem türü" v={p.tool} on={(v) => a.tool(v)} sec={[['kalem', 'Kalem'], ['kursun', 'Kurşun'], ['fosfor', 'Fosforlu']]} />}
    {p.tool === 'cizgi' && <Secim ad="Çizgi türü" v={p.dash ? 'k' : 'd'} on={(v) => a.setPrefs({ dash: v === 'k' })} sec={[['d', 'Düz'], ['k', 'Kesik']]} />}
    {['alan', 'dikdortgen'].includes(p.tool) && <Secim ad="Alan biçimi" v={p.tool} on={(v) => a.tool(v)} sec={[['alan', 'Çokgen'], ['dikdortgen', 'Dikdörtgen']]} />}
    {['sec', 'el', 'tefris'].includes(p.tool) && <Secim ad="Seçim aracı" v={p.tool === 'el' ? 'el' : 'sec'} on={(v) => a.tool(v)} sec={[['sec', 'Seç'], ['el', 'Kaydır']]} />}
    {p.tool === 'duvar' && <Secim ad="Duvar kalınlığı" v={String(p.wallT)} on={(v) => a.setPrefs({ wallT: +v })} sec={[['10', '10'], ['15', '15'], ['20', '20'], ['25', '25'], ['30', '30']]} />}
    {p.tool === 'kalibre' && <p class="ipucu">Görselde uzunluğunu bildiğin bir kenarın iki ucunu birleştir.</p>}
    {kl && <label class="kaydir"><span class="gizli">Kalınlık</span><input type="range" min={kl.min} max={kl.max} step={0.2} value={p.w[kl.ad]} onInput={(e) => a.setPrefs({ w: { ...p.w, [kl.ad]: +e.currentTarget.value } })} /></label>}
  </>;
  return <div class="arac-ayar">{ayar}{ui.ed?.poly && <div class="poly"><button class="d" onClick={() => ui.ed!.polyGeri()}>Son noktayı sil</button><button class="d ana" onClick={() => ui.ed!.bitir()}>Bitir</button></div>}</div>;
}

/** Telefonda çark kapalı durur; düğmeye dokununca açılır */
export function CarkDugme() {
  const a = useApp(), [acik, s] = useState(false), t = ARACLAR.find((x) => x.id === a.prefs.tool || x.grup?.includes(a.prefs.tool)) ?? ARACLAR[7];
  return <>{acik && <div class="cark-perde" onPointerDown={() => s(false)} />}{acik && <div class="cark-ac"><Cark secildi={() => s(false)} /><AracAyari /></div>}<button type="button" class="cark-dugme" aria-expanded={acik} aria-label={`Araç: ${t.ad}`} style={{ '--c': a.prefs.col }} onClick={() => s(!acik)}><Ikon ad={a.prefs.tool === 'fosfor' ? 'fosfor' : a.prefs.tool === 'kursun' ? 'kursun' : t.ikon} b={26} /></button></>;
}
