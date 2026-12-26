/**
 * Skor kayası: ateş dünyalarının yörüngesinde, o oyuncunun süren serideki set sayısı biçiminde bir asteroit (0–5).
 * Rakam, vuruşları boyunca yürüyen bir uzaklık alanından (SDF) oyulur: girintili yüzey, kraterler, içinde kor çatlakları.
 * Rakam okunsun diye hep kameraya döner, yalnız hafifçe yalpalar; öndeyken yavaş, arkadayken hızlı geçer.
 * Performans: ışık ve gölge eklenmez; dünya başına iki çizim çağrısı (kaya, kırıntılar) ve ince yörünge izi.
 */
import * as THREE from 'three';
import type { Kalite } from './yardimci';

type N2 = [number, number];
const yay = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n: number): N2[] => Array.from({ length: n + 1 }, (_, i) => { const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });
/** Rakamların vuruşları (en −0,55…0,55, boy −0,9…0,9) */
export const RAKAM: N2[][][] = [
  [yay(0, 0, 0.5, 0.82, 0, 360, 20)],
  [[[-0.34, 0.46], [0.06, 0.86], [0.06, -0.84]], [[-0.36, -0.84], [0.46, -0.84]]],
  [[...yay(0, 0.42, 0.46, 0.44, 165, -35, 10), [-0.46, -0.82], [0.52, -0.82]]],
  [yay(-0.04, 0.44, 0.46, 0.42, 155, -90, 10), yay(-0.04, -0.42, 0.52, 0.44, 90, -155, 11)],
  [[[0.12, 0.96], [-0.64, -0.3], [0.66, -0.3]], [[0.3, 0.34], [0.3, -0.92]]],
  [[[0.46, 0.84], [-0.36, 0.84], [-0.42, 0.16]], [[-0.42, 0.16], ...yay(-0.04, -0.32, 0.52, 0.52, 118, -150, 12)]],
];

const kr = (x: number, y: number, z: number) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
const gur = (x: number, y: number, z: number) => {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = (t: number) => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), w = f(z - k), m = (a: number, b: number, t: number) => a + (b - a) * t;
  const d = (q: number) => m(m(kr(i, j, k + q), kr(i + 1, j, k + q), u), m(kr(i, j + 1, k + q), kr(i + 1, j + 1, k + q), u), v);
  return m(d(0), d(1), w) * 2 - 1;
};

/** Rakamın kaya ağı. Tohumludur: iki panelde aynı kaya görünür */
export function rakamKayasi(rakam: number, adim: number, tohum: number): THREE.BufferGeometry {
  const vurus = RAKAM[rakam], ince = rakam === 4 ? 0.16 : 0.18; let t = tohum; const rnd = () => { t = (t * 9301 + 49297) % 233280; return t / 233280; };
  const parca: [number, number, number, number, number][] = []; for (const v of vurus) for (let i = 1; i < v.length; i++) { const [ax, ay] = v[i - 1], dx = v[i][0] - ax, dy = v[i][1] - ay; parca.push([ax, ay, dx, dy, dx * dx + dy * dy || 1e-6]); }
  const boy = parca.map((p) => Math.sqrt(p[4])), top = boy.reduce((a, b) => a + b, 0), krater: number[][] = [];
  for (let i = 0; i < 26; i++) { let s = rnd() * top, k = 0; while (k < boy.length - 1 && s > boy[k]) s -= boy[k++]; const p = parca[k], u = s / boy[k], a = rnd() * Math.PI * 2, r = 0.05 + rnd() * rnd() * 0.11, o = ince + r * 0.55, n = Math.hypot(p[2], p[3]) || 1; krater.push([p[0] + p[2] * u - (p[3] / n) * Math.cos(a) * o, p[1] + p[3] * u + (p[2] / n) * Math.cos(a) * o, Math.sin(a) * o, r]); }
  const sdf = (x: number, y: number, z: number) => {
    let d = 9; for (const [ax, ay, dx, dy, L] of parca) { const u = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / L)), q = Math.hypot(x - ax - dx * u, y - ay - dy * u, z * 0.92); if (q < d) d = q; }
    if (d > ince + 0.2) return d - ince;
    d -= ince + gur(x * 2.6 + tohum, y * 2.6, z * 2.6) * 0.05 + gur(x * 6.5, y * 6.5 + tohum, z * 6.5) * 0.026 + gur(x * 14, y * 14, z * 14 + tohum) * 0.011;
    for (const [cx, cy, cz, r] of krater) { const q = r - Math.hypot(x - cx, y - cy, z - cz); if (q > d) d = q; }
    return d;
  };
  // Yüzey ağı (surface nets): yüzeyin geçtiği her küpe bir köşe, işaret değişen her kenara bir dörtgen
  const X0 = -0.92, Y0 = -1.24, Z0 = -0.36, nx = Math.ceil(1.84 / adim) + 1, ny = Math.ceil(2.48 / adim) + 1, nz = Math.ceil(0.72 / adim) + 1, D = new Float32Array(nx * ny * nz), I = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) D[I(i, j, k)] = sdf(X0 + i * adim, Y0 + j * adim, Z0 + k * adim);
  const kose = new Int32Array(nx * ny * nz).fill(-1), P: number[] = [], N: number[] = [], ix: number[] = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sx = 0, sy = 0, sz = 0, n = 0; const c = (q: number) => D[I(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))];
    for (let a = 0; a < 8; a++) for (const e of [1, 2, 4]) { if (a & e) continue; const b = a | e, u = c(a), v = c(b); if (u < 0 === v < 0) continue; const f = u / (u - v); sx += (a & 1) + (e === 1 ? f : 0); sy += ((a >> 1) & 1) + (e === 2 ? f : 0); sz += (a >> 2) + (e === 4 ? f : 0); n++; }
    if (!n) continue; const x = X0 + (i + sx / n) * adim, y = Y0 + (j + sy / n) * adim, z = Z0 + (k + sz / n) * adim, h = adim * 0.5, g = [sdf(x + h, y, z) - sdf(x - h, y, z), sdf(x, y + h, z) - sdf(x, y - h, z), sdf(x, y, z + h) - sdf(x, y, z - h)], L = Math.hypot(g[0], g[1], g[2]) || 1;
    kose[I(i, j, k)] = P.length / 3; P.push(x, y, z); N.push(g[0] / L, g[1] / L, g[2] / L);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const u = D[I(i, j, k)] < 0, dort = (a: number, b: number, c: number, d: number, on: boolean) => { if (on) ix.push(a, b, c, a, c, d); else ix.push(a, c, b, a, d, c); };
    if (u !== D[I(i + 1, j, k)] < 0) dort(kose[I(i, j - 1, k - 1)], kose[I(i, j, k - 1)], kose[I(i, j, k)], kose[I(i, j - 1, k)], u);
    if (u !== D[I(i, j + 1, k)] < 0) dort(kose[I(i - 1, j, k - 1)], kose[I(i - 1, j, k)], kose[I(i, j, k)], kose[I(i, j, k - 1)], u);
    if (u !== D[I(i, j, k + 1)] < 0) dort(kose[I(i - 1, j - 1, k)], kose[I(i, j - 1, k)], kose[I(i, j, k)], kose[I(i - 1, j, k)], u);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(ix); return g;
}

/** Taş: benekli koyu yüzey, ince pürüz, dünyanın renginde nabız atan kor çatlakları ve kenar ışığı */
function kayaMalzemesi(kor: string, led: string, zaman: { value: number }) {
  /* taş, arkasındaki gövdeden ayrılsın: parlak dünyada koyu, koyu dünyada açık */ const l = new THREE.Color(led), ton = 0.3 * l.r + 0.59 * l.g + 0.11 * l.b > 0.45 ? 0.8 : 3.2, m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.94, metalness: 0 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uZaman: zaman, uKor: { value: new THREE.Color(kor) }, uLed: { value: new THREE.Color(led) }, uTon: { value: ton } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vKaya;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvKaya = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */`#include <common>
varying vec3 vKaya; uniform float uZaman; uniform vec3 uKor; uniform vec3 uLed;
float kKr(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float kGr(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(kKr(i), kKr(i + vec3(1,0,0)), f.x), mix(kKr(i + vec3(0,1,0)), kKr(i + vec3(1,1,0)), f.x), f.y), mix(mix(kKr(i + vec3(0,0,1)), kKr(i + vec3(1,0,1)), f.x), mix(kKr(i + vec3(0,1,1)), kKr(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
float kB = kGr(vKaya * 4.0) * 0.6 + kGr(vKaya * 13.0) * 0.4, kI = kGr(vKaya * 42.0);
diffuseColor.rgb = mix(vec3(0.075, 0.062, 0.055) * uTon, vec3(0.40, 0.34, 0.29) * min(uTon, 1.9), smoothstep(0.25, 0.78, kB)) * (0.72 + 0.5 * kI);`)
      .replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
{ float hB = (kGr(vKaya * 22.0) + 0.5 * kGr(vKaya * 47.0)) * 0.5; vec3 q = -vViewPosition, dx = dFdx(q), dy = dFdy(q), r1 = cross(dy, normal), r2 = cross(normal, dx); float dt = dot(dx, r1); vec3 gr = sign(dt) * (dFdx(hB) * r1 + dFdy(hB) * r2); normal = normalize(abs(dt) * normal - gr * uPuruz); }`)
      .replace('#include <emissivemap_fragment>', /* glsl */`#include <emissivemap_fragment>
{ float c = abs(kGr(vKaya * 3.1 + 5.0) + 0.5 * kGr(vKaya * 6.7) - 0.78), nb = 0.75 + 0.25 * sin(uZaman * 1.5 + vKaya.y * 4.0); totalEmissiveRadiance += uKor * (smoothstep(0.034, 0.0, c) * 1.1 + smoothstep(0.16, 0.0, c) * 0.16) * nb;
  totalEmissiveRadiance += uLed * pow(1.0 - max(dot(normal, normalize(vViewPosition)), 0.0), 3.0) * 0.38; }`)
      .replace('varying vec3 vKaya;', 'varying vec3 vKaya; uniform float uPuruz; uniform float uTon;');
    s.uniforms.uPuruz = { value: 1 }; m.userData.puruz = s.uniforms.uPuruz;
  };
  return m;
}

/** Öndeyken oyalanan açı: 0 kameranın önü; bir turun beşte biri arkada geçer */
export const oyalan = (a: number) => a - 0.62 * Math.sin(a);

/** R: dünyanın yarıçapı. OL: sahnenin büyütmesi. yon: +1 / −1 dönüş yönü (iki dünya birbirinin aynası). */
export function skorKayasiKur(kalite: Kalite, R: number, OL: number, d: { kor: string; led: string }, yon: 1 | -1, tohum: number) {
  const dusuk = kalite === 'dusuk', kok = new THREE.Group(), YR = R * 1.5, BOY = R * 0.62, zaman = { value: 0 }; kok.name = 'SkorKayasi'; kok.visible = false;
  // Yörünge düzlemi: öne doğru yükselir (kaya gövdenin önünde, ortada dursun), yana hafif yatık
  const duzlem = new THREE.Group(); duzlem.rotation.set(-0.2, 0, yon * 0.16); kok.add(duzlem);
  const malzeme = kayaMalzemesi(d.kor, d.led, zaman), kaya = new THREE.Mesh(new THREE.BufferGeometry(), malzeme); kok.add(kaya);
  const iz = new THREE.Mesh(new THREE.TorusGeometry(YR, 0.14, 4, dusuk ? 96 : 180).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: d.led, transparent: true, opacity: 0.32, depthWrite: false })); duzlem.add(iz);
  // Kayanın ardından gelen kırıntılar
  let t = tohum; const rnd = () => { t = (t * 9301 + 49297) % 233280; return t / 233280; };
  const N = dusuk ? 26 : 60, kirinti = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: '#8d7c6b', roughness: 1, flatShading: true }), N), tas = Array.from({ length: N }, (_, i) => ({ g: 0.34 + 1.5 * (i / N) ** 1.4 + rnd() * 0.06, r: (rnd() - 0.5) * 9, y: (rnd() - 0.5) * 6, b: (0.35 + rnd() * rnd() * 1.5) * (1 - 0.55 * (i / N)), d: rnd() * 6 })); kirinti.frustumCulled = false; duzlem.add(kirinti);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), K = new THREE.Vector3(), S = new THREE.Vector3(), W = new THREE.Vector3();
  let sayi = -1, bekleyen = -1, belir = 0;
  const kur = (n: number) => { sayi = n; kaya.geometry.dispose(); kaya.geometry = rakamKayasi(n, dusuk ? 0.062 : 0.04, tohum + n * 17); kok.visible = true; };
  return {
    kok,
    /** Yeni skor: eski kaya küçülüp gider, yenisi dönerek gelir */
    skor(n: number) { n = Math.max(0, Math.min(5, Math.round(n))); if (n === (bekleyen >= 0 ? bekleyen : sayi)) return; if (sayi < 0) { kur(n); return; } bekleyen = n === sayi ? -1 : n; },
    guncelle(s: number, dt: number, kamera: THREE.Camera) {
      if (sayi < 0) return; zaman.value = s % 1000;
      if (bekleyen >= 0) { belir -= dt * 1.6; if (belir <= 0) { belir = 0; kur(bekleyen); bekleyen = -1; } } else belir = Math.min(1, belir + dt * 0.7);
      const b = belir * belir * (3 - 2 * belir), aci = oyalan(((s / 52) * Math.PI * 2) % (Math.PI * 2)) * yon;
      K.set(Math.sin(aci) * YR, 0, Math.cos(aci) * YR).applyEuler(duzlem.rotation); kaya.position.copy(K); kaya.position.y += Math.sin(s * 0.5) * 0.8; kaya.scale.setScalar(Math.max(0.001, BOY * b));
      if (malzeme.userData.puruz) malzeme.userData.puruz.value = BOY * OL * 0.02;
      // Rakam kameraya bakar; yalpalama okunmayı bozmayacak kadar
      kok.getWorldPosition(W).add(S.copy(kaya.position).multiplyScalar(OL)); S.copy(kamera.position).sub(W); const yaw = Math.atan2(S.x, S.z), eg = Math.atan2(S.y, Math.hypot(S.x, S.z));
      kaya.rotation.set(-eg * 0.6 + Math.sin(s * 0.41) * 0.1, yaw + Math.sin(s * 0.33 + tohum) * 0.3 + (1 - b) * Math.PI * 2 * yon, Math.sin(s * 0.27 + 1.3) * 0.07, 'YXZ');
      tas.forEach((q, i) => { const a = aci - yon * q.g, r = YR + q.r; K.set(Math.sin(a) * r, q.y, Math.cos(a) * r); Q.setFromEuler(E.set(s * 0.3 + q.d, s * 0.22 + q.d * 2, 0)); M.compose(K, Q, S.setScalar(q.b)); kirinti.setMatrixAt(i, M); }); kirinti.instanceMatrix.needsUpdate = true;
    },
  };
}
