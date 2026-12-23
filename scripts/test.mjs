/**
 * testler/*.test.ts → esbuild ile .yerel-arac/test/ altına derlenir, `node --test` çalıştırılır (ek paket yok).
 */
import * as esbuild from 'esbuild';
import { spawnSync } from 'node:child_process';
import { mkdir, readdir } from 'node:fs/promises';

const CIKIS = '.yerel-arac/test';
const dosyalar = (await readdir('testler')).filter((d) => d.endsWith('.test.ts')).sort();
await mkdir(CIKIS, { recursive: true });
await esbuild.build({
  entryPoints: dosyalar.map((d) => `testler/${d}`), bundle: true, platform: 'node', format: 'esm', target: 'node20', outdir: CIKIS,
  outExtension: { '.js': '.mjs' }, logLevel: 'warning', sourcemap: 'inline',
});
const s = spawnSync(process.execPath, ['--test', '--enable-source-maps', ...dosyalar.map((d) => `${CIKIS}/${d.replace(/\.ts$/, '.mjs')}`)], { stdio: 'inherit' });
process.exit(s.status ?? 1);
