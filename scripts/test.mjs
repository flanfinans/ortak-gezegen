/**
 * testler/*.test.ts → esbuild ile .yerel-arac/test/ altına derlenir, `node --test` çalıştırılır (ek paket yok).
 *   npm test -- autodarts     yalnız adında bu geçen dosyalar
 */
import * as esbuild from 'esbuild';
import { spawnSync } from 'node:child_process';
import { mkdir, readdir } from 'node:fs/promises';

const CIKIS = '.yerel-arac/test';
const dosyalar = (await readdir('testler')).filter((d) => d.endsWith('.test.ts') && (!process.argv[2] || d.includes(process.argv[2]))).sort();
await mkdir(CIKIS, { recursive: true });
await esbuild.build({
  entryPoints: dosyalar.map((d) => `testler/${d}`), bundle: true, platform: 'node', format: 'esm', target: 'node20', outdir: CIKIS,
  outExtension: { '.js': '.mjs' }, logLevel: 'warning', sourcemap: 'inline',
});
/** Sınamalar dışarı çıkamaz: fetch çağıran sınama hata verir */
const AGSIZ = `data:text/javascript,${encodeURIComponent("globalThis.fetch = async (a) => { throw new Error('Sınamada ağ kapalı: ' + a); };")}`;
const s = spawnSync(process.execPath, ['--test', '--import', AGSIZ, '--enable-source-maps', ...dosyalar.map((d) => `${CIKIS}/${d.replace(/\.ts$/, '.mjs')}`)], { stdio: 'inherit' });
process.exit(s.status ?? 1);
