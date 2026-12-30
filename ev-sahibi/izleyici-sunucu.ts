/**
 * İzleyici sayfasının herkese açık sunucu parçası (çerçeveden bağımsız: Request → Response). Panel bunu oturum denetiminin
 * DIŞINDA, yalnız /izle altında çalıştırır. Bu yolun panelin hiçbir verisine erişimi yoktur: yalnız verilen depoyla konuşur.
 *
 *   GET  /izle            sayfa (davet kodu adreste "#" sonrasındadır; sunucu kayıtlarına ve başka sitelere gitmez)
 *   GET  /izle/izle.js    /izle/izle.css
 *   GET  /izle/d/<kod>.jpg               davetiye (yatay, bağlantının önizlemesi) · <kod>-dikey.jpg
 *   POST /izle/bak  {k, b?, s?, o?}      canlı skor ve izleyen sayısı (s: bildiği sürüm; değişmediyse kısa cevap)
 *   POST /izle/mesaj {k, b, y}           kısa mesaj; süzgeç ve hız sınırı veritabanında
 *   POST /izle/tahta {k, no}             dart tahtasının son karesi (no: elindeki; değişmediyse 204)
 *   POST /izle/sec  {k, b, ad, taraf}    takma ad ve taraf seçimi
 *   POST /izle/cik  {k, b}               sayfa kapandı
 *   POST /izle/kamera/izle               canlı kamera (yalnız `kamera` seçeneği verildiyse; yetkiyi kameraların sunucusu denetler)
 *
 * Çerez kullanmaz, oturum okumaz. Kurallar src/ortak/istanbul/izleyici.ts'de; depo aynı kuralları uygular ve son söz onundur.
 */
import { ORANLAR } from '../src/ortak/istanbul/kurallar';
import { KOD, MESAJ_METNI, SEC_METNI, adDenetle, mesajDenetle, tahtaMi, type Bakis, type MesajNeden, type SecNeden } from '../src/ortak/istanbul/izleyici';

export type IzleyiciDeposu = {
  bak(kod: string, kimlik: string | null): Promise<Bakis | null>;
  /** Kim izliyor, kim çıktı; eski veritabanında yoktur */
  nabiz?(kod: string, gelen: string[], cikan: string[]): Promise<unknown>;
  /** İzleyici mesajı; eski veritabanında yoktur */
  mesaj?(kod: string, kimlik: string, metin: string): Promise<{ ok: true } | { ok: false; neden: MesajNeden }>;
  /** Dart tahtasının son karesi; eski veritabanında yoktur */
  tahta?(kod: string): Promise<{ no: number; veri: string } | null>;
  /** Davetiye görseli (JPEG, base64); adresindeki gizli kodla */
  gorsel?(kod: string, dikey: boolean): Promise<string | null>;
  sec(kod: string, kimlik: string, ad: string, taraf: string): Promise<{ ok: true } | { ok: false; neden: SecNeden }>;
};
export type IzleyiciAyar = {
  depo: IzleyiciDeposu;
  /** Derlenmiş sayfa dosyası (izle.js, izle.css): panel, modülün yayın adresinden aynı sürümle alır */
  dosya: (ad: 'izle.js' | 'izle.css') => Promise<string>;
  saat?: () => number;
  /** Canlı kamera: ev-sahibi/kamera-ilet.ts, kameraIleti(adres). Verilmezse sayfa kamerayı hiç sormaz, bugünkü gibi çalışır */
  kamera?: { izle(istek: Request): Promise<Response> } | null;
};
export const IZLE_YOLLARI = ['/izle', '/izle/izle.js', '/izle/izle.css', '/izle/bak', '/izle/sec', '/izle/cik', '/izle/mesaj', '/izle/tahta'];
const KAMERA_YOLU = '/izle/kamera/izle', GOVDE_AZAMI = 1024;
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
const ORTAK = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'no-store', 'Content-Security-Policy': CSP, 'Cross-Origin-Resource-Policy': 'same-origin', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=()' };
const GORSEL_YOLU = /^\/izle\/d\/([A-Za-z0-9_-]{22})(-dikey)?\.jpg$/;
/** Bağlantı önizlemesi: sunucudan düz HTML. d: davetiyenin gizli kodu (yoksa etiket yazılmaz) */
export const izleHtml = (koken: string, d: string | null) => (d && KOD.test(d) ? IZLE_HTML.replace('<title>Canlı maç · İstanbul</title>', `<title>Ferhat – Volkan · İstanbul Dart Şampiyonası</title><meta property="og:type" content="website"><meta property="og:locale" content="tr_TR"><meta property="og:title" content="Ferhat – Volkan · İstanbul Dart Şampiyonası"><meta property="og:description" content="Davetlisiniz. Dokun, maçı canlı izle."><meta property="og:url" content="${koken}/izle?d=${d}"><meta property="og:image" content="${koken}/izle/d/${d}.jpg"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">`) : IZLE_HTML);
export const IZLE_HTML = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="theme-color" content="#05080c"><meta name="robots" content="noindex"><title>Canlı maç · İstanbul</title><link rel="stylesheet" href="/izle/izle.css"></head><body><div id="kok"></div><script src="/izle/izle.js"></script></body></html>`;

/** Kayan pencere sayacı: anahtar başına süre içinde en çok n istek; bellek sınırlı */
export class Sinir {
  private m = new Map<string, number[]>();
  constructor(private saat: () => number, private enFazlaAnahtar = 5000) {}
  gec(anahtar: string, n: number, sureMs: number) {
    const t = this.saat(), l = (this.m.get(anahtar) ?? []).filter((x) => t - x < sureMs); if (l.length >= n) { this.m.set(anahtar, l); return false; }
    l.push(t); this.m.delete(anahtar); this.m.set(anahtar, l); if (this.m.size > this.enFazlaAnahtar) this.m.delete(this.m.keys().next().value!); return true;
  }
  /** Saymadan sorar */
  dolu(anahtar: string, n: number, sureMs: number) { const t = this.saat(); return (this.m.get(anahtar) ?? []).filter((x) => t - x < sureMs).length >= n; }
}
export const SINIR = { kisi: ORANLAR.izleyici.dakikadaIstek, adres: 1500, yanlisKod: 20, secKisi: 8, secAdres: 40, cikKisi: 6, mesajKisi: 10, mesajAdres: 120, yeniKisi: 60, dakika: 60_000 };

export function izleyiciSunucusu(a: IzleyiciAyar) {
  const saat = a.saat ?? Date.now, sinir = new Sinir(saat), json = (kod: number, v: unknown) => new Response(JSON.stringify(v), { status: kod, headers: { ...ORTAK, 'Content-Type': 'application/json; charset=utf-8' } });
  // Aynı davetin aynı izleyiciye cevabı 0,8 sn saklanır: çok izleyicide veritabanı yorulmaz
  const sakli = new Map<string, { t: number; v: Promise<Bakis | null> }>();
  const bak = (k: string, b: string | null) => { const o = `${k}|${b ?? ''}`, s = sakli.get(o); if (s && saat() - s.t < 800) return s.v; const v = a.depo.bak(k, b); sakli.set(o, { t: saat(), v }); v.catch(() => sakli.delete(o)); if (sakli.size > 2000) sakli.delete(sakli.keys().next().value!); return v; };
  /** Davet başına tek kare: 50 izleyici aynı kareyi veritabanından bir kez okutur */
  const kareler = new Map<string, { no: number; veri: string }>();
  // Görülme biriktirilir: izleyici başına 10 sn'de bir, davet başına en sık 2 sn'de bir yazılır; skoru bekletmez
  const nab = new Map<string, { t: number; son: Map<string, number>; gelen: Set<string>; cikan: Set<string> }>();
  const nabiz = (k: string, b: string, cik: boolean, adres: string) => {
    if (!a.depo.nabiz) return; let n = nab.get(k); if (!n) { nab.set(k, (n = { t: -1e9, son: new Map(), gelen: new Set(), cikan: new Set() })); if (nab.size > 50) nab.delete(nab.keys().next().value!); } const t = saat();
    if (cik) { n.gelen.delete(b); n.son.delete(b); n.cikan.add(b); } else if (t - (n.son.get(b) ?? -1e9) >= 10_000 && (n.son.has(b) || sinir.gec(`z|${adres}`, SINIR.yeniKisi, SINIR.dakika))) { n.son.set(b, t); n.gelen.add(b); n.cikan.delete(b); }
    if ((!n.gelen.size && !n.cikan.size) || (!cik && t - n.t < 2000)) return; n.t = t; const g = [...n.gelen].slice(0, 100), c = [...n.cikan].slice(0, 100); for (const x of g) n.gelen.delete(x); for (const x of c) n.cikan.delete(x); void a.depo.nabiz(k, g, c).catch(() => null);
  };
  const govde = async (i: Request): Promise<Record<string, unknown> | null> => {
    if (!/^application\/json\b/i.test(i.headers.get('content-type') ?? '') || Number(i.headers.get('content-length') ?? 0) > GOVDE_AZAMI || !i.body) return null;
    const r = i.body.getReader(), p: Uint8Array[] = []; let n = 0; for (;;) { const { done, value } = await r.read(); if (done) break; n += value.byteLength; if (n > GOVDE_AZAMI) { void r.cancel(); return null; } p.push(value); }
    const h = new Uint8Array(n); let y = 0; for (const x of p) { h.set(x, y); y += x.byteLength; }
    try { const v = JSON.parse(new TextDecoder().decode(h)) as unknown; return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null; } catch { return null; }
  };
  /** adres: isteğin geldiği IP (panel, güvendiği vekilin başlığından verir) */
  return async function isle(i: Request, adres: string): Promise<Response | null> {
    const yol = new URL(i.url).pathname.replace(/\/$/, ''); const gy = GORSEL_YOLU.exec(yol); if (!gy && !IZLE_YOLLARI.includes(yol) && !(a.kamera && yol === KAMERA_YOLU)) return yol.startsWith('/izle') ? json(404, { hata: 'yok' }) : null;
    if (!sinir.gec(`a|${adres}`, SINIR.adres, SINIR.dakika)) return json(429, { hata: 'Çok istek geldi, biraz bekle.' });
    if (yol === KAMERA_YOLU) return i.method === 'POST' ? a.kamera!.izle(i) : json(405, { hata: 'yöntem' });
    if (yol === '/izle/bak' || yol === '/izle/sec' || yol === '/izle/cik' || yol === '/izle/mesaj' || yol === '/izle/tahta') {
      if (i.method !== 'POST') return json(405, { hata: 'yöntem' });
      // Başka bir site izleyicinin tarayıcısından istek atamasın
      const kay = i.headers.get('sec-fetch-site'); if (kay && kay !== 'same-origin') return json(403, { hata: 'yasak' });
      const v = await govde(i); if (!v) return json(400, { hata: SEC_METNI.gecersiz });
      if (sinir.dolu(`y|${adres}`, SINIR.yanlisKod, SINIR.dakika)) return json(429, { hata: 'Çok istek geldi, biraz bekle.' });
      const k = typeof v.k === 'string' && KOD.test(v.k) ? v.k : null, b = typeof v.b === 'string' && KOD.test(v.b) ? v.b : null; if (!k) { sinir.gec(`y|${adres}`, SINIR.yanlisKod, SINIR.dakika); return json(404, { hata: SEC_METNI['davet-yok'] }); }
      if (!sinir.gec(`k|${adres}|${b ?? ''}`, SINIR.kisi, SINIR.dakika)) return json(429, { hata: 'Çok istek geldi, biraz bekle.' });
      if (yol === '/izle/bak') {
        const d = await bak(k, b); if (!d) { sinir.gec(`y|${adres}`, SINIR.yanlisKod, SINIR.dakika); return json(404, { hata: SEC_METNI['davet-yok'] }); }
        if (b && v.o !== 1) nabiz(k, b, false, adres); // o: oyuncunun kendi cihazı, izleyen sayılmaz
        const { mesaj, tahta, ...skor } = d, tn = typeof v.t === 'number' ? v.t : 0, tv = tahta !== undefined && (tahta?.no ?? 0) !== tn ? { tahta } : {}, m = typeof v.m === 'number' ? v.m : 0, yeni = mesaj?.l.filter((x) => x.no > m) ?? [];   // mesajlar küçük ektir: yalnız görmedikleri
        // h: sayfadaki mesajların numaralarının toplamı; tutmuyorsa arada silinen vardır, duranların listesi gider
        const eksik = !!mesaj && !mesaj.kapali && typeof v.h === 'number' && v.h !== mesaj.l.reduce((q, x) => q + (x.no > m ? 0 : x.no), 0), duran = eksik ? { duran: mesaj!.l.map((x) => x.no) } : {};
        if (d.surum === v.s) return json(200, { surum: d.surum, degismedi: true, izliyor: d.izliyor, ...(yeni.length || eksik ? { mesaj: { kapali: false, l: yeni, ...duran } } : {}), ...tv });
        return json(200, { ...skor, ...(mesaj ? { mesaj: { kapali: mesaj.kapali, l: yeni, ...duran } } : {}), ...tv });
      }
      if (yol === '/izle/tahta') {
        if (!sinir.gec(`h|${adres}|${b ?? ''}`, SINIR.kisi, SINIR.dakika)) return json(429, { hata: 'Çok istek geldi, biraz bekle.' });
        const d = await bak(k, b); if (!d) { sinir.gec(`y|${adres}`, SINIR.yanlisKod, SINIR.dakika); return json(404, { hata: SEC_METNI['davet-yok'] }); }
        if (!d.tahta?.resim || d.tahta.no === v.no) return new Response(null, { status: 204, headers: ORTAK });
        const e = kareler.get(k), g = e?.no === d.tahta.no ? e : await a.depo.tahta?.(k); if (!g || !tahtaMi(g.veri)) return new Response(null, { status: 204, headers: ORTAK }); kareler.delete(k); kareler.set(k, g); if (kareler.size > 5) kareler.delete(kareler.keys().next().value!);
        return new Response(Uint8Array.from(atob(g.veri), (c) => c.charCodeAt(0)), { headers: { ...ORTAK, 'Content-Type': g.veri[0] === '/' ? 'image/jpeg' : 'image/webp' } });
      }
      if (!b) return json(400, { hata: SEC_METNI.gecersiz });
      if (yol === '/izle/cik') { if (!sinir.gec(`c|${b}`, SINIR.cikKisi, SINIR.dakika)) return json(429, { hata: 'Çok istek geldi, biraz bekle.' }); if (nab.get(k)?.son.has(b)) nabiz(k, b, true, adres); return json(200, { ok: true }); }
      if (yol === '/izle/mesaj') {
        if (!a.depo.mesaj) return json(404, { hata: 'yok' }); if (!sinir.gec(`m|${b}`, SINIR.mesajKisi, SINIR.dakika) || !sinir.gec(`n|${adres}`, SINIR.mesajAdres, SINIR.dakika)) return json(429, { hata: MESAJ_METNI.hizli });
        const m = mesajDenetle(v.y); if ('neden' in m) return json(422, { hata: MESAJ_METNI[m.neden] });
        const c = await a.depo.mesaj(k, b, m.y); for (const o of sakli.keys()) if (o.startsWith(`${k}|`)) sakli.delete(o); if (c.ok) return json(200, { ok: true });
        if (c.neden === 'davet-yok') sinir.gec(`y|${adres}`, SINIR.yanlisKod, SINIR.dakika); return json(c.neden === 'davet-yok' ? 404 : c.neden === 'hizli' || c.neden === 'kalabalik' ? 429 : 409, { hata: MESAJ_METNI[c.neden] ?? MESAJ_METNI.gecersiz });
      }
      if (!sinir.gec(`s|${b}`, SINIR.secKisi, SINIR.dakika) || !sinir.gec(`t|${adres}`, SINIR.secAdres, SINIR.dakika)) return json(429, { hata: 'Çok istek geldi, biraz bekle.' });
      const ad = adDenetle(v.ad); if ('neden' in ad) return json(422, { hata: SEC_METNI[ad.neden] }); if (v.taraf !== 'ferhat' && v.taraf !== 'volkan') return json(400, { hata: SEC_METNI.gecersiz });
      const s = await a.depo.sec(k, b, ad.ad, v.taraf); for (const o of sakli.keys()) if (o.startsWith(`${k}|`)) sakli.delete(o);
      if (!s.ok) { if (s.neden === 'davet-yok') sinir.gec(`y|${adres}`, SINIR.yanlisKod, SINIR.dakika); return json(s.neden === 'davet-yok' ? 404 : 409, { hata: SEC_METNI[s.neden] ?? SEC_METNI.gecersiz }); } return json(200, { ok: true });
    }
    if (i.method !== 'GET' && i.method !== 'HEAD') return json(405, { hata: 'yöntem' });
    if (gy) {
      if (sinir.dolu(`y|${adres}`, SINIR.yanlisKod, SINIR.dakika)) return json(429, { hata: 'Çok istek geldi, biraz bekle.' });
      const g = await a.depo.gorsel?.(gy[1], !!gy[2]); if (!g) { sinir.gec(`y|${adres}`, SINIR.yanlisKod, SINIR.dakika); return json(404, { hata: 'yok' }); }
      return new Response(Uint8Array.from(atob(g), (c) => c.charCodeAt(0)), { headers: { ...ORTAK, 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=3600', 'Cross-Origin-Resource-Policy': 'cross-origin' } });
    }
    if (yol === '/izle') return new Response(izleHtml(new URL(i.url).origin, new URL(i.url).searchParams.get('d')).replace('<body>', a.kamera ? '<body data-kamera="1">' : '<body>'), { headers: { ...ORTAK, 'Content-Type': 'text/html; charset=utf-8' } });
    const ad = yol.endsWith('.js') ? 'izle.js' : 'izle.css';
    try { return new Response(await a.dosya(ad), { headers: { ...ORTAK, 'Content-Type': ad === 'izle.js' ? 'text/javascript; charset=utf-8' : 'text/css; charset=utf-8' } }); } catch { return json(503, { hata: 'Sayfa hazır değil.' }); }
  };
}
