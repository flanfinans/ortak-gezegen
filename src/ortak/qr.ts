/** Küçük QR kod üreteci (bayt kipi, M düzeyi hata düzeltme, 1–10. sürüm: en çok 213 bayt). Dışarıya bağlı değildir. */
const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
const carp = (a: number, b: number) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
/** M düzeyi: [blok başına düzeltme baytı, 1. tür blok sayısı, veri baytı, 2. tür blok sayısı] (2. tür bir bayt uzun) */
const BLOK = [[], [10, 1, 16, 0], [16, 1, 28, 0], [26, 1, 44, 0], [18, 2, 32, 0], [24, 2, 43, 0], [16, 4, 27, 0], [18, 4, 31, 0], [22, 2, 38, 2], [22, 3, 36, 2], [26, 4, 43, 1]];
const HIZA = [[], [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
function duzeltme(veri: number[], n: number) {
  let g = [1]; for (let i = 0; i < n; i++) { const y = new Array(g.length + 1).fill(0); g.forEach((c, k) => { y[k] ^= c; y[k + 1] ^= carp(c, EXP[i]); }); g = y; }
  const r = [...veri, ...new Array(n).fill(0)]; for (let i = 0; i < veri.length; i++) { const c = r[i]; if (c) g.forEach((q, k) => { r[i + k] ^= carp(q, c); }); } return r.slice(veri.length);
}
const bch = (v: number, bolen: number, n: number) => { let r = v << n; for (let i = 31 - Math.clz32(r); i >= n; i = 31 - Math.clz32(r)) r ^= bolen << (i - n); return (v << n) | r; };
/** Kare kare dolu/boş; kenar boşluğu yoktur (çizen 4 kare bırakır) */
export function qrUret(metin: string): boolean[][] {
  const bayt = [...new TextEncoder().encode(metin)]; let s = 1; const kap = (v: number) => BLOK[v][1] * BLOK[v][2] + BLOK[v][3] * (BLOK[v][2] + 1);
  while (s <= 10 && 4 + (s < 10 ? 8 : 16) + bayt.length * 8 > kap(s) * 8) s++; if (s > 10) throw new Error('QR için metin çok uzun');
  const bit: number[] = [], yaz = (v: number, n: number) => { for (let i = n - 1; i >= 0; i--) bit.push((v >> i) & 1); };
  yaz(4, 4); yaz(bayt.length, s < 10 ? 8 : 16); for (const b of bayt) yaz(b, 8); const T = kap(s) * 8; for (let i = 0; i < 4 && bit.length < T; i++) bit.push(0); while (bit.length % 8) bit.push(0);
  const veri: number[] = []; for (let i = 0; i < bit.length; i += 8) veri.push(parseInt(bit.slice(i, i + 8).join(''), 2)); for (let i = 0; veri.length < kap(s); i++) veri.push(i % 2 ? 17 : 236);
  const [ec, n1, k1, n2] = BLOK[s], bl: number[][] = [], du: number[][] = []; for (let i = 0, o = 0; i < n1 + n2; i++) { const k = k1 + (i < n1 ? 0 : 1); bl.push(veri.slice(o, o + k)); du.push(duzeltme(bl[i], ec)); o += k; }
  const akis: number[] = []; for (let i = 0; i <= k1; i++) for (const b of bl) if (i < b.length) akis.push(b[i]); for (let i = 0; i < ec; i++) for (const b of du) akis.push(b[i]);
  const N = 17 + 4 * s, m: (boolean | null)[][] = Array.from({ length: N }, () => new Array(N).fill(null)), sabit = Array.from({ length: N }, () => new Uint8Array(N)), koy = (x: number, y: number, v: boolean) => { if (x >= 0 && y >= 0 && x < N && y < N) { m[y][x] = v; sabit[y][x] = 1; } };
  for (const [cx, cy] of [[3, 3], [N - 4, 3], [3, N - 4]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const u = Math.max(Math.abs(x), Math.abs(y)); koy(cx + x, cy + y, u !== 2 && u !== 4); }
  for (const y of HIZA[s]) for (const x of HIZA[s]) if (!sabit[y][x]) for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) koy(x + a, y + b, Math.max(Math.abs(a), Math.abs(b)) !== 1);
  for (let i = 8; i < N - 8; i++) { if (!sabit[6][i]) koy(i, 6, i % 2 === 0); if (!sabit[i][6]) koy(6, i, i % 2 === 0); }
  const bicim = (mask: number) => { const f = bch(mask, 0x537, 10) ^ 0x5412, b = (i: number) => ((f >> i) & 1) === 1; for (let i = 0; i < 6; i++) koy(8, i, b(i)); koy(8, 7, b(6)); koy(8, 8, b(7)); koy(7, 8, b(8)); for (let i = 9; i < 15; i++) koy(14 - i, 8, b(i)); for (let i = 0; i < 8; i++) koy(N - 1 - i, 8, b(i)); for (let i = 8; i < 15; i++) koy(8, N - 15 + i, b(i)); koy(8, N - 8, true); };
  bicim(0); if (s >= 7) { const v = bch(s, 0x1f25, 12); for (let i = 0; i < 18; i++) { const b = ((v >> i) & 1) === 1, a = N - 11 + (i % 3), c = Math.floor(i / 3); koy(a, c, b); koy(c, a, b); } }
  let k = 0; for (let sag = N - 1; sag >= 1; sag -= 2) { if (sag === 6) sag = 5; for (let d = 0; d < N; d++) for (let j = 0; j < 2; j++) { const x = sag - j, y = (sag + 1) & 2 ? d : N - 1 - d; if (sabit[y][x]) continue; m[y][x] = k < akis.length * 8 && ((akis[k >> 3] >> (7 - (k & 7))) & 1) === 1; k++; } }
  const MASKE: ((x: number, y: number) => boolean)[] = [(x, y) => (x + y) % 2 === 0, (_x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0, (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0];
  const uygula = (i: number) => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!sabit[y][x] && MASKE[i](x, y)) m[y][x] = !m[y][x]; };
  const ceza = () => { let c = 0, dolu = 0; const satir = (al: (i: number) => boolean) => { let u = 0, son = false; let g = ''; for (let i = 0; i < N; i++) { const v = al(i); g += v ? 1 : 0; if (i && v === son) { u++; if (u === 5) c += 3; else if (u > 5) c++; } else { u = 1; son = v; } } for (const d of ['10111010000', '00001011101']) for (let i = g.indexOf(d); i >= 0; i = g.indexOf(d, i + 1)) c += 40; };
    for (let i = 0; i < N; i++) { satir((x) => m[i][x]!); satir((y) => m[y][i]!); } for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { if (m[y][x]) dolu++; if (x && y && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x] && m[y][x] === m[y - 1][x - 1]) c += 3; } return c + Math.floor(Math.abs((dolu * 20) / (N * N) - 10)) * 10; };
  let en = 0, enAz = Infinity; for (let i = 0; i < 8; i++) { uygula(i); bicim(i); const c = ceza(); if (c < enAz) { enAz = c; en = i; } uygula(i); } uygula(en); bicim(en); return m as boolean[][];
}
/** Kareleri tek SVG yoluna çevirir (kenar boşluğu dahil, görüş kutusu: 0 0 n n) */
export function qrYolu(metin: string, kenar = 4): { n: number; yol: string } { const m = qrUret(metin); let yol = ''; m.forEach((s, y) => { for (let x = 0; x < s.length; x++) if (s[x]) { let u = 1; while (s[x + u]) u++; yol += `M${x + kenar} ${y + kenar}h${u}v1h-${u}z`; x += u; } }); return { n: m.length + kenar * 2, yol }; }
