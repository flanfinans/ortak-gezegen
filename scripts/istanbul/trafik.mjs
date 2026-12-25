/**
 * Saatlik olağan trafik: `node scripts/istanbul/trafik.mjs <ozet.txt>` → varliklar/trafik.bin
 * Kaynak: İBB Açık Veri Portalı, "Saatlik Trafik Yoğunluk Veri Seti", Kasım 2024 (data.ibb.gov.tr), Atıf 4.0 (CC BY 4.0).
 * Özet dosyası CSV'den çıkarılır (satır: DATE_TIME, GEOHASH, AVERAGE_SPEED, NUMBER_OF_VEHICLES):
 *   her geohash hücresi ve 96 dilim için (0 Pzt–Per, 1 Cuma, 2 Cumartesi, 3 Pazar × 24 saat) ortalama hız ve araç sayısı.
 *   hız = hücrenin boş yol hızına oranı, 8 basamak (0,2 → 1); yoğunluk = hücrenin kendi en kalabalık dilimine oranı, 8 basamak (0 → 1).
 *   Biçim: boşlukla ayrılmış "<geohash6><96 harf>"; harfin sırası (A–Z a–z 0–9 - _) = hız × 8 + yoğunluk.
 */
import { readFileSync, writeFileSync } from 'node:fs'; import { kapla } from './ikili.mjs';
const HARF = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', T32 = '0123456789bcdefghjkmnpqrstuvwxyz';
const l = readFileSync(process.argv[2], 'utf8').trim().split(' ').map((s) => {
  if (!/^[0-9a-z]{6}[A-Za-z0-9_-]{96}$/.test(s)) throw new Error(`bozuk satır: ${s.slice(0, 12)}`);
  let b = 0, e = 0, ust = true; for (const c of s.slice(0, 6)) { const v = T32.indexOf(c); for (let k = 4; k >= 0; k--) { const q = (v >> k) & 1; if (ust) b = b * 2 + q; else e = e * 2 + q; ust = !ust; } }
  return { b, e, v: [...s.slice(6)].map((c) => HARF.indexOf(c)) };
}).sort((a, b) => a.e - b.e || a.b - b.b);
const v = kapla({ kaynak: 'İBB Açık Veri Portalı, Saatlik Trafik Yoğunluk Veri Seti, Kasım 2024, CC BY 4.0', n: l.length }, { b: Uint16Array.from(l, (q) => q.b), e: Uint16Array.from(l, (q) => q.e), v: Uint8Array.from(l.flatMap((q) => q.v)) });
writeFileSync('varliklar/trafik.bin', v); console.log('trafik.bin', l.length, 'hücre', Math.round(v.length / 1000), 'KB');
