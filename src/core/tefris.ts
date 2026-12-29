/**
 * Parametrik plan sembolleri. Yerel koordinat: merkez (0,0), X sağa, Y yukarı.
 * Nesnenin ARKASI (duvara gelen yüzü) +d/2, önü -d/2. Açı saat yönünün tersine derece.
 * Semboller basit geometriden oluşur; aynı tanım ekranda, PDF'te ve DXF'te kullanılır.
 */
import { merdivenKutuda, merdivenMi, merdivenSembol } from './merdiven';
import { boyu, insanMi, rastgele, siluet, tac, type EskizTur } from './siluet';
import type { Furn } from './types';
export type Prim =
  | ['r', number, number, number, number, number?]
  | ['l', number, number, number, number]
  | ['c', number, number, number]
  | ['e', number, number, number, number]
  | ['a', number, number, number, number, number]
  | ['p', number[], (0 | 1)?];
export interface Sym { o: Prim[]; i?: Prim[]; /** dolgusuz: altındaki çizgiyi kapatmaz */ acik?: boolean; /** çevreler tek parça, mürekkeple dolu */ dolu?: boolean }
export interface Item {
  id: string; ad: string; kat: string; w: number; d: number;
  /** duvara yaslanır */
  duvar?: boolean;
  /** duvarın içine oturur (kapı, pencere) */
  bosluk?: boolean;
  /** önünde bırakılması gereken kullanım payı, cm */
  pay?: number;
  /** boyut sabit (en-boy oranı korunur ya da değişmez) */
  sabit?: boolean;
  /** ailenin ara boyu: listede yer kaplamaz, arayınca ve çevirince gelir */
  tur?: boolean;
  ara?: string;
  /** üst üste gelmesi çakışma sayılmaz */
  gecirgen?: boolean;
  /** plandaki izi 3B'de zemine çizili kalır, kütlesi yoktur */
  duz?: boolean;
  /** 3B'de ve görünüşte bakana dönük eskiz olarak durur */
  eskiz?: EskizTur;
  /** dolu silüet: görünüşe de çizilir, w en, d boydur */
  siluet?: EskizTur;
  /** en ile boy birlikte değişir */
  oran?: boolean;
  ciz: (w: number, d: number) => Sym;
}

const R = (x0: number, y0: number, x1: number, y1: number, r = 0): Prim => ['r', x0, y0, x1, y1, r];
const L = (a: number, b: number, c: number, d: number): Prim => ['l', a, b, c, d];
const C = (x: number, y: number, r: number): Prim => ['c', x, y, r];
const E = (x: number, y: number, a: number, b: number): Prim => ['e', x, y, a, b];
const A = (x: number, y: number, r: number, a0: number, a1: number): Prim => ['a', x, y, r, a0, a1];
const P = (p: number[], c: 0 | 1 = 1): Prim => ['p', p, c];
const dik = (w: number, d: number, r = 0): Prim => R(-w / 2, -d / 2, w / 2, d / 2, r);

function kanepe(n: number) {
  return (w: number, d: number): Sym => {
    const k = Math.min(18, w * 0.12), s = Math.min(22, d * 0.26), x = w / 2, y = d / 2, i: Prim[] = [
      R(-x + k, -y, x - k, y - s, 4), R(-x, -y + 4, -x + k, y, 5), R(x - k, -y + 4, x, y, 5),
    ];
    for (let q = 1; q < n; q++) { const cx = -x + k + ((w - 2 * k) * q) / n; i.push(L(cx, -y, cx, y - s)); }
    return { o: [dik(w, d, 7)], i };
  };
}
function yatak(yastik: 1 | 2) {
  return (w: number, d: number): Sym => {
    const x = w / 2, y = d / 2, i: Prim[] = [L(-x, y - 6, x, y - 6)];
    const pw = yastik === 2 ? (w - 24) / 2 : w - 20, ph = Math.min(42, d * 0.22);
    if (yastik === 2) i.push(R(-x + 8, y - 12 - ph, -x + 8 + pw, y - 12, 6), R(x - 8 - pw, y - 12 - ph, x - 8, y - 12, 6));
    else i.push(R(-pw / 2, y - 12 - ph, pw / 2, y - 12, 6));
    const k = y - 24 - ph;
    i.push(L(-x, k, x, k), L(-x, k - 22, x * 0.2, k - 22), L(x * 0.2, k - 22, x, k));
    return { o: [dik(w, d, 4)], i };
  };
}
const sandalyeP = (cx: number, cy: number, yon: 0 | 90 | 180 | 270, g = 44): Prim[] => {
  // yon: sandalyenin sırtının baktığı yön
  const h = g / 2, s = 5;
  const sirt: Record<number, Prim> = {
    0: R(cx + h - s, cy - h, cx + h, cy + h, 2), 90: R(cx - h, cy + h - s, cx + h, cy + h, 2),
    180: R(cx - h, cy - h, cx - h + s, cy + h, 2), 270: R(cx - h, cy - h, cx + h, cy - h + s, 2),
  };
  return [R(cx - h, cy - h, cx + h, cy + h, 6), sirt[yon]];
};
/** Masanın önündeki tek sandalye; küçülen ölçüye uyar */
const onSandalye = (w: number, d: number, g: number) => { const k = Math.min(g, d * 0.44, w * 0.8); return sandalyeP(0, -d / 2 + k / 2, 270, k); };
/** Masa + sandalyeler; w ve d sandalyeler dahil dış ölçü. BIM'den sandalyesiz gelen masa yalnız tabladır. */
function masa(ust: number, yan: 0 | 1) {
  return (w: number, d: number): Sym => {
    if (d < 120) return { o: [dik(w, d, 2)] };
    const o: Prim[] = [], pd = 38, tx = w / 2 - (yan ? pd : 0), ty = d / 2 - pd;
    for (let q = 0; q < ust; q++) {
      const cx = -tx + (2 * tx * (q + 0.5)) / ust, g = Math.min(44, (2 * tx) / ust - 6);
      o.push(...sandalyeP(cx, d / 2 - g / 2, 90, g), ...sandalyeP(cx, -d / 2 + g / 2, 270, g));
    }
    if (yan) o.push(...sandalyeP(w / 2 - 22, 0, 0), ...sandalyeP(-w / 2 + 22, 0, 180));
    o.push(R(-tx, -ty, tx, ty, 2));
    return { o };
  };
}
function yuvarlakMasa(n: number) {
  return (w: number, d: number): Sym => {
    if (Math.min(w, d) < 130) return { o: [E(0, 0, w / 2, d / 2)] };
    const rr = Math.min(w, d) / 2, o: Prim[] = [];
    for (let q = 0; q < n; q++) {
      const a = (q / n) * 2 * Math.PI + Math.PI / 2, cx = (rr - 23) * Math.cos(a), cy = (rr - 23) * Math.sin(a);
      const g = 20, c = Math.cos(a), s = Math.sin(a), k = (x: number, y: number) => [cx + x * c - y * s, cy + x * s + y * c];
      o.push(P([...k(-g, -g), ...k(g, -g), ...k(g, g), ...k(-g, g)]), P([...k(g - 5, -g), ...k(g, -g), ...k(g, g), ...k(g - 5, g)]));
    }
    o.push(C(0, 0, Math.max(20, rr - 38)));
    return { o };
  };
}
/** kapak < 20: kapak sayısı, değilse bir kapağın yaklaşık eni */
function dolap(kapak: number, aski = false) {
  return (w: number, d: number): Sym => {
    if (kapak >= 20) return dolap(Math.max(1, Math.round(w / kapak)), aski)(w, d);
    const x = w / 2, y = d / 2, i: Prim[] = [L(-x, -y + 2.5, x, -y + 2.5)];
    for (let q = 1; q < kapak; q++) i.push(L(-x + (w * q) / kapak, -y, -x + (w * q) / kapak, y));
    if (aski) { i.push(L(-x + 4, 0, x - 4, 0)); for (let q = 12; q < w - 8; q += 14) i.push(L(-x + q - 3, -d * 0.32, -x + q + 3, d * 0.32)); }
    return { o: [dik(w, d)], i };
  };
}
/** Karşılıklı ofis masaları; w ve d sandalyeler dahil */
const ofisAda = (n: number) => (w: number, d: number): Sym => {
  const o: Prim[] = [], i: Prim[] = [], h = d / 2 - 50, k = w / n;
  for (let q = 0; q < n; q++) { const cx = -w / 2 + k * (q + 0.5); o.push(...sandalyeP(cx, d / 2 - 26, 90, 50), ...sandalyeP(cx, -d / 2 + 26, 270, 50)); i.push(R(cx - 26, 8, cx + 26, 13), R(cx - 26, -13, cx + 26, -8)); if (q) i.push(L(cx - k / 2, -h, cx - k / 2, h)); }
  return { o: [...o, R(-w / 2, -h, w / 2, h)], i: [L(-w / 2, 0, w / 2, 0), ...i] };
};
const capraz = (w: number, d: number): Prim[] => [L(-w / 2, -d / 2, w / 2, d / 2), L(-w / 2, d / 2, w / 2, -d / 2)];


/* ---- insan ve ağaç ---- */
/** Kapalı eğri: r açıya göre */
const egriP = (n: number, r: (a: number) => number, x = 0, y = 0): Prim => P(Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * Math.PI, k = r(a); return [x + k * Math.cos(a), y + k * Math.sin(a)]; }).flat());
/** Ölçü verilen kutuya tam oturtur */
const sigdir = (s: Sym, w: number, d: number): Sym => { const l = [...s.o, ...(s.i ?? [])].flatMap((p) => (p[0] === 'p' ? [p[1]] : [])), X = Math.max(...l.flatMap((p) => p.filter((_, i) => !(i % 2)).map(Math.abs))), Y = Math.max(...l.flatMap((p) => p.filter((_, i) => i % 2).map(Math.abs))), f = (p: Prim): Prim => (p[0] === 'p' ? P(p[1].map((v, i) => (i % 2 ? (v / Y) * (d / 2) : (v / X) * (w / 2))), p[2]) : p); return { ...s, o: s.o.map(f), i: s.i?.map(f) }; };
const agacP = (w: number, d: number): Sym => { const L = tac(rastgele(29 + Math.round(w)), 3, 0), r = rastgele(7), g = Math.max(4, Math.min(w, d) * 0.03); return { ...sigdir({ o: [P(L[0].slice(0, 42).flat())], i: [...L.slice(1).map((l) => P(l.flat(), 0)), C(0, 0, g), ...Array.from({ length: 7 }, (_, k): Prim => { const a = (k / 7) * 6.28 + r(), b = 0.3 + r() * 0.35, c = a + (r() - 0.5) * 0.5; return P([Math.cos(a) * 0.07, Math.sin(a) * 0.07, Math.cos(c) * b, Math.sin(c) * b], 0); })] }, w, d), acik: true }; };
const camP = (w: number, d: number): Sym => { const r = rastgele(11), n = 22, p: number[] = [], i: Prim[] = []; for (let q = 0; q < n * 2; q++) { const a = (q / (n * 2)) * 2 * Math.PI, k = q % 2 ? 0.78 : 0.93 + r() * 0.07; p.push(k * Math.cos(a), k * Math.sin(a)); if (!(q % 2)) i.push(P([0.1 * Math.cos(a), 0.1 * Math.sin(a), k * 0.72 * Math.cos(a), k * 0.72 * Math.sin(a)], 0)); } return { ...sigdir({ o: [P(p)], i }, w, d), acik: true }; };
const serviP = (w: number, d: number): Sym => ({ ...sigdir({ o: [egriP(40, (a) => 0.93 + 0.05 * Math.sin(9 * a) + 0.03 * Math.sin(17 * a))], i: [egriP(32, (a) => 0.58 + 0.05 * Math.sin(7 * a + 1)), egriP(20, (a) => 0.24 + 0.03 * Math.sin(5 * a))] }, w, d), acik: true });
const palmiyeP = (w: number, d: number): Sym => { const r = rastgele(5), o: Prim[] = [], i: Prim[] = []; for (let k = 0; k < 10; k++) { const a = (k / 10) * 2 * Math.PI + r() * 0.2, b = 0.88 + r() * 0.12, S = (q: number, y: number) => [Math.cos(a) * q - Math.sin(a) * y, Math.sin(a) * q + Math.cos(a) * y]; o.push(P([...S(0.06, 0), ...S(b * 0.35, 0.09), ...S(b * 0.7, 0.08), ...S(b, 0), ...S(b * 0.7, -0.08), ...S(b * 0.35, -0.09)])); i.push(P([...S(0.06, 0), ...S(b * 0.94, 0)], 0)); } return { ...sigdir({ o, i }, w, d), acik: true }; };
const caliP = (w: number, d: number): Sym => { const r = rastgele(3); return { ...sigdir({ o: [egriP(56, (a) => 0.86 + 0.14 * Math.abs(Math.sin(4 * a + 0.4)))], i: Array.from({ length: 8 }, (): Prim => { const a = r() * 6.28, q = 0.15 + r() * 0.5, x = Math.cos(a) * q, y = Math.sin(a) * q; return P([x - 0.08, y - 0.05, x, y + 0.05, x + 0.08, y - 0.05], 0); }) }, w, d), acik: true }; };
const BITKI: Item[] = ([['agac', 'Ağaç', 300, 'agac', agacP, 'yapraklı tree'], ['agac-cam', 'Çam', 280, 'cam', camP, 'iğne yapraklı ladin'], ['agac-servi', 'Servi', 110, 'servi', serviP, 'selvi'], ['agac-palmiye', 'Palmiye', 320, 'palmiye', palmiyeP, 'hurma'], ['cali', 'Çalı', 120, 'cali', caliP, 'çit bitki']] as [string, string, number, EskizTur, (w: number, d: number) => Sym, string][]).map(([id, ad, w, eskiz, f, ara]) => ({ id, ad, kat: 'İnsan ve ağaç', w, d: w, gecirgen: true, eskiz, oran: id !== 'cali', ara, ciz: f }));
/** Üstten insan: omuz ve baş. Yüzü öne, -Y yönüne bakar */
const ustten = (x: number, y: number, k: number): Sym => ({ o: [E(x, y + 4 * k, 24 * k, 10.5 * k), C(x, y, 9.5 * k)], i: [L(x - 3 * k, y - 9 * k, x, y - 12 * k), L(x + 3 * k, y - 9 * k, x, y - 12 * k)] });
const olcekli = (w0: number, f: (k: number) => Sym) => (w: number, _d: number): Sym => f(w / w0);
const KISI: Item[] = [
  { id: 'insan', ad: 'Ayakta', kat: 'İnsan ve ağaç', w: 50, d: 30, eskiz: 'insan', ara: 'insan kişi figür', ciz: olcekli(50, (k) => ustten(0, 0, k)) },
  { id: 'insan-yuruyen', ad: 'Yürüyen', kat: 'İnsan ve ağaç', w: 50, d: 74, eskiz: 'yuruyen', ara: 'insan kişi figür', ciz: olcekli(50, (k) => { const s = ustten(0, 0, k); return { o: [E(-9 * k, -24 * k, 5 * k, 12 * k), E(9 * k, 24 * k, 5 * k, 12 * k), ...s.o], i: s.i }; }) },
  { id: 'insan-cift', ad: 'İki kişi', kat: 'İnsan ve ağaç', w: 104, d: 30, eskiz: 'cift', ara: 'insan kişi çift figür', ciz: olcekli(104, (k) => { const a = ustten(-26 * k, 0, k), b = ustten(27 * k, 0, k * 0.94); return { o: [...a.o, ...b.o], i: [...a.i!, ...b.i!] }; }) },
  { id: 'insan-cocuk', ad: 'Çocuk', kat: 'İnsan ve ağaç', w: 34, d: 24, eskiz: 'cocuk', ara: 'insan kişi figür', ciz: olcekli(34, (k) => ustten(0, 0, k * 0.68)) },
  { id: 'insan-oturan', ad: 'Oturan', kat: 'İnsan ve ağaç', w: 50, d: 76, eskiz: 'oturan', ara: 'insan kişi figür', ciz: olcekli(50, (k) => { const s = ustten(0, 23 * k, k); return { o: [R(-14 * k, -34 * k, -3 * k, 22 * k, 5 * k), R(3 * k, -34 * k, 14 * k, 22 * k, 5 * k), ...s.o], i: s.i }; }) },
].map((t) => ({ ...t, gecirgen: true, oran: true }) as Item);
/** Siluetin ilk eni ve boyu; çizgisi ilk kullanıldığında hesaplanır */
const SIL: [EskizTur, string, number, number, string][] = [['insan', 'Ayakta', 61, 175, 'insan'], ['yuruyen', 'Yürüyen', 72, 175, 'insan'], ['cift', 'İki kişi', 107, 175, 'insan'], ['cocuk', 'Çocuk', 49, 112, 'insan'], ['oturan', 'Oturan', 72, 133, 'insan'], ['agac', 'Ağaç', 340, 600, 'ağaç'], ['cam', 'Çam', 300, 715, 'ağaç'], ['servi', 'Servi', 120, 616, 'ağaç'], ['palmiye', 'Palmiye', 330, 600, 'ağaç'], ['cali', 'Çalı', 130, 101, 'ağaç bitki']];
const SILUET: Item[] = SIL.map(([t, ad, w, d, ara]) => ({ id: 'siluet-' + t, ad, kat: 'Siluet', w, d, gecirgen: true, duz: true, siluet: t, oran: true, ara: 'siluet görünüş kesit figür ' + ara, ciz: (a, b) => { const s = siluet(t); return { o: s.l.map((l) => P(l.flatMap(([x, y]) => [(x / s.w) * a, (y / s.h) * b - b / 2]))), dolu: true }; } }));
/** 3B'deki figürün boyu, cm */
export const figurBoyu = (f: string, w: number, s: number): number => { const t = item(f); return !t?.eskiz ? 0 : insanMi(t.eskiz) ? (boyu(t.eskiz, t.w, s) * w) / t.w : boyu(t.eskiz, w, s); };
export const TEFRIS: Item[] = [
  // Oturma
  { id: 'koltuk-dortlu', ad: 'Dörtlü koltuk', kat: 'Oturma', w: 285, d: 90, duvar: true, pay: 45, tur: true, ara: 'kanepe sofa', ciz: kanepe(4) },
  { id: 'koltuk-uclu', ad: 'Üçlü koltuk', kat: 'Oturma', w: 220, d: 90, duvar: true, pay: 45, ara: 'kanepe sofa', ciz: kanepe(3) },
  { id: 'koltuk-ikili', ad: 'İkili koltuk', kat: 'Oturma', w: 165, d: 90, duvar: true, pay: 45, ara: 'kanepe sofa', ciz: kanepe(2) },
  { id: 'koltuk-tekli', ad: 'Tekli koltuk', kat: 'Oturma', w: 85, d: 85, duvar: true, pay: 45, ara: 'berjer', ciz: kanepe(1) },
  {
    id: 'koltuk-kose', ad: 'Köşe koltuk', kat: 'Oturma', w: 280, d: 200, duvar: true, pay: 45, ara: 'L koltuk', ciz: (w, d) => {
      const x = w / 2, y = d / 2, g = Math.min(92, d * 0.6), s = 20;
      return {
        o: [P([-x, y, x, y, x, y - g, -x + g, y - g, -x + g, -y, -x, -y])],
        i: [P([-x + s, -y, -x + s, y - s, x - 16, y - s], 0), L(x - 16, y, x - 16, y - g), L(-x + g, y - g, -x + g, y - s), L((x - 16 - x + g) / 2, y - g, (x - 16 - x + g) / 2, y - s), L(-x + s, y - g, -x + g, y - g)],
      };
    },
  },
  {
    id: 'koltuk-u', ad: 'U koltuk', kat: 'Oturma', w: 320, d: 200, duvar: true, pay: 45, tur: true, ara: 'köşe', ciz: (w, d) => {
      const x = w / 2, y = d / 2, g = Math.min(92, d * 0.6, w * 0.32), s = 20;
      return {
        o: [P([-x, y, x, y, x, -y, x - g, -y, x - g, y - g, -x + g, y - g, -x + g, -y, -x, -y])],
        i: [P([-x + s, -y, -x + s, y - s, x - s, y - s, x - s, -y], 0), L(-x + g, y - g, -x + g, y - s), L(x - g, y - g, x - g, y - s), L(0, y - g, 0, y - s), L(-x + s, y - g, -x + g, y - g), L(x - g, y - g, x - s, y - g)],
      };
    },
  },
  { id: 'berjer', ad: 'Berjer', kat: 'Oturma', w: 72, d: 76, pay: 45, ciz: (w, d) => ({ o: [dik(w, d, 26)], i: [R(-w / 2 + 11, -d / 2, w / 2 - 11, d / 2 - 16, 12)] }) },
  { id: 'puf', ad: 'Puf', kat: 'Oturma', w: 45, d: 45, ciz: (w, d) => ({ o: [E(0, 0, w / 2, d / 2)] }) },
  { id: 'sehpa', ad: 'Orta sehpa', kat: 'Oturma', w: 110, d: 60, ciz: (w, d) => ({ o: [dik(w, d, 3)], i: [R(-w / 2 + 5, -d / 2 + 5, w / 2 - 5, d / 2 - 5, 2)] }) },
  { id: 'sehpa-yuvarlak', ad: 'Yuvarlak sehpa', kat: 'Oturma', w: 80, d: 80, ciz: (w, d) => ({ o: [E(0, 0, w / 2, d / 2)], i: [E(0, 0, w / 2 - 5, d / 2 - 5)] }) },
  { id: 'tv-unitesi', ad: 'TV ünitesi', kat: 'Oturma', w: 180, d: 40, duvar: true, ara: 'televizyon', ciz: (w, d) => ({ o: [dik(w, d)], i: [R(-w * 0.33, d / 2 - 14, w * 0.33, d / 2 - 8), L(-w / 2, -d / 2 + 2.5, w / 2, -d / 2 + 2.5)] }) },
  { id: 'kitaplik', ad: 'Kitaplık', kat: 'Oturma', w: 120, d: 32, duvar: true, pay: 60, ciz: dolap(40) },
  // Yemek
  { id: 'masa-2', ad: 'Yemek masası 2 kişi', kat: 'Yemek', w: 70, d: 146, tur: true, ara: 'iki', ciz: masa(1, 0) },
  { id: 'masa-4', ad: 'Yemek masası 4 kişi', kat: 'Yemek', w: 120, d: 156, ara: 'dört', ciz: masa(2, 0) },
  { id: 'masa-6', ad: 'Yemek masası 6 kişi', kat: 'Yemek', w: 236, d: 166, ara: 'altı', ciz: masa(2, 1) },
  { id: 'masa-8', ad: 'Yemek masası 8 kişi', kat: 'Yemek', w: 296, d: 176, ara: 'sekiz', ciz: masa(3, 1) },
  { id: 'masa-10', ad: 'Yemek masası 10 kişi', kat: 'Yemek', w: 356, d: 176, tur: true, ara: 'on', ciz: masa(4, 1) },
  { id: 'masa-12', ad: 'Yemek masası 12 kişi', kat: 'Yemek', w: 416, d: 186, tur: true, ara: 'on iki', ciz: masa(5, 1) },
  { id: 'masa-6-ince', ad: 'Yemek masası 6 kişi, başı boş', kat: 'Yemek', w: 180, d: 166, tur: true, ciz: masa(3, 0) },
  { id: 'masa-8-ince', ad: 'Yemek masası 8 kişi, başı boş', kat: 'Yemek', w: 240, d: 166, tur: true, ciz: masa(4, 0) },
  { id: 'masa-10-ince', ad: 'Yemek masası 10 kişi, başı boş', kat: 'Yemek', w: 300, d: 176, tur: true, ciz: masa(5, 0) },
  ...([[2, 136], [5, 190], [6, 206], [8, 240], [10, 270]] as const).map(([n, w]): Item => ({ id: 'yuvarlak-' + n, ad: `Yuvarlak masa ${n} kişi`, kat: 'Yemek', w, d: w, tur: true, ciz: yuvarlakMasa(n) })),
  { id: 'masa-yuvarlak', ad: 'Yuvarlak masa', kat: 'Yemek', w: 180, d: 180, ciz: yuvarlakMasa(4) },
  { id: 'sandalye', ad: 'Sandalye', kat: 'Yemek', w: 45, d: 48, ciz: (w, d) => ({ o: [dik(w, d, 6)], i: [L(-w / 2, d / 2 - 6, w / 2, d / 2 - 6)] }) },
  { id: 'bar-taburesi', ad: 'Bar taburesi', kat: 'Yemek', w: 38, d: 38, ciz: (w, d) => ({ o: [E(0, 0, w / 2, d / 2)], i: [E(0, 0, w / 2 - 5, d / 2 - 5)] }) },
  // Yatak odası
  { id: 'yatak-cift', ad: 'Çift kişilik yatak', kat: 'Yatak', w: 160, d: 205, duvar: true, pay: 60, ciz: yatak(2) },
  { id: 'yatak-king', ad: 'Geniş yatak', kat: 'Yatak', w: 180, d: 205, duvar: true, pay: 60, ara: 'king', ciz: yatak(2) },
  { id: 'yatak-tek', ad: 'Tek kişilik yatak', kat: 'Yatak', w: 90, d: 200, duvar: true, pay: 60, ciz: yatak(1) },
  { id: 'yatak-bebek', ad: 'Bebek yatağı', kat: 'Yatak', w: 70, d: 130, duvar: true, ciz: (w, d) => ({ o: [dik(w, d)], i: [R(-w / 2 + 4, -d / 2 + 4, w / 2 - 4, d / 2 - 4, 4), E(0, d / 2 - 24, w * 0.28, 11)] }) },
  { id: 'komodin', ad: 'Komodin', kat: 'Yatak', w: 50, d: 40, duvar: true, ciz: (w, d) => ({ o: [dik(w, d)], i: [C(0, 0, Math.min(w, d) * 0.28)] }) },
  { id: 'gardirop', ad: 'Gardırop', kat: 'Yatak', w: 180, d: 60, duvar: true, pay: 70, ara: 'dolap', ciz: dolap(45, true) },
  { id: 'gardirop-surgulu', ad: 'Sürgülü gardırop', kat: 'Yatak', w: 240, d: 65, duvar: true, pay: 60, ara: 'dolap', ciz: (w, d) => { const s = dolap(1, true)(w, d); s.i!.push(L(-w / 2, -d / 2 + 5, 6, -d / 2 + 5), L(-6, -d / 2 + 8, w / 2, -d / 2 + 8)); return s; } },
  { id: 'sifonyer', ad: 'Şifonyer', kat: 'Yatak', w: 100, d: 48, duvar: true, pay: 60, ciz: dolap(2) },
  { id: 'makyaj', ad: 'Makyaj masası', kat: 'Yatak', w: 100, d: 90, duvar: true, ciz: (w, d) => ({ o: [...onSandalye(w, d, 40), R(-w / 2, 0, w / 2, d / 2)], i: [R(-w * 0.3, d / 2 - 6, w * 0.3, d / 2 - 3)] }) },
  { id: 'calisma', ad: 'Çalışma masası', kat: 'Yatak', w: 120, d: 105, duvar: true, ara: 'ofis çocuk', ciz: (w, d) => d < 85 ? { o: [dik(w, d)], i: [R(-w * 0.18, d * 0.3, w * 0.18, d * 0.38)] } : ({ o: [...onSandalye(w, d, 46), R(-w / 2, d / 2 - d * 0.57, w / 2, d / 2)], i: [R(-w * 0.18, d / 2 - d * 0.15, w * 0.18, d / 2 - d * 0.11)] }) },
  // Mutfak
  { id: 'tezgah', ad: 'Mutfak tezgâhı', kat: 'Mutfak', w: 240, d: 60, duvar: true, pay: 100, ciz: (w, d) => ({ o: [dik(w, d)] }) },
  { id: 'evye', ad: 'Evye', kat: 'Mutfak', w: 80, d: 60, duvar: true, pay: 100, ara: 'lavabo eviye', ciz: (w, d) => ({ o: [dik(w, d)], i: [R(-w / 2 + 5, -d / 2 + 9, w * 0.02, d / 2 - 11, 5), R(w * 0.08, -d / 2 + 9, w / 2 - 5, d / 2 - 11, 5), C(-w * 0.22, 0, 2.5), C(w * 0.28, 0, 2.5), L(0, d / 2 - 6, 0, d / 2 - 22)] }) },
  { id: 'ocak', ad: 'Ocak', kat: 'Mutfak', w: 60, d: 60, duvar: true, pay: 100, ara: 'fırın', ciz: (w, d) => { const q = Math.min(w, d) / 60; return { o: [dik(w, d)], i: [C(-w * 0.22, d * 0.2, 9 * q), C(w * 0.22, d * 0.2, 7 * q), C(-w * 0.22, -d * 0.18, 7 * q), C(w * 0.22, -d * 0.18, 11 * q), L(-w / 2, -d / 2 + 4, w / 2, -d / 2 + 4)] }; } },
  { id: 'buzdolabi', ad: 'Buzdolabı', kat: 'Mutfak', w: 70, d: 70, duvar: true, pay: 100, ciz: (w, d) => ({ o: [dik(w, d)], i: [...capraz(w, d), L(-w / 2, -d / 2 + 5, w / 2, -d / 2 + 5)] }) },
  { id: 'bulasik', ad: 'Bulaşık makinesi', kat: 'Mutfak', w: 60, d: 60, duvar: true, pay: 100, ciz: (w, d) => ({ o: [dik(w, d)], i: [R(-w / 2 + 5, -d / 2 + 8, w / 2 - 5, d / 2 - 5, 3), L(-w / 2 + 5, -d / 2 + 8, w / 2 - 5, d / 2 - 5)] }) },
  { id: 'boy-dolap', ad: 'Boy dolabı / kiler', kat: 'Mutfak', w: 60, d: 60, duvar: true, pay: 70, ara: 'ankastre', ciz: (w, d) => ({ o: [dik(w, d)], i: [L(-w / 2, -d / 2, w / 2, d / 2), L(-w / 2, -d / 2 + 2.5, w / 2, -d / 2 + 2.5)] }) },
  { id: 'ada', ad: 'Ada tezgâh', kat: 'Mutfak', w: 180, d: 90, pay: 100, ciz: (w, d) => ({ o: [dik(w, d)], i: [L(-w / 2, -d / 2 + 30, w / 2, -d / 2 + 30)] }) },
  // Islak hacim
  { id: 'klozet', ad: 'Klozet', kat: 'Islak hacim', w: 37, d: 54, duvar: true, pay: 60, ara: 'wc tuvalet', ciz: (w, d) => ({ o: [R(-w / 2, d / 2 - 12, w / 2, d / 2, 2), E(0, -d * 0.1, w / 2, d * 0.4)], i: [E(0, -d * 0.12, w / 2 - 5, d * 0.31)] }) },
  { id: 'bide', ad: 'Bide', kat: 'Islak hacim', w: 36, d: 54, duvar: true, pay: 60, ciz: (w, d) => ({ o: [E(0, 0, w / 2, d / 2)], i: [E(0, -3, w / 2 - 6, d / 2 - 9), C(0, d * 0.3, 2)] }) },
  { id: 'lavabo', ad: 'Lavabo', kat: 'Islak hacim', w: 60, d: 45, duvar: true, pay: 60, ciz: (w, d) => ({ o: [dik(w, d, 6)], i: [E(0, -3, w / 2 - 7, d / 2 - 9), C(0, 0, 2), L(0, d / 2 - 3, 0, d / 2 - 14)] }) },
  { id: 'lavabo-dolap', ad: 'Dolaplı lavabo', kat: 'Islak hacim', w: 90, d: 50, duvar: true, pay: 60, ciz: (w, d) => ({ o: [dik(w, d)], i: [R(-w * 0.28, -d / 2 + 7, w * 0.28, d / 2 - 12, 8), C(0, -1, 2), L(0, d / 2 - 4, 0, d / 2 - 17)] }) },
  { id: 'lavabo-cift', ad: 'Çift lavabo', kat: 'Islak hacim', w: 140, d: 50, duvar: true, pay: 60, tur: true, ciz: (w, d) => ({ o: [dik(w, d)], i: [-1, 1].flatMap((k) => [R(k * w * 0.25 - w * 0.17, -d / 2 + 7, k * w * 0.25 + w * 0.17, d / 2 - 12, 8), C(k * w * 0.25, -1, 2), L(k * w * 0.25, d / 2 - 4, k * w * 0.25, d / 2 - 17)]) }) },
  { id: 'dus-90', ad: 'Duş 90×90', kat: 'Islak hacim', w: 90, d: 90, duvar: true, pay: 60, ciz: (w, d) => ({ o: [dik(w, d)], i: [R(-w / 2 + 3, -d / 2 + 3, w / 2 - 3, d / 2 - 3, 2), ...capraz(w - 6, d - 6), C(0, 0, 5)] }) },
  { id: 'dus-uzun', ad: 'Uzun duş', kat: 'Islak hacim', w: 140, d: 80, duvar: true, pay: 60, ciz: (w, d) => ({ o: [dik(w, d)], i: [R(-w / 2 + 3, -d / 2 + 3, w / 2 - 3, d / 2 - 3, 2), R(w / 2 - 14, -d / 2 + 8, w / 2 - 8, d / 2 - 8), L(-w / 2, -d / 2 + 1, w * 0.15, -d / 2 + 1)] }) },
  { id: 'kuvet', ad: 'Küvet', kat: 'Islak hacim', w: 170, d: 75, duvar: true, pay: 60, ciz: (w, d) => ({ o: [dik(w, d)], i: [R(-w / 2 + 6, -d / 2 + 6, w / 2 - 6, d / 2 - 6, 24), C(-w / 2 + 24, 0, 3)] }) },
  { id: 'camasir', ad: 'Çamaşır makinesi', kat: 'Islak hacim', w: 60, d: 60, duvar: true, pay: 70, ciz: (w, d) => ({ o: [dik(w, d)], i: [C(0, -1, Math.min(w, d) * 0.33), L(-w / 2, d / 2 - 8, w / 2, d / 2 - 8)] }) },
  { id: 'havlupan', ad: 'Havlupan', kat: 'Islak hacim', w: 50, d: 10, duvar: true, ciz: (w, d) => ({ o: [dik(w, d)], i: [L(-w / 2, 0, w / 2, 0)] }) },
  // Antre
  { id: 'vestiyer', ad: 'Vestiyer', kat: 'Antre ve depo', w: 130, d: 60, duvar: true, pay: 70, ara: 'dolap', ciz: dolap(43, true) },
  { id: 'ayakkabilik', ad: 'Ayakkabılık', kat: 'Antre ve depo', w: 90, d: 32, duvar: true, pay: 60, ciz: dolap(45) },
  { id: 'depo-rafi', ad: 'Depo rafı', kat: 'Antre ve depo', w: 110, d: 45, duvar: true, pay: 60, ciz: (w, d) => ({ o: [dik(w, d)], i: capraz(w, d) }) },
  { id: 'kombi', ad: 'Kombi', kat: 'Antre ve depo', w: 45, d: 35, duvar: true, ciz: (w, d) => ({ o: [dik(w, d)], i: [C(0, 0, 9), L(-9, 0, 9, 0)] }) },
  // Ofis
  { id: 'ofis-masa', ad: 'Ofis masası', kat: 'Ofis', w: 160, d: 130, ciz: (w, d) => d < 95 ? { o: [dik(w, d)], i: [R(-w * 0.16, d * 0.3, w * 0.16, d * 0.38)] } : ({ o: [...onSandalye(w, d, 52), R(-w / 2, d / 2 - d * 0.615, w / 2, d / 2)], i: [R(-w * 0.16, d / 2 - d * 0.18, w * 0.16, d / 2 - d * 0.14)] }) },
  ...[1, 2, 3, 4].map((n): Item => ({ id: 'ofis-' + n * 2, ad: `Ofis masaları ${n * 2} kişi`, kat: 'Ofis', w: n * 160, d: 260, tur: true, ara: 'karşılıklı bench', ciz: ofisAda(n) })),
  { id: 'toplanti-8', ad: 'Toplantı masası', kat: 'Ofis', w: 316, d: 196, ciz: masa(3, 1) },
  ...[6, 10, 12, 14, 16].map((n): Item => ({ id: 'toplanti-' + n, ad: `Toplantı masası ${n} kişi`, kat: 'Ofis', w: (n - 2) * 40 + 76, d: 196, tur: true, ciz: masa((n - 2) / 2, 1) })),
  { id: 'dosya-dolabi', ad: 'Dosya dolabı', kat: 'Ofis', w: 90, d: 45, duvar: true, pay: 70, ciz: dolap(2) },
  { id: 'plotter', ad: 'Plotter', kat: 'Ofis', w: 140, d: 65, duvar: true, pay: 80, ciz: (w, d) => ({ o: [dik(w, d, 4)], i: [R(-w / 2 + 8, -d / 2 + 14, w / 2 - 8, -d / 2 + 26), L(-w / 2 + 8, d * 0.1, w / 2 - 8, d * 0.1)] }) },
  // Dış alan
  { id: 'balkon-seti', ad: 'Balkon masası', kat: 'Dış alan', w: 60, d: 150, ciz: masa(1, 0) },
  { id: 'sezlong', ad: 'Şezlong', kat: 'Dış alan', w: 65, d: 195, ciz: (w, d) => ({ o: [dik(w, d, 5)], i: [L(-w / 2, d * 0.18, w / 2, d * 0.18), R(-w / 2 + 8, d / 2 - 28, w / 2 - 8, d / 2 - 8, 5)] }) },
  { id: 'saksi', ad: 'Saksı', kat: 'Dış alan', w: 45, d: 45, ciz: (w, d) => { const r = Math.min(w, d) / 2, i: Prim[] = []; for (let q = 0; q < 6; q++) { const a = (q * Math.PI) / 3; i.push(L(0, 0, r * 0.8 * Math.cos(a), r * 0.8 * Math.sin(a))); } return { o: [E(0, 0, w / 2, d / 2)], i }; } },
  { id: 'otomobil', ad: 'Otomobil', kat: 'Dış alan', w: 180, d: 450, sabit: true, ciz: (w, d) => ({ o: [dik(w, d, 34)], i: [P([-w * 0.4, d * 0.2, w * 0.4, d * 0.2, w * 0.34, d * 0.08, -w * 0.34, d * 0.08]), P([-w * 0.38, -d * 0.36, w * 0.38, -d * 0.36, w * 0.33, -d * 0.27, -w * 0.33, -d * 0.27]), L(-w * 0.34, d * 0.08, -w * 0.33, -d * 0.27), L(w * 0.34, d * 0.08, w * 0.33, -d * 0.27)] }) },
  { id: 'otopark', ad: 'Otopark yeri', kat: 'Dış alan', w: 250, d: 500, gecirgen: true, duz: true, ciz: (w, d) => ({ o: [dik(w, d)], i: [P([-14, 40, 14, 40, 14, 6, -14, 6], 0), L(-14, 40, -14, -40)], acik: true }) },
  // İnsan ve ağaç: planda sembol, 3B'de ayakta duran eskiz
  ...BITKI, ...KISI,
  // Siluet: görünüş ve kesite dolu figür
  ...SILUET,
  // Yapı
  { id: 'kapi', ad: 'Kapı', kat: 'Yapı', w: 90, d: 20, bosluk: true, ciz: (w, d) => ({ o: [dik(w, d)], i: [R(-w / 2, -d / 2 - w + 5, -w / 2 + 4, -d / 2), A(-w / 2 + 2, -d / 2, w - 7, 270, 360)] }) },
  { id: 'kapi-cift', ad: 'Çift kanatlı kapı', kat: 'Yapı', w: 140, d: 20, bosluk: true, ciz: (w, d) => { const h = w / 2; return { o: [dik(w, d)], i: [R(-h, -d / 2 - h + 3, -h + 4, -d / 2), A(-h + 2, -d / 2, h - 5, 270, 360), R(h - 4, -d / 2 - h + 3, h, -d / 2), A(h - 2, -d / 2, h - 5, 180, 270)] }; } },
  { id: 'kapi-surme', ad: 'Sürme kapı', kat: 'Yapı', w: 90, d: 20, bosluk: true, ciz: (w, d) => ({ o: [dik(w, d)], i: [R(-w / 2 + w * 0.45, -2, w / 2 + w * 0.35, 2), L(-w / 2, -d / 2, -w / 2, d / 2), L(w / 2, -d / 2, w / 2, d / 2)] }) },
  { id: 'pencere', ad: 'Pencere', kat: 'Yapı', w: 140, d: 20, bosluk: true, ciz: (w, d) => ({ o: [dik(w, d)], i: [L(-w / 2, -2, w / 2, -2), L(-w / 2, 2, w / 2, 2)] }) },
  { id: 'kolon', ad: 'Kolon', kat: 'Yapı', w: 30, d: 60, ciz: (w, d) => ({ o: [dik(w, d)], i: capraz(w, d) }) },
  ...([['merdiven', 'Düz merdiven', 120, 476, 'kol'], ['merdiven-l', 'L merdiven', 334, 334, 'köşe sahanlık'], ['merdiven-u', 'U merdiven', 230, 334, 'iki kollu sahanlıklı'], ['merdiven-uc', 'Üç kollu merdiven', 304, 278, 'sahanlıklı'], ['merdiven-doner', 'Döner merdiven', 230, 230, 'spiral dairesel']] as const).map(([id, ad, w, d, ara]): Item => ({ id, ad, kat: 'Yapı', w, d, ara: ara + ' merdiven basamak rıht', ciz: (a, b) => merdivenKutuda(id, a, b) })),
  { id: 'asansor', ad: 'Asansör', kat: 'Yapı', w: 160, d: 175, ciz: (w, d) => ({ o: [dik(w, d)], i: [R(-w / 2 + 20, -d / 2 + 18, w / 2 - 20, d / 2 - 20), L(-w / 2 + 20, -d / 2 + 18, w / 2 - 20, d / 2 - 20), L(-w / 2 + 20, d / 2 - 20, w / 2 - 20, -d / 2 + 18), L(-w * 0.28, -d / 2 + 8, w * 0.28, -d / 2 + 8)] }) },
  { id: 'donus-150', ad: 'Dönüş çapı 150', kat: 'Yapı', w: 150, d: 150, sabit: true, gecirgen: true, duz: true, ara: 'engelli tekerlekli sandalye', ciz: (w, d) => ({ o: [E(0, 0, w / 2, d / 2)], i: [L(-8, 0, 8, 0), L(0, -8, 0, 8)], acik: true }) },
];

export const KATEGORILER = [...new Set(TEFRIS.map((t) => t.kat))];
const byId = new Map(TEFRIS.map((t) => [t.id, t]));
export const item = (id: string): Item | undefined => byId.get(id);

/** Nesnenin sembolü: ölçülü merdiven kendi planını çizer */
export const sembol = (e: Pick<Furn, 'f' | 'w' | 'd' | 'mer'>): Sym => (e.mer && merdivenMi(e.f) ? merdivenSembol(e.f, e.mer) : symbol(e.f, e.w, e.d));
/** Tanınmayan tür (ör. BIM'in kendi mobilyası) ölçüsünde çarpılı kutu olarak çizilir. */
export function symbol(id: string, w: number, d: number): Sym {
  const t = byId.get(id);
  return t ? t.ciz(w, d) : { o: [dik(w, d)], i: capraz(w, d) };
}

const norm = (s: string) => s.toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i');
export function araTefris(q: string, kat?: string): Item[] {
  const w = norm(q).split(/\s+/).filter(Boolean);
  return TEFRIS.filter((t) => (!kat || t.kat === kat) && (!t.tur || w.length > 0) && w.every((x) => norm(t.ad + ' ' + t.kat + ' ' + (t.ara ?? '') + ' ' + t.id).includes(x)));
}

/** BIM ya da DXF'teki serbest adı kütüphane koduna eşler; bulamazsa undefined. */
const ESLEME: [RegExp, string][] = [
  [/kose|corner|l.?shape/, 'koltuk-kose'], [/(dortlu|4).*(koltuk|kanepe|sofa)|sofa.?4/, 'koltuk-dortlu'], [/(uclu|3).*(koltuk|kanepe|sofa)|sofa.?3/, 'koltuk-uclu'], [/(ikili|2).*(koltuk|kanepe|sofa)|sofa.?2/, 'koltuk-ikili'],
  [/berjer|armchair/, 'berjer'], [/koltuk|kanepe|sofa/, 'koltuk-uclu'], [/orta.?sehpa|sehpa|coffee/, 'sehpa'], [/\btv\b|televizyon/, 'tv-unitesi'],
  [/bebek|crib/, 'yatak-bebek'], [/(tek|single).*(yatak|bed)|bed.?single/, 'yatak-tek'], [/yatak|\bbed\b|bed.?double/, 'yatak-cift'], [/komodin|nightstand/, 'komodin'],
  [/surgulu.*(dolap|gardirop)/, 'gardirop-surgulu'], [/gardirop|wardrobe/, 'gardirop'], [/klozet|\bwc\b|toilet/, 'klozet'], [/bide/, 'bide'],
  [/kuvet|bathtub/, 'kuvet'], [/dus|shower/, 'dus-90'], [/evye|eviye|sink.*(mutfak|kitchen)|kitchen.*sink/, 'evye'], [/lavabo|basin|sink/, 'lavabo'],
  [/camasir|wash/, 'camasir'], [/bulasik|dishwash/, 'bulasik'], [/buzdolabi|fridge|refriger/, 'buzdolabi'], [/ocak|firin|stove|cooktop|oven/, 'ocak'],
  [/vestiyer|portmanto|coat/, 'vestiyer'], [/ayakkabi|shoe/, 'ayakkabilik'], [/sandalye|chair/, 'sandalye'], [/toplanti|meeting/, 'toplanti-8'],
  [/(yuvarlak|round).*(masa|table)|(table|masa).*(round|yuvarlak)/, 'masa-yuvarlak'], [/yemek.*10|dining.*10/, 'masa-10'], [/yemek.*8|dining.*8/, 'masa-8'], [/yemek.*4|dining.*4/, 'masa-4'], [/yemek|dining/, 'masa-6'], [/calisma|desk/, 'calisma'],
  [/otomobil|\bcar\b|araba/, 'otomobil'], [/palmiye|palm/, 'agac-palmiye'], [/\bcam\b.*agac|ladin|\bpine\b|conifer/, 'agac-cam'], [/servi|selvi|cypress/, 'agac-servi'], [/\bcali\b|shrub|bush/, 'cali'], [/agac|tree/, 'agac'], [/insan|person|people|human/, 'insan'], [/tezgah|counter/, 'tezgah'], [/kitaplik|book/, 'kitaplik'],
];
export function eslestir(ad: string): string | undefined {
  if (byId.has(ad)) return ad;
  const n = norm(ad).replace(/[_\-.]+/g, ' ');
  for (const [re, id] of ESLEME) if (re.test(n) || re.test(n.replace(/ /g, '-'))) return id;
  return undefined;
}
