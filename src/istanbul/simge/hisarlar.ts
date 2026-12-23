/** Hisarlar, Haydarpaşa Garı, kuleler ve fenerler. Yamaçtaki hisarların duvarları gerçek araziyi izler: y = 0, simge merkezindeki arazi yüksekliğidir. */
import * as THREE from 'three';
import { kemerSekli, type Kurucu, type Simge } from '../motor/kurucu';
import { Ag, ara, aralik, daire, dizi, dortgen, kirmaCati, pahli, pencere, type N2, type N3 } from './yardimci-yapi';

type Taban = (x: number, z: number) => number;
/** Düzenli ızgaradan arazi farkı (metre, merkeze göre) */
const arazi = (x0: number, z0: number, adim: number, h: number[][]): Taban => (x, z) => {
  const u = Math.min(h[0].length - 1.001, Math.max(0, (x - x0) / adim)), v = Math.min(h.length - 1.001, Math.max(0, (z - z0) / adim)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
  return (h[j][i] * (1 - a) + h[j][i + 1] * a) * (1 - b) + (h[j + 1][i] * (1 - a) + h[j + 1][i + 1] * a) * b;
};
const TEMEL = 15;

/** Mazgal dişi: üstü beşik biçimli taş blok (yerel x duvar boyunca) */
const dis = (g: Ag, x: number, y: number, z: number, w: number, h: number, d: number) => {
  const a = x - w / 2, b = x + w / 2, p = z - d / 2, q = z + d / 2, t = y + h, m = t + d * 0.45;
  g.kutu(a, y, p, b, t, q, 'xXzZ').dort([a, t, q], [b, t, q], [b, m, z], [a, m, z]).dort([b, t, p], [a, t, p], [a, m, z], [b, m, z]).uc([a, t, p], [a, t, q], [a, m, z]).uc([b, t, q], [b, t, p], [b, m, z]);
};
type SurAyar = { kalin: number; yuk: number; taban: Taban; /** mazgallı kenar: yol yönünde sağ +1, sol −1 */ yan: 1 | -1; renk: string; hatil?: string; kapali?: boolean; adim?: number };
/** Sur: araziyle birlikte basamaklanan duvar, dış kenarda korkuluk ve mazgal dişleri */
function sur(k: Kurucu, nokta: N2[], o: SurAyar) {
  const lod = k.lod, n = nokta.length, son = o.kapali ? n : n - 1, yar = o.kalin / 2, tonlar = [new Ag(), new Ag(), new Ag()], diz = new Ag(), hat = new Ag();
  const yon = (i: number): N2 => { const a = nokta[(i + n) % n], b = nokta[(i + 1 + n) % n], u = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / u, (b[1] - a[1]) / u]; };
  // köşelerde gönyeli kesişim
  const gonye = nokta.map((_, i) => { const a = o.kapali || i > 0 ? yon(i - 1) : yon(i), b = o.kapali || i < n - 1 ? yon(i) : yon(i - 1), s: N2 = [-(a[1] + b[1]), a[0] + b[0]], u = Math.hypot(...s) || 1, e = Math.max(0.5, (-(b[1]) * s[0] + b[0] * s[1]) / u); return [(s[0] / u) / e, (s[1] / u) / e] as N2; });
  for (let i = 0; i < son; i++) {
    const a = nokta[i], b = nokta[(i + 1) % n], ga = gonye[i], gb = gonye[(i + 1) % n], uz = Math.hypot(b[0] - a[0], b[1] - a[1]), m = lod === 2 ? Math.max(1, Math.round(uz / 45)) : Math.max(1, Math.round(uz / (lod ? 18 : o.adim ?? 7)));
    const P = (t: number, q: number): N2 => [ara(a[0] + ga[0] * q, b[0] + gb[0] * q, t), ara(a[1] + ga[1] * q, b[1] + gb[1] * q, t)], ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
    for (let j = 0; j < m; j++) {
      const t0 = j / m, t1 = (j + 1) / m, c = P((t0 + t1) / 2, 0), tb = o.taban(c[0], c[1]), ust = Math.round((tb + o.yuk) / 0.9) * 0.9 + (lod === 2 ? 0.9 : 0), alt = tb - TEMEL;
      const [sa, sb, da, db] = [P(t0, yar), P(t1, yar), P(t0, -yar), P(t1, -yar)], y = (p: N2, h: number): N3 => [p[0], h, p[1]];
      const g = tonlar[lod ? 0 : (i * 5 + j * 7) % 3]; g.dort(y(sa, alt), y(sb, alt), y(sb, ust), y(sa, ust)).dort(y(db, alt), y(da, alt), y(da, ust), y(db, ust)).dort(y(sa, ust), y(sb, ust), y(db, ust), y(da, ust)).dort(y(da, alt), y(sa, alt), y(sa, ust), y(da, ust)).dort(y(sb, alt), y(db, alt), y(db, ust), y(sb, ust));
      if (lod === 2) continue;
      const boy = uz / m, mer = P((t0 + t1) / 2, o.yan * (yar - 0.35));
      diz.icinde([mer[0], ust, mer[1]], ry, () => { diz.kutu(-boy / 2, 0, -0.35, boy / 2, 0.75, 0.35, lod ? 'YzZ' : 'xXYzZ'); const d = Math.max(1, Math.round(boy / (lod ? 5.9 : 2.3))), w = boy / d; for (let q = 0; q < d; q++) { const x = -boy / 2 + (q + 0.5) * w; lod ? diz.blok(x, 0.75, 0, w * 0.6, 1.2, 0.7, 'xXYzZ') : dis(diz, x, 0.75, 0, w * 0.62, 0.95, 0.7); } });
      if (o.hatil && lod === 0) for (const h of [2.6, 5.4, 8.2]) if (tb + h < ust - 0.6) for (const s of [-1, 1]) { const c0 = P(t0, s * (yar + 0.05)), c1 = P(t1, s * (yar + 0.05)); s > 0 ? hat.dort(y(c0, tb + h), y(c1, tb + h), y(c1, tb + h + 0.45), y(c0, tb + h + 0.45)) : hat.dort(y(c1, tb + h), y(c0, tb + h), y(c0, tb + h + 0.45), y(c1, tb + h + 0.45)); }
    }
  }
  tonlar.forEach((g, i) => g.koy(k, 'tas', i ? '#' + new THREE.Color(o.renk).offsetHSL(0, i === 1 ? 0.012 : -0.015, i === 1 ? -0.018 : 0.014).getHexString() : o.renk)); diz.koy(k, 'tas', o.renk); if (o.hatil) hat.koy(k, 'tugla', o.hatil);
}
type BurcAyar = { x: number; z: number; r: number; taban: number; yuk: number; /** çokgen kule kenarı (yoksa yuvarlak) */ n?: number; /** iç kule: yarıçap, yükseklik */ ic?: N2; renk: string; hatil?: string; mazgal?: boolean; faz?: number; delik?: number; kulah?: number };
/** Burç: hafif eğimli gövde, silme, mazgallı teras, isteğe bağlı iç kule ya da külah */
function burc(k: Kurucu, o: BurcAyar) {
  const { x, z, r, taban, yuk } = o, lod = k.lod, n = o.n ?? (lod === 0 ? Math.max(20, Math.round(r * 2.8)) : lod === 1 ? (r < 6 ? 8 : 14) : r < 6 ? 5 : 8), duz = !!o.n, ust = taban + yuk, faz = o.faz ?? 0, g = new Ag();
  g.halkalar([daire(x, taban - TEMEL, z, r * 1.05, n, undefined, faz), ...(lod === 2 ? [] : [daire(x, taban + yuk * 0.25, z, r * 1.02, n, undefined, faz)]), daire(x, lod === 2 ? ust + 1.4 : ust, z, r, n, undefined, faz)], !duz);
  if (lod === 2) { if (o.ic) g.halkalar([daire(x, ust, z, o.ic[0], n), daire(x, ust + o.ic[1] + 1, z, o.ic[0], n)], !duz); if (o.kulah) g.halkalar([daire(x, ust + 1.4, z, r * 1.05, n), daire(x, ust + o.kulah, z, 0.05, n)], true, false); g.koy(k, 'tas', o.renk); return; }
  const tac = (R: number, y: number) => { // korkuluk halkası ve dişler
    const kal = 0.7; g.halkalar([daire(x, y, z, R, n, undefined, faz), daire(x, y + 0.8, z, R, n, undefined, faz)], !duz, false); g.halkalar([daire(x, y + 0.8, z, R - kal, n, undefined, faz), daire(x, y, z, R - kal, n, undefined, faz)].map((h) => h), !duz, false);
    const u = daire(x, y + 0.8, z, R, n, undefined, faz), v = daire(x, y + 0.8, z, R - kal, n, undefined, faz); u.forEach((a, i) => { const j = (i + 1) % n; g.dort(a, u[j], v[j], v[i]); });
    const m = Math.round((2 * Math.PI * R) / (lod ? 6.2 : 2.35)), w = (2 * Math.PI * R) / m; for (let i = 0; i < m; i++) { const a = faz + ((i + 0.5) / m) * Math.PI * 2, q = R * (duz ? Math.cos(Math.PI / n) / Math.cos((((a - faz) % ((2 * Math.PI) / n)) + (2 * Math.PI) / n) % ((2 * Math.PI) / n) - Math.PI / n) : 1) - kal / 2; g.icinde([x + Math.sin(a) * q, y + 0.8, z + Math.cos(a) * q], a, () => { lod ? g.blok(0, 0, 0, w * 0.6, 1.2, kal, 'xXYzZ') : dis(g, 0, 0, 0, w * 0.62, 0.95, kal); }); }
  };
  if (o.mazgal !== false) tac(r, ust);
  if (o.ic) { const [q, h] = o.ic; g.halkalar([daire(x, ust, z, q, n, undefined, faz), daire(x, ust + h, z, q, n, undefined, faz)], !duz); if (o.mazgal !== false) tac(q, ust + h); }
  if (lod === 0) for (const y of [ust - 0.55, ...(o.ic ? [ust + o.ic[1] - 0.5] : [])]) { const R = (y > ust ? o.ic![0] : r) + 0.16; g.halkalar([daire(x, y, z, R - 0.16, n, undefined, faz), daire(x, y, z, R, n, undefined, faz), daire(x, y + 0.3, z, R, n, undefined, faz), daire(x, y + 0.3, z, R - 0.16, n, undefined, faz)], false, false); }
  g.koy(k, 'tas', o.renk);
  if (o.hatil && lod === 0) { const h = new Ag(); for (let y = taban + 3; y < ust - 2; y += 3.4) { const R = ara(r * 1.03, r, (y - taban) / yuk) + 0.05; h.halkalar([daire(x, y, z, R, n, undefined, faz), daire(x, y + 0.5, z, R, n, undefined, faz)], !duz, false); } h.koy(k, 'tugla', o.hatil); }
  if (o.kulah) new Ag().halkalar([daire(x, ust + 0.6, z, r * 1.12, n), daire(x, ust + 0.9, z, r * 1.12, n), daire(x, ust + o.kulah, z, 0.05, n)], false, false).koy(k, 'kursun', '#76828a');
  if (lod === 0) { // mazgal delikleri ve pencereler
    const c = new Ag(), s = new Ag(), m = o.delik ?? Math.max(4, Math.round(r * 0.8)); for (let kat = 0; kat * 5.2 + 4 < yuk - 3; kat++) for (let i = 0; i < m; i++) { const a = faz + ((i + (kat % 2) * 0.5) / m) * Math.PI * 2 + 0.13, y = taban + 4 + kat * 5.2, R = ara(r * 1.03, r, (y - taban) / yuk) * (duz ? Math.cos(Math.PI / n) : 1); if (duz) { const b = faz + (Math.floor(((a - faz) / (2 * Math.PI)) * n) + 0.5) * ((2 * Math.PI) / n); c.icinde([x + Math.sin(b) * R, y, z + Math.cos(b) * R], b, () => c.dort([-0.18, 0, 0.12], [0.18, 0, 0.12], [0.18, 1.5, 0.12], [-0.18, 1.5, 0.12])); s.icinde([x + Math.sin(b) * R, y, z + Math.cos(b) * R], b, () => s.kutu(-0.5, 1.5, -0.2, 0.5, 1.85, 0.2, 'xXyYZ')); continue; } c.icinde([x + Math.sin(a) * R, y, z + Math.cos(a) * R], a, () => c.dort([-0.18, 0, 0.05], [0.18, 0, 0.05], [0.18, 1.5, 0.05], [-0.18, 1.5, 0.05])); s.icinde([x + Math.sin(a) * R, y, z + Math.cos(a) * R], a, () => s.kutu(-0.5, 1.5, -0.2, 0.5, 1.85, 0.16, 'xXyYZ')); }
    c.koy(k, 'boya', '#2f2a24'); s.koy(k, 'tas', '#a3957d');
  }
}
/** Kemerli kapı: koyu açıklık ve taş çerçeve (yerel +z dışarı) */
function kapi(k: Kurucu, x: number, y: number, z: number, ry: number, w: number, h: number, renk: string) {
  if (k.lod === 2) return; const c = new Ag(), s = new Ag(); c.icinde([x, y, z], ry, () => s.icinde([x, y, z], ry, () => pencere(c, s, 0, 0, w, h, { kemer: true, c: 0.7, d: 0.4, denizlik: false }))); c.koy(k, 'ahsap', '#4a3526'); s.koy(k, 'mermer', renk);
}

// —— Rumeli Hisarı
const RT = arazi(-100, -160, 40, [[28, 22, 14, 3, -8, -18], [24, 19, 12, 2, -9, -18.5], [21, 16, 9, -1, -11, -20], [19, 13, 6, -4, -11.5, -20.5], [21, 13, 5.5, -4.5, -11.5, -20.5], [27, 17, 6.5, -4, -10.5, -19.5], [33, 23, 10, -2, -11, -20], [37, 26, 13, -1, -13.5, -22]]);
function rumeli(k: Kurucu) {
  const renk = '#b7aa92', koyu = '#ab9e86', w = { taban: RT, renk };
  // doğu (deniz) yüzü sağda kalacak yön: kuzeyden güneye giderken deniz solda
  const duvar = (n: N2[], yuk: number, kalin: number, yan: 1 | -1 = -1) => sur(k, n, { ...w, yuk, kalin, yan });
  duvar([[-6, -118], [4, -112], [13, -112]], 9, 3.6, -1); duvar([[15, -108], [16, -97], [11, -62]], 9, 3.8, -1); duvar([[11, -62], [16, -52], [26, -46]], 10, 3.8, -1);
  duvar([[40, -34], [42, -17], [39, 6], [44, 25], [42, 96]], 10.5, 4.2, -1); duvar([[42, 96], [21, 92], [3, 89], [-19, 82], [-42, 86]], 9.5, 3.8, -1);
  duvar([[-50, 78], [-37, 44], [-35, 34], [-39, 5], [-38, -26], [-33, -60], [-31, -93], [-30, -106]], 9.5, 4, -1);
  // üç büyük kule: Saruca Paşa (kuzey), Halil Paşa (kıyı, onikigen), Zağanos Paşa (güney)
  burc(k, { x: -19, z: -114, r: 11.9, taban: RT(-19, -114), yuk: 24, ic: [6.6, 7], renk: koyu, delik: 9 });
  burc(k, { x: 34, z: -43, r: 11.9, taban: RT(34, -43), yuk: 22, n: 12, ic: [7, 6.5], renk, delik: 12 });
  burc(k, { x: -54, z: 92, r: 13.4, taban: RT(-54, 92), yuk: 21, ic: [7.4, 5.5], renk: koyu, delik: 9 });
  // küçük burçlar
  for (const [x, z, r, y, n] of [[15, -112, 4.8, 13, 0], [12, -72, 3.9, 12, 0], [43, 1, 3.9, 13, 0], [44, 34, 3.8, 13, 6], [43, 66, 3.9, 13, 0], [42, 96, 5.6, 15, 0], [12, 91, 3.6, 12, 6], [-20, 83, 3.8, 12, 0], [-37, 42, 4.2, 13, 0], [-40, 5, 4, 13, 0], [-38, -30, 4, 13, 0], [-32, -72, 4, 13, 0]] as const) burc(k, { x, z, r, taban: RT(x, z), yuk: y, renk: n ? renk : koyu, n: n || undefined, delik: 4 });
  // hisarpeçe: kıyıya inen alçak ön sur
  if (k.lod < 2) sur(k, [[42, -8], [56, -14], [63, -30], [62, -58], [48, -70], [24, -72], [12, -72]], { ...w, yuk: 5.5, kalin: 2.2, yan: 1 });
  kapi(k, 44.6, RT(44, 15), 15, Math.PI / 2 + 0.22, 3.2, 3.4, '#cfc5b0'); kapi(k, 63.4, RT(63, -44), -44, Math.PI / 2, 2.6, 2.8, '#cfc5b0');
  // avludaki Boğazkesen Mescidi
  const y = RT(-9, -16); k.icinde([-9, y, -16], -1.15, () => {
    if (k.lod === 2) { new Ag().blok(0, -6, 0, 11, 13, 11, 'xXzZY').blok(6.4, -4, 5, 1.8, 20, 1.8, 'xXzZ').koy(k, 'tas', '#cfc4ac'); new Ag().halkalar([daire(0, 7, 0, 5, 6), daire(0, 11, 0, 3.2, 6)]).koy(k, 'kursun'); return; }
    new Ag().blok(0, -6, 0, 11, 12.5, 11).blok(0, 6.5, 0, 11.8, 0.4, 11.8).halkalar([daire(0, 6.9, 0, 5.1, 8, undefined, Math.PI / 8), daire(0, 8.6, 0, 5, 8, undefined, Math.PI / 8)]).koy(k, 'tas', '#cfc4ac'); k.kubbe(4.7, 3.9, 'kursun', 0, 8.6, 0, 24);
    k.silindir(0.95, 0.85, 19, 'tas', 6.4, -4, 5, 12, '#d6ccb6'); k.silindir(0.9, 1.35, 0.9, 'tas', 6.4, 11.6, 5, 12, '#d6ccb6').silindir(1.35, 1.35, 0.9, 'tas', 6.4, 12.5, 5, 12, '#d6ccb6'); k.silindir(0.95, 0.02, 4.6, 'kursun', 6.4, 15, 5, 12);
    if (k.lod === 0) for (let i = 0; i < 4; i++) { const c = new Ag(), s = new Ag(); for (const q of [-3, 0, 3]) pencere(c, s, q, 1.2, 1.1, 1.8, { kemer: true }); k.icinde([0, 0, 0], (i * Math.PI) / 2, () => { c.koy(k, 'cam', undefined, [0, 0, 5.5]); s.koy(k, 'mermer', undefined, [0, 0, 5.5]); }); }
  });
}

// —— Anadolu Hisarı
const AT = arazi(-60, -60, 20, [[-3, -3, -2, 0, 3, 5, 6], [-3, -3, -2, 1, 3, 4, 5], [-3, -3, -1, 1, 3, 3, 3], [-3, -3, -1, 0, 2, 2, 2], [-3, -2, -1, 0, 1, 1, 1], [-3, -2, -2, -1, 0, 0, 0], [-3, -2, -2, -1, -1, -1, 0]]);
function anadolu(k: Kurucu) {
  const renk = '#b3a68e', koyu = '#a79a82', o = { taban: AT, renk, kalin: 2.4 };
  // ana kule ve ona yaslanan iç kale
  burc(k, { x: 6.5, z: 1.2, r: 7.2, n: 4, faz: Math.PI / 4 - 0.12, taban: AT(6, 1), yuk: 23, renk, delik: 8, ic: [4.6, 3.4] });
  sur(k, [[14.4, 1], [12.4, 13.6], [9.5, 13.4], [-7, 7], [-0.6, -4]], { ...o, yuk: 12, yan: -1, kalin: 1.8, adim: 5 });
  for (const [x, z, r, y] of [[12.4, 14, 2.9, 15], [-7.4, 6.8, 2.8, 15], [0.6, -3.4, 2.6, 15]] as const) burc(k, { x, z, r, taban: AT(x, z), yuk: y, renk: koyu, delik: 3 });
  // dış surlar ve yuvarlak burçlar
  sur(k, [[15, 6], [25, 17], [15.5, 27], [4, 31.5], [-35.4, -1.6], [-35.4, -16]], { ...o, yuk: 8, yan: 1, kalin: 2.2, adim: 6 }); sur(k, [[-35, -22], [-27.5, -37.5]], { ...o, yuk: 8, yan: -1 }); sur(k, [[-21, -41.6], [-7, -42.6]], { ...o, yuk: 8, yan: -1 });
  sur(k, [[-0.5, -39.6], [21, -29.6], [31, -26.6]], { ...o, yuk: 7.5, yan: -1 }); sur(k, [[7, -4.4], [19, -18.6], [25, -24.5], [28.5, -27.4]], { ...o, yuk: 8, yan: 1, kalin: 2 });
  for (const [x, z, r, y] of [[-25, -40.6, 4.5, 13], [-36.3, -19.3, 3.6, 12], [-3.6, -40.8, 3.6, 12]] as const) burc(k, { x, z, r, taban: AT(x, z), yuk: y, renk: koyu, delik: 5 });
  kapi(k, -36.8, AT(-37, -9) + 0.2, -8.5, -Math.PI / 2, 2.2, 2.4, '#cdc3ae');
}

// —— Yedikule Hisarı
const YT = arazi(-120, -120, 40, [[-8, -7, -5, -3, -1, 2, 4], [-8, -6, -4, -2, 0, 2, 4], [-8, -6, -3, -1, 1, 2, 3], [-9, -6, -3, 0, 1, 2, 2], [-9, -6, -2, 0, 1, 1, 1], [-9, -5, -2, -1, 0, 0, -1], [-8, -5, -3, -2, -1, -2, -2], [-7, -5, -3, -2, -2, -2, -3]]);
function yedikule(k: Kurucu) {
  const renk = '#bcae93', tug = '#b27a5e', o = { taban: YT, renk, kalin: 4 }, bizans = { ...o, hatil: tug, yuk: 11.5, yan: -1 as const };
  // Osmanlı surları (doğu yıldızı) ve Bizans kara surları (batı)
  sur(k, [[-67, -52.5], [-13, -57], [17, -74]], { ...o, yuk: 11, yan: -1 }); sur(k, [[24, -73], [27, -67], [48, -37], [68, -21], [84, -9]], { ...o, yuk: 11, yan: -1 }); sur(k, [[91, -4], [87, -1], [72, 33], [70, 84]], { ...o, yuk: 11, yan: -1 }); sur(k, [[64, 88], [21, 95], [-16, 114]], { ...o, yuk: 11, yan: -1 }); sur(k, [[-26, 119], [-47, 130]], { ...o, yuk: 11, yan: -1 });
  sur(k, [[-48, 130], [-45, 112], [-41, 62]], bizans); sur(k, [[-48, 2], [-65, -44]], bizans); sur(k, [[-68, -53], [-84, -95], [-88, -103]], bizans); sur(k, [[-66, 154], [-48, 131]], bizans);
  // dış alçak sur
  sur(k, [[-47, 113], [-60, 110], [-52, 71], [-65, 72], [-84, 7], [-68, 2]], { ...o, renk: '#b5a88e', yuk: 6, kalin: 2.2, yan: 1 });
  // üç büyük Osmanlı kulesi, sur köşe burçları
  burc(k, { x: 21, z: -81, r: 9.6, n: 12, taban: YT(21, -81), yuk: 23, ic: [5.4, 4.5], renk: '#b4a68c', delik: 12 }); burc(k, { x: 93, z: -11.5, r: 9.2, taban: YT(93, -11), yuk: 23, ic: [5.2, 4.5], renk: '#b4a68c', delik: 8 }); burc(k, { x: 72, z: 91, r: 8.6, taban: YT(72, 91), yuk: 14, renk: '#b0a288', delik: 8 });
  burc(k, { x: -72.3, z: -46.5, r: 6.6, taban: YT(-72, -46), yuk: 18, renk, hatil: tug, delik: 5 }); burc(k, { x: -21, z: 117.5, r: 4.8, taban: YT(-21, 117), yuk: 14, renk, delik: 5 }); burc(k, { x: -49, z: 117, r: 7.4, n: 4, faz: Math.PI / 4 + 0.16, taban: YT(-49, 117), yuk: 17, renk, hatil: tug, delik: 8 });
  // Altın Kapı: iki mermer kule arasında üç kemerli geçit
  const mer = '#ddd6c6', kule = (x: number, z: number, w: number, d: number, ry: number) => k.icinde([x, YT(x, z), z], ry, () => {
    const g = new Ag().blok(0, -TEMEL, 0, w, TEMEL + 19.5, d).blok(0, 0, 0, w + 0.8, 1.4, d + 0.8).blok(0, 19.5, 0, w + 0.9, 0.7, d + 0.9); if (k.lod === 0) for (let i = 0; i < 4; i++) { const u = i % 2 ? d : w, v = i % 2 ? w : d, m = Math.round(u / 2.4); g.icinde([0, 20.2, 0], (i * Math.PI) / 2, () => { for (let q = 0; q < m; q++) dis(g, -u / 2 + ((q + 0.5) * u) / m, 0, v / 2 - 0.35, 1.4, 1.2, 0.7); }); g.icinde([0, 0, 0], (i * Math.PI) / 2, () => { for (const y of [6.5, 13]) g.kutu(-u / 2 - 0.12, y, v / 2, u / 2 + 0.12, y + 0.35, v / 2 + 0.12, 'xXyYZ'); }); } g.koy(k, 'mermer', mer);
  });
  kule(-44, 54.5, 16, 17, 0.27); kule(-56.3, 9.3, 16, 20, 0.27);
  k.icinde([-49.5, YT(-49, 32), 32], 0.27 - Math.PI / 2, () => { // yerel +z batıya bakar
    const s = new THREE.Shape([[-15, -TEMEL], [15, -TEMEL], [15, 14.5], [-15, 14.5]].map((a) => new THREE.Vector2(a[0], a[1]))); if (k.lod < 2) for (const [x, w, h] of [[0, 8, 6.5], [-9.4, 5.4, 4.2], [9.4, 5.4, 4.2]]) s.holes.push(kemerSekli(x, 0, w, h) as unknown as THREE.Path);
    k.levha(s, 5, 'mermer', [0, 0, 2.5], 0, mer); if (k.lod === 2) return; new Ag().blok(0, -1, -1, 27, 13, 0.8).koy(k, 'tas', '#a89b84'); const g = new Ag().blok(0, 14.5, 0, 30, 0.6, 6); if (k.lod === 0) for (let q = 0; q < 12; q++) dis(g, -13.7 + q * 2.5, 15.1, 2.4, 1.5, 1.2, 0.7); g.koy(k, 'mermer', mer);
  });
}

// —— Haydarpaşa Garı: yerel +z denize (batı-güneybatı), +x güney kuleye
function haydarpasa(k: Kurucu) {
  const lod = k.lod, tas = '#dccfb0', acik = '#e6dcc3', koyu = '#c6b693', dam = '#66737b', E = 21.5, cam = new Ag(), sove = lod === 0 ? new Ag() : null, g = new Ag(), ek = new Ag(), cati = new Ag();
  /** Bir cephe: ortası (x, z), dışa yön açısı, eni; iç cephelerde süs azalır */
  const cephe = (x: number, z: number, ry: number, en: number, sus = true) => {
    if (lod === 2) { cam.icinde([x, 0, z], ry, () => { for (const [y, h] of [[2.2, 3.2], [8.2, 2.4], [12.6, 2.6], [17, 2]]) cam.dort([-en / 2 + 1, y, 0.2], [en / 2 - 1, y, 0.2], [en / 2 - 1, y + h, 0.2], [-en / 2 + 1, y + h, 0.2]); }); return; }
    const n = Math.max(1, Math.round(en / (lod ? 5.4 : 3.7))), a = en / n, w = lod ? 1.9 : 1.55;
    const kur = () => { for (let i = 0; i < n; i++) { const u = -en / 2 + (i + 0.5) * a; pencere(cam, sove, u, 1.7, w * 1.25, 3.1, { kemer: true, c: 0.3, d: 0.22, bolme: sus ? [1, 2] : undefined }); pencere(cam, sove, u, 8, w, 2.5, { c: 0.24, d: 0.2, tac: sus, bolme: sus ? [1, 1] : undefined }); pencere(cam, sove, u, 12.7, w, 2.3, { kemer: true, c: 0.24, d: 0.2, bolme: [1, 1] }); if (lod === 0) for (const s of [-0.42, 0.42]) pencere(cam, sove, u + s, 17.6, 0.62, 1.7, { c: 0.12, d: 0.14 }); else pencere(cam, sove, u, 17.4, w, 1.8); } };
    cam.icinde([x, 0, z], ry, () => (sove ? sove.icinde([x, 0, z], ry, kur) : kur()));
    ek.icinde([x, 0, z], ry, () => { const h = en / 2; for (const [y, t, d] of (lod ? [[6.6, 0.7, 0.45], [E - 0.9, 0.9, 0.8]] : [[0, 1, 0.35], [6.5, 0.35, 0.3], [6.85, 0.3, 0.55], [11.7, 0.3, 0.32], [16.6, 0.35, 0.36], [E - 1.1, 0.5, 0.45], [E - 0.6, 0.6, 0.95]])) ek.kutu(-h, y, 0, h, y + t, d, 'xXyYZ'); if (lod === 0) { for (let y = 1.4; y < 6; y += 1.25) for (let i = 0; i < n; i++) { const u = -h + i * a; ek.kutu(u, y, 0, u + a * 0.18, y + 0.95, 0.13, 'xXyYZ').kutu(u + a * 0.82, y, 0, u + a, y + 0.95, 0.13, 'xXyYZ'); } for (let i = 0; i <= n; i++) ek.kutu(-h + i * a - 0.32, 7.15, 0, -h + i * a + 0.32, 16.6, 0.22, 'xXZ'); for (const u of aralik(-h, h, 1.35)) ek.kutu(u - 0.22, E - 1.25, 0, u + 0.22, E - 0.6, 0.75, 'xXyZ'); } });
  };
  // kütle: ön kanat, kısa kuzey kol, uzun güney kol
  const kol: [number, number, number, number][] = [[-28, 28, -18.4, 0], [-36, -19.4, -43.3, -2], [18.3, 36, -78.8, -2]];
  for (const [x0, x1, z0, z1] of kol) g.kutu(x0, -5.2, z0, x1, E, z1, 'xXyYzZ');
  g.koy(k, 'tas', tas);
  cephe(-15.6, 0, 0, 16); cephe(15.6, 0, 0, 16); cephe(-36, -24, -Math.PI / 2, 37); cephe(36, -42, Math.PI / 2, 72); cephe(-27.7, -43.3, Math.PI, 16.4); cephe(27.1, -78.8, Math.PI, 17.4); cephe(0, -18.4, Math.PI, 36, false); cephe(-19.4, -31, Math.PI / 2, 24, false); cephe(18.3, -48.6, -Math.PI / 2, 60, false);
  // orta çıkma: üç yüksek kemer, balkon, saatli barok alınlık
  g.kutu(-7.6, -5.2, 0, 7.6, E + 1.6, 1.8, 'xXYZ').koy(k, 'tas', acik);
  if (lod < 2) {
    const kur = () => { for (const u of [-4.7, 0, 4.7]) { pencere(cam, sove, u, 0.6, 2.7, 4.2, { kemer: true, c: 0.4, d: 0.3, bolme: [1, 1], denizlik: false }); pencere(cam, sove, u, 8.3, 2.3, 6.6, { kemer: true, c: 0.34, d: 0.28, bolme: [1, 3] }); pencere(cam, sove, u, 18.2, 1.7, 1.9, { c: 0.22, d: 0.2, bolme: [1, 0] }); } };
    cam.icinde([0, 0, 1.8], 0, () => (sove ? sove.icinde([0, 0, 1.8], 0, kur) : kur()));
    ek.icinde([0, 0, 1.8], 0, () => { ek.kutu(-7.8, E + 0.7, 0, 7.8, E + 1.6, 1, 'xXyYZ').kutu(-7.2, 6.9, 0, 7.2, 7.3, 1.9, 'xXyYZ'); if (lod === 0) { for (const u of [-7.1, -2.35, 2.35, 7.1]) ek.halkalar([daire(u, 7.3, 0.35, 0.42, 10), daire(u, 16.4, 0.35, 0.36, 10)], true).blok(u, 16.4, 0.35, 1.05, 0.6, 1).blok(u, 7.3, 0.35, 1.05, 0.5, 1); ek.kutu(-7.2, 8.2, 1.75, 7.2, 8.35, 1.9); for (const u of aralik(-7.2, 7.2, 0.4)) ek.cubuk([u, 7.3, 1.82], [u, 8.2, 1.82], 0.07, 4); } });
    const s = new THREE.Shape(); s.moveTo(-6.6, 0); s.lineTo(6.6, 0); s.lineTo(6.6, 1.5); s.quadraticCurveTo(4.9, 1.9, 4.4, 4.4); s.quadraticCurveTo(3.4, 7.6, 0, 8.4); s.quadraticCurveTo(-3.4, 7.6, -4.4, 4.4); s.quadraticCurveTo(-4.9, 1.9, -6.6, 1.5); s.closePath(); k.levha(s, 1.6, 'tas', [0, E + 1.6, 2], 0, acik);
    k.ekle(new THREE.CylinderGeometry(1.75, 1.75, 0.3, k.kenar(24)).rotateX(Math.PI / 2), 'tas', [0, E + 5.6, 2.1], koyu); k.ekle(new THREE.CircleGeometry(1.4, k.kenar(24)), 'mermer', [0, E + 5.6, 2.3], '#f4f1e8'); if (lod === 0) new Ag().kutu(-0.06, E + 5.6, 2.32, 0.06, E + 6.6, 2.36).kutu(0, E + 5.54, 2.32, 0.75, E + 5.66, 2.36).koy(k, 'metal', '#2a2d30');
    for (const u of [-6, 6]) k.torna([[0.55, 0], [0.7, 0.5], [0.35, 1], [0.6, 1.6], [0.02, 2.9]], 'tas', u, E + 3.1, 1.2, 10, koyu);
  } else g.halkalar([dortgen(0, E + 1.6, 1.2, 12, 1.6), dortgen(0, E + 9, 1.2, 3, 1.6)]).koy(k, 'tas', acik);
  // dik arduvaz çatı: alt yüz dik, üst yüz yatık (mansart), çatı pencereleri
  const mansart = (x0: number, x1: number, z0: number, z1: number) => { const p = 0.7, a = [dortgen((x0 + x1) / 2, E, (z0 + z1) / 2, x1 - x0 + 2 * p, z1 - z0 + 2 * p), dortgen((x0 + x1) / 2, E + 7, (z0 + z1) / 2, x1 - x0 - 6, z1 - z0 - 6)]; cati.halkalar(a, false, false); kirmaCati(cati, (x0 + x1) / 2, E + 7, (z0 + z1) / 2, x1 - x0 - 6, z1 - z0 - 6, 3.6, 0); };
  for (const [a, b, c, d] of kol) mansart(a, b, c, d); cati.koy(k, 'kursun', dam);
  if (lod < 2) { const d = new Ag(), dc = new Ag(), dd = new Ag(), koy = (x: number, z: number, ry: number) => { const f = (q: Ag, is: () => void) => q.icinde([x, E + 1, z], ry, is); f(d, () => d.kutu(-0.95, 0, -2.6, 0.95, 2.6, 0, 'xXZ')); f(dc, () => dc.dort([-0.6, 0.5, 0.06], [0.6, 0.5, 0.06], [0.6, 2.2, 0.06], [-0.6, 2.2, 0.06])); f(dd, () => { dd.dort([-1.15, 2.5, 0.25], [0, 3.6, 0.25], [0, 3.6, -3.4], [-1.15, 2.5, -3.4]).dort([0, 3.6, 0.25], [1.15, 2.5, 0.25], [1.15, 2.5, -3.4], [0, 3.6, -3.4]); d.icinde([x, E + 1, z], ry, () => d.uc([-1, 2.6, 0], [1, 2.6, 0], [0, 3.5, 0])); }); };
    const ad = lod ? 11 : 5.5; for (const x of [...aralik(-24, -9, ad), ...aralik(9, 24, ad)]) koy(x, -0.3, 0); for (const z of aralik(-74, -8, ad)) koy(35.7, z, Math.PI / 2); for (const z of aralik(-39, -8, ad)) koy(-35.7, z, -Math.PI / 2); for (const x of aralik(-14, 14, ad)) koy(x, -18.1, Math.PI); for (const z of aralik(-74, -24, ad)) koy(18.6, z, -Math.PI / 2);
    d.koy(k, 'tas', acik); dc.koy(k, 'cam'); dd.koy(k, 'kursun', '#5c686f'); }
  // köşe kuleleri: yuvarlak gövde, balkonlu üst kat, sivri külah
  for (const s of [-1, 1]) {
    const x = s * 30.1, R = 5.9, n = lod === 0 ? 28 : lod === 1 ? 14 : 8; g.halkalar([daire(x, -5.2, 0, R, n), daire(x, 27.5, 0, R, n)], true); g.koy(k, 'tas', acik);
    if (lod === 2) { new Ag().halkalar([daire(x, 27.5, 0, R + 0.8, n), daire(x, 34, 0, R * 0.62, n), daire(x, 47, 0, 0.05, n)], true).koy(k, 'kursun', dam); continue; }
    for (const [y, h, d] of lod ? [[6.6, 0.7, 0.45], [E - 0.9, 0.9, 0.7], [26.7, 0.9, 0.8]] : [[0, 1, 0.35], [6.5, 0.65, 0.5], [11.7, 0.3, 0.3], [16.6, 0.35, 0.36], [E - 0.6, 0.6, 0.8], [26.5, 0.45, 0.5], [26.95, 0.55, 0.95]]) ek.halkalar([daire(x, y, 0, R, n), daire(x, y, 0, R + d, n), daire(x, y + h, 0, R + d, n), daire(x, y + h, 0, R, n)], false, false);
    for (let i = 0; i < 9; i++) { const a = s * (Math.PI / 4) + (i - 4) * 0.52, q = R + 0.02; const kur = () => { pencere(cam, sove, 0, 1.9, 1.4, 2.9, { kemer: true, c: 0.24, d: 0.24, bolme: [1, 1] }); pencere(cam, sove, 0, 8, 1.25, 2.5, { c: 0.2, d: 0.22, bolme: [1, 1] }); pencere(cam, sove, 0, 12.7, 1.25, 2.3, { kemer: true, c: 0.2, d: 0.22, bolme: [1, 1] }); pencere(cam, sove, 0, 17.6, 1.1, 1.7, { c: 0.16, d: 0.2 }); pencere(cam, sove, 0, 22.7, 1.3, 2.2, { kemer: true, c: 0.2, d: 0.22 }); }; const yer: N3 = [x + Math.sin(a) * q, 0, Math.cos(a) * q]; cam.icinde(yer, a, () => (sove ? sove.icinde(yer, a, kur) : kur())); }
    k.torna([[R + 0.95, 27.5], [R + 0.7, 28], [R - 0.2, 31], [R - 1.5, 33.6], [R - 2.3, 34.6], [R - 2.3, 34.9], [2.1, 38.5], [0.9, 43], [0.12, 47.5]], 'kursun', x, 0, 0, 28, dam); k.torna([[0.1, 47], [0.42, 47.7], [0.1, 48.3], [0.03, 50]], 'altin', x, 0, 0, 8);
  }
  cam.koy(k, 'cam', lod === 2 ? '#8b8778' : undefined); sove?.koy(k, 'tas', acik); ek.koy(k, 'tas', koyu);
  // denize inen geniş merdiven ve rıhtım
  const m = new Ag(); if (lod === 2) m.blok(0, -4, 6, 40, 4.2, 12); else { const b = lod ? 4 : 11; for (let i = 0; i < b; i++) { const t = i / b, h = 0.5 - t * 2.7, d = 3 + ((i + 1) * 11) / b; m.kutu(-17 - d * 0.35, -5.2, 1.8 + (i ? 3 + (i * 11) / b : 0), 17 + d * 0.35, h, 1.8 + d, 'xXYZ'); } for (const s of [-1, 1]) m.blok(s * 23.4, -5.2, 7.6, 1.6, 6.1, 11.2).blok(s * 23.4, 0.9, 7.6, 2, 0.3, 11.6).blok(s * 23.4, -5.2, 14.2, 2.6, 7, 2.6).blok(s * 23.4, 1.8, 14.2, 3, 0.35, 3); } m.koy(k, 'mermer', '#d8d1c1');
  if (lod === 0) for (const s of [-1, 1]) { const l = new Ag().cubuk([s * 23.4, 2.1, 14.2], [s * 23.4, 6, 14.2], 0.12, 6, 0.08); l.koy(k, 'metal', '#3b4245'); k.kubbe(0.34, 0.5, 'isik', s * 23.4, 6, 14.2, 10); }
}

// —— Çamlıca Kulesi
function camlica(k: Kurucu) {
  const lod = k.lod, n = lod === 0 ? 48 : lod === 1 ? 20 : 10, beyaz = '#eceeed', gri = '#c4cacc', PR: N2[] = [[0, 15.5], [8, 12.4], [20, 9.8], [40, 8.3], [70, 7.8], [95, 8.8], [115, 11], [135, 14.4], [152, 17.8], [168, 19.4], [180, 18.6], [192, 15.6], [204, 11.6], [216, 8.2], [230, 5.9], [246, 4.3], [262, 3.3]];
  const r = (y: number) => { let i = 0; while (i < PR.length - 2 && PR[i + 1][0] < y) i++; const t = Math.min(1, Math.max(0, (y - PR[i][0]) / (PR[i + 1][0] - PR[i][0]))), s = t * t * (3 - 2 * t); return ara(PR[i][1], PR[i + 1][1], ara(t, s, 0.35)); };
  // iki beyaz kabuk gövdeyi burularak sarar; aralarında koyu cam şerit kalır
  const don = (y: number) => 0.5 + (y / 262) * 2.3, SEV = dizi(0, 262, lod === 0 ? 66 : lod === 1 ? 22 : 9), KAB = lod === 2 ? 0.86 : 0.8, kabuk = new Ag(), ic = new Ag();
  const dar = (y: number) => { const t = Math.min(1, Math.max(0, Math.min((y - 80) / 60, (240 - y) / 50))); return 1 - 0.14 * t * t * (3 - 2 * t); };
  const nokta = (y: number, u: number, R: number): N3 => { const a = u + don(y), e = 1 + 0.13 * Math.cos(2 * u); return [Math.sin(a) * R * e, y, Math.cos(a) * R * e]; };
  ic.halkalar(SEV.map((y) => dizi(0, Math.PI * 2, n).slice(0, n).map((u) => nokta(y, u, r(y) * 0.93))), true).koy(k, 'cam', '#3a4a55');
  for (const s of [0, Math.PI]) {
    const m = lod === 0 ? 18 : lod === 1 ? 8 : 4, yari = (Math.PI / 2) * KAB, aci = dizi(-yari, yari, m), dis = SEV.map((y) => aci.map((u) => nokta(y, s + u * dar(y), r(y))));
    kabuk.halkalar(dis, true, false, false); for (let i = 0; i < SEV.length - 1; i++) for (const [q, ters] of [[0, true], [m, false]] as const) { const d = (y: number) => nokta(y, s + aci[q] * dar(y), r(y) * 0.9), a = dis[i][q], b = dis[i + 1][q], c = d(SEV[i + 1]), e = d(SEV[i]); ters ? kabuk.dort(e, a, b, c) : kabuk.dort(a, e, c, b); }
  }
  kabuk.koy(k, 'boya', beyaz);
  // seyir ve lokanta katları: kuşak pencereler, ince beyaz saçaklar
  if (lod < 2) {
    const cam = new Ag(), sac = new Ag(), kat = lod === 0 ? dizi(128, 196, 17) : dizi(130, 194, 6), h = kat[1] - kat[0], hal = (y: number, f: number) => dizi(0, Math.PI * 2, n).slice(0, n).map((u) => nokta(y, u, r(y) * f));
    kat.slice(0, -1).forEach((y, i) => { const seyir = lod === 0 ? i % 2 === 1 : true; if (seyir) cam.halkalar([hal(y + h * 0.18, 1.012), hal(y + h * 0.72, 1.012)], true, false); if (lod === 0) sac.halkalar([hal(y, 0.99), hal(y, 1.05), hal(y + 0.5, 1.05), hal(y + 0.5, 0.99)], false, false); });
    cam.koy(k, 'cam', '#26343d'); sac.koy(k, 'boya', gri);
  }
  // anten direği: kademeli, kırmızı-beyaz uçlu
  const an: [number, number, number, string][] = [[262, 288, 2.5, beyaz], [288, 312, 1.9, beyaz], [312, 334, 1.35, beyaz], [334, 352, 0.85, '#c8432f'], [352, 369, 0.4, beyaz]]; for (const [a, b, q, c] of an) { const R = lod === 2 ? Math.max(0.7, q) : q; new Ag().halkalar([daire(0, a, 0, R, lod === 0 ? 12 : 6), daire(0, b, 0, R * 0.92, lod === 0 ? 12 : 6)], true).koy(k, 'metal', c); if (lod === 0) { const f = new Ag(); for (let y = a + 3; y < b; y += 4.4) f.halkalar([daire(0, y, 0, R + 0.35, 12), daire(0, y + 0.35, 0, R + 0.35, 12)], false); f.koy(k, 'metal', '#a9b0b3'); } }
  if (lod < 2) new Ag().blok(0, 369, 0, 0.7, 0.9, 0.7).koy(k, 'isik', '#ff5a3c');
  // giriş yapısı: kıvrılan geniş saçak, cam lobi, çevre duvarı
  const m = lod === 0 ? 48 : lod === 1 ? 20 : 8, dal = (a: number) => 1 + 0.16 * Math.sin(2 * a + 0.6) + 0.05 * Math.sin(5 * a);
  new Ag().halkalar([daire(0, -4, 0, 30, m, dal), daire(0, 0.8, 0, 30, m, dal)]).koy(k, 'beton', '#d5d3cc'); new Ag().halkalar([daire(0, 0.8, 0, 21, m, dal), daire(0, 8.6, 0, 22.5, m, dal)], true, false).koy(k, 'cam', '#33434d');
  new Ag().halkalar([daire(0, 8.4, 0, 21, m, dal), daire(0, 8.2, 0, 27, m, dal), daire(0, 9.2, 0, 27.6, m, dal), daire(0, 11.5, 0, 19, m, dal), daire(0, 17, 0, 11.4, m, dal)], true, false).koy(k, 'boya', beyaz);
  if (lod === 0) { const s = new Ag(); daire(0, 0.8, 0, 21.4, 40, dal).forEach((a) => s.cubuk(a, [a[0] * 1.06, 8.5, a[2] * 1.06], 0.14, 4)); s.koy(k, 'metal', '#dfe3e3'); }
}

// —— Pierre Loti: tepede kahve evi, ağaç altı teras, küçük ahşap yapılar
function pierreLoti(k: Kurucu) {
  const lod = k.lod, kiremit = '#a9563b';
  /** Ahşap cepheli küçük ev: taş subasman, dar kaplama tahtaları, söveli pencereler, kırma kiremit çatı */
  const ev = (x: number, z: number, ry: number, w: number, d: number, h: number, renk: string, kat = 1) => k.icinde([x, 0, z], ry, () => {
    new Ag().blok(0, -3, 0, w + 0.3, 3.6, d + 0.3).koy(k, 'tas', '#b9ad97'); new Ag().blok(0, 0.6, 0, w, h - 0.6, d, 'xXzZ').koy(k, 'ahsap', renk); const c = new Ag().blok(0, h, 0, w + 1.5, 0.22, d + 1.5), ct = new Ag(); kirmaCati(ct, 0, h + 0.22, 0, w, d, Math.min(w, d) * 0.3, 0.8); ct.koy(k, 'kiremit', kiremit);
    if (lod < 2) { const cam = new Ag(), s = lod === 0 ? new Ag() : null; for (let i = 0; i < 4; i++) { const en = i % 2 ? d : w, o = i % 2 ? w : d, n = Math.max(1, Math.round(en / (lod ? 3.6 : 2.1))), yer: N3 = [Math.sin((i * Math.PI) / 2) * (o / 2), 0, Math.cos((i * Math.PI) / 2) * (o / 2)]; const kur = () => { for (let j = 0; j < n; j++) for (let q = 0; q < kat; q++) pencere(cam, s, -en / 2 + ((j + 0.5) * en) / n, 1.5 + q * 3, 1, 1.5, { c: 0.13, d: 0.1, bolme: [1, 1] }); if (s) { for (const u of [-1, 1]) s.kutu(u * (en / 2) - 0.1, 0.6, -0.1, u * (en / 2) + 0.1, h, 0.08); } }; cam.icinde(yer, (i * Math.PI) / 2, () => (s ? s.icinde(yer, (i * Math.PI) / 2, kur) : kur())); } cam.koy(k, 'cam'); s?.koy(k, 'boya', '#f3efe6'); if (lod === 0) { const t = new Ag(); for (let y = 0.95; y < h - 0.2; y += 0.34) t.blok(0, y, 0, w + 0.05, 0.05, d + 0.05, 'xXzZyY'); t.koy(k, 'ahsap', renk); } }
    c.koy(k, 'ahsap', '#e4ddcf');
  });
  ev(6, -16, 0.72, 17.6, 14.5, 4.4, '#7d4a35'); ev(16, -27, 0.72, 17, 9, 6.8, '#d9c9a4', 2); ev(-8, 20, -0.72, 15, 8.4, 4.2, '#8f6a4c'); ev(-22, 29, 0.82, 15, 11, 6.9, '#c98f68', 2); ev(-9.5, -4, 0.8, 9, 7.4, 4.1, '#a8b5a0'); ev(-4.5, -9.5, 0.8, 8, 6.6, 6.4, '#e2d6bd', 2); ev(-55, 7, 0.36, 11, 19, 7, '#cdb48f', 2); ev(-50, -6, 0.3, 13, 9.6, 6.6, '#8aa0a3', 2); ev(-48, -26, 0.3, 14, 10, 6.8, '#b98063', 2); ev(-21, -45, 0.72, 12, 10, 6.8, '#d8c7a6', 2); ev(23, -52, 0.62, 14, 11, 6.6, '#94705a', 2);
  // teras: taş istinat duvarı, korkuluk, masalar, asma çardağı
  const T: N3[] = [[-2, 0, 30], [10, 0, 22], [24, 0, 6], [30, 0, -10]]; new Ag().boyunca([[-15, -9], [0.4, -9], [0.4, 0.5], [0, 0.5], [0, 0.12], [-15, 0.12]], T, true, true).koy(k, 'tas', '#c3b8a3');
  if (lod === 2) return;
  const kor = new Ag().boyunca([[0.08, 1.42], [0.32, 1.42], [0.32, 1.54], [0.08, 1.54]], T, true, true); if (lod === 0) for (let i = 0; i < 3; i++) { const [a, b] = [T[i], T[i + 1]], m = Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.55); for (let j = 0; j < m; j++) { const t = (j + 0.5) / m, u = Math.hypot(b[0] - a[0], b[2] - a[2]), sx = -(b[2] - a[2]) / u, sz = (b[0] - a[0]) / u; kor.cubuk([ara(a[0], b[0], t) + sx * 0.2, 0.5, ara(a[2], b[2], t) + sz * 0.2], [ara(a[0], b[0], t) + sx * 0.2, 1.45, ara(a[2], b[2], t) + sz * 0.2], j % 6 ? 0.025 : 0.06, 4); } } kor.koy(k, 'metal', '#3e4a45');
  if (lod === 0) { const ma = new Ag(), or = new Ag(), is = new Ag(), yer: N2[] = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j++) for (const q of [1.8, 4.4, 7]) { const a = T[i], b = T[i + 1], t = (j + 0.5) / 5, u = Math.hypot(b[0] - a[0], b[2] - a[2]); yer.push([ara(a[0], b[0], t) + ((b[2] - a[2]) / u) * q, ara(a[2], b[2], t) - ((b[0] - a[0]) / u) * q]); }
    yer.forEach(([x, z], i) => { if (i % 7 === 3) return; or.icinde([x, 0.12, z], i * 0.7, () => { or.blok(0, 0.72, 0, 0.85, 0.05, 0.85); }); ma.icinde([x, 0.12, z], i * 0.7, () => { ma.blok(0, 0, 0, 0.1, 0.72, 0.1, 'xXzZ'); for (let c = 0; c < 4; c++) ma.icinde([0, 0, 0], (c * Math.PI) / 2, () => ma.blok(0, 0.42, 0.85, 0.42, 0.05, 0.42).blok(0, 0.47, 1.04, 0.42, 0.45, 0.05).blok(0, 0, 0.85, 0.34, 0.42, 0.34, 'xXzZ')); }); }); or.koy(k, 'boya', '#b8392f'); ma.koy(k, 'ahsap', '#7a5238');
    const c = new Ag(); for (const [x, z] of [[-1, 12], [6, 6], [12, -1]] as N2[]) c.cubuk([x, 0.1, z], [x, 3.1, z], 0.08, 5).cubuk([x + 3.4, 0.1, z + 4], [x + 3.4, 3.1, z + 4], 0.08, 5).cubuk([x - 0.4, 3.1, z - 0.5], [x + 3.8, 3.1, z + 4.5], 0.07, 4); for (const t of dizi(0, 1, 6)) c.cubuk([-1.6 + t * 3.8 - 0.4, 3.2, 12.6 + t * 4 - 0.4], [12.4 + t * 3.8, 3.2, -1.4 + t * 4], 0.05, 4); c.koy(k, 'ahsap', '#6d4a34'); for (const [x, z] of [[2, 11], [8.4, 5]] as N2[]) is.blok(x, 2.5, z, 0.3, 0.4, 0.3); is.koy(k, 'isik'); }
}

// —— Deniz fenerleri
/** Fener odası: camlı silindir, kafes, kubbe, balkon korkuluğu */
function fenerOdasi(k: Kurucu, y: number, r: number, kubbe: string) {
  const lod = k.lod, n = lod === 0 ? 16 : lod === 1 ? 8 : 6; new Ag().halkalar([daire(0, y, 0, r * 1.7, n), daire(0, y + 0.35, 0, r * 1.75, n)]).koy(k, 'tas', '#e3dfd4'); k.silindir(r, r, 0.9, 'boya', 0, y + 0.35, 0, 16, '#f0eee7'); new Ag().halkalar([daire(0, y + 1.25, 0, r * 0.94, n), daire(0, y + 3.3, 0, r * 0.94, n)], true).koy(k, 'cam', '#4b5f6b');
  k.torna([[r * 1.18, 0], [r * 1.2, 0.18], [r * 0.95, 0.75], [r * 0.45, 1.25], [r * 0.12, 1.5], [0.02, 2.6]], 'kursun', 0, y + 3.3, 0, 16, kubbe); if (lod) return; k.kubbe(r * 0.45, 0.9, 'isik', 0, y + 1.5, 0, 10); const g = new Ag(); daire(0, y + 1.25, 0, r, 8).forEach((a) => g.cubuk(a, [a[0], y + 3.4, a[2]], 0.05, 4)); const d = daire(0, y + 0.35, 0, r * 1.66, 14); d.forEach((a, i) => { const b = d[(i + 1) % 14]; g.cubuk(a, [a[0], y + 1.4, a[2]], 0.035, 4); for (const h of [0.55, 1.05]) g.cubuk([a[0], y + 0.35 + h, a[2]], [b[0], y + 0.35 + h, b[2]], 0.03, 4); }); g.koy(k, 'metal', '#4a5358');
}
/** Fener bekçisi evi: beyaz badanalı taş yapı, kiremit çatı */
function fenerEvi(k: Kurucu, x: number, z: number, ry: number, w: number, d: number, h: number) {
  k.icinde([x, 0, z], ry, () => { new Ag().blok(0, -8, 0, w, h + 8, d).koy(k, 'siva', '#efece3'); const c = new Ag(); kirmaCati(c, 0, h, 0, w, d, d * 0.28, 0.55); c.koy(k, 'kiremit'); if (k.lod === 2) return; const g = new Ag(), s = k.lod ? null : new Ag(); for (const [q, en, o] of [[0, w, d], [Math.PI, w, d], [Math.PI / 2, d, w], [-Math.PI / 2, d, w]]) { const yer: N3 = [Math.sin(q) * (o / 2), 0, Math.cos(q) * (o / 2)], n = Math.round(en / 3), kur = () => { for (let i = 0; i < n; i++) pencere(g, s, -en / 2 + ((i + 0.5) * en) / n, 1.3, 1.05, 1.7, { c: 0.16, d: 0.1, bolme: [1, 1] }); }; g.icinde(yer, q, () => (s ? s.icinde(yer, q, kur) : kur())); } g.koy(k, 'cam'); s?.koy(k, 'tas', '#cfc8b8'); });
}
function rumeliFeneri(k: Kurucu) {
  const lod = k.lod, b = '#f3f1ea', n = lod === 0 ? 28 : lod === 1 ? 12 : 7; new Ag().halkalar([daire(0, -6, 0, 6.4, n), daire(0, 1.1, 0, 6.2, n)]).koy(k, 'tas', '#cbc3b2');
  const g = new Ag().halkalar([daire(0, 1.1, 0, 4.5, n), daire(0, 9, 0, 3.75, n), daire(0, 17, 0, 3.25, n), daire(0, 25, 0, 2.9, n)], true); if (lod < 2) for (const [y, r] of [[12.4, 3.52], [24.4, 2.95]]) g.halkalar([daire(0, y, 0, r, n), daire(0, y + 0.45, 0, r + 0.7, n), daire(0, y + 0.8, 0, r + 0.7, n), daire(0, y + 0.8, 0, r - 0.3, n)], false, false); g.koy(k, 'siva', b);
  if (lod === 0) { const c = new Ag(), s = new Ag(); for (const [a, y, r] of [[0.4, 5, 4.12], [0.4, 9.4, 3.72], [0.4, 15, 3.36], [0.4, 20, 3.1], [-2.2, 7, 3.93], [-2.2, 17.5, 3.21]]) c.icinde([Math.sin(a) * r, y, Math.cos(a) * r], a, () => s.icinde([Math.sin(a) * r, y, Math.cos(a) * r], a, () => pencere(c, s, 0, 0, 0.7, 1.2, { c: 0.14, d: 0.14 }))); c.koy(k, 'cam'); s.koy(k, 'tas', '#d8d2c4'); }
  fenerOdasi(k, 25, 1.9, '#d9dcda'); fenerEvi(k, 10.5, 3.5, 0.35, 13, 8.5, 4.6);
}
function sileFeneri(k: Kurucu) {
  const lod = k.lod, sek = (y: number, r: number) => daire(0, y, 0, r, 8, undefined, Math.PI / 8), R = (y: number) => ara(4.6, 3, y / 15.5); new Ag().halkalar([sek(-6, 6.6), sek(1.2, 6.4)]).koy(k, 'tas', '#c4bba9');
  const bant = 5, h = 14.3 / bant; for (let i = 0; i < bant; i++) { const y = 1.2 + i * h; new Ag().halkalar([sek(y, R(y)), sek(y + h, R(y + h))], false, i === bant - 1).koy(k, 'boya', i % 2 ? '#f4f2ec' : '#23262a'); }
  if (lod < 2) { new Ag().halkalar([sek(15.1, 3), sek(15.5, 3.7), sek(15.9, 3.7), sek(15.9, 1.5)], false, false).koy(k, 'tas', '#e6e2d8'); const c = new Ag(); for (const a of [0, Math.PI]) for (const y of [4.6, 10.4]) c.icinde([Math.sin(a) * R(y) * 0.924, y, Math.cos(a) * R(y) * 0.924], a, () => c.dort([-0.35, 0, 0.14], [0.35, 0, 0.14], [0.35, 1.3, 0.05], [-0.35, 1.3, 0.05])); c.koy(k, 'cam'); }
  fenerOdasi(k, 15.7, 1.7, '#30363a'); fenerEvi(k, 0, -10.2, 0, 14, 7.4, 4.4);
}

export const HISARLAR: Simge[] = [
  { id: 'rumeli-hisari', yaricap: 132, yukseklik: 51, duzluk: 0, kur: rumeli },
  { id: 'anadolu-hisari', yaricap: 53, yukseklik: 32, duzluk: 0, kur: anadolu },
  { id: 'yedikule-hisari', yaricap: 172, yukseklik: 32, duzluk: 0, kur: yedikule },
  { id: 'haydarpasa', yaricap: 76, yukseklik: 53, duzluk: 60, kur: (k) => void k.icinde([-35.5, 2.2, 34.9], -0.942, () => haydarpasa(k)) },
  { id: 'camlica-kulesi', yaricap: 37, yukseklik: 370, duzluk: 36, kur: camlica },
  { id: 'pierre-loti', yaricap: 67, yukseklik: 11, duzluk: 62, kur: pierreLoti },
  { id: 'rumeli-feneri', yaricap: 20, yukseklik: 31, duzluk: 19, kur: rumeliFeneri },
  { id: 'sile-feneri', yaricap: 17, yukseklik: 22, duzluk: 16, kur: sileFeneri },
];
