/**
 * Kameranın maç kaydı: yalnız sayılar. Cihaz maç boyunca toplar, sunucu bellekte tutar (veritabanına yazılmaz), maç sonunda iki oyuncu görür.
 * Görüntü, ses, ad, adres ya da konum içermez.
 */
import type { KamRol } from './kamera';
import type { Taraf } from './kurallar';
/** Yolda düz sayı dizisi olarak gider; sıra budur */
export const OZET_ALAN = ['sn', 'enAz', 'boy', 'fps', 'kbit', 'donma', 'donmaSn', 'kopma', 'yeniden', 'kayip', 'kayipCok', 'gecikme', 'gecikmeCok', 'kamera'] as const;
/** sn: yayında geçen süre · enAz, boy: görüntünün kısa kenarı, en düşük ve en çok görülen · fps: onda bir · kayip: binde bir · kamera: kablo ya da kamera kaç kez koptu */
export type OzetSayi = Record<(typeof OZET_ALAN)[number], number>;
export type KamOzet = OzetSayi & { kim: Taraf; rol: KamRol };
/** Bir ekranın izlerken yaşadığı: takılma, toplam saniye, yeniden bağlanma */
export type Izlenen = { donma: number; donmaSn: number; yeniden: number };
export type MacOzeti = { /** maç sürüyor */ suren: boolean; l: KamOzet[] };
export const ozetYaz = (o: OzetSayi): number[] => OZET_ALAN.map((a) => Math.max(0, Math.min(9_999_999, Math.round(o[a]) || 0)));
export function ozetOku(v: unknown): KamOzet[] {
  if (!Array.isArray(v)) return []; const l: KamOzet[] = [];
  for (const x of v as { kim?: unknown; rol?: unknown; v?: unknown }[]) if (x && (x.kim === 'ferhat' || x.kim === 'volkan') && (x.rol === 'oyuncu' || x.rol === 'tahta') && Array.isArray(x.v) && x.v.length === OZET_ALAN.length && x.v.every((n) => Number.isInteger(n) && n >= 0)) l.push({ kim: x.kim, rol: x.rol, ...(Object.fromEntries(OZET_ALAN.map((a, i) => [a, (x.v as number[])[i]])) as OzetSayi) });
  return l;
}
/** Kadraj ölçüsü birkaç nokta oynar (556, 496): bilinen adıyla yazılır */
const boyAdi = (n: number) => `${[480, 540, 720, 1080].find((x) => Math.abs(x - n) <= 20) ?? n}p`;
const ondalik = (n: number) => n.toLocaleString('tr-TR', { maximumFractionDigits: 1 }), sure = (sn: number) => (sn < 60 ? `${sn} saniye` : `${Math.round(sn / 60)} dakika`);
/** Tek kameranın iki satırlık özeti: ne gönderdi · ne sorun yaşadı */
export function ozetSoz(o: OzetSayi, i?: Izlenen): [string, string] {
  const s: string[] = []; if (o.donma) s.push(`${o.donma} kez dondu (toplam ${sure(o.donmaSn)})`); if (o.kamera) s.push(`kamera ${o.kamera} kez koptu`); if (o.kopma) s.push(`bağlantı ${o.kopma} kez koptu`); if (o.yeniden) s.push(`${o.yeniden} kez yeniden bağlandı`); if (i?.donma) s.push(`bu ekranda ${i.donma} kez takıldı (toplam ${sure(i.donmaSn)})`); if (i?.yeniden) s.push(`bu ekran ${i.yeniden} kez yeniden bağlandı`);
  const y = s.length ? s.join(', ') : 'Donma ve kopma yok', kayip = `paket kaybı ${o.kayip ? `%${ondalik(o.kayip / 10)}` : 'yok'}${o.kayipCok >= 20 ? ` (en çok %${ondalik(o.kayipCok / 10)})` : ''}`, gecikme = o.gecikme ? `, gecikme ${o.gecikme} ms${o.gecikmeCok > o.gecikme * 2 && o.gecikmeCok > 150 ? ` (en çok ${o.gecikmeCok})` : ''}` : '';
  return [`${sure(o.sn)}, ${boyAdi(o.boy)}${o.enAz && boyAdi(o.enAz) !== boyAdi(o.boy) && o.enAz < o.boy ? ` (en az ${boyAdi(o.enAz)})` : ''}, saniyede ${Math.round(o.fps / 10)} kare, ${ondalik(o.kbit / 1000)} Mbit`, `${y[0].toLocaleUpperCase('tr-TR')}${y.slice(1)}; ${kayip}${gecikme}.`];
}
