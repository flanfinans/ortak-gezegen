/** Ayasofya: pembe sıvalı küp gövde, dev payanda kuleleri, kırmızı alınlıklar, 40 pencereli koyu kasnak, basık ana kubbe, iki yarım kubbe, dört farklı minare, türbeler. Yerel +z: apsis (doğu), −x: Sultanahmet yanı. */
import type { Kurucu, Simge } from '../motor/kurucu';
import { Ag, cephe, cokgenPlan, dik, dikPlan, diz, donel, kasnak, kemerKusak, kenarlar, kirma, kubbe, minare, PI, sec, silme, supur, yay, type Aciklik, type N2, type N3 } from './yardimci-tarihi';

const SIVA = '#cf9c86', SIVA2 = '#c48f79', TAS = '#c5b69c', KIRMIZI = '#ae5c42', KURSUN = '#a3acb1', KOYU = '#5d676d', CAM = '#2b3134', KAF = '#cfc8b8', TUGLA = '#a9644a';
const ALT = '#cbb096';
const SV = { mal: 'siva' as const, renk: SIVA, derin: 0.7, cam: CAM };

/** Ön yüzü yarım yuvarlak, üstü kurşun tonozlu alınlık (galeri tonozları). r yarı açıklık, y başlangıç, h yükseliş, geri derinlik */
function alinlik(k: Kurucu, x: number, r: number, y0: number, y: number, h: number, geri: number, renk = SIVA) {
  const L = k.lod, n = sec(k, 18, 8, 4); if (L === 2) return;
  k.icinde([x, 0, 0], 0, () => {
    cephe(k, [[-r, y0], [r, y0], ...yay(0, y, r, h, n)], [{ x: 0, y: y + 0.25, w: r * 0.36, h: h * 0.42, bol: [4, 6], kafes: KAF }, { x: -r * 0.5, y: y + 0.25, w: r * 0.28, h: h * 0.24, bol: [3, 5], kafes: KAF }, { x: r * 0.5, y: y + 0.25, w: r * 0.28, h: h * 0.24, bol: [3, 5], kafes: KAF }], { ...SV, renk, derin: 0.5 });
    kemerKusak(k, 0, y, -0.02, [r - 0.75, h - 0.75], [r + 0.25, h + 0.3], 0.35, 'tugla', { renk: '#b98a74', n, ustMal: 'kursun', ustRenk: KURSUN, arka: geri });
  });
}
function payandaKulesi(k: Kurucu) { // +x yönünde uzanan dev payanda kulesi; yerel z ekseni kule ortası, x 21→37.4
  const L = k.lod, w = 3.65;
  if (L === 2) { k.kutu(16.4, 39, 7.3, 'siva', 29.6, 0, 0, 0, SIVA); return; }
  supur(k, dikPlan(21, -w, 37.75, w), L ? [[0, -3], [0, 36.6]] : [[0.5, -3], [0.5, 19], [0.15, 19.6], [0, 19.6], [0, 30.6], [0.28, 30.8], [0.28, 31.1], [0, 31.3], [0, 36.2], [0.3, 36.45], [0.3, 36.8]], 'siva', { renk: SIVA, kapak: true });
  kirma(k, 28.4, 36.8, 0, 15.4, 7.2, 2.4, 'kursun', KURSUN); k.kutu(5, 3.6, 5.8, 'siva', 24.4, 36.4, 0, 0, SIVA2);
  // yuvarlak başlı ön yüz ("kulak") ve madalyonu
  k.icinde([37.8, 0, 0], PI / 2, () => {
    cephe(k, [[-2.75, 30], [2.75, 30], [2.75, 38.6], ...yay(0, 38.6, 2.75, 2.75, sec(k, 14, 6, 4)).slice(1, -1), [-2.75, 38.6]], L ? [] : [{ x: 0, y: 33.4, w: 0.45, h: 1.1, tip: 'duz' }], { ...SV, renk: '#d4a48f', kalin: 2.6 });
    if (!L) { kemerKusak(k, 0, 38.6, 0, [2.5, 2.5], [2.95, 2.95], 0.22, 'tas', { renk: TAS, n: 14, ustMal: 'kursun', ustRenk: KURSUN, arka: 2.7 }); kemerKusak(k, 0, 38.7, 0, [1.05, 1.05], [1.4, 1.4], 0.16, 'tas', { renk: '#d6b9a6', n: 16, a0: 0, a1: 2 * PI }); for (const y of [8, 14, 23, 28]) k.kutu(0.5, 1.1, 0.05, 'cam', 0, y, y < 19 ? 0.5 : 0, 0, CAM); }
  });
}
function yanCephe(k: Kurucu) { // +x yüzü: dev kemer, içinde kırmızı alınlık duvarı, 7+5 pencere; altta galeri tonozları
  const L = k.lod, R = 11.1, y0 = 25.8;
  k.icinde([22.6, 0, 0], PI / 2, () => {
    cephe(k, L === 2 ? dik(39.6, 21.4, 20) : [[-11.9, 20], [-R, 20], ...yay(0, y0, R, R + 0.4, sec(k, 26, 10, 4)).reverse(), [R, 20], [11.9, 20], [11.9, 41.4], [-11.9, 41.4]], [], { ...SV, renk: '#d2ab95', kalin: 2.6 });
    if (L === 2) { cephe(k, [[-R, 22], [R, 22], ...yay(0, y0, R, R, 4)].map(([a, b]) => [a, b] as N2), [], { mal: 'siva', renk: KIRMIZI }); return; }
    if (!L) { kemerKusak(k, 0, y0, 0, [R, R + 0.4], [R + 1, R + 1.4], 0.16, 'tas', { renk: '#cfae98', n: 26 }); }
    const p: Aciklik[] = [...diz(7, 20.6, { y: 23.1, w: 1.35, h: 2.1, bol: [2, 4], sove: 0.3 }), ...[-6.4, 6.4].map((x) => ({ x, y: 28.7, w: 1.4, h: 1.7, bol: [2, 4] as N2, sove: 0.25 })), ...[-3.3, 3.3].map((x) => ({ x, y: 28.7, w: 1.5, h: 3.1, bol: [2, 5] as N2, sove: 0.25 })), { x: 0, y: 28.7, w: 2, h: 4.1, bol: [3, 6] as N2, sove: 0.25 }];
    k.icinde([0, 0, -2.5], 0, () => cephe(k, dik(23.4, 18.4, 20), p, { mal: 'siva', renk: KIRMIZI, derin: 0.4, cam: CAM, soveRenk: '#c97a55' }));
  });
  if (L < 2) for (const s of [-1, 1]) k.icinde([22.4, 0, s * 15], PI / 2, () => cephe(k, dik(9.4, 21.4, 20), [], { ...SV, renk: SIVA })); // kule arkasında kalan duvar
  k.icinde([37.45, 0, 0], PI / 2, () => { for (const x of [-28.3, 28.3]) alinlik(k, x, 8.6, 20.3, 20.7, 5.6, 15); alinlik(k, 0, 6.2, 20.3, 20.6, 3.5, 14.5, SIVA2); });
}
function yarimKubbe(k: Kurucu) { // +z yönünde yarım kubbe + köşe eksedraları
  const L = k.lod, z = 18.6; const yar = { bas: -PI / 2, aci: PI };
  if (L < 2) supur(k, dikPlan(-22.4, 19, 22.4, 38.4), [[0, 18], [0, 24.4]], 'siva', { renk: SIVA2, kapak: true, kapakMal: 'kursun', kapakRenk: KURSUN });
  donel(k, L ? [[17.2, 20], [16.6, 29.6]] : [[17.6, 24.3], [17.6, 26.2], [17.8, 26.4], [17.8, 26.8], [16.8, 27.3]], sec(k, 32, 12, 6), 'siva', { z, renk: SIVA, ...yar });
  if (L < 2) kasnak(k, 0, L ? 28 : 27, z, 16.1, L ? 4 : 5, sec(k, 11, 7, 5), { y: 1.3, w: 1.9, h: 1.7, bol: [3, 3], kafes: KAF }, { ...SV, ...yar, payanda: 1.9, payH: 4, derin: 0.5 });
  donel(k, L ? [[16.4, 31.6], [16.2, 32.6]] : [[16.1, 31.7], [16.6, 32], [16.6, 32.5], [15.9, 32.7]], sec(k, 32, 12, 6), 'kursun', { z, renk: KURSUN, ...yar });
  kubbe(k, 0, 32.4, z, 16, 7.4, { renk: KURSUN, n: 56, dilim: 30, ...yar });
  for (const s of [-1, 1]) { // eksedralar
    const f = s * PI * 0.3, x = s * 13.4, zz = z + 9.2, y = { bas: f - PI * 0.62, aci: PI * 1.24 };
    if (L < 2) kasnak(k, x, 22, zz, 7.9, 4.2, sec(k, 7, 5, 4), { y: 1.1, w: 1.3, h: 1.2, bol: [2, 3], kafes: KAF }, { ...SV, renk: SIVA2, ...y });
    if (!L) donel(k, [[7.9, 26], [8.3, 26.2], [8.3, 26.6], [7.7, 26.8]], 20, 'kursun', { x, z: zz, renk: KURSUN, ...y });
    kubbe(k, x, L === 2 ? 23 : 26.5, zz, 7.9, L === 2 ? 6.6 : 3.4, { renk: KURSUN, n: 24, dilim: 14, ...y });
  }
}
export function turbe(k: Kurucu, x: number, z: number, r: number, h: number, n: number, renk = '#ded5c3') { // mermer kaplı kubbeli türbe
  const p = cokgenPlan(r, n, PI / n, x, z), L = k.lod;
  if (L === 2) { donel(k, [[r, -2], [r, h]], 5, 'mermer', { x, z, renk }); kubbe(k, x, h, z, r * 0.93, r * 0.62, { renk: KURSUN }); return; }
  supur(k, p, L ? [[0, -3], [0, 0.6]] : [[0.3, -3], [0.3, 0.5], [0, 0.9]], 'mermer', { renk }); if (L) supur(k, p, [[0, 0.6], [0, h]], 'mermer', { renk });
  else kenarlar(k, p, 0, (w) => cephe(k, dik(w + 0.02, h), [{ x: 0, y: 1.6, w: Math.min(1.4, w * 0.3), h: 2.1, tip: 'duz', kafes: '#77756c', bol: [2, 3], sove: 0.2 }, { x: 0, y: 5.4, w: Math.min(1.5, w * 0.32), h: 1.9, kafes: KAF, bol: [2, 4], sove: 0.2 }], { mal: 'mermer', renk, derin: 0.4 }));
  silme(k, p, h - 0.7, 0.55, 0.9, 'mermer', renk, 'sacak', { kapak: true }); if (!L) donel(k, [[r * 0.93, h], [r * 0.93, h + 1.1], [r * 0.98, h + 1.3]], 28, 'mermer', { x, z, renk });
  kubbe(k, x, L ? h : h + 1.25, z, r * 0.96, r * 0.62 + (L ? 1.25 : 0), { renk: KURSUN, n: 28, dilim: 14, alem: L ? 0 : 2.6 });
}
function ayasofya(k: Kurucu) {
  const L = k.lod;
  if (L < 2) supur(k, dikPlan(-50, -62, 50, 52), [[0, -3], [0, 0.25]], 'tas', { renk: '#b3a78f', kapak: true });
  // galeri bloğu ve eğimli kurşun çatısı
  const gal = dikPlan(-37.4, -39, 37.4, 38.6);
  if (L === 2) supur(k, gal, [[0, -3], [0, 20.5]], 'siva', { renk: ALT, kapak: true, kapakMal: 'kursun', kapakRenk: KURSUN });
  else {
    kenarlar(k, gal, 0, (w, i) => cephe(k, dik(w, 20.4), i === 2 ? diz(9, w - 6, { y: 13, w: 1.8, h: 2.6, bol: [2, 4], kafes: KAF, sove: 0.25 }).filter((_, j) => j < 3 || j > 5).concat(diz(7, w - 8, { y: 4.5, w: 1.6, h: 2.6, bol: [3, 4], kafes: KAF }).filter((_, j) => j < 2 || j > 4)) : i === 0 ? [] : [...diz(13, w - 5, { y: 8.6, w: 1.6, h: 2.2, bol: [2, 3], kafes: KAF, sove: 0.2 }).filter((_, j) => ![4, 8].includes(j)), ...diz(L ? 0 : 9, w - 6, { y: 2.2, w: 1.6, h: 2.4, bol: [2, 3], kafes: '#8b8577' }).filter((_, j) => ![3, 5].includes(j))], { ...SV, mal: 'tas', renk: ALT, sove: 0.22, soveRenk: '#d8c4ad' }));
    silme(k, gal, 19.7, 0.6, 0.9, 'tas', TAS, 'kat'); const g = new Ag(), a = (x: number, y: number, z: number): N3 => [x, y, z];
    for (const s of [1, -1]) { const q = (p: N3[]) => (s > 0 ? g.dort(p[0], p[1], p[2], p[3]) : g.dort(...([p[1], p[0], p[3], p[2]].map(([x, y, z]) => [-x, y, z]) as [N3, N3, N3, N3]))); q([a(37.8, 20.5, 38.6), a(37.8, 20.5, -39), a(22, 24.2, -39), a(22, 24.2, 38.6)]); }
    g.koy(k, 'kursun', KURSUN); for (const z of [-39, 38.6]) for (const s of [-1, 1]) k.icinde([0, 0, z], z > 0 ? 0 : PI, () => { const u: N2[] = [[22 * s, 20.4], [37.4 * s, 20.4], [22 * s, 24.2]]; cephe(k, u, [], { ...SV, renk: SIVA2 }); });
    if (L < 1) for (const s of [-1, 1]) for (const z of [-28, 28]) kirma(k, s * 27, 24, z, 9, 15, 1.6, 'kursun', KURSUN);
  }
  // iç ve dış narteks
  const n1 = dikPlan(-37.2, -50, 37.2, -38.8), n2 = dikPlan(-33, -57.4, 36, -49.8);
  if (L === 2) { supur(k, n1, [[0, -3], [0, 19]], 'siva', { renk: SIVA2, kapak: true, kapakMal: 'kursun', kapakRenk: KURSUN }); supur(k, n2, [[0, -3], [0, 11]], 'tas', { renk: TAS, kapak: true, kapakMal: 'kursun', kapakRenk: KURSUN }); }
  else {
    kenarlar(k, n1, 0, (w, i) => cephe(k, dik(w, 18.6), i === 0 ? diz(L ? 8 : 9, w - 4, { y: 13.4, w: 2.4, h: 2.2, bol: [4, 4], kafes: KAF, sove: 0.3 }) : [{ x: 0, y: 12, w: 2.2, h: 2.6, bol: [3, 4], kafes: KAF }], { ...SV, soveRenk: '#dcbba6' })); silme(k, n1, 18, 0.55, 0.9, 'tas', TAS, 'kat', { kapak: true });
    kirma(k, 0, 18.8, -44.4, 74.6, 11.4, 2.6, 'kursun', KURSUN); // iç narteks çatısı
    kenarlar(k, n2, 0, (w, i) => cephe(k, dik(w, 11), i === 0 ? [...diz(9, w - 4, { y: 6.4, w: 1.9, h: 1.7, bol: [3, 3], kafes: KAF, sove: 0.25 }), ...diz(9, w - 4, { y: 0.5, w: 2.1, h: 3.1, dolgu: 'ahsap', renk: '#5b4433', sove: 0.25 }).filter((_, j) => j % 2 === 0)] : [], { mal: 'tas', renk: '#c9ad97', derin: 0.6, soveRenk: TAS })); silme(k, n2, 10.4, 0.5, 0.8, 'tas', TAS, 'kat', { kapak: true });
    kirma(k, 1.5, 11.2, -53.6, 69.6, 8, 1.7, 'kursun', KURSUN);
    for (const x of [11.5, 4.2, -3, -10]) for (const [d, h, z] of [[4.2, 13.5, -57.4]]) k.icinde([x, 0, z], PI, () => { const g = new Ag(), b = 1.25; g.dort([-b, -2, d], [b, -2, d], [b, h * 0.55, d], [-b, h * 0.55, d]).dort([-b, h * 0.55, d], [b, h * 0.55, d], [b, h, -0.2], [-b, h, -0.2]).dort([b, -2, d], [b, -2, 0], [b, h, -0.2], [b, h * 0.55, d]).dort([-b, -2, 0], [-b, -2, d], [-b, h * 0.55, d], [-b, h, -0.2]); g.koy(k, 'tas', TAS); });
  }
  // merkez küp: iki yanda dev kemerler; kubbe tabanı silmesi
  if (L < 2) for (const s of [0, PI]) k.icinde([0, 0, 0], s, () => k.icinde([0, 0, 19.9], 0, () => cephe(k, dik(45.2, 15, 26.4), [], { ...SV, renk: '#d2ab95' })));
  else supur(k, dikPlan(-22.4, -19.8, 22.4, 19.8), [[0, 19], [0, 41.4]], 'siva', { renk: SIVA });
  supur(k, dikPlan(-22.6, -19.9, 22.6, 19.9), L ? [[0, 40.4], [0.6, 41.6]] : [[0, 40.2], [0.3, 40.4], [0.3, 40.8], [0.8, 41.2], [0.8, 41.55], [0, 41.7]], 'tas', { renk: '#c9b39d', kapak: true, kapakMal: 'kursun', kapakRenk: KURSUN });
  for (const s of [0, PI]) k.icinde([0, 0, 0], s, () => { for (const z of [-15, 15]) k.icinde([0, 0, z], 0, () => payandaKulesi(k)); yanCephe(k); yarimKubbe(k); });
  // apsis: üç yüzlü çıkma, yarım kubbe
  const aps: N2[] = [[-8.2, 38], [-8.2, 41], [-4.6, 45], [4.6, 45], [8.2, 41], [8.2, 38]];
  supur(k, aps, [[0, -3], [0, L ? 26 : 0.6]], 'siva', { renk: SIVA2 }); if (!L) kenarlar(k, aps, 0, (w, i) => i < 5 && cephe(k, dik(w, 26), w > 4 ? [{ x: 0, y: 15.5, w: 1.9, h: 4.2, bol: [3, 6], kafes: KAF }, { x: 0, y: 7.5, w: 1.9, h: 4.2, bol: [3, 6], kafes: KAF }] : [], { ...SV, renk: SIVA2, sove: 0.25 }));
  silme(k, aps, 25.4, 0.5, 0.9, 'tas', TAS, 'kat', { kapak: true }); kubbe(k, 0, L === 2 ? 25 : 26.2, 38.2, 7.7, 4.8, { renk: KURSUN, n: 26, dilim: 18, bas: -PI / 2, aci: PI });
  // koyu kurşun kasnak: 40 pencere, 40 eğik payanda; basık ana kubbe
  if (L < 2) { donel(k, [[19.7, 41.6], [19.7, 42.1], [16.4, 42.5]], sec(k, 64, 20, 8), 'kursun', { renk: KOYU }); kasnak(k, 0, 42, 0, 16.2, 5.6, sec(k, 40, 20, 8), { y: 1.1, w: 1.35, h: 2.1, bol: [2, 4], kafes: KAF }, { mal: 'kursun', renk: KOYU, derin: 0.5, payanda: 2.75, payH: 5.1 });
    donel(k, [[16.3, 47.2], [16.9, 47.45], [16.9, 47.8], [15.9, 48.05]], sec(k, 80, 20, 8), 'kursun', { renk: '#6b757b' }); if (!L) for (let i = 0; i < 40; i++) k.icinde([0, 0, 0], ((i + 0.5) / 40) * 2 * PI, () => kemerKusak(k, 0, 46.35, 16.3, [0.75, 0.75], [1.12, 1.15], 0.75, 'kursun', { renk: KOYU, n: 6 })); }
  else donel(k, [[19.4, 41.6], [16.6, 47.6]], 10, 'kursun', { renk: KOYU });
  kubbe(k, 0, 47.7, 0, 16, 8.1, { renk: '#adb6bb', n: 80, dilim: 40, oluk: 0 });
  donel(k, L ? [[1.7, 55.6], [1.3, 57], [0, 61.8]] : [[1.5, 55.4], [1.9, 55.8], [1.75, 56.4], [0.9, 57.1], [0.35, 57.4], [0.3, 57.8], [0.6, 58.3], [0.25, 58.9], [0.2, 59.2], [0.42, 59.6], [0.15, 60.1], [0.1, 62]], sec(k, 14, 5, 4), 'altin', { renk: '#d9a441' });
  // minareler: batıda iki kalın taş, güneydoğuda tuğla, kuzeydoğuda ince taş
  const taban = (x: number, z: number, a: number, r: number, y: number, renk = TAS) => { donel(k, L === 2 ? [[a, -3], [r, y]] : L ? [[a, -3], [a * 0.92, y * 0.45], [r, y]] : [[a * 1.05, -3], [a * 1.05, 1], [a, 1.3], [a * 0.93, y * 0.42], [r * 1.35, y * 0.9], [r, y]], sec(k, 8, 8, 4), 'tas', { x, z, renk, koseli: true }); };
  const W = { mal: 'tas' as const, n: 16, kulahRenk: '#8b959b' };
  for (const [x, z] of [[-49.6, -52.4], [48, -47.2]]) { taban(x, z, 6.4, 2.75, 25); minare(k, x, z, { ...W, n: 14, h: 66, r: 2.6, serefe: [47], kulah: 10, kursu: [1.6, 1], pabuc: 23.4, renk: '#d3c7b1', cik: 1.1, alem: 2.4 }); }
  taban(-41.5, 42.8, 4.6, 2.3, 24, '#c9b196'); minare(k, -41.5, 42.8, { ...W, n: 14, h: 65, r: 2.15, serefe: [45.5], kulah: 13.5, kursu: [1.3, 1], pabuc: 22.6, mal: 'tugla', renk: TUGLA, cik: 1, alem: 2.2 });
  taban(40.3, 52, 4.2, 2, 20); minare(k, 40.3, 52, { ...W, n: 14, h: 61, r: 1.9, serefe: [42], kulah: 11.5, kursu: [1.3, 1], pabuc: 18.7, renk: '#d8cdb9', cik: 1, alem: 2.2 });
  // dıştan dayanan taş payanda blokları (gerçek taban çizgilerine göre) ve ek yapılar
  if (L < 2) {
    const blok = (x0: number, z0: number, x1: number, z1: number, h: number, hi: number, renk = TAS) => { const dx = x0 < 0; const g = new Ag(), [a, b] = dx ? [x1, x0] : [x0, x1], q = (x: number, y: number, z: number): N3 => [x, y, z]; const f = (p: N3[]) => (dx ? g.dort(p[1], p[0], p[3], p[2]) : g.dort(p[0], p[1], p[2], p[3])); k.icinde([b, 0, (z0 + z1) / 2], dx ? -PI / 2 : PI / 2, () => { const w = z1 - z0, m = Math.max(2, Math.round(w / 3.6)); cephe(k, dik(w, h + 3, -3), w > 8 ? [...diz(m, w - 1, { y: h - 3.4, w: 1.2, h: 1.4, bol: [2, 2], kafes: KAF, sove: 0.2 }), ...(h > 8 ? diz(m, w - 1, { y: 1.4, w: 1.2, h: 1.6, sove: 0.2 }) : [])] : [], { mal: 'tas', renk, derin: 0.4, soveRenk: '#d8c9b1' }); }); f([q(a, -3, z1), q(b, -3, z1), q(b, h, z1), q(a, hi, z1)]); f([q(b, -3, z0), q(a, -3, z0), q(a, hi, z0), q(b, h, z0)]); g.koy(k, 'tas', renk); const u = new Ag(), c = (p: N3[]) => (dx ? u.dort(p[1], p[0], p[3], p[2]) : u.dort(p[0], p[1], p[2], p[3])); c([q(b + (dx ? -0.3 : 0.3), h - 0.05, z1 + 0.2), q(b + (dx ? -0.3 : 0.3), h - 0.05, z0 - 0.2), q(a, hi + 0.05, z0 - 0.2), q(a, hi + 0.05, z1 + 0.2)]); u.koy(k, 'kursun', KURSUN); };
    blok(37.3, 9.9, 55, 20, 9, 17); blok(37.3, -22.3, 49.5, -8, 10, 17); blok(37.3, -4.4, 47, 9.7, 7, 9, SIVA2); blok(-48.4, -8.2, -37.3, 2.6, 7.5, 12); blok(-47.6, 9.8, -37.3, 19.7, 11, 17); blok(-47.2, 26.5, -37.3, 38.8, 8, 13, SIVA2); blok(37.3, -43.7, 53.8, -28.8, 8, 12, SIVA2);
    for (const [x, d, b] of [[-31, 12, 3], [-20, 13, 3], [22, 13, 3.4], [32, 12, 3]]) k.icinde([x, 0, 38.5], 0, () => { const g = new Ag(), h = 17; g.dort([-b, -3, d], [b, -3, d], [b, 3, d * 0.92], [-b, 3, d * 0.92]).dort([-b, 3, d * 0.92], [b, 3, d * 0.92], [b, h, 2], [-b, h, 2]).dort([-b, h, 2], [b, h, 2], [b, h, 0], [-b, h, 0]).dort([b, -3, d], [b, -3, 0], [b, h, 0], [b, 3, d * 0.92]).dort([-b, -3, 0], [-b, -3, d], [-b, 3, d * 0.92], [-b, h, 0]); g.duz([[b, 3, d * 0.92], [b, h, 0], [b, h, 2]], [0, 1, 2], [1, 0, 0]).duz([[-b, 3, d * 0.92], [-b, h, 2], [-b, h, 0]], [0, 1, 2], [-1, 0, 0]); g.koy(k, 'tas', TAS); });
    for (const [x0, z0, x1, z1, h] of [[25, -71, 40.2, -57.6, 6.5], [-44.2, -71, -22, -57.2, 6.5], [-60.6, 30.7, -47.3, 46, 7]]) { const p = dikPlan(x0, z0, x1, z1); kenarlar(k, p, 0, (w) => cephe(k, dik(w, h + 1.5, -1.5), diz(Math.round(w / 4), w - 1, { y: 2, w: 1.2, h: 1.6, bol: [2, 3], kafes: KAF }), { mal: 'tas', renk: '#cdbfa8', derin: 0.35 })); silme(k, p, h - 0.5, 0.4, 0.6, 'tas', TAS, 'kat'); kirma(k, (x0 + x1) / 2, h, (z0 + z1) / 2, x1 - x0 + 0.8, z1 - z0 + 0.8, 1.9, 'kursun', KURSUN); }
  }
  turbe(k, -54.4, -27, 8, 9, 8); turbe(k, -70.5, 13.7, 9.6, 11, 8); turbe(k, -85.8, -4.2, 9.4, 11, 6); turbe(k, -75.8, 36.2, 9, 11, 8);
}
export const AYASOFYA: Simge = { id: 'ayasofya', yaricap: 100, yukseklik: 62, duzluk: 80, kur: (k) => { k.icinde([0, 0, 1.5], 0.9824, () => ayasofya(k)); } };
