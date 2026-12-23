/** Semtlerin yeri ve sınırı: mahalle sınırlarının en yakın semte katılmasıyla. Çıktı: .yerel-veri/semt.v8, src/ortak/istanbul/semtler.json */
import v8 from 'node:v8';
import { writeFileSync } from 'node:fs';
import { icindeCok, kimlik, kutu, merkez, osm, sade, xz, xz7, alan } from './ortak.mjs';
import { ILCELER, KONUM, SIMGELER } from './semtler-kaynak.mjs';
const o = osm();
const idari = o.idari.map((x) => ({ ...x, hal: x.hal.map(xz7) }));
const ilce = {};
for (const ad of Object.keys(ILCELER)) { const r = idari.filter((x) => x.duzey === 6 && sade(x.ad) === sade(ad)).sort((a, b) => Math.abs(b.hal.reduce((t, h) => t + alan(h), 0)) - Math.abs(a.hal.reduce((t, h) => t + alan(h), 0)))[0]; if (!r) throw new Error('ilçe yok ' + ad); ilce[ad] = r.hal; }
const mah = idari.filter((x) => x.duzey === 8 && !x.acik).map((x) => { const b = x.hal.reduce((a, h) => (Math.abs(alan(h)) > Math.abs(alan(a)) ? h : a)); return { ad: x.ad, hal: x.hal, m: merkez(b), kutu: kutu(b) }; });
const yer = o.noktalar.filter((p) => p.t.place && p.t.name).map((p) => ({ ad: sade(p.t.name), tur: p.t.place, m: Array.from(xz7([p.x, p.y])) }));
const ONCE = { town: 0, suburb: 1, quarter: 1, neighbourhood: 2, village: 2, locality: 3 };
const semtler = [], eksik = [];
for (const [il, l] of Object.entries(ILCELER)) for (const s of l.split(/(?<=:\d) /)) {
  const [ad, g] = s.split(':'), k = sade(ad), kk = `${il}/${ad}`; let m = KONUM[kk] && xz(...KONUM[kk]), nasil = 'elle';
  const ic = (p) => icindeCok(ilce[il], ...p);
  if (!m) { const a = / merkez$/.test(k) ? [sade(il), k.replace(/ merkez$/, ''), 'merkez'] : [k];
    for (const x of a) { const y = yer.filter((p) => p.ad === x && ic(p.m)).sort((p, q) => (ONCE[p.tur] ?? 9) - (ONCE[q.tur] ?? 9))[0]; if (y) { m = y.m; nasil = y.tur; break; } const h = mah.find((p) => sade(p.ad) === x && ic(p.m)); if (h) { m = h.m; nasil = 'mahalle'; break; } } }
  if (!m) { eksik.push(kk); continue; }
  if (!ic(m)) eksik.push(kk + ' (ilçe dışında!)');
  semtler.push({ id: kimlik(ad).replace(/-merkez$/, '') || kimlik(ad), ad: ad.replace(/ Merkez$/, ''), ilce: il, grup: +g, m, nasil });
}
console.log('bulunan', semtler.length, 'eksik', eksik.length, '\n' + eksik.join(' · '));
const ad = {}; for (const s of semtler) (ad[s.id] ??= []).push(s); for (const l of Object.values(ad)) if (l.length > 1) for (const s of l) s.id += '-' + kimlik(s.ilce);
console.log('aynı adlı', Object.values(ad).filter((l) => l.length > 1).map((l) => l.map((s) => s.ad + '/' + s.ilce).join('+')).join(' '));
// mahalle → aynı ilçedeki en yakın semt
const ilceBul = (m) => Object.keys(ilce).find((i) => icindeCok(ilce[i], ...m));
for (const s of semtler) s.mah = [];
let bos = 0; for (const h of mah) { const il = ilceBul(h.m); if (!il) { bos++; continue; } const ic = semtler.filter((s) => s.ilce === il); if (!ic.length) continue;
  const s = ic.reduce((a, b) => (Math.hypot(a.m[0] - h.m[0], a.m[1] - h.m[1]) <= Math.hypot(b.m[0] - h.m[0], b.m[1] - h.m[1]) ? a : b)); s.mah.push(h.ad); }
console.log('mahalle', mah.length, 'il dışı', bos, 'mahallesi olmayan semt', semtler.filter((s) => !s.mah.length).map((s) => s.ad).join(', '));
for (const s of semtler) { const y = semtler.filter((q) => q !== s && q.ilce === s.ilce && Math.hypot(q.m[0] - s.m[0], q.m[1] - s.m[1]) < 230); if (y.length) console.log('çok yakın:', s.ilce, s.ad, y.map((q) => q.ad).join(',')); }
writeFileSync('.yerel-veri/semt.v8', v8.serialize({ semtler, ilce, mah }));
writeFileSync('src/ortak/istanbul/semtler.json', '{\n"aciklama":"scripts/istanbul/semtler.mjs üretir; elle değiştirme. Sınırlar © OpenStreetMap katkıcıları (ODbL).",\n"semtler":[\n' + semtler.map((s) => JSON.stringify({ id: s.id, ad: s.ad, ilce: s.ilce, grup: s.grup, x: Math.round(s.m[0]), z: Math.round(s.m[1]) })).join(',\n') + '\n],\n"simgeler":[\n' + SIMGELER.map(([id, a, b, c]) => { const [x, z] = xz(b, c); return JSON.stringify({ id, ad: a, x: Math.round(x), z: Math.round(z) }); }).join(',\n') + '\n]\n}\n');
