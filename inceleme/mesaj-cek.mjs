/** İzleyici mesajları: üç telefon yazar, iki panel ve izleyiciler görür; susturma, kapatma, süzgeç.   node inceleme/mesaj-cek.mjs [klasör] [telefon] */
import { bekle, pencereKur } from './pencere.mjs';
const KL = process.argv[2] ?? '.yerel-arac/mesaj', TEL = process.argv[3] === 'telefon', { b, cihaz, olc, bekleKi, say, kapat } = await pencereKur({ klasor: KL, port: 3273 }), boy = TEL ? [390, 844] : [1280, 720];
try {
  const F = await cihaz('ferhat', '&oda=mes1', ...boy), V = await cihaz('volkan', '&oda=mes1&ben=volkan', ...boy); await F.ac(); await V.ac();
  await F.dugme('Canlı maç'); await bekle(600); await F.f.evaluate(() => [...document.querySelectorAll('.ist-yan-mac .ist-sekmeler button')].find((x) => x.textContent.trim() === 'Ferhat').click()); await F.dugme('Maçı başlat');
  await bekleKi('Volkan’da kart', async () => /Maça katıl/.test(await V.yazi('.ist-cagri')), 9000); await V.dugme('Maça katıl'); await bekle(2500); await F.p.focus('iframe'); await V.p.focus('iframe');
  await F.at(60); await bekle(700); await F.dugme('İzleyici davet et'); await bekle(400); await F.f.evaluate(() => [...document.querySelectorAll('.is-davet button')].find((x) => x.textContent.trim() === 'İzleyici davet et')?.click());
  await F.f.waitForSelector('.is-davetiye img', { timeout: 15000 }); const adres = await F.p.evaluate(() => window.__davet?.()); await F.dugme('Maça dön');
  const telefon = async (ad, t) => {
    const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })).newPage(); p.on('pageerror', (e) => { say.yanlis++; console.log('HATA telefon', e.message); });
    await p.goto(adres); await p.waitForSelector('.iz-davetiye button'); await p.tap('.iz-davetiye button'); await p.waitForSelector('.iz-secim'); await p.click(`.iz-secim .${t}`); await p.fill('.iz-secim input', ad); await p.click('.iz-ana'); await p.waitForSelector('.iz-mesaj'); return p;
  };
  const hazir = (p, m) => p.evaluate((x) => [...document.querySelectorAll('.iz-mesaj > div button')].find((d) => d.textContent === x).click(), m);
  const yaz = async (p, m) => { await p.fill('.iz-mesaj input', m); await p.click('.iz-mesaj button[type=submit]'); await bekle(400); return p.evaluate(() => document.querySelector('.iz-mesaj [role=status]').innerText); };
  const ada = await telefon('Ada', 'ferhat'), mert = await telefon('Mert', 'volkan'), can = await telefon('Can', 'ferhat');
  olc('uyarı yazısı', await ada.evaluate(() => document.querySelector('.iz-mesaj [role=status]').innerText), 'Mesajın adınla maç ekranında görünür.'); await bekle(5000);
  await hazir(ada, 'Haydi Ferhat'); const s1 = await bekleKi('Ferhat’ta baloncuk', async () => /Ada Haydi Ferhat/.test(await F.yazi('.bl'))); await bekleKi('Volkan’da baloncuk', async () => /Ada Haydi Ferhat/.test(await V.yazi('.bl')), 9000); console.log('mesajın maç ekranına gelmesi (ms)', s1);
  await hazir(mert, 'Ohooo'); olc('elle yazılan', await yaz(can, 'Kadıköy’den selam, bu leg senin'), 'Gönderildi.'); await bekleKi('baloncuk', async () => /Can/.test(await F.yazi('.bl'))); await bekle(900); await F.cek('1-baloncuk'); await V.cek('1-baloncuk-volkan');
  await ada.evaluate(() => document.querySelector('.iz-harita').scrollIntoView({ block: 'end' })); await bekle(300); await ada.screenshot({ path: `${KL}/2-izleyici.png` });
  const ara = await F.f.evaluate(() => { const g = document.querySelector('.bl-alan').getBoundingClientRect(), k = [...document.querySelectorAll('.mc-kalan, .mc-orta strong, .mc-tuslar')].map((e) => e.getBoundingClientRect().top); return Math.min(...k) - g.bottom; }); olc('baloncuk alanı skora girmez', ara >= 0, true); console.log('skorla ara (px)', ara);
  await bekle(6500); olc('baloncuk dağıldı', await F.var('.bl li'), false);
  olc('süzgeç', await yaz(mert, 'siktir git'), 'Gönderilemedi.'); olc('bağlantı', await yaz(mert, 'gel bak site.com'), 'Bağlantı, telefon ve e-posta yazılamaz.'); await bekle(3000); olc('uygunsuz mesaj görünmez', await F.var('.bl li'), false);
  // susturma: baloncuğa dokun
  await hazir(can, 'Bravo'); await bekleKi('Can baloncuk', async () => /Can Bravo/.test(await V.yazi('.bl'))); await bekle(700);
  await V.f.evaluate(() => [...document.querySelectorAll('.bl li')].find((x) => /Can/.test(x.innerText)).querySelector('.bl-ic').click()); await bekle(300); await V.cek('3-sustur'); await V.dugme('Sustur'); await bekle(600); olc('baloncuk gitti', /Can/.test(await V.yazi('.bl')), false);
  await bekle(8500); olc('susturulan', await yaz(can, 'Duyuyor musun'), 'Gönderilemedi.');
  await F.dugme('İzleyiciler'); await bekle(2600); await F.cek('4-liste'); olc('listede', await F.yazi('.iz-liste'), /Can.*Sesini aç/); await F.dugme('Mesajları kapat'); await bekle(3200);
  olc('izleyicide kapalı', await ada.evaluate(() => document.body.innerText), /Mesajlar şu an kapalı/); await F.dugme('Mesajları aç'); await F.dugme('Can: sesini aç'); await bekle(3000); await F.dugme('Maça dön'); olc('izleyicide yeniden açık', await ada.evaluate(() => !!document.querySelector('.iz-mesaj')), true);
  if (!TEL) {
    await F.dugme('Televizyon modu'); await bekle(1200); await hazir(ada, 'Son ok'); await hazir(mert, 'Haydi Volkan'); await hazir(can, 'Bravo'); await bekleKi('televizyonda', async () => (await F.f.$$('.bl li')).length >= 3); await bekle(900); await F.cek('5-tv');
  }
} catch (e) { say.yanlis++; console.log('HATA', e.stack); }
await kapat();
