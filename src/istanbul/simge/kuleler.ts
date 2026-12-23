/** Galata Kulesi, Kız Kulesi, Bozdoğan Kemeri */
import type { Kurucu, Simge } from '../motor/kurucu';
import { BOZDOGAN } from './bozdogan';
import { KIZKULESI } from './kiz-kulesi';
import { cephe, donel, kasnak, PI, sec, type N2 } from './yardimci-tarihi';

const MOLOZ = ['#a38e76', '#aa957c', '#a69179', '#ac967c'], KESME = '#c6b59a', LK = '#838d93';
/** İnce halka (küpeşte, bilezik) */
const sac = (i: number) => { const a = Math.sin(i * 91.7 + 3.1) * 43758.5453; return a - Math.floor(a); };
const halka = (k: Kurucu, r: number, y: number, e: number, h: number, n: number, mal: 'metal' | 'tas' | 'altin', renk?: string) => donel(k, [[r, y], [r + e, y], [r + e, y + h], [r, y + h], [r, y]], n, mal, { renk });

function galata(k: Kurucu) {
  const L = k.lod, n = sec(k, 64, 20, 10), rr = (y: number) => 8.62 - 0.62 * Math.min(1, y / 34);
  // moloz taş gövde: hafif daralan, kuşak kuşak ton farkı
  const kat = L === 2 ? [-3, 34] : [-3, 9, 17.5, 25.5, 34]; for (let i = 0; i < kat.length - 1; i++) donel(k, [[rr(kat[i]), kat[i]], [rr(kat[i + 1]), kat[i + 1]]], n, 'tas', { renk: L === 2 ? '#ab957c' : MOLOZ[i] });
  if (L === 0) { donel(k, [[9.05, -3], [9.05, 0.7], [8.75, 1.1], [8.6, 1.15]], n, 'tas', { renk: '#9d8a72' }); }
  if (L < 2) { // gövde pencereleri: söveli iri kemerli sıra, küçük sıra, mazgallar
    const pen = (adet: number, y: number, w: number, h: number, bas = 0, s = 0.22) => { for (let i = 0; i < adet; i++) { const a = bas + (i / adet) * 2 * PI, r = rr(y); k.icinde([Math.sin(a) * r, y, Math.cos(a) * r], a, () => cephePencere(k, w, h, s)); } };
    pen(8, 26.6, 1.15, 1.5, PI / 8); pen(16, 30.5, 0.75, 0.85, PI / 16); if (!L) { pen(7, 20.4, 0.42, 0.9, 0.3, 0.1); pen(8, 12.8, 0.4, 0.9, 0.7, 0.1); pen(5, 5.6, 0.5, 1, 0.2, 0.12); }
  }
  if (!L) for (let i = 0; i < 230; i++) { const a = sac(i) * 2 * PI, y = 1.6 + sac(i + 500) * 31, r = rr(y); if ([5.6, 12.8, 20.4, 26.6, 30.5].some((q) => y > q - 0.8 && y < q + 1.9)) continue; k.kutu(0.45 + sac(i + 40) * 0.6, 0.26 + sac(i + 77) * 0.24, 0.09, 'tas', Math.sin(a) * r, y, Math.cos(a) * r, a, ['#ad9a81', '#9c8a72', '#a8937a', '#b5a48b'][i % 4]); } // öne taşan kaba taşlar
  // alt silme ve konsollar
  donel(k, L ? [[8.05, 33.4], [8.95, 34.3], [8.95, 34.8], [8.1, 34.9]] : [[8, 33.2], [8.2, 33.3], [8.3, 33.7], [8.75, 34.05], [8.75, 34.25], [9.02, 34.35], [9.02, 34.7], [8.6, 34.85], [8.1, 34.9]], n, 'tas', { renk: KESME });
  if (!L) for (let i = 0; i < 48; i++) { const a = (i / 48) * 2 * PI; k.kutu(0.3, 0.5, 0.7, 'tas', Math.sin(a) * 8.35, 33.72, Math.cos(a) * 8.35, a, '#b5a388'); }
  // kemerli kat: 16 derin kemer, ardında camlı duvar
  if (L === 0) { kasnak(k, 0, 34.8, 0, 8.02, 5.9, 16, { y: 0.55, w: 2.2, h: 2.75, dolgu: 'yok', sove: 0.2 }, { renk: KESME, kalin: 1.5, cikma: 0.08, soveRenk: '#b98f72', kemerN: 10 }); kasnak(k, 0, 34.8, 0, 6.5, 5.9, 16, { y: 0.7, w: 1.35, h: 2.1, bol: [2, 3] }, { mal: 'tas', renk: '#9c7f68', derin: 0.12, kemerN: 6 });
    for (let i = 0; i < 16; i++) { const a = ((i + 0) / 16) * 2 * PI; k.icinde([Math.sin(a) * 8.18, 34.85, Math.cos(a) * 8.18], a, () => { k.kutu(0.62, 3, 0.34, 'tas', 0, 0.35, -0.1, 0, '#d2c3a9'); k.kutu(0.86, 0.35, 0.5, 'tas', 0, 0, -0.1, 0, KESME); k.kutu(0.84, 0.3, 0.5, 'tas', 0, 3.3, -0.1, 0, KESME); k.kutu(0.5, 1.9, 0.26, 'tas', 0, 3.6, -0.1, 0, '#d2c3a9'); }); } }
  else if (L === 1) kasnak(k, 0, 34.8, 0, 8.02, 5.9, 16, { y: 0.55, w: 2.2, h: 2.75, renk: '#5b4a3e', dolgu: 'tugla' }, { renk: KESME });
  else donel(k, [[8.05, 34.8], [8.05, 40.7]], n, 'tas', { renk: '#a8947c' });
  // seyir balkonu
  donel(k, L ? [[8.05, 40.3], [9.05, 41.2], [9.05, 41.6], [7.4, 41.6]] : [[8, 40.2], [8.2, 40.3], [8.3, 40.6], [8.8, 40.95], [8.8, 41.1], [9.12, 41.2], [9.12, 41.55], [7.3, 41.6]], n, 'tas', { renk: KESME });
  if (!L) { for (const y of [41.95, 42.35, 42.75]) halka(k, 8.92, y, 0.07, 0.07, 48, 'metal', '#2f3335'); for (let i = 0; i < 48; i++) { const a = (i / 48) * 2 * PI; k.kutu(0.07, 1.25, 0.07, 'metal', Math.sin(a) * 8.95, 41.55, Math.cos(a) * 8.95, a, '#2f3335'); } }
  // üst kat ve saçak
  kasnak(k, 0, 41.55, 0, 7.38, 4.2, sec(k, 16, 16, 10), { y: 0.35, w: 1.35, h: 2.2, bol: [2, 3], sove: 0.2 }, { renk: '#cdbda3', derin: 0.4, soveRenk: KESME, kemerN: 9 });
  donel(k, L ? [[7.4, 45.6], [7.95, 46.1], [7.9, 46.4]] : [[7.36, 45.4], [7.55, 45.55], [7.6, 45.8], [7.95, 46], [7.95, 46.3]], n, 'tas', { renk: '#b9ab95' }); donel(k, [[8.02, 46.25], [8.02, 46.42], [5.6, 47.1]], n, 'kursun', { renk: '#727d83' });
  // kurşun külah: eteği hafif açık, dikişli, dört çatı penceresi
  const kul: N2[] = L ? [[5.95, 46.6], [0.25, 62.8]] : [[6.05, 46.9], [5.72, 47.35], [4.95, 49.2], [3.1, 54.4], [1.3, 59.6], [0.28, 62.6]]; donel(k, kul, sec(k, 40, 16, 8), 'kursun', { renk: LK });
  if (!L) {
    for (let i = 0; i < 24; i++) { const a = (i / 24) * 2 * PI; k.icinde([0, 0, 0], a, () => { k.boru([[0, 47.25, 5.72], [0, 49.2, 4.97], [0, 54.4, 3.12], [0, 59.6, 1.32], [0, 62.4, 0.33]], 0.045, 'kursun', 3, '#6f7a80', 4); }); }
    for (let i = 0; i < 4; i++) k.icinde([0, 0, 0], (i * PI) / 2 + PI / 4, () => { k.icinde([0, 51.1, 4.18], 0, () => { k.kutu(1.15, 1.9, 1.3, 'kursun', 0, 0, -0.4, 0, '#6d787e'); k.kutu(0.75, 1.35, 0.1, 'cam', 0, 0.3, 0.24); donel(k, [[0.68, 0], [0, 0.55]], 4, 'kursun', { y: 1.88, z: -0.25, renk: '#78838a', koseli: true }); }); });
  }
  donel(k, L ? [[0.45, 62.3], [0.7, 63.6], [0.2, 64.5], [0.35, 66], [0, 69.2]] : [[0.34, 62.4], [0.34, 62.8], [0.2, 63], [0.55, 63.3], [0.72, 63.8], [0.55, 64.35], [0.16, 64.65], [0.2, 65], [0.42, 65.5], [0.4, 66.4], [0.24, 67], [0.12, 67.2], [0.1, 69.2]], sec(k, 12, 5, 3), 'altin', { renk: '#e0a93c' });
}
/** Gövde yüzeyine oturan söveli küçük pencere (eğri duvarda delik açmadan: söve öne, cam geride) */
function cephePencere(k: Kurucu, w: number, h: number, s: number) {
  const d = { x: 0, y: 0, w, h, sove: 0 }; if (k.lod) { k.icinde([0, 0, 0.12], 0, () => cephe(k, [[-w / 2, 0], [w / 2, 0], [w / 2, h], [w * 0.25, h + w * 0.43], [-w * 0.25, h + w * 0.43], [-w / 2, h]], [], { mal: 'cam', renk: '#2c343a' })); return; }
  const kn: N2[] = [[-w / 2 - s, -s], [w / 2 + s, -s], [w / 2 + s, h], ...Array.from({ length: 7 }, (_, i) => { const a = ((i + 1) / 8) * PI; return [Math.cos(a) * (w / 2 + s), h + Math.sin(a) * (w / 2 + s)] as N2; }), [-w / 2 - s, h]];
  k.icinde([0, 0, 0.12], 0, () => cephe(k, kn, [d], { renk: '#bdab91', derin: 0.09, kalin: 0.4 }));
}
export const KULELER: Simge[] = [
  { id: 'galata-kulesi', yaricap: 18, yukseklik: 63, duzluk: 14, kur: (k) => { k.icinde([6.95, 0, -1.6], 0, () => { galata(k); if (k.lod === 0) for (let i = 0; i < 6; i++) k.kutu(4.4 - i * 0.1, 0.2 * (6 - i), 0.4, 'tas', 0, 0, 9 + i * 0.4, 0, '#a99a84'); }); } },
  KIZKULESI,
  BOZDOGAN,
];
