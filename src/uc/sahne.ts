/**
 * 3B sahnenin çizimi (three.js). Yalnız gösterir: neyin çizileceğini uc.ts söyler, kamera kamera.ts'tedir.
 * Sürekli dönen bir döngü yoktur; kamera ya da çizim değişince bir kare basılır.
 */
import { AmbientLight, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Color, ColorManagement, CustomBlending, DataTexture, DirectionalLight, DoubleSide, FrontSide, GreaterDepth, Group, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, LinearSRGBColorSpace, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, NoColorSpace, OneFactor, OneMinusSrcAlphaFactor, PCFShadowMap, PerspectiveCamera, Scene, ShaderMaterial, Vector2, Vector3, Vector4, WebGLRenderer } from 'three';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { boxUnion } from '../core/geom';
import type { Box, XY, XYZ } from '../core/types';
import { normal, ucgenle, uzaya, V, type Duzlem, type Figur, type Kenar, type Model, type Sinif, type Yuz } from '../core/hacim';
import { eskizNesne, insanMi } from '../core/siluet';
import type { Theme } from '../canvas/render';
import { izgaraAdimi } from '../canvas/render';
import { noktasi, type Kacis } from '../core/kacis';
import { kuzeyYonu } from '../core/gunes';
import { taramaDuzeni, tarali } from './golge';
import type { Kamera } from './kamera';

ColorManagement.enabled = false;
const MAVI = '#2563EB'; /** kılavuzda en çok yön */ const YON = 5;
/** Yüzeye çizilenlerin saydam resmi */
export interface Yaprak { id: string; d: Duzlem; /** resmin kapladığı yer, düzlemin cm'si */ kutu: Box; /** kutunun k piksel/cm ile resmi */ ciz: (c: CanvasRenderingContext2D, b: Box, k: number, /** yalnız bu bölüm */ gor?: Box) => void; /** içerik değişti mi: aynı nesneler aynı imza */ imza: unknown; /** onceki imzadan beri yalnız burası değişti */ hasar?: Box; onceki?: unknown; /** her şeyin üstünde durur: aydınger */ ustte?: boolean }
interface Resim { mesh: Mesh<BufferGeometry, MeshBasicMaterial>; /** önünde gövde duran bölümü soluk gösterir */ arka: Mesh<BufferGeometry, MeshBasicMaterial>; doku: CanvasTexture; c: HTMLCanvasElement; k: number; kutu: Box; /** yalnız bölüm bölüm gönderildi, bütünü bekliyor */ kirli: boolean; /** bütünü en son ne zaman gönderildi */ at: number }
/** Güneşin yönü ve kuzey. tam: gölgeyi kesilmemiş yapı düşürür */
export interface GunesHal { s: XYZ; kuzey: number; tam: Model | null }
interface YaprakGL { y: Yaprak; genel: Resim | null; ince: Resim | null; hasar: Box | null }

/** Yüzeylerin resmi işlemcinin belleğinde durur: ekran kartı belleği dolunca ya da sekme arkaya geçince içi silinmez */
const YAZILIM: CanvasRenderingContext2DSettings = { willReadFrequently: true };
/** Art arda değişirken resmin bütünü en sık bu kadar arayla gönderilir, ms */
const DOKUN = matchMedia('(any-pointer: coarse)').matches; export const BUTUN_ARA = DOKUN ? 250 : 1500;
const kar = (a: string, b: string, t: number) => new Color(a).lerp(new Color(b), t);
/** Kâğıdın üstünde maket: yüzler kâğıt renginde, kesit planın duvar renginde */
function boyalar(t: Theme): Record<Sinif, Color> {
  const b = t.koyu ? '#2A3039' : t.bg, i = t.ink; return { duvar: kar(b, i, t.koyu ? 0.1 : 0), kesit: new Color(t.wall), zemin: t.koyu ? new Color('#1C2027') : kar(b, i, 0.045), tavan: kar(b, i, 0.05), tefris: kar(b, i, t.koyu ? 0.2 : 0.02), yumusak: kar(b, t.koyu ? '#8899AA' : '#B9A98F', t.koyu ? 0.22 : 0.16), kapi: kar(b, t.koyu ? '#A08A66' : '#C6A877', t.koyu ? 0.25 : 0.3), cam: new Color(t.koyu ? '#6FA3C7' : '#8FBAD6'), merdiven: kar(b, i, t.koyu ? 0.16 : 0.03), kutle: kar(b, MAVI, 0.12) };
}

export class Sahne {
  private gl: WebGLRenderer; private s = new Scene(); private kam = new PerspectiveCamera(); private gunes = new DirectionalLight(0xffffff, 1); private ort = new AmbientLight(0xffffff, 1);
  private maket = new Group(); private tavanC: LineSegments2 | null = null; private vurguG = new Group(); private figurG = new Group(); private figurB = new Map<string, { l: LineSegmentsGeometry; g: BufferGeometry }>(); private figurM: { l: LineMaterial; g: MeshBasicMaterial; y: MeshBasicMaterial; d: CircleGeometry } | null = null; private yapraklar = new Map<string, YaprakGL>(); private org: XYZ = [0, 0, 0]; private kose = 1000; private D = 1; private t!: Theme;
  private nokta: Mesh<BufferGeometry, ShaderMaterial>; /** aydıngerin kâğıdı: altındaki görünümü soluklaştırır */ private perde: Mesh<BufferGeometry, ShaderMaterial>; /** ufuk ve kaçışlara giden ince çizgiler */ private kac: Mesh<BufferGeometry, ShaderMaterial>; private enCok: number;
  private gun: GunesHal | null = null; private tarama = taramaDuzeni(); /** yalnız gölge düşürenler: tavan, kesilmemiş yapı, ağaç ve insan */ private golgeG = new Group(); private figG = new Group(); private kapakG: Mesh | null = null; private yerM: Mesh<BufferGeometry, MeshLambertMaterial> | null = null; private golgeK: Model | null = null; private kuzeyG = new Group(); private sinir: [Box, number] = [[0, 0, 0, 0], 0]; private uzak = 0; private mod: Model | null = null;
  /** ölçüm */ sayac = { kare: 0, doku: 0, yama: 0, vurgu: 0, butun: 0 }; /** kalem sürüyor: yalnız değişen bölüm gönderilir */ canli = false; /** üstteki mürekkep bu karede yüzeyin resmine geçiyor */ geciyor = false;

  constructor(readonly c: HTMLCanvasElement, private K: Kamera) {
    this.gl = new WebGLRenderer({ canvas: c, antialias: true, powerPreference: 'high-performance' }); this.gl.outputColorSpace = LinearSRGBColorSpace; this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = PCFShadowMap; this.gl.shadowMap.autoUpdate = false; this.gl.info.autoReset = true; this.enCok = Math.min(this.gl.capabilities.maxTextureSize, matchMedia('(pointer: coarse)').matches ? 2048 : 4096);
    this.kam.matrixAutoUpdate = false; this.kam.matrixWorldAutoUpdate = false; this.gunes.castShadow = true; this.gunes.shadow.mapSize.set(2048, 2048); this.gunes.shadow.bias = -0.0006; this.gunes.shadow.normalBias = 1.5; this.gunes.shadow.radius = 3;
    this.nokta = new Mesh(new BufferGeometry(), new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, uniforms: { ad: { value: 5 }, renk: { value: new Color() }, mer: { value: new Vector2() }, yar: { value: 300 }, cizgi: { value: 0 } }, vertexShader: 'attribute vec2 uv2; varying vec2 q; void main(){ q = uv2; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position.z -= .00002 * gl_Position.w; }',
      fragmentShader: `uniform float ad, yar, cizgi; uniform vec3 renk; uniform vec2 mer; varying vec2 q;
      float n(float s, float r){ vec2 w = max(fwidth(q), vec2(1e-5)), d = abs(fract(q / s + .5) - .5) * s / w; if (cizgi > .5) return max(1. - smoothstep(0., 1., d.x), 1. - smoothstep(0., 1., d.y)) * .45; return 1. - smoothstep(r - .5, r + .5, length(d)); }
      void main(){ vec2 w = fwidth(q); float sik = ad / max(w.x, w.y), a = n(ad, .95) * smoothstep(5., 11., sik), b = n(ad < 100. ? 100. : ad * 5., 1.45); float f = 1. - smoothstep(yar * .55, yar, distance(q, mer)); gl_FragColor = vec4(renk, max(a * .6, b * .75) * f); }` }));
    this.nokta.visible = false; this.nokta.frustumCulled = false; this.nokta.renderOrder = 3;
    const pg = new BufferGeometry(); pg.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); this.perde = new Mesh(pg, new ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { renk: { value: new Color() }, op: { value: 0 } }, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform vec3 renk; uniform float op; void main(){ gl_FragColor = vec4(renk, op); }' })); this.perde.visible = false; this.perde.frustumCulled = false; this.perde.renderOrder = 19;
    // Çizgiler gözden çıkan ışının yöne göre açısından bulunur: kamera dönünce yapıya bağlı kalır, titremez
    this.kac = new Mesh(pg, new ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { sag: { value: new Vector3() }, ust: { value: new Vector3() }, e: { value: new Vector3() }, k: { value: new Vector4() }, D: { value: 1 }, yon: { value: Array.from({ length: YON }, () => new Vector4()) }, renk: { value: Array.from({ length: YON }, () => new Color()) }, nok: { value: Array.from({ length: YON }, () => new Vector3()) }, ink: { value: new Color() } }, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `uniform vec3 sag, ust, e, ink; uniform vec4 k; uniform float D; uniform vec4 yon[${YON}]; uniform vec3 renk[${YON}], nok[${YON}];
      float cizgi(float px, float w){ return clamp(w * D * .5 + .5 - px, 0., 1.); }
      void main(){ vec2 p = gl_FragCoord.xy - k.xy; vec3 r = normalize(-e + sag * p.x / k.z + ust * p.y / k.z), c = vec3(0.); float a = 0.; const float ad = ${(Math.PI / 24).toFixed(8)};
        for (int i = 0; i < ${YON}; i++) { vec3 u = yon[i].xyz; float o = yon[i].w; vec3 b = abs(u.z) > .9 ? vec3(1., 0., 0.) : vec3(0., 0., 1.), t = cross(u, b); float f = atan(dot(r, b), dot(r, t)), w = max(min(fwidth(f), fwidth(fract(f / 6.2831853 + .5)) * 6.2831853), 1e-7), q = cizgi(abs(fract(f / ad + .5) - .5) * ad / w, 1.) * smoothstep(5. * D, 30. * D, ad / w) * .2 * o, d = distance(gl_FragCoord.xy, nok[i].xy);
          if (nok[i].z > .5) q = mix(q * smoothstep(6. * D, 9. * D, d), 1., cizgi(abs(d - 5. * D), 1.6) * o); if (o > 0.) { c = mix(c, renk[i], q / max(a + q - a * q, 1e-4)); a += q * (1. - a); } }
        float h = cizgi(abs(r.z) / max(fwidth(r.z), 1e-7), 1.) * .34; c = mix(c, ink, h * (1. - a) / max(a + h - a * h, 1e-4)); a += h * (1. - a); if (a < .004) discard; gl_FragColor = vec4(c, a); }` })); this.kac.visible = false; this.kac.frustumCulled = false; this.kac.renderOrder = 19.5;
    this.s.add(this.ort, this.gunes, this.gunes.target, this.golgeG, this.figG, this.kuzeyG, this.maket, this.vurguG, this.figurG, this.nokta, this.perde, this.kac);
  }
  get kayip() { return this.gl.getContext().isContextLost(); }
  boy(w: number, h: number, dpr: number) { this.D = dpr; this.tarama.pk.value = dpr; this.gl.setPixelRatio(dpr); this.gl.setSize(w, h, false); }
  tema(t: Theme) { this.t = t; this.s.background = new Color(t.bg); this.ort.intensity = Math.PI * (t.koyu ? 0.74 : 0.875); this.gunes.intensity = Math.PI * (t.koyu ? 0.34 : 0.2); (this.nokta.material.uniforms.renk.value as Color).set(t.koyu ? '#7F8CA0' : '#6C7A90'); (this.perde.material.uniforms.renk.value as Color).set(t.bg); this.tarama.golR.value.set(t.koyu ? '#04070B' : t.ink); this.tarama.koyuK.value = t.koyu ? 0.35 : 0; }
  set aydinger(op: number) { this.perde.visible = op > 0; this.perde.material.uniforms.op.value = op; }

  /** Perspektif kılavuzu. op: yönün belirginliği; null kılavuzu kaldırır */
  kilavuz(l: (Kacis & { op: number })[] | null) {
    this.kac.visible = !!l; if (!l) return; const K = this.K, u = this.kac.material.uniforms, D = this.D; u.sag.value.set(...K.sag); u.ust.value.set(...K.ust); u.e.value.set(...K.e); u.k.value.set(K.mx * D, (K.h - K.my) * D, K.F * D, 0); u.D.value = D; u.ink.value.set(this.t.ink);
    for (let i = 0; i < YON; i++) { const y = l[i], n = y && noktasi(y.s); u.yon.value[i].set(...(y?.u ?? [1, 0, 0]), y?.op ?? 0); if (y) u.renk.value[i].set(y.renk); u.nok.value[i].set((n?.[0] ?? 0) * D, (K.h - (n?.[1] ?? 0)) * D, n && y.op > 0 ? 1 : 0); }
  }

  private yer = (p: XYZ): XYZ => [p[0] - this.org[0], p[1] - this.org[1], p[2]];
  private ucgen(l: { y: Yuz; r: Color; parca?: XY[][] }[], kaldir = 0) {
    let n = 0; for (const { y, parca } of l) for (const p of parca ?? y.parca) n += Math.max(0, p.length - 2); const P = new Float32Array(n * 9), N = new Float32Array(n * 9), C = new Float32Array(n * 9); let i = 0;
    for (const { y, r, parca } of l) { const m = normal(y.d); for (const p of parca ?? y.parca) { const q = p.map((a) => this.yer(kaldir ? V.art(uzaya(y.d, a), m, kaldir) : uzaya(y.d, a))); for (let k = 2; k < q.length; k++) for (const a of [q[0], q[k - 1], q[k]]) { P.set(a, i); N.set(m, i); C[i] = r.r; C[i + 1] = r.g; C[i + 2] = r.b; i += 3; } } }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(P, 3)); g.setAttribute('normal', new BufferAttribute(N, 3)); g.setAttribute('color', new BufferAttribute(C, 3)); return g;
  }
  /** Mimar çizgisi: duvar uçları köşede biraz taşar */
  private cizgi(l: Kenar[], renk: string, kalin: number, tas: number, o: object = {}) {
    const P = new Float32Array(l.length * 6); l.forEach((k, i) => { const y = V.bir(V.cik(k.b, k.a)), L = V.boy(V.cik(k.b, k.a)), t = Math.min(tas, L * 0.12); P.set(this.yer(V.art(k.a, y, -t)), i * 6); P.set(this.yer(V.art(k.b, y, t)), i * 6 + 3); }); const g = new LineSegmentsGeometry(); g.setPositions(P); const m = new LineMaterial({ color: renk, linewidth: kalin, ...o }); const s = new LineSegments2(g, m); s.frustumCulled = false; s.renderOrder = 1; return s;
  }
  private bosalt(g: Group) { for (const c of [...g.children]) { (c as Mesh).geometry?.dispose(); ((c as Mesh).material as MeshBasicMaterial)?.dispose?.(); g.remove(c); } }

  model(m: Model, B: Box, h: number) {
    const org: XYZ = [Math.round((B[0] + B[2]) / 2), Math.round((B[1] + B[3]) / 2), 0]; if (org[0] !== this.org[0] || org[1] !== this.org[1]) { this.org = org; this.birakHepsi(); }
    this.bosalt(this.maket); const b = boyalar(this.t), dolu: { y: Yuz; r: Color }[] = [], cam: { y: Yuz; r: Color }[] = []; for (const y of m.yuz) if (!y.gizli) (y.s === 'cam' ? cam : dolu).push({ y, r: y.renk && /^#[0-9a-f]{6}$/i.test(y.renk) ? kar(this.t.koyu ? '#2A3039' : this.t.bg, y.renk, /* perdenin üstüne aynı renkle çizilince de okunsun */ y.ser && m.bul.get(y.ser)?.d.ser?.iki ? 0.13 : 0.3) : b[y.s] });
    const g = new Mesh(this.ucgen(dolu), tarali(new MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2, side: FrontSide, shadowSide: FrontSide }), this.tarama)); this.govdeG = g; g.castShadow = g.receiveShadow = true; this.maket.add(g);
    if (cam.length) { const c = new Mesh(this.ucgen(cam), new MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.22, depthWrite: false, side: DoubleSide })); c.renderOrder = 4; this.maket.add(c); }
    const kalin = (s: Sinif) => s === 'duvar' || s === 'kutle', K1 = m.kenar.filter((k) => kalin(k.s)), K2 = m.kenar.filter((k) => !kalin(k.s) && k.s !== 'tavan'), K3 = m.kenar.filter((k) => k.s === 'tavan'); if (K1.length) this.maket.add(this.cizgi(K1, this.t.ink, 1.5, 4)); if (K2.length) this.maket.add(this.cizgi(K2, this.t.koyu ? this.t.soft : '#6F6F6A', 0.9, 0.8));
    this.tavanC = K3.length ? this.cizgi(K3, this.t.ink, 1.2, 2) : null; if (this.tavanC) this.maket.add(this.tavanC); this.figurler(m.figur);
    this.kose = Math.max(200, Math.hypot(B[2] - B[0], B[3] - B[1], h) / 2 + 60); this.sinir = [B, h]; this.mod = m; this.isik();
  }

  /* ---- güneş ---- */
  private govdeG: Mesh | null = null;
  gunesVer(g: GunesHal | null) { if (!!g !== !!this.gun) { const n = g && this.enCok > 2048 ? 4096 : 2048, h = this.gunes.shadow; if (h.mapSize.x !== n) { h.map?.dispose(); h.map = null; h.mapSize.set(n, n); } } this.gun = g; this.tarama.tar.value = g ? 1 : 0; if (this.mod) this.isik(); }
  set icerde(v: number) { this.tarama.ic.value = v; }
  /** Işığın yeri, gölgeyi düşürenler ve gölgenin düştüğü yer */
  private isik() {
    const g = this.gun, r = this.kose, L = this.gunes, k = L.shadow.camera; this.bosalt(this.figG); this.bosalt(this.kuzeyG); if (this.yerM) this.yerM.visible = !!g; if (!g) { this.bosalt(this.golgeG); this.golgeK = this.kapakG = null; } this.uzak = r * 3; this.gl.shadowMap.needsUpdate = true; if (this.govdeG) this.govdeG.castShadow = !g?.tam; for (const f of this.figurG.children) if (f.userData.iz) f.visible = !g;
    if (g) { this.gunluk(g, k); return; } // Güneş kapalıyken ışık güneybatıdan: açılış bakışında ön cephe aydınlık, yan cephe bir ton koyu
    L.shadow.bias = -0.0006; L.shadow.normalBias = 1.5; L.shadow.radius = 3; k.up.set(0, 1, 0); L.position.set(-0.62 * r * 2, -0.42 * r * 2, 0.92 * r * 2); L.target.position.set(0, 0, 0); k.left = k.bottom = -r; k.right = k.top = r; k.near = 1; k.far = r * 4.6; k.updateProjectionMatrix(); L.updateMatrixWorld(); L.target.updateMatrixWorld();
  }
  private gunluk(g: GunesHal, k: DirectionalLight['shadow']['camera']) {
    const [B, h] = this.sinir, L = this.gunes, s = V.bir(g.s), si = Math.max(0.03, s[2]), W = (B[2] - B[0]) / 2 + 40, D = (B[3] - B[1]) / 2 + 40, H = Math.max(h, ...(this.mod?.figur ?? []).map((f) => f.h)) + 20, sag = V.bir(Math.abs(s[2]) > 0.999 ? [1, 0, 0] : V.dis([0, 0, 1], s)), ust = V.dis(s, sag), yar = (q: XYZ) => Math.abs(q[0]) * W + Math.abs(q[1]) * D + Math.abs(q[2]) * (H / 2), a = yar(sag), b = yar(ust), c = yar(s);
    // Kamera yapının kutusuna oturur: gölge haritasının her noktası işe yarar
    k.left = -a; k.right = a; k.bottom = -b; k.top = b; k.up.set(...ust); L.target.position.set(0, 0, H / 2); L.position.set(s[0] * (c + 50), s[1] * (c + 50), H / 2 + s[2] * (c + 50)); k.near = 1; k.far = 2 * c + 100 + H / si; k.updateProjectionMatrix(); L.shadow.bias = -2 / (k.far - 1); L.shadow.normalBias = 2.4; L.shadow.radius = 1.6; L.updateMatrixWorld(); L.target.updateMatrixWorld(); this.tarama.gunY.value.set(...s);
    const boy = (H * Math.hypot(s[0], s[1])) / si, S = Math.hypot(W, D) + boy; this.uzak = Math.max(this.uzak, S + this.kose);
    // Görünmez ama gölge düşürür
    const at = (y: Yuz[], gor = true) => { if (!y.length) return null; const m = new Mesh(this.ucgen(y.map((q) => ({ y: q, r: new Color() }))), new MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: DoubleSide })); m.castShadow = true; m.visible = gor; m.frustumCulled = false; this.golgeG.add(m); return m; };
    /* saat kayarken gövde yeniden kurulmaz */ if (this.golgeK !== (g.tam ?? this.mod)) { this.golgeK = g.tam ?? this.mod; this.bosalt(this.golgeG); this.kapakG = null; if (g.tam) at(g.tam.yuz.filter((y) => !y.gizli && y.s !== 'cam')); else this.kapakG = at(this.mod!.yuz.filter((y) => !y.gizli && y.s === 'tavan'), this.tavanAcik); }
    for (const f of this.mod!.figur) { const b = this.figurB.get(this.figurAd(f)); if (!b) continue; const m = new Mesh(b.g.clone(), new MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: DoubleSide })); m.castShadow = true; m.frustumCulled = false; m.position.set(...this.yer(f.at)); m.rotation.z = Math.atan2(s[1], s[0]) + Math.PI / 2; this.figG.add(m); }
    if (!this.yerM) { const y = (this.yerM = new Mesh(new BufferGeometry(), tarali(new MeshLambertMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 4 }), this.tarama, true))); y.receiveShadow = true; y.renderOrder = 0.5; y.frustumCulled = false; this.nitelik(y.geometry, 'normal', Array.from({ length: 18 }, (_, i) => +(i % 3 === 2)), 3); this.s.add(y); }
    this.nitelik(this.yerM.geometry, 'position', [-S, -S, 0, S, -S, 0, S, S, 0, -S, -S, 0, S, S, 0, -S, S, 0], 3);
    // Kuzey oku yapının ön sol köşesinde, yerde durur
    const [nx, ny] = kuzeyYonu(g.kuzey), R = Math.min(140, Math.max(32, this.kose * 0.055)), O: XY = [-W - R * 1.2, -D - R * 1.2], P = (u: number, v: number): XYZ => [this.org[0] + O[0] + (ny * u + nx * v) * R, this.org[1] + O[1] + (-nx * u + ny * v) * R, 0.4], cz = (l: [number, number][]): Kenar[] => l.slice(1).map((q, i) => ({ a: P(...l[i]), b: P(...q), s: 'duvar', id: 'kuzey' }));
    this.kuzeyG.add(this.cizgi([...cz(Array.from({ length: 41 }, (_, i): [number, number] => [Math.cos((i * Math.PI) / 20), Math.sin((i * Math.PI) / 20)])), ...cz([[0, 1], [0.42, -0.62], [0, -0.34], [-0.42, -0.62], [0, 1], [0, -0.34]]), ...cz([[-0.2, 1.24], [-0.2, 1.8]]), ...cz([[0.22, 1.8], [-0.2, 1.48], [0.24, 1.24]])], this.t.ink, 1.3, 0));
  }

  /* ---- ağaç ve insan ---- */
  private figurAd = (f: Figur) => [f.tur, Math.round(f.w), Math.round(f.h), f.s, this.t.ink].join('|');
  /** Kökü yerinde, yüzü hep bakana dönük eskizler. Çizgiler gerçek çizgidir: yaklaşınca da keskin kalır. */
  private figurler(l: Figur[]) {
    this.figurG.clear(); const v = new Set<string>(), kagit = new Color(this.t.bg), murekkep = new Color(this.t.ink);
    if (l.length) { const M = (this.figurM ??= { l: new LineMaterial({ vertexColors: true, linewidth: 1.25 }), g: new MeshBasicMaterial({ transparent: true, opacity: 0.86, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 4 }), y: new MeshBasicMaterial({ transparent: true, opacity: 0.08, depthWrite: false, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), d: new CircleGeometry(1, 28) }); M.g.color.copy(kagit); M.y.color.copy(murekkep); }
    for (const f of l) {
      const k = this.figurAd(f); v.add(k); let b = this.figurB.get(k);
      if (!b) {
        const E = eskizNesne(f.tur, f.w, f.h, f.s), P: number[] = [], C: number[] = [], T: number[] = []; for (const c of E.cizgi) { const r = kagit.clone().lerp(murekkep, Math.min(1, c.o * (0.7 + 0.35 * c.w))); for (let i = 1; i < c.p.length; i++) { P.push(c.p[i - 1][0], 0, c.p[i - 1][1], c.p[i][0], 0, c.p[i][1]); C.push(r.r, r.g, r.b, r.r, r.g, r.b); } }
        for (const g of E.govde) for (const p of ucgenle(g)) for (let i = 2; i < p.length; i++) for (const q of [p[0], p[i - 1], p[i]]) T.push(q[0], 0, q[1]); const L = new LineSegmentsGeometry(); L.setPositions(P); L.setColors(C); const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(T), 3)); this.figurB.set(k, (b = { l: L, g }));
      }
      const M = this.figurM!, yer = this.yer(f.at), g = new Group(), c = new LineSegments2(b.l, M.l), d = new Mesh(b.g, M.g), y = new Mesh(M.d, M.y), n = insanMi(f.tur) ? 0.42 : 0.36; c.frustumCulled = false; g.position.set(...yer); g.add(d, c); g.userData.at = yer; y.position.set(yer[0] + f.w * 0.06, yer[1] + f.w * 0.05, yer[2] + 0.4); y.scale.set(f.w * n, f.w * n * (insanMi(f.tur) ? 0.55 : 0.9), 1); y.renderOrder = 1; y.userData.iz = true; this.figurG.add(y, g);
    }
    for (const [k, b] of this.figurB) if (!v.has(k)) { b.l.dispose(); b.g.dispose(); this.figurB.delete(k); }
  }
  /** Tepeden bakınca ayakta duran resim çizgiye iner: yerine plandaki izi gösterilir */
  set figurGorunur(v: boolean) { this.figurG.visible = v; }
  /** Paftanın çatısı ve tavanı yalnız alttan bakınca durur: kuşbakışında içeriyi örtmez */
  set tavanGorunur(v: boolean) { if (this.tavanC) this.tavanC.visible = v; if (v !== this.tavanAcik) { this.tavanAcik = v; if (this.kapakG) { this.kapakG.visible = v; this.gl.shadowMap.needsUpdate = true; } } } private tavanAcik = false;
  private figurDon(goz: XYZ) { for (const g of this.figurG.children) { const at = g.userData.at as XYZ | undefined; if (at) g.rotation.z = Math.atan2(goz[1] - at[1], goz[0] - at[0]) + Math.PI / 2; } }

  /* ---- havada çizgiler ---- */
  /**
   * Her parça ekranda kapsül olarak basılır: uçları yuvarlak, kenarı yumuşak. Kalınlık cm'dir, uzakta bir pikselin altına inmez.
   */
  hatlar(l: { p: XYZ[]; col: string; w: number; op: number }[]) {
    if (this.hat) { this.s.remove(this.hat); this.hat.geometry.dispose(); } const n = l.reduce((s, h) => s + Math.max(0, h.p.length - 1), 0); if (!n) { this.hat = null; return; }
    const A = new Float32Array(n * 3), B = new Float32Array(n * 3), R = new Float32Array(n * 4), W = new Float32Array(n); let i = 0; for (const h of l) { const c = new Color(h.col); for (let k = 1; k < h.p.length; k++, i++) { A.set(this.yer(h.p[k - 1]), i * 3); B.set(this.yer(h.p[k]), i * 3); R.set([c.r, c.g, c.b, h.op], i * 4); W[i] = h.w / 2; } }
    const g = new InstancedBufferGeometry(); g.instanceCount = n; g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('pa', new InstancedBufferAttribute(A, 3)); g.setAttribute('pb', new InstancedBufferAttribute(B, 3)); g.setAttribute('renk', new InstancedBufferAttribute(R, 4)); g.setAttribute('yar', new InstancedBufferAttribute(W, 1));
    this.hatM ??= new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, uniforms: { ek: { value: new Vector2(1, 1) }, odak: { value: 1 }, yakin: { value: 1 }, az: { value: 0.55 } },
      vertexShader: `attribute vec3 pa, pb; attribute vec4 renk; attribute float yar; uniform vec2 ek; uniform float odak, yakin, az; varying vec2 q, u; varying vec2 r; varying vec4 c;
      void main(){ vec3 A = (modelViewMatrix * vec4(pa, 1.)).xyz, B = (modelViewMatrix * vec4(pb, 1.)).xyz; float n = -yakin; if (A.z > n && B.z > n) { gl_Position = vec4(2., 2., 2., 1.); return; } if (A.z > n) A = mix(B, A, (n - B.z) / (A.z - B.z)); else if (B.z > n) B = mix(A, B, (n - A.z) / (B.z - A.z));
        r = max(vec2(az), yar * odak / vec2(-A.z, -B.z)); /* yüzeye değen uç yüzeye gömülmez */ A *= 1. - min(.02, 1.2 / length(A)); B *= 1. - min(.02, 1.2 / length(B)); vec4 a = projectionMatrix * vec4(A, 1.), b = projectionMatrix * vec4(B, 1.); vec3 na = a.xyz / a.w, nb = b.xyz / b.w; vec2 sa = na.xy * ek * .5, d = nb.xy * ek * .5 - sa; float L = length(d); vec2 y = L > .001 ? d / L : vec2(1., 0.); float R = max(r.x, r.y) + 1.5;
        q = (position.x > 0. ? d + y * R : -y * R) + vec2(-y.y, y.x) * position.y * R; u = d; c = renk; gl_Position = vec4((sa + q) / (ek * .5), mix(na.z, nb.z, L > .001 ? clamp(dot(q, y) / L, 0., 1.) : 0.), 1.); }`,
      fragmentShader: 'varying vec2 q, u; varying vec2 r; varying vec4 c; void main(){ float t = clamp(dot(q, u) / max(dot(u, u), 1e-4), 0., 1.), a = clamp(mix(r.x, r.y, t) + .5 - length(q - u * t), 0., 1.); if (a <= 0.) discard; gl_FragColor = vec4(c.rgb, c.a * a); }' });
    this.hat = new Mesh(g, this.hatM); this.hat.frustumCulled = false; this.hat.renderOrder = 5; this.s.add(this.hat);
  }
  private hat: Mesh<InstancedBufferGeometry, ShaderMaterial> | null = null; private hatM: ShaderMaterial | null = null;

  /* ---- yapraklar ---- */
  yaprakKoy(l: Yaprak[]) {
    const v = new Set(l.map((y) => y.id)); for (const [id, g] of this.yapraklar) if (!v.has(id)) { this.birakYaprak(g); this.yapraklar.delete(id); }
    for (const y of l) {
      const g = this.yapraklar.get(y.id); if (!g) { this.yapraklar.set(y.id, { y, genel: null, ince: null, hasar: null }); continue; } const dz = JSON.stringify(g.y.d) === JSON.stringify(y.d), yer = dz && g.y.kutu.every((v, i) => v === y.kutu[i]); if (yer && g.y.imza === y.imza) continue;
      // Kesit sürüklenirken resim aynı kalır, yalnız yeri değişir
      if (!dz && g.y.imza === y.imza && g.y.kutu.every((v, i) => v === y.kutu[i])) { g.y = y; for (const r of [g.genel, g.ince]) if (r) this.yerlestir(r, y.d); continue; }
      // Yalnız bir bölümü değiştiyse resmin o bölümü yenilenir: çizgi sayısı arttıkça kalem ağırlaşmaz
      if (yer && y.hasar && y.onceki === g.y.imza) g.hasar = g.hasar ? boxUnion(g.hasar, y.hasar) : y.hasar; else { g.hasar = null; if (g.genel) g.genel.k = 0; this.birakResim(g.ince); g.ince = null; } g.y = y;
    }
  }
  /** 3B arkadayken resimlerin belleği bırakılır; öne gelince yeniden çizilir */
  birakHepsi() { for (const y of this.yapraklar.values()) this.birakYaprak(y); this.yapraklar.clear(); }
  /**
   * Resmin bütününü yeni bir doku olarak gönderir. Bazı tabletlerin ekran kartı, var olan dokunun bir bölümü değişince yenisini göstermiyor;
   * yeni açılan dokuyu her cihaz gösterir. Bu yüzden bölüm göndermek yalnız kalem sürerkenki ara çözümdür.
   */
  private butunle(r: Resim) { r.doku.dispose(); r.doku.needsUpdate = true; r.kirli = false; r.at = performance.now(); this.sayac.butun++; }
  private sirasi(r: Resim) { return !this.canli && ((DOKUN && this.geciyor) || performance.now() - r.at >= BUTUN_ARA); }
  /** Bütünü gönderilmeyi bekleyen resim var */
  get bekleyen() { for (const g of this.yapraklar.values()) if (g.genel?.kirli || g.ince?.kirli) return true; return false; }
  /** Resmin yalnız değişen bölümünü çizer */
  private yamala(r: Resim, y: Yaprak, h: Box) {
    const { k, c, kutu: b } = r, W = c.width, H = c.height, x0 = Math.max(0, Math.floor((h[0] - b[0]) * k) - 2), x1 = Math.min(W, Math.ceil((h[2] - b[0]) * k) + 2), y0 = Math.max(0, Math.floor((b[3] - h[3]) * k) - 2), y1 = Math.min(H, Math.ceil((b[3] - h[1]) * k) + 2), w = x1 - x0, q = y1 - y0; if (w <= 0 || q <= 0) return;
    const x = c.getContext('2d', YAZILIM)!; x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.beginPath(); x.rect(x0, y0, w, q); x.clip(); x.clearRect(x0, y0, w, q); y.ciz(x, b, k, [b[0] + x0 / k, b[3] - y1 / k, b[0] + x1 / k, b[3] - y0 / k]); x.restore(); this.sayac.yama++;
    if (this.sirasi(r)) { this.butunle(r); return; } r.kirli = true; if (w * q > W * H * 0.4) r.doku.needsUpdate = true; else this.bolumGonder(r, x.getImageData(x0, y0, w, q), x0, H - y1);
  }
  private bolumGonder(r: Resim, g: ImageData, x: number, y: number) { this.gl.copyTextureToTexture(new DataTexture(g.data, g.width, g.height), r.doku, null, new Vector2(x, y)); }
  private birakResim(r: Resim | null) { if (!r) return; this.s.remove(r.mesh, r.arka); r.mesh.geometry.dispose(); r.mesh.material.dispose(); r.arka.material.dispose(); r.doku.dispose(); r.c.width = r.c.height = 0; }
  private birakYaprak(g: YaprakGL) { this.birakResim(g.genel); this.birakResim(g.ince); }
  private resim(y: Yaprak, kutu: Box, k: number, eski: Resim | null): Resim {
    const w = Math.max(1, Math.ceil((kutu[2] - kutu[0]) * k)), h = Math.max(1, Math.ceil((kutu[3] - kutu[1]) * k)); if (eski && (eski.c.width !== w || eski.c.height !== h || eski.kutu.some((v, i) => v !== kutu[i]))) { this.birakResim(eski); eski = null; }
    const c = eski?.c ?? Object.assign(document.createElement('canvas'), { width: w, height: h }), x = c.getContext('2d', YAZILIM)!; x.setTransform(1, 0, 0, 1, 0, 0); if (eski) x.clearRect(0, 0, w, h); y.ciz(x, kutu, k); this.sayac.doku++; if (eski) { this.butunle(eski); eski.k = k; return eski; }
    const doku = new CanvasTexture(c); doku.colorSpace = NoColorSpace; doku.premultiplyAlpha = true; doku.minFilter = LinearMipmapLinearFilter; doku.magFilter = LinearFilter; doku.anisotropy = Math.min(8, this.gl.capabilities.getMaxAnisotropy()); const o = { map: doku, transparent: true, /* resim saydamlıkla çarpılmış gelir */ blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, depthTest: !y.ustte, depthWrite: false, side: DoubleSide } as const, mesh = new Mesh(new BufferGeometry(), new MeshBasicMaterial(o)), arka = new Mesh(mesh.geometry, new MeshBasicMaterial({ ...o, depthFunc: GreaterDepth, opacity: 0.2, color: new Color(0.2, 0.2, 0.2) })); mesh.renderOrder = y.ustte ? 20 : 2; arka.renderOrder = 3; mesh.frustumCulled = arka.frustumCulled = false; this.s.add(mesh, arka); return { mesh, arka, doku, c, k, kutu, kirli: false, at: performance.now() };
  }
  /** Boyu değişmeyen nitelik yerinde yenilenir: her karede yeni tampon açılmaz */
  private nitelik(g: BufferGeometry, ad: string, v: number[], n: number) { const a = g.getAttribute(ad) as BufferAttribute | undefined; if (a && a.array.length === v.length) { a.set(v); a.needsUpdate = true; } else g.setAttribute(ad, new BufferAttribute(new Float32Array(v), n)); }
  private yerlestir(r: Resim, d: Duzlem) { const [a, b, c, e] = r.kutu, g0 = r.mesh.geometry; if (d.ser) { /* eğri kâğıt dilim dilim serilir */ const U = [a, ...d.ser.L.filter((u) => u > a + 0.01 && u < c - 0.01), c], P: number[] = [], T: number[] = []; for (let i = 1; i < U.length; i++) for (const [u, v] of [[U[i - 1], b], [U[i], b], [U[i], e], [U[i - 1], b], [U[i], e], [U[i - 1], e]]) { /* dilimin kendi ucu: sınırda komşu dilime kaymaz */ P.push(...this.yer(uzaya(d, [u, v]))); T.push((u - a) / (c - a), (v - b) / (e - b)); } this.nitelik(g0, 'position', P, 3); this.nitelik(g0, 'uv', T, 2); return; }
    const p = [[a, b], [c, b], [c, e], [a, b], [c, e], [a, e]].flatMap((q) => this.yer(uzaya(d, q as XY))), g = r.mesh.geometry; this.nitelik(g, 'position', p, 3); if (!g.getAttribute('uv')) g.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]), 2)); }
  /**
   * Resimlerin çözünürlüğünü bakışa uydurur. Genel resim bütün yüzeyi kaplar; yakından bakınca yalnız görünen bölüm ayrıca keskin çizilir.
   * hareket: kamera sürerken yeni resim yapılmaz, genel resim gösterilir.
   */
  uydur(hareket: boolean, soluk: string | null = null) { this.coz(hareket); for (const g of this.yapraklar.values()) for (const q of [g.genel, g.ince]) if (q) q.arka.visible = q.mesh.visible && g.y.id === soluk; }
  private coz(hareket: boolean) {
    // Kutunun göze en yakın yerindeki ölçek
    const istek = ({ y: { kutu: b, d } }: YaprakGL) => { let z = Infinity; for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) { const q = this.K.derinlik(uzaya(d, [b[0] + ((b[2] - b[0]) * i) / 4, b[1] + ((b[3] - b[1]) * j) / 4])); if (q > 0) z = Math.min(z, q); } return Math.min(12, (this.K.F / Math.max(40, z)) * this.D * 1.2); };
    // Çok yüzeye çizilince resimlerin toplamı bellek payını aşmaz: hepsi aynı oranda küçülür, yakından bakılan yine ayrıca keskin çizilir
    const pay = this.enCok > 2048 ? 48e6 : 16e6; let top = 0, incePay = pay; if (!hareket) for (const g of this.yapraklar.values()) { const b = g.y.kutu, W = b[2] - b[0], H = b[3] - b[1]; top += W * H * Math.min(this.enCok / Math.max(W, H, 1), istek(g)) ** 2; } const oran = top > pay ? Math.sqrt(pay / top) : 1;
    for (const g of this.yapraklar.values()) {
      if (g.hasar) { const h = g.hasar; g.hasar = null; for (const r of [g.genel, g.ince]) if (r?.k) this.yamala(r, g.y, h); }
      for (const r of [g.genel, g.ince]) if (r?.kirli && this.sirasi(r)) this.butunle(r);
      const { kutu: b, d } = g.y, W = b[2] - b[0], H = b[3] - b[1]; if (hareket && g.genel) { if (g.ince) { g.ince.mesh.visible = false; g.genel.mesh.visible = true; } if (g.genel.k) continue; }
      const ist = istek(g), tavan = this.enCok / Math.max(W, H, 1), k = Math.min(tavan, ist) * oran;
      if (!g.genel || !g.genel.k || k > g.genel.k * 1.3 || (k < g.genel.k / 4 && g.genel.c.width * g.genel.c.height > 1e6)) { g.genel = this.resim(g.y, b, Math.min(tavan, Math.max(k, Math.min(1, tavan))), g.genel); this.yerlestir(g.genel, d); }
      if (hareket) continue; const gor = ist > g.genel.k * 1.35 ? this.K.gorunen(d) : null, i: Box | null = gor && [Math.max(b[0], gor[0]), Math.max(b[1], gor[1]), Math.min(b[2], gor[2]), Math.min(b[3], gor[3])];
      if (i && i[2] - i[0] > 1 && i[3] - i[1] > 1) { const kk = Math.min(ist, this.enCok / Math.max(i[2] - i[0], i[3] - i[1])); const px = (i[2] - i[0]) * (i[3] - i[1]) * kk * kk; if (kk > g.genel.k * 1.2 && px <= incePay) { incePay -= px; const e = g.ince; if (!(e && e.k >= kk * 0.8 && e.k <= kk * 1.6 && e.kutu[0] <= i[0] + 1 && e.kutu[1] <= i[1] + 1 && e.kutu[2] >= i[2] - 1 && e.kutu[3] >= i[3] - 1)) { this.birakResim(e); g.ince = this.resim(g.y, i, kk, null); this.yerlestir(g.ince, d); } g.ince!.mesh.visible = true; g.genel.mesh.visible = false; continue; } }
      this.birakResim(g.ince); g.ince = null; g.genel.mesh.visible = true;
    }
  }

  /* ---- vurgu ve yüzey ızgarası ---- */
  /** Üstüne çizilecek yüz: hafif mavi, çevresi çizili */
  vurgu(l: { yuz: Yuz[]; kenar: Kenar[]; koyu: boolean }[]) {
    this.sayac.vurgu++; this.bosalt(this.vurguG); for (const { yuz, kenar, koyu } of l) {
      if (yuz.length) { const m = new Mesh(this.ucgen(yuz.map((y) => ({ y, r: new Color(MAVI) })), 0.1), new MeshBasicMaterial({ color: MAVI, transparent: true, opacity: koyu ? 0.09 : 0.055, depthWrite: false, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); m.renderOrder = 1; this.vurguG.add(m); }
      if (kenar.length) { const s = this.cizgi(kenar, MAVI, koyu ? 2.4 : 1.4, 0, { transparent: true, opacity: koyu ? 1 : 0.6, depthTest: false }); s.renderOrder = 5; this.vurguG.add(s); } }
  }
  izgara(d: Duzlem | null, mer: XY = [0, 0], adim = 5, cizgi = false, B: Box | null = null) {
    const m = this.nokta; m.visible = !!d; if (!d) return; const z = Math.max(60, this.K.derinlik(uzaya(d, mer))), px = this.K.F / z, ad = izgaraAdimi(adim, px, 13) || 100, y = Math.min(1500, (0.36 * Math.min(this.K.w, this.K.h)) / px), kis = (v: number, i: 0 | 1) => (B ? Math.min(B[i + 2], Math.max(B[i], v)) : v), x0 = kis(mer[0] - y, 0), x1 = kis(mer[0] + y, 0), y0 = kis(mer[1] - y, 1), y1 = kis(mer[1] + y, 1), X = [x0, ...(d.ser?.L.filter((u) => u > x0 + 0.01 && u < x1 - 0.01) ?? []), x1], q = X.slice(1).flatMap((b, i): XY[] => { const a = X[i]; return [[a, y0], [b, y0], [b, y1], [a, y0], [b, y1], [a, y1]]; });
    this.nitelik(m.geometry, 'position', q.flatMap((a) => this.yer(uzaya(d, a))), 3); this.nitelik(m.geometry, 'uv2', q.flat(), 2); const u = m.material.uniforms; u.ad.value = ad; u.yar.value = y; u.cizgi.value = cizgi ? 1 : 0; (u.mer.value as Vector2).set(...mer);
  }

  ciz() {
    const K = this.K, g = this.yer(K.goz3), s = K.sag, u = K.ust, e = K.e, n = Math.max(3, K.kes, Math.min(200, K.r / 60)), k = this.kam; k.near = n; k.far = Math.max(K.r * 2, Math.hypot(g[0], g[1], g[2]) + this.uzak); k.fov = (Math.atan(K.h / 2 / K.F) * 360) / Math.PI; k.aspect = K.w / K.h; k.updateProjectionMatrix(); if (K.by[0] || K.by[1]) { const m = k.projectionMatrix.elements; m[8] -= (2 * K.by[0]) / K.w; m[9] += (2 * K.by[1]) / K.h; k.projectionMatrixInverse.copy(k.projectionMatrix).invert(); } this.figurDon(g);
    k.matrix.copy(new Matrix4().set(s[0], u[0], e[0], g[0], s[1], u[1], e[1], g[1], s[2], u[2], e[2], g[2], 0, 0, 0, 1)); k.matrixWorld.copy(k.matrix); k.matrixWorldInverse.copy(k.matrixWorld).invert(); if (this.hatM) { const h = this.hatM.uniforms; (h.ek.value as Vector2).set(K.w * this.D, K.h * this.D); h.odak.value = K.F * this.D; h.yakin.value = n; h.az.value = 0.55 * this.D; } this.gl.render(this.s, k); this.sayac.kare++;
  }
  /** Görünümün resmi */
  resmi(): Promise<Blob | null> { this.ciz(); return new Promise((ok) => this.c.toBlob(ok, 'image/png')); }
  yok() { for (const q of [this.golgeG, this.figG, this.kuzeyG]) this.bosalt(q); this.yerM?.geometry.dispose(); this.yerM?.material.dispose(); this.bosalt(this.maket); this.bosalt(this.vurguG); this.birakHepsi(); this.hatlar([]); this.hatM?.dispose(); this.figurler([]); if (this.figurM) { const { l, g, y, d } = this.figurM; for (const q of [l, g, y, d]) q.dispose(); } for (const m of [this.nokta, this.perde, this.kac]) { m.geometry.dispose(); m.material.dispose(); } this.gl.dispose(); this.gl.forceContextLoss(); }
}
