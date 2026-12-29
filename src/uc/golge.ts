/** Gölgenin eskiz taraması. Çizgiler yapıya bağlıdır: uzayda koşut düzlemlerin yüzeyle kesişimi olduklarından köşeyi dönerken kopmaz, bakış dönünce kaymaz. */
import { Color, Vector3, type MeshLambertMaterial } from 'three';

export interface TaramaDuzen { tar: { value: number }; gunY: { value: Vector3 }; golR: { value: Color }; pk: { value: number }; koyuK: { value: number }; /** çatının altındayız: tarama seyrelir, güneşin girdiği yer öne çıkar */ ic: { value: number } }
export const taramaDuzeni = (): TaramaDuzen => ({ tar: { value: 0 }, gunY: { value: new Vector3(0, 0, 1) }, golR: { value: new Color() }, pk: { value: 1 }, koyuK: { value: 0 }, ic: { value: 0 } });

const ISLEV = `uniform float tar, pk, koyuK, ic; uniform vec3 gunY, golR; varying vec3 vW, vN;
float kr(float x){ return fract(sin(x * 12.9898) * 43758.5453); }
float g1(float x){ float i = floor(x), f = fract(x); return mix(kr(i), kr(i + 1.), f * f * (3. - 2. * f)); }
/* w'ye dik düzlemlerin izi; aralık ekranda sik ile 2 sik piksel arasında kalır, uzaklaştıkça ara çizgiler erir */
float tara(vec3 n, vec3 w, float sik, float kal, float m){
  float q = dot(vW, w), a = dot(vW, normalize(cross(n, w))), g = max(length(vec2(dFdx(q), dFdy(q))), 1e-5), L = max(log2(g * sik * pk), 0.), k = floor(L), s = exp2(k + 1.);
  q += s * .16 * (g1(a / (s * 9.) + 7.) - .5) + s * .07 * (g1(a / (s * 2.3)) - .5); float t = q / s, i = floor(t + .5), h = kr(i * s * .37 + 3.), d = abs(t - i) * s / g;
  float w1 = kal * pk * (.75 + .6 * g1(a / (s * 5.) + h * 91.)), c = clamp(w1 * .5 + .5 - d, 0., 1.), tek = abs(mod(i, 2.)); /* ara çizgi */ c *= mix(1., 1. - smoothstep(.35, 1., L - k), tek);
  return c * (.62 + .38 * g1(a / (s * 3.) + h * 53.)) * smoothstep(.18 + .3 * h, .42 + .3 * h, m); }
`;
const KOD = `if (tar > .5) { vec3 n = normalize(vN);
  #ifdef YER
    float oz = 0.;
  #else
    float oz = 1. - smoothstep(-.02, .04, dot(n, gunY));
  #endif
  float m = (1. - getShadowMask()) * (1. - oz); const vec3 w1 = vec3(.6105, -.4924, .6204);
  float c = max(tara(n, w1, 3.7, 1.05, m) * mix(.7, 0., ic), tara(n, w1, 6., .95, oz) * mix(.46, 0., ic)); if (ic > 0.) c = max(c, tara(n, w1, 9., .9, max(m, oz)) * .2 * ic); float ton = .13 * smoothstep(.2, .8, m) + .06 * oz, e = c + ton * (1. - c);
  #ifdef YER
    if (e < .004) discard; outgoingLight = golR; diffuseColor.a = e;
  #else
    outgoingLight = mix(diffuseColor.rgb * (1. + koyuK), golR, e);
  #endif
}
`;
/** Malzemeye taramayı ekler. yer: yapının oturduğu kâğıt; yalnız gölgesi görünür */
export function tarali<T extends MeshLambertMaterial>(m: T, U: TaramaDuzen, yer = false): T {
  if (yer) m.defines = { ...m.defines, YER: 1 };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U); s.vertexShader = 'varying vec3 vW, vN;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position; vN = normal;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', '#include <shadowmask_pars_fragment>\n' + ISLEV + 'void main() {').replace('#include <opaque_fragment>', KOD + '#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'tarama' + +yer; return m;
}
