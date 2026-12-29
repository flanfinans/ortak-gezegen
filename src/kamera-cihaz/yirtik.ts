/**
 * Kameradan yırtık gelen görüntüyü sezer (USB kamerada kare bozulunca alt yarısı yana kayar ve öyle kalır). Kareye seyrek noktalardan bakılır.
 * Belirtisi, görüntünün enini ya da boyunu boydan boya kesen, birden ortaya çıkan ve kalan bir çizgidir. Odada baştan beri duran düz çizgiler
 * (masa, dolap, duvar) sayılmaz: yalnız sonradan çıkan sayılır; kamera yeniden açıldığı hâlde çizgi duruyorsa o da odanındır, bir daha sorulmaz.
 */
export type Goz = { en: number; boy: number; /** parlaklık, 0–255 */ v: Uint8Array | Uint8ClampedArray };
/** Bir çizginin iki yanındaki farkın, komşu çizgilere göre ne kadar öne çıktığı; boydan boya değilse 0. Dik çizgide eşik yüksektir: ayakta duran kişinin kenarı da dik bir çizgidir */
function cizgiler(g: Goz, dik: boolean): number[] {
  const n = dik ? g.en : g.boy, m = dik ? g.boy : g.en, al = (a: number, b: number) => (dik ? g.v[b * g.en + a] : g.v[a * g.en + b]), ort: number[] = [], genis: number[] = [];
  for (let a = 0; a < n - 1; a++) { let t = 0, k = 0; for (let b = 0; b < m; b++) { const f = Math.abs(al(a, b) - al(a + 1, b)); t += f; if (f > 14) k++; } ort.push(t / m); genis.push(k / m); }
  const s = [...ort].sort((x, y) => x - y), orta = s[s.length >> 1]; return ort.map((o, i) => (genis[i] > (dik ? 0.92 : 0.6) && o > 12 && o > orta * 3 ? o / (orta + 1) : 0));
}
export class YirtikBakici {
  private bilinen: Set<string> | null = null; private aday = new Map<string, number>(); private isin = 0;
  /** Yeni açılan kamera: ilk karelerdeki çizgiler odanındır. koru: aynı kamera yırtık diye yeniden açıldı, eski bilinenler de geçerli */
  sifirla(koru = false) { if (!koru) this.bilinen = null; this.aday.clear(); this.isin = 0; }
  /** Yarım saniyede bir. true: görüntü yırtık, kamera yeniden açılmalı */
  bak(g: Goz): boolean {
    const simdi: string[] = []; for (const dik of [false, true]) cizgiler(g, dik).forEach((p, i, l) => { if (p > 0 && i > 2 && i < l.length - 3) simdi.push(`${dik ? 'd' : 'y'}${i}`); });
    const yakin = (a: string, s: Iterable<string>) => { for (const b of s) if (a[0] === b[0] && Math.abs(Number(a.slice(1)) - Number(b.slice(1))) <= 1) return true; return false; };
    if (this.isin < 6) { this.isin++; this.bilinen ??= new Set(); for (const c of simdi) this.bilinen.add(c); return false; }
    const yeni = simdi.filter((c) => !yakin(c, this.bilinen!)); if (yeni.length > 4) { this.aday.clear(); return false; }   // her yer değişti: ışık ya da kameranın yeri
    for (const c of [...this.aday.keys()]) if (!yakin(c, yeni)) this.aday.delete(c); let var_ = false;
    for (const c of yeni) { const e = [...this.aday.keys()].find((x) => yakin(x, [c])) ?? c, n = (this.aday.get(e) ?? 0) + 1; this.aday.set(e, n); if (n >= 7) { var_ = true; this.bilinen!.add(c); } } if (var_) this.aday.clear(); return var_;
  }
}
