/** Sahte ekranda baştan sona maçlar: gerçek okuyucu + gerçek izleyici + gerçek iskelet. inceleme/ekran-mac.mjs çalıştırır */
import * as O from '../ev-sahibi/ekran-oku';
import { GORUNUM, SAKIN, SahteMac, skorCiz, type Gorunum, type SahteMac as Mac, type Yan, type Zorluk } from '../deneme/sahte-skor';
import { OtoOturum, oneriIsleri, refYap, yereleUygula, type OtoIs, type OtoKaynak } from '../src/istanbul/mac/otomatik';
import { macHesapla, type MacOlayi } from '../src/ortak/istanbul/mac';
import type { OtoOlay, OtoOlayIcerik, OtoRef } from '../src/ortak/kopruTipleri';

const karma = (s: number) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export type Ayar = { no: number; en: number; kalite: number | null; bulanik: number; gorunum: Partial<Gorunum>; zorluk: Partial<Zorluk>; /** oyunda yanlış başlayan seçildi */ yanlisBas?: boolean; kayik?: number; /** bu saniyeler arasında her okumayı yaz */ izle?: [number, number] };
export type Sonuc = { no: number; tur: number; oyun: number; yanlis: string[]; soru: number; soruOneri: number; elle: number; kopma: number; duzelt: number; geri: number; sureDk: number; kare: number; ms: number; /** ilk sorular, nedenini görmek için */ iz: string[] };

export async function macOyna(a: Ayar): Promise<Sonuc> {
  const r = karma(a.no * 7919 + 13), W = a.en, H = Math.round((a.en * 990) / 457), tuval = new OffscreenCanvas(W, H), c = tuval.getContext('2d', { willReadFrequently: true })!, ara = new OffscreenCanvas(W, H), ac = ara.getContext('2d', { willReadFrequently: true })!, bas = (r() < 0.5 ? 0 : 1) as Yan;
  const mac = new SahteMac(r, { ...SAKIN, ...a.zorluk }, bas, [0.44 + r() * 0.1, 0.44 + r() * 0.1]), g = { ...GORUNUM, ...a.gorunum }, s: Sonuc = { no: a.no, tur: 0, oyun: 0, yanlis: [], soru: 0, soruOneri: 0, elle: 0, kopma: 0, duzelt: 0, geri: 0, sureDk: 0, kare: 0, ms: 0, iz: [] };
  // kullanıcının sürüklediği kutular tam oturmaz
  const kay = () => (a.kayik ?? 0) * (r() - 0.5), alan = Object.fromEntries(Object.entries(O.VARSAYILAN).map(([k, v]) => [k, { x: Math.max(0, v.x + kay()), y: v.y + kay() * 0.4, w: v.w, h: v.h }])) as O.Alanlar;
  let l: MacOlayi[] = [{ tur: 'mac-basladi', zaman: 0, oyuncular: ['Ferhat', 'Volkan'], baslayan: ((a.yanlisBas ? 1 - bas : bas) + 1) as 1 | 2, puan: 501 }], t = 0, no = 0; const oku = () => macHesapla(l);
  let oncekiD = oku();
  /** Yazılan her şey o an gerçekte olanla aynı mı */
  const tut = (ne: string) => { const d = oku(), once = s.yanlis.length; d.oyunlar.forEach((o, i) => { const q = mac.oyunlar[i]; if (!q) { if (o.turlar.length) s.yanlis.push(`${ne}: olmayan oyun ${i + 1}`); return; } o.turlar.forEach(([n, p], j) => { const x = q.turlar[j]; if (!x || x.p + 1 !== n || x.puan !== p) s.yanlis.push(`${ne}: ${i + 1}. oyun ${j + 1}. tur ${n}/${p}, gerçekte ${x ? `${x.p + 1}/${x.puan}` : 'yok'} (${Math.round(t / 1000)} sn)`); }); }); if (s.yanlis.length > once && !once) s.iz.push(`İLK YANLIŞ ${ne} ${Math.round(t / 1000)} sn ekran ${JSON.stringify([mac.d.kalan, mac.d.oyun, mac.d.sira + 1, mac.d.toplam, mac.d.oklar])} okunan ${JSON.stringify([ok?.kalan, ok?.oyun, ok?.sira, ok?.toplam, ok?.atilan])} önce ${JSON.stringify([oncekiD.kalan.slice(1), oncekiD.skor.slice(1), oncekiD.sira])}`); oncekiD = d; };
  const izci = new O.Izci((o: OtoOlayIcerik) => dinleyen?.({ ...o, no: ++no } as OtoOlay), 0); let dinleyen: ((o: OtoOlay) => void) | null = null;
  const kaynak: OtoKaynak = { dinle: (f) => { dinleyen = f; return () => { dinleyen = null; }; }, ac: (x: OtoRef) => izci.refKoy(x, true), ref: (x, ar) => izci.refKoy(x, ar), kapat: () => {} };
  const uygula = (isler: OtoIs[]) => { for (const i of isler) { if (i.t === 'duzelt') s.duzelt++; if (i.t === 'geri') s.geri++; } l = yereleUygula(l, isler, t); };
  let kendisi = true; const ot = new OtoOturum({ kaynak, oku, uygula: (i) => { uygula(i); if (kendisi) tut(i.map((x) => x.t).join('+')); }, degisti: () => {}, yaziyor: () => {} }); ot.basla();
  /** Ferhat'ın yaptığı: soruya doğruysa "Evet", değilse tuşla girip okumaya döner */
  const gercek = (): MacOlayi[] => { const y: MacOlayi[] = [{ ...(l[0] as MacOlayi & { tur: 'mac-basladi' }), baslayan: (mac.oyunlar[0].baslayan + 1) as 1 | 2 }]; for (const o of mac.oyunlar) { for (const x of o.turlar) y.push({ tur: 'atis', zaman: t, oyuncu: (x.p + 1) as 1 | 2, puan: x.puan }); if (o.bitti) y.push({ tur: 'oyun-bitti', zaman: t, oyuncu: (o.bitti.p + 1) as 1 | 2, ok: o.bitti.ok }); } return y; };
  const imza = (x: MacOlayi[]) => { const d = macHesapla(x); return JSON.stringify(d.oyunlar.map((o) => [o.turlar, o.kazanan])); };
  let sonIz = ''; let soruT = 0, kopukT = 0, son = '', kac = 0, ok: O.Gozlem | null = null; const t0 = performance.now();
  while (t < 3 * 3600_000) {
    t += 160; if (mac.ilerle(t)) { kac = 0; } const im = JSON.stringify(mac.d); if (im !== son) { son = im; kac = 0; }
    if (kac < 5) { // her yeni görüntü beş ayrı kez sıkıştırılıp okunur
      kac++; skorCiz(c, W, H, mac.d, g); let k: OffscreenCanvas = tuval; if (a.bulanik !== 1) { ac.imageSmoothingQuality = 'medium'; const w = Math.round(W * a.bulanik), h = Math.round(H * a.bulanik); ac.drawImage(tuval, 0, 0, w, h); const kk = ac.getImageData(0, 0, w, h), q = new OffscreenCanvas(w, h); q.getContext('2d')!.putImageData(kk, 0, 0); ac.drawImage(q, 0, 0, W, H); k = ara; }
      if (a.kalite) { const b = await createImageBitmap(await k.convertToBlob({ type: 'image/jpeg', quality: Math.max(0.2, a.kalite + (kac - 3) * 0.03) })); ac.drawImage(b, 0, 0); b.close(); k = ara; } const kx = k.getContext('2d', { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D;
      ok = O.gozlemle((q) => { const w = Math.round(q.w * W), h = Math.round(q.h * H); return { w, h, d: kx.getImageData(Math.round(q.x * W), Math.round(q.y * H), w, h).data }; }, alan, (mac.d.sol + 1) as 1 | 2); s.kare++;
    }
    if (a.izle && t > a.izle[0] * 1000 && t < a.izle[1] * 1000) { const m = JSON.stringify([ok?.kalan, ok?.oyun, ok?.sira, ok?.toplam, ok?.atilan, ok?.oklar]); if (m !== sonIz) { sonIz = m; s.iz.push(`${(t / 1000).toFixed(1)} ${m} gerçek ${JSON.stringify([mac.d.kalan, mac.d.sira + 1, mac.d.toplam, mac.d.oklar])} bizde ${JSON.stringify([oku().kalan.slice(1), oku().sira])}`); } }
    oncekiD = oku(); izci.kare(ok, t); const d = oku();
    if (d.bekleyen) { const o = mac.oyunlar[d.oyunlar.length - 1]?.bitti; if (o && t - soruT > 2500) { soruT = t; l = [...l, { tur: 'oyun-bitti', zaman: t, oyuncu: d.bekleyen.oyuncu, ok: o.ok }]; tut('kaçıncı ok'); } } // oyun kaçıncı okla bittiğini sorar
    if (ot.hal === 'koptu') { if (!kopukT) { kopukT = t; s.kopma++; } } else kopukT = 0;
    if (ot.soru) { if (!soruT || t - soruT > 1e9) soruT = t; if (soruT < 0) soruT = t; soruBas ??= t; if (t - soruBas > 2000) { soruBas = null; s.soru++; if (s.iz.length < 12) s.iz.push(`${Math.round(t / 1000)} sn ekran ${JSON.stringify([mac.d.kalan, mac.d.oyun, mac.d.sira + 1, mac.d.toplam, mac.d.oklar, mac.d.perde])} okunan ${JSON.stringify([ok?.kalan, ok?.oyun, ok?.sira, ok?.toplam, ok?.atilan])} bizde ${JSON.stringify([d.kalan.slice(1), d.skor.slice(1), d.sira])} soru ${JSON.stringify(ot.soru.oneri)}`); const on = ot.soru.oneri, isler = on ? oneriIsleri(on, d) : null; kendisi = false;
      if (isler && imza(yereleUygula(l, isler, t)) === imza(gercek())) { s.soruOneri++; ot.evet(); } else { s.elle++; ot.tusla(); l = gercek(); ot.skor(); ot.don(); } kendisi = true; } } else soruBas = null;
    ot.skor(); if (d.kazanan) break; if (mac.bitti && t - bitisT(mac, t) > 60_000) break;
  }
  const d = oku(); s.tur = mac.oyunlar.reduce((x, o) => x + o.turlar.length, 0); s.oyun = mac.oyunlar.length; s.sureDk = Math.round(t / 6000) / 10; s.ms = Math.round(performance.now() - t0); if (imza(l) !== imza(gercek())) s.yanlis.push('sonunda skor tutmuyor'); if (!d.kazanan) s.yanlis.push('maç bitmedi'); void refYap; return s;
}
let soruBas: number | null = null; const bitisler = new WeakMap<Mac, number>(); const bitisT = (m: Mac, t: number) => { if (!bitisler.has(m)) bitisler.set(m, t); return bitisler.get(m)!; };
