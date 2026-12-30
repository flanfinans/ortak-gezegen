/** Tek tuş: hangi kamera ve mikrofon kendiliğinden seçilir, hangisi tahtayı görür, hazırlık satırı ne gösterir (saf kurallar) */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ikinciKamera, kameraSirala, kanalSec, mikPuani, mikSec, tahtaHangisi, tahtaPuani } from '../ev-sahibi/kamera-aday';
import { HS, YK, gorunen, kameraMaddeleri, tanitGerek, type HazirMadde } from '../src/istanbul/mac/hazirOlus';

const A = (...ad: string[]) => ad.map((x, i) => ({ id: `c${i}`, ad: x })), adlar = (l: { ad: string }[]) => l.map((x) => x.ad);
test('kamera seçimi: GoPro önce, sonra kablolu, sonra bilgisayarınki; sanal ve iPhone kendiliğinden açılmaz', () => {
  assert.deepEqual(adlar(kameraSirala(A('FaceTime HD Kamera', 'OBS Virtual Camera', 'Logitech BRIO', 'HERO9 Black', 'Ferhat iPhone’u Kamerası', 'Ferhat iPhone’u Masa Görünümü Kamerası'))), ['HERO9 Black', 'Logitech BRIO', 'FaceTime HD Kamera']);
  for (const ad of ['HERO9 Black', 'GoPro Webcam', 'GoPro HERO 12', 'HERO9']) assert.equal(kameraSirala(A('Logitech BRIO', ad))[0].ad, ad); assert.deepEqual(kameraSirala(A('iPhone Kamerası', 'OBS Virtual Camera')), []); assert.deepEqual(kameraSirala(A('')), []);
});
test('ikinci kamera: kablolu olan; bilgisayarın kendi kamerası ikinci sayılmaz', () => {
  const l = A('HERO9 Black', 'FaceTime HD Kamera', 'Logitech BRIO'); assert.equal(ikinciKamera(l, 'c0')?.id, 'c2'); assert.equal(ikinciKamera(A('HERO9 Black', 'FaceTime HD Kamera'), 'c0'), null); assert.equal(ikinciKamera(l, 'c2')?.id, 'c0'); assert.equal(ikinciKamera(A('HERO9 Black'), 'c0'), null);
});
test('mikrofon: Zoom H8 ya da H6 takılıysa o, yoksa sistemin varsayılanı; Zoom görüşme programının sanal aygıtı sayılmaz', () => {
  for (const ad of ['ZOOM H8 Audio', 'H8', 'H6', 'ZOOM H6 Driver', 'H8 Audio', 'Zoom H8essential', 'H6essential']) assert.equal(mikSec(A('MacBook Pro Mikrofonu', ad))?.ad, ad, ad);
  assert.equal(mikSec(A('MacBook Pro Mikrofonu', 'ZoomAudioDevice', 'USB Audio'))?.ad, 'USB Audio'); assert.equal(mikSec(A('ZoomAudioDevice', 'BlackHole 2ch', 'Ferhat’ın iPhone Mikrofonu')), null); assert.equal(mikSec([{ id: 'default', ad: 'Varsayılan - MacBook Pro Mikrofonu' }, ...A('MacBook Pro Mikrofonu', 'USB Audio')])?.ad, 'MacBook Pro Mikrofonu'); assert.equal(mikSec([{ id: 'default', ad: 'Varsayılan - H8' }, { id: 'x', ad: 'H8' }])?.id, 'x');
});

/** Çizilmiş kare: tahta (kırmızı-yeşil halkalar), oda ya da kişi */
function kare(ciz: (x: number, y: number) => [number, number, number], en = 240, boy = 135) { const v = new Uint8ClampedArray(en * boy * 4); for (let j = 0; j < boy; j++) for (let i = 0; i < en; i++) { const [r, g, b] = ciz(i, j), k = (j * en + i) * 4; v[k] = r; v[k + 1] = g; v[k + 2] = b; v[k + 3] = 255; } return { en, boy, v }; }
const tahta = (mx: number, my: number, R: number, basik = 1) => (x: number, y: number): [number, number, number] => {
  const dx = x - mx, dy = (y - my) / basik, u = Math.hypot(dx, dy) / R, d = Math.floor(((Math.atan2(dy, dx) + Math.PI) / (2 * Math.PI)) * 20 + 0.5) % 2; if (u > 1.3) return [96, 88, 80]; if (u > 1) return [18, 18, 20]; if (u > 0.93 || (u > 0.56 && u < 0.63)) return d ? [178, 34, 42] : [20, 110, 62]; if (u < 0.04) return [178, 34, 42]; if (u < 0.09) return [20, 110, 62]; return d ? [20, 20, 22] : [222, 205, 165];
};
test('tahta tanıma: önden, küçük, yandan görünen tahta tanınır; oda, kırmızı tişört ve yeşil bitki tanınmaz', () => {
  for (const [ad, c] of [['önden', tahta(120, 67, 58)], ['küçük', tahta(70, 60, 24)], ['yandan', tahta(120, 67, 55, 0.7)]] as const) assert.ok(tahtaPuani(kare(c)) > 0.6, `${ad}: ${tahtaPuani(kare(c))}`);
  assert.ok(tahtaPuani(kare(() => [120, 110, 100])) === 0); const oda = kare((x, y) => (x > 90 && x < 150 && y > 50 ? [170, 30, 30] : x > 200 && y > 60 ? [30, 100, 40] : [150, 140, 130])); assert.ok(tahtaPuani(oda) < 0.3, `oda: ${tahtaPuani(oda)}`);
  const isik = kare((x, y) => ((x * 7 + y * 13) % 97 === 0 ? [200, 20, 20] : (x * 5 + y * 11) % 101 === 0 ? [20, 160, 60] : [60, 60, 60])); assert.ok(tahtaPuani(isik) < 0.3, `saçılmış noktalar: ${tahtaPuani(isik)}`);
  assert.equal(tahtaHangisi(0.9, 0.1), 0); assert.equal(tahtaHangisi(0.1, 0.8), 1); assert.equal(tahtaHangisi(0.9, 0.8), null); assert.equal(tahtaHangisi(0.2, 0), null);
});

const bos = { gerek: null, engel: null, l: [] };
test('kendiliğinden tanıtma: ilk kamera oyuncu, ikinci tahta; denemeler aralıklı ve sınırlı', () => {
  assert.equal(tanitGerek({ ...bos, gerek: 'ilk' }, 0, -Infinity, 0), 'oyuncu'); assert.equal(tanitGerek({ ...bos, gerek: 'ikinci' }, 1, 0, YK.ara), 'tahta'); assert.equal(tanitGerek({ ...bos, gerek: 'ilk' }, 1, 0, YK.ara - 1), null); assert.equal(tanitGerek({ ...bos, gerek: 'ilk' }, YK.enCok, -Infinity, 1e6), null); assert.equal(tanitGerek(bos, 0, -Infinity, 0), null);
});
test('hazırlık satırı: hepsi hazırsa kaybolur, uzarsa yalnız eksikler kalır, sonra o da gider', () => {
  const l: HazirMadde[] = [{ ad: 'Autodarts', hal: 'tamam' }, { ad: 'Kamera', hal: 'yok' }]; assert.equal(gorunen(l, 0, null).length, 2); assert.deepEqual(adlar(gorunen(l, HS.uzun + 1, null)), ['Kamera']); assert.deepEqual(gorunen(l, HS.uzun + HS.uyari + 1, null), []);
  assert.equal(gorunen([l[0]], 1000, 500).length, 1); assert.deepEqual(gorunen([l[0]], 5000, HS.tamam + 1), []); assert.deepEqual(gorunen([], 0, null), []);
});
test('hazırlık satırı: kamera ve yayın maddeleri', () => {
  const m = (...a: Parameters<typeof kameraMaddeleri>) => kameraMaddeleri(...a).map((x) => `${x.ad}:${x.hal}${x.not ? `:${x.not}` : ''}`).join(' '), K = (l: { kim: 'ferhat' | 'volkan'; son: number }[], kul = 0) => ({ simdi: 1e6, d: { ayni: false, kul, l: l.map((x, i) => ({ id: i, rol: 'oyuncu' as const, ad: 'x', an: 0, ...x })) } });
  assert.equal(m('ferhat', { ...bos, l: [{ kamera: 'acik' }] }, null, false), 'Kamera:tamam Yayın:bekliyor'); assert.equal(m('ferhat', { ...bos, l: [{ kamera: 'acik' }] }, null, true), 'Kamera:tamam Yayın:tamam'); assert.equal(m('ferhat', { ...bos, engel: 'izin' }, null, false), 'Kamera:yok:izin verilmemiş');
  assert.equal(m('ferhat', { ...bos, engel: 'yok' }, K([]), false), 'Kamera:yok:yok'); assert.equal(m('ferhat', { ...bos, engel: 'yok' }, K([{ kim: 'ferhat', son: 1e6 - 1000 }]), false), 'Kamera:bekliyor Yayın:bekliyor', 'telefonu açık');
  assert.equal(m('volkan', null, K([{ kim: 'volkan', son: 0 }]), false), 'Kamera:yok:telefonda kamera sayfasını aç'); assert.equal(m('volkan', null, K([{ kim: 'ferhat', son: 1e6 }]), false), 'Kamera:yok:eklenmemiş'); assert.equal(m('ferhat', { ...bos, l: [{ kamera: 'acik' }] }, K([], 951e9), false), 'Kamera:tamam Yayın:yok:aylık sınır doldu');
});

test('mikrofon puanı: Zoom 3, takılan başka mikrofon 2, bilgisayarınki 1, sanal aygıt ve yakındaki iPhone 0', () => {
  assert.deepEqual(['H8', 'USB Audio', 'MacBook Pro Mikrofonu', 'ZoomAudioDevice', 'iPhone Mikrofonu', ''].map(mikPuani), [3, 2, 1, 0, 0, 0]);
});
test('çok kanallı kaydedici: konuşulan kanal bulunur, küçük farkta kanal değişmez, sessizlikte yerinde kalır', () => {
  assert.equal(kanalSec([0, 0, 0.01, 0], -1), 2); assert.equal(kanalSec([0.006, 0.01], 0), 0); assert.equal(kanalSec([0.001, 0.01], 0), 1); assert.equal(kanalSec([0, 1e-9], 0), 0);
});
