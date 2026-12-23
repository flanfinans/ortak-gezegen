/** Deniz taşıtları ve araçlar. Burun +x; teknelerde su hattı y = 0, araçlarda yol yüzü y = 0. Kopyalanacak parçalar olduğundan üçgen sayısı sıkı tutulur. */
import type { Kurucu, Simge } from '../motor/kurucu';
import { Ag, ara, aralik, daire, dortgen, pahli, pencere, type N2, type N3 } from './yardimci-yapi';

type Govde = { kic: number; bas: number; yari: number; /** kıç ve baş yuvarlaklığının boyu (0–1) */ kicPay?: number; basPay?: number; us?: number; /** kıçta kalan genişlik oranı */ ayna?: number };
/** Boy oranı t'de (0 kıç, 1 baş) yarı genişlik oranı */
const enOrani = ({ kicPay = 0.12, basPay = 0.42, us = 2, ayna = 0 }: Govde, t: number) => (t < kicPay ? ayna + (1 - ayna) * Math.sqrt(Math.max(0, 1 - ((kicPay - t) / kicPay) ** 2)) : t > 1 - basPay ? 1 - ((t - 1 + basPay) / basPay) ** us : 1);
/** x konumunda gövde kenarının z değeri */
const kenarZ = (o: Govde, x: number) => enOrani(o, (x - o.kic) / (o.bas - o.kic)) * o.yari;
/** Teknenin plan çizgisi: yatay halka; `y` boy oranına göre yükseklik (şiyer) verebilir */
function plan(o: Govde, y: number | ((t: number) => number), n: number, pay = 0): N3[] {
  const { kic, bas, yari, kicPay = 0.12 } = o, Y = typeof y === 'number' ? () => y : y;
  const en = (t: number) => { const w = enOrani(o, t); return Math.max(0.02, w * yari + pay * Math.min(1, w * 3)); };
  // uçlarda sık, ortada seyrek örnekleme
  const ts = Array.from({ length: n }, (_, i) => { const u = i / (n - 1); return u < 0.3 ? kicPay * 1.02 * (1 - Math.cos((u / 0.3) * Math.PI / 2)) : ara(kicPay * 1.02, 1, Math.sin((((u - 0.3) / 0.7) * Math.PI) / 2) ** 0.9); });
  const sag = ts.map((t): N3 => [ara(kic, bas, t), Y(t), en(t)]); return [...sag, ...sag.slice().reverse().map(([a, b, c]): N3 => [a, b, -c])];
}
/** Kapalı halka boyunca ince korkuluk: dikmeler ve yatay çubuklar */
function korkuluk(g: Ag, h: N3[], yuk: number, cubuk: number[], adim: number, r = 0.028) {
  const yol = [...h, h[0]]; for (const c of cubuk) g.boyunca(Array.from({ length: 3 }, (_, i) => { const a = (i / 3) * Math.PI * 2 + 0.5; return [Math.cos(a) * r, c + Math.sin(a) * r] as N2; }), yol);
  let kal = 0; for (let i = 0; i < h.length; i++) { const a = h[i], b = yol[i + 1], u = Math.hypot(b[0] - a[0], b[2] - a[2]); while (kal < u) { const t = kal / u, p: N3 = [ara(a[0], b[0], t), ara(a[1], b[1], t), ara(a[2], b[2], t)]; g.cubuk(p, [p[0], p[1] + yuk, p[2]], r * 1.1, 3); kal += adim; } kal -= u; }
}
/** Can simidi (xy düzleminde, +z'ye bakar) */
function simit(g: Ag, x: number, y: number, z: number, r: number, k: number, n = 8) {
  const h = (R: number, d: number) => Array.from({ length: n }, (_, i): N3 => { const a = (i / n) * Math.PI * 2; return [x + Math.cos(a) * R, y + Math.sin(a) * R, z + d]; }), a = h(r, 0), b = h(r - k * 0.5, k * 0.6), c = h(r - k, 0);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; g.dort(a[i], a[j], b[j], b[i]).dort(b[i], b[j], c[j], c[i]); }
}

// —— Şehir Hatları vapuru (66 m)
function vapur(k: Kurucu) {
  const lod = k.lod, koyu = '#1b2025', turuncu = '#c9661f', beyaz = '#f3f0e8', n = lod === 0 ? 17 : lod === 1 ? 7 : 4, siy = (h: number, e: number) => (t: number) => h + e * (Math.max(0, t - 0.55) / 0.45) ** 2 + e * 0.25 * (Math.max(0, 0.25 - t) / 0.25) ** 2;
  const G = (kic: number, bas: number, yari: number): Govde => ({ kic, bas, yari, kicPay: 0.13, basPay: 0.4, us: 2.1, ayna: 0.12 });
  if (lod === 2) {
    new Ag().halkalar([plan(G(-31, 30, 5.6), -1.5, n), plan(G(-32.6, 32.6, 6.2), 2, n)]).koy(k, 'boya', koyu); new Ag().halkalar([plan(G(-32.6, 32.6, 6.2), 2, n), plan(G(-33, 33.4, 6.3), 3.7, n)]).kutu(-26, 3.7, -5.4, 20, 5.6, 5.4, 'xXzZ').kutu(-29, 5.6, -6, 21, 6, 6, 'xXYzZ').kutu(-22, 6, -4.6, 13, 8.5, 4.6, 'xXzZY').kutu(8, 8.5, -3.2, 14.5, 11.4, 3.2, 'xXzZY').koy(k, 'boya', beyaz);
    new Ag().blok(-3.5, 8.5, 0, 4, 6.1, 3, 'xXzZ').koy(k, 'boya', '#d9a51c'); new Ag().blok(-3.5, 14.6, 0, 4, 1.6, 3, 'xXzZY').koy(k, 'boya', koyu); const c2 = new Ag(); for (const s of [-1, 1]) for (const [x0, x1, y, z] of [[-25, 19, 3.95, 5.55], [-21, 12, 6.6, 4.75]]) c2.yelpaze([[x0, y, s * z], [x1, y, s * z], [x1, y + 1.2, s * z], [x0, y + 1.2, s * z]], s < 0); c2.koy(k, 'cam', '#5b6872'); return;
  }
  // gövde: koyu bordo hattı, turuncu kuşak, beyaz küpeşte
  const a0 = plan(G(-30, 28.5, 5.1), -2.4, n), a1 = plan(G(-32.4, 32, 6.1), siy(1.55, 0.7), n), a2 = plan(G(-32.6, 32.5, 6.2), siy(1.95, 0.85), n), a3 = plan(G(-33, 33.6, 6.35), siy(3.55, 1.5), n), a4 = plan(G(-33, 33.6, 6.35), siy(3.55, 1.5), n, -0.22), dk = plan(G(-32.4, 32, 6.1), siy(2.5, 0.9), n, -0.16);
  new Ag().halkalar([a0, a1], true, false).koy(k, 'boya', koyu); new Ag().halkalar([a1, a2], true, false).koy(k, 'boya', turuncu); new Ag().halkalar([a2, a3], true, false).halkalar([a3, a4], false, false).halkalar([a4, dk], false, false).koy(k, 'boya', beyaz); new Ag().yelpaze(dk).koy(k, 'ahsap', '#a98660');
  if (lod === 0) new Ag().halkalar([plan(G(-32.6, 32.4, 6.2), siy(1.9, 0.82), n, 0.02), plan(G(-32.6, 32.4, 6.2), siy(1.98, 0.82), n, 0.22), plan(G(-32.6, 32.4, 6.2), siy(2.22, 0.84), n, 0.22), plan(G(-32.6, 32.4, 6.2), siy(2.3, 0.86), n, 0.03)], false, false).koy(k, 'boya', '#2b2a28');
  const w = new Ag(), cam = new Ag(), cer = lod === 0 ? new Ag() : null, gri = new Ag(), kr = new Ag(), dos = new Ag();
  /** Güverte: gövde çizgisini izleyen döşeme; kalınlık kenarı beyaz */
  const doseme = (kic: number, bas: number, yari: number, y: number, kal: number) => { const u = plan({ kic, bas, yari, kicPay: 0.14, basPay: 0.32, us: 2.3, ayna: 0.25 }, y + kal, n); w.halkalar([plan({ kic, bas, yari, kicPay: 0.14, basPay: 0.32, us: 2.3, ayna: 0.25 }, y, n), u], false, false).yelpaze(plan({ kic, bas, yari, kicPay: 0.14, basPay: 0.32, us: 2.3, ayna: 0.25 }, y, n), true); dos.yelpaze(u); return u; };
  /** Salon: yuvarlatılmış köşeli gövde, iki yanda büyük pencereler */
  const salon = (x0: number, x1: number, yari: number, y0: number, y1: number, pen: number, ph: number, py: number) => {
    const h = (y: number) => pahli((x0 + x1) / 2, y, 0, x1 - x0, yari * 2, lod ? 0.6 : 1.1); w.halkalar([h(y0), h(y1)], false, false);
    for (const s of [0, Math.PI]) { const kur = () => { const m = Math.round((x1 - x0 - 3) / (lod ? pen * 2.9 : pen * 1.38)), a = (x1 - x0 - 3) / m; for (let i = 0; i < m; i++) pencere(cam, cer, -(x1 - x0) / 2 + 1.5 + (i + 0.5) * a, py, lod ? a * 0.8 : pen, ph, { c: 0.08, d: 0.05, denizlik: false }); }, yer: N3 = [(x0 + x1) / 2, 0, s ? -yari : yari]; cam.icinde(yer, s, () => (cer ? cer.icinde(yer, s, kur) : kur())); }
    for (const [x, s] of [[x1, Math.PI / 2], [x0, -Math.PI / 2]] as N2[]) { const yer: N3 = [x, 0, 0], kur = () => { for (const u of lod ? [0] : [-1, 0, 1]) pencere(cam, cer, u * (yari * 0.52), py, lod ? yari * 1.2 : yari * 0.36, ph, { c: 0.08, d: 0.05, denizlik: false }); }; cam.icinde(yer, s, () => (cer ? cer.icinde(yer, s, kur) : kur())); }
  };
  salon(-25.5, 17.5, 4.75, 2.5, 5.35, 1.55, 1.35, 3.55); const g1 = doseme(-31.4, 25.5, 6.15, 5.35, 0.26);
  salon(-20.5, 12.5, 4.1, 5.6, 8.35, 1.5, 1.3, 6.6); const g2 = doseme(-26, 16.5, 5.5, 8.35, 0.24);
  // kaptan köşkü: öne eğik camlar, yan kanatlar
  const K = (y: number, e: number) => pahli(11.4 + e / 2, y, 0, 5.6 + e, 6, 0.8); w.halkalar([K(8.6, 0), K(9.55, 0)], false, false).halkalar([K(10.75, 0.7).map((p) => [p[0], p[1], p[2] * 1.02] as N3), K(11, 0.7)], false, true); cam.halkalar([K(9.55, -0.1).map((p) => [p[0], p[1], p[2] * 0.985] as N3), K(10.75, 0.55).map((p) => [p[0], p[1], p[2] * 0.985] as N3)], false, false);
  w.halkalar([pahli(11.6, 11, 0, 7.6, 7.2, 1), pahli(11.6, 11.2, 0, 7.6, 7.2, 1)]).yelpaze(pahli(11.6, 11, 0, 7.6, 7.2, 1), true);
  // baca: hafif geriye yatık elips
  const baca = (y: number, r: number) => daire(-3.2 - (y - 8.6) * 0.07, y, 0, r, lod === 0 ? 20 : 8).map(([x, b, z]) => [-3.2 - (y - 8.6) * 0.07 + (x + 3.2 + (y - 8.6) * 0.07) * 1.4, b, z] as N3);
  w.halkalar([pahli(-3.5, 8.6, 0, 8.6, 4.6, 0.7), pahli(-3.5, 10, 0, 8.2, 4.2, 0.7)]).koy(k, 'boya', beyaz); new Ag().halkalar([baca(10, 1.75), baca(14.6, 1.6)], true, false).koy(k, 'boya', '#dba51f'); new Ag().halkalar([baca(14.6, 1.61), baca(16.2, 1.56)], true).koy(k, 'boya', koyu);
  gri.cubuk([8.6, 11.2, 0], [8.2, 20.5, 0], 0.13, lod ? 3 : 6, 0.05);
  if (lod === 0) {
    // lombozlar, dikmeler, korkuluklar, oturma sıraları
    const lo = new Ag(); for (const s of [-1, 1]) for (const x of aralik(-21, 13, 2.6)) lo.yelpaze(Array.from({ length: 8 }, (_, i): N3 => { const a = (i / 8) * Math.PI * 2, y = Math.sin(a) * 0.2; return [x + Math.cos(a) * 0.2, 0.95 + y, s * (5.98 + y * 0.25)]; }), s < 0); lo.koy(k, 'cam', '#5d6b74');
    for (const s of [-1, 1]) { for (const x of aralik(-28, 16.5, 3.2)) kr.cubuk([x, 2.6, s * 5.95], [x, 5.35, s * 5.95], 0.06, 4); for (const x of aralik(-25, 11, 3.2)) kr.cubuk([x, 5.6, s * 5.3], [x, 8.35, s * 5.3], 0.05, 4); }
    korkuluk(kr, g1.map(([a, b, c]) => [a * 0.995, b, c * 0.985] as N3), 1.08, [0.38, 0.72, 1.08], 1.7); korkuluk(kr, g2.map(([a, b, c]) => [a * 0.993, b, c * 0.98] as N3), 1.02, [0.5, 1.02], 1.9);
    const si = new Ag(); for (const s of [-1, 1]) for (const x of aralik(-19, 11.5, 2.9)) si.blok(x, 5.95, s * 4.75, 2.1, 0.07, 0.42).blok(x, 6.05, s * 4.52, 2.1, 0.5, 0.06, 'xXYzZ').blok(x, 5.6, s * 4.75, 1.7, 0.35, 0.08, 'xXzZ'); for (const x of [-29, -27, -25, -23]) for (const z of [-1.9, 1.9]) si.blok(x, 5.95, z, 0.42, 0.07, 2.9).blok(x - 0.2, 6.05, z, 0.06, 0.5, 2.9, 'xXYzZ'); for (const x of [15, 17.5]) for (const z of [-1.7, 1.7]) si.blok(x, 5.95, z, 0.42, 0.07, 2.6).blok(x - 0.2, 6.05, z, 0.06, 0.5, 2.6, 'xXYzZ'); si.koy(k, 'ahsap', '#8d5c38');
    // can salı kapsülleri, filika, havalandırma, can simitleri
    for (const s of [-1, 1]) { for (const x of [-17, -15.2, -13.4]) w.icinde([x, 9.15, s * 4], 0, () => w.cubuk([-0.7, 0, 0], [0.7, 0, 0], 0.36, 8)).yelpaze(daire(0, 0, 0, 0.36, 8).map(([a, , c]) => [x + 0.7, 9.15 + a, s * 4 + c] as N3), true).yelpaze(daire(0, 0, 0, 0.36, 8).map(([a, , c]) => [x - 0.7, 9.15 + a, s * 4 + c] as N3)); const f: Govde = { kic: 0.2, bas: 5.4, yari: 0.95, kicPay: 0.3, basPay: 0.45 }; new Ag().halkalar([plan({ ...f, yari: 0.35, kic: 0.7, bas: 4.7 }, 9.1, 6), plan(f, 9.8, 6), plan({ ...f, yari: 0.6, kic: 0.7, bas: 4.7 }, 10.25, 6)], false).koy(k, 'boya', '#d8631f', [0, 0, s * 4.3]); for (const x of [0.9, 4.7]) gri.cubuk([x, 8.6, s * 3.2], [x, 10.9, s * 3.4], 0.06, 4).cubuk([x, 10.9, s * 3.4], [x, 10.7, s * 4.5], 0.05, 4); }
    for (const [x, z] of [[-9.5, 2], [-9.5, -2], [-22, 0], [3.4, 0]] as N2[]) w.cubuk([x, 8.6, z], [x, 9.7, z], 0.24, 8).halkalar([daire(x, 9.7, z, 0.45, 8), daire(x, 9.95, z, 0.42, 8), daire(x, 10.1, z, 0.1, 8)]);
    const sm = new Ag(); for (const s of [0, Math.PI]) for (const x of [-22, -8, 6]) sm.icinde([s ? -x : x, 0, 0], s, () => simit(sm, 0, 6.2, 5.62, 0.36, 0.17)); sm.koy(k, 'boya', '#e06a25');
    // direk donanımı, radar, projektör, kapı ağızları, sancak direği
    gri.cubuk([8.5, 15.5, -1.7], [8.5, 15.5, 1.7], 0.05, 4).cubuk([8.5, 13.4, -1.2], [8.5, 13.4, 1.2], 0.05, 4).blok(9.6, 12.7, 0, 0.5, 0.24, 2.3).cubuk([9.6, 11.2, 0], [9.6, 12.7, 0], 0.1, 5).cubuk([-31.6, 5.6, 0], [-32.8, 9.4, 0], 0.05, 4).cubuk([-20, 8.6, 0], [-20.3, 15.5, 0], 0.09, 5, 0.04).cubuk([30.6, 4.4, 0], [30.9, 7.6, 0], 0.05, 4);
    for (const [a, b] of [[[8.3, 19.8, 0], [-20.3, 15.3, 0]], [[8.3, 19.8, 0], [30.8, 7.5, 0]], [[8.4, 15.5, 1.7], [8.4, 11.2, 3.3]], [[8.4, 15.5, -1.7], [8.4, 11.2, -3.3]]] as [N3, N3][]) gri.cubuk(a, b, 0.02, 3);
    const ko = new Ag(), kz = (x: number, y: number) => ara(kenarZ(G(-32.6, 32.5, 6.2), x), kenarZ(G(-33, 33.6, 6.35), x), (y - 1.95) / 1.6) + 0.05; for (const s of [-1, 1]) for (const x of [18.6, -25.6]) ko.yelpaze([[x - 1.1, 2.6, s * kz(x - 1.1, 2.6)], [x + 1.1, 2.6, s * kz(x + 1.1, 2.6)], [x + 1.1, 3.5, s * kz(x + 1.1, 3.5)], [x - 1.1, 3.5, s * kz(x - 1.1, 3.5)]], s < 0); ko.koy(k, 'boya', '#3a4046');
    const is = new Ag().blok(8.2, 20.5, 0, 0.22, 0.3, 0.22).blok(12.6, 11.2, 0, 0.4, 0.4, 0.4); for (const s of [-1, 1]) is.blok(13.2, 10.2, s * 3.12, 0.4, 0.35, 0.2); is.koy(k, 'isik'); kr.koy(k, 'boya', '#e7e5de'); cer!.koy(k, 'boya', '#d5d0c4');
  }
  w.koy(k, 'boya', beyaz); cam.koy(k, 'cam'); gri.koy(k, 'metal', '#c9cdcf'); dos.koy(k, 'boya', '#8fa08f');
}

// —— Deniz otobüsü (katamaran, 38 m)
function denizOtobusu(k: Kurucu) {
  const lod = k.lod, n = lod === 0 ? 10 : lod === 1 ? 5 : 3, b = '#f1f3f3', m = '#1d6fa3';
  for (const s of [-1, 1]) { const G = (e: number): Govde => ({ kic: -18, bas: 18 + e, yari: 1.5 + e * 0.12, kicPay: 0.03, basPay: 0.5, us: 1.7, ayna: 0.9 }), f = (e: number, y: number) => plan(G(e), y, n).map(([a, y0, c]) => [a, y0, c + s * 3.9] as N3); new Ag().halkalar([f(-2, -1.2), f(0, 1)], false, false).koy(k, 'boya', m); new Ag().halkalar([f(0, 1), f(1.2, 2.6)], false).koy(k, 'boya', b); }
  const P = (y: number, x0: number, x1: number, w: number, p = 1.2) => pahli((x0 + x1) / 2, y, 0, x1 - x0, w * 2, lod ? 0.5 : p); // üst yapı öne doğru yatık
  new Ag().halkalar([P(1.5, -17.8, 13, 5.2), P(2.9, -17.8, 15.5, 5.45)], false).yelpaze(P(1.5, -17.8, 13, 5.2), true).koy(k, 'boya', b);
  new Ag().halkalar([P(3.3, -15.95, 13.55, 4.95), P(4.7, -15.95, 10.65, 4.75)], false, false).koy(k, 'cam'); new Ag().halkalar([P(2.9, -16, 14.2, 5), P(3.35, -16, 13.6, 5.02)], false, false).halkalar([P(4.65, -16, 10.9, 4.85), P(5.2, -16, 9.6, 4.7)]).koy(k, 'boya', b);
  new Ag().halkalar([P(5.2, -6, 7.4, 3), P(5.7, -6, 7.2, 3)], false, false).halkalar([P(6.8, -6.2, 5.6, 2.9), P(7.1, -6.2, 5.2, 2.8)]).koy(k, 'boya', b); new Ag().halkalar([P(5.7, -5.95, 7.1, 2.94), P(6.8, -5.95, 5.4, 2.8)], false, false).koy(k, 'cam');
  if (lod === 2) return; const g = new Ag().cubuk([-2, 7.1, 0], [-2.8, 10.5, 0], 0.12, 5, 0.05).blok(-1, 7.7, 0, 0.4, 0.2, 1.8); if (lod) { g.koy(k, 'metal', '#c4cacd'); return; }
  for (const s of [-1, 1]) { for (let i = 0; i < 12; i++) g.kutu(-15 + i * 2.2, 3.35, s > 0 ? 4.86 : -4.97, -14.9 + i * 2.2, 4.7, s > 0 ? 4.97 : -4.86); } korkuluk(g, P(5.2, -15.6, -7, 4.4, 0.6), 1, [0.5, 1], 1.6); g.koy(k, 'metal', '#c4cacd');
}

// —— Küçük ahşap balıkçı teknesi (9 m)
function balikci(k: Kurucu) {
  const lod = k.lod, n = lod === 0 ? 11 : lod === 1 ? 5 : 3, G = (e: number, w: number): Govde => ({ kic: -4 - e * 0.4, bas: 4.2 + e, yari: w, kicPay: 0.3, basPay: 0.55, us: 1.9, ayna: 0.1 }), siy = (h: number, e: number) => (t: number) => h + e * Math.max(0, (t - 0.4) / 0.6) ** 2 + e * 0.35 * Math.max(0, (0.35 - t) / 0.35) ** 2;
  const alt = plan(G(-0.6, 0.85), -0.45, n), su = plan(G(0, 1.3), siy(0.22, 0.15), n), ust = plan(G(0.55, 1.5), siy(0.78, 0.75), n), kup = plan(G(0.62, 1.56), siy(0.95, 0.82), n), ic = plan(G(0.5, 1.56), siy(0.95, 0.82), n, -0.14), dos = plan(G(0.3, 1.4), siy(0.5, 0.5), n, -0.1);
  new Ag().halkalar([alt, su], true, false).koy(k, 'boya', '#8e2f25'); new Ag().halkalar([su, ust], true, false).koy(k, 'boya', '#f2efe6'); new Ag().halkalar([ust, kup], false, false).halkalar([kup, ic], false, false).koy(k, 'boya', '#2b6f97'); new Ag().halkalar([ic, dos], false, false).yelpaze(dos).koy(k, 'ahsap', '#b18557');
  if (lod === 2) { new Ag().blok(-1.4, 0.6, 0, 1.6, 1.7, 1.5, 'xXYzZ').koy(k, 'boya', '#f2efe6'); return; }
  const K = (y: number, d: number) => pahli(-1.5 + d, y, 0, 1.9, 1.7, 0.12); new Ag().halkalar([K(0.55, 0), K(1.5, 0)], false, false).halkalar([K(2.05, 0.04), K(2.15, 0.04)]).koy(k, 'boya', '#f2efe6'); new Ag().halkalar([K(1.5, 0).map((p) => [p[0] * 0.99 - 0.015, p[1], p[2] * 0.96] as N3), K(2.05, 0.04).map((p) => [p[0] * 0.99 - 0.015, p[1], p[2] * 0.96] as N3)], false, false).koy(k, 'cam'); new Ag().halkalar([pahli(-1.42, 2.15, 0, 2.4, 2.05, 0.15), pahli(-1.42, 2.24, 0, 2.4, 2.05, 0.15)]).yelpaze(pahli(-1.42, 2.15, 0, 2.4, 2.05, 0.15), true).koy(k, 'boya', '#2b6f97');
  const g = new Ag().cubuk([0.2, 0.6, 0], [0.25, 4.6, 0], 0.05, lod ? 3 : 6, 0.03); if (lod) { g.koy(k, 'ahsap'); return; }
  for (const x of [-2.4, -1.5, -0.6]) for (const z of [-0.86, 0.86]) new Ag().kutu(x - 0.04, 1.5, z - 0.03, x + 0.04, 2.05, z + 0.03).koy(k, 'boya', '#f2efe6');
  g.cubuk([0.24, 3.9, 0], [2.6, 2.6, 0], 0.035, 5).cubuk([0.25, 4.5, 0], [4.6, 1.8, 0], 0.012, 3).cubuk([0.25, 4.5, 0], [-4.2, 1.25, 0], 0.012, 3).cubuk([-3.4, 0.9, -0.8], [-3.4, 0.9, 0.8], 0.16, 8).blok(1.5, 0.55, 0, 0.9, 0.35, 0.8).koy(k, 'ahsap', '#7b5230'); // direk, bumba, ağ makarası, ambar
  new Ag().halkalar([daire(-3.2, 0.55, 0.1, 0.75, 9), daire(-3.1, 0.85, 0, 0.55, 9, (a) => 1 + 0.12 * Math.sin(3 * a)), daire(-3.1, 1.02, 0, 0.2, 9)]).koy(k, 'boya', '#2f7f6b'); const sm = new Ag(), us = new Ag(); for (const s of [0, Math.PI]) sm.icinde([-1.5, 0, 0], s, () => simit(sm, 0, 1.05, 0.86, 0.26, 0.12)); sm.koy(k, 'boya', '#e06a25'); for (const [x, z] of [[2.2, 1.28], [0, 1.6], [-2.4, 1.45]] as N2[]) for (const s of [-1, 1]) us.cubuk([x, 0.35, s * z], [x, 0.8, s * z], 0.12, 6); us.koy(k, 'boya', '#23272b'); new Ag().blok(0.25, 4.6, 0, 0.12, 0.16, 0.12).koy(k, 'isik');
}

// —— Motor yat (24 m)
function yat(k: Kurucu) {
  const lod = k.lod, n = lod === 0 ? 13 : lod === 1 ? 6 : 3, b = '#f6f6f3', G = (kic: number, bas: number, yari: number, ayna = 0.88): Govde => ({ kic, bas, yari, kicPay: 0.05, basPay: 0.58, us: 2.2, ayna }), siy = (h: number, e: number) => (t: number) => h + e * Math.max(0, (t - 0.35) / 0.65) ** 1.6;
  new Ag().halkalar([plan(G(-11, 9.4, 1.9), -0.8, n), plan(G(-11.6, 11, 2.6), siy(0.35, 0.25), n)], true, false).koy(k, 'boya', '#26323c'); const u = plan(G(-11.8, 12.6, 2.95), siy(1.75, 0.9), n), d = plan(G(-11.6, 12.2, 2.95), siy(1.6, 0.85), n, -0.18); new Ag().halkalar([plan(G(-11.6, 11, 2.6), siy(0.35, 0.25), n), u], true, false).halkalar([u, d], false, false).koy(k, 'boya', b); new Ag().yelpaze(d).koy(k, 'ahsap', '#b48a5e');
  const P = (y: number, x0: number, x1: number, w: number) => { const m = (x0 + x1) / 2, r = pahli(m, y, 0, x1 - x0, w * 2, lod ? 0.4 : 0.7); return r.map(([x, q, z]) => [x, q, x > m + (x1 - x0) * 0.3 ? z * 0.72 : z] as N3); };
  const g = new Ag().halkalar([P(1.6, -7, 6.6, 2.35), P(2.35, -7, 6, 2.35)], false, false).halkalar([P(3.3, -7.8, 3.9, 2.3), P(3.6, -8.4, 3.5, 2.4)]).yelpaze(P(3.3, -7.8, 3.9, 2.3), true).halkalar([P(3.6, -3, 2.4, 1.8), P(4.15, -3, 1.9, 1.8)]); new Ag().halkalar([P(2.35, -6.95, 5.9, 2.28), P(3.3, -6.95, 3.8, 2.14)], false, false).koy(k, 'cam'); const rz: N2[] = [[-0.6, 1.72], [1.0, 1.58], [1.75, 0.8], [1.75, -0.8], [1.0, -1.58], [-0.6, -1.72]], rc = new Ag(); if (lod < 2) for (let i = 0; i < 5; i++) { const [p, q] = [rz[i], rz[i + 1]], U = ([x, z]: N2): N3 => [x - 0.35, 4.62, z * 0.94], A = ([x, z]: N2): N3 => [x, 4.12, z]; rc.dort(A(p), A(q), U(q), U(p)).dort(A(q), A(p), U(p), U(q)); } rc.koy(k, 'cam');
  if (lod < 2) { g.halkalar([P(5.5, -3.8, 0.8, 1.7), P(5.68, -3.8, 0.6, 1.7)]).yelpaze(P(5.5, -3.8, 0.8, 1.7), true); for (const s of [-1, 1]) g.kiris([-3.2, 3.6, s * 1.6], [-2.4, 5.5, s * 1.5], 0.12, 0.55).kiris([0.6, 4.1, s * 1.55], [0.1, 5.5, s * 1.5], 0.1, 0.16); } g.koy(k, 'boya', b);
  if (lod === 0) { const r = new Ag(); const h = u.filter((p) => p[0] > 1); const yol = h.map(([x, y, z]) => [x - 0.15, y + 0.02, z * 0.96] as N3); r.boyunca([[-0.025, 0.7], [0.025, 0.7], [0, 0.75]], yol, true); yol.forEach((p) => r.cubuk(p, [p[0], p[1] + 0.72, p[2]], 0.022, 3)); r.cubuk([-3, 5.68, 0], [-3.4, 7.6, 0], 0.06, 5, 0.03).blok(-2.6, 5.7, 0, 0.3, 0.2, 1.1); r.koy(k, 'metal', '#d0d5d7'); const c = new Ag(), gz = (x: number, y: number) => ara(kenarZ(G(-11.6, 11, 2.6), x), kenarZ(G(-11.8, 12.6, 2.95), x), (y - 0.35) / 1.45) + 0.035; for (const s of [-1, 1]) for (const x of [-3.5, -1.2, 1.1, 3.4]) c.yelpaze([[x, 0.95, s * gz(x, 0.95)], [x + 1.5, 0.98, s * gz(x + 1.5, 0.98)], [x + 1.4, 1.28, s * gz(x + 1.4, 1.28)], [x + 0.1, 1.25, s * gz(x + 0.1, 1.25)]], s < 0); c.koy(k, 'cam'); const m = new Ag(); for (const z of [-1.2, 1.2]) m.blok(-9.4, 1.62, z, 1.6, 0.4, 0.9).blok(6.9, 2.0, z * 0.6, 1.9, 0.22, 0.75); m.koy(k, 'boya', '#dfd6c4'); }
}

// —— Yelkenli (12 m)
function yelkenli(k: Kurucu) {
  const lod = k.lod, n = lod === 0 ? 11 : lod === 1 ? 5 : 3, G = (kic: number, bas: number, yari: number): Govde => ({ kic, bas, yari, kicPay: 0.1, basPay: 0.62, us: 1.8, ayna: 0.6 }), siy = (h: number, e: number) => (t: number) => h + e * Math.max(0, (t - 0.4) / 0.6) ** 2;
  const a = plan(G(-5, 4.4, 1), -0.35, n), b = plan(G(-5.6, 5.4, 1.6), 0.18, n), c = plan(G(-5.9, 6.2, 1.85), siy(1, 0.3), n); new Ag().halkalar([a, b], true, false).koy(k, 'boya', '#243b52'); new Ag().halkalar([b, c], true, false).koy(k, 'boya', '#f7f6f2'); new Ag().yelpaze(c).koy(k, 'ahsap', '#bd9465');
  new Ag().halkalar([pahli(0.6, 1, 0, 4.8, 2, 0.4), pahli(0.4, 1.55, 0, 4, 1.7, 0.4)]).koy(k, 'boya', '#f7f6f2'); if (lod < 2) { const w = new Ag(); for (const s of [-1, 1]) w.yelpaze([[-1, 1.16, s * 1.0], [2.1, 1.16, s * 1.0], [1.9, 1.42, s * 0.93], [-0.9, 1.42, s * 0.93]], s < 0); w.koy(k, 'cam'); }
  const M = 16.2; new Ag().cubuk([1, 1.4, 0], [0.9, M, 0], lod === 2 ? 0.12 : 0.085, lod ? 3 : 6, 0.05).cubuk([1, 2.35, 0], [-4.6, 2.3, 0.45], lod === 2 ? 0.1 : 0.07, lod ? 3 : 6).koy(k, 'metal', '#c9ced0');
  // yelkenler: rüzgârla dolmuş, iki yüzlü ince yüzey
  const yel = (A: N3, B: N3, C: N3, si: number, m: number) => { const g = new Ag(), P = (i: number, j: number, e: number): N3 => { const v = (i / m) * 0.985, u = j / m, x0 = ara(A[0], C[0], v), y0 = ara(A[1], C[1], v), x1 = ara(B[0], C[0], v), y1 = ara(B[1], C[1], v), z = si * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.06)) * (1 - v) ** 0.6 + ara(ara(A[2], B[2], u), C[2], v) + e; return [ara(x0, x1, u), ara(y0, y1, u), z]; }; for (const e of [0.015, -0.015]) { const h = Array.from({ length: m + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => P(i, e > 0 ? m - j : j, e))); g.halkalar(h.map((r) => r), true, false, false); } g.koy(k, 'boya', '#fbfaf5'); };
  const m = lod === 0 ? 7 : lod === 1 ? 3 : 1; yel([0.86, 2.5, 0], [-4.5, 2.45, 0.42], [0.82, M - 0.3, 0], 0.55, m); yel([5.9, 1.6, 0], [0.2, 2.1, 0.75], [1.1, M - 1.8, 0], 0.6, m);
  if (lod) return; const g = new Ag().cubuk([6.1, 1.35, 0], [0.92, M - 0.8, 0], 0.018, 3).cubuk([-5.8, 1.05, 0], [0.9, M, 0], 0.018, 3); for (const s of [-1, 1]) g.cubuk([0.9, 1.15, s * 1.7], [0.92, 9.4, s * 1], 0.016, 3).cubuk([0.92, 9.4, s * 1], [0.9, M - 0.5, 0], 0.016, 3).cubuk([0.92, 9.4, 0], [0.92, 9.4, s * 1], 0.03, 4); korkuluk(g, c.map(([x, y, z]) => [x * 0.985, y, z * 0.95] as N3), 0.65, [0.65], 1.6, 0.016); g.cubuk([-4.4, 1.5, -0.45], [-4.4, 1.5, 0.45], 0.04, 5); g.koy(k, 'metal', '#cfd4d6');
}

// —— Boğaz'dan geçen tanker (180 m)
function tanker(k: Kurucu) {
  const lod = k.lod, n = lod === 0 ? 14 : lod === 1 ? 7 : 4, G = (kic: number, bas: number, yari: number): Govde => ({ kic, bas, yari, kicPay: 0.09, basPay: 0.17, us: 2.4, ayna: 0.55 }), siy = (h: number, e: number) => (t: number) => h + e * Math.max(0, (t - 0.9) / 0.1), kir = '#8c3a2d', b = '#eeece4';
  const a = plan(G(-86, 86, 14.4), -3, n), s0 = plan(G(-88, 88, 15.2), 1.6, n), s1 = plan(G(-90, 91, 15.6), siy(9.5, 2.4), n); new Ag().halkalar([a, s0], true, false).koy(k, 'boya', kir); new Ag().halkalar([s0, s1], true, false).koy(k, 'boya', '#22303d'); new Ag().yelpaze(s1).koy(k, 'boya', '#7c4436');
  const g = new Ag(), cam = new Ag(), p = new Ag(); // kıç üst yapı: katlar, köprüüstü kanatları, baca
  g.blok(-72, 9.4, 0, 18, 11, 24).blok(-71.5, 20.4, 0, 15, 4.6, 19).blok(-70.5, 25, 0, 11, 3.6, 30.5).blok(-71, 28.6, 0, 9, 0.5, 20).koy(k, 'boya', b); new Ag().blok(-83.5, 9.4, 0, 6.5, 19, 8).koy(k, 'boya', '#22303d'); new Ag().blok(-83.5, 24, 0, 6.7, 3, 8.2, 'xXzZ').koy(k, 'boya', '#d08a2c');
  cam.kutu(-64.95, 26.2, -13.5, -64.85, 27.9, 13.5, 'XyYzZ'); if (lod < 2) { for (const [y, w] of [[11.6, 20], [14.9, 20], [18.2, 20], [22, 16]] as N2[]) { const x = y > 20 ? -63.94 : -62.94; if (lod) cam.dort([x + 0.1, y, w / 2], [x + 0.1, y, -w / 2], [x + 0.1, y + 1, -w / 2], [x + 0.1, y + 1, w / 2]); else for (const z of aralik(-w / 2, w / 2, 2.4)) cam.dort([x, y, z + 0.5], [x, y, z - 0.5], [x, y + 1.1, z - 0.5], [x, y + 1.1, z + 0.5]); } }
  cam.koy(k, 'cam');
  // güverte: boru demetleri, ambar ağızları, vinç, baş kasara
  if (lod === 2) { p.blok(8, 9.4, 0, 130, 1.8, 3, 'xXYzZ').koy(k, 'metal', '#a2584a'); return; }
  for (const z of lod ? [0] : [-2.4, -1.2, 0, 1.2, 2.4]) p.cubuk([-60, 11.4, z], [74, 11.4, z], lod ? 1.2 : 0.35, lod ? 4 : 5); for (const x of aralik(-58, 72, lod ? 32 : 11)) p.blok(x, 9.5, 0, 0.6, 1.6, 6.6, 'xXzZY'); for (const z of lod ? [] : [-9.5, 9.5]) p.cubuk([-60, 10.6, z], [70, 10.6, z], 0.25, 4); p.koy(k, 'metal', '#a2584a');
  const y = new Ag(); if (lod === 0) for (const x of aralik(-54, 70, 20.6)) for (const s of [-1, 1]) y.halkalar([daire(x, 9.5, s * 7, 1.5, 8), daire(x, 10.9, s * 7, 1.5, 8)]).cubuk([x + 4, 9.5, s * 7], [x + 4, 12.6, s * 7], 0.35, 6); y.cubuk([4, 9.5, 5.4], [4, 22, 5.4], 0.8, lod ? 4 : 8, 0.6).cubuk([4, 21.4, 5.4], [19, 25, 5.4], 0.5, lod ? 4 : 6, 0.3).cubuk([74, 11, 0], [74, 24, 0], 0.4, lod ? 4 : 6, 0.2).cubuk([-71, 29, 0], [-71.5, 38, 0], 0.5, lod ? 4 : 6, 0.2); if (lod === 0) { y.blok(-71.2, 34, 0, 0.5, 0.5, 7).blok(-70.6, 36, 0, 0.6, 0.3, 4); for (const z of [-13.4, 13.4]) y.blok(-84, 11, z, 7, 1.8, 2); } y.koy(k, 'boya', '#d9d2c0'); if (lod) return;
  const r = new Ag(); korkuluk(r, s1.map(([x, h, z]) => [x * 0.995, h, z * 0.98] as N3), 1.2, [0.6, 1.2], 4.5, 0.05); korkuluk(r, dortgen(-70.5, 28.6, 0, 10.4, 30), 1.1, [0.6, 1.1], 3, 0.045); r.koy(k, 'metal', '#c8cbc8'); new Ag().blok(74, 24, 0, 0.5, 0.7, 0.5).blok(-71.5, 38, 0, 0.5, 0.7, 0.5).koy(k, 'isik');
}

// —— Kara araçları
/** Tekerlek: dış yüzü kapaklı kısa silindir */
function teker(g: Ag, jant: Ag, x: number, z: number, r: number, w: number, n: number) {
  const s = Math.sign(z), y = (q: number, d: number) => Array.from({ length: n }, (_, i): N3 => { const a = (i / n) * Math.PI * 2; return [x + Math.cos(a) * q, r + Math.sin(a) * q, d]; }); g.cubuk([x, r, z - (s * w) / 2], [x, r, z + (s * w) / 2], r, n); const d = z + (s * w) / 2; g.yelpaze(y(r * 0.99, d), s < 0); jant.yelpaze(y(r * 0.58, d + s * 0.012), s < 0);
}
/** Yandan görünüşü (x, y) verilen gövdeyi, kenarları yuvarlatarak z yönünde uzatır. Profil saat yönünün tersi */
function kabuk(g: Ag, p: N2[], w: number, pah: number, ic: number) {
  const mx = p.reduce((a, b) => a + b[0], 0) / p.length, my = p.reduce((a, b) => a + b[1], 0) / p.length, h = (z: number, e: number): N3[] => p.map(([x, y]) => [x - Math.sign(x - mx) * e, y - (y > my ? e : 0), z]);
  const r = [h(w / 2, ic), h(w / 2 - pah, 0), h(-w / 2 + pah, 0), h(-w / 2, ic)]; for (let i = 0; i < 3; i++) for (let j = 0; j < p.length; j++) { const q = (j + 1) % p.length; g.dort(r[i][j], r[i + 1][j], r[i + 1][q], r[i][q]); } g.yelpaze(r[0]).yelpaze(r[3], true);
}
const LASTIK = '#1d2023', JANT = '#aeb4b8';
function araba(k: Kurucu, renk: string, taksi = false) {
  const g = new Ag(), cam = new Ag(), l = new Ag(), j = new Ag();
  if (k.lod) { g.kutu(-2.15, 0.3, -0.87, 2.15, 0.9, 0.87, 'xXYzZ').dort([-1.25, 1.42, 0.62], [0.4, 1.42, 0.62], [0.4, 1.42, -0.62], [-1.25, 1.42, -0.62]).koy(k, 'boya', renk); cam.halkalar([dortgen(-0.4, 0.9, 0, 2.9, 1.6), dortgen(-0.42, 1.42, 0, 1.65, 1.24)], false, false).koy(k, 'cam'); if (k.lod === 1) { l.kutu(-1.7, 0, -0.8, 1.75, 0.3, 0.8, 'xXzZ').koy(k, 'metal', LASTIK); if (taksi) new Ag().blok(-0.4, 1.42, 0, 0.22, 0.2, 0.5, 'xXYzZ').koy(k, 'isik', '#ffe9a8'); } return; }
  kabuk(g, [[-2.12, 0.3], [2.1, 0.27], [2.2, 0.5], [2.12, 0.7], [1.08, 0.9], [-1.72, 0.96], [-2.18, 0.88], [-2.22, 0.55]], 1.8, 0.13, 0.07);
  const B: N3[] = [[-1.8, 0.93, 0.76], [1.14, 0.88, 0.76], [1.14, 0.88, -0.76], [-1.8, 0.93, -0.76]], T = dortgen(-0.44, 1.38, 0, 1.66, 1.2); cam.halkalar([B, T], false, false); g.halkalar([dortgen(-0.44, 1.38, 0, 1.72, 1.25), dortgen(-0.46, 1.45, 0, 1.4, 1.02)]);
  for (const s of [-1, 1]) for (const [u, w] of [[0.02, 0.05], [0.47, 0.03], [0.97, 0.06]] as N2[]) { const P = (t: number, h: number): N3 => { const a = ara(-1.8, 1.14, t), b = ara(-1.27, 0.39, t); return [ara(a, b, h), ara(0.93, 1.39, h), s * (ara(0.76, 0.6, h) + 0.012)]; }, q: [N3, N3, N3, N3] = [P(u - w, 0), P(u + w, 0), P(u + w, 1), P(u - w, 1)]; s > 0 ? g.dort(...q) : g.dort(q[1], q[0], q[3], q[2]); }
  g.koy(k, 'boya', renk); cam.koy(k, 'cam'); for (const x of [-1.38, 1.36]) for (const z of [-0.8, 0.8]) teker(l, j, x, z, 0.32, 0.22, 10); l.dort([2.165, 0.36, 0.5], [2.165, 0.36, -0.5], [2.21, 0.48, -0.5], [2.21, 0.48, 0.5]);
  if (taksi) for (const s of [-1, 1]) s > 0 ? l.dort([-1.7, 0.62, 0.912], [1.6, 0.6, 0.912], [1.6, 0.68, 0.912], [-1.7, 0.7, 0.912]) : l.dort([1.6, 0.6, -0.912], [-1.7, 0.62, -0.912], [-1.7, 0.7, -0.912], [1.6, 0.68, -0.912]); l.koy(k, 'metal', LASTIK); j.koy(k, 'metal', JANT);
  const f = new Ag(), a = new Ag(); for (const z of [-0.6, 0.6]) { f.dort([2.2, 0.52, z + 0.2], [2.2, 0.52, z - 0.2], [2.15, 0.67, z - 0.2], [2.15, 0.67, z + 0.2]); a.dort([-2.235, 0.62, z - 0.2], [-2.235, 0.62, z + 0.2], [-2.2, 0.82, z + 0.2], [-2.2, 0.82, z - 0.2]); } if (taksi) f.blok(-0.45, 1.45, 0, 0.2, 0.17, 0.52, 'xXYzZ'); f.koy(k, 'isik', '#fff1cf'); a.koy(k, 'isik', '#c02a20');
}
/** Kutu gövdeli toplu taşıma aracı: alt renk, pencere kuşağı, üst renk */
function toplu(k: Kurucu, L: number, W: number, H: number, alt: string, ust: string, o: { taban: number; bel: number; cam: number; teker: number[]; r: number; kapi: number[]; egim: number; tabela?: boolean }) {
  const h = L / 2, g = new Ag(), u = new Ag(), c = new Ag(), l = new Ag(), j = new Ag(), d = W / 2, R = (y: number, on: number, w: number, p = 0.16) => { const x0 = -h, x1 = h - on; return k.lod ? dortgen((x0 + x1) / 2, y, 0, x1 - x0, w * 2) : pahli((x0 + x1) / 2, y, 0, x1 - x0, w * 2, p); }, e = (y: number) => o.egim * Math.max(0, (y - o.bel) / (H - o.bel));
  g.halkalar([R(o.taban, 0.04, d - 0.03), R(o.taban + 0.35, 0, d), R(o.bel, 0, d)].slice(k.lod ? 1 : 0), false, false).koy(k, 'boya', alt); c.halkalar([R(o.bel, 0.02, d - 0.02), R(o.cam, e(o.cam) + 0.02, d - 0.03)], false, false); u.halkalar([R(o.cam, e(o.cam), d), R(H - 0.12, e(H - 0.12), d - 0.02), R(H, e(H) + 0.25, d - 0.22)].slice(0, k.lod === 2 ? 2 : 3)).koy(k, 'boya', ust);
  if (k.lod) { c.koy(k, 'cam'); if (k.lod === 1) l.kutu(-h + 0.6, 0, -d + 0.1, h - 0.6, o.taban + 0.35, d - 0.1, 'xXzZ').koy(k, 'metal', LASTIK); return; }
  const n = Math.round((L - 0.8) / 1.45); for (const s of [-1, 1]) for (let i = 0; i <= n; i++) { const x = -h + 0.35 + (i * (L - 0.7 - o.egim)) / n; u.kutu(x - 0.05, o.bel, s > 0 ? d - 0.04 : -d - 0.012, x + 0.05, o.cam, s > 0 ? d + 0.012 : -d + 0.04, s > 0 ? 'xXZ' : 'xXz'); } u.koy(k, 'boya', ust);
  for (const x of o.kapi) for (const q of [-0.6, 0, 0.6]) u.kutu(x + q - 0.04, o.taban + 0.08, d, x + q + 0.04, o.cam, d + 0.05, 'xXZ'); u.koy(k, 'boya', '#4a4f53');
  for (const x of o.kapi) c.dort([x - 0.55, o.taban + 0.12, d + 0.02], [x + 0.55, o.taban + 0.12, d + 0.02], [x + 0.55, o.cam - 0.05, d + 0.02], [x - 0.55, o.cam - 0.05, d + 0.02]); c.koy(k, 'cam'); for (const x of o.teker) for (const s of [-1, 1]) { teker(l, j, x, s * (d - 0.12), o.r, 0.28, 10); } l.koy(k, 'metal', LASTIK); j.koy(k, 'metal', JANT);
  const f = new Ag(), a = new Ag(); for (const z of [-d * 0.72, d * 0.72]) { f.dort([h + 0.015, o.taban + 0.35, z + 0.2], [h + 0.015, o.taban + 0.35, z - 0.2], [h + 0.015, o.taban + 0.6, z - 0.2], [h + 0.015, o.taban + 0.6, z + 0.2]); a.dort([-h - 0.015, o.taban + 0.5, z - 0.12], [-h - 0.015, o.taban + 0.5, z + 0.12], [-h - 0.015, o.taban + 0.85, z + 0.12], [-h - 0.015, o.taban + 0.85, z - 0.12]); } if (o.tabela) { const x = h - e(o.cam + 0.2) + 0.02; f.dort([x, o.cam + 0.04, d * 0.62], [x, o.cam + 0.04, -d * 0.62], [x - 0.03, H - 0.2, -d * 0.62], [x - 0.03, H - 0.2, d * 0.62]); } f.koy(k, 'isik', '#ffe2a6'); a.koy(k, 'isik', '#c02a20');
}
/** Nostaljik tramvay: kırmızı alt, krem üst, fenerlik çatı, arşe */
function tramvay(k: Kurucu) {
  const lod = k.lod, kir = '#b3221d', kre = '#f3ead2', h = 4.3, d = 1.08, R = (y: number, w = d, e = 0, p = 0.42) => (lod ? dortgen(0, y, 0, (h - e) * 2, w * 2) : pahli(0, y, 0, (h - e) * 2, w * 2, p)); new Ag().halkalar([R(0.55, d - 0.04), R(1.45)], false, false).yelpaze(R(0.55, d - 0.04), true).koy(k, 'boya', kir);
  const c = new Ag().halkalar([R(1.55, d - 0.03, 0.03), R(2.4, d - 0.03, 0.03)], false, false), u = new Ag().halkalar([R(2.4), R(2.72)], false, false), t = new Ag().halkalar([R(2.72, d + 0.06, -0.06), R(2.95, d - 0.15, 0.2)]); c.koy(k, 'cam'); if (lod === 2) { u.koy(k, 'boya', kre); t.koy(k, 'boya', '#7d1d1a'); return; }
  u.halkalar([R(1.45), R(1.55)], false, false); t.halkalar([dortgen(0, 2.9, 0, 5.6, 1.1), dortgen(0, 3.16, 0, 5.6, 1.1), dortgen(0, 3.3, 0, 5.2, 0.7)]).koy(k, 'boya', '#7d1d1a'); const l = new Ag(), m = new Ag(), is = new Ag(); if (lod) { u.koy(k, 'boya', kre); l.blok(0, 0, 0, 4.4, 0.55, 1.6, 'xXzZ').koy(k, 'metal', LASTIK); return; }
  for (const s of [-1, 1]) { for (let i = 0; i <= 8; i++) { const x = -3.8 + i * 0.95; u.kutu(x - 0.06, 1.55, s > 0 ? d - 0.04 : -d - 0.01, x + 0.06, 2.4, s > 0 ? d + 0.01 : -d + 0.04, s > 0 ? 'xXZ' : 'xXz'); } for (const z of [-0.36, 0.36]) u.kutu(s > 0 ? h - 0.05 : -h - 0.012, 1.55, z - 0.05, s > 0 ? h + 0.012 : -h + 0.05, 2.4, z + 0.05, s > 0 ? 'XzZ' : 'xzZ'); m.kutu(-3.7, 1.02, s > 0 ? d - 0.02 : -d - 0.012, 3.7, 1.07, s > 0 ? d + 0.012 : -d + 0.02, s > 0 ? 'YyZ' : 'Yyz'); for (const x of [-1.25, 1.25]) teker(l, m, x, s * 0.74, 0.38, 0.16, 10); l.kutu(s > 0 ? h - 0.1 : -h - 0.24, 0.5, -0.62, s > 0 ? h + 0.24 : -h + 0.1, 0.64, 0.62); is.icinde([0, 0, 0], s > 0 ? Math.PI / 2 : -Math.PI / 2, () => is.yelpaze(Array.from({ length: 8 }, (_, i): N3 => { const a = (i / 8) * Math.PI * 2; return [Math.cos(a) * 0.17, 1.12 + Math.sin(a) * 0.17, h + 0.05]; }))); u.kutu(s > 0 ? h : -h - 0.02, 2.44, -0.42, s > 0 ? h + 0.02 : -h, 2.68, 0.42); }
  l.blok(0, 0.35, 0, 5, 0.2, 1.5, 'xXyzZ').koy(k, 'metal', '#2b2d2f'); m.cubuk([-0.3, 3.3, 0], [-3.6, 5.6, 0], 0.035, 5).cubuk([-0.3, 3.25, 0], [-0.3, 3.5, 0], 0.16, 6).koy(k, 'metal', '#c9a85a'); u.koy(k, 'boya', kre); is.koy(k, 'isik');
}

const S = (id: string, yaricap: number, yukseklik: number, kur: (k: Kurucu) => void): Simge => ({ id, yaricap, yukseklik, duzluk: 0, kur });
export const TASITLAR: Simge[] = [
  S('vapur', 34, 21, vapur), S('deniz-otobusu', 20, 10.5, denizOtobusu), S('balikci', 5.5, 4.8, balikci), S('yat', 13, 7.6, yat), S('yelkenli', 6.5, 16.2, yelkenli), S('tanker', 92, 39, tanker),
  S('araba', 2.5, 1.5, (k) => araba(k, '#ffffff')), S('taksi', 2.5, 1.65, (k) => araba(k, '#f2b61b', true)),
  S('minibus', 3.6, 2.7, (k) => toplu(k, 6.9, 2.1, 2.65, '#3d86b4', '#f1efe8', { taban: 0.32, bel: 1.25, cam: 2.1, teker: [-2.1, 2.15], r: 0.38, kapi: [1], egim: 0.55, tabela: true })),
  S('otobus', 6.2, 3.1, (k) => toplu(k, 12, 2.55, 3.05, '#c7342b', '#f3f1ea', { taban: 0.3, bel: 1.1, cam: 2.45, teker: [-3.3, 3.2], r: 0.48, kapi: [4.8, 0.3, -4.6], egim: 0.16, tabela: true })),
  S('tramvay', 4.7, 5.6, tramvay),
];
