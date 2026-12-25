/**
 * Deneme sunucusunun izleyici kısmı: oda bellekte durur, pencere kapanınca silinir. Oyuncu yolu (/deneme/izleyici) yalnız bu
 * bilgisayardan ve sayfaya verilen anahtarla çalışır; izleyici yolu (/izle) gerçek paneldekiyle aynı koddur.
 */
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import { izleyiciSunucusu, type IzleyiciAyar } from '../ev-sahibi/izleyici-sunucu';
import { IzleyiciOdasi } from '../src/ortak/istanbul/izleyici';
import { odalarKur } from './oda';

export const ANAHTAR = randomBytes(24).toString('base64url');
export const yerelMi = (i: IncomingMessage) => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(i.socket.remoteAddress ?? '');
export function izleyiciKur(a: { taban: () => string; dosya: IzleyiciAyar['dosya'] }) {
  const oda = new IzleyiciOdasi({ saat: Date.now, rastgele: () => randomBytes(16).toString('base64url'), ozet: async (s) => createHash('sha256').update(s).digest('hex') });
  const isle = izleyiciSunucusu({ depo: { bak: (k, b) => oda.bak(k, b), sec: (k, b, ad, t) => oda.sec(k, b, ad, t), nabiz: (k, g, c) => oda.nabiz(k, g, c), gorsel: (k, d) => oda.gorsel(k, d), mesaj: (k, b, y) => oda.mesaj(k, b, y), tahta: (k) => oda.tahta(k) }, dosya: a.dosya });
  const ortak = odalarKur(), anahtarli = (v: unknown) => { const x = Buffer.from(String(v ?? '')), y = Buffer.from(ANAHTAR); return x.length === y.length && timingSafeEqual(x, y); };
  return {
    /** Node isteğini Request'e çevirip açık yola verir */
    async acik(i: IncomingMessage, govde: Buffer | null) {
      const h = new Headers(); for (const k of ['content-type', 'sec-fetch-site']) { const v = i.headers[k]; if (typeof v === 'string') h.set(k, v); }
      return isle(new Request(new URL(i.url ?? '/', a.taban()), { method: i.method, headers: h, ...(i.method === 'POST' ? { body: new Uint8Array(govde ?? Buffer.alloc(0)) } : {}) }), i.socket.remoteAddress ?? '');
    },
    /** İki pencerenin paylaştığı oda: canlı maç ve örnek veri */
    oda(i: IncomingMessage, govde: Buffer): { kod: number; veri: unknown } {
      if (!yerelMi(i) || !anahtarli(i.headers['x-deneme'])) return { kod: 403, veri: { hata: 'Bu işlem yalnız deneme bilgisayarında.' } };
      try { return { kod: 200, veri: ortak(JSON.parse(govde.toString('utf8')) as Record<string, unknown>) }; } catch (e) { return { kod: 400, veri: { hata: (e as Error).message } }; }
    },
    /** Oyuncu yolu: { ne: 'ac' | 'yay' | 'kapat' | 'secim' } */
    async oyuncu(i: IncomingMessage, govde: Buffer): Promise<{ kod: number; veri: unknown }> {
      if (!yerelMi(i) || !anahtarli(i.headers['x-deneme'])) return { kod: 403, veri: { hata: 'Bu işlem yalnız deneme bilgisayarında.' } };
      try {
        const v = JSON.parse(govde.toString('utf8')) as { ne?: string; yayin?: unknown; baslangic?: unknown; ben?: string; sqlsiz?: boolean; ad?: unknown; veri?: unknown; yatay?: unknown; dikey?: unknown; saat?: unknown; n?: unknown; dur?: unknown; ok?: unknown; sil?: unknown; oda?: unknown }, kim = v.ben === 'volkan' ? 'volkan' : 'ferhat';
        if (v.ne === 'ac') { const d = await oda.ac(kim); if (v.sqlsiz) return { kod: 200, veri: { baglanti: `${a.taban()}izle#${d.kod}`, kapanir: d.kapanir } }; const g = randomBytes(16).toString('base64url'); await oda.ek({ gorsel: g }); return { kod: 200, veri: { baglanti: `${a.taban()}izle?d=${g}#${d.kod}`, kapanir: d.kapanir, davetiye: true } }; }
        if (v.ne === 'ek') return { kod: 200, veri: await oda.ek({ yatay: v.yatay, dikey: v.dikey, saat: v.saat }) };
        if (v.ne === 'gorsel-liste') return { kod: 200, veri: oda.gorselListe() };
        if (v.ne === 'gorsel-oku') return { kod: 200, veri: { veri: oda.gorselOku(v.ad) } };
        if (v.ne === 'gorsel-yaz') return { kod: 200, veri: oda.gorselYaz(kim, v.ad, v.veri) };
        if (v.ne === 'yay') return { kod: 200, veri: oda.yay(v.yayin) };
        if (v.ne === 'mesaj') return { kod: 200, veri: oda.mesajAyar(v.n, v.dur) };
        if (v.ne === 'tahta') return { kod: 200, veri: oda.tahtaAyar(v.dur) };
        if (v.ne === 'tahta-yaz') return { kod: 200, veri: oda.tahtaYaz(kim, v, typeof v.oda === 'string' ? (ortak({ ne: 'okuyan', oda: v.oda }) as 'ferhat' | 'volkan' | null | undefined) : undefined) };
        if (v.ne === 'kapat') return { kod: 200, veri: { kapandi: oda.iptal() } };
        if (v.ne === 'secim') return { kod: 200, veri: oda.secimler(Number(v.baslangic)) };
        return { kod: 400, veri: { hata: 'İstek geçersiz.' } };
      } catch (e) { return { kod: 400, veri: { hata: (e as Error).message } }; }
    },
  };
}
