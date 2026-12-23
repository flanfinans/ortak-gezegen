/**
 * İstanbul · ham veri indirme (yalnızca geliştirme sırasında, yerelde çalışır; çıktılar .yerel-veri/ altında kalır, depoya girmez).
 *   node scripts/istanbul/indir.mjs harita   → OpenStreetMap Türkiye özeti (Geofabrik, ODbL)
 *   node scripts/istanbul/indir.mjs yukseklik → AWS Terrain Tiles (terrarium, z12) İstanbul karoları
 * Kaynaklar ve lisanslar: VARLIKLAR.md
 */
import { createWriteStream, existsSync, mkdirSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const KOK = '.yerel-veri';
const BASLIK = { 'user-agent': 'istanbul-oyunu-derleme/1.0' };
export const SINIR = { bati: 27.93, dogu: 29.96, guney: 40.74, kuzey: 41.62 };

async function harita() {
  const hedef = `${KOK}/turkey.osm.pbf`;
  if (existsSync(hedef)) return console.log('harita zaten var', statSync(hedef).size);
  const r = await fetch('https://download.geofabrik.de/europe/turkey-latest.osm.pbf', { headers: BASLIK });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  console.log('boyut MB', Math.round(Number(r.headers.get('content-length')) / 1e6));
  await pipeline(Readable.fromWeb(r.body), createWriteStream(hedef + '.yarim'));
  renameSync(hedef + '.yarim', hedef);
  console.log('harita indi', statSync(hedef).size);
}
async function yukseklik() {
  const Z = 12, n = 2 ** Z, kx = (l) => Math.floor(((l + 180) / 360) * n);
  const ky = (b) => { const s = (b * Math.PI) / 180; return Math.floor(((1 - Math.log(Math.tan(s) + 1 / Math.cos(s)) / Math.PI) / 2) * n); };
  const is = []; mkdirSync(`${KOK}/dem`, { recursive: true });
  for (let x = kx(SINIR.bati); x <= kx(SINIR.dogu); x++) for (let y = ky(SINIR.kuzey); y <= ky(SINIR.guney); y++) is.push([x, y]);
  let i = 0, hata = 0;
  await Promise.all(Array.from({ length: 12 }, async () => {
    while (i < is.length) {
      const [x, y] = is[i++], yol = `${KOK}/dem/${Z}-${x}-${y}.png`;
      if (existsSync(yol)) continue;
      try {
        const r = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${x}/${y}.png`, { headers: BASLIK });
        if (!r.ok) throw new Error(r.status);
        writeFileSync(yol, Buffer.from(await r.arrayBuffer()));
      } catch (e) { hata++; console.log('karo', x, y, e.message); }
    }
  }));
  console.log('yükseklik karosu', is.length, 'hata', hata);
}
const is = { harita, yukseklik }[process.argv[2]];
if (is) await is();
