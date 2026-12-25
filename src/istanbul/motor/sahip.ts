/** Sahiplik verisinin ortak yeri: hangi semt ve otel kimin. Bütün gölgelendiriciler aynı küçük dokuyu okur; sahiplik değişince ağ yeniden kurulmaz. */
import * as THREE from 'three';
import type { Veri } from './veri';
import { ISIK_GLSL } from './isik';
/** uSahipT: satır semt, sütun 0 semtin sahibi, sütun 1–15 o numaralı otelin sahibi (0 boş, 1 altın, 2 kırmızı; semtte 3: ikisinin de oteli var, sahibi yok) · uVurgu: x semt, y otel (0 hepsi), z açılma 0–1, w ışık */
export const SAHIP_U = { uSahipT: { value: null as THREE.Texture | null }, uVurgu: { value: new THREE.Vector4(-1, 0, 1, 0) }, uIsaret: { value: 1 } };
/** Işık renkleri (doğrusal) */
export const SAHIP_GLSL = `const vec3 ALTIN=vec3(1.,.50,.045),KIRMIZI=vec3(1.,.035,.03);`;
/** Kumaş ve boya renkleri (doğrusal yansıtma) */
export const SAHIP_BOYA = `const vec3 BOYA_A=vec3(.86,.45,.045),BOYA_K=vec3(.70,.018,.022);`;
/** Bayrak kumaşı: Ferhat altın zeminde halka, Volkan kırmızı zeminde baklava. vS: renk, 0 direk / 1 kumaş */
export const BAYRAK_PARCA = `${ISIK_GLSL} ${SAHIP_GLSL} ${SAHIP_BOYA} in vec3 vD,vN; in vec2 vK; flat in ivec2 vS; out vec4 o; void main(){ vec3 n=normalize(vN),V=normalize(uKam-vD); if(dot(n,V)<0.) n=-n; vec3 a,isi=vec3(0.); if(vS.y==0) a=vec3(.62); else { a=vS.x==1?BOYA_A:BOYA_K; vec2 q=(vK-vec2(.46,.5))*vec2(1.6,1.); float w=max(fwidth(vK.y),.004),d=vS.x==1?abs(length(q)-.24)-.045:abs(abs(q.x)+abs(q.y)-.27)-.05; float am=1.-smoothstep(-w,w,d); a=mix(a,vec3(.93,.90,.82),am*.92); a*=mix(.82,1.06,vK.x)*(1.-.10*step(vK.x,.03)); isi=a*(vS.x==1?.13:.20)+a*uGece*.75; }
        float gg=max(dot(n,uGunes),0.),gc=max(dot(-n,uGunes),0.)*.45; vec3 c=a*(uGunesRenk*(gg+gc)*.32+gokAydinlik(n)*.9)+isi; o=cikis(pus(c,vD)); }`;
export type SinirParca = { p: Float32Array; sol: number; sag: number };
let bellek: { v: Veri; l: SinirParca[] } | null = null;
/** Sınır çizgileri ve iki yanındaki semtler (sıra; −1 deniz). Yan, 62,5 m'lik semt ızgarasından oylamayla bulunur. */
export function sinirParcalari(v: Veri): SinirParca[] {
  if (bellek?.v === v) return bellek.l; const { sn, sg, sa, sb } = v.genel.d, l: SinirParca[] = []; let k = 0;
  for (let i = 0; i < sn.length; k += sn[i] * 2, i++) { const n = sn[i], p = new Float32Array(n * 2); for (let j = 0; j < n * 2; j++) p[j] = sg[k + j] / 4; const a = sa[i], b = sb[i] === 65535 ? -1 : sb[i]; let oy = 0; const adim = Math.max(1, Math.floor(n / 24));
    for (let j = 0; j + 1 < n; j += adim) { const x0 = p[j * 2], z0 = p[j * 2 + 1], dx = p[j * 2 + 2] - x0, dz = p[j * 2 + 3] - z0, u = Math.hypot(dx, dz) || 1, mx = x0 + dx / 2, mz = z0 + dz / 2; for (const e of [50, 95]) { const s = v.semtBul(mx - (dz / u) * e, mz + (dx / u) * e), t = v.semtBul(mx + (dz / u) * e, mz - (dx / u) * e); oy += (s === a ? 1 : 0) - (t === a ? 1 : 0) + (b >= 0 ? (t === b ? 1 : 0) - (s === b ? 1 : 0) : 0); } }
    l.push({ p, sol: oy >= 0 ? a : b, sag: oy >= 0 ? b : a }); }
  bellek = { v, l }; return l;
}
