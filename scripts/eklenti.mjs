/**
 * Tarayıcı eklentisini derler: eklenti/ → <cikis>/ (Chrome'da "Paketlenmemiş öğe yükle" ile açılan klasör) ve istenirse zip.
 *   node scripts/eklenti.mjs <klasör> [zip]
 * Ek paket yok: simge (PNG) ve zip burada yazılır. Sunucu ve sayfa adresi yalnız deneme için değişir.
 */
import * as esbuild from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { deflateRawSync, deflateSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';

/** Oyunun panelinin adresi bu herkese açık depoda durmaz: yalnız bu bilgisayardaki dosyadan okunur (her satıra bir adres). Yoksa eklenti yine çalışır, "Autodarts'ı aç" bağlantıyla açılır */
const PANEL_DOSYASI = '.yerel-arac/panel-adresi.txt', AUTODARTS = 'https://play.autodarts.com/';
const panelOku = async () => (await readFile(PANEL_DOSYASI, 'utf8').catch(() => '')).split('\n').map((x) => x.trim()).filter((x) => /^https:\/\/[a-z0-9.-]+$/.test(x));
const SAYFALAR = ['https://play.autodarts.com/*', 'https://play.autodarts.io/*'], SUNUCU = 'https://istanbuldarts.com/izle/skor';
const TABLO = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = TABLO[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const u32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b; };
/** Dart tahtası simgesi */
function simge(n) {
  const s = Buffer.alloc((n * 4 + 1) * n), R = [[0.49, '15242f'], [0.40, 'e0a11b'], [0.33, 'fbf7ec'], [0.24, 'b3202a'], [0.17, 'fbf7ec'], [0.085, '15242f']], K = 4;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let t = [0, 0, 0, 0]; for (let i = 0; i < K; i++) for (let j = 0; j < K; j++) { const d = Math.hypot((x + (i + 0.5) / K) / n - 0.5, (y + (j + 0.5) / K) / n - 0.5), r = R.filter((q) => d <= q[0]).at(-1); if (r) { const c = parseInt(r[1], 16); t[0] += c >> 16; t[1] += (c >> 8) & 255; t[2] += c & 255; t[3]++; } } const o = y * (n * 4 + 1) + 1 + x * 4; if (t[3]) { for (let k = 0; k < 3; k++) s[o + k] = Math.round(t[k] / t[3]); s[o + 3] = Math.round((t[3] / (K * K)) * 255); } }
  const parca = (ad, v) => { const g = Buffer.concat([Buffer.from(ad), v]); return Buffer.concat([u32(v.length), g, u32(crc(g))]); };
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), parca('IHDR', Buffer.concat([u32(n), u32(n), Buffer.from([8, 6, 0, 0, 0])])), parca('IDAT', deflateSync(s, { level: 9 })), parca('IEND', Buffer.alloc(0))]);
}
/** dosyalar: [ad, içerik]; tarih sabit, aynı içerik aynı zip'i verir */
export function zip(dosyalar) {
  const g = [], m = []; let yer = 0;
  for (const [ad, v] of dosyalar) {
    const a = Buffer.from(ad, 'utf8'), z = deflateRawSync(v, { level: 9 }), b = Buffer.alloc(26); b.writeUInt16LE(20, 0); b.writeUInt16LE(0x0800, 2); b.writeUInt16LE(8, 4); b.writeUInt16LE(0, 6); b.writeUInt16LE(0x5c21, 8); b.writeUInt32LE(crc(v), 10); b.writeUInt32LE(z.length, 14); b.writeUInt32LE(v.length, 18); b.writeUInt16LE(a.length, 22);
    const yerel = Buffer.concat([Buffer.from('504b0304', 'hex'), b, a, z]), son = Buffer.alloc(14); son.writeUInt32LE((0o100644 << 16) >>> 0, 6); son.writeUInt32LE(yer, 10); m.push(Buffer.concat([Buffer.from('504b0102', 'hex'), Buffer.from([20, 3]), b, son, a])); g.push(yerel); yer += yerel.length;
  }
  const o = Buffer.concat(m), e = Buffer.alloc(22); e.write('PK\x05\x06', 0, 'latin1'); e.writeUInt16LE(m.length, 8); e.writeUInt16LE(m.length, 10); e.writeUInt32LE(o.length, 12); e.writeUInt32LE(yer, 16); return Buffer.concat([...g, o, e]);
}
/** @param {{ cikis: string, zipYolu?: string, sunucu?: string, sayfalar?: string[], paneller?: string[], autodarts?: string }} a */
export async function eklentiDerle({ cikis, zipYolu, sunucu = SUNUCU, sayfalar = SAYFALAR, paneller, autodarts = AUTODARTS }) {
  const p = paneller ?? (await panelOku());
  const koken = new URL(sunucu).origin, { anahtar } = JSON.parse(await readFile('eklenti/kimlik.json', 'utf8')), surum = /EKLENTI_SURUMU = (\d+)/.exec(await readFile('src/ortak/istanbul/autodarts.ts', 'utf8'))[1];
  const manifest = {
    manifest_version: 3, name: 'İstanbul Dart Skoru', version: `1.${surum}.0`, description: 'Autodarts sayfasına gelen skoru yalnız okur, İstanbul oyununa yazar.', key: anahtar, minimum_chrome_version: '111',
    icons: { 16: 'simge-16.png', 48: 'simge-48.png', 128: 'simge-128.png' }, action: { default_popup: 'pencere.html', default_title: 'İstanbul Dart Skoru' },
    permissions: ['storage', 'alarms'], host_permissions: [`${koken}/*`], background: { service_worker: 'arka.js' }, ...(p.length ? { externally_connectable: { matches: p.map((x) => `${x}/*`) } } : {}),
    content_scripts: [{ matches: sayfalar, js: ['sayfa.js'], run_at: 'document_start', world: 'MAIN' }, { matches: sayfalar, js: ['kopru.js'], run_at: 'document_start' }],
    content_security_policy: { extension_pages: `default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src ${koken}` },
  };
  const r = await esbuild.build({ entryPoints: ['sayfa', 'kopru', 'arka', 'pencere'].map((x) => `eklenti/${x}.ts`), bundle: true, format: 'iife', target: 'chrome111', charset: 'utf8', legalComments: 'none', write: false, outdir: 'x', define: { __SUNUCU__: JSON.stringify(sunucu), __AUTODARTS__: JSON.stringify(autodarts) } });
  const l = [['manifest.json', Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`)], ...r.outputFiles.map((f) => [f.path.split(/[\\/]/).at(-1), Buffer.from(f.contents)]), ...(await Promise.all(['pencere.html', 'pencere.css'].map(async (x) => [x, await readFile(`eklenti/${x}`)]))), ...[16, 48, 128].map((n) => [`simge-${n}.png`, simge(n)])];
  await mkdir(cikis, { recursive: true }); for (const [ad, v] of l) await writeFile(join(cikis, ad), v);
  if (zipYolu) { await mkdir(dirname(zipYolu), { recursive: true }); await writeFile(zipYolu, zip(l.map(([ad, v]) => [`istanbul-dart-skoru/${ad}`, v]))); }
  return { surum: manifest.version, panel: p.length, dosya: l.length, bayt: l.reduce((a, x) => a + x[1].length, 0) };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) { const y = await eklentiDerle({ cikis: process.argv[2] ?? 'dist/eklenti', zipYolu: process.argv[3] }); console.log(`Eklenti ${y.surum}: ${y.dosya} dosya, ${(y.bayt / 1024).toFixed(1)} KB${y.panel ? '' : ' (panel adresi yok)'}`); }
