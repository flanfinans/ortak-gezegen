/** İzleyici odası: davet, seçim, kilit, kapanış; takma ad süzgeci; açık sunucu yolunda kötüye kullanım; QR. */
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import test from 'node:test';
import { izleyiciSunucusu, SINIR } from '../ev-sahibi/izleyici-sunucu';
import { ayniGun, gunYazi, planAni, saatYazi, yakinPlan, GelenGidenIzci, IzleyiciOdasi, adDenetle, gelenGidenYazi, mesajDenetle, mesajKes, yayinDenetle, yayinMaci, type Izleyen, type IzleyenKisi, type Yayin } from '../src/ortak/istanbul/izleyici';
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
test('taraf maç bitene kadar seçilir; bonusu yalnız 3. leg bitmeden seçen ve sonra değiştirmeyen getirir', async () => {
  const { oda } = kur(), a = await oda.ac('ferhat'), ada = kod(), mert = kod(), selin = kod(), can = kod(), ben = async (k: string) => (await oda.bak(a.kod, k))!.ben, tamam = { ok: true };
  assert.deepEqual(await oda.sec(a.kod, ada, 'Ada', 'volkan'), tamam); assert.deepEqual(await oda.sec(a.kod, ada, 'Ada', 'ferhat'), tamam); assert.deepEqual(await oda.sec(a.kod, mert, 'Mert', 'volkan'), tamam); assert.deepEqual((await oda.bak(a.kod, ada))!.sayi, { ferhat: 1, volkan: 1 });
  oda.yay(yayin(2)); assert.equal((await oda.bak(a.kod))!.kilit, false, '2. leg bitti: bonus daha açık'); assert.deepEqual(await oda.sec(a.kod, selin, 'Selin', 'volkan'), tamam); assert.deepEqual(await ben(selin), { ad: 'Selin', taraf: 'volkan', bonus: true });
  oda.yay(yayin(3)); assert.equal((await oda.bak(a.kod))!.kilit, true); assert.deepEqual(await oda.sec(a.kod, can, 'Can', 'ferhat'), tamam, 'geç gelen de seçer'); assert.deepEqual(await ben(can), { ad: 'Can', taraf: 'ferhat', bonus: false });
  assert.deepEqual(await oda.sec(a.kod, ada, 'Ada T', 'ferhat'), tamam); assert.equal((await ben(ada))!.bonus, true, 'yalnız adını değiştiren bonusu kaybetmez');
  assert.deepEqual(await oda.sec(a.kod, mert, 'Mert', 'ferhat'), tamam); assert.deepEqual(await ben(mert), { ad: 'Mert', taraf: 'ferhat', bonus: false }); await oda.sec(a.kod, mert, 'Mert', 'volkan'); assert.equal((await ben(mert))!.bonus, false, 'geri dönünce de gelmez');
  oda.yay(yayin(2)); assert.equal((await oda.bak(a.kod))!.kilit, true, 'tur geri alınsa da kilit kalır'); const y = oda.yay() as { sayi: unknown; bonus: unknown }; assert.deepEqual([y.sayi, y.bonus], [{ ferhat: 2, volkan: 2 }, { ferhat: 1, volkan: 1 }]);
  oda.yay(yayin(5)); assert.deepEqual(await oda.sec(a.kod, kod(), 'Efe', 'volkan'), { ok: false, neden: 'kilitli' }); assert.deepEqual(oda.secimler(T0), { i: { ferhat: 1, volkan: 1 }, a: { ferhat: ['Ada T', 'Can'], volkan: ['Mert', 'Selin'] } });
});
test('maç ortasında gelen seyirci hemen skoru görür, taraf seçer ve yazar', async () => {
  const { oda } = kur(), a = await oda.ac('ferhat'); oda.yay(yayin(4)); const k = kod(), v = (await oda.bak(a.kod, k))!; assert.equal(v.yayin!.e.length, yayin(4).e.length); assert.equal(v.ben, null); assert.equal(v.bitti, false);
  assert.equal((await oda.mesaj(a.kod, k, 'selam')).ok, false, 'önce adını ve tarafını söyler'); assert.deepEqual(await oda.sec(a.kod, k, 'Derya', 'volkan'), { ok: true }); assert.equal((await oda.mesaj(a.kod, k, 'selam')).ok, true); assert.deepEqual((await oda.bak(a.kod, kod()))!.mesaj!.l.map((m) => m.y), ['selam']);
});
test('"12 izliyor": iki sekme ve yenileme bir kişi sayılır, oyuncunun cihazı sayılmaz, çıkan düşer', async () => {
  const { isle, oda, s } = sunucu(), a = await oda.ac('ferhat'), b1 = kod(), b2 = kod(), oyuncu = kod(); oda.yay(yayin(1));
  const gor = async (b: string, ek: object = {}, ip = '1') => (await (await isle(iste('/izle/bak', { k: a.kod, b, ...ek }), ip))!.json()) as { izliyor: number }, n = async () => { s.t += 3000; return (await gor(oyuncu, { o: 1 }, '9')).izliyor; };
  await gor(b1); await gor(b1); assert.equal(await n(), 1, 'aynı kişi iki sekmede'); await gor(b2, {}, '2'); assert.equal(await n(), 2); await gor(oyuncu, { o: 1 }, '9'); assert.equal(await n(), 2, 'oyuncu sayılmaz');
  const v = (await gor(b1)) as unknown as { surum: number }; assert.deepEqual(await gor(b1, { s: v.surum }), { surum: v.surum, degismedi: true, izliyor: 2 }, 'skor değişmese de sayı gelir'); s.t += 26_000; await gor(b2, {}, '2'); assert.equal(await n(), 1, 'ses çıkmayan düşer');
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
const sunucu = () => { const { s, oda } = kur(); let sayac = 0; const isle = izleyiciSunucusu({ saat: () => s.t, dosya: async (ad) => `/* ${ad} */`, depo: { bak: (k, b) => { sayac++; return oda.bak(k, b); }, sec: (k, b, ad, t) => oda.sec(k, b, ad, t), nabiz: (k, g, c) => oda.nabiz(k, g, c) } }); return { s, oda, isle, say: () => sayac }; };
const iste = (yol: string, v?: unknown, ek: Record<string, string> = {}) => new Request(`https://panel.ornek${yol}`, v === undefined ? {} : { method: 'POST', body: typeof v === 'string' ? v : JSON.stringify(v), headers: { 'content-type': 'application/json', ...ek } });
test('sunucu: sayfa sıkı politikayla gelir, başka yola karışmaz', async () => {
  const { isle } = sunucu(), r = (await isle(iste('/izle'), '1'))!; assert.equal(r.status, 200); const c = r.headers.get('content-security-policy')!; assert.match(c, /default-src 'none'/); assert.match(c, /frame-ancestors 'none'/); assert.ok(!/unsafe/.test(c)); assert.equal(r.headers.get('referrer-policy'), 'no-referrer'); assert.equal(r.headers.get('set-cookie'), null);
  for (const y of ['/', '/api/dart', '/izleme', '/panel']) { const x = await isle(iste(y), '1'); assert.ok(!x || x.status === 404, y); } for (const y of ['/izle/../api', '/izle/ana.js', '/izle/oyuncu', '/izle/%2e%2e/x']) { const x = await isle(iste(y), '1'); assert.ok(!x || x.status === 404, y); }
  assert.equal((await isle(iste('/izle/bak'), '1'))!.status, 405);
});
test('sunucu: izleyici yalnız yayını görür, yazamaz', async () => {
  const { isle, oda } = sunucu(), a = await oda.ac('ferhat'), b = kod(); oda.yay(yayin(0)); assert.equal((await isle(iste('/izle/sec', { k: a.kod, b, ad: 'Ada', taraf: 'ferhat' }), '1'))!.status, 200);
  const v = await (await isle(iste('/izle/bak', { k: a.kod, b }), '1'))!.json(); assert.deepEqual(Object.keys(v).sort(), ['adlar', 'ben', 'bitti', 'izliyor', 'kapanir', 'kilit', 'mesaj', 'saat', 'sayi', 'surum', 'yayin']); assert.deepEqual(v.ben, { ad: 'Ada', taraf: 'ferhat', bonus: true });
  assert.deepEqual(await (await isle(iste('/izle/bak', { k: a.kod, b, s: v.surum }), '1'))!.json(), { surum: v.surum, degismedi: true, izliyor: 0 }, 'cevap 0,8 sn saklanır');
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

// —— kim izliyor (GOREV-5, bölüm 2)
test('izleyenler: gelme, kapatma, ses kesilmesi, dönüş ve maç sonu özeti', async () => {
  const { s, oda } = kur(), a = await oda.ac('ferhat'), [ada, mert, adsiz] = [kod(), kod(), kod()], z = () => { const y = oda.yay(); assert.ok(y.acik && 'izleyen' in y); return y.izleyen; }; oda.yay(yayin(0));
  await oda.sec(a.kod, ada, 'Ada', 'ferhat'); await oda.sec(a.kod, mert, 'Mert', 'volkan'); assert.equal(z().kisiler.length, 0, 'yalnız seçim yapmak izliyor demek değil');
  await oda.nabiz(a.kod, [ada, mert, adsiz], []); assert.deepEqual([z().toplam, z().enCok, z().bakan, z().kisiler.map((k) => k.burada)], [3, 3, 1, [true, true]]);
  s.t += 24_000; await oda.nabiz(a.kod, [ada], []); s.t += 2000; assert.deepEqual(z().kisiler.map((k) => k.burada), [true, false], '25 saniye ses çıkmayan çıkmış sayılır'); assert.equal(z().bakan, 0);
  s.t += 70_000; await oda.nabiz(a.kod, [ada, mert], []); assert.deepEqual(z().kisiler.map((k) => !!k.donus), [true, true]); await oda.nabiz(a.kod, [], [ada]); assert.deepEqual([z().kisiler[0].burada, z().kisiler[0].acik], [false, true]); assert.equal(z().enCok, 3);
  s.t += 1000; oda.yay(yayin(5)); assert.deepEqual(z().kaldi, ['Mert']); assert.equal(JSON.stringify(await oda.bak(a.kod, ada)).includes('izleyen'), false, 'izleyici listeyi görmez');
});
test('gelen giden yazısı: telefonunu kısa süre kilitleyen için çıkmaz, toplu gelen tek satır', () => {
  const izci = new GelenGidenIzci(), k = (n: number, ek: Partial<IzleyenKisi> = {}): IzleyenKisi => ({ n, ad: `K${n}`, taraf: 'ferhat', geldi: 0, donus: null, son: 0, burada: true, acik: false, ...ek }), z = (simdi: number, ...kisiler: IzleyenKisi[]): Izleyen => ({ simdi, toplam: 9, enCok: 9, bakan: 0, kisiler, kaldi: null }), bos = { geldi: [], dondu: [], cikti: [] };
  assert.deepEqual(izci.bak(z(0, k(1))), bos, 'ekran açıldığında içeride olan yazılmaz'); assert.deepEqual(izci.bak(z(1, k(1), k(2), k(3))).geldi, ['K2', 'K3']);
  assert.deepEqual(izci.bak(z(30_000, k(1, { burada: false }))), bos); assert.deepEqual(izci.bak(z(40_000, k(1))), bos, 'kısa kilitlenme'); assert.deepEqual(izci.bak(z(61_000, k(1, { burada: false }))).cikti, ['K1']); assert.deepEqual(izci.bak(z(90_000, k(1, { donus: 90_000 }))).dondu, ['K1']);
  assert.deepEqual(izci.bak(z(100_000, k(2, { burada: false, acik: true, son: 98_000 }))), bos, 'yenilenen sayfa için bir an beklenir'); assert.deepEqual(izci.bak(z(105_000, k(2, { burada: false, acik: true, son: 98_000 }))).cikti, ['K2']); assert.deepEqual(izci.bak(z(110_000, k(2))), bos, '60 saniyeden kısa ayrılıktan dönüş yazılmaz');
  assert.equal(gelenGidenYazi('geldi', ['Ada']), 'Ada izliyor'); assert.equal(gelenGidenYazi('geldi', ['Ada', 'Can', 'Ece']), 'Ada ve 2 kişi izliyor'); assert.equal(gelenGidenYazi('cikti', ['Ada']), 'Ada çıktı');
});
test('sunucu: görülme seyrek yazılır, sahte çıkış sayılmaz, çıkış sınırı var', async () => {
  const { s, oda } = kur(), nab: [string[], string[]][] = [], isle = izleyiciSunucusu({ saat: () => s.t, dosya: async () => '', depo: { bak: (k, b) => oda.bak(k, b), sec: (k, b, ad, t) => oda.sec(k, b, ad, t), nabiz: async (k, g, c) => { nab.push([g, c]); return oda.nabiz(k, g, c); } } }), a = await oda.ac('ferhat'), l = Array.from({ length: 50 }, kod);
  for (let i = 0; i < 60; i++) { for (const [j, b] of l.entries()) if (i % 4 === j % 4) await isle(iste('/izle/bak', { k: a.kod, b }), `ev${j % 5}`); s.t += 1000; }
  const kez = new Map<string, number>(); for (const [g] of nab) for (const b of g) kez.set(b, (kez.get(b) ?? 0) + 1); assert.equal(kez.size, 50); assert.ok(Math.max(...kez.values()) <= 6, 'kişi başına 10 saniyede en çok bir'); assert.ok(nab.length <= 31, `60 saniyede ${nab.length} yazma`);
  const n = nab.length; await isle(iste('/izle/cik', { k: a.kod, b: kod() }), 'kotu'); assert.equal(nab.length, n, 'hiç gelmemiş biri çıkamaz'); await isle(iste('/izle/cik', { k: a.kod, b: l[0] }), 'ev0'); assert.deepEqual(nab.at(-1)![1], [l[0]]);
  let son = 0; for (let i = 0; i < SINIR.cikKisi + 1; i++) son = (await isle(iste('/izle/cik', { k: a.kod, b: l[1] }), 'ev1'))!.status; assert.equal(son, 429); assert.equal((await isle(iste('/izle/cik', { k: a.kod, b: l[2] }, { 'sec-fetch-site': 'cross-site' }), 'ev2'))!.status, 403);
});

test('ileri tarihli davetiye: günü gelince aynı bağlantı maçı gösterir, bırakılan maçta ölmez', async () => {
  const { s, oda } = kur(), p = oda.planEkle('ferhat', T0 + 48 * SAAT, true), b = await oda.bak(p.kod); assert.equal(b?.plan, true); assert.equal(b?.saat, T0 + 48 * SAAT); assert.equal(b?.yayin, null);
  const bu = await oda.ac('ferhat'); oda.yay(yayin(0)); assert.equal((await oda.bak(p.kod))?.plan, true, 'arada oynanan maç planı etkilemez'); assert.equal(await oda.planBasla(p.id), null, 'günü gelmedi'); oda.iptal(); assert.equal(await oda.bak(bu.kod), null); assert.ok(await oda.bak(p.kod));
  s.t = T0 + 47 * SAAT; const d = await oda.planBasla(p.id); assert.equal(d?.final, true); assert.equal(d?.kod, p.kod); const y = await oda.bak(p.kod); assert.equal(y?.plan, undefined); assert.notEqual(y?.surum, b?.surum); assert.equal(oda.planListe().length, 0);
  const m = { b: s.t, z: s.t }; assert.equal(oda.yay(yayin(0, m)).acik, true); assert.equal(oda.planBeklet(), true); assert.equal((await oda.bak(p.kod))?.yayin, null); assert.equal(oda.yay(yayin(0, { b: s.t + 60_000, z: s.t + 60_000 })).acik, true, 'sonraki maça bağlanır');
  const q = oda.planEkle('volkan', s.t + SAAT, false); s.t += 8 * SAAT; assert.equal(await oda.bak(q.kod), null, 'oynanmayan plan 6 saat sonra kapanır');
});
test('ileri tarih yazıları İstanbul saatiyle; maç başlarken en yakın plan bağlanır', () => {
  const an = planAni('2026-12-27', '21:00')!; assert.equal(an, Date.UTC(2026, 11, 27, 18)); assert.equal(gunYazi(an), '27 Aralık Pazar'); assert.equal(saatYazi(an), '21.00'); assert.equal(saatYazi(planAni('2027-01-01', '00:05')!), '00.05'); for (const [g, t] of [['', '21:00'], ['2026-12-27', ''], ['27.12.2026', '21:00'], ['2026-13-40', '21:00']]) assert.equal(planAni(g, t), null);
  assert.equal(ayniGun(an, an + 2 * SAAT), true); assert.equal(ayniGun(an, an + 4 * SAAT), false); const l = [{ saat: an }, { saat: an + 24 * SAAT }]; assert.equal(yakinPlan(l, an - SAAT), l[0]); assert.equal(yakinPlan(l, an + 5 * SAAT), l[0]); assert.equal(yakinPlan(l, an + 23 * SAAT), l[1]); assert.equal(yakinPlan(l, an + 12 * SAAT), null);
});
test('seyirci sayfası: arada silinen mesaj varsa duranların listesi gider, yoksa gitmez', async () => {
  const kod = 'A'.repeat(21) + 'A'; let l = [4, 5, 6].map((no) => ({ no, ad: 'Ada', t: 'ferhat' as const, y: `m${no}`, yas: 100 }));
  let t = 0; const isle = izleyiciSunucusu({ saat: () => (t += 5000), depo: { bak: async () => ({ surum: 1, yayin: null, kilit: false, bitti: false, kapanir: 0, sayi: { ferhat: 0, volkan: 0 }, adlar: null, ben: null, mesaj: { kapali: false, l } }) } as never, dosya: async () => null } as never);
  const bak = async (v: object) => (await (await isle(new Request('http://x/izle/bak', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ k: kod, s: 1, t: 0, ...v }) }), '1.1.1.1'))!.json()) as { mesaj?: { l: { no: number }[]; duran?: number[] } };
  assert.deepEqual((await bak({ m: 0, h: 0 })).mesaj!.l.map((x) => x.no), [4, 5, 6]); assert.equal((await bak({ m: 6, h: 15 })).mesaj, undefined, 'değişiklik yok'); assert.equal((await bak({ m: 0, h: 0 })).mesaj!.duran, undefined);
  l = l.filter((x) => x.no !== 5); assert.deepEqual((await bak({ m: 6, h: 15 })).mesaj, { kapali: false, l: [], duran: [4, 6] }, 'silinen sayfadan kalkar'); assert.equal((await bak({ m: 6, h: 10 })).mesaj, undefined);
});
test('seyirciye süren turun okları: bozuğu yalnız düşer, geride kalan panel yenisinin üstüne yazmaz', async () => {
  const iyi = { k: 1 as const, l: ['T20', '5'], p: 65, y: [[3, 605], [-310, 700]] as [number, number][] }, gecen = (ek: object) => yayinDenetle(yayin(1, ek as Partial<Yayin>))!.yayin;
  assert.deepEqual(gecen({ ok: { ...iyi, gizli: 'x' }, v: 7 }).ok, iyi); assert.equal(gecen({ v: 7 }).v, 7); assert.deepEqual(gecen({ ok: { ...iyi, l: ['T20', null], y: [[1, 2], null] } }).ok, { ...iyi, l: ['T20', null], y: [[1, 2], null] });
  for (const y of [null, 5, [], [[3, 605]], [[3, 605], [1.5, 2]], [[3, 605], [1501, 0]], [[3, 605], ['1', 2]], [null, null]]) assert.deepEqual(gecen({ ok: { ...iyi, y } }).ok, { k: 1, l: ['T20', '5'], p: 65 }, JSON.stringify(y));
  for (const ok of [null, 5, 'x', [], {}, { ...iyi, k: 3 }, { ...iyi, l: [] }, { ...iyi, l: ['1', '1', '1', '1'] }, { ...iyi, l: ['T21'] }, { ...iyi, l: ['<b>'] }, { ...iyi, p: 181 }]) assert.equal(gecen({ ok }).ok, undefined, JSON.stringify(ok));
  for (const v of [-1, 1.5, '7', null, 3e9]) assert.equal(gecen({ v }).v, undefined);
  const { oda } = kur(), a = await oda.ac('ferhat'), gor = async () => ((await oda.bak(a.kod)) as { yayin: Yayin }).yayin; oda.yay(yayin(1, { v: 9, ok: iyi })); assert.equal((await gor()).ok?.p, 65); oda.yay(yayin(1, { v: 8, ok: { ...iyi, p: 60, l: ['T20'], y: undefined } })); assert.equal((await gor()).ok?.p, 65, 'geride kalan panel yazamaz');
  oda.yay(yayin(1, { v: 10 })); assert.equal((await gor()).ok, undefined, 'sıra değişince oklar kalkar'); oda.yay(yayin(1, { ok: iyi })); assert.equal((await gor()).ok?.p, 65, 'sürümsüz eski panel yazar');
});
test('seyirci mesajı: 120 harf ve emoji serbest; küfür, bağlantı, telefon, e-posta emojiyle de geçmez', () => {
  const gecer = (y: string) => { const c = mesajDenetle(y); return 'y' in c ? c.y : c.neden; };
  for (const y of ['x'.repeat(120), '😂'.repeat(120), '😀', '🎯🔥 Haydi Ferhat!', '👨‍👩‍👧 geldik', '👏🏽 bravo', '🇹🇷', '❤️', '3️⃣ ok kaldı', 'Son ok🎯son şans', 'Fizik eksiktir']) assert.equal(gecer(y), y); assert.equal(gecer('  Haydi \n Volkan  '), 'Haydi Volkan');
  for (const [y, n] of [['', 'bos'], ['x'.repeat(121), 'uzun'], ['😂'.repeat(121), 'uzun'], ['site.com', 'baglanti'], ['site.😀com', 'baglanti'], ['www😀.site', 'baglanti'], ['a@b.c', 'baglanti'], ['a🎯@🎯b', 'baglanti'], ['0532 123 45 67', 'baglanti'], ['0532🎯123🎯45🎯67', 'baglanti'], ['0️⃣5️⃣3️⃣2️⃣1️⃣2️⃣3️⃣4️⃣', 'baglanti'], ['siktir git', 'uygunsuz'], ['s😀i😀k😀t😀i😀r', 'uygunsuz'], ['si😀ktir', 'uygunsuz'], ['😀orospu😀', 'uygunsuz'], ['göt 🎯', 'uygunsuz'], ['🖕🏽', 'uygunsuz'], ['日本', 'harf'], ['a\u200Bb', 'harf'], ['\u200D', 'harf'], ['<b>', 'harf']] as const) assert.equal(gecer(y), n, y);
  assert.equal([...mesajKes('😀'.repeat(200))].length, 120);
});
