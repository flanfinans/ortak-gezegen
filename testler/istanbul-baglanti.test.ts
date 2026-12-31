/**
 * Autodarts bağlantısı uçtan uca: uydurma Autodarts maçı → eklentinin okuyan parçası → ortak alan (OtoOda) → oyunun okuyucusu → ortak maç.
 * Zaman taklittir. Aynı anda birkaç cihaz, kopan ağ, kapanan sayfa, öbür evde süren set burada denenir.
 */
import './taklit-pencere';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SahteAutodarts, type SahteOyuncu, type SahteSecenek } from '../deneme/sahte-autodarts';
import { MacIzleyici, macDurumu } from '../src/ortak/istanbul/autodarts';
import { CanliOda, okuyor } from '../src/ortak/istanbul/canli';
import type { EkCevap, EkIs } from '../src/ortak/istanbul/ek';
import { OTO, OtoOda, kareDenetle, type OtoIsleri } from '../src/ortak/istanbul/oto';
import { macHesapla, type MacOlayi, type No } from '../src/ortak/istanbul/mac';
import type { Taraf } from '../src/ortak/istanbul/kurallar';
import { AutodartsOkuma } from '../src/istanbul/mac/autodarts';
import { Okuyucu } from '../src/istanbul/mac/okuyucu';
import { OrtakIstemci, ortakOlaylar, type OrtakIstek } from '../src/istanbul/mac/ortak';

const rastgele = (t: number) => () => { t = (t * 48271) % 2147483647; return t / 2147483647; };
const AD: [string, string] = ['Ferhat', 'Volkan'], F = { id: '11111111-aaaa-4bbb-8ccc-0000000000f1', ad: 'ferhatp' }, V = { id: '22222222-aaaa-4bbb-8ccc-0000000000v2', ad: 'vlkn' };
type Cihaz = { ad: string; ben: Taraf; o: OrtakIstemci; k: Okuyucu; bellek: Map<string, string>; kop: boolean; acik: boolean; yazdi: string[] };
type Bilgisayar = { kod: string; iz: MacIzleyici; kop: boolean; kapali: boolean; bekleyen: string | null };

function dunya(tohum = 5) {
  const s = { t: 1_800_000_000_000 }, r = rastgele(tohum), sira: { t: number; no: number; f: () => unknown }[] = []; let no = 0, kodNo = 0;
  const kur = (f: () => unknown, ms: number) => { const x = { t: s.t + ms, no: ++no, f }; sira.push(x); return x; }, birak = (z: unknown) => { const i = sira.indexOf(z as never); if (i >= 0) sira.splice(i, 1); };
  const bosalt = () => new Promise<void>((c) => setImmediate(c));
  const kos = async (ms: number) => { const son = s.t + ms; for (;;) { sira.sort((a, b) => a.t - b.t || a.no - b.no); const x = sira[0]; if (!x || x.t > son) break; sira.shift(); s.t = Math.max(s.t, x.t); void x.f(); await bosalt(); } s.t = son; await bosalt(); };
  const oto: OtoOda = new OtoOda({ saat: () => s.t, rastgele: () => `${++kodNo}`.padStart(32, 'a'), macVar: () => !!oda.otoMac() }), oda: CanliOda = new CanliOda({ saat: () => s.t, kayitli: () => false, oto: () => oto.acikMi });
  const ek = (ben: Taraf, k: string, o: OtoIsleri): EkCevap => {
    const y = { simdi: s.t, ek: true as const, ok: true };
    switch (o.t) { case 'oto-bak': return { ...y, oto: oto.bak(k, o, oda.otoMac()) }; case 'oto-ac': oto.ac(o.acik); oda.tazele(); return y; case 'oto-bagla': return { ...y, kod: oto.bagla(ben) }; case 'oto-kaldir': return { ...y, ok: oto.kaldir(o.id) }; case 'oto-kim': return { ...y, ok: oto.eslestir(o.k, o.n) }; case 'oto-kim-sil': oto.eslesmeSil(); return y; case 'oto-degistir': { const m = oto.bagliMac(), e = m === null ? null : oda.cevrilir(m); if (e) return { ...y, ok: false, neden: e }; const q = oto.degistir(o.k, o.n); if (!q.ok) return { ...y, ok: false }; const b = q.mac === undefined ? null : oda.cevir(q.mac); return { ...y, ...(b === null ? {} : { cevir: b }) }; } case 'oto-deneme': { const d = oto.deneme(ben, k, o); return d ? { ...y, deneme: d } : { ...y, ok: false }; } default: return { ...y, ok: oto.say() }; }
  };
  const cihazlar: Cihaz[] = [];
  const cihaz = (ben: Taraf, ad: string, bellek = new Map<string, string>()): Cihaz => {
    const c = { ad, ben, bellek, kop: false, acik: true, yazdi: [] } as unknown as Cihaz;
    const ag = async <T,>(f: () => T): Promise<T> => { await new Promise<void>((z) => kur(z, 20 + r() * 60)); if (c.kop || !c.acik) throw new Error('kopuk'); return structuredClone(f()); };
    c.o = new OrtakIstemci({ cihaz: `${ad}cihaz`, ben: () => ben, saat: () => s.t, degisti: () => kur(() => c.acik && c.k.bak(), 0), istek: ((islem: string, v: never) => ag(() => { if (islem === 'canli-yaz') { const x = (v as { o: { t: string } }).o; if (x.t !== 'oklar') c.yazdi.push(x.t); } return islem === 'canli-ac' ? oda.ac(ben, v) : islem === 'canli-bak' ? oda.bak(ben, v) : oda.yaz(ben, v); })) as unknown as OrtakIstek });
    c.k = new Okuyucu({ ortak: () => c.o, ben: () => ben, degisti: () => kur(() => c.acik && c.k.bak(), 0) }, { iste: ((o: EkIs) => ag(() => ek(ben, ad, o as OtoIsleri))) as never, bellek: { oku: (a: string) => bellek.get(a) ?? null, yaz: (a: string, v: string | null) => { if (v === null) bellek.delete(a); else bellek.set(a, v); } } as never, saat: () => s.t, kur, birak });
    const don = () => { if (!c.acik) return; void c.o.adim().then((ms) => kur(don, Math.max(30, ms))); }; c.o.uyandir = () => void c.o.adim(); don(); cihazlar.push(c); return c;
  };
  const kapat = (c: Cihaz) => { c.acik = false; c.k.oturum = null; };
  // —— eklentinin olduğu bilgisayar
  const bilgisayar = (ben: Taraf): Bilgisayar => { const b: Bilgisayar = { kod: oto.bagla(ben), iz: new MacIzleyici(), kop: false, kapali: false, bekleyen: null }; const nabiz = () => { if (!b.kapali && !b.kop) { const k = b.iz.kare(); oto.yaz(b.kod, k ? JSON.parse(JSON.stringify(k)) : null, !b.bekleyen); b.bekleyen = null; } kur(nabiz, 25_000); }; nabiz(); return b; };
  const gonder = (b: Bilgisayar, m: SahteAutodarts) => { if (b.kapali) return; const h = macDurumu(m.metin()); const k = h && b.iz.al(h); if (!k) return; assert.ok(kareDenetle(JSON.parse(JSON.stringify(k)))); if (b.kop) { b.bekleyen = 'var'; return; } b.bekleyen = null; kur(() => { oto.yaz(b.kod, JSON.parse(JSON.stringify(k))); }, 40 + r() * 80); };
  return { s, r, kos, oto, oda, ek, cihaz, kapat, bilgisayar, gonder, cihazlar, mac: () => (oda as unknown as { l: { id: number; durum: string; e: unknown[]; kip: string; yazan: Taraf | null; okuma: boolean }[] }).l.at(-1)! };
}
type Dunya = ReturnType<typeof dunya>;
/** Maçı oynatır: ok ok, oklar çekilir; arada düzeltme. dur: bu kadar leg bitince bırakır */
async function oyna(w: Dunya, bl: Bilgisayar[], m: SahteAutodarts, o: { dur?: number; duzelt?: number; her?: (i: number) => void | Promise<void>; adim?: number } = {}) {
  const yolla = () => bl.forEach((b) => w.gonder(b, m)); yolla(); await w.kos(1500);
  for (let i = 0; i < (o.adim ?? 6000) && !m.bitti; i++) {
    if (o.dur !== undefined && m.skor[0] + m.skor[1] >= o.dur) return; await o.her?.(i);
    if (!m.dolu) { m.at(); yolla(); await w.kos(900 + w.r() * 1600); }
    else { if (w.r() < (o.duzelt ?? 0)) { const j = Math.floor(w.r() * m.oklar.length); if (m.duzelt(j, ['20', '5', 'T20', '0'][Math.floor(w.r() * 4)])) { yolla(); await w.kos(700); continue; } } await w.kos(500 + w.r() * 1500); m.cek(); yolla(); await w.kos(700 + w.r() * 1500); }
  }
}
const bizde = (c: Cihaz) => macHesapla(ortakOlaylar(c.o.mac!, c.o.e(), AD)!);
const gercek = (m: SahteAutodarts, yer: [No, No] = [1, 2]) => m.legler.map((o) => [o.turlar.map((t) => [yer[t.p], t.puan]), o.kazanan === null ? null : yer[o.kazanan]]);
const esit = (c: Cihaz, m: SahteAutodarts, yer: [No, No] = [1, 2]) => assert.deepEqual(bizde(c).oyunlar.map((o) => [o.turlar, o.kazanan]), gercek(m, yer));
const ad = (c: Cihaz) => c.k.oturum as AutodartsOkuma | null;
const mac = (w: Dunya, id: string, ilk: 0 | 1 = 0, s: SahteSecenek = {}, hedef = 5, kisi: [SahteOyuncu, SahteOyuncu] = [F, V]) => new SahteAutodarts(w.r, id, kisi, ilk, s, hedef);
/** "Başlat": ayar açık, hesaplar eşleşmiş */
const basla = async (w: Dunya, c: Cihaz, ba: No = 1) => { await w.kos(300); c.o.gor = c.o.ekranda = true; await w.kos(1); const p = c.o.ac({ ba, kip: 'ekran', u: 1000 }); await w.kos(400); await p; c.k.basla('autodarts'); await w.kos(800); };
const eslesmis = (w: Dunya) => { const k = new MacIzleyici().al(new SahteAutodarts(w.r, 'es-0001', [F, V], 0).durum())!; assert.ok(w.oto.eslestir([k.kisi[0].k, k.kisi[1].k], [1, 2])); };

test('hiç dokunmadan tam bir set: bekler, kendisi bağlanır, düzeltmeler işler, set doğru biter', async () => {
  for (let n = 1; n <= 8; n++) {
    const w = dunya(n * 17); w.oto.ac(true); eslesmis(w); const b = w.bilgisayar('ferhat'), c = w.cihaz('ferhat', `aa${n}`); await basla(w, c); assert.equal(ad(c)?.hal, 'bekliyor'); assert.equal(ad(c)?.soru, null);
    await w.kos(40_000); assert.equal(ad(c)?.hal, 'bekliyor', 'maç açılana kadar bekler'); const m = mac(w, `tam${n}-0001`, (n % 2) as 0 | 1, [{}, { dus: false }, { gecmis: true }, { patla: 'eksi' as const, yerDegis: true }][n % 4]);
    await oyna(w, [b], m, { duzelt: 0.12, her: () => { assert.equal(ad(c)?.soru ?? null, null); } }); await w.kos(6000); esit(c, m); assert.ok(bizde(c).kazanan); assert.equal(w.mac().durum, 'bitti'); assert.equal(c.o.uyari, '');
  }
});
test('hesaplar bir kez sorulur, sonraki maçta sorulmaz; ters eşleşmede atışlar yine doğru kişiye gider', async () => {
  const w = dunya(3); w.oto.ac(true); const b = w.bilgisayar('ferhat'), c = w.cihaz('ferhat', 'aa'); await basla(w, c); const m = mac(w, 'soru-0001'); await oyna(w, [b], m, { adim: 5 }); const q = ad(c)!.soru; assert.equal(q?.t, 'kim'); assert.equal(c.o.mac!.e.length, 0, 'cevap gelmeden yazılmaz');
  const p = ad(c)!.kimler([2, 1]); await w.kos(3000); await p; await oyna(w, [b], m, { dur: 2 }); await w.kos(4000); esit(c, m, [2, 1]);
});
test('bağlantı kopması: eklenti, oyun ve ikisi birden; kaçan oklar tamamlanır, hiçbiri iki kez yazılmaz', async () => {
  for (let n = 1; n <= 8; n++) {
    const w = dunya(n * 31), z = rastgele(n * 7); w.oto.ac(true); eslesmis(w); const b = w.bilgisayar('ferhat'), c = w.cihaz('ferhat', `aa${n}`); await basla(w, c); const m = mac(w, `kop${n}-0001`, 0, n % 2 ? {} : { gecmis: true });
    await oyna(w, [b], m, { her: () => { if (z() < 0.05) b.kop = !b.kop; if (z() < 0.05) c.kop = !c.kop; } }); b.kop = c.kop = false; await w.kos(40_000); assert.deepEqual([ad(c)?.hal, ad(c)?.soru ?? null], ['calisiyor', null], JSON.stringify([n, bizde(c).oyunlar.map((o) => [o.turlar.length, o.kazanan, o.turlar]), gercek(m).map((x) => [(x[0] as unknown[]).length, x[1], x[0]]), b.iz.kare()])); esit(c, m); assert.ok(bizde(c).kazanan);
  }
});
test('Autodarts sayfası kapanırsa tuşla giriş açılır; sayfa dönünce kendiliğinden sürer', async () => {
  const w = dunya(9); w.oto.ac(true); eslesmis(w); const b = w.bilgisayar('ferhat'), c = w.cihaz('ferhat', 'aa'); await basla(w, c); const m = mac(w, 'kapan-0001'); await oyna(w, [b], m, { adim: 9 }); assert.ok(okuyor(c.o.mac!, c.o.simdi()));
  b.kapali = true; await w.kos(OTO.sessiz + 5000); assert.equal(ad(c)?.hal, 'koptu'); assert.equal(ad(c)?.neden, 'sayfa'); assert.equal(c.o.mac!.kip, 'tek', 'iki tarafın puanı da bu ekrandan girilir'); b.kapali = false; await oyna(w, [b], m, { adim: 30 }); await w.kos(3000); assert.equal(ad(c)?.hal, 'calisiyor'); assert.equal(c.o.mac!.kip, 'ekran'); const e = bizde(c), g = gercek(m); assert.deepEqual(e.oyunlar.at(-1)!.turlar, g.at(-1)![0]);
});
test('maçı Volkan başlatır; onun bilgisayarı yazar, Ferhat’ın ekranı izler', async () => {
  const w = dunya(12); w.oto.ac(true); eslesmis(w); const b = w.bilgisayar('volkan'), v = w.cihaz('volkan', 'vv'), f = w.cihaz('ferhat', 'ff'); f.o.gor = f.o.ekranda = true; await basla(w, v, 2); const m = mac(w, 'volkan-0001', 1); await oyna(w, [b], m, { duzelt: 0.1 }); await w.kos(6000); esit(v, m); esit(f, m); assert.ok(!f.yazdi.includes('atis')); assert.equal(v.o.mac!.acan, 'volkan');
});
test('yarım set öbür evde: Volkan’ın bilgisayarında, onun Autodarts’ıyla kaldığı yerden sürer; eski legler sayılmaz', async () => {
  const w = dunya(21); w.oto.ac(true); eslesmis(w); const bf = w.bilgisayar('ferhat'), bv = w.bilgisayar('volkan'), f = w.cihaz('ferhat', 'ff'); await basla(w, f); const m1 = mac(w, 'ev1-0001'); await oyna(w, [bf], m1, { dur: 3 }); await w.kos(4000); const once = bizde(f).skor; bf.kapali = true; w.kapat(f); await w.kos(3_600_000);
  const v = w.cihaz('volkan', 'vv'); await w.kos(3000); v.o.gor = v.o.ekranda = true; await w.kos(1500); assert.ok(v.k.acik, 'kendiliğinden bağlanır'); const m2 = mac(w, 'ev2-0001', 1); await oyna(w, [bv], m2, { dur: 1 }); await w.kos(4000); const s = bizde(v).skor; assert.equal(s[1] + s[2], once[1] + once[2] + 1); assert.equal(s[1], once[1] + m2.skor[0]);
  await oyna(w, [bv], m2, { her: () => { if (bizde(v).kazanan) m2.bitti = true; } }); await w.kos(5000); assert.ok(bizde(v).kazanan, 'set öbür evde bitti'); assert.equal(Math.max(bizde(v).skor[1], bizde(v).skor[2]), 5);
});
test('iki bilgisayar ve iki panel aynı anda açık: puanı hep tek cihaz yazar, hiçbir atış iki kez yazılmaz', async () => {
  for (let n = 1; n <= 5; n++) {
    const w = dunya(n * 41), z = rastgele(n * 13); w.oto.ac(true); eslesmis(w); const bf = w.bilgisayar('ferhat'), bv = w.bilgisayar('volkan'), f = w.cihaz('ferhat', 'ff'), v = w.cihaz('volkan', 'vv'), tel = w.cihaz('ferhat', 'tt'); await basla(w, f); v.o.gor = v.o.ekranda = true; const m = mac(w, `iki${n}-0001`, 0, { gecmis: n % 2 === 0 });
    await oyna(w, [bf, bv], m, { duzelt: 0.08, her: () => { if (z() < 0.02) f.kop = !f.kop; if (z() < 0.02) bf.kop = !bf.kop; if (z() < 0.02) v.o.gor = !v.o.gor; if (z() < 0.02) tel.o.gor = !tel.o.gor; assert.ok(w.cihazlar.filter((c) => !c.kop && ad(c)?.yazar).length <= 2); } });
    f.kop = false; bf.kop = false; await w.kos(40_000); for (const c of [f, v, tel]) assert.equal(JSON.stringify(bizde(c).oyunlar.map((o) => [o.turlar, o.kazanan])), JSON.stringify(gercek(m)), `${n} ${c.ad} ${JSON.stringify(ad(c)?.soru)}`); assert.equal(w.cihazlar.filter((c) => ad(c)?.yazar).length, 1);
  }
});
test('maçtan çıkıp geri dönme ve sayfa yenileme: skor arkada işler, kaldığı yerden sürer', async () => {
  const w = dunya(33); w.oto.ac(true); eslesmis(w); const b = w.bilgisayar('ferhat'); let c = w.cihaz('ferhat', 'aa'); await basla(w, c); const m = mac(w, 'cikis-0001'); await oyna(w, [b], m, { dur: 1 }); c.o.gor = c.o.ekranda = false; await oyna(w, [b], m, { dur: 2 }); await w.kos(4000); esit(c, m); assert.ok(okuyor(c.o.mac!, c.o.simdi()), 'ekran kapalıyken de okuyor');
  const bellek = c.bellek; w.kapat(c); c = w.cihaz('ferhat', 'ab', bellek); await oyna(w, [b], m, { dur: 3 }); await w.kos(4000); assert.ok(ad(c)?.yazar); esit(c, m); assert.ok(!c.yazdi.includes('okuma'), 'yenilenince okuma kapatılmaz');
});
test('telefon uyuyunca okumayı açık duran bilgisayar devralır', async () => {
  const w = dunya(44); w.oto.ac(true); eslesmis(w); const b = w.bilgisayar('ferhat'), pc = w.cihaz('ferhat', 'pc'), tel = w.cihaz('ferhat', 'tt'); await basla(w, tel); const m = mac(w, 'tel-0001'); await oyna(w, [b], m, { adim: 12 }); assert.ok(ad(tel)?.yazar); w.kapat(tel); await oyna(w, [b], m, { dur: 1 }); await w.kos(4000); assert.ok(ad(pc)?.yazar); esit(pc, m);
});
test('"Tuşla gir" seçilince kimse üstüne yazmaz; "Autodarts’a dön" deyince eksikler gelir', async () => {
  const w = dunya(55); w.oto.ac(true); eslesmis(w); const b = w.bilgisayar('ferhat'), c = w.cihaz('ferhat', 'aa'), v = w.cihaz('volkan', 'vv'); await basla(w, c); v.o.gor = v.o.ekranda = true; const m = mac(w, 'tus-0001'); await oyna(w, [b], m, { adim: 8 }); ad(c)!.tusla(); await w.kos(1500); assert.equal(c.o.mac!.kip, 'telefon'); const n = c.o.mac!.e.length; await oyna(w, [b], m, { adim: 12 }); assert.equal(c.o.mac!.e.length, n, 'tuşla girişte yazmaz'); assert.ok(!ad(v)?.yazar);
  ad(c)!.don(); await w.kos(3000); assert.equal(ad(c)?.hal, 'calisiyor'); assert.deepEqual(bizde(c).oyunlar.at(-1)!.turlar, gercek(m).at(-1)![0]);
  // öbür panelden tuşla girişe geçilirse okuyan da bırakır
  v.k.basla('autodarts'); await w.kos(1500); assert.equal(ad(v)?.hal, 'baska'); ad(v)!.tusla(); await w.kos(2500); assert.ok(ad(c)!.elle); assert.ok(!ad(c)!.yazar);
  ad(v)!.don(); await w.kos(4000); assert.ok(!ad(c)!.elle && !ad(v)!.elle); assert.equal([c, v].filter((x) => ad(x)!.yazar).length, 1);
});
test('kopukken tuşla girilen turlar sormadan silinmez', async () => {
  const w = dunya(66); w.oto.ac(true); eslesmis(w); const b = w.bilgisayar('ferhat'), c = w.cihaz('ferhat', 'aa'); await basla(w, c); const m = mac(w, 'geri-0001'); await oyna(w, [b], m, { adim: 9 }); ad(c)!.tusla(); await w.kos(1500); const once = c.o.mac!.e.length; for (const p of [45, 60, 41, 26]) { void c.o.yaz({ t: 'atis', p }); await w.kos(800); } assert.equal(c.o.mac!.e.length, once + 4);
  ad(c)!.don(); await w.kos(2500); assert.deepEqual(ad(c)!.soru?.t, 'geride'); assert.equal(c.o.mac!.e.length, once + 4); ad(c)!.cevap(true); await w.kos(4000); assert.equal(ad(c)!.soru, null); assert.deepEqual(bizde(c).oyunlar.at(-1)!.turlar, gercek(m).at(-1)![0]);
});
test('ekrandan okurken bağlantı koparsa okuyucu her yeni skoru hemen öğrenir: arada biten tur kaçmaz', async () => {
  const w = dunya(91), c = w.cihaz('ferhat', 'aa'); w.oto.ac(false); await w.kos(300); c.o.gor = c.o.ekranda = true; await w.kos(1); const p = c.o.ac({ ba: 1, kip: 'ekran', u: 1000 }); await w.kos(400); await p;
  const gorulen: string[] = [], son = () => gorulen.at(-1); (c.k as unknown as { macId: number }).macId = c.o.mac!.id; c.k.kaynak = 'ekran'; c.k.oturum = { hal: 'calisiyor', yazar: true, canli: null, skor: () => gorulen.push(bizde(c).kalan.slice(1).join()), kapat: () => {} } as never;
  void c.o.yaz({ t: 'atis', p: 100 }); await w.kos(1500); assert.equal(son(), '401,501');
  c.kop = true; void c.o.yaz({ t: 'atis', p: 140 }); await w.kos(1500); assert.equal(son(), '401,361'); void c.o.yaz({ t: 'oklar', kim: 1, l: ['T20', '6'], p: 66 }); await w.kos(1500); void c.o.yaz({ t: 'atis', p: 66 }); await w.kos(300); assert.equal(c.o.bekleyen, 2); assert.equal(son(), '335,361');
  c.kop = false; await w.kos(6000); assert.equal(c.o.bekleyen, 0); assert.equal(son(), '335,361');
});
test('tek ayar: kapanınca maç ortasında bile okunmaz, tuşla giriş kalır; açılınca sürer', async () => {
  const w = dunya(77); w.oto.ac(true); eslesmis(w); const b = w.bilgisayar('ferhat'), c = w.cihaz('ferhat', 'aa'); await basla(w, c); const m = mac(w, 'ayar-0001'); await oyna(w, [b], m, { adim: 9 }); w.ek('ferhat', 'aa', { t: 'oto-ac', acik: false }); await w.kos(3000); assert.equal(c.k.acik, false); assert.equal(c.o.oto, false); assert.equal(c.o.mac!.kip, 'tek'); const n = c.o.mac!.e.length; await oyna(w, [b], m, { adim: 12 }); assert.equal(c.o.mac!.e.length, n); assert.deepEqual(w.oto.yaz(b.kod, b.iz.kare()), { ok: false, neden: 'kapali' });
  w.ek('ferhat', 'aa', { t: 'oto-ac', acik: true }); await w.kos(8000); await oyna(w, [b], m, { adim: 4 }); await w.kos(3000); assert.ok(ad(c)?.yazar); assert.deepEqual(bizde(c).oyunlar.at(-1)!.turlar, gercek(m).at(-1)![0]);
});
test('ikisi de maçtayken ayar kapatılırsa iki ekranda da tuşlar gelir; açılınca aynı cihaz sürdürür', async () => {
  const w = dunya(78); w.oto.ac(true); eslesmis(w); const b = w.bilgisayar('volkan'), c = w.cihaz('volkan', 'vv'), f = w.cihaz('ferhat', 'ff'); f.o.gor = f.o.ekranda = true; await basla(w, c); const m = mac(w, 'ayar-0002'); await oyna(w, [b], m, { adim: 9 }); await w.kos(2000); assert.ok(ad(c)?.yazar);
  w.ek('ferhat', 'ff', { t: 'oto-ac', acik: false }); await w.kos(5000); for (const x of [c, f]) { assert.equal(x.o.mac!.kip, 'telefon'); assert.equal(x.k.acik, false); assert.equal(x.k.durdu, false); }
  w.ek('volkan', 'vv', { t: 'oto-ac', acik: true }); await w.kos(8000); await oyna(w, [b], m, { adim: 4 }); await w.kos(3000); assert.ok(ad(c)?.yazar || ad(f)?.yazar); assert.ok(!(ad(c)?.yazar && ad(f)?.yazar)); assert.deepEqual(bizde(c).oyunlar.at(-1)!.turlar, gercek(m).at(-1)![0]);
});
test('Autodarts maçı bizden önce başlamışsa biten legler sorulur; bizim setin legi varsa sorulmaz', async () => {
  const w = dunya(88); w.oto.ac(true); eslesmis(w); const b = w.bilgisayar('ferhat'), m = mac(w, 'erken-0001'); await oyna(w, [b], m, { dur: 2 }); await w.kos(60_000); const c = w.cihaz('ferhat', 'aa'); await basla(w, c); await oyna(w, [b], m, { adim: 6 }); assert.equal(bizde(c).skor[1] + bizde(c).skor[2], 0, 'eski leg sayılmadı'); const y = ad(c)!.soru; if (y) { assert.equal(y.t, 'once'); void ad(c)!.once(true); await w.kos(4000); assert.deepEqual([bizde(c).skor[1], bizde(c).skor[2]], m.skor); }
});
test('set bitince aynı Autodarts maçı yeni sete karışmaz', async () => {
  const w = dunya(99); w.oto.ac(true); eslesmis(w); const b = w.bilgisayar('ferhat'), c = w.cihaz('ferhat', 'aa'); await basla(w, c); const m = mac(w, 'eski-0001', 0, {}, 7); await oyna(w, [b], m, { her: () => { if (bizde(c).kazanan) m.bitti = true; } }); m.bitti = false; await w.kos(5000); assert.ok(bizde(c).kazanan); const n = c.o.mac!.e.length; await oyna(w, [b], m, { adim: 6 }); assert.equal(c.o.mac!.e.length, n, 'biten sete yazılmaz');
});
test('iki bilgisayar: skor çalışandan alınır; öbürü susunca ya da kapanınca geçer, eski maçı açık duran bilgisayar araya girmez', () => {
  const w = dunya(7), k = (id: string, n: number) => { const m = mac(w, id); for (let i = 0; i < n; i++) m.at('20'); return JSON.parse(JSON.stringify(new MacIzleyici().al(m.durum()))); }; w.oto.ac(true); eslesmis(w); const a = w.oto.bagla('ferhat'), b = w.oto.bagla('volkan'), kare = () => w.oto.bak('x', {}, null).kare?.am;
  assert.deepEqual(w.oto.yaz(a, k('evvv-a', 1)), { ok: true, bizim: true }); assert.deepEqual(w.oto.yaz(b, k('evvv-b', 1)), { ok: true, bizim: true, oteki: true }); assert.equal(kare(), 'evvv-a'); w.s.t += 20_000; w.oto.yaz(a, k('evvv-a', 1), true); assert.equal(w.oto.yaz(b, k('evvv-b', 1), true).oteki, true, 'yoklama skoru almaz'); assert.equal(w.oto.yaz(b, k('evvv-b', 2)).oteki, undefined, 'yeni ok atılan bilgisayara geçer'); assert.equal(kare(), 'evvv-b');
  w.s.t += 50_000; assert.equal(w.oto.yaz(a, k('evvv-a', 1), true).oteki, undefined, 'öbürü kapandıysa yoklama yeter'); assert.equal(kare(), 'evvv-a'); assert.ok(w.oto.kaldir(1)); assert.deepEqual(w.oto.yaz(a, k('evvv-a', 2)), { ok: false, neden: 'anahtar' });
});
test('öbür evde ilk leg, skor sırası o bilgisayara geçmeden bitse de sayılır', () => {
  const w = dunya(8); w.oto.ac(true); eslesmis(w); const a = w.oto.bagla('ferhat'), b = w.oto.bagla('volkan'), m = mac(w, 'hizli-b1'), iz = new MacIzleyici(), kare = () => JSON.parse(JSON.stringify(iz.al(m.durum()) ?? iz.kare())), eski = mac(w, 'hizli-a1'); eski.at('20'); w.oto.yaz(a, JSON.parse(JSON.stringify(new MacIzleyici().al(eski.durum()))));
  m.at('20'); assert.equal(w.oto.yaz(b, kare()).oteki, true); for (let i = 0; i < 400 && m.skor[0] + m.skor[1] < 1; i++) { m.at(undefined, 1); if (m.dolu) { w.oto.yaz(b, kare()); m.cek(); } } assert.equal(m.skor[0] + m.skor[1], 1); m.at('20');
  w.s.t += 20_000; assert.equal(w.oto.yaz(b, kare()).oteki, undefined); assert.equal(w.oto.bak('x', {}, { id: 5, b: 1, biten: 3 }).bag?.a, 0, 'ilk görüldüğünde biten leg yoktu'); assert.equal(w.oto.bak('x', {}, { id: 5, b: 1, biten: 3 }).bag?.b, 3);
});
const kareYap = (m: SahteAutodarts, botlu = false) => JSON.parse(JSON.stringify(new MacIzleyici(undefined, botlu).al(m.durum())));
const oda2 = () => { const s = { t: 1_800_000_000_000, mac: false }, o = new OtoOda({ saat: () => s.t, rastgele: () => `${s.t}`.padStart(32, 'b'), macVar: () => s.mac }), kod = o.bagla('ferhat'); s.t++; const kodV = o.bagla('volkan'); return { s, o, kod, kodV, bak: () => o.bak('f1', {}, null) }; };
const bizim = () => new SahteAutodarts(rastgele(3), 'gercek-0001', [F, V], 0), botlu = () => new SahteAutodarts(rastgele(3), 'botlu-0001', [F, V], 0, { bot: 1 });
test('sekme kapanınca sayfa beklenmeden kapalı görünür; öbür bilgisayarda açıksa açık kalır', () => {
  const { s, o, kod, kodV, bak } = oda2(); o.yaz(kod, null); assert.equal(bak().sayfa, s.t); o.yaz(kod, { e: 2, n: 'kapandi' }); assert.equal(bak().sayfa, 0, 'hemen kapalı'); o.yaz(kodV, null); s.t += 1000; o.yaz(kod, null); o.yaz(kod, { e: 2, n: 'kapandi' }); assert.equal(bak().sayfa, s.t - 1000);
  o.eslestir(kareYap(bizim()).kisi.map((x: { k: string }) => x.k), [1, 2]); assert.equal(o.yaz(kod, kareYap(bizim())).bizim, true); assert.equal(o.yaz(kodV, kareYap(bizim())).oteki, true); o.yaz(kod, { e: 2, n: 'kapandi' }); assert.equal(o.yaz(kodV, kareYap(bizim())).oteki, undefined, 'öbür bilgisayar beklemeden devralır');
});
test('skoru alınmayan maçın nedeni görünür, bizim maç gelince ya da sayfa kapanınca kalkar', () => {
  const { s, o, kod, kodV, bak } = oda2(); for (const n of ['bot', 'tek', 'cok', 'tur'] as const) { assert.deepEqual(o.yaz(kod, { e: 2, n }), { ok: true }); assert.equal(bak().sebep, n); assert.equal(bak().kare, undefined); }
  o.yaz(kod, null); assert.equal(bak().sebep, undefined); o.yaz(kod, { e: 2, n: 'bot' }); o.yaz(kod, { e: 2, n: 'kapandi' }); assert.equal(bak().sebep, undefined); o.yaz(kod, { e: 2, n: 'bot' }); s.t += OTO.sessiz + 1; assert.equal(bak().sebep, undefined, 'eski söz unutulur');
  o.eslestir(kareYap(bizim()).kisi.map((x: { k: string }) => x.k), [1, 2]); o.yaz(kodV, kareYap(bizim())); o.yaz(kod, { e: 2, n: 'bot' }); assert.equal(bak().sebep, undefined, 'skor öbür bilgisayardan akarken söylenmez'); assert.deepEqual(o.yaz(kod, kareYap(botlu(), true)), { ok: true }); assert.equal(bak().kare?.am, 'gercek-0001', 'botlu kare gerçek skora girmez');
});
test('deneme maçı: yalnız açan cihaz görür, gerçek skora karışmaz, gerçek maç varken açılmaz', () => {
  const { s, o, kod, kodV, bak } = oda2(), ac = () => o.deneme('ferhat', 'f1', { is: 'ac' })!, d = (c = 'f1', no?: number) => o.deneme('ferhat', c, { is: 'bak', no })!; assert.equal(d().neden, 'bitti'); assert.equal(o.yaz(kod, { e: 2, n: 'bot' }).deneme, undefined); assert.equal(ac().acik, true);
  assert.equal(o.yaz(kod, { e: 2, n: 'bot' }).deneme, true); assert.equal(o.yaz(kodV, { e: 2, n: 'bot' }).deneme, undefined, 'Volkan’ın bilgisayarı denemeyi bilmez'); assert.equal(o.yaz(kod, kareYap(botlu(), true)).deneme, true); const x = d(); assert.equal(x.kare?.bot, 1); assert.deepEqual(x.yer, [1, 2]); assert.equal(d('f1', x.no).kare, undefined);
  o.yaz(kod, kareYap(bizim())); assert.equal(d().kare?.am, 'gercek-0001'); assert.equal(bak().kare, undefined, 'gerçek yola hiçbir kare düşmedi'); assert.equal(bak().soru, null); assert.equal(d('f2').neden, 'bitti', 'başka cihaz'); assert.equal(o.deneme('volkan', 'v1', { is: 'bak' })!.acik, false);
  s.mac = true; assert.equal(d().neden, 'mac'); assert.equal(ac().neden, 'mac'); assert.equal(o.yaz(kod, { e: 2, n: 'bot' }).deneme, undefined); s.mac = false; assert.equal(d().neden, 'bitti', 'gerçek maçtan sonra kendiliğinden dönmez');
  ac(); s.t += OTO.deneme + 1; assert.equal(d().neden, 'bitti'); ac(); o.ac(false); assert.equal(d().neden, 'kapali'); assert.equal(ac().neden, 'kapali'); o.ac(true); ac(); assert.equal(o.deneme('ferhat', 'f1', { is: 'kapat' })!.acik, false); assert.equal(d().neden, 'bitti'); assert.equal(o.deneme('ferhat', 'f1', { is: 'x' }), null);
});
test('deneme açıkken başlayan gerçek maç normal sayılır; denemeden hiçbir iz kalmaz', async () => {
  const w = dunya(11), f = w.cihaz('ferhat', 'f'), b = w.bilgisayar('ferhat'); await w.kos(500); assert.equal(w.ek('ferhat', 'f', { t: 'oto-deneme', is: 'ac' }).deneme?.acik, true); const bt = botlu(); bt.at('T20'); w.oto.yaz(b.kod, kareYap(bt, true)); assert.equal(w.ek('ferhat', 'f', { t: 'oto-deneme', is: 'bak' }).deneme?.kare?.bot, 1); assert.equal((w.oda as unknown as { l: unknown[] }).l.length, 0, 'ortak alanda maç açılmadı');
  const acan = f.o.ac({ ba: 1, kip: 'ekran', u: 1 }); await w.kos(400); await acan; assert.equal(w.ek('ferhat', 'f', { t: 'oto-deneme', is: 'bak' }).deneme?.neden, 'mac'); assert.equal(w.mac().e.length <= 1, true); assert.equal(w.ek('ferhat', 'f', { t: 'oto-bak' }).oto?.kare, undefined);
});

// —— kim kim (istanbul-10.sql): gerçek verinin biçimiyle. Oyuncu dizisi her leg'de atış sırasına göre yeniden dizilir
const GERCEK: SahteSecenek = { yerDegis: 'atis', guc0: true }, o_ = (ad: string, konuk?: true | 'ev', id = `${ad.length}7777777-aaaa-4bbb-8ccc-${ad.normalize('NFD').replace(/[^a-zA-Z0-9]/g, '').padStart(12, '0').slice(-12)}`): SahteOyuncu => ({ id, ad, ...(konuk ? { konuk } : {}) });
test('gerçek biçim: kim başlarsa başlasın, liste hangi sırada olursa olsun, adlar nasıl yazılırsa yazılsın her ok doğru kişiye; sorulmaz', async () => {
  const cift: [SahteOyuncu, SahteOyuncu, [No, No]][] = [[o_('ferhat'), o_('volkan'), [1, 2]], [o_('VOLKAN'), o_('Ferhat Şahıs'), [2, 1]], [o_('ferhatsahis'), o_('Volkan', true), [1, 2]], [o_('Volkan', 'ev'), o_('FERHAT', 'ev'), [2, 1]], [o_('F e r h a t'), o_('volkan_34'), [1, 2]]];
  let n = 0; for (const [a, b, yer] of cift) for (const ilk of [0, 1] as const) for (const ba of [1, 2] as const) {
    const w = dunya(++n * 19); w.oto.ac(true); const pc = w.bilgisayar(n % 2 ? 'ferhat' : 'volkan'), c = w.cihaz(n % 3 ? 'ferhat' : 'volkan', `es${n}`), v = w.cihaz(n % 3 ? 'volkan' : 'ferhat', `vs${n}`); await basla(w, c, ba); const m = mac(w, `esle${n}-0001`, ilk, GERCEK, 5, [a, b]);
    await oyna(w, [pc], m, { dur: 3, duzelt: 0.1, her: () => assert.equal(ad(c)?.soru ?? null, null, 'sorulmaz') }); await w.kos(4000); const nerede = `${a.ad}/${b.ad} ilk ${ilk} ba ${ba}`; for (const x of [c, v]) { esit(x, m, yer); assert.equal(bizde(x).oyunlar[0].baslayan, yer[ilk], nerede); assert.equal(bizde(x).sira, yer[m.tur.p], `sıra: ${nerede}`); } }
});
test('tanınmayan ad: puan yazılmaz, iki panelde sorulur; iki leg sonra cevaplansa da hiçbir ok kaybolmaz; sonraki maçta sorulmaz', async () => {
  for (const ilk of [0, 1] as const) {
    const w = dunya(23 + ilk); w.oto.ac(true); const pc = w.bilgisayar('ferhat'), c = w.cihaz('ferhat', 'aa'), v = w.cihaz('volkan', 'vv'), k: [SahteOyuncu, SahteOyuncu] = [o_('KaptanV'), o_('okcu34')]; await basla(w, c); const m = mac(w, `yab${ilk}-0001`, ilk, GERCEK, 5, k); await oyna(w, [pc], m, { dur: 2 }); await oyna(w, [pc], m, { adim: 7 }); assert.equal(c.o.mac!.e.length, 0, 'tahmin edilmez'); assert.ok(!ad(c)!.siraBelli, 'sıra da söylenmez');
    const q = w.ek('volkan', 'vv', { t: 'oto-bak' }).oto!; assert.deepEqual(q.soru?.map((x) => x.ad).sort(), ['KaptanV', 'okcu34'].sort(), 'öbür panel de görür'); const n = q.soru!.map((x) => (x.ad === 'KaptanV' ? 2 : 1)); assert.equal(w.ek('volkan', 'vv', { t: 'oto-kim', k: q.soru!.map((x) => x.k) as [string, string], n: n as [number, number] }).ok, true);
    await w.kos(3000); esit(c, m, [2, 1]); esit(v, m, [2, 1]); await oyna(w, [pc], m); await w.kos(5000); esit(c, m, [2, 1]); assert.ok(bizde(c).kazanan);
    const m2 = mac(w, `yab${ilk}-0002`, (1 - ilk) as 0 | 1, GERCEK, 5, k); w.gonder(pc, m2); await w.kos(1500); assert.equal(w.ek('ferhat', 'aa', { t: 'oto-bak' }).oto!.soru, null, 'hatırlanır');
  }
});
test('"Oyuncuları değiştir": yazılmış puanlar öbür kişiye geçer, iki panelde de; iki kişi aynı anda basınca iki kez dönmez; kopma ve yenilemede bozulmaz', async () => {
  for (let n = 1; n <= 6; n++) {
    const w = dunya(n * 53), z = rastgele(n * 11); w.oto.ac(true); const pc = w.bilgisayar('ferhat'); let c = w.cihaz('ferhat', 'aa'); const v = w.cihaz('volkan', 'vv'); v.o.gor = v.o.ekranda = true; await basla(w, c, (n % 2 ? 1 : 2) as No); const belli = n > 3, k: [SahteOyuncu, SahteOyuncu] = belli ? [o_('ferhat'), o_('volkan')] : [o_('Misafir 1', true), o_('Misafir 2', true)], m = mac(w, `cev${n}-0001`, (n % 2) as 0 | 1, GERCEK, 5, k);
    w.gonder(pc, m); await w.kos(1500); if (!belli) { const s = w.ek('ferhat', 'aa', { t: 'oto-bak' }).oto!.soru!; w.ek('ferhat', 'aa', { t: 'oto-kim', k: [s[0].k, s[1].k], n: s[0].ad === 'Misafir 1' ? [1, 2] : [2, 1] }); } await oyna(w, [pc], m, { dur: n % 3 }); await oyna(w, [pc], m, { adim: 3 + n }); await w.kos(2500); esit(c, m, [1, 2]); const once = bizde(c);
    const bas = (kim: Taraf, y: [number, number]) => { const o = w.ek(kim, kim === 'ferhat' ? 'aa' : 'vv', { t: 'oto-bak' }).oto!; return w.ek(kim, 'x', { t: 'oto-degistir', k: [o.kare!.kisi[0].k, o.kare!.kisi[1].k], n: y }); }, o = w.ek('ferhat', 'aa', { t: 'oto-bak' }).oto!, hedef: [number, number] = [o.yer![1], o.yer![0]]; assert.equal(bas('ferhat', hedef).ok, true); assert.equal(bas('volkan', hedef).ok, true);
    await w.kos(2500); for (const x of [c, v]) { esit(x, m, [2, 1]); assert.deepEqual(bizde(x).skor, [0, once.skor[2], once.skor[1]]); assert.deepEqual(bizde(x).kalan, [0, once.kalan[2], once.kalan[1]]); }
    await oyna(w, [pc], m, { dur: 3, duzelt: 0.1, her: () => { if (z() < 0.05) c.kop = !c.kop; if (z() < 0.05) pc.kop = !pc.kop; } }); c.kop = pc.kop = false; await w.kos(9000); const bellek = c.bellek; w.kapat(c); c = w.cihaz('ferhat', 'ab', bellek); pc.iz = new MacIzleyici(JSON.parse(JSON.stringify(pc.iz.sakla()))); await oyna(w, [pc], m); await w.kos(9000); esit(c, m, [2, 1]); esit(v, m, [2, 1]); assert.ok(bizde(c).kazanan);
    const m2 = mac(w, `cev${n}-0002`, 0, GERCEK, 5, k); w.gonder(pc, m2); await w.kos(1500); const y = w.ek('ferhat', 'aa', { t: 'oto-bak' }).oto!, i = y.kare!.kisi.findIndex((x) => x.ad === k[0].ad); assert.equal(y.soru, null); assert.equal(y.yer![i], belli ? 1 : 2, belli ? 'adı apaçık olan, yalnız o maçta değişir' : 'misafirin cevabı hatırlanır');
  }
});
test('yanlış kişiye yazılmış puan: skor akarken değiştirilince hiçbir ara anda "kazanan başka" sorusu çıkmaz', async () => {
  const w = dunya(61); w.oto.ac(true); const pc = w.bilgisayar('ferhat'), c = w.cihaz('ferhat', 'aa'); await basla(w, c); const m = mac(w, 'ara-0001', 1, GERCEK, 5, [o_('A', true), o_('B', true)]); w.gonder(pc, m); await w.kos(1200); const s = w.ek('ferhat', 'aa', { t: 'oto-bak' }).oto!.soru!; w.ek('ferhat', 'aa', { t: 'oto-kim', k: [s[0].k, s[1].k], n: [1, 2] }); let yer: [number, number] = [1, 2]; const A = () => yer[s.findIndex((x) => x.ad === 'A')] as No;
  await oyna(w, [pc], m, { dur: 4, her: (i) => { assert.equal(ad(c)?.soru ?? null, null, `${i}`); if (i % 9 === 4) { yer = [yer[1], yer[0]]; assert.equal(w.ek('ferhat', 'aa', { t: 'oto-degistir', k: [s[0].k, s[1].k], n: yer }).ok, true); } } }); await w.kos(4000); esit(c, m, [A(), (3 - A()) as No]);
});

test('kayıt izni alınırken oyuncular değiştirildiyse eski skor yazılmaz, izin geri verilir', async () => {
  const { macKaydet } = await import('../src/istanbul/mac/kayit'), { kopru } = await import('../src/kopru'), asil = kopru.istek, giden: string[] = [];
  const olay: MacOlayi[] = [{ tur: 'mac-basladi', zaman: 1, oyuncular: ['Ferhat', 'Volkan'], puan: 501, baslayan: 1 } as MacOlayi]; let d = macHesapla(olay), z = 1;
  while (!d.kazanan) { olay.push(d.bekleyen ? { tur: 'oyun-bitti', zaman: ++z, oyuncu: d.bekleyen.oyuncu, ok: 3 } : { tur: 'atis', zaman: ++z, oyuncu: d.sira, puan: d.sira === 2 ? 1 : Math.min(d.kalan[1], 167) }); d = macHesapla(olay); }
  assert.equal(d.kazanan, 1, 'Ferhat 5-0');
  const ortak = (ba: No) => ({ v: 10, yaz: async (o: { t: string }) => { giden.push(o.t); return { ok: true, izin: true, mac: { ba } }; } }) as unknown as OrtakIstemci;
  (kopru as { istek: unknown }).istek = async (ad: string) => { giden.push(ad); return ad === 'dart-durum' ? { maclar: [] } : {}; };
  try {
    assert.equal((await macKaydet({ d, ucret: 1, yeni: false, ortak: ortak(2) })).d, 'oteki'); assert.deepEqual(giden, ['kaydet', 'kayit-olmadi'], 'dart kaydına hiçbir şey gitmedi');
    giden.length = 0; assert.equal((await macKaydet({ d, ucret: 1, yeni: false, ortak: ortak(1) })).d, 'oldu'); assert.ok(giden.includes('dart-mac'));
  } finally { (kopru as { istek: unknown }).istek = asil; }
});
