/** Canlı maça bağlı olmayan ortak işler (sohbet, düzeltme, Autodarts bağlantısı): panele yeni işlem eklenmesin diye canlı maçın yolundan gider */
import { kopru } from '../../kopru';
import { EK_METNI, type EkCevap, type EkIs } from '../../ortak/istanbul/ek';

let ekNo = 0; const cihaz = Array.from(crypto.getRandomValues(new Uint8Array(6)), (x) => (x % 36).toString(36)).join('');
export async function ekIste(o: EkIs): Promise<EkCevap> {
  const c = (await kopru.istek('canli-yaz', { mac: 1, n: 0, k: `ek${cihaz}.${++ekNo}`, o: o as never })) as unknown as EkCevap;
  if (!c?.ek) throw new Error('Ortak alan daha güncellenmedi.'); if (!c.ok) throw new Error(EK_METNI[c.neden ?? 'gecersiz']); return c;
}
