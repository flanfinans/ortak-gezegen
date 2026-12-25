/**
 * Semtlerdeki otellerin gerçek adları. Girdi: .yerel-veri/otel-ham.json (OpenStreetMap, otel-cek.py) ve otel-ek-ham.json (elle eklenen adlar).
 *   node scripts/istanbul/oteller.mjs → src/ortak/istanbul/oteller.json
 * Bir semtte gerçekte kaç otel bulunduysa o kadar binası oteldir (en çok oranlar.json'daki grupOtel), kalan binalar apartmandır; ikisi de kira getirir.
 * Oteller iki uca dizilir: Ferhat'ın binaları baştan, Volkan'ınkiler sondan sayılır.
 * DİKKAT: yeniden üretmek otellerin sırasını, yani kimin hangi oteli olduğunu değiştirebilir.
 */
import v8 from 'node:v8';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { icindeCok, xz } from './ortak.mjs';
import { goztepeEk } from './sinir-goztepe.mjs';
import { semtKirasiTL } from './kira-kaynak.mjs';
const oku = (y) => JSON.parse(readFileSync(y, 'utf8'));
const S = oku('src/ortak/istanbul/semtler.json').semtler, N = oku('src/ortak/istanbul/oranlar.json').grupOtel, { poly } = v8.deserialize(readFileSync('.yerel-veri/semt-sinir.v8'));
const TUR = /otel|hotel|hostel|motel|pansiyon|suit|apart|konak|konağ|butik|residence|\binn\b|palas|palace|köşk|lodge|resort/i;
const KOTU = /\d{5}|sok\b|soka[kğ]|\bcad|\bmah\b|mah\.|apartman|sitesi?$|konutlar|yurdu|yurt\b|misafirhane|öğretmenevi|muhtar|haouse|personel|\bhan[ıi]?$|airbnb|çenar|satılık|kiralık|(?<!otel )restaurant$|otopark|spor|shop|^hotel$|^otel$|^deniz$|^fatih$|^juliet$|^kosovo$|^marriott$|^hilton$|çavuşun yeri|uygulama|pekin|orduevi|polisevi|öğretmen evi|semt konağı|^pansiyon$|^apartament$|^apartments$|^guest suites$|^place f$|authentic turkish|rental|^3\. |pera26|house flats|al khaleej|cettia istambul|^plus hotel$|^sheraton$|^sofitel$|^ramada$|^crowne plaza$|^holiday inn$|^ibis hotel$|^novotel hotel and|^titanic hotel$|^büke otel$|^erzurumlu otel$|çırağan sarayı|^büyük ?ada princess|dora$|studio room|^konak$|^tulip$|^ee\b/i;
const KISA = new Set(['JW', 'CVK', 'CLK', 'MFB', 'TZL', 'NEVV', 'AHC', 'HBS', 'TRYP', 'GLK', 'VAV', 'TEM', 'BB', 'AC', 'W']), KUCUK = new Set(['by', 've', 'and', 'the', 'of', 'at', 'on', 'de', 'ibis']);
const ING = /^(inn|suites?|city|life|palace|residences?|airport|pera|istanbul|hotels?|boutique|exclusive|mia|istiklal|dinasty|pasific|vip|spa|premium|collection|imperial|princess|old|grand)$/i;
const kelime = (w, i) => {
  if (KISA.has(w) || /\d/.test(w)) return w;
  const tum = w.length > 1 && w === w.toLocaleUpperCase('tr') || (w.length > 1 && w === w.toUpperCase());
  if (!tum && !(w === w.toLocaleLowerCase('tr'))) return w;
  if (!tum && i && KUCUK.has(w)) return w;
  const d = w.replace(/İ/g, 'i'), ing = !/[ıİşŞğĞüÜöÖçÇ]/.test(w) || ING.test(d), k = ing ? d.toLowerCase() : w.toLocaleLowerCase('tr');
  return (ing ? k[0].toUpperCase() : k[0].toLocaleUpperCase('tr')) + k.slice(1);
};
const DUZELT = [[/i̇/g, 'i'], [/\bİnn\b/g, 'Inn'], [/Suıte/g, 'Suite'], [/Exclusıve/g, 'Exclusive'], [/^Mıa Mıa.*/, 'Mia Mia Suites'], [/STUDİOS/gi, 'Studios'], [/ıstanbul/gi, 'İstanbul'], [/\bistanbul\b/gi, 'İstanbul'], [/\bibis İstanbul/, 'ibis Istanbul'], [/(?<=^| )İnn(?= |$)/g, 'Inn'], [/(?<=^| )İbis/g, 'Ibis'], [/ș/g, 'ş'], [/Ș/g, 'Ş'], [/Nişantașı/g, 'Nişantaşı'], [/Yalikõy/, 'Yalıköy'], [/Bak[ıi]rkoy/g, 'Bakırköy'], [/Atakoy/g, 'Ataköy'], [/Karakoy/g, 'Karaköy'], [/Nisantasi/g, 'Nişantaşı'], [/Macka/g, 'Maçka'], [/Sisli/g, 'Şişli'], [/Umraniye/g, 'Ümraniye'], [/Kadikoy/g, 'Kadıköy'], [/Beylikduzu/g, 'Beylikdüzü'], [/Kayasehir/g, 'Kayaşehir'], [/Kurtkoy/g, 'Kurtköy'], [/Topkapi/g, 'Topkapı'], [/İstanbul Sile$/, 'Şile'], [/^Avcilar/, 'Avcılar'], [/^Taskim/, 'Taksim'], [/ &Luxury/, ' & Luxury'], [/^Goden Stay$/, 'Golden Stay']];
const temiz = (a) => { let s = a.split(/[;|]/)[0].replace(/\(.*?\)|\*+/g, '').replace(/\s*[-–,]\s*$/, '').replace(/\s+/g, ' ').trim(); s = s.split(' ').map(kelime).join(' '); for (const [r, y] of DUZELT) s = s.replace(r, y); return s; };
const TR = { ı: 'i', ş: 's', ğ: 'g', ü: 'u', ö: 'o', ç: 'c', â: 'a' };
const oz = (a) => a.replace(/[éèê]/g, 'e').replace(/[ÉÈ]/g, 'E').replace(/\bAparts\b/, 'Apart').toLocaleLowerCase('tr').replace(/[ışğüöçâ]/g, (c) => TR[c]).replace(/i̇/g, 'i').replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w && !['hotel', 'hotels', 'otel', 'oteli', 'istanbul', 'the', 'by', 'and', 've', 'butik', 'boutique', 'spa', 'suites', 'suite', 'wyndham'].includes(w)).sort().join(' ');
/** Biri ötekinin kısaltması mı (yakın iki kayıt: "Hyatt Regency" / "Hyatt Regency Ataköy") */
const altKume = (a, b) => { const [k, u] = a.length < b.length ? [a, b] : [b, a]; return k.join('').length > 4 && !GENEL.has(k.join(' ')) && k.every((w) => u.includes(w)); }, GENEL = new Set(['taksim', 'galata', 'sultanahmet', 'bosphorus', 'grand', 'golden', 'sirkeci', 'cihangir', 'laleli']);
/** Adında ya da adresinin mahallesinde semti yazan otel o semttedir (merkezi 2,5 km içindeyse); geniş kullanılan adlar sayılmaz */
const GENIS = new Set(['Taksim', 'Galata', 'Sultanahmet', 'Şişli', 'Fatih', 'Topkapı', 'Maltepe', 'Kartal', 'Pendik', 'Tuzla', 'Üsküdar', 'Eyüp', 'Esentepe', 'Yıldız', 'Çakmak', 'Fener', 'Laleli', 'Karaköy', 'Levent', 'Ataşehir', 'Gazi Mahallesi', 'Turgut Reis', 'Nişantaşı', 'Merter', 'Yeşilyurt', 'Göztepe', 'Cihangir', 'Bostancı']);
const yakin = (s, m) => Math.hypot(s.x - m[0], s.z - m[1]) < 2500, sozcuk = (metin, ad) => ` ${sadele(metin)} `.includes(` ${sadele(ad)} `), sadele = (a) => a.toLocaleLowerCase('tr').replace(/[^a-zçğıöşü0-9]+/g, ' ').trim();
const adindan = (o) => { for (const metin of [[o.ad], (o.adres ?? []).slice(0, 2)]) for (const t of metin) { const i = S.findIndex((s) => !GENIS.has(s.ad) && sozcuk(t, s.ad) && yakin(s, o.m)); if (i >= 0) return i; } };
const yer = (m) => goztepeEk(...m) ? S.findIndex((s) => s.id === 'goztepe') : poly.findIndex((p) => p.some((q) => icindeCok(q, ...m)));

const ham = oku('.yerel-veri/otel-ham.json').filter((o) => !/[^\u0000-\u024f\u2010-\u2030]/.test(o.t.name) && (o.t.tourism === 'hotel' || TUR.test(o.t.name))).map((o) => {
  const t = o.t, ad = t.name, p = (t.wikidata || t.wikipedia ? 6 : 0) + (+(String(t.stars ?? '').match(/\d/)?.[0] ?? 0)) * 1.2 + (t.brand ? 4 : 0) + (t.website || t['contact:website'] ? 2 : 0) + (t.phone || t['contact:phone'] ? 1 : 0) + (TUR.test(ad) ? 2 : -1) + (t.tourism === 'hotel' ? 1 : 0) + (o.id[0] === 'a' ? 1.5 : 0) + (ad === ad.toLowerCase() ? -1 : 0);
  return { ad, m: xz(o.lat, o.lon), p };
});
const ek = existsSync('.yerel-veri/otel-ek-ham.json') ? oku('.yerel-veri/otel-ek-ham.json').map((o) => ({ ad: o.ad, m: xz(o.lat, o.lon), p: 7, adres: o.adres })) : [];
const l = [];
for (const o of [...ek, ...ham].map((x) => ({ ...x, ad: temiz(x.ad) }))) {
  if (o.ad.length < 4 || o.ad.length > 44 || KOTU.test(o.ad)) continue;
  o.oz = oz(o.ad); o.i = adindan(o) ?? yer(o.m); if (o.i < 0 || !o.oz) continue;
  // Aynı ad: yakındaysa aynı oteldir, uzaktaysa şubedir ama adı ayırt edilmez; ikisinde de bir kez
  const kk = o.oz.split(' '), e = l.find((q) => q.oz === o.oz || (Math.hypot(q.m[0] - o.m[0], q.m[1] - o.m[1]) < 450 && altKume(q.oz.split(' '), kk))); if (e) { e.p = Math.max(e.p, o.p); if (e.ad.length < 12 && o.ad.length > e.ad.length && o.i === e.i) e.ad = o.ad; continue; }
  l.push(o);
}
const dizi = S.map((s, i) => { const n = N[s.grup], k = l.filter((o) => o.i === i).sort((a, b) => b.p - a.p || a.ad.localeCompare(b.ad, 'tr')).slice(0, n), d = Array(n).fill(null); k.forEach((o, j) => { d[j % 2 ? n - 1 - (j >> 1) : j >> 1] = o.ad; }); return d; });
writeFileSync('src/ortak/istanbul/oteller.json', '{\n"aciklama":"scripts/istanbul/oteller.mjs üretir; elle değiştirme. Sıra bina numarasıdır; null: apartman. Veri © OpenStreetMap katkıcıları (ODbL).",\n"oteller":{\n' + dizi.map((d, i) => `${JSON.stringify(S[i].id)}:${JSON.stringify(d)}`).join(',\n') + '\n}\n}\n');
// Kuralların okuduğu iki sayı semtler.json'a yazılır: otel (gerçek otel sayısı) ve kira (konut kirası, ₺/m² · ay). semtler.mjs çalışırsa ardından bu da çalışmalı
const satirlar = readFileSync('src/ortak/istanbul/semtler.json', 'utf8').split('\n').map((x) => { const m = /^(\{"id":"[^"]+".*"grup":\d.*\})(,?)$/.exec(x); if (!m) return x; const o = JSON.parse(m[1]), { otel: _, kira: __, x: X, z: Z, ...r } = o; return JSON.stringify({ ...r, otel: dizi[S.findIndex((s) => s.id === o.id)].filter(Boolean).length, kira: semtKirasiTL(o), x: X, z: Z }) + m[2]; });
writeFileSync('src/ortak/istanbul/semtler.json', satirlar.join('\n'));
const say = dizi.flat(); console.log({ havuz: l.length, bina: say.length, otel: say.filter(Boolean).length, apartman: say.filter((x) => !x).length, otelsizSemt: dizi.filter((d) => !d.some(Boolean)).length });
