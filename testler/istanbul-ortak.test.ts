/** Ortak maçın panel tarafı: iki panel, kopan ve geciken bir ağda, gerçek kurallarla baştan sona oynar. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CanliOda, canliHesap, type CanliCevap, type CanliOlay } from '../src/ortak/istanbul/canli';
import { OrtakIstemci, ortakOlaylar, tahminEt, type OrtakIstek } from '../src/istanbul/mac/ortak';
import { macHesapla, macKaydi, simTur } from '../src/ortak/istanbul/mac';
import type { Taraf } from '../src/ortak/istanbul/kurallar';
import { ekranaGetir, eksikLeg, type OtoIs } from '../src/istanbul/mac/otomatik';

const rastgele = (t: number) => () => { t = (t * 48271) % 2147483647; return t / 2147483647; };
/** Ağ: istek kaybolabilir, cevap kaybolabilir, iki kez ulaşabilir, geç ulaşabilir */
function dunya(tohum: number, bozuk: number) {
  const r = rastgele(tohum), s = { t: 1_800_000_000_000 }, kayit = new Set<number>(), oda = new CanliOda({ saat: () => s.t, kayitli: (b) => kayit.has(b) }), gec: (() => void)[] = [], kopuk = { ferhat: false, volkan: false };
  const kur = (ben: Taraf, cihaz: string) => {
    const yap = (ad: string, v: never): CanliCevap => structuredClone(ad === 'canli-ac' ? oda.ac(ben, v) : ad === 'canli-bak' ? oda.bak(ben, v) : oda.yaz(ben, v));
    const istek = (async (ad: string, v: never) => { s.t += 40; if (kopuk[ben]) throw new Error('kopuk'); const q = r(); if (q < bozuk * 0.4) throw new Error('istek kayboldu'); if (q < bozuk * 0.6) { gec.push(() => yap(ad, v)); throw new Error('geç ulaşacak'); } const c = yap(ad, v); if (r() < bozuk * 0.2) yap(ad, v); if (q < bozuk) throw new Error('cevap kayboldu'); return c; }) as OrtakIstek;
    const i = new OrtakIstemci({ istek, cihaz, ben: () => ben, saat: () => s.t + (ben === 'volkan' ? 90_000 : -4000), degisti: () => {} }); i.gor = i.ekranda = true; return i;
  };
  return { r, s, kayit, oda, kopuk, kur, gecikenler: () => { while (gec.length) gec.shift()!(); } };
}

test('kopan ağda iki panel baştan sona 80 maç: her tur bir kez yazılır, iki panel aynı skorda biter', async () => {
  for (let q = 0; q < 80; q++) {
    const w = dunya(q + 1, q % 4 ? 0.35 : 0), f = w.kur('ferhat', 'ffff'), v = w.kur('volkan', 'vvvv'); while (!f.mac) await f.ac({ ba: q % 2 ? 1 : 2, kip: 'telefon', u: 2000 }).catch(() => null);
    const atilan: CanliOlay[] = []; let adim = 0;
    for (;;) {
      assert.ok(++adim < 9000, 'maç bitmedi'); w.s.t += 300; if (w.r() < 0.1) w.gecikenler();
      for (const [ben, i] of [['ferhat', f], ['volkan', v]] as const) {
        if (w.r() < 0.004) w.kopuk[ben] = true; else if (w.r() < 0.1) w.kopuk[ben] = false;
        if (i.mac && !i.bekleyen) { const e = i.e(), d = canliHesap(i.mac.ba, e)!, n = d.bekleyen?.oyuncu ?? d.sira; if (!d.kazanan && (n === 1) === (ben === 'ferhat')) { const o = d.bekleyen ? { t: 'bitti' as const, ok: 3 } : { t: 'atis' as const, p: simTur(d.kalan[n], 0.9, w.r).puan }; void i.yaz(o).then((c) => { if (c?.ok) { atilan.push(o.t === 'atis' ? o.p : -o.ok); if (o.t === 'atis' && canliHesap(i.mac!.ba, [...e, o.p])!.bekleyen?.enAz === 3) atilan.push(-3); } }); } }
        await i.adim();
      }
      const m = w.oda.bak('ferhat').mac!; if (m.durum !== 'suruyor' && f.mac!.durum !== 'suruyor' && v.mac?.durum !== 'suruyor' && !f.bekleyen && !v.bekleyen) break;
    }
    const m = w.oda.bak('ferhat').mac!; assert.deepEqual(f.e(), m.e); assert.deepEqual(v.e(), m.e); assert.deepEqual([...atilan].map(String).sort(), [...m.e].map(String).sort(), 'girilen her tur tam bir kez'); w.gecikenler(); assert.deepEqual(w.oda.bak('ferhat').mac!.e, m.e, 'geç ulaşan eski istek bir şey yazmaz');
    const k = [f, v].map((i) => macKaydi(macHesapla(ortakOlaylar(i.mac!, i.e(), ['Ferhat', 'Volkan'])!))); assert.ok(k[0]); assert.deepEqual(k[0], k[1], 'iki panel aynı kaydı yazardı');
  }
});
test('puan ekranda hemen görünür, sunucu reddederse geri alınır', async () => {
  const w = dunya(5, 0), f = w.kur('ferhat', 'ffff'), v = w.kur('volkan', 'vvvv'), tv = w.kur('ferhat', 'tttt'); await f.ac({ ba: 1, kip: 'telefon', u: 1 }); await v.adim(); await tv.adim();
  void f.yaz({ t: 'atis', p: 60 }); void tv.yaz({ t: 'atis', p: 100 }); assert.deepEqual([f.e(), tv.e()], [[60], [100]]); await f.adim(); await tv.adim(); assert.deepEqual(tv.e(), [60]); assert.match(tv.uyari, /skor değişti/); assert.equal(await tv.yaz({ t: 'atis', p: 179 }), null);
});
test('bağlantı yokken girilen puan saklanır, dönünce bir kez yazılır; istenirse silinir', async () => {
  const w = dunya(6, 0), f = w.kur('ferhat', 'ffff'); await f.ac({ ba: 1, kip: 'telefon', u: 1 }); w.kopuk.ferhat = true; void f.yaz({ t: 'atis', p: 85 }); await f.adim(); await f.adim(); assert.equal(f.bagli, false); assert.deepEqual(f.e(), [85]); assert.deepEqual(w.oda.bak('volkan').mac!.e, []); w.kopuk.ferhat = false; await f.adim(); assert.equal(f.bagli, true); assert.deepEqual(w.oda.bak('volkan').mac!.e, [85]);
  w.kopuk.ferhat = true; void f.yaz({ t: 'geri' }); assert.deepEqual(f.e(), []); assert.equal(f.vazgec(), true); assert.deepEqual(f.e(), [85]);
});
test('cihaz saatleri kaymış olsa da sunucu saati bulunur', async () => { const w = dunya(7, 0), v = w.kur('volkan', 'vvvv'); await v.ac({ ba: 1, kip: 'telefon', u: 1 }); assert.ok(Math.abs(v.simdi() - w.s.t) < 100); });
test('tahmin sunucunun yapacağıyla aynıdır', () => { assert.deepEqual(tahminEt(1, [180, 26, 180, 26], { t: 'atis', p: 141 })!.slice(-2), [141, -3]); assert.equal(tahminEt(1, [], { t: 'geri' }), null); assert.deepEqual(tahminEt(1, [60, 45], { t: 'geri' }), [60]); });
test('maçı öbür panel açtıysa da ekrandan okuyan, ilk leg’e başlayanı ekrana uydurur', async () => {
  for (const acan of ['volkan', 'ferhat'] as const) {
    const w = dunya(9, 0), f = w.kur('ferhat', 'ffff'), v = w.kur('volkan', 'vvvv'); await (acan === 'ferhat' ? f : v).ac({ ba: 1, kip: 'telefon', u: 1 }); await f.adim(); await v.adim(); void f.yaz({ t: 'kip', kip: 'ekran' }); await f.adim(); const id = f.mac!.id;
    void f.baslayanSec(2); await f.adim(); await v.adim(); assert.deepEqual([f.mac!.id, f.mac!.ba, v.mac!.ba, f.mac!.kip, f.mac!.yazan], [id, 2, 2, 'ekran', 'ferhat'], acan); void f.yaz({ t: 'atis', p: 60 }); await f.adim(); assert.deepEqual([f.e(), f.uyari], [[60], '']);
  }
});
test('ekrandan alınan skor ortak maça da yazılır, iki panel aynı skoru görür', async () => {
  const w = dunya(11, 0.2), f = w.kur('ferhat', 'ffff'), v = w.kur('volkan', 'vvvv'), ad: [string, string] = ['Ferhat', 'Volkan'], d = (i: OrtakIstemci) => macHesapla(ortakOlaylar(i.mac!, i.e(), ad)!); while (!f.mac) await f.ac({ ba: 1, kip: 'ekran', u: 1 }).catch(() => null);
  const uygula = async (l: OtoIs[]) => { for (const i of l) { if (i.t === 'bitti' && !d(f).bekleyen) continue; void f.yaz(i.t === 'atis' ? { t: 'atis', p: i.puan } : i.t === 'bitti' ? { t: 'bitti', ok: i.ok } : { t: 'geri' }); } for (let n = 0; n < 400 && f.bekleyen; n++) { w.s.t += 300; await f.adim(); } };
  await uygula([{ t: 'atis', oyuncu: 1, puan: 60 }, { t: 'atis', oyuncu: 2, puan: 180 }]); await uygula(eksikLeg(d(f), 2)!); await uygula(ekranaGetir(d(f), { kalan: [341, 447], sira: 2 })!); await uygula(ekranaGetir(d(f), { kalan: [401, 447], sira: 1 })!); for (let n = 0; n < 9; n++) await v.adim();
  for (const i of [f, v]) { const x = d(i); assert.deepEqual([x.skor[1], x.skor[2], x.kalan[1], x.kalan[2], x.sira, i.uyari], [0, 1, 401, 447, 1, '']); } assert.deepEqual(w.oda.bak('volkan').mac!.e, f.e());
});
