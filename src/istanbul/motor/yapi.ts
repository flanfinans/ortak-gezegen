/** Kurucu ağlarının (simge yapılar, rıhtım, taşıt, sokak eşyası) ortak malzemesi. Doku üç eksenden izdüşümle gelir; ayrı UV gerekmez. */
import * as THREE from 'three';
import { ISIK, ISIK_GLSL } from './isik';
import { MALZEMELER } from './kurucu';
const M = (a: (typeof MALZEMELER)[number]) => `vM==${MALZEMELER.indexOf(a)}`;
export const AYR_U = { uAyr: { value: null as THREE.DataArrayTexture | null } };
export const YAPI_PARCA = /* glsl */ `
uniform sampler2DArray uAyr; uniform float uIsikla; in vec3 vD,vN,vR; flat in int vM; in float vY; out vec4 o;
vec3 ayr(vec2 u,float k){ return texture(uAyr,vec3(u,k)).rgb*2.; }
void main(){
  vec3 n=normalize(vN),V=normalize(uKam-vD),a=dogrusal(vR); if(!gl_FrontFacing) n=-n; float puruz=.86,f0=.035,ao=mix(.62,1.,smoothstep(-.2,5.,vY)); vec3 isi=vec3(0.);
  vec2 u=abs(n.y)>.72?vD.xz:abs(n.x)>abs(n.z)?vD.zy:vD.xy; float pz=max(fwidth(u.x),fwidth(u.y)),yk=1.-smoothstep(.02,.12,pz);
  if(${M('tas')}){ a*=mix(vec3(1.),ayr(u/5.2,7.),.55); } else if(${M('mermer')}){ a*=mix(vec3(1.),ayr(u/6.,4.),.22); puruz=.55; f0=.045; }
  else if(${M('siva')}||${M('boya')}){ a*=mix(vec3(1.),ayr(u/4.,4.),.3); } else if(${M('beton')}||${M('zemin')}){ a*=mix(vec3(1.),ayr(u/4.5,1.),.5); }
  else if(${M('tugla')}){ vec2 q=u/vec2(.26,.085); q.x+=.5*mod(floor(q.y),2.); vec2 f=abs(fract(q)-.5); float d=1.-smoothstep(.42,.47,max(f.x,f.y*.92)); a*=mix(1.,mix(1.35,.95+.12*karma(floor(q)),d),yk); }
  else if(${M('kiremit')}){ a*=mix(vec3(1.),ayr(vec2(dot(vD.xz,normalize(vec2(n.z,-n.x)+1e-4)),vD.y*2.2)/3.2,6.),.75); }
  else if(${M('kursun')}){ float s=abs(fract(atan(n.z,n.x)*3.82)-.5); a*=mix(1.,.86+.2*smoothstep(.0,.12,s),yk); puruz=.52; f0=.09; } else if(${M('altin')}){ puruz=.28; f0=.62; a*=.55; }
  else if(${M('cam')}){ puruz=.08; f0=.1; vec2 h=floor(u/vec2(2.2,3.1)); isi=vec3(1.,.72,.38)*step(.42,karma(h+floor(vD.y/3.1)))*uGece*.9; } else if(${M('metal')}){ puruz=.5; f0=.14; }
  else if(${M('ahsap')}){ a*=.86+.22*karma(vec2(floor((abs(n.y)>.7?u.y:u.y)/.16),3.)); } else if(${M('isik')}){ isi=a*mix(.5,3.2,uGece); } else if(${M('cim')}){ a*=mix(vec3(1.),vec3(dot(ayr(u/3.,2.),vec3(.333))),.6); } else if(${M('su')}){ puruz=.1; f0=.05; }
  if(uIsikla>2.){ float yol=smoothstep(.55,.9,n.y); isi+=a*mix(vM==2?LAMBA*uGece*.16:vec3(1.,.34,.72)*uGece*mix(.35,1.5,smoothstep(20.,70.,vY)),LAMBA*isikGuc(vD.xz)*1.5,yol); } else if(uIsikla>0.&&uGece>0.){ float du=max(0.,1.-abs(n.y)); isi+=a*vec3(1.,.70,.38)*uGece*uIsikla*(exp(-max(vY,0.)*.02)*1.5+.42)*(.30+.85*du)*(.78+.22*n.y); }
  float g=golge(vD,n)*bulutGolge(vD); o=cikis(pus(isikla(a,n,V,puruz,f0,ao,g)+isi,vD)); }`;
const KOSE = `in vec4 nm,renk; out vec3 vD,vN,vR; flat out int vM; out float vY; void main(){ vec4 d=modelMatrix*vec4(position,1.); vD=d.xyz; vN=mat3(modelMatrix)*nm.xyz; vR=renk.rgb; vM=int(nm.w*127.+.5); vY=d.y-modelMatrix[3].y; gl_Position=projectionMatrix*viewMatrix*d; }`;
/** Örnekli: aYer = x, y, z, ölçek · aDon = yön, yunuslama, yalpa, boya (0xRRGGBB) */
const KOSE_ORNEK = `in vec4 nm,renk; in vec4 aYer; in vec4 aDon; out vec3 vD,vN,vR; flat out int vM; out float vY; vec3 don(vec3 p){ float a=cos(aDon.z),b=sin(aDon.z); p=vec3(p.x,p.y*a-p.z*b,p.y*b+p.z*a); a=cos(aDon.y); b=sin(aDon.y); p=vec3(p.x*a-p.y*b,p.x*b+p.y*a,p.z); a=cos(aDon.x); b=sin(aDon.x); return vec3(p.x*a+p.z*b,p.y,-p.x*b+p.z*a); } void main(){ vec3 p=position*modelMatrix[0][0]*aYer.w; vY=p.y; vec3 d=don(p)+aYer.xyz; vD=d; vN=don(nm.xyz); vM=int(nm.w*127.+.5); vR=renk.rgb; if(aDon.w>0.&&min(vR.r,min(vR.g,vR.b))>.985) vR=vec3(floor(aDon.w/65536.),floor(mod(aDon.w,65536.)/256.),mod(aDon.w,256.))/255.; gl_Position=projectionMatrix*viewMatrix*vec4(d,1.); }`;
export function yapiMalzeme(ornekli = false, isikla = 0, cift = false) { return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...ISIK, ...AYR_U, uIsikla: { value: isikla } }, vertexShader: ornekli ? KOSE_ORNEK : KOSE, fragmentShader: ISIK_GLSL + YAPI_PARCA, side: cift ? THREE.DoubleSide : THREE.FrontSide }); }
const BOS = 'out vec4 o; void main(){ o=vec4(1.); }';
export function derinlikMalzeme(kose: string, u: Record<string, THREE.IUniform> = {}) { return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, vertexShader: kose, fragmentShader: BOS, side: THREE.DoubleSide, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1.6, polygonOffsetUnits: 3 }); }
export const yapiDerinlik = (ornekli = false) => derinlikMalzeme(ornekli ? KOSE_ORNEK : 'void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }');
