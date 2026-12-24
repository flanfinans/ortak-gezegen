/** İkinci görevin kuralları: döküm, şans kartları, maç içi fırsatlar, başkanlık, şehir olayları, izleyici evi. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dokumAc, karma32, type Dokum, type Firsat } from '../src/ortak/istanbul/dokum';
import { ORANLAR, SEHIR_OLAY_TURLERI, an, hamleDene, hesapla, kartCek, kartUygula, kiraToplami, otelleri, sehirDegeri, semtKirasi, type Durum, type Girdi, type Hamle, type HamleTur, type KartTanim, type Oranlar, type SehirOlayi, type SemtTanim, type Taraf } from '../src/ortak/istanbul/kurallar';
import { KARTLAR } from '../src/istanbul/arayuz/metin';
import { dokumUret } from './dokum-uret';

const semt = (id: string, grup: 1 | 2 | 3 | 4 | 5): SemtTanim => ({ id, ad: id, ilce: 'Deneme', grup });
const SEMT = [semt('a1', 1), semt('a2', 1), semt('a3', 1), semt('b1', 2), semt('b2', 2), semt('c1', 3), semt('c2', 3), semt('d1', 4), semt('d2', 4), semt('e1', 5), semt('e2', 5)];
const SIMGE = [{ id: 'galata', ad: 'Galata' }, { id: 'kiz', ad: 'Kız Kulesi' }];
const kartsiz: Oranlar = { ...ORANLAR, baslangic: '2027-01-01T00:00:00+03:00', sansKartlari: { ...ORANLAR.sansKartlari, acik: false } };
const tekKart = (k: KartTanim): Oranlar => ({ ...kartsiz, sansKartlari: { ...ORANLAR.sansKartlari, acik: true, macBasinaEnFazla: 1, kartlar: [k] } });
const kart = (id: string) => ORANLAR.sansKartlari.kartlar.find((k) => k.id === id)!;
const TEMEL = Date.parse('2027-01-02T10:00:00Z'), iso = (dk: number) => new Date(TEMEL + dk * 60_000).toISOString();
const sirala = (k: 1 | 2, kay: number) => { const l: number[] = []; let a = 4, b = kay; while (a + b) { if (b && (l.length % 2 || !a)) { l.push(3 - k); b--; } else { l.push(k); a--; } } return [...l, k]; };
let toh = 5; const r = (n: number) => { toh = (toh * 48271) % 2147483647; return toh % n; };

class Oyun {
  g: Girdi = { maclar: [], seriler: [], hamleler: [], olaylar: [] }; dk = 0; no = 0; oran = kartsiz;
  mac(kim: Taraf, kay = 4, ek: { oyunlar?: number[]; f?: Firsat[]; i?: Dokum['i']; dokum?: Dokum | null } = {}) {
    const b = this.dk, id = `m${this.g.maclar.length + 1}`, k = kim === 'ferhat' ? 1 : 2, oyunlar = ek.oyunlar ?? sirala(k, kay); this.dk = b + 20;
    const veri = ek.dokum === null ? null : ek.dokum ?? dokumUret(oyunlar, r, { f: ek.f, i: ek.i, ucuz: true });
    if (veri) this.h('dokum', kim, { baslangic: iso(b), veri });
    this.g.maclar.push({ id, seriId: null, oyuncu1: 'Ferhat', oyuncu2: 'Volkan', skor1: k === 1 ? 5 : kay, skor2: k === 1 ? kay : 5, kazanan: k === 1 ? 'Ferhat' : 'Volkan', baslangic: iso(b), bitis: iso(b + 20), silindi: false, oyunlar });
    this.dk += 10; return id;
  }
  h(tur: HamleTur, kim: Taraf, ek: Partial<Hamle> = {}) { const h: Hamle = { id: ++this.no, tur, kim, zaman: iso(this.dk), ...ek }; this.dk++; this.g.hamleler.push(h); return h.id; }
  al(kim: Taraf, s: string) { const g = SEMT.find((x) => x.id === s)!.grup, m = this.mac(kim, 5 - g, { dokum: null }); this.h('semt', kim, { hedef: m, semt: s }); return m; }
  olay(x: Partial<SehirOlayi>) { const o: SehirOlayi = { id: this.g.olaylar!.length + 1, zaman: iso(this.dk), boy: 'kucuk', tur: 'konser', baslik: 'örnek', kaynak: 'örnek', semtler: ['a1'], yuzde: 200, ornek: true, ...x }; this.dk++; this.g.olaylar!.push(o); return o; }
  d(simdi?: number): Durum { return hesapla({ ...this.g, simdi }, SEMT, SIMGE, this.oran); }
  neden(id: number) { return this.d().reddedilen.find((x) => x.id === id)?.neden ?? null; }
}
const bul = <T extends Durum['olaylar'][number]['tur']>(d: Durum, tur: T) => d.olaylar.filter((o): o is Extract<Durum['olaylar'][number], { tur: T }> => o.tur === tur);

// —— döküm
test('döküm: bozuk olanlar okunmaz', () => {
  const iyi = dokumUret([1, 2, 1], r); assert.ok(dokumAc(iyi)); const boz = (f: (d: any) => void) => { const d = structuredClone(iyi) as any; f(d); return dokumAc(d); };
  assert.equal(boz((d) => { d.s = 2; }), null); assert.equal(boz((d) => { d.l[0][2] = 179; }), null); assert.equal(boz((d) => { d.l[0].pop(); }), null); assert.equal(boz((d) => { d.l[0].push(20); }), null); assert.equal(boz((d) => { d.l[0][1] = 0; }), null); assert.equal(boz((d) => { d.l = []; }), null);
  assert.equal(boz((d) => { d.f = [{ o: 1, t: 'duello', a: '<b>', b: 'moda' }]; }), null); assert.equal(boz((d) => { d.f = [{ o: 1, t: 'para' }]; }), null); assert.equal(boz((d) => { d.i = { ferhat: -1, volkan: 0 }; }), null); for (const v of [null, 1, 'x', [], {}]) assert.equal(dokumAc(v), null);
});
test('döküm oyun sırasıyla tutmuyorsa yok sayılır; maç yine sayılır', () => {
  const o = new Oyun(); o.al('ferhat', 'e1'); o.mac('ferhat', 3, { dokum: dokumUret([2, 2, 2, 1, 1, 1, 1, 1], r), oyunlar: [1, 2, 1, 2, 1, 2, 1, 1], i: { ferhat: 3, volkan: 0 } }); const d = o.d(); assert.equal(d.sayilanMac, 2); assert.equal(bul(d, 'ev').length, 0);
});
test('döküm sonradan eklenemez, bozuk döküm reddedilir', () => {
  const o = new Oyun(); o.mac('ferhat', 2, { dokum: null }); const h = { tur: 'dokum' as const, kim: 'ferhat' as Taraf, zaman: iso(o.dk), baslangic: o.g.maclar[0].baslangic, veri: dokumUret(o.g.maclar[0].oyunlar!, r) };
  assert.equal(hamleDene(o.g, h, SEMT, SIMGE, o.oran), 'dokum-gec'); assert.equal(hamleDene(o.g, { ...h, baslangic: iso(o.dk) }, SEMT, SIMGE, o.oran), null); assert.equal(hamleDene(o.g, { ...h, baslangic: iso(o.dk), veri: { s: 1 } as unknown as Dokum }, SEMT, SIMGE, o.oran), 'dokum-bozuk');
  assert.equal(o.neden(o.h('dokum', 'ferhat', { baslangic: 'x', veri: null })), 'dokum-bozuk');
});
test('maçtan 12 saatten çok sonra yazılan döküm etkisizdir', () => {
  const o = new Oyun(); o.al('ferhat', 'a1'); o.mac('ferhat', 4, { i: { ferhat: 1, volkan: 0 } }); assert.equal(bul(o.d(), 'ev').length, 1); const h = o.g.hamleler.find((x) => x.tur === 'dokum')!; h.zaman = iso(o.dk + 13 * 60); assert.equal(bul(o.d(), 'ev').length, 0);
});

// —— maç içi fırsatlar
const UC_UC = [1, 2, 1, 2, 1, 2, 1, 1]; // 3-3'ten sonra Ferhat
test('anlık düello: 3-3 sonrası oyunu kazanan iki oteli de alır', () => {
  const o = new Oyun(); o.al('ferhat', 'e1'); o.al('volkan', 'e2'); o.mac('ferhat', 3, { oyunlar: UC_UC, f: [{ o: 6, t: 'duello', a: 'e1', b: 'e2' }] }); let d = o.d(); assert.deepEqual(bul(d, 'anlik-duello').map((x) => [x.kazanan, x.alinan, x.korunan, x.oyun]), [['ferhat', 'e2', 'e1', 7]]); assert.equal(d.semtler.e2.kapilan, 1); assert.equal(d.semtler.e1.kapilan, 0);
  assert.equal(d.semtler.e2.sahip, 'volkan'); assert.equal(bul(d, 'mac')[2].kira, 13 * 120, 'kazanılan otel aynı maçın kirasına girer');
  o.g.maclar[2].silindi = true; d = o.d(); assert.equal(d.semtler.e2.kapilan, 0, 'silinen maç fırsatı da götürür');
});
test('anlık düello: yanlış skor, farklı grup ya da dolu semt sayılmaz', () => {
  for (const [f, hazir] of [[{ o: 5, t: 'duello', a: 'e1', b: 'e2' }, 0], [{ o: 6, t: 'duello', a: 'e1', b: 'd1' }, 0], [{ o: 6, t: 'duello', a: 'e2', b: 'e1' }, 0], [{ o: 6, t: 'duello', a: 'e1', b: 'yok' }, 0], [{ o: 6, t: 'duello', a: 'e1', b: 'e2' }, 1]] as [Firsat, number][]) { const o = new Oyun(); o.al('ferhat', 'e1'); o.al('volkan', 'e2'); o.al('volkan', 'd1'); o.mac('ferhat', 3, { oyunlar: UC_UC, f: [f] }); assert.equal(bul(o.d(), 'anlik-duello').length, hazir, JSON.stringify(f)); }
});
test('kira riski: geride olan tutarsa yarım, tutmazsa bir buçuk kira öder', () => {
  const kur = (oyunlar: number[]) => { const o = new Oyun(); o.al('volkan', 'c1'); o.mac('volkan', oyunlar.filter((x) => x === 1).length, { oyunlar, f: [{ o: 2, t: 'kira' }] }); const d = o.d(); return { m: bul(d, 'mac')[1], k: bul(d, 'kira-riski')[0] }; };
  const tuttu = kur([2, 2, 1, 2, 2, 2]); assert.equal(tuttu.k.kim, 'ferhat'); assert.equal(tuttu.k.tuttu, true); assert.equal(tuttu.m.yuzde, 50); assert.equal(tuttu.m.kira, 160); const kacti = kur([2, 2, 2, 1, 2, 2]); assert.equal(kacti.m.yuzde, 150); assert.equal(kacti.m.kira, 480);
});
test('kira riski: geride olan maçı çevirirse kendi alacağı kira değişmez', () => {
  const o = new Oyun(); o.al('ferhat', 'c1'); o.mac('ferhat', 2, { oyunlar: [2, 2, 1, 1, 1, 1, 1], f: [{ o: 2, t: 'kira' }] }); const m = bul(o.d(), 'mac')[1]; assert.equal(m.yuzde, 100); assert.equal(m.kira, 320);
});
test('bir maçta en çok üç fırsat sayılır', () => {
  const o = new Oyun(); o.al('volkan', 'c1'); const f: Firsat[] = [2, 3, 4, 5].map((x) => ({ o: x, t: 'kira' })); o.mac('volkan', 1, { oyunlar: [2, 2, 2, 2, 1, 2], f }); assert.equal(bul(o.d(), 'kira-riski').length, 3);
});

// —— kartlar
test('kart listesi: 16 kart, metni olan, tekrarsız', () => { const l = ORANLAR.sansKartlari.kartlar; assert.equal(l.length, 16); assert.equal(new Set(l.map((k) => k.id)).size, 16); assert.deepEqual(l.map((k) => k.id).sort(), KARTLAR.map((k) => k.id).sort()); });
test('kart çekimi kayıttan yeniden hesaplanır, dağılım ağırlığa uyar, aynı kart aynı maçta tekrar çıkmaz', () => {
  const say = new Map<string, number>(), N = 8000; for (let i = 0; i < N; i++) { const b = iso(i * 7), k = kartCek(b, 'ferhat', 1, []); assert.equal(kartCek(b, 'ferhat', 1, []).id, k.id); say.set(k.id, (say.get(k.id) ?? 0) + 1); assert.notEqual(kartCek(b, 'ferhat', 2, [k.id]).id, k.id); }
  const top = ORANLAR.sansKartlari.kartlar.reduce((a, k) => a + k.agirlik, 0); for (const k of ORANLAR.sansKartlari.kartlar) { const p = (say.get(k.id) ?? 0) / N, b = k.agirlik / top; assert.ok(Math.abs(p - b) < 0.02, `${k.id} ${p} ${b}`); }
  assert.equal(karma32('istanbul'), karma32('istanbul')); assert.notEqual(karma32('a'), karma32('b'));
});
/** Oyun sırasına uyan, 180'siz ve tek oksuz döküm; ilk oyunda ilk kazanan iki 180 atar */
const seksenliSira = (l: (1 | 2)[]): Dokum => { const d = dokumUret(l, () => 0, { ucuz: true }); d.l[0] = l[0] === 1 ? [1, 3, 180, 60, 180, 60, 141] : [1, 3, 60, 180, 60, 180, 60, 141]; return d; };
const seksenli = (k: 1 | 2) => seksenliSira([k, k, k, k, k]);
test('180 ve tek ok kart çektirir; maçta oyuncu başına en çok iki', () => {
  const o = new Oyun(); o.oran = { ...kartsiz, sansKartlari: ORANLAR.sansKartlari }; o.mac('ferhat', 0, { oyunlar: [1, 1, 1, 1, 1], dokum: seksenli(1) }); const d = o.d(), k = bul(d, 'kart'); assert.equal(k.length, 2); assert.deepEqual(k.map((x) => [x.kim, x.neden, x.oyun]), [['ferhat', '180', 1], ['ferhat', '180', 1]]); assert.notEqual(k[0].kart, k[1].kart);
  const p = new Oyun(); p.oran = o.oran; const s = seksenli(1); s.l[0] = [1, 1, 100, 60, 180, 60, 121, 60, 60, 60, 40]; p.mac('ferhat', 0, { oyunlar: [1, 1, 1, 1, 1], dokum: s }); assert.deepEqual(bul(p.d(), 'kart').map((x) => x.neden), ['180', 'tek-ok']);
});
const kartla = (id: string, hazirla: (o: Oyun) => void, kazanan: Taraf = 'ferhat') => { const o = new Oyun(); hazirla(o); o.oran = tekKart(kart(id)); o.mac(kazanan, 0, { oyunlar: Array(5).fill(kazanan === 'ferhat' ? 1 : 2), dokum: seksenli(kazanan === 'ferhat' ? 1 : 2) }); const d = o.d(); return { o, d, k: bul(d, 'kart')[0], m: bul(d, 'mac').at(-1)! }; };
const iki = (o: Oyun) => { o.al('ferhat', 'e1'); o.al('volkan', 'e2'); o.al('volkan', 'b1'); };
test('kartların etkisi tek tek', () => {
  let x = kartla('bayram', iki); assert.equal(x.m.yuzde, 200); assert.equal(x.m.kira, 2880); x = kartla('sis', iki); assert.equal(x.m.kira, 720);
  x = kartla('muhur', iki); assert.equal(x.k.etki.kapali![0].kim, 'volkan'); assert.equal(x.d.etkiler.length, 1); x = kartla('lodos', iki); assert.deepEqual(x.k.etki.kapali!.map((k) => k.kim), ['ferhat', 'volkan']); assert.equal(x.m.kira, 11 * 120, 'kapalı otel aynı maçta da kira getirmez');
  x = kartla('tanidik', iki); assert.equal(x.d.ekler.ferhat.ustGrup, 0, 'aynı maçın ödülünde kullanılır'); assert.equal((x.d.haklar.at(-1) as { grup: number }).grup, 5); x = kartla('pazarlik', iki); assert.equal((x.d.haklar.at(-1) as { otel: number }).otel, 4);
  x = kartla('yarin-gel', iki); assert.equal(x.d.ekler.ferhat.duelloRed, 1); x = kartla('hisseli-tapu', iki); const b = x.k.etki.bos!; assert.equal(x.d.semtler[b].bos!.ferhat, 1); assert.equal(x.d.semtler[b].sahip, null); assert.ok(x.m.kira > 1440);
  x = kartla('kacak-kat', iki); assert.equal(x.k.etki.zam!.semt, 'e1'); assert.equal(x.m.kira, 2160); x = kartla('kayip-tapu', (o) => { iki(o); const m = o.mac('volkan', 0, { dokum: null }); o.h('otel', 'volkan', { hedef: m, semt: 'e1' }); }); assert.equal(x.d.semtler.e1.kapilan, 2); assert.equal(x.k.etki.otel!.geri, true);
  x = kartla('kayip-tapu', iki); assert.equal(x.k.etki.yerine, true); assert.equal(x.k.etki.bakiye!.ferhat, ORANLAR.sansKartlari.yerineAkce); x = kartla('emlakci', iki); assert.equal(x.d.semtler.b1.kapilan, 1); x = kartla('kiraci', iki); assert.equal(x.m.yuzde, 100, 'kazananın affı işe yaramaz');
  x = kartla('cay', iki); assert.equal(x.k.etki.bakiye!.ferhat, 750); assert.equal(x.k.etki.bakiye!.volkan, -750); x = kartla('marti', iki); assert.equal(x.k.etki.bakiye!.ferhat, -400); x = kartla('imar', iki); assert.equal(x.d.semtler.e1.ev, 2); assert.equal(x.m.kira, 1440 + 10);
});
test('kira affı: kartı çeken kaybederse kira ödemez', () => {
  const o = new Oyun(); iki(o); o.oran = tekKart(kart('kiraci')); o.mac('volkan', 1, { oyunlar: [1, 2, 2, 2, 2, 2], dokum: seksenliSira([1, 2, 2, 2, 2, 2]) }); const m = bul(o.d(), 'mac').at(-1)!; assert.equal(bul(o.d(), 'kart').length, 1); assert.equal(m.yuzde, 0); assert.equal(m.kira, 0);
});
test('hiçbir kart tek başına oyunu bitirmez: etkisi küçük ve sınırlı', () => {
  for (const k of ORANLAR.sansKartlari.kartlar) for (let i = 0; i < 40; i++) {
    const o = new Oyun(); iki(o); o.al('ferhat', 'c1'); const d = o.d(), once = structuredClone(d); kartUygula(d, k, 'ferhat', `x${i}`, d.an, SEMT, kartsiz); for (const t of ['ferhat', 'volkan'] as Taraf[]) { assert.ok(Math.abs(d.bakiye[t] - once.bakiye[t]) <= 1500, k.id); assert.ok(d.bakiye[t] >= 0); assert.ok(Math.abs(sehirDegeri(d, t, SEMT, kartsiz) - sehirDegeri(once, t, SEMT, kartsiz)) <= 1200, k.id); } for (const s of SEMT) assert.equal(d.semtler[s.id].sahip, once.semtler[s.id].sahip, k.id);
  }
});
test('boş semtteki otel: semti rakip alınca kapılmış otele döner, kendi alınca semte katılır', () => {
  for (const alan of ['ferhat', 'volkan'] as Taraf[]) { const { o, d, k } = kartla('hisseli-tapu', (o) => { for (const s of ['a1', 'a2', 'b1', 'b2', 'c1', 'c2', 'd1']) o.al('volkan', s); o.al('volkan', 'e1'); o.al('ferhat', 'e2'); }); const s = k.etki.bos!; const g = SEMT.find((x) => x.id === s)!.grup; assert.equal(otelleri(d, SEMT.find((x) => x.id === s)!, 'ferhat', kartsiz), 1); const m = o.mac(alan, 5 - g, { dokum: null }); o.h('semt', alan, { hedef: m, semt: s }); const e = o.d(); assert.equal(e.semtler[s].sahip, alan); assert.equal(e.semtler[s].kapilan, alan === 'volkan' ? 1 : 0); assert.equal(e.semtler[s].bos, undefined); }
});
test('düello reddi: hak bir kez kullanılır', () => {
  const { o } = kartla('yarin-gel', iki); o.h('duello', 'volkan', { semt: 'e1', konan: 'e2' }); assert.equal(o.neden(o.h('duello-red', 'volkan')), 'duello-yok'); assert.equal(o.neden(o.h('duello-red', 'ferhat')), null); assert.equal(o.d().duello, null); o.h('duello', 'volkan', { semt: 'e1', konan: 'e2' }); assert.equal(o.neden(o.h('duello-red', 'ferhat')), 'kart-yok'); assert.ok(o.d().duello); assert.equal(o.neden(o.h('kart', 'ferhat')), 'kapali');
});
test('süreli etkiler bir hafta sonra biter', () => {
  const { o, d } = kartla('muhur', iki); assert.equal(d.etkiler.length, 1); o.dk += 8 * 1440; o.mac('volkan', 4, { dokum: null }); const e = o.d(); assert.equal(e.etkiler.length, 0); assert.equal(bul(e, 'mac').at(-1)!.kira, 1440 + 120);
});

// —— başkanlık
const AY = Date.parse('2027-01-31T21:00:00.000Z');
test('ay sonu: en değerli şehir başkan olur, ertesi ay kiranın onda birini alır', () => {
  const o = new Oyun(); o.al('ferhat', 'e1'); o.al('volkan', 'a1'); let d = o.d(AY - 1); assert.equal(d.baskan, null); d = o.d(AY); assert.equal(d.baskan, 'ferhat'); const b = bul(d, 'baskan')[0]; assert.equal(b.ay, '2027-02'); assert.equal(b.zaman, '2027-01-31T21:00:00.000Z'); assert.deepEqual(b.deger, { ferhat: 12000 + 12 * 2000, volkan: 1000 + 4 * 200 });
  o.dk = (AY - TEMEL) / 60_000 + 60; o.mac('volkan', 4, { dokum: null }); let m = bul(o.d(), 'mac').at(-1)!; assert.equal(m.kira, 40); assert.deepEqual(m.vergi, { kim: 'ferhat', tutar: 4 }, 'kaybeden başkan da vergisini alır'); o.mac('ferhat', 4, { dokum: null }); m = bul(o.d(), 'mac').at(-1)!; assert.equal(m.kira, 1440); assert.deepEqual(m.vergi, { kim: 'ferhat', tutar: 144 }); d = o.d(); assert.equal(d.bakiye.ferhat + d.bakiye.volkan, 200000);
});
test('ay sonu eşitlik: unvan başkanda kalır, yoksa boş kalır; maç yoksa tören yok', () => {
  assert.equal(bul(new Oyun().d(AY + 1), 'baskan').length, 0); const o = new Oyun(); o.al('ferhat', 'a1'); o.al('volkan', 'a2'); assert.equal(o.d(AY).baskan, null); assert.deepEqual(o.d(AY).baskanlar.map((b) => b.kim), [null]);
  const p = new Oyun(); p.al('ferhat', 'a1'); p.dk = (AY - TEMEL) / 60_000 + 60; p.al('volkan', 'a2'); const d = p.d(AY + 28 * 86_400_000); assert.deepEqual(d.baskanlar.map((b) => [b.ay, b.kim]), [['2027-02', 'ferhat'], ['2027-03', 'ferhat']]);
});
test('ay sınırı İstanbul saatiyledir', () => { const o = new Oyun(); o.al('ferhat', 'a1'); assert.equal(bul(o.d(Date.parse('2027-01-31T20:59:59Z')), 'baskan').length, 0); assert.equal(bul(o.d(Date.parse('2027-01-31T21:00:01Z')), 'baskan').length, 1); assert.equal(o.d(Date.parse('2028-03-05T00:00:00Z')).baskanlar.length, 14); });

// —— şehir olayları
test('şehir olayı bir hafta kira yüzdesini değiştirir; haftada bir büyük, günde bir küçük', () => {
  const o = new Oyun(); o.al('ferhat', 'c1'); o.olay({ boy: 'buyuk', semtler: ['c1'], yuzde: 200 }); o.olay({ boy: 'buyuk', semtler: ['c1'], yuzde: 200 }); o.olay({ semtler: ['c1'], yuzde: 50 }); o.olay({ semtler: ['c1'], yuzde: 50 }); let d = o.d(); assert.deepEqual(bul(d, 'sehir-olayi').map((x) => x.boy), ['buyuk', 'kucuk']); assert.equal(kiraToplami(d, 'ferhat', SEMT, kartsiz), 320);
  o.g.olaylar!.splice(1); o.mac('ferhat', 4, { dokum: null }); assert.equal(bul(o.d(), 'mac').at(-1)!.kira, 640); o.dk += 7 * 1440; o.mac('ferhat', 4, { dokum: null }); d = o.d(); assert.equal(bul(d, 'mac').at(-1)!.kira, 320); assert.equal(d.etkiler.length, 0);
});
test('sınır dışı şehir olayı sayılmaz', () => {
  for (const x of [{ yuzde: 201 }, { yuzde: 49 }, { yuzde: 100.5 }, { semtler: [] }, { semtler: ['yok'] }, { semtler: SEMT.map((s) => s.id).concat('x').slice(0, 11), yuzde: 300 }, { tur: 'deprem' as never }, { zaman: 'dün' }, { zaman: '2026-12-31T10:00:00Z' }]) { const o = new Oyun(); o.olay(x); assert.equal(bul(o.d(), 'sehir-olayi').length, 0, JSON.stringify(x)); } assert.ok(!SEHIR_OLAY_TURLERI.includes('deprem' as never));
});
test('üst üste gelen olaylar iki katı ve yarıyı aşamaz', () => {
  const o = new Oyun(); o.al('ferhat', 'c1'); o.olay({ boy: 'buyuk', semtler: ['c1'], yuzde: 200 }); o.dk += 1440; o.olay({ semtler: ['c1'], yuzde: 180 }); assert.equal(semtKirasi(o.d(), SEMT[5], 'ferhat', kartsiz), 640);
});

// —— izleyici evi
test('izleyici: kaç kişi olursa olsun kazanana maç başına bir ev', () => {
  const o = new Oyun(); o.al('ferhat', 'c1'); o.mac('ferhat', 4, { i: { ferhat: 25, volkan: 3 } }); let d = o.d(); assert.equal(d.semtler.c1.ev, 1); assert.equal(kiraToplami(d, 'ferhat', SEMT, kartsiz), 325); o.mac('ferhat', 4, { i: { ferhat: 0, volkan: 9 } }); assert.equal(o.d().semtler.c1.ev, 1); o.mac('volkan', 4, { i: { ferhat: 0, volkan: 9 } }); d = o.d(); assert.equal(bul(d, 'ev').length, 1, 'semti olmayana ev kurulmaz');
  for (let i = 0; i < 12; i++) o.mac('ferhat', 4, { i: { ferhat: 1, volkan: 0 } }); assert.equal(o.d().semtler.c1.ev, ORANLAR.ev.semtSiniri);
});
test('ev, semtle birlikte el değiştirir', () => { const o = new Oyun(); o.al('ferhat', 'c1'); o.mac('ferhat', 4, { i: { ferhat: 1, volkan: 0 } }); o.al('volkan', 'c2'); o.h('duello', 'volkan', { semt: 'c1', konan: 'c2' }); o.mac('volkan', 4, { dokum: null }); const d = o.d(); assert.equal(d.semtler.c1.sahip, 'volkan'); assert.equal(d.semtler.c1.ev, 1); });

test('kayıt sırası sonucu değiştirmez, para hiç eksilmez', () => {
  for (let n = 0; n < 60; n++) {
    const o = new Oyun(); o.oran = { ...kartsiz, sansKartlari: ORANLAR.sansKartlari, baslangicBakiyesi: n % 3 ? 100000 : 400 }; const s = ['a1', 'a2', 'b1', 'b2', 'c1', 'c2', 'd1', 'd2', 'e1', 'e2'];
    for (let i = 0; i < 12; i++) { const kim: Taraf = r(2) ? 'ferhat' : 'volkan', k = kim === 'ferhat' ? 1 : 2, kay = r(5), l = sirala(k, kay), f: Firsat[] = [{ o: r(8), t: 'kira' }, { o: 6, t: 'duello', a: s[r(10)], b: s[r(10)] }]; const m = o.mac(kim, kay, { oyunlar: l, dokum: dokumUret(l, r, { f, i: { ferhat: r(3), volkan: r(3) } }) }); if (r(3)) o.h('semt', kim, { hedef: m, semt: s[r(10)] }); else o.h('otel', kim, { hedef: m, semt: s[r(10)] }); if (r(3) === 0) o.olay({ semtler: [s[r(10)]], yuzde: 50 + r(151), boy: r(2) ? 'buyuk' : 'kucuk' }); o.dk += r(4000); }
    const d = o.d(AY + 40 * 86_400_000), k = (l: unknown[]) => l.map((x) => ({ x, s: r(1e6) })).sort((a, b) => a.s - b.s).map((x) => x.x); const e = hesapla({ maclar: k(o.g.maclar) as Girdi['maclar'], seriler: [], hamleler: k(o.g.hamleler) as Hamle[], olaylar: k(o.g.olaylar!) as SehirOlayi[], simdi: AY + 40 * 86_400_000 }, SEMT, SIMGE, o.oran);
    const sade = (x: Durum) => ({ ...x, reddedilen: [...x.reddedilen].sort((a, b) => a.id - b.id) }); assert.deepEqual(sade(e), sade(d)); assert.ok(d.bakiye.ferhat >= 0 && d.bakiye.volkan >= 0); for (const x of SEMT) { const q = d.semtler[x.id]; assert.ok(q.kapilan >= 0 && q.kapilan <= ORANLAR.grupOtel[x.grup] / 2, `${x.id} ${q.kapilan}`); }
  }
  assert.ok(Number.isFinite(an('2027-01-01T00:00:00Z')));
});
