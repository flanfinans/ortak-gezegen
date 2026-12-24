/**
 * testler/istanbul-vektorler.json üretir: rastgele ama sabit tohumlu oyunlar (girdi) + kurallar.ts'nin tam çıktısı (beklenen).
 * Python karşılığı (ev-sahibi/istanbul_kurallar.py) aynı girdilerden birebir aynı sonucu üretmek zorundadır.
 *   node scripts/istanbul-vektor.mjs
 * Kurallar bilerek değişince yeniden çalıştır.
 */
import * as esbuild from 'esbuild';
import { mkdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

await mkdir('.yerel-arac/test', { recursive: true });
await esbuild.build({ entryPoints: ['testler/dokum-uret.ts'], bundle: true, format: 'esm', platform: 'node', outfile: '.yerel-arac/test/kurallar-vektor.mjs', logLevel: 'warning' });
const K = await import(pathToFileURL(resolve('.yerel-arac/test/kurallar-vektor.mjs')).href);

// 24 semtlik örnek liste (gruplara göre 5,5,5,5,4) ve 3 simge
const semtler = [1, 2, 3, 4, 5].flatMap((g) => K.SEMTLER.filter((s) => s.grup === g).slice(0, g === 5 ? 4 : 5).map((s) => ({ id: s.id, ad: s.ad, ilce: s.ilce, grup: s.grup })));
const simgeler = K.SIMGELER.slice(0, 3).map((s) => ({ id: s.id, ad: s.ad }));
const oranlar = { ...K.ORANLAR, baslangic: '2027-01-01T00:00:00+03:00' };

let tohum = 2027;
const r = (n) => { tohum = (tohum * 48271) % 2147483647; return tohum % n; };
const sec = (l) => l[r(l.length)];
const karistir = (l) => { const k = [...l]; for (let i = k.length - 1; i > 0; i--) { const j = r(i + 1); [k[i], k[j]] = [k[j], k[i]]; } return k; };
const TEMEL = Date.parse('2027-01-01T00:00:00Z');
/** Zamanlar farklı biçimlerde yazılır: Z, +03:00, mikrosaniyeli +00:00 */
const iso = (dk, bicim = r(3)) => {
  const t = TEMEL + Math.round(dk * 60_000);
  if (bicim === 1) return new Date(t + 3 * 3_600_000).toISOString().replace('Z', '+03:00');
  if (bicim === 2) return new Date(t).toISOString().replace('Z', String(r(1000)).padStart(3, '0') + '+00:00');
  return new Date(t).toISOString();
};

/** Anlık düello için otel çifti: çoğunlukla aynı gruptan */
const ciftSec = (f, v) => { const l = f.flatMap((a) => v.filter((b) => b.grup === a.grup).map((b) => ({ a: a.id, b: b.id }))); return l.length && r(8) ? sec(l) : { a: sec(semtler).id, b: sec(semtler).id }; };

function oyunKur(no) {
  const oran = no % 7 === 3 ? { ...oranlar, baslangicBakiyesi: 300 } : oranlar;
  const g = { maclar: [], seriler: [{ id: 's1', no: 1, oyuncu1: 'Ferhat', oyuncu2: 'Volkan' }], hamleler: [], olaylar: [] };
  const denemeler = [];
  let dk = -200, seri = 1, hid = 0;
  const skor = { ferhat: 0, volkan: 0 };
  const hesap = () => K.hesapla(g, semtler, simgeler, oran);
  const hamle = (tur, kim, ek = {}) => {
    const h = { tur, kim, zaman: iso(dk), ...ek };
    dk += 1;
    if (denemeler.length < 6 && r(5) === 0) denemeler.push({ hamleSayisi: g.hamleler.length, macSayisi: g.maclar.length, seriSayisi: g.seriler.length, hamle: h, neden: K.hamleDene(g, h, semtler, simgeler, oran) });
    g.hamleler.push({ id: ++hid, ...h });
  };
  const adim = 8 + r(20);
  for (let i = 0; i < adim; i++) {
    if (i === 1) dk = 600; // ilk maçlar oyun başlamadan önce
    if (r(3) === 0) {
      const kim = sec(['ferhat', 'volkan']), s = K.duelloSecenekleri(hesap(), kim, semtler);
      if (s.length && r(6)) { const x = sec(s); hamle('duello', kim, { semt: x.istenen, konan: sec(x.konabilir) }); }
      else hamle('duello', kim, { semt: sec(semtler).id, konan: r(8) ? sec(semtler).id : 'yok' });
      if (r(8) === 0) hamle('duello-geri', sec(['ferhat', 'volkan']));
      const y = hesap(), hk = y.duello && K.rakip(y.duello.meydanOkuyan); if (hk && y.ekler[hk].duelloRed && r(3)) hamle('duello-red', hk);
    }
    const kazanan = sec(['ferhat', 'volkan']), konuk = r(15) === 0;
    const bas = dk, bit = dk + 18 + r(20); dk = bit;
    const k = r(5), o1 = r(2) ? 'Ferhat' : 'Volkan', o2 = konuk ? 'Ali' : o1 === 'Ferhat' ? 'Volkan' : 'Ferhat';
    const kAd = konuk ? o1 : kazanan === 'ferhat' ? 'Ferhat' : 'Volkan';
    const basIso = iso(bas, 0), kNo = kAd === o1 ? 1 : 2, q0 = k >= 3 && r(2) ? [...Array(3).fill([kNo, 3 - kNo]).flat(), ...karistir([kNo, ...Array(k - 3).fill(3 - kNo)])] : karistir([...Array(4).fill(kNo), ...Array(k).fill(3 - kNo)]), oyunlar = [...q0, kNo];
    const dd = hesap(), sahipli = (t) => semtler.filter((x) => dd.semtler[x.id].sahip === t);
    if (r(3)) { // döküm: çoğu geçerli, bazısı bozuk ya da oyun sırasına uymuyor
      const f = []; for (let q = r(4); q > 0; q--) f.push(r(2) ? { o: r(9), t: 'kira' } : { o: sec([6, 8, r(9)]), t: 'duello', ...ciftSec(sahipli('ferhat'), sahipli('volkan')) });
      const veri = K.dokumUret(r(12) ? oyunlar : karistir(oyunlar), r, { ...(f.length ? { f } : {}), ...(r(2) ? { i: { ferhat: r(3), volkan: r(3) } } : {}) });
      if (r(12) === 0) veri.l[0][2] = 179;
      g.hamleler.push({ id: ++hid, tur: 'dokum', kim: sec(['ferhat', 'volkan']), zaman: iso(bit + 1), baslangic: basIso, veri });
    }
    if (r(3) === 0) g.hamleler.push({ id: ++hid, tur: 'ilk-oyun', kim: sec(['ferhat', 'volkan']), zaman: iso(bas + 3), baslangic: basIso });
    if (r(20) === 0) g.hamleler.push({ id: ++hid, tur: 'duello', kim: sec(['ferhat', 'volkan']), zaman: iso(bas + 5), semt: sec(semtler).id, konan: sec(semtler).id });
    g.maclar.push({ id: `m${no}-${i}`, seriId: konuk ? null : `s${seri}`, oyuncu1: o1, oyuncu2: o2, skor1: kAd === o1 ? 5 : k, skor2: kAd === o1 ? k : 5, kazanan: kAd, baslangic: basIso, bitis: iso(bit), silindi: false, ...(r(10) ? { oyunlar } : {}) });
    dk += 2 + r(30) + (r(6) ? 0 : r(16 * 1440)); // arada günler geçer: süreli etkiler biter, ay döner
    if (r(4) === 0) g.olaylar.push({ id: g.olaylar.length + 1, zaman: iso(dk), boy: r(2) ? 'buyuk' : 'kucuk', tur: r(12) ? sec(K.SEHIR_OLAY_TURLERI) : 'bilinmeyen', baslik: 'örnek', kaynak: 'örnek', semtler: r(12) ? karistir(semtler).slice(0, 1 + r(6)).map((s) => s.id) : ['yok'], yuzde: r(12) ? 50 + r(151) : 250, ornek: true });
    if (r(5) === 0) hamle('duello-red', sec(['ferhat', 'volkan']));
    if (r(14) === 0) hamle('ilk-oyun', 'volkan', { baslangic: basIso }); // geç kalmış kayıt
    if (!konuk && ++skor[kazanan] >= 5) { seri++; skor.ferhat = skor.volkan = 0; g.seriler.push({ id: `s${seri}`, no: seri, oyuncu1: 'Ferhat', oyuncu2: 'Volkan' }); }
    // bırakılan maç ve süren kilit
    if (r(10) === 0) { const b = iso(dk, 0); hamle('ilk-oyun', sec(['ferhat', 'volkan']), { baslangic: b }); if (r(2)) hamle('mac-birakildi', sec(['ferhat', 'volkan']), { baslangic: b }); else if (r(2)) dk += 400; }
    for (let n = 0; n < 2; n++) {
      const d = hesap();
      if (!d.haklar.length || !r(4)) break;
      const hak = sec(d.haklar);
      const kim = r(12) ? hak.kim : K.rakip(hak.kim);
      if (hak.tur === 'simge') hamle('simge', kim, { hedef: r(8) ? hak.seriId : 'yok', semt: r(8) ? sec(simgeler).id : 'yok' });
      else {
        const s = K.odulSecenekleri(d, hak, semtler, oran);
        if (s.oteller.length && (r(2) || !s.semtler.length)) hamle('otel', kim, { hedef: hak.macId, semt: sec(s.oteller).id });
        else if (s.semtler.length) hamle('semt', kim, { hedef: hak.macId, semt: r(8) ? sec(s.semtler) : sec(semtler).id }); // bazen dolu ya da yanlış gruptan
      }
    }
    // rastgele (çoğu geçersiz) kayıtlar
    if (r(6) === 0) {
      const tur = sec(['semt', 'otel', 'simge', 'semt', 'otel', 'kart', 'bilinmeyen']);
      const hedef = r(4) === 0 ? 'yok' : tur === 'simge' ? `s${1 + r(seri)}` : sec(g.maclar).id;
      hamle(tur, sec(['ferhat', 'volkan']), { hedef, semt: tur === 'simge' ? sec(simgeler).id : r(10) ? sec(semtler).id : 'yok' });
    }
    if (r(25) === 0) g.hamleler.push({ id: ++hid, tur: 'semt', kim: 'ferhat', zaman: 'bozuk' });
  }
  for (const m of g.maclar) if (r(9) === 0) m.silindi = true;
  if (no % 5 === 2) { const m = g.maclar[no % g.maclar.length]; g.maclar.push({ ...m, id: `${m.id}-b`, ...(no % 2 ? { bitis: new Date(Date.parse(m.bitis) + 9000).toISOString() } : {}), silindi: no % 4 === 3 }); } // iki kez yazılmış maç
  return { g, oran, denemeler, son: dk };
}

const vakalar = [];
const nedenler = new Set();
for (let no = 0; no < 44; no++) {
  const { g, oran, denemeler, son } = oyunKur(no);
  // denemeler, o andaki kayıtların tamamı üzerinde yeniden hesaplanır (silmeler dahil son hal)
  const den = denemeler.map((x) => {
    const girdi = { maclar: g.maclar.slice(0, x.macSayisi), seriler: g.seriler.slice(0, x.seriSayisi), hamleler: g.hamleler.slice(0, x.hamleSayisi), olaylar: g.olaylar };
    const neden = K.hamleDene(girdi, x.hamle, semtler, simgeler, oran);
    return { macSayisi: x.macSayisi, seriSayisi: x.seriSayisi, hamleSayisi: x.hamleSayisi, hamle: x.hamle, neden };
  });
  const girdi = { maclar: karistir(g.maclar), seriler: g.seriler, hamleler: g.hamleler, olaylar: karistir(g.olaylar) };
  if (no % 3) girdi.simdi = TEMEL + Math.round(son * 60_000) + r(40) * 86_400_000;
  const beklenen = K.hesapla(girdi, semtler, simgeler, oran);
  for (const x of beklenen.reddedilen) nedenler.add(x.neden);
  for (const x of den) if (x.neden) nedenler.add(x.neden);
  vakalar.push({
    ad: `oyun-${no + 1}`, ...(oran === oranlar ? {} : { oranlar: oran }), girdi, sirali: { maclar: g.maclar.map((m) => m.id) }, denemeler: den, beklenen,
    secenekler: beklenen.haklar.filter((h) => h.tur === 'odul').slice(0, 3).map((h) => ({ hak: h, sonuc: K.odulSecenekleri(beklenen, h, semtler, oran) })),
    duello: { ferhat: K.duelloSecenekleri(beklenen, 'ferhat', semtler), volkan: K.duelloSecenekleri(beklenen, 'volkan', semtler) },
    deger: { ferhat: K.sehirDegeri(beklenen, 'ferhat', semtler, oran), volkan: K.sehirDegeri(beklenen, 'volkan', semtler, oran) },
    kira: { ferhat: K.kiraToplami(beklenen, 'ferhat', semtler, oran), volkan: K.kiraToplami(beklenen, 'volkan', semtler, oran) },
  });
}
// girdi.maclar karışık yazılır; denemeler eklenme sırasına göre keser (sirali.maclar)
const satir = vakalar.map((v) => JSON.stringify(v)).join(',\n');
await writeFile('testler/istanbul-vektorler.json', `{"aciklama":"scripts/istanbul-vektor.mjs üretir; elle değiştirme.","oranlar":${JSON.stringify(oranlar)},\n"semtler":${JSON.stringify(semtler)},\n"simgeler":${JSON.stringify(simgeler)},\n"redMetni":${JSON.stringify(K.RED_METNI)},\n"vakalar":[\n${satir}\n]}\n`);
const olay = {};
for (const v of vakalar) for (const x of v.beklenen.olaylar) olay[x.tur] = (olay[x.tur] ?? 0) + 1;
console.log(`${vakalar.length} oyun, ${vakalar.reduce((a, v) => a + v.girdi.maclar.length, 0)} maç, ${vakalar.reduce((a, v) => a + v.girdi.hamleler.length, 0)} hamle`);
console.log('olaylar', JSON.stringify(olay));
console.log('red nedenleri', [...nedenler].sort().join(', '));
