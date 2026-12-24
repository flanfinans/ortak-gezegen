/** node scripts/rakam-yerlestir.mjs <ag.json> : eğitilen ağı ev-sahibi/ekran-oku.ts içine koyar */
import { readFileSync, writeFileSync } from 'node:fs';
const y = 'ev-sahibi/ekran-oku.ts', a = JSON.parse(readFileSync(process.argv[2], 'utf8')), t = readFileSync(y, 'utf8'), b = '// AĞ BAŞI (üretilir: scripts/rakam-yerlestir.mjs)\n', s = '// AĞ SONU', i = t.indexOf(b), j = t.indexOf(s); if (i < 0 || j < 0) throw new Error('yer bulunamadı');
const k = (v) => `[${v[0].toPrecision(8)}, '${v[1]}']`; writeFileSync(y, `${t.slice(0, i + b.length)}const AG = { s: '${a.s}', g: ${a.g}, h: ${a.h},\n  w1: ${k(a.w1)},\n  b1: ${k(a.b1)},\n  w2: ${k(a.w2)},\n  b2: ${k(a.b2)} } as const;\n${t.slice(j)}`); console.log('yerleşti');
