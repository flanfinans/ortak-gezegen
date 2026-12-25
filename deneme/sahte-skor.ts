/**
 * Sahte skor ekranı (yalnız deneme ve sınama): ekrandan okumayı gerçek bir skor programı olmadan denemek için kendi
 * maçını oynar ve skoru çizer. Hiçbir programın kopyası değildir; yalnız telefonda skorun durduğu yerlere benzer.
 * İstenirse zorluk çıkarır: düzeltilen ok, patlayan tur, sonradan düzeltilen ve geri açılan tur, örtülen ekran, yer değiştiren isimler.
 */
import { okPuani } from '../src/ortak/istanbul/mac';
import { simTur, turSonucu } from '../src/ortak/istanbul/mac';

export type Yan = 0 | 1;
export type SahteTur = { p: Yan; puan: number };
/** Gerçekte olan: her oyunun turları (patlayan 0) ve kaçıncı okla bittiği */
export type SahteOyun = { baslayan: Yan; turlar: SahteTur[]; bitti: { p: Yan; ok: 1 | 2 | 3 } | null };
export type SahteDurum = { ad: [string, string]; kalan: [number, number]; oyun: [number, number]; sira: Yan; oklar: string[]; toplam: number | string; baslayan: Yan; /** solda kim */ sol: Yan; ort: [number, number]; atilan: [number, number]; perde: string; bitti: boolean };
export type Zorluk = { duzelt: number; sonra: number; geri: number; perde: number; hizli: number; yer: boolean; patlama: 'sayi' | 'yazi' | 'sifir'; ara: 'sifir' | 'perde' | 'hizli' };
export const SAKIN: Zorluk = { duzelt: 0.08, sonra: 0, geri: 0, perde: 0, hizli: 0, yer: false, patlama: 'yazi', ara: 'sifir' };

export class SahteMac {
  d: SahteDurum; oyunlar: SahteOyun[] = []; /** örtülüyken atılan tur olabilir */ private akis: Generator<number>; private sonraki = 0; bitti = false;
  constructor(private r: () => number, private z: Zorluk = SAKIN, baslayan: Yan = 0, private beceri: [number, number] = [0.42, 0.4], ad: [string, string] = ['FERHAT', 'VOLKAN']) {
    this.d = { ad, kalan: [501, 501], oyun: [0, 0], sira: baslayan, oklar: [], toplam: 0, baslayan, sol: 0, ort: [0, 0], atilan: [0, 0], perde: '', bitti: false }; this.akis = this.oyna(baslayan);
  }
  /** t anına kadar olanları oynatır; ekran değiştiyse true */
  ilerle(t: number): boolean { let y = false; while (!this.bitti && this.sonraki <= t) { const n = this.akis.next(); if (n.done) this.bitti = true; else this.sonraki = Math.max(this.sonraki, t - 5000) + n.value; y = true; } return y; }
  private ara(a: number, b: number) { return a + this.r() * (b - a); }
  private *oyna(ilk: Yan): Generator<number> {
    const d = this.d, z = this.z, olur = (p: number) => this.r() < p; let bas = ilk;
    while (Math.max(...d.oyun) < 5) {
      const o: SahteOyun = { baslayan: bas, turlar: [], bitti: null }; this.oyunlar.push(o); Object.assign(d, { kalan: [501, 501], sira: bas, baslayan: bas, oklar: [], toplam: 0, atilan: [0, 0], perde: '' }); yield this.ara(1500, 3000); if (z.yer && this.oyunlar.length % 2 === 0) { d.sol = (1 - d.sol) as Yan; yield 2600; }
      while (!o.bitti) {
        const p = d.sira, k = d.kalan[p]; let t = simTur(k, this.beceri[p], this.r); d.oklar = []; d.toplam = 0;
        for (let i = 0; i < t.oklar.length; i++) { yield this.ara(800, 2000); this.koy(p, k, t.oklar.slice(0, i + 1)); }
        // yanlış tanınan ok, takılıp düzeltilir (tur bitmeden)
        if (!t.ok && t.oklar.length === 3 && t.puan && olur(z.duzelt)) { yield this.ara(700, 1600); const i = Math.floor(this.r() * 3), yeni = [...t.oklar]; yeni[i] = yeni[i] === '20' ? '1' : '20'; const top = yeni.reduce((a, x) => a + okPuani(x), 0); if (turSonucu(k, top) === 'surer') { t = { oklar: yeni, puan: top, ok: 0 }; this.koy(p, k, yeni); } }
        const patladi = !t.ok && !t.puan && t.oklar.some((x) => okPuani(x) > 0) && this.patlar(k, t.oklar);
        if (patladi) { d.kalan[p] = k; if (z.patlama === 'yazi') d.toplam = 'BUST'; else if (z.patlama === 'sifir') d.toplam = 0; }
        d.atilan[p] += t.oklar.length; o.turlar.push({ p, puan: t.puan });
        if (t.ok) { o.bitti = { p, ok: t.ok }; d.kalan[p] = 0; if (z.ara === 'hizli') yield 150; else yield this.ara(1500, 4000); if (z.ara === 'perde') { d.perde = 'OYUN'; yield this.ara(3000, 9000); } d.oyun[p]++; d.perde = ''; if (Math.max(...d.oyun) >= 5) { d.bitti = true; yield 1500; return; } break; }
        yield olur(z.hizli) ? 120 : this.ara(1300, 3200); // oklar çekiliyor
        const q = (1 - p) as Yan, gec = () => { d.sira = q; d.oklar = []; d.toplam = 0; };
        gec();
        if (olur(z.geri)) { yield this.ara(900, 1800); d.sira = p; this.koy(p, k, t.oklar); if (patladi) { d.kalan[p] = k; if (z.patlama === 'yazi') d.toplam = 'BUST'; else if (z.patlama === 'sifir') d.toplam = 0; } o.turlar.pop(); yield this.ara(2200, 3500); o.turlar.push({ p, puan: t.puan }); gec(); }
        if (!patladi && olur(z.sonra)) { yield this.ara(1000, 2000); const y = t.puan >= 20 ? t.puan - 19 : t.puan + 1; if (turSonucu(k, y) === 'surer') { o.turlar[o.turlar.length - 1] = { p, puan: y }; d.kalan[p] = k - y; yield 2600; } }
        if (olur(z.perde)) { d.perde = 'BİLDİRİM'; yield this.ara(3000, 14000); d.perde = ''; yield 1500; }
      }
      bas = (1 - bas) as Yan;
    }
  }
  private patlar(k: number, l: string[]) { let x = k; for (const o of l) { x -= okPuani(o); if (x < 2) return true; } return false; }
  private koy(p: Yan, k: number, l: string[]) { const top = l.reduce((a, x) => a + okPuani(x), 0); this.d.oklar = [...l]; this.d.toplam = top; this.d.kalan[p] = k - top >= 0 ? k - top : k; }
}

export type Gorunum = { /** rakam ve etiket yazı tipi */ yazi: string; acik: boolean; vurgu: [string, string]; /** sıra yalnız renkle mi */ soluk: boolean; kalinlik: number };
export const GORUNUM: Gorunum = { yazi: 'system-ui, sans-serif', acik: false, vurgu: ['#5b3fd6', '#d24a8f'], soluk: true, kalinlik: 800 };
/** w × h piksellik telefon ekranı çizer */
export function skorCiz(c: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, w: number, h: number, d: SahteDurum, g: Gorunum = GORUNUM) {
  const R = g.acik ? { zemin: '#eef1f6', kart: '#ffffff', yazi: '#10151c', soluk: '#5f6a78', kutu: '#dfe5ee', kutuYazi: '#10151c' } : { zemin: '#141b33', kart: '#191b1e', yazi: '#ffffff', soluk: '#b9bdc4', kutu: '#050608', kutuYazi: '#ffffff' };
  const yaz = (m: string, x: number, y: number, boy: number, renk: string, hiza: CanvasTextAlign = 'left', kal = 600) => { c.font = `${kal} ${boy}px ${g.yazi}`; c.textAlign = hiza; c.textBaseline = 'middle'; c.fillStyle = renk; c.fillText(m, x, y); }, kutu = (x: number, y: number, a: number, b: number, r: number, renk: string | CanvasGradient) => { c.fillStyle = renk; c.beginPath(); c.roundRect(x, y, a, b, r); c.fill(); };
  c.fillStyle = R.zemin; c.fillRect(0, 0, w, h); const u = w / 457;
  yaz('501', w * 0.5, h * 0.075, 20 * u, R.yazi, 'center', 700); yaz('İlk 5 oyun', w * 0.5, h * 0.1, 11 * u, R.soluk, 'center', 500);
  for (const yan of [0, 1] as Yan[]) {
    const p = (yan === 0 ? d.sol : 1 - d.sol) as Yan, x = w * (0.012 + yan * 0.496), y = h * 0.124, a = w * 0.48, b = h * 0.188, sira = d.sira === p && !d.bitti; let zemin: string | CanvasGradient = R.kart; if (sira) { const gr = c.createLinearGradient(x, y, x + a, y + b); gr.addColorStop(0, g.vurgu[0]); gr.addColorStop(1, g.vurgu[1]); zemin = gr; }
    const renk = sira ? '#ffffff' : g.soluk && !g.acik ? '#c3c6cb' : R.yazi; kutu(x, y, a, b, 12 * u, zemin); kutu(x + 9 * u, y + 9 * u, a * 0.62, 24 * u, 5 * u, R.kutu); const nokta = d.baslayan === p; if (nokta) { c.fillStyle = R.kutuYazi; c.beginPath(); c.arc(x + 19 * u, y + 21 * u, 3.4 * u, 0, 7); c.fill(); } yaz(d.ad[p], x + (nokta ? 28 : 16) * u, y + 22 * u, 13 * u, R.kutuYazi);
    c.font = `${g.kalinlik} ${72 * u}px ${g.yazi}`; const s = String(d.kalan[p]), en = c.measureText(s).width; yaz(s, x + a * 0.4, y + b * 0.52, 72 * u, renk, 'center', g.kalinlik); const kx = Math.min(x + a - 38 * u, x + a * 0.4 + en / 2 + 10 * u); kutu(kx, y + b * 0.42, 30 * u, 34 * u, 5 * u, R.kutu); yaz(String(d.oyun[p]), kx + 15 * u, y + b * 0.42 + 18 * u, 23 * u, R.kutuYazi, 'center', 700);
    yaz(`Ort. ${(40 + d.ort[p]).toFixed(1)}`, x + 12 * u, y + b * 0.86, 12 * u, renk, 'left', 500); yaz(`${d.atilan[p]} ok`, x + a - 12 * u, y + b * 0.86, 12 * u, renk, 'right', 500);
  }
  const ty = h * 0.361, sx = (i: number) => w * (0.055 + i * 0.18); kutu(w * 0.035, h * 0.328, w * 0.93, h * 0.066, 10 * u, R.kart);
  for (let i = 0; i < 3; i++) { const o = d.oklar[i]; if (o === undefined) { const x = sx(i), e = 9.5 * u; c.fillStyle = R.yazi; c.beginPath(); for (const [a, b] of [[0, 0], [5, -1], [13, -1], [21, -0.1], [21, 0.1], [13, 1], [5, 1]]) c.lineTo(x + a * u, ty + b * e); c.fill(); c.fillRect(x + 21 * u, ty - 0.8 * u, 14 * u, 1.6 * u); c.fillRect(x + 35 * u, ty - 2 * u, 28 * u, 4 * u); c.fillRect(x + 63 * u, ty - 0.6 * u, 12 * u, 1.2 * u); } else { const m = o === 'BULL' ? 'D25' : /^\d+$/.test(o) ? (o === '0' ? 'MISS' : `S${o}`) : o; yaz(m, sx(i), ty, (m === 'MISS' ? 19 : 29) * u, R.yazi, 'left', 700); } }
  c.fillStyle = R.soluk; c.fillRect(w * 0.68, h * 0.341, Math.max(1, 1.5 * u), h * 0.04); yaz(String(d.toplam), w * 0.92, ty, (typeof d.toplam === 'string' ? 25 : 38) * u, R.yazi, 'right', g.kalinlik);
  tahtaCiz(c, w / 2, h * 0.665, w * 0.34, d.oklar as readonly (string | null | undefined)[]);
  if (d.perde) { c.fillStyle = g.acik ? 'rgba(240,243,248,.96)' : 'rgba(8,10,16,.96)'; c.fillRect(0, h * 0.08, w, h * 0.4); yaz(d.perde, w / 2, h * 0.27, 40 * u, R.yazi, 'center', 800); }
}

/** Uydurma tahta: gerçek tahtanın oranları, marka yok. Oklar okunan dilimin ortasında (her seferinde biraz kaymış) */
const DILIM = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
export function tahtaCiz(c: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, x: number, y: number, r: number, oklar: readonly (string | null | undefined)[]) {
  const A = Math.PI / 10, dolu = (r1: number, renk: string, a0 = 0, a1 = 7) => { c.fillStyle = renk; c.beginPath(); if (a1 < 7) c.moveTo(x, y); c.arc(x, y, r1, a0, a1); c.fill(); }; c.save(); dolu(r * 1.33, '#15171a');
  for (const [r1, r0k, r0a] of [[1, '#c8372b', '#3d9a5e'], [0.953, '#1b1c1e', '#e6decb'], [0.629, '#c8372b', '#3d9a5e'], [0.582, '#1b1c1e', '#e6decb']] as const) for (let i = 0; i < 20; i++) dolu(r * r1, i % 2 ? r0a : r0k, (i - 0.5) * A - Math.PI / 2, (i + 0.5) * A - Math.PI / 2);
  dolu(r * 0.094, '#3d9a5e'); dolu(r * 0.037, '#c8372b'); c.strokeStyle = '#8d9296'; c.lineWidth = Math.max(0.5, r * 0.006); for (const k of [1, 0.953, 0.629, 0.582, 0.094]) { c.beginPath(); c.arc(x, y, r * k, 0, 7); c.stroke(); } for (let i = 0; i < 20; i++) { const a = (i + 0.5) * A; c.beginPath(); c.moveTo(x + Math.sin(a) * r * 0.094, y - Math.cos(a) * r * 0.094); c.lineTo(x + Math.sin(a) * r, y - Math.cos(a) * r); c.stroke(); }
  c.fillStyle = '#e8e8e4'; c.font = `600 ${r * 0.15}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; DILIM.forEach((n, i) => c.fillText(String(n), x + Math.sin(i * A) * r * 1.17, y - Math.cos(i * A) * r * 1.17));
  oklar.forEach((o, i) => { const m = /^([STD]?)(\d+)$/.exec(o ?? ''), bull = o === 'BULL' || m?.[2] === '25', n = m ? DILIM.indexOf(+m[2]) : -1; if (!bull && n < 0) return; const a = n * A + (((i * 7 + 3) % 5) - 2) * 0.045, k = bull ? 0.03 * i : m![1] === 'T' ? 0.606 : m![1] === 'D' ? 0.976 : 0.78 - i * 0.02, X = x + Math.sin(a) * r * k, Y = y - Math.cos(a) * r * k, u = r * 0.01;
    c.lineCap = 'round'; for (const [en, boy0, boy1, renk] of [[2.2, 0, 14, '#d5d9dc'], [4.5, 12, 30, '#6d757b'], [2.5, 30, 40, '#23282c']] as const) { c.strokeStyle = renk; c.lineWidth = en * u; c.beginPath(); c.moveTo(X - boy0 * u * 0.75, Y - boy0 * u * 0.5); c.lineTo(X - boy1 * u * 0.75, Y - boy1 * u * 0.5); c.stroke(); } c.fillStyle = ['#e2b23c', '#d8dde0', '#5fa8d8'][i % 3]; c.beginPath(); for (const [p, q] of [[36, 0], [42, 7], [56, 8], [52, 0], [56, -8], [42, -7]]) c.lineTo(X - (p * 0.83 - q * 0.55) * u, Y - (p * 0.55 + q * 0.83) * u); c.fill(); });
  c.restore();
}
