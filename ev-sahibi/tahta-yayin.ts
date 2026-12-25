/**
 * Ekran okuma sürerken dart tahtasını izleyicilere yollar. Kaynağı yalnız ekran okumanın zaten açtığı pencere görüntüsüdür; hiçbir
 * siteye istek atmaz. Kesme ve denetim tahta.ts'de: denetimden geçmeyen kare hiç oluşmaz. Denetlenen ve gönderilen piksel aynı tuvaldendir.
 *
 *  - Tahta değişip durulunca yeni kare: saniyede en çok 1, kenarı en çok 480 piksel, en çok 60 KB. Değişmeyen kare 50 saniyede bir
 *    tazelenir (sunucu 2 dakika ses çıkmayınca siler).
 *  - Tahta bulunamazsa ya da oyuncular kapattıysa yalnız okunan okların adı gider; o da yoksa hiçbir şey.
 */
import { TAHTA_YAYINI_ACIK } from './kopruTipleri';
import { DIS, izFarki, tahtaBul, tahtaDenetle, tahtaIzi, type TahtaYeri } from './tahta';

const KENAR = 480, BAYT = 60 * 1024, BAK = 300, KUCUK = 220, TAZE = 50_000;
export type TahtaKaresi = { veri: string | null; ok: (string | null)[]; sil?: boolean };
export function tahtaYayini(a: { yaz: (v: TahtaKaresi) => Promise<unknown> }) {
  let acik = false, resim = false, yer: TahtaYeri | null = null, boyut = '', araZaman = 0, araBekle = 1500, kotu = 0, sonBak = 0, sonTahta = -1e9, once: Float32Array | null = null, durgun = 0, gitti: { iz: Float32Array | null; ok: string; an: number } | null = null, yolda = false, sonYol = -1e9, okOnce = '';
  const tuval = (n: number) => { const c = document.createElement('canvas'); c.width = c.height = n; return { c, x: c.getContext('2d', { willReadFrequently: true })! }; }; let buyuk: ReturnType<typeof tuval> | null = null, kucuk: ReturnType<typeof tuval> | null = null;
  const bul = (v: HTMLVideoElement, an: number) => {
    if (an - araZaman < araBekle) return; araZaman = an; const W = v.videoWidth, H = v.videoHeight, o = Math.min(1, 420 / Math.max(W, H)), w = Math.round(W * o), h = Math.round(H * o), t = document.createElement('canvas'); t.width = w; t.height = h; const x = t.getContext('2d', { willReadFrequently: true })!; x.drawImage(v, 0, 0, w, h);
    const y = tahtaBul({ w, h, d: x.getImageData(0, 0, w, h).data }); yer = y && { x: y.x / o, y: y.y / o, r: y.r / o }; kotu = 0; araBekle = yer ? 1500 : Math.min(12_000, araBekle * 1.6); // bulunamayan pencerede bilgisayar yorulmasın
  };
  /** Denetimden geçen kareyi büyük tuvalde bırakır */
  const kes = (v: HTMLVideoElement): Float32Array | null => {
    const y = yer!, R = y.r * DIS, n = Math.min(KENAR, Math.round(2 * R)); if (buyuk?.c.width !== n) buyuk = tuval(n); kucuk ??= tuval(KUCUK); const { x } = buyuk!;
    x.save(); x.fillStyle = '#05080c'; x.fillRect(0, 0, n, n); x.drawImage(v, y.x - R, y.y - R, 2 * R, 2 * R, 0, 0, n, n); x.restore();
    kucuk.x.drawImage(buyuk!.c, 0, 0, KUCUK, KUCUK); const g = { w: KUCUK, h: KUCUK, d: kucuk.x.getImageData(0, 0, KUCUK, KUCUK).data }; if (!tahtaDenetle(g).tamam) return null;
    x.save(); x.globalCompositeOperation = 'destination-in'; x.beginPath(); x.arc(n / 2, n / 2, n / 2 - 0.5, 0, 7); x.fill(); x.globalCompositeOperation = 'destination-over'; x.fillStyle = '#05080c'; x.fillRect(0, 0, n, n); x.restore(); return tahtaIzi(g);
  };
  const kodla = async (): Promise<string | null> => {
    for (const [tur, k] of [['image/webp', 0.8], ['image/webp', 0.6], ['image/webp', 0.4], ['image/jpeg', 0.75], ['image/jpeg', 0.5]] as const) { const b = await new Promise<Blob | null>((c) => buyuk!.c.toBlob(c, tur, k)); if (!b || b.type !== tur || b.size > BAYT) continue; const d = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < d.length; i += 8192) s += String.fromCharCode(...d.subarray(i, i + 8192)); return btoa(s); } return null;
  };
  const yolla = async (iz: Float32Array | null, ok: (string | null)[], an: number) => {
    yolda = true; sonYol = an; const s = JSON.stringify(ok); try { const veri = iz ? await kodla() : null; if (!acik) return; if (!veri && !ok.length) { if (gitti) await a.yaz({ veri: null, ok: [], sil: true }); gitti = null; return; } const c = (await a.yaz({ veri, ok })) as { ok?: boolean } | null; if (c?.ok) gitti = { iz: veri ? iz : null, ok: s, an }; } catch { sonYol = an + 1500; /* bağlantı yok: biraz sonra yeniden */ } finally { yolda = false; }
  };
  return {
    /** acik: davet açık ve maç sürüyor · resim: oyuncular görüntüyü kapatmadı */
    ayar(ac: boolean, res: boolean) { if (acik && !ac && gitti) void a.yaz({ veri: null, ok: [], sil: true }).catch(() => null); if (ac !== acik || res !== resim) { once = null; durgun = 0; if (!ac) gitti = null; } acik = ac; resim = res && TAHTA_YAYINI_ACIK; },
    /** Okuma döngüsünün her karesinde; oklar: okunan etiketler (okunamadıysa null) */
    kare(v: HTMLVideoElement, oklar: (string | null)[] | null, an: number) {
      if (!acik || an - sonBak < BAK || v.readyState < 2) return; sonBak = an; const b = `${v.videoWidth}x${v.videoHeight}`; if (b !== boyut) { boyut = b; yer = null; araBekle = 1500; araZaman = -1e9; }
      let iz: Float32Array | null = null; if (resim) { if (!yer) bul(v, an); if (yer) { iz = kes(v); if (iz) { kotu = 0; sonTahta = an; } else if (++kotu >= 4) { yer = null; } } }
      const ok = (oklar ?? (gitti ? (JSON.parse(gitti.ok) as (string | null)[]) : [])).slice(0, 3), s = JSON.stringify(ok), okDurgun = s === okOnce; okOnce = s;
      if (iz) { durgun = once && izFarki(once, iz) <= 2 ? durgun + 1 : 0; once = iz; } else { once = null; durgun = 0; }
      if (yolda || an - sonYol < 1000) return;
      if (iz) { if (durgun && okDurgun && (!gitti?.iz || izFarki(gitti.iz, iz) > 2 || gitti.ok !== s || an - gitti.an > TAZE)) void yolla(iz, ok, an); }
      else if ((!resim || an - sonTahta > 6000) && okDurgun && (gitti ? gitti.iz || gitti.ok !== s || (ok.length && an - gitti.an > TAZE) : ok.length)) void yolla(null, ok, an); // kısa örtülmede son kare durur; uzarsa yalnız oklar
    },
    /** Okuma durdu */
    birak() { if (gitti && acik) void a.yaz({ veri: null, ok: [], sil: true }).catch(() => null); gitti = null; yer = null; once = null; boyut = ''; durgun = 0; },
  };
}
