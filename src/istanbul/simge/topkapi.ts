/** Topkapı Sarayı: Bâbüsselâm, mutfak bacaları, Divan ve Adalet Kulesi, Harem'in kubbeleri, Enderun avlusu, Bağdad Köşkü. Planlar OSM tabanlarından */
import type { Kurucu, Simge } from '../motor/kurucu';
import { cephe, dik, dikPlan, diz, donel, kasnak, kenarlar, kirma, kubbe, PI, revak, sec, supur, sutun, type Aciklik, type N2 } from './yardimci-tarihi';

const T = '#dccdaf', T2 = '#cdbb9b', K = '#959fa5', K2 = '#89939a', AH = '#8c7a62';
const sac = (i: number) => { const a = Math.sin(i * 73.7 + 1.9) * 43758.5453; return a - Math.floor(a); };
const icinde = (p: N2[], x: number, z: number) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
/** Yönü verilen yapı takımı: yerel x = (ux, uz) */
const yonlu = (k: Kurucu, x: number, z: number, ux: number, uz: number, is: () => void) => k.icinde([x, 0, z], Math.atan2(-uz, ux), is);
/** Pencereli duvarlar + saçak + kurşun dam */
function govde(k: Kurucu, p: N2[], h: number, o: { renk?: string; ara?: number; sira?: number; dam?: string; damMal?: 'kursun' | 'kiremit'; sacak?: number; mal?: 'siva' | 'tas' | 'tugla'; pen?: boolean } = {}) {
  const L = k.lod, renk = o.renk ?? T, mal = o.mal ?? 'siva', n = o.sira ?? (h > 7 ? 2 : 1), kat = h / n, s = o.sacak ?? 0.7;
  if (L === 2) { supur(k, p, [[0, -1], [0, h]], mal, { renk, kapak: true, kapakMal: o.damMal ?? 'kursun', kapakRenk: o.dam ?? K }); return; }
  kenarlar(k, p, 0, (w) => { const ac: Aciklik[] = [], m = w < 4 || o.pen === false || (L && w < 20) ? 0 : Math.max(1, Math.round((w - 1) / ((o.ara ?? 5) * (L ? 3.3 : 1.68)))); if (m) for (let j = L ? n - 1 : 0; j < n; j++) ac.push(...diz(m, w - 1, { y: kat * j + kat * 0.3, w: L ? 1.7 : 1.15, h: kat * 0.36, tip: j === n - 1 && n === 3 ? 'kemer' : 'duz' })); cephe(k, dik(w, h + 3, -3), ac, { mal, renk, derin: 0.3, kemerN: 3 }); });
  supur(k, p, L ? [[0, h - 0.05], [s, h], [s, h + 0.2]] : [[0, h - 0.25], [s, h - 0.05], [s, h + 0.18]], L ? 'kursun' : 'ahsap', { renk: L ? o.dam ?? K : AH }); supur(k, p, [[s, h + 0.18], [0, h + 0.55]], o.damMal ?? 'kursun', { renk: o.dam ?? K, kapak: true });
}
const kub = (k: Kurucu, x: number, y: number, z: number, r: number, o: { kh?: number; pen?: boolean; oran?: number; alem?: number } = {}) => { const h = o.kh ?? r * 0.35, L = k.lod; if (L === 2) { if (r > 5.1) donel(k, [[r, y], [r * 0.82, y + h + r * 0.36], [0, y + h + r * 0.62]], 6, 'kursun', { x, z, renk: K }); return; } if (L === 1 && r < 2.6) return;
  if (o.pen && !L) kasnak(k, x, y, z, r, h, 8, { y: h * 0.25, w: 0.9, h: h * 0.5, tip: 'duz' }, { mal: 'tas', renk: T, derin: 0.25 }); else if (L < 2 && (!L || r > 4)) donel(k, [[r, y - (L ? 0.4 : 0)], [r, y + h]], sec(k, 9, 5, 4), 'tas', { x, z, renk: T }); if (!L && r > 3) donel(k, [[r + 0.25, y + h - 0.1], [r - 0.1, y + h + 0.18]], 14, 'kursun', { x, z, renk: K2 });
  kubbe(k, x, y + (L && r <= 4 ? 0 : h), z, r, r * (o.oran ?? 0.62) + (L && r <= 4 ? h : 0), { n: r > 4 ? 16 : r > 3 ? 12 : 9, dilim: r > 5 ? 12 : 0, renk: K, alem: L ? 0 : o.alem ?? 0 }); };
const baca = (k: Kurucu, x: number, y: number, z: number, h: number, r = 0.42) => { if (k.lod) return; donel(k, [[r, y], [r * 0.9, y + h], [r * 1.35, y + h + 0.1], [0, y + h + 1.2]], 4, 'tas', { x, z, renk: '#d8cbb0', koseli: true }); };

function babusselam(k: Kurucu) { // Orta Kapı: mazgallı duvar, iki sivri külahlı kule
  const L = k.lod; yonlu(k, -24, 154, 0.894, 0.447, () => {
    supur(k, dikPlan(-19, -8, 24, 0), [[0, -3], [0, 8.8]], 'tas', { renk: T2, kapak: true, kapakRenk: K, kapakMal: 'kursun' }); if (L === 2) { for (const s of [-1, 1]) { donel(k, [[3.6, -2], [3.6, 14]], 4, 'tas', { x: s * 9.4, z: 1, renk: T2, koseli: true }); donel(k, [[4, 14], [0, 23]], 4, 'kursun', { x: s * 9.4, z: 1, renk: K2, koseli: true }); } return; }
    k.icinde([0, 0, 0.9], 0, () => cephe(k, dik(13, 11.6, -1), [{ x: 0, y: 0, w: 4.6, h: 4.2, tip: 'sivri', dolgu: 'tas', renk: '#3a322a' }], { renk: '#d9ccb2', derin: 0.85, kalin: 0.88, sove: 0.5, soveRenk: '#e8dfcc', kemerN: 8 }));
    if (!L) { k.kutu(8, 1.5, 0.14, 'boya', 0, 7.6, 0.92, 0, '#2c5a4a'); k.kutu(8.5, 0.14, 0.2, 'altin', 0, 9.1, 0.92, 0); k.kutu(8.5, 0.14, 0.2, 'altin', 0, 7.46, 0.92, 0); }
    if (!L) for (let i = 0; i < 26; i++) { const x = -18.4 + i * 1.66; if (Math.abs(Math.abs(x) - 9.4) < 3.8 || Math.abs(x) < 5.9) { if (Math.abs(x) < 5.9) k.kutu(0.95, 1.1, 0.7, 'tas', x, 10.6, 0.5, 0, T2); continue; } k.kutu(0.95, 1.1, 0.7, 'tas', x, 8.8, -0.4, 0, T2); }
    for (const s of [-1, 1]) k.icinde([s * 9.4, 0, 1], 0, () => { donel(k, L ? [[3.5, -3], [3.4, 13.2], [4, 14]] : [[3.8, -3], [3.6, 0.8], [3.45, 1.1], [3.4, 11.8], [3.55, 12], [3.95, 12.9], [3.95, 14]], sec(k, 8, 8, 4), 'tas', { renk: T2, koseli: true }); if (!L) for (let i = 0; i < 8; i++) { const f = (i * PI) / 4 + PI / 8; k.icinde([Math.sin(f) * 3.85, 13.9, Math.cos(f) * 3.85], f, () => k.kutu(1.1, 0.95, 0.5, 'tas', 0, 0, 0, 0, T2)); }
      donel(k, L ? [[3.3, 14], [3.8, 14.4], [0, 24]] : [[3.1, 13.8], [3.1, 15], [3.75, 15.05], [3.4, 15.8], [1.9, 19.4], [0.8, 22.2], [0.12, 24]], sec(k, 16, 8, 4), 'kursun', { renk: K2 }); if (!L) { donel(k, [[0.1, 23.8], [0.35, 24.5], [0.12, 25], [0.25, 25.5], [0, 27]], 6, 'altin'); for (const f of [-0.5, 0.5]) for (const y of [5.4, 9]) k.icinde([Math.sin(f) * 3.25, y, Math.cos(f) * 3.25], f, () => k.kutu(0.35, 1.3, 0.2, 'cam', 0, 0, 0, 0)); } });
    k.icinde([2.5, 0, -8], PI, () => { revak(k, 9, 4.2, { h: 6.4, ayak: 3.6, derin: 5, renk: T, sutR: 0.3 }); kirma(k, 0, 6.4, -1.5, 41, 10, 2.2, 'kursun', K); k.kutu(41, 0.2, 10, 'ahsap', 0, 6.25, -1.5, 0, AH); });
  });
}
function mutfaklar(k: Kurucu) { // on gözlü mutfak: önde kubbeler, arkada külahlı baca sıraları; +z avlu
  const L = k.lod; yonlu(k, 97.5, 120, -0.433, 0.9015, () => {
    govde(k, dikPlan(-84, -9.5, 84, 9.5), 9, { ara: 5.2, renk: '#d3c2a2', mal: 'tas', sacak: 0.5 });
    for (let i = 0; i < 10; i++) { const x = -75.6 + i * 16.8; kub(k, x, 9.3, 4.4, 4.4, { kh: 1.8, pen: true, alem: 1.2 }); kub(k, x + 8.4 > 84 ? x - 4 : x + 4.2 * 2, 9.3, 4.6, 2.5, { kh: 1 });
      for (const [q, z] of L === 2 ? (i % 2 ? [] : [[0, -4.4], [8.4, -4.4]].slice(0, 2)) : [[-4.1, -4.4], [4.1, -4.4]]) { donel(k, L === 2 ? [[3.2, 9], [1.4, 18]] : L ? [[3.6, 9.2], [1.25, 13], [1.05, 18], [0, 20.4]] : [[3.7, 9.3], [3.6, 10.4], [1.35, 13.2], [1.1, 17.6], [1.45, 18.1], [0.9, 19.3], [0, 21]], sec(k, 8, 5, 4), L === 2 ? 'tas' : 'kursun', { x: x + q, z, renk: L === 2 ? '#c2b8a6' : '#a7a9a4', koseli: true }); if (!L) for (let s = 0; s < 2; s++) k.icinde([x + q, 14.2, z], s * PI + PI / 8, () => k.kutu(0.28, 0.9, 0.14, 'cam', 0, 1.6, 1.1)); } }
    k.icinde([2, 0, 24], 0, () => { revak(k, L ? 14 : 27, L ? 11.76 : 6.1, { h: 6.2, ayak: 3.3, derin: 8, renk: T, sutR: 0.32 }); if (L < 2) { k.kutu(165, 6.4, 0.7, 'siva', 0, -0.2, -8, 0, T); kirma(k, 0, 6.2, -3.7, 167, 10.6, 2, 'kursun', K); k.kutu(166.5, 0.2, 10.2, 'ahsap', 0, 6.05, -3.7, 0, AH); } else k.kutu(165, 6.4, 8, 'kursun', 0, 0, -4, 0, K); });
  });
}
function adaletKulesi(k: Kurucu, x: number, z: number) {
  const L = k.lod; yonlu(k, x, z, 0.894, 0.447, () => { const T3 = '#ddd2ba';
    supur(k, dikPlan(-3.6, -3.6, 3.6, 3.6), L ? [[0.2, -3], [0, 24]] : [[0.3, -3], [0, 9], [0, 22.6], [0.5, 23.1], [0.5, 23.9]], 'tas', { renk: T2, kapak: true }); if (L === 2) { k.kutu(6, 8.6, 6, 'mermer', 0, 24, 0, 0, T3); donel(k, [[4.6, 32.6], [0, 46]], 4, 'kursun', { renk: K2, koseli: true }); return; }
    for (let i = 0; i < 4; i++) k.icinde([0, 0, 0], (i * PI) / 2, () => { k.icinde([0, 23.9, 3.15], 0, () => cephe(k, dik(6.3, 8.4), diz(L ? 1 : 3, 5.4, { y: 1.2, w: L ? 3.8 : 1.1, h: 4.6, bol: [2, 4], sove: 0.12 }), { mal: 'mermer', renk: T3, derin: 0.35 })); if (L) return; for (const q of [-3, -1, 1, 3]) donel(k, [[0.3, 0], [0.26, 0.4], [0.22, 6.3], [0.36, 6.9]], 7, 'mermer', { x: q * 0.97, y: 24, z: 3.35, renk: '#efe7d6' }); k.icinde([0, 10, 3.62], 0, () => k.kutu(0.5, 1.4, 0.12, 'cam', 0, 5, 0)); });
    supur(k, dikPlan(-3.15, -3.15, 3.15, 3.15), L ? [[0, 32], [1, 32.4]] : [[0.1, 31], [0.35, 31.3], [0.35, 31.8], [1, 32.2], [1, 32.6]], 'mermer', { renk: T3, kapak: true });
    donel(k, L ? [[4.7, 32.5], [0, 46.5]] : [[5.3, 32.55], [4.6, 33.1], [3.3, 36.4], [1.2, 43], [0.12, 46.6]], sec(k, 8, 8, 4), 'kursun', { renk: K2, koseli: true }); if (!L) donel(k, [[0.1, 46.4], [0.45, 47.2], [0.12, 47.8], [0.3, 48.4], [0.06, 49], [0, 50.4]], 6, 'altin');
  });
}
const HAREM: N2[] = [[5.7, -88.4], [28.7, -86.6], [42.9, -77.8], [53, -95.1], [42.6, -101.2], [48.8, -111.5], [60.4, -102.7], [66.8, -96.7], [40.3, -46], [27.1, -18.3], [20, -3.5], [7.3, -8.5], [-1.9, 8.1], [6.8, 12.8], [0.7, 24.8], [-10.6, 28.9], [-30.2, 17.5], [-34.7, 24.2], [-59.3, 9.2], [-89.5, -9.2], [-56.9, -52.9], [-32.3, -35.4], [-27.6, -42.7], [-23.9, -60.1], [-28, -73.2], [-38.6, -80.3], [-31.4, -100.1], [-21, -105.9]];
function harem(k: Kurucu) {
  const L = k.lod; govde(k, L === 2 ? HAREM.filter((_, i) => [0, 2, 5, 7, 10, 14, 15, 18, 19, 22, 25, 27].includes(i)) : HAREM, 9.4, { ara: 4.2, renk: T, sacak: 1 }); if (L === 2) { kubbe(k, 14, 9.4, -62, 8, 8.5, { renk: K }); kirma(k, -20, 9.4, -25, 40, 34, 3, 'kursun', K2, -0.488); return; }
  // yükselen bölümler: Hünkâr Sofası, Valide Sultan dairesi, Şehzadeler
  yonlu(k, 12, -66, 0.883, 0.469, () => { govde(k, dikPlan(-11, -9, 11, 9), 14.2, { ara: 3.6, renk: '#e2d5ba', sira: 3 }); kub(k, 0, 14.6, 0, 6.6, { kh: 2.4, pen: true, alem: 2 }); });
  yonlu(k, -6, -42, 0.883, 0.469, () => { govde(k, dikPlan(-8, -7, 8, 7), 13, { ara: 3.6, renk: '#dbcaa9', sira: 3 }); kub(k, 0, 13.4, 0, 4.8, { kh: 1.7, pen: true, alem: 1.6 }); });
  yonlu(k, 40, -88, 0.883, 0.469, () => { for (const s of [-1, 1]) { govde(k, dikPlan(s * 6 - 5.2, -5.2, s * 6 + 5.2, 5.2), 12.4, { ara: 3.4, renk: '#e4d8be', sira: 3 }); kub(k, s * 6, 12.8, 0, 4.2, { kh: 1.5, pen: true, alem: 1.5 }); } });
  const dolu: [number, number, number][] = [[12, -66, 15], [-6, -42, 12], [40, -88, 13], [13, 6, 7]]; let no = 0; // dam: kırma çatılı koğuşlar, küçük kubbeler, bacalar
  for (let i = -8; i <= 9; i++) for (let j = -9; j <= 5; j++) { const a = i * 9.4, b = j * 9.4, x = a * 0.883 - b * 0.469 - 6, z = a * 0.469 + b * 0.883 - 34; no++; if (![[-4, -4], [4, -4], [4, 4], [-4, 4]].every(([p, q]) => icinde(HAREM, x + p, z + q)) || dolu.some(([p, q, r]) => Math.hypot(p - x, q - z) < r)) continue; const t = sac(no);
    if (L && t < 0.55) continue; if (t < 0.12) continue; // avlu boşluğu
    if (t < 0.55) kub(k, x, 9.9, z, 2.5 + sac(no + 50) * 1.2, { kh: 0.9 }); else yonlu(k, x, z, 0.883, 0.469, () => { const w = 8.6, d = 6.4 + sac(no + 20) * 2, h = 0.8 + sac(no + 9) * 2; if (!L) k.kutu(w, h, d, 'siva', 0, 9.8, 0, 0, T); kirma(k, 0, 9.8 + h, 0, w + 0.8, d + 0.8, 1.6, 'kursun', t > 0.8 ? K2 : K); }); if (t > 0.3) baca(k, x + 3.4, 10, z + 2.4, 2.4 + sac(no + 3) * 1.6); }
}
/** Uzun koğuş: iki ucu verilen şerit; kırma kurşun çatı ya da kubbe dizisi, istenirse avlu tarafında revak */
function kogus(k: Kurucu, a: N2, b: N2, en: number, h: number, o: { kubbe?: number; r?: number; revak?: number; renk?: string } = {}) {
  const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), L = k.lod; if (L === 2 && en < 6.5) return; yonlu(k, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, dx / l, dz / l, () => {
    govde(k, dikPlan(-l / 2, -en / 2, l / 2, en / 2), h, { renk: o.renk, ara: 4.6 }); if (!o.kubbe) { if (L < 2 || en > 13.2) kirma(k, 0, h + (L === 2 ? 0 : 0.2), 0, l + 1.3, en + 1.3, en * 0.17, 'kursun', K); } else for (let i = 0; i < o.kubbe; i++) kub(k, ((i + 0.5) / o.kubbe - 0.5) * l, h + 0.45, 0, o.r ?? 3.4, { kh: 1.3, pen: (o.r ?? 3) > 4, alem: 1.2 });
    if (o.revak && L < 2) k.icinde([0, 0, en / 2 + 5], 0, () => { const n = Math.round(l / (L ? 9 : 4.6)); revak(k, n, l / n, { h: 5.8, ayak: 3.2, derin: 5, renk: T, sutR: 0.3 }); kirma(k, 0, 5.8, -2.2, l + 0.8, 7, 1.3, 'kursun', K); });
    if (!L && !o.kubbe) for (let i = 1; i < l / 14; i++) baca(k, i * 14 - l / 2, h + 1, en * 0.2, 2.6);
  });
}
function kur(k: Kurucu) {
  const L = k.lod; babusselam(k); mutfaklar(k); harem(k); adaletKulesi(k, 9.4, 7.6);
  // Divan-ı Hümâyûn: üç kubbe, geniş saçaklı revak; ardında sekiz kubbeli Dış Hazine
  yonlu(k, 4.5, 30, -0.447, 0.894, () => { govde(k, dikPlan(-15, -6, 15, 6), 8.4, { renk: '#e4d8bf', ara: 3.8 }); for (const x of [-10, 0, 10]) kub(k, x, 8.8, 0, 4.1, { kh: 1.8, pen: true, alem: 1.6 }); if (L < 2) k.icinde([0, 0, -11.4], PI, () => { revak(k, 7, 4.6, { h: 6.4, ayak: 3.9, derin: 5, renk: '#e6dbc4', sutR: 0.3 }); kirma(k, 0, 6.6, -1.6, 36, 11, 1.8, 'kursun', K); k.kutu(35.6, 0.2, 10.6, 'ahsap', 0, 6.42, -1.6, 0, '#9c7b4e'); }); });
  if (L < 2) yonlu(k, 24.5, -1, 0.447, -0.894, () => { govde(k, dikPlan(-12, -6.5, 12, 6.5), 8, { renk: T2, mal: 'tas' }); for (let i = 0; i < 4; i++) for (const z of [-3.1, 3.1]) kub(k, -8.8 + i * 5.9, 8.5, z, 2.7, { kh: 0.9 }); });
  // Has Ahırlar ve Baltacılar koğuşu, batı revakı, Bâbüsselâm yanı duvarları
  kogus(k, [-45, 24], [-112, 98], 12.8, 7); kogus(k, [-19, 36.5], [-57.5, 94], 6.4, 5.6); kogus(k, [-37, 140], [-75.5, 119], 6, 5); kogus(k, [0, 166], [40, 181], 13, 6);
  // Bâbüssaâde: revaklar, kubbeli geniş saçaklı kapı
  kogus(k, [38, -13], [126, 31], 10, 6.6, { revak: 1 }); yonlu(k, 80.5, 13.5, 0.894, 0.447, () => { const w = 15; if (L === 2) { k.kutu(w + 5, 8.6, 11, 'kursun', 0, 0, 9, 0, K); return; } k.icinde([0, 0, 13], 0, () => { revak(k, 3, w / 3, { h: 8, ayak: 4.6, derin: 10, renk: '#e9dfcb', sutR: 0.42, tip: 'kemer' }); k.kutu(w + 5, 0.35, 15, 'ahsap', 0, 8, -5.5, 0, '#a07d49'); kirma(k, 0, 8.35, -5.5, w + 5, 15, 1.6, 'kursun', K, 0, 3.4); kub(k, 0, 9.4, -5.5, 3.5, { kh: 1.2, pen: true, alem: 2 }); }); for (const s of [-1, 1]) for (const z of [3.5, 8]) sutun(k, s * (w / 2 - 0.4), 0, z + 0.5, 7.6, 0.36, 'mermer', { n: 5 }); });
  // Arz Odası: dört yanı sütunlu, çok geniş saçaklı köşk
  yonlu(k, 94, -8, 0.894, 0.447, () => { const a = 13, b = 9.4; govde(k, dikPlan(-a + 4, -b + 3.4, a - 4, b - 3.4), 6.4, { renk: '#e6dac0', ara: 3.4, sacak: 0.1 }); if (!L) for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { sutun(k, -a + (i * 2 * a) / 5, 0.3, s * b, 5.6, 0.3, 'mermer', { n: 5 }); if (i > 0 && i < 4) sutun(k, s * a, 0.3, -b + (i * 2 * b) / 4, 5.6, 0.3, 'mermer', { n: 5 }); } if (L < 2) { k.kutu(2 * a + 5, 0.3, 2 * b + 5, 'ahsap', 0, 6.3, 0, 0, AH); supur(k, dikPlan(-a - 0.6, -b - 0.6, a + 0.6, b + 0.6), [[0, -2], [0, 0.35]], 'mermer', { renk: '#d5ccba', kapak: true }); } kirma(k, 0, 6.6, 0, 2 * a + 5, 2 * b + 5, 4.4, 'kursun', K, 0, 1); });
  if (L < 2) yonlu(k, 101, -44, 0.894, 0.447, () => { govde(k, dikPlan(-8.5, -4.6, 8.5, 4.6), 6.6, { renk: '#e4dac6', ara: 3 }); kirma(k, 0, 6.8, 0, 19, 11, 2, 'kursun', K); if (L < 2) kub(k, 0, 8, 0, 2.4, { kh: 0.8 }); }); // III. Ahmed Kütüphanesi
  // Enderun avlusu çevresi
  kogus(k, [72, -88], [51, -44], 15, 8, { kubbe: 3, r: 3.3 }); yonlu(k, 86, -106, 0.883, 0.469, () => { govde(k, dikPlan(-16, -13, 16, 13), 9.6, { renk: '#e3d6ba', ara: 4 }); for (const x of [-7.4, 7.4]) for (const z of [-6.2, 6.2]) kub(k, x, 10, z, 5.2, { kh: 1.9, pen: true, alem: 1.7 }); }); // Kutsal Emanetler
  yonlu(k, 60, -43, 0.77, -0.64, () => { govde(k, dikPlan(-12, -6, 12, 6), 8.4, { mal: 'tugla', renk: '#b98f78', ara: 4 }); kirma(k, 0, 8.6, 0, 25.6, 13.6, 3, 'kursun', K); }); // Ağalar Camii
  kogus(k, [113, -91], [143, -77], 14, 7); kogus(k, [146, -75], [168, -65], 13, 7.4); kogus(k, [181, -60], [157, -13], 17, 9.4, { kubbe: 3, r: 5.6 }); kogus(k, [149, 2], [141, 17], 17, 8, { kubbe: 2, r: 3.6 }); kogus(k, [152, 22], [134, 36], 14, 7); kogus(k, [185, 96], [165, 131], 19, 7.6);
  // Bağdad Köşkü: mermer set, geniş saçaklı haçvari plan, tek kubbe; İftariye kameriyesi
  yonlu(k, 95.5, -161.5, 0.8, 0.6, () => { if (L < 2) supur(k, dikPlan(-22, -15, 20, 30), [[0, -6], [0, 0.6]], 'mermer', { renk: '#d2c9b8', kapak: true }); k.icinde([0, 0.5, 0], 0, () => { donel(k, [[7.4, 0], [7.4, 6.4]], sec(k, 8, 8, 4), 'mermer', { renk: L ? '#8fa6ad' : '#7f9fae', koseli: true }); if (!L) for (let i = 0; i < 8; i++) { const f = (i * PI) / 4; k.icinde([Math.sin(f) * 6.86, 0, Math.cos(f) * 6.86], f, () => { cephe(k, dik(5.5, 6.3), diz(2, 4.6, { y: 0.7, w: 1.3, h: 1.9, tip: 'duz', bol: [2, 3], sove: 0.16 }), { mal: 'mermer', renk: '#dfe3e0', derin: 0.25, soveRenk: '#efe9dc' }); k.kutu(5.4, 1.7, 0.1, 'boya', 0, 4, 0, 0, '#3f7f98'); }); sutun(k, Math.sin(f + PI / 8) * 10, 0, Math.cos(f + PI / 8) * 10, 5.6, 0.24, 'mermer', { n: 5 }); }
    donel(k, [[11.6, 6.2], [11.6, 6.45], [5, 8.8]], sec(k, 8, 8, 4), 'kursun', { renk: K, koseli: true }); if (L < 2) donel(k, [[5, 6.18], [11.5, 6.18]].reverse() as N2[], 8, 'ahsap', { renk: AH, koseli: true }); kub(k, 0, 8.6, 0, 4.9, { kh: 1.5, pen: true, alem: 2.4 }); }); if (!L) { for (const x of [-1.5, 1.5]) for (const z of [-1.2, 1.2]) sutun(k, -19 + x, 0.6, 6 + z, 3, 0.09, 'altin', { n: 5 }); kubbe(k, -19, 3.6, 6, 2.3, 1.7, { mal: 'altin', renk: '#c79a3c', n: 14, alem: 1.2 }); } });
  if (L < 2) yonlu(k, 126, -140, 0.86, 0.5, () => { govde(k, dikPlan(-8, -5, 8, 5), 5, { renk: '#e6dccb', ara: 2.2, sira: 1, sacak: 1 }); kirma(k, 0, 5.3, 0, 18.4, 12.4, 1.9, 'kursun', K); });
  // Arkeoloji Müzesi (yeni klasik) ve Çinili Köşk
  const muze: N2[] = [[-139.2, 110], [-118.8, 119.2], [-141.6, 152.6], [-176, 203.2], [-240.1, 175.4], [-226.3, 155.1], [-197.2, 174.8], [-148.4, 102.4], [-122.9, 64.6], [-162.7, 37.6], [-150.2, 19.1], [-100.4, 52.9]]; govde(k, L === 2 ? muze.filter((_, i) => i !== 1 && i !== 2) : muze, 13, { mal: 'tas', renk: '#d8cdb8', ara: 7, sacak: 0.8 });
  if (!L) yonlu(k, -138.5, 87, -0.55, 0.835, () => { for (let i = 0; i < 6; i++) sutun(k, -7 + i * 2.8, 0, 6.2, 10.4, 0.55, 'mermer', { n: 9 }); k.kutu(17, 1.4, 5, 'mermer', 0, 10.4, 4.6, 0, '#e2d8c5'); k.icinde([0, 11.8, 7], 0, () => cephe(k, [[-8.9, 0], [8.9, 0], [0, 2.8]], [], { mal: 'mermer', renk: '#e2d8c5', kalin: 4 })); });
  if (L < 2) yonlu(k, -180, 75, 0.86, 0.51, () => { govde(k, dikPlan(-14, -13, 14, 13), 9, { mal: 'tugla', renk: '#c2a086', ara: 4 }); kub(k, 0, 9.4, 0, 5.2, { kh: 1.8, pen: true, alem: 1.6 }); if (L < 2) k.icinde([0, 0, 17], 0, () => { revak(k, 9, 3.1, { h: 7.4, ayak: 4.6, derin: 4, renk: '#d9ccb4', sutR: 0.24 }); k.kutu(28.4, 0.4, 4.6, 'kursun', 0, 7.4, -2, 0, K); }); });
}
export const TOPKAPI: Simge = { id: 'topkapi', yaricap: 240, yukseklik: 50, duzluk: 190, kur };
