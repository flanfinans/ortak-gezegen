/**
 * Göztepe'nin sınırı: harita resmî mahalle sınırını kullanır, orada Göztepe Parkı ve çevresi Caddebostan Mahallesi'ne düşer; halk arasında orası Göztepe'dir.
 * Bağdat Caddesi, Vezir, Gelengül, Ressam Vecihi Bereketoğlu ve Plajyolu sokakları, Mehtap Sokağı'nın güney sırası ve parkın batı kenarı arasındaki alan Göztepe'ye geçer.
 *   node scripts/istanbul/sinir-goztepe.mjs [--yaz]   (paketle.mjs ve dunya.mjs'den sonra; ardından mini.mjs ve komsular.mjs)
 * Değişenler: varliklar/{genel,p-45-36,p-46-36,b-11-9,dunya}.bin, semtler.json'da Caddebostan'ın etiket yeri. İkinci kez çalışırsa bir şey yapmaz.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { kapla } from './ikili.mjs';
import { icinde } from './ortak.mjs';
/** Resmî sınırdaki iki uç: ilk ve son nokta */
export const EK = [3625, 8074, 3557, 8161, 3495, 8280, 3492, 8405, 3418, 8584, 3517, 8640, 3625, 8672, 3690, 8712, 3782, 8747, 3920, 8772, 4037, 8812, 4035, 8715, 4041, 8685, 4056, 8644, 3949, 8623, 3819, 8601, 3841, 8511, 3874, 8443, 3933, 8450, 3974, 8391, 4012, 8337, 3975, 8311, 3820, 8198];
/** Dolgu için kapalı çokgen (ortak sınır boyunca kapanır) */
const ALAN = [...EK, 3698, 8120]; export const goztepeEk = (x, z) => icinde(ALAN, x, z);
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const T = { u1: Uint8Array, i1: Int8Array, u2: Uint16Array, i2: Int16Array, u4: Uint32Array, i4: Int32Array, f4: Float32Array }, V = 'varliklar/', yaz = process.argv.includes('--yaz');
  const ac = (ad) => { const h = gunzipSync(readFileSync(V + ad)), b = h.buffer.slice(h.byteOffset, h.byteOffset + h.byteLength), n = new DataView(b).getUint32(0, true), j = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), o = (4 + n + 3) & ~3, d = {}; for (const [k, [t, y, a]] of Object.entries(j._)) d[k] = new T[t](b, o + y, a).slice(); delete j._; return { b: j, d }; };
  const kaydet = (ad, { b, d }) => { if (yaz) writeFileSync(V + ad, kapla(b, d)); };
  const g = ac('genel.bin'), C = g.b.semt.indexOf('caddebostan'), G = g.b.semt.indexOf('goztepe'), D0 = { x: -88000, z: -64000 };
  // —— 62,5 m'lik semt ızgarası
  let n = 0; for (let j = 0; j < g.b.iz; j++) for (let i = 0; i < g.b.ix; i++) { const k = j * g.b.ix + i; if (g.d.id[k] === C + 1 && goztepeEk(D0.x + i * 62.5, D0.z + j * 62.5)) { g.d.id[k] = G + 1; n++; } }
  if (!n) { console.log('sınır zaten düzeltilmiş'); process.exit(0); }
  // —— sınır çizgisi: ortak sınırın parkın kuzeyindeki parçası yerine yeni çizgi
  { const l = []; let k = 0, bul = 0; for (let i = 0; i < g.d.sn.length; i++) { let x = 0, z = 0; const p = []; for (let q = 0; q < g.d.sn[i]; q++, k += 2) { x += g.d.sg[k]; z += g.d.sg[k + 1]; p.push(x / 4, z / 4); } if (g.d.sa[i] === C && g.d.sb[i] === G) { bul++; let a = -1; for (let q = 0; q < p.length; q += 2) if (Math.hypot(p[q] - 3820, p[q + 1] - 8198) < 4) a = q; if (a < 4) throw new Error('ortak sınır beklenen biçimde değil'); const son = p.slice(a); let on = p.slice(0, a); while (on.length > 2 && on[on.length - 2] > EK[0]) on = on.slice(0, -2); l.push({ p: [...on, ...EK, ...son.slice(2)], a: C, b: G }); } else l.push({ p, a: g.d.sa[i], b: g.d.sb[i] }); }
    if (bul !== 1) throw new Error(`ortak sınır ${bul} parça`); const sg = []; for (const { p } of l) { let px = 0, pz = 0; for (let q = 0; q < p.length; q += 2) { const x = Math.round(p[q] * 4), z = Math.round(p[q + 1] * 4); sg.push(x - px, z - pz); px = x; pz = z; } }
    g.d.sn = Uint16Array.from(l, (q) => q.p.length / 2); g.d.sg = Int32Array.from(sg); g.d.sa = Uint16Array.from(l, (q) => q.a); g.d.sb = Uint16Array.from(l, (q) => q.b); }
  // —— binalar: alanda kalanlar Göztepe'nin; Caddebostan'ın orada kalan otelleri kendi sınırındaki başka binalara taşınır
  const P = ['p-45-36.bin', 'p-46-36.bin'].map((ad, q) => ({ ad, x0: 2000 + q * 2000, z0: 8000, ...ac(ad) })), bina = []; let gecen = 0; const bos = [];
  for (const p of P) { const { d, b } = p, si = (s) => { let i = b.semt.indexOf(s); if (i < 0) i = b.semt.push(s) - 1; return i; }; let k = 0; const gi = si(G), ci = b.semt.indexOf(C);
    for (let i = 0; i < d.bn.length; i++) { const nk = d.bn[i], pts = []; let x = 0, z = 0; for (let q = 0; q < nk; q++, k += 2) { x += d.bg[k]; z += d.bg[k + 1]; pts.push(p.x0 + x / 15, p.z0 + z / 15); } if (d.bsm[i] !== ci) continue; let mx = 0, mz = 0; for (let q = 0; q < pts.length; q += 2) { mx += pts[q] / nk; mz += pts[q + 1] / nk; } const no = (d.bf[i] >> 1) & 15, ic = goztepeEk(mx, mz);
      if (ic) { d.bsm[i] = gi; gecen++; if (no) { d.bf[i] &= ~30; d.bt[i] = 1; bos.push({ no, mx, mz }); } } else bina.push({ p, i, mx, mz, no, uz: d.bf[i] & 1, h: d.bh[i] / 32, tarz: d.bt[i] & 15, k0: k - nk * 2, nk }); } }
  const B = ac('b-11-9.bin'), bx0 = -88000 + 11 * 8000, bz0 = -64000 + 9 * 8000, kutu = (x, z) => { let e = -1, m = 12; for (let i = 0; i < B.d.kt.length / 4; i++) { const u = Math.hypot(bx0 + 4000 + B.d.k[i * 2] / 8 - x, bz0 + 4000 + B.d.k[i * 2 + 1] / 8 - z); if (u < m) { m = u; e = i; } } return e; };
  const kalan = bina.filter((q) => q.no), ot = g.d.ot;
  for (const { no, mx, mz } of bos) {
    const aday = bina.filter((q) => !q.no && q.uz && q.h > 11 && q.h < 40 && q.nk <= 8 && kalan.every((o) => Math.hypot(o.mx - q.mx, o.mz - q.mz) > 110)).map((q) => ({ q, t: kutu(q.mx, q.mz) })).filter(({ t }) => t >= 0 && B.d.kw[t * 4] >= 26 && B.d.kw[t * 4 + 1] >= 20 && !B.d.kt[t * 4 + 1]).sort((a, c) => Math.hypot(a.q.mx - 4260, a.q.mz - 8650) - Math.hypot(c.q.mx - 4260, c.q.mz - 8650))[0]; if (!aday) throw new Error('otele yer yok');
    const { q, t } = aday, d = q.p.d, h = Math.max(q.h + 3, 20), e = kutu(mx, mz); q.no = no; kalan.push(q); d.bf[q.i] |= no << 1; d.bt[q.i] = 10; d.bh[q.i] = Math.round(h * 32);
    if (e >= 0) { B.d.kt[e * 4] = 1; B.d.kt[e * 4 + 1] = 0; } else throw new Error('uzak bina yok'); B.d.kt[t * 4] = 10; B.d.kt[t * 4 + 1] = no; B.d.kw[t * 4 + 3] = 0; B.d.kh[t * 2 + 1] = Math.round(h * 32);
    let kose = q.k0; for (let s = 0; s < q.nk; s++, kose += 2) if (d.bw[kose / 2] === 2) d.bw[kose / 2] = 1;
    for (let i = 0; i < ot.length; i += 9) if (ot[i] === C && ot[i + 1] === no - 1) ot.set([C, no - 1, bx0 + 4000 + B.d.k[t * 2] / 8, bz0 + 4000 + B.d.k[t * 2 + 1] / 8, B.d.kh[t * 2] / 32, h, B.d.kw[t * 4] / 2, B.d.kw[t * 4 + 1] / 2, (B.d.kw[t * 4 + 2] / 255) * Math.PI], i);
    console.log(`Caddebostan ${no}. bina: ${Math.round(mx)},${Math.round(mz)} → ${Math.round(q.mx)},${Math.round(q.mz)}`);
  }
  // —— ortak sahnedeki maket
  const M = ac('dunya.bin'), O = M.b.o, N = M.b.n2; let m = 0; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (M.d.semt[j * N + i] === C + 1 && goztepeEk(O.x - O.r + ((i + 0.5) / N) * O.r * 2, O.z - O.r + ((j + 0.5) / N) * O.r * 2)) { M.d.semt[j * N + i] = G + 1; m++; } for (let i = 0; i < M.d.bs.length; i++) if (M.d.bs[i] === C + 1 && goztepeEk(O.x + (M.d.bx[i * 2] / 32767) * O.r, O.z + (M.d.bx[i * 2 + 1] / 32767) * O.r)) M.d.bs[i] = G + 1;
  // —— Caddebostan'ın adı kendi sınırının ortasına
  const Y = 'src/ortak/istanbul/semtler.json', s = readFileSync(Y, 'utf8'), y = s.replace(/("id":"caddebostan".*?)"x":-?\d+,"z":-?\d+/, '$1"x":4240,"z":8640'); if (y === s) throw new Error('semtler.json'); if (yaz) writeFileSync(Y, y);
  kaydet('genel.bin', g); for (const p of P) kaydet(p.ad, p); kaydet('b-11-9.bin', B); kaydet('dunya.bin', M);
  console.log({ izgara: n, gecenBina: gecen, tasinanOtel: bos.length, maket: m, yazildi: yaz });
}
