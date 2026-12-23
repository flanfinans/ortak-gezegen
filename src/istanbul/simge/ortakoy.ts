/** Ortaköy (Büyük Mecidiye) Camii: neo-barok, tek kubbeli küp gövde, dört yanda yay alınlık, köşe kuleleri, iki minare, U biçimli hünkâr kasrı. */
import type { Kurucu, Simge } from '../motor/kurucu';
import { Ag, alem, cephe, dik, dikPlan, diz, donel, dortYan, kasnak, kemerKusak, kenarlar, kirma, kubbe, PI, sec, silme, supur, sutun, yay, type Aciklik, type N2 } from './yardimci-tarihi';

const TAS = '#d8cdb9', ACIK = '#e6dccb', KOYU = '#c3b79f', KURSUN = '#929ca2', KAFES = '#ddd3c0', CAM = '#26333a';
const YB: N2[] = [[-6.95, 9.45], [-2.3, 10], [2.3, 10], [6.95, 9.45]]; // dışa kavisli orta duvar (yarım boy)

/** Köşe ayağı planı: iki yüzünde çıkıntı, köşesi girintili */
const ayak = (t = 0): N2[] => [[6.9, 7.2], [6.9, 10.1 + t], [7.8, 10.1 + t], [7.8, 10.55 + t], [9.75, 10.55 + t], [9.95, 9.95 + t], [10.55 + t, 9.75], [10.55 + t, 7.8], [10.1 + t, 7.8], [10.1 + t, 6.9], [7.2, 6.9]];

function kose(k: Kurucu) { // ağırlık kulesi: kare gövde, yuvarlak alınlıklar, taş külah
  const L = k.lod, y = 18.6;
  k.icinde([8.72, y, 8.72], 0, () => {
    if (L === 2) { donel(k, [[1.75, 0], [1.6, 3.6], [0.5, 5.6], [0, 7.6]], 4, 'mermer', { renk: TAS, koseli: true }); return; }
    supur(k, dikPlan(-1.45, -1.45, 1.45, 1.45), L ? [[0.1, 0], [-0.1, 3.7]] : [[0.25, 0], [0.25, 0.5], [0.05, 0.7], [-0.12, 1.1], [-0.12, 3.5], [0.12, 3.7], [0.12, 3.95]], 'mermer', { renk: TAS, kapak: true });
    donel(k, L ? [[1.5, 3.7], [0.5, 5.4], [0, 7.4]] : [[1.42, 3.95], [1.42, 4.35], [1.2, 4.9], [0.75, 5.35], [0.5, 5.6], [0.62, 5.85], [0.62, 6.1], [0.35, 6.4], [0.3, 6.9]], sec(k, 12, 6, 4), 'mermer', { renk: ACIK });
    if (L) return;
    dortYan(k, () => {
      kemerKusak(k, 0, 3.55, 1.2, [0.78, 0.8], [1.18, 1.25], 0.42, 'mermer', { renk: ACIK, n: 8 });
      kemerKusak(k, 0, 2.4, 1.3, [0.42, 0.42], [0.66, 0.66], 0.16, 'mermer', { renk: ACIK, n: 10, a0: 0, a1: 2 * PI });
      for (const s of [-1, 1]) donel(k, [[0.3, 0.7], [0.24, 1.2], [0.2, 2.9], [0.34, 3.3], [0.34, 3.55]], 6, 'mermer', { x: s * 1.18, z: 1.36, renk: ACIK });
    });
    alem(k, 0, 6.8, 0, 1.7);
  });
}
function cepheOrta(k: Kurucu) { // bir yan: iki katlı üçer pencere, gömme sütunlar, yay alınlık
  const L = k.lod, kat = (y0: number, h: number, p: Omit<Aciklik, 'x'>) => { for (let i = 0; i < 3; i++) { const a = YB[i], b = YB[i + 1], w = Math.hypot(b[0] - a[0], b[1] - a[1]); k.icinde([(a[0] + b[0]) / 2, y0, (a[1] + b[1]) / 2], -Math.atan2(b[1] - a[1], b[0] - a[0]), () => cephe(k, dik(w, h), [{ ...p, x: 0 }], { mal: 'mermer', renk: TAS, derin: 0.55, kemerN: 9, sove: 0.28, cikma: 0.16, soveRenk: ACIK, cam: CAM })); } };
  if (L === 2) k.icinde([0, 0, 9.8], 0, () => cephe(k, dik(14.2, 18.7), [...diz(3, 13.2, { y: 10.3, w: 2.1, h: 5.4, iri: true, tip: 'duz' }), ...diz(3, 13.2, { y: 2.4, w: 2.05, h: 4.8, iri: true, tip: 'duz', kafes: KAFES })], { mal: 'mermer', renk: TAS, cam: CAM }));
  else {
    k.icinde([0, 0, 0], 0, () => {
      kat(0, 9, { y: 2.45, w: 2.05, h: 3.95, kafes: KAFES, bol: [5, 7] }); kat(9, 9.6, { y: 1.35, w: 2.1, h: 4.7, bol: [4, 6] });
      if (L === 0) { // kaide, kat silmesi, saçaklık; sütunların üstünde öne kırılır
        const kir = (d: number, g: number): N2[] => { const p: N2[] = []; YB.forEach(([x, z], i) => { const u = i === 0 ? 1 : i === 3 ? -1 : 0; if (i > 0) p.push([x - g, z + d * 0]); p.push([x - g * (i > 0 ? 1 : 0), z + d], [x + g * (i < 3 ? 1 : 0), z + d]); if (i < 3) p.push([x + g, z]); void u; }); return p.reverse(); };
        const o = { acik: true, renk: ACIK };
        supur(k, kir(0.85, 0.85), [[0, 0], [0.12, 0], [0.12, 1.05], [0, 1.35], [-0.9, 1.35]], 'mermer', o);
        supur(k, kir(0.7, 0.75), [[-0.7, 8.3], [0, 8.3], [0.1, 8.75], [0.4, 9.05], [0.4, 9.35], [0, 9.55], [-0.7, 9.6]], 'mermer', o);
        supur(k, kir(0.7, 0.75), [[-0.7, 16.95], [0, 16.95], [0, 17.75], [0.22, 17.9], [0.5, 18.2], [0.5, 18.5], [0, 18.62], [-1.2, 18.65]], 'mermer', o);
      } else for (const [y, h, d] of [[8.4, 1.1, 0.6], [17.2, 1.4, 0.9]]) supur(k, [...YB].reverse(), [[0, y], [d, y + h * 0.5], [d, y + h], [-1, y + h]], 'mermer', { acik: true, renk: ACIK });
      YB.forEach(([x, z], i) => { for (const [y, h, q] of [[1.35, 6.95, 0.43], [9.6, 7.35, 0.41]]) sutun(k, x * 0.985, y, z + 0.32, h, q, 'mermer', { renk: ACIK, n: 7, bas: -PI * 0.62, aci: PI * 1.24 });
        if (L === 0 && (i === 1 || i === 2)) donel(k, [[0.42, 0], [0.42, 0.35], [0.2, 0.55], [0.5, 1.1], [0.46, 1.6], [0.2, 1.85], [0.28, 2.1], [0, 2.75]], 9, 'mermer', { x, y: 18.62, z: z + 0.3, renk: ACIK }); });
      // alınlık duvarı: madalyon ve kabartma çerçeveler
      k.icinde([0, 18.6, 9.35], 0, () => { cephe(k, [[7.1, 0], ...yay(0, 0, 7.1, 3.5, sec(k, 20, 8, 4)), [-7.1, 0]].slice(1, -1) as N2[], L ? [] : [{ x: -4.1, y: 0.55, w: 2.2, h: 0.9, tip: 'basik', dolgu: 'mermer', renk: KOYU }, { x: 4.1, y: 0.55, w: 2.2, h: 0.9, tip: 'basik', dolgu: 'mermer', renk: KOYU }], { mal: 'mermer', renk: TAS, derin: 0.18, sove: 0.14, cikma: 0.1, soveRenk: ACIK });
        if (!L) { for (const [a, b, z] of [[0.95, 1.3, 0.24], [0.5, 0.68, 0.18]]) kemerKusak(k, 0, 1.75, 0, [a, a], [b, b], z, 'mermer', { renk: ACIK, n: 18, a0: 0, a1: 2 * PI }); donel(k, [[0.34, -0.1], [0.3, 0.12], [0, 0.26]].map(([a, b]) => [a, b] as N2), 10, 'mermer', { y: 1.75, z: 0.05, renk: KOYU }); } });
    });
  }
  // yay alınlık: kademeli kemer, ardında kurşun tonoz
  kemerKusak(k, 0, 18.6, 9.7, [7.15, 3.5], [7.95, 4.25], sec(k, 1.15, 1, 0.9), 'mermer', { renk: ACIK, n: 26, ustMal: 'kursun', ustRenk: KURSUN, arka: 6 });
  if (!L) { kemerKusak(k, 0, 18.6, 9.4, [6.7, 3.05], [7.2, 3.55], 0.95, 'mermer', { renk: TAS, n: 26 }); kemerKusak(k, 0, 18.6, 10.6, [7.75, 4.1], [8.1, 4.42], 0.5, 'mermer', { renk: ACIK, n: 26, ustMal: 'kursun', ustRenk: KURSUN }); }
}
function minareOrtakoy(k: Kurucu, s: number) { // taş külahlı, tek şerefeli ince minare
  const L = k.lod, n = sec(k, 18, 8, 5), o = { x: s * 11.4, z: -18.6 }, r = 1.16;
  if (L === 2) { donel(k, [[1.3, 7], [1, 35], [1.9, 36.6], [0.95, 37], [0.9, 45.5], [0, 53]], n, 'mermer', { ...o, renk: TAS }); return; }
  if (L === 1) { donel(k, [[1.6, 9], [r, 11], [1.02, 34], [1.95, 36], [1.95, 37], [0.95, 37], [0.92, 45.4], [1.05, 45.6], [0.5, 47], [0.55, 49.5], [0, 53.5]], n, 'mermer', { ...o, renk: TAS }); return; }
  supur(k, dikPlan(o.x - 1.7, o.z - 1.7, o.x + 1.7, o.z + 1.7), [[0, 9], [0, 11], [0.15, 11.15], [0.15, 11.4], [-0.4, 11.7]], 'mermer', { renk: TAS, kapak: true });
  donel(k, [[1.5, 11.6], [1.5, 12], [1.28, 12.3], [r, 12.6], [1.03, 33.3]], n, 'mermer', { ...o, renk: TAS });
  donel(k, [[1.12, 33.3], [1.12, 33.55], [1.02, 33.7], [1.2, 34.5], [1.5, 35.05]], n, 'altin', { ...o, renk: '#c99a3e' });
  donel(k, [[1.4, 35], [1.6, 35.2], [1.78, 35.6], [1.95, 35.75], [1.95, 36], [1.82, 36.1], [1.82, 37], [1.98, 37.1], [1.98, 37.3], [1.7, 37.3], [1.7, 36.1], [0.8, 36.1]], n, 'mermer', { ...o, renk: ACIK });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * PI + 0.2; donel(k, [[0.12, 34.7], [0.34, 35.3], [0.34, 37.2], [0.2, 37.5], [0, 37.6]], 6, 'mermer', { x: o.x + Math.sin(a) * 1.82, z: o.z + Math.cos(a) * 1.82, renk: ACIK }); }
  donel(k, [[0.96, 36], [0.92, 44.9], [1.02, 45], [1.02, 45.25], [1.18, 45.5], [1.18, 45.75], [0.95, 45.9], [0.72, 46.1], [0.62, 46.6], [0.68, 47.3], [0.58, 48.4], [0.5, 49.3], [0.62, 49.45], [0.62, 49.65], [0.4, 49.85], [0.44, 50.6], [0.3, 51.6], [0.36, 51.75], [0.2, 51.95], [0.1, 53.2]], 14, 'mermer', { ...o, renk: ACIK });
  k.kutu(0.75, 1.75, 0.1, 'cam', o.x, 36.15, o.z - 0.93); alem(k, o.x, 53, o.z, 1.5);
}
function kasir(k: Kurucu) { // hünkâr kasrı: U plan, iki kat, yanlarda sütunlu giriş
  const L = k.lod, U: N2[] = [[-17.65, -29.9], [-7.45, -29.9], [-7.45, -20], [7.45, -20], [7.45, -29.9], [17.65, -29.9], [17.65, -23.4], [15.2, -23.4], [15.2, -10.4], [-15.2, -10.4], [-15.2, -23.4], [-17.65, -23.4]];
  const ust = { y: 5.7, w: 1.2, h: 2.1, tip: 'basik' as const, bol: [2, 4] as N2 }, alt = { y: 1.95, w: 1.25, h: 1.55, tip: 'kemer' as const, kafes: KAFES, bol: [4, 4] as N2 }, S = { mal: 'mermer' as const, renk: TAS, derin: 0.35, sove: 0.17, soveRenk: ACIK, cam: CAM };
  if (L === 2) { const u: N2[] = [[-17.6, -29.9], [-7.4, -29.9], [-7.4, -20], [7.4, -20], [7.4, -29.9], [17.6, -29.9], [15.2, -10.4], [-15.2, -10.4]]; supur(k, u, [[0, -3], [0, 5.6]], 'mermer', { renk: '#b9b1a4' }); supur(k, u, [[0, 5.6], [0, 9.4]], 'mermer', { renk: '#b3aca1', kapak: true, kapakMal: 'kursun', kapakRenk: KURSUN }); return; }
  supur(k, U, [[0.2, -3], [0.2, 0.9], [0, 1.15]], 'mermer', { renk: KOYU });
  kenarlar(k, U, 0, (w, i) => {
    if (i === 7 || i === 9) { // sütunlu girişin arkası, camiye bitişen iki pencereli bölüm
      const x = i === 7 ? -1 : 1, l: Aciklik[] = [{ ...ust, x: 1.6 }, { ...ust, x: 4.4 }, { ...alt, x: 1.6 }, { ...alt, x: 4.4 }, { x: -2.95, y: 1.25, w: 1.6, h: 2, dolgu: 'ahsap', tip: 'kemer' }, { ...alt, x: -5.4 }]; cephe(k, dik(w, 9.2), l.map((q) => ({ ...q, x: q.x * -x })), S); return; }
    if (i === 6 || i === 8 || i === 10) { cephe(k, dik(w, 9.2), [], S); return; }
    if (i === 2) { cephe(k, dik(w, 9.2), [...diz(5, 13.6, ust), ...diz(5, 13.6, alt).filter((_, j) => j !== 2), { x: 0, y: 1.25, w: 2, h: 2, tip: 'kemer', dolgu: 'ahsap', sove: 0.3 }], S); return; }
    const n = w > 9.5 ? 4 : 3; cephe(k, dik(w, 9.2), [...diz(n, w - 0.9, ust), ...diz(n, w - 0.9, alt)], S);
  });
  silme(k, U, 4.75, 0.3, 0.55, 'mermer', ACIK, 'kat'); silme(k, U, 8.7, 0.62, 0.85, 'mermer', ACIK, 'sacak', { kapak: true });
  for (const s of [-1, 1]) {
    const q = dikPlan(...((s > 0 ? [15.1, -23.5, 17.95, -16.2] : [-17.95, -23.5, -15.1, -16.2]) as [number, number, number, number])), m = -19.85;
    kenarlar(k, q, 0, (w) => cephe(k, dik(w, 4.9, 4.3), w > 5 ? diz(3, 6.6, ust) : [], S)); // giriş üstü kat
    supur(k, q, [[-0.4, 4.3], [0, 4.3]], 'mermer', { renk: KOYU }); k.kutu(2.8, 0.05, 7.2, 'mermer', s * 16.5, 4.24, m, 0, KOYU);
    silme(k, q, 4.75, 0.32, 0.55, 'mermer', ACIK, 'kat'); silme(k, q, 8.75, 0.64, 0.85, 'mermer', ACIK, 'sacak', { kapak: true });
    k.kutu(3.2, 1.25, 7.6, 'mermer', s * 16.7, 0, m, 0, KOYU); if (!L) for (let j = 0; j < 5; j++) k.kutu(0.34, 1.1 - j * 0.24, 7.2, 'mermer', s * (18.47 + j * 0.34), 0, m, 0, ACIK);
    for (const z of [-3.3, -1.2, 1.2, 3.3]) for (const d of L ? [0] : [-0.36, 0.36]) sutun(k, s * 17.55, 1.25, m + z + (Math.abs(z) > 3 ? (d > 0 === z > 0 ? 0 : d * 0) : d * 0.9) + (Math.abs(z) > 3 && d > 0 !== z > 0 ? -Math.sign(z) * 0.62 : 0), 3.1, 0.24, 'mermer', { renk: ACIK, n: 6 });
    kirma(k, s * 12.5, 9.5, -26.2, 9.6, 6.8, 1.15, 'kursun', KURSUN); kirma(k, s * 16.3, 9.6, m, 3, 7, 0.7, 'kursun', KURSUN);
  }
  kirma(k, 0, 9.5, -15.2, 29.4, 9.4, 1.2, 'kursun', KURSUN);
  if (!L) for (let j = 0; j < 7; j++) k.kutu(9 - j * 0.35, 0.17 * (7 - j), 0.36, 'mermer', 0, 0, -20.5 - j * 0.36, 0, ACIK);
}
export const ORTAKOY: Simge = {
  id: 'ortakoy-camii', yaricap: 40, yukseklik: 53, duzluk: 34,
  kur(k) {
    const L = k.lod, ry = Math.atan2(0.629, 0.777);
    k.icinde([-2.95, 0, 0.8], ry, () => {
      const rih = dikPlan(-19.5, -34, 19.5, 14.5); // rıhtım
      supur(k, rih, L ? [[0, -4], [0, 0.3]] : [[0, -4], [0, -0.25], [0.18, -0.2], [0.18, 0.3], [-0.9, 0.3], [-0.9, 0.36]], 'tas', { renk: '#b3aa99', kapak: true });
      k.icinde([0, 0.3, 0], 0, () => {
        for (let i = 0; i < 4; i++) k.icinde([0, 0, 0], (i * PI) / 2, () => { // köşe ayakları
          if (L === 2) { supur(k, dikPlan(7, 7, 10.5, 10.5), [[0, 0], [0, 18.7]], 'mermer', { renk: TAS, kapak: true }); return; }
          const p = ayak(); supur(k, p, L ? [[0, -0.2], [0, 18.6]] : [[0.22, -0.2], [0.22, 1.05], [0, 1.35], [0, 8.3], [0.1, 8.75], [0.4, 9.05], [0.4, 9.35], [0, 9.55], [0, 16.95], [0.12, 17], [0.12, 17.75], [0.28, 17.9], [0.6, 18.2], [0.6, 18.5], [0, 18.65]], 'mermer', { renk: TAS, kapak: true });
          if (!L) for (const [ry2, x, z] of [[0, 8.77, 10.55], [PI / 2, 10.55, 8.77]]) k.icinde([x, 0, z], ry2, () => { for (const [y, h] of [[1.75, 2.6], [4.75, 3], [10.05, 2.6], [13.05, 3.2]]) cephe(k, dik(1.5, h, y), [{ x: 0, y: y + 0.25, w: 0.9, h: h - 0.5, tip: 'duz', dolgu: 'mermer', renk: KOYU }], { mal: 'mermer', renk: ACIK, derin: 0.03, kalin: 0.09 }); });
        });
        dortYan(k, () => cepheOrta(k)); dortYan(k, () => kose(k));
        if (L < 2) supur(k, dikPlan(-9.3, -9.3, 9.3, 9.3), [[0, 18.55], [0, 18.75]], 'kursun', { renk: KURSUN, kapak: true });
        // kademeli kasnak ve basık kubbe
        donel(k, L === 2 ? [[8.7, 18.6], [8.3, 24.4]] : [[8.95, 18.7], [8.95, 21.8], [9.15, 21.95], [9.15, 22.25], [8.5, 22.45], [7.9, 22.6]], sec(k, 48, 20, 8), 'mermer', { renk: TAS });
        if (L < 2) { kasnak(k, 0, 22.4, 0, 7.75, 1.75, sec(k, 24, 12, 8), { y: 0.45, w: 0.95, h: 0.45, tip: 'basik' }, { mal: 'mermer', renk: TAS, payanda: 0.75, payH: 1.6, derin: 0.4, cam: CAM }); donel(k, [[7.8, 24.05], [8.02, 24.2], [8.1, 24.5], [7.75, 24.62], [7.2, 24.75]], sec(k, 48, 20, 8), 'mermer', { renk: ACIK }); }
        kubbe(k, 0, 24.4, 0, 7.4, 4.9, { renk: KURSUN, dilim: 32, n: 48 });
        if (L < 2) donel(k, [[1.25, -0.25], [0.7, 0.05], [0.35, 0.3], [0.85, 0.8], [0.95, 1.3], [0.45, 1.9], [0.3, 2.1], [0.5, 2.45], [0.2, 2.85], [0.14, 3.6]], sec(k, 12, 5, 4), 'altin', { y: 29.2, renk: '#d6a340' }); else donel(k, [[0.9, 0], [0, 4]], 3, 'altin', { y: 29 });
        kasir(k); minareOrtakoy(k, 1); minareOrtakoy(k, -1);
      });
    });
  },
};
