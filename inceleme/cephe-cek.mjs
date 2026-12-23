/**
 * node inceleme/cephe-cek.mjs olc                      → TS/GLSL eşitlik sınaması, süre ve üçgen sayıları
 * node inceleme/cephe-cek.mjs <ad> '<Cekim[] json>' [en=1280] [boy=800] [doku=256] → .yerel-arac/inceleme/cephe/<ad>-<sıra>.png
 *   Cekim: {sahne: konut|eski|beyoglu|yali|site|is|sanayi|gecekondu|hepsi, zaman, uz, aci?, yuk?, hx?, hy?, hz?, ayrinti?}
 * node inceleme/cephe-cek.mjs karsi [zaman]          → her tarz karşıdan (h-0..11.png)
 * node inceleme/cephe-cek.mjs tur                      → bütün tarzlar × gündüz/günbatımı/gece × 60/150/400 m
 */
import { createRequire } from 'node:module'; import * as esbuild from 'esbuild'; import { mkdirSync, readFileSync } from 'node:fs';
const { chromium } = createRequire(new URL('../.yerel-arac/package.json', import.meta.url))('playwright');
const [ad = 'olc', js0, en = '1280', boy = '800', doku = '256'] = process.argv.slice(2), K = '.yerel-arac/inceleme/cephe'; mkdirSync(K, { recursive: true });
const js = (await esbuild.build({ entryPoints: ['inceleme/cephe.ts'], bundle: true, format: 'iife', write: false, target: 'es2022', logLevel: 'error' })).outputFiles[0].text;
const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const p = await b.newPage({ viewport: { width: +en, height: +boy } }); p.on('pageerror', (e) => console.log('HATA', e.message)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log('konsol', m.text().slice(0, 1500)));
  await p.route('http://inceleme.test/**', (r) => { const y = new URL(r.request().url()).pathname; return y.startsWith('/varlik/') ? r.fulfill({ body: readFileSync('varliklar/' + y.slice(8)) }) : r.fulfill({ contentType: 'text/html', body: `<!doctype html><meta charset=utf-8><style>body{margin:0}canvas{display:block}</style><body><script>${js.replace(/<\/script/g, '<\\/script')}</script>` }); });
  await p.goto('http://inceleme.test/'); await p.waitForFunction(() => window.hazir, null, { timeout: 60000 }); console.log('doku ms', Math.round(await p.evaluate((d) => window.baslat(d), +doku)));
  if (ad === 'olc') console.log(await p.evaluate(() => window.olc()));
  else {
    const S = ['konut', 'eski', 'beyoglu', 'yali', 'site', 'is', 'sanayi', 'gecekondu'], L = ad === 'tur' ? S.flatMap((sahne) => [['gunduz', 60], ['gunduz', 150], ['gunduz', 400], ['gunbatimi', 150], ['gece', 150], ['gece', 60]].map(([zaman, uz]) => ({ sahne, zaman, uz, ad: `${sahne}-${zaman}-${uz}`, ...(uz === 60 ? { aci: 28, yuk: 24, hy: 5, hz: -8 } : uz === 400 ? { fov: 20, yuk: 32, aci: 205 } : { aci: 205, yuk: 27 }) }))) : ad === 'karsi' ? Array.from({ length: 12 }, (_, i) => ({ sahne: 'hepsi', zaman: js0 ?? 'gunduz', uz: [58, 58, 58, 46, 46, 85, 85, 170, 58, 58, 70, 46][i], aci: i % 2 ? -24 : 24, yuk: i === 7 ? 12 : 16, hx: ((i % 6) - 2.5) * 78, hz: (i < 6 ? 0 : 110) - 6, hy: [6, 6, 9, 6, 6, 20, 14, 55, 6, 6, 14, 6][i], ad: 'h-' + i })) : JSON.parse(js0);
    for (const [i, c] of L.entries()) { const bilgi = await p.evaluate((c) => window.cek(c), c), y = `${K}/${c.ad ?? `${ad}-${i}`}.png`; await p.screenshot({ path: y }); console.log(y, bilgi); }
  }
} finally { await b.close(); }
