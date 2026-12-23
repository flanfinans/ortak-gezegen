/**
 * Bir panel deposundaki kopyaları bu depodan yeniler (panelde TypeScript derleyicisi yok):
 *   node scripts/panel-esitle.mjs <panel klasörü>            → yazar
 *   node scripts/panel-esitle.mjs <panel klasörü> --denetle  → yalnız karşılaştırır (farklıysa hata)
 * Yazılanlar: ek/ortak-gezegen/{kopru-ev.js, kopruTipleri.js} (ve static/ eşleri),
 * istanbul_kurallar.py, istanbul_veri/{oranlar.json, semtler.json}. Başka hiçbir dosyaya dokunmaz.
 */
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { stripTypeScriptTypes } from 'node:module';

const [panel, secenek] = process.argv.slice(2);
if (!panel || !existsSync(`${panel}/ortak_alan.py`)) { console.error('Kullanım: node scripts/panel-esitle.mjs <panel klasörü> [--denetle]'); process.exit(2); }
const denetle = secenek === '--denetle';
let ozet = 'yerel';
try { ozet = execFileSync('git', ['rev-parse', '--short', 'HEAD']).toString().trim(); } catch { /* depo değil */ }

/** Üst satırdaki sürüm notu dışında aynı mı */
const govde = (s) => s.replace(/^\/\/ ortak-gezegen deposundan[^\n]*\n/, '');
let farkli = 0;
async function yaz(yol, icerik) {
  const eski = existsSync(yol) ? await readFile(yol, 'utf8') : null;
  if (eski !== null && govde(eski) === govde(icerik)) return;
  farkli++;
  console.log(`${denetle ? 'FARKLI' : 'yazıldı'}: ${yol}`);
  if (!denetle) await writeFile(yol, icerik);
}
const js = async (kaynak) => stripTypeScriptTypes(await readFile(kaynak, 'utf8'), { mode: 'strip' })
  .replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n')
  .replace(/from '\.\/(kopruTipleri|cerceve)'/g, "from './$1.js'");

const kopyalar = [
  ['kopru-ev.js', `// ortak-gezegen deposundan (ev-sahibi/kopru-ev.ts, ${ozet}) düz JS kopyası: node stripTypeScriptTypes ile yalnızca tipler çıkarıldı.\n${await js('ev-sahibi/kopru-ev.ts')}`],
  ['kopruTipleri.js', `// ortak-gezegen deposundan (src/ortak/kopruTipleri.ts, ${ozet}) düz JS kopyası: node stripTypeScriptTypes ile yalnızca tipler çıkarıldı.\n${await js('src/ortak/kopruTipleri.ts')}`],
];
for (const [ad, icerik] of kopyalar) for (const kok of ['ek', 'static']) await yaz(`${panel}/${kok}/ortak-gezegen/${ad}`, icerik);
if (!denetle) await mkdir(`${panel}/istanbul_veri`, { recursive: true });
await yaz(`${panel}/istanbul_kurallar.py`, await readFile('ev-sahibi/istanbul_kurallar.py', 'utf8'));
for (const ad of ['oranlar.json', 'semtler.json']) await yaz(`${panel}/istanbul_veri/${ad}`, await readFile(`src/ortak/istanbul/${ad}`, 'utf8'));
if (denetle && farkli) process.exit(1);
console.log(farkli ? `${farkli} dosya ${denetle ? 'farklı' : 'yenilendi'}.` : 'Panel kopyaları güncel.');
