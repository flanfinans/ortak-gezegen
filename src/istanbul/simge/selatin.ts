/** Süleymaniye, Yeni Cami (Mısır Çarşısı ile) ve Büyük Çamlıca Camii: klasik örgünün üç ayrı ölçüsü */
import type { Kurucu, Simge } from '../motor/kurucu';
import { turbe } from './ayasofya';
import { avlu, harim, klasikUst, yanRevak, type Klasik } from './klasik';
import { cephe, dik, dikPlan, diz, donel, kasnak, kenarlar, kirma, korkuluk, kubbe, minare, PI, sec, silme, supur, sutun } from './yardimci-tarihi';

// ---------------------------------------------------------------- Süleymaniye
const ST = '#d9d3c4', SK = '#98a3a9', SKK = '#7b868c', SF = '#cfcabc';
const SUL: Klasik = { R: 14.4, h: 8.8, yk: 38.4, kh: 5.4, kn: 32, a: 14.8, dam: 19, yarim: [true, false, true, false], yr: 11.6, yy: 26, ykh: 3.4, yh: 6.6, yn: 13, eks: [2, 0, 2, 0], er: 5, ekh: 3.4, eh: 2.6, kr: 3.3, ky: 35.6, tepe: 37.6, dip: 27, kose: { x: 22, z: 21.4, r: 5.2, kh: 2.6, h: 3.5 }, renk: ST, kursun: SK, koyu: SKK, kasnak: '#c3beb1', kasnakMal: 'tas', kafes: SF, cam: '#2a3136', alem: 6.6 };
function suleymaniye(k: Kurucu) {
  const L = k.lod; if (L < 2) supur(k, dikPlan(-38, -90, 40, 34), [[0, -3], [0, 0.2]], 'tas', { renk: '#bdb5a5', kapak: true });
  harim(k, dikPlan(-29, -28.4, 29, 28.4), 19, { renk: ST, kursun: SK, kafes: SF, ara: 5.2, atla: [0], sade: [1, 3] }); klasikUst(k, SUL);
  for (const s of [-1, 1]) {
    k.icinde([s * 29, 0, 0], (s * PI) / 2, () => { // yan cephe: iki dev payanda arasında iki katlı galeri, uçlarda alçak giriş sundurmaları
      for (const x of [-1, 1]) { supur(k, dikPlan(x * 15.8 - 1.7, -0.3, x * 15.8 + 1.7, 5.4), L === 2 ? [[0, -3], [0, 21]] : [[0, -3], [0, 14.4], [0.2, 14.7], [0.2, 15.1], [-0.4, 15.6], [-0.4, 21.6]], 'tas', { renk: ST, kapak: true, kapakMal: 'kursun', kapakRenk: SK }); if (L < 2) k.icinde([x * 23, 0, 3.8], 0, () => yanRevakTek(k)); }
      k.icinde([0, 0, 5], 0, () => yanRevak(k, 5, 5.5, 4.8, 6.2, 4.6, ST, SK));
    });
    for (const [z, r] of [[0, 4.7], [10.6, 3.2], [-10.6, 3.2]]) { const x = s * 22; if (L < 2) kasnak(k, x, 19.1, z, r, 2.3, sec(k, 9, 6, 6), { y: 0.55, w: 0.9, h: 0.8, bol: [2, 2], kafes: SF }, { renk: ST, derin: 0.3 }); if (L < 2 || r > 4) kubbe(k, x, L === 2 ? 19 : 21.4, z, r, r * (L === 2 ? 1 : 0.66), { renk: SK, n: 22, dilim: r > 4 ? 14 : 0, alem: r > 4 && !L ? 2 : 0 }); }
  }
  avlu(k, { x: 29, z0: -83, z1: -28.4, der: 7.4, h: 12.4, nx: 7, nz: 7, r: 2.6, renk: ST, kursun: SK, kafes: SF, sonH: 13.6 });
  const m = { mal: 'tas' as const, renk: '#dfd9ca', kulahRenk: '#7f8a91', n: 11, alem: 2.8 };
  for (const s of [-1, 1]) { minare(k, s * 29.6, -30.4, { ...m, r: 2.15, h: 73, serefe: [31, 43, 54.5], kulah: 11.5, kursu: [3, 15], pabuc: 4.5, cik: 1.1 }); minare(k, s * 29.6, -81, { ...m, r: 1.85, h: 55, serefe: [31.5, 41.5], kulah: 9.5, kursu: [2.7, 14], pabuc: 4 }); }
  turbe(k, 3.5, 56, 8.4, 9.5, 8, ST); if (L < 2) turbe(k, 22, 78, 6.4, 8, 8, ST); // Kanuni ve Hürrem türbeleri
  if (!L) { donel(k, [[11.7, 4.8], [11.7, 5.15], [8.2, 6.3]], 16, 'kursun', { x: 3.5, z: 56, renk: SK, koseli: true }); donel(k, [[11.6, -1], [11.6, 0.3], [8, 0.3]], 16, 'tas', { x: 3.5, z: 56, renk: ST, koseli: true }); for (let i = 0; i < 16; i++) { const a = (i / 16) * 2 * PI + PI / 16; sutun(k, 3.5 + Math.sin(a) * 11, 0.2, 56 + Math.cos(a) * 11, 4.6, 0.24, 'mermer', { n: 5 }); } }
}
const yanRevakTek = (k: Kurucu) => { if (!k.lod) for (const x of [-4.6, -1.5, 1.5, 4.6]) sutun(k, x, 0.2, -0.3, 4.9, 0.22, 'mermer', { n: 5 }); k.kutu(10.6, 0.5, 3.9, 'tas', 0, 5.1, -1.9, 0, ST); kirma(k, 0, 5.6, -1.7, 11.6, 5, 1.2, 'kursun', SK); };

// ---------------------------------------------------------------- Yeni Cami
const YT = '#cdc5b4', YK = '#8b969c', YF = '#c9c2b2';
const YEN: Klasik = { R: 9.3, h: 6.2, yk: 24.4, kh: 4.8, kn: 24, a: 9.8, dam: 14, yarim: [true, true, true, true], yr: 7.7, yy: 17.6, ykh: 2.8, yh: 4.4, yn: 11, eks: [2, 2, 2, 2], er: 3.3, ekh: 2.4, eh: 1.7, on: [8.4, 1.2], kr: 2.35, ky: 27.4, tepe: 24.8, dip: 19.6, kose: { x: 15.4, z: 15.2, r: 3.8, kh: 2.3, h: 2.6 }, renk: YT, kursun: YK, koyu: '#747f86', kasnak: '#b3ac9c', kasnakMal: 'tas', kafes: YF, cam: '#2a3136', alem: 5 };
function yeniCami(k: Kurucu) {
  const L = k.lod; supur(k, dikPlan(-27, -60, 27, 23), L ? [[0, -3], [0, 1.6]] : [[1.5, -3], [1.5, 0.4], [1, 0.4], [1, 0.8], [0.5, 0.8], [0.5, 1.2], [0, 1.2], [0, 1.6]], 'tas', { renk: '#b7ae9d', kapak: true });
  k.icinde([0, 1.5, 0], 0, () => {
    harim(k, dikPlan(-20.4, -20.4, 20.4, 20.4), 14, { renk: YT, kursun: YK, kafes: YF, ara: 4.5, payanda: 1, atla: [0], sade: [1, 3] }); klasikUst(k, YEN);
    for (const s of [-1, 1]) k.icinde([s * 24.2, 0, 0], (s * PI) / 2, () => yanRevak(k, 6, 5.3, 3.8, 5.6, 4.2, YT, YK));
    avlu(k, { x: 20.4, z0: -57, z1: -20.4, der: 6.3, h: 9.6, nx: 5, nz: 4, r: 2.35, renk: YT, kursun: YK, kafes: YF, sonH: 10.4 });
    for (const s of [-1, 1]) minare(k, s * 21.4, -21.6, { mal: 'tas', renk: '#d5cebd', kulahRenk: '#737e85', n: 12, r: 1.6, h: 52, serefe: [22, 30, 38], kulah: 9, kursu: [2.3, 11.5], pabuc: 3.4, alem: 2.2, cik: 0.95 });
    // Hünkâr Kasrı: kemerli geçit üstünde saçaklı köşk
    const p = dikPlan(21.4, 12, 40, 24); if (L === 2) supur(k, p, [[0, -3], [0, 10.6]], 'tas', { renk: '#bfa892', kapak: true, kapakMal: 'kursun', kapakRenk: YK });
    else { kenarlar(k, p, 0, (w) => { cephe(k, dik(w, 13.6, -3), [...diz(Math.round(w / 6), w - 1, { y: 0, w: 3.4, h: 2.4, tip: 'sivri', dolgu: 'tas', renk: '#5f574b' }), ...diz(Math.round(w / 2.6), w - 1.2, { y: 6.4, w: 1.2, h: 1.9, tip: 'duz', bol: [2, 2], sove: 0.16 })], { renk: '#c2ad97', derin: 0.5 }); }); silme(k, p, 5.4, 0.5, 0.5, 'tas', YT, 'kat'); kirma(k, 30.7, 10.6, 18, 21.4, 14.8, 2.6, 'kursun', YK); if (!L) k.kutu(21.4, 0.22, 14.8, 'ahsap', 30.7, 10.4, 18, 0, '#7e6d59'); }
  });
}
/** Mısır Çarşısı: L planlı tonozlu iki kol, tuğla-taş almaşık duvar, küçük kubbe dizileri, üç kubbeli kapı köşkü */
function misirCarsisi(k: Kurucu) {
  const L = k.lod, D = '#a98d78', H = '#97a1a7';
  const kol = (x: number, z: number, ry: number, b: number) => k.icinde([x, 0, z], ry, () => { // b boyunda kol, yerel x ekseni boyunca
    const p = dikPlan(-b / 2, -12.5, b / 2, 12.5), q = dikPlan(-b / 2 + 2, -4.2, b / 2 - 2, 4.2), n = Math.round(b / 6);
    if (L === 2) { supur(k, p, [[0, -3], [0, 6.4]], 'tugla', { renk: D, kapak: true, kapakMal: 'kursun', kapakRenk: H }); supur(k, q, [[0, 6], [0, 10.6]], 'tugla', { renk: D, kapak: true, kapakMal: 'kursun', kapakRenk: H }); return; }
    kenarlar(k, p, 0, (w) => cephe(k, dik(w, 9.2, -3), diz(Math.round(w / (L ? 14 : 6.4)), w, { y: 0, w: 3.4, h: 2.1, tip: 'basik', dolgu: 'ahsap', renk: '#5a4a3b' }), { mal: 'tugla', renk: D, derin: 0.4, sove: 0.25, soveMal: 'tas', soveRenk: '#c8bba5', kemerN: 3 }));
    silme(k, p, 6, 0.6, 0.5, 'tas', '#c8bba5', 'kat', { kapak: false }); supur(k, p, [[0.1, 6.45], [0, 6.6]], 'kursun', { renk: H, kapak: true });
    kenarlar(k, q, 6.5, (w) => cephe(k, dik(w, 3.6), L ? [] : diz(Math.round(w / 6), w, { y: 1, w: 1.4, h: 1 }), { mal: 'tugla', renk: '#b49a85', derin: 0.25, kemerN: 3 })); kirma(k, 0, 10.05, 0, b - 3.2, 9.2, 1.9, 'kursun', H);
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) if (!L || i % 2 === 0) kubbe(k, -b / 2 + ((i + 0.5) * b) / n, 6.5, s * 8.4, L ? 2.4 : 2.1, 1.3, { n: 9, renk: H });
  });
  const kosk = (x: number, z: number, ry: number) => k.icinde([x, 0, z], ry, () => { // ana kapı köşkü (+z'ye bakar)
    const p = dikPlan(-15, -7, 15, 7); if (L === 2) { supur(k, p, [[0, -3], [0, 13]], 'tugla', { renk: '#a58871', kapak: true, kapakMal: 'kursun', kapakRenk: H }); return; }
    kenarlar(k, p, 0, (w, i) => cephe(k, dik(w, 16, -3), [...(i === 2 ? diz(3, w - 2, { y: 0, w: 5.6, h: 2.4, tip: 'sivri', dolgu: 'tas', renk: '#4d443a', sove: 0.4 }) : []), ...diz(Math.round(w / 4.6), w - 1, { y: 8, w: 1.3, h: 1.9, tip: 'duz', bol: [2, 3], sove: 0.2 })], { mal: 'tugla', renk: '#ab8d76', derin: 0.8, soveMal: 'tas', soveRenk: '#cbbda6' }));
    for (const y of [6.4, 7.2, 10.8, 11.6]) if (!L) supur(k, p, [[0, y], [0.05, y], [0.05, y + 0.4], [0, y + 0.4]], 'tas', { renk: '#cbbda6' }); silme(k, p, 12.6, 0.6, 0.6, 'tas', '#cbbda6'); supur(k, p, [[0.1, 13.15], [0, 13.3]], 'kursun', { renk: H, kapak: true });
    for (const x of [-9, 0, 9]) kubbe(k, x, 13.2, 0, 3.5, 2.5, { n: 16, renk: H, alem: 1.7 });
  });
  // OSM planı: iki kol birbirine dik; kısa kol kuzeydoğuya (Yeni Cami'ye), uzun kol güneydoğuya açılır
  kol(-42.9, 13, 0.969, 92); kol(-28.2, 92.2, -0.602, 138); kosk(-18, -23.3, 2.54); kosk(33, 131.2, 0.969);
}

// ---------------------------------------------------------------- Büyük Çamlıca
const CT = '#e0dbcf', CK = '#8e999f', CF = '#ddd8cb';
const CAM: Klasik = { R: 17.6, h: 11.2, yk: 52.4, kh: 7.2, kn: 28, a: 18.2, dam: 29, yarim: [true, true, true, true], yr: 14, yy: 37.4, ykh: 4.2, yh: 8, yn: 13, eks: [2, 2, 2, 2], er: 5.8, ekh: 4.2, eh: 3, on: [14.5, 2], kr: 4.6, ky: 53.6, tepe: 52.6, dip: 42, kose: { x: 27.6, z: 27.4, r: 6.6, kh: 4, h: 4.6 }, renk: CT, kursun: CK, koyu: '#7b868d', kasnak: CT, kasnakMal: 'tas', kafes: CF, cam: '#2c363d', alem: 7.7, adim: 6 };
function camlica(k: Kurucu) {
  const L = k.lod; if (L < 2) supur(k, dikPlan(-58, -134, 58, 52), [[0, -3], [0, 0.2]], 'tas', { renk: '#c2bcae', kapak: true });
  const dis = dikPlan(-49.5, -42, 49.5, 45); harim(k, dis, 19.5, { renk: CT, kursun: CK, kafes: CF, ara: 9.2, sira: 3, atla: [0], sade: [1, 3] }); if (!L) korkuluk(k, dis, 19.9, 1.3, 'tas', CT, 14);
  const ic = dikPlan(-35, -34.6, 35, 34.6); if (L === 2) supur(k, ic, [[0, 19], [0, 29]], 'tas', { renk: CT, kapak: true, kapakMal: 'kursun', kapakRenk: CK });
  else { kenarlar(k, ic, 19.4, (w) => cephe(k, dik(w, 9.6), diz(L ? 4 : 8, w - 3, { y: 1.6, w: 2.8, h: 3.6, bol: [3, 3], kafes: CF, sove: 0.25 }), { renk: CT, derin: 0.5, cam: '#2c363d' })); silme(k, ic, 28.3, 0.7, 1, 'tas', CT); supur(k, ic, [[0.3, 29.2], [0, 29.35]], 'kursun', { renk: CK, kapak: true }); }
  klasikUst(k, L ? { ...CAM, kn: 18 } : CAM);
  for (const s of [-1, 1]) for (const z of [-24, -8, 8, 24]) if (L < 2) kubbe(k, s * 42.4, 19.8, z, L ? 3.88 : 4.6, 3.2, { n: 14, renk: CK });
  if (L < 2) for (const s of [-1, 1]) k.icinde([s * 53.3, 0, 1], (s * PI) / 2, () => yanRevak(k, 7, 7.2, 3.9, 8, 6, CT, '#6e787e'));
  k.icinde([0, 0, 45], 0, () => { if (L < 2) { supur(k, dikPlan(-9, -0.5, 9, 3.4), [[0, -3], [0, 23], [0.5, 23.4], [0.5, 24.2]], 'tas', { renk: CT, kapak: true, kapakMal: 'kursun', kapakRenk: CK }); k.icinde([0, 0, 3.42], 0, () => cephe(k, dik(15, 21), diz(5, 14, { y: 11, w: 1.7, h: 5, bol: [2, 4], kafes: CF, sove: 0.2 }), { renk: CT, derin: 0.3 })); } });
  avlu(k, { x: 49.5, z0: -126, z1: -42, der: 12, h: 13.6, nx: 9, nz: 7, r: 3.7, renk: CT, kursun: CK, kafes: CF, sonH: 15 });
  const m = { mal: 'tas' as const, renk: '#e8e4d9', kulahRenk: '#6f7b83', n: 8 };
  for (const s of [-1, 1]) { for (const z of [37, -46]) minare(k, s * 46, z, { ...m, r: 3, h: 104, serefe: [44, 60, 76], kulah: 17, kursu: [4.7, 21], pabuc: 8, alem: 3.4, cik: 1.7 }); minare(k, s * 46.4, -120, { ...m, r: 2.7, h: 87.5, serefe: [42, 58], kulah: 15, kursu: [4.2, 15], pabuc: 7, alem: 3, cik: 1.5 }); }
}
export const SULEYMANIYE: Simge = { id: 'suleymaniye', yaricap: 100, yukseklik: 73, duzluk: 82, kur: (k) => { k.icinde([6.3, 0, 7.7], 0.737, () => suleymaniye(k)); } };
export const YENICAMI: Simge = { id: 'yeni-cami', yaricap: 150, yukseklik: 54, duzluk: 70, kur: (k) => { k.icinde([66.4, 0, 14.35], 0.7177, () => yeniCami(k)); misirCarsisi(k); } };
export const CAMLICA: Simge = { id: 'camlica-camii', yaricap: 145, yukseklik: 104, duzluk: 120, kur: (k) => { k.icinde([-5.1, 0, 10.9], 0.494, () => camlica(k)); } };
