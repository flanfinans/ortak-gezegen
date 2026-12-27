/**
 * Yerel deneme sunucusu (yalnız bu bilgisayardan: 127.0.0.1:3210). Gerçek panele, ortak alana ya da internete bağlanmaz.
 *   node deneme/sunucu.mjs [--ac]      (--ac: tarayıcıda da açar)
 *   node deneme/sunucu.mjs --ev-agi    (varsayılan KAPALI: aynı evdeki telefon da açabilsin. Yalnız örnek veri, yalnız okuma; pencere kapanınca ya da 3 saat sonra biter)
 * dist/ klasörünü yayın adresi gibi sunar (kanal.json, s/yerel/..., v/...), deneme/ev.html ev sahibi sayfasını ve izleyici sayfasını (/izle) verir.
 */
import * as esbuild from 'esbuild';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.DENEME_PORT) || 3210;
const ADRES = `http://127.0.0.1:${PORT}/`;
/** Ev ağı modu: yalnız özel (evdeki) adres, ayrı kapı. Bütün ağlara (0.0.0.0) açılmaz. */
const EV_AGI = process.argv.includes('--ev-agi'), AG_PORT = Number(process.env.DENEME_AG_PORT) || PORT + 1, AG_SAAT = 3;
const OZEL = /^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\.[\d.]+$/;
const agIp = EV_AGI ? Object.entries(networkInterfaces()).filter(([a]) => /^(en|eth|wl)/.test(a)).flatMap(([, l]) => l).find((x) => x.family === 'IPv4' && !x.internal && OZEL.test(x.address))?.address ?? null : null;
const AG_ADRES = agIp ? `http://${agIp}:${AG_PORT}/` : null;
const ac = () => { if (process.argv.includes('--ac')) spawn('open', [ADRES + (process.env.DENEME_SORGU || '')], { stdio: 'ignore', detached: true }).unref(); };

const paketle = async (giris, format, platform = 'browser') => (await esbuild.build({
  entryPoints: [join(KOK, giris)], bundle: true, write: false, format, platform, target: 'es2020', logLevel: 'warning', charset: 'utf8',
})).outputFiles[0].text;
const evJs = await paketle('deneme/ev.ts', 'iife'), skorJs = await paketle('deneme/skor.ts', 'iife');
const I = await import(`data:text/javascript,${encodeURIComponent(await paketle('deneme/izleyici.ts', 'esm', 'node'))}`);
const izleyici = I.izleyiciKur({ taban: () => AG_ADRES ?? ADRES, // ev ağı açıksa QR kodu telefonun ulaşacağı adresi taşır
  dosya: (ad) => readFile(join(KOK, 'dist', ad), 'utf8') });
/** Gelen gövde (en çok 64 KB, paylaşılan örnek veri için 1 MB; fazlası reddedilir) */
const govdeOku = async (istek, azami = 65536) => { const p = []; let n = 0; for await (const x of istek) { n += x.length; if (n > azami) return null; p.push(x); } return Buffer.concat(p); };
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

const isle = (ag) => async (istek, cevap) => {
  const ver = (kod, baslik, govde) => { cevap.writeHead(kod, { 'Cache-Control': 'no-store', ...baslik }); cevap.end(istek.method === 'HEAD' ? undefined : govde); };
  // Yalnız kendi adımıza gelen okuma istekleri
  if (!(ag ? [`${agIp}:${AG_PORT}`] : [`127.0.0.1:${PORT}`, `localhost:${PORT}`]).includes(istek.headers.host)) return ver(403, {}, 'yasak');
  const yol = new URL(istek.url, ADRES).pathname;
  // Ev ağından yalnız okunur: davet açılamaz, taraf seçilemez. Canlı skoru okumak (/izle/bak) bir şey yazmaz.
  if (ag && istek.method === 'POST' && yol !== '/izle/bak') return ver(403, { 'Content-Type': TUR.json }, JSON.stringify({ hata: 'Telefon denemesi yalnız izlemek içindir. Taraf seçmeyi bilgisayardaki izleyici sayfasında dene.' }));
  // Yazan tek iki yol: izleyicinin seçimi (/izle) ve bu bilgisayardaki oyuncunun davetleri (/deneme/izleyici)
  if (yol === '/izle' || yol.startsWith('/izle/') || (yol === '/deneme/izleyici' && istek.method === 'POST')) {
    const g = istek.method === 'POST' ? await govdeOku(istek, ...(yol === '/deneme/izleyici' ? [1 << 20] : yol === '/izle/skor' ? [8192] : [])).catch(() => null) : null; if (istek.method === 'POST' && !g) return ver(413, {}, 'çok büyük');
    if (yol === '/deneme/izleyici') { const c = await izleyici.oyuncu(istek, g); return ver(c.kod, { 'Content-Type': TUR.json }, JSON.stringify(c.veri)); }
    const c = await izleyici.acik(istek, g); return c ? ver(c.status, Object.fromEntries(c.headers), Buffer.from(await c.arrayBuffer())) : ver(404, {}, 'yok');
  }
  // Yan yana iki pencerenin paylaştığı oda (yalnız bu bilgisayar)
  if (!ag && yol === '/deneme/oda' && istek.method === 'POST') { const g = await govdeOku(istek, 1 << 20).catch(() => null); if (!g) return ver(413, {}, 'çok büyük'); const c = izleyici.oda(istek, g); return ver(c.kod, { 'Content-Type': TUR.json }, JSON.stringify(c.veri)); }
  if (!['GET', 'HEAD'].includes(istek.method)) return ver(403, {}, 'yasak');
  if (yol === '/') return ver(200, EV_BASLIKLARI, await readFile(join(KOK, 'deneme/ev.html')));
  if (yol === '/ev.js') return ver(200, { 'Content-Type': TUR.js }, `window.__DENEME=${JSON.stringify(I.yerelMi(istek) ? I.ANAHTAR : null)};\n${evJs}`);
  // sahte skor ekranı ("Ekrandan oku" denemesi)
  if (!ag && yol === '/skor') return ver(200, EV_BASLIKLARI, await readFile(join(KOK, 'deneme/skor.html')));
  if (!ag && yol === '/skor.js') return ver(200, { 'Content-Type': TUR.js }, skorJs);
  if (yol === '/cerceve') return ver(200, C.CERCEVE_BASLIKLARI, C.CERCEVE_HTML);
  if (yol === '/kanal.json') return ver(200, { 'Content-Type': TUR.json }, JSON.stringify({ guncel: 'yerel', gecmis: [] }));
  // toplama betiğinin yazdığı gerçek hava (scripts/istanbul/olay/topla.mjs); yoksa deneme örnek hava gösterir
  if (yol === '/deneme/hava') { try { return ver(200, { 'Content-Type': TUR.json }, await readFile(join(KOK, '.yerel-arac/olay/hava.json'))); } catch { return ver(204, {}, ''); } }
  const d = dosya(yol);
  if (d) {
    try { return ver(200, { 'Content-Type': TUR[d.split('.').pop()] }, await readFile(d)); }
    catch { return ver(404, {}, 'derleme yok: npm run derle'); }
  }
  ver(404, {}, 'yok');
};
const sunucu = createServer(isle(false));
sunucu.on('error', (e) => {
  if (e.code === 'EADDRINUSE') { console.log(`Deneme sunucusu zaten açık: ${ADRES}`); ac(); setTimeout(() => process.exit(0), 500); return; }
  throw e;
});
sunucu.listen(PORT, '127.0.0.1', () => { console.log(`Deneme: ${ADRES}   (kapatmak için bu pencerede Ctrl+C)`); ac(); if (EV_AGI) agAc(); });

/** QR kodu uçbirimde: siyah kare koyu, zemin beyaz (koyu temada da okunur) */
async function qrYaz(metin) {
  const { qrUret } = await import(`data:text/javascript,${encodeURIComponent(await paketle('src/ortak/qr.ts', 'esm'))}`), m = qrUret(metin), n = m.length, K = 3, k = (y, x) => m[y]?.[x] ?? false; let o = '';
  for (let y = -K; y < n + K; y += 2) { o += '  \x1b[38;2;0;0;0m\x1b[48;2;255;255;255m'; for (let x = -K; x < n + K; x++) { const u = k(y, x), a = k(y + 1, x); o += u && a ? '█' : u ? '▀' : a ? '▄' : ' '; } o += '\x1b[0m\n'; } return o;
}
async function agAc() {
  if (!agIp) { console.log('\nEv ağı adresi bulunamadı. Mac kablosuz ağa bağlı mı? Telefon denemesi açılmadı.'); return; }
  const ag = createServer(isle(true)); ag.on('error', (e) => console.log(`\nTelefon denemesi açılamadı: ${e.code === 'EADDRINUSE' ? 'zaten açık (öteki pencereye bak)' : e.message}`));
  ag.listen(AG_PORT, agIp, async () => {
    console.log(`\nTelefonla dene: iPhone'un kamerasını aşağıdaki koda tut.\nTelefon ve Mac aynı Wi-Fi ağında olmalı.\n\n${await qrYaz(AG_ADRES)}\n  ${AG_ADRES}\n\nYalnız örnek veri gösterir, hiçbir şey kaydetmez. Bu pencere kapanınca biter (en geç ${AG_SAAT} saat sonra kendisi kapanır).\nMac "gelen bağlantılara izin ver" diye sorarsa İzin Ver'e bas.`);
    setTimeout(() => { ag.closeAllConnections(); ag.close(); console.log('\nTelefon denemesi süresi doldu ve kapandı. Yeniden açmak için dosyaya çift tıkla.'); }, AG_SAAT * 3_600_000).unref();
  });
}
