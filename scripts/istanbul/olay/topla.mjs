/**
 * Günlük toplama: gerçek İstanbul havası + süzgeçten geçen şehir olayları. Günde bir kez çalışacak biçimde yazıldı; zamanlaması kurulmadı.
 *   node scripts/istanbul/olay/topla.mjs            → .yerel-arac/olay/hava.json ve olaylar.json
 *   node scripts/istanbul/olay/topla.mjs --kuru     → yalnız ekrana yazar
 *   node scripts/istanbul/olay/topla.mjs --ornek    → ağa çıkmaz, ornek/ dosyalarını okur; her olayda "örnek" yazar
 * Hiçbir panele, veritabanına ya da kişiye bir şey göndermez. Kişisel bilgi taşımaz: istekte yalnız İstanbul'un koordinatı vardır.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { havadanOlay, kalipla } from './kalip.mjs';
import { taze, yasakNedeni } from './suzgec.mjs';
/** Depo kökü: betiğin yeri; paketlenmiş sınamada çalışma klasörü */
const KOK = [new URL('../../../', import.meta.url), pathToFileURL(`${process.cwd()}/`)].find((k) => existsSync(new URL('src/ortak/istanbul/semtler.json', k))), BURASI = new URL('scripts/istanbul/olay/', KOK), oku = (y) => JSON.parse(readFileSync(new URL(y, KOK), 'utf8')), GUN = 86_400_000, IST = 3 * 3_600_000;
export const SEMTLER = oku('src/ortak/istanbul/semtler.json').semtler, KAYNAK = JSON.parse(readFileSync(new URL('kaynaklar.json', BURASI), 'utf8')), O = oku('src/ortak/istanbul/oranlar.json').olaylar;
const ALANLAR = 'cloud_cover,rain,showers,snowfall,snow_depth,visibility,wind_speed_10m,wind_direction_10m,temperature_2m';
export const havaAdresi = (k = KAYNAK.hava) => `${k.adres}?latitude=41.045&longitude=29.015&hourly=${ALANLAR}&timeformat=unixtime&timezone=UTC&past_days=1&forecast_days=3`;

/** Kaynağın yanıtından HavaDTO; eksik ya da bozuk saat atlanır */
export function havaCevir(c, simdi, ad = KAYNAK.hava.ad) {
  const h = c?.hourly; if (!Array.isArray(h?.time)) throw new Error('Hava yanıtı beklenen biçimde değil.');
  const al = (k, i) => { const v = h[k]?.[i]; return typeof v === 'number' && Number.isFinite(v) ? v : null; }, saatler = [];
  h.time.forEach((t, i) => { const bulut = al('cloud_cover', i), ruzgar = al('wind_speed_10m', i), derece = al('temperature_2m', i); if (typeof t !== 'number' || bulut === null || ruzgar === null || derece === null) return; saatler.push({ t: t * 1000, bulut, yagmur: Math.max(0, (al('rain', i) ?? 0) + (al('showers', i) ?? 0)), kar: Math.max(0, al('snowfall', i) ?? 0), yerdeKar: Math.max(0, (al('snow_depth', i) ?? 0) * 100), gorus: al('visibility', i) ?? 20000, ruzgar, yon: ((al('wind_direction_10m', i) ?? 0) + 360) % 360, derece }); });
  if (saatler.length < 12) throw new Error('Hava yanıtında yeterli saat yok.');
  return { kaynak: ad, alinma: simdi, saatler: saatler.slice(-96) };
}
/** RSS maddeleri: [{ metin, an }] (bağımlılık yok; yalnız başlık, özet ve tarih okunur) */
export function rssOku(xml) {
  const parca = (s, a) => (s.match(new RegExp(`<${a}[^>]*>([\\s\\S]*?)</${a}>`, 'i'))?.[1] ?? '').replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]*>/g, ' ');
  return [...String(xml).matchAll(/<item[\s>][\s\S]*?<\/item>/gi)].slice(0, 200).map(([s]) => ({ metin: `${parca(s, 'title')} . ${parca(s, 'description')}`, an: Date.parse(parca(s, 'pubDate').trim()) }));
}
const gunu = (t) => Math.floor((t + IST) / GUN);
/** Adaylardan en çok bir olay: haftada bir büyük, günde bir küçük. onceki: daha önce kayda geçenler */
export function sec(adaylar, onceki, simdi) {
  const buyukVar = onceki.some((x) => x.boy === 'buyuk' && simdi - Date.parse(x.zaman) < O.buyukAraGun * GUN), kucukVar = onceki.filter((x) => x.boy === 'kucuk' && gunu(Date.parse(x.zaman)) === gunu(simdi)).length >= O.kucukGunde;
  const yeni = adaylar.filter((a) => !onceki.some((x) => x.tur === a.tur && x.baslik === a.baslik && simdi - Date.parse(x.zaman) < O.sureGun * GUN)); // aynı olay etkisi sürerken yeniden yazılmaz
  const b = buyukVar ? [] : yeni.filter((a) => a.boy === 'buyuk').slice(0, 1), k = kucukVar ? [] : yeni.filter((a) => a.boy === 'kucuk').slice(0, 1); return [...b, ...k];
}
export const gecerli = (a) => a.semtler.length > 0 && a.semtler.length <= O.semtSiniri && a.semtler.every((s) => SEMTLER.some((x) => x.id === s)) && a.yuzde >= O.enAz && a.yuzde <= O.enCok;
/** Bütün iş, ağdan bağımsız: hava yanıtı + haber listeleri → { hava, olaylar, gunluk } */
export function isle({ hava, haberler }, onceki, simdi, ornek = false) {
  const gunluk = { okunan: 0, yasak: {}, bayat: 0, kalipsiz: 0 }, adaylar = [], w = hava ? havadanOlay(hava, simdi) : null;
  if (w) adaylar.push({ ...w, kaynak: hava.kaynak, adres: KAYNAK.hava.site });
  for (const k of haberler) for (const h of k.maddeler) { gunluk.okunan++; if (!taze(h.an, simdi)) { gunluk.bayat++; continue; } const y = yasakNedeni(h.metin); if (y) { gunluk.yasak[y] = (gunluk.yasak[y] ?? 0) + 1; continue; } const o = kalipla(h.metin, SEMTLER); if (!o) { gunluk.kalipsiz++; continue; } adaylar.push({ ...o, kaynak: k.ad, adres: k.site }); }
  const yeni = sec(adaylar.filter(gecerli), onceki, simdi), no = onceki.reduce((a, x) => Math.max(a, x.id), 0);
  return { hava, gunluk, olaylar: yeni.map((a, i) => ({ id: no + 1 + i, zaman: new Date(simdi).toISOString(), ...a, ...(ornek ? { ornek: true, baslik: `Örnek: ${a.baslik}`, kaynak: 'örnek veri', adres: null } : {}) })) };
}

async function agdan(adres, tur) {
  const c = await fetch(adres, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; gunluk-okuma/1.0)' }, signal: AbortSignal.timeout(20_000), redirect: 'follow' }); if (!c.ok) throw new Error(`${new URL(adres).host} ${c.status}`);
  const m = await c.text(); if (m.length > 4e6) throw new Error('Yanıt çok büyük.'); return tur === 'json' ? JSON.parse(m) : m;
}
async function ana() {
  if (!process.argv.includes('--ornek') && !process.argv.includes('--canli')) { console.log('Ağa çıkılmadı. Örnek veri için --ornek, gerçek kaynaklar için --canli yaz (kaydetmeden bakmak: --kuru).'); return; }
  const ornek = process.argv.includes('--ornek'), kuru = process.argv.includes('--kuru'), yer = new URL('.yerel-arac/olay/', KOK), dosya = (a) => new URL(ornek ? `ornek-${a}` : a, yer), simdi = Date.now();
  const onceki = existsSync(dosya('olaylar.json')) ? JSON.parse(readFileSync(dosya('olaylar.json'), 'utf8')) : []; let hava = null; const haberler = [];
  if (ornek) { const o = JSON.parse(readFileSync(new URL('ornek/hava.json', BURASI), 'utf8')), t0 = Math.floor(simdi / 3.6e6) * 3600 - 24 * 3600; o.hourly.time = o.hourly.cloud_cover.map((_, i) => t0 + i * 3600); hava = havaCevir(o, simdi, 'örnek veri'); haberler.push({ ad: 'örnek veri', site: null, maddeler: rssOku(readFileSync(new URL('ornek/haber.xml', BURASI), 'utf8')).map((h) => ({ ...h, an: simdi - 3.6e6 })) }); }
  else {
    try { if (KAYNAK.hava.acik) hava = havaCevir(await agdan(havaAdresi(), 'json'), simdi); } catch (e) { console.error('Hava alınamadı:', e.message); }
    for (const k of KAYNAK.haberler) if (k.acik) try { haberler.push({ ad: k.ad, site: k.site, maddeler: rssOku(await agdan(k.adres, 'metin')) }); } catch (e) { console.error(`${k.ad} okunamadı:`, e.message); }
  }
  const s = isle({ hava, haberler }, onceki, simdi, ornek); console.log(JSON.stringify({ hava: s.hava ? `${s.hava.saatler.length} saat` : 'yok', yeniOlay: s.olaylar, ...s.gunluk }, null, 1)); if (kuru) return;
  mkdirSync(yer, { recursive: true }); const yaz = (a, v) => { const g = new URL(`${a}.yeni`, yer); writeFileSync(g, JSON.stringify(v)); renameSync(g, dosya(a)); };
  if (s.hava) yaz('hava.json', s.hava); if (s.olaylar.length) yaz('olaylar.json', [...onceki, ...s.olaylar]);
}
// Yalnız bu dosya adıyla doğrudan çalıştırılınca başlar: bir pakete (sınama gibi) girince kendiliğinden ağa çıkmasın
if (process.argv[1] === fileURLToPath(import.meta.url) && /[\\/]topla\.mjs$/.test(process.argv[1])) await ana();
