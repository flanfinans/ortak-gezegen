/**
 * Deneme sunucusunun ortak kısmı: yan yana açılan iki pencere (Ferhat ve Volkan) aynı örnek veriyi ve aynı canlı maçı görür.
 * Her şey bellekte durur, sunucu kapanınca silinir. Canlı maçın kuralları gerçek olanın aynısıdır (src/ortak/istanbul/canli.ts).
 * Yalnız bu bilgisayardan ve sayfaya verilen anahtarla çalışır.
 */
import { CanliOda, canliHesap, type CanliOlay, type SiradakiPlan } from '../src/ortak/istanbul/canli';
import type { EkCevap, EkIs } from '../src/ortak/istanbul/ek';
import type { Taraf } from '../src/ortak/istanbul/kurallar';

/** Denemede "Özel leg" düğmesi için: maçın atışlarını doğrudan koyar (gerçekte böyle bir yol yoktur) */
class DenemeOdasi extends CanliOda { /** süren ortak maçı ekrandan okuyan; ortak maç yoksa undefined */ okuyan() { const m = this.acikKayit(); return m ? (m.kip === 'ekran' ? m.yazan : null) : undefined; } koy(e: CanliOlay[]) { const m = this.acikKayit(); if (!m || !canliHesap(m.ba, e)) return false; m.e = e; m.g = []; m.bek = null; m.surum++; return true; } }
type Oda = { canli: DenemeOdasi; kayitlar: Set<number>; no: number; alan: unknown };
export function odalarKur(a: { plan?: () => SiradakiPlan | null; /** maça bağlı olmayan işler (sohbet); tanımıyorsa null */ ek?: (ben: Taraf, o: EkIs) => EkCevap | null } = {}) {
  const odalar = new Map<string, Oda>();
  const al = (id: unknown): Oda => {
    if (typeof id !== 'string' || !/^[a-z0-9]{2,16}$/.test(id)) throw new Error('Oda geçersiz.'); let o = odalar.get(id);
    if (!o) { const kayitlar = new Set<number>(); o = { canli: new DenemeOdasi({ saat: Date.now, kayitli: (b) => kayitlar.has(b), plan: a.plan }), kayitlar, no: 0, alan: null }; odalar.set(id, o); if (odalar.size > 40) odalar.delete(odalar.keys().next().value!); }
    return o;
  };
  return (v: Record<string, unknown>): unknown => {
    const o = al(v.oda), ben: Taraf = v.ben === 'volkan' ? 'volkan' : 'ferhat';
    switch (v.ne) {
      case 'okuyan': return o.canli.okuyan();
      case 'canli-ac': return o.canli.ac(ben, v);
      case 'canli-bak': return o.canli.bak(ben, v as { surum?: number; gor?: boolean });
      case 'canli-yaz': { const x = v.o as { t?: string; e?: CanliOlay[] } | null, y = x ? a.ek?.(ben, x as EkIs) : null; if (y) return y; if (x?.t === 'koy') { o.canli.koy(x.e ?? []); return o.canli.bak(ben); } return o.canli.yaz(ben, v); }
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
