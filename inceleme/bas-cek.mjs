/** Şehir (bayrak, çizgi, Genişle) ve maç başı ekranı, tek panel.  node inceleme/bas-cek.mjs [klasör] [telefon]   (önce npm run derle) */
import { bekle, pencereKur } from './pencere.mjs';
const KL = process.argv[2] ?? '.yerel-arac/bas', tel = process.argv[3] === 'telefon', { cihaz, kapat, say } = await pencereKur({ klasor: KL, port: 3297 }), F = await cihaz('ferhat', '', ...(tel ? [390, 844] : [1280, 720]));
try {
  await F.ac(); await F.cek('1-sehir'); await F.dugme('Genişle'); await bekle(2500); await F.cek('2-genisle'); console.log((await F.yazi('.ist-panel')).slice(0, 700)); await F.dugme('Kapat'); await bekle(800);
  await F.dene('buyuk'); await bekle(5500); await F.cek('3-bas'); console.log(await F.yazi('.mb')); await F.dugme('Kabul'); await bekle(300); await F.f.evaluate(() => [...document.querySelectorAll('.mb-oy.volkan button')][0]?.click()); await bekle(500);
  await F.dugme('Düello teklif et'); await bekle(500); await F.f.evaluate(() => document.querySelector('.mb-semtler button')?.click()); await bekle(400); await F.cek('4-teklif'); await F.dugme('Teklif et'); await bekle(600); await F.cek('5-bas-dolu'); console.log(await F.yazi('.mb'));
  await F.p.focus('iframe'); await F.at(60); await bekle(1500); await F.cek('6-mac'); await F.dene('anlik'); await bekle(3500); await F.cek('7-leg'); console.log(await F.yazi('.mc-ust'));
} catch (e) { say.yanlis++; console.log('HATA', e.message); } await kapat();
