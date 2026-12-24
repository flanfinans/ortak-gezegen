/** Ortak sahnedeki İstanbul dünyası: uçuş yolu, açılış bakışı, harita verisi, ayarlar. */
import test from 'node:test'; import assert from 'node:assert/strict'; import { gunzipSync } from 'node:zlib'; import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { arada, sigdir, ucusYolu, type Kure } from '../src/sahne/ucus';
import { SAHNE_ANAHTARLARI, VARSAYILAN, sahneOku } from '../src/ortak/sahne';
import { YERLER } from '../src/istanbul/arayuz/mantik';
import { oku } from '../src/istanbul/motor/veri';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), GEZEGEN: Kure = { m: V(0, 0, 0), r: 142 * 1.5 }, IST: Kure = { m: V(0, 232, -600), r: 270 * 0.98 };
test('açılış bakışı: her küre görünen alanın içinde kalır (masaüstü, 32:9, telefon)', () => {
  for (const [oran, pay] of [[1.6, { ust: 0.03, alt: 0.12, yan: 0.01 }], [3.56, { ust: 0.03, alt: 0.08, yan: 0.01 }], [0.46, { ust: 0.12, alt: 0.38, yan: 0.01 }]] as const) {
    const l: Kure[] = [{ m: V(0, 8, 0), r: 148 }, { m: V(0, 232, -600), r: 273 }, { m: V(524, 20, -60), r: 109 }, { m: V(-524, 20, -60), r: 109 }], g = sigdir(l, V(0, Math.sin(0.46), Math.cos(0.46)), 32, oran, pay), k = new THREE.PerspectiveCamera(32, oran, 0.5, 6000); k.position.copy(g.konum); k.lookAt(g.hedef); k.updateMatrixWorld();
    for (const q of l) for (let i = 0; i < 200; i++) { const p = V(Math.sin(i * 12.9), Math.sin(i * 78.2), Math.sin(i * 37.7)).normalize().multiplyScalar(q.r * 0.999).add(q.m).project(k); assert.ok(p.x > -1 + pay.yan * 2 - 1e-6 && p.x < 1 - pay.yan * 2 + 1e-6, `yan ${oran} ${p.x}`); assert.ok(p.y < 1 - pay.ust * 2 + 1e-6 && p.y > -1 + pay.alt * 2 - 1e-6, `dikey ${oran} ${p.y}`); }
  }
});
test('uçuş yolu: nereden başlarsa başlasın hiçbir dünyanın içinden geçmez, uçlarda tam yerinde', () => {
  const son = { konum: V(-15, 340, -570), hedef: V(-10, 300, -640) }, k = V(0, 0, 0), h = V(0, 0, 0); let n = 0;
  for (let az = -180; az < 180; az += 20) for (const eg of [2, 15, 38, 60, 85]) for (const u of [230, 580, 1400, 2400]) {
    const a = (az * Math.PI) / 180, e = (eg * Math.PI) / 180, bas = { konum: V(Math.sin(a) * Math.cos(e) * u, Math.sin(e) * u, Math.cos(a) * Math.cos(e) * u), hedef: V(0, 60, 0) }; if (bas.konum.distanceTo(IST.m) < IST.r + 5) continue; const y = ucusYolu(bas, son, [GEZEGEN, IST]); y.al(0, k, h); assert.ok(k.distanceTo(bas.konum) < 1e-6 && h.distanceTo(bas.hedef) < 1e-6); y.al(1, k, h); assert.ok(k.distanceTo(son.konum) < 1e-6 && h.distanceTo(son.hedef) < 1e-6);
    for (let i = 1; i < 200; i++) { y.al(i / 200, k, h); assert.ok(k.length() > Math.min(142, bas.konum.length() - 2), `gezegenin içinden: ${az} ${eg} ${u}`); assert.ok(Number.isFinite(k.x + h.x)); } n++; }
  assert.ok(n > 300);
});
test('arkadan bakınca İstanbul araya girer, önden bakınca girmez', () => { assert.equal(arada(V(0, 300, 1400), V(0, 60, 0), IST), false); assert.equal(arada(V(0, 300, -1400), V(0, 60, 0), IST), true); assert.equal(arada(V(0, 232, -500), V(0, 60, 0), IST), true); });
test('harita verisi: kıyı gerçek yerinde, oynanan bütün semtler listede', () => {
  const b = gunzipSync(readFileSync('varliklar/dunya.bin')), { b: B, d } = oku<{ o: { x: number; z: number; r: number }; n1: number; n2: number; semt: string[]; yer: unknown[]; vapur: number[][] }>(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer), kiyi = (x: number, z: number) => ((d.kiyi as Uint8Array)[Math.floor((((z - B.o.z) / B.o.r) * 0.5 + 0.5) * B.n1) * B.n1 + Math.floor((((x - B.o.x) / B.o.r) * 0.5 + 0.5) * B.n1)] - 128) * 2;
  for (const [ad, x, z] of [['Levent', 164, -4061], ['Galata', -3431, 2352], ['Beylerbeyi yamacı', 2900, 700]] as const) assert.ok(kiyi(x, z) > 0, `${ad} karada olmalı: ${kiyi(x, z)}`); for (const [ad, x, z] of [['Marmara', -3000, 9500], ['köprünün altı', 1440, -230]] as const) assert.ok(kiyi(x, z) < 0, `${ad} denizde olmalı: ${kiyi(x, z)}`);
  const s = new Set(B.semt), eksik = YERLER.filter((y) => !s.has(y.id)); assert.deepEqual(eksik.map((y) => y.id), []); let deniz = 0, top = 0; for (const g of B.vapur) for (let i = 0; i < g.length; i += 2) { top++; if (kiyi(g[i] * B.o.r + B.o.x, g[i + 1] * B.o.r + B.o.z) < 12) deniz++; } assert.ok(deniz / top > 0.93, `vapur denizde gider: ${deniz}/${top}`);
});
test('ayarlar: satır yoksa varsayılan, bozuk değer sınırlanır', () => { assert.ok(SAHNE_ANAHTARLARI.includes('istanbul_dunyasi')); assert.deepEqual(sahneOku(null).istanbul_dunyasi, VARSAYILAN.istanbul_dunyasi); const a = sahneOku({ istanbul_dunyasi: { olcek: 99, bina: -4, goster: false, led: 'kırmızı' } }).istanbul_dunyasi; assert.equal(a.olcek, 3); assert.equal(a.bina, 0); assert.equal(a.goster, false); });
