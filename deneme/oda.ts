/**
 * Deneme sunucusunun ortak kısmı: yan yana açılan iki pencere (Ferhat ve Volkan) aynı örnek veriyi ve aynı canlı maçı görür.
 * Her şey bellekte durur, sunucu kapanınca silinir. Canlı maçın kuralları gerçek olanın aynısıdır (src/ortak/istanbul/canli.ts).
 * Yalnız bu bilgisayardan ve sayfaya verilen anahtarla çalışır.
 */
import { CanliOda, canliHesap, type CanliOlay, type SiradakiPlan } from '../src/ortak/istanbul/canli';
import type { EkCevap, EkIs, YarimIs } from '../src/ortak/istanbul/ek';
import type { Taraf } from '../src/ortak/istanbul/kurallar';
import { OtoOda, type OtoIsleri, type OtoYazCevap } from '../src/ortak/istanbul/oto';
import { randomBytes } from 'node:crypto';

/** Denemede "Özel leg" düğmesi için: maçın atışlarını doğrudan koyar (gerçekte böyle bir yol yoktur) */
class DenemeOdasi extends CanliOda { /** süren ortak maçı ekrandan okuyan; ortak maç yoksa undefined */ okuyan() { const m = this.acikKayit(); return m ? (m.kip === 'ekran' ? m.yazan : null) : undefined; } koy(e: CanliOlay[]) { const m = this.acikKayit(); if (!m || !canliHesap(m.ba, e)) return false; m.e = e; m.g = []; m.bek = null; m.surum++; return true; } }
type Oda = { canli: DenemeOdasi; oto: OtoOda; kayitlar: Set<number>; no: number; alan: unknown };
export function odalarKur(a: { plan?: () => SiradakiPlan | null; /** maça bağlı olmayan işler (sohbet); tanımıyorsa null */ ek?: (ben: Taraf, o: EkIs) => EkCevap | null } = {}) {
  const odalar = new Map<string, Oda>();
  const al = (id: unknown): Oda => {
    if (typeof id !== 'string' || !/^[a-z0-9]{2,16}$/.test(id)) throw new Error('Oda geçersiz.'); let o = odalar.get(id);
    if (!o) { const kayitlar = new Set<number>(), oto: OtoOda = new OtoOda({ saat: Date.now, rastgele: () => randomBytes(16).toString('hex'), macVar: () => !!odalar.get(id)?.canli.otoMac() }); if (!id.startsWith('ad')) oto.ac(false); /* "ad…" odaları gerçekteki gibi açık başlar; tuş ve ekran okuma denemeleri bağlantı kapalıyken koşar */ o = { oto, canli: new DenemeOdasi({ saat: Date.now, kayitli: (b) => kayitlar.has(b), plan: a.plan, oto: () => oto.acikMi }), kayitlar, no: 0, alan: null }; odalar.set(id, o); if (odalar.size > 40) odalar.delete(odalar.keys().next().value!); }
    return o;
  };
  /** Autodarts bağlantısının işleri (istanbul-5.sql ile aynı cevaplar); cihaz isteğin anahtarından bilinir */
  const otoIs = (q: Oda, ben: Taraf, k: unknown, o: OtoIsleri, odul = false): EkCevap => {
    const y = { simdi: Date.now(), ek: true as const, ok: true }, red = (ok: boolean): EkCevap => (ok ? y : { ...y, ok: false, neden: 'gecersiz' });
    switch (o.t) {
      case 'oto-bak': return { ...y, oto: q.oto.bak(String(k).split('.')[0], o, q.canli.otoMac()) };
      case 'oto-ac': if (typeof o.acik !== 'boolean') return red(false); q.oto.ac(o.acik); q.canli.tazele(); return y;
      case 'oto-bagla': return { ...y, kod: q.oto.bagla(ben) };
      case 'oto-kaldir': return q.oto.kaldir(o.id) ? y : { ...y, ok: false, neden: 'yok' };
      case 'oto-kim': return red(q.oto.eslestir(o.k, o.n)); case 'oto-kim-sil': q.oto.eslesmeSil(); return y; case 'oto-say': return red(q.oto.say());
      /* istanbul-10.sql → ortak_istanbul_oto_degistir ile aynı sıra: önce engel, sonra eşleme, sonra puanlar. cevir: dart kaydını ev.ts çevirir */
      case 'oto-degistir': { const m = q.oto.bagliMac(), e = m === null ? null : q.canli.cevrilir(m, odul); if (e) return { ...y, ok: false, neden: e }; const r = q.oto.degistir(o.k, o.n); if (!r.ok) return red(false); const b = r.mac === undefined ? null : q.canli.cevir(r.mac); return { ...y, ...(b === null ? {} : { cevir: b }) }; }
      case 'oto-deneme': { const d = q.oto.deneme(ben, String(k).split('.')[0], o); return d ? { ...y, deneme: d } : red(false); }
    }
  };
  return (v: Record<string, unknown>): unknown => {
    /* eklentinin yolladığı skor: hangi odanın olduğu yalnız anahtardan bilinir */
    if (v.ne === 'skor') { let c: OtoYazCevap = { ok: false, neden: 'anahtar' }; for (const q of odalar.values()) { c = q.oto.yaz(String(v.k), v.s, v.y === true); if (c.neden !== 'anahtar') break; } return c; }
    const o = al(v.oda), ben: Taraf = v.ben === 'volkan' ? 'volkan' : 'ferhat';
    switch (v.ne) {
      case 'okuyan': return o.canli.okuyan();
      case 'canli-ac': return o.canli.ac(ben, v);
      case 'canli-bak': return o.canli.bak(ben, v as { surum?: number; gor?: boolean });
      case 'canli-yaz': { const x = v.o as { t?: string; e?: CanliOlay[] } | null, y = x ? a.ek?.(ben, x as EkIs) : null; if (y) return y; if (x?.t === 'yarim' || x?.t === 'yarim-kaydet') return o.canli.yarimIs(ben, x as YarimIs); if (x?.t?.startsWith('oto-')) return otoIs(o, ben, v.k, x as OtoIsleri, v.odul === true); if (x?.t === 'koy') { o.canli.koy(x.e ?? []); return o.canli.bak(ben); } return o.canli.yaz(ben, v); }
      /** dart kaydına yazılan maçın başlangıcı */
      case 'kayit': o.kayitlar.add(Number(v.b)); return {};
      case 'alan-oku': return v.no === o.no ? { no: o.no } : { no: o.no, alan: o.alan };
      /** no: yazanın gördüğü son hal; arada başkası yazdıysa kabul edilmez */
      case 'alan-yaz': if (v.no !== o.no) return { oldu: false, no: o.no, alan: o.alan }; o.alan = v.alan; o.no++; return { oldu: true, no: o.no };
      case 'sifirla': { const id = v.oda as string; odalar.delete(id); return {}; }
      default: throw new Error('İstek geçersiz.');
    }
  };
}
