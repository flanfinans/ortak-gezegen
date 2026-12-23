/** node inceleme/cek.mjs <kimlik> [lod=0] [açı=35] [yükselti=14] [uzaklık=1] [hedef=0.42] [çıktı.png] · Chrome (Metal) ile bir kare çeker ve üçgen sayısını yazar. */
import { createRequire } from 'node:module'; import * as esbuild from 'esbuild'; import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(new URL('../.yerel-arac/package.json', import.meta.url))('playwright');
const [id, lod = '0', aci = '35', yuk = '14', uz = '1', hedef = '0.42', cikti] = process.argv.slice(2);
mkdirSync('.yerel-arac/inceleme', { recursive: true });
const js = (await esbuild.build({ entryPoints: ['inceleme/inceleme.ts'], bundle: true, format: 'iife', write: false, target: 'es2022', logLevel: 'error' })).outputFiles[0].text;
const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); p.on('pageerror', (e) => console.log('HATA', e.message)); p.on('console', (m) => m.type() === 'error' && console.log('konsol', m.text()));
await p.route('http://inceleme.test/**', (r) => r.fulfill({ contentType: 'text/html', body: `<!doctype html><meta charset=utf-8><style>body{margin:0}</style><body><script>${js.replace(/<\/script/g, '<\\/script')}</script>` }));
await p.goto(`http://inceleme.test/?id=${id}&lod=${lod}&aci=${aci}&yuk=${yuk}&uz=${uz}&hedef=${hedef}`); await p.waitForFunction(() => window.hazir, null, { timeout: 60000 });
const yol = cikti ?? `.yerel-arac/inceleme/${id}-${lod}-${aci}.png`; await p.screenshot({ path: yol }); console.log(await p.title(), yol); await b.close();
