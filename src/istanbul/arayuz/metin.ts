/** Kartların, olayların ve başkanlığın görünen metinleri (kurallar oranlar.json'da; burada yalnız söz var). */
import { ORANLAR, type Olay, type SehirOlayTuru, type Taraf } from '../../ortak/istanbul/kurallar';
import { adi, para, semtBul } from './mantik';

export type KartMetni = { id: string; ad: string; soz: string; ne: string; simge: string };
/** soz: kartın esprisi · ne: ne olduğu */
export const KARTLAR: KartMetni[] = [
  { id: 'bayram', ad: 'Bayram kirası', soz: 'Ev sahibi bayramlaşmaya geldi, zarfı görünce kaldı.', ne: 'Bu maçın kirası iki kat. Kim kazanırsa.', simge: 'zarf' },
  { id: 'sis', ad: 'Boğaz’da sis', soz: 'Vapur kalkmadı, kiracı karşıda kaldı.', ne: 'Bu maçın kirası yarıya iner.', simge: 'sis' },
  { id: 'muhur', ad: 'Zabıta mührü', soz: 'Tabela ruhsatsızmış. Kimin şikâyet ettiği bilinmiyor.', ne: 'Rakibin bir oteli bir hafta kira getirmez.', simge: 'muhur' },
  { id: 'lodos', ad: 'Lodos', soz: 'Çatılar uçtu, iki taraf da şemsiyesini kaybetti.', ne: 'İki tarafın da birer oteli bir hafta kapalı.', simge: 'ruzgar' },
  { id: 'tanidik', ad: 'Tapuda tanıdık', soz: 'Halanın komşusunun oğlu orada çalışıyormuş.', ne: 'Sıradaki maç ödülün bir üst değer grubundan.', simge: 'tapu' },
  { id: 'pazarlik', ad: 'Kapalıçarşı pazarlığı', soz: 'Üç kez dükkândan çıktın, dördüncüde oldu.', ne: 'Sıradaki ödülde bir otel fazla kapabilirsin.', simge: 'fes' },
  { id: 'yarin-gel', ad: 'Bugün git, yarın gel', soz: 'Sistem yok. Öğleden sonra da olmayacak.', ne: 'Rakibinin bir düellosunu reddedebilirsin.', simge: 'gise' },
  { id: 'hisseli-tapu', ad: 'Hisseli tapu', soz: 'On yedi mirasçı imzaladı, bir otel sana düştü.', ne: 'Sahipsiz bir semtten bir otel senin.', simge: 'anahtar' },
  { id: 'kacak-kat', ad: 'Kaçak kat', soz: 'Gece çıkıldı, sabah hep oradaymış gibi durdu.', ne: 'Bir semtinin kirası bir hafta bir buçuk kat.', simge: 'kat' },
  { id: 'kayip-tapu', ad: 'Kayıp tapu bulundu', soz: 'Büfenin arkasından, bir de 1987 takvimi çıktı.', ne: 'Kapılmış bir otelin sana geri döner.', simge: 'tapu' },
  { id: 'emlakci', ad: 'Çok gezen emlakçı', soz: 'Ev görülmeye geldi, anahtarı geri vermedi.', ne: 'Rakibin ucuz semtlerinden birinden bir otel senin.', simge: 'anahtar' },
  { id: 'kiraci', ad: 'Eski kiracı', soz: 'Yirmi yıllık sözleşmeyi masaya koydu.', ne: 'Bu maçı kaybedersen kira ödemezsin.', simge: 'zarf' },
  { id: 'cay', ad: 'Çaylar şirketten', soz: 'Hesabı ödemek için kavga ettiniz, o kazandı.', ne: `Rakibinden ${ORANLAR.sansKartlari.kartlar.map((k) => (k.tur === 'rakipten' ? k.akce : 0)).find(Boolean)} akçe.`, simge: 'cay' },
  { id: 'define', ad: 'Marmaray kazısı', soz: 'Kazıdan bir gemi daha çıktı, içinde de küp.', ne: 'Kasana 1.500 akçe.', simge: 'kup' },
  { id: 'marti', ad: 'Simidi martı kaptı', soz: 'Göz göze geldiniz. Kazanan belliydi.', ne: 'Kasandan 400 akçe gider.', simge: 'marti' },
  { id: 'imar', ad: 'İmar affı', soz: 'Bahçedeki kümes artık resmen iki ev.', ne: 'Bir semtine iki ev eklenir.', simge: 'ev' },
];
export const kartBul = (id: string) => KARTLAR.find((k) => k.id === id) ?? KARTLAR[0];
/** Kartın o maçta gerçekten yaptığı */
export function kartSonucu(o: Pick<Extract<Olay, { tur: 'kart' }>, 'kim' | 'kart' | 'etki'>): string {
  const e = o.etki, b = e.bakiye?.[o.kim] ?? 0;
  if (e.yerine) return `Uygulanacak yer yoktu, yerine ${para(b)}`;
  if (e.kira !== undefined) return e.kira > 100 ? 'Maçın kirası iki kat' : 'Maçın kirası yarıya indi';
  if (e.af) return 'Kaybederse kira ödemez';
  if (e.kapali) return `${e.kapali.map((k) => `${semtBul(k.semt).ad} (${adi(k.kim)})`).join(', ')}: 1 otel bir hafta kapalı`;
  if (e.zam) return `${semtBul(e.zam.semt).ad} kirası bir hafta ${yuzdeSoz(e.zam.yuzde)}`;
  if (e.bos) return `${semtBul(e.bos).ad} semtinden 1 otel`;
  if (e.otel) return e.otel.geri ? `${semtBul(e.otel.semt).ad} semtindeki otelini geri aldı` : `${semtBul(e.otel.semt).ad} semtinden 1 otel kaptı`;
  if (e.ev) return `${semtBul(e.ev.semt).ad} semtine ${e.ev.adet} ev`;
  if (e.ek) return e.ek === 'ustGrup' ? 'Sıradaki ödülü bir üst gruptan' : e.ek === 'fazlaOtel' ? 'Sıradaki ödülde bir otel fazla' : 'Bir düelloyu reddedebilir';
  return b >= 0 ? `Kasasına ${para(b)}` : `Kasasından ${para(-b)} gitti`;
}
export const OLAY_ADI: Record<SehirOlayTuru, string> = { hava: 'Sert hava', trafik: 'Trafik kilitlendi', kopru: 'Köprü kapalı', bogaz: 'Boğaz trafiğe kapandı', tanker: 'Tanker arızalandı', 'mac-gunu': 'Maç günü', konser: 'Konser gecesi', festival: 'Festival', elektrik: 'Elektrik kesintisi', su: 'Su kesintisi', 'sira-disi': 'Şehirde bir tuhaflık' };
export const yuzdeSoz = (y: number) => (y === 200 ? 'iki kat' : y === 150 ? 'bir buçuk kat' : y === 50 ? 'yarı yarıya' : y > 100 ? `%${y - 100} fazla` : y < 100 ? `%${100 - y} az` : 'aynı');
export const deger = (n: number) => n.toLocaleString('tr-TR');
const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
/** "2027-01" → "Ocak 2027" */
export const ayAdi = (ay: string) => `${AYLAR[Number(ay.slice(5, 7)) - 1] ?? ''} ${ay.slice(0, 4)}`;
export const UNVAN = 'İstanbul Belediye Başkanı';
export const digeri = (t: Taraf): Taraf => (t === 'ferhat' ? 'volkan' : 'ferhat');
