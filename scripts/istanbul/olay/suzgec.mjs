/**
 * Haber süzgeci. Kural: emin değilsek almayız.
 * Metin yalnız "hangi kalıba uyuyor" diye okunur; oyuna hiçbir haberin başlığı ya da cümlesi geçmez (başlığı kalip.mjs kendi yazar).
 */
const TR = { ı: 'i', İ: 'i', I: 'i', ş: 's', Ş: 's', ğ: 'g', Ğ: 'g', ü: 'u', Ü: 'u', ö: 'o', Ö: 'o', ç: 'c', Ç: 'c', â: 'a', Â: 'a', î: 'i', Î: 'i', û: 'u', Û: 'u' };
/** Türkçe harfleri sadeleştirir, işaretleri boşluğa çevirir; baştaki ve sondaki boşluk kelime sınırı içindir */
export const duz = (s) => ` ${String(s ?? '').replace(/&[a-z#0-9]+;/gi, ' ').replace(/[ıİIşŞğĞüÜöÖçÇâÂîÎûÛ]/g, (c) => TR[c]).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()} `;

/** Kelime başı kökler: bunlardan biri geçen haber hiç okunmaz */
export const YASAK = {
  olum: ['olu ', 'olum', 'oldu ', 'olen', 'olduren', 'oldur', 'olmus', 'hayatini kaybet', 'yasamini yitir', 'can verdi', 'can kaybi', 'cenaze', 'taziye', 'vefat', 'sehit', 'cinayet', 'intihar', 'ceset', 'bogul', 'defned', 'facia', 'felaket', 'anma ', 'yas ilan'],
  yaralanma: ['yarali', 'yarala', 'hastane', 'ambulans', 'tedavi', 'kaza', 'carpis', 'carpt', 'devril', 'ezil', 'zehirlen', 'mahsur', 'enkaz', 'yangin', 'yandi', 'alev', 'patla', 'infilak', 'cokme', 'coktu', 'goctu', 'gocuk', 'dustu', 'panik', 'can pazari', 'sel ', 'sele ', 'heyelan', 'hortum', 'yildirim', 'mudahale'],
  kayip: ['kayip', 'kaybol', 'aranan', 'araniyor', 'arama kurtarma', 'kacirildi', 'kacirma'],
  saldiri: ['saldiri', 'silah', 'bicak', 'kavga', 'dovul', 'darp', 'taciz', 'tecavuz', 'istismar', 'siddet', 'catisma', 'bomba', 'rehin', 'kursun', 'ates ac', 'vurul', 'savas', 'fuze', 'operasyon', 'gozalti', 'yakaland', 'supheli', 'uyusturucu', 'hirsiz', 'gasp', 'dolandir', 'kacak', 'polis', 'jandarma', 'holigan', 'taskinlik'],
  deprem: ['deprem', 'artci', 'sarsinti', 'afad', 'tsunami', 'richter', 'buyuklugunde'],
  teror: ['teror', 'orgut', 'deas', 'isid', 'pkk', 'feto', 'eylemci', 'canli bomba'],
  siyaset: ['cumhurbaskan', 'bakan ', 'bakani', 'bakanlig', 'baskan', 'milletvekil', 'meclis', 'parti', 'secim', 'aday', 'muhalefet', 'iktidar', 'siyas', 'hukumet', 'belediye baskan', 'kayyum', 'protesto', 'miting', 'gosteri yuruyus', 'grev', 'boykot', 'eylem', 'istifa', 'akp', 'chp', 'mhp', 'hdp', 'iyi parti', 'vali ', 'valisi', 'zirve', 'nato', 'ankara'],
  mahkeme: ['mahkeme', 'dava', 'savci', 'hakim', 'tutuk', 'iddianame', 'sorusturma', 'ceza', 'adliye', 'yargi', 'avukat', 'sanik', 'ihrac', 'beraat'],
  belirsiz: ['iddia', 'sosyal medyada', 'soylenti', 'dedikodu', 'yalanla', 'asilsiz', 'dezenformasyon', 'iptal edil', 'ertelen', 'tatbikat', 'gecen yil', 'gecen sene', 'yil once', 'yil donumu', 'yildonumu', 'tarihte bugun', 'arsiv', 'roportaj', 'dizi', 'film'],
};
/** Geçerse null; geçmezse nedeni (kural adı) */
export function yasakNedeni(metin) {
  const m = duz(metin);
  for (const [neden, kokler] of Object.entries(YASAK)) for (const k of kokler) if (m.includes(` ${k}`)) return neden;
  return null;
}
/** Haber tazeyse (son 36 saat, geleceğe yazılmamış) true */
export const taze = (an, simdi) => Number.isFinite(an) && an <= simdi + 10 * 60_000 && simdi - an < 36 * 3_600_000;
