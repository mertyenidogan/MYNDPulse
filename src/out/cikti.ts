/** Çıktılar: PNG, ölçekli PDF. DXF ve BIM paketi çekirdekte üretilir. */
import type { App } from '../app';
import type { BaseModel, Box, El } from '../core/types';
import { boxGrow } from '../core/geom';
import { drawBase, drawEl, drawEls, elBox, elsBox, KAGIT, type Draw } from '../canvas/render';
import { baseBox } from '../core/base';
import { GORUNUS_SINIR } from '../core/ai';
import { AYD_SINIR } from '../core/aydinger';
import { boxOk, boxUnion } from '../core/geom';
import wordmark from '../assets/mynd.svg?raw';

/** Çıktı alanı: pafta sınırı varsa o, yoksa bütün çizim */
export function ciktiKutusu(app: App, plan = false): Box { if (app.kagit && !plan) return app.home(); const s = app.sheet; if (s?.box) return s.box; let b = elsBox(plan ? app.plan() : app.visible()); if (app.base) { const q = baseBox(app.base); b = boxOk(b) ? boxUnion(b, q) : q; } return boxOk(b) ? boxGrow(b, 25) : [-300, -200, 300, 200]; }
const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const toBlob = (c: HTMLCanvasElement, t: string, q?: number) => new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('Görsel üretilemedi; daha düşük çözünürlük dene.'))), t, q));

/** Görsellerin yüklenmesini bekler ki çıktıda boş kalmasın */
async function bekle(app: App) { const hs = [...app.gorunen().filter((e) => e.k === 'img').map((e) => (e as { hash: string }).hash), ...(app.base?.images.map((i) => i.hash) ?? [])]; for (let i = 0; i < 40 && hs.some((h) => !app.image(h)); i++) await new Promise((r) => setTimeout(r, 150)); await document.fonts?.ready; }

/** kutuyu c üzerine px/cm ölçeğinde çizer; (ox, oy) sol üst köşe. Verilmezse açık kâğıdı ve altlığını basar */
export function planCiz(app: App, c: CanvasRenderingContext2D, b: Box, k: number, ox = 0, oy = 0, els: El[] = app.visible(), alt: BaseModel | null = app.altlik) {
  const d: Draw = { c, z: k, t: KAGIT.beyaz, img: (h) => app.image(h) }, ops = new Map(app.layers.map((l) => [l.id, l.op]));
  c.save(); c.beginPath(); c.rect(ox, oy, (b[2] - b[0]) * k, (b[3] - b[1]) * k); c.clip(); c.translate(ox - b[0] * k, oy + b[3] * k); c.scale(k, -k);
  for (const e of els) if (e.k === 'img') { c.globalAlpha = ops.get(e.L) ?? 1; drawEl(d, e, b); } c.globalAlpha = 1; if (alt) { c.globalAlpha = app.prefs.baseOp; drawBase(d, alt, app.prefs.baseVis, b); c.globalAlpha = 1; }
  drawEls(d, els, { base: app.prefs.baseVis.mekan ? alt : null, hepsi: app.planTum, op: (l) => ops.get(l) ?? 1, sira: (l) => app.layer(l).o, view: b }); c.restore();
}
export async function png(app: App, uzun = 2400, uc: HTMLCanvasElement | null = null): Promise<Blob> {
  if (uc) return toBlob(uc, 'image/png');   await bekle(app); const b = ciktiKutusu(app), k = uzun / Math.max(b[2] - b[0], b[3] - b[1]), c = canvas((b[2] - b[0]) * k, (b[3] - b[1]) * k), x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); planCiz(app, x, b, k); return toBlob(c, 'image/png');
}
/** AI'a giden görsel: plan, üstüne çizilmiş yüzeylerin görünüşleri ve açıksa 3B görünüm tek resimde */
export async function aiGorsel(app: App, uc: HTMLCanvasElement | null = null, aydResim?: (id: string) => Promise<HTMLCanvasElement | null>): Promise<Blob> {
  await bekle(app); const oz = app.yuzeyOzeti(), yz = oz.filter((y) => !y.kam).slice(0, GORUNUS_SINIR), ay = await Promise.all(oz.filter((y) => y.kam).slice(0, AYD_SINIR).map(async (y) => ({ y, c: (await aydResim?.(y.id)) ?? null }))); if (uc?.dataset.ayd && ay.some((q) => q.c && q.y.id === uc!.dataset.ayd)) uc = null; const W = 1800, A = 24, B = 40, alt = app.prefs.baseGor ? app.base : null, b = ciktiKutusu(app, true), k = Math.min(W / (b[2] - b[0]), (yz.length || ay.length || uc ? 1150 : 1800) / (b[3] - b[1])), tek = !yz.length && !ay.length && !uc;
  const S = (W - A) / 2, l: { ad: string; w: number; h: number; /** satırı tek başına kaplar */ tam?: boolean; ciz: (x: CanvasRenderingContext2D, ox: number, oy: number) => void }[] = []; if (uc) { const h = Math.min((S * uc.height) / uc.width, 900), w = (h * uc.width) / uc.height; l.push({ ad: '3B GÖRÜNÜM', w, h, ciz: (x, ox, oy) => x.drawImage(uc, ox, oy, w, h) }); }
  for (const { y, c } of ay) { const e = elsBox(y.els), en = c ? c.width / c.height : (e[2] - e[0] + 40) / (e[3] - e[1] + 40), /* bir iki aydınger tam genişlikte: çizim okunur kalsın */ tam = ay.length < 3, h = Math.min((tam ? W : S) / en, tam ? 1000 : 760), w = h * en, z = w / (e[2] - e[0] + 40); l.push({ ad: `[${y.no}] Aydınger: ${y.ad}`, w, h, tam, ciz: (x, ox, oy) => (c ? x.drawImage(c, ox, oy, w, h) : planCiz(app, x, [e[0] - 20, e[1] - 20, e[2] + 20, e[3] + 20], z, ox, oy, y.els, null)) }); }
  for (const y of yz) { const e = elsBox(y.els), dik = Math.abs(y.d.v[2]) > 0.9, q: Box = [e[0] - 110, dik ? Math.min(-20, e[1] - 20) : e[1] - 80, e[2] + 110, dik ? Math.max(app.katH + 15, e[3] + 20) : e[3] + 80], z = Math.min(S / (q[2] - q[0]), 620 / (q[3] - q[1])); l.push({ ad: `[${y.no}] ${y.ad}${y.mekan ? ', ' + y.mekan : ''}${y.kay ? `, ${y.kay} cm önünde` : ''}`, w: (q[2] - q[0]) * z, h: (q[3] - q[1]) * z, ciz: (x, ox, oy) => planCiz(app, x, q, z, ox, oy, y.els, app.gorunusu(app.yuzey(y.id)!)) }); }
  const yer: [number, number][] = []; let y = tek ? 0 : B + (b[3] - b[1]) * k + A; for (let i = 0; i < l.length; ) { const iki = !l[i].tam && !!l[i + 1] && !l[i + 1].tam; yer.push([0, y]); if (iki) yer.push([S + A, y]); y += B + Math.max(l[i].h, iki ? l[i + 1].h : 0) + A; i += iki ? 2 : 1; }
  const c = canvas(tek ? (b[2] - b[0]) * k : W, tek ? (b[3] - b[1]) * k : y), x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); const ad = (t: string, ox: number, oy: number, w: number) => { x.fillStyle = '#111'; x.font = "600 20px 'Archivo Variable', sans-serif"; x.textBaseline = 'middle'; x.fillText(t, ox + 10, oy + B / 2, w - 20); };
  planCiz(app, x, b, k, 0, tek ? 0 : B, app.plan(), alt); if (!tek) ad('PLAN', 0, 0, W); l.forEach((q, i) => { const [ox, oy] = yer[i]; ad(q.ad, ox, oy, q.tam ? W : S); q.ciz(x, ox, oy + B); x.strokeStyle = '#C9CDD3'; x.lineWidth = 1.5; x.strokeRect(ox + 0.75, oy + B, q.w - 1.5, q.h); }); return toBlob(c, 'image/png');
}
let logo: Promise<HTMLImageElement> | null = null;
const logoImg = () => (logo ??= (async () => { const i = new Image(); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(wordmark.replace(/currentColor/g, '#111')); await i.decode(); return i; })());

export const KAGITLAR = { A4: [297, 210], A3: [420, 297], A2: [594, 420], A1: [841, 594] } as const;
export type KagitAdi = keyof typeof KAGITLAR;
const PAY = 10, ANTET = 18; // mm
/** Kutunun sığdığı en küçük kâğıt; hiçbiri yetmezse null */
export function kagitSec(b: Box, olcek: number): KagitAdi | null { const w = ((b[2] - b[0]) * 10) / olcek, h = ((b[3] - b[1]) * 10) / olcek; for (const k of ['A4', 'A3', 'A2', 'A1'] as KagitAdi[]) { const [W, H] = KAGITLAR[k]; if (w <= W - 2 * PAY && h <= H - 2 * PAY - ANTET) return k; } return null; }
export async function pdf(app: App, olcek: number, kagit: KagitAdi): Promise<Blob> {
  await bekle(app); const b0 = ciktiKutusu(app), [W, H] = KAGITLAR[kagit], dpi = kagit === 'A1' ? 170 : kagit === 'A2' ? 200 : 254, P = dpi / 25.4, k = (10 / olcek) * P; // piksel / cm
  const aw = W - 2 * PAY, ah = H - 2 * PAY - ANTET, cw = (aw * olcek) / 10, ch = (ah * olcek) / 10, mx = (b0[0] + b0[2]) / 2, my = (b0[1] + b0[3]) / 2, b: Box = [mx - cw / 2, my - ch / 2, mx + cw / 2, my + ch / 2];
  const c = canvas(W * P, H * P), x = c.getContext('2d'); if (!x) throw new Error('Bu kâğıt boyu cihaz belleğine sığmadı; daha küçük kâğıt seç.'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); planCiz(app, x, b, k, PAY * P, PAY * P);
  // Antet
  const m = app.meta(), y = (H - PAY - ANTET) * P, mm = (n: number) => n * P; x.strokeStyle = '#111'; x.lineWidth = mm(0.35); x.strokeRect(mm(PAY), mm(PAY), mm(aw), mm(H - 2 * PAY)); x.beginPath(); x.moveTo(mm(PAY), y); x.lineTo(mm(W - PAY), y); x.stroke();
  const L = await logoImg(), lh = mm(6.5), lw = (lh * L.naturalWidth) / L.naturalHeight; x.drawImage(L, mm(PAY + 5), y + mm(ANTET / 2) - lh / 2, lw, lh);
  const yaz = (s: string, X: number, Y: number, h: number, w = 500, f = "'Archivo Variable'", al: CanvasTextAlign = 'left', max?: number) => { x.fillStyle = '#111'; x.textAlign = al; x.textBaseline = 'alphabetic'; x.font = `${w} ${mm(h)}px ${f}, sans-serif`; x.fillText(s, X, Y, max); };
  const X = mm(PAY + 5) + lw + mm(8), son = mm(W - PAY - 5), orta = son - X - mm(52); yaz([m.code, m.project].filter(Boolean).join('  '), X, y + mm(7.2), 3.6, 650, undefined, 'left', orta); yaz([m.sheet, `Öneri ${m.proposal}${m.title ? ': ' + m.title : ''}`, m.revision].filter(Boolean).join('  ·  '), X, y + mm(13), 2.9, 450, undefined, 'left', orta);
  yaz(`1/${olcek}`, son, y + mm(7.2), 3.8, 500, "'IBM Plex Mono'", 'right'); yaz(`${m.at}  ${kagit}`, son, y + mm(13), 2.5, 400, "'IBM Plex Mono'", 'right');
  // Çizgisel ölçek: çıktı küçültülürse de okunur
  const adim = olcek >= 200 ? 500 : olcek >= 100 ? 200 : 100, bl = adim * k, bx = mm(PAY + 5), by = y - mm(5); x.lineWidth = mm(0.25); for (let i = 0; i < 2; i++) { x.fillStyle = i ? '#fff' : '#111'; x.fillRect(bx + i * bl, by, bl, mm(1.4)); x.strokeRect(bx + i * bl, by, bl, mm(1.4)); } yaz('0', bx, by - mm(1), 2, 400, "'IBM Plex Mono'"); yaz(`${(adim * 2) / 100} m`, bx + 2 * bl, by - mm(1), 2, 400, "'IBM Plex Mono'", 'center');
  const j = new Uint8Array(await (await toBlob(c, 'image/jpeg', 0.93)).arrayBuffer()); return pdfYap(j, c.width, c.height, W, H, [m.code, m.project, m.sheet, 'Öneri ' + m.proposal].filter(Boolean).join(' '));
}
/** Tek sayfa, tek JPEG'li küçük PDF: gerçek sayfa boyutu sayesinde ölçekli basılır */
export function pdfYap(jpg: Uint8Array, pw: number, ph: number, mmW: number, mmH: number, baslik: string): Blob {
  const e = new TextEncoder(), parts: Uint8Array[] = [], off: number[] = []; let n = 0; const w = (d: Uint8Array | string) => { const u = typeof d === 'string' ? e.encode(d) : d; parts.push(u); n += u.length; }, obj = (i: number, s: string) => { off[i] = n; w(`${i} 0 obj\n${s}\nendobj\n`); };
  const W = ((mmW * 72) / 25.4).toFixed(3), H = ((mmH * 72) / 25.4).toFixed(3), utf = 'FEFF' + [...Array(baslik.length)].map((_, i) => baslik.charCodeAt(i).toString(16).padStart(4, '0')).join('').toUpperCase(), cs = `q ${W} 0 0 ${H} 0 0 cm /G Do Q`;
  w('%PDF-1.4\n%\u00e2\u00e3\n'); obj(1, '<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /PrintScaling /None >> >>'); obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>'); obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /G 4 0 R >> >> /Contents 5 0 R >>`);
  off[4] = n; w(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${pw} /Height ${ph} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`); w(jpg); w('\nendstream\nendobj\n'); obj(5, `<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`); obj(6, `<< /Title <${utf}> /Producer (MYND Eskiz) >>`);
  const x = n; w(`xref\n0 7\n0000000000 65535 f \n${off.slice(1).map((o) => String(o).padStart(10, '0') + ' 00000 n ').join('\n')}\ntrailer\n<< /Size 7 /Root 1 0 R /Info 6 0 R >>\nstartxref\n${x}\n%%EOF\n`); return new Blob(parts as BlobPart[], { type: 'application/pdf' });
}
export { elBox };
