/** Olay toplama: süzgeç, kalıplar, sınırlar ve hava. Metinlerin hepsi uydurma sınama cümlesidir. */
import test from 'node:test'; import assert from 'node:assert/strict';
import { havadanOlay, kalipla } from '../scripts/istanbul/olay/kalip.mjs'; import { duz, taze, yasakNedeni } from '../scripts/istanbul/olay/suzgec.mjs';
import { SEMTLER, gecerli, havaCevir, isle, rssOku, sec } from '../scripts/istanbul/olay/topla.mjs';
import { ACIK_HAVA, havaDenetle, havaGorunumu, havaSaati, havaSozu } from '../src/ortak/istanbul/hava'; import { hesapla } from '../src/ortak/istanbul/kurallar';
const T = Date.UTC(2026, 11, 24, 9), SAAT = 3_600_000;
test('yasak konular hiç geçmez', () => {
  for (const [m, n] of [['Boğaz’da tanker arızası: 1 kişi öldü', 'olum'], ['Kadıköy konserinde İZDİHAM, YARALILAR var', 'yaralanma'], ['FSM Köprüsü’nde kaza, trafik durdu', 'yaralanma'], ['Haliç’te kaybolan tekne aranıyor', 'kayip'], ['Taksim’de silahlı kavga', 'saldiri'], ['İstanbul’da deprem sonrası köprü kapatıldı', 'deprem'], ['Terör alarmı: köprü kapatıldı', 'teror'], ['Belediye Başkanı festivali açtı', 'siyaset'], ['Konser davası mahkemede', 'mahkeme'], ['Köprünün kapatıldığı iddia edildi', 'belirsiz'], ['Harbiye konseri iptal edildi', 'belirsiz']] as const) assert.equal(yasakNedeni(m), n, m);
  assert.equal(yasakNedeni('Harbiye Açıkhava’da bu akşam konser var'), null);
});
test('Türkçe harf ve işaret oyunları süzgeci aşamaz', () => { for (const m of ['Köprüde PATLAMA', 'köprüde “patlama”', 'YANGIN: köprü kapatıldı', 'Yarali&nbsp;var', 'ŞEHİT cenazesi']) assert.ok(yasakNedeni(m), m); assert.equal(duz('  İĞNE—ada! '), ' igne ada '); });
test('kalıplar: yalnız emin olunan haber olaya döner', () => {
  const k = (m: string) => kalipla(m, SEMTLER)?.tur ?? null;
  assert.equal(k('15 Temmuz Şehitler Köprüsü bakım için trafiğe kapatıldı'), 'kopru'); assert.equal(k('İstanbul Boğazı gemi trafiğine kapatıldı'), 'bogaz'); assert.equal(k('İstanbul Boğazı’nda tankerin makinesi arızalandı, makine arızası giderildi'), 'tanker'); assert.equal(k('İstanbul Kadıköy ilçesinde elektrik kesintisi yapılacak'), 'elektrik'); assert.equal(k('RAMS Park’ta akşam derbi maçı'), 'mac-gunu');
  for (const m of ['Çanakkale Boğazı gemi trafiğine kapatıldı', 'Köprü trafiğe kapatıldı', 'Fatih Sultan Mehmet Köprüsü ve Galata Köprüsü kapatıldı', 'İzmir’de konser', 'Konser var', 'Kadıköy ve Taksim’de konser', 'Yunus Emre Boğaz’da anıldı mı', 'Elektrik kesintisi olacak']) assert.equal(k(m), null, m);
});
test('çıkan her olay kurallara uyar, başlığa haberin sözü ve kişi adı geçmez', () => {
  const m = ['Ünlü sanatçı Zekiye Deneme Harbiye Açıkhava konserinde sahne alacak', '15 Temmuz Şehitler Köprüsü kapatıldı, Kaptan Deneme anlattı', 'İstanbul Boğazı’nda gemi arızalandı', 'İstanbul Şişli ilçesinde su kesintisi'];
  for (const x of m) { const o = kalipla(x, SEMTLER)!; assert.ok(o, x); assert.ok(gecerli(o), x); assert.doesNotMatch(JSON.stringify(o), /Deneme|Zekiye|Kaptan/); const d = hesapla({ maclar: [], seriler: [], hamleler: [], olaylar: [{ id: 1, zaman: new Date(T).toISOString(), kaynak: 'k', ...o } as never], simdi: T + SAAT }); assert.equal(d.olaylar.length, 1, x); }
});
test('haftada en çok bir büyük, günde en çok bir küçük olay', () => {
  const b = { tur: 'kopru', boy: 'buyuk', baslik: 'b', semtler: ['ortakoy'], yuzde: 60 }, k = { tur: 'konser', boy: 'kucuk', baslik: 'k', semtler: ['harbiye'], yuzde: 130 }, z = (t: number) => new Date(t).toISOString();
  assert.deepEqual(sec([b, { ...b, baslik: 'b2' }, k, { ...k, baslik: 'k2' }], [], T).map((x: { baslik: string }) => x.baslik), ['b', 'k']); assert.equal(sec([b], [{ ...b, baslik: 'x', zaman: z(T - 6 * 24 * SAAT) }], T).length, 0); assert.equal(sec([b], [{ ...b, baslik: 'x', zaman: z(T - 8 * 24 * SAAT) }], T).length, 1); assert.equal(sec([k], [{ ...k, baslik: 'x', zaman: z(T - SAAT) }], T).length, 0); assert.equal(sec([k], [{ ...k, zaman: z(T - 2 * 24 * SAAT) }], T).length, 0);
});
test('bayat ve geleceğe yazılmış haber alınmaz', () => { assert.ok(taze(T - SAAT, T)); assert.ok(!taze(T - 40 * SAAT, T)); assert.ok(!taze(T + 2 * SAAT, T)); assert.ok(!taze(NaN, T)); });
test('baştan sona: haber ve hava → olay; örnek veri “örnek” yazar', () => {
  const xml = `<rss><item><title><![CDATA[Harbiye Açıkhava’da konser]]></title><description><b>İstanbul</b></description><pubDate>${new Date(T - SAAT).toUTCString()}</pubDate></item><item><title>Köprüde kaza</title><pubDate>${new Date(T).toUTCString()}</pubDate></item><item><title>Tarihsiz konser Harbiye Açıkhava</title></item></rss>`;
  const s = isle({ hava: null, haberler: [{ ad: 'K', site: 'https://k.test', maddeler: rssOku(xml) }] }, [], T); assert.equal(s.olaylar.length, 1); assert.equal(s.olaylar[0].tur, 'konser'); assert.equal(s.gunluk.yasak.yaralanma, 1); assert.equal(s.gunluk.bayat, 1); assert.match(isle({ hava: null, haberler: [{ ad: 'K', site: null, maddeler: rssOku(xml) }] }, [], T, true).olaylar[0].baslik, /^Örnek: /);
});
const yanit = (ek: Record<string, number>) => { const n = 72, d = (v: number) => Array(n).fill(v); return { hourly: { time: Array.from({ length: n }, (_, i) => T / 1000 - 24 * 3600 + i * 3600), cloud_cover: d(50), rain: d(0), showers: d(0), snowfall: d(0), snow_depth: d(0), visibility: d(20000), wind_speed_10m: d(10), wind_direction_10m: d(200), temperature_2m: d(9), ...Object.fromEntries(Object.entries(ek).map(([k, v]) => [k, d(v)])) } }; };
test('hava: sayılardan olay, sınır dışı veri reddedilir', () => {
  assert.equal(havadanOlay(havaCevir(yanit({}), T), T), null); assert.match(havadanOlay(havaCevir(yanit({ wind_speed_10m: 70 }), T), T)!.baslik, /Lodos/); assert.match(havadanOlay(havaCevir(yanit({ snowfall: 0.5 }), T), T)!.baslik, /kar altında/); assert.throws(() => havaCevir({ hata: 1 }, T));
  const h = havaCevir(yanit({ rain: 2, snow_depth: 0.05 }), T), s = havaSaati(havaDenetle(h), T)!; assert.ok(s); assert.match(havaSozu(s), /9° yağmurlu/); assert.ok(Math.abs(s.yerdeKar - 5) < 1e-9); for (const v of Object.values(havaGorunumu(s)).slice(0, 6)) assert.ok(v >= 0 && v <= 1); assert.equal(havaSaati(h, T + 100 * SAAT), null); assert.equal(havaDenetle({ ...h, saatler: [{ ...h.saatler[0], ruzgar: 1e9 }] }), null); assert.equal(havaDenetle({ saatler: [] }), null); assert.equal(havaDenetle(null), null); assert.ok(ACIK_HAVA.yagmur === 0);
});
