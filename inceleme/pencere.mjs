/** Görüntü ve deneme betiklerinin ortak açılışı: deneme sunucusu + gerçek Chrome. ileri: sayfanın saatini gün olarak ileri alır (kira geçmişi görünsün) */
import { spawn } from 'node:child_process'; import { createRequire } from 'node:module'; import { mkdirSync } from 'node:fs';
export const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
export async function pencereKur({ klasor, port, ileri = 0 }) {
  const { chromium } = createRequire(new URL('../.yerel-arac/package.json', import.meta.url))('playwright'); mkdirSync(klasor, { recursive: true }); const say = { yanlis: 0 };
  const s = spawn(process.execPath, ['deneme/sunucu.mjs'], { env: { ...process.env, DENEME_PORT: String(port) }, stdio: 'ignore' }); process.on('exit', () => s.kill()); await bekle(2500);
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'] });
  const olc = (ad, v, h) => { const t = h instanceof RegExp ? h.test(String(v)) : typeof h === 'function' ? h(v) : JSON.stringify(v) === JSON.stringify(h); if (!t) say.yanlis++; console.log(t ? 'TAMAM ' : 'YANLIŞ', ad, t && typeof v !== 'number' ? '' : `→ ${JSON.stringify(v)}`); };
  const bekleKi = async (ad, f, ms = 8000) => { const t = Date.now(); for (;;) { const v = await f(); if (v) return Date.now() - t; if (Date.now() - t > ms) { olc(ad, 'gelmedi', 'geldi'); return -1; } await bekle(50); } };
  /** ek.sayfa: hazır açılmış sayfa (eklentili tarayıcı, yüklü uygulama penceresi) */
  const cihaz = async (ad, sorgu = '', w = 1280, h = 720, { sayfa, ...ek } = {}) => {
    const c0 = sayfa ? sayfa.context() : await b.newContext({ viewport: { width: w, height: h }, ...ek }); if (ileri) await c0.addInitScript((g) => { const D = Date, k = g * 86400000; class S extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + k); } static now() { return D.now() + k; } } globalThis.Date = S; }, ileri);
    const p = sayfa ?? await c0.newPage(); if (sayfa && w) await p.setViewportSize({ width: w, height: h }); p.on('pageerror', (e) => { say.yanlis++; console.log('HATA', ad, e.message); }); p.on('console', (m) => m.type() === 'error' && !/404/.test(m.text()) && console.log('konsol', ad, m.text().slice(0, 300)));
    const c = { p, f: null, async ac(ms = 6500) { await p.goto(`http://127.0.0.1:${port}/?denetim=1&istanbul=1${sorgu}`); await c.hazir(ms); },
      async hazir(ms = 6500) { await p.waitForFunction(() => document.documentElement.dataset.durum === 'hazir', null, { timeout: 60000 }); await p.evaluate(() => { const g = document.getElementById('gizle'); if (g.offsetParent) g.click(); }); c.f = p.frames().find((x) => x !== p.mainFrame()); await c.f.waitForFunction(() => !!window.__ist, null, { timeout: 60000 }); await bekle(ms); await p.focus('iframe'); },
      /** gerçek fare tıklaması: tarayıcı dokunuş iznini verir */ tikla: (x) => c.f.locator('button:not(:disabled)', { hasText: x }).first().click({ timeout: 15000 }),
      dugme: (x) => c.f.evaluate((q) => { const d = [...document.querySelectorAll('button')].find((z) => (z.textContent.trim().startsWith(q) || z.getAttribute('aria-label') === q) && !z.disabled); d?.click(); return !!d; }, x), yazi: (q) => c.f.evaluate((x) => document.querySelector(x)?.innerText.replace(/\s+/g, ' ').trim() ?? '', q), var: (q) => c.f.evaluate((x) => !!document.querySelector(x), q), dene: (id) => p.evaluate((x) => document.getElementById(x).click(), id),
      kalan: () => c.f.evaluate(() => [...document.querySelectorAll('.mc-kalan')].map((e) => +e.textContent)), skor: () => c.f.evaluate(() => [...document.querySelectorAll('.mc-orta strong span')].map((e) => +e.textContent)), cek: (a, ek2 = {}) => p.screenshot({ path: `${klasor}/${a}.png`, ...ek2 }),
      async at(n) { for (const x of String(n)) await p.keyboard.press(x); if (String(n).length < 3 && n < 19 && n !== 0) await p.keyboard.press('Enter'); } }; return c;
  };
  return { b, cihaz, olc, bekleKi, say, async kapat() { await b.close(); s.kill(); console.log(say.yanlis ? `${say.yanlis} YANLIŞ` : 'hepsi tamam'); process.exit(say.yanlis ? 1 : 0); } };
}
