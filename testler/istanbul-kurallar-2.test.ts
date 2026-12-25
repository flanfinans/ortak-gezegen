/** Döküm, şans kartları, şehir olayları ve izleyici evi. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dokumAc, karma32, type Dokum } from '../src/ortak/istanbul/dokum';
import { Defter, ORANLAR, SEHIR_OLAY_TURLERI, SEMTLER as SEMT, SIMGELER as SIMGE, hamleDene, hesapla, kartCek, kartUygula, kiraToplami, sehirDegeri, type Durum, type Girdi, type Hamle, type HamleTur, type KartTanim, type Oranlar, type SehirOlayi, type Taraf } from '../src/ortak/istanbul/kurallar';
import { KARTLAR } from '../src/istanbul/arayuz/metin';
import { dokumUret } from './dokum-uret';

const EF = 'cihangir', EV = 'moda';
const kartsiz: Oranlar = { ...ORANLAR, baslangicBakiyesi: 100_000, sansKartlari: { ...ORANLAR.sansKartlari, acik: false } };
const tekKart = (k: KartTanim): Oranlar => ({ ...kartsiz, sansKartlari: { ...ORANLAR.sansKartlari, acik: true, macBasinaEnFazla: 1, kartlar: [k] } });
const kart = (id: string) => ORANLAR.sansKartlari.kartlar.find((k) => k.id === id)!;
const TEMEL = Date.parse('2027-01-02T10:00:00Z'), iso = (dk: number) => new Date(TEMEL + dk * 60_000).toISOString();
const sirala = (k: 1 | 2, kay: number) => { const l: number[] = []; let a = 4, b = kay; while (a + b) { if (b && (l.length % 2 || !a)) { l.push(3 - k); b--; } else { l.push(k); a--; } } return [...l, k]; };
let toh = 5; const r = (n: number) => { toh = (toh * 48271) % 2147483647; return toh % n; };

class Oyun {
  g: Girdi = { maclar: [], seriler: [], hamleler: [], olaylar: [] }; dk = 0; no = 0; oran = kartsiz; constructor() { this.h('ev-sec', 'ferhat', { semt: EF, konan: EV }); }
  mac(kim: Taraf, kay = 4, ek: { oyunlar?: number[]; i?: Dokum['i']; dokum?: Dokum | null } = {}) {
    const b = this.dk, id = `m${this.g.maclar.length + 1}`, k = kim === 'ferhat' ? 1 : 2, oyunlar = ek.oyunlar ?? sirala(k, kay); this.dk = b + 20;
    const veri = ek.dokum === null ? null : ek.dokum ?? dokumUret(oyunlar, r, { i: ek.i, ucuz: true });
    if (veri) this.h('dokum', kim, { baslangic: iso(b), veri });
    this.g.maclar.push({ id, seriId: null, oyuncu1: 'Ferhat', oyuncu2: 'Volkan', skor1: k === 1 ? 5 : kay, skor2: k === 1 ? kay : 5, kazanan: k === 1 ? 'Ferhat' : 'Volkan', baslangic: iso(b), bitis: iso(b + 20), silindi: false, oyunlar });
    this.dk += 10; return id;
  }
  h(tur: HamleTur, kim: Taraf, ek: Partial<Hamle> = {}) { const h: Hamle = { id: ++this.no, tur, kim, zaman: iso(this.dk), ...ek }; this.dk++; this.g.hamleler.push(h); return h.id; }
  al(kim: Taraf, s: string, n = 1) { return this.h('al', kim, { semt: s, hedef: String(n) }); }
  olay(x: Partial<SehirOlayi>) { const o: SehirOlayi = { id: this.g.olaylar!.length + 1, zaman: iso(this.dk), boy: 'kucuk', tur: 'konser', baslik: 'örnek', kaynak: 'örnek', semtler: [EF], yuzde: 200, ornek: true, ...x }; this.dk++; this.g.olaylar!.push(o); return o; }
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
  const o = new Oyun(); o.mac('volkan', 1, { dokum: null }); o.mac('ferhat', 3, { dokum: dokumUret([2, 2, 2, 1, 1, 1, 1, 1], r), oyunlar: [1, 2, 1, 2, 1, 2, 1, 1], i: { ferhat: 3, volkan: 0 } }); const d = o.d(); assert.equal(d.sayilanMac, 2); assert.equal(bul(d, 'ev').length, 0);
});
test('döküm sonradan eklenemez, bozuk döküm reddedilir', () => {
  const o = new Oyun(); o.mac('ferhat', 2, { dokum: null }); const h = { tur: 'dokum' as const, kim: 'ferhat' as Taraf, zaman: iso(o.dk), baslangic: o.g.maclar[0].baslangic, veri: dokumUret(o.g.maclar[0].oyunlar!, r) };
  assert.equal(hamleDene(o.g, h, SEMT, SIMGE, o.oran), 'dokum-gec'); assert.equal(hamleDene(o.g, { ...h, baslangic: iso(o.dk) }, SEMT, SIMGE, o.oran), null); assert.equal(hamleDene(o.g, { ...h, baslangic: iso(o.dk), veri: { s: 1 } as unknown as Dokum }, SEMT, SIMGE, o.oran), 'dokum-bozuk');
  assert.equal(o.neden(o.h('dokum', 'ferhat', { baslangic: 'x', veri: null })), 'dokum-bozuk');
});
test('maçtan 12 saatten çok sonra yazılan döküm etkisizdir', () => {
  const o = new Oyun(); o.mac('ferhat', 4, { i: { ferhat: 1, volkan: 0 } }); assert.equal(bul(o.d(), 'ev').length, 1); const h = o.g.hamleler.find((x) => x.tur === 'dokum')!; h.zaman = iso(o.dk + 13 * 60); assert.equal(bul(o.d(), 'ev').length, 0);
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
const kartla = (id: string, hazirla: (o: Oyun) => void = () => {}) => { const o = new Oyun(); hazirla(o); const once = o.d(); o.oran = tekKart(kart(id)); o.mac('ferhat', 0, { oyunlar: [1, 1, 1, 1, 1], dokum: seksenli(1) }); const d = o.d(); return { o, d, once, k: bul(d, 'kart')[0] }; };
const GECE = Date.parse('2027-01-02T21:00:00Z'), gece = (o: Oyun) => bul(o.d(GECE), 'kira').at(-1)!.otel;
test('kartların etkisi tek tek', () => {
  const duz = gece(new Oyun()); let x = kartla('bayram'); assert.deepEqual(gece(x.o), { ferhat: duz.ferhat * 2, volkan: duz.volkan * 2 }); x = kartla('sis'); assert.deepEqual(gece(x.o), { ferhat: Math.floor(duz.ferhat / 2), volkan: Math.floor(duz.volkan / 2) }); x = kartla('kiraci'); assert.deepEqual(gece(x.o), { ferhat: duz.ferhat, volkan: Math.floor(duz.volkan / 2) });
  x = kartla('muhur'); assert.equal(x.k.etki.kapali![0].kim, 'volkan'); assert.ok(gece(x.o).volkan < duz.volkan); x = kartla('lodos'); assert.deepEqual(x.k.etki.kapali!.map((k) => k.kim), ['ferhat', 'volkan']); x = kartla('kacak-kat'); assert.equal(x.k.etki.zam!.semt, EF); assert.ok(Math.abs(gece(x.o).ferhat - duz.ferhat * 1.5) <= 1);
  x = kartla('tanidik'); assert.equal(x.d.ekler.ferhat.yarim, 1); const p = x.d.bakiye.ferhat; x.o.al('ferhat', EF, 2); assert.equal(p - x.o.d().bakiye.ferhat, ORANLAR.otelFiyat[SEMT.find((s) => s.id === EF)!.grup]); assert.equal(x.o.d().ekler.ferhat.yarim, 0);
  x = kartla('pazarlik'); assert.equal(x.k.etki.otel, EF); assert.equal(x.d.semtler[EF].ferhat, x.once.semtler[EF].ferhat + 1); x = kartla('hisseli-tapu'); assert.equal(x.d.semtler[x.k.etki.otel!].ferhat, 1); assert.notEqual(x.k.etki.otel, EV); x = kartla('yarin-gel'); assert.equal(x.d.ekler.ferhat.duelloRed, 1);
  x = kartla('kayip-tapu'); assert.equal(x.k.etki.yerine, true); assert.equal(x.k.etki.akce!.ferhat, ORANLAR.sansKartlari.yerineAkce); x = kartla('emlakci'); assert.equal(x.k.etki.yerine, true, 'ev semtine dokunulmaz'); x = kartla('cay'); assert.deepEqual(x.k.etki.akce, { ferhat: 750, volkan: -750 }); x = kartla('define'); assert.equal(x.k.etki.akce!.ferhat, 1500); x = kartla('marti'); assert.equal(x.k.etki.akce!.ferhat, -400); x = kartla('imar'); assert.equal(x.d.semtler[EF].ev, 2); assert.equal(gece(x.o).ferhat, duz.ferhat + 2 * ORANLAR.ev.kira);
});
test('hiçbir kart tek başına oyunu bitirmez: etkisi küçük ve sınırlı, ev el değiştirmez', () => {
  for (const k of ORANLAR.sansKartlari.kartlar) for (let i = 0; i < 40; i++) { const o = new Oyun(); o.al('ferhat', 'cukurcuma', 2); const d = o.d(), once = structuredClone(d); kartUygula(new Defter(d, SEMT, kartsiz), k, 'ferhat', `x${i}`, d.an); for (const t of ['ferhat', 'volkan'] as Taraf[]) { assert.ok(Math.abs(d.bakiye[t] - once.bakiye[t]) <= 1500, k.id); assert.ok(d.bakiye[t] >= 0); assert.ok(Math.abs(sehirDegeri(d, t) - sehirDegeri(once, t)) <= 2000, k.id); } assert.equal(d.semtler[EF].sahip, 'ferhat'); assert.equal(d.semtler[EV].sahip, 'volkan'); }
});
test('süreli etkiler bir hafta sonra biter; kart elle seçilemez', () => { const { o, d } = kartla('muhur'); assert.equal(d.etkiler.length, 1); assert.equal(o.d(GECE + 8 * 86_400_000).etkiler.length, 0); assert.equal(o.neden(o.h('kart', 'ferhat')), 'kapali'); });

// —— şehir olayları
test('şehir olayı bir hafta kira yüzdesini değiştirir; haftada bir büyük, günde bir küçük', () => {
  const o = new Oyun(), duz = kiraToplami(o.d(), 'ferhat'); o.olay({ boy: 'buyuk', yuzde: 200 }); o.olay({ boy: 'buyuk', yuzde: 200 }); o.olay({ yuzde: 50 }); o.olay({ yuzde: 50 }); let d = o.d(); assert.deepEqual(bul(d, 'sehir-olayi').map((x) => x.boy), ['buyuk', 'kucuk']); assert.equal(kiraToplami(d, 'ferhat'), duz);
  o.g.olaylar!.splice(1); assert.ok(Math.abs(gece(o).ferhat - duz * 2) <= 1); d = o.d(GECE + 8 * 86_400_000); assert.equal(bul(d, 'kira').at(-1)!.otel.ferhat, duz); assert.equal(d.etkiler.length, 0); o.dk += 1440; o.olay({ yuzde: 180 }); assert.ok(Math.abs(kiraToplami(o.d(), 'ferhat') - duz * 2) <= 1, 'üst üste gelenler iki katı aşmaz');
});
test('sınır dışı şehir olayı sayılmaz', () => {
  for (const x of [{ yuzde: 201 }, { yuzde: 49 }, { yuzde: 100.5 }, { semtler: [] }, { semtler: ['yok'] }, { semtler: SEMT.slice(0, 13).map((s) => s.id) }, { tur: 'deprem' as never }, { zaman: 'dün' }, { zaman: '2026-12-01T10:00:00Z' }]) { const o = new Oyun(); o.olay(x); assert.equal(bul(o.d(), 'sehir-olayi').length, 0, JSON.stringify(x)); } assert.ok(!SEHIR_OLAY_TURLERI.includes('deprem' as never));
});
test('izleyici: kaç kişi olursa olsun kazanana set başına bir ev, semt başına sınırlı', () => {
  const o = new Oyun(); o.mac('ferhat', 4, { i: { ferhat: 25, volkan: 3 } }); assert.equal(o.d().semtler[EF].ev, 1); o.mac('ferhat', 4, { i: { ferhat: 0, volkan: 9 } }); assert.equal(o.d().semtler[EF].ev, 1); for (let i = 0; i < 12; i++) o.mac('ferhat', 4, { i: { ferhat: 1, volkan: 0 } }); assert.equal(o.d().semtler[EF].ev, ORANLAR.ev.semtSiniri);
});
