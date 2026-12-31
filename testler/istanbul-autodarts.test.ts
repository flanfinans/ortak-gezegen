/** Autodarts verisi: uydurma maçlarla okuyan parça (MacIzleyici) ve bizim maça aktaran parça (esle). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SahteAutodarts, type SahteOyuncu, type SahteSecenek } from '../deneme/sahte-autodarts';
import { MacIzleyici, adSade, almaNedeni, macCevabi, macDurumu, okAdi, okDegeri, type OtoKare } from '../src/ortak/istanbul/autodarts';
import { OtoOda, adNo, kareDenetle, sozDenetle } from '../src/ortak/istanbul/oto';
import { dokumCevir, kayitCevir } from '../src/ortak/istanbul/ek';
import type { Dokum } from '../src/ortak/istanbul/dokum';
import { SEBEP } from '../src/istanbul/mac/autodarts';
import { yerdeki } from '../src/ortak/istanbul/nokta';
import { DenemeHesabi } from '../src/istanbul/mac/denemeHesap';
import { esle, surenTur, type OtoYer } from '../src/istanbul/mac/esle';
import { yereleUygula, type OtoIs } from '../src/istanbul/mac/otomatik';
import { macHesapla, type MacOlayi, type No } from '../src/ortak/istanbul/mac';

const rastgele = (t: number) => () => { t = (t * 48271) % 2147483647; return t / 2147483647; };
const bas = (baslayan: No = 1): MacOlayi[] => [{ tur: 'mac-basladi', zaman: 0, oyuncular: ['Ferhat', 'Volkan'], baslayan, puan: 501 }];
const at = (l: MacOlayi[], ...p: number[]) => { for (const x of p) l = [...l, { tur: 'atis', zaman: 0, oyuncu: macHesapla(l).sira, puan: x }]; return l; };
const F = { id: '11111111-aaaa-4bbb-8ccc-0000000000f1', ad: 'ferhat' }, V = { id: '22222222-aaaa-4bbb-8ccc-0000000000v2', ad: 'volkan' };
const mac = (s: SahteSecenek = {}, ilk: 0 | 1 = 0, tohum = 7, hedef = 5) => new SahteAutodarts(rastgele(tohum), `mac${tohum}-0001`, [F, V], ilk, s, hedef);
const SECENEKLER: SahteSecenek[] = [{}, { dus: false }, { gecmis: true }, { gecmis: true, dus: false, legArtar: true }, { patla: 'eksi', yerDegis: true }, { patla: 'eksi', gecmis: true, legArtar: true }];
/** Bizim maç + okuyan parça */
const kur = (l0: MacOlayi[], yer: OtoYer = [1, 2], bag = { a: 0, b: 0 }) => {
  const s = { l: l0, iz: new MacIzleyici(), kare: null as OtoKare | null, son: '' as string, isler: [] as OtoIs[], neden: undefined as string | undefined };
  return { s, d: () => macHesapla(s.l), al(m: SahteAutodarts, bekle = false) { const h = macDurumu(m.metin()); assert.ok(h); s.kare = s.iz.al(h); assert.ok(s.kare && kareDenetle(JSON.parse(JSON.stringify(s.kare))), 'kare geçerli'); return this.esle(bekle); },
    esle(bekle = false) { const y = esle(macHesapla(s.l), s.kare!, yer, bag, { bekle }); s.isler = y.isler; s.neden = y.neden; s.l = yereleUygula(s.l, y.isler, 1); const iki = esle(macHesapla(s.l), s.kare!, yer, bag, { bekle }); if (!y.neden) assert.deepEqual(iki.isler, [], `aynı kare ikinci kez iş çıkarmaz: ${JSON.stringify([y.isler, iki])}`); return y; } };
};
const gercek = (m: SahteAutodarts, yer: OtoYer = [1, 2]) => m.legler.map((o) => [o.turlar.map((t) => [yer[t.p], t.puan]), o.kazanan === null ? null : yer[o.kazanan], o.ok]);
const bizde = (l: MacOlayi[]) => macHesapla(l).oyunlar.map((o) => [o.turlar, o.kazanan, o.ok]);

test('ok adları', () => {
  assert.deepEqual([{ number: 20, multiplier: 3 }, { number: 20, multiplier: 1 }, { number: 16, multiplier: 2 }, { number: 25, multiplier: 1 }, { number: 25, multiplier: 2 }, { number: 17, multiplier: 0, name: 'M17' }, { name: 'Miss', number: 0, multiplier: 0 }, { name: 'T19' }, { name: 'S5' }, { name: 'Bull' }, null].map(okAdi), ['T20', '20', 'D16', '25', 'BULL', '0', '0', 'T19', '5', 'BULL', '0']);
  assert.equal(['T20', 'D16', '5', '25', 'BULL', '0'].map(okDegeri).join(), '60,32,5,25,50,0');
});
test('yalnız maç durumuna bakılır; başka kanal, bozuk metin, başka oyun, bilgisayarla maç alınmaz', () => {
  for (const x of ['', '{', 'null', JSON.stringify({ channel: 'autodarts.boards', topic: 'x.state', data: {} }), JSON.stringify({ channel: 'autodarts.matches', topic: 'x.events', data: {} }), 5, null]) assert.equal(macDurumu(x), null);
  const d = mac().durum(), iz = new MacIzleyici(); assert.equal(iz.al({ ...d, variant: 'Cricket' }), null); assert.equal(iz.al({ ...d, players: [d.players[0]] }), null); assert.equal(iz.al({ ...d, players: [d.players[0], { ...d.players[1], cpuPPR: 60 }] }), null); assert.equal(iz.al(null), null); assert.ok(iz.al(d));
});
test('skoru alınmayan maçın nedeni bellidir; bizim maçta, biten maçta ve bull atışında neden yoktur', () => {
  const n = (s: SahteSecenek) => almaNedeni(macDurumu(mac(s).metin())); assert.deepEqual([n({}), n({ bot: 1 }), n({ bot: 0 }), n({ tek: true }), n({ cok: true }), n({ tur: 'Cricket' }), n({ tur: 'Bull-off' })], [null, 'bot', 'bot', 'tek', 'cok', 'tur', null]);
  const d = mac({ bot: 1 }).durum(); assert.equal(almaNedeni({ ...d, finished: true }), null); for (const x of [null, {}, 5, { id: 'x', variant: 'X01', players: [] }]) assert.equal(almaNedeni(x), null);
  assert.equal(sozDenetle({ e: 2, n: 'bot' }), 'bot'); assert.equal(sozDenetle({ e: 2, n: 'kapandi' }), 'kapandi'); for (const x of [null, { e: 2 }, { e: 2, n: 'x' }, { n: 'bot' }, { e: 2, n: 'bot', am: 'mac' }]) assert.equal(sozDenetle(x), null);
});
test('botlu maç yalnız deneme için okunur, sayfa yenilenince de botlu kalır', () => {
  const m = mac({ bot: 1 }), iz = new MacIzleyici(undefined, true); assert.equal(new MacIzleyici().al(m.durum()), null); m.at('T20'); const k = iz.al(m.durum())!; assert.equal(k.bot, 1); assert.ok(kareDenetle(JSON.parse(JSON.stringify(k)))); assert.deepEqual(k.kisi[1], { ad: 'volkan', k: 'a:bot' });
  const y = new MacIzleyici(JSON.parse(JSON.stringify(iz.sakla())), true); assert.equal(y.kare()?.bot, 1, 'yenilenen sayfa'); m.at('T20'); m.at('T20'); m.cek(); assert.equal(y.al(m.durum())?.bot, 1);
});
test('deneme maçı: 30 tam botlu maç aynı kurallarla sayılır; yeni maçta baştan başlar', () => {
  for (let n = 1; n <= 30; n++) {
    const bot = (n % 2) as 0 | 1, m = new SahteAutodarts(rastgele(n * 71), `bot${n}-0001`, [F, V], (n % 3 ? 0 : 1), { ...SECENEKLER[n % SECENEKLER.length], bot }, 2), iz = new MacIzleyici(undefined, true), h = new DenemeHesabi(), yer: OtoYer = bot ? [1, 2] : [2, 1]; let g = h.al(iz.al(m.durum())!, yer, ['Ferhat', 'Bot'], 1);
    for (let i = 0; i < 3000 && !m.bitti; i++) { if (m.dolu) m.cek(); else m.at(); g = h.al(iz.al(m.durum())!, yer, ['Ferhat', 'Bot'], 1); assert.equal(g.uymaz, false, `${n}/${i}`); if (!m.dolu && m.oklar.length) { assert.deepEqual(g.canli?.oklar, m.oklar); assert.equal(g.canli?.oyuncu, yer[m.tur.p]); } }
    assert.ok(g.bitti); assert.deepEqual([g.d.skor[yer[0]], g.d.skor[yer[1]]], m.skor); const m2 = new SahteAutodarts(rastgele(3), `yeni${n}-0001`, [F, V], 0, { bot }, 2); g = h.al(iz.al(m2.durum())!, yer, ['Ferhat', 'Bot'], 1); assert.deepEqual(g.d.skor.slice(1), [0, 0]); assert.equal(g.bitti, false);
  }
});
test('karede yalnız skor ve iki oyuncu adı vardır', () => {
  const m = mac(); m.at('T20'); const k = new MacIzleyici().al(m.durum())!, y = JSON.stringify(k); for (const x of ['gizli', 'GIZLI', 'email', 'token', 'avatar', 'http', 'board', F.id, V.id]) assert.ok(!y.includes(x), x);
  assert.deepEqual(Object.keys(k).sort(), ['am', 'c', 'e', 'kisi', 'l', 'ta']); assert.deepEqual(Object.keys(k.c!).sort(), ['o', 'p', 'y']); assert.deepEqual(k.kisi.map((x) => Object.keys(x).sort()), [['ad', 'k'], ['ad', 'k']]);
});
test('sayfadan çıkan durumda da yalnız skor alanları vardır', () => {
  const m = mac({ gecmis: true }); m.at('T20'); m.at('5'); const d = macDurumu(m.metin())!, y = JSON.stringify(d); for (const x of ['gizli', 'GIZLI', 'email', 'token', 'avatar', 'http', 'board', 'host', 'createdAt', 'detected', 'entry', 'marks', 'points', 'score"']) assert.ok(!y.includes(x), x);
  const oklar = (d.turns as { throws: object[] }[]).flatMap((t) => t.throws); assert.ok(oklar.length >= 2); for (const o of oklar) assert.deepEqual(Object.keys(o).sort(), ['coords', 'segment'], 'okta yalnız bölüm ve yer');
});
test('her ok anında görünür, tur oklar çekilince yazılır', () => {
  for (const s of SECENEKLER) {
    const m = mac(s), k = kur(bas()); k.al(m); m.at('T20'); k.al(m); assert.deepEqual(surenTur(k.d(), k.s.kare!, [1, 2], okDegeri), { oyuncu: 1, tur: 60, oklar: ['T20'], yerler: k.s.kare!.c!.y }); assert.equal(k.d().oyunlar[0].turlar.length, 0);
    m.at('T20'); m.at('T20'); k.al(m); assert.equal(surenTur(k.d(), k.s.kare!, [1, 2], okDegeri)?.tur, 180); assert.equal(k.d().kalan[1], 501, 'daha kesinleşmedi'); m.cek(); k.al(m); assert.equal(k.d().kalan[1], 321); assert.equal(k.d().sira, 2); assert.deepEqual(k.d().ozel, [], '180 zaten belli'); assert.equal(surenTur(k.d(), k.s.kare!, [1, 2], okDegeri), null);
    m.at('T19'); m.at('T19'); m.at('T19'); k.al(m); m.cek(); k.al(m); assert.deepEqual(k.d().ozel, [[0, 1, 't']], 'üç triple');
  }
});
test('60 tam set: düzeltilen ok, geri alınan tur, patlama; hepsi birebir', () => {
  let duzelt = 0, geri = 0, patla = 0;
  for (let n = 1; n <= 60; n++) {
    const s = SECENEKLER[n % SECENEKLER.length], ilk = (n % 2) as 0 | 1, yer: OtoYer = n % 4 < 2 ? [1, 2] : [2, 1], m = mac(s, ilk, n * 131), k = kur(bas(1), yer), r = rastgele(n * 977); k.al(m);
    for (let i = 0; i < 4000 && !m.bitti; i++) {
      if (!m.dolu) { m.at(); if (m.patladi) patla++; } else { k.al(m, true); if (r() < 0.12) { const j = Math.floor(r() * m.oklar.length); if (m.duzelt(j, ['20', '5', '1', 'T20', '0'][Math.floor(r() * 5)])) duzelt++; k.al(m, true); if (!m.dolu) continue; } m.cek(); }
      k.al(m); assert.equal(k.s.neden, undefined); if (r() < 0.03 && m.geri()) { geri++; k.al(m); }
    }
    assert.ok(m.bitti); k.al(m); assert.deepEqual(bizde(k.s.l), gercek(m, yer), `${n}. set`); assert.ok(k.d().kazanan); assert.ok(!k.d().oyunlar.some((o) => o.yak), 'bitiren ok hep belli');
  }
  assert.ok(duzelt > 100 && geri > 60 && patla > 20, `${duzelt} düzeltme, ${geri} geri, ${patla} patlama`);
});
test('birinci, ikinci ve üçüncü okla bitiş', () => {
  for (const s of SECENEKLER) for (const [ok, son] of [[1, ['D20']], [2, ['20', 'D10']], [3, ['10', '10', 'D10']]] as const) {
    const m = mac(s), k = kur(bas()); const tur = (...o: string[]) => { for (const x of o) { m.at(x); k.al(m); } if (m.kazanan === null) { m.cek(); k.al(m); } };
    tur('T20', 'T20', 'T20'); tur('1', '1', '1'); tur('T20', 'T20', 'T20'); tur('1', '1', '1'); tur('T20', 'T7', '20'); tur('1', '1', '1'); assert.equal(k.d().kalan[1], 40); tur(...son); k.al(m); k.al(m);
    assert.deepEqual([k.d().skor[1], k.d().oyunlar[0].ok, k.d().oyunlar[0].yak, k.d().ist[1].tekOk], [1, ok, undefined, ok === 1 ? 1 : 0]); m.cek(); k.al(m); assert.deepEqual([k.d().oyunlar.length, k.d().sira, k.d().skor[1]], [2, 2, 1]);
  }
});
test('leg ve maç bitince aynı haber tekrar gelse de bitiren tur kaybolmaz', () => {
  for (const s of SECENEKLER) { const m = mac(s, 0, 11, 2), iz = new MacIzleyici(); let g = 0; iz.al(m.durum()); while (!m.bitti && g++ < 3000) { if (m.dolu) { for (let i = 0; i < 3; i++) iz.al(m.durum()); m.cek(); } else m.at(); iz.al(m.durum()); } for (let i = 0; i < 3; i++) iz.al(m.durum()); assert.deepEqual(iz.kare()!.l.map((x) => [x.p, x.w, x.o]), m.legler.map((o) => [o.turlar.map((t) => t.puan), o.kazanan, o.ok])); }
});
test('kalan aşılınca skor turun başına döner; 1 kalması ve double olmadan bitirmek de patlar', () => {
  for (const s of SECENEKLER) for (const son of [['T20'], ['19', '20'], ['20', '20']]) {
    const m = mac(s), k = kur(bas()), tur = (...o: string[]) => { for (const x of o) m.at(x); k.al(m); m.cek(); k.al(m); }; tur('T20', 'T20', 'T20'); tur('1'); tur('T20', 'T20', 'T20'); tur('1'); tur('T20', 'T7', '20'); tur('1');
    for (const x of son) { m.at(x); k.al(m); } assert.equal(k.s.kare!.c?.b, 1, son.join()); assert.equal(k.d().kalan[1], 40); m.cek(); k.al(m); assert.deepEqual([k.d().kalan[1], k.d().sira, k.d().oyunlar[0].turlar.at(-1)], [40, 2, [1, 0]]);
  }
});
test('bağlantı kopması: kaçan turlar kalan puandan tamamlanır, hiçbir atış iki kez yazılmaz', () => {
  let tam = 0, eksik = 0;
  for (let n = 1; n <= 80; n++) {
    const s = SECENEKLER[n % SECENEKLER.length], m = mac(s, (n % 2) as 0 | 1, n * 57), k = kur(bas(1)), r = rastgele(n * 31); let kor = 0; k.al(m);
    for (let i = 0; i < 4000 && !m.bitti; i++) { if (!m.dolu) m.at(); else m.cek(); if (kor > 0) kor--; else if (i > 3 && r() < 0.04) kor = 1 + Math.floor(r() * 30); if (kor && !m.bitti) continue; k.al(m); if (k.s.neden) break; const d = k.d(), leg = m.legler.length - 1; if (d.kazanan || m.kazanan !== null) continue; assert.deepEqual([d.skor[1], d.skor[2]], m.skor, `${n}: leg skoru`); assert.deepEqual([d.kalan[1], d.kalan[2]], m.kalan, `${n}: ${leg}. leg kalan`); if (m.legler[leg].turlar.length || m.tur.oklar.length) assert.equal(d.sira, m.tur.p + 1, `${n}: sıra`); }
    if (k.s.neden) { eksik++; assert.equal(k.s.neden, 'son-leg'); assert.ok(Math.max(k.d().skor[1], k.d().skor[2]) === 4, 'yalnız seti bitiren leg görülmediyse sorulur'); } else { tam++; assert.equal(k.d().kazanan, m.kazanan! + 1); assert.deepEqual([k.d().skor[1], k.d().skor[2]], m.skor); }
  }
  assert.ok(tam > 60, `${tam} tam, ${eksik} soruldu`);
});
test('sayfa yenilenince okuyan parça kaldığı yerden sürer', () => {
  const m = mac({}, 0, 99), k = kur(bas()); for (let i = 0; i < 4000 && !m.bitti; i++) { if (!m.dolu) m.at(); else m.cek(); if (i % 7 === 0) k.s.iz = new MacIzleyici(JSON.parse(JSON.stringify(k.s.iz.sakla()))); k.al(m); } assert.deepEqual(bizde(k.s.l), gercek(m));
});
test('ortasından bağlanınca: biten legler kazananıyla, süren leg kalan puanıyla gelir', () => {
  let ilkOk = 0, gorulen = 0; for (let n = 1; n <= 40; n++) { const m = mac({ legArtar: n % 2 === 0, gecmis: n % 3 === 0, dus: n % 5 === 0 ? false : undefined }, 0, n * 17); while (m.legler.length < 4 && !m.bitti) { if (!m.dolu) m.at(); else m.cek(); } if (m.bitti) continue; for (let i = 0; i < 9; i++) { if (!m.dolu) m.at(); else m.cek(); } if (m.kazanan !== null || m.legler.length !== 4) continue; const k = kur(bas()); k.al(m); if (!k.s.kare!.l.length) { ilkOk++; while (!m.dolu) m.at(); m.cek(); k.al(m); } if (m.legler.length !== 4) continue; assert.deepEqual([k.d().skor[1], k.d().skor[2], k.d().kalan[1], k.d().kalan[2]], [...m.skor, ...m.kalan]); gorulen++; while (!m.bitti) { if (!m.dolu) m.at(); else m.cek(); k.al(m); } assert.deepEqual([k.d().skor[1], k.d().skor[2]], m.skor); }
  assert.ok(gorulen > 15 && ilkOk > 3, `${gorulen} maç, ${ilkOk} kez turun ortasında`);
});
test('yarım set öbür evde sürer: yeni Autodarts maçının legleri kaldığı yerden sayılır', () => {
  let l = bas(); const m1 = mac({}, 0, 5), k1 = kur(l); while (m1.legler.length < 4) { if (!m1.dolu) m1.at(); else m1.cek(); k1.al(m1); } l = k1.s.l; const once = macHesapla(l).skor; assert.equal(once[1] + once[2], 3);
  const m2 = mac({ yerDegis: true }, 1, 6), k2 = kur(l, [1, 2], { a: 0, b: 3 }); k2.al(m2); assert.equal(k2.d().skor[1] + k2.d().skor[2], 3); while (!k2.d().kazanan && !m2.bitti) { if (!m2.dolu) m2.at(); else m2.cek(); k2.al(m2); assert.equal(k2.s.neden, undefined); }
  assert.ok(k2.d().kazanan); assert.deepEqual([k2.d().skor[1], k2.d().skor[2]], [once[1] + m2.skor[0], once[2] + m2.skor[1]].map((x, i) => (m2.kazanan === i && !m2.bitti ? x + 1 : x)));
});
test('yarım kalan leg: yeni maçta ilk ok atılana kadar durur, sonra o leg baştan başlar', () => {
  const l = at(bas(), 60, 45, 100, 85), k = kur(l), m = mac({}, 1); k.al(m); assert.deepEqual(k.s.isler, []); assert.equal(k.d().kalan[1], 341); m.at('20'); k.al(m); assert.deepEqual([k.d().kalan[1], k.d().kalan[2], k.d().sira, k.d().oyunlar[0].turlar.length], [501, 501, 2, 0]);
});
test('eski setin legleri yeni sete sayılmaz', () => {
  const m = mac({}, 0, 21, 9); while (m.legler.length < 4) { if (!m.dolu) m.at(); else m.cek(); } const k = kur(bas(), [1, 2], { a: 3, b: 0 }); k.al(m); assert.deepEqual([k.d().skor[1], k.d().skor[2]], [0, 0]);
});
test('elle girilmiş leg bozulmaz; kazanan başkaysa yazılmaz, sorulur', () => {
  const m = mac({}, 0, 33), tur = (...o: string[]) => { for (const x of o) m.at(x); if (m.kazanan === null) m.cek(); }; tur('T20', 'T20', 'T20'); tur('1'); tur('T20', 'T20', 'T20'); tur('1'); tur('T20', 'T7', 'D10'); tur('1'); tur('D20'); const w = 1 as No; assert.equal(m.kazanan, 0); m.cek(); m.at('5');
  const elle = (n: No): MacOlayi[] => { let l = bas(n); l = at(l, 180, 26, 180, 26, 141); return [...l, { tur: 'oyun-bitti', zaman: 0, oyuncu: n, ok: 3 }]; };
  const k = kur(elle(w)), once = JSON.stringify(k.d().oyunlar[0]); k.al(m); assert.equal(JSON.stringify(k.d().oyunlar[0]), once); assert.equal(k.s.neden, undefined); const z = kur(elle(2)); z.al(m); assert.equal(z.s.neden, 'kazanan'); assert.equal(z.d().skor[2], 1);
});
test('tuşla yanlış girilen son tur düzelir, elle girilen doğru turlar kalır', () => {
  const m = mac(), izle = new MacIzleyici(), tur = (...o: string[]) => { for (const x of o) { m.at(x); izle.al(m.durum()); } m.cek(); izle.al(m.durum()); }; tur('T20', '20', '20'); tur('20', '5', '1'); tur('T20', 'T20', '0');
  const kurY = (l: MacOlayi[]) => { const k = kur(l); k.s.kare = izle.kare(); return k; }, iz = kurY(at(bas(), 100, 26, 120)); iz.esle(); assert.deepEqual(iz.s.isler, []); const y = kurY(at(bas(), 100, 26, 60)); y.esle(); assert.deepEqual(y.s.isler, [{ t: 'duzelt', oyuncu: 1, puan: 120 }]); assert.equal(y.d().kalan[1], 281);
  const f = kurY(at(bas(), 100, 26, 120, 45)); f.esle(); assert.deepEqual([f.d().sira, f.d().kalan[2]], [2, 475], 'fazla girilen tur geri alınır');
});
test('leg bitişi geri alınırsa bizde de geri alınır', () => {
  const m = mac(), k = kur(bas()), tur = (...o: string[]) => { for (const x of o) { m.at(x); k.al(m); } if (m.kazanan === null) { m.cek(); k.al(m); } }; tur('T20', 'T20', 'T20'); tur('1'); tur('T20', 'T20', 'T20'); tur('1'); tur('T20', 'T7', '20'); tur('1'); tur('D20'); assert.equal(k.d().skor[1], 1);
  m.duzelt(0, '20'); k.al(m); assert.deepEqual([k.d().skor[1], k.d().kalan[1], k.d().sira], [0, 40, 1]); m.at('D10'); k.al(m); assert.deepEqual([k.d().skor[1], k.d().oyunlar[0].ok], [1, 2]);
});

test('okun yeri: her okla gelir, düzeltilen ve elle girilen okta yoktur, hiç gelmezse skor aynı sürer', () => {
  const m = mac(), iz = new MacIzleyici(), al = () => iz.al(macDurumu(m.metin()))!; al(); m.at('T20'); m.at('5'); let c = al().c!; assert.deepEqual(c.o, ['T20', '5']); assert.equal(c.y?.length, 2); assert.deepEqual(c.y!.map((x) => yerdeki(x!)), ['T20', '5']);
  assert.ok(m.duzelt(1, '1')); c = al().c!; assert.deepEqual(c.o, ['T20', '1']); assert.ok(c.y![0]); assert.equal(c.y![1], null, 'düzeltilen okun eski yeri gösterilmez');
  const d = m.durum() as { turns: { throws: { entry: string }[] }[] }; for (const e of ['manual_coords', 'manual_keyboard', 'corrected_bouncer', 'fill_miss']) { d.turns[0].throws[0].entry = e; assert.equal(iz.al(macDurumu(JSON.stringify({ channel: 'autodarts.matches', topic: 'x.state', data: d })))!.c!.y, undefined, e); }
  const bozuk = m.durum() as { turns: { throws: { coords: unknown }[] }[] }; for (const k of [null, {}, { x: 'a', y: 1 }, { x: 9, y: 0 }, { x: 0.1 }, 5]) { bozuk.turns[0].throws[0].coords = k; assert.deepEqual(iz.al(macDurumu(JSON.stringify({ channel: 'autodarts.matches', topic: 'x.state', data: bozuk })))!.c!.o, ['T20', '1']); }
  const y = mac({ yersiz: true }), i2 = new MacIzleyici(); y.at('T20'); assert.deepEqual(i2.al(macDurumu(y.metin()))!.c, { p: 0, o: ['T20'] });
});
test('leg\'i bitiren tur gösterilir, yeni leg başlayınca kalkar; hesaba girmez', () => {
  const m = mac({}, 0, 7, 2), k = kur(bas()); k.al(m); for (const t of [['T20', 'T20', 'T20'], ['1', '1', '1'], ['T20', 'T20', 'T20'], ['1', '1', '1']]) { for (const o of t) m.at(o); k.al(m); m.cek(); k.al(m); }
  for (const o of ['T20', 'T19', 'D12']) m.at(o); k.al(m, true); const f = k.s.kare!; assert.equal(f.c, null); assert.deepEqual(f.f?.o, ['T20', 'T19', 'D12']); assert.equal(k.d().kalan[1], 141, 'leg daha yazılmadı'); assert.equal(surenTur(k.d(), f, [1, 2], okDegeri), null); assert.deepEqual(surenTur(k.d(), f, [1, 2], okDegeri, true)?.oklar, ['T20', 'T19', 'D12']);
  k.esle(); assert.deepEqual(k.d().skor.slice(1), [1, 0]); m.cek(); k.al(m); assert.equal(k.s.kare!.f, undefined);
});
test('eski eklentinin karesi (yer yok) ve bozuk yer kabul edilir', () => {
  const m = mac(); m.at('T20'); m.at('20'); const k = JSON.parse(JSON.stringify(new MacIzleyici().al(m.durum()))) as OtoKare; const eski = { ...k, e: 2, c: { p: k.c!.p, o: k.c!.o } }; assert.deepEqual(kareDenetle(eski), eski);
  for (const y of [5, 'x', [[1, 2]], [[1, 2], [1]], [[1, 2], [1.5, 2]], [[1, 2], [9999, 2]], [null, null], [[1, 2], [1, 2], [1, 2]]]) assert.deepEqual(kareDenetle({ ...k, c: { ...k.c, y } })?.c, eski.c, JSON.stringify(y)); assert.deepEqual(kareDenetle({ ...k, f: { p: 7 } })?.f, undefined); assert.deepEqual(kareDenetle({ ...k, c: { ...k.c, gizli: 1 } })?.c, k.c);
});

// —— kim kim: gerçek verinin biçimi (oyuncu dizisi her leg'de atış sırasında; misafirin hesabı yok, ekleyenin hesabı "hostId"de)
const kisiler = (a: SahteOyuncu, b: SahteOyuncu, s: SahteSecenek = {}, ilk: 0 | 1 = 0) => new SahteAutodarts(rastgele(5), 'kisi-0001', [a, b], ilk, { yerDegis: 'atis', guc0: true, ...s });
const kareler = (m: SahteAutodarts) => new MacIzleyici().al(macDurumu(m.metin())!)!;
test('ad karşılaştırması: büyük küçük harf, Türkçe harf, boşluk ve soyadı fark etmez; ikisi de geçiyorsa bilinmez', () => {
  assert.deepEqual(['Ferhat Şahıs', 'FERHAT', ' f e r h a t ', 'ferhat_34', 'Férhât', 'VOLKAN', 'Volkan İ.', 'volkan ışık', 'Ali', '', 'ferhat & volkan', '👑'].map(adNo), [1, 1, 1, 1, 1, 2, 2, 2, null, null, null, null]); assert.equal(adSade('İstanbul IĞDIR ışık'), 'istanbuligdirisik');
});
test('oyuncular hep ayırt edilir: misafir ekleyenin hesabıyla karışmaz; iki ad aynıysa maçtaki yeriyle bilinir ve sorulur', () => {
  const k = (a: SahteOyuncu, b: SahteOyuncu) => kareler(kisiler(a, b)).kisi.map((x) => x.k); assert.deepEqual(k(F, { id: 'x', ad: 'Volkan', konuk: 'ev' }), ['u0000000000f1', 'a:volkan']); assert.deepEqual(k({ id: 'x', ad: 'Ferhat', konuk: 'ev' }, { id: 'y', ad: 'VOLKAN', konuk: 'ev' }), ['a:ferhat', 'a:volkan']); assert.deepEqual(k(F, { ...F, ad: 'Volkan' }), ['a:ferhat', 'a:volkan'], 'ikisi aynı hesaptan');
  const m = kisiler({ id: 'x', ad: 'Misafir', konuk: true }, { id: 'y', ad: 'misafir', konuk: true }), y = kareler(m); assert.ok(y.kisi.every((x) => x.k.startsWith('s:')) && y.kisi[0].k !== y.kisi[1].k); assert.ok(kareDenetle(JSON.parse(JSON.stringify(y)))); assert.ok(!JSON.stringify(macDurumu(m.metin())).includes('gizli'), 'ekleyenin hesabı sayfadan çıkmaz');
});
test('sayfa açılınca gelen ilk hal: ok atılmadan adlar ve sıra bilinir; canlı kanaldaki haberle birebir aynıdır', () => {
  for (const ilk of [0, 1] as const) { const m = kisiler(F, V, {}, ilk), d = macCevabi(JSON.stringify(m.durum())); assert.ok(d); const k = new MacIzleyici().al(d)!; assert.deepEqual(k, kareler(m)); assert.equal(k.kisi[k.c!.p].ad, ilk ? 'volkan' : 'ferhat'); assert.equal(k.l[0].s, k.c!.p); assert.ok(!JSON.stringify(d).includes('gizli') && !JSON.stringify(d).includes('GIZLI')); }
  for (const x of [null, 5, '', '{"players"', '{"players":[]}', JSON.stringify({ id: 'a', players: [1] }), JSON.stringify([kisiler(F, V).durum()])]) assert.equal(macCevabi(x), null);
});
test('leg değişince dizi yeniden sıralanır: ad, kalan ve sıra aynı kişide kalır; sayfa yenilenince de', () => {
  for (const ilk of [0, 1] as const) { const m = kisiler({ id: 'x', ad: 'Volkan', konuk: 'ev' }, F, {}, ilk); let iz = new MacIzleyici(); for (let i = 0, n = 0; i < 4000 && m.skor[0] + m.skor[1] < 4; i++) { if (m.dolu) m.cek(); else m.at(undefined, 0.9); const k = iz.al(macDurumu(m.metin())!); assert.ok(k); const v = k.kisi.findIndex((x) => x.ad === 'Volkan'); if (!m.dolu && k.c) assert.equal(k.kisi[k.c.p].ad, m.tur.p ? 'ferhat' : 'Volkan'); assert.equal(k.l.at(-1)!.s === v, m.legler.at(-1)!.bas === 0); if (n !== m.legler.length) { n = m.legler.length; iz = new MacIzleyici(JSON.parse(JSON.stringify(iz.sakla()))); } } }
});
const oda = () => { const s = { t: 1_800_000_000_000 }, o = new OtoOda({ saat: () => s.t, rastgele: () => `${s.t}`.padStart(32, 'c') }), kod = o.bagla('ferhat'); return { s, o, kod, yaz: (m: SahteAutodarts) => o.yaz(kod, JSON.parse(JSON.stringify(kareler(m)))), bak: () => o.bak('c', {}, null), kim: (m: SahteAutodarts) => { const k = kareler(m).kisi, y = o.bak('c', {}, null).yer; return y && Object.fromEntries(k.map((x, i) => [x.ad, y[i]])); } }; };
const kisi = (ad: string, no = 0): SahteOyuncu => ({ id: `${no}9999999-aaaa-4bbb-8ccc-00000000000${no}`, ad }), konuk = (ad: string): SahteOyuncu => ({ id: '', ad, konuk: true });
test('eşleme: önce hesap, yoksa ad; benzer iki ad ve tanınmayan ad sorulur, tahmin edilmez', () => {
  for (const [a, b, y] of [[kisi('Volkan', 1), konuk('ferhat şahıs'), { Volkan: 2, 'ferhat şahıs': 1 }], [konuk('ferhat'), konuk('ferhat şahıs'), null], [kisi('volkan', 1), kisi('Volkan K', 2), null], [kisi('ferhat', 1), kisi('okcu', 2), null], [kisi('ferhat volkan', 1), kisi('volkan', 2), null]] as [SahteOyuncu, SahteOyuncu, object | null][]) for (const ilk of [0, 1] as const) { const q = oda(), m = kisiler(a, b, {}, ilk), c = q.yaz(m); assert.equal(c.bizim, y ? true : null, `${a.ad}/${b.ad}`); assert.deepEqual(q.kim(m), y); assert.equal(!!q.bak().soru, !y); }
  // hesabı öğrenilen kişi adını değiştirse de bilinir; aynı ada sahip yeni bir hesap ise sorulur
  const q = oda(); q.yaz(kisiler(kisi('ferhat', 1), kisi('volkan', 2))); const y = kisiler(kisi('Kartal', 1), kisi('zz', 2)); assert.equal(q.yaz(y).bizim, true); assert.deepEqual(q.kim(y), { Kartal: 1, zz: 2 }); assert.equal(q.yaz(kisiler(kisi('ferhat', 5), kisi('volkan', 2))).bizim, null, 'başka bir "ferhat" hesabı');
});
test('aynı adlı iki misafir: ilk leg\'e başlayan sorulur; cevap yalnız o maç içindir', () => {
  const q = oda(), m = kisiler(konuk('Misafir'), konuk('misafir'), {}, 1); assert.equal(q.yaz(m).bizim, null); const d = q.bak(), k = kareler(m); assert.deepEqual(d.soruYer, { i: k.l[0].s, ne: 'ilk' }); const i = d.soruYer!.i, n = i ? [1, 2] : [2, 1]; assert.ok(q.o.eslestir(d.soru!.map((x) => x.k), n)); assert.equal(q.bak().yer![i], 2, 'ilk başlayan Volkan dendi'); assert.equal(q.bak().soru, null);
  const m2 = new SahteAutodarts(rastgele(9), 'kisi-0002', [konuk('Misafir'), konuk('misafir')], 0, { yerDegis: 'atis' }); assert.equal(q.yaz(m2).bizim, null, 'yeni maçta yeniden sorulur');
});
test('tek oyuncu: puan yazılmaz, nedeni söylenir', () => { const q = oda(), m = kisiler(F, V, { tek: true }); assert.equal(new MacIzleyici().al(macDurumu(m.metin())!), null); assert.equal(almaNedeni(macDurumu(m.metin())), 'tek'); q.o.yaz(q.kod, { e: 4, n: 'tek' }); assert.equal(q.bak().sebep, 'tek'); assert.equal(q.bak().kare, undefined); assert.match(SEBEP.tek, /tek oyuncu/); });
test('"Bizim maçımız değil" geri alınabilir: eklenti susturduğu maçı yeniden yollayabileceğini öğrenir', () => { const q = oda(), m = kisiler(kisi('aa', 1), kisi('bb', 2)); q.yaz(m); const k = q.bak().soru!; q.o.eslestir([k[0].k, k[1].k], [0, 0]); assert.equal(q.yaz(m).bizim, false); assert.equal(q.o.yaz(q.kod, { e: 4, n: 'baska' }).bos, undefined); q.o.eslesmeSil(); assert.equal(q.o.yaz(q.kod, { e: 4, n: 'baska' }).bos, true); assert.equal(q.yaz(m).bizim, null); });
test('deneme maçında da ilk sıradaki "Ferhat" sayılmaz: adından bulunur, bulunamazsa boş kalır', () => {
  const dene = (a: SahteOyuncu, b: SahteOyuncu, ilk: 0 | 1) => { const q = oda(), m = kisiler(a, b, {}, ilk); q.o.deneme('ferhat', 'd', { is: 'ac' }); q.yaz(m); const d = q.o.deneme('ferhat', 'd', { is: 'bak' })!; return [d.yer && Object.fromEntries(d.kare!.kisi.map((x, i) => [x.ad, d.yer![i]])), !!d.bizim]; };
  for (const ilk of [0, 1] as const) { assert.deepEqual(dene(kisi('volkan', 1), kisi('Ferhat', 2), ilk), [{ volkan: 2, Ferhat: 1 }, true]); assert.deepEqual(dene(kisi('Ali', 1), kisi('Ferhat', 2), ilk), [{ Ali: 2, Ferhat: 1 }, false]); assert.deepEqual(dene(kisi('Ali', 1), kisi('Veli', 2), ilk), [null, false]); }
});
test('kaydedilmiş set çevrilince skor, legler ve döküm birlikte öbür kişiye geçer; iki kez çevrilince eski hali', () => {
  const m = { skor1: 5, skor2: 3, oyunlar: [1, 2, 1, 1, 2, 2, 1, 1] as No[], kazanan: 'Ferhat', kaybeden: 'Volkan' }, y = kayitCevir(m); assert.deepEqual(y, { skor1: 3, skor2: 5, oyunlar: [2, 1, 2, 2, 1, 1, 2, 2], kazanan: 'Volkan', kaybeden: 'Ferhat' }); assert.deepEqual(kayitCevir(y), m); const d = { l: [[1, 3, 60, 100], [2, 1, 45, 60, 41]] } as unknown as Dokum; assert.deepEqual(dokumCevir(d).l, [[2, 3, 60, 100], [1, 1, 45, 60, 41]]); assert.deepEqual(dokumCevir(dokumCevir(d)), d);
});
