/** Deneme çubuğu: gruplar, işe yaramayan düğmenin sözü, küçülme. node inceleme/cubuk-cek.mjs <çıktı klasörü>  (önce npm run derle) */
import { spawn } from 'node:child_process'; import { createRequire } from 'node:module'; import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(new URL('../.yerel-arac/package.json', import.meta.url))('playwright'), KL = process.argv[2] ?? '.yerel-arac/cubuk', PORT = 3297, bekle = (ms) => new Promise((r) => setTimeout(r, ms)); mkdirSync(KL, { recursive: true });
const s = spawn(process.execPath, ['deneme/sunucu.mjs'], { env: { ...process.env, DENEME_PORT: String(PORT) }, stdio: 'ignore' }); await bekle(2500); let yanlis = 0;
const olc = (ad, v, h) => { const t = h instanceof RegExp ? h.test(String(v)) : JSON.stringify(v) === JSON.stringify(h); if (!t) yanlis++; console.log(t ? 'TAMAM ' : 'YANLIŞ', ad, t ? '' : `→ ${JSON.stringify(v)}`); };
let b;
try {
  for (const [ad, w, h] of [['masaustu', 1512, 900], ['genis', 5120, 1440], ['telefon', 390, 844]].filter((x) => !process.argv[3] || x[0] === process.argv[3])) {
    // yalıtılmış çerçeve, ölçeği yalnız tarayıcının kendi ayarından alır
    b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', `--force-device-scale-factor=${ad === 'telefon' ? 2 : 1}`] });
    const p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: ad === 'telefon' ? 2 : 1, hasTouch: ad === 'telefon' })).newPage(); p.on('pageerror', (e) => { yanlis++; console.log('HATA', e.message); });
    await p.goto(`http://127.0.0.1:${PORT}/?denetim=1&istanbul=1`); await p.waitForFunction(() => document.documentElement.dataset.durum === 'hazir', null, { timeout: 60000 }); const f = p.frames().find((x) => x !== p.mainFrame()); await f.waitForFunction(() => !!window.__ist, null, { timeout: 60000 }); await bekle(6500);
    const gorunen = () => p.evaluate(() => [...document.querySelectorAll('.grup button')].filter((x) => x.offsetParent).map((x) => x.id)), kapali = () => p.evaluate(() => [...document.querySelectorAll('.grup button[aria-disabled="true"]')].filter((x) => x.offsetParent).map((x) => x.id)), soz = () => p.evaluate(() => document.getElementById('not').textContent), grup = (g) => p.click(`[data-ac="${g}"]`);
    if (ad === 'telefon') { olc('telefonda kapalı başlar', await p.isVisible('#cubuk'), false); await p.click('#ac'); }
    await bekle(400); await p.screenshot({ path: `${KL}/${ad}-1-sonuc.png` }); olc(`${ad}: yalnız maç sonucu düğmeleri`, await gorunen(), ['kazan', 'kaybet', 'kap-otel', 'duello']);
    if (ad === 'masaustu') { await p.selectOption('#skor', '2'); olc('skor sözü', await soz(), /5-2/); await p.click('#kazan'); olc('kazan sonucu', await soz(), /5-2 kazandın/); }
    await grup('mac'); await p.click('#yuzseksen', { force: true }); olc(`${ad}: 180 nedenini söyler`, await soz(), /Önce canlı maçı başlat/); await p.screenshot({ path: `${KL}/${ad}-2-mac.png` });
    await grup('sehir'); if (ad !== 'telefon') await p.hover('#kar'); await bekle(200); await p.screenshot({ path: `${KL}/${ad}-3-sehir.png` }); await grup('diger'); await p.screenshot({ path: `${KL}/${ad}-4-diger.png` });
    await grup('mac'); await p.click('#canli'); await bekle(5000); olc(`${ad}: maçta canlı düğmesi gizli`, await gorunen(), ['ikinci', 'skor-ekrani', 'yuzseksen', 'kart', 'anlik', 'izleyici']); olc(`${ad}: maçta hepsi açık`, await kapali(), []); await p.screenshot({ path: `${KL}/${ad}-5-macta.png` });
    await p.click('#anlik'); await f.waitForSelector('.mc-firsat', { timeout: 9000 }); await bekle(700); olc(`${ad}: teklif eşitlikte`, await f.textContent('.mc-firsat'), /3–3|4–4/); olc(`${ad}: arkada kutlama yazısı yok`, await f.$$eval('.mc-yazi', (l) => l.length), 0); await p.screenshot({ path: `${KL}/${ad}-6-duello.png` });
    await grup('sonuc'); olc(`${ad}: maçta sonuç düğmeleri kapalı`, await kapali(), ['kazan', 'kaybet', 'kap-otel', 'duello']);
    if (ad === 'masaustu') { await grup('sehir'); await p.click('#kar'); await bekle(300); await f.evaluate(() => { [...document.querySelectorAll('.mc-arac button')].at(-1).click(); }); await bekle(400); await f.evaluate(() => { [...document.querySelectorAll('.mc-sor button')].find((x) => /maç kalsın/.test(x.textContent)).click(); }); await bekle(2500); olc('kar yazısı sahneyle aynı', await f.textContent('.ist-hava'), /kar yağışlı/); await p.screenshot({ path: `${KL}/${ad}-7-kar.png` }); }
    await p.click('#gizle'); await bekle(300); olc(`${ad}: küçüldü`, await p.isVisible('#cubuk'), false); await p.screenshot({ path: `${KL}/${ad}-8-kucuk.png` }); await b.close();
  }
} finally { await b?.close(); s.kill(); } console.log(yanlis ? `${yanlis} YANLIŞ` : 'hepsi tamam'); process.exit(yanlis ? 1 : 0);
