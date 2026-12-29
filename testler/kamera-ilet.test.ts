/** Kameraların sunucusu olmayan panel (Volkan'ınki): istek olduğu gibi iletilir, yetkiyi öbür taraf denetler */
import assert from 'node:assert/strict'; import { test } from 'node:test';
import { kameraIleti } from '../ev-sahibi/kamera-ilet'; import { izleyiciSunucusu } from '../ev-sahibi/izleyici-sunucu';

const ADRES = 'https://kamera.ornek.test', K = 'A'.repeat(22);
const sahte = (kod = 200, govde: unknown = { l: [] }) => { const l: { adres: string; o: RequestInit }[] = []; const f = (async (a: string, o: RequestInit) => { l.push({ adres: a, o }); if (kod === 0) throw new Error('kopuk'); return new Response(typeof govde === 'string' ? govde : JSON.stringify(govde), { status: kod }); }) as unknown as typeof fetch; return { l, f }; };
const istek = (yol: string, govde: string | null, ek: Record<string, string> = {}, method = 'POST') => new Request(`https://panel.ornek.test${yol}`, { method, headers: { 'Content-Type': 'application/json', ...ek }, ...(govde === null ? {} : { body: govde }) });

test('kamera iletimi: yalnız https kökeni kabul edilir', () => {
  for (const a of ['', 'http://kamera.ornek.test', 'https://kamera.ornek.test/', 'https://kamera.ornek.test/yol', 'https://a@b.test', 'kamera.ornek.test']) assert.equal(kameraIleti(a), null, a); assert.ok(kameraIleti(ADRES));
});
test('kamera iletimi: istek ve cevap değişmeden geçer, ret cevabı da', async () => {
  const s = sahte(200, { l: [{ kim: 'ferhat' }] }), k = kameraIleti(ADRES, s.f)!, c = await k.izle(istek('/izle/kamera/izle', JSON.stringify({ k: K, is: 'bak' }), { Cookie: 'oturum=gizli', Authorization: 'Bearer gizli' })); assert.equal(c.status, 200); assert.deepEqual(await c.json(), { l: [{ kim: 'ferhat' }] });
  assert.equal(s.l[0].adres, `${ADRES}/izle/kamera/izle`); assert.equal(s.l[0].o.body, JSON.stringify({ k: K, is: 'bak' })); assert.deepEqual(s.l[0].o.headers, { 'Content-Type': 'application/json' }, 'panelin çerezi ve kimliği iletilmez');
  const r = kameraIleti(ADRES, sahte(404, { hata: 'yok' }).f)!; assert.equal((await r.izle(istek('/izle/kamera/izle', '{}'))).status, 404); assert.deepEqual(await r.oyuncu({ b: 'x' }), { hata: 'yok', kod: 404 });
});
test('kamera iletimi: bozuk, büyük ve başka siteden gelen istek iletilmez; sunucu yoksa 502', async () => {
  const s = sahte(), k = kameraIleti(ADRES, s.f)!; for (const i of [istek('/izle/kamera/izle', 'bozuk'), istek('/izle/kamera/izle', '[1]'), istek('/izle/kamera/izle', JSON.stringify({ a: 'x'.repeat(50_000) })), istek('/izle/kamera/izle', '{}', { 'Sec-Fetch-Site': 'cross-site' })]) assert.equal((await k.izle(i)).status, 400); assert.equal((await k.oyuncu({ a: 'x'.repeat(50_000) })).kod, 400); assert.equal(s.l.length, 0);
  const y = kameraIleti(ADRES, sahte(0).f)!; assert.equal((await y.izle(istek('/izle/kamera/izle', '{}'))).status, 502); assert.equal((await y.oyuncu({})).kod, 502); assert.equal((await kameraIleti(ADRES, sahte(200, 'x'.repeat(200_000)).f)!.izle(istek('/izle/kamera/izle', '{}'))).status, 502);
});
test('seyirci sayfası: kamera seçeneği yoksa bugünkü gibi, varsa yol açılır', async () => {
  const depo = { bak: async () => null, sec: async () => ({ ok: true as const }) }, dosya = async () => ''; const kapali = izleyiciSunucusu({ depo, dosya }), s = sahte(), acik = izleyiciSunucusu({ depo, dosya, kamera: kameraIleti(ADRES, s.f) });
  const sayfa = async (f: typeof kapali) => (await f(istek('/izle', null, {}, 'GET'), '1.1.1.1'))!.text(); assert.match(await sayfa(kapali), /<body>/); assert.match(await sayfa(acik), /<body data-kamera="1">/); assert.equal((await sayfa(acik)).replace(' data-kamera="1"', ''), await sayfa(kapali));
  assert.equal((await kapali(istek('/izle/kamera/izle', '{}'), '1.1.1.1'))!.status, 404); assert.equal((await acik(istek('/izle/kamera/izle', '{}'), '1.1.1.1'))!.status, 200); assert.equal((await acik(istek('/izle/kamera/izle', null, {}, 'GET'), '1.1.1.1'))!.status, 405); assert.equal((await acik(istek('/izle/kamera/cihaz', '{}'), '1.1.1.1'))!.status, 404); assert.equal(s.l.length, 1);
});
