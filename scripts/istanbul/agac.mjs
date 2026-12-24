/**
 * Ağaç varlıklarını üretir: `node scripts/istanbul/agac.mjs` → varliklar/agac.bin + agac-*.webp (dış varlık yok, hepsi hesapla çizilir).
 * Dosya iki yerde koşar: Node (paketler, Chrome'u açar, resimleri sıkıştırır) ve başsız Chrome (yaprak kümelerini, kabukları ve
 * uzak görünümleri WebGL ile çizer). 1) yaprak/iğne/çiçek kümeleri 3B yapraklardan üstten çekilir; 2) ağaçlar tohumlu rastgeleyle
 * kurulur (taç lobları, dallar, kartlar); 3) yakın ağ, oyunun kendi köşe gölgelendiricisiyle 8 yön × 3 yükseltiden fotoğraflanır.
 */
import * as THREE from 'three';
const rasgele = (t) => { let a = t >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; };
const PI = Math.PI, topla = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], carp = (a, k) => [a[0] * k, a[1] * k, a[2] * k], nok = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], uz = (a) => Math.hypot(a[0], a[1], a[2]);
const bir = (a) => { const l = uz(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, capraz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], ara = (a, b, t) => a + (b - a) * t, ara3 = (a, b, t) => [ara(a[0], b[0], t), ara(a[1], b[1], t), ara(a[2], b[2], t)], sik = (x, a, b) => Math.min(b, Math.max(a, x));
const onalti = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

// ================================================================ 1) yaprak kümeleri
/** Yaprak biçimleri: yarı genişlik (boya oranla) t = 0 sap, 1 uç */
const DILIM = {
  yurek: (t) => 0.5 * Math.pow(Math.sin(PI * Math.pow(t, 0.55)), 0.75) * (1 + 0.05 * Math.sin(t * 60)),
  mese: (t) => 0.3 * Math.pow(Math.sin(PI * Math.pow(t, 1.25)), 0.7) * (1 + 0.34 * Math.cos(t * PI * 9)),
  ucgen: (t) => 0.48 * (t < 0.24 ? Math.sin((t / 0.24) * PI * 0.5) : Math.pow((1 - t) / 0.76, 0.85)),
  oval: (t) => 0.3 * Math.pow(Math.sin(PI * Math.pow(t, 0.85)), 0.85), petal: (t) => 0.42 * Math.pow(Math.sin(PI * Math.pow(t, 1.3)), 0.6), igne: (t) => 0.5 * (1 - t * t * t),
};
class Kume {
  p = []; n = []; c = []; t = []; i = [];
  kose(p, n, c, t) { this.p.push(...p); this.n.push(...n); this.c.push(...c); this.t.push(...t); return this.p.length / 3 - 1; }
  /** o sap noktası; aci düzlem içi yön; egim yukarı kalkış; don kendi ekseninde dönüş */
  taban(aci, egim, don) { const y = [Math.cos(aci) * Math.cos(egim), Math.sin(aci) * Math.cos(egim), Math.sin(egim)]; let x = bir(capraz(y, [0, 0, 1])), z = capraz(x, y); const c = Math.cos(don), s = Math.sin(don); return [topla(carp(x, c), z, s), y, topla(carp(z, c), x, -s)]; }
  yaprak(w, o, aci, egim, don, boy, renk, gec = 1, tip = 0, kat = 0.22, sark = 0.18, n = 14) {
    const [x, y, z] = this.taban(aci, egim, don), yer = (a, b, c) => topla(topla(topla(o, x, a * boy), y, b * boy), z, c * boy), yon = (a, b, c) => bir(topla(topla(carp(x, a), y, b), z, c)); let on = null;
    for (let k = 0; k <= n; k++) { const t = k / n, g = w(Math.min(0.999, Math.max(0.001, t))), d = -sark * t * t, dy = 2 * sark * t, r = [this.kose(yer(-g, t, d + g * kat), yon(kat, dy, 1), renk, [-1, t, tip + gec * 0.5]), this.kose(yer(0, t, d), yon(0, dy, 1), renk, [0, t, tip + gec * 0.5]), this.kose(yer(g, t, d + g * kat), yon(-kat, dy, 1), renk, [1, t, tip + gec * 0.5])]; if (on) this.i.push(on[0], on[1], r[1], on[0], r[1], r[0], on[1], on[2], r[2], on[1], r[2], r[1]); on = r; }
  }
  /** Çınar yaprağı: beş dilimli, dişli; merkezden yelpaze */
  elsi(o, aci, egim, don, boy, renk, r) {
    const [x, y, z] = this.taban(aci, egim, don), dil = [[0, 1], [0.95, 0.86], [-0.95, 0.86], [1.9, 0.56], [-1.9, 0.56]], N = 64, b = this.kose(topla(o, y, 0.25 * boy), z, renk, [0, 0, 3.5]), ilk = b + 1;
    for (let k = 0; k < N; k++) { const a = (k / N) * PI * 2 - PI; let m = 0.2; for (const [da, l] of dil) { let f = Math.abs(a - da); f = Math.min(f, PI * 2 - f); m = Math.max(m, l * (1 - Math.pow(f / 0.56, 1.05) * 0.62) * (f < 0.62 ? 1 : 0)); } m *= 0.68 * (1 + 0.07 * Math.sin(k * 2.9)); const X = Math.sin(a) * m, Y = Math.cos(a) * m, d = -0.22 * m * m + 0.05 * Math.sin(a * 5); this.kose(topla(topla(topla(o, x, X * boy), y, (0.25 + Y) * boy), z, d * boy), bir(topla(topla(z, x, X * 0.5), y, Y * 0.5)), renk, [X, Y, 3.5]); }
    for (let k = 0; k < N; k++) this.i.push(b, ilk + k, ilk + ((k + 1) % N));
  }
  dal(a, b, g0, g1, renk) { const y = bir(topla(b, a, -1)), x = bir(capraz(y, [0, 0, 1])), k = [[a, g0, 0], [b, g1, 1]].map(([p, g, t]) => [-1, 0, 1].map((s) => this.kose(topla(topla(p, x, s * g), [0, 0, 1], s ? 0 : g), bir([x[0] * s, x[1] * s, s ? 0.3 : 1]), renk, [s, t, 1.05]))); for (const s of [0, 1]) this.i.push(k[0][s], k[0][s + 1], k[1][s + 1], k[0][s], k[1][s + 1], k[1][s]); }
}
const ODUN = onalti('#6d5a46'), SURGUN = onalti('#66603e');
/** Yaprak rengi: tabandan sarıya/koyuya oynar */
const yes = (r, a, b, c) => { const t = r(), k = 0.86 + r() * 0.28; return (t < 0.5 ? ara3(onalti(a), onalti(b), t * 2) : ara3(onalti(b), onalti(c), t * 2 - 1)).map((v) => v * k); };
/** Ana sap + yan dallar + dizili yapraklar; koy(o, açı, z) yaprağı koyar */
function dalli(K, r, { yan = 9, en = 0.92, adim = 0.1, alt = 0.05, kat = 2, sapma = 0.12 }, koy) {
  for (let L = 0; L < kat; L++) {
    const z = (L - kat + 1) * 0.3, bk = (r() - 0.5) * 0.25, ana = (t) => [Math.sin(t * 2.2) * bk + (L ? 0 : (r() - 0.5) * 0.01), -0.97 + 1.55 * t, z];
    for (let k = 1; k < 6; k++) K.dal(topla(ana(k / 6), [0, 0, -0.1]), topla(ana((k + 1) / 6), [0, 0, -0.1]), 0.011 * (1 - k / 7), 0.011 * (1 - (k + 1) / 7), SURGUN); for (let q = 0.12; q < 1; q += adim * 0.42) koy(topla(ana(q), [(r() - 0.5) * 0.1, 0, r() * sapma]), PI / 2 + (r() < 0.5 ? 1 : -1) * (0.3 + r() * 1.1), z);
    for (let i = 0; i <= yan; i++) {
      const t = alt + (0.97 - alt) * (i / yan) + (r() - 0.5) * 0.04, s = (i + L) % 2 ? 1 : -1, o = ana(sik(t, 0, 1)), aci = i === yan ? PI / 2 + (r() - 0.5) * 0.3 : PI / 2 - s * ara(1.25, 0.5, t) + (r() - 0.5) * 0.3, L0 = en * Math.pow(Math.sin(PI * sik(0.2 + 0.66 * t, 0, 1)), 0.8) * (0.72 + 0.4 * r()) * (i === yan ? 0.5 : 1), yz = (r() - 0.5) * 0.35, e = (q) => [o[0] + Math.cos(aci) * L0 * q, o[1] + Math.sin(aci) * L0 * q - 0.1 * L0 * q * q, z + yz * L0 * q];
      K.dal(e(0), e(0.5), 0.008, 0.006, SURGUN); K.dal(e(0.5), e(1), 0.006, 0.003, SURGUN);
      for (let q = 0.16, j = 0; q <= 1; q += adim / L0, j++) koy(topla(e(q), [(r() - 0.5) * sapma * 0.4, (r() - 0.5) * sapma * 0.4, r() * sapma]), aci + (j % 2 ? 1 : -1) * (0.45 + r() * 0.75), z); koy(e(1), aci + (r() - 0.5) * 0.4, z);
    }
  }
}
const sigar = (o, aci, b, s = 0.96) => Math.abs(o[0] + Math.cos(aci) * b) < s && o[1] + Math.sin(aci) * b < s && o[1] + Math.sin(aci) * b > -s && Math.abs(o[0]) < s && Math.hypot(o[0] + Math.cos(aci) * b, (o[1] + Math.sin(aci) * b) * 0.96) < 1.04;
const genis = (tohum, sekil, boy, renk, ayar) => () => { const K = new Kume(), r = rasgele(tohum); dalli(K, r, ayar, (o, aci) => { const b = boy * (0.7 + r() * 0.5); if (!sigar(o, aci, b)) return; const e = (r() - 0.55) * 0.9, d = (r() - 0.5) * 1.1, c = yes(r, ...renk); sekil === 'elsi' ? K.elsi(o, aci, e, d, b, c, r) : K.yaprak(DILIM[sekil], o, aci, e, d, b, c); }); return K; };
/** Çam: sürgünler boyunca iğne demetleri */
const igneli = (tohum, { surgun, boy, en, sik: S, renk, yay, uzun }) => () => {
  const K = new Kume(), r = rasgele(tohum);
  for (let L = 0; L < 2; L++) for (let i = 0; i < surgun; i++) {
    const t = i / (surgun - 1), s = i % 2 ? 1 : -1, z = L * 0.3 - 0.3, y0 = -0.9 + 1.2 * t, aci = PI / 2 - s * ara(1.2, 0.25, t) * yay + (r() - 0.5) * 0.35, L0 = uzun * (0.7 + 0.5 * r()) * Math.pow(Math.sin(PI * sik(0.24 + 0.62 * t, 0, 1)), 0.7), e = (q) => [Math.cos(aci) * L0 * q, y0 + Math.sin(aci) * L0 * q + 0.12 * q * q * L0, z + (r() - 0.5) * 0.02];
    K.dal([0, y0, z - 0.05], e(0.55), 0.011, 0.009, ODUN); K.dal(e(0.55), e(1), 0.009, 0.006, ODUN); if (!i) K.dal([0, -0.75, z - 0.06], [0, 0.4, z - 0.06], 0.013, 0.008, ODUN);
    const ton = 0.85 + r() * 0.3; for (let j = 0; j < S; j++) { const q = 0.3 + 0.7 * Math.pow(r(), 0.75), o = e(q), a = aci + (r() - 0.5) * 2 * ara(1.15, 0.75, q), b = boy * (0.75 + r() * 0.4); if (!sigar(o, a, b, 0.97)) continue; K.yaprak(DILIM.igne, [o[0], o[1], z + r() * 0.12], a, (r() - 0.35) * 1.1, 0, b, yes(r, ...renk).map((v) => v * ton), 0.4, 1, 0, 0.12, 3); const g = K.p.length / 3 - 12; for (let k = 0; k < 4; k++) for (const u of [0, 2]) for (let c = 0; c < 3; c++) { const m = (g + k * 3 + 1) * 3 + c, v = (g + k * 3 + u) * 3 + c; K.p[v] = K.p[m] + (K.p[v] - K.p[m]) * (en / b); } }
  }
  return K;
};
/** Servi: yukarı bakan tüylü sürgünler */
const pullu = (tohum, renk) => () => {
  const K = new Kume(), r = rasgele(tohum);
  const tuy = (o, aci, L, z, k) => { const n = Math.round(L / (k ? 0.034 : 0.05)), c = yes(r, ...renk), ton = 0.8 + 0.4 * r(); let p = [o[0], o[1], z]; for (let i = 0; i < n; i++) { aci += (PI / 2 - aci) * 0.035 + (r() - 0.5) * 0.12; const y = [p[0] + (Math.cos(aci) * L) / n, p[1] + (Math.sin(aci) * L) / n, p[2] + (r() - 0.45) * 0.02]; if (Math.abs(y[0]) > 0.94 || y[1] > 0.95) return; const g = (k ? 0.0125 : 0.017) * (1 - 0.6 * (i / n)); K.dal(p, y, g, g * 0.92, c.map((v) => v * ton * (0.8 + 0.45 * (i / n)))); if (!k || (k === 1 && L > 0.16)) { const s = i % 2 ? 1 : -1; tuy(p, aci + s * (0.55 + r() * 0.35), L * (k ? 0.4 : 0.42) * (1.1 - (i / n) * 0.7), p[2] + r() * 0.05, k + 1); } p = y; } };
  for (let i = 0; i < 26; i++) { const x = ((i * 0.618) % 1) * 1.5 - 0.75, y = -0.95 + Math.pow(r(), 1.2) * 1.15; tuy([x * (1 - 0.35 * (y * 0.5 + 0.5)), y], PI / 2 - x * 0.45 + (r() - 0.5) * 0.3, 0.55 + r() * 0.35, r() * 0.3 - 0.3, 0); }
  return K;
};
const erguvanli = (tohum) => () => {
  const K = new Kume(), r = rasgele(tohum); // dallara yapışık çiçek öbekleri, arada tek tük genç yaprak
  dalli(K, r, { yan: 11, en: 0.95, adim: 0.05, kat: 2, sapma: 0.1 }, (o, aci, z) => { if (r() < 0.035) { const b = 0.13 + r() * 0.05; if (sigar(o, aci, b)) K.yaprak(DILIM.yurek, topla(o, [0, 0, 0.08]), aci, (r() - 0.5) * 0.8, (r() - 0.5), b, yes(r, '#6f7a42', '#7f8a4c', '#94805a')); return; } const n = 2 + Math.floor(r() * 3), c0 = yes(r, '#8b4371', '#a85f8b', '#c18aaa'); for (let k = 0; k < n; k++) { const m = [o[0] + (r() - 0.5) * 0.11, o[1] + (r() - 0.5) * 0.11, o[2] + r() * 0.1], b = 0.036 + r() * 0.018, a0 = r() * 6, c = c0.map((v) => v * (0.85 + r() * 0.3)); if (Math.abs(m[0]) > 0.9 || Math.abs(m[1]) > 0.92) continue; for (let j = 0; j < 5; j++) K.yaprak(DILIM.petal, m, a0 + (j / 5) * PI * 2, 0.35 + r() * 0.5, 0, b, c, 0.9, 2, 0, 0.3, 4); } });
  return K;
};
/** Palmiye yaprağı: 3,3 × 1,3 m; döşeme boyu yaprağın boyudur */
const tuylu = () => { const K = new Kume(), r = rasgele(88), W = 0.62, H = 1.65; for (let k = 0; k < 12; k++) K.dal([0, -1 + k / 6, 0.05], [0, -1 + (k + 1) / 6, 0.05], 0.035 * (1 - k / 14), 0.035 * (1 - (k + 1) / 14), onalti('#9a9a5c')); for (let i = 0; i < 58; i++) for (const s of [-1, 1]) { const t = 0.08 + 0.92 * (i / 57), a = ara(1.2, 0.42, Math.pow(t, 1.4)) + (r() - 0.5) * 0.16, L = 0.6 * Math.pow(Math.sin(PI * sik(0.12 + t * 0.862, 0, 1)), 0.62) * (0.85 + r() * 0.2), y0 = -1 + 2 * t, d = [(s * Math.sin(a) * L) / W, (Math.cos(a) * L) / H], c = yes(r, '#56703a', '#6c8646', '#8a9a55'), u = [sik(d[0], -0.96, 0.96), Math.min(0.985, y0 + d[1] - 0.03), r() * 0.05], g = 0.021, y = bir(u.map((v, j) => v - [0, y0, 0][j])), x = [-y[1] * 0.75, y[0] * 1.2, 0]; const kk = [0, 0.35, 0.75, 1].map((q) => [-1, 0, 1].map((e) => K.kose([u[0] * q + x[0] * e * g * (1 - q * q), y0 + (u[1] - y0) * q + x[1] * e * g * (1 - q * q), u[2] * q + (e ? 0 : 0.01)], bir([x[0] * e * 0.8, x[1] * e * 0.8, 1]), c, [e, q, 1.25]))); for (let q = 0; q < 3; q++) for (const e of [0, 1]) K.i.push(kk[q][e], kk[q][e + 1], kk[q + 1][e + 1], kk[q][e], kk[q + 1][e + 1], kk[q + 1][e]); } return K; };
/** Katman sırası: 0–9 tür kümesi, 10–13 kabuk (çınar, genel, çam, palmiye), 14 ıhlamur-b, 15 çınar-b */
const KUMELER = {
  0: genis(11, 'elsi', 0.205, ['#4a622f', '#5b7337', '#728546'], { yan: 13, adim: 0.098, kat: 2 }), 1: genis(21, 'yurek', 0.125, ['#42602b', '#527134', '#6a8442'], { yan: 14, adim: 0.066, kat: 2 }),
  2: genis(31, 'mese', 0.15, ['#46592e', '#586b35', '#717b44'], { yan: 14, adim: 0.062, kat: 2 }), 3: igneli(41, { surgun: 13, boy: 0.27, en: 0.0085, sik: 120, renk: ['#3f5e2c', '#537237', '#6d8745'], yay: 1, uzun: 0.72 }),
  4: igneli(51, { surgun: 11, boy: 0.33, en: 0.008, sik: 105, renk: ['#33502c', '#446237', '#5b7343'], yay: 1.1, uzun: 0.68 }), 5: pullu(61, ['#2c4527', '#3a5530', '#50683a']), 6: erguvanli(71),
  7: genis(81, 'ucgen', 0.115, ['#47632d', '#597537', '#718747'], { yan: 15, adim: 0.058, kat: 2, en: 0.84 }), 8: tuylu, 9: genis(91, 'oval', 0.14, ['#3a5628', '#4b6b31', '#66803f'], { yan: 14, adim: 0.052, kat: 2 }),
  14: genis(24, 'yurek', 0.12, ['#44622c', '#577536', '#718545'], { yan: 14, adim: 0.066, kat: 2 }), 15: genis(17, 'elsi', 0.19, ['#4e6631', '#617839', '#798a49'], { yan: 13, adim: 0.098, kat: 2 }),
};
const KABUK = /* glsl */ `precision highp float; in vec2 vUv; out vec4 o; uniform int tur,kip;
float h1(vec2 p,vec2 q){p=mod(p,q);return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float gu(vec2 p,vec2 q){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i,q),h1(i+vec2(1,0),q),f.x),mix(h1(i+vec2(0,1),q),h1(i+1.,q),f.x),f.y);}
float fb(vec2 p,vec2 q){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*gu(p,q);p*=2.;q*=2.;a*=.5;}return s;}
vec3 vo(vec2 p,vec2 q){vec2 i=floor(p),f=fract(p);float a=9.,b=9.,d=0.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),c=i+g;vec2 r=g+vec2(h1(c,q),h1(c+31.7,q))*.8+.1-f;float m=dot(r,r);if(m<a){b=a;a=m;d=h1(c+7.3,q);}else b=min(b,m);}return vec3(sqrt(a),sqrt(b),d);}
void main(){ vec2 u=vUv; vec3 c; float h; vec2 w=vec2(fb(u*4.,vec2(4.)),fb(u*4.+9.,vec2(4.)))-.5; float in1=fb(u*32.,vec2(32.));
  if(tur==0){ vec3 v=vo(u*vec2(5.,4.)+w*1.5,vec2(5.,4.)),z=vo(u*vec2(9.,8.)+w*2.2+3.,vec2(9.,8.)); float k=v.z; c=k<.34?vec3(.80,.77,.64):k<.6?vec3(.60,.59,.44):k<.82?vec3(.70,.65,.52):vec3(.50,.46,.37); h=k*.5; if(z.z>.72){c=mix(c,vec3(.47,.42,.34),.8);h+=.25;} c*=.86+.3*in1; float ç=0.; c*=mix(.86,1.,smoothstep(.0,.07,v.y-v.x)); h+=in1*.12; }
  else if(tur==1){ float r=1.-abs(2.*fb(vec2(u.x*9.,u.y*2.)+w*vec2(1.6,.5),vec2(9.,2.))-1.),r2=1.-abs(2.*fb(vec2(u.x*18.,u.y*5.)+w,vec2(18.,5.))-1.); h=smoothstep(.45,.98,r)*.7+r2*.3; h=1.-h; h=clamp(h*1.5,0.,1.); c=mix(vec3(.20,.17,.14),vec3(.50,.45,.38),h)*(.8+.4*in1); c=mix(c,vec3(.42,.46,.33),.25*smoothstep(.5,.7,fb(u*6.+4.,vec2(6.)))); }
  else if(tur==2){ vec3 v=vo(u*vec2(9.,3.)+w*vec2(2.6,1.3),vec2(9.,3.)),z=vo(u*vec2(16.,9.)+w*3.,vec2(16.,9.)); float e=smoothstep(-.02,.34,v.y-v.x+(in1-.5)*.3),e2=smoothstep(0.,.3,z.y-z.x); h=e*(.6+.2*e2+.3*in1); c=mix(vec3(.27,.19,.16),mix(vec3(.47,.34,.27),vec3(.57,.45,.37),v.z*.6+z.z*.4),e*(.72+.28*e2))*(.72+.56*fb(u*vec2(16.,30.),vec2(16.,30.))); }
  else { vec2 q=u*vec2(6.,10.); q.x+=.5*mod(floor(q.y),2.); vec2 f=fract(q); float e=smoothstep(0.,.35,f.y)*smoothstep(1.,.6,f.y+abs(f.x-.5)*.7); h=e*.5+in1*.3; c=mix(vec3(.34,.28,.22),vec3(.49,.42,.34),e*(.6+.4*fb(u*vec2(5.,9.),vec2(5.,9.))))*(.75+.5*fb(u*vec2(30.,8.),vec2(30.,8.))); }
  o=kip==0?vec4(c,1.):vec4(h,0.,0.,1.); }`.replace(' float ç=0.;', '');
const KUME_K = 'in vec3 renk,tt; out vec3 vN,vR,vT; out float vZ; void main(){ vN=normal; vR=renk; vT=tt; vZ=position.z; gl_Position=vec4(position.xy,-position.z*.4,1.); }';
const KUME_P = /* glsl */ `precision highp float; in vec3 vN,vR,vT; in float vZ; out vec4 o; uniform int kip; void main(){ float tip=floor(vT.z+1e-3),gec=(vT.z-tip)*2.,x=abs(vT.x),y=vT.y; vec3 c=vR;
  if(tip<.5){ float m=smoothstep(.12,.02,x),s=smoothstep(.3,.05,abs(fract(y*7.-x*1.3)-.5)*2.)*(1.-m); c=c*(1.+.1*y)*(1.+.16*s*(1.-x))+m*vec3(.13,.13,.07); c*=1.-.12*smoothstep(.75,1.,x); }
  else if(tip<1.5) c*=mix(.72,1.18,y)*(1.-.18*x); else if(tip<2.5) c=mix(c*.78,c*1.12+.03,y);
  else { float d=1.; for(int i=0;i<5;i++){ float a=i==0?0.:i==1?.95:i==2?-.95:i==3?1.9:-1.9; vec2 e=vec2(sin(a),cos(a)); float t=dot(vT.xy,e); if(t>0.) d=min(d,abs(vT.x*e.y-vT.y*e.x)+.004*t); } float R=length(vT.xy); c=c*(1.+.14*R)+smoothstep(.035,.008,d)*vec3(.15,.14,.08); gec=1.; }
  vec3 n=normalize(vN); if(n.z<0.) n=-n; o=kip==0?vec4(c,1.):kip==1?vec4(n*.5+.5,1.):vec4(clamp(vZ*.8+.55,0.,1.),gec,0.,1.); }`;

// ================================================================ 2) ağaç biçimleri
class Ag {
  p = []; n = []; uv = []; ao = []; k = []; es = []; i = [];
  get nv() { return this.p.length / 3; }
  kose(p, n, u, v, ao, k, es) { this.p.push(...p); this.n.push(...bir(n)); this.uv.push(u, v); this.ao.push(ao); this.k.push(k); this.es.push(es); return this.nv - 1; }
  boru(nk, yr, kenar, katman, metre, es0, es1, isik) {
    let x = bir(capraz([0.31, 0.1, 0.95], topla(nk[1], nk[0], -1))), v = 0, on = null; const tek = Math.max(1, Math.round((2 * PI * yr[0]) / metre));
    for (let j = 0; j < nk.length; j++) {
      const y = bir(topla(nk[Math.min(j + 1, nk.length - 1)], nk[Math.max(0, j - 1)], -1)); x = bir(topla(x, y, -nok(x, y))); const z = capraz(x, y), ao = isik(nk[j]), es = ara(es0, es1, j / (nk.length - 1)); if (j) v += uz(topla(nk[j], nk[j - 1], -1)) / metre; const h = [];
      for (let a = 0; a <= kenar; a++) { const t = (a / kenar) * PI * 2, d = topla(carp(x, Math.cos(t)), z, Math.sin(t)); h.push(this.kose(topla(nk[j], d, yr[j]), d, (a / kenar) * tek, v, ao, katman, es)); }
      if (on) for (let a = 0; a < kenar; a++) this.i.push(on[a], h[a], h[a + 1], on[a], h[a + 1], on[a + 1]); on = h;
    }
  }
}
/** Loblardan örnekleme: yoğunluk alanı hem kart yerini hem taç içi karanlığı belirler */
class Tac {
  constructor(lob, yog) { this.lob = lob; this.yog = yog; this.yon = Array.from({ length: 44 }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / 44, a = i * 2.399963, q = Math.sqrt(1 - y * y); return [Math.cos(a) * q, y, Math.sin(a) * q]; }); this.adim = Math.max(...lob.map((l) => l.r[0])) * 0.42; }
  dolu(p) { let d = 0; for (const l of this.lob) { const a = (p[0] - l.c[0]) / l.r[0], b = (p[1] - l.c[1]) / l.r[1], c = (p[2] - l.c[2]) / l.r[2], m = a * a + b * b + c * c; if (m < 1) d = Math.max(d, Math.min(1, (1 - m) * 2.2)); } return d; }
  /** Göğün göründüğü oran ve açık yön */
  isik(p) { let s = 0, w = 0; const b = [0, 0, 0]; for (const y of this.yon) { let t = 0; for (let k = 0.5; k < 9; k++) t += this.dolu(topla(p, y, k * this.adim)); const T = Math.exp(-t * this.adim * this.yog), g = 0.3 + 0.7 * Math.max(0, y[1] * 0.6 + 0.4); s += T * g; w += g; b[0] += y[0] * T; b[1] += y[1] * T; b[2] += y[2] * T; } return { ao: sik(Math.pow(s / w / 0.66, 1.05), 0.14, 1), yon: bir(b) }; }
}
function kartla(r, tac, { n, boy, katman, dik = 0, altSinir = -1, ic = 0.12, uc = 0.35, tonla = 0.16, sarkma = 0 }) {
  const al = tac.lob.map((l) => Math.pow((l.r[0] * l.r[1] + l.r[0] * l.r[2] + l.r[1] * l.r[2]) / 3, 1) * (l.w ?? 1)), top = al.reduce((a, b) => a + b, 0), cik = [];
  const M = tac.lob.reduce((a, l, i) => topla(a, l.c, al[i] / top), [0, 0, 0]);
  for (let k = 0; k < n; k++) {
    let en = null, enI = -1;
    for (let d = 0; d < 14; d++) {
      let q = r() * top, li = 0; while (li < al.length - 1 && (q -= al[li]) > 0) li++; const l = tac.lob[li]; const y = ara(altSinir, 1, r()), a = r() * PI * 2, s = Math.sqrt(1 - y * y), g = r() < ic ? 0.35 + r() * 0.3 : 0.74 + r() * 0.24, v = [Math.cos(a) * s, y, Math.sin(a) * s], c = [l.c[0] + v[0] * l.r[0] * g, l.c[1] + v[1] * l.r[1] * g, l.c[2] + v[2] * l.r[2] * g];
      let der = 0; tac.lob.forEach((m, i) => { if (i !== li) der = Math.max(der, 1 - Math.hypot((c[0] - m.c[0]) / m.r[0], (c[1] - m.c[1]) / m.r[1], (c[2] - m.c[2]) / m.r[2])); }); if (der > 0.34 && r() > 0.1) { if (d < 13 || en) continue; }
      let m = 1e9; for (const o of cik) m = Math.min(m, uz(topla(o.c, c, -1))); if (m > enI) { enI = m; en = { c, k: l.k, o: bir([v[0] / l.r[0], v[1] / l.r[1], v[2] / l.r[2]]) }; }
    }
    if (!en) continue; const { c, o } = en, rn = () => bir([r() - 0.5, r() - 0.5, r() - 0.5]), I = tac.isik(c), dis = bir(topla(c, M, -1)), b = boy * (0.78 + r() * 0.44) * (en.k ?? 1);
    let u = bir(topla(topla(carp(o, 0.75 * (1 - dik)), [0, 1, 0], dik + uc * 0.35 - sarkma), rn(), 0.62 * (1 - dik * 0.7))), nn = bir(topla(o, rn(), 0.75)); nn = bir(topla(nn, u, -nok(nn, u))); const s = bir(capraz(u, nn)), ay = r() < 0.5 ? -1 : 1, N = dik > 0.5 ? bir([c[0] * 1.4 + o[0] * 0.25, 0.28 + (c[1] > M[1] * 1.7 ? 0.3 : 0), c[2] * 1.4 + o[2] * 0.25]) : bir(topla(topla(carp(I.yon, 0.75), o, 0.6), dis, 0.35));
    cik.push({ c, kk: en.k ?? 1, s: carp(s, b * ay), u: carp(u, b * (0.92 + r() * 0.16)), n: N, ao: I.ao, k: katman[Math.floor(r() * katman.length)], ton: 1 - tonla + r() * tonla * 2 });
  }
  return cik;
}
/** Ana dal: gövdeden dışa çıkıp yukarı kıvrılır */
const kivrik = (a, b, r, n = 3) => { const m = [ara(a[0], b[0], 0.58) + (r() - 0.5) * 0.4, ara(a[1], b[1], 0.4 + r() * 0.12), ara(a[2], b[2], 0.58) + (r() - 0.5) * 0.4]; return Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return ara3(ara3(a, m, t), ara3(m, b, t), t); }); };
const egri = (a, b, kal, r, n = 4) => { const m = topla(ara3(a, b, 0.5), [(r() - 0.5) * 0.5, kal, (r() - 0.5) * 0.5]); return Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return ara3(ara3(a, m, t), ara3(m, b, t), t); }); };
const incel = (a, b, n, k = 1) => Array.from({ length: n + 1 }, (_, i) => ara(a, b, Math.pow(i / n, k)));
/** Geniş yapraklı taç: irili ufaklı ana öbekler, yön yön değişen zarf, uçlarda taşan sürgün öbekleri ve arada gök görünen boşluklar */
function yuvarlak(r, { boy, alt, R, n, lr, oyn = 0.18, tepe = 1, cx = 0, cz = 0, surgun = 0.9 }) {
  const cy = (alt + boy) / 2, ry = (boy - alt) / 2, l = [{ c: [cx, cy + ry * 0.02, cz], r: [R * 0.5, ry * 0.62, R * 0.5], w: 0.3 }], f1 = r() * 6.28, f2 = r() * 6.28;
  const zarf = (a, y) => 1 + 0.15 * Math.sin(a * 2 + f1) + 0.10 * Math.sin(a * 3 + f2 + y * 2.2) - 0.06 * Math.sin(y * 5 + f1), koy = (a, y, b, g, yas) => { const s = Math.sqrt(Math.max(0.02, 1 - y * y)), dar = y > 0 ? 1 - (1 - tepe) * y : 1, z = zarf(a, y); l.push({ c: [cx + Math.cos(a) * s * Math.max(0.2, R - b * 0.9) * g * dar * z, cy + y * (ry - b * 0.7) * (0.92 + r() * 0.14), cz + Math.sin(a) * s * Math.max(0.2, R - b * 0.9) * g * dar * z], r: [b * (0.9 + r() * 0.3), b * yas, b * (0.9 + r() * 0.3)] }); };
  for (let i = 0; i < n; i++) koy(i * 2.399963 + r() * 0.9, ara(-0.70, 0.97, (i + 0.5) / n), lr * (0.62 + r() * r() * 0.85), 1 + (r() - 0.5) * 2 * oyn, 0.62 + r() * 0.2);
  for (let i = Math.round(n * surgun); i > 0; i--) koy(r() * 6.28, ara(-0.62, 1, r()), lr * (0.30 + r() * 0.24), 1.05 + r() * 0.2, 0.7 + r() * 0.25);
  return l;
}
/** Tür tarifleri: loblar, dallar [noktalar, yarıçaplar, esneklik], kart ayarı */
function tarif(t, ce) {
  const r = rasgele(1000 + t * 37 + ce * 501), dal = [], yf = (h, eg = 0) => (y) => [Math.sin(y / h * 2) * eg, y, Math.sin(y / h * 1.3 + 1) * eg * 0.6 - eg * 0.5]; let lob, kart, kab = 11, met = 1.1, yog = 0.34;
  const anaDal = (lob0, ilk, f, r0, sec, kal = 0.6, kl = 0.42) => { const L = lob0.filter((_, i) => i).sort((a, b) => sec(a) - sec(b)); for (const l of L) { const d = Math.hypot(l.c[0], l.c[2]), y0 = sik(l.c[1] - d * (0.75 + r() * 0.3) - 0.4, ilk, l.c[1] - 0.3), b = r0 * kl * (0.8 + r() * 0.4); if (dal.length < 9) dal.push([kivrik(f(y0 - 0.25), topla(l.c, [0, -l.r[1] * 0.25, 0]), r), [b * 1.45, b * 0.82, b * 0.55, b * 0.26], 0.1, 0.6]); } };
  const govde = (f, h, r0, r1, n = 5) => dal.unshift([[f(-0.6), f(0.05), ...Array.from({ length: n }, (_, i) => f((h * (i + 1)) / n))], [r0 * 1.5, r0 * 1.28, ...incel(r0 * 0.98, r1, n - 1, 0.9)], 0, 0.35]);
  if (t === 0) { const f = yf(12, 0.35); lob = yuvarlak(r, { boy: 18, alt: 4.2, R: ce ? 7.6 : 7.1, n: 13, lr: 2.75, oyn: 0.16 }); anaDal(lob, 3.4, f, 0.52, (l) => l.c[1]); govde(f, 12.5, 0.52, 0.14); kab = 10; met = 1.7; kart = { n: 312, boy: 1.2, katman: [0, 0, 15], uc: 0.2, sarkma: 0.1 }; yog = 0.26; }
  else if (t === 1) { const f = yf(9, 0.12); lob = yuvarlak(r, { boy: 13, alt: 2.5, R: ce ? 4.3 : 4.7, n: 14, lr: 1.8, oyn: 0.1, tepe: 0.82 }); anaDal(lob, 2.3, f, 0.27, (l) => l.c[1], 0.5); govde(f, 9.5, 0.27, 0.07); kart = { n: 316, boy: 0.93, katman: [1, 14] }; yog = 0.36; }
  else if (t === 2) { const f = yf(7, 0.45); lob = yuvarlak(r, { boy: 12, alt: 2.6, R: 5.9, n: ce ? 10 : 11, lr: 1.95, oyn: 0.34, cx: 0.4 }); for (const l of lob.slice(1)) { const k = 0.8 + r() * 0.42; l.r = l.r.map((v) => v * k); l.c[1] += (r() - 0.5) * 1.1; } lob[0].w = 0.2; anaDal(lob, 1.9, f, 0.36, (l) => l.c[1], 0.9, 0.5); govde(f, 7, 0.36, 0.12, 4); kart = { n: 312, boy: 0.98, katman: [2] }; yog = 0.33; }
  else if (t === 3) {
    const f = yf(9, ce ? 0.7 : 0.35), hal = ce ? [[0, 1], [2.5, 6], [4.3, 9]] : [[0, 1], [2.4, 5], [4.1, 9]]; lob = []; for (const [d, n] of hal) for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2 + d + (r() - 0.5) * 0.35, g = d * (0.92 + r() * 0.18), b = 1.5 + r() * 0.6; lob.push({ c: [f(9)[0] + Math.cos(a) * g, 12.7 - (g * g) / 11 + (r() - 0.5) * 0.8, f(9)[2] + Math.sin(a) * g], r: [b, 1.15 + r() * 0.45, b], w: d < 1 ? 0.8 : 1 }); }
    const F = f(7.6); lob.forEach((l, i) => { if (i < 6 || i % 2 === 0) dal.push([egri(topla(F, [0, -r() * 1.1, 0]), topla(l.c, [0, -l.r[1] * 0.5, 0]), -0.35 + r() * 0.5, r, 3), incel(0.13, 0.035, 3), 0.15, 0.5]); }); govde(f, 7.7, 0.3, 0.2, 4); kab = 12; met = 1.2; kart = { n: 300, boy: 0.86, katman: [3], altSinir: -0.3, dik: 0.35, ic: 0.08 }; yog = 0.55; }
  else if (t === 4) {
    const f = yf(12, ce ? 0.6 : 0.35), kat = ce ? 6 : 7; lob = [{ c: f(12.3), r: [0.5, 1, 0.5], k: 0.75, w: 2 }, { c: f(11.2), r: [1.05, 0.9, 1.05] }]; for (let i = 0; i < kat; i++) { const q = i / (kat - 1), y = ara(3.7, 10.2, q), n = q > 0.75 ? 3 : 3 + Math.round(r()), a0 = r() * 6; for (let k = 0; k < n; k++) { if (r() < 0.12) continue; const a = a0 + (k / n) * PI * 2 + (r() - 0.5) * 0.7, R = (3.3 * Math.pow(1 - q * 0.82, 0.8) + 0.2) * (0.68 + r() * 0.45), b = (1.25 - q * 0.35) * (0.8 + r() * 0.45), g = f(y); lob.push({ c: [g[0] + Math.cos(a) * R, y + R * 0.2 + (r() - 0.5) * 0.7, g[2] + Math.sin(a) * R], r: [b, b * 0.6, b] }); } }
    lob.slice(2).forEach((l) => { const y = l.c[1] - Math.hypot(l.c[0], l.c[2]) * 0.24; dal.push([egri(f(y), topla(l.c, [0, -l.r[1] * 0.2, 0]), 0.1, r, 2), incel(0.085, 0.025, 2), 0.1, 0.5]); }); govde(f, 12, 0.24, 0.04); kab = 12; met = 1.1; kart = { n: 308, boy: 0.88, katman: [4], altSinir: -0.55, dik: 0.25, ic: 0.16 }; yog = 0.5; }
  else if (t === 5) { const n = 14, R = ce ? 0.98 : 1.16; lob = Array.from({ length: n }, (_, i) => { const q = i / (n - 1), p = R * Math.pow(Math.sin(PI * Math.pow(0.1 + q * 0.845, 0.68)), 0.95); return { c: [(r() - 0.5) * 0.2, ara(1.1, 13.4, q), (r() - 0.5) * 0.2], r: [Math.max(p, 0.2), 1.2, Math.max(p, 0.2)], k: sik(p / 0.95, 0.6, 1), w: q > 0.75 ? 2.6 : 1 }; }); govde(yf(9, 0), 3, 0.17, 0.12, 2); met = 0.8; kart = { n: 330, boy: 0.62, katman: [5], dik: 0.88, ic: 0.05, tonla: 0.12 }; yog = 0.9; }
  else if (t === 6) {
    lob = []; const S = ce ? 3 : 4; for (let i = 0; i < S; i++) { const a = (i / S) * PI * 2 + r() * 0.6, k = [Math.cos(a) * 0.95, 2.3 + r() * 0.5, Math.sin(a) * 0.95]; dal.push([egri([Math.cos(a) * 0.12, -0.3, Math.sin(a) * 0.12], k, 0.2, r, 3), incel(0.13, 0.075, 3), 0, 0.3]); for (let j = 0; j < 3; j++) { const b = a + (j - 1) * 0.72 + (r() - 0.5) * 0.35, R = (j === 1 ? 1.35 : 2.35) * (0.86 + r() * 0.3), c = [Math.cos(b) * R, (j === 1 ? 5.1 : 3.9) + (r() - 0.5) * 0.9, Math.sin(b) * R], q = 0.95 + r() * 0.35; lob.push({ c, r: [q, q * 0.74, q] }); dal.push([egri(k, topla(c, [0, -0.1, 0]), 0.25, r, 3), incel(0.065, 0.018, 3), 0.3, 0.7]); } }
    lob.push({ c: [0, 5.2, 0], r: [1.15, 0.85, 1.15] }); met = 0.7; kart = { n: 296, boy: 0.66, katman: [6], ic: 0.2, altSinir: -0.7 }; yog = 0.4; }
  else if (t === 7) { const f = yf(18, 0.12), n = 13; lob = [{ c: f(10), r: [0.8, 7.5, 0.8], w: 0.25 }]; for (let i = 0; i < n * 2; i++) { const q = i / (n * 2 - 1), a = i * 2.4, p = (ce ? 1.5 : 1.75) * Math.pow(Math.sin(PI * Math.pow(0.12 + q * 0.815, 0.78)), 0.85); lob.push({ c: [Math.cos(a) * p * 0.42, ara(2.8, 18.4, q), Math.sin(a) * p * 0.42], r: [p * 0.62 * (0.85 + r() * 0.35), 1.35, p * 0.62 * (0.85 + r() * 0.35)], k: sik(p / 1.3, 0.78, 1), w: q > 0.8 ? 3 : 1 }); } govde(f, 15, 0.26, 0.05, 5); kart = { n: 334, boy: 0.78, katman: [7], dik: 0.62, ic: 0.06 }; yog = 0.55; }
  else if (t === 9) { lob = Array.from({ length: ce ? 4 : 5 }, (_, i) => { const a = i * 1.35 + r(), d = i ? 0.42 : 0, b = 0.5 + r() * 0.16; return { c: [Math.cos(a) * d, b * 0.62 + r() * 0.26, Math.sin(a) * d], r: [b, b * 0.95, b] }; }); kart = { n: 96, boy: 0.31, katman: [9], ic: 0.05, altSinir: -0.8 }; yog = 2; }
  return { lob, dal, kart, kab, met, yog, r, nOrta: t === 9 ? 30 : 100 };
}
function palmiye(ce) {
  const r = rasgele(4040 + ce), h = 7.6, f = (y) => [Math.pow(sik(y / h, 0, 1), 1.6) * (ce ? 0.9 : 0.25), y, Math.pow(sik(y / h, 0, 1), 2) * 0.2], T = f(h), kur = (nf, seg, kenar, bol, en) => {
    const A = new Ag(), R = rasgele(77 + ce); A.boru([f(-0.5), f(0.1), ...Array.from({ length: bol }, (_, i) => f(0.1 + ((h - 0.1) * (i + 1)) / bol))], [0.42, 0.36, ...incel(0.27, 0.25, bol - 2, 1), 0.36], kenar, 13, 1.5, 0, 0.3, (p) => sik(1.15 - p[1] / h * 0.55, 0.4, 1));
    for (let i = 0; i < nf; i++) {
      const q = (i + 0.5) / nf, a = i * 2.399963 + (R() - 0.5) * 0.3, e0 = ara(1.32, -0.42, Math.pow(q, 0.85)) + (R() - 0.5) * 0.16, L = ara(2.7, 3.3, Math.sin(q * PI)) * (0.92 + R() * 0.14), y0 = [Math.cos(a), 0, Math.sin(a)], yan = [-Math.sin(a), 0, Math.cos(a)], ton = q > 0.9 ? 0.8 : 1; let p = topla(T, [0, 0.2 - q * 0.35, 0]), e = e0, on = null; const bk = (R() - 0.5) * 0.5;
      for (let k = 0; k <= seg; k++) { const s = k / seg, d = bir(topla(carp(y0, Math.cos(e)), [0, 1, 0], Math.sin(e))), ns = bir(topla(carp(y0, -Math.sin(e)), [0, 1, 0], Math.cos(e))), kn = bir(topla(yan, ns, bk * s)), up = bir(capraz(kn, d)), N = up[1] < 0 ? carp(up, -1) : up, g = 0.62 * en, hh = [-1, 0, 1].map((u) => A.kose(topla(topla(p, kn, u * g * 0.9), N, u ? -g * 0.42 : 0), topla(topla(N, y0, 0.35), kn, u * 0.5), u * 0.5 + 0.5, s * 0.99 + 0.005, sik((0.45 + 0.55 * s) * (1.05 - q * 0.45), 0.25, 1), 8, 0.35 + 0.65 * s)); if (on) for (const u of [0, 1]) A.i.push(on[u], hh[u], hh[u + 1], on[u], hh[u + 1], on[u + 1]); on = hh; p = topla(p, d, L / seg); e -= (1.55 / seg) * (0.55 + 0.75 * s) * (1.1 - q * 0.35); }
    }
    return A;
  };
  return { yakin: kur(32, 5, 8, 6, 1), orta: kur(15, 3, 5, 3, 1.42), kart: [] };
}
function agacKur(t, ce, boyu) {
  let S; if (t === 8) S = palmiye(ce);
  else {
    const q = tarif(t, ce), tac = new Tac(q.lob, q.yog), isik = (p) => sik(tac.isik(p).ao * 0.9 + 0.1, 0.22, 1), ag = (orta) => { const A = new Ag(); q.dal.forEach(([nk, yr, e0, e1], i) => { const ana = i === 0 || yr[0] > 0.12; if (orta && !ana && i > (t === 3 ? 6 : 3)) return; const m = orta ? (i === 0 ? [0, 2, nk.length - 1].map((k) => Math.min(k, nk.length - 1)) : [0, nk.length - 1]) : nk.map((_, k) => k); A.boru(m.map((k) => nk[k]), m.map((k) => yr[k]), orta ? (i === 0 ? 5 : 3) : i === 0 ? 8 : yr[0] > 0.1 ? 4 : 3, q.kab, q.met, e0, e1, isik); }); return A; };
    const yakin = ag(false), kart = kartla(q.r, tac, { ...q.kart, n: Math.min(q.kart.n, Math.floor((898 - yakin.i.length / 3) / 2)) });
    const orta = ag(true), no = Math.min(q.nOrta, kart.length, Math.floor((220 - orta.i.length / 3) / 2)), oran = Math.sqrt(kart.length / no) * (t === 5 ? 0.8 : 0.84); kart.forEach((k, i) => { k.orta = i < no ? oran * (0.95 + 0.1 * q.r()) * (k.kk < 0.9 ? 1.18 : 1) : 0; }); S = { yakin, orta, kart, no };
  }
  // ölçek 1 iken tepe tam TUR_BOY olsun
  let tepe = 0; for (const k of S.kart) tepe = Math.max(tepe, k.c[1] + uz(k.u) * 0.72); for (let i = 1; i < S.yakin.p.length; i += 3) tepe = Math.max(tepe, S.yakin.p[i]); const o = boyu / tepe;
  for (const A of [S.yakin, S.orta]) A.p = A.p.map((v) => v * o); let yar = 0; for (const k of S.kart) { k.c = carp(k.c, o); k.s = carp(k.s, o); k.u = carp(k.u, o); yar = Math.max(yar, Math.hypot(k.c[0], k.c[2]) + uz(k.u) * 0.95); } for (let i = 0; i < S.yakin.p.length; i += 3) yar = Math.max(yar, Math.hypot(S.yakin.p[i], S.yakin.p[i + 2])); return { ...S, no: S.no ?? 0, yar, boy: boyu * 1.015 };
}
function paketle(agaclar) {
  const bas = { bicim: [] }, par = []; let o = 0; const yaz = (u) => { const y = o; par.push(u); o += u.byteLength; const d = (4 - (o % 4)) % 4; if (d) { par.push(new Uint8Array(d)); o += d; } return y; }, i8 = (v) => Math.round(sik(v, -1, 1) * 127), u8 = (v) => Math.round(sik(v, 0, 1) * 255);
  for (const a of agaclar) {
    const ol = Math.max(a.boy, a.yar) * 1.12, q = (v) => Math.round((sik(v / ol, -1, 1)) * 32767), ag = (A) => { const b = new DataView(new ArrayBuffer(A.nv * 18)); for (let k = 0; k < A.nv; k++) { const w = k * 18; for (let j = 0; j < 3; j++) { b.setInt16(w + j * 2, q(A.p[k * 3 + j]), true); b.setInt8(w + 10 + j, i8(A.n[k * 3 + j])); } b.setInt16(w + 6, Math.round(A.uv[k * 2] * 1024), true); b.setInt16(w + 8, Math.round(A.uv[k * 2 + 1] * 1024), true); b.setUint8(w + 13, u8(A.ao[k])); b.setUint8(w + 14, A.k[k]); b.setUint8(w + 15, u8(A.es[k])); b.setUint8(w + 16, 128); } return { v: yaz(new Uint8Array(b.buffer)), nv: A.nv, i: yaz(new Uint8Array(Uint16Array.from(A.i).buffer)), ni: A.i.length }; };
    const b = new DataView(new ArrayBuffer(a.kart.length * 26)); a.kart.forEach((k, i) => { const w = i * 26; [...k.c, ...k.s, ...k.u].forEach((v, j) => b.setInt16(w + j * 2, q(v), true)); k.n.forEach((v, j) => b.setInt8(w + 18 + j, i8(v))); b.setUint8(w + 21, u8(k.ao)); b.setUint8(w + 22, k.k); b.setUint8(w + 23, u8(k.orta / 4)); b.setUint8(w + 24, u8(sik(0.35 + (k.c[1] / a.boy) * 0.65, 0, 1))); b.setUint8(w + 25, Math.round(sik(k.ton, 0, 1.99) * 128)); });
    bas.bicim.push({ olcu: ol, yar: a.yar, boy: a.boy, yakin: ag(a.yakin), orta: ag(a.orta), kart: yaz(new Uint8Array(b.buffer)), nk: a.kart.length, no: a.no });
  }
  const j = new TextEncoder().encode(JSON.stringify(bas)), t0 = (4 + j.length + 3) & ~3, c = new Uint8Array(t0 + o); new Uint32Array(c.buffer, 0, 1)[0] = j.length; c.set(j, 4); let w = t0; for (const p of par) { c.set(p, w); w += p.byteLength; } return c;
}

// ================================================================ 3) tarayıcıda çizim
/** Boş pikselleri komşu renkle doldurur (it-çek): kenarda saçak olmasın */
function doldur(px, a, n, k) {
  const kat = [{ v: Float32Array.from(px, (v, i) => v * a[Math.floor(i / k)]), a: Float32Array.from(a), n }]; while (kat.at(-1).n > 1) { const o = kat.at(-1), m = o.n >> 1, v = new Float32Array(m * m * k), b = new Float32Array(m * m); for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const s = (y * 2 + j) * o.n + x * 2 + i, d = y * m + x; b[d] += o.a[s] * 0.25; for (let c = 0; c < k; c++) v[d * k + c] += o.v[s * k + c] * 0.25; } kat.push({ v, a: b, n: m }); }
  let ust = null; for (let L = kat.length - 1; L >= 0; L--) { const { v, a: b, n: m } = kat[L], c = new Float32Array(m * m * k); for (let i = 0; i < m * m; i++) { const w = Math.min(1, b[i] * (L ? 1 : 1.0001)), u = ust ? ((i / m) >> 1) * (m >> 1) + ((i % m) >> 1) : 0; for (let j = 0; j < k; j++) { const o = ust ? ust[u * k + j] : b[i] > 1e-4 ? v[i * k + j] / b[i] : 0; c[i * k + j] = b[i] > 1e-4 ? ara(o, v[i * k + j] / b[i], Math.min(1, w * 3)) : o; } } ust = c; }
  return ust;
}
const b64 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
async function tarayici() {
  const M = await import('../../src/istanbul/motor/agac.ts'), { DUZEN } = M, G = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: false }); G.outputColorSpace = THREE.LinearSRGBColorSpace; G.setClearColor(0, 0);
  const NN = 2048, rt = (n) => new THREE.WebGLRenderTarget(n, n, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), hed = rt(NN), kam0 = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2), oku = (h, n) => { const b = new Uint8Array(n * n * 4); G.readRenderTargetPixels(h, 0, 0, n, n, b); return b; };
  /** n → m küçültür; alfa ağırlıklı ortalama. Döner: {v: k kanal, a} (0–1) */
  const kucult = (b, n, m, k, asil = b) => { const f = n / m, v = new Float32Array(m * m * k), a = new Float32Array(m * m); for (let y = 0; y < n; y++) { const Y = Math.floor(y / f) * m; for (let x = 0; x < n; x++) { const s = (y * n + x) * 4; if (asil[s + 3] < 128) continue; const d = Y + Math.floor(x / f); a[d]++; for (let c = 0; c < k; c++) v[d * k + c] += b[s + c]; } } for (let i = 0; i < m * m; i++) if (a[i]) for (let c = 0; c < k; c++) v[i * k + c] /= a[i] * 255; for (let i = 0; i < m * m; i++) a[i] /= f * f; return { v, a }; };
  const A = DUZEN.yaprak.boy, B = DUZEN.yaprakN.boy, K = DUZEN.yaprak.katman, renk = new Uint8Array(A * A * 4 * K), nor = new Uint8Array(B * B * 4 * K), doluluk = {};
  const bulanik = (h, a, n, R) => { let v = h.map((x, i) => x * a[i]), w = Float32Array.from(a); for (let t = 0; t < 2; t++) for (const [dx, dy] of [[1, 0], [0, 1]]) { const v2 = new Float32Array(n * n), w2 = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0, q = 0; for (let k = -R; k <= R; k++) { const X = x + dx * k, Y = y + dy * k; if (X < 0 || Y < 0 || X >= n || Y >= n) continue; s += v[Y * n + X]; q += w[Y * n + X]; } v2[y * n + x] = s / (2 * R + 1); w2[y * n + x] = q / (2 * R + 1); } v = v2; w = w2; } return v.map((x, i) => (w[i] > 1e-4 ? x / w[i] : 0)); };
  for (let k = 0; k < K; k++) {
    const kabuk = k > 9 && k < 14, s = new THREE.Scene(), cek = (kip) => { mal.uniforms.kip.value = kip; G.setRenderTarget(hed); G.clear(); G.render(s, kam0); return oku(hed, NN); }; let mal, g;
    if (kabuk) { mal = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'out vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: KABUK, uniforms: { tur: { value: k - 10 }, kip: { value: 0 } } }); g = new THREE.PlaneGeometry(2, 2); }
    else { const c = KUMELER[k](); g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(c.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(c.n, 3)); g.setAttribute('renk', new THREE.Float32BufferAttribute(c.c, 3)); g.setAttribute('tt', new THREE.Float32BufferAttribute(c.t, 3)); g.setIndex(c.i); mal = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: KUME_K, fragmentShader: KUME_P, uniforms: { kip: { value: 0 } }, side: THREE.DoubleSide }); }
    const m = new THREE.Mesh(g, mal); m.frustumCulled = false; s.add(m); const r = kucult(cek(0), NN, A, 3); let n, h;
    if (kabuk) { h = kucult(cek(1), NN, A, 1); n = { v: new Float32Array(B * B * 3) }; const f = A / B, H = (x, y) => h.v[((y + A) % A) * A + ((x + A) % A)]; for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) { const q = 5, dx = (H(x * f - 1, y * f) - H(x * f + 2, y * f)) * q, dy = (H(x * f, y * f - 1) - H(x * f, y * f + 2)) * q, l = Math.hypot(dx, dy, 1); n.v.set([dx / l / 2 + 0.5, dy / l / 2 + 0.5, 0], (y * B + x) * 3); } }
    else { const nb = cek(1), hb = cek(2); n = kucult(nb, NN, B, 3); h = kucult(hb, NN, A, 2); }
    const hh = kabuk ? h.v : Float32Array.from({ length: A * A }, (_, i) => h.v[i * 2]), b1 = bulanik(hh, r.a, A, kabuk ? 5 : 6), b2 = bulanik(hh, r.a, A, kabuk ? 14 : 20), ao = Float32Array.from(hh, (v, i) => sik(1 - Math.max(0, b1[i] - v) * 1.7 - Math.max(0, b2[i] - v) * 1.5, 0.25, 1));
    const rd = kabuk ? r.v : doldur(r.v, r.a, A, 3); let dol = 0; for (let i = 0; i < A * A; i++) { const q = kabuk ? 0.55 + 0.45 * ao[i] : 0.42 + 0.58 * ao[i]; for (let c = 0; c < 3; c++) renk[(k * A * A + i) * 4 + c] = Math.round(sik(rd[i * 3 + c] * q, 0, 1) * 255); renk[(k * A * A + i) * 4 + 3] = Math.round(r.a[i] * 255); dol += r.a[i]; } doluluk[k] = (dol / A / A).toFixed(2);
    const nd = kabuk ? n.v : doldur(n.v, n.a, B, 3), f = A / B; for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) { const i = y * B + x, o = (k * B * B + i) * 4, j = Math.floor(y * f) * A + Math.floor(x * f); let ga = 0, aa = 0; for (const q of [j, j + 1, j + A, j + A + 1]) { ga += (kabuk ? 0 : r.a[q] > 0.05 ? h.v[q * 2 + 1] : 0.8) / 4; aa += (r.a[q] > 0.05 ? ao[q] : 0.8) / 4; } nor[o] = Math.round(sik(nd[i * 3], 0, 1) * 255); nor[o + 1] = Math.round(sik(nd[i * 3 + 1], 0, 1) * 255); nor[o + 2] = Math.round(ga * 255); nor[o + 3] = Math.round((0.45 + 0.55 * aa) * 255); }
    g.dispose(); mal.dispose();
  }
  const agaclar = []; for (let t = 0; t < 10; t++) for (let c = 0; c < 2; c++) agaclar.push(agacKur(t, c, M.TUR_BOY[t])); const bin = paketle(agaclar), oz = agaclar.map((a, i) => ({ tur: M.TURLER[i >> 1], yakin: a.yakin.i.length / 3 + a.kart.length * 2, orta: a.orta.i.length / 3 + a.no * 2, govde: a.yakin.i.length / 3, yar: +a.yar.toFixed(2), boy: +a.boy.toFixed(2) }));
  // uzak görünümler
  const yd = M.katmanDokusu(renk.slice(), A, K, true, true), yn = M.katmanDokusu(nor.slice(), B, K, false, false); yd.anisotropy = yn.anisotropy = 8;
  const U = DUZEN.uzak.boy, V = DUZEN.uzakN.boy, S = 1024, h1 = rt(S), ur = new Uint8Array(U * U * 4 * 240), un = new Uint8Array(V * V * 4 * 240), biz = M.agacOku(bin.buffer), { ISIK } = await import('../../src/istanbul/motor/isik.ts');
  M.golgeYerTutucu();
  const uni = { ...ISIK, uMenzil: { value: new THREE.Vector4(1e6, 1e7, 1e8, 0) }, uMerkez: { value: new THREE.Vector3() }, uTur: { value: biz.map((a) => new THREE.Vector2(a.yar, a.boy)) }, uGolgeKip: { value: 0 }, uYaprak: { value: yd }, uYaprakN: { value: yn } }, mals = [0, 1].map((k) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: M.AG_KOSE, fragmentShader: M.AG_PARCA, uniforms: uni, defines: { PISIR: k }, side: THREE.DoubleSide }));
  for (let t = 0; t < 10; t++) {
    const a = biz[t * 2], g = M.agGeometri(a.yakin); g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array([0, 0, 0, 1]), 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array([t, 0, 0.5, 1]), 4)); g.instanceCount = 1; const m = new THREE.Mesh(g, mals[0]), s = new THREE.Scene(); m.frustumCulled = false; s.add(m);
    for (let e = 0; e < 3; e++) for (let y = 0; y < 8; y++) {
      const E = (DUZEN.yukselti[e] * PI) / 180, W = (y * PI) / 4, d = [Math.sin(W) * Math.cos(E), Math.sin(E), Math.cos(W) * Math.cos(E)], hy = a.boy * 0.5 * Math.cos(E) + a.yar * Math.sin(E), k = new THREE.OrthographicCamera(-a.yar, a.yar, hy, -hy, 1, 200); k.position.set(d[0] * 100, a.boy / 2 + d[1] * 100, d[2] * 100); k.lookAt(0, a.boy / 2, 0);
      const cek = (i) => { m.material = mals[i]; G.setRenderTarget(h1); G.clear(); G.render(s, k); return oku(h1, S); }, cb = cek(0), nb = cek(1), L = (t * 24 + e * 8 + y), c = kucult(cb, S, U, 3), cd = doldur(c.v, c.a, U, 3), n = kucult(nb, S, V, 4, cb), nd = doldur(n.v, n.a, V, 4);
      // ince ayrıntı: yukarı bakan yapraklar komşusundan açık, alta bakanlar koyu (gök ışığı hep yukarıdan gelir)
      const ny = kucult(nb, S, U, 4, cb), dY = Float32Array.from({ length: U * U }, (_, i) => ny.v[i * 4 + 1] * 0.7 + ny.v[i * 4 + 3] * 0.6), bl = bulanik(dY, ny.a, U, 5); for (let i = 0; i < U * U; i++) if (ny.a[i] > 0.02) { const f = sik(1 + (dY[i] - bl[i]) * 1.5, 0.55, 1.5); for (let j = 0; j < 3; j++) cd[i * 3 + j] *= f; }
      for (let i = 0; i < U * U; i++) { for (let j = 0; j < 3; j++) ur[(L * U * U + i) * 4 + j] = Math.round(Math.pow(sik(cd[i * 3 + j], 0, 1), 1 / 2.2) * 255); ur[(L * U * U + i) * 4 + 3] = Math.round(c.a[i] * 255); } for (let i = 0; i < V * V * 4; i++) un[L * V * V * 4 + i] = Math.round(sik(nd[i], 0, 1) * 255);
    }
    g.dispose();
  }
  return { bin: b64(bin), renk: b64(renk), nor: b64(nor), ur: b64(ur), un: b64(un), oz, doluluk, D: DUZEN };
}

// ================================================================ 4) Node: paketle, çalıştır, sıkıştır
async function dugum() {
  const { createRequire } = await import('node:module'), { mkdirSync, writeFileSync, statSync } = await import('node:fs'), { fileURLToPath } = await import('node:url'), esbuild = await import('esbuild'), kok = fileURLToPath(new URL('../../', import.meta.url)); process.chdir(kok);
  const iste = createRequire(new URL('../../.yerel-arac/package.json', import.meta.url)), { chromium } = iste('playwright'), sharp = iste('sharp'), t0 = Date.now();
  const js = (await esbuild.build({ entryPoints: ['scripts/istanbul/agac.mjs'], bundle: true, format: 'iife', write: false, target: 'es2022', platform: 'browser', external: ['node:*', 'esbuild'], logLevel: 'error' })).outputFiles[0].text;
  const t = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), p = await t.newPage(); p.on('pageerror', (e) => console.log('HATA', e.message)); p.on('console', (m) => m.type() !== 'log' && console.log('konsol', m.text().slice(0, 1500)));
  await p.route('http://agac.test/**', (r) => r.fulfill({ contentType: 'text/html', body: `<!doctype html><meta charset=utf-8><body><script>window.AGAC_URET=1;${js.replace(/<\/script/g, '<\\/script')}</script>` })); await p.goto('http://agac.test/'); const s = await p.evaluate(() => window.agacUret()); await t.close();
  const al = (k) => new Uint8Array(Buffer.from(s[k], 'base64')), D = s.D; mkdirSync('varliklar', { recursive: true }); mkdirSync('.yerel-arac/inceleme', { recursive: true }); writeFileSync('varliklar/agac.bin', al('bin'));
  /** Katmanları ızgaraya dizer: renk (3 kanal) ya da tek kanallar yan yana dört çeyrek */
  const izgara = (v, { boy, katman, sutun }, kan) => { const sat = Math.ceil(katman / sutun), W = sutun * boy, H = sat * boy, dort = kan === 'dort', gen = dort ? W * 2 : W, o = Buffer.alloc(gen * (dort ? H * 2 : H) * (kan === 'renk' ? 3 : 1)); for (let k = 0; k < katman; k++) for (let y = 0; y < boy; y++) for (let x = 0; x < boy; x++) { const i = (k * boy * boy + y * boy + x) * 4, X = (k % sutun) * boy + x, Y = Math.floor(k / sutun) * boy + y; if (kan === 'renk') for (let c = 0; c < 3; c++) o[(Y * gen + X) * 3 + c] = v[i + c]; else if (dort) for (let c = 0; c < 4; c++) o[(Y + (c >> 1) * H) * gen + X + (c & 1) * W] = v[i + c]; else o[Y * gen + X] = v[i + 3]; } return sharp(o, { raw: { width: gen, height: dort ? H * 2 : H, channels: kan === 'renk' ? 3 : 1 } }); };
  const yaz = async (ad, r, q) => { await r.webp({ quality: q, effort: 6, smartSubsample: true }).toFile(`varliklar/${ad}.webp`); };
  await yaz('agac-yaprak', izgara(al('renk'), D.yaprak, 'renk'), 70); await yaz('agac-yaprak-a', izgara(al('renk'), D.yaprak, 'alfa'), 62); await yaz('agac-yaprak-n', izgara(al('nor'), D.yaprakN, 'dort'), 66); await yaz('agac-uzak', izgara(al('ur'), D.uzak, 'renk'), 66); await yaz('agac-uzak-a', izgara(al('ur'), D.uzak, 'alfa'), 58); await yaz('agac-uzak-n', izgara(al('un'), D.uzakN, 'dort'), 68);
  let top = 0; for (const a of ['agac.bin', ...['yaprak', 'yaprak-a', 'yaprak-n', 'uzak', 'uzak-a', 'uzak-n'].map((x) => `agac-${x}.webp`)]) { const b = statSync(`varliklar/${a}`).size; top += b; console.log(a.padEnd(20), (b / 1024).toFixed(0), 'KB'); }
  console.table(s.oz); console.log('küme doluluğu', JSON.stringify(s.doluluk)); console.log('toplam', (top / 1048576).toFixed(2), 'MB,', ((Date.now() - t0) / 1000).toFixed(1), 'sn');
}
if (typeof window !== 'undefined') window.agacUret = tarayici; else dugum().catch((e) => { console.error(e); process.exit(1); });
