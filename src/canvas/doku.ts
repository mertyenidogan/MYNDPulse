/**
 * Kâğıt dokusu: taranmış kâğıdın yükselti haritası. Kuru kalem önce tepelere değer, bastırdıkça çukurlar da dolar;
 * her basınç düzeyi aynı haritanın başka bir eşiğidir, bu yüzden düzeyler iç içe geçer.
 * Taramalar MyPaint’in CC0 arka planlarından: ince = Ramón Miranda “HR_PastelPaper 01”, kaba = MrMamurk “c_3”.
 */
import inceYol from '../assets/kagit-ince.webp';
import kabaYol from '../assets/kagit-kaba.webp';

export type DokuAd = 'ince' | 'kaba';
const N = 384, KAPSAM = [0.05, 0.11, 0.19, 0.29, 0.41, 0.54, 0.68, 0.82, 0.93];
export const DUZEY = KAPSAM.length;
/** Dokunun bir noktası bundan küçük kalınca kalem dokusuz, tek tonla basılır */
export const UZAK = 0.34;
export const kapsam = (d: number) => KAPSAM[Math.max(0, Math.min(DUZEY - 1, Math.round(d)))];
const yuk: Partial<Record<DokuAd, Uint8Array>> = {}, maske = new Map<string, HTMLCanvasElement>(), renkli = new Map<string, CanvasPattern>();
export const dokuHazir = () => !!yuk.ince && !!yuk.kaba;

/** Dokular açılınca bir kez çağrılır; o ana kadar kuru kalemler düz tonla çizilir */
export async function dokuYukle() {
  await Promise.all(([['ince', inceYol], ['kaba', kabaYol]] as [DokuAd, string][]).map(async ([ad, yol]) => {
    const i = new Image(); i.src = yol; await i.decode(); const k = tuval(), c = k.getContext('2d', { willReadFrequently: true })!; c.drawImage(i, 0, 0, N, N); const d = c.getImageData(0, 0, N, N).data, h = new Uint8Array(N * N), n = new Uint32Array(256);
    for (let j = 0; j < h.length; j++) n[(h[j] = d[j * 4])]++;
    // Dağılım eşitlenir: eşik doğrudan örtme oranı olur
    let t = 0; const lut = new Uint8Array(256); for (let j = 0; j < 256; j++) { t += n[j]; lut[j] = Math.round((t / h.length) * 255); } for (let j = 0; j < h.length; j++) h[j] = lut[h[j]]; yuk[ad] = h;
  }));
}
const tuval = () => { const k = document.createElement('canvas'); k.width = k.height = N; return k; };
function maskeAl(ad: DokuAd, d: number) {
  const a = ad + d; let k = maske.get(a); if (k) return k; k = tuval(); const c = k.getContext('2d', { willReadFrequently: true })!, g = c.createImageData(N, N), h = yuk[ad]!, e = (1 - KAPSAM[d]) * 255;
  for (let i = 0; i < h.length; i++) g.data[i * 4 + 3] = Math.max(0, Math.min(255, 128 + (h[i] - e) * 9)); c.putImageData(g, 0, 0); maske.set(a, k); return k;
}
/**
 * Kuru kalemin boyası. Doku daha açılmadıysa aynı koyulukta düz ton döner.
 * olcek: dokunun bir noktası kaç cm. faz: her çizgi kâğıda biraz kayık basar, üst üste tarayınca koyulaşır.
 */
export function kuruBoya(c: CanvasRenderingContext2D, ad: DokuAd, d: number, renk: string, olcek: number, faz: [number, number]): string | CanvasPattern {
  d = Math.max(0, Math.min(DUZEY - 1, d)); if (!yuk[ad]) return renk + Math.round(KAPSAM[d] * 255).toString(16).padStart(2, '0');
  const a = ad + d + renk; let p = renkli.get(a);
  if (p) { renkli.delete(a); renkli.set(a, p); } else { const k = tuval(), x = k.getContext('2d', { willReadFrequently: true })!; x.drawImage(maskeAl(ad, d), 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = renk; x.fillRect(0, 0, N, N); p = c.createPattern(k, 'repeat')!; renkli.set(a, p); if (renkli.size > 48) renkli.delete(renkli.keys().next().value!); }
  p.setTransform(new DOMMatrix([olcek, 0, 0, olcek, faz[0] * olcek * N, faz[1] * olcek * N])); return p;
}
