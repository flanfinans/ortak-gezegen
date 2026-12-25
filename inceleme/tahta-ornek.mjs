/**
 * Tahta bulucuyu gerçek ekran görüntülerinde dener: yer, denetim puanları, üstüne kutu gelince reddediyor mu. Görüntüler yalnız okunur;
 * kesilen daireler yalnız .yerel-arac/tahta/gizli/ içine yazılır (depoya ve teslime girmez).   node inceleme/tahta-ornek.mjs [klasör]
 */
import { createRequire } from 'node:module'; import { readFileSync, readdirSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'; import * as esbuild from 'esbuild';
const { chromium } = createRequire(new URL('../.yerel-arac/package.json', import.meta.url))('playwright'), K = process.argv[2] ?? '../istanbul-oyunu-ornek/autodarts-ekran', CIK = '.yerel-arac/tahta/gizli'; if (!existsSync(K)) { console.log('örnek yok'); process.exit(0); } mkdirSync(CIK, { recursive: true });
const js = (await esbuild.build({ entryPoints: ['ev-sahibi/tahta.ts'], bundle: true, write: false, format: 'iife', globalName: 'T' })).outputFiles[0].text, b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' }), p = await b.newPage(); await p.setContent('<body></body>'); await p.addScriptTag({ content: js });
const PEN = [[2332, 210], [602, 194], [600, 194], [600, 194], [600, 194]]; let n = 0;
for (const f of readdirSync(K).filter((x) => /\.png$/i.test(x)).sort()) {
  const r = await p.evaluate(async ([u, yer]) => {
    const i = new Image(); i.src = u; await i.decode(); const W = 456, H = 990, sonuc = [], kesit = []; const tuval = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', { willReadFrequently: true }); };
    const pen = tuval(W, H); pen.drawImage(i, yer[0], yer[1], W, H, 0, 0, W, H);
    const bak = (ad, kay) => {
      const o = Math.min(1, 520 / Math.max(kay.canvas.width, kay.canvas.height)), k = tuval(Math.round(kay.canvas.width * o), Math.round(kay.canvas.height * o)); k.drawImage(kay.canvas, 0, 0, k.canvas.width, k.canvas.height);
      let t = performance.now(); const y = T.tahtaBul({ w: k.canvas.width, h: k.canvas.height, d: k.getImageData(0, 0, k.canvas.width, k.canvas.height).data }), t1 = performance.now() - t; if (!y) { sonuc.push(`${ad}: bulunamadı ${t1.toFixed(0)}ms`); return null; }
      const Y = { x: y.x / o, y: y.y / o, r: y.r / o }, d = denet(kay, Y); sonuc.push(`${ad}: ${t1.toFixed(0)}ms yer ${[Y.x, Y.y, Y.r].map((v) => v.toFixed(1))} ${JSON.stringify(d)}`); return Y;
    };
    const denet = (kay, Y) => { const s = 260, q = tuval(s, s), a = Y.r * T.DIS; q.drawImage(kay.canvas, Y.x - a, Y.y - a, 2 * a, 2 * a, 0, 0, s, s); const t = performance.now(), d = T.tahtaDenetle({ w: s, h: s, d: q.getImageData(0, 0, s, s).data }); return { ...d, kenar: +d.kenar.toFixed(2), ms: +(performance.now() - t).toFixed(1) }; };
    const Y = bak('asıl', pen); for (const o of [0.6, 1.6]) { const q = tuval(W * o, H * o); q.drawImage(pen.canvas, 0, 0, W * o, H * o); bak(`ölçek ${o}`, q); }
    if (Y) {
      const a = Y.r * T.DIS, c = tuval(440, 440); c.fillStyle = '#05080c'; c.fillRect(0, 0, 440, 440); c.beginPath(); c.arc(220, 220, 219, 0, 7); c.clip(); c.drawImage(pen.canvas, Y.x - a, Y.y - a, 2 * a, 2 * a, 0, 0, 440, 440); kesit.push(c.canvas.toDataURL('image/webp', 0.82));
      const ort = (ad, x, y, w, h, stil, yazi) => { const q = tuval(W, H); q.drawImage(pen.canvas, 0, 0); q.fillStyle = stil; q.beginPath(); q.roundRect(x, y, w, h, 18); q.fill(); if (yazi) { q.fillStyle = yazi; q.font = '15px sans-serif'; q.fillText('Annem: akşam yemeğe geliyor musun', x + 50, y + h / 2 + 5); } const d = denet(q, Y); sonuc.push(`   ${ad} → ${d.tamam ? 'GEÇTİ (YANLIŞ)' : 'atlandı'} ${JSON.stringify(d)}`); };
      // içeri 0,12 yarıçaptan çok giren her bildirim boyu ve yeri
      { let n = 0, kac = []; for (const [stil, yazi] of [['rgba(245,245,247,.92)', '#111'], ['rgba(38,40,46,.94)', '#fff'], ['rgba(10,12,16,.97)', '#fff']]) for (const boy of [44, 70, 110]) for (let v = -1.45; v < 1.02; v += 0.05) { const ust = Y.y + v * Y.r, alt = ust + boy; if (Math.min(alt, Y.y + Y.r) - Math.max(ust, Y.y - Y.r) < 0.12 * Y.r) continue; const q = tuval(W, H); q.drawImage(pen.canvas, 0, 0); q.fillStyle = stil; q.beginPath(); q.roundRect(10, ust, W - 20, boy, 18); q.fill(); q.fillStyle = yazi; q.font = '15px sans-serif'; q.fillText('Annem: akşam yemeğe geliyor musun', 60, ust + boy / 2 + 5); n++; const d = denet(q, Y); if (d.tamam) kac.push([stil.slice(5, 8), boy, +v.toFixed(2), d.halka, d.dilim, d.kenar].join('/')); } sonuc.push(`   ${n} bildirimin ${n - kac.length} tanesi atlandı ${kac.join(' ')}`); }
      ort('açık bildirim, üstte', 10, Y.y - Y.r * 1.1, W - 20, 70, 'rgba(245,245,247,.92)', '#111'); ort('koyu bildirim, üstte', 10, Y.y - Y.r * 1.1, W - 20, 70, 'rgba(38,40,46,.94)', '#fff'); ort('koyu bildirim, ortada', 10, Y.y - 35, W - 20, 70, 'rgba(38,40,46,.94)', '#fff');
      ort('dar kutu', Y.x - 60, Y.y - 60, 120, 120, 'rgba(38,40,46,.96)', '#fff'); ort('dikey menü', Y.x + 30, Y.y - 250, 180, 480, 'rgba(250,250,250,.97)', '#111'); ort('ekran karardı', 0, 0, W, H, 'rgba(0,0,0,.55)', null);
    }
    return { sonuc, kesit };
  }, [`data:image/png;base64,${readFileSync(`${K}/${f}`).toString('base64')}`, PEN[n]]);
  console.log(++n); for (const s of r.sonuc) console.log('  ', s); if (r.kesit[0]) { const v = Buffer.from(r.kesit[0].split(',')[1], 'base64'); writeFileSync(`${CIK}/${n}.webp`, v); console.log('   webp', v.length, 'bayt'); }
}
await b.close();
