/** Çift tıklanan yer → gerçek enlem ve boylam: bilinen 10 yer, sokağa oturtma ve ev sahibinin sınırları */
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { enlemBoylam, yerel } from '../src/ortak/istanbul/konum'; import { SIMGELER } from '../src/ortak/istanbul/kurallar'; import { sokakBul } from '../src/istanbul/motor/sokak'; import { sokakAdresi } from '../ev-sahibi/kopru-ev';
const al = async (ad: string) => { const b = readFileSync(`varliklar/${ad}`); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; };
/** Oyun verisinden bağımsız, herkesin bildiği koordinatlar (yaklaşık yapı ortası) */
const BILINEN: [string, number, number][] = [['galata-kulesi', 41.0256, 28.9741], ['kiz-kulesi', 41.0211, 29.0041], ['ayasofya', 41.0086, 28.98], ['sultanahmet', 41.0054, 28.9768], ['dolmabahce', 41.0392, 29.0005], ['ortakoy-camii', 41.0472, 29.0269], ['rumeli-hisari', 41.0848, 29.0561], ['haydarpasa', 40.9966, 29.019], ['suleymaniye', 41.0162, 28.964], ['sile-feneri', 41.1779, 29.6177]];
const uzak = (a: { enlem: number; boylam: number }, e: number, b: number) => Math.hypot((a.enlem - e) * 111050, (a.boylam - b) * 111320 * Math.cos((e * Math.PI) / 180));
test('bilinen 10 yer gerçek yerine düşer', () => { for (const [id, e, b] of BILINEN) { const s = SIMGELER.find((x) => x.id === id) as unknown as { x: number; z: number }, u = uzak(enlemBoylam(s.x, s.z), e, b); assert.ok(u < 160, `${id}: ${Math.round(u)} m`); } });
test('dönüşümün tersi kendine döner', () => { for (const [x, z] of [[0, 0], [-88000, -64000], [80000, 32000], [1612, -48]]) { const p = enlemBoylam(x, z), q = yerel(p.enlem, p.boylam); assert.ok(Math.hypot(q.x - x, q.z - z) < 0.01); } });
test('nokta en yakın sokağa oturur, sokağın adı gelir', async () => {
  for (const [e, b, ad] of [[41.0338, 28.9779, 'İstiklal Caddesi'], [40.9638, 29.0757, 'Bağdat Caddesi'], [41.0512, 28.9926, 'Abdi İpekçi Caddesi']] as const) { const p = yerel(e, b), s = await sokakBul(al, p.x, p.z); assert.ok(s, ad); let en = s!.ad === ad ? s!.uzak : Infinity; if (en === Infinity) for (let a = 0; a < 360 && en === Infinity; a += 15) for (const r of [20, 40, 60, 90]) { const t = await sokakBul(al, p.x + Math.cos(a) * r, p.z + Math.sin(a) * r); if (t?.ad === ad) { en = r; break; } } assert.ok(en < 100, `${ad} bulunamadı, bulunan: ${s!.ad}`); }
});
test('bilinen yerlerin yakınında sokak vardır; denizin ortasında yoktur', async () => { for (const [id, e, b] of BILINEN) if (id !== 'kiz-kulesi') { const p = yerel(e, b), s = await sokakBul(al, p.x, p.z); assert.ok(s && s.uzak < 400, id); } assert.equal(await sokakBul(al, -2000, 7000), null); });
test('ev sahibi İstanbul dışını ve sayı olmayanı reddeder, bağlantıyı kendisi kurar', () => {
  assert.equal(sokakAdresi(41.0256, 28.9741), 'https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=41.025600,28.974100');
  for (const [e, b] of [[39.9, 32.8], [NaN, 29], ['41.02', 28.97], [41.02, '28.97&x=1'], [Infinity, 29], [undefined, null]] as [never, never][]) assert.equal(sokakAdresi(e, b), null);
});
