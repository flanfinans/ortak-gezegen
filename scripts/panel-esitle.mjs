/**
 * Bir panel deposundaki kopyaları bu depodan yeniler (panelde TypeScript derleyicisi yok):
 *   node scripts/panel-esitle.mjs <panel klasörü>            → yazar
 *   node scripts/panel-esitle.mjs <panel klasörü> --denetle  → yalnız karşılaştırır (farklıysa hata)
 * Yazılanlar: ek/ortak-gezegen/{kopru-ev.js, ekran-oku.js, tahta.js, tahta-yayin.js, kamera-aday.js, kopruTipleri.js} (ve static/ eşleri),
 * istanbul_kurallar.py, anlik.py (anlık kanal), istanbul_veri/{oranlar.json, semtler.json, komsular.json}, izle/{izle.js, izle.css}, kamera/{kamera.js, kamera.css, saat.js, algi.js, kişi algılama} (dist/ klasöründen: önce npm run derle).
 * İzleyici sayfası panelin adresinde çalıştığı için kodu dışarıdan indirilmez, panele bu kopyayla girer. Başka hiçbir dosyaya dokunmaz.
 */
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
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
  .replace(/from '\.\/(kopruTipleri|cerceve|ekran-oku|tahta|tahta-yayin|kamera-aday)'/g, "from './$1.js'");

const kopyalar = [
  ['kopru-ev.js', `// ortak-gezegen deposundan (ev-sahibi/kopru-ev.ts, ${ozet}) düz JS kopyası: node stripTypeScriptTypes ile yalnızca tipler çıkarıldı.\n${await js('ev-sahibi/kopru-ev.ts')}`],
  ['ekran-oku.js', `// ortak-gezegen deposundan (ev-sahibi/ekran-oku.ts, ${ozet}) düz JS kopyası: node stripTypeScriptTypes ile yalnızca tipler çıkarıldı.\n${await js('ev-sahibi/ekran-oku.ts')}`],
  ...(await Promise.all(['tahta', 'tahta-yayin', 'kamera-aday'].map(async (ad) => [`${ad}.js`, `// ortak-gezegen deposundan (ev-sahibi/${ad}.ts, ${ozet}) düz JS kopyası: node stripTypeScriptTypes ile yalnızca tipler çıkarıldı.\n${await js(`ev-sahibi/${ad}.ts`)}`]))),
  ['kopruTipleri.js', `// ortak-gezegen deposundan (src/ortak/kopruTipleri.ts, ${ozet}) düz JS kopyası: node stripTypeScriptTypes ile yalnızca tipler çıkarıldı.\n${await js('src/ortak/kopruTipleri.ts')}`],
];
for (const [ad, icerik] of kopyalar) for (const kok of ['ek', 'static']) await yaz(`${panel}/${kok}/ortak-gezegen/${ad}`, icerik);
if (!existsSync('dist/izle.js') || !existsSync('dist/izle.css')) { console.error('dist/izle.js yok: önce npm run derle'); process.exit(2); }
if (!denetle) for (const k of ['istanbul_veri', 'ek/izle', 'static/izle']) await mkdir(`${panel}/${k}`, { recursive: true });
for (const ad of ['izle.js', 'izle.css']) for (const kok of ['ek', 'static']) await yaz(`${panel}/${kok}/izle/${ad}`, await readFile(`dist/${ad}`, 'utf8'));
// Kamera cihazının sayfası. Büyük dosyalar sıkıştırılmış durur; sunucu olduğu gibi yollar (kamera.py)
if (!denetle) for (const k of ['ek/kamera', 'static/kamera']) await mkdir(`${panel}/${k}`, { recursive: true });
for (const ad of ['kamera.js', 'kamera.css', 'saat.js', 'algi.js']) for (const kok of ['ek', 'static']) await yaz(`${panel}/${kok}/kamera/${ad}`, await readFile(`dist/${ad}`, 'utf8'));
const MODEL = '.yerel-arac/kisi/pose_landmarker_lite.task', WASM = 'node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal';
if (existsSync(MODEL)) for (const [ad, yol] of [['kisi.task', MODEL], ['vision_wasm_internal.js', `${WASM}.js`], ['vision_wasm_internal.wasm', `${WASM}.wasm`]]) {
  const veri = gzipSync(await readFile(yol), { level: 9 }); for (const kok of ['ek', 'static']) { const y = `${panel}/${kok}/kamera/${ad}.gz`; if (existsSync(y) && (await readFile(y)).equals(veri)) continue; farkli++; console.log(`${denetle ? 'FARKLI' : 'yazıldı'}: ${y}`); if (!denetle) await writeFile(y, veri); }
} else console.log('Kişi algılama modeli yok (.yerel-arac/kisi/): kamera takipsiz, geniş görüntüyle çalışır.');
await yaz(`${panel}/istanbul_kurallar.py`, await readFile('ev-sahibi/istanbul_kurallar.py', 'utf8'));
await yaz(`${panel}/anlik.py`, await readFile('ev-sahibi/anlik.py', 'utf8'));
for (const ad of ['oranlar.json', 'semtler.json', 'komsular.json']) await yaz(`${panel}/istanbul_veri/${ad}`, await readFile(`src/ortak/istanbul/${ad}`, 'utf8'));
if (denetle && farkli) process.exit(1);
console.log(farkli ? `${farkli} dosya ${denetle ? 'farklı' : 'yenilendi'}.` : 'Panel kopyaları güncel.');
