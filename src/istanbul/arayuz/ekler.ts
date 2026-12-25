/** Türkçe ad ekleri: Bebek’te, Moda’dan, Nişantaşı’ndaki. İzleyici sayfası da kullanır; başka bir şeye bağlı değildir. */
const SERT = 'fstkçşhp', IYELIK = /(dağı|hisarı|kavağı|feneri|düzü|suyu|başı|alanı|önü|oğlu|yolu|yatağı|değirmeni|limanı|burnu|mahallesi|çiftliği|taşı|meydanı|beyi|köprüsü|kulesi|sarayı|müzesi|müzeleri|kasrı|istasyonu|garı|stadı|tersanesi|köşkü|oteli|merkezi)$/;
export type Ek = 'da' | 'dan' | 'daki' | 'in' | 'a' | 'i';
/** Ekin kesme işaretli hali: ek('Bebek', 'dan') → "’ten" */
export function ek(ad: string, e: Ek): string {
  const k = ad.toLocaleLowerCase('tr-TR').replace(/2000$/, 'bin').replace(/â/g, 'a').replace(/î/g, 'i').replace(/û/g, 'u'), unlu = [...k].filter((h) => 'aeıioöuü'.includes(h)).at(-1) ?? 'a', ince = 'eiöü'.includes(unlu), yuv = 'oöuü'.includes(unlu), son = k.at(-1)!, acik = 'aeıioöuü'.includes(son), iye = IYELIK.test(k);
  const a = ince ? 'e' : 'a', i = ince ? (yuv ? 'ü' : 'i') : yuv ? 'u' : 'ı', d = iye ? 'nd' : SERT.includes(son) ? 't' : 'd';
  return `’${e === 'da' ? d + a : e === 'dan' ? `${d}${a}n` : e === 'daki' ? `${d}${a}ki` : e === 'in' ? `${acik ? 'n' : ''}${i}n` : e === 'a' ? `${iye ? 'n' : acik ? 'y' : ''}${a}` : `${iye ? 'n' : acik ? 'y' : ''}${i}`}`;
}
export const ekli = (ad: string, e: Ek) => ad + ek(ad, e);
