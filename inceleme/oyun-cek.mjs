/** node inceleme/oyun-cek.mjs <betik.mjs> [en=1440] [boy=900] [oran=1] [chrome|webkit] · Deneme sayfasını açar, betiğin adımlarını yürütür. Betik: export default async ({ p, f, cek, bekle, hazir }) => {} (f: oyunun çerçevesi) */
import { createRequire } from 'node:module'; import { spawn } from 'node:child_process'; import { mkdirSync } from 'node:fs'; import { pathToFileURL } from 'node:url';
const { chromium, webkit } = createRequire(new URL('../.yerel-arac/package.json', import.meta.url))('playwright');
const [betik, en = '1440', boy = '900', oran = '1', tur = 'chrome'] = process.argv.slice(2), K = '.yerel-arac/inceleme/oyun', PORT = 3300 + Math.floor(Math.random() * 500); mkdirSync(K, { recursive: true });
const sun = spawn(process.execPath, ['deneme/sunucu.mjs'], { env: { ...process.env, DENEME_PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'] }); await new Promise((c) => sun.stdout.once('data', c));
const b = tur === 'webkit' ? await webkit.launch() : await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', `--force-device-scale-factor=${oran}`] });
try {
  const ctx = await b.newContext({ viewport: { width: +en, height: +boy }, ...(tur === 'webkit' ? { deviceScaleFactor: +oran } : {}), hasTouch: +en < 760 }); ctx.setDefaultTimeout(5000); const p = await ctx.newPage(); let n = 0;
  p.on('pageerror', (e) => console.log('HATA', e.message.slice(0, 600))); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && n++ < 14 && console.log('konsol', m.text().slice(0, 900), JSON.stringify(m.location())));
  const t0 = Date.now(); await p.goto(`http://127.0.0.1:${PORT}/?denetim=1&istanbul=1${process.env.SORGU || ''}`); await p.waitForFunction(() => document.documentElement.dataset.durum === 'hazir', null, { timeout: 90000 });
  const f = await (await p.$('iframe')).contentFrame(), bekle = (ms) => p.waitForTimeout(ms), hazir = async () => { await f.waitForFunction(() => !!window.__ist, null, { timeout: 60000 }); console.log('şehir ms', Date.now() - t0); };
  await (await import(pathToFileURL(betik).href)).default({ p, f, bekle, hazir, cek: async (ad) => { await p.screenshot({ path: `${K}/${ad}.png` }); console.log('görüntü', `${K}/${ad}.png`); } });
} finally { await b.close(); sun.kill(); }
