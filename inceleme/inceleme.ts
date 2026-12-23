/** Yalnız yerel: tek bir simge yapıyı ışık altında gösterir. Kullanım: node inceleme/cek.mjs <kimlik> [lod] [açı°] [yükselti°] [uzaklık çarpanı] [hedef yükseklik oranı] */
import * as THREE from 'three';
import { Kurucu, MALZEMELER, type Lod, type Simge } from '../src/istanbul/motor/kurucu';
import * as hepsi from './liste';
const Q = new URLSearchParams(location.search), al = (k: string, v: number) => Number(Q.get(k) ?? v);
const simge = Object.values(hepsi).flat().find((s) => (s as Simge).id === Q.get('id')) as Simge;
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(innerWidth, innerHeight); r.setPixelRatio(1); document.body.append(r.domElement);
r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.AgXToneMapping; r.toneMappingExposure = 1.5;
const sahne = new THREE.Scene(); sahne.background = new THREE.Color('#a9c8e4'); sahne.add(new THREE.HemisphereLight('#cfe2ff', '#8c7f6a', 1.9));
const R = simge.yaricap, gunes = new THREE.DirectionalLight('#fff0d8', 4); gunes.position.set(-R * 1.6, R * 2, R * 1.4); gunes.castShadow = true; gunes.shadow.mapSize.set(4096, 4096);
Object.assign(gunes.shadow.camera, { left: -R * 1.3, right: R * 1.3, top: R * 1.3, bottom: -R * 1.3, near: 1, far: R * 6 }); gunes.shadow.normalBias = R * 0.0008; gunes.shadow.bias = -0.0006; sahne.add(gunes);
const zemin = new THREE.Mesh(new THREE.CircleGeometry(R * 6, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#8f9a7a', roughness: 1 })); zemin.position.y = -0.05; zemin.receiveShadow = true; sahne.add(zemin);
const k = new Kurucu(al('lod', 0) as Lod); const t0 = performance.now(); simge.kur(k); const g = k.bitir(), ms = performance.now() - t0;
const mal = new THREE.ShaderMaterial(); void mal;
const m = new THREE.MeshStandardMaterial({ vertexColors: false, roughness: 0.85 });
m.onBeforeCompile = (s) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 renk;attribute float mal;varying vec3 vR;varying float vM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=pow(renk,vec3(2.2));vM=mal;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vR;varying float vM;').replace('#include <color_fragment>', 'diffuseColor.rgb=vR;')
    .replace('#include <roughnessmap_fragment>', `float mi=floor(vM+.5);float roughnessFactor=mi==${MALZEMELER.indexOf('cam')}.?.12:mi==${MALZEMELER.indexOf('altin')}.?.25:mi==${MALZEMELER.indexOf('kursun')}.?.5:.88;`)
    .replace('#include <metalnessmap_fragment>', `float metalnessFactor=mi==${MALZEMELER.indexOf('altin')}.?.9:mi==${MALZEMELER.indexOf('metal')}.?.35:0.;`);
};
const n = new THREE.Mesh(g, m); n.castShadow = n.receiveShadow = true; sahne.add(n);
const kam = new THREE.PerspectiveCamera(35, innerWidth / innerHeight, 0.5, R * 30), a = al('aci', 35) * Math.PI / 180, e = al('yuk', 14) * Math.PI / 180, d = R * 3.4 * al('uz', 1), hy = simge.yukseklik * al('hedef', 0.42);
kam.position.set(Math.sin(a) * Math.cos(e) * d, hy + Math.sin(e) * d, Math.cos(a) * Math.cos(e) * d); kam.lookAt(0, hy, 0); r.render(sahne, kam);
document.title = JSON.stringify({ id: simge.id, ucgen: Math.round(k.ucgen), kose: g.attributes.position.count, ms: Math.round(ms) });
(window as unknown as { hazir: boolean }).hazir = true;
