/** Boğaz ve Haliç köprüleri. Yerel eksen: +x köprü boyunca (UCLAR'daki ilk uçtan ikinciye), z sağ yan, y = 0 deniz yüzü. */
import * as THREE from 'three';
import type { Kurucu, Malzeme, Simge } from '../motor/kurucu';
import { Ag, ara, aralik, daire, dizi, pahli, type N2, type N3 } from './yardimci-yapi';

type Yuk = (x: number) => number;
/** Harita üzerindeki gerçek hatların uçları (dünya koordinatı) */
const UCLAR: Record<string, [N2, N2]> = {
  '15-temmuz-koprusu': [[1147.2, -664.4], [2108.3, 556]],
  'fsm-koprusu': [[3297, -5106.8], [4455, -5176.8]],
  'yss-koprusu': [[7276.1, -18065.7], [8972.1, -17045.7]],
  'galata-koprusu': [[-3621, 2974.7], [-3401, 2569.3]],
  'halic-metro': [[-4329, 2849.1], [-3788, 2107.4]],
};
const hat = (id: string) => { const [a, b] = UCLAR[id], dx = b[0] - a[0], dz = b[1] - a[1]; return { x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, yon: Math.atan2(-dz, dx), yari: Math.hypot(dx, dz) / 2 }; };
const ASFALT = '#5b5e61', CIZGI = '#e9e8e2', CELIK = '#a3adb4', CELIK_ACIK = '#b3bcc2', BETON = '#bdb7ab';
const kirp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** Kesiti (w, h) olan şerit: korkuluk, bariyer, bordür */
const serit = (z: number, w: number, y0: number, y1: number): N2[] => [[z - w / 2, y0], [z + w / 2, y0], [z + w / 2, y1], [z - w / 2, y1]];
const cember = (z: number, y: number, r: number, n: number): N2[] => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [z + Math.cos(a) * r, y + Math.sin(a) * r]; });
const yolCiz = (xler: number[], y: Yuk, z = 0): N3[] => xler.map((x) => [x, y(x), z]);

type Bolge = [z0: number, z1: number, mal: Malzeme, renk: string];
/** Tabliye gövdesi ve üst yüzü. Üst yüz bölgelere ayrılır; üst üste binen yüzey yoktur (bölgeler sağdan sola, bitişik) */
function tabliye(k: Kurucu, kutu: N2[], yol: N3[], renk: string, mal: Malzeme, ust: Bolge[]) {
  const i = kutu.findIndex((a) => a[1] === 0), sag = ust[0][0], sol = ust[ust.length - 1][1];
  new Ag().boyunca([[sol, 0], ...kutu.slice(i + 1), ...kutu.slice(0, i + 1), [sag, 0]], yol, false, true).koy(k, mal, renk);
  for (const [a, b, m, r] of ust) new Ag().boyunca([[a, 0], [b, 0]], yol, false).koy(k, m, r);
}
/** Eğri boyunca kablo: ince şerit parçaları (motor/kablo.ts) */
const hatKablo = (k: Kurucu, n: N3[], r: number, renk: string) => { for (let i = 1; i < n.length; i++) k.kablo(n[i - 1], n[i], r, renk); };
/** Çizgiler, bariyerler, korkuluk ve aydınlatma */
function yolUstu(k: Kurucu, xs: number[], y: Yuk, o: { yari: number; cizgi: number[]; kenar: number[]; bariyer: number[]; korkuluk?: number; lamba?: number[]; lambaAdim?: number }) {
  if (k.lod === 2) return;
  const x0 = xs[0], x1 = xs[xs.length - 1], yol = yolCiz(xs, y);
  const b = new Ag(); for (const z of o.bariyer) b.boyunca(serit(z, k.lod ? 0.7 : 0.42, 0, 0.95), yol); b.koy(k, 'metal', '#c3c8ca');
  if (k.lod === 1) return;
  const c = new Ag(); for (const z of o.kenar) c.boyunca([[z + 0.09, 0.06], [z - 0.09, 0.06]], yol, false);
  for (let x = x0 + 5; x < x1 - 9; x += 13) for (const z of o.cizgi) c.dort([x, y(x) + 0.06, z + 0.09], [x + 4.5, y(x + 4.5) + 0.06, z + 0.09], [x + 4.5, y(x + 4.5) + 0.06, z - 0.09], [x, y(x) + 0.06, z - 0.09]);
  c.koy(k, 'boya', CIZGI);
  if (o.korkuluk) {
    for (const s of [-1, 1]) { const z = s * o.korkuluk, R = '#8f999f'; for (let i = 1; i < xs.length; i++) for (const [h, r] of [[1.18, 0.06], [0.79, 0.028], [0.43, 0.028]] as N2[]) k.kablo([xs[i - 1], y(xs[i - 1]) + h, z], [xs[i], y(xs[i]) + h, z], r, R); for (const x of aralik(x0, x1, 4)) k.kablo([x, y(x), z], [x, y(x) + 1.15, z], 0.045, R); }
  }
  if (o.lamba) {
    const l = new Ag(), R = '#8b959b';
    for (const x of aralik(x0, x1, o.lambaAdim ?? 45)) for (const z of o.lamba) { const s = z > 0 ? -1 : 1, h = y(x); k.kablo([x, h, z], [x, h + 5, z], 0.12, R).kablo([x, h + 5, z], [x, h + 9.6, z], 0.085, R).kablo([x, h + 9.55, z], [x, h + 10.1, z + s * 2.2], 0.06, R); l.blok(x, h + 9.98, z + s * 2.5, 0.34, 0.16, 1); }
    l.koy(k, 'isik');
  }
}
/** Yaklaşım ayağı: iki sütun ve başlık kirişi (−5'e kadar iner) */
function ayak(k: Kurucu, x: number, ust: number, yan: number, yari: number, w = 2.6, d = 3.4) {
  const g = new Ag(), p = k.lod ? 0 : 0.35;
  for (const s of [-1, 1]) { if (k.lod === 2) g.blok(x, -5, s * yan, w, ust + 5, d, 'xXzZ'); else g.halkalar([pahli(x, -5, s * yan, w * 1.12, d * 1.12, p), pahli(x, ust - 2, s * yan, w, d, p)], false, false); }
  if (k.lod < 2) for (const q of [-1, 1]) { const A: N3[] = [[x + q * w * 0.62, ust - 2.6, -yan], [x + q * w * 0.62, ust - 2.6, yan], [x + q * w * 0.62, ust - 1.2, yari], [x + q * w * 0.62, ust, yari], [x + q * w * 0.62, ust, -yari], [x + q * w * 0.62, ust - 1.2, -yari]]; g.yelpaze(A, q > 0); if (q > 0) A.forEach((a, i) => { const b = A[(i + 1) % 6]; g.dort([x - w * 0.62, a[1], a[2]], a, b, [x - w * 0.62, b[1], b[2]]); }); }
  g.koy(k, 'beton', BETON);
}

type Asma = {
  /** kule yarı açıklığı, eksen kayması, tabliye yarı uzunluğu */
  L: number; kay: number; uc: number; y: Yuk; kuleUst: number; kuleAlt: (yon: number) => number;
  /** kablo düzlemi, ayak merkezleri (altta, üstte), ayak ölçüleri x ve z (alt, üst) */
  kabloZ: number; bacak: N2; bx: N2; bz: N2;
  kiris: { y: number; h: number; kemer: number }[]; kabloR: number; enAlt: number; capa: number; capaY: N2; askiAdim: number; egik: boolean;
  kutu: N2[]; yol: Parameters<typeof yolUstu>[3]; yuru?: N2; ayaklar: number[]; ayakYan: number;
};
function asmaKopru(k: Kurucu, o: Asma) {
  const { L, kay, y } = o, lod = k.lod, T = [kay - L, kay + L], uc = [-o.uc, o.uc], adim = lod === 0 ? 45 : lod === 1 ? 90 : 270;
  const xs = [...new Set([...dizi(uc[0], T[0], Math.max(1, Math.round((T[0] - uc[0]) / adim))), ...dizi(T[0], T[1], Math.round((2 * L) / adim)), ...dizi(T[1], uc[1], Math.max(1, Math.round((uc[1] - T[1]) / adim)))])].filter((a, i, d) => !i || a - d[i - 1] > 0.5);
  // tabliye: kutu kesit, yan yürüme yolları
  tabliye(k, o.kutu, yolCiz(xs, y), CELIK_ACIK, 'metal', [[o.yol.yari, -o.yol.yari, 'beton', ASFALT]]);
  yolUstu(k, xs, y, o.yol);
  if (lod === 0) { // alt yüzde parça ek yerleri, kule çevresinde yürüme sahanlığı
    const g = new Ag(), q = o.kutu; for (const x of aralik(uc[0], uc[1], o.askiAdim)) g.boyunca([q[5], q[0], q[1], q[2]].map(([a, b]) => [a * 1.003, b - 0.04]), yolCiz([x - 0.18, x + 0.18], y), false); g.koy(k, 'metal', '#8d979d');
    if (o.yuru) { const [a] = o.yuru, d = o.bacak[0] + o.bz[0] / 2 + 0.6; for (const t of T) for (const s of [-1, 1]) for (const e of [-1, 1]) g.kutu(t + e * 5.6 - 1.3, y(t) - 0.4, s > 0 ? a : -d - 1.8, t + e * 5.6 + 1.3, y(t) + 0.05, s > 0 ? d + 1.8 : -a).kutu(t - 4.4, y(t) - 0.4, s > 0 ? d : -d - 1.8, t + 4.4, y(t) + 0.05, s > 0 ? d + 1.8 : -d); g.koy(k, 'metal', '#c0c7ca'); }
  }
  if (o.yuru && lod < 2) { const g = new Ag(), [a, b] = o.yuru; for (const [p, q] of [[uc[0], T[0] - 5.5], [T[0] + 5.5, T[1] - 5.5], [T[1] + 5.5, uc[1]]] as N2[]) { const yol = yolCiz(dizi(p, q, Math.max(1, Math.round((q - p) / adim))), y); g.boyunca([[a, -1.05], [b, -0.42], [b, 0.06], [a, 0.06]], yol, true, true).boyunca([[-b, -0.42], [-a, -1.05], [-a, 0.06], [-b, 0.06]], yol, true, true); } g.koy(k, 'metal', '#c0c7ca'); }
  // kuleler
  const bacakZ = (h: number) => ara(o.bacak[0], o.bacak[1], kirp(h / o.kuleUst, 0, 1));
  T.forEach((x, i) => {
    const c = new Ag(), ek = new Ag(), taban = o.kuleAlt(i ? 1 : -1), olcu = (h: number, z: number, f = 0): N3[] => { const t = kirp((h - taban) / (o.kuleUst - taban), 0, 1); return pahli(x, h, z, ara(o.bx[0], o.bx[1], t) + f, ara(o.bz[0], o.bz[1], t) + f, lod ? 0.02 : 0.45); };
    for (const s of [-1, 1]) {
      if (lod === 2) { const w = ara(o.bx[0], o.bx[1], 0.5), d = ara(o.bz[0], o.bz[1], 0.5); c.halkalar([[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]].reduce((a, [p, q]) => { a[0].push([x + p, taban - 4, s * o.bacak[0] + q]); a[1].push([x + p, o.kuleUst, s * o.bacak[1] + q]); return a; }, [[], []] as N3[][])); continue; }
      c.halkalar([olcu(taban - 2, s * bacakZ(taban)), olcu(o.kuleUst, s * bacakZ(o.kuleUst))]);
      if (lod === 0) {
        for (let h = taban + 9; h < o.kuleUst - 4; h += 10.6) ek.halkalar([olcu(h - 0.16, s * bacakZ(h), 0.14), olcu(h + 0.16, s * bacakZ(h), 0.14)]);
        // tepe: kablo semeri ve bakım sahanlığı
        const z = s * bacakZ(o.kuleUst); ek.blok(x, o.kuleUst, z, o.bx[1] + 1.8, 0.4, o.bz[1] + 1.6).halkalar([pahli(x, o.kuleUst + 0.4, z, o.bx[1] - 0.2, 2.5, 0.3), pahli(x, o.kuleUst + 1.7, z, o.bx[1] - 0.8, 2.3, 0.3), pahli(x, o.kuleUst + 2.7, z, o.bx[1] - 2.6, 1.7, 0.3)]).cubuk([x + 1.6, o.kuleUst + 2, z], [x + 1.6, o.kuleUst + 8.5, z], 0.08, 4, 0.04);
        for (const q of [-1, 1]) { ek.kutu(x - o.bx[1] / 2 - 0.8, o.kuleUst + 1.3, z + q * (o.bz[1] / 2 + 0.7) - 0.05, x + o.bx[1] / 2 + 0.8, o.kuleUst + 1.42, z + q * (o.bz[1] / 2 + 0.7) + 0.05); for (const r of [-1, 0, 1]) ek.cubuk([x + r * (o.bx[1] / 2 + 0.7), o.kuleUst + 0.3, z + q * (o.bz[1] / 2 + 0.7)], [x + r * (o.bx[1] / 2 + 0.7), o.kuleUst + 1.4, z + q * (o.bz[1] / 2 + 0.7)], 0.05, 3); }
        new Ag().blok(x - 1.6, o.kuleUst + 2.7, z, 0.45, 0.55, 0.45).koy(k, 'isik', '#ff5a3c');
      }
    }
    c.koy(k, 'metal', CELIK); ek.koy(k, 'metal', '#8f9aa1');
    for (const b of o.kiris) {
      const ic = bacakZ(b.y) - o.bz[1] / 2 + 0.3, w = ara(o.bx[0], o.bx[1], b.y / o.kuleUst) * 0.74, s = new THREE.Shape(), e = b.kemer, a = b.y - b.h / 2, u = b.y + b.h / 2;
      s.moveTo(-ic, a - e); if (e) { s.quadraticCurveTo(-ic + e * 0.25, a - e * 0.12, -ic + e * 1.3, a); s.lineTo(ic - e * 1.3, a); s.quadraticCurveTo(ic - e * 0.25, a - e * 0.12, ic, a - e); } else s.lineTo(ic, a);
      s.lineTo(ic, u); s.lineTo(-ic, u); s.closePath();
      if (lod === 2) new Ag().blok(x, a, 0, w, b.h, ic * 2, 'xXyY').koy(k, 'metal', CELIK); else k.levha(s, w, 'metal', [x + w / 2, 0, 0], Math.PI / 2, CELIK);
      if (lod === 0) new Ag().blok(x, u, 0, w + 0.5, 0.3, ic * 2 - 0.3).blok(x, a + b.h * 0.5 - 0.12, 0, w + 0.18, 0.24, ic * 2 - 0.4).koy(k, 'metal', '#8f9aa1');
    }
    // temel
    const t = new Ag(), g = o.bacak[0]; if (lod === 2) t.blok(x, -5, 0, o.bx[0] * 2.4, taban + 5, g * 2 + 14); else { t.halkalar([pahli(x, -5, 0, o.bx[0] * 2.9, g * 2 + 18, 2), pahli(x, taban - 3.4, 0, o.bx[0] * 2.8, g * 2 + 17, 2)]); for (const s of [-1, 1]) t.halkalar([pahli(x, taban - 3.5, s * g, o.bx[0] + 5, o.bz[0] + 5, 1.2), pahli(x, taban, s * g, o.bx[0] + 2.4, o.bz[0] + 2.4, 0.9)]); }
    t.koy(k, 'beton', '#b3aca0');
  });
  // ana kablolar
  const top = o.kuleUst + 1.4, kablo: Yuk = (x) => { const capaY = o.capaY[x > kay ? 1 : 0], u = Math.abs(x - kay); return u <= L ? o.enAlt + (top - o.enAlt) * (u / L) ** 2 : (() => { const t = (u - L) / (o.capa - L); return ara(top, capaY, t) - Math.sin(Math.PI * t) * 2.2; })(); };
  const kn = lod === 0 ? 56 : lod === 1 ? 24 : 12, yan = lod === 0 ? 8 : lod === 1 ? 3 : 1, kx = [...dizi(kay - o.capa, T[0], yan), ...dizi(T[0], T[1], kn).slice(1), ...dizi(T[1], kay + o.capa, yan).slice(1)];
  const kr = o.kabloR; for (const s of [-1, 1]) hatKablo(k, kx.map((x) => [x, kablo(x), s * o.kabloZ]), kr, '#b9c0c4');
  // askılar: eğik düzende her bağlantı noktasına iki kablo iner
  if (lod === 0) {
    const kel = new Ag(), isik = new Ag(), n = Math.round((2 * L) / o.askiAdim), a = (2 * L) / n, r = 0.075, R = '#a9b2b7';
    for (const s of [-1, 1]) for (let i = 1; i < n; i++) {
      const x = T[0] + a * i, z = s * o.kabloZ, alt = (q: number): N3 => [q, y(q) - 0.2, s * (o.kabloZ + 0.02)], ust: N3 = [x, kablo(x), z];
      if (o.egik) { for (const q of [-0.5, 0.5]) k.kablo(alt(x + q * a), ust, r, R); } else k.kablo(alt(x), ust, r, R);
      { const e = (kablo(x + 1) - kablo(x - 1)) / 2; kel.cubuk([x - 0.6, ust[1] - e * 0.6, z], [x + 0.6, ust[1] + e * 0.6, z], kr * 1.35, 6); if (i % 2) isik.blok(x + a / 2, kablo(x + a / 2) + kr, z, 0.45, 0.4, 0.45); const q = o.egik ? x + a / 2 : x; if (q < T[1] - 1) kel.blok(q, y(q) - 0.75, s * (o.kabloZ + 0.05), 1.3, 1.1, 0.7); }
    }
    kel.koy(k, 'metal', '#8f9aa1'); isik.koy(k, 'isik', '#ff8a6a');
  }
  for (const x of o.ayaklar) ayak(k, x, y(x) + Math.min(...o.kutu.map((a) => a[1])), o.ayakYan, Math.max(...o.kutu.map((a) => a[0])) * 0.8);
}
/** Bağlantı yolu: köprünün iki ucundan araziye inen (ya da çıkan) yol. uz: ucun ötesindeki uzunluk, y: vardığı yükseklik, e: orada arazinin eğimi. Değerler arazi yüksekliğinden ölçüldü (KARARLAR.md, Köprü uçları). */
type Rampa = { uz: number; y: number; e: number };
const RAMPA: Record<string, [Rampa, Rampa]> = {
  '15-temmuz-koprusu': [{ uz: 250, y: 39, e: 0.02 }, { uz: 250, y: 40.5, e: 0.035 }],
  'fsm-koprusu': [{ uz: 45, y: 64.4, e: 0.09 }, { uz: 108, y: 61.1, e: 0.01 }],
  'yss-koprusu': [{ uz: 105, y: 76.6, e: 0.12 }, { uz: 40, y: 79.6, e: 0.08 }],
};
/** Tabliye eğrisini iki uçta bağlantı yoluyla sürdürür (uçta ve sonda eğim kırılmaz) */
const uzat = (id: string, y: Yuk): Yuk => { const uc = hat(id).yari, r = RAMPA[id]; return (x) => { const u = Math.abs(x) - uc; if (u <= 0) return y(x); const s = Math.sign(x), q = r[s > 0 ? 1 : 0], t = Math.min(1, u / q.uz), a = y(s * uc), m = ((y(s * uc) - y(s * (uc - 2))) / 2) * q.uz, n = q.e * q.uz; return (2 * t ** 3 - 3 * t * t + 1) * a + (t ** 3 - 2 * t * t + t) * m + (3 * t * t - 2 * t ** 3) * q.y + (t ** 3 - t * t) * n; }; };
/** Bağlantı yolunun gövdesi: iki yanı istinat duvarı, üstü asfalt, çizgi ve bariyer sürer */
function rampalar(k: Kurucu, id: string, y0: Yuk, w: number, ust: Bolge[], yol: Parameters<typeof yolUstu>[3]) {
  const uc = hat(id).yari, y = uzat(id, y0);
  RAMPA[id].forEach((r, i) => {
    const s = i ? 1 : -1, n = Math.max(2, Math.round(r.uz / (k.lod === 0 ? 14 : k.lod === 1 ? 30 : 80))), xs = dizi(uc, uc + r.uz, n).map((x) => x * s); if (s < 0) xs.reverse();
    tabliye(k, [[-w, -34], [w, -34], [w, 0], [-w, 0]], yolCiz(xs, y), '#aea99e', 'siva', ust); yolUstu(k, xs, y, { ...yol, korkuluk: undefined });
  });
}
/** Ankraj bloğu: denize bakan yüzü eğik beton kütle */
function ankraj(k: Kurucu, x: number, yon: number, uz: number, ust: number, yari: number) {
  const p: N2[] = [[x - yon * uz * 0.5, -5], [x - yon * uz * 0.22, ust], [x + yon * uz * 0.5, ust], [x + yon * uz * 0.5, -5]]; if (yon < 0) p.reverse();
  const g = new Ag(), h = p.map(([a, b]) => [a, b, yari] as N3).reverse(), r = p.map(([a, b]) => [a, b, -yari] as N3).reverse();
  g.dort(h[0], h[1], h[2], h[3]).dort(r[3], r[2], r[1], r[0]); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.dort(h[j], h[i], r[i], r[j]); } g.koy(k, 'siva', '#aea79b');
}

// —— 15 Temmuz Şehitler Köprüsü
const Y15: Yuk = (x) => { const u = Math.abs(x + 5); return u <= 537 ? 67 - 6 * (u / 537) ** 2 : 61 - 0.0223 * (u - 537) - 0.0001 * (u - 537) ** 2; };
function onBesTemmuz(k: Kurucu) {
  const uc = hat('15-temmuz-koprusu').yari;
  const yol15 = { yari: 12.7, cizgi: [-7.9, -4.4, 4.4, 7.9], kenar: [-11.6, -0.95, 0.95, 11.6], bariyer: [-13, 0, 13], korkuluk: 16.9, lamba: [-13.4, 13.4], lambaAdim: 47 };
  asmaKopru(k, {
    L: 537, kay: -5, uc, y: Y15, kuleUst: 165, kuleAlt: () => 8, kabloZ: 14.6, bacak: [17.4, 14.6], bx: [7, 5.4], bz: [5.2, 3.2], kabloR: 0.3, enAlt: 70, capa: 758, capaY: [51.5, 51.5], askiAdim: 17.9, egik: true,
    kiris: [{ y: 158, h: 6.5, kemer: 4.2 }, { y: 108, h: 6.5, kemer: 4.2 }, { y: 53, h: 6, kemer: 3.4 }],
    kutu: [[-10.2, -3.1], [10.2, -3.1], [14.7, -1.35], [14.25, 0], [-14.25, 0], [-14.7, -1.35]], yuru: [14.5, 17.1],
    yol: yol15,
    ayaklar: [-732, -684, -636, -588, 576, 624, 672, 720], ayakYan: 8,
  });
  for (const s of [-1, 1]) ankraj(k, s * (uc - 12), s, 44, Y15(s * (uc - 12)) - 3, 14.2);
  rampalar(k, '15-temmuz-koprusu', Y15, 14.2, [[14.2, -14.2, 'beton', ASFALT]], yol15);
}

// —— Fatih Sultan Mehmet Köprüsü
const YF: Yuk = (x) => { const u = Math.abs(x - 10); return u <= 545 ? 68 - 5 * (u / 545) ** 2 : 63 - 0.0183 * (u - 545); };
function fatih(k: Kurucu) {
  const uc = hat('fsm-koprusu').yari;
  const yolF = { yari: 15.4, cizgi: [-11.6, -8, -4.4, 4.4, 8, 11.6], kenar: [-14.9, -0.9, 0.9, 14.9], bariyer: [-15.6, 0, 15.6], korkuluk: 19.7, lamba: [-15.8, 15.8], lambaAdim: 47 };
  asmaKopru(k, {
    L: 545, kay: 10, uc, y: YF, kuleUst: 170, kuleAlt: (s) => (s < 0 ? 54 : 46), kabloZ: 16.9, bacak: [19.6, 16.9], bx: [5.4, 4.6], bz: [4.6, 3.4], kabloR: 0.39, enAlt: 71.5, capa: 742, capaY: [72, 65], askiAdim: 17.9, egik: false,
    kiris: [{ y: 162.5, h: 5, kemer: 0 }, { y: 112, h: 5, kemer: 0 }, { y: 56.6, h: 4.6, kemer: 0 }],
    kutu: [[-14.2, -3], [14.2, -3], [17.1, -1.2], [16.6, 0], [-16.6, 0], [-17.1, -1.2]], yuru: [16.9, 19.9],
    yol: yolF,
    ayaklar: [], ayakYan: 9,
  });
  for (const s of [-1, 1]) { ankraj(k, s * (uc - 5), s, 26, YF(s * uc) - 3, 16.4); for (const q of [-1, 1]) k.icinde([10 + s * 750, 0, q * 22.2], 0, () => ankraj(k, 0, s, 42, s > 0 ? 67.5 : 78, 5.4)); }
  rampalar(k, 'fsm-koprusu', YF, 16.4, [[16.4, -16.4, 'beton', ASFALT]], yolF);
}

// —— Yavuz Sultan Selim Köprüsü
/** Asya ucunda tepe yüksektir: tabliye son 230 metrede ona çıkar */
const YY: Yuk = (x) => { const t = kirp((x - 760) / 230, 0, 1); return 74 - 6 * (x / 1000) ** 2 + 9 * t * t * (3 - 2 * t); };
function yavuz(k: Kurucu) {
  const lod = k.lod, L = 704, uc = hat('yss-koprusu').yari, beton = '#d3d1cb', beyaz = '#e9ebea', ust = 322, zAlt = 45, zUst = 7.6;
  const bz = (h: number) => ara(zAlt, zUst, kirp(h / ust, 0, 1)), adim = lod === 0 ? 55 : lod === 1 ? 110 : 330;
  const kutu: N2[] = [[-20, -5.5], [20, -5.5], [29.6, -1.7], [28.4, 0], [-28.4, 0], [-29.6, -1.7]], xs = dizi(-uc, uc, Math.round((2 * uc) / adim));
  tabliye(k, kutu, yolCiz(xs, YY), '#d5d9da', 'metal', [[23.6, 6.9, 'beton', ASFALT], [6.9, -6.9, 'zemin', '#a39c90'], [-6.9, -23.6, 'beton', ASFALT]]);
  const yolY = { yari: 23.6, cizgi: [-19.05, -15.4, -11.75, 11.75, 15.4, 19.05], kenar: [-22.9, -7.9, 7.9, 22.9], bariyer: [-24.2, -6.9, 6.9, 24.2], korkuluk: 27.9, lamba: [-24.7, 24.7], lambaAdim: 55 }; yolUstu(k, xs, YY, yolY);
  if (lod === 0) { const r = new Ag(); for (const z of [-3.05, -1.6, 1.6, 3.05]) r.boyunca(serit(z, 0.14, 0.02, 0.24), yolCiz(xs, YY)); r.koy(k, 'metal', '#6f7377'); }
  for (const s of [-1, 1]) {
    const x = s * L, g = new Ag(), seviye = lod === 0 ? [-5, 6, 40, 74, 130, 190, 250, 300, ust] : lod === 1 ? [-5, 74, 200, ust] : [-5, ust];
    // bacak: denize dik üçgene yakın kesit, yukarı doğru incelir
    const kesit = (h: number, q: number): N3[] => { const t = kirp(h / ust, 0, 1), w = ara(15.5, 9.5, t) / 2, d = ara(12.5, 6.6, t), z = q * bz(h), n: N2[] = lod === 2 ? [[-w, q * -d * 0.45], [w, q * -d * 0.45], [0.35 * w, q * d * 0.55], [-0.35 * w, q * d * 0.55]] : [[-w, -q * d * 0.45], [w, -q * d * 0.45], [w, -q * d * 0.2], [w * 0.42, q * d * 0.55], [-w * 0.42, q * d * 0.55], [-w, -q * d * 0.2]]; const v = n.map(([a, b]) => [x + a, h, z + b] as N3); return q > 0 ? v.reverse() : v; };
    for (const q of [-1, 1]) g.halkalar(seviye.map((h) => kesit(h, q)));
    g.koy(k, 'beton', beton);
    // tepe bağlantısı, tabliye altı kiriş, temel
    const c = new Ag(), h0 = 292, h1 = 318; c.halkalar([[x - 2.6, h0], [x + 2.6, h0], [x + 2.6, h1], [x - 2.6, h1]].reduce((a, [p, h]) => { a[0].push([p, h, bz(h) - 1.2]); a[1].push([p, h, -bz(h) + 1.2]); return a; }, [[], []] as N3[][]), false, false); c.koy(k, 'cam', '#8fa3ad');
    const t = new Ag().blok(x, 58, 0, 9, 7, 2 * bz(60) - 4); for (const q of [-1, 1]) t.halkalar([pahli(x, -5, q * zAlt, 24, 22, 3), pahli(x, 5.5, q * zAlt, 21, 19, 3)]); t.koy(k, 'beton', '#c2bfb7');
    if (lod === 0) { const d = new Ag(); for (const q of [-1, 1]) { d.blok(x, ust, q * zUst, 7.5, 2.4, 4.4); for (let h = 20; h < 316; h += 24) { const a = kesit(h, q), b = kesit(h + 0.35, q), ox = (r: N3[]) => r.map((p) => [x + (p[0] - x) * 1.012, p[1], q * bz(p[1]) + (p[2] - q * bz(p[1])) * 1.012] as N3); d.halkalar([ox(a), ox(b)], false, false); } } d.koy(k, 'beton', '#b5b2aa'); const l = new Ag(); for (const q of [-1, 1]) l.blok(x, ust + 2.4, q * zUst, 1, 1.2, 1); l.koy(k, 'isik', '#ff5a3c'); }
  }
  // ana kablo: ortada tabliyeye iner, kulede bacak tepesinden geçer; plan izdüşümü hafif açılır
  const top = 306, enAlt = 78, kz = (x: number) => ara(7.1, zUst, kirp(Math.abs(x) / L, 0, 1)), kablo: Yuk = (x) => { const u = Math.abs(x); return u <= L ? enAlt + (top - enAlt) * (u / L) ** 2 : ara(top, YY(Math.sign(x) * uc) - 1, (u - L) / (uc - 14 - L)); };
  const xk = [-uc + 14, ...dizi(-L, L, lod === 0 ? 60 : lod === 1 ? 26 : 12), uc - 14];
  for (const s of [-1, 1]) hatKablo(k, xk.map((x) => [x, kablo(x), s * kz(x)]), 0.42, beyaz);
  if (lod === 0) {
    const n = 22;
    // eğik askılar: bacak tepesinden tabliye kenarına yelpaze
    for (const s of [-1, 1]) for (const q of [-1, 1]) for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, yb = ara(212, 298, t), kz0 = q * (bz(yb) + 1.4); const orta = s * (L - ara(52, 410, t)), yan = s * (L + ara(40, uc - L - 22, t)); for (const x of [orta, yan]) k.kablo([x, YY(x) - 0.4, q * 28.2], [s * L + Math.sign(x - s * L) * 3, yb, kz0], 0.13, beyaz); }
    // düşey askılar: orta bölge
    for (const q of [-1, 1]) for (const x of aralik(-408, 408, 816 / 34)) k.kablo([x, YY(x), q * 7.1], [x, kablo(x), q * kz(x)], 0.09, '#d9dcdc');
  }
  for (const s of [-1, 1]) { for (const x of [768, 832, 896]) ayak(k, s * x, YY(s * x) - 5.5, 15, 22, 4, 5.5); ankraj(k, s * (uc - 14), s, 56, YY(s * uc) - 5.4, 26); }
  rampalar(k, 'yss-koprusu', YY, 25, [[25, 6.9, 'beton', ASFALT], [6.9, -6.9, 'zemin', '#a39c90'], [-6.9, -25, 'beton', ASFALT]], yolY);
}

// —— Galata Köprüsü
const YG: Yuk = (x) => 9.4 - 2.4 * (x / 231) ** 2;
function galata(k: Kurucu) {
  const lod = k.lod, uc = hat('galata-koprusu').yari, A = 41, yari = 21, celik = '#b9c2c8', koyu = '#77848c', adim = lod === 0 ? 20 : 60;
  const xs = (p: number, q: number) => dizi(p, q, Math.max(1, Math.round((q - p) / adim))), tum = [...xs(-uc, -A), ...xs(-A, 0).slice(1), ...xs(0, A).slice(1), ...xs(A, uc).slice(1)], yol = yolCiz(tum, YG), y = new Ag();
  const ust: Bolge[] = [[14.9, 4.1, 'beton', ASFALT], [4.1, -4.1, 'zemin', '#a9a397'], [-4.1, -14.9, 'beton', ASFALT]], baskul: N2[] = [[-yari, -2.2], [yari, -2.2], [yari, 0], [-yari, 0]];
  for (const [p, q] of [[-uc, -A], [A, uc]] as N2[]) tabliye(k, [[-yari, -1.3], [yari, -1.3], [yari + 0.5, -0.5], [yari, 0], [-yari, 0], [-yari - 0.5, -0.5]], yolCiz(xs(p, q), YG), '#cbc5b8', 'beton', ust);
  tabliye(k, baskul, yolCiz(xs(-A, 0), YG), celik, 'metal', ust); tabliye(k, baskul, yolCiz(xs(0, A), YG), celik, 'metal', ust);
  yolUstu(k, tum, YG, { yari: 14.7, cizgi: [-11.3, -7.9, 7.9, 11.3], kenar: [-14.4, -4.5, 4.5, 14.4], bariyer: [], korkuluk: 20.7, lamba: [-15.4, 15.4], lambaAdim: 30 });
  if (lod === 0) { for (const s of [-1, 1]) y.boyunca(serit(s * 17.9, 6, 0.01, 0.2), yol); y.koy(k, 'tas', '#cbc5b8'); for (const s of [-1, 1]) for (const x of aralik(-A, A, 4.1)) y.blok(x, YG(x) - 2.1, s * (yari + 0.06), 0.22, 1.9, 0.12); y.boyunca(serit(0, 0.4, 0.02, 0.2), yol).koy(k, 'metal', koyu); }
  if (lod === 0) { for (const z of [-2.5, -1.07, 1.07, 2.5]) y.boyunca(serit(z, 0.12, 0.1, 0.22), yol); y.koy(k, 'metal', '#5e6266'); for (const x of aralik(-uc, uc, 42)) { const h = YG(x); k.kablo([x, h, 0], [x, h + 7.4, 0], 0.09, '#6d757a').kablo([x, h + 6.7, -2.6], [x, h + 6.7, 2.6], 0.05, '#6d757a'); } for (const z of [-1.8, 1.8]) hatKablo(k, yol.map(([a, b]) => [a, b + 6.44, z]), 0.018, '#6d757a'); }
  // alt kat: lokantalar, su üstü gezinti, kazıklar
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -uc + 9 : A + 15, x1 = s < 0 ? -A - 15 : uc - 9, orta = (x0 + x1) / 2, uz = x1 - x0;
    new Ag().blok(orta, 1.3, 0, uz + 8, 0.7, yari * 2 + 1.6).koy(k, 'beton', '#b9b3a7');
    new Ag().blok(orta, 2, 0, uz, 4.6, yari * 2 - 9.5).koy(k, 'cam', '#33434e');
    if (lod === 2) continue;
    const d = new Ag(), te = new Ag(), kr = new Ag(), n = Math.round(uz / (lod ? 24 : 8)), mm = uz / n, renk = ['#c9ccc8', '#a5483c', '#d8d2c3', '#3f6577', '#c9ccc8', '#b98a4a'];
    for (const q of [-1, 1]) {
      const z = q * (yari - 4.75);
      for (let i = 0; i <= n; i++) { const x = x0 + i * mm; d.blok(x, 2, z, 0.7, YG(x) - 3.3, 0.7, 'xXzZ'); }
      d.blok(orta, 4.7, z, uz, 0.35, 0.5);
      if (lod === 0) { for (let i = 0; i < n * 3; i++) if (i % 3) kr.blok(x0 + (i * mm) / 3, 2, z, 0.12, 2.8, 0.2, 'xXzZ'); const kz2 = q * (yari + 0.4); k.kablo([x0 - 4, 3.04, kz2], [x1 + 4, 3.04, kz2], 0.04, '#8a9399'); for (const x of aralik(x0 - 4, x1 + 4, 2)) k.kablo([x, 2, kz2], [x, 3.05, kz2], 0.035, '#8a9399'); }
      for (let i = 0; i < n; i++) { const x = x0 + (i + 0.5) * mm, w = mm * 0.46, dis = z + q * 2.7; const u: N3[] = [[x - w, 4.72, z + q * 0.3], [x - w, 4.05, dis], [x + w, 4.05, dis], [x + w, 4.72, z + q * 0.3]]; te.yelpaze(u, q < 0).yelpaze(u.map(([a, b, c]) => [a, b - 0.06, c]), q > 0); te.koy(k, 'boya', renk[(i * 5 + (q > 0 ? 2 : 0)) % renk.length]); }
    }
    d.koy(k, 'beton', '#d6d2c8'); kr.koy(k, 'metal', '#8a9399');
    const kz = new Ag(); for (const x of aralik(x0, x1, lod ? 34 : 17)) for (const z of [-15, -5, 5, 15]) kz.cubuk([x, -5, z], [x, 1.4, z], 0.75, lod ? 4 : 8); kz.koy(k, 'beton', '#8f8a80');
  }
  // açılır bölümün ayakları ve dört denetim kulesi
  for (const s of [-1, 1]) {
    const x = s * (A + 6.5); new Ag().halkalar([pahli(x, -5, 0, 17, yari * 2 + 6, 3), pahli(x, YG(x) - 1.3, 0, 15, yari * 2 + 4, 3)]).koy(k, 'beton', '#c4bfb4');
    for (const q of [-1, 1]) {
      const z = q * (yari + 3.4); const g = new Ag(), c = new Ag(), m = new Ag(); if (lod === 2) { new Ag().blok(x, 0, z, 6, 19, 6).koy(k, 'metal', celik); continue; }
      g.halkalar([pahli(x, -4, z, 8.4, 7.4, 1.4), pahli(x, 7.9, z, 7.6, 6.6, 1.4)]).koy(k, 'beton', '#c9c5ba');
      m.halkalar([pahli(x, 7.9, z, 5.6, 5.6, 1.2), pahli(x, 14.2, z, 5.2, 5.2, 1.2)]).halkalar([pahli(x, 14.2, z, 7, 7, 1.6), pahli(x, 14.7, z, 7, 7, 1.6)]).halkalar([pahli(x, 17.6, z, 7.4, 7.4, 1.7), pahli(x, 18, z, 7.4, 7.4, 1.7), pahli(x, 20.4, z, 0.9, 0.9, 0.2)]).cubuk([x, 20, z], [x, 24.5, z], 0.12, 5, 0.04).koy(k, 'metal', celik);
      c.halkalar([pahli(x, 14.7, z, 5.9, 5.9, 1.3), pahli(x, 17.6, z, 6.5, 6.5, 1.4)], false, false).koy(k, 'cam');
      if (lod === 0) { const r = pahli(x, 14.7, z, 6, 6, 1.3), u = pahli(x, 17.6, z, 6.6, 6.6, 1.4); r.forEach((a, i) => m.cubuk(a, u[i], 0.09, 4)); for (const h of [9.5, 11.6]) m.halkalar([pahli(x, h, z, 5.75, 5.75, 1.2), pahli(x, h + 0.2, z, 5.75, 5.75, 1.2)]); m.koy(k, 'metal', koyu); new Ag().blok(x, 9.9, z, 1.1, 1.5, 5.75, 'zZ').koy(k, 'cam'); }
    }
  }
}

// —— Haliç Metro Köprüsü
const YH: Yuk = () => 15.6;
function halicMetro(k: Kurucu) {
  const lod = k.lod, uc = hat('halic-metro').yari, pil = '#cdb78d', govde = '#d9dbd8', P = 90;
  const xs = dizi(-uc, uc, lod === 0 ? 40 : lod === 1 ? 16 : 6), yol = yolCiz(xs, YH);
  tabliye(k, [[-3.4, -4.2], [3.4, -4.2], [6.3, -1.1], [6.3, 0], [-6.3, 0], [-6.3, -1.1]], yol, govde, 'metal', [[4.4, -4.4, 'zemin', '#8f897e']]);
  // gövdesi, orta istasyon
  if (lod < 2) {
    const r = new Ag(); if (lod === 0) { for (const z of [-2.92, -1.48, 1.48, 2.92]) r.boyunca(serit(z, 0.13, 0.05, 0.28), yol); r.koy(k, 'metal', '#5f6367'); }
    const R = '#a8adac'; for (const s of [-1, 1]) { k.kablo([-uc, 16.66, s * 6.1], [uc, 16.66, s * 6.1], 0.055, R).kablo([-uc, 16.13, s * 6.1], [uc, 16.13, s * 6.1], 0.028, R); for (const x of aralik(-uc, uc, 3)) k.kablo([x, 15.6, s * 6.1], [x, 16.65, s * 6.1], 0.045, R); }
  }
  const pl = new Ag(), ca = new Ag(), cat = new Ag();
  for (const s of [-1, 1]) {
    pl.blok(0, 14.4, s * 8, 176, 2.3, 4.6); if (lod === 2) continue;
    // istasyon: iki yanda cam duvar, dışa eğik saçak
    ca.boyunca([[s * 9.9, 16.7], [s * 9.9 + 0.12, 16.7], [s * 10.3 + 0.12, 19.6], [s * 10.3, 19.6]], [[-62, 0, 0], [62, 0, 0]], true, true);
    cat.boyunca(s > 0 ? [[5.2, 20.5], [10.9, 19.7], [10.9, 19.95], [5.2, 20.85]] : [[-10.9, 19.7], [-5.2, 20.5], [-5.2, 20.85], [-10.9, 19.95]], [[-70, 0, 0], [70, 0, 0]], true, true);
    for (const x of aralik(-66, 66, lod ? 22 : 8.25)) cat.cubuk([x, 16.7, s * 8.6], [x, 20.3, s * 8.2], lod ? 0.3 : 0.13, lod ? 3 : 6);
  }
  pl.koy(k, 'beton', '#cfccc4'); ca.koy(k, 'cam', '#7d919b'); cat.koy(k, 'metal', '#e6e7e4');
  // pilonlar: eksende yükselen boynuz; altta iki kola ayrılıp tabliyeyi sarar
  for (const s of [-1, 1]) {
    const x = s * P, g = new Ag(), n = lod === 0 ? 14 : lod === 1 ? 8 : 4;
    const elips = (h: number, z: number, w: number, d: number): N3[] => daire(x, h, z, 1, n).map(([a, b, c]) => [x + (a - x) * w, b, z + (c - z) * d]);
    const ust: N2[] = [[27, 1], [34, 0.94], [44, 0.78], [54, 0.55], [61, 0.33], [65, 0.1]]; // yükseklik, kalınlık çarpanı
    g.halkalar((lod === 2 ? [ust[0], ust[2], ust[5]] : ust).map(([h, t]) => elips(h, 0, 2.5 * t + 0.1, 1.9 * t + 0.1)), true);
    for (const q of [-1, 1]) { const kol: [number, number, number][] = [[-5, 8.4, 1.25], [4, 8.5, 1.2], [12, 8.3, 1.1], [18, 7, 1], [23, 4.4, 0.98], [27, 1.4, 1], [30, 0.5, 0.9]]; g.halkalar((lod === 2 ? [kol[0], kol[3], kol[6]] : kol).map(([h, z, t]) => elips(h, q * z, 2.4 * t, 1.5 * t)), true); }
    g.koy(k, 'metal', pil);
    new Ag().halkalar([daire(x, -5, 0, 13.5, Math.max(6, n + 2)), daire(x, 2.6, 0, 13, Math.max(6, n + 2))]).koy(k, 'beton', '#b9b4a8');
    if (lod === 2) continue;
    if (lod === 0) for (const yon of [-1, 1]) for (let i = 0; i < 9; i++) { const t = i / 8, h = ara(36, 60, t), dx = ara(20, 82, t); for (const q of [-0.45, 0.45]) k.kablo([x + yon * dx, 15.7, q * 1.4], [x + yon * ara(1.9, 0.9, t), h, q], 0.085, '#e2e0d8'); }
  }
  const a = new Ag(); for (const x of [-440, -400, -360, -320, -280, -236, -180, 180, 226, 268, 308, 348, 388, 428]) { if (lod === 2) a.blok(x, -5, 0, 3, 16.6, 5, 'xXzZ'); else a.halkalar([daire(x, -5, 0, 1.9, lod ? 6 : 14), daire(x, 8.6, 0, 1.7, lod ? 6 : 14), daire(x, 11.4, 0, 2.9, lod ? 6 : 14)], true); } a.koy(k, 'beton', '#c6c2b8');
}

const simge = (id: string, yukseklik: number, yaricap: number, kur: (k: Kurucu) => void): Simge => ({ id, yaricap, yukseklik, duzluk: 0, kur: (k) => void k.icinde([0, 0, 0], hat(id).yon, () => kur(k)) });
/** Merkezleri KOPRU_BILGI'deki x, z; y = 0 deniz yüzü (arazi yüksekliği eklenmez) */
export const KOPRULER: Simge[] = [
  simge('15-temmuz-koprusu', 176, 1030, onBesTemmuz), simge('fsm-koprusu', 180, 930, fatih), simge('yss-koprusu', 326, 1065, yavuz),
  simge('galata-koprusu', 25, 234, galata), simge('halic-metro', 65, 462, halicMetro),
];
const yolBilgi = (id: string, y: Yuk) => { const h = hat(id), [a, b] = UCLAR[id], r = RAMPA[id], u = uzat(id, y), tx = (b[0] - a[0]) / (2 * h.yari), tz = (b[1] - a[1]) / (2 * h.yari), x0 = -h.yari - r[0].uz, x1 = h.yari + r[1].uz; return { uc: [[h.x + tx * x0, h.z + tz * x0], [h.x + tx * x1, h.z + tz * x1]] as [N2, N2], y: (t: number) => u(x0 + (x1 - x0) * t) + 0.02 }; };
type Bilgi = { x: number; z: number; yon: number; /** t 0..1 köprü boyunca, yol yüzünün yüksekliği */ tabliyeY: (t: number) => number; uclar: [N2, N2]; genislik: number; /** eksene göre yanal şerit ortaları; + sağ (uclar[0] → uclar[1] yönünde) */ seritler: number[]; /** bağlantı yollarıyla birlikte iki uç ve yol yüzü: araçlar bunun üstünde gider */ yol?: { uc: [N2, N2]; y: (t: number) => number } };
const bilgi = (id: string, y: Yuk, genislik: number, yanlar: number[]): Bilgi => { const h = hat(id); return { x: h.x, z: h.z, yon: h.yon, tabliyeY: (t) => y((t * 2 - 1) * h.yari) + 0.02, uclar: UCLAR[id], genislik, seritler: [...yanlar.map((a) => -a).reverse(), ...yanlar], ...(RAMPA[id] ? { yol: yolBilgi(id, y) } : {}) }; };
export const KOPRU_BILGI: Record<string, Bilgi> = {
  '15-temmuz-koprusu': bilgi('15-temmuz-koprusu', Y15, 34.2, [2.65, 6.15, 9.7]),
  'fsm-koprusu': bilgi('fsm-koprusu', YF, 39.8, [2.6, 6.2, 9.8, 13.3]),
  'yss-koprusu': bilgi('yss-koprusu', YY, 59.2, [9.9, 13.55, 17.2, 20.9]),
  'galata-koprusu': bilgi('galata-koprusu', YG, 43, [6.2, 9.6, 13]),
  'halic-metro': bilgi('halic-metro', YH, 12.6, [2.2]),
};
