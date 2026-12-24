/** Ölçüm betiklerini derleyip çalıştırır: node inceleme/olcum.mjs <ad> [değişkenler] → inceleme/olcum-<ad>.ts */
import * as esbuild from 'esbuild';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const [ad, ...ek] = process.argv.slice(2), cikis = `.yerel-arac/test/olcum-${ad}.mjs`;
await esbuild.build({ entryPoints: [`inceleme/olcum-${ad}.ts`], bundle: true, platform: 'node', format: 'esm', target: 'node20', outfile: cikis, logLevel: 'warning' });
await (await import(pathToFileURL(resolve(cikis)).href)).default(ek);
