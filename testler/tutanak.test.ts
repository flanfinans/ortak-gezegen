import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Tutanak } from '../src/kamera-cihaz/tutanak';
import type { HatDurum } from '../src/kamera-cihaz/yayin';
import { OZET_ALAN, ozetOku, ozetSoz, ozetYaz, type OzetSayi } from '../src/ortak/istanbul/kamera-ozet';

const D = (e: Partial<HatDurum> = {}): HatDurum => ({ fps: 30, kodlama: 5, cpu: false, hat: 5e6, kayip: 0, gecikme: 40, en: 1280, boy: 720, bps: 2e6, anahtar: 0, durgun: false, ...e });
function mac() { const k = new Tutanak(); let t = 0; k.macKoy(7, t); k.kuruldu(t); return { k, sn: (n: number, d: HatDurum | null = D(), bagli = true, akiyor = true, bekler = false) => { for (let i = 0; i < n; i++) { t += 1000; k.vur(t, bagli, akiyor, bekler); if (d) k.olc(d, t); } }, get t() { return t; } }; }

test('düzgün maç: süre, boy, hız doğru; donma ve kopma yok', () => {
  const m = mac(); m.sn(60); const o = m.k.ozet; assert.equal(o.sn, 60); assert.equal(o.boy, 720); assert.equal(o.enAz, 720); assert.equal(Math.round(o.fps), 300); assert.equal(Math.round(o.kbit), 2000); assert.equal(o.gecikme, 40);
  assert.deepEqual([o.donma, o.kopma, o.yeniden, o.kamera, o.kayip], [0, 0, 0, 0, 0]); assert.match(ozetSoz(o)[1], /^Donma ve kopma yok; paket kaybı yok, gecikme 40 ms\.$/);
});
test('donma bir kez sayılır, süresi toplanır; ısınma ve donukken boy sayılmaz', () => {
  const m = mac(); m.sn(2, D({ fps: 0, en: 320, boy: 180 })); assert.equal(m.k.ozet.donma, 0); m.sn(10); m.sn(4, D({ fps: 0 })); m.sn(5); m.sn(2, D({ fps: 1 })); m.sn(5, D({ en: 960, boy: 540 })); const o = m.k.ozet;
  assert.equal(o.donma, 2); assert.equal(o.donmaSn, 6); assert.equal(o.boy, 720); assert.equal(o.enAz, 540);
});
test('kopma, yeniden kurulma ve kablo ayrı sayılır; çevirme kopma değildir', () => {
  const m = mac(); m.sn(5); m.sn(3, null, false); m.k.kuruldu(m.t); m.sn(5); assert.deepEqual([m.k.ozet.kopma, m.k.ozet.yeniden], [1, 1]);
  m.sn(6, null, true, false); m.sn(4); m.sn(6, null, true, false, true); assert.equal(m.k.ozet.kamera, 1);
});
test('10 saniyede bir gider; maç bitince son hali bir kez daha, sonra susar; yeni maç sıfırdan', () => {
  const m = mac(); m.sn(5); assert.equal(m.k.gonder(m.t), null); m.sn(6); const g = m.k.gonder(m.t); assert.equal(g?.b, 7); assert.equal(g?.v.length, OZET_ALAN.length); assert.ok(g!.v.every(Number.isInteger)); m.sn(3); assert.equal(m.k.gonder(m.t), null);
  m.k.macKoy(null, m.t); assert.equal(m.k.gonder(m.t)?.v[0], 14); m.sn(20); assert.equal(m.k.gonder(m.t), null, 'maç bitti'); assert.equal(m.k.ozet.sn, 14);
  m.k.macKoy(9, m.t); assert.equal(m.k.ozet.sn, 0); const b = new Tutanak(); b.olc(D(), 1000); assert.equal(b.gonder(99_999), null, 'maç yok');
});
test('özet yalnız sayı taşır; bozuk kayıt gösterilmez', () => {
  const o = mac().k.ozet as OzetSayi, v = ozetYaz({ ...o, sn: 1800, boy: 1080, enAz: 480, fps: 297, kbit: 2150, donma: 1, donmaSn: 4, kopma: 2, yeniden: 2, kayip: 4, kayipCok: 120, gecikme: 45, gecikmeCok: 400, kamera: 1 });
  assert.deepEqual(ozetOku([{ kim: 'ferhat', rol: 'oyuncu', v }, { kim: 'biri', rol: 'oyuncu', v }, { kim: 'volkan', rol: 'tahta', v: [1] }, null]).map((x) => x.kim), ['ferhat']); assert.deepEqual(ozetOku('x'), []);
  const [a, b] = ozetSoz(ozetOku([{ kim: 'ferhat', rol: 'oyuncu', v }])[0], { donma: 2, donmaSn: 5, yeniden: 0 }); assert.equal(a, '30 dakika, 1080p (en az 480p), saniyede 30 kare, 2,2 Mbit');
  assert.equal(b, '1 kez dondu (toplam 4 saniye), kamera 1 kez koptu, bağlantı 2 kez koptu, 2 kez yeniden bağlandı, bu ekranda 2 kez takıldı (toplam 5 saniye); paket kaybı %0,4 (en çok %12), gecikme 45 ms (en çok 400).');
});
