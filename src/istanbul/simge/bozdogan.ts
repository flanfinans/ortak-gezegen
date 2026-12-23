/** Bozdoğan (Valens) Kemeri: OSM çizgisi boyunca iki katlı kemer dizisi; üst kot düz, ayaklar araziye iner */
import type { Kurucu, Simge } from '../motor/kurucu';
import { Ag, sec, type N2, type N3 } from './yardimci-tarihi';

const HAT: N2[] = [[-277, -188], [-188, -127], [-100.5, -66], [-16, -6], [21.5, 20], [69, 53], [120, 89], [144.5, 109], [205, 154]];
const UST = 24, ORTA = 12, DIP = -9, D = 3; // kotlar ve yarı kalınlık
const sac = (i: number) => { const a = Math.sin(i * 91.7 + 3.1) * 43758.5453; return a - Math.floor(a); };
const TON = ['#a99a81', '#b3a48b', '#a1937c', '#b8aa92'];

/** Bir göz: kemer yüzü ve iç eğrisi; ayak: sağdaki ayak. x0..x1 göz merkez aralığı */
function goz(g: Ag, x: number, w: number, a: number, y0: number, ys: number, y1: number, d: number, n: number, sivri: boolean, birlesik: boolean) {
  const e: N2[] = Array.from({ length: n + 1 }, (_, i) => { const f = Math.PI * (1 - i / n), X = Math.cos(f) * a; return [X, ys + (sivri ? a * 1.18 * Math.sin(Math.acos(Math.min(1, Math.abs(X) / a))) ** 0.82 : Math.sin(f) * a)]; });
  for (const s of [1, -1]) { const q = (X: number, Y: number): N3 => [x + X, Y, s * d], don = (p: N3[]) => (s > 0 ? g.dort(p[0], p[1], p[2], p[3]) : g.dort(p[1], p[0], p[3], p[2]));
    for (let i = 0; i < n; i++) don([q(e[i][0], e[i][1]), q(e[i + 1][0], e[i + 1][1]), q(e[i + 1][0], y1), q(e[i][0], y1)]);
    const sag = birlesik ? w - a : w / 2; if (!birlesik) don([q(-w / 2, y0), q(-a, y0), q(-a, y1), q(-w / 2, y1)]); don([q(a, y0), q(sag, y0), q(sag, y1), q(a, y1)]);
    g.dort([x + s * a, y0, -s * d], [x + s * a, y0, s * d], [x + s * a, ys, s * d], [x + s * a, ys, -s * d]); }
  for (let i = 0; i < n; i++) g.dort([x + e[i + 1][0], e[i + 1][1], d], [x + e[i][0], e[i][1], d], [x + e[i][0], e[i][1], -d], [x + e[i + 1][0], e[i + 1][1], -d]);
}
function kur(k: Kurucu) {
  const L = k.lod; let no = 0;
  for (let s = 0; s < HAT.length - 1; s++) {
    const [x0, z0] = HAT[s], [x1, z1] = HAT[s + 1], b = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(b / sec(k, 6.3, 6.3, 17))), w = b / n;
    k.icinde([(x0 + x1) / 2, 0, (z0 + z1) / 2], Math.atan2(-(z1 - z0), x1 - x0), () => {
      const alt = TON.map(() => new Ag()), us = TON.map(() => new Ag()), a = w * 0.33;
      for (let i = 0; i < n; i++, no++) {
        const x = (i + 0.5) * w - b / 2, t = Math.floor(sac(no) * 4), sivri = no > 44 && no < 51 && L < 2;
        if (L === 2) { goz(us[t], x, w, w * 0.31, DIP, 15, UST, D, 1, false, true); continue; }
        goz(alt[t], x, w, a, DIP, 7, ORTA, D + 0.25, sec(k, 9, 3, 1), sivri, L > 0); goz(us[(t + 1) % 4], x, w, a * 1.02, ORTA, 17.2, UST - (L ? 0 : 0.5), D - 0.25, sec(k, 9, 3, 1), sivri, L > 0);
        if (!L) { // alt kat ayak payandaları, üst sıra taşları yer yer eksik
          const y = 6.4 + sac(no + 9) * 0.5; for (const f of [-1, 1]) k.kutu(w * 0.3, y - DIP, 0.7, 'tas', x + w / 2, DIP, f * (D + 0.55), 0, TON[(t + 2) % 4]);
          for (const f of [-1, 1]) k.kutu(w * 0.36, 0.35, 0.3, 'tas', x + w / 2, 17, f * (D - 0.22), 0, '#beb19a');
          for (let j = 0; j < 3; j++) k.kutu(w / 3 - 0.06, 0.55 + sac(no * 3 + j) * 0.55, 2 * D - 0.5, 'tas', x + (j - 1) * (w / 3), UST - 0.55, 0, 0, TON[(t + j) % 4]);
        }
      }
      alt.forEach((g, i) => g.koy(k, 'tas', TON[i])); us.forEach((g, i) => g.koy(k, 'tas', TON[i]));
      const kus = (y: number, d: number, h: number) => { for (const f of [-1, 1]) k.kutu(b, h, 0.4, 'tas', 0, y, f * d, 0, '#beb19a'); };
      if (!L) { kus(ORTA - 0.25, D + 0.25, 0.55); }
      const c = new Ag(); c.dort([-b / 2, ORTA, D + 0.25], [b / 2, ORTA, D + 0.25], [b / 2, ORTA, -D - 0.25], [-b / 2, ORTA, -D - 0.25]); if (L) c.dort([-b / 2, UST, D], [b / 2, UST, D], [b / 2, UST, -D], [-b / 2, UST, -D]); if (L < 2 || c.i.length) c.koy(k, 'tas', '#a89a82');
    });
  }
  for (const [x, z] of [HAT[0], HAT[HAT.length - 1]]) k.icinde([x, 0, z], -0.6, () => k.kutu(2.4, UST - DIP - 0.3, 2 * D + 0.9, 'tas', 0, DIP, 0, 0, TON[1])); // uç duvarlar
}
export const BOZDOGAN: Simge = { id: 'bozdogan-kemeri', yaricap: 340, yukseklik: 24, duzluk: 0, kur };
