const olc = (ad, v, b) => { console.log(JSON.stringify(v) === JSON.stringify(b) ? 'TAMAM' : 'YANLIŞ', ad, JSON.stringify(v)); };
export default {
  async islev({ bekle, cek, f, p, tur, yaz, ac, basla }) {
    const kalan = () => f.evaluate(() => [...document.querySelectorAll('.mc-kalan')].map((e) => +e.textContent)), skor = () => f.evaluate(() => [...document.querySelectorAll('.mc-orta strong span')].map((e) => +e.textContent)), dugmeAra = (m) => f.evaluate((x) => { const b = [...document.querySelectorAll('button')].find((q) => q.textContent.includes(x)); b?.click(); return !!b; }, m), macSay = () => f.evaluate(() => document.querySelectorAll('.mc').length);
    await bekle(5000); await ac(); await basla(); await bekle(1500);
    await tur(60); await bekle(700); olc('60 yazıldı', await kalan(), [501, 441]); await yaz('Backspace'); await bekle(800); olc('geri alındı', await kalan(), [501, 501]);
    await yaz(7, 'Enter'); await bekle(700); olc('tek hane + Enter', await kalan(), [501, 494]); await yaz(1, 7, 9); await bekle(300); olc('179 atılamaz', [await kalan(), await f.evaluate(() => document.querySelector('.mc-uyari')?.textContent)], [[501, 494], 'Üç okla 179 atılamaz']);
    await yaz(0); await bekle(300); olc('0 = boş tur, sıra geçti', await f.evaluate(() => document.querySelector('.is-sira h2').textContent), 'Volkan');
    await yaz('Escape'); await bekle(300); olc('çıkış sorusu', await dugmeAra('maç kalsın'), true); await bekle(2600); olc('maç kapandı', await macSay(), 0); await ac(); olc('yarım maç görünür', await dugmeAra('Sürdür'), true); await bekle(1200); olc('sürdü', await kalan(), [501, 494]);
    // Volkan 5 oyun alır: her seferinde 501 biter; Ferhat 0 atar
    const oyunBitir = async () => { for (let g = 0; g < 14; g++) { const [a, v] = await kalan(), kim = await f.evaluate(() => document.querySelector('.is-sira h2').textContent); if (kim === 'Ferhat') { await yaz(0); await bekle(90); continue; } const h = v > 230 ? 180 : v > 170 ? v - 120 : v; await yaz(...String(h)); if (h < 19) await yaz('Enter'); await bekle(150); if (await f.$('.mc-kacinci')) { await yaz(3); await bekle(300); } if (h === v) { await bekle(200); await yaz(' '); await bekle(700); return; } await yaz(' '); await bekle(700); } };
    for (let i = 0; i < 5; i++) { await oyunBitir(); console.log('skor', await skor()); }
    await yaz(' '); await bekle(600); olc('maç sonu ekranı', await f.evaluate(() => document.querySelector('.mc-son strong')?.textContent), '0–5'); await yaz('Backspace'); await bekle(500); olc('maç sonunda geri alma', await f.evaluate(() => !!document.querySelector('.mc-son')), false);
    await oyunBitir(); await yaz(' '); await bekle(600);
    const say = () => p.evaluate(() => window.__maclar?.() ?? -1), once = await say(); await yaz('Enter', 'Enter', 'Enter'); await bekle(4000); olc('üç Enter, tek kayıt', (await say()) - once, 1); olc('ekran kapandı', await macSay(), 0); await cek('islev-son');
  },
  async bak({ bekle, cek, f }) { await bekle(4500); console.log(await f.evaluate(() => JSON.stringify([innerWidth, innerHeight, ...[...document.querySelectorAll('.ist-araclar, .ist-araclar button')].map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; })]))); await cek('bak'); },
  async gir({ bekle, cek, f, tur, ac, basla }) { await bekle(5500); await ac(); await cek('g0'); await basla(); await bekle(4000); await tur(60); await tur(45); await tur(26); await bekle(1200); await cek('g1'); await tur(180); await bekle(1500); await cek('g2'); },
  async sim({ f, bekle, cek, dugme, yaz }) {
    await bekle(5500); await dugme('#canli'); await bekle(1500); await yaz('t'); await bekle(5200); await cek('tv1');
    await f.evaluate(() => [...document.querySelectorAll('.mc-hiz button')].at(-1).click()); let fir = 0, goruldu = 0;
    for (let i = 0; i < 260; i++) { await bekle(400); const d = await f.evaluate(() => ({ son: !!document.querySelector('.mc-son'), fir: !!document.querySelector('.mc-firsat'), kart: !!document.querySelector('.mc-kart'), sonuc: !!document.querySelector('.mc-sonuc'), mac: !!document.querySelector('.t-mac') })); if (d.fir && fir++ === 0) await cek('firsat'); if (d.kart && i % 7 === 0) await cek('tvkart'); if (d.sonuc) await cek('sonuc'); if (d.mac && !goruldu) { goruldu = 1; await bekle(900); await cek('macson'); } if (d.son) break; }
    await bekle(1200); await cek('son'); await yaz('Enter'); await bekle(500); await cek('kayit'); await bekle(5000); await cek('harita');
  },
  async elle({ f, bekle, cek, yaz, tur, ac, basla }) {
    await bekle(5500); await ac(); await cek('hazirlik'); await basla(); await bekle(4500); await cek('basla');
    await tur(60); await tur(45); await tur(100); await bekle(700); await cek('yuz'); await bekle(1500); await tur(81); await tur(140); await bekle(900); await cek('yuzkirk'); await bekle(2200); await tur(26); await yaz('8'); await bekle(300); await cek('yazarken'); await yaz('Escape'); await tur(180 - 100 + 5); await tur(95); await bekle(600); await cek('bitis-oneri');
    await yaz('b'); await bekle(500); await cek('kacinci'); await yaz('2'); await bekle(3000); await cek('oyun'); await bekle(3000); await cek('ikinci-oyun');
  },
  async yuzseksen({ bekle, cek, tur, ac, basla }) { await bekle(5500); await ac(); await basla(); await bekle(4000); await tur(180); await bekle(500); await cek('s1'); await bekle(900); await cek('s2'); await bekle(1400); await cek('s3'); await bekle(1400); await cek('s4'); await bekle(3500); await cek('s5-kart'); },
};
