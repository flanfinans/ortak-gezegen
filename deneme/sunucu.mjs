/**
 * Yerel deneme sunucusu (yalnız bu bilgisayardan: 127.0.0.1:3210). Gerçek panele, ortak alana ya da internete bağlanmaz.
 *   node deneme/sunucu.mjs [--ac]      (--ac: tarayıcıda da açar)
 * dist/ klasörünü yayın adresi gibi sunar (kanal.json, s/yerel/..., v/...) ve deneme/ev.html ev sahibi sayfasını verir.
 */
import * as esbuild from 'esbuild';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.DENEME_PORT) || 3210;
const ADRES = `http://127.0.0.1:${PORT}/`;
const ac = () => { if (process.argv.includes('--ac')) spawn('open', [ADRES + (process.env.DENEME_SORGU || '')], { stdio: 'ignore', detached: true }).unref(); };

const paketle = async (giris, format) => (await esbuild.build({
  entryPoints: [join(KOK, giris)], bundle: true, write: false, format, target: 'es2020', logLevel: 'warning', charset: 'utf8',
})).outputFiles[0].text;
const evJs = await paketle('deneme/ev.ts', 'iife');
const C = await import(`data:text/javascript,${encodeURIComponent(await paketle('ev-sahibi/cerceve.ts', 'esm'))}`);

const EV_BASLIKLARI = {
  'Content-Type': 'text/html; charset=utf-8', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; frame-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'",
};
const TUR = { js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json; charset=utf-8', html: 'text/html; charset=utf-8', bin: 'application/octet-stream' };
/** İzinli yollar → dist/ içindeki dosya (yol birleştirme yok: yalnız bu kalıplar) */
function dosya(yol) {
  let m;
  if ((m = /^\/s\/yerel\/(ana\.js|ana\.css|index\.html|varliklar\.json)$/.exec(yol))) return join(KOK, 'dist', m[1]);
  if ((m = /^\/v\/([0-9a-f]{64}\.bin)$/.exec(yol))) return join(KOK, 'dist', 'v', m[1]);
  return null;
}

const sunucu = createServer(async (istek, cevap) => {
  const ver = (kod, baslik, govde) => { cevap.writeHead(kod, { 'Cache-Control': 'no-store', ...baslik }); cevap.end(istek.method === 'HEAD' ? undefined : govde); };
  // Yalnız kendi adımıza gelen okuma istekleri
  if (![`127.0.0.1:${PORT}`, `localhost:${PORT}`].includes(istek.headers.host) || !['GET', 'HEAD'].includes(istek.method)) return ver(403, {}, 'yasak');
  const yol = new URL(istek.url, ADRES).pathname;
  if (yol === '/') return ver(200, EV_BASLIKLARI, await readFile(join(KOK, 'deneme/ev.html')));
  if (yol === '/ev.js') return ver(200, { 'Content-Type': TUR.js }, evJs);
  if (yol === '/cerceve') return ver(200, C.CERCEVE_BASLIKLARI, C.CERCEVE_HTML);
  if (yol === '/kanal.json') return ver(200, { 'Content-Type': TUR.json }, JSON.stringify({ guncel: 'yerel', gecmis: [] }));
  const d = dosya(yol);
  if (d) {
    try { return ver(200, { 'Content-Type': TUR[d.split('.').pop()] }, await readFile(d)); }
    catch { return ver(404, {}, 'derleme yok: npm run derle'); }
  }
  ver(404, {}, 'yok');
});
sunucu.on('error', (e) => {
  if (e.code === 'EADDRINUSE') { console.log(`Deneme sunucusu zaten açık: ${ADRES}`); ac(); setTimeout(() => process.exit(0), 500); return; }
  throw e;
});
sunucu.listen(PORT, '127.0.0.1', () => { console.log(`Deneme: ${ADRES}   (kapatmak için bu pencerede Ctrl+C)`); ac(); });
