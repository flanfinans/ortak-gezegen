/** Canlı kamera: ekran düzeni, oyuncu takibi, takibin kendini hafifletmesi (saf kurallar) */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BASAMAK, BEKLER, Kalite } from '../src/kamera-cihaz/kalite';
import { YirtikBakici } from '../src/kamera-cihaz/yirtik';
import { kamDuzen, yayinListesi, type KamYayin } from '../src/ortak/istanbul/kamera';
import { Kademe, algiAraligi } from '../src/kamera-cihaz/kademe';
import { kisiKur, Takipci, type Kisi, type Nokta } from '../src/kamera-cihaz/takip';

const y = (kim: 'ferhat' | 'volkan', rol: 'tahta' | 'oyuncu'): KamYayin => ({ kim, rol, iz: `${kim}-${rol}`.padEnd(16, '0').slice(0, 16) });
const FO = y('ferhat', 'oyuncu'), FT = y('ferhat', 'tahta'), VO = y('volkan', 'oyuncu'), VT = y('volkan', 'tahta');

test('düzen: dört durum iki oyuncuda da aynı', () => {
  for (const [kim, o, t] of [['ferhat', FO, FT], ['volkan', VO, VT]] as const) {
    assert.deepEqual(kamDuzen([o, t], kim), { buyuk: o, tahta: t }); assert.deepEqual(kamDuzen([o], kim), { buyuk: o, tahta: null });
    assert.deepEqual(kamDuzen([t], kim), { buyuk: t, tahta: null }); assert.deepEqual(kamDuzen([], kim), { buyuk: null, tahta: null });
  }
});
test('düzen: sıra değişince öbür oyuncunun kameraları, eksikse sanal tahta', () => {
  const l = [FO, FT, VO]; assert.deepEqual(kamDuzen(l, 'ferhat'), { buyuk: FO, tahta: FT }); assert.deepEqual(kamDuzen(l, 'volkan'), { buyuk: VO, tahta: null });
  assert.deepEqual(kamDuzen([FO, FT], 'volkan'), { buyuk: null, tahta: null }, 'ayrı evlerde öbür oyuncunun kamerası kullanılmaz');
});
test('düzen: aynı mekânda tek çift kamera iki oyuncu için de geçerli', () => {
  assert.deepEqual(kamDuzen([FO, FT], 'volkan', true), { buyuk: FO, tahta: FT }); assert.deepEqual(kamDuzen([FT, VO], 'ferhat', true), { buyuk: VO, tahta: FT }); assert.deepEqual(kamDuzen([FO, VO, FT], 'volkan', true), { buyuk: VO, tahta: FT });
});
test('liste: yalnız bilinen biçim, görev başına bir yayın', () => {
  assert.deepEqual(yayinListesi([FO, { ...FO, iz: 'b'.repeat(16) }, { ...VT, kim: 'ali' }, { ...VT, iz: '<x>' }, null, 5, { ...VT, ek: 1 }]), [FO, VT]); assert.deepEqual(yayinListesi('x'), []); assert.deepEqual(yayinListesi(undefined), []);
});

// ---------------------------------------------------------------- takip: gerçek vücut oranlarıyla çizilen kişi
const W = 1920, H = 1080;
type Durus = { x: number; y: number; boy?: number; /** kol: -1 sola, 1 sağa uzanır, 0 aşağıda */ kol?: number };
/** 33 nokta; y: omuz hizası. Yalnız kullanılanlar doldurulur */
function noktalar({ x, y, boy = 200, kol = 0 }: Durus): Nokta[] {
  const l: Nokta[] = Array.from({ length: 33 }, () => ({ x: 0, y: 0, visibility: 0 })), koy = (i: number, a: number, b: number) => { l[i] = { x: a / W, y: b / H, visibility: 0.9 }; };
  koy(0, x, y - boy * 0.45); koy(7, x - boy * 0.12, y - boy * 0.48); koy(8, x + boy * 0.12, y - boy * 0.48); koy(11, x - boy * 0.35, y); koy(12, x + boy * 0.35, y); koy(23, x - boy * 0.2, y + boy); koy(24, x + boy * 0.2, y + boy);
  koy(13, x - boy * 0.42, y + boy * 0.5); koy(15, x - boy * 0.4, y + boy * 0.95);
  if (kol) { koy(14, x + kol * boy * 0.6, y - boy * 0.05); koy(16, x + kol * boy * 1.15, y - boy * 0.4); } else { koy(14, x + boy * 0.42, y + boy * 0.5); koy(16, x + boy * 0.4, y + boy * 0.95); }
  return l;
}
const kisi = (d: Durus): Kisi => kisiKur(noktalar(d), W, H)!;
/** Süreyi 30 kare/sn, 5 algılama/sn oynatır; her karede kadrajı verir */
function oynat(t: Takipci, bas: number, sure: number, sahne: (ms: number) => Durus[], her?: (k: ReturnType<Takipci['kare']>, ms: number) => void) {
  let sonAlgi = -Infinity, k = t.kare(bas); for (let ms = 0; ms <= sure; ms += 33) { if (ms - sonAlgi >= 198) { sonAlgi = ms; t.gor(sahne(ms).map(kisi), bas + ms); } k = t.kare(bas + ms); her?.(k, ms); } return k;
}
const icinde = (k: { x: number; y: number; s: number }, q: Kisi) => q.sol >= k.x && q.sag <= k.x + k.s && q.ust >= k.y - 1 && q.alt <= k.y + k.s + 1;

test('kişi: omuz yoksa kişi sayılmaz, kalça görünmüyorsa baştan kestirilir', () => {
  const l = noktalar({ x: 900, y: 400 }); const tam = kisiKur(l, W, H)!; assert.ok(Math.abs(tam.boy - 200) < 1); l[23].visibility = l[24].visibility = 0; const yarim = kisiKur(l, W, H)!; assert.ok(yarim.boy > 140 && yarim.boy < 260); l[11].visibility = l[12].visibility = 0; assert.equal(kisiKur(l, W, H), null); assert.equal(kisiKur([], W, H), null);
});
test('takip: baş, gövde ve atan kol kadrajda, kişi ortada', () => {
  for (const x of [500, 760, 960, 1200, 1450]) for (const kol of [-1, 0, 1]) for (const boy of [130, 180, 230]) {
    const t = new Takipci(W, H, [x / W, 0.55]), d = { x, y: 420, boy, kol }, k = oynat(t, 0, 9000, () => [d]), q = kisi(d);
    assert.ok(t.izliyor); assert.ok(icinde(k, q), `kadraj dışı x=${x} kol=${kol} boy=${boy} ${JSON.stringify(k)}`); const o = ((q.sol + q.sag) / 2 - k.x) / k.s, kenarda = k.x < 1 || k.x + k.s > W - 1; if (!kenarda) assert.ok(Math.abs(o - 0.5) < 0.12, `ortada değil x=${x} kol=${kol} boy=${boy} ${o}`);
  }
});
test('takip: atış sırasında görüntü oynamaz', () => {
  const t = new Takipci(W, H), atis = (ms: number) => [{ x: 960 + 6 * Math.sin(ms / 300), y: 420 + 4 * Math.sin(ms / 210), boy: 170, kol: ms % 2400 < 500 ? 1 : 0 }]; oynat(t, 0, 12_000, atis); let en = 0, eski: { x: number; y: number; s: number } | null = null;
  oynat(t, 12_033, 9_000, atis, (k) => { if (eski) en = Math.max(en, Math.hypot(k.x + k.s / 2 - eski.x - eski.s / 2, k.y + k.s / 2 - eski.y - eski.s / 2) / k.s, Math.abs(k.s / eski.s - 1)); eski = k; }); assert.ok(en < 0.002, `kare başına oynama ${en}`);
});
test('takip: yana kayan kişi kadrajda kalır, hareket yumuşaktır', () => {
  const t = new Takipci(W, H), yol = (ms: number) => [{ x: 800 + Math.min(1, ms / 1600) * 500, y: 420, boy: 170, kol: 1 }]; oynat(t, 0, 6_000, () => yol(0)); let en = 0, eski: number | null = null, disarida = 0;
  const k = oynat(t, 6_033, 5_000, yol, (q, ms) => { const m = q.x + q.s / 2; if (eski !== null) en = Math.max(en, Math.abs(m - eski) / q.s); eski = m; const g = kisi(yol(ms)[0]); if (g.x < q.x || g.x > q.x + q.s) disarida++; });
  assert.equal(disarida, 0, 'gövde hiç kadrajdan çıkmadı'); assert.ok(en < 0.05, `sıçrama ${en}`); assert.ok(icinde(k, kisi(yol(5_000)[0])));
});
test('takip: tahtaya gidip dönen kişi iki yönde de yürürken kadrajda kalır', () => {
  for (const [bas, son] of [[1450, 480], [480, 1450]] as const) for (const sure of [2_500, 4_500, 8_000]) {
    const t = new Takipci(W, H, [bas / W, 0.55]), yol = (ms: number): Durus => ({ x: bas + Math.min(1, ms / sure) * (son - bas), y: 420, boy: 170, kol: 1 }); oynat(t, 0, 6_000, () => [yol(0)]); let disarida = 0, kare = 0;
    oynat(t, 6_033, sure + 2_000, (ms) => [yol(ms)], (k, ms) => { const q = kisi(yol(ms)); kare++; if (q.x - q.boy * 0.5 < k.x || q.x + q.boy * 0.5 > k.x + k.s) disarida++; }); assert.ok(disarida / kare < 0.03, `${bas}→${son} ${sure} ms: karelerin ${Math.round((disarida / kare) * 100)}% dışarıda`);
  }
});
test('takip: kadrajdan çıkınca yavaşça geniş kadraj, dönünce yeniden yakın', () => {
  const t = new Takipci(W, H), d = { x: 960, y: 420, boy: 150 }, yakin = oynat(t, 0, 6_000, () => [d]).s; const boyut: number[] = []; const genis = oynat(t, 6_033, 12_000, () => [], (k) => boyut.push(k.s));
  assert.ok(yakin < H * 0.75); assert.ok(Math.abs(boyut[30] / yakin - 1) < 0.01, 'ilk saniye beklenir'); assert.ok(genis.s > H * 0.99); assert.ok(boyut.every((s, i) => !i || s / boyut[i - 1] < 1.02), 'ani sıçrama yok'); assert.equal(t.izliyor, false);
  assert.ok(Math.abs(oynat(t, 18_066, 6_000, () => [d]).s / yakin - 1) < 0.06); assert.ok(t.izliyor);
});
test('takip: arkadan geçene kaymaz (izlerken ve kimse yokken)', () => {
  const atan = { x: 960, y: 420, boy: 170, kol: 1 }, gecen = (ms: number): Durus => ({ x: 100 + ms * 0.45, y: 430, boy: 105 }); const t = new Takipci(W, H), once = oynat(t, 0, 6_000, () => [atan]); let kayma = 0;
  oynat(t, 6_033, 3_800, (ms) => [gecen(ms), atan], (k) => { kayma = Math.max(kayma, Math.abs(k.x - once.x) / once.s, Math.abs(k.s / once.s - 1)); }); assert.ok(kayma < 0.03, `kayma ${kayma}`);
  const bos = new Takipci(W, H); let tuttu = false; oynat(bos, 0, 3_800, (ms) => [{ ...gecen(ms), boy: 170 }], () => { tuttu ||= bos.izliyor; }); assert.equal(tuttu, false, 'yürüyüp geçen hiç alınmadı');
});
test('takip: atan bir an örtülünce arkadaki kişiye atlamaz', () => {
  const atan = { x: 960, y: 420, boy: 170 }, arka = { x: 1250, y: 430, boy: 110 }, t = new Takipci(W, H), once = oynat(t, 0, 5_000, () => [atan, arka]); const k = oynat(t, 5_033, 900, () => [arka]); assert.ok(Math.abs(k.x - once.x) / once.s < 0.02); const s = oynat(t, 6_000, 2_000, () => [atan, arka]); assert.ok(Math.abs(s.x - once.x) / once.s < 0.03);
});
test('takip: aynı mekânda çizgiye geçen yeni atanı alır', () => {
  const t = new Takipci(W, H), a = (ms: number): Durus => ({ x: 960 + Math.min(1, ms / 2000) * 650, y: 420, boy: 160 }), b = (ms: number): Durus => ({ x: 300 + Math.min(1, ms / 2500) * 660, y: 420, boy: 160 }); oynat(t, 0, 5_000, () => [a(0), b(0)]); const k = oynat(t, 5_033, 9_000, (ms) => [a(ms), b(ms)]); assert.ok(icinde(k, kisi(b(9_000)))); assert.ok(k.x + k.s < 1700 && k.x < 960);
});
test('takip: dik tutulan telefonda da taşmaz', () => {
  const t = new Takipci(1080, 1920, [0.5, 0.5]); let k = t.kare(0); for (let ms = 0; ms < 6000; ms += 33) { if (ms % 198 === 0) t.gor([{ x: 500, y: 900, boy: 260, sol: 380, sag: 800, ust: 620, alt: 1030 }], ms); k = t.kare(ms); assert.ok(k.x >= 0 && k.y >= 0 && k.x + k.s <= 1080.01 && k.y + k.s <= 1920.01); } assert.ok(k.y < 640 && k.y + k.s > 1030);
});
test('yük: zorlanınca iner, yayın sürer; düzelince geri çıkar, yine zorlanırsa daha geç dener', () => {
  const k = new Kademe(); let t = 0; const sur = (sn: number, o: { fps?: number; algi?: number; cpu?: boolean } = {}) => { for (let i = 0; i < sn; i++) k.olc({ t: (t += 1000), fps: 30, istenen: 30, algi: 20, cpu: false, ...o }); return k.yuk; };
  assert.equal(sur(60), 0); assert.equal(sur(3, { fps: 12 }), 0, 'kısa takılma sayılmaz'); assert.equal(sur(5), 0); assert.equal(sur(6, { fps: 12 }), 1); assert.equal(sur(6, { cpu: true }), 2); assert.equal(sur(55), 2); assert.equal(sur(10), 1); assert.equal(sur(6, { algi: 400 }), 2); assert.equal(sur(100), 2, 'ikinci deneme daha geç'); assert.equal(sur(30), 1); assert.equal(sur(60, { cpu: true }), 3, 'en son kameranın kendi görüntüsü; daha aşağısı yok');
  assert.equal(algiAraligi(2, true), Infinity); assert.ok(algiAraligi(1, true) > algiAraligi(0, true)); assert.equal(algiAraligi(0, false), Infinity, 'sırası olmayanda hiç algılanmaz'); assert.ok(algiAraligi(0, true) >= 200, 'her karede değil');
});

// ---------------------------------------------------------------- yayının kalitesi
const iyi = { fps: 30, kaynak: 30, kodlama: 5, cpu: false, hat: 6_000_000, kayip: 0 };
/** Saniyede bir ölçer; basamağın değiştiği saniyeleri verir */
function olcSur(k: Kalite, saat: { t: number }, sn: number, o: Partial<typeof iyi> = {}) { const d: number[] = []; for (let i = 0; i < sn; i++) { saat.t += 1000; const f = k.simdi.f; if (k.olc({ ...iyi, fps: Math.min(f, o.fps ?? f), ...(o.fps === undefined ? {} : { fps: o.fps }), kaynak: o.kaynak ?? 30, kodlama: o.kodlama ?? 5, cpu: o.cpu ?? false, hat: o.hat === undefined ? iyi.hat : o.hat, kayip: o.kayip ?? 0, t: saat.t })) d.push(i + 1); } return d; }
test('kalite: 540p 30 kareyle başlar, uzun süre rahatsa 720p; bekleyen kamera 480p altına inmez', () => {
  const k = new Kalite('oyuncu'), s = { t: 0 }; assert.deepEqual([k.simdi.p, k.simdi.f], [540, 30]); assert.equal(k.istenen(false, 0).p, 480); assert.deepEqual(olcSur(k, s, 300), [], 'beklerken karar verilmez');
  assert.equal(k.istenen(true, s.t).p, 540); assert.deepEqual(olcSur(k, s, 40), [], 'hemen çıkmaz'); olcSur(k, s, 20); assert.equal(k.simdi.p, 720); assert.deepEqual(olcSur(k, s, 600), [], 'daha yukarısı yok');
});
test('kalite: zorlanınca önce 480p, sonra kare hızı; 480p ve 15 karenin altına hiç inmez', () => {
  const k = new Kalite('oyuncu'), s = { t: 0 }; k.istenen(true, 0); const iz: string[] = []; for (let i = 0; i < 200; i++) { s.t += 1000; if (k.olc({ ...iyi, t: s.t, cpu: true })) iz.push(`${k.simdi.p}@${k.simdi.f}`); }
  assert.deepEqual(iz, ['480@30', '480@24', '480@20', '480@15']); for (const rol of ['oyuncu', 'tahta'] as const) for (const b of [...BASAMAK[rol], BEKLER[rol]]) assert.ok(b.p >= 480 && b.p <= 720 && b.f >= 15 && b.f <= 30);
});
test('kalite: internet birden daralınca tek adımda uygun basamağa iner', () => {
  const k = new Kalite('oyuncu'), s = { t: 0 }; k.istenen(true, 0); olcSur(k, s, 10); const d = olcSur(k, s, 10, { hat: 600_000 }); assert.equal(d.length, 1); assert.ok(k.simdi.b * 0.85 <= 600_000); assert.equal(k.simdi.p, 480);
});
test('kalite: sık inip çıkmaz; kısa takılma ve loş ışıkta yavaşlayan kamera sayılmaz', () => {
  const k = new Kalite('oyuncu'), s = { t: 0 }; k.istenen(true, 0); olcSur(k, s, 10); assert.deepEqual(olcSur(k, s, 2, { cpu: true }), []); olcSur(k, s, 2); assert.deepEqual(olcSur(k, s, 2, { kayip: 0.2 }), []); assert.equal(k.simdi.p, 540);
  assert.deepEqual(olcSur(k, s, 30, { fps: 15, kaynak: 15 }), [], 'kameranın kendisi 15 kare veriyor');
  // hat 720p'ye yetmiyor: her çıkışta geri düşer; denemeler gittikçe seyrekleşir
  let degisen = 0; for (let i = 0; i < 3600; i++) { s.t += 1000; if (k.olc({ ...iyi, fps: k.simdi.f, t: s.t, hat: k.simdi.p === 720 ? 1_300_000 : 1_600_000 })) degisen++; } assert.ok(degisen <= 16, `bir saatte ${degisen} değişim`);
});
test('kalite: tahta kamerası düşük kare hızında ama net', () => { const k = new Kalite('tahta'); assert.deepEqual([k.simdi.p, k.simdi.f], [720, 15]); });

// ---------------------------------------------------------------- yırtık görüntü
/** Yumuşak geçişli oda; kirik verilirse o satırdan aşağısı yana kaymış gelir */
function oda(t: number, kirik = 0, kayma = 30): { en: number; boy: number; v: Uint8Array } {
  const en = 96, boy = 54, v = new Uint8Array(en * boy), al = (x: number, y: number) => { const kisi = Math.abs(x - 48 - 3 * Math.sin(t / 5)) < 9 && y > 12 ? 70 : 0; return 120 + 55 * Math.sin(x / 7 + 1) + 20 * Math.cos(y / 11) - kisi + ((x * 7 + y * 13 + t * 3) % 5); };
  for (let y = 0; y < boy; y++) for (let x = 0; x < en; x++) v[y * en + x] = Math.max(0, Math.min(255, al(kirik && y >= kirik ? (x + kayma) % en : x, y))); return { en, boy, v };
}
test('yırtık: ortadan kayan görüntü birkaç saniyede sezilir, bir kez haber verilir', () => {
  const b = new YirtikBakici(); let t = 0; for (; t < 40; t++) assert.equal(b.bak(oda(t)), false); let n = 0; for (; t < 60 && !b.bak(oda(t, 27)); t++) n++; assert.ok(n <= 10, `${n * 0.5} sn`); let tekrar = 0; for (; t < 200; t++) if (b.bak(oda(t, 27))) tekrar++; assert.equal(tekrar, 0);
});
test('yırtık: sağlam oda, baştan beri duran masa kenarı, bir anlık bozulma ve ışık değişimi sayılmaz', () => {
  const b = new YirtikBakici(); for (let t = 0; t < 400; t++) assert.equal(b.bak(oda(t)), false); const masa = (t: number) => { const o = oda(t); for (let i = 34 * o.en; i < o.v.length; i++) o.v[i] = 30; return o; }, m = new YirtikBakici(); for (let t = 0; t < 200; t++) assert.equal(m.bak(masa(t)), false);
  for (let t = 0; t < 60; t++) assert.equal(b.bak(oda(t, t % 20 < 3 ? 27 : 0)), false); for (let t = 0; t < 40; t++) { const o = oda(t); for (let i = 0; i < o.v.length; i++) o.v[i] = Math.min(255, o.v[i] + 60); assert.equal(b.bak(o), false); }
});
