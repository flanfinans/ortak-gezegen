/**
 * İnce parçalar (köprü kablosu, askı, korkuluk, direk): her biri kameraya dönük bir şerittir. Bir pikselden inceyse bir piksel genişliğinde çizilir ve
 * inceldiği kadar saydamlaşır; böylece uzaktan kesik kesik görünmez, titremez ve yavaşça kaybolur. Kenarı hesapla yumuşatılır (MSAA gerekmez).
 * Veri: [ax, ay, az, yarıçap, bx, by, bz, renk (0xRRGGBB)]·n, modelin kendi ekseninde (metre). Üreten: Kurucu.kablo → scripts/istanbul/simge.mjs
 */
import * as THREE from 'three';
import { ISIK, ISIK_GLSL } from './isik';
const KOSE = /* glsl */ `in vec4 aA,aB; uniform vec3 uKam; uniform vec4 uOrnek; out vec3 vD; flat out vec3 vT; out vec3 vK; flat out vec3 vR; out float vY;
void main(){ vec3 A=(modelMatrix*vec4(aA.xyz,1.)).xyz,B=(modelMatrix*vec4(aB.xyz,1.)).xyz,p=mix(A,B,position.x),t=normalize(B-A),v=normalize(uKam-p),y=cross(t,v); y/=max(length(y),1e-4);
  float w=(viewMatrix*vec4(p,1.)).z,px=max(-w,.2)*uOrnek.z,en=max(aA.w,px*.5),s=position.y*(en+px*.75),say=pow(aA.w/en,.8); vK=vec3(s,en,px); vY=say; vT=t; vR=vec3(floor(aB.w/65536.),floor(mod(aB.w,65536.)/256.),mod(aB.w,256.))/255.; vD=p+y*s; gl_Position=say<.03?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(vD,1.); }`;
const PARCA = /* glsl */ `uniform float uIsikla; in vec3 vD,vK; flat in vec3 vT,vR; in float vY; out vec4 o;
void main(){ float al=clamp((vK.y-abs(vK.x))/vK.z+.5,0.,1.)*vY; if(al<.01) discard; vec3 V=normalize(uKam-vD),y=normalize(cross(vT,V)),f=cross(y,vT); float q=clamp(vK.x/vK.y,-1.,1.); vec3 n=normalize(y*q+f*sqrt(max(1.-q*q,.02))),a=dogrusal(vR);
  vec3 isi=a*(uIsikla>2.?vec3(1.,.42,.62)*1.25:vec3(1.,.70,.38)*.75)*isikGuc(vD.xz); o=vec4(cikis(pus(isikla(a,n,V,.55,.1,1.,golge(vD,n)*bulutGolge(vD))+isi,vD)).rgb,al); }`;
/** isikla: 3 = gece renkli ışıklı büyük köprü, küçükse sıcak sokak ışığı */
export const kabloMalzeme = (isikla: number) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...ISIK, uIsikla: { value: isikla } }, vertexShader: KOSE, fragmentShader: ISIK_GLSL + PARCA, transparent: true, depthWrite: true, side: THREE.DoubleSide });
export function kabloAg(d: Float32Array, mal: THREE.Material, kure: THREE.Sphere) {
  const g = new THREE.InstancedBufferGeometry(), t = new THREE.InstancedInterleavedBuffer(d, 8); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aA', new THREE.InterleavedBufferAttribute(t, 4, 0)); g.setAttribute('aB', new THREE.InterleavedBufferAttribute(t, 4, 4)); g.instanceCount = d.length / 8; g.boundingSphere = kure; const m = new THREE.Mesh(g, mal); m.renderOrder = 44; return m;
}
