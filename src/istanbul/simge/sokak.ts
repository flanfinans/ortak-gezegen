/** Sokak ve kıyı parçaları, oyunun otelleri. Ön yüz +z. Otellerde 'isik' malzemesi yalnız tabela, saçak alnı ve çatı şerididir (motor oyuncu rengiyle yakar). */
import type { Kurucu, Simge } from '../motor/kurucu';
import { Ag, aralik, daire, dizi, dortgen, kirmaCati, pahli, pencere, type N2, type N3 } from './yardimci-yapi';

const DEMIR = '#2f3b38';
function lamba(k: Kurucu) {
  const g = new Ag(), n = k.lod ? 3 : 6; if (k.lod) { g.cubuk([0, 0, 0], [0, 4.3, 0], 0.09, 3).koy(k, 'metal', DEMIR); new Ag().halkalar([dortgen(0, 4.3, 0, 0.24, 0.24), dortgen(0, 4.85, 0, 0.42, 0.42)]).koy(k, 'isik'); return; }
  g.halkalar([daire(0, -0.3, 0, 0.2, n), daire(0, 0.35, 0, 0.17, n), daire(0, 0.8, 0, 0.075, n)], true, false).cubuk([0, 0.8, 0], [0, 4.2, 0], 0.065, 5, 0.045).halkalar([dortgen(0, 4.2, 0, 0.1, 0.1), dortgen(0, 4.32, 0, 0.3, 0.3)]).halkalar([dortgen(0, 4.84, 0, 0.52, 0.52), dortgen(0, 5.12, 0, 0.06, 0.06)]).yelpaze(dortgen(0, 4.84, 0, 0.52, 0.52), true).koy(k, 'metal', DEMIR); new Ag().halkalar([dortgen(0, 4.32, 0, 0.26, 0.26), dortgen(0, 4.84, 0, 0.42, 0.42)], false, false).koy(k, 'isik');
}
function bank(k: Kurucu) {
  const a = new Ag(), d = new Ag(); if (k.lod) { a.blok(0, 0.4, 0, 1.8, 0.07, 0.45, 'xXYzZ').blok(0, 0.47, -0.2, 1.8, 0.4, 0.05, 'xXYzZ').koy(k, 'ahsap'); return; }
  for (const z of [0.17, 0.04, -0.09]) a.blok(0, 0.43, z, 1.8, 0.045, 0.11); for (const [y, z] of [[0.56, -0.19], [0.71, -0.23], [0.86, -0.27]] as N2[]) a.kiris([-0.9, y, z], [0.9, y, z], 0.035, 0.11); a.koy(k, 'ahsap', '#9a6a43');
  for (const x of [-0.72, 0.72]) d.kiris([x, 0, 0.2], [x, 0.43, 0.17], 0.06, 0.06).kiris([x, 0, -0.22], [x, 0.43, -0.12], 0.06, 0.06).kiris([x, 0.42, 0.2], [x, 0.42, -0.16], 0.06, 0.05).kiris([x, 0.42, -0.16], [x, 0.92, -0.3], 0.06, 0.05); d.koy(k, 'metal', DEMIR);
}
function semsiye(k: Kurucu) {
  const s = new Ag(), m = new Ag(), n = k.lod ? 4 : 6, a = daire(0, 2.15, 0, 1.45, n), b = daire(0, 2.02, 0, 1.45, n), t: N3 = [0, 2.75, 0]; a.forEach((p, i) => { const q = a[(i + 1) % n]; s.uc(p, q, t).dort(b[i], b[(i + 1) % n], q, p); if (!k.lod) s.uc(b[(i + 1) % n], b[i], [0, 2.6, 0]); }); s.koy(k, 'boya', '#f0e6d2');
  m.cubuk([0, 0, 0], [0, 2.7, 0], 0.045, 3); m.koy(k, 'metal', '#8d8578'); m.blok(0, 0.7, 0, 0.8, 0.05, 0.8, 'xXYzZ'); if (k.lod) { m.koy(k, 'ahsap'); return; }
  for (let i = 0; i < 3; i++) m.icinde([0, 0, 0], (i * Math.PI * 2) / 3 + 0.2, () => m.blok(0, 0.4, 0.78, 0.4, 0.06, 0.4, 'xXYzZ').blok(0, 0, 0.99, 0.38, 0.9, 0.05, 'xXYzZ').blok(0, 0, 0.62, 0.36, 0.4, 0.04, 'zZ')); m.koy(k, 'ahsap', '#a8764a');
}
function direk(k: Kurucu) {
  const n = k.lod === 0 ? 10 : 4; new Ag().halkalar([daire(0, -0.5, 0, 0.7, n), daire(0, 0.35, 0, 0.7, n), daire(0, 0.36, 0, 0.45, n), daire(0, 0.8, 0, 0.42, n)]).koy(k, 'mermer', '#d9d3c6'); new Ag().cubuk([0, 0.8, 0], [0, 14, 0], k.lod === 2 ? 0.16 : 0.1, n, 0.05).koy(k, 'boya', '#f1f1ee'); if (k.lod === 0) k.kubbe(0.13, 0.2, 'altin', 0, 13.98, 0, 10);
}

/** Boğaz vapur iskelesi: taş subasman, sivri kemerli pencereler, geniş ahşap saçak, kiremit çatı, orta köşk */
function iskele(k: Kurucu) {
  const lod = k.lod, W = 22, D = 10, H = 5.2, duvar = '#f0e8d6', yesil = '#3f6b62', kir = '#b1583c', c = new Ag(), s = lod === 0 ? new Ag() : null, g = new Ag();
  g.blok(0, -4, 0.5, W + 6, 4.35, D + 7).koy(k, 'tas', '#bdb3a0'); g.blok(0, 0.35, 0, W + 0.4, 0.8, D + 0.4, 'xXYzZ').koy(k, 'tas', '#cbbfa8'); g.blok(0, 1.15, 0, W, H - 1.15, D, 'xXzZ').blok(0, H, 0, 8.4, 3.6, 7.4, 'xXzZ').koy(k, 'siva', duvar);
  if (lod === 2) { kirmaCati(g, 0, H, 0, W, D, 2.4, 1.9, 0.9).koy(k, 'kiremit', kir); kirmaCati(g, 0, H + 3.6, 0, 8.4, 7.4, 2, 1.2, 0.9).koy(k, 'kiremit', kir); return; }
  for (const [ry, en, o, kap] of [[0, W, D, 1], [Math.PI, W, D, 1], [Math.PI / 2, D, W, 0], [-Math.PI / 2, D, W, 0]] as const) {
    const n = Math.round(en / 2.45), a = en / n, yer: N3 = [Math.sin(ry) * (o / 2), 0, Math.cos(ry) * (o / 2)], kur = () => { for (let i = 0; i < n; i++) { const x = -en / 2 + (i + 0.5) * a, kp = kap && Math.abs(i - (n - 1) / 2) < 1.6; pencere(c, s, x, kp ? 0.42 : 1.55, 1.25, kp ? 2.95 : 1.82, { kemer: true, c: 0.15, d: 0.12, bolme: [1, 2], denizlik: !kp }); } }; c.icinde(yer, ry, () => (s ? s.icinde(yer, ry, kur) : kur()));
    if (s) g.icinde(yer, ry, () => { g.kutu(-en / 2 - 0.12, 4.42, 0, en / 2 + 0.12, 4.52, 0.12, 'xXyYZ').kutu(-en / 2 - 0.12, 4.95, 0, en / 2 + 0.12, 5.1, 0.16, 'xXyYZ'); for (let i = 0; i <= n; i++) g.kutu(-en / 2 + i * a - 0.13, 1.15, 0, -en / 2 + i * a + 0.13, 4.42, 0.09, 'xXZ'); });
    const oy = ry % Math.PI ? 7.4 : 8.4, od = ry % Math.PI ? 8.4 : 7.4, ust: N3 = [Math.sin(ry) * (od / 2), 0, Math.cos(ry) * (od / 2)], kur2 = () => { for (const x of dizi(-oy / 2 + 1.3, oy / 2 - 1.3, 3)) pencere(c, s, x, H + 1.7, 0.95, 0.85, { kemer: true, c: 0.12, d: 0.1, bolme: [1, 0] }); }; c.icinde(ust, ry, () => (s ? s.icinde(ust, ry, kur2) : kur2()));
  }
  c.koy(k, 'cam'); s?.koy(k, 'boya', '#fbf8f0'); g.koy(k, 'boya', yesil);
  if (lod === 0) { const t = new Ag(), z = new Ag(); for (const [ry, en, o] of [[0, W, D], [Math.PI, W, D], [Math.PI / 2, D, W], [-Math.PI / 2, D, W]]) t.icinde([Math.sin(ry) * (o / 2), 0, Math.cos(ry) * (o / 2)], ry, () => t.kutu(-en / 2, 4.52, 0, en / 2, 4.95, 0.06, 'xXZ')); t.koy(k, 'boya', '#2f7f94'); // çini kuşağı, saçak payandaları
    for (const [ry, en, o] of [[0, W, D], [Math.PI, W, D], [Math.PI / 2, D, W], [-Math.PI / 2, D, W]]) z.icinde([Math.sin(ry) * (o / 2), 0, Math.cos(ry) * (o / 2)], ry, () => { for (const x of dizi(-en / 2 + 0.1, en / 2 - 0.1, Math.round(en / 2.45))) z.kiris([x, 4.1, 0.06], [x, 5.12, 1.55], 0.12, 0.14).kiris([x, 5.12, 0], [x, 5.12, 1.8], 0.12, 0.12); }); z.koy(k, 'ahsap', '#77513a'); }
  const sac = new Ag(); for (const [y, w, d, p] of [[H, W, D, 1.95], [H + 3.6, 8.4, 7.4, 1.25]]) { sac.halkalar([dortgen(0, y, 0, w + 2 * p, d + 2 * p), dortgen(0, y + 0.2, 0, w + 2 * p, d + 2 * p)], false, false).yelpaze(dortgen(0, y, 0, w + 2 * p, d + 2 * p), true); } sac.koy(k, 'ahsap', '#8c6446');
  kirmaCati(g, 0, H + 0.2, 0, W, D, 2.5, 1.95, 0.9); kirmaCati(g, 0, H + 3.8, 0, 8.4, 7.4, 2.1, 1.25, 0.95); g.koy(k, 'kiremit', kir); if (lod) return;
  k.torna([[0.3, 0], [0.34, 0.3], [0.12, 0.6], [0.2, 0.95], [0.03, 1.7]], 'altin', 0, H + 5.7, 0, 10); const b = new Ag(), i = new Ag(); // babalar ve fenerler
  for (const x of [-12.6, -4.5, 4.5, 12.6]) b.halkalar([daire(x, 0.35, 7.6, 0.24, 8), daire(x, 0.75, 7.6, 0.18, 8), daire(x, 0.85, 7.6, 0.3, 8), daire(x, 0.98, 7.6, 0.26, 8)]); for (const x of [-9, 9]) { b.cubuk([x, 5.1, 6.5], [x, 4.6, 6.5], 0.03, 4); i.halkalar([dortgen(x, 4.2, 6.5, 0.18, 0.18), dortgen(x, 4.6, 6.5, 0.32, 0.32)]); } b.koy(k, 'metal', DEMIR); i.koy(k, 'isik');
}

/** Meydan çeşmesi: köşeleri yuvarlak sebilli kare gövde, sivri kemerli nişler, dalgalı geniş saçak, kurşun çatıda beş küçük kubbe */
function cesme(k: Kurucu) {
  const lod = k.lod, a = 3.5, H = 5.2, mer = '#e9e3d6', altin = '#c99a3e', n = lod === 0 ? 14 : 6, g = new Ag();
  g.halkalar([pahli(0, -3, 0, 10.4, 10.4, 2), pahli(0, 0.2, 0, 10.4, 10.4, 2)]).halkalar([pahli(0, 0.2, 0, 9.4, 9.4, 1.8), pahli(0, 0.4, 0, 9.4, 9.4, 1.8)]).koy(k, 'tas', '#c9c0af'); g.blok(0, 0.4, 0, a * 2, H - 0.4, a * 2, 'xXzZ'); for (const x of [-1, 1]) for (const z of [-1, 1]) g.halkalar([daire(x * a, 0.4, z * a, 1.25, n), daire(x * a, H, z * a, 1.25, n)], true, false); g.koy(k, 'mermer', mer);
  if (lod < 2) {
    const c = new Ag(), s = new Ag(), m = new Ag(), al = new Ag();
    for (let i = 0; i < 4; i++) { const ry = (i * Math.PI) / 2, f = (q: Ag, is: () => void) => q.icinde([Math.sin(ry) * a, 0, Math.cos(ry) * a], ry, is); // niş, kitabe, musluk teknesi, çini ve altın kuşaklar
      f(c, () => f(s, () => pencere(c, lod ? null : s, 0, 0.9, 1.9, 1.7, { kemer: true, c: 0.28, d: 0.22, denizlik: false }))); f(m, () => m.kutu(-0.95, 0.4, 0, 0.95, 0.95, 0.75, 'xXYZ')); if (lod) continue; f(al, () => { al.kutu(-1.9, 4.05, 0, 1.9, 4.55, 0.07, 'xXyYZ').kutu(-0.08, 1.35, 0.03, 0.08, 1.5, 0.3); for (const x of [-1.72, 1.72]) al.kutu(x - 0.1, 0.9, 0, x + 0.1, 3.8, 0.06, 'xXyYZ'); }); f(s, () => { for (const x of [-1.72, 1.72]) s.kutu(x - 0.32, 0.8, 0, x + 0.32, 3.95, 0.03, 'xXyYZ'); }); }
    c.koy(k, 'boya', '#8fb0ad'); s.koy(k, 'mermer', '#f3eee3'); m.koy(k, 'mermer', '#d6cfc0'); al.koy(k, 'altin', altin);
    if (lod === 0) { const p = new Ag(), q = new Ag(); for (const x of [-1, 1]) for (const z of [-1, 1]) { const orta = Math.atan2(x, z); for (const d of [-0.62, 0, 0.62]) { const t = orta + d; q.icinde([x * a + Math.sin(t) * 1.25, 0, z * a + Math.cos(t) * 1.25], t, () => { pencere(q, null, 0, 1.5, 0.52, 1.5, { kemer: true, z: -0.07 }); for (const u of [-0.13, 0, 0.13]) p.icinde([x * a + Math.sin(t) * 1.25, 0, z * a + Math.cos(t) * 1.25], t, () => p.cubuk([u, 1.5, 0.09], [u, 3.1, 0.09], 0.018, 3)); }); } for (const [y, h] of [[0.4, 0.5], [3.55, 0.12], [4.7, 0.14]]) s.halkalar([daire(x * a, y, z * a, 1.25, n), daire(x * a, y, z * a, 1.33, n), daire(x * a, y + h, z * a, 1.33, n), daire(x * a, y + h, z * a, 1.25, n)], false, false); } q.koy(k, 'boya', '#2c3331'); p.koy(k, 'altin', altin); s.koy(k, 'mermer', '#f3eee3'); }
  }
  // saçak: sekizgene yakın dalgalı çizgi, altı ahşap
  const m = lod === 0 ? 40 : lod === 1 ? 16 : 8, dal = (e: number) => (t: number) => { const q = Math.abs(((t / (Math.PI / 2)) % 1) - 0.5) * 2; return e * (1 + 0.17 * (1 - q) ** 1.5 + (lod === 0 ? 0.018 * Math.cos(t * 20) : 0)); }, hal = (y: number, r: number) => daire(0, y, 0, 1, m, dal(r), 0.0001);
  new Ag().halkalar([hal(H - 0.1, 5), hal(H + 0.1, 6.5), hal(H + 0.32, 6.55)], false, false).koy(k, 'ahsap', '#a4683f'); new Ag().halkalar([hal(H + 0.32, 6.55), hal(H + 0.9, 5), hal(H + 1.9, 2.6)], true).koy(k, 'kursun', '#808d94'); const kub = (x: number, z: number, r: number, y: number) => { new Ag().halkalar([daire(x, y - 0.6, z, r, 8), daire(x, y + 0.55, z, r, 8)], false, false).koy(k, 'kursun', '#8b979d'); if (lod === 2) { new Ag().halkalar([daire(x, y + 0.55, z, r, 6), daire(x, y + 0.55 + r * 0.95, z, r * 0.3, 6)]).koy(k, 'kursun', '#808d94'); return; } k.kubbe(r * 1.06, r * 0.95, 'kursun', x, y + 0.55, z, 14, '#808d94'); if (lod === 0) k.torna([[0.05, 0], [0.13, 0.2], [0.05, 0.38], [0.09, 0.52], [0.01, 0.95]], 'altin', x, y + 0.5 + r * 0.95, z, 8); };
  kub(0, 0, 1.35, H + 1.9); for (const x of [-1, 1]) for (const z of [-1, 1]) if (lod < 2) kub(x * 3, z * 3, 0.75, H + 1.1);
}

type OtelRenk = { duvar: string; taban: string; suS: string; cati: string };
/** Yatay cephe döngüsü: dört yüz için dönüş, en ve derinlik */
const YUZ = (W: number, D: number) => [[0, W, D], [Math.PI / 2, D, W], [Math.PI, W, D], [-Math.PI / 2, D, W]] as const;
const yuzYeri = (ry: number, o: number): N3 => [Math.sin(ry) * (o / 2), 0, Math.cos(ry) * (o / 2)];
/** Köşede dikey tabela kutusu: gövde ve iki ışıklı yüz (yazısız) */
function tabela(k: Kurucu, x: number, y0: number, y1: number, z: number) {
  const g = new Ag(), i = new Ag(); if (k.lod === 2) { i.kutu(x, y0, z - 0.4, x + 1.5, y1, z + 0.4, 'zZ').koy(k, 'isik'); return; }
  i.kutu(x + 0.32, y0 + 0.12, z - 0.24, x + 1.42, y1 - 0.12, z + 0.24, 'zZX').koy(k, 'isik'); g.kutu(x + 0.22, y1 - 0.12, z - 0.27, x + 1.52, y1, z + 0.27).kutu(x + 0.22, y0, z - 0.27, x + 1.52, y0 + 0.12, z + 0.27); if (k.lod === 0) { g.kutu(x + 0.22, y0 + 0.12, z - 0.27, x + 0.32, y1 - 0.12, z + 0.27, 'xXzZ'); for (const y of [y0 + 1, y1 - 1]) g.cubuk([x, y, z], [x + 0.25, y, z], 0.05, 4); } g.koy(k, 'metal', '#3a3f44');
}
/** Klasik taş otel: zemin kat kemerleri, dökme demir balkonlar, kornişler, mansart çatı ve teras */
function otelKlasik(k: Kurucu) {
  const lod = k.lod, W = 15.4, D = 13, z0 = 4.6, kat = 3.3, m = 5, E = z0 + m * kat, r: OtelRenk = { duvar: '#e2d5bb', taban: '#cdbd9f', suS: '#f0e8d8', cati: '#65737b' }, g = new Ag(), c = new Ag(), s = lod === 0 ? new Ag() : null, su = new Ag(), isik = new Ag();
  if (lod < 2) g.kutu(-W / 2 - 0.15, -3, -D / 2 - 0.15, W / 2 + 0.15, z0, D / 2 + 0.15, 'xXzZY').koy(k, 'tas', r.taban); g.kutu(-W / 2, lod === 2 ? -3 : z0, -D / 2, W / 2, E, D / 2, 'xXzZ').koy(k, 'tas', r.duvar);
  const cat = [dortgen(0, E + 0.1, 0, W + 0.2, D + 0.2), dortgen(0, E + 2.9, 0, W - 2.6, D - 2.6)]; g.halkalar(cat).koy(k, 'kursun', r.cati);
  if (lod === 2) { for (const [ry, en, o] of YUZ(W, D)) c.icinde(yuzYeri(ry, o), ry, () => { for (const [y, h] of ry === Math.PI ? [] : ry ? [[z0 + 0.8, 15]] : [[1, 2.8], [z0 + 0.8, 15]]) c.dort([-en / 2 + 1, y, 0.25], [en / 2 - 1, y, 0.25], [en / 2 - 1, y + h, 0.25], [-en / 2 + 1, y + h, 0.25]); }); c.koy(k, 'boya', '#a79c87'); isik.kutu(-W / 2 - 0.3, E - 0.1, -D / 2 - 0.3, W / 2 + 0.3, E + 0.25, D / 2 + 0.3, 'xXzZ').koy(k, 'isik'); tabela(k, W / 2, 7, 18, D / 2 - 0.6); return; }
  for (const [ry, en, o] of YUZ(W, D)) {
    const on = ry === 0, arka = ry === Math.PI, n = on || arka ? 5 : 4, a = (en - 1.2) / n, yer = yuzYeri(ry, o);
    const kur = () => { for (let i = 0; i < n; i++) { const x = -en / 2 + 0.6 + (i + 0.5) * a, orta = on && i === 2; if (lod === 1) { if (!arka) pencere(c, null, x, 1, 1.7, 2.6, { z: 0.16 }); if (on) for (let q = 0; q < m; q++) pencere(c, null, x, z0 + 0.75 + q * kat, 1.25, 1.9); else pencere(c, null, x, z0 + 0.75, 1.1, m * kat - 1.4); continue; }
      if (!orta) pencere(c, on ? s : null, x, 1, 1.75, 1.75, { kemer: true, c: 0.2, d: 0.3, z: on ? 0.15 : 0.06, denizlik: false }); for (let q = 0; q < m; q++) { const y = z0 + 0.55 + q * kat; if (on) s!.dort([x - 0.04, y, 0.07], [x + 0.04, y, 0.07], [x + 0.04, y + 2.15, 0.07], [x - 0.04, y + 2.15, 0.07]); if (on) pencere(c, s, x, y, 1.2, 2.15, { c: 0.18, d: 0.14, tac: q < 1, denizlik: false }); else { pencere(c, null, x, y + 0.35, 1.15, 1.75, { z: -0.09 }); s!.kutu(x - 0.78, y + 0.15, 0, x + 0.78, y + 0.35, 0.2, 'YZ'); } } } };
    c.icinde(yer, ry, () => (s ? s.icinde(yer, ry, kur) : kur()));
    su.icinde(yer, ry, () => { const h = en / 2; for (const [y, t, d] of (lod ? [[z0 - 0.2, 0.45, 0.4]] : [[z0 - 0.25, 0.25, 0.32], [z0, 0.2, 0.5], [z0 + 2 * kat - 0.05, 0.2, 0.2], [E - 0.6, 0.3, 0.3], [E - 0.3, 0.42, 0.65]])) su.kutu(-h - d, y, 0, h + d, y + t, d, lod ? 'YZ' : 'yYZ'); if (lod === 0) { for (const u of [-1, 1]) su.kutu(u * h - (u > 0 ? 0.5 : 0), z0 + 0.2, 0, u * h + (u > 0 ? 0 : 0.5), E - 0.6, 0.12, 'xXZ'); } });
    isik.icinde(yer, ry, () => { const h = en / 2 + 0.72; isik.kutu(-h, E + 0.12, 0, h, E + 0.3, 0.72, lod ? 'YZ' : 'yYZ'); });
  }
  c.koy(k, 'cam'); s?.koy(k, 'mermer', r.suS); su.koy(k, 'mermer', r.suS);
  // giriş: camlı kapı, ışıklı alınlı saçak
  const f = D / 2; c.dort([-1.3, 0.25, f + 0.2], [1.3, 0.25, f + 0.2], [1.3, 3, f + 0.2], [-1.3, 3, f + 0.2]).koy(k, 'cam', '#3a4a52'); g.kutu(-1.62, 3.35, f + 0.15, 1.62, 3.47, f + 2.6).koy(k, 'metal', '#3a3f44'); isik.kutu(-1.68, 3.47, f + 0.15, 1.68, 3.85, f + 2.66, 'xXYZ'); isik.koy(k, 'isik'); tabela(k, W / 2, 6.2, 18.6, f - 0.7);
  const b = new Ag(); if (lod) { b.cubuk([0, E + 2.9, 0], [0, E + 8, 0], 0.15, 3).koy(k, 'boya', '#f1f1ee'); return; }
  g.kutu(-1.72, -0.5, f + 0.1, 1.72, 0.2, f + 1.5, 'xXYZ').koy(k, 'mermer', '#d8d1c1'); for (const x of [-1.5, 1.5]) b.cubuk([x, 0.2, f + 2.4], [x, 3.35, f + 2.4], 0.06, 4); for (const x of [-1.34, 1.34]) b.kutu(x - 0.05, 0.2, f + 0.18, x + 0.05, 3.05, f + 0.28, 'xXZ');
  // balkonlar: ilk katta üç aks, üstte iki yan aks, son katta orta aks
  const a = (W - 1.2) / 5; for (let q = 0; q < m; q++) for (const i of q === 0 ? [-1, 0, 1] : q === m - 1 ? [0] : [-1, 1]) { const x = i * a, y = z0 + 0.42 + q * kat; g.kutu(x - 1.1, y - 0.16, f, x + 1.1, y, f + 0.85, 'xXyYZ'); b.kutu(x - 1.08, y + 0.95, f + 0.78, x + 1.08, y + 1.02, f + 0.84, 'YZz'); for (const u of [-1.05, 1.05]) b.kutu(x + u - 0.03, y + 0.95, f, x + u + 0.03, y + 1.02, f + 0.8, 'xXY'); for (const u of dizi(-1.05, 1.05, 3)) b.cubuk([x + u, y, f + 0.81], [x + u, y + 0.96, f + 0.81], 0.022, 3); } g.koy(k, 'mermer', r.suS);
  // çatı: pencereler, teras korkuluğu, pergola, bayrak direği
  for (const x of [-4.9, 0, 4.9]) { g.kutu(x - 0.85, E + 0.3, f - 1.9, x + 0.85, E + 2.2, f + 0.02, 'xXYZ'); c.dort([x - 0.55, E + 0.65, f + 0.06], [x + 0.55, E + 0.65, f + 0.06], [x + 0.55, E + 1.95, f + 0.06], [x - 0.55, E + 1.95, f + 0.06]); } g.koy(k, 'mermer', r.suS); c.koy(k, 'cam');
  const T = E + 2.9, tw = W / 2 - 1.5, td = D / 2 - 1.5; for (const [p, q] of [[[-tw, td], [tw, td]], [[tw, td], [tw, -td]], [[tw, -td], [-tw, -td]], [[-tw, -td], [-tw, td]]] as [N2, N2][]) { b.cubuk([p[0], T + 1, p[1]], [q[0], T + 1, q[1]], 0.035, 3); for (const t of dizi(0, 1, 4).slice(1)) b.cubuk([p[0] + (q[0] - p[0]) * t, T, p[1] + (q[1] - p[1]) * t], [p[0] + (q[0] - p[0]) * t, T + 1, p[1] + (q[1] - p[1]) * t], 0.025, 3); } b.koy(k, 'metal', '#363c40');
  g.blok(-3.6, T, -2.4, 3, 2.5, 3, 'xXYzZ').koy(k, 'tas', r.duvar); const sm = new Ag(); for (const [x, z] of [[1.6, 2.4], [4.2, 0.4]] as N2[]) { sm.halkalar([daire(x, T + 2.1, z, 1.35, 6), daire(x, T + 2.7, z, 0.05, 6)], false, false).yelpaze(daire(x, T + 2.1, z, 1.35, 6), true); b.cubuk([x, T, z], [x, T + 2.6, z], 0.035, 3); } sm.koy(k, 'boya', '#f1e7d2'); b.cubuk([0, T, 0], [0, T + 6, 0], 0.07, 4, 0.035).koy(k, 'boya', '#f1f1ee');
}
/** Modern otel: cam zemin kat, düşey kanatlı cepheler, kaydırılmış balkonlar, camlı çatı katı */
function otelModern(k: Kurucu) {
  const lod = k.lod, W = 15.6, D = 13.2, z0 = 4.8, kat = 3.2, m = 5, E = z0 + m * kat, duvar = '#ece9e2', koyu = '#4a5157', ahs = '#a9764c', g = new Ag(), c = new Ag(), w = new Ag(), isik = new Ag(), f = D / 2;
  c.kutu(-W / 2 + 0.7, lod === 2 ? -3 : -0.2, -f + 0.7, W / 2 - 0.7, z0 - 0.3, f - 0.7, 'xXzZ').koy(k, 'cam', lod === 2 ? '#5b666c' : '#2c3b45'); if (lod < 2) g.kutu(-W / 2 + 0.3, -3, -f + 0.3, W / 2 - 0.3, 0.2, f - 0.3, 'xXYzZ').koy(k, 'beton', '#b9b5ab'); g.kutu(-W / 2, z0 - 0.4, -f, W / 2, E + 0.6, f, 'xXyzZY').koy(k, 'boya', duvar);
  if (lod === 2) { for (const [ry, en, o] of YUZ(W, D)) c.icinde(yuzYeri(ry, o), ry, () => { if (ry !== Math.PI) c.dort([-en / 2 + 1, z0 + 0.6, 0.25], [en / 2 - 1, z0 + 0.6, 0.25], [en / 2 - 1, E - 0.4, 0.25], [-en / 2 + 1, E - 0.4, 0.25]); }); c.koy(k, 'cam', '#8d9294'); isik.kutu(-W / 2 - 0.2, E + 0.6, -f - 0.2, W / 2 + 0.2, E + 0.95, f + 0.2, 'xXzZ').koy(k, 'isik'); tabela(k, W / 2, 7, 18, f - 0.7); return; }
  for (const [ry, en, o] of YUZ(W, D)) {
    const on = ry === 0, n = on || ry === Math.PI ? 5 : 4, a = en / n, yer = yuzYeri(ry, o);
    c.icinde(yer, ry, () => { for (let q = 0; q < m; q++) { const y = z0 + 0.35 + q * kat; if (lod) { c.dort([-en / 2 + 0.6, y, 0.12], [en / 2 - 0.6, y, 0.12], [en / 2 - 0.6, y + 2.3, 0.12], [-en / 2 + 0.6, y + 2.3, 0.12]); continue; } for (let i = 0; i < n; i++) { const x = -en / 2 + (i + 0.5) * a, k2 = on ? 0 : ((q + i) % 2) * 0.35 - 0.17; c.dort([x - a / 2 + 0.42 + k2, y, 0.04], [x + a / 2 - 0.42 + k2, y, 0.04], [x + a / 2 - 0.42 + k2, y + 2.3, 0.04], [x - a / 2 + 0.42 + k2, y + 2.3, 0.04]); } } });
    if (lod === 0) { g.icinde(yer, ry, () => { for (let q = 0; q <= m; q++) g.kutu(-en / 2 - 0.18, z0 - 0.12 + q * kat, 0, en / 2 + 0.18, z0 + 0.12 + q * kat, 0.18, 'yYZ'); }); w.icinde(yer, ry, () => { for (let q = 0; q < m; q++) for (let i = 0; i < n; i++) { const x = -en / 2 + (i + 0.5) * a, y = z0 + 0.35 + q * kat, k2 = on ? 0 : ((q + i) % 2) * 0.35 - 0.17, r = x + a / 2 - 0.42 + k2; w.kutu(r, y - 0.2, 0, r + 0.16, y + 2.6, 0.32, 'xXZ'); if (!on) w.kutu(r - 0.5, y - 0.2, 0, r - 0.44, y + 2.6, 0.14, 'xXZ'); } }); }
    isik.icinde(yer, ry, () => { const h = en / 2 + 0.22; isik.kutu(-h, E + 0.6, -0.02, h, E + 0.82, 0.22, lod ? 'YZ' : 'yYZ'); });
  }
  c.koy(k, 'cam'); g.koy(k, 'boya', '#dbd7ce'); w.koy(k, 'ahsap', ahs);
  // çekme kat, teras, giriş saçağı
  g.kutu(-W / 2 + 2.6, E + 3.5, -f + 1.2, W / 2 - 1.4, E + 3.8, f - 2.6).koy(k, 'boya', koyu); c.kutu(-W / 2 + 3.2, E + 0.6, -f + 1.8, W / 2 - 2.6, E + 3.5, f - 3.6, 'xXzZ').koy(k, 'cam', '#33444e'); g.kutu(-3, 3.3, f - 0.7, 3, 3.45, f + 2.5).koy(k, 'boya', koyu); isik.kutu(-3.06, 3.45, f - 0.7, 3.06, 3.8, f + 2.56, 'xXYZ').koy(k, 'isik'); tabela(k, W / 2, 6.4, 19, f - 0.7);
  const b = new Ag(); b.cubuk([-W / 2 + 1.6, E + 0.6, f - 1.2], [-W / 2 + 1.6, E + 7.4, f - 1.2], lod ? 0.15 : 0.07, lod ? 3 : 5, 0.04).koy(k, 'boya', '#f1f1ee'); if (lod) return;
  for (const x of [-2.8, 2.8]) b.cubuk([x, 0.2, f + 2.3], [x, 3.3, f + 2.3], 0.07, 6); for (const [ry, en, o] of YUZ(W, D)) b.icinde(yuzYeri(ry, o), ry, () => { for (const x of dizi(-en / 2 + 0.7, en / 2 - 0.7, 4)) b.kutu(x - 0.22, 0.2, -0.66, x + 0.22, z0 - 0.4, -0.22, 'xXzZ'); }); for (const x of [-1.4, 0, 1.4]) b.kutu(x - 0.05, 0.2, f - 0.72, x + 0.05, 3.1, f - 0.6, 'xXZ'); b.koy(k, 'metal', koyu); g.kutu(-3.4, -0.5, f - 0.3, 3.4, 0.12, f + 1.7, 'xXYZ').koy(k, 'beton', '#cfcac0');
  // ön balkonlar: cam korkuluklu, dama düzeninde
  for (let q = 0; q < m; q++) for (let i = 0; i < 5; i++) if ((q + i) % 2 === 0) { const x = -W / 2 + (i + 0.5) * (W / 5), y = z0 + 0.12 + q * kat; g.kutu(x - 1.32, y - 0.14, f, x + 1.32, y + 0.06, f + 1.15, 'xXyYZ'); c.kutu(x - 1.3, y + 0.06, f + 1.04, x + 1.3, y + 1, f + 1.1, 'zZ').kutu(x - 1.3, y + 0.06, f + 0.2, x - 1.26, y + 1, f + 1.04, 'xX').kutu(x + 1.26, y + 0.06, f + 0.2, x + 1.3, y + 1, f + 1.04, 'xX'); w.kutu(x - 1.32, y + 1, f + 1.02, x + 1.32, y + 1.06, f + 1.12, 'yYzZ'); } g.koy(k, 'boya', '#dbd7ce'); c.koy(k, 'cam', '#6f8791'); w.koy(k, 'metal', koyu);
  const T = E + 0.6; for (const [x, z] of [[-1.5, f - 1.4], [2, f - 1.4], [5.2, f - 1.4]] as N2[]) { w.halkalar([dortgen(x, T + 2.2, z, 2, 2), dortgen(x, T + 2.6, z, 0.1, 0.1)], false, false).yelpaze(dortgen(x, T + 2.2, z, 2, 2), true); g.cubuk([x, T, z], [x, T + 2.5, z], 0.035, 3); } w.koy(k, 'boya', '#e9dfca'); g.koy(k, 'metal', koyu); const y = new Ag(); for (const x of aralik(-5, 7, 2.4)) y.blok(x, T, f - 0.5, 1.7, 0.75, 0.4, 'xXYzZ'); y.koy(k, 'cim', '#5f7d43');
}

const S = (id: string, yaricap: number, yukseklik: number, duzluk: number, kur: (k: Kurucu) => void): Simge => ({ id, yaricap, yukseklik, duzluk, kur });
export const SOKAK: Simge[] = [
  S('sokak-lambasi', 0.5, 5.1, 0, lamba), S('bank', 1, 0.95, 0, bank), S('semsiye-masa', 1.5, 2.75, 0, semsiye), S('direk-bayrak', 0.8, 14.2, 0, direk),
  S('iskele-binasi', 17, 13, 16, iskele), S('cesme', 7.8, 11, 8, cesme), S('otel-1', 11.5, 31, 11, otelKlasik), S('otel-2', 11.5, 29, 11, otelModern),
];
