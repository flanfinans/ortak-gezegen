/**
 * Derleme: src/ana.tsx → dist/ana.js + dist/ana.css (tek dosya, IIFE), dist/index.html.
 *   node scripts/derle.mjs                 → dist/ (sürüm: ORTAK_SURUM ortam değişkeni ya da package.json)
 *   node scripts/derle.mjs --izle [port]   → geliştirme: http://localhost:3200/ (kanal.json + s/gelistirme/)
 */
import * as esbuild from 'esbuild';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';

const izle = process.argv.includes('--izle');
const paket = JSON.parse(await readFile('package.json', 'utf8'));
const surum = izle ? 'gelistirme' : process.env.ORTAK_SURUM || paket.version;
const cikis = izle ? 'dist/s/gelistirme' : 'dist';
await mkdir(cikis, { recursive: true });
await copyFile('index.html', `${cikis}/index.html`);

const ayar = {
  entryPoints: { ana: 'src/ana.tsx' }, bundle: true, format: 'iife', target: 'es2020', outdir: cikis,
  minify: !izle, sourcemap: izle ? 'inline' : false, jsx: 'automatic', legalComments: 'none',
  define: { __SURUM__: JSON.stringify(surum), 'process.env.NODE_ENV': JSON.stringify(izle ? 'development' : 'production') },
  logLevel: 'info',
};

if (izle) {
  const port = Number(process.argv[process.argv.indexOf('--izle') + 1]) || 3200;
  await writeFile('dist/kanal.json', JSON.stringify({ guncel: 'gelistirme', gecmis: [], zaman: new Date().toISOString() }));
  const ctx = await esbuild.context(ayar);
  await ctx.watch();
  await ctx.serve({ servedir: 'dist', port, host: '127.0.0.1', cors: { origin: '*' } }).catch(async () => ctx.serve({ servedir: 'dist', port, host: '127.0.0.1' }));
  console.log(`Geliştirme: http://127.0.0.1:${port}/  (panelde ORTAK_GEZEGEN_ADRES=http://127.0.0.1:${port}/)`);
} else {
  await esbuild.build(ayar);
  console.log(`Derlendi: ${cikis}/ · sürüm ${surum}`);
}
