/**
 * İstanbul'un ağaçları: yakında yaprak kartlı ağ, ortada seyrek kartlı ağ, uzakta 8 yön × 3 yükselti görünüm (impostor).
 * Yakın → orta geçişte kartların bir kısmı büyür, ötekiler küçülüp kaybolur (biçim değişimi, sıçrama yok);
 * orta → uzak geçişte önce uzak görünüm belirir, sonra ağ silinir. Kümeleme CPU'da 200 m'lik hücrelerle yapılır.
 * Varlıklar: `node scripts/istanbul/agac.mjs` üretir (agac.bin + agac-*.webp). Konum: x doğu, y yukarı, z güney (metre).
 */
import * as THREE from 'three';
import { ISIK, ISIK_GLSL } from './isik';

export const TURLER = ['cinar', 'ihlamur', 'mese', 'fistikcami', 'kizilcam', 'servi', 'erguvan', 'kavak', 'palmiye', 'cali'] as const;
/** Ölçek 1 iken boy (m): veri hattı `ölçek = istenen boy / TUR_BOY[tür]` yazar */
export const TUR_BOY = [18, 13, 12, 14, 13, 14, 6.5, 20, 10, 1.6];
export const AGAC_VARLIK = ['agac.bin', 'agac-yaprak.webp', 'agac-yaprak-a.webp', 'agac-yaprak-n.webp', 'agac-uzak.webp', 'agac-uzak-a.webp', 'agac-uzak-n.webp'] as const;
/** Döşeme düzeni: üretici betik ile burası aynı sayıları kullanır */
export const DUZEN = { yaprak: { boy: 512, katman: 16, sutun: 4 }, yaprakN: { boy: 256, katman: 16, sutun: 4 }, uzak: { boy: 128, katman: 240, sutun: 16 }, uzakN: { boy: 64, katman: 240, sutun: 16 }, yon: 8, yukselti: [12, 38.5, 65] };
const ADIM = 8, HUCRE = 200, IKIPI = Math.PI * 2;

// ---------------------------------------------------------------- gölgelendiriciler
const KOSE_ISIK = ISIK_GLSL.replace(/gl_FragCoord/g, 'vec4(0.)');
const ORTAK = /* glsl */ `
in vec4 iA; in vec4 iB; uniform vec4 uMenzil; uniform vec3 uMerkez; uniform vec2 uTur[20]; uniform float uGolgeKip;
vec3 bakis(vec3 p){ return isOrthographic?vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]):normalize(cameraPosition-p); }
vec4 izdus(vec3 bag){ return projectionMatrix*vec4(isOrthographic?(viewMatrix*vec4(bag+cameraPosition,1.)).xyz:mat3(viewMatrix)*bag,1.); }
float tonu(float s){ return .86+.28*fract(s*157.31); }
`;
/** Yakın ve orta ağ (ORTA tanımlıysa kartlar son boyundadır) */
export const AG_KOSE = /* glsl */ `${KOSE_ISIK}${ORTAK}
in vec3 kose; in vec4 kartN; in vec4 isikN; in vec3 uvk; in vec4 ek;
out vec3 vD,vR,vN,vUv; out vec4 vE,vPus; flat out vec2 vTon;
void main(){
  vec3 bag=iA.xyz-cameraPosition; float ol=iA.w,c=cos(iB.y),s=sin(iB.y),uz=length(iA.xyz-uMerkez)/iB.w; mat3 D=mat3(c,0.,-s,0.,1.,0.,s,0.,c); bool palm=abs(iB.x-8.25)<.4;
#ifdef ORTA
  float b=ek.x*4.; vE.w=1.; vTon.y=uGolgeKip>.5?1.:(1.-smoothstep(uMenzil.y*.93,uMenzil.y,uz))*(palm?smoothstep(uMenzil.x-10.,uMenzil.x-6.,uz):1.);
#else
  vE.w=smoothstep(uMenzil.x*.45,uMenzil.x-8.,uz); float b=mix(1.,ek.x*4.,vE.w); vTon.y=palm?1.-smoothstep(uMenzil.x-5.,uMenzil.x-1.,uz):1.; // biçim değişimi: 1 olunca orta ağın aynısı; palmiyede kart yok, eriyerek geçer
#endif
  vec3 p=D*position*ol,o=D*kose*(ol*b),n=D*isikN.xyz,V=bakis(iA.xyz+p); float es=ek.y;
  if(dot(kartN.xyz,kartN.xyz)>.1){ // kart kısmen bakana döner: yandan çizgi gibi görünmez
    vec3 k=D*kartN.xyz,h=normalize(k*.42+V*.58),w=cross(k,h); float ct=dot(k,h); o+=cross(w,o)+cross(w,cross(w,o))/(1.+ct+1e-3);
    float a=sin(uSaat*2.7+dot(position,vec3(1.7,2.3,1.1))+iB.z*40.)*.055*(.7+2.*uRuzgar.z)*es*smoothstep(.8,.2,uz/uMenzil.y); o+=cross(h,o)*a;
    n=normalize(n+o/(length(o)+1e-4)*.42*kartN.w+V*.12);
  }
  float f=dot(iA.xz,vec2(.043,.061)),ru=(sin(uSaat*.85+f)*.6+sin(uSaat*2.05+f*2.3+p.y*.21)*.28+.35)*(.6+2.6*uRuzgar.z)*es*es*smoothstep(.95,.35,uz/uMenzil.y);
#ifdef PISIR
  ru=0.;
#endif
  p.xz+=vec2(.8,.35)*ru*.17*min(ol,1.6);
  vR=bag+p+o; vD=vR+cameraPosition; vN=n; vUv=uvk; vTon.x=tonu(iB.z);
  gl_Position=vTon.y<=0.?vec4(2.,2.,2.,1.):izdus(vR);
  vE.x=isikN.w; vE.z=ek.z;
#ifdef GOLGE
  vE.y=1.; vPus=vec4(0.);
#else
  vE.y=golge(vD+n*.25*ol,n)*bulutGolge(vD); vPus.rgb=pus(vec3(0.),vD); vPus.w=pus(vec3(1.),vD).x-vPus.x;
#endif
}`;
const YAPRAK_ISIK = /* glsl */ `
vec3 yaprakIsik(vec3 alb,vec3 n,vec3 v,float ao,float g,float gec){
  alb*=1.-.15*uHava.y; alb=mix(alb,vec3(.66,.70,.76),uHava.z*smoothstep(-.1,.75,n.y)*.72);
  float ic=mix(.3,1.,smoothstep(.12,.8,ao)); vec3 c=alb*(uGunesRenk*max(dot(n,uGunes),0.)*g*ic*.318+gokAydinlik(n)*ao*(.55+.45*ao)); // isikla()'nın yayınık terimleri; yaprakta parlaklık yok sayılır (taç kenarı ağarmaz, %15 ucuz)
  float ark=pow(max(-dot(v,uGunes),0.),4.),sar=max(.42-dot(n,uGunes)*.58,0.); vec3 ic2=alb*sqrt(alb/max(max(alb.r,alb.g),max(alb.b,.001)))*1.5; // ışık yaprağın içinden geçince doygunlaşır
  return c+ic2*uGunesRenk*gec*(g*(sar*.13+ark*.4)*(.3+.7*ao)+.022*(.35+ao)*max(uGunes.y,.2)); // son terim: taç içinde saçılan ışık, gölge kapkara kalmaz
}
float gurultu(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
float keskin(float a,float e){ return clamp((a-e)/max(fwidth(a),.06)+.5,0.,1.); }
`;
export const AG_PARCA = /* glsl */ `${ISIK_GLSL}${YAPRAK_ISIK}
uniform sampler2DArray uYaprak,uYaprakN; in vec3 vD,vR,vN,vUv; in vec4 vE,vPus; flat in vec2 vTon; out vec4 renk;
void main(){
#ifdef ORTA
  const float gc=1.;
#else
  float gc=vE.w;
#endif
  vec4 t=texture(uYaprak,vUv,.55*gc); float kabuk=step(9.5,vUv.z)*step(vUv.z,13.5),fa=fwidth(t.a),a=kabuk>.5?1.:clamp((t.a-.46+.02*gc)/mix(max(fa,.06),max(fa*1.4,.3),gc)+.5,0.,1.); // uzaklaştıkça yumuşak kenar: titremez
#ifdef PISIR
  if(t.a<.5&&kabuk<.5) discard;
#else
  a*=clamp(vTon.y*1.25-.25*gurultu(gl_FragCoord.xy),0.,1.); if(a<.1||erit(a)) discard;
#endif
  vec4 m=texture(uYaprakN,vUv); vec3 n=normalize(vN);
#ifndef ORTA
  m.xy=(m.xy*2.-1.)*(1.-gc); vec3 x=dFdx(vR),y=dFdy(vR); vec2 ux=dFdx(vUv.xy),uy=dFdy(vUv.xy); float de=ux.x*uy.y-uy.x*ux.y,is=de<0.?-1.:1.;
  vec3 T=(x*uy.y-y*ux.y)*is,B=(y*ux.x-x*uy.x)*is; float L=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20)); n=normalize(n+(T*m.x+B*m.y)*L*mix(.62,1.,kabuk));
#endif
  float ao=vE.x*m.w; vec3 alb=t.rgb*vE.z;
#ifdef PISIR
  renk=PISIR==0?vec4(alb,1.):vec4(n*.5+.5,ao);
#else
  alb*=mix(vTon.x*vec3(1.+(vTon.x-1.)*.5,1.,1.),vec3(1.),kabuk); vec3 v=-normalize(vR),c=yaprakIsik(alb,n,v,ao,vE.y,m.z*(1.-kabuk));
  renk=cikis(c*vPus.w+vPus.rgb); renk.a=a;
#endif
}`;
export const UZAK_KOSE = /* glsl */ `${KOSE_ISIK}${ORTAK}
out vec3 vU1,vU2,vU3,vPus,vD; flat out vec3 vW; flat out vec4 vF; flat out vec2 vCs; out float vG;
vec3 yonU; vec2 gor(vec3 Po,vec3 Vo,float a,float e,vec2 b){ float A=a*.7853982,E=radians(12.+26.5*e),sE=sin(E),cE=cos(E); vec3 d=vec3(sin(A)*cE,sE,cos(A)*cE),r=vec3(cos(A),0.,-sin(A)),u=cross(d,r); vec3 Q=Po-Vo*dot(Po,d)/max(dot(Vo,d),.2); return vec2(dot(Q,r)/b.x,dot(Q,u)/(b.y*.5*cE+b.x*sE))*.5+.5; }
void main(){
  int tr=int(iB.x+.25); vec2 bo=uTur[tr*2+(fract(iB.x+.001)>.25?1:0)],b0=uTur[tr*2]; float uz=length(iA.xyz-uMerkez),uk=uz/iB.w,ol=iA.w,sol=smoothstep(uMenzil.y*.86,uMenzil.y*.93,uk);
  if(uGolgeKip>.5) sol=1.; else { float kal=1.-clamp((uz/uMenzil.z-.35)/.65,0.,1.); ol*=clamp((kal-iB.z)/.07,0.,1.)*(1.+.3*(1.-kal)); } // uzakta seyrelir, kalanlar biraz irileşir
  vec3 m=vec3(iA.x,iA.y+bo.y*.5*ol,iA.z),V=bakis(m),r=normalize(vec3(V.z+1e-5,0.,-V.x)),u=cross(V,r); float cs=cos(iB.y),sn=sin(iB.y);
  vec3 P=r*position.x*bo.x+u*position.y*(bo.y*.5*sqrt(1.-V.y*V.y)+bo.x*abs(V.y)); mat3 T=mat3(cs,0.,sn,0.,1.,0.,-sn,0.,cs); vec3 S=vec3(b0.x/bo.x,b0.y/bo.y,b0.x/bo.x),Po=T*P*S,Vo=normalize(T*V*S);
  float f=atan(Vo.x,Vo.z)*1.2732395+8.,a0=floor(f),fa=f-a0,ef=clamp((degrees(asin(clamp(Vo.y,-1.,1.)))-12.)/26.5,0.,2.),e0=min(floor(ef),1.),fe=ef-e0; bool ust=fa+fe>1.;
  vec2 k1=ust?vec2(a0+1.,e0+1.):vec2(a0,e0),k2=vec2(a0+1.,e0),k3=vec2(a0,e0+1.); vec3 w=ust?vec3(fa+fe-1.,1.-fe,1.-fa):vec3(1.-fa-fe,fa,fe); w*=w*w; vW=w/(w.x+w.y+w.z); // en yakın görünüm ağır basar: hayalet çift görüntü olmaz
  float kt=float(tr)*24.; vU1=vec3(gor(Po,Vo,k1.x,k1.y,b0),kt+k1.y*8.+mod(k1.x,8.)); vU2=vec3(gor(Po,Vo,k2.x,k2.y,b0),kt+k2.y*8.+mod(k2.x,8.)); vU3=vec3(gor(Po,Vo,k3.x,k3.y,b0),kt+k3.y*8.+mod(k3.x,8.));
  vec3 bag=m-cameraPosition+P*ol; vD=bag+cameraPosition; vCs=vec2(cs,sn); gl_Position=izdus(bag);
#ifdef GOLGE
  vPus=vec3(0.); vF=vec4(1.); vG=1.;
#else
  vec4 q=izdus(bag+V*bo.x*ol*.45); gl_Position.z=q.z/q.w*gl_Position.w; // yamaca gömülmesin
  vPus=pus(vec3(0.),m); float t=tonu(iB.z); vF=vec4(t,clamp(pus(vec3(1.),m).x-vPus.x,0.,1.),sol,smoothstep(700.,2200.,uz)); vG=golge(vD+uGunes*bo.x*ol*1.1,uGunes)*bulutGolge(m)*mix(1.,mix(.6,.78,smoothstep(.2,.7,uGunes.y)),uGolgeVar.x); // yakın ağ gölge haritasında kendi kendini de gölgeler: uzak görünüm aynı parlaklıkta kalsın
#endif
  if(sol<=0.||ol<=0.) gl_Position=vec4(2.,2.,2.,1.);
}`;
export const UZAK_PARCA = /* glsl */ `${ISIK_GLSL}${YAPRAK_ISIK}
uniform sampler2DArray uUzak,uUzakN; in vec3 vU1,vU2,vU3,vPus,vD; flat in vec3 vW; flat in vec4 vF; flat in vec2 vCs; in float vG; out vec4 renk;
void main(){
  vec4 a=texture(uUzak,vU1),b=texture(uUzak,vU2),c=texture(uUzak,vU3); vec3 w=vW*vec3(a.a,b.a,c.a); float A=w.x+w.y+w.z;
  float al=mix(keskin(A,.37),clamp(A*1.2,0.,1.),vF.w)*clamp(vF.z*1.25-.25*gurultu(gl_FragCoord.xy),0.,1.); if(al<.1||erit(al)) discard;
  w/=max(A,1e-3); vec3 alb=a.rgb*w.x+b.rgb*w.y+c.rgb*w.z; vec4 m=texture(uUzakN,vW.x>=max(vW.y,vW.z)?vU1:vW.y>=vW.z?vU2:vU3);
  vec3 n=m.xyz*2.-1.; n=normalize(vec3(vCs.x*n.x+vCs.y*n.z,n.y,-vCs.y*n.x+vCs.x*n.z)); alb*=vF.x*vec3(1.+(vF.x-1.)*.5,1.,1.);
  renk=cikis(yaprakIsik(alb,n,normalize(uKam-vD),m.w,vG,.62)*vF.y+vPus); renk.a=al;
}`;
const GOLGE_PARCA_AG = /* glsl */ `precision highp float; precision highp sampler2DArray; uniform sampler2DArray uYaprak; in vec3 vUv; out vec4 renk; void main(){ if((vUv.z<9.5||vUv.z>13.5)&&texture(uYaprak,vUv).a<.5) discard; renk=vec4(1.); }`;
const GOLGE_PARCA_UZAK = /* glsl */ `precision highp float; precision highp sampler2DArray; uniform sampler2DArray uUzak; in vec3 vU1,vU2,vU3; flat in vec3 vW; out vec4 renk; void main(){ if(texture(uUzak,vU1).a*vW.x+texture(uUzak,vU2).a*vW.y+texture(uUzak,vU3).a*vW.z<.5) discard; renk=vec4(1.); }`;

// ---------------------------------------------------------------- dokular
/** Katman dizisi dokusu: küçük boylarda (mip) alfa kapsaması katman katman korunur, komşu döşeme sızmaz */
export function katmanDokusu(veri: Uint8Array, boy: number, katman: number, renkli: boolean, kapsama: boolean) {
  const mip: { data: Uint8Array; width: number; height: number }[] = [{ data: veri, width: boy, height: boy }]; let on = veri, n = boy; const hedef = new Float32Array(katman), his = new Uint32Array(256);
  if (kapsama) for (let k = 0, i = 3; k < katman; k++) { let s = 0; for (let j = 0; j < n * n; j++, i += 4) if (veri[i] > 127) s++; hedef[k] = s / (n * n); }
  while (n > 1) {
    const y = n >> 1, d = new Uint8Array(y * y * 4 * katman);
    for (let k = 0, o = 0; k < katman; k++) {
      const b = k * n * n * 4, s = n * 4, bas = o; if (kapsama) his.fill(0);
      for (let v = 0; v < y; v++) for (let u = 0, i = b + v * 2 * s; u < y; u++, i += 8, o += 4) {
        d[o] = (on[i] + on[i + 4] + on[i + s] + on[i + s + 4] + 2) >> 2; d[o + 1] = (on[i + 1] + on[i + 5] + on[i + s + 1] + on[i + s + 5] + 2) >> 2; d[o + 2] = (on[i + 2] + on[i + 6] + on[i + s + 2] + on[i + s + 6] + 2) >> 2;
        const a = (on[i + 3] + on[i + 7] + on[i + s + 3] + on[i + s + 7] + 2) >> 2; d[o + 3] = a; if (kapsama) his[a]++;
      }
      if (kapsama && y >= 4 && hedef[k] > 0 && hedef[k] < 0.999) { let e = 255, top = 0; const ist = hedef[k] * y * y; while (e > 24 && (top += his[e]) < ist) e--; const g = Math.min(2.2, Math.max(0.75, 127.5 / Math.max(e, 1))); if (Math.abs(g - 1) > 0.01) for (let j = bas + 3; j < o; j += 4) d[j] = Math.min(255, d[j] * g); }
    }
    mip.push({ data: d, width: y, height: y }); on = d; n = y;
  }
  const t = new THREE.CompressedArrayTexture(mip as unknown as THREE.CompressedTextureMipmap[], boy, boy, katman, THREE.RGBAFormat as unknown as THREE.CompressedPixelFormat, THREE.UnsignedByteType);
  t.colorSpace = renkli ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = false; t.needsUpdate = true; return t;
}
const bekle = () => new Promise<void>((c) => setTimeout(c, 0));
async function pikseller(b: ArrayBuffer) {
  const r = await createImageBitmap(new Blob([b], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), w = r.width, h = r.height;
  const t: OffscreenCanvas | HTMLCanvasElement = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
  const c = t.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D; c.drawImage(r, 0, 0); r.close(); return { d: c.getImageData(0, 0, w, h).data, w, h };
}
type Duzen = { boy: number; katman: number; sutun: number };
/** Döşemeli resmi katmanlara dizer; `gri` verilirse alfa ondan gelir, yoksa resim dört gri çeyrektir (x, y, z, w) */
function katmanla(a: { d: Uint8ClampedArray; w: number; h: number }, gri: { d: Uint8ClampedArray } | null, { boy, katman, sutun }: Duzen) {
  const o = new Uint32Array(boy * boy * katman), satir = Math.ceil(katman / sutun), W = sutun * boy, H = satir * boy, g = gri ? new Uint32Array(gri.d.buffer) : null, s = new Uint32Array(a.d.buffer);
  for (let k = 0, i = 0; k < katman; k++) { const x0 = (k % sutun) * boy, y0 = Math.floor(k / sutun) * boy; for (let y = 0; y < boy; y++) { let p = (y0 + y) * a.w + x0; if (g) for (let x = 0; x < boy; x++, p++) o[i++] = (s[p] & 0xffffff) | (g[p] << 24); else for (let x = 0; x < boy; x++, p++) o[i++] = (s[p] & 255) | ((s[p + W] & 255) << 8) | ((s[p + H * a.w] & 255) << 16) | (s[p + H * a.w + W] << 24); } }
  return new Uint8Array(o.buffer);
}

// ---------------------------------------------------------------- ağlar
type Parca = { v: number; nv: number; i: number; ni: number };
export type AgacBaslik = { bicim: { olcu: number; yar: number; boy: number; yakin: Parca; orta: Parca; kart: number; nk: number; no: number }[] };
export const KOSE_BAYT = 18, KART_BAYT = 26;
/** Gölge haritası henüz yokken yer tutucu derinlik dokuları da yüklenmiş olmalı (yoksa WebGL örnekleyici türü uyuşmaz) */
export function golgeYerTutucu() { for (const g of [ISIK.uGolgeA, ISIK.uGolgeB]) { const t = g.value as THREE.DepthTexture; if (t.isDepthTexture && !t.version && t.image.width === 1) t.needsUpdate = true; } }
/** agac.bin: [uzunluk u32][JSON başlık][gövde]; köşe: i16×5 (konum, uv·1024) + 8 bayt; kart: i16×9 (merkez, sağ, yukarı) + 8 bayt */
export function agacOku(b: ArrayBuffer) {
  const n = new Uint32Array(b, 0, 1)[0], bas = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))) as AgacBaslik, t0 = (4 + n + 3) & ~3, V = new DataView(b, t0);
  const kur = (z: AgacBaslik['bicim'][0], p: Parca, nk: number) => {
    const N = p.nv + nk * 4, ks = new Float32Array(N * 3), ko = new Float32Array(N * 3), kn = new Int8Array(N * 4), is = new Int8Array(N * 4), uv = new Float32Array(N * 3), ek = new Uint8Array(N * 4), ix = new Uint16Array(p.ni + nk * 6), m = z.olcu / 32767;
    for (let k = 0; k < p.nv; k++) {
      const o = p.v + k * KOSE_BAYT; for (let j = 0; j < 3; j++) { ks[k * 3 + j] = V.getInt16(o + j * 2, true) * m; is[k * 4 + j] = V.getInt8(o + 10 + j); }
      uv[k * 3] = V.getInt16(o + 6, true) / 1024; uv[k * 3 + 1] = V.getInt16(o + 8, true) / 1024; uv[k * 3 + 2] = V.getUint8(o + 14); is[k * 4 + 3] = V.getUint8(o + 13) >> 1; ek[k * 4] = 64; ek[k * 4 + 1] = V.getUint8(o + 15); ek[k * 4 + 2] = V.getUint8(o + 16);
    }
    for (let k = 0; k < p.ni; k++) ix[k] = V.getUint16(p.i + k * 2, true);
    for (let k = 0, q = p.nv, w = p.ni; k < nk; k++) {
      const o = z.kart + k * KART_BAYT, g = (j: number) => V.getInt16(o + j * 2, true) * m, e = (j: number) => V.getUint8(o + 18 + j), s = [g(3), g(4), g(5)], y = [g(6), g(7), g(8)];
      const nx = s[1] * y[2] - s[2] * y[1], ny = s[2] * y[0] - s[0] * y[2], nz = s[0] * y[1] - s[1] * y[0], l = 127 / Math.hypot(nx, ny, nz); ix.set([q, q + 1, q + 2, q, q + 2, q + 3], w); w += 6;
      for (let c = 0; c < 4; c++, q++) {
        const a = c === 1 || c === 2 ? 1 : -1, u = c > 1 ? 1 : -1; for (let j = 0; j < 3; j++) { ks[q * 3 + j] = g(j); ko[q * 3 + j] = s[j] * a + y[j] * u; is[q * 4 + j] = V.getInt8(o + 18 + j); }
        kn[q * 4] = nx * l; kn[q * 4 + 1] = ny * l; kn[q * 4 + 2] = nz * l; kn[q * 4 + 3] = e(4) === 5 || e(4) === 7 ? 40 : 127; // sütun biçimli türlerde kart kart boğum görünmesin
        is[q * 4 + 3] = e(3) >> 1; uv[q * 3] = a * 0.5 + 0.5; uv[q * 3 + 1] = u * 0.5 + 0.5; uv[q * 3 + 2] = e(4); ek[q * 4] = e(5); ek[q * 4 + 1] = e(6); ek[q * 4 + 2] = e(7);
      }
    }
    return { konum: ks, kose: ko, kartN: kn, isikN: is, uvk: uv, ek, dizin: ix };
  };
  return bas.bicim.map((z) => ({ yar: z.yar, boy: z.boy, yakin: kur(z, z.yakin, z.nk), orta: kur(z, z.orta, z.no) }));
}
type Ag = ReturnType<typeof agacOku>[0]['yakin'];
/** ek.z (ton) 128 = 1 olacak biçimde saklanır; gölgelendirici doğrudan çarpan görsün diye burada açılır */
export function agGeometri(a: Ag) {
  const g = new THREE.InstancedBufferGeometry(), t = new Float32Array(a.ek.length); for (let i = 0; i < t.length; i++) t[i] = (i & 3) === 2 ? a.ek[i] / 128 : a.ek[i] / 255;
  g.setAttribute('position', new THREE.BufferAttribute(a.konum, 3)); g.setAttribute('kose', new THREE.BufferAttribute(a.kose, 3)); g.setAttribute('kartN', new THREE.BufferAttribute(a.kartN, 4, true)); g.setAttribute('isikN', new THREE.BufferAttribute(a.isikN, 4, true));
  g.setAttribute('uvk', new THREE.BufferAttribute(a.uvk, 3)); g.setAttribute('ek', new THREE.BufferAttribute(t, 4)); g.setIndex(new THREE.BufferAttribute(a.dizin, 1)); return g;
}
const kareGeometri = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };

/** Bir türün o kareki örnekleri: büyüdükçe genişleyen tek tampon */
class Liste {
  n = 0; d: Float32Array; ag: THREE.Mesh; private t!: THREE.InstancedInterleavedBuffer;
  constructor(readonly g: THREE.InstancedBufferGeometry, m: THREE.Material, kap: number) { this.d = new Float32Array(kap * ADIM); this.bagla(); this.ag = new THREE.Mesh(g, m); this.ag.frustumCulled = false; this.ag.visible = false; this.ag.matrixAutoUpdate = false; }
  private bagla() { this.t = new THREE.InstancedInterleavedBuffer(this.d, ADIM).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedInterleavedBuffer; this.g.setAttribute('iA', new THREE.InterleavedBufferAttribute(this.t, 4, 0)); this.g.setAttribute('iB', new THREE.InterleavedBufferAttribute(this.t, 4, 4)); }
  yer(ek: number) { const ist = (this.n + ek) * ADIM; if (ist <= this.d.length) return; this.g.dispose(); const y = new Float32Array(Math.max(ist, this.d.length * 2)); y.set(this.d.subarray(0, this.n * ADIM)); this.d = y; this.bagla(); }
  koy(d: Float32Array, j: number) { if ((this.n + 1) * ADIM > this.d.length) this.yer(1); const a = this.d, w = this.n++ * ADIM; for (let c = 0; c < ADIM; c++) a[w + c] = d[j + c]; }
  gonder() { this.g.instanceCount = this.n; this.ag.visible = this.n > 0; if (this.n) { this.t.clearUpdateRanges(); this.t.addUpdateRange(0, this.n * ADIM); this.t.needsUpdate = true; } }
}
type Hucre = { d: Float32Array; n: number; x: number; y: number; z: number; r: number; u: number };
export type AgacKalite = { yakin: number; orta: number; uzak: number };

export class Agaclar {
  readonly grup = new THREE.Group();
  /** Derinlik malzemeleri: ağ ve uzak görünüm için (gölge haritası) */
  readonly golgeMalzeme: { ag: THREE.ShaderMaterial; uzak: THREE.ShaderMaterial };
  /** Gölge veren ağaçların uzaklığı (m): ağ kullanılan / uzak görünüm kullanılan */
  golgeMenzil = { ag: 110, uzak: 900 };
  /** Son güncellemenin sayıları ve süresi (ms) */
  readonly sayac = { yakin: 0, orta: 0, uzak: 0, ucgen: 0, ms: 0, yenileme: 0, agac: 0 };
  private yakin: Liste[] = []; private orta: Liste[] = []; private uzak: Liste; private gAg: Liste[] = []; private gUzak: Liste;
  private renkli = new THREE.Group(); private golgeli = new THREE.Group(); private karolar = new Map<string, Hucre[]>(); private hepsi: Hucre[] = []; private sirali: Hucre[] = [];
  private u: Record<string, THREE.IUniform>; private boylar: number[]; private yarlar: number[];
  private eski = { x: NaN, y: 0, z: 0, gx: NaN, gy: 0, gz: 0, ux: NaN, uz: 0, k: '' }; private bak = new THREE.Vector3(); private yon = new THREE.Vector3(9, 0, 0); private kirli = true; private golgeIster = false; private golgeKirli = true;
  private fr = new THREE.Frustum(); private pm = new THREE.Matrix4();

  constructor(varlik: Record<string, ArrayBuffer>, doku?: { yaprak: THREE.Texture; yaprakN: THREE.Texture; uzak: THREE.Texture; uzakN: THREE.Texture }) {
    golgeYerTutucu();
    const b = agacOku(bul(varlik, 'agac.bin')); this.boylar = b.map((a) => a.boy); this.yarlar = b.map((a) => a.yar);
    this.u = { ...ISIK, uMenzil: { value: new THREE.Vector4(90, 260, 6000, 0) }, uMerkez: { value: new THREE.Vector3() }, uTur: { value: b.map((a) => new THREE.Vector2(a.yar, a.boy)) }, uGolgeKip: { value: 0 }, uYaprak: { value: doku?.yaprak ?? null }, uYaprakN: { value: doku?.yaprakN ?? null }, uUzak: { value: doku?.uzak ?? null }, uUzakN: { value: doku?.uzakN ?? null } };
    // Alfa kapsamaya gider, tuvalin alfası bozulmaz (yoksa kenarda saçak olur)
    const mal = (k: string, p: string, def = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: k, fragmentShader: p, uniforms: this.u, defines: def, side: THREE.DoubleSide, alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
    const gu = { ...this.u, uGolgeKip: { value: 1 } }, gol = (k: string, p: string) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: k, fragmentShader: p, uniforms: gu, defines: { GOLGE: 1, ORTA: 1 }, side: THREE.DoubleSide });
    const my = mal(AG_KOSE, AG_PARCA), mo = mal(AG_KOSE, AG_PARCA, { ORTA: 1 }), mu = mal(UZAK_KOSE, UZAK_PARCA); this.golgeMalzeme = { ag: gol(AG_KOSE, GOLGE_PARCA_AG), uzak: gol(UZAK_KOSE, GOLGE_PARCA_UZAK) };
    for (const a of b) { this.yakin.push(new Liste(agGeometri(a.yakin), my, 64)); this.orta.push(new Liste(agGeometri(a.orta), mo, 128)); this.gAg.push(new Liste(agGeometri(a.orta), this.golgeMalzeme.ag, 64)); }
    this.uzak = new Liste(kareGeometri(), mu, 4096); this.gUzak = new Liste(kareGeometri(), this.golgeMalzeme.uzak, 1024);
    for (const l of [...this.yakin, ...this.orta]) l.ag.customDepthMaterial = this.golgeMalzeme.ag; this.uzak.ag.customDepthMaterial = this.golgeMalzeme.uzak;
    this.renkli.add(...this.yakin.map((l) => l.ag), ...this.orta.map((l) => l.ag), this.uzak.ag); this.golgeli.add(...this.gAg.map((l) => l.ag), this.gUzak.ag); this.golgeli.visible = false; this.grup.add(this.renkli, this.golgeli); this.grup.matrixAutoUpdate = false;
  }
  /** Dokuları açar (ana iş parçacığını uzun süre tutmamak için aralarda soluklanır) */
  static async yukle(varlik: Record<string, ArrayBuffer>): Promise<Agaclar> {
    const al = async (ad: string, gri: string | null, d: Duzen, renkli: boolean) => { const a = await pikseller(bul(varlik, ad)), g = gri ? await pikseller(bul(varlik, gri)) : null; await bekle(); const v = katmanla(a, g, d); await bekle(); const t = katmanDokusu(v, d.boy, d.katman, renkli, !!gri); await bekle(); return t; };
    const yaprak = await al('agac-yaprak.webp', 'agac-yaprak-a.webp', DUZEN.yaprak, true), yaprakN = await al('agac-yaprak-n.webp', null, DUZEN.yaprakN, false), uzak = await al('agac-uzak.webp', 'agac-uzak-a.webp', DUZEN.uzak, true), uzakN = await al('agac-uzak-n.webp', null, DUZEN.uzakN, false);
    yaprak.anisotropy = 4; uzak.wrapS = uzak.wrapT = uzakN.wrapS = uzakN.wrapT = THREE.ClampToEdgeWrapping; return new Agaclar(varlik, { yaprak, yaprakN, uzak, uzakN });
  }
  /** Bir karonun ağaçları: [x, y, z, tür + çeşit/2, ölçek, dönüş]·n; x/z karo köşesine göre */
  karoEkle(anahtar: string, x0: number, z0: number, veri: Float32Array) {
    if (this.karolar.has(anahtar)) this.karoCikar(anahtar);
    const n = Math.floor(veri.length / 6), kova = new Map<number, number[]>();
    for (let i = 0; i < n; i++) { const a = Math.floor((x0 + veri[i * 6]) / HUCRE), b = Math.floor((z0 + veri[i * 6 + 2]) / HUCRE), k = a * 65536 + b, l = kova.get(k); if (l) l.push(i); else kova.set(k, [i]); }
    const cikti: Hucre[] = [];
    for (const l of kova.values()) {
      const kar = l.map((i) => { let h = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(Math.round(veri[i * 6] * 8), 0xc2b2ae35); h = Math.imul(h ^ (h >>> 13), 0x5bd1e995); return { i, s: ((h ^ (h >>> 15)) >>> 0) / 4294967296 }; }).sort((a, b) => a.s - b.s);
      const d = new Float32Array(kar.length * ADIM); let ax = 1e9, ay = 1e9, az = 1e9, bx = -1e9, by = -1e9, bz = -1e9;
      kar.forEach(({ i, s }, j) => {
        const x = x0 + veri[i * 6], y = veri[i * 6 + 1], z = z0 + veri[i * 6 + 2], t = veri[i * 6 + 3], ol = veri[i * 6 + 4], b = Math.min(19, Math.max(0, Math.round(t * 2))), h = this.boylar[b] * ol, r = this.yarlar[b] * ol;
        d.set([x, y, z, ol, b / 2, veri[i * 6 + 5] % IKIPI, s, Math.min(1.25, Math.max(0.3, (h + r) / 17))], j * ADIM); ax = Math.min(ax, x - r); bx = Math.max(bx, x + r); az = Math.min(az, z - r); bz = Math.max(bz, z + r); ay = Math.min(ay, y); by = Math.max(by, y + h);
      });
      cikti.push({ d, n: kar.length, x: (ax + bx) / 2, y: (ay + by) / 2, z: (az + bz) / 2, r: Math.hypot(bx - ax, by - ay, bz - az) / 2, u: 0 });
    }
    this.karolar.set(anahtar, cikti); this.topla();
  }
  karoCikar(anahtar: string) { if (this.karolar.delete(anahtar)) this.topla(); }
  private topla() { this.hepsi = [...this.karolar.values()].flat(); this.sayac.agac = this.hepsi.reduce((a, h) => a + h.n, 0); this.kirli = this.golgeKirli = true; }

  /** Her karede çağrılır; listeleri ancak kamera yeterince oynayınca yeniler */
  guncelle(kamera: THREE.PerspectiveCamera, kalite: AgacKalite) {
    const t0 = performance.now(); kamera.updateMatrixWorld(); const p = kamera.getWorldPosition(this.bak), e = kamera.matrixWorld.elements, k = `${kalite.yakin}|${kalite.orta}|${kalite.uzak}|${kamera.projectionMatrix.elements[0].toFixed(3)}|${kamera.projectionMatrix.elements[5].toFixed(3)}`, o = this.eski;
    (this.u.uMerkez.value as THREE.Vector3).copy(p); (this.u.uMenzil.value as THREE.Vector4).set(kalite.yakin, kalite.orta, kalite.uzak, 0);
    const don = -(e[8] * this.yon.x + e[9] * this.yon.y + e[10] * this.yon.z) < 0.9976 || k !== o.k || this.kirli, oy = (p.x - o.x) ** 2 + (p.y - o.y) ** 2 + (p.z - o.z) ** 2, uy = (p.x - o.ux) ** 2 + (p.z - o.uz) ** 2 + (p.y - o.gy) ** 2;
    if (don || !(oy < 16) || !(uy < 225)) {
      this.pm.multiplyMatrices(kamera.projectionMatrix, this.pm.copy(kamera.matrixWorld).invert()); this.fr.setFromProjectionMatrix(this.pm); const uzakDa = don || !(uy < 225);
      this.kumele(p, kalite, uzakDa); o.x = p.x; o.y = p.y; o.z = p.z; if (uzakDa) { o.ux = p.x; o.uz = p.z; o.gy = p.y; } if (don) this.yon.set(-e[8], -e[9], -e[10]); o.k = k; this.kirli = false; this.sayac.yenileme++;
    }
    if (this.golgeIster && (this.golgeKirli || !((p.x - o.gx) ** 2 + (p.z - o.gz) ** 2 < 100))) { this.golgeKumele(p); o.gx = p.x; o.gz = p.z; this.golgeKirli = false; }
    this.sayac.ms = performance.now() - t0;
  }
  private kumele(p: THREE.Vector3, q: AgacKalite, uzakDa: boolean) {
    for (const l of this.yakin) l.n = 0; for (const l of this.orta) l.n = 0; const U = this.uzak; if (uzakDa) U.n = 0;
    const pl = this.fr.planes, g = this.sirali; g.length = 0; const agMenzil = q.orta * 1.25 + 6;
    for (const h of this.hepsi) {
      const dx = h.x - p.x, dy = h.y - p.y, dz = h.z - p.z, m = Math.sqrt(dx * dx + dy * dy + dz * dz); h.u = m; if (m - h.r > q.uzak || (!uzakDa && m - h.r > agMenzil)) continue;
      const pay = h.r + 16 + m * 0.085; let ic = true; for (let i = 0; i < 6 && ic; i++) { if (i === 4) continue; const a = pl[i]; ic = a.normal.x * h.x + a.normal.y * h.y + a.normal.z * h.z + a.constant > -pay; } if (ic) g.push(h);
    }
    g.sort((a, b) => a.u - a.r - b.u + b.r);
    for (const h of g) {
      const en = h.u - h.r, d = h.d;
      if (en > agMenzil) { // bütünü uzakta: sıraya göre baştan gerektiği kadarını toptan kopyala
        const kal = 1 - Math.min(1, Math.max(0, ((en - 15) / q.uzak - 0.35) / 0.65)), n = Math.min(h.n, Math.ceil(h.n * kal) + 1); U.yer(n); U.d.set(n === h.n ? d : d.subarray(0, n * ADIM), U.n * ADIM); U.n += n; continue;
      }
      const alt = q.orta * 0.86 - 18, ust = q.orta + 6; if (uzakDa) U.yer(h.n);
      for (let i = 0, j = 0; i < h.n; i++, j += ADIM) {
        const dx = d[j] - p.x, dy = d[j + 1] - p.y, dz = d[j + 2] - p.z, m = Math.sqrt(dx * dx + dy * dy + dz * dz) / d[j + 7];
        if (m < ust) { const b = d[j + 4] * 2; if (m < q.yakin) this.yakin[b].koy(d, j); if (m >= (b === 16 || b === 17 ? q.yakin - 14 : q.yakin)) this.orta[b].koy(d, j); }
        if (uzakDa && m > alt) { const a = U.d, w = U.n++ * ADIM; for (let c = 0; c < ADIM; c++) a[w + c] = d[j + c]; }
      }
    }
    const s = this.sayac; s.yakin = s.orta = 0; s.ucgen = 0; for (const [ls, ad] of [[this.yakin, 'yakin'], [this.orta, 'orta']] as const) for (const l of ls) { l.gonder(); s[ad] += l.n; s.ucgen += (l.n * l.g.index!.count) / 3; }
    if (uzakDa) U.gonder(); s.uzak = U.n; s.ucgen += U.n * 2;
  }
  private golgeKumele(p: THREE.Vector3) {
    const { ag, uzak } = this.golgeMenzil, U = this.gUzak; U.n = 0; for (const l of this.gAg) l.n = 0;
    for (const h of this.hepsi) {
      const dx = h.x - p.x, dz = h.z - p.z, m = Math.sqrt(dx * dx + dz * dz); if (m - h.r > uzak) continue; const d = h.d; U.yer(h.n);
      if (m - h.r > ag * 1.25) { U.d.set(d, U.n * ADIM); U.n += h.n; continue; }
      for (let i = 0, j = 0; i < h.n; i++, j += ADIM) { const y = Math.hypot(d[j] - p.x, d[j + 1] - p.y, d[j + 2] - p.z) / d[j + 7]; let l = U; if (y < ag) { l = this.gAg[d[j + 4] * 2]; l.yer(1); } l.d.set(d.subarray(j, j + ADIM), l.n++ * ADIM); }
    }
    for (const l of [...this.gAg, U]) l.gonder();
  }
  /** Gölge haritası çizilmeden önce true, çizildikten sonra false: grup ucuz derinlik çizimine geçer */
  golgeyeHazirla(acik: boolean) { if (acik && !this.golgeIster) { this.golgeIster = true; this.golgeKumele(this.u.uMerkez.value as THREE.Vector3); } this.renkli.visible = !acik; this.golgeli.visible = acik; }
  birak() { for (const l of [...this.yakin, ...this.orta, ...this.gAg, this.uzak, this.gUzak]) { l.g.dispose(); (l.ag.material as THREE.Material).dispose(); } for (const k of ['uYaprak', 'uYaprakN', 'uUzak', 'uUzakN']) (this.u[k].value as THREE.Texture | null)?.dispose(); }
}
function bul(v: Record<string, ArrayBuffer>, ad: string) { const y = v[ad] ?? v[ad.replace(/\.\w+$/, '')] ?? v[Object.keys(v).find((k) => k.endsWith('/' + ad)) ?? '']; if (!y) throw new Error(`Ağaç varlığı eksik: ${ad}`); return y; }
