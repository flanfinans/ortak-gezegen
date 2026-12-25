/** Maç başı ekranının saf hesapları, ekler; haritadaki hava ile yazısı ayrışmaz. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { macHesapla, type MacOlayi, type No } from '../src/ortak/istanbul/mac';
import { SEMTLER, bosOtel, hesapla, teklifDene, type Baslik, type Taraf } from '../src/ortak/istanbul/kurallar';
import type { Teklif } from '../src/ortak/istanbul/dokum';
import { istenebilir, karsiliklar, kazanirsan, legIsleri, legNeIcin, ozelSozu, teklifSozu, yayinLegleri } from '../src/istanbul/mac/bas';
import { ekli } from '../src/istanbul/arayuz/ekler';
import { ACIK_HAVA, sahneHavasi, type HavaSaat } from '../src/ortak/istanbul/hava';
import { legeGetir } from '../src/istanbul/mac/esitlik';
import { denemeVerisi } from '../deneme/veri';

const bas = (baslayan: No): MacOlayi => ({ tur: 'mac-basladi', zaman: 1_800_000_000_000, oyuncular: ['Ferhat', 'Volkan'], baslayan, puan: 501 });
test('deneme düğmesi: maçı kurala uyan atışlarla istenen legin başına getirir', () => { let l: MacOlayi[] = [bas(1), { tur: 'atis', zaman: 1, oyuncu: 1, puan: 60 }]; for (const h of [1, 3, 4]) { l = legeGetir(l, h)!; const d = macHesapla(l); assert.equal(d.skor[1] + d.skor[2], h); assert.equal(d.oyunlar.at(-1)!.turlar.length, 0); } assert.equal(legeGetir(l, 4), null); assert.equal(legeGetir([], 2), null); });
const durum = hesapla(denemeVerisi(1_800_000_000_000)), BL = (o: Partial<Baslik>): Baslik => ({ buyuk: null, ozel: null, ...o });
test('maç başı: önerilen istek ve karşılıklar kurala uyar', () => {
  for (const k of ['ferhat', 'volkan'] as Taraf[]) { const l = istenebilir(durum, k); assert.ok(l.length > 5); for (const a of l) { const c = karsiliklar(durum, k, a); assert.ok(c.length); for (const b of c) assert.equal(teklifDene(durum, { k, o: 0, a, b }, [], null), null, `${a} ${b}`); assert.match(kazanirsan(durum, k, a, false), /^Kazanırsa .+\.$/); } }
});
test('legler ne için: itiraz edilen ve kartla reddedilen teklif düşer; izleyiciye akçe gitmez', () => {
  const k = 'ferhat' as Taraf, a = istenebilir(durum, k)[0], t: Teklif = { k, o: 1, a, b: karsiliklar(durum, k, a)[0] }, bos = SEMTLER.find((s) => bosOtel(durum, s) >= 2 && !durum.semtler[s.id].sahip)!.id, bl = BL({ ozel: { leg: 3, tur: 'bos', semt: bos } }), acik = { ...durum, itirazli: { ferhat: false, volkan: false } };
  let l = legIsleri(acik, bl, { t: [t] }); assert.deepEqual(l.map((x) => x?.ne ?? null), [null, 'duello', null, 'bos', null]); assert.deepEqual(yayinLegleri(l), [[1, a, a], [3, bos, null]]); assert.match(legNeIcin(l[3]!), /2 bina$/); assert.match(teklifSozu(t), /^Ferhat 2\. leg’de .+ istiyor\. Kaybederse .+ verir\.$/);
  l = legIsleri(acik, bl, { t: [{ ...t, r: 1 }] }); assert.equal(l[1], null); l = legIsleri({ ...acik, itirazli: { ferhat: true, volkan: false } }, bl, { t: [{ ...t, r: 1 }] }); assert.equal(l[1]?.ne, 'duello', 'üst üste ikinci itiraz sayılmaz'); assert.equal(ozelSozu(durum, bl.ozel!, false).metin, 'Leg’i alana bedava, kaybeden bir şey vermez.');
});
test('Türkçe ekler', () => { for (const [ad, e, s] of [['Moda', 'da', 'Moda’da'], ['Beşiktaş', 'da', 'Beşiktaş’ta'], ['Bebek', 'dan', 'Bebek’ten'], ['Kadıköy', 'daki', 'Kadıköy’deki'], ['Üsküdar', 'a', 'Üsküdar’a'], ['Balmumcu', 'a', 'Balmumcu’ya'], ['Galata Köprüsü', 'da', 'Galata Köprüsü’nde']] as const) assert.equal(ekli(ad, e), s); });
test('hava: sahnede ne varsa yazı onu söyler', () => {
  const s: HavaSaat = { t: 1, bulut: 45, yagmur: 0, kar: 0, yerdeKar: 0, gorus: 16000, ruzgar: 18, yon: 30, derece: 9 };
  const kar = sahneHavasi(s, 'örnek veri', true, 'kar')!; assert.ok(kar.gorunum.kar > 0.5 && kar.gorunum.ortu > 0.5); assert.match(kar.yazi, /-1° kar yağışlı/); assert.match(kar.alt, /Deneme/);
  const g = sahneHavasi(s, 'örnek veri', true)!; assert.equal(g.gorunum.kar, 0); assert.equal(g.yazi, '9° parçalı bulutlu'); assert.equal(g.alt, 'Hava: örnek veri');
  const a = sahneHavasi(s, 'örnek veri', false)!; assert.deepEqual(a.gorunum, ACIK_HAVA); assert.equal(a.yazi, 'Açık hava'); assert.match(a.alt, /Gerçekte 9°/); assert.equal(sahneHavasi(null, '', true), null); assert.ok(sahneHavasi(null, '', true, 'kar'));
});
