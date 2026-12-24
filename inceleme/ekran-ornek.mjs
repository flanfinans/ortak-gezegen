/**
 * Okuyucuyu gerçek ekran görüntülerinde dener. Görüntüler yalnız ../istanbul-oyunu-ornek/autodarts-ekran/ klasöründen okunur, hiçbir yere kopyalanmaz.
 *   node inceleme/ekran-ornek.mjs [klasör]
 */
import { createRequire } from 'node:module'; import { readFileSync, readdirSync, existsSync } from 'node:fs'; import * as esbuild from 'esbuild';
const { chromium } = createRequire(new URL('../.yerel-arac/package.json', import.meta.url))('playwright'), K = process.argv[2] ?? '../istanbul-oyunu-ornek/autodarts-ekran'; if (!existsSync(K)) { console.log('örnek yok'); process.exit(0); }
const js = (await esbuild.build({ entryPoints: ['ev-sahibi/ekran-oku.ts'], bundle: true, write: false, format: 'iife', globalName: 'O' })).outputFiles[0].text, b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' }), p = await b.newPage(); await p.setContent('<body></body>'); await p.addScriptTag({ content: js });
for (const f of readdirSync(K).filter((x) => /\.png$/i.test(x)).sort()) {
  const r = await p.evaluate(async (u) => {
    const i = new Image(); i.src = u; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0);
    // yansıtılan telefon penceresini masaüstü görüntüsünde bul: 0,46 oranlı, üst köşesi koyu lacivert
    const d = x.getImageData(0, 0, i.width, i.height).data, renk = (a, b) => { const k = (b * i.width + a) * 4; return [d[k], d[k + 1], d[k + 2]]; }, lac = ([r, g, b]) => r < 30 && g < 40 && b > r + 8 && b < 130; let yer = null;
    for (let b = 0; b < i.height - 900 && !yer; b += 2) for (let a = 0; a < i.width - 470; a += 2) if (lac(renk(a, b + 40)) && !lac(renk(a - 6 < 0 ? 0 : a - 6, b + 40))) { let n = 0; for (let k = 0; k < 440; k += 20) n += lac(renk(a + k, b + 40)) ? 1 : 0; let m = 0; for (let k = 40; k < 960; k += 40) m += lac(renk(a + 3, b + k)) ? 1 : 0; if (n > 17 && m > 12) { let e = a; while (e > a - 40 && lac(renk(e - 1, b + 700))) e--; yer = [e, b + 39]; break; } }
    if (!yer) return { yer: null }; const W = 457, H = 990, sonuc = [];
    for (const olcek of [1, 0.75, 0.6, 1.6]) for (const kalite of [null, 0.5]) { const q = document.createElement('canvas'); q.width = W * olcek; q.height = H * olcek; const y = q.getContext('2d', { willReadFrequently: true }); y.drawImage(c, yer[0], yer[1], W, H, 0, 0, q.width, q.height); if (kalite) { const z = new Image(); z.src = q.toDataURL('image/jpeg', kalite); await z.decode(); y.drawImage(z, 0, 0); }
      const al = (k) => { const w = Math.round(k.w * q.width), h = Math.round(k.h * q.height); return { w, h, d: y.getImageData(Math.round(k.x * q.width), Math.round(k.y * q.height), w, h).data }; }, t0 = performance.now(), g = O.gozlemle(al, O.VARSAYILAN, 1); sonuc.push(`${olcek}${kalite ? ' jpeg' : ''}: ${JSON.stringify([g.kalan, g.oyun, g.sira, g.toplam, g.atilan, g.oklar.join(' ')])} ${(performance.now() - t0).toFixed(1)}ms`); if (olcek === 1 && !kalite) window.__ad = [...(window.__ad ?? []), g.ad]; }
    return { yer, sonuc };
  }, `data:image/png;base64,${readFileSync(`${K}/${f}`).toString('base64')}`);
  console.log(f.replace(/\D+(?=\d\d\.)/, ' '), JSON.stringify(r.yer)); for (const s of r.sonuc ?? []) console.log('   ', s);
}
console.log('ad izi benzerliği (sol-sol, sağ-sağ, sol-sağ):', await p.evaluate(() => { const a = window.__ad.filter((x) => x[0] && x[1]); return a.slice(1).map((x) => [O.adBenzer(a[0][0], x[0]), O.adBenzer(a[0][1], x[1]), O.adBenzer(a[0][0], x[1])].map((v) => v.toFixed(2)).join(' ')); })); await b.close();
