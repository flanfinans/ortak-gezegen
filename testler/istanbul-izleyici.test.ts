/** İzleyici odası: davet, seçim, kilit, kapanış; takma ad süzgeci; açık sunucu yolunda kötüye kullanım; QR. */
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import test from 'node:test';
import { izleyiciSunucusu, SINIR } from '../ev-sahibi/izleyici-sunucu';
import { IzleyiciOdasi, adDenetle, yayinDenetle, yayinMaci, type Yayin } from '../src/ortak/istanbul/izleyici';
import { ORANLAR, SEMTLER } from '../src/ortak/istanbul/kurallar';
import { qrUret } from '../src/ortak/qr';

const SAAT = 3_600_000, kod = () => randomBytes(16).toString('base64url');
const T0 = Date.UTC(2026, 11, 26, 18);
const kur = () => { const s = { t: T0 }; return { s, oda: new IzleyiciOdasi({ saat: () => s.t, rastgele: kod, ozet: async (x) => createHash('sha256').update(x).digest('hex') }) }; };
/** Ferhat 9 turda (180,180,141) bir oyun alır; Volkan her tur 26 atar */
const OYUN = [180, 26, 180, 26, 141, -3], VOLKAN_BASLAR = [26, 180, 26, 180, 26, 141, -3];
const yayin = (oyun: number, ek: Partial<Yayin> = {}): Yayin => ({ s: 1, b: T0, z: T0 + oyun * 60_000, ad: ['Ferhat', 'Volkan'], ba: 1, p: 501, e: Array.from({ length: oyun }, (_, i) => (i % 2 ? VOLKAN_BASLAR : OYUN)).flat(), sahip: '.'.repeat(SEMTLER.length), ...ek });

test('davet kodu tahmin edilemez ve ham hâli saklanmaz', async () => {
  const { oda } = kur(), a = await oda.ac('ferhat'); assert.match(a.kod, /^[A-Za-z0-9_-]{22}$/); assert.ok(!JSON.stringify(oda).includes(a.kod));
  assert.ok(await oda.bak(a.kod)); for (let i = 0; i < 50; i++) assert.equal(await oda.bak(kod()), null);
  for (const k of [null, 5, '', 'a', a.kod + 'x', a.kod.slice(0, 21), { $ne: 1 }, ["' or 1=1"]]) assert.equal(await oda.bak(k), null);
});
test('yeni davet eskisini kapatır, iptal hemen işler', async () => {
  const { oda } = kur(), a = await oda.ac('ferhat'), b = await oda.ac('volkan'); assert.equal(await oda.bak(a.kod), null); assert.ok(await oda.bak(b.kod));
  oda.iptal(); assert.equal(await oda.bak(b.kod), null); assert.deepEqual(oda.yay(yayin(1)), { acik: false }); assert.deepEqual(await oda.sec(b.kod, kod(), 'Ada', 'ferhat'), { ok: false, neden: 'davet-yok' });
});
test('davet yalnız ilk bağlandığı maç için geçerli', async () => {
  const { oda } = kur(), a = await oda.ac('ferhat'); assert.equal(oda.yay(yayin(0)).acik, true); assert.deepEqual(oda.yay(yayin(0, { b: T0 + 5000, z: T0 + 5000 })), { acik: false }); assert.equal((await oda.bak(a.kod))!.yayin!.b, T0);
});
test('ilk oyun bitince seçim kilitlenir ve bir daha açılmaz', async () => {
  const { oda } = kur(), a = await oda.ac('ferhat'), ben = kod(); assert.deepEqual(await oda.sec(a.kod, ben, 'Ada', 'volkan'), { ok: true }); assert.deepEqual(await oda.sec(a.kod, ben, 'Ada', 'ferhat'), { ok: true });
  assert.deepEqual((await oda.bak(a.kod, ben))!.sayi, { ferhat: 1, volkan: 0 }); oda.yay(yayin(1)); assert.deepEqual(await oda.sec(a.kod, ben, 'Ada', 'volkan'), { ok: false, neden: 'kilitli' }); assert.deepEqual(await oda.sec(a.kod, kod(), 'Mert', 'volkan'), { ok: false, neden: 'kilitli' });
  oda.yay(yayin(0)); assert.equal((await oda.bak(a.kod))!.kilit, true, 'tur geri alınsa da kilit kalır'); assert.deepEqual(await oda.sec(a.kod, kod(), 'Mert', 'volkan'), { ok: false, neden: 'kilitli' });
});
test('maç bitince 2 saat, hiç bitmezse 12 saat sonra kapanır', async () => {
  const { s, oda } = kur(), a = await oda.ac('ferhat'); s.t += SAAT; oda.yay(yayin(5)); assert.equal((await oda.bak(a.kod))!.bitti, true);
  s.t += 2 * SAAT - 1; assert.ok(await oda.bak(a.kod)); s.t += 1; assert.equal(await oda.bak(a.kod), null); assert.deepEqual(oda.yay(), { acik: false });
  const { s: s2, oda: o2 } = kur(), b = await o2.ac('ferhat'); s2.t += 12 * SAAT - 1; assert.ok(await o2.bak(b.kod)); s2.t += 1; assert.equal(await o2.bak(b.kod), null);
});
test('adlar yalnız maç bitince görünür; seçimler yalnız o maçın dökümüne geçer', async () => {
  const { oda } = kur(), a = await oda.ac('ferhat'); await oda.sec(a.kod, kod(), 'Ada', 'ferhat'); await oda.sec(a.kod, kod(), 'Mert', 'volkan'); oda.yay(yayin(1)); assert.equal((await oda.bak(a.kod))!.adlar, null);
  oda.yay(yayin(5)); assert.deepEqual((await oda.bak(a.kod))!.adlar, { ferhat: ['Ada'], volkan: ['Mert'] }); assert.deepEqual(oda.secimler(T0), { i: { ferhat: 1, volkan: 1 }, a: { ferhat: ['Ada'], volkan: ['Mert'] } }); assert.equal(oda.secimler(T0 + 1), null);
});
test('aynı ad iki kez alınamaz, tribün sınırlı, bir kişi bir oy', async () => {
  const { oda } = kur(), a = await oda.ac('ferhat'); assert.equal((await oda.sec(a.kod, kod(), 'Ada', 'ferhat')).ok, true); for (const x of ['ada', 'ADA', 'A d a', 'Âda']) assert.deepEqual(await oda.sec(a.kod, kod(), x, 'volkan'), { ok: false, neden: x === 'A d a' ? 'ad-harf' : 'ad-alinmis' });
  for (let i = 1; i < ORANLAR.izleyici.enFazla; i++) assert.equal((await oda.sec(a.kod, kod(), `T${'aeiou'[i % 5]}k${'bcdfghjklmnprstvyz'[Math.floor(i / 5)]}e`, 'volkan')).ok, true, String(i)); assert.deepEqual(await oda.sec(a.kod, kod(), 'Fazla', 'volkan'), { ok: false, neden: 'dolu' });
});
test('takma ad süzgeci', () => {
  for (const x of ['Ada', 'Mert 34', 'Çağla', 'Klasik', 'Cam', 'Müzik', "Can'ın eniştesi", 'İpek', 'Boğaziçi', 'Pickup']) assert.ok('ad' in adDenetle(x), x);
  const red: [unknown, string][] = [['', 'ad-kisa'], ['a', 'ad-kisa'], ['  ', 'ad-kisa'], ['a'.repeat(17), 'ad-uzun'], [null, 'ad-harf'], [7, 'ad-harf'], ['<b>Ada</b>', 'ad-harf'], ['Ada\u202egnirts', 'ad-harf'], ['A\u200bda', 'ad-harf'], ['www.site', 'ad-harf'], ['site.com', 'ad-harf'], ['ara 05321234567', 'ad-harf'], ['12345', 'ad-harf'], ['😀😀', 'ad-harf'],
    ['0r0spu', 'ad-uygunsuz'], ['s.i.k', 'ad-harf'], ['siiiktir', 'ad-uygunsuz'], ['AMK', 'ad-uygunsuz'], ['yarr4k', 'ad-uygunsuz'], ['orospu cocugu', 'ad-uygunsuz'], ['Ferhat', 'ad-ayrilmis'], ['V0LKAN', 'ad-ayrilmis'], ['Vol kan', 'ad-ayrilmis'], ['Admin', 'ad-ayrilmis']];
  for (const [x, n] of red) assert.deepEqual(adDenetle(x), { neden: n }, String(x));
});
test('yayın süzgeci: yalnız bilinen alanlar geçer', () => {
  const y = yayinDenetle({ ...yayin(2), u: 2000, eposta: 'a@b.c', bakiye: { ferhat: 5 }, __proto__: { x: 1 } })!; assert.deepEqual(Object.keys(y.yayin).sort(), ['ad', 'b', 'ba', 'e', 'p', 's', 'sahip', 'z']); assert.deepEqual(y.mac.skor.slice(1), [2, 0]); assert.equal(yayinMaci(y.yayin)!.skor[1], 2);
  for (const v of [null, 5, [], {}, { ...yayin(1), e: [200] }, { ...yayin(1), e: [-1] }, { ...yayin(1), e: [1.5] }, { ...yayin(1), e: [{ t: 'duello', o: 1, a: 'yok', b: 'moda' }] }, { ...yayin(1), ad: ['Ferhat', 'Ferhat'] }, { ...yayin(1), ad: ['Ali', 'Volkan'] }, { ...yayin(1), sahip: 'x' }, { ...yayin(1), p: 301 }, { ...yayin(1), e: new Array(901).fill(0) }, { ...yayin(1), b: 5 }, { ...yayin(1), ev: 'yok' }, yayin(6)]) assert.equal(yayinDenetle(v), null, JSON.stringify(v)?.slice(0, 80));
});

// —— açık sunucu yolu
const sunucu = () => { const { s, oda } = kur(); let sayac = 0; const isle = izleyiciSunucusu({ saat: () => s.t, dosya: async (ad) => `/* ${ad} */`, depo: { bak: (k, b) => { sayac++; return oda.bak(k, b); }, sec: (k, b, ad, t) => oda.sec(k, b, ad, t) } }); return { s, oda, isle, say: () => sayac }; };
const iste = (yol: string, v?: unknown, ek: Record<string, string> = {}) => new Request(`https://panel.ornek${yol}`, v === undefined ? {} : { method: 'POST', body: typeof v === 'string' ? v : JSON.stringify(v), headers: { 'content-type': 'application/json', ...ek } });
test('sunucu: sayfa sıkı politikayla gelir, başka yola karışmaz', async () => {
  const { isle } = sunucu(), r = (await isle(iste('/izle'), '1'))!; assert.equal(r.status, 200); const c = r.headers.get('content-security-policy')!; assert.match(c, /default-src 'none'/); assert.match(c, /frame-ancestors 'none'/); assert.ok(!/unsafe/.test(c)); assert.equal(r.headers.get('referrer-policy'), 'no-referrer'); assert.equal(r.headers.get('set-cookie'), null);
  for (const y of ['/', '/api/dart', '/izleme', '/panel']) { const x = await isle(iste(y), '1'); assert.ok(!x || x.status === 404, y); } for (const y of ['/izle/../api', '/izle/ana.js', '/izle/oyuncu', '/izle/%2e%2e/x']) { const x = await isle(iste(y), '1'); assert.ok(!x || x.status === 404, y); }
  assert.equal((await isle(iste('/izle/bak'), '1'))!.status, 405);
});
test('sunucu: izleyici yalnız yayını görür, yazamaz', async () => {
  const { isle, oda } = sunucu(), a = await oda.ac('ferhat'), b = kod(); oda.yay(yayin(0)); assert.equal((await isle(iste('/izle/sec', { k: a.kod, b, ad: 'Ada', taraf: 'ferhat' }), '1'))!.status, 200);
  const v = await (await isle(iste('/izle/bak', { k: a.kod, b }), '1'))!.json(); assert.deepEqual(Object.keys(v).sort(), ['adlar', 'ben', 'bitti', 'kapanir', 'kilit', 'sayi', 'surum', 'yayin']); assert.deepEqual(v.ben, { ad: 'Ada', taraf: 'ferhat' });
  assert.deepEqual(await (await isle(iste('/izle/bak', { k: a.kod, b, s: v.surum }), '1'))!.json(), { surum: v.surum, degismedi: true });
  // izleyici skoru değiştiremez: böyle bir yol yok, fazladan alanlar yok sayılır
  assert.equal((await isle(iste('/izle/yay', yayin(9)), '1'))!.status, 404); await isle(iste('/izle/sec', { k: a.kod, b, ad: 'Ada', taraf: 'ferhat', yayin: yayin(9), kilit: true, i: 99 }), '1'); assert.equal((await oda.bak(a.kod))!.yayin!.e.length, 0);
});
test('sunucu: bozuk, büyük ve başka siteden gelen istekler reddedilir', async () => {
  const { isle, oda } = sunucu(), a = await oda.ac('ferhat'), b = kod();
  for (const v of ['{', '[]', '"x"', 'null', 'x'.repeat(2000), JSON.stringify({ k: a.kod, b, ad: 'a'.repeat(1500) })]) assert.equal((await isle(iste('/izle/sec', v), '1'))!.status, 400);
  assert.equal((await isle(iste('/izle/bak', { k: a.kod }, { 'content-type': 'text/plain' }), '1'))!.status, 400); assert.equal((await isle(iste('/izle/bak', { k: a.kod }, { 'sec-fetch-site': 'cross-site' }), '1'))!.status, 403);
  assert.equal((await isle(iste('/izle/sec', { k: a.kod, b, ad: '<script>', taraf: 'ferhat' }), '1'))!.status, 422); assert.equal((await isle(iste('/izle/sec', { k: a.kod, b, ad: 'Ada', taraf: 'ali' }), '1'))!.status, 400); assert.equal((await isle(iste('/izle/sec', { k: a.kod, ad: 'Ada', taraf: 'ferhat' }), '1'))!.status, 400);
});
test('sunucu: kod deneyen, sık soran ve sık ad değiştiren durdurulur', async () => {
  const { s, isle, oda } = sunucu(), a = await oda.ac('ferhat'); let son = 0; for (let i = 0; i < SINIR.yanlisKod + 3; i++) son = (await isle(iste('/izle/bak', { k: kod() }), 'kotu'))!.status; assert.equal(son, 429);
  assert.equal((await isle(iste('/izle/bak', { k: a.kod }), 'kotu'))!.status, 429, 'doğru kod da beklesin'); assert.equal((await isle(iste('/izle/bak', { k: a.kod }), 'iyi'))!.status, 200); s.t += SINIR.dakika; assert.equal((await isle(iste('/izle/bak', { k: a.kod }), 'kotu'))!.status, 200);
  const b = kod(); for (let i = 0; i < SINIR.kisi; i++) assert.equal((await isle(iste('/izle/bak', { k: a.kod, b }), 'ev'))!.status, 200); assert.equal((await isle(iste('/izle/bak', { k: a.kod, b }), 'ev'))!.status, 429); assert.equal((await isle(iste('/izle/bak', { k: a.kod, b: kod() }), 'ev'))!.status, 200, 'aynı evdeki öbür izleyici etkilenmez');
  s.t += SINIR.dakika; for (let i = 0; i < SINIR.secKisi; i++) assert.equal((await isle(iste('/izle/sec', { k: a.kod, b, ad: 'Ada', taraf: i % 2 ? 'ferhat' : 'volkan' }), 'ev'))!.status, 200); assert.equal((await isle(iste('/izle/sec', { k: a.kod, b, ad: 'Ada', taraf: 'ferhat' }), 'ev'))!.status, 429);
});
test('sunucu: kalabalıkta depo yorulmaz', async () => { const { isle, oda, say } = sunucu(), a = await oda.ac('ferhat'); await Promise.all(Array.from({ length: 80 }, () => isle(iste('/izle/bak', { k: a.kod }), 'x'))); assert.equal(say(), 1); });
test('QR: ölçü ve sabit kareler', () => { const m = qrUret('https://ornek.site/izle#AAAAAAAAAAAAAAAAAAAAAA'); assert.equal(m.length, 17 + 4 * 4); assert.ok(m[0][0] && m[6][6] && !m[1][1] && m[m.length - 8][8]); assert.throws(() => qrUret('x'.repeat(400))); });
