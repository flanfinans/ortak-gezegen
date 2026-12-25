/** Defter: elle girilen eski seriler, eski skordan başlayan seri, seri değeri ve eski setlerin akçe dökümü. Tutarlar uydurmadır. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { bozukEski, dartSerileri, eskiDokum, serilerim } from '../src/istanbul/arayuz/seriler';
import { dartBorclar, type DartMacDTO, type DartSeriDTO } from '../src/ortak/dart';
import type { EskiKayit } from '../src/ortak/istanbul/kurallar';

const seri = (id: string, no: number, macDegeri = 700): DartSeriDTO => ({ id, no, oyuncu1: 'Volkan', oyuncu2: 'Ferhat', macDegeri, odendi: false, odemeTarihi: null, odeyen: null, olusturan: null, olusturmaZamani: '' });
let sira = 0; const mac = (seriId: string | null, k: 'Ferhat' | 'Volkan', fark = 1, ek: Partial<DartMacDTO> = {}): DartMacDTO => { const z = `2026-12-${String(1 + (++sira % 20)).padStart(2, '0')}T10:00:0`; return { id: `m${sira}`, seriId, oyuncu1: 'Ferhat', oyuncu2: 'Volkan', skor1: k === 'Ferhat' ? 5 : 5 - fark, skor2: k === 'Ferhat' ? 5 - fark : 5, oyunlar: [], kazanan: k, kaybeden: k === 'Ferhat' ? 'Volkan' : 'Ferhat', baslangic: `${z}0Z`, bitis: `${z}5Z`, planlananBitis: null, sureSn: 5, ekleyen: '', silindi: false, silen: null, silmeZamani: null, ...ek }; };
const eski = (id: number, n: number, f: number, v: number, d: number, s?: string, o: 0 | 1 = 0): EskiKayit => ({ id, n, f, v, d, o, ...(s ? { s } : {}), kim: 'ferhat', zaman: '2026-12-25T10:00:00Z' });

test('eski seriler deftere girer, borca yalnız ödenmeyen işler', () => {
  const h = serilerim({ seriler: [], maclar: [], durum: { eskiler: [eski(1, 1, 5, 1, 100, undefined, 1), eski(2, 2, 2, 5, 100)] } }); assert.deepEqual(h.hepsi.map((s) => [s.ad, s.durum, s.kazanan, s.tutar]), [['1. seri', 'bitti', 'Ferhat', 400], ['2. seri', 'bitti', 'Volkan', 300]]); assert.deepEqual(dartBorclar(h.hepsi), [{ borclu: 'Ferhat', alacakli: 'Volkan', tutar: 300 }]); assert.deepEqual([h.siradakiNo, h.deger, h.suren], [3, 100, null]);
});
test('eski skordan başlayan seri 5’te biter; tutar set farkı × değer, sonraki seri numarası ve değeri sürer', () => {
  const e = [eski(1, 1, 5, 0, 100), eski(2, 3, 4, 1, 50, 'yeni')], once = serilerim({ seriler: [], maclar: [], durum: { eskiler: e } }); assert.deepEqual([once.siradakiNo, once.deger, once.skor('ferhat'), once.skor('volkan'), once.bekleyen?.id], [3, 50, 4, 1, 2]);
  const bagli = [e[0], { ...e[1], s: 'a' }], m = [mac('a', 'Volkan')], sur = serilerim({ seriler: [seri('a', 1)], maclar: m, durum: { eskiler: bagli } }); assert.deepEqual([sur.suren?.ad, sur.skor('ferhat'), sur.skor('volkan'), sur.suren?.macDegeri], ['3. seri', 4, 2, 50]);
  m.push(mac('a', 'Ferhat')); let s = serilerim({ seriler: [seri('a', 1)], maclar: m, durum: { eskiler: bagli } }); assert.equal(s.suren, null); assert.deepEqual([s.hepsi.at(-1)!.kazanan, s.hepsi.at(-1)!.tutar, s.siradakiNo], ['Ferhat', 150, 4]);
  s = serilerim({ seriler: [seri('a', 1), seri('b', 2, 80)], maclar: [...m, mac('b', 'Volkan')], durum: { eskiler: bagli } }); assert.deepEqual([s.suren?.ad, s.skor('volkan'), s.deger], ['4. seri', 1, 80]);
});
test('silinen ya da düzeltilen eski set dökümden düşer; aynı an iki kez yazılmışsa bir sayılır, bozuk kayıt sayılmaz', () => {
  const a = mac(null, 'Ferhat', 5), b = mac(null, 'Ferhat', 1), l = [a, b, { ...b, id: 'kopya' }, mac(null, 'Volkan', 2), mac(null, 'Ferhat', 3, { silindi: true }), mac(null, 'Ferhat', 1, { bitis: 'x' })]; assert.deepEqual(eskiDokum(l, 'ferhat').map((x) => x.akce).sort(), [12000, 2000].sort()); assert.deepEqual(eskiDokum(l, 'volkan').map((x) => [x.skor, x.akce]), [['5-3', 3000]]); assert.equal(bozukEski(l), 1);
});

test('gezegendeki Dart ekranı da eski skordan başlar', () => {
  const ozet = (l: ReturnType<typeof dartSerileri>) => l.map((s) => [s.ad, s.oyuncu1, s.skor1, s.skor2, s.durum]);
  const e = [eski(1, 1, 5, 0, 100), eski(2, 3, 4, 1, 50, 'yeni')], son = (l: ReturnType<typeof dartSerileri>) => ozet(l).at(-1);
  assert.deepEqual(ozet(dartSerileri({ seriler: [], maclar: [], durum: { eskiler: e } })), [['Birinci oyun', 'Ferhat', 5, 0, 'bitti'], ['Üçüncü oyun', 'Ferhat', 4, 1, 'suruyor']]);
  const bagli = [e[0], { ...e[1], s: 'a' }], m = [mac('a', 'Volkan')]; assert.deepEqual(son(dartSerileri({ seriler: [seri('a', 1)], maclar: m, durum: { eskiler: bagli } })), ['Üçüncü oyun', 'Volkan', 2, 4, 'suruyor']);
  m.push(mac('a', 'Ferhat')); assert.deepEqual(son(dartSerileri({ seriler: [seri('a', 1)], maclar: m, durum: { eskiler: bagli } })), ['Üçüncü oyun', 'Volkan', 2, 5, 'bitti']);
  assert.deepEqual(ozet(dartSerileri({ seriler: [seri('a', 1)], maclar: [], durum: { eskiler: [] } })), [['Birinci oyun', 'Volkan', 0, 0, 'suruyor']]);
});
