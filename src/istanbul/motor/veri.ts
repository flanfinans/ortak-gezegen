/** Şehir dosyaları: gzip'li ikili paketleri açar, gerektikçe yükler, uzak kalanı bırakır. Biçim: scripts/istanbul/paketle.mjs */
import * as THREE from 'three';
export type VarlikAl = (ad: string) => Promise<ArrayBuffer>;
type Dizi = Uint8Array | Int8Array | Uint16Array | Int16Array | Uint32Array | Int32Array | Float32Array;
export type Kap<B = Record<string, unknown>> = { b: B; d: Record<string, Dizi> };
export const D = { x0: -88000, z0: -64000, x1: 80000, z1: 32000, paket: 2000, bolge: 8000, PI: 84, PJ: 48, BI: 21, BJ: 12 }, S = 15;
const TUR = { u1: Uint8Array, i1: Int8Array, u2: Uint16Array, i2: Int16Array, u4: Uint32Array, i4: Int32Array, f4: Float32Array } as const;
export async function ac(b: ArrayBuffer): Promise<ArrayBuffer> { return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }
export function oku<B>(b: ArrayBuffer): Kap<B> {
  const n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), o = (4 + n + 3) & ~3, d: Record<string, Dizi> = {};
  for (const [k, [t, y, a]] of Object.entries(h._ as Record<string, [keyof typeof TUR, number, number]>)) d[k] = new TUR[t](b, o + y, a); return { b: h, d };
}
/** Fark kodlu köşeler → mutlak; n: çizgi başına köşe sayısı */
function mutlak(g: Dizi, n: Dizi) { let k = 0; for (let i = 0; i < n.length; i++) { let x = 0, z = 0; for (let q = 0; q < n[i]; q++, k += 2) { x += g[k]; z += g[k + 1]; g[k] = x; g[k + 1] = z; } } }
function duzlem(h: Dizi, n: number) { const o = new Float32Array(h.length), m = h.length / n; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const k = j * n + i; o[k] = h[k] + (i ? o[k - 1] : 0) + (j ? o[k - n] : 0) - (i && j ? o[k - n - 1] : 0); } for (let k = 0; k < o.length; k++) o[k] /= 8; return o; }
const orn = (h: Float32Array, n: number, m: number, a: number, b: number) => { a = Math.min(n - 1.001, Math.max(0, a)); b = Math.min(m - 1.001, Math.max(0, b)); const i = Math.floor(a), j = Math.floor(b), u = a - i, w = b - j, k = j * n + i; return u + w <= 1 ? h[k] + (h[k + 1] - h[k]) * u + (h[k + n] - h[k]) * w : h[k + n + 1] + (h[k + n] - h[k + n + 1]) * (1 - u) + (h[k + 1] - h[k + n + 1]) * (1 - w); };

export type PaketBilgi = { i: number; j: number; semt: number[]; cami: number[][] };
export class Paket {
  readonly h: Float32Array; readonly x0: number; readonly z0: number;
  constructor(readonly i: number, readonly j: number, readonly k: Kap<PaketBilgi>) {
    this.x0 = D.x0 + i * D.paket; this.z0 = D.z0 + j * D.paket; const d = k.d; this.h = duzlem(d.h, 65); mutlak(d.bg, d.bn); mutlak(d.yg, d.yn); mutlak(d.rg, d.rn); mutlak(d.kc, d.kn); mutlak(d.isg, d.isn);
  }
  yuk(x: number, z: number) { return orn(this.h, 65, 65, (x - this.x0) / 31.25, (z - this.z0) / 31.25); }
}
export class Bolge { readonly h: Float32Array; readonly x0: number; readonly z0: number; constructor(readonly i: number, readonly j: number, readonly k: Kap<{ i: number; j: number }>) { this.x0 = D.x0 + i * D.bolge; this.z0 = D.z0 + j * D.bolge; this.h = duzlem(k.d.h, 129); } yuk(x: number, z: number) { return orn(this.h, 129, 129, (x - this.x0) / 62.5, (z - this.z0) / 62.5); } }
export type GenelBilgi = { simgeY: Record<string, number>; nx: number; nz: number; ix: number; iz: number; paket: [number, number][]; semt: string[]; merkezY: number[] };

export async function resim(b: ArrayBuffer, ters = false): Promise<ImageBitmap> { return createImageBitmap(new Blob([b]), { premultiplyAlpha: 'none', colorSpaceConversion: 'none', imageOrientation: ters ? 'flipY' : 'none' }); }
export function resimDokusu(r: ImageBitmap, renk: boolean, aniso = 8, tekrar = false) {
  const t = new THREE.Texture(r as unknown as HTMLImageElement); t.flipY = false; t.colorSpace = renk ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = aniso; if (tekrar) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.premultiplyAlpha = false;
  t.onUpdate = () => { r.close(); t.onUpdate = null; }; t.needsUpdate = true; return t;
}
/** Koşut istek sınırı ve öncelikle dosya çeker */
class Kuyruk { private bek: { ad: string; onc: () => number; coz: (b: ArrayBuffer) => void; red: (e: Error) => void }[] = []; private n = 0; constructor(private al: VarlikAl, private en = 6) {}
  iste(ad: string, onc: () => number) { return new Promise<ArrayBuffer>((coz, red) => { this.bek.push({ ad, onc, coz, red }); this.surdur(); }); }
  get dolu() { return this.n + this.bek.length; }
  private surdur() { while (this.n < this.en && this.bek.length) { let e = 0, m = Infinity; for (let i = 0; i < this.bek.length; i++) { const p = this.bek[i].onc(); if (p < m) { m = p; e = i; } } const q = this.bek.splice(e, 1)[0]; if (m === Infinity) { q.red(new Error('vazgeçildi')); continue; } this.n++; this.al(q.ad).then(q.coz, q.red).finally(() => { this.n--; this.surdur(); }); } }
}
export class Veri {
  genel!: Kap<GenelBilgi>; gh!: Float32Array; readonly paketler = new Map<string, Paket>(); readonly bolgeler = new Map<string, Bolge>(); private istek = new Set<string>(); private hata = new Map<string, number>(); private varP = new Set<string>(); private varB = new Set<string>(); readonly kuyruk: Kuyruk;
  paketGeldi?: (p: Paket) => void; paketGitti?: (p: Paket) => void; bolgeGeldi?: (b: Bolge) => void;
  odak = { x: 0, z: 0 };
  constructor(readonly al: VarlikAl, readonly enPaket = 40) { this.kuyruk = new Kuyruk(al); }
  async basla() { this.genel = oku(await ac(await this.al('genel.bin'))); this.gh = duzlem(this.genel.d.h, this.genel.b.nx); const g = this.genel.d; mutlak(g.sg, g.sn); mutlak(g.vg, g.vn); for (const [i, j] of this.genel.b.paket) { this.varP.add(`${i}-${j}`); } }
  paketVar(i: number, j: number) { return this.varP.has(`${i}-${j}`); }
  yukseklik(x: number, z: number) { const i = Math.floor((x - D.x0) / D.paket), j = Math.floor((z - D.z0) / D.paket), p = this.paketler.get(`${i}-${j}`); if (p) return p.yuk(x, z); const b = this.bolgeler.get(`${i >> 2}-${j >> 2}`); if (b) return b.yuk(x, z); return orn(this.gh, this.genel.b.nx, this.genel.b.nz, (x - D.x0) / 250, (z - D.z0) / 250); }
  /** 62,5 m'lik ızgaradan semt sırası (yoksa −1) */
  semtBul(x: number, z: number) { const { ix, iz } = this.genel.b, a = Math.round((x - D.x0) / 62.5), b = Math.round((z - D.z0) / 62.5); return a < 0 || b < 0 || a >= ix || b >= iz ? -1 : this.genel.d.id[b * ix + a] - 1; }
  denizMi(x: number, z: number) { return this.semtBul(x, z) < 0 && this.yukseklik(x, z) <= 1.6; }
  private cek<T>(ad: string, onc: () => number, bitti: (b: ArrayBuffer) => T) { if (this.istek.has(ad) || (this.hata.get(ad) ?? 0) > 3) return; this.istek.add(ad); this.kuyruk.iste(ad, onc).then(ac).then(bitti).catch((e: Error) => { if (e.message !== 'vazgeçildi') { this.hata.set(ad, (this.hata.get(ad) ?? 0) + 1); console.warn('varlık', ad, e.message); } }).finally(() => this.istek.delete(ad)); }
  private uzak(cx: number, cz: number, yari: number) { return Math.max(0, Math.hypot(this.odak.x - cx, this.odak.z - cz) - yari); }
  /** Odağın çevresini yükler; rP: paket, rB: bölge yarıçapı */
  guncelle(x: number, z: number, rP: number, rB: number) {
    this.odak.x = x; this.odak.z = z;
    for (let j = Math.max(0, Math.floor((z - rP - D.z0) / D.paket)); j <= Math.min(D.PJ - 1, Math.floor((z + rP - D.z0) / D.paket)); j++) for (let i = Math.max(0, Math.floor((x - rP - D.x0) / D.paket)); i <= Math.min(D.PI - 1, Math.floor((x + rP - D.x0) / D.paket)); i++) { const k = `${i}-${j}`; if (!this.varP.has(k) || this.paketler.has(k)) continue; const cx = D.x0 + (i + 0.5) * D.paket, cz = D.z0 + (j + 0.5) * D.paket, u = () => { const v = this.uzak(cx, cz, 1100); return v > rP * 1.4 + 800 ? Infinity : v; }; if (u() > rP) continue;
      this.cek(`p-${k}.bin`, u, (b) => { const p = new Paket(i, j, oku<PaketBilgi>(b)); this.paketler.set(k, p); this.paketGeldi?.(p); }); }
    for (let j = Math.max(0, Math.floor((z - rB - D.z0) / D.bolge)); j <= Math.min(D.BJ - 1, Math.floor((z + rB - D.z0) / D.bolge)); j++) for (let i = Math.max(0, Math.floor((x - rB - D.x0) / D.bolge)); i <= Math.min(D.BI - 1, Math.floor((x + rB - D.x0) / D.bolge)); i++) { const k = `${i}-${j}`; if (this.bolgeler.has(k) || !this.bolgeVar(i, j)) continue; const cx = D.x0 + (i + 0.5) * D.bolge, cz = D.z0 + (j + 0.5) * D.bolge, u = () => { const v = this.uzak(cx, cz, 4600); return v > rB * 1.5 + 4000 ? Infinity : v * 0.6 + 500; }; if (this.uzak(cx, cz, 4600) > rB) continue;
      this.cek(`b-${k}.bin`, u, (b) => { const p = new Bolge(i, j, oku<{ i: number; j: number }>(b)); this.bolgeler.set(k, p); this.bolgeGeldi?.(p); }); }
    if (this.paketler.size > this.enPaket) { const l = [...this.paketler.entries()].map(([k, p]) => ({ k, p, u: this.uzak(p.x0 + 1000, p.z0 + 1000, 1100) })).sort((a, b) => b.u - a.u); for (const { k, p, u } of l) { if (this.paketler.size <= this.enPaket || u < rP * 1.3) break; this.paketler.delete(k); this.paketGitti?.(p); } }
  }
  bolgeVar(i: number, j: number) { if (!this.varB.size) for (const k of this.varP) { const [a, b] = k.split('-').map(Number); this.varB.add(`${a >> 2}-${b >> 2}`); } return this.varB.has(`${i}-${j}`); }
}
