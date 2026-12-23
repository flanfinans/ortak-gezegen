/** Boğaz sarayları için cephe örgüsü: katlı söveli pencereler, plasterler, silmeler, korkuluk, sütunlu alınlık, rıhtım duvarı ve kapıları */
import type { Kurucu, Malzeme } from '../motor/kurucu';
import { Ag, cephe, dik, dikPlan, diz, donel, kemerKusak, kenarlar, kirma, sec, silme, supur, type Aciklik, type N2 } from './yardimci-tarihi';

export type Kat = { h: number; /** Pencere eni, boyu, tabandan yüksekliği */ w: number; ph: number; y: number; tip?: Aciklik['tip']; /** Bir aralıkta kaç pencere */ adet?: number; /** Üçlü düzende ortadaki pencerenin eni (yanlar düz lentolu kalır) */ orta?: number };
export type Kutle = { kat: Kat[]; ara: number; /** Süslü (denize bakan) kenarlar */ on?: (i: number) => boolean; renk: string; acik: string; cam?: string; /** Su basmanı */ taban?: number; sacak?: number; korkuluk?: boolean; dam?: string; uzak?: N2[]; mal?: Malzeme; arkaAra?: number; plaster?: 'cift' | 'tek'; /** Pencere taçları, denizlikler, kilit taşları ve daha yuvarlak kemerler */ zengin?: boolean };
/** İki rengin karışımı (uzak düzeyde pencere kuşağının ortalama tonu) */
const karis = (a: string, b: string, t: number) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
const cikinti = (g: Ag, x: number, w: number, a: number, b: number, d: number) => { const X = w / 2; g.dort([x - X, a, d], [x + X, a, d], [x + X, b, d], [x - X, b, d]).dort([x + X, a, d], [x + X, a, 0], [x + X, b, 0], [x + X, b, d]).dort([x - X, a, 0], [x - X, a, d], [x - X, b, d], [x - X, b, 0]).dort([x - X, b, d], [x + X, b, d], [x + X, b, 0], [x - X, b, 0]).dort([x - X, a, 0], [x + X, a, 0], [x + X, a, d], [x - X, a, d]); };
/** Duvara yapışık plaster ya da yarım sütun dizisi, tek ağda */
const plasterler = (g: Ag, x: number, y0: number, y1: number, w: number, d: number) => {
  const kut = (a: number, b: number, e: number, t: number) => { const X = w / 2 + e, D = d + e; g.dort([x - X, a, D], [x + X, a, D], [x + X, b, D], [x - X, b, D]).dort([x + X, a, D], [x + X, a, 0], [x + X, b, 0], [x + X, b, D]).dort([x - X, a, 0], [x - X, a, D], [x - X, b, D], [x - X, b, 0]); if (t) g.dort([x - X, b, D], [x + X, b, D], [x + X, b, 0], [x - X, b, 0]); };
  kut(y0, y0 + 0.7, 0.1, 1); kut(y0 + 0.7, y1 - 0.75, 0, 0); kut(y1 - 0.75, y1, 0.14, 0);
};
export function kutle(k: Kurucu, plan: N2[], o: Kutle) {
  const L = k.lod, mal = o.mal ?? 'mermer', tb = o.taban ?? 1.2, H = tb + o.kat.reduce((t, a) => t + a.h, 0), sc = o.sacak ?? 0.9;
  if (L === 2) { const p = o.uzak ?? plan; let y = tb, a = -3; // pencere kuşakları düz renkle: geçişte cephe tonu değişmesin
    for (const f of o.kat) { if (f.ph > 2) { supur(k, p, [[0, a], [0, y + f.y]], mal, { renk: o.renk }); a = y + f.y + f.ph; supur(k, p, [[0, y + f.y], [0, a]], mal, { renk: karis(o.renk, '#2a3138', Math.min(0.3, (f.w / o.ara) * (f.adet ?? 1) * 0.6)) }); } y += f.h; }
    supur(k, p, [[0, a], [0, H + 1]], mal, { renk: o.renk, kapak: true, kapakMal: 'kursun', kapakRenk: o.dam }); return H; }
  kenarlar(k, plan, 0, (w, i) => {
    const on = o.on?.(i) ?? false; if (L && (!on || w < 5) && w < 14) { cephe(k, dik(w, H + 3, -3), [], { mal, renk: o.renk }); return; }
    const ara = (on ? o.ara : o.arkaAra ?? o.ara * 1.4) * (L ? 1.7 : 1), n = w < 2.2 ? 0 : Math.max(1, Math.round((w - 0.6) / ara)), ac: Aciklik[] = [], g = new Ag(); let y = tb;
    for (const f of o.kat) {
      const m = n * (L ? 1 : f.adet ?? 1), gen = Math.min(f.w * (L ? 1.5 : 1), ((w - 0.8) / Math.max(1, m)) * 0.62);
      if (n) ac.push(...diz(m, w - 0.8, { y: y + f.y, w: gen, h: f.ph - (f.tip === 'kemer' ? gen / 2 : 0), tip: on ? f.tip ?? 'basik' : 'duz', bol: on ? [2, 3] : undefined, sove: on ? 0.2 : 0 }));
      if (on && f.orta && m === 3) ac.slice(-3).forEach((a, j) => { if (j === 1) { a.w = f.orta!; a.tip = 'kemer'; a.h = f.ph + 0.5 - f.orta! / 2; } else { a.tip = 'duz'; a.h = f.ph * 0.86; } });
      if (on && !L && n && o.zengin && f.ph > 2) ac.slice(-m).forEach((a) => { cikinti(g, a.x, a.w + 0.7, a.y - 0.42, a.y - 0.2, 0.36); if (a.tip === 'duz') { cikinti(g, a.x, a.w + 0.75, a.y + a.h + 0.35, a.y + a.h + 0.62, 0.4); cikinti(g, a.x, a.w * 0.6, a.y + a.h + 0.62, a.y + a.h + 0.95, 0.2); } else cikinti(g, a.x, 0.42, a.y + a.h + (a.tip === 'kemer' ? a.w / 2 : a.w * 0.18) - 0.05, a.y + a.h + (a.tip === 'kemer' ? a.w / 2 : a.w * 0.18) + 0.62, 0.32); });
      if (on && !L && n) for (let j = 0; j <= n; j++) { const x = Math.max(-w / 2 + 0.5, Math.min(w / 2 - 0.5, ((j / n) - 0.5) * (w - 0.8))); if (o.plaster === 'cift' && j && j < n) { plasterler(g, x - 0.42, y, y + f.h - 0.45, 0.5, 0.3); plasterler(g, x + 0.42, y, y + f.h - 0.45, 0.5, 0.3); } else plasterler(g, x, y, y + f.h - 0.45, 0.66, 0.26); }
      y += f.h;
    }
    cephe(k, dik(w, H + 3, -3), ac, { mal, renk: o.renk, derin: on ? 0.42 : 0.28, kemerN: o.zengin ? 10 : 4, cikma: 0.14, soveRenk: o.acik, cam: o.cam }); g.koy(k, mal, o.acik);
  });
  let y = tb; if (!L) supur(k, plan, [[0.35, -3], [0.35, tb - 0.25], [0, tb]], mal, { renk: o.renk });
  for (const f of o.kat.slice(0, -1)) { y += f.h; silme(k, plan, y - 0.45, 0.42, 0.55, mal, o.acik, 'kat'); }
  silme(k, plan, H - 0.6, sc, 1.1, mal, o.acik); supur(k, plan, L ? [[0.05, H + 0.45], [0.05, H + 1.5], [-0.4, H + 1.5], [-0.4, H + 0.6]] : [[0.12, H + 0.5], [0.12, H + 0.75], [0, H + 0.75], [0, H + 1.4], [0.12, H + 1.4], [0.12, H + 1.6], [-0.4, H + 1.6], [-0.4, H + 0.6]], mal, { renk: o.acik, kapak: true, kapakMal: 'kursun', kapakRenk: o.dam });
  if (!L) kenarlar(k, plan, H + 0.75, (w, i) => { if (!(o.on?.(i) ?? false) || w < 4) return; const n = Math.max(1, Math.round(w / (o.ara * 1.02))); for (let j = 0; j <= n; j++) k.kutu(0.7, 1.05, 0.5, mal, (j / n - 0.5) * (w - 0.7), 0, -0.1, 0, o.acik); }); // parapet babaları
  return H;
}
/** Sütunlu, üçgen alınlıklı çıkma; +z'ye bakar */
export function alinlik(k: Kurucu, w: number, y0: number, h: number, n: number, d: number, renk: string, kr: string, kat = 2) {
  const L = k.lod; if (L === 2) return; const r = Math.min(0.62, h * 0.045);
  for (let j = 0; j < kat; j++) { const y = y0 + (h * j) / kat, b = h / kat - 0.7; for (let i = 0; i < n; i++) { const x = (i / (n - 1) - 0.5) * (w - 1.4); donel(k, L ? [[r, 0], [r, b]] : [[r * 1.4, 0], [r * 1.35, r], [r, r * 1.3], [r * 0.86, b - r * 2], [r * 1.4, b]], sec(k, 8, 4, 4), 'mermer', { x, y, z: d - r * 1.5, renk }); } k.kutu(w, 0.7, d, 'mermer', 0, y + b, d / 2, 0, renk); if (!L && j < kat - 1) k.kutu(w - 1.4, 0.75, 0.14, 'mermer', 0, y + b + 0.7, d - r * 1.5, 0, renk); }
  k.kutu(w, 0.6, d, 'mermer', 0, y0 - 0.6, d / 2, 0, renk); const t = w * 0.13, y = y0 + h;
  k.icinde([0, y, d + 0.25], 0, () => { cephe(k, [[-w / 2 - 0.5, 0], [w / 2 + 0.5, 0], [w / 2 + 0.5, 0.5], [0, t + 0.5], [-w / 2 - 0.5, 0.5]], [], { mal: 'mermer', renk, kalin: 0.3 }); if (!L) k.icinde([0, 0, 0.02], 0, () => { const g = new Ag(), a = w / 2 - 0.9; g.dort([-a, 0.55, 0.01], [a, 0.55, 0.01], [0, t - 0.1, 0.01], [0, t - 0.1, 0.01]); g.koy(k, 'mermer', '#c9bea9'); donel(k, [[0.9, 0], [0.5, 0.25], [0, 0.32]], 10, 'mermer', { y: t * 0.42, z: 0.02, renk }); }); });
  const g = new Ag(); for (const s of [-1, 1]) { const A: [number, number, number] = [s * (w / 2 + 0.7), y + 0.45, d + 0.5], B: [number, number, number] = [0, y + t + 0.6, d + 0.5], C: [number, number, number] = [0, y + t + 0.6, -4], D: [number, number, number] = [s * (w / 2 + 0.7), y + 0.45, -4]; if (s > 0) g.dort(A, D, C, B); else g.dort(D, A, B, C); } g.koy(k, 'kursun', kr);
}
/** Deniz tarafı: rıhtım, taş babalı demir parmaklık, kemerli yalı kapıları */
export function rihtim(k: Kurucu, x0: number, x1: number, zk: number, zd: number, o: { renk: string; kapi: number[]; h?: number; dolu?: boolean; bosluk?: N2[] }) {
  const L = k.lod, h = o.h ?? 2.6, b = x1 - x0; supur(k, dikPlan(x0, zd - 2.5, x1, zk), L ? [[0, -3], [0, 0.25]] : [[0.15, -3], [0.15, 0.05], [0, 0.05], [0, 0.25]], 'tas', { renk: '#bdb4a4', kapak: true }); if (L === 2) return;
  const bos = (x: number) => o.kapi.some((q) => Math.abs(q - x) < 3.4) || o.bosluk?.some(([a, c]) => x > a && x < c), n = Math.round(b / 6.4);
  if (L) { const d = [x0, ...[...o.kapi.map((q) => [q - 3.5, q + 3.5]), ...(o.bosluk ?? [])].sort((a, c) => a[0] - c[0]).flat(), x1]; for (let i = 0; i < d.length; i += 2) k.kutu(d[i + 1] - d[i], h * 0.8, 0.4, 'mermer', (d[i] + d[i + 1]) / 2, 0.25, zd, 0, o.renk); }
  const g = new Ag(), cubuk = (a: number, c: number, y0: number, y1: number) => { g.dort([a, y0, zd + 0.04], [c, y0, zd + 0.04], [c, y1, zd + 0.04], [a, y1, zd + 0.04]).dort([c, y0, zd - 0.04], [a, y0, zd - 0.04], [a, y1, zd - 0.04], [c, y1, zd - 0.04]); };
  if (!L) for (let i = 0; i < n; i++) { const x = x0 + ((i + 0.5) * b) / n; if (bos(x)) continue; const w = b / n;
    if (o.dolu) { k.kutu(w, h * 0.72, 0.35, 'mermer', x, 0.25, zd, 0, o.renk); k.kutu(w, 0.25, 0.6, 'mermer', x, 0.25 + h * 0.72, zd, 0, o.renk); }
    else { k.kutu(w, 0.75, 0.5, 'mermer', x, 0.25, zd, 0, o.renk); cubuk(x - w / 2, x + w / 2, 1.2, 1.28); cubuk(x - w / 2, x + w / 2, h - 0.2, h - 0.12); for (let j = 1; j < 8; j++) { const X = x + (j / 8 - 0.5) * w; cubuk(X - 0.03, X + 0.03, 1, h + 0.1); } }
    k.kutu(0.75, h + 0.35, 0.75, 'mermer', x - w / 2, 0.25, zd, 0, o.renk); donel(k, [[0.62, 0], [0.2, 0.3], [0.38, 0.75], [0, 1.15]], 4, 'mermer', { x: x - w / 2, y: h + 0.6, z: zd, renk: o.renk, koseli: true }); }
  g.koy(k, 'metal', '#3a4043');
  for (const x of o.kapi) yaliKapisi(k, x, zd, 4.2, 7.4, o.renk);
}
/** Kemerli, çift sütunlu, taçlı tören kapısı */
export function yaliKapisi(k: Kurucu, x: number, z: number, w: number, h: number, renk: string, ry = 0) {
  k.icinde([x, 0.2, z], ry, () => {
    const L = k.lod, W = w * 1.75, kn: N2[] = [[-W / 2, 0], [W / 2, 0], [W / 2, h], [-W / 2, h]]; cephe(k, kn, [{ x: 0, y: 0.02, w: w * 0.62, h: h * 0.55, dolgu: 'yok', iri: true }], { mal: 'mermer', renk, kalin: 1.6 }); if (L) return;
    for (const f of [1, -1]) k.icinde([0, 0, f > 0 ? 0 : -1.6], f > 0 ? 0 : Math.PI, () => { for (const s of [-1, 1]) for (const q of [0.36, 0.47]) donel(k, [[0.36, 0], [0.36, 0.6], [0.24, 0.7], [0.2, h * 0.7], [0.36, h * 0.8]], 6, 'mermer', { x: s * W * q, z: 0.42, renk }); kemerKusak(k, 0, h * 0.55, 0, [w * 0.31, w * 0.31], [w * 0.4, w * 0.4], 0.2, 'mermer', { renk, n: 10 }); });
    silme(k, dikPlan(-W / 2, -1.6, W / 2, 0), h * 0.8, 0.85, 0.9, 'mermer', renk); supur(k, dikPlan(-W / 2, -1.6, W / 2, 0), [[0.1, h], [0.1, h + 0.5], [-0.3, h + 0.6]], 'mermer', { renk, kapak: true });
    k.icinde([0, h + 0.5, -0.4], 0, () => cephe(k, [[-w * 0.5, 0], [w * 0.5, 0], [w * 0.42, 0.7], [w * 0.2, 1], [w * 0.12, 1.8], [0, 2.2], [-w * 0.12, 1.8], [-w * 0.2, 1], [-w * 0.42, 0.7]], [], { mal: 'mermer', renk, kalin: 0.5 }));
    for (const s of [-1, 1]) donel(k, [[0.42, 0], [0.2, 0.45], [0.42, 1], [0, 1.7]], 6, 'mermer', { x: s * (W / 2 - 0.4), y: h + 0.5, z: -0.8, renk });
  });
}
/** Dört yana eğimli kurşun/bakır çatı */
export const cati = (k: Kurucu, x0: number, z0: number, x1: number, z1: number, y: number, h: number, renk: string, tepe = 0) => kirma(k, (x0 + x1) / 2, y, (z0 + z1) / 2, x1 - x0, z1 - z0, h, 'kursun', renk, 0, tepe);
