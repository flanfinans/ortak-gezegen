/**
 * Yaşayan şehri dener: hava, haber bandı, örnek olaylar, kar, çift tıklayınca sokak kartı ve bağlantısı (Google'a gidilmez, istek burada karşılanır), telefonda çift dokunma.
 *   node inceleme/yasayan-cek.mjs   → .yerel-arac/inceleme/yasayan/*.png
 */
import { spawn } from 'node:child_process'; import { mkdirSync } from 'node:fs'; import { createRequire } from 'node:module';
const { chromium } = createRequire(new URL('../.yerel-arac/package.json', import.meta.url))('playwright');
const PORT = 3221, K = '.yerel-arac/inceleme/yasayan'; mkdirSync(K, { recursive: true });
const s = spawn('node', ['deneme/sunucu.mjs'], { env: { ...process.env, DENEME_PORT: PORT }, stdio: ['ignore', 'pipe', 'inherit'] }); await new Promise((r) => s.stdout.on('data', (d) => String(d).includes('Deneme:') && r()));
const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const hata = [], bekle = (ms) => new Promise((r) => setTimeout(r, ms)), olc = (ad, v, h) => console.log((h instanceof RegExp ? h.test(String(v)) : JSON.stringify(v) === JSON.stringify(h)) ? 'TAMAM' : 'YANLIŞ', ad, JSON.stringify(v));
async function ac(ayar, ad) {
  const c = await b.newContext(ayar), acilan = []; await c.route(/google\./, (r) => { acilan.push(r.request().url()); return r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>sahte</title>' }); });
  const p = await c.newPage(); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|404/.test(m.text()) && hata.push(`${ad}: ${m.text()}`)); p.on('pageerror', (e) => hata.push(`${ad}: ${e.message}`));
  await p.goto(`http://127.0.0.1:${PORT}/?denetim=1&istanbul=1`); await p.waitForFunction(() => document.documentElement.dataset.durum === 'hazir', null, { timeout: 60000 }); await p.evaluate(() => document.getElementById('gizle').click()); await bekle(6500);
  const f = p.frames().find((x) => x !== p.mainFrame()), tikla = (m) => f.evaluate((x) => { const d = [...document.querySelectorAll('button')].find((q) => q.textContent.trim().startsWith(x)); d?.click(); return !!d; }, m), yazi = (q) => f.evaluate((x) => document.querySelector(x)?.innerText.replace(/\n+/g, ' / ') ?? '', q), dugme = (id) => p.evaluate((x) => document.getElementById(x).click(), id);
  if (await f.evaluate(() => { const d = [...document.querySelectorAll('button')].find((q) => q.textContent.trim() === 'Geç'); d?.click(); return !!d; })) await bekle(500); const bos = async () => { for (let i = 0; i < 80; i++) { await bekle(300); if (!(await f.$('.ist-perde, .ist-haber'))) { await bekle(900); if (!(await f.$('.ist-perde, .ist-haber'))) return; } } };
  return { c, p, f, tikla, yazi, dugme, acilan, bos, cek: (a) => p.screenshot({ path: `${K}/${a}.png` }), git: (v) => f.evaluate((x) => window.__ist.S.kamera.koy(x), v) };
}
try {
  const o = await ac({ viewport: { width: 1512, height: 982 }, deviceScaleFactor: 1 }, 'oyun'); olc('hava bandı', await o.yazi('.ist-hava'), /° .*Hava: /s);
  // çift tıklama
  await o.git({ x: -3300, z: 1700, uz: 700, az: 0, eg: 0.6 }); await bekle(1800); await o.p.mouse.dblclick(760, 520); await bekle(2600); olc('sokak kartı', await o.yazi('.ist-sokak'), /Sokağa in/); olc('tapu açılmadı', await o.yazi('.ist-tapu'), ''); await o.cek('1-sokak');
  const [w] = await Promise.all([o.c.waitForEvent('page', { timeout: 5000 }).catch(() => null), o.f.click('.ist-sokak .ist-dugme')]); await bekle(900);
  olc('Google bağlantısı', o.acilan[0] ?? w?.url(), /^https:\/\/www\.google\.com\/maps\/@\?api=1&map_action=pano&viewpoint=41\.\d{6},28\.\d{6}$/); if (w) { olc('açılan pencere oyuna dokunamaz', await w.evaluate(() => window.opener === null), true); await w.close(); }
  await o.p.keyboard.press('Escape'); await bekle(300); olc('Escape kartı kapattı', await o.yazi('.ist-sokak'), ''); await o.p.mouse.click(760, 520); await bekle(1500); olc('tek tıklama tapuyu açar', await o.yazi('.ist-tapu h2'), /.+/); await o.p.keyboard.press('Escape');
  // olaylar
  for (let i = 0; i < 6; i++) { await o.dugme('olay'); await bekle(i % 2 ? 1500 : 5200); if (i < 4) await o.cek(`2-olay-${i + 1}-sahne`); await o.bos(); const h = await o.yazi('.ist-son-haber'); olc(`olay ${i + 1}`, h, /Örnek: .*kira .*Kaynak: örnek veri/s); await o.f.click('.ist-son-haber'); await bekle(3600); if ([1, 3].includes(i)) { await o.f.evaluate(() => window.__ist.S.zamanSec('gece')); await bekle(2600); } await o.cek(`3-olay-${i + 1}-yer`); if ([1, 3].includes(i)) await o.f.evaluate(() => window.__ist.S.zamanSec('gunduz')); }
  await o.dugme('kar'); await o.git({ x: -3431, z: 2152, uz: 900, az: -0.3, eg: 0.34 }); await bekle(7000); await o.cek('4-kar'); await o.dugme('kar'); await bekle(500);
  await o.f.click('.ist-hava'); await bekle(400); olc('açık hava', await o.yazi('.ist-hava'), /Açık hava .*Gerçekte/); await o.c.close();
  // telefon
  const t = await ac({ viewport: { width: 390, height: 844 }, hasTouch: true }, 'telefon'); await t.dugme('olay'); await bekle(3000); await t.bos(); await t.cek('5-telefon'); await t.git({ x: -3300, z: 1700, uz: 700, az: 0, eg: 0.6 }); await bekle(1800);
  await t.p.touchscreen.tap(190, 420); await bekle(90); await t.p.touchscreen.tap(192, 423); await bekle(2800); olc('telefonda çift dokunma', await t.yazi('.ist-sokak'), /Sokağa in/); await t.cek('6-telefon-sokak');
} catch (e) { console.log('HATA', e.message); } finally { console.log(hata.length ? [...new Set(hata)].slice(0, 12).join('\n') : 'konsol temiz'); await b.close(); s.kill(); }
