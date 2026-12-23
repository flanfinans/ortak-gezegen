/**
 * Tarihi yapı yardımcıları: girintili pencereli cephe, silme süpürme, dönel yüzey, kubbe, minare, sütun, revak.
 * Hepsi Kurucu'nun o anki dönüşümü içinde çalışır; ayrıntı k.lod'a göre azalır. Cephe düzlemi xy, dışarı +z.
 */
import * as THREE from 'three';
import type { Kurucu, Malzeme } from '../motor/kurucu';

export type N2 = [number, number];
export type N3 = [number, number, number];
export const PI = Math.PI;

/** Düz yüzeyli üçgen ağı (her dörtgen kendi normaliyle) */
export class Ag {
  p: number[] = []; n: number[] = []; i: number[] = [];
  private nokta(a: N3, x: number, y: number, z: number) { this.p.push(a[0], a[1], a[2]); this.n.push(x, y, z); return this.p.length / 3 - 1; }
  dort(a: N3, b: N3, c: N3, d: N3) {
    const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2]; // köşegenlerin çarpımı: çarpık dörtgende de doğru
    let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z); if (l < 1e-9) return this; x /= l; y /= l; z /= l;
    const t = this.nokta(a, x, y, z); this.nokta(b, x, y, z); this.nokta(c, x, y, z); this.nokta(d, x, y, z);
    if (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) > 1e-6) this.i.push(t, t + 1, t + 2);
    if (Math.hypot(c[0] - d[0], c[1] - d[1], c[2] - d[2]) > 1e-6) this.i.push(t, t + 2, t + 3);
    return this;
  }
  /** Aynı düzlemdeki noktalar + üçgen listesi, tek normal */
  duz(nokta: N3[], uc: number[], n: N3) { const t = this.p.length / 3; for (const a of nokta) this.nokta(a, ...n); for (const j of uc) this.i.push(t + j); return this; }
  koy(k: Kurucu, mal: Malzeme, renk?: string, yer: N3 = [0, 0, 0]) {
    if (!this.i.length) return; const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setIndex(this.i); k.ekle(g, mal, yer, renk);
  }
}

/** Boyut düzeye göre seçilir: [yakın, orta, uzak] */
export const sec = <T,>(k: Kurucu, a: T, b: T, c: T) => (k.lod === 0 ? a : k.lod === 1 ? b : c);
/** Dört yana döndürerek uygular */
export const dortYan = (k: Kurucu, is: (i: number) => void, y = 0) => { for (let i = 0; i < 4; i++) k.icinde([0, y, 0], (i * PI) / 2, () => is(i)); };
export const dik = (w: number, h: number, y = 0): N2[] => [[-w / 2, y], [w / 2, y], [w / 2, y + h], [-w / 2, y + h]];
export const dikPlan = (x0: number, z0: number, x1: number, z1: number): N2[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
export const cokgenPlan = (r: number, n: number, bas = PI / n, x = 0, z = 0): N2[] => Array.from({ length: n }, (_, i) => { const a = bas + (i / n) * 2 * PI; return [x + Math.sin(a) * r, z + Math.cos(a) * r] as N2; });
/** Yarım daire/oval kemer eğrisi: sağdan sola */
export const yay = (x: number, y: number, rx: number, ry: number, n: number, a0 = 0, a1 = PI): N2[] => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [x + Math.cos(a) * rx, y + Math.sin(a) * ry] as N2; });

// ---------------------------------------------------------------- dönel yüzey
/** Profil [yarıçap, y] alttan üste; 28°'den keskin köşeler keskin kalır. koseli: çokgen gövde. bas/aci: dilim (0 = +z yönü) */
export function donel(k: Kurucu, profil: N2[], n: number, mal: Malzeme, o: { x?: number; y?: number; z?: number; renk?: string; koseli?: boolean; bas?: number; aci?: number; dilim?: number } = {}) {
  const P: number[] = [], N: number[] = [], I: number[] = [], bas = o.bas ?? (o.koseli ? PI / n : 0), aci = o.aci ?? 2 * PI, m = profil.length - 1;
  const sn = profil.slice(0, m).map((a, i) => { const b = profil[i + 1], dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1; return [dy / l, -dr / l] as N2; });
  const uc = (i: number, s: number): N2 => { const a = sn[s], b = sn[i === s ? s - 1 : s + 1]; if (!b || a[0] * b[0] + a[1] * b[1] < 0.88) return a; const x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y); return [x / l, y / l]; };
  const dl = (j: number, r: number) => (o.dilim && j % 2 ? r * (1 - o.dilim) : r);
  for (let s = 0; s < m; s++) {
    const [r0, y0] = profil[s], [r1, y1] = profil[s + 1]; if (Math.hypot(r1 - r0, y1 - y0) < 1e-6) continue; const n0 = uc(s, s), n1 = uc(s + 1, s);
    if (o.koseli) for (let j = 0; j < n; j++) {
      const a = bas + (aci * j) / n, b = bas + (aci * (j + 1)) / n, c = (a + b) / 2, t = P.length / 3;
      for (const [q, r, y] of [[a, r0, y0], [b, r0, y0], [b, r1, y1], [a, r1, y1]]) { P.push(Math.sin(q) * r, y, Math.cos(q) * r); const f = Math.cos((b - a) / 2), l = Math.hypot(sn[s][0], sn[s][1] * f) || 1; N.push((Math.sin(c) * sn[s][0]) / l, (sn[s][1] * f) / l, (Math.cos(c) * sn[s][0]) / l); }
      if (r0 > 1e-4) I.push(t, t + 1, t + 2); if (r1 > 1e-4) I.push(t, t + 2, t + 3);
    } else {
      const t = P.length / 3;
      for (let j = 0; j <= n; j++) { const a = bas + (aci * j) / n, S = Math.sin(a), C = Math.cos(a); P.push(S * dl(j, r0), y0, C * dl(j, r0), S * dl(j, r1), y1, C * dl(j, r1)); N.push(S * n0[0], n0[1], C * n0[0], S * n1[0], n1[1], C * n1[0]); }
      for (let j = 0; j < n; j++) { const a = t + j * 2; if (r0 > 1e-4) I.push(a, a + 2, a + 3); if (r1 > 1e-4) I.push(a, a + 3, a + 1); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I);
  k.ekle(g, mal, [o.x ?? 0, o.y ?? 0, o.z ?? 0], o.renk);
}
/** Kubbe profili: taban yarıçapı r, yükseklik h, m halka. h < r ise gerçek kubbeler gibi küre kapağı, değilse yarım oval */
export const kubbeProfil = (r: number, h: number, m: number): N2[] => {
  const R = (r * r + h * h) / (2 * h), a0 = h < r ? Math.asin(r / R) : PI / 2, bas = h < r ? R - h : 0, ry = h < r ? R : h, rx = h < r ? R : r;
  return Array.from({ length: m + 1 }, (_, i) => { const a = a0 * (1 - i / m); return [i === m ? 0 : Math.sin(a) * rx, i === 0 ? 0 : Math.cos(a) * ry - bas] as N2; });
};

export type KubbeSec = { renk?: string; mal?: Malzeme; n?: number; dilim?: number; alem?: number; bas?: number; aci?: number; oluk?: number };
/** Kurşun kubbe; dilim: kabarık dikiş sayısı, alem: alem boyu, bas/aci ile yarım kubbe */
export function kubbe(k: Kurucu, x: number, y: number, z: number, r: number, h: number, o: KubbeSec = {}) {
  const oran = (o.aci ?? 2 * PI) / (2 * PI), buyuk = r > 5, n0 = o.n ?? (r > 9 ? 64 : r > 5 ? 48 : r > 2.5 ? 24 : 14);
  const n = Math.max(3, Math.round(oran * sec(k, n0, r > 13 ? 20 : r > 9 ? 16 : r > 7 ? 10 : r > 3.9 ? 7 : 4, r > 9 ? 10 : r > 5 ? 7 : 5))), tam = oran > 0.9, m = sec(k, r > 13 && tam ? 10 : r > 9 ? 7 : r > 5 ? 6 : r > 3.9 ? 4 : 3, r > 13 && tam ? 5 : r > 9 ? 4 : r > 7 ? 3 : 2, r > 9 && tam ? 3 : 2);
  const p = kubbeProfil(r, h, m);
  donel(k, p, n, o.mal ?? 'kursun', { x, y, z, renk: o.renk, bas: o.bas, aci: o.aci, dilim: k.lod === 0 ? o.oluk : 0 });
  if (o.dilim && k.lod === 0) { // meridyen boyunca kabarık kurşun dikişleri
    const a = new Ag(), e = Math.min(0.09, r * 0.012), kal = Math.min(0.1, r * 0.014), adet = Math.round(o.dilim * oran), q = kubbeProfil(r, h, Math.max(4, m - 4)).slice(0, -1);
    q[q.length - 1] && q.push([r * 0.05, h * 0.999]);
    for (let j = 0; j < adet; j++) {
      const f = (o.bas ?? 0) + ((j + 0.5) / adet) * (o.aci ?? 2 * PI), S = Math.sin(f), C = Math.cos(f); const nok = (i: number, yan: number, dis: number): N3 => { const [R, Y] = q[i], a0 = q[Math.max(0, i - 1)], a1 = q[Math.min(q.length - 1, i + 1)], l = Math.hypot(a1[0] - a0[0], a1[1] - a0[1]) || 1, nr = (a1[1] - a0[1]) / l, nn = (a0[0] - a1[0]) / l; return [S * (R + nr * dis) + C * yan, Y + nn * dis, C * (R + nr * dis) - S * yan]; };
      for (let i = 0; i < q.length - 1; i++) { const w0 = e * Math.max(0.35, q[i][0] / r), w1 = e * Math.max(0.35, q[i + 1][0] / r); a.dort(nok(i, 0, kal), nok(i, w0, -0.02), nok(i + 1, w1, -0.02), nok(i + 1, 0, kal)); a.dort(nok(i, -w0, -0.02), nok(i, 0, kal), nok(i + 1, 0, kal), nok(i + 1, -w1, -0.02)); }
    }
    a.koy(k, o.mal ?? 'kursun', o.renk, [x, y, z]);
  }
  if (o.alem) alem(k, x, y + h - 0.05, z, o.alem);
}
/** Altın alem: küreler + hilal */
export function alem(k: Kurucu, x: number, y: number, z: number, h: number, mal: Malzeme = 'altin', renk?: string) {
  if (k.lod === 2 && h < 3) return;
  if (k.lod > 0) { if (h > 2.3) donel(k, [[h * 0.11, 0], [h * 0.09, h * 0.35], [0, h]], 4, mal, { x, y, z, renk }); return; }
  const a = h / 10;
  if (h < 2.05) { donel(k, [[a * 0.5, 0], [a * 1.4, a * 2.5], [a * 0.4, a * 4.2], [0, h]], 4, mal, { x, y, z, renk }); return; }
  donel(k, [[a * 1.1, 0], [a * 0.4, a * 0.9], [a * 1.3, a * 2.2], [a * 1.2, a * 2.8], [a * 0.33, a * 3.9], [a * 0.88, a * 4.8], [a * 0.25, a * 5.8], [a * 0.5, a * 6.3], [a * 0.14, a * 7], [a * 0.12, a * 7.6]], 6, mal, { x, y, z, renk });
  k.ekle(new THREE.TorusGeometry(a * 1.05, a * 0.2, 3, 9, PI * 1.62).rotateZ(PI * 0.69), mal, [x, y + a * 8.7, z], renk);
}

// ---------------------------------------------------------------- süpürme (duvar, silme, saçak)
/** Profili [dışa taşma, y] yatay çokgenin çevresinde süpürür. kapak: üstünü kapatır. acik: kapanmayan çizgi (sola doğru dış yüz) */
export function supur(k: Kurucu, plan: N2[], profil: N2[], mal: Malzeme, o: { y?: number; renk?: string; kapak?: boolean; acik?: boolean; kapakMal?: Malzeme; kapakRenk?: string } = {}) {
  let p = plan; const n = p.length; let A = 0; for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; A += a[0] * b[1] - b[0] * a[1]; }
  if (!o.acik && A < 0) p = [...p].reverse();
  const nor = p.map((a, i) => { const b = p[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [dz / l, -dx / l] as N2; });
  const mitre = p.map((_, i) => { let a = nor[(i + n - 1) % n], b = nor[i]; if (o.acik && i === 0) a = b; if (o.acik && i === n - 1) b = a; const s = Math.max(0.3, 1 + a[0] * b[0] + a[1] * b[1]); return [(a[0] + b[0]) / s, (a[1] + b[1]) / s] as N2; });
  const nk = (i: number, [d, y]: N2): N3 => [p[i % n][0] + mitre[i % n][0] * d, y, p[i % n][1] + mitre[i % n][1] * d], g = new Ag();
  for (let i = 0; i < (o.acik ? n - 1 : n); i++) for (let s = 0; s < profil.length - 1; s++) g.dort(nk(i + 1, profil[s]), nk(i, profil[s]), nk(i, profil[s + 1]), nk(i + 1, profil[s + 1]));
  g.koy(k, mal, o.renk, [0, o.y ?? 0, 0]);
  if (o.kapak) { const ust = p.map((_, i) => nk(i, profil[profil.length - 1])); const t = THREE.ShapeUtils.triangulateShape(ust.map((a) => new THREE.Vector2(a[0], a[2])), []); new Ag().duz(ust, t.flatMap(([a, b, c]) => [a, c, b]), [0, 1, 0]).koy(k, o.kapakMal ?? mal, o.kapakRenk ?? o.renk, [0, o.y ?? 0, 0]); }
}
/** Silme profilleri (dışa taşma d, boy h) */
export const SILME = {
  sacak: (d: number, h: number): N2[] => [[0, 0], [d * 0.18, h * 0.08], [d * 0.22, h * 0.3], [d * 0.55, h * 0.48], [d * 0.62, h * 0.62], [d, h * 0.7], [d, h * 0.92], [0, h]],
  kat: (d: number, h: number): N2[] => [[0, 0], [d * 0.5, h * 0.3], [d, h * 0.45], [d, h * 0.8], [0, h]],
  sade: (d: number, h: number): N2[] => [[0, 0], [d, h * 0.35], [d, h * 0.8], [0, h]],
};
export function silme(k: Kurucu, plan: N2[], y: number, d: number, h: number, mal: Malzeme, renk?: string, tur: keyof typeof SILME = 'sacak', o: { acik?: boolean; kapak?: boolean } = {}) {
  if (k.lod === 2 && d < 0.8) return; if (k.lod === 1 && d < 0.5) return;
  supur(k, plan, k.lod === 0 ? SILME[tur](d, h) : [[0, h * 0.1], [d, h * 0.6], [d, h * 0.95], [0, h]], mal, { y, renk, ...o });
}
/** Çokgenin her kenarında is(kenar boyu, sıra) çağırır; yerel x kenar boyunca, +z dışarı */
export function kenarlar(k: Kurucu, plan: N2[], y: number, is: (w: number, i: number) => void) {
  let A = 0; const n = plan.length; for (let i = 0; i < n; i++) { const a = plan[i], b = plan[(i + 1) % n]; A += a[0] * b[1] - b[0] * a[1]; } const s = A > 0 ? 1 : -1;
  for (let i = 0; i < n; i++) { const a = plan[i], b = plan[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1]; k.icinde([(a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2], Math.atan2(dz * s, -dx * s), () => is(Math.hypot(dx, dz), i)); }
}

// ---------------------------------------------------------------- pencereli cephe
export type Aciklik = { x: number; y: number; w: number; /** Kemer başlangıcına kadar yükseklik */ h: number; tip?: 'kemer' | 'duz' | 'sivri' | 'basik' | 'yuvarlak'; /** cam bölmesi: [dikey, yatay] */ bol?: N2; kafes?: string; sove?: number; dolgu?: Malzeme | 'yok'; renk?: string; /** Uzak düzeyde de kalsın */ iri?: boolean };
export function aciklikKenar(d: Aciklik, m: number, s = 0, alt = s): N2[] {
  const a = d.w / 2 + s, ust = d.y + d.h;
  if (d.tip === 'yuvarlak') return yay(d.x, d.y, a, a, m * 2 - 1, -PI / 2, -PI / 2 + 2 * PI * (1 - 1 / (2 * m)));
  const p: N2[] = [[d.x - a, d.y - alt], [d.x + a, d.y - alt]];
  if (d.tip === 'duz') return [...p, [d.x + a, ust + s], [d.x - a, ust + s]];
  if (d.tip === 'sivri') { const R = a * 1.28, c = R - a, t = Math.acos(c / R), q = Math.max(1, m >> 1); return [...p, ...yay(d.x - c, ust, R, R, q, 0, t), ...yay(d.x + c, ust, R, R, q, PI - t, PI).slice(1)]; }
  return [...p, ...yay(d.x, ust, a, d.tip === 'basik' ? a * 0.36 + s * 0.6 : a, m)];
}
export type CepheSec = { mal?: Malzeme; renk?: string; derin?: number; sove?: number; cikma?: number; soveRenk?: string; soveMal?: Malzeme; cam?: string; /** Levha kalınlığı: verilirse arka yüz ve kenarlar da örülür */ kalin?: number; kemerN?: number };
/** Düzlem cephe: kontur [x, y] içinde girintili açıklıklar. Yakında gerçek girinti + söve + bölme; ortada aynı düzlemde koyu yüzey; uzakta düz duvar */
export function cephe(k: Kurucu, kontur: N2[], ac: Aciklik[], o: CepheSec = {}) {
  const mal = o.mal ?? 'tas', L = k.lod, m = L === 0 ? o.kemerN ?? 6 : 2, ds = L === 2 ? ac.filter((a) => a.iri) : ac, der = o.derin ?? 0.45;
  const ks = ds.map((d) => (L && d.w < 1.75 && d.tip !== 'yuvarlak' ? aciklikKenar({ ...d, tip: 'duz', h: d.h + (d.tip === 'duz' ? 0 : d.w * 0.3) }, 1) : aciklikKenar(d, L && d.tip !== 'sivri' ? 3 : m))); const v = (a: N2) => new THREE.Vector2(a[0], a[1]);
  let A = 0; kontur.forEach((a, i) => { const b = kontur[(i + 1) % kontur.length]; A += a[0] * b[1] - b[0] * a[1]; }); const kn = A < 0 ? [...kontur].reverse() : kontur;
  const uc = THREE.ShapeUtils.triangulateShape(kn.map(v), ks.map((a) => [...a].reverse().map(v))).flat(), hepsi = [...kn, ...ks.flatMap((a) => [...a].reverse())], duvar = new Ag();
  duvar.duz(hepsi.map(([x, y]) => [x, y, 0]), uc, [0, 0, 1]);
  if (o.kalin) {
    const z = -o.kalin; kn.forEach((a, i) => { const b = kn[(i + 1) % kn.length]; duvar.dort([a[0], a[1], z], [b[0], b[1], z], [b[0], b[1], 0], [a[0], a[1], 0]); });
    if (L < 2) duvar.duz(hepsi.map(([x, y]) => [x, y, z]), uc.map((_, i) => uc[i - (i % 3) + (2 - (i % 3))]), [0, 0, -1]);
  }
  const yan = duvar, sove = new Ag(), dolgular = new Map<string, Ag>();
  const dolgu = (md: Malzeme, r?: string) => { const a = `${md}|${r ?? ''}`; let g = dolgular.get(a); if (!g) dolgular.set(a, (g = new Ag())); return g; };
  ds.forEach((d, j) => {
    const p = ks[j], n = p.length, gec = d.dolgu === 'yok', z = L ? 0 : gec ? -(o.kalin ?? der) : -der, s = L ? 0 : d.sove ?? o.sove ?? 0, c = s ? o.cikma ?? 0.12 : 0;
    if (!L) for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; (s ? sove : yan).dort([a[0], a[1], c], [b[0], b[1], c], [b[0], b[1], z], [a[0], a[1], z]); }
    if (s) { const q = aciklikKenar(d, m, s); for (let i = 0; i < n; i++) { const e = (i + 1) % n; sove.dort([q[i][0], q[i][1], c], [q[e][0], q[e][1], c], [p[e][0], p[e][1], c], [p[i][0], p[i][1], c]); sove.dort([q[i][0], q[i][1], 0], [q[e][0], q[e][1], 0], [q[e][0], q[e][1], c], [q[i][0], q[i][1], c]); } }
    if (gec) { if (L && !o.kalin) dolgu('tas', '#5d574c').duz(p.map(([x, y]) => [x, y, 0]), p.slice(2).flatMap((_, i) => [0, i + 1, i + 2]), [0, 0, 1]); return; }
    dolgu((d.dolgu as Malzeme | undefined) ?? 'cam', d.renk ?? (L && d.kafes ? '#5c5e5b' : o.cam)).duz(p.map(([x, y]) => [x, y, z]), p.slice(2).flatMap((_, i) => [0, i + 1, i + 2]), [0, 0, 1]);
    if (L || !(d.bol || d.kafes)) return;
    const [bx, by] = d.bol ?? [3, 6], zz = z + 0.07, e = d.kafes ? 0.075 : 0.045, g = dolgu(d.kafes ? mal : 'metal', d.kafes ?? '#4a4a44'), a = d.w / 2, ust = d.y + d.h, r = d.tip === 'duz' ? 0 : d.tip === 'basik' ? a * 0.36 : d.tip === 'sivri' ? a * 1.2 : a;
    const dort = (x0: number, y0: number, x1: number, y1: number) => g.dort([x0, y0, zz], [x1, y0, zz], [x1, y1, zz], [x0, y1, zz]);
    for (let i = 1; i < bx; i++) { const x = -a + (d.w * i) / bx, t = r * Math.sqrt(Math.max(0, 1 - (x / a) ** 2)); dort(d.x + x - e, d.y, d.x + x + e, ust + t * 0.98); }
    for (let i = 1; i <= by; i++) { const y = ((d.h + (r > a * 0.5 ? r * 0.5 : 0)) * i) / by, t = y > d.h && r ? a * Math.sqrt(Math.max(0, 1 - ((y - d.h) / r) ** 2)) : a; if (y > d.h - 0.02 && !r) break; dort(d.x - t, d.y + y - e, d.x + t, d.y + y + e); }
  });
  duvar.koy(k, mal, o.renk); sove.koy(k, o.soveMal ?? mal, o.soveRenk ?? o.renk); for (const [a, g] of dolgular) { const [md, r] = a.split('|'); g.koy(k, md as Malzeme, r || undefined); }
}
/** Eşit aralıklı açıklık dizisi */
export const diz = (adet: number, w: number, d: Omit<Aciklik, 'x'>, x0 = 0): Aciklik[] => Array.from({ length: adet }, (_, i) => ({ ...d, x: x0 + ((i + 0.5) / adet - 0.5) * w }));
/** Pencereli yuvarlak kasnak: n yüzlü, her yüzde bir pencere, aralarda payanda */
export function kasnak(k: Kurucu, x: number, y: number, z: number, r: number, h: number, n: number, p: Omit<Aciklik, 'x'>, o: CepheSec & { payanda?: number; payH?: number; bas?: number; aci?: number; payMal?: Malzeme; payRenk?: string } = {}) {
  const aci = o.aci ?? 2 * PI, bas = o.bas ?? 0, mal = o.mal ?? 'tas';
  if (k.lod === 2 || (k.lod === 1 && r < 6)) { donel(k, [[r, 0], [r, h]], Math.max(3, Math.round((10 * aci) / (2 * PI))), mal, { x, y, z, renk: o.renk, bas, aci }); return; }
  const w = 2 * r * Math.tan(aci / n / 2);
  for (let i = 0; i < n; i++) {
    const f = bas + ((i + 0.5) / n) * aci;
    k.icinde([x + Math.sin(f) * r, y, z + Math.cos(f) * r], f, () => cephe(k, dik(w, h), [{ ...p, x: 0 }], { derin: Math.min(0.35, r * 0.05), kemerN: 3, ...o }));
    if (o.payanda && k.lod === 0) { const q = bas + (i / n) * aci; k.icinde([x + Math.sin(q) * (r / Math.cos(aci / n / 2)), y, z + Math.cos(q) * (r / Math.cos(aci / n / 2))], q, () => payanda(k, 0, 0, 0, Math.min(w * 0.3, o.payanda! * 1.2), o.payanda!, o.payH ?? h * 0.82, o.payMal ?? mal, o.payRenk ?? o.renk)); }
  }
}
/** Üstü eğimli küçük payanda; +z'ye taşar */
export function payanda(k: Kurucu, x: number, y: number, z: number, w: number, d: number, h: number, mal: Malzeme, renk?: string, egim = 0.7) {
  const a = new Ag(), b = w / 2, u = h - d * egim, z0 = -0.15; const q = (X: number, Y: number, Z: number): N3 => [x + X, y + Y, z + Z];
  a.dort(q(-b, 0, d), q(b, 0, d), q(b, u, d), q(-b, u, d)).dort(q(-b, u, d), q(b, u, d), q(b, h, z0), q(-b, h, z0)).dort(q(b, 0, d), q(b, 0, z0), q(b, h, z0), q(b, u, d)).dort(q(-b, 0, z0), q(-b, 0, d), q(-b, u, d), q(-b, h, z0)); a.koy(k, mal, renk);
}
/** Kemer kuşağı (arşivolt): iç/dış oval yarıçap, +z yönünde derinlik; basamak: dışa kademeli profil */
export function kemerKusak(k: Kurucu, x: number, y: number, z: number, ic: N2, dis: N2, derin: number, mal: Malzeme, o: { renk?: string; n?: number; a0?: number; a1?: number; ustMal?: Malzeme; ustRenk?: string; arka?: number } = {}) {
  const n = sec(k, o.n ?? 24, 8, 4), a = yay(x, y, ic[0], ic[1], n, o.a0, o.a1), b = yay(x, y, dis[0], dis[1], n, o.a0, o.a1), g = new Ag(), u = new Ag(), z1 = z + derin, z0 = z - (o.arka ?? 0);
  for (let i = 0; i < n; i++) { const [p, q, r, s] = [a[i], a[i + 1], b[i + 1], b[i]]; g.dort([s[0], s[1], z1], [r[0], r[1], z1], [q[0], q[1], z1], [p[0], p[1], z1]); g.dort([p[0], p[1], z1], [q[0], q[1], z1], [q[0], q[1], z0], [p[0], p[1], z0]); (o.ustMal ? u : g).dort([s[0], s[1], z0], [r[0], r[1], z0], [r[0], r[1], z1], [s[0], s[1], z1]); }
  g.koy(k, mal, o.renk); if (o.ustMal) u.koy(k, o.ustMal, o.ustRenk);
}

// ---------------------------------------------------------------- sütun, minare, revak
/** Kaideli, başlıklı sütun */
export function sutun(k: Kurucu, x: number, y: number, z: number, h: number, r: number, mal: Malzeme, o: { renk?: string; n?: number; bas?: number; aci?: number } = {}) {
  if (k.lod === 2) return; if (k.lod === 1) { if (r > 0.22) donel(k, [[r, 0], [r * 0.95, h]], 4, mal, { x, y, z, renk: o.renk, koseli: true }); return; }
  if ((o.n ?? 10) <= 6 && r < 0.5) { donel(k, [[r * 1.4, 0], [r * 1.05, r * 1.1], [r * 0.9, h - r * 2.4], [r * 1.5, h - r * 0.7], [r * 1.5, h]], o.n!, mal, { x, y, z, renk: o.renk, bas: o.bas, aci: o.aci }); return; }
  donel(k, [[r * 1.45, 0], [r * 1.45, r * 0.7], [r * 1.05, r * 1.1], [r, r * 1.3], [r * 0.88, h - r * 2.6], [r * 1.02, h - r * 2.4], [r * 0.95, h - r * 2.1], [r * 1.5, h - r * 0.7], [r * 1.5, h]], o.n ?? 10, mal, { x, y, z, renk: o.renk, bas: o.bas, aci: o.aci });
}
export type MinareSec = {
  /** Külah ucuna kadar yükseklik */ h: number; r: number; serefe: number[]; kulah: number; kursu?: N2; pabuc?: number; mal?: Malzeme; renk?: string; kulahRenk?: string; n?: number; kopru?: number; alem?: number; cik?: number; petek?: number;
};
/** Osmanlı minaresi: kürsü, pabuç, çokgen gövde, mukarnaslı şerefeler, petek, kurşun külah, alem. h: külah ucu (alem hariç) */
export function minare(k: Kurucu, x: number, z: number, o: MinareSec) {
  const mal = o.mal ?? 'tas', r = o.r, [kr, kh] = o.kursu ?? [r * 1.55, o.h * 0.14], pb = o.pabuc ?? kh * 0.55, n = sec(k, o.n ?? 16, 6, 4), ku = o.h - o.kulah, cik = o.cik ?? 0.95, ren = o.renk; const L = k.lod;
  k.icinde([x, 0, z], 0, () => {
    // kürsü: kare taban, köşeleri pabuçla gövdeye döner
    if (L < 2) { const q = dikPlan(-kr, -kr, kr, kr); supur(k, q, L ? [[0, -3], [0, kh]] : [[0.18, -3], [0.18, 0.5], [0, 0.7], [0, kh - 0.4], [0.16, kh - 0.2], [0.16, kh]], mal, { renk: ren });
      const g = new Ag(), m = 8, y1 = kh + pb, r1 = r * 1.03, d = kr + (L ? 0 : 0.16); // kareden sekizgene üçgen pahlar
      for (let i = 0; i < m; i++) { const f = (i / m) * 2 * PI, u = f + PI / 4, S = (a: number): N3 => { const b = Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a))); return [(Math.sin(a) / b) * d, kh, (Math.cos(a) / b) * d]; }; g.dort(S(f), S(u), [Math.sin(u) * r1, y1, Math.cos(u) * r1], [Math.sin(f) * r1, y1, Math.cos(f) * r1]); } g.koy(k, mal, ren); }
    const y0 = L < 2 ? kh + pb : 0, bil = 0.14; let p: N2[] = L < 2 ? [[r * 1.03, y0 - 0.02]] : [[kr, -1], [kr, kh], [r, kh + pb]], R = r;
    if (L === 0) p.push([r * 1.12, y0 + 0.12], [r * 1.12, y0 + 0.4], [r, y0 + 0.55]);
    if (L === 2) { donel(k, [[kr, -1], [r * 1.05, kh + pb], [r * 0.8, ku], [0, o.h]].slice(0, 3) as N2[], 4, mal, { renk: ren, koseli: true }); donel(k, [[r * 0.95, ku], [0, o.h]], 4, 'kursun', { renk: o.kulahRenk, koseli: true }); return; }
    for (const s of o.serefe) {
      const c = R + cik, a = s - cik * 1.55; p.push([R, L ? a : a - 0.6]);
      if (L === 0) { p.push([R + bil, a - 0.45], [R + bil, a - 0.2], [R, a - 0.1]); const ad = o.serefe.length > 1 ? 2 : 3; for (let j = 1; j <= ad; j++) { const t = R + cik * 0.96 * (j / ad) ** 1.15, yy = a + (s - 0.25 - a) * (j / ad); p.push([t, yy - 0.25], [t, yy]); } p.push([c + 0.08, s - 0.2], [c + 0.08, s]); }
      else p.push([c, s - 0.2]);
      donel(k, L === 0 ? p : L === 1 ? [...p, [c, s + 1], [R * 0.9, s + 1]] : [...p, [R * 0.9, s + 1]], n, mal, { renk: ren, koseli: true });
      if (L === 0) { donel(k, [[c + 0.08, s], [c, s + 0.04], [c, s + 1.12], [c - 0.18, s + 1.12], [c - 0.18, s + 0.02], [R * 0.8, s]], n, mal, { renk: ren, koseli: true }); }
      R *= 0.9; p = [[R, L ? s + 1 : s]]; 
    }
    const pt = o.petek ?? R * 0.97; p[0][0] = pt;
    if (L === 0) p.push([pt, ku - 0.7], [pt + 0.1, ku - 0.6], [pt + 0.12, ku - 0.35], [pt + 0.3, ku - 0.1], [pt + 0.3, ku]); else p.push([pt, ku]);
    donel(k, p, n, mal, { renk: ren, koseli: true });
    const e = pt + (L ? 0.15 : 0.34); // külah: eteği hafif açık
    donel(k, L === 0 ? [[pt * 0.8, ku], [e, ku], [e * 0.94, ku + o.kulah * 0.05], [e * 0.8, ku + o.kulah * 0.18], [e * 0.42, ku + o.kulah * 0.6], [0.07, o.h]] : [[e, ku - 0.05], [0, o.h]], n, 'kursun', { renk: o.kulahRenk });
    if (o.alem !== 0) alem(k, 0, o.h - 0.1, 0, o.alem ?? 1.8);
    if (L === 0) for (const s of o.serefe) k.kutu(0.7, 1.7, 0.1, 'cam', 0, s + 0.05, R * 0.98 + 0.02, 0); // şerefe kapısı
  });
}
/** Kemerli revak: n göz, her göz w; ardında gölgeli duvar yok (çağıran koyar). y=0 zemin, ön yüz z=0. kubbe: göz üstü kubbe yarıçapı */
export function revak(k: Kurucu, n: number, w: number, o: { h: number; ayak: number; derin: number; kalin?: number; mal?: Malzeme; renk?: string; sutR?: number; sutRenk?: string; kubbe?: number; kubbeH?: number; tip?: Aciklik['tip']; kubbeRenk?: string; saclik?: number; almasik?: string }) {
  const W = n * w, kal = o.kalin ?? 0.7, sr = o.sutR ?? 0.35, mal = o.mal ?? 'tas', bosluk = w - sr * 2.6;
  if (k.lod === 0) {
    const ac = diz(n, W, { y: 0, w: bosluk, h: 0.001, tip: o.tip ?? 'sivri', dolgu: 'yok' }).map((a) => ({ ...a, y: 0.0 })); // kemerler sütun üstünden başlar
    k.icinde([0, o.ayak, 0], 0, () => { const kn: N2[] = [[-W / 2, 0]]; for (const a of ac) kn.push(...[...aciklikKenar({ ...a, h: 0 }, 5).slice(2)].reverse()); kn.push([W / 2, 0], [W / 2, o.h - o.ayak], [-W / 2, o.h - o.ayak]); cephe(k, kn, [], { mal, renk: o.renk, kalin: kal }); });
    for (let i = 0; i <= n; i++) sutun(k, -W / 2 + i * w, 0, -kal / 2, o.ayak, sr, 'mermer', { renk: o.sutRenk, n: sr < 0.25 ? 4 : 5 });
  } else if (k.lod === 1) cephe(k, dik(W, o.h), diz(n, W, { y: 0, w: bosluk, h: o.ayak, tip: 'sivri', dolgu: 'tas', renk: '#7d7565' }), { mal, renk: o.renk });
  else cephe(k, dik(W, o.h), [], { mal, renk: '#b5ab98' });
  if (o.kubbe) for (let i = 0; i < n; i++) if (k.lod < 2 || i % 2 === 0) kubbe(k, -W / 2 + (i + 0.5) * w, o.h, -o.derin / 2, k.lod === 2 ? o.kubbe * 1.4 : o.kubbe, o.kubbeH ?? o.kubbe * 0.62, { n: 12, renk: o.kubbeRenk, alem: k.lod === 0 && o.kubbe > 3.4 ? 0.9 : 0 });
}
/** Sekizgen ağırlık kulesi: gövde, silme, dilimli küçük kubbe */
export function agirlikKulesi(k: Kurucu, x: number, y: number, z: number, r: number, h: number, mal: Malzeme, renk?: string, kr?: string) {
  if (k.lod && r < 1.6) return; const n = sec(k, 8, 6, 4); if (r < 1.6 && k.lod === 0) { donel(k, [[r, 0], [r, h - 0.4], [r + 0.2, h - 0.2], [r + 0.2, h]], 6, mal, { x, y, z, renk, koseli: true }); donel(k, [[r + 0.18, h], [r * 0.95, h + r * 0.5], [r * 0.5, h + r * 0.95], [0.08, h + r * 1.2], [0, h + r * 2]], 6, 'kursun', { x, y, z, renk: kr }); return; }
  donel(k, k.lod ? [[r, 0], [r, h]] : [[r, 0], [r, h - 0.6], [r + 0.12, h - 0.5], [r + 0.28, h - 0.2], [r + 0.28, h]], n, mal, { x, y, z, renk, koseli: true });
  kubbe(k, x, y + h, z, r + (k.lod ? 0.1 : 0.24), r * 0.95, { n: 16, renk: kr, alem: k.lod === 0 ? r * 0.75 : 0, oluk: 0.05 });
}
/** Kırma çatı: w×d taban, h yükseklik, mahya x boyunca */
export function kirma(k: Kurucu, x: number, y: number, z: number, w: number, d: number, h: number, mal: Malzeme, renk?: string, ry = 0, tepe = 0) {
  k.icinde([x, y, z], ry, () => { const a = w / 2, b = d / 2, m = Math.max(tepe, a - b), t = Math.max(tepe, b - a), g = new Ag();
    g.dort([-a, 0, b], [a, 0, b], [m, h, t], [-m, h, t]).dort([a, 0, -b], [-a, 0, -b], [-m, h, -t], [m, h, -t]).dort([a, 0, b], [a, 0, -b], [m, h, -t], [m, h, t]).dort([-a, 0, -b], [-a, 0, b], [-m, h, t], [-m, h, -t]); if (tepe) g.dort([-m, h, t], [m, h, t], [m, h, -t], [-m, h, -t]); g.koy(k, mal, renk); });
}
/** Taş korkuluk: babalar + küpeşte + aralar */
export function korkuluk(k: Kurucu, plan: N2[], y: number, h: number, mal: Malzeme, renk?: string, ara = 2.4, acik = false) {
  if (k.lod === 2) return; if (k.lod === 1) { supur(k, plan, [[0, 0], [0, h], [-0.3, h]], mal, { y, renk, acik }); return; }
  const n = plan.length;
  for (let i = 0; i < (acik ? n - 1 : n); i++) { const a = plan[i], b = plan[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), m = Math.max(1, Math.round(l / ara)), f = Math.atan2(-dz, dx);
    k.kutu(l, h * 0.16, 0.3, mal, (a[0] + b[0]) / 2, y + h * 0.84, (a[1] + b[1]) / 2, f, renk); k.kutu(l, h * 0.12, 0.26, mal, (a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, f, renk); k.kutu(l, h * 0.72, 0.1, mal, (a[0] + b[0]) / 2, y + h * 0.12, (a[1] + b[1]) / 2, f, renk);
    for (let j = 0; j < m; j++) k.kutu(0.36, h * 1.12, 0.36, mal, a[0] + (dx * j) / m, y, a[1] + (dz * j) / m, f, renk); }
}
