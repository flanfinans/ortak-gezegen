/**
 * Semt komşulukları: gerçek semt sınırlarından (varliklar/genel.bin) + elle yazılan geçişler (köprü, tünel, vapur).
 *   node scripts/istanbul/komsular.mjs [--yaz]
 * Çıktı: src/ortak/istanbul/komsular.json · denetim: komşusuz semt yok, bütün harita tek parça.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
const { semtler } = JSON.parse(readFileSync('src/ortak/istanbul/semtler.json', 'utf8')), sira = new Map(semtler.map((s, i) => [s.id, i]));
const TUR = { u1: Uint8Array, i1: Int8Array, u2: Uint16Array, i2: Int16Array, u4: Uint32Array, i4: Int32Array, f4: Float32Array };
const ham = gunzipSync(readFileSync('varliklar/genel.bin')), b = ham.buffer.slice(ham.byteOffset, ham.byteOffset + ham.byteLength), n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), o = (4 + n + 3) & ~3, d = {};
for (const [k, [t, y, a]] of Object.entries(h._)) d[k] = new TUR[t](b, o + y, a);
if (h.semt.some((s, i) => s !== semtler[i]?.id)) throw new Error('genel.bin semt sırası semtler.json ile tutmuyor');
/** Ortak sınırın en kısa boyu (m): yalnız köşeden değen iki semt komşu sayılmaz */
const EN_AZ = 60, boy = new Map(); let k = 0;
for (let i = 0; i < d.sn.length; i++) { let u = 0; for (let q = 0; q < d.sn[i]; q++, k += 2) if (q) u += Math.hypot(d.sg[k], d.sg[k + 1]) / 4; const a = d.sa[i], c = d.sb[i]; if (a === c || a >= semtler.length || c >= semtler.length) continue; /* 65535: deniz ya da il sınırı */ const ad = a < c ? `${a}|${c}` : `${c}|${a}`; boy.set(ad, (boy.get(ad) ?? 0) + u); }
/** Suyu aşan bağlantılar: haritada ince çizgi olur */
const GECIS = [
  ['ortakoy', 'beylerbeyi', 'kopru'], ['rumeli-hisari', 'anadolu-hisari', 'kopru'], ['rumeli-feneri', 'anadolu-feneri', 'kopru'], // Boğaz köprüleri
  ['eminonu', 'karakoy', 'kopru'], ['zeyrek', 'sishane', 'kopru'], ['ayvansaray', 'haskoy', 'kopru'], // Haliç
  ['sirkeci', 'uskudar', 'tunel'], ['kumkapi', 'selimiye', 'tunel'], // Marmaray, Avrasya
  ['besiktas-carsi', 'uskudar', 'vapur'], ['eminonu', 'kadikoy-carsi', 'vapur'], ['kabatas', 'kadikoy-carsi', 'vapur'], ['bebek', 'kandilli', 'vapur'], ['istinye', 'cubuklu', 'vapur'], ['sariyer', 'anadolu-kavagi', 'vapur'],
  ['bostanci', 'buyukada', 'vapur'], ['kadikoy-carsi', 'kinaliada', 'vapur'], ['kinaliada', 'burgazada', 'vapur'], ['burgazada', 'heybeliada', 'vapur'], ['heybeliada', 'buyukada', 'vapur'],
];
const bul = (ad) => { if (sira.has(ad)) return sira.get(ad); const y = [...sira.keys()].filter((x) => x.includes(ad.split('-')[0])); console.log('BULUNAMADI', ad, '→', y.join(', ')); return -1; };
const gec = GECIS.map(([a, c, t]) => [bul(a), bul(c), t]); if (gec.some(([a, c]) => a < 0 || c < 0)) process.exit(1);
const kom = semtler.map(() => new Set()); for (const [ad, u] of boy) if (u >= EN_AZ) { const [a, c] = ad.split('|').map(Number); kom[a].add(c); kom[c].add(a); } for (const [a, c] of gec) { kom[a].add(c); kom[c].add(a); }
const gor = new Set([0]), kuy = [0]; while (kuy.length) for (const c of kom[kuy.pop()]) if (!gor.has(c)) { gor.add(c); kuy.push(c); }
const say = kom.map((x) => x.size), uzak = []; kom.forEach((x, a) => { for (const c of x) if (a < c) uzak.push([Math.round(Math.hypot(semtler[a].x - semtler[c].x, semtler[a].z - semtler[c].z)), semtler[a].id, semtler[c].id]); }); uzak.sort((p, q) => q[0] - p[0]);
console.log(`${semtler.length} semt, ${uzak.length} bağlantı, en az ${Math.min(...say)}, en çok ${Math.max(...say)} (${semtler[say.indexOf(Math.max(...say))].id}), ortalama ${(say.reduce((a, c) => a + c, 0) / say.length).toFixed(1)}`);
console.log('komşusuz:', semtler.filter((_, i) => !say[i]).map((s) => s.id).join(', ') || 'yok', '· ulaşılamayan:', semtler.filter((_, i) => !gor.has(i)).map((s) => s.id).join(', ') || 'yok');
console.log('köşeden değdiği için sayılmayan:', [...boy].filter(([, u]) => u < EN_AZ).map(([ad]) => ad.split('|').map((x) => semtler[x].id).join('–')).join(', ') || 'yok');
console.log('en uzun bağlantılar:', uzak.slice(0, 12).map((x) => x.join(' ')).join(' · '));
for (const id of ['bebek', 'nisantasi', 'moda', 'karakoy', 'ortakoy', 'buyukada', 'sile-sile', 'eminonu']) if (sira.has(id)) console.log(' ', id, '→', [...kom[sira.get(id)]].map((c) => semtler[c].id).join(', '));
if (process.argv.includes('--yaz')) {
  if (gor.size !== semtler.length || Math.min(...say) < 1) throw new Error('harita tek parça değil');
  const l = kom.map((x, i) => ` ${JSON.stringify(semtler[i].id)}:${JSON.stringify([...x].sort((a, c) => a - c).map((c) => semtler[c].id))}`);
  writeFileSync('src/ortak/istanbul/komsular.json', `{\n"aciklama":"scripts/istanbul/komsular.mjs üretir; elle değiştirme. Sınırlar © OpenStreetMap katkıcıları (ODbL).",\n"gecis":${JSON.stringify(gec.map(([a, c, t]) => [semtler[a].id, semtler[c].id, t]))},\n"komsu":{\n${l.join(',\n')}\n}\n}\n`); console.log('yazıldı');
}
