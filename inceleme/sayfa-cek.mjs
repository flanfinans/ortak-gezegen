/** Bütün sayfalar değişik ekran boyutlarında: menü yazıları, taşan, kesilen, üst üste binen, gizlenen yazı var mı.   node inceleme/sayfa-cek.mjs [klasör]  (önce npm run derle) */
import { bekle, pencereKur } from './pencere.mjs';
const KL = process.argv[2] ?? '.yerel-arac/sayfa', BOY = (process.env.BOY ?? '1440x790,1280x640,1024x768,2560x1300,390x844,844x390').split(',').map((x) => x.split('x').map(Number)), { cihaz, olc, say, kapat } = await pencereKur({ klasor: KL, port: 3266 });
const bak = (c) => c.f.evaluate(() => {
  const W = innerWidth, H = innerHeight, gor = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && +s.opacity > 0.05; }, hata = [];
  // kendi yazısı olan her öğe: yazısı kutusundan taşıp kesiliyor mu, ekranın dışında mı (kaydırılan listeler hariç)
  const kayar = (e) => { for (let p = e.parentElement; p; p = p.parentElement) { const o = getComputedStyle(p); if (/(auto|scroll)/.test(o.overflowY + o.overflowX)) return true; } return false; };
  for (const e of document.querySelectorAll('.ist-arayuz *, .ist-defter-perde *')) { if (e.closest('svg, .iz-gizli, .ist-gunler') || !gor(e) || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue; const r = e.getBoundingClientRect(), s = getComputedStyle(e), y = e.textContent.trim().slice(0, 40);
    if ((r.left < -1 || r.right > W + 1) && !kayar(e)) hata.push(`ekrandan taşıyor: ${y}`); if (s.overflow !== 'visible' && s.display !== 'inline' && e.scrollWidth > e.clientWidth + 2) hata.push(`kesik: ${y}`); if (parseFloat(s.fontSize) < 10) hata.push(`çok küçük (${s.fontSize}): ${y}`); }
  // görünmesi gereken ama gizlenen yazılar
  for (const e of document.querySelectorAll('.ist-araclar span, .ist-kart b, .ist-kart i, .ist-kart small, .bs *, .ist-ilan *, .ist-haberler *')) if (getComputedStyle(e).display === 'none' && e.textContent.trim()) hata.push(`gizli: ${e.className || e.tagName} ${e.textContent.trim().slice(0, 30)}`);
  const k = ['.ist-sol-ust', '.ist-kart', '.ist-araclar', '.bs', '.ist-ilan', '.ist-haberler', '.ist-yan', '.ist-davetler', '.ist-cagri'].flatMap((q) => [...document.querySelectorAll(q)].filter(gor).map((e) => ({ q, r: e.getBoundingClientRect() })));
  for (const x of k) if (x.r.left < -1 || x.r.top < -1 || x.r.right > W + 1 || x.r.bottom > H + 1) hata.push(`${x.q} taşıyor ${[x.r.left, x.r.top, x.r.right, x.r.bottom].map(Math.round)}`);
  for (let i = 0; i < k.length; i++) for (let j = i + 1; j < k.length; j++) { const a = k[i].r, z = k[j].r, w = Math.min(a.right, z.right) - Math.max(a.left, z.left), h = Math.min(a.bottom, z.bottom) - Math.max(a.top, z.top); if (w > 5 && h > 5) hata.push(`${k[i].q} ile ${k[j].q} üst üste ${Math.round(w)}x${Math.round(h)}`); }
  return [...new Set(hata)].slice(0, 12);
});
try {
  for (const [w, h] of BOY) {
    const c = await cihaz(`${w}x${h}`, '&oda=say1&ben=volkan', w, h); await c.ac(); for (let i = 0, s = 0; i < 40 && s < 5; i++) { s = (await c.var('.ist-arayuz[inert]')) || (await c.var('.ist-haber')) ? 0 : s + 1; await c.f.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Geç')?.click()); await bekle(300); }
    olc(`${w}x${h} ana ekran`, await bak(c), []); await c.cek(`${w}x${h}-0-ana`);
    for (const ad of ['Maç ayarı', 'Genişle', 'Davetler', 'Ara', 'Harita', 'Geçmiş', 'Defter', 'kart']) {
      if (ad === 'kart') await c.f.evaluate(() => document.querySelector('.ist-kart').click()); else await c.f.evaluate((q) => [...document.querySelectorAll('.ist-araclar button')].find((b) => b.innerText.includes(q)).click(), ad); await bekle(900); olc(`${w}x${h} ${ad}`, await bak(c), []); await c.cek(`${w}x${h}-${ad.replace(/\s/g, '')}`);
      if (ad === 'Defter') { await c.p.focus('iframe'); await c.p.keyboard.press('Escape'); await bekle(300); if (await c.var('.ist-defter-perde')) await c.f.evaluate(() => document.querySelector('.ist-defter-perde [aria-label="Kapat"]')?.click()); } else if (ad === 'kart') await c.f.evaluate(() => document.querySelector('.ist-yan [aria-label="Kapat"]')?.click()); else await c.f.evaluate((q) => [...document.querySelectorAll('.ist-araclar button')].find((b) => b.innerText.includes(q)).click(), ad); await bekle(500);
    } await c.p.close();
  }
} catch (e) { say.yanlis++; console.log('HATA', e.stack); }
await kapat();
