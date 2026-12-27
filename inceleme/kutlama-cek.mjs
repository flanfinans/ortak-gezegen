/** Beş kademenin görüntüleri, videoları ve akıcılığı.  node inceleme/kutlama-cek.mjs [klasör] [masaustu|telefon] [video] [yavas]
 *  video: her kademe için kısa mp4 · yavas: işlemci 6 kat yavaşlatılır (zayıf telefon), yalnız kare süresi ölçülür */
import { execFileSync } from 'node:child_process'; import { mkdirSync, writeFileSync } from 'node:fs';
import { bekle, pencereKur } from './pencere.mjs';
const KL = process.argv[2] ?? '.yerel-arac/kutlama', ek = process.argv.slice(3), tel = ek.includes('telefon'), video = ek.includes('video'), yavas = ek.includes('yavas');
const { b, cihaz, kapat, say, olc, bekleKi } = await pencereKur({ klasor: KL, port: 3318 });
const ANLAR = { 100: [150, 420, 800], 120: [250, 650, 1050], 140: [500, 950, 1500], 160: [700, 1350, 1950], 180: [500, 1500, 2700] }, SURELER = { 100: 1250, 120: 1600, 140: 2100, 160: 2600, 180: 5800 };
try {
  const F = await cihaz('ferhat', '&oda=kut1', ...(tel ? [390, 844, { hasTouch: true }] : [1280, 760])); await F.ac(6500); await F.f.evaluate(() => document.querySelector('.is-mac-ac').click()); await bekle(500); await F.dugme('İzleyici davet et'); await bekle(900);
  const bag = await F.p.evaluate(() => window.__davet?.()), c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }), I = await c.newPage(); I.on('pageerror', (e) => { say.yanlis++; console.log('HATA izleyici', e.message); }); await I.goto(bag); await bekle(800); await I.getByText('Canlı izle').first().click(); await bekle(400);
  await F.f.evaluate(() => [...document.querySelectorAll('.ist-yan-mac .ist-sekmeler button')].find((x) => x.textContent.trim() === 'Ferhat').click()); await F.dugme('Tek ekrandan'); await bekle(150); await F.f.evaluate(() => { const d = document.querySelector('.ist-yan-mac footer .is-ana'); d?.click(); return !!d; }); await bekle(3500); await F.p.focus('iframe'); await F.dugme('Başla'); await bekle(4500);
  const geri = async (k) => { for (let i = 0; i < k; i++) { await F.p.keyboard.press('Backspace'); await bekle(500); } }, cdp = await F.p.context().newCDPSession(F.p);
  if (yavas) { const is = () => F.f.evaluate(() => { const b = performance.now(); let x = 0; for (let i = 0; i < 3e7; i++) x += Math.sqrt(i); return Math.round(performance.now() - b + x * 0); }), once = await is(); await (await F.p.context().newCDPSession(F.f).catch(() => cdp)).send('Emulation.setCPUThrottlingRate', { rate: 6 }); console.log('aynı iş', once, 'ms →', await is(), 'ms'); }
  const kare = (ms) => F.f.evaluate((sn) => new Promise((r) => { const l = []; let s = performance.now(), b = s; const f = (z) => { l.push(z - s); s = z; if (z - b < sn) requestAnimationFrame(f); else { l.sort((a, q) => a - q); r({ fps: Math.round(1000 / (l.reduce((a, q) => a + q, 0) / l.length)), 'yüzde95 ms': Math.round(l[Math.floor(l.length * 0.95)]), 'en uzun ms': Math.round(l.at(-1)) }); } }; requestAnimationFrame(f); }), ms);
  if (yavas) console.log('kutlama yokken', JSON.stringify(await kare(2000)));
  for (const [p, anlar] of Object.entries(ANLAR)) for (let ce = 0; ce < (yavas ? 1 : 3); ce++) {
    // sıra hep aynı oyuncuda olsun: ilk iki çeşit Ferhat, sonuncusu Volkan
    const once = ce === 2; if (once) { await F.at(7); await bekle(500); }
    const kareler = []; if (video) { cdp.on('Page.screencastFrame', (k) => { kareler.push([k.metadata.timestamp, k.data]); void cdp.send('Page.screencastFrameAck', { sessionId: k.sessionId }); }); await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92 }); await bekle(300); }
    const t = Date.now(); await F.at(p); const izde = ce || yavas || video ? null : bekleKi(`izleyicide ${p}`, () => I.evaluate(() => /t-yuz/.test(document.querySelector('.mc-kutla')?.className ?? '')), 5000);
    if (yavas) console.log(p, JSON.stringify(await kare(SURELER[p])));
    else if (video) { await bekle(SURELER[p] + 500); await cdp.send('Page.stopScreencast'); cdp.removeAllListeners('Page.screencastFrame'); const kl = `${KL}/kare/${p}-${ce}`; mkdirSync(kl, { recursive: true }); const l = kareler.map(([z, d], i) => { writeFileSync(`${kl}/${i}.jpg`, Buffer.from(d, 'base64')); return `file '${i}.jpg'\nduration ${Math.max(0.005, (kareler[i + 1]?.[0] ?? z + 0.05) - z).toFixed(4)}`; }); writeFileSync(`${kl}/liste.txt`, l.join('\n')); execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-i', `${kl}/liste.txt`, '-vf', 'fps=30,scale=trunc(iw/2)*2:trunc(ih/2)*2', '-c:v', 'libx264', '-crf', '20', '-pix_fmt', 'yuv420p', `${KL}/${p}-${ce}.mp4`]); }
    else { for (const [i, a] of anlar.entries()) { await bekle(Math.max(0, a - (Date.now() - t))); await F.cek(`${p}-${ce}-${i}`); } if (ce === 0) await izde; if (ce === 0) await I.screenshot({ path: `${KL}/izleyici-${p}.png` }); }
    await bekle(Math.max(0, SURELER[p] + 300 - (Date.now() - t))); await geri(once ? 2 : 1); await bekle(1100);
  }
  // yeni atış gelince kapanır, dokununca geçilir
  if (!yavas && !video) { await F.at(160); await bekle(500); await F.at(20); await bekle(400); olc('yeni atış kapattı', await F.yazi('.mc-yazi'), ''); }
} catch (e) { say.yanlis++; console.log('HATA', e.message); } await kapat();
