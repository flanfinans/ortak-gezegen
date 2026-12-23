/** Kuruçeşme açığındaki Galatasaray Adası: ahşap güverte, havuzlar, camlı pavyonlar, şemsiyeler (özgün, sadeleştirilmiş yorum) */
import type { Kurucu, Simge } from '../motor/kurucu';
const kur = (k: Kurucu) => {
  const L = k.lod, agac = (x: number, z: number, r: number) => { k.silindir(0.22, 0.16, 2.6, 'ahsap', x, 1.3, z, 6, '#6b5139'); k.kubbe(r, r * 1.25, 'cim', x, 3, z, 10, '#5f7f42'); };
  k.cokgen([[-75, -14], [-66, -20], [75, -20], [75, 0], [66, 4], [66, 20], [-70, 20], [-75, 14]], 3.3, 'tas', -2, '#b9ae9b');
  k.kutu(134, 0.14, 35, 'ahsap', -3, 1.3, 0, 0, '#b08a60'); k.kutu(30, 0.1, 24, 'zemin', 34, 1.42, 1, 0, '#d8cdb9');
  // havuzlar: açık renk çerçeve ve su
  for (const [x, z, w, d] of [[-34, 4, 34, 13], [18, 8, 16, 9]]) { k.kutu(w + 2.4, 0.3, d + 2.4, 'mermer', x, 1.4, z, 0, '#ece6da'); k.kutu(w, 0.06, d, 'su', x, 1.68, z, 0, '#4fb6cc'); }
  // pavyonlar
  const pav = (x: number, z: number, w: number, d: number, kat: number) => { for (let i = 0; i < kat; i++) { const y = 1.4 + i * 3.7, s = i ? 0.82 : 1; k.kutu(w * s, 3.3, d * s, L === 2 ? 'boya' : 'cam', x, y, z, 0, L === 2 ? '#8d9aa0' : undefined); k.kutu(w * s + 3, 0.4, d * s + 3, 'boya', x, y + 3.3, z, 0, '#f1ece2'); if (L < 2) for (let a = 0; a <= Math.round((w * s) / 4); a++) for (const e of [-1, 1]) k.kutu(0.24, 3.3, 0.24, 'boya', x - (w * s) / 2 + ((w * s) * a) / Math.round((w * s) / 4), y, z + e * ((d * s) / 2 + 0.1), 0, '#efe9dd'); } };
  pav(46, -4, 26, 16, 2); pav(-4, -12, 30, 8, 1); pav(-62, -4, 12, 18, 1);
  if (L === 2) return;
  for (let i = 0; i < 24; i++) { const x = -52 + (i % 12) * 3.3, z = i < 12 ? -5.5 : 14.6; k.kutu(0.09, 2.4, 0.09, 'ahsap', x, 1.4, z, 0, '#8a6b4c'); k.silindir(1.5, 0.05, 0.75, 'boya', x, 3.5, z, 8, i % 3 ? '#f3ecdf' : '#d9654a'); if (!L) for (const e of [-0.75, 0.75]) k.kutu(0.65, 0.32, 1.9, 'boya', x + e, 1.42, z + 0.6, 0, '#f6f2ea'); }
  for (const [x, z, r] of [[-70, 12, 2.4], [-68, -14, 2.2], [8, 15, 2.1], [30, 15, 2.5], [38, 14, 2], [62, 15, 2.6], [66, -15, 2.4], [28, -15, 2.2], [-24, -14, 2]]) agac(x, z, r);
  if (!L) { for (const z of [-19.6, 19.6]) k.kutu(136, 0.06, 0.06, 'metal', -2, 2.3, z, 0, '#e4e0d6'); for (let i = 0; i <= 45; i++) for (const z of [-19.6, 19.6]) k.kutu(0.06, 0.95, 0.06, 'metal', -70 + i * 3, 1.35, z, 0, '#e4e0d6'); k.kutu(10, 0.3, 4, 'ahsap', -78, 0.7, 4, 0, '#8a7258'); }
};
export const SUADA: Simge = { id: 'suada', yaricap: 78, yukseklik: 10, duzluk: 0, kur: (k) => void k.icinde([0, 0, 0], -2.1307, () => kur(k)) };
export const ADALAR: Simge[] = [SUADA];
