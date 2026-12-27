/** Otomatik skor kaynağı: sahte kaynakla tam maçlar (düzeltilen ok, patlayan tur, iki kez gelen olay, kopma) ve ekran izleyicisinin kuralları. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import './taklit-pencere';
import { Izci, type Gozlem } from '../ev-sahibi/ekran-oku';
import { SAKIN, SahteMac, type Zorluk } from '../deneme/sahte-skor';
import { OtoOturum, ekranaGetir, eksikLeg, karar, oneriIsleri, sahteKaynak, yereleUygula, type OtoIs, type OtoKaynak } from '../src/istanbul/mac/otomatik';
import { legSecenek } from '../src/istanbul/mac/OtoSerit';
import { macHesapla, type MacOlayi, type No } from '../src/ortak/istanbul/mac';
import { CanliOda } from '../src/ortak/istanbul/canli';
import type { OtoOlay, OtoOlayIcerik } from '../src/ortak/kopruTipleri';

const rastgele = (t: number) => () => { t = (t * 48271) % 2147483647; return t / 2147483647; };
const bas = (baslayan: No = 1): MacOlayi[] => [{ tur: 'mac-basladi', zaman: 0, oyuncular: ['Ferhat', 'Volkan'], baslayan, puan: 501 }];
const at = (l: MacOlayi[], ...p: number[]) => { for (const x of p) l = [...l, { tur: 'atis', zaman: 0, oyuncu: macHesapla(l).sira, puan: x }]; return l; };
const ozet = (l: MacOlayi[]) => JSON.stringify(macHesapla(l).oyunlar.map((o) => [o.turlar, o.kazanan]));

test('sahte kaynakla 40 tam maç: düzeltme, patlama, çift olay, kopma; skor kaynaktakiyle aynı biter', () => {
  let kopma = 0, duzelt = 0, geriAt = 0;
  for (let m = 1; m <= 40; m++) {
    const kuyruk: { t: number; f: () => void }[] = []; let t = 0, l = bas(), kaynakta: MacOlayi[] = [];
    const ot = new OtoOturum({ kaynak: sahteKaynak({ rnd: rastgele(m * 97), kur: (f, ms) => kuyruk.push({ t: t + ms, f }), gor: (x) => { kaynakta = x; } }), oku: () => macHesapla(l), degisti: () => {}, uygula: (i) => { for (const x of i) if (x.t === 'duzelt') duzelt++; l = yereleUygula(l, i, t); } });
    ot.basla(); let kopuk = false;
    for (let n = 0; n < 20_000 && kuyruk.length && !macHesapla(l).kazanan; n++) { kuyruk.sort((a, b) => a.t - b.t); const x = kuyruk.shift()!; t = x.t; x.f(); ot.skor(); if (ot.hal === 'koptu' && !kopuk) { kopma++; geriAt = macHesapla(l).oyunlar.length; assert.equal(ot.yazar, false, 'koptuysa tuşla giriş açık'); } kopuk = ot.hal === 'koptu'; }
    assert.ok(macHesapla(l).kazanan, `${m}. maç bitti`); assert.equal(ozet(l), ozet(kaynakta), `${m}. maç`); assert.equal(ot.hal, 'kapali', 'maç bitince okuma kapanır');
  }
  assert.ok(kopma > 40 && duzelt > 40 && geriAt > 0, `kopma ${kopma}, düzeltme ${duzelt}`);
});

test('karar: aynı tur ikinci kez yazılmaz, hesabı tutmayan hiç yazılmaz', () => {
  const l = at(bas(), 60), d = macHesapla(l);
  assert.equal(karar({ t: 'tur', oyuncu: 1, puan: 60, kalan: 441 }, d), 'zaten'); assert.equal(karar({ t: 'tur', oyuncu: 2, puan: 60, kalan: 440 }, d), 'uymadi'); assert.deepEqual(karar({ t: 'tur', oyuncu: 2, puan: 60, kalan: 441 }, d), [{ t: 'atis', oyuncu: 2, puan: 60 }]);
  assert.equal(karar({ t: 'tur', oyuncu: 2, puan: 179, kalan: 322 }, d), 'uymadi', 'olmayan puan'); assert.equal(karar({ t: 'duzelt', oyuncu: 2, puan: 60, kalan: 441 }, d), 'uymadi', 'atmamış oyuncunun turu düzeltilmez');
  assert.deepEqual(karar({ t: 'duzelt', oyuncu: 1, puan: 45, kalan: 456 }, d), [{ t: 'duzelt', oyuncu: 1, puan: 45 }]); assert.equal(karar({ t: 'baslayan', oyuncu: 2 }, d), 'uymadi', 'tur atıldıktan sonra başlayan değişmez'); assert.deepEqual(karar({ t: 'baslayan', oyuncu: 2 }, macHesapla(bas())), [{ t: 'baslayan', oyuncu: 2 }]);
});
test('karar: patlayan tur kalanı değiştirmez, biten oyun iki kez sayılmaz', () => {
  let l = at(bas(), 180, 0, 180, 0, 101); let d = macHesapla(l); assert.equal(d.kalan[1], 40); l = at(l, 0); d = macHesapla(l);
  assert.deepEqual(karar({ t: 'tur', oyuncu: 1, puan: 60, kalan: 40 }, d), [{ t: 'atis', oyuncu: 1, puan: 60 }]); assert.equal(karar({ t: 'tur', oyuncu: 1, puan: 60, kalan: -20 }, d), 'uymadi');
  const i = karar({ t: 'oyun', oyuncu: 1, puan: 40, ok: 1 }, d) as OtoIs[]; assert.deepEqual(i.map((x) => x.t), ['atis', 'bitti']); l = yereleUygula(l, i, 0); d = macHesapla(l); assert.equal(d.skor[1], 1); assert.equal(karar({ t: 'oyun', oyuncu: 1, puan: 40, ok: 1 }, d), 'zaten');
  assert.equal(JSON.stringify((karar({ t: 'oyun', oyuncu: 1, puan: 40, ok: null }, macHesapla(at(bas(), 180, 0, 180, 0, 101, 0))) as OtoIs[])[1]), JSON.stringify({ t: 'bitti', oyuncu: 1, ok: 0 }), 'kaçıncı ok belli değilse sorulmaz, yaklaşık yazılır');
});
test('öneri yalnız skora tam uyuyorsa yazılır', () => { const d = macHesapla(bas()); assert.equal(oneriIsleri([{ oyuncu: 2, puan: 60 }], d), null); assert.equal(oneriIsleri([{ oyuncu: 1, puan: 60 }, { oyuncu: 2, puan: 45 }], d)?.length, 2); assert.equal(oneriIsleri([{ oyuncu: 1, puan: 60, bitti: true }], d), null); });

/** Görüntüsüz izleme: sahte skor ekranının durumu doğrudan gözlem olur (görüntü tanıma ayrıca inceleme/ekran-mac.mjs ile sınanır) */
const gozlem = (d: SahteMac['d']): Gozlem | null => d.perde ? null : { kalan: [d.kalan[0], d.kalan[1]], oyun: [d.oyun[0], d.oyun[1]], sira: (d.sira + 1) as No, toplam: d.toplam === 'BUST' ? 'yazi' : (d.toplam as number), atilan: d.oklar.length, oklar: [...d.oklar], boy: 60, ad: [null, null] } as unknown as Gozlem;
const kur = (l0: MacOlayi[]) => {
  const s = { l: l0, t: 0, yazilan: [] as string[], /** her yazmadan sonra */ yazinca: () => {} }; let no = 0, dinleyen: ((o: OtoOlay) => void) | null = null; const izci = new Izci((o: OtoOlayIcerik) => dinleyen?.({ ...o, no: ++no } as OtoOlay), 0);
  const kaynak: OtoKaynak = { dinle: (f) => { dinleyen = f; return () => { dinleyen = null; }; }, ac: (r) => izci.refKoy(r, true), ref: (r, a) => izci.refKoy(r, a), leg: () => izci.legAyni(), kapat: () => {} };
  const ot = new OtoOturum({ kaynak, oku: () => macHesapla(s.l), degisti: () => {}, uygula: (i) => { s.yazilan.push(...i.map((x) => x.t)); s.l = yereleUygula(s.l, i, s.t); s.yazinca(); } }); ot.basla();
  const goster = (g: Partial<Gozlem> | null, sure = 1200) => { const x = g && ({ kalan: [501, 501], oyun: [0, 0], sira: 1, toplam: 0, atilan: 0, oklar: [], boy: 60, ad: [null, null], ...g } as unknown as Gozlem); for (const son = s.t + sure; s.t < son; ) { s.t += 160; izci.kare(x, s.t); ot.skor(); } }; return { s, ot, izci, goster, d: () => macHesapla(s.l) };
};
test('ekran izleyicisi: 60 tam maç, bütün zorluklarla, yanlış yazılan tur yok', () => {
  let tur = 0, soru = 0;
  for (let m = 1; m <= 60; m++) {
    const r = rastgele(m * 131), zor: Zorluk = m % 3 === 0 ? SAKIN : { duzelt: 0.15, sonra: 0.07, geri: 0.05, perde: 0.02, hizli: 0, yer: false, patlama: (['yazi', 'sayi', 'sifir'] as const)[m % 3], ara: (['sifir', 'perde'] as const)[m % 2] }, b = (m % 2) as 0 | 1, mac = new SahteMac(r, zor, b, [0.5, 0.5]), k = kur(bas((b + 1) as No)); let soruT = 0;
    const gercek = () => { const y = bas((b + 1) as No); for (const o of mac.oyunlar) { for (const x of o.turlar) y.push({ tur: 'atis', zaman: 0, oyuncu: (x.p + 1) as No, puan: x.puan }); if (o.bitti) y.push({ tur: 'oyun-bitti', zaman: 0, oyuncu: (o.bitti.p + 1) as No, ok: o.bitti.ok }); } return y; };
    k.s.yazinca = () => k.d().oyunlar.forEach((o, i) => o.turlar.forEach(([n, p], j) => { const x = mac.oyunlar[i]?.turlar[j]; assert.ok(x && x.p + 1 === n && x.puan === p, `${m}. maç ${i + 1}. oyun ${j + 1}. tur ${n}/${p}, gerçekte ${x ? `${x.p + 1}/${x.puan}` : 'yok'}`); }));
    while (k.s.t < 3 * 3600_000 && !k.d().kazanan) {
      k.s.t += 160; mac.ilerle(k.s.t); k.izci.kare(gozlem(mac.d), k.s.t); const d = k.d();
      if (d.bekleyen) { const o = mac.oyunlar[d.oyunlar.length - 1]?.bitti; if (o) k.s.l = [...k.s.l, { tur: 'oyun-bitti', zaman: 0, oyuncu: d.bekleyen.oyuncu, ok: o.ok }]; }
      if (k.ot.soru) { soruT ||= k.s.t; if (k.s.t - soruT > 2000) { soruT = 0; soru++; k.ot.tusla(); k.s.l = gercek(); k.ot.skor(); k.ot.don(); } } else soruT = 0; k.ot.skor();
    }
    assert.ok(k.d().kazanan, `${m}. maç bitti`); assert.equal(ozet(k.s.l), ozet(gercek())); tur += mac.oyunlar.reduce((a, o) => a + o.turlar.length, 0);
  }
  assert.ok(tur > 3000 && soru < tur * 0.05, `tur ${tur}, soru ${soru}`);
});
test('ekran izleyicisi: tur yalnız hesap tutunca yazılır', () => {
  const k = kur(bas()); k.goster({}); k.goster({ kalan: [441, 501], toplam: 60, atilan: 3, oklar: ['T20', '0', '0'] }); assert.equal(k.s.yazilan.length, 0, 'sıra değişmeden yazılmaz'); k.goster({ kalan: [441, 501], sira: 2 }); assert.deepEqual([k.s.yazilan, k.d().kalan[1], k.d().sira], [['atis'], 441, 2]);
  k.goster({ kalan: [441, 430], sira: 2, toplam: 60, atilan: 3 }, 5000); assert.equal(k.d().kalan[2], 501); assert.ok(k.ot.soru, 'önceki kalan - toplam tutmuyor: sorulur'); assert.equal(k.ot.soru!.oneri, null);
});
test('ekran izleyicisi: olamayacak puan yazılmaz', () => { const k = kur(bas()); k.goster({}); k.goster({ kalan: [322, 501], toplam: 179, atilan: 3 }); k.goster({ kalan: [322, 501], sira: 2 }, 4000); assert.deepEqual([k.s.yazilan, k.d().kalan[1]], [[], 501]); assert.ok(k.ot.soru); });
test('ekran izleyicisi: kısa görünen değer sayılmaz', () => { const k = kur(bas()); k.goster({}); k.goster({ kalan: [441, 501], toplam: 60, atilan: 3 }); k.goster({ kalan: [441, 501], sira: 2 }, 300); k.goster({ kalan: [441, 501], toplam: 60, atilan: 3 }); assert.equal(k.s.yazilan.length, 0); });
test('ekran izleyicisi: pencere kapanınca koptu, dönünce kaçan tur yazılmaz, sorulur; "Evet" yazar', () => {
  const k = kur(bas()); k.goster({}); assert.equal(k.ot.yazar, true); k.izci.koptu('kapandi'); assert.deepEqual([k.ot.hal, k.ot.neden, k.ot.yazar], ['koptu', 'kapandi', false]);
  k.goster({ kalan: [441, 501], sira: 2 }, 4000); assert.equal(k.ot.hal, 'calisiyor'); assert.deepEqual([k.s.yazilan.length, k.ot.soru?.oneri], [0, [{ oyuncu: 1, puan: 60 }]]); k.ot.evet(); assert.equal(k.d().kalan[1], 441); k.goster({ kalan: [441, 501], sira: 2 }, 4000); assert.equal(k.ot.soru, null);
});
test('ekran izleyicisi: görüntü okunamazsa birkaç saniyede koptu der', () => { const k = kur(bas()); k.goster({}); k.goster(null, 3000); assert.equal(k.ot.hal, 'calisiyor'); k.goster(null, 50_000); assert.deepEqual([k.ot.hal, k.ot.neden], ['koptu', 'okunmuyor']); });
test('tuşla girişteyken kaynağın dedikleri yazılmaz; dönünce sürer', () => { const k = kur(bas()); k.goster({}); k.ot.tusla(); assert.equal(k.ot.yazar, false); k.goster({ kalan: [441, 501], toplam: 60, atilan: 3 }); k.goster({ kalan: [441, 501], sira: 2 }, 3000); assert.equal(k.s.yazilan.length, 0); k.s.l = at(k.s.l, 60); k.ot.skor(); k.ot.don(); k.goster({ kalan: [441, 501], sira: 2 }); k.goster({ kalan: [441, 456], sira: 2, toplam: 45, atilan: 3 }); k.goster({ kalan: [441, 456], sira: 1 }); assert.deepEqual([k.d().kalan[1], k.d().kalan[2]], [441, 456]); });

test('ortak maç: açan, tur atılmadan başlayanı değiştirebilir; sonra ve başkası değiştiremez', () => {
  const oda = new CanliOda({ saat: () => 1_800_000_000_000, kayitli: () => false }); oda.ac('ferhat', { ba: 1, kip: 'ekran', u: 2000 }); const id = oda.bak('ferhat').mac!.id; oda.ac('volkan', { ba: 2, kip: 'telefon', u: 2000 }); assert.deepEqual([oda.bak('ferhat').mac!.ba, oda.bak('ferhat').mac!.id], [1, id], 'açmayan değiştiremez');
  oda.ac('ferhat', { ba: 2, kip: 'ekran', u: 2000 }); assert.deepEqual([oda.bak('ferhat').mac!.ba, oda.bak('ferhat').mac!.id], [2, id]); const m = oda.bak('ferhat').mac!; oda.yaz('ferhat', { mac: m.id, n: 0, k: 'ffff.1', o: { t: 'atis', p: 60 } } as never); oda.ac('ferhat', { ba: 1, kip: 'ekran', u: 2000 }); assert.equal(oda.bak('ferhat').mac!.ba, 2);
});

test('sıra elle çevrilince okuyucu eski sıraya döndürmez; ekran ilerlerse sorar', () => {
  const k = kur(bas()); k.goster({}); k.goster({ kalan: [441, 501], toplam: 60, atilan: 3 }); k.goster({ kalan: [441, 501], sira: 2 }); assert.equal(k.d().sira, 2); const n = k.s.yazilan.length;
  k.s.l = yereleUygula(k.s.l, [{ t: 'sira', oyuncu: 1 }], 0); k.ot.skor(); assert.deepEqual([k.d().sira, k.d().kalan[1]], [1, 441]); k.goster({ kalan: [441, 501], sira: 2 }, 30_000); assert.deepEqual([k.d().sira, k.s.yazilan.length, k.ot.soru], [1, n, null], 'ekran aynı kaldıkça ne yazar ne sorar');
  k.goster({ kalan: [441, 441], sira: 2, toplam: 60, atilan: 3 }, 4000); assert.equal(k.ot.soru?.sira, 2); assert.equal(k.d().sira, 1); k.ot.siraKalsin(); k.goster({ kalan: [441, 401], sira: 2, toplam: 100, atilan: 3 }, 4000); assert.equal(k.ot.soru, null, 'böyle kalsın denince susar');
  k.goster({ kalan: [441, 401], sira: 1 }, 4000); assert.equal(k.s.yazilan.length, n, 'kaçan tur kendiliğinden yazılmaz');
});
test('ekrandaki sıra ayrışırsa kendiliğinden sorulur; evet denince yalnız sıra döner', () => {
  const k = kur(at(bas(), 60, 45)); k.goster({ kalan: [441, 456], sira: 1 }); k.goster({ kalan: [441, 456], sira: 2 }, 4000); assert.equal(k.ot.soru?.sira, 2); assert.equal(k.s.yazilan.length, 0); k.ot.siraEvet(); k.ot.skor(); const d = k.d(); assert.deepEqual([d.sira, d.kalan[1], d.kalan[2], d.oyunlar[0].turlar.length], [2, 441, 456, 2]); k.goster({ kalan: [441, 456], sira: 2 }, 4000); assert.equal(k.ot.soru, null);
  k.goster({ kalan: [441, 396], sira: 2, toplam: 60, atilan: 3 }); k.goster({ kalan: [441, 396], sira: 1 }); assert.deepEqual([k.d().kalan[2], k.d().sira], [396, 1], 'okuma sürer');
});
test('ilk legde elle seçilen başlayan, ekrandaki yüzünden geri dönmez', () => { const k = kur(bas()); k.goster({ sira: 2 }, 3000); assert.equal(k.d().sira, 2, 'ekrana uyar'); k.s.l = yereleUygula(k.s.l, [{ t: 'sira', oyuncu: 1 }], 0); k.ot.skor(); k.goster({ sira: 2 }, 10_000); assert.equal(k.d().sira, 1); assert.equal(macHesapla(k.s.l).cevir.length, 0, 'atış yokken başlayan değişir'); });

// —— ikinci set: skor programının leg sayısı bizimkiyle aynı yerden başlamayabilir (26.12.2026, sayaç ikinci sette duruyordu)
/** Sahte maçı baştan sona izler; ekrandaki leg sayısı gor() ile değiştirilir */
const setOyna = (m: number, gor: (oyun: [number, number], leg: number) => [number, number], l0?: MacOlayi[]) => {
  const b = (m % 2) as 0 | 1, zor: Zorluk = m % 3 ? { duzelt: 0.15, sonra: 0.07, geri: 0.05, perde: 0.02, hizli: 0, yer: false, patlama: (['yazi', 'sayi', 'sifir'] as const)[m % 3], ara: (['sifir', 'perde'] as const)[m % 2] } : SAKIN, mac = new SahteMac(rastgele(m * 173), zor, b, [0.5, 0.5]), k = kur(l0 ?? bas((b + 1) as No)); let soruT = 0, legSoru = 0, soru = 0;
  const gercek = () => { const y = bas((b + 1) as No); for (const o of mac.oyunlar) { for (const x of o.turlar) y.push({ tur: 'atis', zaman: 0, oyuncu: (x.p + 1) as No, puan: x.puan }); if (o.bitti) y.push({ tur: 'oyun-bitti', zaman: 0, oyuncu: (o.bitti.p + 1) as No, ok: o.bitti.ok }); } return y; };
  k.s.yazinca = () => k.d().oyunlar.forEach((o, i) => o.turlar.forEach(([n, p], j) => { const x = mac.oyunlar[i]?.turlar[j]; assert.ok(x && x.p + 1 === n && x.puan === p, `${m}. maç ${i + 1}. leg ${j + 1}. tur ${n}/${p}, gerçekte ${x ? `${x.p + 1}/${x.puan}` : 'yok'}`); }));
  while (k.s.t < 3 * 3600_000 && !k.d().kazanan) {
    k.s.t += 160; mac.ilerle(k.s.t); const g = gozlem(mac.d); if (g) g.oyun = gor([mac.d.oyun[0], mac.d.oyun[1]], mac.oyunlar.length); k.izci.kare(g, k.s.t); const d = k.d();
    if (d.bekleyen) { const o = mac.oyunlar[d.oyunlar.length - 1]?.bitti; if (o) k.s.l = [...k.s.l, { tur: 'oyun-bitti', zaman: 0, oyuncu: d.bekleyen.oyuncu, ok: o.ok }]; }
    if (k.ot.soru?.leg) { legSoru++; k.ot.legEvet(); } else if (k.ot.soru) { soruT ||= k.s.t; if (k.s.t - soruT > 2000) { soruT = 0; soru++; k.ot.tusla(); k.s.l = gercek(); k.ot.skor(); k.ot.don(); } } else soruT = 0; k.ot.skor();
  }
  assert.ok(k.d().kazanan, `${m}. maç bitti`); assert.equal(ozet(k.s.l), ozet(gercek())); return { legSoru, soru, tur: mac.oyunlar.reduce((x, o) => x + o.turlar.length, 0) };
};
test('ikinci set: ekrandaki leg sayısı önceki setten sürüyorsa sayaç durmaz, soru da çıkmaz', () => {
  for (const f of [[5, 3], [2, 5], [5, 0], [9, 10]] as const) for (let m = 1; m <= 6; m++) { const y = setOyna(m, ([a, b]) => [a + f[0], b + f[1]]); assert.equal(y.legSoru, f[0] === 9 ? 1 : 0, 'üçüncü sette bir kez sorulur'); assert.ok(y.soru < y.tur * 0.05, `soru ${y.soru} / ${y.tur}`); }
});
test('skor programında her leg ayrı maçsa (leg sayısı sıfırlanıyorsa) sayaç sürer', () => {
  for (let m = 1; m <= 12; m++) { let leg = 0, ilk: [number, number] = [0, 0]; const y = setOyna(m, ([a, b], n) => { if (n !== leg) { leg = n; ilk = [a, b]; } return [a - ilk[0], b - ilk[1]]; }); assert.ok(y.soru < y.tur * 0.05, `soru ${y.soru} / ${y.tur}`); }
});
test('leg sayısı belirsizse bir kez sorulur; evet denince set boyunca sürer', () => { for (let m = 1; m <= 6; m++) { const y = setOyna(m, ([a, b]) => [a + 1, b]); assert.equal(y.legSoru, 1, `${m}. maç`); } });
test('leg sorusu: yazılmaz, turdan sonra da durur; hayır deyip okumaya dönünce yeniden sorulur', () => {
  const k = kur(bas()); k.goster({ oyun: [1, 0] }, 4000); assert.deepEqual([k.ot.soru?.leg, k.ot.soru?.oyun], [true, [1, 0]]); k.goster({ oyun: [1, 0], kalan: [441, 501], toplam: 60, atilan: 3 }); k.goster({ oyun: [1, 0], kalan: [441, 501], sira: 2 }, 4000); assert.deepEqual([k.ot.soru?.leg, k.s.yazilan.length], [true, 0]);
  k.ot.legEvet(); k.goster({ oyun: [1, 0], kalan: [441, 501], sira: 2 }, 4000); assert.deepEqual(k.ot.soru?.oneri, [{ oyuncu: 1, puan: 60 }], 'arada atılan tur sorulur'); k.ot.evet(); k.ot.skor(); k.goster({ oyun: [1, 0], kalan: [441, 501], sira: 2 }, 4000); assert.deepEqual([k.d().kalan[1], k.ot.soru], [441, null]);
  const h = kur(bas()); h.goster({ oyun: [1, 0] }, 4000); h.ot.tusla(); assert.equal(h.ot.soru, null); h.ot.don(); h.goster({ oyun: [1, 0] }, 4000); assert.equal(h.ot.soru?.leg, true, 'sessizce beklemez');
});
test('kaçan leg kendiliğinden kabul edilmez: kopukken leg oynandıysa sorulur', () => {
  const k = kur(bas()); k.goster({}); k.goster(null, 60_000); assert.equal(k.ot.hal, 'koptu'); k.goster({ oyun: [0, 1] }, 4000); assert.deepEqual([k.ot.soru?.leg, k.d().skor[2], k.s.yazilan.length], [true, 0, 0]);
});
test('legin ortasında okuma yeniden açılınca leg sayısı başka olsa da kalanlar aynıysa sürer', () => {
  const k = kur(at(bas(), 60, 45)); k.goster({ kalan: [441, 456], oyun: [6, 3] }, 3000); assert.equal(k.ot.soru, null); k.goster({ kalan: [341, 456], oyun: [6, 3], toplam: 100, atilan: 3 }); k.goster({ kalan: [341, 456], oyun: [6, 3], sira: 2 }); assert.deepEqual([k.d().kalan[1], k.d().sira], [341, 2]);
});
test('hesap tutmazken tuşla girişe geçip dönünce soru yeniden çıkar', () => {
  const k = kur(bas()); k.goster({}); k.goster({ kalan: [441, 430], sira: 2 }, 5000); assert.ok(k.ot.soru); k.ot.tusla(); k.ot.don(); k.goster({ kalan: [441, 430], sira: 2 }, 5000); assert.ok(k.ot.soru, 'sessizce durmaz');
});

// —— süren maça ekrandaki skordan devam (26.12.2026: "Ekranda ne varsa onu okusun ve onu girsin")
test('ekrandaki skor alınır: 2000 rastgele durumda kalanlar ve sıra ekrandakiyle aynı olur, tek tur 60’ı geçmez', () => {
  const r = rastgele(41); let geri = 0;
  for (let i = 0; i < 2000; i++) {
    let l = bas((1 + Math.floor(r() * 2)) as No); for (let n = Math.floor(r() * 9); n > 0; n--) { const d = macHesapla(l), p = Math.floor(r() * 100); if (d.kalan[d.sira] - p > 1) l = at(l, p); }
    const e = { kalan: [2 + Math.floor(r() * 500), 2 + Math.floor(r() * 500)] as [number, number], sira: (1 + Math.floor(r() * 2)) as No }, y = ekranaGetir(macHesapla(l), e)!; assert.ok(y); if (y.some((x) => x.t === 'geri')) geri++;
    const d = macHesapla(yereleUygula(l, y, 0)); assert.deepEqual([d.kalan[1], d.kalan[2], d.sira, d.skor[1] + d.skor[2]], [...e.kalan, e.sira, 0]); assert.ok(y.every((x) => x.t !== 'atis' || (x.puan >= 0 && x.puan <= 60)));
  }
  assert.ok(geri > 100); const l = at(bas(), 60, 45); assert.deepEqual(ekranaGetir(macHesapla(l), { kalan: [441, 456], sira: 1 }), [], 'aynıysa dokunulmaz');
});
test('burada olmayan leg kazananıyla yazılır; setin son leg’i böyle yazılmaz', () => {
  for (const n of [1, 2] as const) for (const b of [1, 2] as const) { let l = at(bas(b), 60, 26, 140); for (let i = 1; i <= 4; i++) { l = yereleUygula(l, eksikLeg(macHesapla(l), n)!, 0); const d = macHesapla(l); assert.deepEqual([d.skor[n], d.skor[3 - n], d.kalan[1], d.kalan[2]], [i, 0, 501, 501]); } assert.equal(eksikLeg(macHesapla(l), n), null, 'beşinci leg tuşla girilir'); assert.equal(macHesapla(l).kazanan, null); }
});
test('ikinci sette takılan maç: ekrandaki skor tek dokunuşla alınır, okuma oradan sürer', () => {
  const k = kur(bas()); k.goster({ kalan: [341, 402], oyun: [7, 4], sira: 2, toplam: 45, atilan: 2 }, 4000); assert.deepEqual([k.ot.soru?.ekran, k.ot.soru?.eksik, k.s.yazilan.length], [{ kalan: [341, 447], sira: 2 }, [7, 4], 0]);
  k.ot.ekraniAl(); assert.deepEqual([k.d().kalan[1], k.d().kalan[2], k.d().sira, k.d().skor[1], k.d().skor[2]], [341, 447, 2, 0, 0]); k.goster({ kalan: [341, 402], oyun: [7, 4], sira: 2, toplam: 45, atilan: 2 }, 4000); assert.equal(k.ot.soru, null);
  k.goster({ kalan: [341, 387], oyun: [7, 4], sira: 2, toplam: 60, atilan: 3 }); k.goster({ kalan: [341, 387], oyun: [7, 4], sira: 1 }); assert.deepEqual([k.d().kalan[2], k.d().sira, k.d().oyunlar[0].turlar.at(-1)], [387, 1, [2, 60]], 'sonraki tur ekrandan yazılır');
});
test('önceki setin legleri üstüne bir leg kaçmışsa sessizce atlanmaz, sorulur', () => { const k = kur(bas()); k.goster({ oyun: [6, 3] }, 4000); assert.deepEqual([k.ot.soru?.leg, k.s.yazilan.length], [true, 0]); });
test('ekranda bir leg fazlaysa kazananı seçilir, süren leg de ekrana getirilir', () => {
  const k = kur(at(bas(), 60, 45)); k.goster({ kalan: [401, 501], oyun: [0, 1], sira: 2 }, 4000); assert.deepEqual(k.ot.soru?.eksik, [0, 1]); k.ot.legAldi(2); const d = k.d(); assert.deepEqual([d.skor[1], d.skor[2], d.kalan[1], d.kalan[2], d.sira], [0, 1, 401, 501, 2]);
  k.goster({ kalan: [401, 501], oyun: [0, 1], sira: 2 }, 4000); assert.equal(k.ot.soru, null); k.goster({ kalan: [401, 441], oyun: [0, 1], sira: 2, toplam: 60, atilan: 3 }); k.goster({ kalan: [401, 441], oyun: [0, 1], sira: 1 }); assert.equal(k.d().kalan[2], 441);
});
test('ikinci sette iki leg kaçmışsa (ekranda 6–4, önceki set 5–3): kazananlar seçilir, kalan fark önceki settir, skor alınır', () => {
  const k = kur(bas()), g = { kalan: [441, 456] as [number, number], oyun: [6, 4] as [number, number], sira: 1 as const }; k.goster(g, 4000); assert.deepEqual(legSecenek(k.ot.soru!, k.d()), [1, 2]); k.ot.legAldi(1); k.ot.skor(); k.goster(g, 4000); assert.deepEqual([k.ot.soru?.eksik, legSecenek(k.ot.soru!, k.d())], [[5, 4], []]);
  k.ot.ekraniAl(); assert.deepEqual([k.d().skor[1], k.d().skor[2], k.d().kalan[1], k.d().kalan[2], k.d().sira], [1, 0, 441, 456, 1]); k.goster(g, 4000); assert.equal(k.ot.soru, null); k.goster({ ...g, kalan: [381, 456], toplam: 60, atilan: 3 }); k.goster({ ...g, kalan: [381, 456], sira: 2 }); assert.equal(k.d().kalan[1], 381);
});
test('patlamış olabilecek tur ve biten leg ekrandayken skor alınmaz', () => {
  const k = kur(bas()); k.goster({ kalan: [40, 300], sira: 1, toplam: 60, atilan: 3 }, 4000); assert.ok(k.ot.soru); assert.equal(k.ot.soru!.ekran, undefined); k.ot.ekraniAl(); assert.equal(k.s.yazilan.length, 0); k.goster({ kalan: [40, 300], sira: 2 }, 4000); assert.deepEqual(k.ot.soru?.ekran, { kalan: [40, 300], sira: 2 });
  const h = kur(bas()); h.goster({ kalan: [0, 300], sira: 1, toplam: 40, atilan: 1 }, 4000); assert.equal(h.ot.soru?.ekran, undefined);
});
test('maçın ortasından başlayan okuma: 60 maçta ekrandaki skor alınır, set doğru leg’lerle biter', () => {
  let alinan = 0, legler = 0;
  for (let m = 1; m <= 60; m++) {
    const r = rastgele(m * 211), b = (m % 2) as 0 | 1, mac = new SahteMac(r, m % 3 ? { duzelt: 0.15, sonra: 0.07, geri: 0.05, perde: 0.02, hizli: 0, yer: false, patlama: (['yazi', 'sayi', 'sifir'] as const)[m % 3], ara: (['sifir', 'perde'] as const)[m % 2] } : SAKIN, b, [0.5, 0.5]), k = kur(bas((b + 1) as No)), ofset = m % 4 === 0 ? [5, 3] : [0, 0];
    const T = 30_000 + Math.floor(r() * 500_000); while (k.s.t < T && (ofset[0] ? mac.oyunlar.length < 2 : Math.max(mac.d.oyun[0], mac.d.oyun[1]) < 3)) { k.s.t += 160; mac.ilerle(k.s.t); }
    let t0 = 0; while (k.s.t < 3 * 3600_000 && !k.d().kazanan) {
      k.s.t += 160; mac.ilerle(k.s.t); const g = gozlem(mac.d); if (g) g.oyun = [mac.d.oyun[0] + ofset[0], mac.d.oyun[1] + ofset[1]]; k.izci.kare(g, k.s.t); const d = k.d(), s = k.ot.soru;
      if (d.bekleyen) { const o = mac.oyunlar[d.oyunlar.length - 1]?.bitti; k.s.l = [...k.s.l, { tur: 'oyun-bitti', zaman: 0, oyuncu: d.bekleyen.oyuncu, ok: o?.ok ?? 3 }]; }
      else if (s) { t0 ||= k.s.t; if (k.s.t - t0 > 1500) { t0 = 0; const x = mac.oyunlar[d.oyunlar.length - 1]?.bitti, eksik = d.skor[1] + d.skor[2] < mac.d.oyun[0] + mac.d.oyun[1]; if (eksik && x && eksikLeg(d, (x.p + 1) as No)) { legler++; k.ot.legAldi((x.p + 1) as No); } else if (s.leg) k.ot.legEvet(); else if (s.oneri) k.ot.evet(); else if (s.ekran && !eksik) { alinan++; k.ot.ekraniAl(); } } } else t0 = 0;
      k.ot.skor();
    }
    const d = k.d(); assert.ok(d.kazanan, `${m}. maç bitti`); assert.deepEqual(d.oyunlar.map((o) => o.kazanan), mac.oyunlar.filter((o) => o.bitti).map((o) => o.bitti!.p + 1), `${m}. maçın leg’leri`);
  }
  assert.ok(alinan > 20 && legler > 20, `alınan ${alinan}, leg ${legler}`);
});
