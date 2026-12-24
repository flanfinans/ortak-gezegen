/** Maç içi düello yalnız 3-3 ve 4-4'te açılır; haritadaki hava ile yazısı ayrışmaz. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { firsatOner, macHesapla, simTur, type MacOlayi, type No } from '../src/ortak/istanbul/mac';
import { hesapla } from '../src/ortak/istanbul/kurallar';
import { ACIK_HAVA, sahneHavasi, type HavaSaat } from '../src/ortak/istanbul/hava';
import { esitligeGetir } from '../src/istanbul/mac/esitlik';
import { denemeVerisi } from '../deneme/veri';

const bas = (baslayan: No): MacOlayi => ({ tur: 'mac-basladi', zaman: 1_800_000_000_000, oyuncular: ['Ferhat', 'Volkan'], baslayan, puan: 501 });
test('maç içi düello: 0-0 dahil hiçbir başka skorda önerilmez, yalnız 3-3 ve 4-4', () => {
  const durum = hesapla(denemeVerisi(1_800_000_000_000)); let t = 5; const r = () => { t = (t * 48271) % 2147483647; return t / 2147483647; }, gorulen = new Map<string, Set<string>>();
  for (let i = 0; i < 400; i++) {
    const l: MacOlayi[] = [bas(((i % 2) + 1) as No)]; let d = macHesapla(l);
    while (!d.kazanan) {
      const o = firsatOner(d, durum, []), s = `${d.skor[1]}-${d.skor[2]}`; if (!gorulen.has(s)) gorulen.set(s, new Set()); if (o) { gorulen.get(s)!.add(o.firsat.t); assert.equal(d.oyunlar.at(-1)!.turlar.length, 0, 'oyun başladıktan sonra teklif açılmaz'); }
      const a = simTur(d.kalan[d.sira], 0.9, r); l.push({ tur: 'atis', zaman: 1, oyuncu: d.sira, puan: a.puan }); if (a.ok) l.push({ tur: 'oyun-bitti', zaman: 1, oyuncu: d.sira, ok: a.ok }); d = macHesapla(l);
    }
  }
  for (const [s, n] of gorulen) assert.equal(n.has('duello'), s === '3-3' || s === '4-4', s);
  for (const s of ['0-0', '1-1', '2-2', '3-3', '4-4']) assert.ok(gorulen.has(s), s); assert.equal(gorulen.get('0-0')!.size, 0);
});
test('deneme düğmesi: maçı kurala uyan ilk eşitliğe getirir, teklifi asıl akış açar', () => {
  const durum = hesapla(denemeVerisi(1_800_000_000_000)); let l: MacOlayi[] = [bas(1), { tur: 'atis', zaman: 1, oyuncu: 1, puan: 60 }];
  for (const h of [3, 4]) { l = esitligeGetir(l)!; const d = macHesapla(l); assert.deepEqual([d.skor[1], d.skor[2]], [h, h]); assert.equal(firsatOner(d, durum, [])?.firsat.t, 'duello'); }
  assert.equal(esitligeGetir(l), null); assert.equal(esitligeGetir([]), null);
});
test('hava: sahnede ne varsa yazı onu söyler', () => {
  const s: HavaSaat = { t: 1, bulut: 45, yagmur: 0, kar: 0, yerdeKar: 0, gorus: 16000, ruzgar: 18, yon: 30, derece: 9 };
  const kar = sahneHavasi(s, 'örnek veri', true, 'kar')!; assert.ok(kar.gorunum.kar > 0.5 && kar.gorunum.ortu > 0.5); assert.match(kar.yazi, /-1° kar yağışlı/); assert.match(kar.alt, /Deneme/);
  const g = sahneHavasi(s, 'örnek veri', true)!; assert.equal(g.gorunum.kar, 0); assert.equal(g.yazi, '9° parçalı bulutlu'); assert.equal(g.alt, 'Hava: örnek veri');
  const a = sahneHavasi(s, 'örnek veri', false)!; assert.deepEqual(a.gorunum, ACIK_HAVA); assert.equal(a.yazi, 'Açık hava'); assert.match(a.alt, /Gerçekte 9°/); assert.equal(sahneHavasi(null, '', true), null); assert.ok(sahneHavasi(null, '', true, 'kar'));
});
