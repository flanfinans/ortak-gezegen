/**
 * İstanbul oyununun kural testleri (src/ortak/istanbul/kurallar.ts). Çalıştırma: npm test
 * Testler küçük bir örnek semt listesiyle yapılır: her grupta az semt var, sınır durumları kolay kurulur.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ORANLAR, an, bosGrup, duelloSecenekleri, hamleDene, hesapla, kapmaSiniri, kiraToplami, kilitli, odulSecenekleri, rakip,
  type Durum, type Girdi, type Hamle, type HamleTur, type Oranlar, type SemtTanim, type SimgeTanim, type Taraf,
} from '../src/ortak/istanbul/kurallar';

const semt = (id: string, grup: 1 | 2 | 3 | 4 | 5): SemtTanim => ({ id, ad: id, ilce: 'Deneme', grup });
const SEMT = [
  semt('a1', 1), semt('a2', 1), semt('a3', 1), semt('b1', 2), semt('b2', 2), semt('c1', 3), semt('c2', 3),
  semt('d1', 4), semt('d2', 4), semt('e1', 5), semt('e2', 5),
];
const SIMGE: SimgeTanim[] = [{ id: 'galata', ad: 'Galata' }, { id: 'kiz', ad: 'Kız Kulesi' }];
const ORAN: Oranlar = { ...ORANLAR, baslangic: '2027-01-01T00:00:00+03:00' };
const TEMEL = Date.parse('2027-01-02T10:00:00Z');
const iso = (dk: number) => new Date(TEMEL + dk * 60_000).toISOString();

/** Olayları zaman sırasıyla kurar; her çağrı saati ilerletir */
class Oyun {
  g: Girdi = { maclar: [], seriler: [], hamleler: [] };
  dk = 0;
  no = 0;
  semtler = SEMT;
  oran = ORAN;
  /** 20 dakikalık maç; kaybedenSkor 0–4 */
  mac(kazanan: Taraf, kaybedenSkor = 4, ek: { seriId?: string | null; oyuncu1?: string; oyuncu2?: string; silindi?: boolean } = {}) {
    const bas = this.dk, bit = bas + 20; this.dk = bit + 10;
    const id = `m${this.g.maclar.length + 1}`;
    const o1 = ek.oyuncu1 ?? 'Ferhat', o2 = ek.oyuncu2 ?? 'Volkan', k1 = kazanan === 'ferhat';
    this.g.maclar.push({
      id, seriId: ek.seriId ?? null, oyuncu1: o1, oyuncu2: o2, skor1: k1 ? 5 : kaybedenSkor, skor2: k1 ? kaybedenSkor : 5,
      kazanan: k1 ? o1 : o2, baslangic: iso(bas), bitis: iso(bit), silindi: ek.silindi ?? false,
    });
    return id;
  }
  h(tur: HamleTur, kim: Taraf, ek: Partial<Hamle> = {}) {
    const h: Hamle = { id: ++this.no, tur, kim, zaman: iso(this.dk), ...ek };
    this.dk += 1;
    this.g.hamleler.push(h);
    return h.id;
  }
  semt(kim: Taraf, hedef: string, s: string) { return this.h('semt', kim, { hedef, semt: s }); }
  otel(kim: Taraf, hedef: string, s: string) { return this.h('otel', kim, { hedef, semt: s }); }
  duello(kim: Taraf, istenen: string, konan: string) { return this.h('duello', kim, { semt: istenen, konan }); }
  /** Maç kazanır ve semti alır */
  al(kim: Taraf, s: string) {
    const g = this.semtler.find((x) => x.id === s)!.grup;
    const m = this.mac(kim, 5 - g);
    this.semt(kim, m, s);
    return m;
  }
  d(): Durum { return hesapla(this.g, this.semtler, SIMGE, this.oran); }
  neden(id: number) { return this.d().reddedilen.find((r) => r.id === id)?.neden ?? null; }
  dene(h: Omit<Hamle, 'id' | 'zaman'> & { zaman?: string }) { return hamleDene(this.g, { zaman: iso(this.dk), ...h }, this.semtler, SIMGE, this.oran); }
  sil(macId: string, silindi = true) { this.g.maclar.find((m) => m.id === macId)!.silindi = silindi; }
}
const durum = (d: Durum, s: string) => d.semtler[s];

// ------------------------------------------------------------------ skor → ödül
for (const [kaybeden, grup, otel] of [[4, 1, 1], [3, 2, 1], [2, 3, 2], [1, 4, 2], [0, 5, 3]] as const) {
  test(`5-${kaybeden} galibiyet ${grup}. grup semt ya da ${otel} otel hakkı verir`, () => {
    const o = new Oyun();
    const m = o.mac('ferhat', kaybeden);
    const hak = o.d().haklar[0];
    assert.ok(hak.tur === 'odul');
    assert.deepEqual([hak.macId, hak.kim, hak.fark, hak.grup, hak.otel], [m, 'ferhat', 5 - kaybeden, grup, otel]);
    const s = odulSecenekleri(o.d(), hak, SEMT, ORAN);
    assert.equal(s.grup, grup);
    assert.deepEqual(s.semtler, SEMT.filter((x) => x.grup === grup).map((x) => x.id));
  });
}

test('seçilen semt bütün otelleriyle kazananın olur ve hak kapanır', () => {
  const o = new Oyun();
  o.al('volkan', 'c1');
  assert.deepEqual(durum(o.d(), 'c1'), { sahip: 'volkan', kapilan: 0 });
  assert.equal(o.d().haklar.length, 0);
});

test('ödül grubundan başka bir gruptan semt alınamaz', () => {
  const o = new Oyun();
  const m = o.mac('ferhat', 2);
  assert.equal(o.neden(o.semt('ferhat', m, 'b1')), 'grup-uymuyor');
  assert.equal(o.neden(o.semt('ferhat', m, 'd1')), 'grup-uymuyor');
});

test('grupta boş semt kalmayınca ödül bir alt gruba iner', () => {
  const o = new Oyun();
  o.al('ferhat', 'e1'); o.al('volkan', 'e2');
  const m = o.mac('ferhat', 0);
  assert.equal(bosGrup(o.d(), 5, SEMT), 4);
  assert.equal(o.neden(o.semt('ferhat', m, 'e2')), 'semt-dolu');
  assert.equal(o.neden(o.semt('ferhat', m, 'c1')), 'grup-uymuyor');
  o.semt('ferhat', m, 'd1');
  assert.equal(durum(o.d(), 'd1').sahip, 'ferhat');
});

test('grup tükenme zinciri: 5, 4, 3, 2 dolunca 5-0 birinci gruba kadar iner', () => {
  const o = new Oyun();
  for (const s of ['e1', 'e2', 'd1', 'd2', 'c1', 'c2', 'b1', 'b2']) o.al('volkan', s);
  const m = o.mac('ferhat', 0);
  const hak = o.d().haklar.find((x) => x.tur === 'odul' && x.macId === m)!;
  assert.ok(hak.tur === 'odul');
  const sec = odulSecenekleri(o.d(), hak, SEMT, ORAN);
  assert.equal(sec.grup, 1);
  assert.deepEqual(sec.semtler, ['a1', 'a2', 'a3']);
  o.semt('ferhat', m, 'a2');
  assert.equal(durum(o.d(), 'a2').sahip, 'ferhat');
});

test('hiç boş semt kalmayınca yeni semt seçeneği olmaz, otel hakkı sürer', () => {
  const o = new Oyun();
  for (const s of SEMT) o.al('volkan', s.id);
  const m = o.mac('ferhat', 4);
  const hak = o.d().haklar.find((x) => x.tur === 'odul' && x.macId === m)!;
  assert.ok(hak.tur === 'odul');
  const sec = odulSecenekleri(o.d(), hak, SEMT, ORAN);
  assert.equal(sec.grup, 0);
  assert.deepEqual(sec.semtler, []);
  assert.deepEqual(sec.oteller.map((x) => x.id), ['a1', 'a2', 'a3']);
});

test('hiç seçenek yoksa (rakibin semti yok, boş semt yok) hak beklemede kalır', () => {
  const o = new Oyun();
  o.semtler = [semt('a1', 1), semt('a2', 1)];
  o.al('ferhat', 'a1'); o.al('ferhat', 'a2');
  const m = o.mac('ferhat', 4);
  const hak = o.d().haklar[0];
  assert.ok(hak.tur === 'odul');
  const sec = odulSecenekleri(o.d(), hak, o.semtler, ORAN);
  assert.deepEqual([sec.grup, sec.semtler, sec.oteller], [0, [], []]);
  assert.equal(o.neden(o.otel('ferhat', m, 'a1')), 'otel-kalmadi');
  assert.equal(o.d().haklar.length, 1);
});

test('ödülü yalnızca maçı kazanan seçebilir', () => {
  const o = new Oyun();
  const m = o.mac('ferhat', 4);
  assert.equal(o.neden(o.semt('volkan', m, 'a1')), 'kazanan-degil');
});

test('olmayan maç ve olmayan semt reddedilir', () => {
  const o = new Oyun();
  const m = o.mac('ferhat', 4);
  assert.equal(o.neden(o.semt('ferhat', 'yok', 'a1')), 'mac-yok');
  assert.equal(o.neden(o.semt('ferhat', m, 'yok')), 'semt-yok');
});

test('aynı maçın ödülü için ikinci kayıt sayılmaz', () => {
  const o = new Oyun();
  const m = o.mac('ferhat', 4);
  o.semt('ferhat', m, 'a1');
  const ikinci = o.semt('ferhat', m, 'a2');
  assert.equal(o.neden(ikinci), 'odul-alinmis');
  assert.equal(durum(o.d(), 'a2').sahip, null);
});

// ------------------------------------------------------------------ otel kapma
test('rakibin semtinden kapılan otel semti el değiştirtmez, kirası kapana gider', () => {
  const o = new Oyun();
  o.al('volkan', 'c1');
  const m = o.mac('ferhat', 3); // 2. grup: c1 (3. grup) alınamaz
  assert.equal(o.neden(o.otel('ferhat', m, 'c1')), 'grup-uymuyor');
  const m2 = o.mac('ferhat', 2); // 3. grup, 2 otel
  o.otel('ferhat', m2, 'c1');
  assert.deepEqual(durum(o.d(), 'c1'), { sahip: 'volkan', kapilan: 2 });
  assert.equal(kiraToplami(o.d(), 'ferhat', SEMT, ORAN), 2 * 40);
  assert.equal(kiraToplami(o.d(), 'volkan', SEMT, ORAN), 6 * 40);
});

test('otel aynı gruptan ve alt gruptan kapılabilir', () => {
  const o = new Oyun();
  o.al('volkan', 'a1'); o.al('volkan', 'e1');
  const m = o.mac('ferhat', 0); // 5. grup, 3 otel
  const hak = o.d().haklar.find((x) => x.tur === 'odul' && x.macId === m)!;
  assert.ok(hak.tur === 'odul');
  assert.deepEqual(odulSecenekleri(o.d(), hak, SEMT, ORAN).oteller, [{ id: 'a1', adet: 2, geri: false }, { id: 'e1', adet: 3, geri: false }]);
});

test('bir semtteki otellerin en fazla yarısı kapılabilir', () => {
  const o = new Oyun();
  o.al('volkan', 'e1');
  for (let i = 0; i < 2; i++) o.otel('ferhat', o.mac('ferhat', 0), 'e1'); // 3 + 3
  assert.equal(durum(o.d(), 'e1').kapilan, kapmaSiniri(SEMT.find((s) => s.id === 'e1')!, ORAN));
  assert.equal(durum(o.d(), 'e1').kapilan, 6);
  assert.equal(o.neden(o.otel('ferhat', o.mac('ferhat', 0), 'e1')), 'otel-kalmadi');
});

test('3 otel hakkı varken 2 kalmışsa 2 otel alınır ve hak biter', () => {
  const o = new Oyun();
  o.al('volkan', 'd1'); // 10 otel, sınır 5
  o.otel('ferhat', o.mac('ferhat', 0), 'd1'); // 3
  const m = o.mac('ferhat', 0);
  o.otel('ferhat', m, 'd1');
  assert.equal(durum(o.d(), 'd1').kapilan, 5);
  assert.equal(o.d().haklar.length, 0);
  const olay = o.d().olaylar.filter((x) => x.tur === 'otel').at(-1)!;
  assert.equal(olay.tur === 'otel' && olay.adet, 2);
});

test('semt sahibi kapılan otellerini geri alabilir', () => {
  const o = new Oyun();
  o.al('volkan', 'c1');
  o.otel('ferhat', o.mac('ferhat', 2), 'c1');
  const m = o.mac('volkan', 2);
  o.otel('volkan', m, 'c1');
  assert.deepEqual(durum(o.d(), 'c1'), { sahip: 'volkan', kapilan: 0 });
  const olay = o.d().olaylar.at(-1)!;
  assert.ok(olay.tur === 'otel' && olay.geri && olay.adet === 2);
});

test('geri almada da skorun otel sayısı ve grup sınırı geçerlidir', () => {
  const o = new Oyun();
  o.al('volkan', 'c1');
  o.otel('ferhat', o.mac('ferhat', 2), 'c1'); // 2 kapıldı
  assert.equal(o.neden(o.otel('volkan', o.mac('volkan', 3), 'c1')), 'grup-uymuyor');
  const m = o.mac('volkan', 4); // 1. grup: c1 için yetmez
  assert.equal(o.neden(o.otel('volkan', m, 'c1')), 'grup-uymuyor');
});

test('kapılmış oteli olmayan kendi semtinden otel alınamaz', () => {
  const o = new Oyun();
  o.al('ferhat', 'a1');
  assert.equal(o.neden(o.otel('ferhat', o.mac('ferhat', 4), 'a1')), 'otel-kalmadi');
});

test('sahipsiz semtten otel kapılamaz', () => {
  const o = new Oyun();
  assert.equal(o.neden(o.otel('ferhat', o.mac('ferhat', 4), 'a1')), 'rakibin-degil');
});

// ------------------------------------------------------------------ kira
test('kira maçtan sonra kaybedenden kazanana geçer, o maçın ödülü hesaba girmez', () => {
  const o = new Oyun();
  const m1 = o.al('ferhat', 'e1'); // ilk maçta kimsenin semti yok
  let d = o.d();
  assert.deepEqual(d.bakiye, { ferhat: 100000, volkan: 100000 });
  o.mac('ferhat', 4);
  d = o.d();
  assert.deepEqual(d.bakiye, { ferhat: 100000 + 12 * 120, volkan: 100000 - 12 * 120 });
  const ilk = d.olaylar.find((x) => x.tur === 'mac' && x.macId === m1)!;
  assert.equal(ilk.tur === 'mac' && ilk.kira, 0);
});

test('kapılmış otellerin kirası kapana, kalanı sahibine ödenir', () => {
  const o = new Oyun();
  o.al('volkan', 'e1');
  o.otel('ferhat', o.mac('ferhat', 0), 'e1');
  const once = o.d().bakiye;
  o.mac('ferhat', 4);
  assert.equal(o.d().bakiye.ferhat - once.ferhat, 3 * 120);
  const ara = o.d().bakiye;
  o.mac('volkan', 4);
  assert.equal(o.d().bakiye.volkan - ara.volkan, 9 * 120);
});

test('bakiye eksiye düşmez: kaybeden elindekini öder', () => {
  const o = new Oyun();
  o.oran = { ...ORAN, baslangicBakiyesi: 1000 };
  o.al('ferhat', 'e1');
  o.mac('ferhat', 4);
  const d = o.d();
  assert.deepEqual(d.bakiye, { ferhat: 2000, volkan: 0 });
  const olay = d.olaylar.filter((x) => x.tur === 'mac').at(-1)!;
  assert.ok(olay.tur === 'mac' && olay.kira === 1000 && olay.hakKira === 1440);
  o.mac('ferhat', 4);
  assert.deepEqual(o.d().bakiye, { ferhat: 2000, volkan: 0 });
});

// ------------------------------------------------------------------ düello
/** Ferhat: a1, c1 · Volkan: a2, c2 */
function duelloOyunu() {
  const o = new Oyun();
  o.al('ferhat', 'a1'); o.al('volkan', 'a2'); o.al('ferhat', 'c1'); o.al('volkan', 'c2');
  return o;
}

test('düelloyu meydan okuyan kazanırsa iki semt de onun olur ve ödül doğmaz', () => {
  const o = duelloOyunu();
  o.duello('ferhat', 'c2', 'c1');
  const m = o.mac('ferhat', 0);
  const d = o.d();
  assert.deepEqual([durum(d, 'c1').sahip, durum(d, 'c2').sahip], ['ferhat', 'ferhat']);
  assert.equal(d.duello, null);
  assert.equal(d.haklar.filter((x) => x.tur === 'odul' && x.macId === m).length, 0);
});

test('düelloyu meydan okunan kazanırsa iki semt de onun olur', () => {
  const o = duelloOyunu();
  o.duello('ferhat', 'c2', 'c1');
  o.mac('volkan', 4);
  const d = o.d();
  assert.deepEqual([durum(d, 'c1').sahip, durum(d, 'c2').sahip], ['volkan', 'volkan']);
  const olay = d.olaylar.at(-1)!;
  assert.ok(olay.tur === 'duello' && olay.degisen === 'c1');
});

test('düello maçında da kira ödenir ve kira düellodan önceki duruma göredir', () => {
  const o = duelloOyunu();
  o.duello('ferhat', 'c2', 'c1');
  const once = o.d().bakiye;
  o.mac('ferhat', 4);
  assert.equal(o.d().bakiye.ferhat - once.ferhat, 4 * 10 + 8 * 40);
});

test('el değişen semtte yeni sahibin kaptığı oteller semte katılır', () => {
  const o = duelloOyunu();
  o.otel('ferhat', o.mac('ferhat', 2), 'c2');
  assert.equal(durum(o.d(), 'c2').kapilan, 2);
  o.duello('ferhat', 'c2', 'c1');
  o.mac('ferhat', 4);
  assert.deepEqual(durum(o.d(), 'c2'), { sahip: 'ferhat', kapilan: 0 });
});

test('el değişmeyen semtte diğerinin kaptığı oteller onda kalır', () => {
  const o = duelloOyunu();
  o.otel('ferhat', o.mac('ferhat', 2), 'c2'); // ferhat, volkan'ın c2'sinden 2 kaptı
  o.duello('ferhat', 'c2', 'c1');
  o.mac('volkan', 4); // c2 volkan'da kalır
  assert.deepEqual(durum(o.d(), 'c2'), { sahip: 'volkan', kapilan: 2 });
  assert.deepEqual(durum(o.d(), 'c1'), { sahip: 'volkan', kapilan: 0 });
});

test('düello için iki semt aynı grupta olmalı', () => {
  const o = duelloOyunu();
  assert.equal(o.neden(o.duello('ferhat', 'c2', 'a1')), 'grup-uymuyor');
});

test('istenen semt rakibin, konan semt kendinin olmalı', () => {
  const o = duelloOyunu();
  assert.equal(o.neden(o.duello('ferhat', 'c1', 'a1')), 'rakibin-degil');
  assert.equal(o.neden(o.duello('ferhat', 'e1', 'a1')), 'rakibin-degil');
  assert.equal(o.neden(o.duello('ferhat', 'c2', 'a2')), 'senin-degil');
  assert.equal(o.neden(o.duello('ferhat', 'c2', 'yok')), 'semt-yok');
});

test('uygun semti olmayan meydan okuyamaz', () => {
  const o = new Oyun();
  o.al('volkan', 'c2'); o.al('ferhat', 'a1');
  assert.deepEqual(duelloSecenekleri(o.d(), 'ferhat', SEMT), []);
  assert.deepEqual(duelloSecenekleri(o.d(), 'volkan', SEMT), []);
  assert.equal(o.neden(o.duello('ferhat', 'c2', 'a1')), 'grup-uymuyor');
});

test('düello seçenekleri yalnız aynı gruptan eşleşmeleri verir', () => {
  const o = duelloOyunu();
  assert.deepEqual(duelloSecenekleri(o.d(), 'ferhat', SEMT), [{ istenen: 'a2', konabilir: ['a1'] }, { istenen: 'c2', konabilir: ['c1'] }]);
});

test('maç bittikten sonra ilan edilen düello o maça işlemez, sıradakini bekler', () => {
  const o = duelloOyunu();
  const m = o.mac('volkan', 4);
  o.duello('ferhat', 'c2', 'c1');
  let d = o.d();
  assert.equal(durum(d, 'c1').sahip, 'ferhat');
  assert.equal(d.duello?.istenen, 'c2');
  assert.equal(d.haklar.filter((x) => x.tur === 'odul' && x.macId === m).length, 1);
  o.mac('volkan', 4);
  d = o.d();
  assert.equal(durum(d, 'c1').sahip, 'volkan');
});

test('maç sürerken (ilk oyun kaydı yokken) ilan edilen düello o maça işlemez', () => {
  const o = duelloOyunu();
  const bas = o.dk;
  o.mac('volkan', 4);
  o.h('duello', 'ferhat', { semt: 'c2', konan: 'c1', zaman: iso(bas + 5) });
  const d = o.d();
  assert.equal(durum(d, 'c1').sahip, 'ferhat');
  assert.ok(d.duello);
});

test('Başla ile ilk oyun arasında ilan edilen düello o maça işler', () => {
  const o = duelloOyunu();
  const bas = o.dk;
  o.mac('volkan', 4);
  o.h('duello', 'ferhat', { semt: 'c2', konan: 'c1', zaman: iso(bas + 2) });
  o.h('ilk-oyun', 'volkan', { baslangic: iso(bas), zaman: iso(bas + 4) });
  assert.equal(durum(o.d(), 'c1').sahip, 'volkan');
});

test('ilk oyun kaydedildikten sonra ilan edilemez', () => {
  const o = duelloOyunu();
  o.h('ilk-oyun', 'volkan', { baslangic: iso(o.dk) });
  assert.equal(o.neden(o.duello('ferhat', 'c2', 'c1')), 'mac-basladi');
  assert.equal(o.d().duello, null);
});

test('ilk oyun kaydedildikten sonra düello geri alınamaz ve değiştirilemez', () => {
  const o = duelloOyunu();
  o.duello('ferhat', 'c2', 'c1');
  o.h('ilk-oyun', 'volkan', { baslangic: iso(o.dk) });
  assert.equal(o.neden(o.h('duello-geri', 'ferhat')), 'mac-basladi');
  assert.equal(o.neden(o.duello('ferhat', 'a2', 'a1')), 'mac-basladi');
  assert.equal(o.d().duello?.istenen, 'c2');
});

test('maç kilidi 6 saat sonra kendiliğinden düşer', () => {
  const o = duelloOyunu();
  const t = o.dk;
  o.h('ilk-oyun', 'volkan', { baslangic: iso(t) });
  const erken = o.h('duello', 'ferhat', { semt: 'c2', konan: 'c1', zaman: iso(t + 6 * 60 - 1) });
  assert.equal(o.neden(erken), 'mac-basladi');
  assert.equal(kilitli(o.d(), Date.parse(iso(t + 60)), ORAN), true);
  assert.equal(kilitli(o.d(), Date.parse(iso(t + 6 * 60)), ORAN), false);
  const sonra = o.h('duello', 'ferhat', { semt: 'c2', konan: 'c1', zaman: iso(t + 6 * 60) });
  assert.equal(o.neden(sonra), null);
});

test('bırakılan maç kilidi kaldırır', () => {
  const o = duelloOyunu();
  const t = o.dk;
  o.h('ilk-oyun', 'volkan', { baslangic: iso(t) });
  o.h('mac-birakildi', 'ferhat', { baslangic: iso(t) });
  assert.equal(o.neden(o.duello('ferhat', 'c2', 'c1')), null);
});

test('başka bir maçın bırakılması süren maçın kilidini kaldırmaz', () => {
  const o = duelloOyunu();
  const t = o.dk;
  o.h('ilk-oyun', 'volkan', { baslangic: iso(t) });
  o.h('mac-birakildi', 'ferhat', { baslangic: iso(t - 100) });
  assert.equal(o.neden(o.duello('ferhat', 'c2', 'c1')), 'mac-basladi');
});

test('yarım kalmış eski kilit yeni maçın kilidini gölgelemez: 6 saat yeni maçtan sayılır', () => {
  const o = duelloOyunu();
  const t = o.dk;
  o.h('ilk-oyun', 'volkan', { baslangic: iso(t) }); // bırakıldı bilgisi hiç gelmedi
  o.h('ilk-oyun', 'ferhat', { baslangic: iso(t + 300), zaman: iso(t + 300) });
  assert.equal(o.neden(o.h('duello', 'ferhat', { semt: 'c2', konan: 'c1', zaman: iso(t + 6 * 60 + 5) })), 'mac-basladi');
});

test('maç kaydedilince kilit kalkar', () => {
  const o = duelloOyunu();
  const t = o.dk;
  o.h('ilk-oyun', 'volkan', { baslangic: iso(t) });
  o.dk = t;
  o.mac('volkan', 4);
  assert.equal(o.d().kilit, null);
  assert.equal(o.neden(o.duello('ferhat', 'c2', 'c1')), null);
});

test('maç bittikten sonra yazılan ilk-oyun kaydı sayılmaz ve eski maça düello bağlatamaz', () => {
  const o = duelloOyunu();
  const bas = o.dk;
  o.mac('ferhat', 4); // sonuç belli
  const d1 = o.duello('ferhat', 'c2', 'c1');
  const sahte = o.h('ilk-oyun', 'ferhat', { baslangic: iso(bas), zaman: iso(o.dk + 5) });
  assert.equal(o.neden(sahte), 'gecersiz');
  assert.equal(o.neden(d1), null);
  assert.equal(durum(o.d(), 'c2').sahip, 'volkan');
});

test('düello geri çekilebilir', () => {
  const o = duelloOyunu();
  o.duello('ferhat', 'c2', 'c1');
  o.h('duello-geri', 'ferhat');
  assert.equal(o.d().duello, null);
  o.mac('ferhat', 4);
  assert.equal(durum(o.d(), 'c2').sahip, 'volkan');
});

test('başkasının düellosu geri çekilemez', () => {
  const o = duelloOyunu();
  o.duello('ferhat', 'c2', 'c1');
  assert.equal(o.neden(o.h('duello-geri', 'volkan')), 'duello-yok');
  assert.ok(o.d().duello);
});

test('ilan eden düellosunu ilk oyundan önce değiştirebilir', () => {
  const o = duelloOyunu();
  o.duello('ferhat', 'c2', 'c1');
  o.duello('ferhat', 'a2', 'a1');
  o.mac('ferhat', 4);
  const d = o.d();
  assert.deepEqual([durum(d, 'a2').sahip, durum(d, 'c2').sahip], ['ferhat', 'volkan']);
});

test('iki kişi aynı anda ilan ederse önce yazılan geçerlidir', () => {
  const o = duelloOyunu();
  const z = iso(o.dk);
  o.h('duello', 'ferhat', { semt: 'c2', konan: 'c1', zaman: z });
  const ikinci = o.h('duello', 'volkan', { semt: 'a1', konan: 'a2', zaman: z });
  assert.equal(o.neden(ikinci), 'duello-var');
  assert.equal(o.d().duello?.meydanOkuyan, 'ferhat');
});

test('düello maçı silinince semtler geri döner ve düello düşer', () => {
  const o = duelloOyunu();
  o.duello('ferhat', 'c2', 'c1');
  const m = o.mac('ferhat', 4);
  o.sil(m);
  const d = o.d();
  assert.deepEqual([durum(d, 'c1').sahip, durum(d, 'c2').sahip], ['ferhat', 'volkan']);
  assert.equal(d.duello, null);
  assert.equal(d.olaylar.at(-1)!.tur, 'duello-dustu');
  o.sil(m, false);
  assert.equal(durum(o.d(), 'c2').sahip, 'ferhat');
});

test('düello maçı için ödül seçilemez', () => {
  const o = duelloOyunu();
  o.duello('ferhat', 'c2', 'c1');
  const m = o.mac('ferhat', 4);
  assert.equal(o.neden(o.semt('ferhat', m, 'b1')), 'duello-maci');
  assert.equal(o.neden(o.otel('ferhat', m, 'a2')), 'duello-maci');
});

test('aradaki bir silme semtin sahipliğini değiştirirse düello düşer', () => {
  const o = new Oyun();
  o.al('ferhat', 'c1');
  const m = o.al('volkan', 'c2');
  const dk = o.duello('ferhat', 'c2', 'c1');
  o.sil(m);
  o.mac('ferhat', 4);
  const d = o.d();
  assert.equal(o.neden(dk), 'rakibin-degil');
  assert.equal(d.duello, null);
  assert.equal(durum(d, 'c2').sahip, null);
});

test('el değiştiren semt için eski düello yeni ilanı engellemez', () => {
  const o = duelloOyunu();
  o.duello('ferhat', 'c2', 'c1');
  o.mac('ferhat', 4);
  o.al('volkan', 'b1'); o.al('ferhat', 'b2');
  assert.equal(o.neden(o.duello('volkan', 'b2', 'b1')), null);
});

// ------------------------------------------------------------------ sıra, silme, geri alma
test('kayıtların geliş sırası sonucu değiştirmez', () => {
  const o = duelloOyunu();
  o.otel('ferhat', o.mac('ferhat', 2), 'c2');
  o.duello('volkan', 'c1', 'c2');
  o.mac('volkan', 1);
  const beklenen = o.d();
  o.g.maclar.reverse(); o.g.hamleler.reverse();
  assert.deepEqual(o.d(), beklenen);
});

test('silinen maçın ödülü geri alınır, geri getirilince yeniden işler', () => {
  const o = new Oyun();
  const m = o.al('ferhat', 'e1');
  o.sil(m);
  let d = o.d();
  assert.equal(durum(d, 'e1').sahip, null);
  assert.equal(d.haklar.length, 0);
  assert.equal(d.reddedilen[0].neden, 'mac-silinmis');
  o.sil(m, false);
  d = o.d();
  assert.equal(durum(d, 'e1').sahip, 'ferhat');
  assert.equal(d.reddedilen.length, 0);
});

test('silinen maç kirayı da geri alır', () => {
  const o = new Oyun();
  o.al('ferhat', 'e1');
  const m = o.mac('ferhat', 4);
  o.sil(m);
  assert.deepEqual(o.d().bakiye, { ferhat: 100000, volkan: 100000 });
});

test('silme, sonraki bir ödülü geçersizleştirir ve hak yeniden açılır', () => {
  const o = new Oyun();
  const m1 = o.al('volkan', 'c1');
  const m2 = o.mac('ferhat', 2);
  const h = o.otel('ferhat', m2, 'c1');
  o.sil(m1);
  const d = o.d();
  assert.equal(o.neden(h), 'rakibin-degil');
  assert.ok(d.haklar.some((x) => x.tur === 'odul' && x.macId === m2));
  o.semt('ferhat', m2, 'c1'); // açık kalan hak yeniden kullanılır
  assert.equal(durum(o.d(), 'c1').sahip, 'ferhat');
  o.sil(m1, false); // eski kayıt yeniden geçerli: c1 volkan'ın; sonraki semt kaydı artık sayılmaz
  assert.equal(durum(o.d(), 'c1').sahip, 'volkan');
  assert.equal(durum(o.d(), 'c1').kapilan, 2);
});

// ------------------------------------------------------------------ seri ve simge
function seriOyunu(kazanan: Taraf = 'ferhat') {
  const o = new Oyun();
  o.g.seriler.push({ id: 's1', no: 1, oyuncu1: 'Ferhat', oyuncu2: 'Volkan' });
  for (let i = 0; i < 4; i++) o.mac(rakip(kazanan), 4, { seriId: 's1' });
  const maclar: string[] = [];
  for (let i = 0; i < 5; i++) maclar.push(o.mac(kazanan, 4, { seriId: 's1' }));
  return { o, maclar };
}

test('seriyi kazanan bir simge yapı seçer', () => {
  const { o } = seriOyunu();
  const hak = o.d().haklar.find((x) => x.tur === 'simge')!;
  assert.ok(hak.tur === 'simge' && hak.kim === 'ferhat' && hak.seriNo === 1);
  assert.equal(o.neden(o.h('simge', 'volkan', { hedef: 's1', semt: 'galata' })), 'kazanan-degil');
  assert.equal(o.neden(o.h('simge', 'ferhat', { hedef: 's1', semt: 'yok' })), 'simge-yok');
  o.h('simge', 'ferhat', { hedef: 's1', semt: 'galata' });
  assert.equal(o.d().simgeler.galata, 'ferhat');
  assert.equal(o.neden(o.h('simge', 'ferhat', { hedef: 's1', semt: 'kiz' })), 'simge-alinmis');
});

test('bitmemiş seri için simge seçilemez', () => {
  const o = new Oyun();
  o.g.seriler.push({ id: 's1', no: 1, oyuncu1: 'Ferhat', oyuncu2: 'Volkan' });
  o.mac('ferhat', 4, { seriId: 's1' });
  assert.equal(o.neden(o.h('simge', 'ferhat', { hedef: 's1', semt: 'galata' })), 'seri-bitmedi');
  assert.equal(o.neden(o.h('simge', 'ferhat', { hedef: 'yok', semt: 'galata' })), 'gecersiz');
});

test('sahibi olan simge yapı ikinci kez seçilemez', () => {
  const { o } = seriOyunu();
  o.h('simge', 'ferhat', { hedef: 's1', semt: 'galata' });
  o.g.seriler.push({ id: 's2', no: 2, oyuncu1: 'Ferhat', oyuncu2: 'Volkan' });
  for (let i = 0; i < 5; i++) o.mac('volkan', 4, { seriId: 's2' });
  assert.equal(o.neden(o.h('simge', 'volkan', { hedef: 's2', semt: 'galata' })), 'simge-alinmis');
});

test('biten seriden maç silinince seri yeniden açılır ve simge geri alınır', () => {
  const { o, maclar } = seriOyunu();
  const h = o.h('simge', 'ferhat', { hedef: 's1', semt: 'galata' });
  o.sil(maclar[1]);
  let d = o.d();
  assert.equal(d.simgeler.galata, undefined);
  assert.equal(d.haklar.filter((x) => x.tur === 'simge').length, 0);
  assert.equal(o.neden(h), 'seri-bitmedi');
  o.mac('ferhat', 4, { seriId: 's1' }); // seri yeniden biter: eski seçim yine işler
  d = o.d();
  assert.equal(d.simgeler.galata, 'ferhat');
});

test('bitiren maçı oyun başlangıcından önce olan serinin oyunda simge hakkı yoktur', () => {
  const o = new Oyun();
  o.g.seriler.push({ id: 's1', no: 1, oyuncu1: 'Ferhat', oyuncu2: 'Volkan' });
  o.dk = -10_000;
  for (let i = 0; i < 5; i++) o.mac('ferhat', 4, { seriId: 's1' });
  o.dk = 0;
  assert.equal(o.d().haklar.length, 0);
  assert.equal(o.neden(o.h('simge', 'ferhat', { hedef: 's1', semt: 'galata' })), 'mac-yok');
});

// ------------------------------------------------------------------ hangi maçlar sayılır, zaman
test('konuk oyuncunun maçları sayılmaz', () => {
  const o = new Oyun();
  const m = o.mac('ferhat', 0, { oyuncu2: 'Ali' });
  assert.equal(o.d().sayilanMac, 0);
  assert.equal(o.d().haklar.length, 0);
  assert.equal(o.neden(o.semt('ferhat', m, 'e1')), 'mac-yok');
});

test('başlangıç anından önce biten maç sayılmaz, tam anında biten sayılır', () => {
  const o = new Oyun();
  o.g.maclar.push(
    { id: 'once', seriId: null, oyuncu1: 'Ferhat', oyuncu2: 'Volkan', skor1: 5, skor2: 0, kazanan: 'Ferhat', baslangic: '2026-12-31T20:30:00Z', bitis: '2026-12-31T20:59:59.999999Z', silindi: false },
    { id: 'tam', seriId: null, oyuncu1: 'Volkan', oyuncu2: 'Ferhat', skor1: 5, skor2: 0, kazanan: 'Volkan', baslangic: '2026-12-31T20:30:00Z', bitis: '2027-01-01T00:00:00+03:00', silindi: false },
  );
  const d = o.d();
  assert.equal(d.sayilanMac, 1);
  assert.equal(d.haklar[0].kim, 'volkan');
});

test('saat dilimi farkı aynı anı verir', () => {
  assert.equal(an('2027-01-02T13:00:00+03:00'), an('2027-01-02T10:00:00Z'));
  assert.equal(an('2027-01-02T07:00:00-03:00'), an('2027-01-02T10:00:00+00:00'));
  assert.equal(an('2027-01-02T15:30:00+0530'), an('2027-01-02T10:00:00Z'));
});

test('mikrosaniyeli Postgres zamanı sırayı korur', () => {
  assert.equal(an('2027-01-02T10:00:00.000002+00:00') - an('2027-01-02T10:00:00.000001+00:00'), 1);
  const o = duelloOyunu();
  const t = iso(o.dk).replace('Z', '');
  o.h('duello', 'volkan', { semt: 'a1', konan: 'a2', zaman: `${t}002+00:00` });
  o.h('duello', 'ferhat', { semt: 'c2', konan: 'c1', zaman: `${t}001+00:00` });
  assert.equal(o.d().duello?.meydanOkuyan, 'ferhat');
});

test('bozuk zamanlı ya da bilinmeyen türlü hamle reddedilir', () => {
  const o = new Oyun();
  assert.equal(o.neden(o.h('semt', 'ferhat', { zaman: 'dün' })), 'gecersiz');
  assert.equal(o.neden(o.h('toString' as HamleTur, 'ferhat')), 'gecersiz');
});

test('şans kartı hamlesi henüz kapalıdır', () => {
  const o = new Oyun();
  assert.equal(o.neden(o.h('kart', 'ferhat')), 'kapali');
});

test('cihaz saati sunucudan ilerideyken maçın ödülü yine seçilebilir', () => {
  const o = new Oyun();
  const m = o.mac('ferhat', 4);
  const h = o.h('semt', 'ferhat', { hedef: m, semt: 'a1', zaman: iso(1) });
  assert.equal(o.neden(h), null);
});

// ------------------------------------------------------------------ hamleDene
test('hamleDene geçerli hamleye null, geçersize nedenini döner ve girdiyi değiştirmez', () => {
  const o = new Oyun();
  const m = o.mac('ferhat', 4);
  const once = JSON.stringify(o.g);
  assert.equal(o.dene({ tur: 'semt', kim: 'ferhat', hedef: m, semt: 'a1' }), null);
  assert.equal(o.dene({ tur: 'semt', kim: 'volkan', hedef: m, semt: 'a1' }), 'kazanan-degil');
  assert.equal(JSON.stringify(o.g), once);
});

test('hamleDene önce yazılmış geçerli bir hamleyi bozacak kaydı reddeder', () => {
  const o = new Oyun();
  const m1 = o.mac('ferhat', 4), m2 = o.mac('volkan', 4);
  o.h('semt', 'ferhat', { hedef: m1, semt: 'a1', zaman: iso(500) });
  assert.equal(o.dene({ tur: 'semt', kim: 'volkan', hedef: m2, semt: 'a1', zaman: iso(100) }), 'semt-dolu');
});

// ------------------------------------------------------------------ rastgele değişmezler
test('rastgele 300 oyunda değişmezler korunur', () => {
  let tohum = 12345;
  const r = (n: number) => { tohum = (tohum * 48271) % 2147483647; return tohum % n; };
  const sec = <T,>(l: T[]) => l[r(l.length)];
  const karistir = <T,>(l: T[]) => { const k = [...l]; for (let i = k.length - 1; i > 0; i--) { const j = r(i + 1); [k[i], k[j]] = [k[j], k[i]]; } return k; };
  const say = { semt: 0, otel: 0, duello: 0, simge: 0 };

  for (let oyun = 0; oyun < 300; oyun++) {
    const o = new Oyun();
    o.oran = { ...ORAN, baslangicBakiyesi: r(3) === 0 ? 500 : 100000 };
    o.g.seriler.push({ id: 's1', no: 1, oyuncu1: 'Ferhat', oyuncu2: 'Volkan' });
    let seri = 1;
    const skor = { ferhat: 0, volkan: 0 };
    const dene = (tur: HamleTur, kim: Taraf, ek: Partial<Hamle>) => {
      const h = { tur, kim, zaman: iso(o.dk), ...ek };
      if (hamleDene(o.g, h, o.semtler, SIMGE, o.oran)) return false;
      const id = o.h(tur, kim, ek);
      assert.equal(o.neden(id), null, `oyun ${oyun}: hamleDene kabul etti, hesapla reddetti`);
      return true;
    };
    const adim = 8 + r(22);
    for (let i = 0; i < adim; i++) {
      // düello dene
      if (r(3) === 0) {
        const kim = sec<Taraf>(['ferhat', 'volkan']);
        const s = duelloSecenekleri(o.d(), kim, o.semtler);
        if (s.length) { const x = sec(s); if (dene('duello', kim, { semt: x.istenen, konan: sec(x.konabilir) })) say.duello++; }
      }
      const kazanan = sec<Taraf>(['ferhat', 'volkan']);
      o.mac(kazanan, r(5), { seriId: `s${seri}` });
      if (++skor[kazanan] >= 5) { seri++; skor.ferhat = skor.volkan = 0; o.g.seriler.push({ id: `s${seri}`, no: seri, oyuncu1: 'Ferhat', oyuncu2: 'Volkan' }); }
      // bekleyen bir hakkı kullanmayı dene
      const d = o.d();
      if (d.haklar.length && r(5) !== 0) {
        const hak = sec(d.haklar);
        if (hak.tur === 'simge') { if (dene('simge', hak.kim, { hedef: hak.seriId, semt: sec(SIMGE).id })) say.simge++; }
        else {
          const s = odulSecenekleri(d, hak, o.semtler, o.oran);
          if (s.oteller.length && (r(2) === 0 || !s.semtler.length)) { if (dene('otel', hak.kim, { hedef: hak.macId, semt: sec(s.oteller).id })) say.otel++; }
          else if (s.semtler.length) { if (dene('semt', hak.kim, { hedef: hak.macId, semt: sec(s.semtler) })) say.semt++; }
        }
      }
    }
    const denetle = (d: Durum) => {
      for (const s of o.semtler) {
        const x = d.semtler[s.id];
        assert.ok(x.sahip === null || x.sahip === 'ferhat' || x.sahip === 'volkan');
        assert.ok(x.kapilan >= 0 && x.kapilan <= kapmaSiniri(s, o.oran), `oyun ${oyun}: ${s.id} kapılan ${x.kapilan}`);
        if (!x.sahip) assert.equal(x.kapilan, 0);
      }
      assert.ok(d.bakiye.ferhat >= 0 && d.bakiye.volkan >= 0);
      assert.equal(d.bakiye.ferhat + d.bakiye.volkan, 2 * o.oran.baslangicBakiyesi);
      // her ödül en fazla bir kez
      const oduller = d.olaylar.flatMap((x) => (x.tur === 'semt' || x.tur === 'otel' ? [x.macId] : []));
      assert.equal(new Set(oduller).size, oduller.length);
      // olayları yeniden oynatmak aynı sahipliği verir
      const sahip: Record<string, string> = {};
      for (const x of d.olaylar) {
        if (x.tur === 'semt') { assert.equal(sahip[x.semt], undefined); sahip[x.semt] = x.kim; }
        if (x.tur === 'duello') sahip[x.istenen] = sahip[x.konan] = x.kazanan;
      }
      for (const s of o.semtler) assert.equal(d.semtler[s.id].sahip, sahip[s.id] ?? null);
    };
    denetle(o.d());
    assert.deepEqual(o.d().reddedilen, []);
    // rastgele silmelerden sonra da değişmezler ve sıradan bağımsızlık
    for (const m of o.g.maclar) if (r(8) === 0) m.silindi = true;
    const d = o.d();
    denetle(d);
    const k: Girdi = { maclar: karistir(o.g.maclar), seriler: karistir(o.g.seriler), hamleler: karistir(o.g.hamleler) };
    assert.deepEqual(hesapla(k, o.semtler, SIMGE, o.oran), d, `oyun ${oyun}: sıra sonucu değiştirdi`);
  }
  assert.ok(say.semt > 500 && say.otel > 200 && say.duello > 100 && say.simge > 20, JSON.stringify(say));
});
