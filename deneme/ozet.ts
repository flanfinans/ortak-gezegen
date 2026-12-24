/**
 * Yalnız denemenin ev ağı modu için: adres http://192.168… olunca tarayıcı kendi SHA-256 işlevini kapatır ("güvenli bağlam" ister).
 * Bu dosya aynı işi elle yapar ki telefon da şehir dosyalarını doğrulayabilsin. Gerçek panel https olduğu için bunu kullanmaz.
 */
const K = new Uint32Array(64); { let n = 0; const asal = (x: number) => { for (let i = 2; i * i <= x; i++) if (x % i === 0) return false; return true; }; for (let x = 2; n < 64; x++) if (asal(x)) { const k = Math.cbrt(x); K[n++] = Math.floor((k - Math.floor(k)) * 4294967296); } }
export function sha256(v: Uint8Array): ArrayBuffer {
  const n = v.length, son = new Uint8Array((((n % 64) + 9 + 63) >> 6) << 6), tam = n - (n % 64); son.set(v.subarray(tam)); son[n % 64] = 0x80; new DataView(son.buffer).setBigUint64(son.length - 8, BigInt(n) * 8n);
  const h = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]), w = new Uint32Array(64);
  const blok = (d: Uint8Array, o: number) => {
    for (let i = 0; i < 16; i++, o += 4) w[i] = (d[o] << 24) | (d[o + 1] << 16) | (d[o + 2] << 8) | d[o + 3];
    for (let i = 16; i < 64; i++) { const a = w[i - 15], b = w[i - 2]; w[i] = w[i - 16] + (((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3)) + w[i - 7] + (((b >>> 17) | (b << 15)) ^ ((b >>> 19) | (b << 13)) ^ (b >>> 10)); }
    let a = h[0], b = h[1], c = h[2], e = h[3], f = h[4], g = h[5], p = h[6], q = h[7];
    for (let i = 0; i < 64; i++) { const x = (q + (((f >>> 6) | (f << 26)) ^ ((f >>> 11) | (f << 21)) ^ ((f >>> 25) | (f << 7))) + ((f & g) ^ (~f & p)) + K[i] + w[i]) | 0, y = ((((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))) + ((a & b) ^ (a & c) ^ (b & c))) | 0; q = p; p = g; g = f; f = (e + x) | 0; e = c; c = b; b = a; a = (x + y) | 0; }
    h[0] += a; h[1] += b; h[2] += c; h[3] += e; h[4] += f; h[5] += g; h[6] += p; h[7] += q;
  };
  for (let o = 0; o < tam; o += 64) blok(v, o); for (let o = 0; o < son.length; o += 64) blok(son, o);
  const c = new ArrayBuffer(32), d = new DataView(c); h.forEach((x, i) => d.setUint32(i * 4, x)); return c;
}
if (globalThis.crypto && !globalThis.crypto.subtle) Object.defineProperty(globalThis.crypto, 'subtle', { configurable: true, value: { digest: async (_ad: string, v: ArrayBuffer | ArrayBufferView) => sha256(ArrayBuffer.isView(v) ? new Uint8Array(v.buffer, v.byteOffset, v.byteLength) : new Uint8Array(v)) } });
