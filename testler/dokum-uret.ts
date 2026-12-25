/** Test yardımcısı: verilen oyun sırasına uyan geçerli maç dökümü üretir. r(n): 0…n-1 tam sayı. */
import { TUR_PUANLARI, UC_DOUBLE, UC_TRIPLE, enAzOk, type Dokum, type Firsat, type MacBasi, type OzelAtis } from '../src/ortak/istanbul/dokum';
export * from '../src/ortak/istanbul/kurallar';
const NORMAL = [26, 41, 45, 60, 60, 81, 85, 95, 100, 100, 121, 140, 180, 0];
export function dokumUret(oyunlar: number[], r: (n: number) => number, ek: { f?: Firsat[]; i?: Dokum['i']; m?: MacBasi; ozel?: boolean; ucuz?: boolean } = {}): Dokum {
  const l = oyunlar.map((k, i) => {
    const bas = (i % 2) + 1, bitis = [2, 20, 32, 36, 40, 40, 50, 60, 81, 100, 121, 170][ek.ucuz ? 7 : r(12)], az = enAzOk(bitis), ok = ek.ucuz ? 3 : az + r(4 - az);
    const kaz: number[] = []; let kalan = 501 - bitis;
    while (kalan > 0) { const p = ek.ucuz ? 60 : NORMAL[r(NORMAL.length)]; if (kalan - p === 0 || (kalan - p > 0 && kaz.length < 60)) { kaz.push(p); kalan -= p; } else if (kalan <= 60) { kaz.push(kalan); kalan = 0; } else if (kaz.length >= 60) { kaz.push(60); kalan -= 60; } else if (TUR_PUANLARI.has(kalan)) { kaz.push(kalan); kalan = 0; } }
    kaz.push(bitis);
    const yen: number[] = []; let y = 501; const n = kaz.length - (bas === k ? 1 : 0);
    while (yen.length < n) { const p = NORMAL[r(4)]; if (y - p >= 2) { yen.push(p); y -= p; } else yen.push(0); }
    const t: number[] = []; for (let a = 0; a < kaz.length; a++) { if (bas === k) { t.push(kaz[a]); if (a < n) t.push(yen[a]); } else { t.push(yen[a]); t.push(kaz[a]); } }
    return [bas, ok, ...t];
  });
  const x: OzelAtis[] = []; if (ek.ozel) l.forEach((o, i) => o.slice(2).forEach((p, j, t) => { if (r(6) || (j === t.length - 1 && o[1] < 3)) return; if (UC_TRIPLE.has(p)) x.push([i, j, 't']); else if (UC_DOUBLE.has(p)) x.push([i, j, 'd']); }));
  return { s: 1, p: 501, l, ...(ek.m ? { m: ek.m } : {}), ...(x.length ? { x } : {}), ...(ek.f ? { f: ek.f } : {}), ...(ek.i ? { i: ek.i } : {}) };
}
