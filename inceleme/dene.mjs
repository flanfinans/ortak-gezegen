/** node inceleme/dene.mjs '<js ifade>' → sehir.ts sayfasında çalıştırır (hata ayıklama) */
import { createRequire } from 'node:module'; import * as esbuild from 'esbuild'; import { readFileSync, existsSync } from 'node:fs';
const { chromium } = createRequire(new URL('../.yerel-arac/package.json', import.meta.url))('playwright');
const js = (await esbuild.build({ entryPoints: ['inceleme/sehir.ts'], bundle: true, format: 'iife', write: false, target: 'es2022', logLevel: 'error' })).outputFiles[0].text;
const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
try { const p = await b.newPage({ viewport: { width: 1200, height: 700 } }); p.on('pageerror', (e) => console.log('HATA', e.message)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.text().slice(0, 1500)));
  await p.route('http://inceleme.test/**', (r) => { const y = new URL(r.request().url()).pathname; if (y.startsWith('/varlik/')) { const d = 'varliklar/' + y.slice(8); return existsSync(d) ? r.fulfill({ body: readFileSync(d) }) : r.fulfill({ status: 404, body: '' }); } return r.fulfill({ contentType: 'text/html', body: `<!doctype html><meta charset=utf-8><style>body{margin:0}</style><body><script>${js.replace(/<\/script/g, '<\\/script')}</script>` }); });
  await p.goto('http://inceleme.test/?k=yuksek&ornek=1'); await p.waitForFunction(() => window.hazir, null, { timeout: 60000 }); console.log(JSON.stringify(await p.evaluate(process.argv[2])));
  if (process.argv[3]) await p.screenshot({ path: process.argv[3] });
} finally { await b.close(); }
