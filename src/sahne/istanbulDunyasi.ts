/**
 * İstanbul dünyası: ortak gezegenin arkasında ve biraz yukarısında, ondan büyük, aynı aileden (üstü düzlenmiş küre, platform,
 * LED kenar) bir maket. Kıyı, tepeler, bina yoğunluğu, semt sınırları, simgeler ve vapur hatları oyunun gerçek harita
 * verisinden küçültülmüştür (varliklar/dunya.bin, scripts/istanbul/dunya.mjs). Asıl şehir değildir; dokununca ona uçulur.
 * Performans: ışık ve gölge eklenmez, binalar tek çağrıda çizilir (kopyalama), her karede yalnız birkaç değer değişir.
 * Ayarlar "ortak_sahne" tablosunun "istanbul_dunyasi" satırından gelir; satır yoksa sahne.ts'teki varsayılanlar.
 */
import * as THREE from 'three';
import type { SahneAyar } from '../ortak/sahne';
import { ac, oku, resim, resimDokusu, type Kap } from '../istanbul/motor/veri';
import type { Kalite } from './yardimci';

type Bas = { o: { x: number; z: number; r: number }; n1: number; n2: number; semt: string[]; pk: number; kopru: { id: string; a: [number, number]; b: [number, number]; en: number; y: number[]; kule: number }[]; vapur: number[][]; yer: ([number, number] | 0)[] };
export type DunyaVeri = { k: Kap<Bas>; renk: ImageBitmap };
export async function dunyaVeriAl(al: (ad: string) => Promise<ArrayBuffer>): Promise<DunyaVeri> { const [a, b] = await Promise.all([al('dunya.bin').then(ac), al('dunya-renk.webp').then((q) => resim(q))]); return { k: oku<Bas>(a), renk: b }; }

/** Tepeler üç kat abartılır; yoksa bu ölçekte görünmez */
const ABARTI = 3;
/** Alt yarı basık: harita büyük, gövde küçük görünür */
const BASIK = 0.62;
const ORTAK = /* glsl */`
uniform float uGece; uniform float uZaman; uniform float uGor; uniform vec3 uGunes; uniform vec3 uGunesRenk; uniform vec3 uGokI; uniform vec3 uYerI; uniform vec3 uGeceTon;
vec3 aydin(vec3 n){ return (uGunesRenk * max(dot(n, uGunes), 0.0) + mix(uYerI, uGokI, n.y * 0.5 + 0.5)) * mix(vec3(1.0), uGeceTon, uGece); }
vec3 dogrusal(vec3 c){ return pow(c, vec3(2.2)); }
float kar(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
/** Belirirken ve kamera içindeyken nokta nokta silinir (saydamlık sıralaması gerekmez) */
void eri(){ if (uGor < 0.999 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) >= uGor) discard; }`;
const SON = '#include <tonemapping_fragment>\n#include <colorspace_fragment>';

// Zemin ve deniz tek ağ: yükseklik köşede, kıyı çizgisi ve renk pikselde
const YER_VS = /* glsl */`
uniform sampler2D tKiyi; uniform sampler2D tYuk; uniform float uHY; uniform float uDR; varying vec2 vU; varying vec3 vD; varying vec2 vP;
void main(){ vU = position.xz * 0.5 + 0.5; vP = position.xz * uDR; float s = (texture2D(tKiyi, vU).r * 255.0 - 128.0) * 2.0;
  float y = smoothstep(0.0, 140.0, s) * (0.12 + texture2D(tYuk, vU).r * 357.0 * uHY) * (1.0 - smoothstep(0.985, 1.0, length(position.xz)));
  vec4 w = modelMatrix * vec4(position.x * uDR, y, position.z * uDR, 1.0); vD = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const YER_FS = /* glsl */`${ORTAK}
uniform sampler2D tKiyi; uniform sampler2D tYuk; uniform sampler2D tRenk; uniform sampler2D tGece; uniform sampler2D tSahip; uniform mat3 uDon; uniform vec3 uDerin; uniform vec3 uSig;
varying vec2 vU; varying vec3 vD; varying vec2 vP;
float H(vec2 u){ return texture2D(tYuk, u).r * 357.0; }
float gr(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(kar(i), kar(i + vec2(1, 0)), f.x), mix(kar(i + vec2(0, 1)), kar(i + vec2(1, 1)), f.x), f.y); }
void main(){ eri();
  float s = (texture2D(tKiyi, vU).r * 255.0 - 128.0) * 2.0, w = max(fwidth(s), 1.0), kara = smoothstep(-w, w, s - 3.0); vec3 V = normalize(cameraPosition - vD);
  vec2 e = vec2(1.0 / 512.0, 0.0); vec3 n = normalize(uDon * normalize(vec3(-(H(vU + e.xy) - H(vU - e.xy)) * ${(ABARTI / 132.8).toFixed(5)}, 1.0, -(H(vU + e.yx) - H(vU - e.yx)) * ${(ABARTI / 132.8).toFixed(5)})));
  float gc = texture2D(tGece, vU).r, gb = textureLod(tGece, vU, 3.5).r; vec4 sh = texture2D(tSahip, vU); vec3 sr = sh.rgb / max(sh.a, 0.02);
  vec3 a = texture2D(tRenk, vU).rgb; float l = dot(a, vec3(0.3, 0.59, 0.11)); a = max(mix(vec3(l), a, 1.55), 0.0) * 1.22;
  a = mix(a, vec3(0.86, 0.76, 0.56), smoothstep(46.0, 12.0, s) * 0.75); a = mix(a, sr * (0.55 + l), sh.a * 0.62);
  float cizgi = sh.a * (1.0 - sh.a) * 4.0;
  vec3 yer = a * aydin(n) + sr * cizgi * (0.35 + 0.5 * uGece) + sr * sh.a * 0.22 * uGece + uGece * vec3(1.0, 0.63, 0.3) * (gc * 0.95 + gb * 0.35) * (1.0 - 0.35 * sh.a);
  // deniz: kıyıda turkuaz, açıkta lacivert; ince dalga, güneş ve şehir ışığı yansıması
  float d = clamp(-s / 250.0, 0.0, 1.0), t = uZaman, dp = 1.0 - smoothstep(0.12, 0.9, max(fwidth(vP.x), fwidth(vP.y)));
  vec2 dq = vP * 1.35 + vec2(t * 0.16, t * 0.07), dr = mat2(0.6, 0.8, -0.8, 0.6) * vP * 3.1 - vec2(t * 0.11, -t * 0.19); vec2 dal = ((vec2(gr(dq + 0.35), gr(dq + 7.3)) - 0.5) * 0.2 + (vec2(gr(dr), gr(dr + 3.7)) - 0.5) * 0.14) * dp;
  vec3 nw = normalize(uDon * vec3(dal.x, 1.0, dal.y)), gok = mix(vec3(0.42, 0.62, 0.86), vec3(0.03, 0.05, 0.12), uGece); float fr = 0.03 + 0.6 * pow(1.0 - max(dot(V, nw), 0.0), 4.0);
  vec3 su = mix(uSig, uDerin, smoothstep(0.0, 0.9, d)) * (aydin(nw) * 1.35 + 0.12) + gok * fr + uGunesRenk * pow(max(dot(reflect(-V, nw), uGunes), 0.0), 90.0) * 1.4 * (1.0 - uGece);
  su += uGece * vec3(1.0, 0.6, 0.28) * textureLod(tGece, vU, 4.5).r * (1.0 - d) * 0.7;
  gl_FragColor = vec4(mix(su, yer, kara), 1.0);
  ${SON}
}`;

// Mahalle blokları: dört küçük ev (duvar + kırma çatı); gökdelen grupları: üç kule
const EV_VS = /* glsl */`
attribute vec4 aYer; attribute vec4 aBoy; attribute vec2 aSemt; attribute vec2 aT; uniform sampler2D tKim; uniform float uTumu; varying vec3 vN; varying vec3 vR; varying float vC; varying vec2 vL; varying float vK; varying float vH; varying float vKim;
float kr(float x){ return fract(sin(x * 91.17) * 4375.5453); }
void main(){ float c = cos(aYer.w), s = sin(aYer.w), r = kr(aBoy.w + aT.y * 3.7), h = aBoy.z * (0.72 + 0.56 * r); vec3 p = vec3(position.x * aBoy.x, min(position.y, 1.0) * h + max(position.y - 1.0, 0.0) * aBoy.x, position.z * aBoy.y);
  vL = vec2(dot(p.xz, vec2(-normal.z, normal.x)), p.y); vC = aT.x; vK = aBoy.w + aT.y; vH = p.y / max(h, 0.01); vN = normalize(mat3(modelMatrix) * vec3(normal.x * c + normal.z * s, normal.y, normal.z * c - normal.x * s));
  vec4 k = texelFetch(tKim, ivec2(int(aSemt.x + 0.5), int(step(0.5, kr(aBoy.w + aT.y * 5.3 + 2.0)))), 0); vR = k.rgb; vKim = k.a;
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(aYer.x + p.x * c + p.z * s, aYer.y + p.y, aYer.z + p.z * c - p.x * s, 1.0); }`;
const EV_FS = /* glsl */`${ORTAK}
uniform float uKule; varying vec3 vN; varying vec3 vR; varying float vC; varying vec2 vL; varying float vK; varying float vH; varying float vKim;
void main(){ eri(); vec3 n = normalize(vN); float r = kar(vec2(vK, 1.7)), q = kar(vec2(vK, 9.1)); vec3 a, isi = vec3(0.0);
  vec2 g = vL * (uKule > 0.5 ? vec2(4.2, 3.4) : vec2(3.6, 3.0)), fw = max(fwidth(g), vec2(1e-4)), f = abs(fract(g) - 0.5); float ince = 1.0 - smoothstep(0.3, 1.0, max(fw.x, fw.y)), pen = mix(0.3, smoothstep(0.3 + fw.x, 0.3 - fw.x, f.x) * smoothstep(0.27 + fw.y, 0.27 - fw.y, f.y), ince), yanik = mix(0.55, step(0.42, kar(floor(g) + vK)), ince);
  if (vC > 0.5) { a = uKule > 0.5 ? vec3(0.42, 0.47, 0.52) : q < 0.55 ? mix(vec3(0.42, 0.15, 0.08), vec3(0.60, 0.26, 0.14), r) : q < 0.8 ? mix(vec3(0.30, 0.17, 0.12), vec3(0.42, 0.27, 0.19), r) : mix(vec3(0.46, 0.42, 0.36), vec3(0.62, 0.58, 0.50), r); a = mix(a, vR, vKim * 0.88); isi = vR * vKim * (0.10 + 0.34 * uGece) + uGece * (1.0 - vKim) * mix(vec3(0.15, 0.088, 0.04) * (0.25 + 1.5 * r * r), vec3(0.035, 0.024, 0.016), ince); }
  else { a = uKule > 0.5 ? mix(vec3(0.20, 0.33, 0.46), vec3(0.36, 0.46, 0.55), r) : mix(mix(vec3(0.84, 0.74, 0.58), vec3(0.90, 0.84, 0.74), r), vec3(0.76, 0.56, 0.42), step(0.74, q)); a = mix(a, vR, vKim * 0.3); a *= mix(1.0, uKule > 0.5 ? 0.62 : 0.55, pen) * (0.72 + 0.28 * smoothstep(0.0, 0.5, vH)); isi = uGece * pen * yanik * mix(vec3(1.0, 0.66, 0.32), vec3(0.86, 0.9, 1.0), uKule * step(0.6, q)) * 1.5; }
  gl_FragColor = vec4(a * aydin(n) + isi, 1.0);
  ${SON}
}`;

// Simgeler, vapurlar: köşe renkli sade ağ; gece alttan aydınlanır, köprüler renkli ışıkla
const SIM_VS = /* glsl */`
attribute vec4 aN; attribute vec4 aC; uniform float uDR; uniform float uHY; uniform float uPk; varying vec3 vN; varying vec3 vC; varying float vKo; varying float vY;
void main(){ vec3 p = position * uPk * uDR; vY = p.y; p.y += aC.a * 357.0 * uHY + step(0.004, aC.a) * 0.12; vN = normalize(mat3(modelMatrix) * aN.xyz); vC = aC.rgb; vKo = aN.w * 127.0; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.0); }`;
const SIM_FS = /* glsl */`${ORTAK}
varying vec3 vN; varying vec3 vC; varying float vKo; varying float vY;
void main(){ eri(); vec3 a = dogrusal(vC) * 1.16, n = normalize(vN); float k = clamp(vKo, 0.0, 1.0);
  vec3 isi = a * uGece * mix(vec3(1.0, 0.72, 0.42) * (1.25 - 0.05 * vY) * (0.75 - 0.35 * n.y), mix(vec3(0.62, 0.22, 1.0), vec3(1.0, 0.32, 0.62), clamp(vY * 0.16, 0.0, 1.0)) * 1.3 * step(0.9, vY * 0.4), k);
  gl_FragColor = vec4(a * aydin(n) + max(isi, 0.0), 1.0);
  ${SON}
}`;
const VAP_VS = /* glsl */`
attribute vec4 aYer; attribute vec3 color; varying vec3 vN; varying vec3 vC; varying float vI;
void main(){ float c = cos(aYer.w), s = sin(aYer.w); vec3 p = position; vC = color; vI = step(0.5, color.g) * step(0.05, p.y) * step(p.y, 0.42); vN = normalize(mat3(modelMatrix) * vec3(normal.x * c + normal.z * s, normal.y, normal.z * c - normal.x * s)); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(aYer.x + p.x * c + p.z * s, aYer.y + p.y, aYer.z + p.z * c - p.x * s, 1.0); }`;
const VAP_FS = /* glsl */`${ORTAK}
varying vec3 vN; varying vec3 vC; varying float vI;
void main(){ eri(); gl_FragColor = vec4(vC * aydin(normalize(vN)) + uGece * vI * vec3(1.0, 0.74, 0.42) * 0.9, 1.0);
  ${SON}
}`;
// Köprüde akan ışık: gidiş altın, dönüş beyaz-kırmızı
const AKAN_FS = /* glsl */`${ORTAK}
varying vec2 vU; void main(){ eri(); float y = step(0.5, vU.y), u = vU.x * 9.0 + (y * 2.0 - 1.0) * uZaman * 0.55, f = fract(u), i = smoothstep(0.0, 0.7, f) * smoothstep(1.0, 0.86, f); vec3 c = mix(vec3(1.0, 0.82, 0.45), vec3(1.0, 0.42, 0.28), y);
  gl_FragColor = vec4(mix(vec3(0.16), c, 0.25 + 0.75 * i) * (0.55 + 0.9 * uGece * i + 0.45 * i), 1.0);
  ${SON}
}`;
// Sahiplik bayrakları: direk ve kameraya dönük levha (Ferhat yuvarlak, Volkan baklava)
const BAY_VS = /* glsl */`
attribute vec4 aYer; attribute vec3 color; attribute vec2 aT; uniform float uZaman; varying vec3 vC; varying float vS;
void main(){ vC = color; vS = 1.0 - position.z; vec3 a = aYer.xyz; float ol = length(modelMatrix[0].xyz), b = aYer.w * clamp(-(modelViewMatrix * vec4(a, 1.0)).z / 1150.0, 0.3, 1.25);
  a.y += position.z > 0.5 ? position.y * b * 0.8 : b * (1.0 + 0.02 * sin(uZaman * 1.6 + a.x)); vec4 mv = modelViewMatrix * vec4(a, 1.0);
  mv.xy += (position.z > 0.5 ? vec2(position.x * 0.05, 0.0) : position.xy * 0.62) * b * ol; if (position.z < 0.5) mv.z += 0.4 * ol; gl_Position = projectionMatrix * mv; gl_Position.z -= aT.x * 0.00002 * gl_Position.w; }`;
const BAY_FS = /* glsl */`${ORTAK}
varying vec3 vC; varying float vS; void main(){ eri(); gl_FragColor = vec4(vC * mix(0.92, 1.12, uGece * vS), 1.0);
  ${SON}
}`;
// Gövde: lacivert mermer, ince altın damarlar (ateş dünyalarının kor çatlaklarıyla akraba)
const GOVDE_VS = 'varying vec3 vP; varying vec3 vN; varying vec3 vD; void main(){ vP = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vD = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
const GOVDE_FS = /* glsl */`${ORTAK}
uniform float uOlcek; uniform float uKes; uniform vec3 uKoyu; uniform vec3 uAcik; uniform vec3 uDamar; uniform vec3 uKenar; varying vec3 vP; varying vec3 vN; varying vec3 vD;
float g(vec3 p){ return sin(p.x * 1.7 + sin(p.z * 2.3)) * 0.5 + sin(p.y * 2.9 + p.x * 1.1) * 0.3 + sin(p.z * 3.7 + p.y * 1.9) * 0.2; }
void main(){ eri(); vec3 p = vP * uOlcek, n = normalize(vN), V = normalize(cameraPosition - vD); float a = g(p) + 0.5 * g(p * 2.13 + 3.1) + 0.25 * g(p * 4.37 + 7.3), w = max(fwidth(a), 1e-4), a2 = g(p * 2.7 + 11.0) + 0.5 * g(p * 5.9 + 1.7), w2 = max(fwidth(a2), 1e-4), d = (1.0 - smoothstep(0.0, 0.012 + w, abs(a))) + 0.4 * (1.0 - smoothstep(0.0, 0.01 + w2, abs(a2))), y = smoothstep(uKes - 26.0, uKes, vP.y);
  vec3 c = mix(uKoyu, uAcik, clamp(0.5 + 0.55 * g(p * 0.8 + 5.0), 0.0, 1.0)) * (0.45 + 1.1 * aydin(n)); c += uDamar * d * (0.5 + 0.16 * sin(uZaman * 0.7 + p.y * 3.0)) * (0.3 + 0.7 * y);
  float f = pow(1.0 - max(dot(n, V), 0.0), 3.0); c += mix(vec3(0.10, 0.22, 0.45), uKenar, y) * f * 0.75 + uKenar * y * y * 0.07;
  gl_FragColor = vec4(c, 1.0);
  ${SON}
}`;

/** Küçük parçaları köşe renkli tek ağda toplar */
class Ag { p: number[] = []; n: number[] = []; c: number[] = []; t: number[] = [];
  uc(a: number[], b: number[], c: number[], renk: THREE.Color, t: [number, number] = [0, 0]) { const u = new THREE.Vector3().fromArray(b).sub(new THREE.Vector3().fromArray(a)).cross(new THREE.Vector3().fromArray(c).sub(new THREE.Vector3().fromArray(a))).normalize(); for (const q of [a, b, c]) { this.p.push(...q); this.n.push(u.x, u.y, u.z); this.c.push(renk.r, renk.g, renk.b); this.t.push(...t); } }
  dort(a: number[], b: number[], c: number[], d: number[], renk: THREE.Color, t?: [number, number]) { this.uc(a, b, c, renk, t); this.uc(a, c, d, renk, t); }
  kutu(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, renk: THREE.Color, t: [number, number] = [0, 0], ust: [number, number] | null = t) { this.dort([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], renk, t); this.dort([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], renk, t); this.dort([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], renk, t); this.dort([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], renk, t); if (ust) this.dort([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], renk, ust); }
  geo(g: THREE.BufferGeometry = new THREE.BufferGeometry()) { g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(this.t, 2)); return g; }
}
const R0 = new THREE.Color('#ffffff');
function evAgi(adet: number) { // −0,5…0,5 karede `adet` ev; y 0–1 duvar, 1'in üstü çatı (en oranında)
  const a = new Ag(), yer = [[-0.27, -0.24, 0.42, 0.4], [0.26, -0.27, 0.38, 0.36], [-0.25, 0.27, 0.36, 0.38], [0.24, 0.25, 0.44, 0.42]]; for (let i = 0; i < adet; i++) { const [x, z, w, d] = yer[i], x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, s = 0.03, y = 1.17, k = 0.1; a.kutu(x0, 0, z0, x1, 1, z1, R0, [0, i], null); const A = [x0 - s, 1, z1 + s], B = [x1 + s, 1, z1 + s], C = [x1 + s, 1, z0 - s], D = [x0 - s, 1, z0 - s], E = [x - k, y, z], F = [x + k, y, z]; a.dort(A, B, F, E, R0, [1, i]); a.dort(C, D, E, F, R0, [1, i]); a.uc(B, C, F, R0, [1, i]); a.uc(D, A, E, R0, [1, i]); } return a; }
function kuleAgi() { const a = new Ag(); [[-0.26, -0.2, 0.3], [0.24, -0.1, 0.34], [-0.05, 0.27, 0.28]].forEach(([x, z, w], i) => a.kutu(x - w / 2, 0, z - w / 2, x + w / 2, 1, z + w / 2, R0, [0, i * 5 + 1], [1, i * 5 + 1])); return a; }
function vapurAgi() { const a = new Ag(), c = (h: string) => new THREE.Color(h), g = c('#f4f1e8'), k = c('#20262e'), s = c('#e8b23a'), iz = c('#cfe6ee'), L = 1.15, w = 0.24; // burun +z
  const h = 0.16, B = [0, h, L], A = [-w, h, L * 0.45], D = [w, h, L * 0.45], E = [-w, h, -L * 0.8], F = [w, h, -L * 0.8], al = (q: number[]) => [q[0] * 0.8, -0.05, q[2] * 0.96]; for (const [p, q] of [[B, A], [A, E], [E, F], [F, D], [D, B]]) a.dort(al(p), p, q, al(q), k); a.uc(B, D, A, g); a.dort(A, D, F, E, g); a.kutu(-w * 0.78, h, -L * 0.66, w * 0.78, 0.34, L * 0.42, g); a.kutu(-w * 0.6, 0.34, -L * 0.4, w * 0.6, 0.47, L * 0.3, g); a.kutu(-0.07, 0.47, -0.22, 0.07, 0.74, -0.02, s); const su = c('#2f7fae'), sr = c('#1b5f92'); a.dort([-0.12, 0.03, -L * 0.75], [0.12, 0.03, -L * 0.75], [0.2, 0.03, -L * 1.4], [-0.2, 0.03, -L * 1.4], iz); a.dort([-0.2, 0.025, -L * 1.4], [0.2, 0.025, -L * 1.4], [0.27, 0.025, -L * 2], [-0.27, 0.025, -L * 2], su); a.dort([-0.27, 0.02, -L * 2], [0.27, 0.02, -L * 2], [0.33, 0.02, -L * 2.6], [-0.33, 0.02, -L * 2.6], sr); return a; }
function bayrakAgi(kim: 1 | 2, renk: THREE.Color) { const a = new Ag(), kr = new THREE.Color('#fff8e6'), koyu = renk.clone().multiplyScalar(0.35), n = kim === 1 ? 28 : 4, f = kim === 1 ? 0 : 0; const daire = (r: number, c: THREE.Color, z: number) => { for (let i = 0; i < n; i++) { const p = f + (i / n) * Math.PI * 2, q = f + ((i + 1) / n) * Math.PI * 2; a.uc([0, 0, 0], [Math.cos(p) * r, Math.sin(p) * r, 0], [Math.cos(q) * r, Math.sin(q) * r, 0], c, [z, 0]); } };
  daire(kim === 1 ? 0.62 : 0.74, koyu, 0); daire(kim === 1 ? 0.54 : 0.64, renk, 1); daire(kim === 1 ? 0.3 : 0.32, kr, 2); daire(kim === 1 ? 0.17 : 0.17, renk, 3); a.dort([-1, 0, 1], [1, 0, 1], [1, 1, 1], [-1, 1, 1], kr); return a; }

/** Ad etiketi: "İstanbul", altında durum, varsa ayın başkanı */
export type DunyaYazi = { ferhat: [string, number]; volkan: [string, number]; baskan: string | null } | null;
function yaziCiz(cv: HTMLCanvasElement, y: DunyaYazi, d: SahneAyar['istanbul_dunyasi']) {
  const g = cv.getContext('2d')!; g.clearRect(0, 0, cv.width, cv.height); g.textAlign = 'center'; g.textBaseline = 'middle'; const X = cv.width / 2; g.font = 'bold 150px sans-serif'; g.shadowColor = d.adRenk; g.shadowBlur = 40; g.fillStyle = '#ffffff'; g.fillText(d.ad, X, 104); g.shadowBlur = 0; g.strokeStyle = d.adRenk; g.lineWidth = 4; g.strokeText(d.ad, X, 104);
  if (!y) return; g.font = '600 74px sans-serif'; g.shadowColor = 'rgba(4,8,20,.95)'; g.shadowBlur = 16; const p: [string, string][] = [[`${y.ferhat[0]} ${y.ferhat[1]}`, '#ffd257'], ['  ·  ', '#e9e4d6'], [`${y.volkan[0]} ${y.volkan[1]}`, '#ff8a80']], en = p.map(([m]) => g.measureText(m).width); let x = X - en.reduce((a, b) => a + b, 0) / 2; g.textAlign = 'left'; p.forEach(([m, r], i) => { g.fillStyle = r; g.fillText(m, x, 238); x += en[i]; });
  if (y.baskan) { g.textAlign = 'center'; g.font = '500 56px sans-serif'; g.fillStyle = '#f4ead0'; g.fillText(`Ayın başkanı ${y.baskan}`, X, 326); } g.shadowBlur = 0;
}

export function istanbulDunyasiKur(kalite: Kalite, A: SahneAyar, v: DunyaVeri) {
  const d = A.istanbul_dunyasi, OL = A.gezegen.olcek, R = A.gezegen.R * d.olcek, DR = R * 0.97, TH = Math.sqrt(R * R - DR * DR) * BASIK, dusuk = kalite === 'dusuk', { b, d: V } = v.k, HY = (DR / b.o.r) * ABARTI, c = (h: string) => new THREE.Color(h);
  const kok = new THREE.Group(); kok.name = 'IstanbulDunyasi'; kok.position.set(d.konum * OL, d.yukseklik * OL, -d.geri * OL); kok.scale.setScalar(OL); kok.rotation.x = d.egim; const taban = new THREE.Group(); taban.position.y = TH; kok.add(taban); kok.updateMatrixWorld(true);
  const U = { uGece: { value: 0 }, uZaman: { value: 0 }, uGor: { value: 0 }, uGunes: { value: new THREE.Vector3(0.4, 0.8, 0.3).normalize() }, uGunesRenk: { value: new THREE.Color() }, uGokI: { value: new THREE.Color() }, uYerI: { value: new THREE.Color() }, uGeceTon: { value: c('#7f8fc4') } };
  const birakilacak: { dispose(): void }[] = [], mal = (vs: string, fs: string, uni: Record<string, THREE.IUniform> = {}, ek: Partial<THREE.ShaderMaterialParameters> = {}) => { const m = new THREE.ShaderMaterial({ uniforms: { ...U, ...uni }, vertexShader: vs, fragmentShader: fs, ...ek }); birakilacak.push(m); return m; };
  const ekle = (g: THREE.BufferGeometry, m: THREE.Material, nere: THREE.Object3D = taban) => { const o = new THREE.Mesh(g, m); birakilacak.push(g); nere.add(o); return o; };
  const veriDoku = (a: Uint8Array, w: number, bicim: THREE.PixelFormat, mip: boolean, h = a.length / w / (bicim === THREE.RGBAFormat ? 4 : 1)) => { const t = new THREE.DataTexture(a as Uint8Array<ArrayBuffer>, w, h, bicim, THREE.UnsignedByteType); t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = mip; t.unpackAlignment = 1; t.needsUpdate = true; birakilacak.push(t); return t; };
  // —— dokular
  const tKiyi = veriDoku(V.kiyi as Uint8Array, b.n1, THREE.RedFormat, true); tKiyi.anisotropy = 8; const tYuk = veriDoku(V.yuk as Uint8Array, b.n2, THREE.RedFormat, false), tGece = veriDoku(V.gece as Uint8Array, b.n2, THREE.RedFormat, true), tRenk = resimDokusu(v.renk, true, 8); birakilacak.push(tRenk);
  const sahipD = new Uint8Array(b.n2 * b.n2 * 4), tSahip = veriDoku(sahipD, b.n2, THREE.RGBAFormat, true), KW = b.semt.length + 1, kimD = new Float32Array(KW * 8), tKim = new THREE.DataTexture(kimD, KW, 2, THREE.RGBAFormat, THREE.FloatType); tKim.needsUpdate = true; birakilacak.push(tKim);
  /** Zeminin o noktadaki yüksekliği (iç birim); x, z: −1…1 */
  const yer = (x: number, z: number) => { const i = Math.min(b.n2 - 1, Math.max(0, Math.floor((x * 0.5 + 0.5) * b.n2))), j = Math.min(b.n2 - 1, Math.max(0, Math.floor((z * 0.5 + 0.5) * b.n2))), I = Math.min(b.n1 - 1, Math.max(0, Math.floor((x * 0.5 + 0.5) * b.n1))), J = Math.min(b.n1 - 1, Math.max(0, Math.floor((z * 0.5 + 0.5) * b.n1))), s = Math.min(1, Math.max(0, ((V.kiyi[J * b.n1 + I] - 128) * 2) / 140)); return s * s * (3 - 2 * s) * (0.12 + V.yuk[j * b.n2 + i] * 1.4 * HY); };
  // —— gövde, kenar, hava
  const seg = dusuk ? 48 : 96, kes = Math.acos((TH / BASIK - 0.4) / R), govde = ekle(new THREE.SphereGeometry(R, seg, seg / 2, 0, Math.PI * 2, kes, Math.PI - kes).scale(1, BASIK, 1), mal(GOVDE_VS, GOVDE_FS, { uOlcek: { value: 2.3 / R }, uKes: { value: TH }, uKoyu: { value: c(d.govdeKoyu) }, uAcik: { value: c(d.govdeAcik) }, uDamar: { value: c(d.damar) }, uKenar: { value: c(d.led) } }), kok);
  const segT = dusuk ? 96 : 200, halka = (r: number, k: number, y: number, m: THREE.Material) => ekle(new THREE.TorusGeometry(r, k, 8, segT).rotateX(Math.PI / 2).translate(0, y, 0), m), basit = (h: string, ton = true) => { const m = new THREE.MeshBasicMaterial({ color: h, toneMapped: ton, transparent: true }); birakilacak.push(m); return m; }, pervazM = basit(d.pervaz), yanM = basit('#2b3140'), ledM = basit(d.led, false); pervazM.transparent = yanM.transparent = false;
  halka(DR + 0.35, 0.85, 0.1, pervazM); ekle(new THREE.CylinderGeometry(DR + 0.9, DR + 0.6, 1.8, segT, 1, true).translate(0, -0.8, 0), yanM); const led = halka(DR + 1.15, 0.34, 0.25, ledM);
  const hale = new THREE.ShaderMaterial({ uniforms: { uRenk: { value: c(d.led) }, uGuc: { value: 1 }, uR: { value: DR + 1.1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying float vR; void main(){ vR = length(position.xz); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform vec3 uRenk; uniform float uGuc; uniform float uR; varying float vR; void main(){ float k = max(0.0, 1.0 - abs(vR - uR) / 7.0); gl_FragColor = vec4(uRenk * k * k * 0.3 * uGuc, 1.0); }' }); birakilacak.push(hale); ekle(new THREE.RingGeometry(DR - 6, DR + 8.2, segT, 1).rotateX(-Math.PI / 2).translate(0, 0.3, 0), hale).renderOrder = 5;
  const atm = new THREE.ShaderMaterial({ uniforms: { uKes: { value: TH }, uRenk: { value: c(d.atmosfer) }, uGuc: { value: 1 } }, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec3 vN; varying float vY; void main(){ vN = normalize(normalMatrix * normal); vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float uKes; uniform float uGuc; uniform vec3 uRenk; varying vec3 vN; varying float vY; void main(){ float i = pow(max(0.0, 0.72 - dot(vN, vec3(0.0, 0.0, 1.0))), 2.4) * smoothstep(uKes, uKes - 12.0, vY) * uGuc; gl_FragColor = vec4(uRenk * i * 1.3, i); }' }); birakilacak.push(atm); ekle(new THREE.SphereGeometry(R * 1.06, seg, seg / 2).scale(1, BASIK, 1), atm, kok);
  // —— zemin
  { const hl = dusuk ? 44 : 96, dl = dusuk ? 96 : 216, p: number[] = [0, 0, 0], ix: number[] = []; for (let i = 1; i <= hl; i++) for (let j = 0; j < dl; j++) { const a = (j / dl) * Math.PI * 2, r = i / hl; p.push(Math.cos(a) * r, 0, Math.sin(a) * r); } for (let j = 0; j < dl; j++) ix.push(0, 1 + ((j + 1) % dl), 1 + j); for (let i = 0; i < hl - 1; i++) for (let j = 0; j < dl; j++) { const k = 1 + i * dl + j, l = 1 + i * dl + ((j + 1) % dl); ix.push(k, l, k + dl, l, l + dl, k + dl); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); ekle(g, mal(YER_VS, YER_FS, { tKiyi: { value: tKiyi }, tYuk: { value: tYuk }, tRenk: { value: tRenk }, tGece: { value: tGece }, tSahip: { value: tSahip }, uHY: { value: HY }, uDR: { value: DR }, uDon: { value: new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().extractRotation(kok.matrixWorld)) }, uDerin: { value: c(d.suDerin) }, uSig: { value: c(d.suSig) } })).frustumCulled = false; }
  // —— binalar
  const kopya = (g: THREE.BufferGeometry, ad: string, dz: Float32Array, n: number) => (g as THREE.InstancedBufferGeometry).setAttribute(ad, new THREE.InstancedBufferAttribute(dz, n)); let blokSay = 0;
  { const n = Math.min(V.bs.length, Math.round((dusuk ? 1000 : kalite === 'orta' ? 2000 : V.bs.length) * d.bina)), buyut = Math.sqrt(V.bs.length / Math.max(1, n)) ** 0.7, kur = (kule: boolean) => { const l: number[] = []; for (let i = 0; i < n; i++) if (!!V.bv[i * 4 + 3] === kule) l.push(i); const Y = new Float32Array(l.length * 4), B = new Float32Array(l.length * 4), S = new Float32Array(l.length * 2);
      l.forEach((i, k) => { const x = V.bx[i * 2] / 32767, z = V.bx[i * 2 + 1] / 32767, h = V.bv[i * 4], dolu = V.bv[i * 4 + 1] / 400, w = (kule ? 1.9 : 1.75 + Math.min(1, dolu * 2.2) * 0.95) * buyut * (DR / 121); Y.set([x * DR, yer(x, z) - 0.06, z * DR, (V.bv[i * 4 + 2] / 255) * (Math.PI / 2)], k * 4); B.set([w, w * (0.86 + ((i * 37) % 29) / 100), (0.42 + h * 0.027) * (DR / 121) * (kule ? 1.05 : 1), (i * 0.618) % 97], k * 4); S.set([V.bs[i], 0], k * 2); });
      const g = (kule ? kuleAgi() : evAgi(dusuk ? 3 : 4)).geo(new THREE.InstancedBufferGeometry()) as THREE.InstancedBufferGeometry; g.instanceCount = l.length; kopya(g, 'aYer', Y, 4); kopya(g, 'aBoy', B, 4); kopya(g, 'aSemt', S, 2); ekle(g, mal(EV_VS, EV_FS, { tKim: { value: tKim }, uKule: { value: kule ? 1 : 0 }, uTumu: { value: 1 } })).frustumCulled = false; blokSay += l.length; }; kur(false); kur(true); }
  // —— simgeler
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(V.p as Int16Array, 3)); g.setAttribute('aN', new THREE.BufferAttribute(V.n as Int8Array, 4, true)); g.setAttribute('aC', new THREE.BufferAttribute(V.c as Uint8Array, 4, true)); g.setIndex(new THREE.BufferAttribute(V.i as Uint16Array, 1)); ekle(g, mal(SIM_VS, SIM_FS, { uDR: { value: DR }, uHY: { value: HY }, uPk: { value: b.pk } }, { side: THREE.DoubleSide })).frustumCulled = false; }
  // —— köprü: kablolar ve akan ışık
  const kabloM = basit('#c9ced6'); kabloM.transparent = false; const kabloGun = c('#c9ced6'), kabloGece = c('#d06bff');
  for (const k of b.kopru) { const A2 = new THREE.Vector3(k.a[0], 0, k.a[1]).multiplyScalar(DR), B2 = new THREE.Vector3(k.b[0], 0, k.b[1]).multiplyScalar(DR), yan = B2.clone().sub(A2).normalize().cross(new THREE.Vector3(0, 1, 0)), yy = (t: number) => { const q = Math.min(3.999, Math.max(0, t * 4)), i = Math.floor(q); return (k.y[i] + (k.y[i + 1] - k.y[i]) * (q - i)) * DR; }, w = Math.max(0.24, k.en * DR * 0.5);
    const p: number[] = [], uv: number[] = [], ix: number[] = [], n = 28; for (let i = 0; i <= n; i++) { const t = i / n, m = A2.clone().lerp(B2, t); for (const s of [-1, 1]) { p.push(m.x + yan.x * w * s, yy(t) + 0.09, m.z + yan.z * w * s); uv.push(t, s * 0.5 + 0.5); } if (i) { const q = i * 2; ix.push(q - 2, q - 1, q + 1, q - 2, q + 1, q); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); ekle(g, mal('varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', AKAN_FS, {}, { side: THREE.DoubleSide }));
    const k0 = 0.153, ust = k.kule * DR * 0.985; for (const s of [-1, 1]) { const nokta: THREE.Vector3[] = []; for (let i = 0; i <= 26; i++) { const t = i / 26, m = A2.clone().lerp(B2, t).addScaledVector(yan, w * 0.95 * s), alt = yy(t) + 0.12; let y; if (t < k0) y = alt + (ust - alt) * (t / k0) ** 1.25; else if (t > 1 - k0) y = alt + (ust - alt) * ((1 - t) / k0) ** 1.25; else { const u = (t - 0.5) / (0.5 - k0); y = alt + 0.12 + (ust - alt - 0.12) * u * u; } nokta.push(m.setY(y)); } ekle(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(nokta, false, 'catmullrom', 0.1), 52, 0.055, 4), kabloM); } }
  // —— vapurlar: gerçek hatlarda gidip gelir
  const hat = b.vapur.slice(0, dusuk ? 4 : 9).map((g, i) => { const n = g.length / 2, u = [0]; for (let k = 1; k < n; k++) u.push(u[k - 1] + Math.hypot(g[k * 2] - g[k * 2 - 2], g[k * 2 + 1] - g[k * 2 - 1])); return { g, u, L: u[n - 1], faz: (i * 0.37) % 1 }; }), vapYer = new Float32Array(hat.length * 4), vg = vapurAgi().geo(new THREE.InstancedBufferGeometry()) as THREE.InstancedBufferGeometry; vg.instanceCount = hat.length; const vapA = new THREE.InstancedBufferAttribute(vapYer, 4); vapA.setUsage(THREE.DynamicDrawUsage); vg.setAttribute('aYer', vapA); ekle(vg, mal(VAP_VS, VAP_FS, {}, { side: THREE.DoubleSide })).frustumCulled = false;
  const vapur = (s: number) => { hat.forEach((h, i) => { const tur = 2 * h.L + 0.03, q = ((s * 0.0032 * d.hareket + h.faz * tur) % tur + tur) % tur, geri = q > h.L + 0.015, x = Math.min(h.L, Math.max(0, geri ? tur - 0.015 - q : q)); let k = 1; while (k < h.u.length - 1 && h.u[k] < x) k++; const t = (x - h.u[k - 1]) / Math.max(1e-6, h.u[k] - h.u[k - 1]), dx = h.g[k * 2] - h.g[k * 2 - 2], dz = h.g[k * 2 + 1] - h.g[k * 2 - 1], yon = Math.atan2(dx, dz) + (geri ? Math.PI : 0), once = vapYer[i * 4 + 3], f = Math.atan2(Math.sin(yon - once), Math.cos(yon - once)); vapYer[i * 4] = (h.g[k * 2 - 2] + dx * t) * DR; vapYer[i * 4 + 1] = 0.06; vapYer[i * 4 + 2] = (h.g[k * 2 - 1] + dz * t) * DR; vapYer[i * 4 + 3] = once + f * 0.06; }); vapA.needsUpdate = true; };
  // —— bayraklar
  const bay = ([1, 2] as const).map((kim) => { const g = bayrakAgi(kim, c(kim === 1 ? d.ferhat : d.volkan)).geo(new THREE.InstancedBufferGeometry()) as THREE.InstancedBufferGeometry; g.instanceCount = 0; kopya(g, 'aYer', new Float32Array((b.semt.length + 60) * 4), 4); const o = ekle(g, mal(BAY_VS, BAY_FS, {}, { side: THREE.DoubleSide })); o.frustumCulled = false; o.renderOrder = 3; return g; });
  // —— ad
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 384; const tY = new THREE.CanvasTexture(cv); tY.colorSpace = THREE.SRGBColorSpace; birakilacak.push(tY); const yaziM = new THREE.SpriteMaterial({ map: tY, transparent: true, depthWrite: false, depthTest: false, toneMapped: false }); birakilacak.push(yaziM); const yazi = new THREE.Sprite(yaziM); yazi.scale.set(128, 48, 1).multiplyScalar(R / 135); yazi.position.set(0, TH + d.adYukseklik, -DR * 0.82); yazi.renderOrder = 24; kok.add(yazi); yaziCiz(cv, null, d);
  let sonYazi = '', vurgu = 0, vurguH = 0, gor = 0, gorH = 1; const merkez = kok.position.clone(), m3 = new THREE.Vector3(), kure = new THREE.Sphere(merkez, R * OL), renkF = c(d.ferhat), renkV = c(d.volkan);
  return {
    kok, merkez, yaricap: R * OL, blok: blokSay,
    /** sahip: semt kimliği → 1 Ferhat, 2 Volkan, 3 ikisinin de oteli var ama sahibi yok (çizgili, evler karışık) · yapi: sahipli yapılara küçük bayrak */
    sahiplik(sahip: Record<string, number>, yapi: [number, number, 1 | 2][] = []) {
      const kim = b.semt.map((s) => sahip[s] ?? 0), say = [0, 0]; kimD.fill(0); kim.forEach((k, i) => { if (!k) return; for (const q of [0, 1]) { const r = (k === 3 ? q === 0 : k === 1) ? renkF : renkV; kimD.set([r.r, r.g, r.b, k === 3 ? 0.75 : 1], (q * KW + i + 1) * 4); } const y = b.yer[i]; if (y && k !== 3) { const a = bay[k - 1].getAttribute('aYer') as THREE.InstancedBufferAttribute; a.setXYZW(say[k - 1]++, y[0] * DR, yer(y[0], y[1]) + 0.2, y[1] * DR, 5 * (DR / 121)); } }); for (const [X, Z, k] of yapi.slice(0, 60)) { const x = (X - b.o.x) / b.o.r, z = (Z - b.o.z) / b.o.r; if (Math.hypot(x, z) > 0.97) continue; const kp = b.kopru.find((q) => Math.hypot((q.a[0] + q.b[0]) / 2 - x, (q.a[1] + q.b[1]) / 2 - z) < 0.02); (bay[k - 1].getAttribute('aYer') as THREE.InstancedBufferAttribute).setXYZW(say[k - 1]++, x * DR, kp ? kp.y[kp.y.length >> 1] * DR : yer(x, z) + 1.2, z * DR, 3.4 * (DR / 121)); } tKim.needsUpdate = true;
      bay.forEach((g, i) => { g.instanceCount = say[i]; g.getAttribute('aYer').needsUpdate = true; }); const F = [renkF, renkV].map((r) => [Math.round(r.r * 255), Math.round(r.g * 255), Math.round(r.b * 255)]), id = V.semt; for (let i = 0; i < id.length; i++) { let k = id[i] ? kim[id[i] - 1] : 0; const o = i * 4, cz = k === 3; if (cz) k = (((i % b.n2) + Math.floor(i / b.n2)) >> 2) & 1 ? 2 : 1; if (k) { const r = F[k - 1]; sahipD[o] = r[0]; sahipD[o + 1] = r[1]; sahipD[o + 2] = r[2]; sahipD[o + 3] = cz ? 215 : 255; } else sahipD[o] = sahipD[o + 1] = sahipD[o + 2] = sahipD[o + 3] = 0; } tSahip.needsUpdate = true;
    },
    yazi(y: DunyaYazi) { const a = JSON.stringify(y); if (a === sonYazi) return; sonYazi = a; yaziCiz(cv, y, d); tY.needsUpdate = true; },
    /** Işının dünyaya değdiği uzaklık; değmiyorsa null */
    isabet(ray: THREE.Ray) { return gorH && ray.intersectSphere(kure, m3) ? m3.distanceTo(ray.origin) : null; },
    vurgula(v2: boolean) { vurguH = v2 ? 1 : 0; },
    /** Uçuşun vardığı yer: Boğaz'ın ve birinci köprünün üstü, güneyden kuzeye bakarken. h: bakılan nokta, konum: kamera */
    varis(h: THREE.Vector3, konum: THREE.Vector3) { const x = (1500 - b.o.x) / b.o.r, z = (-300 - b.o.z) / b.o.r; h.set(x * DR, TH + 1, z * DR); konum.set(x * DR - 3, TH + 17, z * DR + 25); kok.localToWorld(h); kok.localToWorld(konum); },
    goster(v2: boolean, aninda = false) { gorH = v2 ? 1 : 0; if (aninda) gor = gorH; },
    guncelle(t: number, dt: number, gece: number, gunes: THREE.DirectionalLight, hemi: THREE.HemisphereLight) {
      U.uZaman.value = (t / 1000) % 10000; U.uGece.value = gece; gor += (gorH - gor) * (1 - Math.exp(-dt * 3.2)); if (Math.abs(gorH - gor) < 0.004) gor = gorH; U.uGor.value = gor; kok.visible = gor > 0.01; if (!kok.visible) return; vurgu += (vurguH - vurgu) * (1 - Math.exp(-dt * 9));
      U.uGunes.value.copy(gunes.position).normalize(); U.uGunesRenk.value.copy(gunes.color).multiplyScalar(gunes.intensity / Math.PI); U.uGokI.value.copy(hemi.color).multiplyScalar(hemi.intensity / Math.PI); U.uYerI.value.copy(hemi.groundColor).multiplyScalar(hemi.intensity / Math.PI);
      hale.uniforms.uGuc.value = gor * (0.55 + 0.75 * gece + 0.9 * vurgu); atm.uniforms.uGuc.value = gor * (0.8 + 0.5 * vurgu); ledM.opacity = yaziM.opacity = gor; led.visible = gor > 0.05; kabloM.color.copy(kabloGun).lerp(kabloGece, gece); pervazM.color.set(d.pervaz).multiplyScalar(1 - 0.62 * gece); yanM.color.set('#2b3140').multiplyScalar(1 - 0.5 * gece);
      if (d.donme) govde.rotation.y += dt * d.donme; vapur(t / 1000);
    },
    birak() { for (const q of birakilacak) q.dispose(); kok.removeFromParent(); },
  };
}
export type IstanbulDunyasi = ReturnType<typeof istanbulDunyasiKur>;
