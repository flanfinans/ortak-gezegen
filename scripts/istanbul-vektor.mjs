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

// Birbirine bitişik 30 semtlik örnek (Sarıyer'den başlayarak; bütün gruplar var), uzakta kopuk 2 semt ve 8 yapı
const once = ['sariyer'], S = new Map(K.SEMTLER.map((x) => [x.id, x])); for (const id of once) { if (once.length >= 30) break; for (const k of K.KOMSU[id]) if (!once.includes(k) && once.length < 30) once.push(k); }
const semtler = [...once, ...K.SEMTLER.filter((x) => x.ilce === 'Adalar').slice(0, 2).map((x) => x.id)].map((id) => ({ id, ad: S.get(id).ad, ilce: S.get(id).ilce, grup: S.get(id).grup, otel: S.get(id).otel, kira: S.get(id).kira }));
if (new Set(semtler.map((x) => x.grup)).size < 5) throw new Error('örnekte eksik grup var');
const simgeler = ['kopru', 'muze', 'otel', 'diger', 'ibadet'].flatMap((t) => K.SIMGELER.filter((x) => x.tur === t).slice(0, t === 'ibadet' ? 1 : 2)).map((x) => ({ id: x.id, ad: x.ad, tur: x.tur }));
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

function oyunKur(no) {
  const oran = no % 7 === 3 ? { ...oranlar, baslangicBakiyesi: 9000, apartmanKira: { ...oranlar.apartmanKira, baslangic: '2027-01-04T00:00:00+03:00' } } : oranlar;
  const g = { maclar: [], seriler: [{ id: 's1', no: 1, oyuncu1: 'Ferhat', oyuncu2: 'Volkan' }], hamleler: [], olaylar: [] };
  const denemeler = [];
  let dk = -400, seri = 1, hid = 0;
  const skor = { ferhat: 0, volkan: 0 }, IKI = ['ferhat', 'volkan'];
  const hesap = (ek = {}) => K.hesapla({ ...g, ...ek }, semtler, simgeler, oran), yer = () => sec(semtler).id;
  const hamle = (tur, kim, ek = {}) => {
    const h = { tur, kim, zaman: iso(dk), ...ek };
    dk += 1;
    if (denemeler.length < 7 && r(5) === 0) denemeler.push({ hamleSayisi: g.hamleler.length, macSayisi: g.maclar.length, seriSayisi: g.seriler.length, hamle: h, neden: K.hamleDene(g, h, semtler, simgeler, oran) });
    g.hamleler.push({ id: ++hid, ...h });
  };
  const adim = 8 + r(16);
  for (let i = 0; i < adim; i++) {
    if (i === 2) dk = 600; // ilk maçlar oyun başlamadan önce
    if (i === 2 && r(3)) hamle('eski-sonuc', sec(IKI), { veri: { n: 1 + r(3), f: r(15), v: r(5), d: 100, o: r(2), ...(r(4) === 0 ? { s: 's1', f: r(6), v: r(4) } : {}) } });
    if (i >= 2 && r(8) === 0) hamle(sec(['eski-sonuc', 'eski-sonuc-sil', 'eski-odendi']), sec(IKI), { hedef: String(1 + r(hid + 1)), veri: { n: r(4), f: r(4), v: r(4), d: 100, o: r(2), ...(r(3) ? {} : { s: 'yeni' }) } });
    if (i === 2 && r(9)) { const f = yer(); hamle('ev-sec', 'ferhat', { semt: f, konan: r(12) ? yer() : f }); if (r(3) === 0) hamle('ev-sec', 'volkan', { konan: yer() }); if (r(3) === 0) hamle('ev-sec', 'ferhat', { semt: r(8) ? yer() : 'yok', ...(r(2) ? { konan: yer() } : {}) }); }
    if (r(14) === 0) hamle('ev-sec', sec(IKI), r(2) ? { semt: yer() } : { konan: yer() });
    const kazanan = sec(IKI), konuk = r(15) === 0;
    const bas = dk, bit = dk + 18 + r(20); dk = bit;
    const k = r(5), o1 = r(2) ? 'Ferhat' : 'Volkan', o2 = konuk ? 'Ali' : o1 === 'Ferhat' ? 'Volkan' : 'Ferhat';
    const kAd = konuk ? o1 : kazanan === 'ferhat' ? 'Ferhat' : 'Volkan';
    const basIso = iso(bas, 0), kNo = kAd === o1 ? 1 : 2, oyunlar = [...karistir([...Array(4).fill(kNo), ...Array(k).fill(3 - kNo)]), kNo];
    if (r(5)) { // döküm: çoğu geçerli, bazısı bozuk ya da oyun sırasına uymuyor; bir kısmı eski sürümden (m yok)
      let m;
      if (r(6)) {
        const dd = hesap({ canli: basIso, simdi: TEMEL + bas * 60_000 }), b = dd.bas, t = [], elde = (q) => semtler.filter((x) => dd.semtler[x.id][q] && (r(9) === 0 || !K.evMi(dd, x.id)));
        for (const q of IKI) for (let n = r(3) + (r(9) === 0 ? 1 : 0); n > 0; n--) { const a = r(9) ? sec([...elde(K.rakip(q)), semtler[0]]).id : yer(), v = elde(q); t.push({ k: q, o: r(5), a, b: r(4) && v.length ? sec(v).id : null, ...(r(3) === 0 ? { r: 1 + r(2) } : {}) }); }
        m = { ...(b?.buyuk && r(5) ? { y: r(9) ? b.buyuk : 'yok' } : {}), ...(r(4) === 0 ? { i: 1 } : {}), ...(t.length ? { t: karistir(t) } : {}) };
      }
      const f = []; if (!m) for (let q = r(3); q > 0; q--) f.push(r(2) ? { o: r(9), t: 'kira' } : { o: r(9), t: 'duello', a: yer(), b: yer() });
      const veri = K.dokumUret(r(12) ? oyunlar : karistir(oyunlar), r, { ...(m ? { m, ozel: true } : {}), ...(f.length ? { f } : {}), ...(r(2) ? { i: { ferhat: r(3), volkan: r(3) } } : {}) });
      if (r(5) === 0) { const z = veri.l[0]; if (z.length > 6) { const p = z[5]; z[0] = 3 - z[0]; veri.d = [[0, 0]]; if (r(5) === 0) veri.d.push([0, 0]); void p; } } // başlayan yanlış yazılmış, ilk turdan önce sıra çevrilmiş
      if (r(16) === 0) veri.l[0][2] = 179; if (r(20) === 0 && veri.m) veri.m.t = [{ k: 'ferhat', o: 9, a: 'x', b: null }];
      g.hamleler.push({ id: ++hid, tur: 'dokum', kim: sec(IKI), zaman: iso(bit + 1), baslangic: basIso, veri });
    }
    if (r(3) === 0) g.hamleler.push({ id: ++hid, tur: 'ilk-oyun', kim: sec(IKI), zaman: iso(bas + 3), baslangic: basIso });
    if (r(12) === 0) g.hamleler.push({ id: ++hid, tur: 'al', kim: sec(IKI), zaman: iso(bas + 5), semt: yer(), hedef: '1' });
    g.maclar.push({ id: `m${no}-${i}`, seriId: konuk ? null : `s${seri}`, oyuncu1: o1, oyuncu2: o2, skor1: kAd === o1 ? 5 : k, skor2: kAd === o1 ? k : 5, kazanan: kAd, baslangic: basIso, bitis: iso(bit), silindi: false, ...(r(10) ? { oyunlar } : {}) });
    dk += 2 + r(30) + (r(3) ? 0 : r(16 * 1440)); // arada günler geçer: kira işler, süreli etkiler biter, ay döner
    if (r(4) === 0) g.olaylar.push({ id: g.olaylar.length + 1, zaman: iso(dk), boy: r(2) ? 'buyuk' : 'kucuk', tur: r(12) ? sec(K.SEHIR_OLAY_TURLERI) : 'bilinmeyen', baslik: 'örnek', kaynak: 'örnek', semtler: r(12) ? karistir(semtler).slice(0, 1 + r(6)).map((s) => s.id) : ['yok'], yuzde: r(12) ? 50 + r(151) : 250, ornek: true });
    if (r(10) === 0) hamle(sec(['duello-red', 'semt', 'otel', 'duello', 'duello-geri']), sec(IKI), { semt: yer(), konan: yer(), hedef: `m${no}-${i}` }); // eski sürümün kayıtları
    if (r(14) === 0) hamle('ilk-oyun', 'volkan', { baslangic: basIso }); // geç kalmış kayıt
    if (!konuk && ++skor[kazanan] >= 5) { seri++; skor.ferhat = skor.volkan = 0; g.seriler.push({ id: `s${seri}`, no: seri, oyuncu1: 'Ferhat', oyuncu2: 'Volkan', olusturmaZamani: iso(dk) }); }
    if (r(10) === 0) { const b = iso(dk, 0); hamle('ilk-oyun', sec(IKI), { baslangic: b }); if (r(2)) hamle('mac-birakildi', sec(IKI), { baslangic: b }); else if (r(2)) dk += 400; } // bırakılan maç ve süren kilit
    for (const h of hesap().haklar) if (r(3)) { const kim = r(12) ? h.kim : K.rakip(h.kim); if (h.tur === 'simge') hamle('simge', kim, { hedef: r(8) ? h.seriId : 'yok', semt: r(8) ? sec(simgeler).id : 'yok' }); else hamle('big-fish', kim, { hedef: r(9) ? h.macId : 'yok', semt: r(6) ? sec([...K.bigFishSemtleri(hesap(), h.kim, semtler, oran), semtler[0].id]) : yer() }); }
    for (let n = r(7); n > 0; n--) { // satın alma: çoğu geçerli
      const d = hesap({ simdi: TEMEL + dk * 60_000 }), kim = sec(IKI), l = K.alinabilir(d, kim, semtler, oran); if (!l.length && r(4)) break; const x = S.get(r(10) && l.length ? sec(l) : yer()), cok = Math.max(1, Math.min(K.bosOtel(d, x, oran), Math.floor(d.bakiye[kim] / K.otelFiyati(x, oran)))); hamle('al', kim, { semt: x.id, hedef: String(r(12) ? 1 + r(cok) : r(14)) });
      if (r(7) === 0) { if (r(4) === 0) dk += 9 + r(3); hamle('al-geri', r(9) ? kim : K.rakip(kim), { hedef: String(r(9) ? hid : r(hid)) }); }
    }
    if (r(6) === 0) hamle(sec(['simge', 'big-fish', 'kart', 'bilinmeyen', 'al', 'al-geri']), sec(IKI), { hedef: r(4) === 0 ? 'yok' : r(2) ? `s${1 + r(seri)}` : sec(g.maclar).id, semt: r(2) ? sec(simgeler).id : r(10) ? yer() : 'yok' }); // rastgele (çoğu geçersiz)
    if (r(25) === 0) g.hamleler.push({ id: ++hid, tur: 'semt', kim: 'ferhat', zaman: 'bozuk' });
  }
  for (const m of g.maclar) if (r(12) === 0) m.silindi = true;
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
  if (no % 4 === 1) girdi.canli = new Date(TEMEL + Math.round(son * 60_000) + 60_000).toISOString();
  const beklenen = K.hesapla(girdi, semtler, simgeler, oran);
  for (const x of beklenen.reddedilen) nedenler.add(x.neden);
  for (const x of den) if (x.neden) nedenler.add(x.neden);
  vakalar.push({
    ad: `oyun-${no + 1}`, ...(oran === oranlar ? {} : { oranlar: oran }), girdi, sirali: { maclar: g.maclar.map((m) => m.id) }, denemeler: den, beklenen,
    alinabilir: { ferhat: K.alinabilir(beklenen, 'ferhat', semtler, oran), volkan: K.alinabilir(beklenen, 'volkan', semtler, oran) }, bigFish: { ferhat: K.bigFishSemtleri(beklenen, 'ferhat', semtler, oran), volkan: K.bigFishSemtleri(beklenen, 'volkan', semtler, oran) },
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
