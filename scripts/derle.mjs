/**
 * Derleme: src/ana.tsx → dist/ana.js + dist/ana.css (tek dosya, IIFE), dist/index.html; src/izle/izle.tsx → izle.js + izle.css (izleyici sayfası);
 *   src/kamera-cihaz/ → kamera.js + kamera.css + saat.js + algi.js (kamera cihazının sayfası). Oyunun kendisi (ana.js) bunları içermez.
 *   node scripts/derle.mjs                 → dist/ (sürüm: ORTAK_SURUM ortam değişkeni ya da package.json)
 *   eklenti/ → dist/eklenti/istanbul-dart-skoru/ + .zip (Autodarts skorunu okuyan tarayıcı eklentisi)
 *   varliklar/ → dist/v/<sha256>.bin + varliklar.json (bkz. scripts/varlik.mjs)
 *   node scripts/derle.mjs --izle [port]   → geliştirme: http://localhost:3200/ (kanal.json + s/gelistirme/)
 */
import * as esbuild from 'esbuild';
import { existsSync, watch } from 'node:fs';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { eklentiDerle } from './eklenti.mjs';
import { varliklariUret } from './varlik.mjs';

const izle = process.argv.includes('--izle');
const paket = JSON.parse(await readFile('package.json', 'utf8'));
const surum = izle ? 'gelistirme' : process.env.ORTAK_SURUM || paket.version;
const cikis = izle ? 'dist/s/gelistirme' : 'dist';
await mkdir(cikis, { recursive: true });
await copyFile('index.html', `${cikis}/index.html`);

const ayar = {
  entryPoints: { ana: 'src/ana.tsx', izle: 'src/izle/izle.tsx', kamera: 'src/kamera-cihaz/kamera.tsx', saat: 'src/kamera-cihaz/saat.ts', algi: 'src/kamera-cihaz/algila.ts' }, bundle: true, format: 'iife', target: 'es2020', outdir: cikis,
  minify: !izle, sourcemap: izle ? 'inline' : false, jsx: 'automatic', legalComments: 'none',
  define: { __SURUM__: JSON.stringify(surum), 'process.env.NODE_ENV': JSON.stringify(izle ? 'development' : 'production') },
  logLevel: 'info',
};

if (izle) {
  const port = Number(process.argv[process.argv.indexOf('--izle') + 1]) || 3200;
  await writeFile('dist/kanal.json', JSON.stringify({ guncel: 'gelistirme', gecmis: [], zaman: new Date().toISOString() }));
  const ctx = await esbuild.context(ayar);
  await ctx.watch();
  const varlik = () => varliklariUret(`${cikis}/varliklar.json`).catch((e) => console.error(e.message));
  await varlik();
  let bekleyen = null;
  if (existsSync('varliklar')) watch('varliklar', () => { clearTimeout(bekleyen); bekleyen = setTimeout(varlik, 300); });
  await ctx.serve({ servedir: 'dist', port, host: '127.0.0.1', cors: { origin: '*' } }).catch(async () => ctx.serve({ servedir: 'dist', port, host: '127.0.0.1' }));
  console.log(`Geliştirme: http://127.0.0.1:${port}/  (panelde ORTAK_GEZEGEN_ADRES=http://127.0.0.1:${port}/)`);
} else {
  await esbuild.build(ayar);
  const v = await varliklariUret(`${cikis}/varliklar.json`);
  const e = await eklentiDerle({ cikis: `${cikis}/eklenti/istanbul-dart-skoru`, zipYolu: `${cikis}/eklenti/istanbul-dart-skoru.zip` }); console.log(`Eklenti ${e.surum}: ${(e.bayt / 1024).toFixed(0)} KB`);
  console.log(`Derlendi: ${cikis}/ · sürüm ${surum} · ${v.adet} varlık (${(v.bayt / 1048576).toFixed(1)} MB)`);
}
