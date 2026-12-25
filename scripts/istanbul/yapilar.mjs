/** Simge yapıların türü ve sonradan eklenenler → semtler.json (semtler.mjs yeniden çalışırsa bu da çalıştırılır). node scripts/istanbul/yapilar.mjs
 *  tur: kopru · muze (müze, saray, hisar) · otel · diger · ibadet (şehirde görünür, oyunda para getiren yapı OLMAZ ve seçilemez). Adlar OSM'den denetlendi. */
import { readFileSync, writeFileSync } from 'node:fs';
import { osm, merkez, xz7 } from './ortak.mjs';
const YOL = 'src/ortak/istanbul/semtler.json', j = JSON.parse(readFileSync(YOL, 'utf8'));
const TUR = {
  kopru: ['15-temmuz-koprusu', 'fsm-koprusu', 'yss-koprusu', 'galata-koprusu'],
  muze: ['topkapi', 'dolmabahce', 'beylerbeyi-sarayi', 'ciragan', 'rumeli-hisari', 'anadolu-hisari', 'yedikule-hisari', 'arkeoloji-muzeleri', 'kucuksu-kasri', 'galata-kulesi', 'kiz-kulesi'],
  otel: ['pera-palas', 'splendid-palas'],
  diger: ['haydarpasa', 'camlica-kulesi', 'bozdogan-kemeri', 'kapalicarsi', 'pierre-loti', 'rumeli-feneri', 'sile-feneri'],
  ibadet: ['ayasofya', 'sultanahmet', 'ortakoy-camii', 'camlica-camii', 'suleymaniye', 'yeni-cami'],
};
const YENI = [['arkeoloji-muzeleri', 'İstanbul Arkeoloji Müzeleri', 'İstanbul Arkeoloji Müzesi'], ['kucuksu-kasri', 'Küçüksu Kasrı', 'Küçüksu Kasrı'], ['pera-palas', 'Pera Palas Oteli', 'Pera Palace Hotel'], ['splendid-palas', 'Splendid Palas Oteli', 'Büyükada Splendid Palace Hotel']];
const l = j.simgeler.filter((s) => !YENI.some(([id]) => id === s.id) && s.id !== 'galata-koprusu'), binalar = osm().binalar;
l.push({ id: 'galata-koprusu', ad: 'Galata Köprüsü', x: -3511, z: 2772 }); // köprü modelinin ortası (simge/kopruler.ts)
for (const [id, ad, osmAd] of YENI) { const b = binalar.find((x) => x.t?.name === osmAd); if (!b) throw new Error(`OSM'de yok: ${osmAd}`); const [x, z] = merkez(xz7(b.g)); l.push({ id, ad, x: Math.round(x), z: Math.round(z) }); }
for (const s of l) { const t = Object.keys(TUR).find((k) => TUR[k].includes(s.id)); if (!t) throw new Error(`türü yok: ${s.id}`); s.tur = t; }
writeFileSync(YOL, `{\n"aciklama":${JSON.stringify(j.aciklama)},\n"semtler":[\n${j.semtler.map((s) => JSON.stringify(s)).join(',\n')}\n],\n"simgeler":[\n${l.map((s) => JSON.stringify(s)).join(',\n')}\n]\n}\n`);
console.log(l.filter((s) => s.tur !== 'ibadet').length, 'para getiren yapı;', l.slice(-5).map((s) => `${s.id} ${s.x},${s.z}`).join(' · '));
