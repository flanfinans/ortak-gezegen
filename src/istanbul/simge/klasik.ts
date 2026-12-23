/** Klasik Osmanlı cami örgüsü: merkezî kubbe, yarım kubbeler ya da pencereli alınlıklar, kademeli kemerler, ağırlık kuleleri, eksedralar, revaklı avlu. Yerel +z kıble, −z giriş. */
import type { Kurucu, Malzeme } from '../motor/kurucu';
import { agirlikKulesi, cephe, dik, dikPlan, diz, donel, kasnak, kemerKusak, kenarlar, kirma, kubbe, PI, revak, sec, silme, supur, sutun, yay, type Aciklik, type N2 } from './yardimci-tarihi';

export type Klasik = {
  /** Ana kubbe: yarıçap, yükseklik, kasnak tabanı/yüksekliği/pencere sayısı */ R: number; h: number; yk: number; kh: number; kn: number;
  /** Kemer hattı (merkezden) */ a: number; /** Duvar üstü (dam) kotu */ dam: number; /** +z, +x, −z, −x: yarım kubbe mi, alınlık mı */ yarim: [boolean, boolean, boolean, boolean];
  yr: number; yy: number; ykh: number; yh: number; yn: number; /** Yarım kubbe başına eksedra sayısı */ eks: [number, number, number, number]; er: number; ekh: number; eh: number;
  kr: number; ky: number; /** Kademeli kemer: tepe ve etek kotu */ tepe: number; dip: number; kose?: { x: number; z: number; r: number; kh: number; h: number };
  renk: string; kursun: string; /** Kademeli kemer ve kule külahlarının koyu kurşunu */ koyu: string; kasnak: string; kasnakMal: Malzeme; kafes: string; cam: string; alem: number; adim?: number; /** Yarım kubbe önündeki pencereli blok: [genişlik, öne taşma] */ on?: N2;
};
/** Basamaklı kemer sırtı konturu */
const basamak = (g: number, orta: number, tepe: number, dip: number, alt: number, n: number): N2[] => {
  const p: N2[] = [[-g, alt], [g, alt]], s: N2[] = [];
  for (let i = 0; i <= n; i++) { const x = orta + ((g - orta) * (n - i)) / n, y = dip + ((tepe - dip) * i) / n; if (i) s.push([x, dip + ((tepe - dip) * (i - 1)) / n]); s.push([i ? x : g, y]); }
  p.push(...s, ...s.map(([x, y]) => [-x, y] as N2).reverse()); return p;
};
export function klasikUst(k: Kurucu, o: Klasik) {
  const L = k.lod, sv = { mal: 'tas' as const, renk: o.renk, cam: o.cam }, yar = { bas: -PI / 2, aci: PI }, pay = L === 0 ? o.adim ?? 6 : 3;
  supur(k, dikPlan(-o.a, -o.a, o.a, o.a), [[0, o.dam - 1], [0, o.dip + 1.5]], 'tas', { renk: o.renk, kapak: true, kapakMal: 'kursun', kapakRenk: o.kursun });
  for (let i = 0; i < 4; i++) k.icinde([0, 0, 0], [0, PI / 2, PI, -PI / 2][i], () => {
    const g = o.a + 0.6;
    if (o.yarim[i]) {
      k.icinde([0, 0, o.a + 1], 0, () => cephe(k, L === 2 ? [[-g, o.dam], [g, o.dam], [g, o.dip], [o.a * 0.3, o.tepe], [-o.a * 0.3, o.tepe], [-g, o.dip]] : basamak(g, o.a * 0.3, o.tepe, o.dip, o.dam, pay), [], { mal: 'kursun', renk: o.koyu, kalin: 2.2 }));
      const z = o.a + 0.6;
      donel(k, L === 2 ? [[o.yr + 0.5, o.dam - 0.5], [o.yr, o.yy + o.ykh]] : L ? [[o.yr + 0.5, o.dam - 0.5], [o.yr + 0.4, o.yy]] : [[o.yr + 1.1, o.dam - 0.5], [o.yr + 1.1, o.yy - 1.1], [o.yr + 1.35, o.yy - 0.9], [o.yr + 1.35, o.yy - 0.6]], sec(k, 20, 10, 6), 'tas', { z, renk: o.renk, ...yar });
      if (!L) donel(k, [[o.yr + 1.45, o.yy - 0.62], [o.yr, o.yy + 0.05]], 20, 'kursun', { z, renk: o.kursun, ...yar });
      if (L < 2) kasnak(k, 0, o.yy, z, o.yr, o.ykh, sec(k, o.yn, 4, 4), { y: o.ykh * 0.2, w: Math.min(1.3, o.yr * 0.12), h: o.ykh * 0.4, bol: [2, 2], kafes: o.kafes }, { ...sv, ...yar, derin: 0.35 });
      if (!L) donel(k, [[o.yr, o.yy + o.ykh - 0.3], [o.yr + 0.4, o.yy + o.ykh], [o.yr + 0.4, o.yy + o.ykh + 0.3], [o.yr - 0.1, o.yy + o.ykh + 0.4]], 20, 'kursun', { z, renk: o.kursun, ...yar });
      kubbe(k, 0, o.yy + o.ykh + 0.2, z, o.yr + 0.05, o.yh, { renk: o.kursun, n: 44, dilim: 24, ...yar });
      if (o.on) { const [w, t] = o.on, q = dikPlan(-w / 2, o.a, w / 2, z + o.yr + t), h = o.yy - 0.35; // üç pencereli ön blok
        if (L === 2) supur(k, q, [[0, o.dam - 1], [0, h]], 'tas', { renk: o.renk, kapak: true, kapakMal: 'kursun', kapakRenk: o.kursun });
        else { k.icinde([0, 0, z + o.yr + t], 0, () => cephe(k, dik(w, h - o.dam + 1, o.dam - 1), diz(3, w - 2.2, { y: o.dam + 0.9, w: 1.35, h: h - o.dam - 2.9, bol: [2, 5], kafes: o.kafes, sove: 0.2 }), sv)); supur(k, [[-w / 2, z + o.yr + t], [-w / 2, o.a], [w / 2, o.a], [w / 2, z + o.yr + t]], [[0, o.dam - 1], [0, h]], 'tas', { renk: o.renk, acik: true }); silme(k, q, h - 0.45, 0.42, 0.55, 'tas', o.renk, 'kat', { kapak: true }); kirma(k, 0, h + 0.08, o.a + (z + o.yr + t - o.a) / 2, w + 0.5, z + o.yr + t - o.a + 0.5, 0.9, 'kursun', o.kursun); } }
      const n = o.eks[i], d = o.yr * 0.8;
      for (let j = 0; j < n; j++) { // eksedralar
        const f = n === 1 ? 0 : (j / (n - 1) - 0.5) * (n === 2 ? 1.75 : 2.2), x = Math.sin(f) * d, zz = z + Math.cos(f) * d, y = { bas: f - PI * 0.56, aci: PI * 1.12 }, ey = o.dam - 0.1;
        if (L < 2) kasnak(k, x, ey, zz, o.er, o.ekh, sec(k, 7, 3, 3), { y: o.ekh * 0.28, w: Math.min(1.15, o.er * 0.24), h: o.ekh * 0.34, bol: [2, 3], kafes: o.kafes }, { ...sv, ...y, derin: 0.3 });
        if (!L) donel(k, [[o.er, ey + o.ekh - 0.2], [o.er + 0.35, ey + o.ekh], [o.er + 0.35, ey + o.ekh + 0.25], [o.er - 0.1, ey + o.ekh + 0.35]], 11, 'kursun', { x, z: zz, renk: o.kursun, ...y });
        if (L < 2) kubbe(k, x, ey + o.ekh + 0.15, zz, o.er, o.eh, { renk: o.kursun, n: 20, ...y }); 
      }
    } else { // pencereli alınlık duvarı: basamaklı üst, içerlek kemer, üç sıra pencere
      const r = o.a - 1.6, yb = o.tepe - 2.6 - r, z = o.a + 1.4, y0 = o.dam - 0.5;
      k.icinde([0, 0, z], 0, () => { const u = basamak(g + 0.6, o.a * 0.34, o.tepe, o.dip, y0, pay); const v = L === 2 ? ([[-g, y0], [g, y0], [g, o.dip], [o.a * 0.34, o.tepe], [-o.a * 0.34, o.tepe], [-g, o.dip]] as N2[]) : ([u[0], [-r, y0], ...yay(0, yb, r, r, sec(k, 24, 10, 4)).reverse(), [r, y0], ...u.slice(1)] as N2[]);
        cephe(k, v, [], { ...sv, kalin: 2.4 }); if (L === 2) return; if (!L) kemerKusak(k, 0, yb, 0, [r, r], [r + 1, r + 1], 0.4, 'tas', { renk: o.renk, n: 24 });
        const p: Aciklik[] = [], bos = o.tepe - 3 - y0, kat = 3; for (let j = 0; j < kat; j++) { const y = y0 + 0.8 + (bos * j) / kat, yu = y + bos / kat - 1.1, w = yu > yb ? Math.sqrt(Math.max(1, r * r - (yu - yb) ** 2)) : r, m = [9, 7, 5][j]; p.push(...diz(Math.min(m, Math.max(1, Math.floor((2 * w) / 2.1))), 2 * w - 1, { y, w: j === 2 ? 1.5 : 1.3, h: bos / kat - 2.1, bol: [2, 3], kafes: o.kafes, sove: 0.16 })); }
        k.icinde([0, 0, -1], 0, () => cephe(k, [[-r - 0.3, y0], [r + 0.3, y0], ...yay(0, yb, r + 0.3, r + 0.3, 14)], p, { ...sv, derin: 0.35 })); });
      if (!L) for (let q = 0; q < 2; q++) for (const s of [-1, 1]) k.kutu(1.6, 0.18, 2.6, 'kursun', s * (o.a * (0.45 + q * 0.32)), o.dip + (o.tepe - o.dip) * (0.72 - q * 0.42), z - 1.2, 0, o.kursun);
    }
  });
  for (const x of [-1, 1]) for (const z of [-1, 1]) { // ağırlık kuleleri, uçan payandalar, köşe kubbeleri
    const q = o.a + 0.35; if (L < 2) { donel(k, L ? [[o.kr * 1.05, o.dam - 1], [o.kr, o.ky - 4]] : [[o.kr * 1.12, o.dam - 1], [o.kr * 1.12, o.dip - 1.2], [o.kr * 1.18, o.dip - 1], [o.kr, o.dip - 0.6]], sec(k, 8, 6, 4), 'tas', { x: x * q, z: z * q, renk: o.renk, koseli: true }); agirlikKulesi(k, x * q, o.dip - 0.7, z * q, o.kr, o.ky - o.dip + 0.7, 'tas', o.renk, o.koyu); }
    else { donel(k, [[o.kr, o.dam - 1], [o.kr, o.ky]], 4, 'tas', { x: x * q, z: z * q, renk: o.renk, koseli: true }); donel(k, [[o.kr, o.ky], [0, o.ky + o.kr]], 4, 'kursun', { x: x * q, z: z * q, renk: o.koyu, koseli: true }); }
    if (!L) k.icinde([x * q, 0, z * q], Math.atan2(-x, -z), () => { const u = q * 1.414 - o.kr * 0.8 - o.R + 0.6, y = o.ky; k.icinde([0.6, 0, o.kr * 0.8 + u], PI / 2, () => cephe(k, [[u, y - 5.2], [u, y - 3.4], ...yay(u * 0.45, y - 3.6, u * 0.42, 1.9, 8), [0, y - 3.4], [0, y - 5.2], [-0.4, y - 5.2], [-0.4, y - 0.7], [u, y - 1.2]].map(([a, b]) => [a, b] as N2), [], { mal: 'kursun', renk: o.koyu, kalin: 1.2 })); });
    if (o.kose) { const c = o.kose, X = x * c.x, Z = z * c.z; if (L < 2) { kasnak(k, X, o.dam - 0.1, Z, c.r, c.kh, sec(k, 9, 6, 6), { y: c.kh * 0.25, w: 0.95, h: c.kh * 0.36, bol: [2, 3], kafes: o.kafes }, { ...sv, derin: 0.3 }); if (!L) donel(k, [[c.r, o.dam + c.kh - 0.35], [c.r + 0.35, o.dam + c.kh - 0.1], [c.r + 0.35, o.dam + c.kh + 0.1], [c.r - 0.1, o.dam + c.kh + 0.2]], 24, 'kursun', { x: X, z: Z, renk: o.kursun }); }
      kubbe(k, X, L === 2 ? o.dam : o.dam + c.kh, Z, c.r, L === 2 ? c.h + c.kh * 0.7 : c.h, { renk: o.kursun, n: 22, dilim: 8, alem: L === 2 ? 0 : 2.2 }); }
  }
  // ana kasnak ve kubbe
  if (L < 2) { kasnak(k, 0, o.yk, 0, o.R - 0.1, o.kh, sec(k, o.kn, Math.round(o.kn / 2), 8), { y: o.kh * 0.2, w: Math.min(1.7, ((o.R * 2 * PI) / o.kn) * 0.46), h: o.kh * 0.42, bol: [2, 4], kafes: o.kafes }, { mal: o.kasnakMal, renk: o.kasnak, derin: 0.45, cam: o.cam, payanda: 0.55, payH: o.kh * 0.88 });
    donel(k, L ? [[o.R, o.yk + o.kh - 0.2], [o.R + 0.5, o.yk + o.kh + 0.4], [o.R - 0.3, o.yk + o.kh + 0.6]] : [[o.R - 0.05, o.yk + o.kh - 0.4], [o.R + 0.45, o.yk + o.kh], [o.R + 0.45, o.yk + o.kh + 0.3], [o.R - 0.25, o.yk + o.kh + 0.55]], sec(k, 56, 20, 8), o.kasnakMal, { renk: o.kasnak }); }
  else donel(k, [[o.R + 0.3, o.yk - 1], [o.R, o.yk + o.kh]], 9, o.kasnakMal, { renk: o.kasnak });
  kubbe(k, 0, o.yk + o.kh + 0.35, 0, o.R - 0.1, o.h, { renk: o.kursun, n: 52, dilim: 32 });
  const t = o.yk + o.kh + o.h + 0.2, e = o.alem; donel(k, L ? [[e * 0.2, 0], [e * 0.08, e * 0.35], [0, e]] : [[e * 0.27, -0.1 * e], [e * 0.24, 0], [e * 0.13, e * 0.1], [e * 0.06, e * 0.17], [e * 0.05, e * 0.24], [e * 0.11, e * 0.3], [e * 0.05, e * 0.37], [e * 0.09, e * 0.45], [e * 0.04, e * 0.52], [e * 0.07, e * 0.6], [e * 0.03, e * 0.68], [e * 0.02, e]], sec(k, 12, 5, 4), 'altin', { y: t });
}
/** Taç kapı: mukarnaslı derin niş, ahşap kapı, üstü taçlı. +z'ye bakar, z=0 duvar yüzü */
export function tacKapi(k: Kurucu, w: number, h: number, d: number, renk: string, kr?: string) {
  if (k.lod === 2) { k.kutu(w, h, d, 'tas', 0, 0, d / 2 - 0.2, 0, renk); return; }
  const nw = w * 0.5; k.icinde([0, 0, d], 0, () => cephe(k, dik(w, h + 3, -3), [{ x: 0, y: 0, w: nw, h: h * 0.52, tip: 'sivri', dolgu: 'tas', renk: '#8d8473' }], { mal: 'mermer', renk, derin: d * 0.8, sove: 0.3, cikma: 0.15 }));
  supur(k, [[-w / 2, d], [-w / 2, 0], [w / 2, 0], [w / 2, d]], [[0, -3], [0, h]], 'mermer', { renk, kapak: true, kapakMal: 'kursun', kapakRenk: kr }); if (k.lod) return;
  k.icinde([0, 0, d * 0.2 + 0.06], 0, () => cephe(k, dik(nw * 0.7, h * 0.4), [{ x: 0, y: 0, w: nw * 0.46, h: h * 0.24, tip: 'basik', dolgu: 'ahsap', renk: '#4d3726' }], { mal: 'mermer', renk, derin: 0.05 }));
  for (let i = 0; i < 4; i++) k.kutu(nw * (0.96 - i * 0.2), 0.45, d * 0.62, 'mermer', 0, h * (0.5 + i * 0.045), d * 0.42, 0, renk); // mukarnas kademeleri
  silme(k, dikPlan(-w / 2, -0.2, w / 2, d), h - 0.8, 0.4, 0.8, 'mermer', renk); for (let i = -2; i <= 2; i++) k.kutu(w / 5 - 0.35, 0.9 - Math.abs(i) * 0.1, 0.3, 'mermer', (i * w) / 5, h, d - 0.15, 0, renk);
}
export type Avlu = { x: number; z0: number; z1: number; der: number; h: number; nx: number; nz: number; r: number; renk: string; kursun: string; kafes: string; kapi?: number; sonH?: number };
/** Revaklı avlu: dış duvar pencereli, içte dört yanda kubbeli revak, ortada şadırvan */
export function avlu(k: Kurucu, o: Avlu) {
  const L = k.lod, D = o.der, ic = o.x - D, sv = { mal: 'tas' as const, renk: o.renk, derin: 0.4 }, W = 2 * ic, B = o.z1 - o.z0 - 2 * D;
  if (L === 2) { for (const [x0, z0, x1, z1] of [[-o.x, o.z0, o.x, o.z0 + D], [-o.x, o.z0 + D, -ic, o.z1], [ic, o.z0 + D, o.x, o.z1]]) supur(k, dikPlan(x0, z0, x1, z1), [[0, -3], [0, o.h + 0.6]], 'tas', { renk: o.renk, kapak: true, kapakMal: 'kursun', kapakRenk: o.kursun }); return; }
  const pen = (n: number, w: number): Aciklik[] => [...diz(n, w, { y: 1.6, w: 1.35, h: 2.1, tip: 'duz', kafes: '#8b8472', bol: [2, 2] }), ...(L ? [] : diz(n, w, { y: o.h - 3.9, w: 1.2, h: 1.3, bol: [2, 2], kafes: o.kafes }))];
  k.icinde([0, 0, o.z0], PI, () => cephe(k, dik(2 * o.x, o.h + 3, -3), pen(L ? o.nx : o.nx + 5, 2 * o.x - 3).filter((a) => Math.abs(a.x) > (o.kapi ?? 5)), sv));
  for (const s of [-1, 1]) k.icinde([s * o.x, 0, (o.z0 + o.z1) / 2], (s * PI) / 2, () => cephe(k, dik(o.z1 - o.z0, o.h + 3, -3), pen(L ? o.nz : o.nz + 4, o.z1 - o.z0 - 3).filter((a) => o.kapi === 0 || Math.abs(Math.abs(a.x) - (o.z1 - o.z0) * 0.0) > 4), sv));
  const U: N2[] = [[-o.x, o.z1], [-o.x, o.z0], [o.x, o.z0], [o.x, o.z1]]; supur(k, U, [[0, o.h - 0.2], [L ? 0.4 : 0.15, o.h], [0.4, o.h + 0.35], [0.4, o.h + 0.6], [0, o.h + 0.7]], 'tas', { renk: o.renk });
  for (const [x0, z0, x1, z1] of [[-o.x, o.z0, o.x, o.z0 + D], [-o.x, o.z0 + D, -ic, o.z1 - D], [ic, o.z0 + D, o.x, o.z1 - D], [-o.x, o.z1 - D, o.x, o.z1]]) supur(k, dikPlan(x0, z0, x1, z1), [[0, o.h + 0.55], [0, o.h + 0.66]], 'kursun', { renk: o.kursun, kapak: true });
  supur(k, dikPlan(-ic - 0.5, o.z0 + D - 0.5, ic + 0.5, o.z1 - D + 0.5), [[0, 0], [0, 0.35]], 'mermer', { renk: '#cfc7b7', kapak: true });
  const rv = { h: o.h + 0.65, ayak: o.h * 0.5, derin: D, kalin: 0.8, renk: o.renk, sutRenk: '#cbbfae', kubbe: o.r, kubbeH: o.r * 0.72, kubbeRenk: o.kursun, sutR: 0.36 };
  k.icinde([0, 0, o.z0 + D], 0, () => revak(k, o.nx, W / o.nx, rv)); k.icinde([0, 0, o.z1 - D], PI, () => revak(k, o.nx, W / o.nx, { ...rv, h: (o.sonH ?? o.h) + 0.65 }));
  for (const s of [-1, 1]) k.icinde([s * ic, 0, (o.z0 + o.z1) / 2], (-s * PI) / 2, () => revak(k, o.nz, B / o.nz, rv));
  for (const x of [-1, 1]) for (const z of [o.z0 + D / 2, o.z1 - D / 2]) kubbe(k, x * (o.x - D / 2), o.h + 0.6, z, o.r, o.r * 0.72, { n: 12, renk: o.kursun });
  if (o.kapi !== 0) { k.icinde([0, 0, o.z0 + 0.3], PI, () => tacKapi(k, 8.4, o.h + 4, 2.4, o.renk, o.kursun)); kubbe(k, 0, o.h + 1.6, o.z0 + D / 2, o.r * 1.12, o.r, { n: 20, renk: o.kursun, alem: L ? 0 : 1.6 }); for (const s of [-1, 1]) k.icinde([s * (o.x - 0.2), 0, (o.z0 + o.z1) / 2], (s * PI) / 2, () => tacKapi(k, 6.6, o.h + 1.4, 1.4, o.renk, o.kursun)); }
  if (!L) { const m = (o.z0 + o.z1) / 2; donel(k, [[3.4, 0.3], [3.4, 0.7], [2.3, 0.72], [2.3, 3.4]], 6, 'mermer', { z: m, renk: '#d8d0c0', koseli: true }); for (let i = 0; i < 6; i++) sutun(k, Math.sin((i * PI) / 3) * 3.2, 0.6, m + Math.cos((i * PI) / 3) * 3.2, 3.4, 0.17, 'mermer', { n: 6 }); donel(k, [[3.1, 4], [4, 4], [4, 4.35], [2.9, 4.9]], 6, 'tas', { z: m, renk: o.renk, koseli: true }); kubbe(k, 0, 4.8, m, 2.9, 1.9, { n: 18, renk: o.kursun, alem: 1.2 }); }
}
/** Harim duvarı: katlı pencereler, payandalar, saçak silmesi, kurşun dam */
export function harim(k: Kurucu, p: N2[], h: number, o: { renk: string; kursun: string; kafes: string; cam?: string; sira?: number; ara?: number; payanda?: number; atla?: number[]; /** Önünde revak olan yanlar: alt iki sıra sade */ sade?: number[] }) {
  const L = k.lod; if (L === 2) { supur(k, p, [[0, -3], [0, h]], 'tas', { renk: o.renk, kapak: true, kapakMal: 'kursun', kapakRenk: o.kursun }); return; }
  const n = o.sira ?? 3, kat = h / n; if (!L) supur(k, p, [[0.35, -3], [0.35, 0.7], [0, 1.05]], 'tas', { renk: o.renk });
  kenarlar(k, p, 0, (w, i) => {
    if (o.atla?.includes(i)) { cephe(k, dik(w, h + 3, -3), [], { renk: o.renk }); return; }
    const m = Math.max(1, Math.round(w / ((o.ara ?? 5.4) * (L ? 1.6 : 1)))), ac: Aciklik[] = []; for (let j = L; j < n; j++) ac.push(...diz(m, w - 1.5, j === 0 ? { y: kat * 0.28, w: 1.5, h: kat * 0.5, tip: 'duz', kafes: '#8b8472', bol: [2, 3], sove: 0.22 } : { y: kat * j + kat * 0.2, w: 1.35, h: kat * 0.42, bol: [2, 3], kafes: o.kafes, sove: 0.18 }));
    if (o.sade?.includes(i)) for (const a of ac) if (a.y < kat * 2) { delete a.kafes; delete a.bol; a.sove = 0; }
    cephe(k, dik(w, h + 3, -3), ac, { renk: o.renk, derin: 0.5, cam: o.cam, kemerN: 5 });
    if (o.payanda) for (let j = 1; j < m; j += 2) { const x = ((j / m) - 0.5) * (w - 1.5); k.icinde([x, 0, 0], 0, () => supur(k, dikPlan(-0.8, -0.2, 0.8, o.payanda!), L ? [[0, -3], [0, h * 0.9]] : [[0, -3], [0, h * 0.86], [0.12, h * 0.88], [0.12, h * 0.9], [-0.7, h * 0.97]], 'tas', { renk: o.renk, kapak: true })); }
  });
  silme(k, p, h - 0.6, 0.6, 0.95, 'tas', o.renk); supur(k, p, [[0.3, h + 0.3], [0, h + 0.42]], 'kursun', { renk: o.kursun, kapak: true });
}
/** Yan cephede iki katlı dış revak (+z'ye bakar) */
export function yanRevak(k: Kurucu, n: number, w: number, d: number, h1: number, h2: number, renk: string, kr: string) {
  const L = k.lod; if (L === 2) { k.kutu(n * w, h1 + h2, d, 'tas', 0, 0, -d / 2, 0, renk); return; }
  k.kutu(n * w, 3.6, d + 0.4, 'tas', 0, -3, -d / 2 + 0.2, 0, renk);
  k.icinde([0, 0.6, 0], 0, () => revak(k, n, w, { h: h1 - 0.6, ayak: (h1 - 0.6) * 0.55, derin: d, kalin: 0.6, renk, sutR: 0.28 })); k.icinde([0, h1 + 0.3, 0], 0, () => revak(k, L ? (n + 1) >> 1 : n * 2, L ? (n * w) / ((n + 1) >> 1) : w / 2, { h: h2 - 0.3, ayak: (h2 - 0.3) * 0.56, derin: d, kalin: 0.5, renk, sutR: 0.2 }));
  k.kutu(n * w + 0.3, 0.32, d + 0.25, 'tas', 0, h1, -d / 2 + 0.1, 0, renk); for (const s of [-1, 1]) k.kutu(0.6, h1 + h2 - 0.02, d - 0.7, 'tas', s * ((n * w) / 2 - 0.3), 0, -d / 2 - 0.3, 0, renk);
  k.icinde([0, 0, 0], 0, () => kirma(k, 0, h1 + h2, -d / 2 + 0.3, n * w + 1.2, d + 1.8, 1.1, 'kursun', kr)); if (!L) k.kutu(n * w + 1.2, 0.2, d + 1.8, 'ahsap', 0, h1 + h2 - 0.2, -d / 2 + 0.3, 0, '#8a7a66');
}
