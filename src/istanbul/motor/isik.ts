/**
 * İstanbul'un ortak ışığı: bütün gölgelendiriciler aynı güneşi, göğü, gölgeyi ve pusu buradan alır.
 * Kullanım: malzemenin uniforms'una ...ISIK, parça gölgelendiricisinin başına ISIK_GLSL eklenir; köşe tarafı
 * `out vec3 vD;` (dünya konumu, metre) yazar. Renkler doğrusal (linear) işlenir, `cikis()` ekrana çevirir.
 */
import * as THREE from 'three';
import { ACIK_HAVA, type Hava } from '../../ortak/istanbul/hava';
export type Zaman = 'gunduz' | 'gunbatimi' | 'gece';
const v3 = () => ({ value: new THREE.Vector3() });
const tekPiksel = (r: number, g: number, b: number) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.needsUpdate = true; return t; };
const bosGolge = () => { const t = new THREE.DepthTexture(1, 1); t.compareFunction = THREE.LessEqualCompare; t.needsUpdate = true; return t; };
export const ISIK = {
  uGunes: v3(), uGunesRenk: v3(), uGokUst: v3(), uGokUfuk: v3(), uYer: v3(), uPusRenk: v3(), uGunesPus: v3(),
  uPus: { value: new THREE.Vector2(1 / 60000, 0.5) }, // yoğunluk (1/m), en çok
  uKam: v3(), uPoz: { value: 1 }, uGece: { value: 0 }, uSaat: { value: 0 }, uSenlik: { value: 0 }, // uSenlik: kutlamada şehir ışıklarının artışı (0–1, yavaş)
  uHava: { value: new THREE.Vector4(ACIK_HAVA.bulut, 0, 0, 0) }, // bulut, ıslaklık, kar örtüsü, kapalılık
  uRuzgar: { value: new THREE.Vector4(0, 1, ACIK_HAVA.ruzgar, 0) }, // estiği yön (x, z), güç, yağış
  uOrnek: { value: new THREE.Vector4(0, 0, 0.0005, 0) }, // eritme açık mı (MSAA yoksa 1), kare sırası, bir pikselin 1 m uzaktaki boyu (m)
  uKesinti: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 1, 0)) }, // elektriği kesik yerler: x, z, yarıçap, güç
  uBulut: { value: tekPiksel(0, 0, 0) as THREE.Texture }, uBulutGuc: { value: 0.3 },
  uGolgeA: { value: bosGolge() as THREE.Texture }, uGolgeB: { value: bosGolge() as THREE.Texture },
  uGolgeMA: { value: new THREE.Matrix4() }, uGolgeMB: { value: new THREE.Matrix4() }, uGolgeVar: { value: new THREE.Vector4(0, 0, 1 / 2048, 1 / 2048) }, // A var, B var, piksel boyları
};
export type IsikDegerleri = typeof ISIK;
const PUS = { y: 1 / 60000, carpan: 1 };
/** Kamera yükseldikçe pus seyrelir: kuşbakışında harita solmasın */
export function pusYukseklik(y: number) { PUS.carpan = 1 / (1 + Math.max(0, y - 400) / 5200); ISIK.uPus.value.x = PUS.y * PUS.carpan; }
/** Doğrusal renk (sRGB onaltılıktan) × güç */
const d = (h: string, g = 1) => { const c = new THREE.Color(h); return new THREE.Vector3(c.r * g, c.g * g, c.b * g); };
export const ZAMANLAR: Record<Zaman, { azimut: number; yukselti: number; gunes: THREE.Vector3; ust: THREE.Vector3; ufuk: THREE.Vector3; yer: THREE.Vector3; pus: THREE.Vector3; gunesPus: THREE.Vector3; poz: number; gece: number; bulut: number; pusEn: number; pusUzak: number }> = {
  gunduz: { azimut: 212, yukselti: 47, gunes: d('#ffe9c6', 5.5), ust: d('#4a8fe0', 0.78), ufuk: d('#c2dcf3', 0.78), yer: d('#b3a486', 0.3), pus: d('#aacdee', 0.9), gunesPus: d('#fff1d6', 0.5), poz: 0.94, gece: 0, bulut: 0.3, pusEn: 0.46, pusUzak: 84000 },
  gunbatimi: { azimut: 258, yukselti: 13, gunes: d('#ffa95c', 7.6), ust: d('#5b83c4', 0.66), ufuk: d('#ffc382', 0.7), yer: d('#6b5648', 0.26), pus: d('#e8ad72', 0.52), gunesPus: d('#ff8a35', 1.05), poz: 1.04, gece: 0.34, bulut: 0.16, pusEn: 0.34, pusUzak: 118000 },
  gece: { azimut: 150, yukselti: 42, gunes: d('#a9c0f0', 0.5), ust: d('#0c1c42', 0.42), ufuk: d('#24386a', 0.56), yer: d('#3a3226', 0.3), pus: d('#16244a', 0.4), gunesPus: d('#5674b4', 0.1), poz: 1.42, gece: 1, bulut: 0.1, pusEn: 0.42, pusUzak: 56000 },
};
/** Havanın o anki (yumuşatılmış) hâli; zamanUygula her çağrıda bunu ışığa işler */
export const HAVA: Hava & { islak: number } = { ...ACIK_HAVA, islak: 0 };
const SON: { a: Zaman; b: Zaman; t: number } = { a: 'gunduz', b: 'gunduz', t: 0 }, gri = new THREE.Vector3(), ys = (x: number, a: number, b: number) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
/** Işığı son zamanla ve güncel havayla yeniden kurar */
export const havaUygula = () => zamanUygula(SON.a, SON.b, SON.t);
function havaIsle() {
  const h = HAVA, k = Math.max(ys(h.bulut, 0.55, 1), Math.min(1, h.sis * 0.9)), I = ISIK, gece = I.uGece.value, uf = I.uGokUfuk.value, L = uf.x * 0.3 + uf.y * 0.55 + uf.z * 0.15;
  I.uHava.value.set(h.bulut, h.islak, h.ortu, k); const a = THREE.MathUtils.degToRad(h.yon + 180); I.uRuzgar.value.set(Math.sin(a), -Math.cos(a), h.ruzgar, Math.max(h.yagmur, h.kar));
  I.uGunesRenk.value.multiplyScalar(1 - 0.8 * k); gri.set(L * 0.93, L * 1.0, L * 1.08).multiplyScalar(1 - 0.16 * h.yagmur); gri.x += 0.02 * gece * k * (1 + 1.6 * h.ortu); gri.y += 0.019 * gece * k * (1 + 1.6 * h.ortu); gri.z += 0.022 * gece * k * (1 + 1.6 * h.ortu); I.uGokUst.value.lerp(gri.clone().multiplyScalar(0.8), k * 0.86); I.uGokUfuk.value.lerp(gri.clone().multiplyScalar(1.04), k * 0.84);
  I.uYer.value.multiplyScalar(1 + 0.5 * k).lerp(gri, 0.55 * h.ortu); I.uGunesPus.value.multiplyScalar(1 - 0.9 * k); I.uPusRenk.value.lerp(gri.clone().multiplyScalar(0.98), k * 0.9); I.uPoz.value *= 1 + 0.2 * k * (1 - gece);
  I.uBulutGuc.value *= h.bulut < 0.35 ? h.bulut / 0.35 : 1 - k; PUS.y *= 1 + h.sis * 9 + h.yagmur * 1.6 + h.kar * 2.6; I.uPus.value.set(PUS.y * PUS.carpan, Math.max(I.uPus.value.y, 0.46 + 0.2 * Math.max(h.sis, h.kar * 0.6, h.yagmur * 0.4)));
}
/** Azimut: kuzeyden saat yönünde derece */
export function zamanUygula(a: Zaman, b: Zaman = a, t = 0) {
  SON.a = a; SON.b = b; SON.t = t; const p = ZAMANLAR[a], q = ZAMANLAR[b], k = (x: number, y: number) => x + (y - x) * t, az = THREE.MathUtils.degToRad(k(p.azimut, q.azimut)), yk = THREE.MathUtils.degToRad(k(p.yukselti, q.yukselti));
  ISIK.uGunes.value.set(Math.sin(az) * Math.cos(yk), Math.sin(yk), -Math.cos(az) * Math.cos(yk));
  ISIK.uGunesRenk.value.lerpVectors(p.gunes, q.gunes, t); ISIK.uGokUst.value.lerpVectors(p.ust, q.ust, t); ISIK.uGokUfuk.value.lerpVectors(p.ufuk, q.ufuk, t); ISIK.uYer.value.lerpVectors(p.yer, q.yer, t);
  ISIK.uPusRenk.value.lerpVectors(p.pus, q.pus, t); ISIK.uGunesPus.value.lerpVectors(p.gunesPus, q.gunesPus, t); ISIK.uPoz.value = k(p.poz, q.poz); ISIK.uGece.value = k(p.gece, q.gece); ISIK.uBulutGuc.value = k(p.bulut, q.bulut); PUS.y = 1 / k(p.pusUzak, q.pusUzak); ISIK.uPus.value.set(PUS.y * PUS.carpan, k(p.pusEn, q.pusEn)); havaIsle();
}
export const ISIK_GLSL = /* glsl */ `
precision highp float; precision highp sampler2DShadow; precision highp sampler2DArray;
uniform vec3 uGunes,uGunesRenk,uGokUst,uGokUfuk,uYer,uPusRenk,uGunesPus,uKam; uniform vec2 uPus; uniform float uPoz,uGece,uSaat,uBulutGuc,uSenlik; uniform vec4 uHava,uRuzgar,uOrnek,uKesinti[4];
uniform sampler2D uBulut; uniform sampler2DShadow uGolgeA,uGolgeB; uniform mat4 uGolgeMA,uGolgeMB; uniform vec4 uGolgeVar;
float kare(float x){return x*x;}
/** Yapay ışık gücü: gece 1; merkezde yoğun, kıyı ilçelerde seyrek; kutlamada artar */
float kesinti(vec2 p){ float k=0.; for(int i=0;i<4;i++){ vec4 q=uKesinti[i]; if(q.w>0.) k=max(k,q.w*smoothstep(q.z,q.z*.72,distance(p,q.xy))); } return 1.-k; }
float isikGuc(vec2 p){ return kesinti(p)*uGece*(1.+uSenlik*.9)*mix(.72,1.25,exp(-dot(p,p)*7.5e-9)); }
/** Sokak lambası: sıcak sarı; parlayınca limona kaymasın diye yeşili kısık */
const vec3 LAMBA=vec3(1.,.56,.215);
float karma(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 dogrusal(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}
float pcf(sampler2DShadow t,vec3 u,float px){
  float s=0.; vec2 f=fract(u.xy/px-.5); vec2 o=(floor(u.xy/px-.5)+.5)*px; // 3x3 yumuşak süzgeç
  s+=texture(t,vec3(u.xy+vec2(-.75,-.75)*px,u.z)); s+=texture(t,vec3(u.xy+vec2(.75,-.75)*px,u.z)); s+=texture(t,vec3(u.xy+vec2(-.75,.75)*px,u.z)); s+=texture(t,vec3(u.xy+vec2(.75,.75)*px,u.z)); return s*.25;
}
/** Güneş görünürlüğü 0–1; n yüzey normali */
float golge(vec3 p,vec3 n){
  float ndl=dot(n,uGunes); float r=1.;
  if(uGolgeVar.x>.5){ vec4 a=uGolgeMA*vec4(p+n*.35+uGunes*.1,1.); vec3 u=a.xyz; vec2 e=abs(u.xy-.5);
    if(max(e.x,e.y)<.49&&u.z<1.) r=pcf(uGolgeA,u,uGolgeVar.z);
    else if(uGolgeVar.y>.5){ vec4 b=uGolgeMB*vec4(p+n*2.2+uGunes*.5,1.); vec3 w=b.xyz; vec2 g=abs(w.xy-.5); float m=max(g.x,g.y); if(m<.495&&w.z<1.) r=mix(pcf(uGolgeB,w,uGolgeVar.w),1.,smoothstep(.42,.495,m)); } }
  return r;
}
/** Bulut gölgesi (yavaş kayan, yumuşak) */
float bulutGolge(vec3 p){ float b=texture(uBulut,p.xz*.000085+vec2(uSaat*.00042,uSaat*.00016)).r; return 1.-uBulutGuc*smoothstep(.52,.74,b); }
vec3 gokAydinlik(vec3 n){ float u=n.y*.5+.5,g=dot(n,uGunes)*.5+.5; vec3 uf=mix(uGokUfuk,uGokUst*1.05,.7*(1.-g)*smoothstep(.02,.3,uGece)); return mix(mix(uYer,uf,smoothstep(0.,.55,u)),mix(uf,uGokUst,.62),smoothstep(.5,1.,u)); }
/** Yansıma ve kubbe için gök rengi (bulutsuz) */
vec3 gokRengi(vec3 v){ float h=max(v.y,0.); vec3 c=mix(uGokUfuk,uGokUst,1.-exp(-h*3.4)); float s=max(dot(v,uGunes),0.); c+=uGunesPus*(pow(s,6.)*.18+pow(s,48.)*.35)*(1.-h*.5); c+=vec3(.085,.055,.034)*uGece*uGece*uGece*exp(-h*11.); return c; }
/** Karın tutunma payı: yolda ve suda azaltılır */
float KARPAY=1.;
vec3 karla(vec3 a,vec3 n){ a*=1.-.20*uHava.y*(1.-uHava.z); return mix(a,vec3(.70,.745,.80),uHava.z*KARPAY*smoothstep(.42,.86,n.y)*.92); }
/** Ana ışıklandırma: albedo doğrusal; puruz 0–1; f0 yansıma; ao ortam örtüsü; g güneş görünürlüğü */
vec3 isikla(vec3 a,vec3 n,vec3 v,float puruz,float f0,float ao,float g){
  a=karla(a,n);
  float nl=max(dot(n,uGunes),0.),nv=max(dot(n,v),.02); vec3 h=normalize(uGunes+v); float nh=max(dot(n,h),0.),vh=max(dot(v,h),0.);
  float al=max(puruz*puruz,.012),d2=al*al/(3.14159*kare(nh*nh*(al*al-1.)+1.)),k=(puruz+1.)*(puruz+1.)*.125,vis=.25/((nl*(1.-k)+k)*(nv*(1.-k)+k)),F=f0+(1.-f0)*pow(1.-vh,5.);
  vec3 dif=a*(uGunesRenk*nl*g*.318+gokAydinlik(n)*ao*(.55+.45*ao)); vec3 sp=uGunesRenk*min(d2*vis,40.)*F*nl*g;
  float Fa=f0+(max(1.-puruz,f0)-f0)*pow(1.-nv,5.); vec3 r=reflect(-v,n); vec3 or=mix(gokRengi(normalize(vec3(r.x,max(r.y,.02),r.z))),gokAydinlik(n),puruz*puruz)*smoothstep(-.35,.1,r.y); return dif+sp+or*Fa*ao*(1.-puruz*.72);
}
/** Hafif hava pusu: binaları asla örtmez (en çok uPus.y) */
vec3 pus(vec3 c,vec3 p){ vec3 d=p-uKam; float m=length(d); vec3 v=d/max(m,.001); float yk=exp(-max(p.y,0.)*.0011); float k=min(1.-exp(-m*uPus.x*yk*1.35),uPus.y); float s=pow(max(dot(v,uGunes),0.),5.); return mix(c,uPusRenk+uGunesPus*s*.6,k); }
/** Ton eğrisi: orta tonlar doğrusal, parlaklar yumuşak kapanır */
vec3 ton(vec3 x){ const float P=1.,a=1.,m=.22,l=.4,c=1.28,b=0.; float l0=((P-m)*l)/a,S0=m+l0,S1=m+a*l0,C2=(a*P)/(P-S1); vec3 w0=1.-smoothstep(0.,m,x),w2=step(m+l0,x),w1=1.-w0-w2; vec3 T=m*pow(x/m,vec3(c))+b,S=P-(P-S1)*exp(-(C2/P)*(x-S0)),L=m+a*(x-m); return T*w0+L*w1+S*w2; }
/** Yarı saydam kenar: MSAA varken kapsamaya gider; yokken her karede değişen gürültüyle elenir, zamansal örnekleme ortalar */
bool erit(float a){ return uOrnek.x>.5&&a<fract(52.9829189*fract(dot(gl_FragCoord.xy+5.588238*uOrnek.y,vec2(.06711056,.00583715)))); }
vec4 cikis(vec3 c){ c=ton(max(c*uPoz,0.)); c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c)); return vec4(c+(karma(gl_FragCoord.xy)-.5)/255.,1.); }
`;
