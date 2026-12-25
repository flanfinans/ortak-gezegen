/** Rozetler: kayıtlardan hesaplanır, geriye dönük verilir, silinen maç sayılmaz. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOGAZ, ROZETLER, rozetleriHesapla, yaka, type RozetId } from '../src/ortak/istanbul/rozetler';
import { SEMTLER, type Girdi, type KuralMac, type Olay, type Taraf } from '../src/ortak/istanbul/kurallar';
import { dokumUret } from './dokum-uret';
let n = 0;
const mac = (oyunlar: number[], ek: Partial<KuralMac> = {}): KuralMac => { const a = oyunlar.filter((x) => x === 1).length, b = oyunlar.length - a, t = Date.parse('2026-03-01T18:00:00Z') + ++n * 86_400_000; return { id: `m${n}`, seriId: null, oyuncu1: 'Ferhat', oyuncu2: 'Volkan', skor1: a, skor2: b, kazanan: a > b ? 'Ferhat' : 'Volkan', baslangic: new Date(t).toISOString(), bitis: new Date(t + 1_800_000).toISOString(), silindi: false, oyunlar, ...ek }; };
const g = (maclar: KuralMac[], hamleler: Girdi['hamleler'] = []): Girdi => ({ maclar, seriler: [], hamleler });
const var_ = (r: ReturnType<typeof rozetleriHesapla>, t: Taraf) => r[t].filter((x) => x.zaman).map((x) => x.id);
const al = (kim: Taraf, id: string): Olay => ({ tur: 'al', zaman: '2027-01-05T10:00:00Z', hamleId: 1, kim, semt: id, adet: 9, tutar: 0, s: [[id, kim, null]] });

test('17 rozet, tekrarsız; Boğaz listesi gerçek semtler', () => { assert.equal(ROZETLER.length, 17); assert.equal(new Set(ROZETLER.map((r) => r.id)).size, 17); for (const id of BOGAZ) assert.ok(SEMTLER.some((s) => s.id === id), id); assert.equal(new Set(BOGAZ).size, 28); for (const i of new Set(SEMTLER.map((s) => s.ilce))) assert.ok(['anadolu', 'avrupa'].includes(yaka(i))); assert.equal(yaka('Kadıköy'), 'anadolu'); assert.equal(yaka('Fatih'), 'avrupa'); });
test('skor rozetleri oyundan önceki maçlar için de verilir', () => {
  const a = mac([2, 2, 2, 2, 1, 1, 1, 1, 1]), b = mac([2, 2, 2, 2, 2]), r = rozetleriHesapla(g([b, a]), { olaylar: [] });
  assert.deepEqual(var_(r, 'ferhat'), ['geri-donus']); assert.deepEqual(var_(r, 'volkan'), ['supurge']); assert.equal(r.ferhat.find((x) => x.id === 'geri-donus')!.zaman, a.bitis);
  assert.deepEqual(var_(rozetleriHesapla(g([{ ...a, silindi: true }]), { olaylar: [] }), 'ferhat'), []); assert.deepEqual(var_(rozetleriHesapla(g([mac([2, 2, 2, 1, 1, 1, 1, 1])]), { olaylar: [] }), 'ferhat'), [], '0-3 yetmez');
});
test('seri: beş maç', () => { const l = Array.from({ length: 6 }, (_, i) => mac(i === 2 ? [2, 1, 2, 2, 2, 2] : [1, 2, 1, 1, 1, 1], { seriId: 's' })), r = rozetleriHesapla(g(l), { olaylar: [] }); assert.deepEqual(var_(r, 'ferhat'), ['seri']); assert.equal(r.ferhat.find((x) => x.id === 'seri')!.zaman, l[5].bitis); assert.equal(r.volkan.find((x) => x.id === 'seri')!.enIyi, 1); });
test('dökümden: 180, üç 180, tek ok, büyük bitiriş', () => {
  const m = mac([1, 1, 2, 1, 1, 1]), d = dokumUret([1, 1, 2, 1, 1, 1], () => 0, { ucuz: true }); d.l[0] = [1, 3, 180, 60, 180, 60, 141]; d.l[1] = [2, 1, 60, 180, 60, 100, 60, 121, 60, 60, 60, 40];
  const h = { id: 1, tur: 'dokum' as const, kim: 'volkan' as Taraf, zaman: m.bitis, baslangic: m.baslangic, veri: d }, r = rozetleriHesapla(g([m], [h]), { olaylar: [] });
  assert.deepEqual(var_(r, 'ferhat').sort(), ['buyuk-final', 'demir-kol', 'havai-fisek', 'tek-ok', 'uc-triple']); assert.equal(r.ferhat.find((x) => x.id === 'buyuk-final')!.enIyi, 141); assert.deepEqual(var_(r, 'volkan'), []);
  assert.deepEqual(var_(rozetleriHesapla(g([{ ...m, oyunlar: [1, 2, 1, 1, 1, 1] }], [h]), { olaylar: [] }), 'ferhat'), [], 'oyun sırasıyla tutmayan döküm sayılmaz');
});
test('şehir rozetleri: aynı anda sahip olmak gerekir', () => {
  const ada = SEMTLER.filter((s) => s.ilce === 'Adalar').map((s) => s.id), iste = (l: Olay[], id: RozetId, t: Taraf = 'ferhat') => rozetleriHesapla(g([]), { olaylar: l })[t].find((x) => x.id === id)!;
  assert.ok(iste(ada.map((s) => al('ferhat', s)), 'adali').zaman);
  const bozuk = [al('ferhat', ada[0]), al('ferhat', ada[1]), al('volkan', 'moda'), { tur: 'otel-duello', zaman: '2027-01-06T10:00:00Z', macId: 'y', kim: 'volkan', kazanan: 'volkan', oyun: 1, semt: ada[0], akce: 0, s: [[ada[0], null, 'ferhat']] } as Olay, al('ferhat', ada[2]), al('ferhat', ada[3])];
  assert.equal(iste(bozuk, 'adali').zaman, null); assert.equal(iste(bozuk, 'adali').enIyi, 3); assert.ok(iste(BOGAZ.map((s) => al('volkan', s)), 'bogaz', 'volkan').zaman); assert.equal(iste(BOGAZ.slice(1).map((s) => al('volkan', s)), 'bogaz', 'volkan').zaman, null);
  assert.ok(iste([...BOGAZ.slice(0, 5), ...BOGAZ.slice(15, 20)].map((s) => al('ferhat', s)), 'iki-yaka').zaman); assert.equal(iste(BOGAZ.slice(0, 9).map((s) => al('ferhat', s)), 'iki-yaka').zaman, null);
});
