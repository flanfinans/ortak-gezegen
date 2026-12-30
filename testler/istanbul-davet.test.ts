/** Davet neden kayboluyordu: şüpheliler tek tek yeniden üretilir, sonra kalıcı davetin kuralları sınanır. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CanliOda } from '../src/ortak/istanbul/canli';
import { OrtakIstemci, type OrtakIstek } from '../src/istanbul/mac/ortak';
import { davetSatirlari, kapanisHaberi, neZaman } from '../src/istanbul/mac/davet';
import type { Taraf } from '../src/ortak/istanbul/kurallar';

const dunya = () => {
  const s = { t: 1_800_000_000_000 }, kayit = new Set<number>(), oda = new CanliOda({ saat: () => s.t, kayitli: (b) => kayit.has(b) });
  const kur = (ben: Taraf, cihaz: string) => { const kop = { v: false }, i = new OrtakIstemci({ cihaz, ben: () => ben, saat: () => s.t, degisti: () => {}, istek: (async (ad: string, v: never) => { s.t += 40; if (kop.v) throw new Error('kopuk'); return structuredClone(ad === 'canli-ac' ? oda.ac(ben, v) : ad === 'canli-bak' ? oda.bak(ben, v) : oda.yaz(ben, v)); }) as OrtakIstek }); return Object.assign(i, { kop }); };
  return { s, kayit, oda, f: kur('ferhat', 'ffff'), v: kur('volkan', 'vvvv'), kur };
};
const satir = (i: OrtakIstemci) => davetSatirlari(i.mac, i.kapanan, i.ben!, i.panel, i.s >= 2);
const DAVET = { ba: 1 as const, kip: 'telefon' as const, u: 2000 };
const yaz = async (i: OrtakIstemci, o: Parameters<OrtakIstemci['yaz']>[0]) => { const p = i.yaz(o); await i.adim(); return p; };

test('eski iptal edilmiş maç yeni daveti gizlemez (sürüm numarası çakışması)', async () => {
  const w = dunya(); await w.f.ac(DAVET); await w.v.adim(); await yaz(w.f, { t: 'birak' }); await w.v.adim(); // Volkan kapanmış maçı görüyor
  await w.f.ac(DAVET); await yaz(w.f, { t: 'atis', p: 60 }); await w.v.adim(); assert.equal(w.v.acik(), true, 'yeni davet görünmeli'); assert.deepEqual(w.v.e(), [60]);
});
test('atış yokken çağıran iptal ederse karşı taraf nedenini görür, liste bir gün soluk tutar', async () => {
  const w = dunya(); await w.f.ac(DAVET); await w.v.adim(); assert.deepEqual(satir(w.v).map((x) => [x.baslik, x.durum, x.dugme, x.vazgec]), [['Ferhat seni çağırdı', 'Bekliyor', 'Katıl', 'olmaz']]);
  await yaz(w.f, { t: 'birak' }); await w.v.adim(); assert.deepEqual(satir(w.v).map((x) => [x.durum, x.dugme, x.acik]), [['Kapandı: Ferhat iptal etti', null, false]]);
  w.s.t += 23 * 3_600_000; await w.v.adim(); assert.equal(satir(w.v).length, 1); w.s.t += 2 * 3_600_000; await w.v.adim(); assert.equal(satir(w.v).length, 0);
});
test('çağrılan "şimdi olmaz" derse çağırana haber gider; çağıran kendine olmaz diyemez', async () => {
  const w = dunya(); await w.f.ac(DAVET); assert.equal((await yaz(w.f, { t: 'olmaz' }))!.neden, 'yetki'); await w.v.adim(); await yaz(w.v, { t: 'olmaz' }); await w.f.adim(); assert.equal(w.f.acik(), false); assert.equal(kapanisHaberi(w.f.mac!.kapanis!), 'Volkan şimdi olmaz dedi');
});
test('çağıran karşı tarafın gördüğünü ve katıldığını bilir; panel hiç sormadıysa eski olabileceği yazar', async () => {
  const w = dunya(); await w.f.ac(DAVET); assert.match(satir(w.f)[0].karsi, /Paneli eski olabilir/); await w.v.adim(); await w.f.adim(); assert.equal(satir(w.f)[0].karsi, 'Volkan henüz görmedi');
  await yaz(w.v, { t: 'gordu' }); await w.f.adim(); assert.equal(satir(w.f)[0].karsi, 'Volkan gördü, daha katılmadı'); w.v.gor = true; await w.v.adim(); await w.f.adim(); assert.equal(satir(w.f)[0].karsi, 'Volkan katıldı');
});
test('birkaç kez çıkıp girmek, ikisinin birden yenilemesi ve kopma hiçbir şeyi bozmaz', async () => {
  const w = dunya(); await w.f.ac(DAVET); await w.v.adim(); await yaz(w.f, { t: 'atis', p: 100 });
  for (let i = 0; i < 5; i++) { w.f.gor = w.f.ekranda = false; w.v.gor = w.v.ekranda = false; w.s.t += 40 * 60_000; const f = w.kur('ferhat', `fyen${i}`), v = w.kur('volkan', `vyen${i}`); f.gor = v.gor = true; await v.adim(); await f.adim(); assert.deepEqual([f.e(), v.e()], [w.f.e(), w.f.e()]); assert.equal(satir(f)[0].dugme, 'Maça dön'); await yaz(i % 2 ? f : v, { t: 'atis', p: 45 }); await w.f.adim(); assert.equal(w.f.e().length, i + 2); }
  await w.v.adim(); w.v.kop.v = true; for (let i = 0; i < 6; i++) await w.v.adim(); assert.equal(w.v.acik(), true, 'yoklama hatası daveti boşaltmaz'); w.v.kop.v = false; await w.v.adim(); assert.equal(w.v.bagli, true);
});
test('atış girilmemiş davet altı saatte kapanır; atış girilmiş maç günler sonra da açıktır, başka cihaz kaldığı yerden katılır', async () => {
  const w = dunya(); await w.f.ac(DAVET); await yaz(w.f, { t: 'atis', p: 60 }); w.s.t += 5 * 3_600_000; assert.equal((await w.v.ac(DAVET)).vardi, true); assert.deepEqual(w.v.e(), [60]);
  w.s.t += 50 * 3_600_000; await w.f.adim(); assert.equal(satir(w.f)[0].durum, 'Sürüyor'); const diger = w.kur('volkan', 'vdiger'); await diger.adim(); assert.equal((await diger.ac(DAVET)).vardi, true); assert.deepEqual(diger.e(), [60]);
  const b = dunya(); await b.f.ac(DAVET); b.s.t += 6.1 * 3_600_000; await b.f.adim(); assert.equal(satir(b.f)[0].durum, 'Kapandı: 6 saat kimse oynamadı'); const c = await b.v.ac(DAVET); assert.equal(c.vardi, undefined); await b.f.adim(); assert.equal(b.f.mac!.acan, 'volkan');
});
test('eski ortak alanda (istanbul-2.sql yok) liste yine açık maçı gösterir, yeni seçenekleri göstermez', async () => {
  const w = dunya(); w.oda.ac('ferhat', DAVET); const eski = new OrtakIstemci({ cihaz: 'eeee', ben: () => 'volkan', saat: () => w.s.t, degisti: () => {}, istek: (async () => { const { s: _s, ben: _b, kapanan: _k, panel: _p, ...c } = w.oda.bak('volkan'), { gordu: _g, kapanis: _n, ...mac } = c.mac!; return { ...c, mac }; }) as unknown as OrtakIstek });
  await eski.adim(); const l = davetSatirlari(eski.mac, eski.kapanan, 'volkan', eski.panel, eski.s >= 2); assert.deepEqual([l.length, l[0].dugme, l[0].vazgec, l[0].karsi], [1, 'Katıl', null, '']);
});
test('kaydetmeden bitirilen maç: haber, listede "Yine de kaydet"; kaydedilince ikisi de düşer; kopukken bitirilen maç ilk girişte görünür', async () => {
  const w = dunya(); (w.oda as unknown as { a: { oto: () => boolean } }).a.oto = () => true; const st = (i: OrtakIstemci) => davetSatirlari(i.mac, i.kapanan, i.ben!, i.panel, true, i.kaydetmeden).map((x) => [x.durum, !!x.kaydet]);
  await w.f.ac(DAVET); await yaz(w.f, { t: 'atis', p: 60 }); await w.v.adim(); w.f.kop.v = true; await yaz(w.v, { t: 'birak', kayit: false }); w.v.kop.v = true; w.s.t += 5 * 3_600_000; // ikisi de koptu; süre sunucuda doldu
  const yeni = w.kur('ferhat', 'fyeni'); await yeni.adim(); assert.deepEqual(st(yeni), [['Kapandı: Volkan maçı kaydetmeden bitirdi', true]]); assert.equal(kapanisHaberi(yeni.kaydetmeden[0].kapanis), 'Volkan maçı kaydetmeden bitirdi');
  const id = yeni.kaydetmeden[0].id; assert.equal(w.oda.yarimIs('ferhat', { t: 'yarim-kaydet', id }).ok, true); yeni.kaydettim(id); assert.deepEqual(st(yeni), [['Yarıda bitti, skor kaydedildi', false]]); w.v.kop.v = false; await w.v.adim(); assert.deepEqual(st(w.v), [['Yarıda bitti, skor kaydedildi', false]]); assert.equal(kapanisHaberi(w.v.kapanan[0].kapanis), 'Volkan maçı bitirdi, skor kaydedildi');
});
test('zaman sözü', () => { const t = Date.parse('2026-12-25T10:00:00Z'); assert.deepEqual([neZaman(t - 5000, t), neZaman(t - 12 * 60_000, t), neZaman(t - 3 * 3_600_000, t), neZaman(t - 20 * 3_600_000, t)], ['az önce', '12 dk önce', '10:00', 'dün 17:00']); });
