/** Şehirde binlerce kez kopyalanan üç mahalle camisi. Giriş −z, kıble +z; üçgen sayısı sıkı tutulur */
import type { Kurucu, Simge } from '../motor/kurucu';
import { alem, cephe, dik, dikPlan, diz, donel, kasnak, kenarlar, kirma, kubbe, PI, sec, supur, sutun, type N2 } from './yardimci-tarihi';

type Olcu = {
  /** Harim yarı eni, boyu [z0, z1], yüksekliği */ x: number; z0: number; z1: number; h: number;
  /** Üst küp yarı eni ve kotu */ kup: number; kupY: number; R: number; kh: number; kn: number; dh: number;
  /** Yarım kubbe yarıçapı, yönleri; köşe kubbesi yarıçapı */ yr: number; yon: number[]; kose: number;
  /** Son cemaat: göz sayısı, derinlik, yükseklik; kiremit çatılı mı */ goz: number; der: number; sh: number; cati?: boolean;
  minare: { x: number; z: number; h: number; r: number; serefe: number[] }[]; pen: number; renk: string; kursun: string;
};
function minareHafif(k: Kurucu, x: number, z: number, h: number, r: number, serefe: number[], renk: string) {
  const L = k.lod, n = sec(k, h > 35 ? 7 : 8, 5, 4), ku = h * 0.83, kh = h * 0.16;
  if (L === 2) { donel(k, [[r * 1.15, -1], [r * 0.8, ku]], 3, 'tas', { x, z, renk, koseli: true }); donel(k, [[r * 0.95, ku], [0, h]], 3, 'kursun', { x, z, renk: '#6f7a81', koseli: true }); return; }
  const p: N2[] = L ? [[r * 1.5, -2], [r * 1.5, kh], [r, kh + r * 2]] : [[r * 1.62, -3], [r * 1.62, kh], [r, kh + r * 2.2]]; let R = r;
  for (const s of L ? serefe.slice(-1) : serefe) { p.push([R, s - 1.5], ...(L ? [] : [[R + 0.5, s - 0.7]] as N2[]), [R + 0.85, s], [R + 0.85, s + 1], [R * 0.9, s + 1]); R *= 0.9; }
  p.push([R * 0.96, ku]); donel(k, p, n, 'tas', { x, z, renk, koseli: true }); donel(k, L ? [[R * 1.2, ku - 0.05], [0, h]] : [[R * 1.3, ku - 0.05], [R * 0.95, ku + (h - ku) * 0.16], [0.05, h]], n, 'kursun', { x, z, renk: '#6f7a81' }); if (!L) alem(k, x, h - 0.1, z, 1.6);
}
function cami(k: Kurucu, o: Olcu) {
  const L = k.lod, sv = { mal: 'tas' as const, renk: o.renk }, govde = dikPlan(-o.x, o.z0, o.x, o.z1), mz = (o.z0 + o.z1) / 2, ust = o.kupY + o.kh;
  for (const m of o.minare) minareHafif(k, m.x, m.z, m.h, m.r, m.serefe, o.renk);
  if (L === 2) {
    supur(k, govde, [[0, -1.5], [0, o.h]], 'tas', { renk: o.renk, kapak: true, kapakMal: 'kursun', kapakRenk: o.kursun }); donel(k, o.yr ? [[o.R + 4.2, o.h], [o.R + 0.4, o.kupY + 0.6], [o.R + 0.1, ust]] : [[o.R + 0.6, o.h], [o.R + 0.1, ust]], 6, 'tas', { z: mz, renk: o.renk, koseli: true });
    donel(k, [[o.R + 0.1, ust], [o.R * 0.68, ust + o.dh * 0.68], [0, ust + o.dh]], 6, 'kursun', { z: mz, renk: o.kursun }); supur(k, dikPlan(-o.x, o.z0 - o.der, o.x, o.z0), [[0, 0], [0, o.sh + 0.8]], 'tas', { renk: o.renk, kapak: true, kapakMal: o.cati ? 'kiremit' : 'kursun', kapakRenk: o.cati ? '#a8604a' : o.kursun }); return;
  }
  kenarlar(k, govde, 0, (w, i) => { // iki sıra pencere; girişte kapı
    const n = L ? Math.max(2, o.pen - 2) : o.pen, on = i === 0, ac = L ? diz(n, w - 1.5, { y: o.h * 0.2, w: 1.5, h: o.h * 0.5, tip: 'duz' }) : [...diz(o.goz === 5 ? n - 1 : n, w - 1.5, { y: 1.1, w: 1.25, h: 1.8, tip: 'duz' }), ...(on ? [] : diz(n, w - 1.5, { y: o.h * 0.55, w: 1.15, h: o.h * 0.2 }))];
    const kapi = on && !L ? [...ac.filter((a) => Math.abs(a.x) > 1.6), { x: 0, y: 0, w: 2, h: 2.4, dolgu: 'ahsap' as const, renk: '#6a4a34' }] : ac; cephe(k, dik(w, o.h + 2, -2), kapi, { ...sv, derin: 0.35, kemerN: 3 });
  });
  supur(k, govde, L ? [[0.1, o.h - 0.1], [0, o.h]] : [[0, o.h - 0.5], [0.4, o.h - 0.15], [0.4, o.h], [0, o.h + 0.12]], 'tas', { renk: o.renk, kapak: true, kapakMal: 'kursun', kapakRenk: o.kursun });
  k.icinde([0, 0, mz], 0, () => {
    supur(k, dikPlan(-o.kup, -o.kup, o.kup, o.kup), L ? [[0, o.h - 0.1], [0, o.kupY]] : [[0, o.h - 0.1], [0, o.kupY - 0.35], [0.25, o.kupY - 0.15], [0.25, o.kupY], [0, o.kupY + 0.1]], 'tas', { renk: o.renk, kapak: true, kapakMal: 'kursun', kapakRenk: o.kursun });
    for (const y of o.yon) k.icinde([0, 0, 0], y, () => { const q = { bas: -PI / 2, aci: PI }, z = o.kup - 0.2, y0 = o.h, h = (o.kupY - o.h) * 0.42; if (L) donel(k, [[o.yr, y0], [o.yr, y0 + h]], 4, 'tas', { z, renk: o.renk, ...q }); else kasnak(k, 0, y0, z, o.yr, h, 4, { y: 0.35, w: 0.95, h: h * 0.58, tip: 'duz' }, { ...sv, ...q, derin: 0.2 }); if (!L) donel(k, [[o.yr + 0.2, y0 + h - 0.05], [o.yr - 0.05, y0 + h + 0.15]], 9, 'kursun', { z, renk: o.kursun, ...q }); kubbe(k, 0, y0 + h, z, o.yr, o.yr * 0.62, { renk: o.kursun, n: 12, ...q }); });
    if (o.kose && L === 0) for (const x of [-1, 1]) for (const z of [-1, 1]) { const c = o.kup + (o.x - o.kup) * 0.42; donel(k, [[o.kose, o.h], [o.kose, o.h + 0.9]], 8, 'tas', { x: x * c, z: z * c, renk: o.renk, koseli: true }); kubbe(k, x * c, o.h + 0.9, z * c, o.kose + 0.05, o.kose * 0.62, { renk: o.kursun, n: 9 }); }
    if (!L) for (const x of [-1, 1]) for (const z of [-1, 1]) { const q = o.kup - 0.5; donel(k, [[0.85, o.kupY], [0.85, o.kupY + o.kh * 0.8]], 6, 'tas', { x: x * q, z: z * q, renk: o.renk, koseli: true }); donel(k, [[1.05, o.kupY + o.kh * 0.78], [0.62, o.kupY + o.kh * 1.15], [0, o.kupY + o.kh * 1.5]], 6, 'kursun', { x: x * q, z: z * q, renk: o.kursun }); }
    if (L) donel(k, [[o.R, o.kupY], [o.R, ust]], 10, 'tas', { renk: o.renk }); else { kasnak(k, 0, o.kupY, 0, o.R, o.kh, o.kn, { y: o.kh * 0.2, w: 0.95, h: o.kh * 0.32 }, { ...sv, derin: 0.25 }); donel(k, [[o.R, ust - 0.25], [o.R + 0.3, ust], [o.R - 0.1, ust + 0.25]], o.kn * 2, 'kursun', { renk: o.kursun }); }
    kubbe(k, 0, ust + (L ? 0 : 0.12), 0, o.R, o.dh, { renk: o.kursun, n: o.R > 5 ? 24 : 20, alem: L ? 0 : 2 });
  });
  // son cemaat yeri: sütunlar, kemerler, küçük kubbeler ya da kiremit sundurma
  const w = (2 * o.x) / o.goz, z = o.z0 - o.der; if (!L) supur(k, dikPlan(-o.x, z - 0.4, o.x, o.z0), [[0, -2], [0, 0.35]], 'mermer', { renk: '#cbc4b6', kapak: true });
  k.icinde([0, 0, z], PI, () => { const t = o.sh * 0.52, b = w - 0.9; if (L) { cephe(k, dik(2 * o.x, o.sh + 0.4), diz(o.goz, 2 * o.x, { y: 0, w: b, h: o.sh * 0.72, tip: 'duz', dolgu: 'tas', renk: '#8b8374' }), sv); return; }
    const kn: N2[] = [[-o.x, t]]; for (let i = 0; i < o.goz; i++) { const c = -o.x + (i + 0.5) * w; kn.push([c - b / 2, t], [c - b * 0.42, t + b * 0.32], [c - b * 0.22, t + b * 0.52], [c, t + b * 0.6], [c + b * 0.22, t + b * 0.52], [c + b * 0.42, t + b * 0.32], [c + b / 2, t]); } kn.push([o.x, t], [o.x, o.sh + 0.4], [-o.x, o.sh + 0.4]); cephe(k, kn, [], { ...sv, kalin: 0.55 }); for (let i = 0; i <= o.goz; i++) sutun(k, -o.x + i * w + (i === 0 ? 0.25 : i === o.goz ? -0.25 : 0), 0.3, -0.28, t - 0.3, 0.24, 'mermer', { n: 5 }); });
  for (const s of [-1, 1]) { const x = s * o.x; k.icinde([x - s * 0.01, 0, z + o.der / 2], (s * PI) / 2, () => cephe(k, [[-o.der / 2, o.sh * 0.52], [-o.der * 0.36, o.sh * 0.52], [-o.der * 0.25, o.sh * 0.78], [0, o.sh * 0.88], [o.der * 0.25, o.sh * 0.78], [o.der * 0.36, o.sh * 0.52], [o.der / 2, o.sh * 0.52], [o.der / 2, o.sh + 0.4], [-o.der / 2, o.sh + 0.4]], [], { ...sv, kalin: L ? 0 : 0.5 })); }
  if (o.cati) kirma(k, 0, o.sh + 0.35, z + o.der / 2, 2 * o.x + 1.2, o.der + 1.2, 1.3, 'kiremit', '#a8604a');
  else { supur(k, dikPlan(-o.x, z, o.x, o.z0), L ? [[0, o.sh + 0.2], [0, o.sh + 0.42]] : [[0, o.sh + 0.1], [0.25, o.sh + 0.3], [0.25, o.sh + 0.42], [0, o.sh + 0.5]], 'tas', { renk: o.renk, kapak: true, kapakMal: 'kursun', kapakRenk: o.kursun }); for (let i = 0; i < o.goz; i++) if (!L || i % 2 === 0) kubbe(k, -o.x + (i + 0.5) * w, o.sh + 0.45, z + o.der / 2, w * 0.42, w * 0.27, { renk: o.kursun, n: 8 }); }
}
export const MAHALLE: Simge[] = [
  { id: 'cami-buyuk', yaricap: 21, yukseklik: 40, duzluk: 18, kur: (k) => cami(k, { x: 12, z0: -9.5, z1: 14.5, h: 9.6, kup: 8, kupY: 14, R: 7.5, kh: 2.5, kn: 12, dh: 5, yr: 5.6, yon: [0, PI / 2, PI, -PI / 2], kose: 2, goz: 5, der: 5, sh: 5.8, minare: [-1, 1].map((s) => ({ x: s * 13.4, z: -8, h: 40, r: 1.15, serefe: [20, 28] })), pen: 5, renk: '#d6cebe', kursun: '#929ca2' }) },
  { id: 'cami-orta', yaricap: 15, yukseklik: 29, duzluk: 13, kur: (k) => cami(k, { x: 8, z0: -6, z1: 10, h: 7.6, kup: 6.5, kupY: 9.6, R: 6.1, kh: 2, kn: 12, dh: 4.1, yr: 0, yon: [], kose: 0, goz: 3, der: 4.2, sh: 4.8, minare: [{ x: 9.2, z: -5, h: 29, r: 0.98, serefe: [19] }], pen: 4, renk: '#dcd4c5', kursun: '#969fa5' }) },
  { id: 'cami-kucuk', yaricap: 11, yukseklik: 21, duzluk: 9, kur: (k) => cami(k, { x: 5.4, z0: -4, z1: 6.8, h: 5.8, kup: 4.5, kupY: 7, R: 4.1, kh: 1.5, kn: 7, dh: 2.8, yr: 0, yon: [], kose: 0, goz: 3, der: 3.2, sh: 3.7, cati: true, minare: [{ x: 6.4, z: -3.2, h: 21, r: 0.8, serefe: [13.6] }], pen: 2, renk: '#d9d0bf', kursun: '#929ca2' }) },
];
