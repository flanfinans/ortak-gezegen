import * as THREE from 'three';
export const rastgele = (t: number) => { let a = t >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; };
/** Izgara atlastan doku dizisi (hücreler soldan sağa, yukarıdan aşağı) */
export function atlasDizisi(r: ImageBitmap, boy: number, sutun: number, n: number, renk = false) {
  const c = new OffscreenCanvas(r.width, r.height).getContext('2d', { willReadFrequently: true })!; c.drawImage(r, 0, 0); const d = c.getImageData(0, 0, r.width, r.height).data, o = new Uint8Array(boy * boy * 4 * n);
  for (let k = 0; k < n; k++) { const x0 = (k % sutun) * boy, y0 = Math.floor(k / sutun) * boy; for (let y = 0; y < boy; y++) { const b = ((y0 + y) * r.width + x0) * 4; o.set(d.subarray(b, b + boy * 4), (k * boy + y) * boy * 4); } } r.close();
  const t = new THREE.DataArrayTexture(o, boy, boy, n); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = renk ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t;
}
/** Küçük kareler hâlinde yapılacak işler: karede bütçe kadar yürütür */
export class IsSirasi { private l: { onc: () => number; is: Generator<void, void, void> }[] = []; get bos() { return !this.l.length; } get adet() { return this.l.length; }
  ekle(onc: () => number, is: Generator<void, void, void>) { this.l.push({ onc, is }); }
  yurut(ms: number) { const t = performance.now(); let k = 0; while (this.l.length) { if (k % 24 === 0) { let e = 0, m = Infinity; for (let i = 0; i < this.l.length; i++) { const p = this.l[i].onc(); if (p < m) { m = p; e = i; } } if (e) { const q = this.l[e]; this.l[e] = this.l[0]; this.l[0] = q; } } k++; if (this.l[0].is.next().done) { this.l.shift(); k = 0; } if (performance.now() - t > ms) break; } } }
