/** En yakın sokak: çift tıklanan yerin bölgesindeki sokak çizgileri bir kez okunur, nokta en yakın sokağa oturtulur. */
import { D, ac, oku, type VarlikAl } from './veri';
type Bolge = { ad: string[]; n: Uint8Array; g: Float32Array; s: Uint8Array; a: Uint16Array };
export type SokakYeri = { x: number; z: number; /** boşsa adsız sokak */ ad: string; uzak: number };
const S = 3, PAY = [0, 0, 6, 45], bolgeler = new Map<string, Promise<Bolge | null>>();
async function yukle(al: VarlikAl, i: number, j: number): Promise<Bolge | null> {
  const k = oku<{ ad: string[] }>(await ac(await al(`y-${i}-${j}.bin`))), n = k.d.n as Uint8Array, h = k.d.g, g = new Float32Array(h.length), x0 = D.x0 + i * D.bolge, z0 = D.z0 + j * D.bolge; let q = 0;
  for (let c = 0; c < n.length; c++) { let x = 0, z = 0; for (let e = 0; e < n[c]; e++, q += 2) { x += h[q]; z += h[q + 1]; g[q] = x0 + x / S; g[q + 1] = z0 + z / S; } }
  return { ad: k.b.ad, n, g, s: k.d.s as Uint8Array, a: k.d.a as Uint16Array };
}
/** Bir bölgedeki en yakın sokak; araç yolları ve adsız sokaklar biraz geride tutulur */
export function enYakin(b: Bolge, x: number, z: number, enCok: number): SokakYeri | null {
  let q = 0, em = Infinity, o: SokakYeri | null = null;
  for (let c = 0; c < b.n.length; c++) {
    const pay = PAY[b.s[c]] + (b.a[c] ? 0 : 5), son = q + b.n[c] * 2;
    for (let e = q; e + 3 < son; e += 2) { const ax = b.g[e], az = b.g[e + 1], ux = b.g[e + 2] - ax, uz = b.g[e + 3] - az, l = ux * ux + uz * uz, t = l ? Math.min(1, Math.max(0, ((x - ax) * ux + (z - az) * uz) / l)) : 0, X = ax + ux * t, Z = az + uz * t, u = Math.hypot(X - x, Z - z); if (u <= enCok && u + pay < em) { em = u + pay; o = { x: X, z: Z, ad: b.ad[b.a[c]], uzak: u }; } }
    q = son;
  }
  return o;
}
export async function sokakBul(al: VarlikAl, x: number, z: number, enCok = 400): Promise<SokakYeri | null> {
  const i = Math.floor((x - D.x0) / D.bolge), j = Math.floor((z - D.z0) / D.bolge), k = `${i}-${j}`; if (i < 0 || j < 0 || i >= D.BI || j >= D.BJ) return null;
  let p = bolgeler.get(k); if (!p) { p = yukle(al, i, j); bolgeler.set(k, p); p.catch(() => bolgeler.delete(k)); if (bolgeler.size > 4) bolgeler.delete(bolgeler.keys().next().value!); }
  const b = await p; return b && enYakin(b, x, z, enCok);
}
