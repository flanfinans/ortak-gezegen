/** İstanbul dünyasına uçuş ve açılış bakışı: saf hesap (çizim yok), testler/istanbul-dunyasi.test.ts sınar. */
import * as THREE from 'three';

export type Kure = { m: THREE.Vector3; r: number };
/** Verilen yönden bakınca bütün küreler görünen alana (kenar payları düşülmüş) tam sığsın: hedef, konum ve uzaklık.
 *  yon: merkezden kameraya birim yön; pay: üst ve alt kenarda arayüzün kapladığı oran (0–1) */
export function sigdir(kureler: Kure[], yon: THREE.Vector3, fov: number, oran: number, pay: { ust: number; alt: number; yan: number }) {
  const z = yon.clone().normalize(), x = new THREE.Vector3(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x), t = Math.tan((fov * Math.PI) / 360), coz = (e: THREE.Vector3, sag: number, sol: number) => {
    let a = -Infinity, b = -Infinity; for (const k of kureler) { const p = k.m.dot(e), d = k.m.dot(z); a = Math.max(a, p + k.r * Math.hypot(1, sag) + d * sag); b = Math.max(b, -p + k.r * Math.hypot(1, sol) + d * sol); } return { a, b, sag, sol, D: (a + b) / (sag + sol) }; };
  const h = coz(x, t * oran * (1 - pay.yan * 2), t * oran * (1 - pay.yan * 2)), v = coz(y, t * (1 - pay.ust * 2), t * (1 - pay.alt * 2)), D = Math.max(h.D, v.D), orta = (k: ReturnType<typeof coz>) => (k.a - D * k.sag + (D * k.sol - k.b)) / 2;
  const hedef = x.clone().multiplyScalar(orta(h)).addScaledVector(y, orta(v)); return { hedef, konum: hedef.clone().addScaledVector(z, D), uzaklik: D };
}

const yumusak = (u: number) => { const k = Math.min(1, Math.max(0, u)); return k * k * (3 - 2 * k); };
/** Uçuş yolu: a'dan b'ye yay; engel kürelerin içinden geçmeyecek kadar yükselir. t: 0–1 */
export function ucusYolu(a: { konum: THREE.Vector3; hedef: THREE.Vector3 }, b: { konum: THREE.Vector3; hedef: THREE.Vector3 }, engel: Kure[]) {
  const konum = (t: number, yay: number, c: THREE.Vector3) => { const e = yumusak(t); return c.lerpVectors(a.konum, b.konum, e).setY(c.y + yay * Math.sin(Math.PI * e)); }, c = new THREE.Vector3(); let yay = a.konum.distanceTo(b.konum) * 0.06;
  // uçlar zaten bir kürenin yakınındaysa o uçtaki kadar yakınlığa izin verilir
  const pay = engel.map((k) => Math.min(k.r, a.konum.distanceTo(k.m) - 1, b.konum.distanceTo(k.m) - 1)); for (let i = 0; i < 40; i++) { let carpti = false; for (let s = 1; s < 48 && !carpti; s++) { konum(s / 48, yay, c); carpti = engel.some((k, j) => c.distanceTo(k.m) < pay[j]); } if (!carpti) break; yay += 30; }
  return { yay, al(t: number, k: THREE.Vector3, h: THREE.Vector3) { konum(t, yay, k); h.lerpVectors(a.hedef, b.hedef, yumusak(t / 0.72)); } };
}
/** Kamera ile baktığı nokta arasında küre var mı (ya da kamera içinde mi) */
export function arada(kamera: THREE.Vector3, hedef: THREE.Vector3, k: Kure) { const d = hedef.clone().sub(kamera), L = d.length() || 1; d.divideScalar(L); const s = Math.min(L, Math.max(0, k.m.clone().sub(kamera).dot(d))); return kamera.clone().addScaledVector(d, s).distanceTo(k.m) < k.r; }
