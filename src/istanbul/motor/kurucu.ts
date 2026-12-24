/**
 * Yapı kurucu: simge yapıları, köprüleri, taşıtları parça parça kurar ve tek geometride birleştirir (tek çizim).
 * Eksenler: x doğu, y yukarı, z güney; birim metre. Köşe verisi: position, normal, renk (0–1 rgb), mal (malzeme no), index.
 * Gölgelendirici malzeme numarasına göre taş derzi, kurşun, kiremit, cam gibi dokuları kendisi ekler; doku dosyası yoktur.
 */
import * as THREE from 'three';

export const MALZEMELER = ['tas', 'mermer', 'siva', 'tugla', 'kursun', 'kiremit', 'altin', 'cam', 'ahsap', 'metal', 'beton', 'boya', 'isik', 'cim', 'zemin', 'su'] as const;
export type Malzeme = (typeof MALZEMELER)[number];
export const MALZEME_RENK: Record<Malzeme, string> = {
  tas: '#d9cdb4', mermer: '#ece7dc', siva: '#e6d8bd', tugla: '#b0705a', kursun: '#7f8d95', kiremit: '#b4593a', altin: '#d9a441', cam: '#1b2733',
  ahsap: '#8a5f42', metal: '#9ba3a8', beton: '#b9b4aa', boya: '#f2efe8', isik: '#ffd9a0', cim: '#6f8a4a', zemin: '#c9c0b0', su: '#2b5f78',
};
export type Lod = 0 | 1 | 2;
type Yer = [number, number, number];
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _n = new THREE.Matrix3(), _v = new THREE.Vector3(), _c = new THREE.Color();

export class Kurucu {
  private p: number[] = []; private n: number[] = []; private c: number[] = []; private m: number[] = []; private i: number[] = [];
  private yigin: THREE.Matrix4[] = [new THREE.Matrix4()];
  constructor(readonly lod: Lod = 0) {}
  /** İnce parçalar (motor/kablo.ts): [ax, ay, az, yarıçap, bx, by, bz, renk]·n; yalnız yakın düzeyde toplanır, her uzaklıkta aynı liste çizilir */
  readonly kablolar: number[] = [];
  kablo(a: Yer, b: Yer, r: number, renk: string) { if (this.lod) return this; const m = this.yigin[this.yigin.length - 1]; _v.set(...a).applyMatrix4(m); this.kablolar.push(_v.x, _v.y, _v.z, r); _v.set(...b).applyMatrix4(m); this.kablolar.push(_v.x, _v.y, _v.z, parseInt(renk.slice(1), 16)); return this; }
  /** Yuvarlak parçaların kenar sayısı: ayrıntı düzeyine göre azalır */
  kenar(n: number) { return this.lod === 0 ? n : Math.max(5, Math.round(n * (this.lod === 1 ? 0.5 : 0.28))); }
  get ucgen() { return this.i.length / 3; }
  /** İçindeki her şeyi taşır/döndürür (iç içe kullanılabilir) */
  icinde(yer: Yer, ry: number, is: () => void, olcek: number | Yer = 1) {
    const s = typeof olcek === 'number' ? [olcek, olcek, olcek] : olcek;
    _q.setFromEuler(_e.set(0, ry, 0));
    this.yigin.push(this.yigin[this.yigin.length - 1].clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(...yer), _q, new THREE.Vector3(s[0], s[1], s[2]))));
    is(); this.yigin.pop(); return this;
  }
  /** Hazır bir three geometrisi ekler */
  ekle(g: THREE.BufferGeometry, mal: Malzeme, yer: Yer = [0, 0, 0], renk?: string, donus: Yer = [0, 0, 0], olcek: Yer = [1, 1, 1]) {
    if (!g.attributes.normal) g.computeVertexNormals();
    _q.setFromEuler(_e.set(...donus)); _m.compose(_v.set(...yer).clone(), _q, new THREE.Vector3(...olcek)).premultiply(this.yigin[this.yigin.length - 1]);
    _n.getNormalMatrix(_m);
    const P = g.attributes.position, N = g.attributes.normal, taban = this.p.length / 3, id = MALZEMELER.indexOf(mal);
    _c.set(renk ?? MALZEME_RENK[mal]).convertLinearToSRGB(); // köşe rengi sRGB saklanır
    for (let k = 0; k < P.count; k++) {
      _v.fromBufferAttribute(P, k).applyMatrix4(_m); this.p.push(_v.x, _v.y, _v.z);
      _v.fromBufferAttribute(N, k).applyMatrix3(_n).normalize(); this.n.push(_v.x, _v.y, _v.z);
      this.c.push(_c.r, _c.g, _c.b); this.m.push(id);
    }
    const ters = _m.determinant() < 0;
    if (g.index) for (let k = 0; k < g.index.count; k += 3) { const a = taban + g.index.getX(k), b = taban + g.index.getX(k + 1), c = taban + g.index.getX(k + 2); ters ? this.i.push(a, c, b) : this.i.push(a, b, c); }
    else for (let k = 0; k < P.count; k += 3) ters ? this.i.push(taban + k, taban + k + 2, taban + k + 1) : this.i.push(taban + k, taban + k + 1, taban + k + 2);
    g.dispose(); return this;
  }
  /** Kutu; y tabanıdır (merkez değil) */
  kutu(w: number, h: number, d: number, mal: Malzeme, x = 0, y = 0, z = 0, ry = 0, renk?: string) { return this.ekle(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), mal, [x, y, z], renk, [0, ry, 0]); }
  /** Silindir/koni; y tabanıdır */
  silindir(rAlt: number, rUst: number, h: number, mal: Malzeme, x = 0, y = 0, z = 0, n = 20, renk?: string, acikUc = false) { return this.ekle(new THREE.CylinderGeometry(rUst, rAlt, h, this.kenar(n), 1, acikUc).translate(0, h / 2, 0), mal, [x, y, z], renk); }
  /** Döndürme yüzeyi: profil [yarıçap, yükseklik] alttan üste */
  torna(profil: [number, number][], mal: Malzeme, x = 0, y = 0, z = 0, n = 32, renk?: string) { return this.ekle(new THREE.LatheGeometry(profil.map((a) => new THREE.Vector2(...a)), this.kenar(n)), mal, [x, y, z], renk); }
  /** Kubbe: taban yarıçapı r, yüksekliği h */
  kubbe(r: number, h: number, mal: Malzeme, x = 0, y = 0, z = 0, n = 36, renk?: string) { const a = this.lod === 2 ? 5 : this.lod === 1 ? 8 : 14; return this.torna(Array.from({ length: a + 1 }, (_, i) => { const t = (i / a) * Math.PI / 2; return [Math.max(0.001, Math.cos(t) * r), Math.sin(t) * h] as [number, number]; }), mal, x, y, z, n, renk); }
  /** Yatay çokgeni yukarı uzatır: noktalar [x, z], taban y */
  cokgen(nokta: [number, number][], h: number, mal: Malzeme, y = 0, renk?: string, delik: [number, number][][] = []) {
    const s = new THREE.Shape(nokta.map(([a, b]) => new THREE.Vector2(a, -b))); for (const d of delik) s.holes.push(new THREE.Path(d.map(([a, b]) => new THREE.Vector2(a, -b))));
    return this.ekle(new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2), mal, [0, y, 0], renk);
  }
  /** xy düzleminde şekil, z yönünde kalınlık (ön yüzü z = 0, içeri doğru) */
  levha(s: THREE.Shape, kalinlik: number, mal: Malzeme, yer: Yer = [0, 0, 0], ry = 0, renk?: string) { return this.ekle(new THREE.ExtrudeGeometry(s, { depth: kalinlik, bevelEnabled: false, curveSegments: this.lod === 0 ? 10 : 4 }).translate(0, 0, -kalinlik), mal, yer, renk, [0, ry, 0]); }
  /** Eğri boyunca boru (kablo, korkuluk) */
  boru(nokta: Yer[], r: number, mal: Malzeme, n = 6, renk?: string, bolme?: number) { const e = new THREE.CatmullRomCurve3(nokta.map((a) => new THREE.Vector3(...a))); return this.ekle(new THREE.TubeGeometry(e, bolme ?? nokta.length * 2, r, this.kenar(n)), mal, [0, 0, 0], renk); }
  bitir() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(this.n, (v) => Math.round(v * 127)), 3, true));
    g.setAttribute('renk', new THREE.BufferAttribute(Uint8Array.from(this.c, (v) => Math.round(Math.min(1, Math.max(0, v)) * 255)), 3, true));
    g.setAttribute('mal', new THREE.BufferAttribute(Uint8Array.from(this.m), 1));
    g.setIndex(this.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingSphere(); return g;
  }
}
/** Kemerli dikdörtgen (pencere, kapı) şekli: alt orta nokta (x, y), genişlik, dikdörtgen yüksekliği */
export function kemerSekli(x: number, y: number, w: number, h: number, sivri = false) {
  const s = new THREE.Shape(); s.moveTo(x - w / 2, y); s.lineTo(x + w / 2, y); s.lineTo(x + w / 2, y + h);
  if (sivri) { s.quadraticCurveTo(x + w / 2, y + h + w * 0.42, x, y + h + w * 0.68); s.quadraticCurveTo(x - w / 2, y + h + w * 0.42, x - w / 2, y + h); } else s.absarc(x, y + h, w / 2, 0, Math.PI, false);
  s.lineTo(x - w / 2, y); return s;
}
/** Pencereli duvar: dikdörtgen levha, içinde kemerli delikler */
export function delikliDuvar(w: number, h: number, delik: { x: number; y: number; w: number; h: number; sivri?: boolean }[]) {
  const s = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]].map((a) => new THREE.Vector2(a[0], a[1])));
  for (const d of delik) s.holes.push(kemerSekli(d.x, d.y, d.w, d.h, d.sivri) as unknown as THREE.Path); return s;
}
/** Bir simge yapı: gerçek konum/yön simge merkezine göredir (kuzey = −z) */
export type Simge = { id: string; /** Uzaktan bakış için kaba boyutlar (m) */ yaricap: number; yukseklik: number; /** Zemini düzleştirilecek yarıçap (0: yok) */ duzluk: number; kur(k: Kurucu): void };
