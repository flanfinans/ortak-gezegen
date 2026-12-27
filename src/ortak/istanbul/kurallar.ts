/**
 * İstanbul oyunu · KURALLAR (tek kaynak). Sahiplik hiçbir yerde saklanmaz: dart maçları + hamle kayıtlarından her seferinde
 * baştan hesaplanır; aynı kayıtlar her cihazda aynı sonucu verir. Oranlar oranlar.json'dadır.
 * Panel sunucuları aynı kuralı doğrulama için kullanır (Python karşılığı: ev-sahibi/istanbul_kurallar.py; ikisi de
 * testler/istanbul-vektorler.json ile sınanır).
 *
 * Sözlük: ekranda "leg", "set", "otel"; kodda leg = oyun, set = maç, otel = parsel (yer ve binası tek alım).
 *
 * Hesap sırası: bütün olaylar zamana göre tek sıraya dizilir (maç = bitişi, hamle = sunucunun yazdığı an).
 *  - gece yarısı (İstanbul): o an elde olan oteller ve yapılar kasadan kira getirir; başkan rakibin kirasından vergi alır.
 *  - ay sonu: en değerli şehrin sahibi başkan olur.
 *  - maç başı: Büyük Maç yapısı ve özel leg, setin başlangıç anından ve o anki haritadan bulunur.
 *  - maç: dökümü varsa leg leg şans kartları, atış ödülleri, özel leg ve otel düelloları işlenir → kazanan farka göre akçe
 *         alır → Büyük Maç kabul edildiyse yapı kazananın olur → seri bittiyse simge yapı hakkı doğar → izleyici evi.
 *  - şehir olayı: belirli semtlerin kirasını bir hafta değiştirir.
 *  - hamle: ev seçimi, satın alma, geri alma, yapı seçimi…; yalnız o anki duruma göre geçerliyse uygulanır (nedeni "reddedilen"de).
 *  - silinen maç: hiç oynanmamış gibi; akçesi ve değiştirdiği oteller düşer, sonrası yeniden hesaplanır.
 *  - 3. sürümden önceki ödül seçimleri ve semt düelloları okunur ama işlemez: harita evlerden baştan başladı.
 */
import oranlarJson from './oranlar.json';
import semtlerJson from './semtler.json';
import komsularJson from './komsular.json';
import { dokumAc, karma32, type AcikDokum, type Dokum, type MacBasi, type OzelAtis, type Teklif } from './dokum';

export type Taraf = 'ferhat' | 'volkan';
export const TARAFLAR: Taraf[] = ['ferhat', 'volkan'];
export const rakip = (t: Taraf): Taraf => (t === 'ferhat' ? 'volkan' : 'ferhat');

export type Grup = 1 | 2 | 3 | 4 | 5;
export type SemtTanim = { id: string; ad: string; ilce: string; grup: Grup; /** binaların kaçı gerçek otel; kalanı apartman */ otel?: number; /** gerçek konut kirası, ₺/m² · ay */ kira?: number };
export type YapiTuru = 'kopru' | 'muze' | 'otel' | 'diger' | 'ibadet';
export type SimgeTanim = { id: string; ad: string; /** ibadet: şehirde görünür, oyunda yapı olmaz */ tur: YapiTuru };
export type Oranlar = {
  surum: number; baslangic: string; oyuncular: Record<Taraf, string>; paraAdi: string; baslangicBakiyesi: number;
  /** set kazancı, farka göre */ setAkce: Record<string, number>; /** leg farkı bilinmeyen eski set */ eskiSetAkce: number;
  otelFiyat: Record<string, number>; grupOtel: Record<string, number>; /** otelin günlük kirası */ grupKira: Record<string, number>; /** apartmanın günlük kirası: semtin gerçek kirası (₺/m²) / bolen; baslangic'tan önceki geceler otelle aynı */ apartmanKira: { bolen: number; baslangic: string }; /** semtin sahibine kira yüzdesi */ sahipKira: number; gunlukKiraTavani: number;
  geriAlDakika: number; macKilidiSaat: number;
  yapiGelir: Record<Exclude<YapiTuru, 'ibadet'>, number>; yapiGunluk: number;
  buyukMac: { kacta: number; sahipsizKat: number; dinlenme: number };
  ozelLeg: { adet: number; sinirYuzde: number }; teklif: { oyuncuBasina: number; grupFarki: number };
  atisOdul: { ucDouble: number; ucTriple: number; bigFish: number; bigFishBitmeden: number; bigFishGrup: number; macBasina: number };
  ev: { kira: number; deger: number; semtSiniri: number; izleyici: number };
  sehirDegeri: { semt: Record<string, number>; otel: Record<string, number>; simge: number };
  baskanlik: { vergi: number };
  olaylar: { sureGun: number; enAz: number; enCok: number; buyukAraGun: number; kucukGunde: number; semtSiniri: number };
  izleyici: { sureSaat: number; adUzunlugu: number; enFazla: number; dakikadaIstek: number };
  sansKartlari: { acik: boolean; macBasinaEnFazla: number; yerineAkce: number; kartlar: KartTanim[] };
};
export type KartTanim = { id: string; agirlik: number } & (
  | { tur: 'mac-kira' | 'rakip-kira'; yuzde: number } | { tur: 'otel-kapat'; kime: 'rakip' | 'iki'; gun: number } | { tur: 'yarim' } | { tur: 'bedava-otel' }
  | { tur: 'duello-red' } | { tur: 'bos-otel'; enCokGrup: number } | { tur: 'zam'; yuzde: number; gun: number } | { tur: 'geri-otel' }
  | { tur: 'otel-kap'; enCokGrup: number } | { tur: 'rakipten' | 'kasadan' | 'kasaya'; akce: number } | { tur: 'ev'; adet: number });
export const ORANLAR = oranlarJson as unknown as Oranlar;
export const SEMTLER = semtlerJson.semtler as SemtTanim[];
export const SIMGELER = semtlerJson.simgeler as SimgeTanim[];
export const KOMSU = komsularJson.komsu as Record<string, string[]>;
/** Suyu aşan bağlantılar (köprü, tünel, vapur): haritada ince çizgi */
export const GECISLER = komsularJson.gecis as [string, string, 'kopru' | 'tunel' | 'vapur'][];

/** Dart maçının kurallara gereken alanları (DartMacDTO'nun parçası) */
export type KuralMac = { id: string; seriId: string | null; oyuncu1: string; oyuncu2: string; skor1: number; skor2: number; kazanan: string; baslangic: string; bitis: string; silindi: boolean; /** oyun oyun kazanan (döküm bununla tutmalı) */ oyunlar?: number[] };
export type KuralSeri = { id: string; no: number; oyuncu1: string; oyuncu2: string; olusturmaZamani?: string };

/** Eski seri: leg skorları bilinmeyen, elle girilen sonuç. n: maç no · f, v: set · d: set değeri (TL) · o: ödendi · s: süren seri bu skordan başlar (seri kimliği; 'yeni': kayıttan sonra açılacak ilk seri) */
export type EskiSonuc = { n: number; f: number; v: number; d: number; o: 0 | 1; s?: string };
export type EskiTur = 'semt' | 'otel' | 'duello' | 'duello-geri' | 'duello-red' | 'kart';
export type HamleTur = EskiTur | 'ev-sec' | 'al' | 'al-geri' | 'big-fish' | 'simge' | 'eski-sonuc' | 'eski-sonuc-sil' | 'eski-odendi' | 'ilk-oyun' | 'mac-birakildi' | 'dokum';
export const ESKI_TURLER: readonly string[] = ['semt', 'otel', 'duello', 'duello-geri', 'duello-red'];
export type Hamle = {
  id: number; tur: HamleTur; kim: Taraf; zaman: string;
  /** al: otel sayısı · al-geri, eski-sonuc-sil, eski-odendi: hamle no · big-fish: maç · simge: seri */
  hedef?: string | null;
  /** al, big-fish: semt · ev-sec: Ferhat'ın evi · simge: yapı */
  semt?: string | null;
  /** ev-sec: Volkan'ın evi */
  konan?: string | null;
  /** ilk-oyun / mac-birakildi / dokum: maçın başlangıç anı */
  baslangic?: string | null;
  /** dokum: maçın dökümü (dokum.ts) · eski-sonuc: EskiSonuc · eski-odendi: ödendi mi */
  veri?: Dokum | EskiSonuc | { o: 0 | 1 } | null;
};
export type SehirOlayTuru = 'hava' | 'trafik' | 'kopru' | 'bogaz' | 'tanker' | 'mac-gunu' | 'konser' | 'festival' | 'elektrik' | 'su' | 'sira-disi';
export const SEHIR_OLAY_TURLERI: SehirOlayTuru[] = ['hava', 'trafik', 'kopru', 'bogaz', 'tanker', 'mac-gunu', 'konser', 'festival', 'elektrik', 'su', 'sira-disi'];
/** Şehirde olan bir şey: toplama betiği yazar, iki taraf da aynı satırı okur */
export type SehirOlayi = { id: number; zaman: string; boy: 'buyuk' | 'kucuk'; tur: SehirOlayTuru; baslik: string; kaynak: string; adres?: string | null; semtler: string[]; /** bir hafta kira yüzdesi */ yuzde: number; ornek?: boolean; /** haritadaki yeri (yapı kimliği); yalnız görüntü için, hesaba girmez */ yer?: string | null };
export type Girdi = { maclar: KuralMac[]; seriler: KuralSeri[]; hamleler: Hamle[]; olaylar?: SehirOlayi[]; /** şu an (ms): gece yarısının ve ay sonunun geldiğini bilmek için */ simdi?: number; /** süren maçın başlangıcı: maç başı duyuruları Durum.bas'ta döner */ canli?: string };

export type SemtDurum = {
  /** otellerin yarısından fazlası kimdeyse o; yoksa sahipsiz */ sahip: Taraf | null;
  ferhat: number; volkan: number; /** eklenen evler (yalnız varsa) */ ev?: number;
};
/** Süreli etkiler: olay (semtin bütün kirası), zam (kim'in kirası), kapali (kim'in bir oteli kira getirmez), gunluk (bütün kira; semt boş, kim null: iki taraf). bas/bitis mikrosaniye */
export type Etki = { tur: 'olay' | 'zam' | 'kapali' | 'gunluk'; semt: string; kim: Taraf | null; yuzde: number; bas: number; bitis: number; kaynak: string };
/** yarim: sonraki alım yarı fiyatına · duelloRed: bir otel düellosunu reddetme hakkı */
export type Ekler = { yarim: number; duelloRed: number };
export type KartEtki = {
  akce?: Partial<Record<Taraf, number>>; /** rakipten geçen otel */ kapilan?: string; /** kasadan gelen otel */ otel?: string; ev?: { semt: string; adet: number };
  kapali?: { semt: string; kim: Taraf }[]; zam?: { semt: string; yuzde: number }; /** bu gecenin kirası */ kira?: { kim: Taraf | null; yuzde: number }; ek?: keyof Ekler; /** kart uygulanamadı, yerine akçe */ yerine?: true;
};
export type Baskan = { ay: string; kim: Taraf | null; deger: Record<Taraf, number> };
export type Hak = { tur: 'big-fish'; macId: string; no: number; kim: Taraf; zaman: string } | { tur: 'simge'; seriId: string; seriNo: number; kim: Taraf; zaman: string };
export type OzelLeg = { /** 1–4: 2.–5. leg */ leg: number; /** bos: sahipsiz semtten bedava otel · sinir: birer otel ortada */ tur: 'bos' | 'sinir'; /** bedava ödülün semti (sınırda itiraz edilirse de bu) */ semt: string | null; /** sınır: Ferhat'ın ve Volkan'ın ortaya koyduğu */ a?: string; b?: string };
/** Maç başı duyuruları: setin başlangıç anından bulunur, kimse seçemez */
export type Baslik = { buyuk: string | null; ozel: OzelLeg | null };
export type AtisTuru = 'double' | 'triple' | 'big-fish';
export type Alim = { id: number; kim: Taraf; semt: string; adet: number; tutar: number; yarim: boolean; zaman: string; /** o ana kadar sayılan maç */ mac: number };
export type EskiKayit = EskiSonuc & { id: number; kim: Taraf; zaman: string; /** ödendi işaretinin konduğu an */ oz?: string };
/** Her olayın defterdeki karşılığı: k kasa · p otel [semt, kim, adet] · s sahibi değişen semt [semt, yeni, eski] */
export type Fis = { k?: Partial<Record<Taraf, number>>; p?: [string, Taraf, number][]; s?: [string, Taraf | null, Taraf | null][] };
export type Olay = Fis & { zaman: string } & (
  | { tur: 'mac'; macId: string; kazanan: Taraf; skor: [number, number]; akce: number }
  | { tur: 'kart'; macId: string; kim: Taraf; kart: string; neden: '180' | 'tek-ok'; oyun: number; etki: KartEtki }
  | { tur: 'atis'; macId: string; kim: Taraf; ne: AtisTuru; oyun: number; /** Big Fish oyunu bitirdi mi */ bitirdi: boolean; akce: number; /** üç triple'ın oteli */ semt: string | null }
  | { tur: 'ozel-leg'; macId: string; kazanan: Taraf; oyun: number; ne: 'bos' | 'sinir'; semt: string; adet: number }
  | { tur: 'otel-duello'; macId: string; kim: Taraf; kazanan: Taraf; oyun: number; /** el değiştiren otel; null: akçe ödendi */ semt: string | null; akce: number }
  | { tur: 'duello-red'; macId: string; kim: Taraf; istenen: string }
  | { tur: 'buyuk-mac'; macId: string; kim: Taraf; yapi: string; onceki: Taraf | null }
  | { tur: 'ev'; macId: string; kim: Taraf; semt: string; adet: number }
  | { tur: 'kira'; gun: string; otel: Record<Taraf, number>; yapi: Record<Taraf, number>; vergi: { kim: Taraf; tutar: number } | null }
  | { tur: 'baskan'; ay: string; kim: Taraf | null; onceki: Taraf | null; deger: Record<Taraf, number> }
  | { tur: 'sehir-olayi'; olayId: number; boy: 'buyuk' | 'kucuk'; cesit: SehirOlayTuru; semtler: string[]; yuzde: number }
  | { tur: 'ev-sec'; kim: Taraf; evler: Evler }
  | { tur: 'al'; hamleId: number; kim: Taraf; semt: string; adet: number; tutar: number }
  | { tur: 'al-geri'; hamleId: number; kim: Taraf; semt: string; adet: number; tutar: number }
  | { tur: 'big-fish'; macId: string; kim: Taraf; semt: string; adet: number }
  | { tur: 'eski-mac'; kim: Taraf; mac: number; akce: number }
  | { tur: 'eski-sonuc'; hamleId: number; no: number; skor: [number, number] }
  | { tur: 'simge'; seriId: string; kim: Taraf; simge: string });
export type Evler = Record<Taraf, string | null>;
export type RedNeden =
  | 'mac-yok' | 'mac-silinmis' | 'kazanan-degil' | 'odul-alinmis' | 'semt-yok' | 'semt-dolu' | 'otel-kalmadi' | 'uzak' | 'para-yetmiyor'
  | 'ev-yok' | 'ev-kilitli' | 'ev-ayni' | 'ev-semti' | 'ev-alim-var' | 'alim-yok' | 'gec' | 'seri-bitmedi' | 'simge-alinmis' | 'simge-yok' | 'mac-basladi' | 'senin-degil'
  | 'eski-var' | 'eski-yok' | 'eski-tur' | 'kapali' | 'gecersiz' | 'dokum-bozuk' | 'dokum-gec'
  | 'leg-dolu' | 'teklif-dolu' | 'rakibin-degil' | 'karsilik-yok';
export type Durum = {
  semtler: Record<string, SemtDurum>;
  simgeler: Record<string, Taraf>;
  bakiye: Record<Taraf, number>;
  evler: Evler; /** Volkan evini kendisi seçtiyse Ferhat değiştiremez */ evSecen: Taraf | null; /** Ferhat evini kendisi seçtiyse Volkan değiştiremez */ evSecenF: Taraf | null; /** evler seçildikten sonra set oynandı: artık değişmez */ evKilit: boolean;
  alimlar: Alim[]; eskiler: EskiKayit[];
  haklar: Hak[];
  /** İlk oyunu kaydedilmiş, henüz bitmemiş maç var mı (satın alma kilidi) */
  kilit: { baslangic: string; zaman: string } | null;
  olaylar: Olay[];
  reddedilen: { id: number; neden: RedNeden }[];
  sayilanMac: number;
  /** süren etkiler (süresi dolanlar düşer) */
  etkiler: Etki[];
  /** kartlardan kalan haklar */
  ekler: Record<Taraf, Ekler>;
  /** bu tarafın son otel düellosu teklifine itiraz edildi: sıradakine itiraz edilemez */
  itirazli: Record<Taraf, boolean>;
  /** yapı → son el değiştirdiği maç sayısı */ yapiMac: Record<string, number>; /** son set Büyük Maç mıydı */ sonBuyuk: boolean;
  baskan: Taraf | null;
  baskanlar: Baskan[];
  /** Girdi.canli verildiyse o maçın duyuruları */ bas: Baslik | null;
  /** hesabın yapıldığı an (mikrosaniye): son olay ya da "şimdi" */
  an: number;
};

export const RED_METNI: Record<RedNeden, string> = {
  'mac-yok': 'Bu maç oyunda sayılmıyor.', 'mac-silinmis': 'Bu maç silinmiş, ödülü yok.', 'kazanan-degil': 'Bu ödül senin değil.', 'odul-alinmis': 'Bu ödül zaten alınmış.',
  'semt-yok': 'Böyle bir semt yok.', 'semt-dolu': 'Bu semtin sahibi var.', 'otel-kalmadi': 'Bu semtte o kadar boş bina yok.', uzak: 'Bu semt senin yerlerine komşu değil.', 'para-yetmiyor': 'Kasandaki akçe buna yetmiyor.',
  'ev-yok': 'Önce iki ev de işaretlenmeli.', 'ev-kilitli': 'İlk set oynandı; evler artık değişmez.', 'ev-ayni': 'İki ev aynı semtte olamaz.', 'ev-semti': 'Ev semtinin binaları yalnız sahibinindir.', 'ev-alim-var': 'Satın almalar başladı; ev artık değişmez.',
  'alim-yok': 'Geri alınacak bir satın alma yok.', gec: 'Geri alma süresi geçti.', 'seri-bitmedi': 'Bu seri henüz bitmedi.', 'simge-alinmis': 'Bu serinin yapısı zaten seçilmiş ya da yapı sahipli.', 'simge-yok': 'Böyle bir yapı yok.',
  'mac-basladi': 'Set sürüyor; satın alma set bitince açılır.', 'senin-degil': 'Bunu yalnız sahibi değiştirebilir.', 'eski-var': 'Bu numarayla bir eski maç zaten yazılmış.', 'eski-yok': 'Böyle bir eski maç kaydı yok.', 'eski-tur': 'Bu hamle artık kullanılmıyor.',
  kapali: 'Şans kartını kimse seçemez; maçın dökümünden çekilir.', gecersiz: 'İstek geçersiz.', 'dokum-bozuk': 'Maçın dökümü okunamadı.', 'dokum-gec': 'Bu maç zaten kaydedilmiş; dökümü sonradan eklenemez.',
  'leg-dolu': 'Bu leg’de zaten bir düello var.', 'teklif-dolu': 'Bu sette iki teklif hakkın da kullanıldı.', 'rakibin-degil': 'Bu semtte rakibinin binası yok.', 'karsilik-yok': 'Kaybedersen verecek uygun bir binan ya da akçen yok.',
};

/** ISO zaman → mikrosaniye (tarayıcı ve Python'da birebir aynı; Postgres'in 6 haneli kesrini de okur) */
export function an(z: string | null | undefined): number {
  const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)(?::(\d\d)(?:\.(\d{1,9}))?)?(Z|[+-]\d\d:?\d\d)?$/.exec(z ?? '');
  if (!m) return NaN;
  const kes = Number(((m[7] ?? '') + '000000').slice(0, 6));
  let dk = 0;
  if (m[8] && m[8] !== 'Z') { const s = m[8].replace(':', ''); dk = (Number(s.slice(1, 3)) * 60 + Number(s.slice(3, 5))) * (s[0] === '-' ? -1 : 1); }
  return (Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] ?? 0)) - dk * 60_000) * 1000 + kes;
}

/** Oyuncu adı → taraf (konuk oyuncular null) */
export function taraf(ad: string, o: Oranlar = ORANLAR): Taraf | null {
  const a = ad.trim().toLowerCase();
  return TARAFLAR.find((t) => o.oyuncular[t].toLowerCase() === a) ?? null;
}

// ---------------------------------------------------------------- otel, sahiplik, değer
type Harita = Pick<Durum, 'semtler'>;
type HaritaEv = Pick<Durum, 'semtler' | 'evler'>;
export const otelSayisi = (s: SemtTanim, o: Oranlar = ORANLAR) => o.grupOtel[s.grup];
export const otelKirasi = (s: SemtTanim, o: Oranlar = ORANLAR) => o.grupKira[s.grup];
export const otelFiyati = (s: SemtTanim, o: Oranlar = ORANLAR) => o.otelFiyat[s.grup];
/** Apartmanın günlük kirası: semtin gerçek konut kirasından */
export const apartmanKirasi = (s: SemtTanim, o: Oranlar = ORANLAR, zaman = Infinity) => (s.kira === undefined || zaman < an(o.apartmanKira.baslangic) ? otelKirasi(s, o) : Math.max(1, Math.floor((2 * s.kira + o.apartmanKira.bolen) / (2 * o.apartmanKira.bolen))));
/** Tarafın n binasından kaçı otel: oteller iki uçtadır, Ferhat baştan, Volkan sondan alır (scripts/istanbul/oteller.mjs aynı sırayla dizer) */
export function otelPayi(s: SemtTanim, t: Taraf, n: number, o: Oranlar = ORANLAR) {
  const N = otelSayisi(s, o), h = Math.min(s.otel ?? N, N), bas = Math.ceil(h / 2), son = h - bas, [yakin, uzak] = t === 'ferhat' ? [bas, son] : [son, bas];
  return Math.min(n, yakin) + Math.max(0, n - (N - uzak));
}
/** Tarafın n binasının çıplak günlük kirası (sahiplik ve etkiler hariç) */
export const binaKirasi = (s: SemtTanim, t: Taraf, n: number, o: Oranlar = ORANLAR, zaman = Infinity) => { const h = otelPayi(s, t, n, o); return h * otelKirasi(s, o) + (n - h) * apartmanKirasi(s, o, zaman); };
/** Semtin sahibi olmak için gereken otel sayısı: yarısından fazlası */
export const cogunluk = (s: SemtTanim, o: Oranlar = ORANLAR) => Math.floor(otelSayisi(s, o) / 2) + 1;
export const otelleri = (d: Harita, s: SemtTanim, t: Taraf) => d.semtler[s.id]?.[t] ?? 0;
export const bosOtel = (d: Harita, s: SemtTanim, o: Oranlar = ORANLAR) => otelSayisi(s, o) - otelleri(d, s, 'ferhat') - otelleri(d, s, 'volkan');
export const sahipBul = (s: SemtTanim, f: number, v: number, o: Oranlar = ORANLAR): Taraf | null => (f >= cogunluk(s, o) ? 'ferhat' : v >= cogunluk(s, o) ? 'volkan' : null);
export const evMi = (d: Pick<Durum, 'evler'>, id: string) => d.evler.ferhat === id || d.evler.volkan === id;

/** Bir semtin bu an geçerli kira yüzdesi (şehir olayları sınırlı, zam ayrıca) */
export function semtYuzdesi(etkiler: Etki[], semt: string, t: Taraf, zaman: number, o: Oranlar = ORANLAR) {
  let y = 100;
  for (const e of etkiler) if (e.tur === 'olay' && e.semt === semt && e.bas <= zaman && zaman < e.bitis) y = Math.floor((y * e.yuzde) / 100);
  y = Math.max(o.olaylar.enAz, Math.min(o.olaylar.enCok, y));
  for (const e of etkiler) if (e.tur === 'zam' && e.semt === semt && e.kim === t && e.bas <= zaman && zaman < e.bitis) y = Math.floor((y * e.yuzde) / 100);
  return y;
}
type KiraDurum = Harita & Partial<Pick<Durum, 'etkiler' | 'an'>>;
/** Tarafın bir semtten bir gecede alacağı kira; zaman verilmezse durumun hesaplandığı an */
export function semtKirasi(d: KiraDurum, s: SemtTanim, t: Taraf, o: Oranlar = ORANLAR, zaman = d.an ?? 0) {
  const x = d.semtler[s.id], l = d.etkiler ?? []; let n = otelleri(d, s, t); const ev = x?.sahip === t ? (x.ev ?? 0) * o.ev.kira : 0;
  if (n) for (const e of l) if (e.tur === 'kapali' && e.semt === s.id && e.kim === t && e.bas <= zaman && zaman < e.bitis) n--;
  return (n > 0 ? Math.floor((binaKirasi(s, t, n, o, zaman) * (x.sahip === t ? o.sahipKira : 100) * (l.length ? semtYuzdesi(l, s.id, t, zaman, o) : 100)) / 10_000) : 0) + ev;
}
/** Bir gecede bütün otellerden gelen kira (süren etkilerle) */
export function kiraToplami(d: KiraDurum, t: Taraf, semtler: SemtTanim[] = SEMTLER, o: Oranlar = ORANLAR, zaman = d.an ?? 0) {
  let k = 0, y = 100;
  for (const s of semtler) if (d.semtler[s.id]?.[t]) k += semtKirasi(d, s, t, o, zaman);
  for (const e of d.etkiler ?? []) if (e.tur === 'gunluk' && (e.kim === null || e.kim === t) && e.bas <= zaman && zaman < e.bitis) y = Math.floor((y * e.yuzde) / 100);
  return Math.floor((k * Math.min(y, o.gunlukKiraTavani)) / 100);
}
export const yapiGeliri = (s: SimgeTanim, o: Oranlar = ORANLAR) => (s.tur === 'ibadet' ? 0 : o.yapiGelir[s.tur]);
/** Bir gecede yapılardan gelen (sınırlı) */
export function yapiToplami(d: Pick<Durum, 'simgeler'>, t: Taraf, simgeler: SimgeTanim[] = SIMGELER, o: Oranlar = ORANLAR) {
  let k = 0; for (const s of simgeler) if (d.simgeler[s.id] === t) k += yapiGeliri(s, o);
  return Math.min(k, o.yapiGunluk);
}
/** Şehrin değeri: semtler, oteller, evler, yapılar (kasa sayılmaz) */
export function sehirDegeri(d: Pick<Durum, 'semtler' | 'simgeler'>, t: Taraf, semtler: SemtTanim[] = SEMTLER, o: Oranlar = ORANLAR) {
  let v = 0;
  for (const s of semtler) {
    const x = d.semtler[s.id]; if (!x) continue;
    v += x[t] * o.sehirDegeri.otel[s.grup];
    if (x.sahip === t) v += o.sehirDegeri.semt[s.grup] + (x.ev ?? 0) * o.ev.deger;
  }
  for (const k of Object.keys(d.simgeler)) if (d.simgeler[k] === t) v += o.sehirDegeri.simge;
  return v;
}

// ---------------------------------------------------------------- komşuluk
const KIMLIK = new WeakMap<SemtTanim[], Set<string>>();
const kimlikler = (l: SemtTanim[]) => { let s = KIMLIK.get(l); if (!s) KIMLIK.set(l, (s = new Set(l.map((x) => x.id)))); return s; };
/** Tarafın otellerinden her semte kaç adım (ulaşılamayan yok sayılır); hiç oteli yoksa boş */
export function adimlar(d: Harita, t: Taraf, semtler: SemtTanim[] = SEMTLER): Map<string, number> {
  const m = new Map<string, number>(), var_ = kimlikler(semtler); let l = semtler.filter((s) => d.semtler[s.id]?.[t]).map((s) => s.id); for (const id of l) m.set(id, 0);
  for (let n = 1; l.length; n++) { const y: string[] = []; for (const id of l) for (const k of KOMSU[id] ?? []) if (var_.has(k) && !m.has(k)) { m.set(k, n); y.push(k); } l = y; }
  return m;
}
/** Tarafın şu an otel alabileceği semtler: kendi oteli olanlar ve komşuları; çevresi kapandıysa en yakın boş semt */
export function alinabilir(d: HaritaEv, t: Taraf, semtler: SemtTanim[] = SEMTLER, o: Oranlar = ORANLAR): string[] {
  if (!d.evler.ferhat || !d.evler.volkan) return [];
  const m = adimlar(d, t, semtler), bos = semtler.filter((s) => m.has(s.id) && s.id !== d.evler[rakip(t)] && bosOtel(d, s, o) > 0); let en = Infinity;
  for (const s of bos) en = Math.min(en, m.get(s.id)!);
  return bos.filter((s) => m.get(s.id)! <= Math.max(1, en)).map((s) => s.id);
}
export const alimTutari = (d: Pick<Durum, 'ekler'>, t: Taraf, s: SemtTanim, adet: number, o: Oranlar = ORANLAR) => { const n = adet * otelFiyati(s, o); return d.ekler[t].yarim > 0 ? Math.floor(n / 2) : n; };
/** Satın alma neden olmaz (null: olur). Maç kilidine bakmaz */
export function alimDene(d: Durum, t: Taraf, id: string | null | undefined, adet: number, semtler: SemtTanim[] = SEMTLER, o: Oranlar = ORANLAR): RedNeden | null {
  const s = semtler.find((x) => x.id === id); if (!s) return 'semt-yok'; if (!Number.isInteger(adet) || adet < 1) return 'gecersiz';
  if (!d.evler.ferhat || !d.evler.volkan) return 'ev-yok'; if (d.evler[rakip(t)] === s.id) return 'ev-semti';
  if (bosOtel(d, s, o) < adet) return 'otel-kalmadi'; if (!otelleri(d, s, t) && !(KOMSU[s.id] ?? []).some((k) => d.semtler[k]?.[t]) && !alinabilir(d, t, semtler, o).includes(s.id)) return 'uzak';
  return alimTutari(d, t, s, adet, o) > d.bakiye[t] ? 'para-yetmiyor' : null;
}
/** Big Fish'le alınabilecek semtler: sahipsiz, yarısından fazlası bu tarafa geçebilir */
export const bigFishSemtleri = (d: HaritaEv, t: Taraf, semtler: SemtTanim[] = SEMTLER, o: Oranlar = ORANLAR) => semtler.filter((s) => s.grup <= o.atisOdul.bigFishGrup && !d.semtler[s.id].sahip && !evMi(d, s.id) && otelleri(d, s, t) + bosOtel(d, s, o) >= cogunluk(s, o)).map((s) => s.id);

const SERI_HEDEF = 5;
/** Maç bittikten bu kadar sonra yazılan 'ilk-oyun' kaydı o maçın sayılmaz (cihaz saati sunucudan az geride olabilir) */
export const ILK_OYUN_PAYI = 120_000_000; // mikrosaniye
/** Maç bittikten sonra bu süre içinde yazılan döküm o maçın sayılır (sonuç onayla kaydedilir, onay gecikebilir) */
export const DOKUM_PAYI = 43_200_000_000;
const GUN = 86_400_000_000, IST = 10_800_000_000; // İstanbul: UTC+3
type Is = { t: number; sira: number; no: number; kimlik: string; mac?: KuralMac; hamle?: Hamle; ay?: string; gun?: string; bas?: string; olay?: SehirOlayi };

/** Ay başları (İstanbul): (bas, son] aralığındaki her ayın ilk anı */
function ayBaslari(bas: number, son: number) {
  const l: { t: number; ay: string }[] = [], b = new Date((bas + IST) / 1000); let y = b.getUTCFullYear(), a = b.getUTCMonth();
  for (let k = 0; k < 1200; k++) {
    if (++a > 11) { a = 0; y++; }
    const t = Date.UTC(y, a, 1) * 1000 - IST; if (t > son) break;
    if (t > bas) l.push({ t, ay: `${y}-${String(a + 1).padStart(2, '0')}` });
  }
  return l;
}
/** Gece yarıları (İstanbul): (bas, son] */
function geceYarilari(bas: number, son: number) {
  const l: { t: number; gun: string }[] = [];
  for (let n = Math.floor((bas + IST) / GUN) + 1, k = 0; k < 20_000; n++, k++) { const t = n * GUN - IST; if (t > son) break; l.push({ t, gun: new Date(n * 86_400_000).toISOString().slice(0, 10) }); }
  return l;
}

/** Bir maçın dökümü (varsa ve oyun sırasıyla tutuyorsa): aynı başlangıçlı son tutarlı kayıt */
export function macDokumu(m: KuralMac, hamleler: Hamle[]) {
  if (!m.oyunlar?.length) return null;
  const b = an(m.baslangic), son = an(m.bitis) + DOKUM_PAYI; let en: { z: number; id: number; d: AcikDokum; veri: Dokum } | null = null;
  for (const h of hamleler) {
    if (h.tur !== 'dokum' || an(h.baslangic) !== b) continue;
    const z = an(h.zaman); if (!(z <= son) || (en && (z < en.z || (z === en.z && h.id < en.id)))) continue;
    const d = dokumAc(h.veri);
    if (d && d.oyunlar.length === m.oyunlar.length && d.oyunlar.every((x, i) => x.kazanan === m.oyunlar![i])) en = { z, id: h.id, d, veri: h.veri as Dokum };
  }
  return en;
}
/** Dökümdeki kart hakları, sırayla: 180 atan ya da tek okla bitiren (oyuncu başına sınırlı) */
export function kartHaklari(oyunlar: IcOyun[], o: Oranlar = ORANLAR) {
  const l: { oyuncu: 1 | 2; oyun: number; neden: '180' | 'tek-ok'; no: number }[] = [], say = [0, 0, 0];
  if (!o.sansKartlari.acik) return l;
  const ekle = (oyuncu: 1 | 2, oyun: number, neden: '180' | 'tek-ok') => { if (say[oyuncu] < o.sansKartlari.macBasinaEnFazla) l.push({ oyuncu, oyun, neden, no: ++say[oyuncu] }); };
  oyunlar.forEach((x, i) => { for (const [k, p] of x.turlar) if (p === 180) ekle(k, i, '180'); if (x.ok === 1 && x.kazanan) ekle(x.kazanan, i, 'tek-ok'); });
  return l;
}
/** Özel atış ödülleri, sırayla: bir tur en çok bir ödül, aynı ödül maçta oyuncu başına sınırlı (Big Fish sınırsız) */
export function atisHaklari(oyunlar: IcOyun[], ozel: OzelAtis[], o: Oranlar = ORANLAR) {
  const l: { oyuncu: 1 | 2; oyun: number; tur: number; ne: AtisTuru; bitirdi: boolean }[] = [], say = { double: [0, 0, 0], triple: [0, 0, 0] };
  oyunlar.forEach((x, i) => x.turlar.forEach(([k, p], j) => {
    const e = ozel.find((q) => q[0] === i && q[1] === j)?.[2], ne: AtisTuru | null = p === 170 ? 'big-fish' : p === 180 || e === 't' ? 'triple' : e === 'd' ? 'double' : null; if (!ne) return;
    if (ne !== 'big-fish' && ++say[ne][k] > o.atisOdul.macBasina) return;
    l.push({ oyuncu: k, oyun: i, tur: j, ne, bitirdi: ne === 'big-fish' && x.kazanan === k && j === x.turlar.length - 1 });
  }));
  return l;
}
/** Kartı çeker (rastgele ama kayıttan yeniden hesaplanır): aynı maçta aynı oyuncuya aynı kart çıkmaz */
export function kartCek(baslangic: string, kim: Taraf, no: number, haric: string[], o: Oranlar = ORANLAR): KartTanim {
  const l = o.sansKartlari.kartlar.filter((k) => !haric.includes(k.id)), top = l.reduce((a, k) => a + k.agirlik, 0);
  let r = karma32(`${Math.floor(an(baslangic) / 1000)}|${kim}|${no}|kart`) % top;
  for (const k of l) { r -= k.agirlik; if (r < 0) return k; }
  return l[0];
}

/** Durumu değiştiren her şey buradan geçer; değişenler sıradaki olayın fişine yazılır */
export class Defter {
  private f: Fis = {};
  constructor(readonly d: Durum, readonly semtler: SemtTanim[] = SEMTLER, readonly o: Oranlar = ORANLAR) {}
  tanim(id: string) { return this.semtler.find((s) => s.id === id); }
  /** Kasa eksiye düşmez; gerçekten işleyen tutar döner */
  kasa(t: Taraf, n: number) { const m = Math.max(n, -this.d.bakiye[t]) || 0; if (m) { this.d.bakiye[t] += m; const k = (this.f.k ??= {}); k[t] = (k[t] ?? 0) + m; if (!k[t]) delete k[t]; if (!Object.keys(k).length) delete this.f.k; } return m; }
  /** Otel ekler (eksi: alır) ve semtin sahibini yeniler */
  otel(s: SemtTanim, t: Taraf, n: number) {
    if (!n) return; const x = this.d.semtler[s.id]; x[t] += n; (this.f.p ??= []).push([s.id, t, n]);
    const y = sahipBul(s, x.ferhat, x.volkan, this.o); if (y !== x.sahip) { const l = (this.f.s ??= []), e = l.find((q) => q[0] === s.id); if (!e) l.push([s.id, y, x.sahip]); else { e[1] = y; if (e[1] === e[2]) l.splice(l.indexOf(e), 1); if (!l.length) delete this.f.s; } x.sahip = y; }
  }
  gecir(s: SemtTanim, veren: Taraf, n = 1) { this.otel(s, veren, -n); this.otel(s, rakip(veren), n); }
  yaz(x: Olay) { this.d.olaylar.push({ ...x, ...this.f }); this.f = {}; }
}
const secen = (tohum: string) => <T,>(l: T[], ek = ''): T | null => (l.length ? l[karma32(`${tohum}|semt${ek}`) % l.length] : null);
/** Bedava otelin gideceği yer: önce kendi semtleri, yoksa oteli olan yerler */
function bedavaYer(b: Defter, t: Taraf) { const { d, semtler, o } = b, l = semtler.filter((s) => otelleri(d, s, t) > 0 && bosOtel(d, s, o) > 0), k = l.filter((s) => d.semtler[s.id].sahip === t); return k.length ? k : l; }

/** Kartın etkisini duruma işler. Uygulanacak yer yoksa yerine küçük bir akçe gelir. */
export function kartUygula(b: Defter, k: KartTanim, kim: Taraf, tohum: string, t: number): KartEtki {
  const { d, semtler, o } = b, y = rakip(kim), sec = secen(tohum);
  const yerine = (): KartEtki => ({ akce: { [kim]: b.kasa(kim, o.sansKartlari.yerineAkce) }, yerine: true });
  const acikOtel = (s: SemtTanim, z: Taraf) => otelleri(d, s, z) > d.etkiler.filter((e) => e.tur === 'kapali' && e.semt === s.id && e.kim === z && e.bitis > t).length;
  const gunluk = (z: Taraf | null, yuzde: number): KartEtki => { d.etkiler.push({ tur: 'gunluk', semt: '', kim: z, yuzde, bas: t, bitis: t + GUN, kaynak: k.id }); return { kira: { kim: z, yuzde } }; };
  switch (k.tur) {
    case 'mac-kira': return gunluk(null, k.yuzde);
    case 'rakip-kira': return gunluk(y, k.yuzde);
    case 'yarim': d.ekler[kim].yarim++; return { ek: 'yarim' };
    case 'duello-red': d.ekler[kim].duelloRed++; return { ek: 'duelloRed' };
    case 'rakipten': { const m = -b.kasa(y, -k.akce) || 0; b.kasa(kim, m); return { akce: { [kim]: m, [y]: m ? -m : 0 } }; }
    case 'kasadan': return { akce: { [kim]: b.kasa(kim, k.akce) } };
    case 'kasaya': return { akce: { [kim]: b.kasa(kim, -k.akce) } };
    case 'otel-kapat': {
      const l: { semt: string; kim: Taraf }[] = [];
      for (const z of k.kime === 'iki' ? TARAFLAR : [y]) { const s = sec(semtler.filter((x) => acikOtel(x, z)), `|${z}`); if (s) l.push({ semt: s.id, kim: z }); }
      if (!l.length) return yerine();
      for (const x of l) d.etkiler.push({ tur: 'kapali', semt: x.semt, kim: x.kim, yuzde: 0, bas: t, bitis: t + k.gun * GUN, kaynak: k.id });
      return { kapali: l };
    }
    case 'zam': {
      const s = sec(semtler.filter((x) => d.semtler[x.id].sahip === kim)); if (!s) return yerine();
      d.etkiler.push({ tur: 'zam', semt: s.id, kim, yuzde: k.yuzde, bas: t, bitis: t + k.gun * GUN, kaynak: k.id }); return { zam: { semt: s.id, yuzde: k.yuzde } };
    }
    case 'bedava-otel': { const s = sec(bedavaYer(b, kim)); if (!s) return yerine(); b.otel(s, kim, 1); return { otel: s.id }; }
    case 'bos-otel': { // sahipsiz ve elimizin değdiği bir semtten
      const l = new Set(alinabilir(d, kim, semtler, o)), s = sec(semtler.filter((x) => l.has(x.id) && !d.semtler[x.id].sahip && !evMi(d, x.id) && x.grup <= k.enCokGrup)); if (!s) return yerine();
      b.otel(s, kim, 1); return { otel: s.id };
    }
    case 'geri-otel': case 'otel-kap': { // kendi semtindeki ya da rakibin ucuz semtindeki bir oteli bana geçer; ev semtine dokunulmaz
      const s = sec(semtler.filter((x) => otelleri(d, x, y) > 0 && !evMi(d, x.id) && (k.tur === 'geri-otel' ? d.semtler[x.id].sahip === kim : x.grup <= k.enCokGrup))); if (!s) return yerine();
      b.gecir(s, y); return { kapilan: s.id };
    }
    case 'ev': {
      const s = sec(semtler.filter((x) => d.semtler[x.id].sahip === kim && (d.semtler[x.id].ev ?? 0) + k.adet <= o.ev.semtSiniri)); if (!s) return yerine();
      d.semtler[s.id].ev = (d.semtler[s.id].ev ?? 0) + k.adet; return { ev: { semt: s.id, adet: k.adet } };
    }
  }
}

// ---------------------------------------------------------------- maç başı: Büyük Maç, özel leg, otel düellosu
/** Setin duyuruları, başlangıç anından ve o anki haritadan. İki panelde aynıdır. */
export function macBasligi(d: Durum, baslangic: string, semtler: SemtTanim[] = SEMTLER, simgeler: SimgeTanim[] = SIMGELER, o: Oranlar = ORANLAR): Baslik {
  const ms = Math.floor(an(baslangic) / 1000), h = (k: string, n: number) => karma32(`${ms}|${k}`) % n, B = o.buyukMac; let buyuk: string | null = null, ozel: OzelLeg | null = null;
  if (!d.sonBuyuk && h('buyuk', B.kacta) === 0) {
    const l = simgeler.filter((s) => s.tur !== 'ibadet' && (d.yapiMac[s.id] === undefined || d.sayilanMac - d.yapiMac[s.id] >= B.dinlenme)), ag = (s: SimgeTanim) => (d.simgeler[s.id] ? 1 : B.sahipsizKat);
    if (l.length) { let r = h('yapi', l.reduce((a, s) => a + ag(s), 0)); for (const s of l) { r -= ag(s); if (r < 0) { buyuk = s.id; break; } } }
  }
  if (d.evler.ferhat && d.evler.volkan) {
    const af = adimlar(d, 'ferhat', semtler), av = adimlar(d, 'volkan', semtler); let semt: string | null = null, en: [number, number] = [Infinity, Infinity];
    for (const s of semtler) { if (d.semtler[s.id].sahip || evMi(d, s.id) || bosOtel(d, s, o) < o.ozelLeg.adet || !af.has(s.id) || !av.has(s.id)) continue; const a = af.get(s.id)!, b = av.get(s.id)!, k: [number, number] = [Math.max(a, b), a + b]; if (k[0] < en[0] || (k[0] === en[0] && k[1] < en[1])) { en = k; semt = s.id; } }
    const cift: [string, string][] = [];
    const vs = semtler.filter((b) => otelleri(d, b, 'volkan') && !evMi(d, b.id)); if (vs.length) for (const a of semtler) if (otelleri(d, a, 'ferhat') && !evMi(d, a.id)) { const k = KOMSU[a.id] ?? []; for (const b of vs) if (a.id === b.id || k.includes(b.id)) cift.push([a.id, b.id]); }
    const leg = 1 + h('ozel-leg', 4);
    if (cift.length && (!semt || h('sinir', 100) < o.ozelLeg.sinirYuzde)) { const [a, b] = cift[h('cift', cift.length)]; ozel = { leg, tur: 'sinir', semt, a, b }; } else if (semt) ozel = { leg, tur: 'bos', semt };
  }
  return { buyuk, ozel };
}
/** Bu teklif neden yapılamaz (null: yapılabilir). l: bu maçta daha önce yapılanlar */
export function teklifDene(d: Durum, t: Omit<Teklif, 'r'>, l: readonly Teklif[], ozel: OzelLeg | null, semtler: SemtTanim[] = SEMTLER, o: Oranlar = ORANLAR): RedNeden | null {
  const y = rakip(t.k), a = semtler.find((s) => s.id === t.a), b = t.b === null ? null : semtler.find((s) => s.id === t.b);
  if (!a || b === undefined || !Number.isInteger(t.o) || t.o < 0 || t.o > 4) return 'gecersiz';
  if (ozel?.leg === t.o || l.some((x) => x.o === t.o && !x.r)) return 'leg-dolu'; if (l.filter((x) => x.k === t.k).length >= o.teklif.oyuncuBasina) return 'teklif-dolu';
  if (evMi(d, a.id) || (b && evMi(d, b.id))) return 'ev-semti'; if (!otelleri(d, a, y)) return 'rakibin-degil';
  return (b ? otelleri(d, b, t.k) > 0 && Math.abs(a.grup - b.grup) <= o.teklif.grupFarki : d.bakiye[t.k] >= otelFiyati(a, o)) ? null : 'karsilik-yok';
}
/** Teklife itiraz edilebilir mi: üst üste ikinci teklife edilemez. itirazli: maçtan önceki durum */
export function itirazOlur(d: Pick<Durum, 'itirazli'>, l: readonly Teklif[], i: number) { let e = d.itirazli[l[i].k]; for (let j = 0; j < i; j++) if (l[j].k === l[i].k) e = l[j].r === 1 && !e; return !e; }

/** Maç içi olayların okuduğu oyun: süren oyunda kazanan yok, ok 0 */
export type IcOyun = { kazanan: 1 | 2 | null; ok: number; turlar: [1 | 2, number][] };
/**
 * Maç içi olaylar, leg leg: kartlar, atış ödülleri, sonra legin düellosu. Canlı ekran da süren maçı aynı işlevle önceden gösterir.
 * mb: maç başı anlaşmaları (yoksa eski sürüm maçı: yalnız kartlar işler), bs: setin duyuruları.
 */
export function macIciIsle(b: Defter, m: Pick<KuralMac, 'id' | 'oyuncu1' | 'oyuncu2' | 'baslangic' | 'bitis'>, t: number, oyunlar: IcOyun[], mb: MacBasi | null, ozel: OzelAtis[], bs: Baslik | null) {
  const { d, semtler, o } = b, z = m.bitis, ms = Math.floor(an(m.baslangic) / 1000), no = (n: 1 | 2) => taraf(n === 1 ? m.oyuncu1 : m.oyuncu2, o)!, A = o.atisOdul;
  const hak = kartHaklari(oyunlar, o), atis = mb ? atisHaklari(oyunlar, ozel, o) : [], cekilen: Record<Taraf, string[]> = { ferhat: [], volkan: [] }, gecerli: Teklif[] = [];
  for (const [i, x] of (mb?.t ?? []).entries()) {
    const l = mb!.t!, red = teklifDene(d, x, l.slice(0, i), bs?.ozel ?? null, semtler, o); if (red) continue; const y = rakip(x.k), edilir = !d.itirazli[x.k];
    if (x.r === 2 && d.ekler[y].duelloRed > 0) { d.ekler[y].duelloRed--; d.itirazli[x.k] = false; b.yaz({ tur: 'duello-red', zaman: z, macId: m.id, kim: y, istenen: x.a }); continue; }
    if (x.r === 1 && edilir) { d.itirazli[x.k] = true; continue; }
    d.itirazli[x.k] = false; gecerli.push(x);
  }
  oyunlar.forEach((oy, i) => {
    for (const h of hak) if (h.oyun === i) {
      const kim = no(h.oyuncu), kart = kartCek(m.baslangic, kim, h.no, cekilen[kim], o); cekilen[kim].push(kart.id);
      const etki = kartUygula(b, kart, kim, `${ms}|${kim}|${h.no}`, t); b.yaz({ tur: 'kart', zaman: z, macId: m.id, kim, kart: kart.id, neden: h.neden, oyun: i + 1, etki });
    }
    for (const h of atis) if (h.oyun === i) {
      const kim = no(h.oyuncu); let akce = h.ne === 'double' ? A.ucDouble : h.ne === 'triple' ? A.ucTriple : h.bitirdi ? A.bigFish : A.bigFishBitmeden, semt: string | null = null;
      if (h.ne === 'triple') { const s = secen(`${ms}|${kim}|${i}|${h.tur}|triple`)(bedavaYer(b, kim)); if (s) { b.otel(s, kim, 1); semt = s.id; } }
      if (h.bitirdi) { if (bigFishSemtleri(d, kim, semtler, o).length) d.haklar.push({ tur: 'big-fish', macId: m.id, no: i, kim, zaman: z }); else akce += A.bigFish; }
      b.yaz({ tur: 'atis', zaman: z, macId: m.id, kim, ne: h.ne, oyun: i + 1, bitirdi: h.bitirdi, akce: b.kasa(kim, akce), semt });
    }
    if (!oy.kazanan || !mb) return; const kazanan = no(oy.kazanan), kaybeden = rakip(kazanan), oz = bs?.ozel;
    if (oz && oz.leg === i) {
      const s = oz.tur === 'sinir' && !mb.i ? b.tanim(kazanan === 'ferhat' ? oz.b! : oz.a!) : undefined, q = oz.semt ? b.tanim(oz.semt) : undefined;
      if (s && otelleri(d, s, kaybeden) && !evMi(d, s.id)) { b.gecir(s, kaybeden); b.yaz({ tur: 'ozel-leg', zaman: z, macId: m.id, kazanan, oyun: i + 1, ne: 'sinir', semt: s.id, adet: 1 }); }
      else if (q) { const n = Math.min(o.ozelLeg.adet, bosOtel(d, q, o)); if (n > 0) { b.otel(q, kazanan, n); b.yaz({ tur: 'ozel-leg', zaman: z, macId: m.id, kazanan, oyun: i + 1, ne: 'bos', semt: q.id, adet: n }); } }
    }
    const x = gecerli.find((q) => q.o === i); if (!x) return; const id = kazanan === x.k ? x.a : x.b, s = id ? b.tanim(id) : undefined;
    if (s && otelleri(d, s, kaybeden)) { b.gecir(s, kaybeden); b.yaz({ tur: 'otel-duello', zaman: z, macId: m.id, kim: x.k, kazanan, oyun: i + 1, semt: s.id, akce: 0 }); }
    else { const n = -b.kasa(kaybeden, -otelFiyati(b.tanim(x.a)!, o)) || 0; b.kasa(kazanan, n); b.yaz({ tur: 'otel-duello', zaman: z, macId: m.id, kim: x.k, kazanan, oyun: i + 1, semt: null, akce: n }); }
  });
}

const tamSayi = (v: unknown, az: number, cok: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= az && v <= cok;
/** Elle girilen eski sonuç; bozuksa null */
export function eskiSonucAc(v: unknown): EskiSonuc | null {
  const x = v as EskiSonuc | null; if (!x || typeof x !== 'object' || !tamSayi(x.n, 1, 999) || !tamSayi(x.f, 0, 20) || !tamSayi(x.v, 0, 20) || !tamSayi(x.d, 0, 1_000_000) || (x.o !== 0 && x.o !== 1) || x.f + x.v < 1) return null;
  if (x.s !== undefined && (typeof x.s !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(x.s) || x.f >= SERI_HEDEF || x.v >= SERI_HEDEF)) return null;
  return { n: x.n, f: x.f, v: x.v, d: x.d, o: x.o, ...(x.s ? { s: x.s } : {}) };
}
/** 'yeni' yazılmışsa kayıttan sonra açılan ilk seri (henüz açılmadıysa 'yeni') */
const eskiSeri = (s: string, zaman: string, seriler: KuralSeri[]) => (s !== 'yeni' ? s : [...seriler].filter((x) => an(x.olusturmaZamani) > an(zaman)).sort((a, b) => a.no - b.no)[0]?.id ?? s);
/** Silinmemiş eski sonuç kayıtları, yazılış sırasıyla (aynı numara ya da aynı seri için ilk yazılan) */
export function eskiSonuclar(hamleler: Hamle[], seriler: KuralSeri[] = []): EskiKayit[] {
  const sil = new Set(hamleler.filter((h) => h.tur === 'eski-sonuc-sil').map((h) => Number(h.hedef))), l: EskiKayit[] = [];
  for (const h of [...hamleler].filter((x) => x.tur === 'eski-sonuc').sort((a, b) => a.id - b.id)) { const v = eskiSonucAc(h.veri); if (v?.s) v.s = eskiSeri(v.s, h.zaman, seriler); if (v && !sil.has(h.id) && !l.some((x) => x.n === v.n || (v.s && x.s === v.s))) l.push({ ...v, id: h.id, kim: h.kim, zaman: h.zaman }); }
  for (const h of [...hamleler].filter((x) => x.tur === 'eski-odendi').sort((a, b) => a.id - b.id)) { const e = l.find((x) => x.id === Number(h.hedef) && x.id < h.id), o = (h.veri as { o?: unknown } | null)?.o; if (!e || (o !== 0 && o !== 1)) continue; e.o = o; if (o) e.oz = h.zaman; else delete e.oz; }
  return l;
}

/** Kayıtlardan oyunun tamamını hesaplar */
export function hesapla(g: Girdi, semtler: SemtTanim[] = SEMTLER, simgeler: SimgeTanim[] = SIMGELER, o: Oranlar = ORANLAR): Durum {
  const tanim = new Map(semtler.map((s) => [s.id, s])), yapi = new Map(simgeler.filter((s) => s.tur !== 'ibadet').map((s) => [s.id, s])), bas = an(o.baslangic);
  const d: Durum = {
    semtler: Object.fromEntries(semtler.map((s) => [s.id, { sahip: null, ferhat: 0, volkan: 0 } as SemtDurum])), simgeler: {},
    bakiye: { ferhat: o.baslangicBakiyesi, volkan: o.baslangicBakiyesi }, evler: { ferhat: null, volkan: null }, evSecen: null, evSecenF: null, evKilit: false, alimlar: [], eskiler: eskiSonuclar(g.hamleler, g.seriler), haklar: [], kilit: null, olaylar: [], reddedilen: [], sayilanMac: 0,
    etkiler: [], ekler: { ferhat: { yarim: 0, duelloRed: 0 }, volkan: { yarim: 0, duelloRed: 0 } }, itirazli: { ferhat: false, volkan: false }, yapiMac: {}, sonBuyuk: false, baskan: null, baskanlar: [], bas: null, an: bas,
  };
  const b = new Defter(d, semtler, o), setAkce = (m: KuralMac) => o.setAkce[Math.max(1, Math.min(5, Math.abs(m.skor1 - m.skor2)))];

  // Ferhat–Volkan maçları. Aynı anda başlamış iki kayıt tek maçtır (ağ kopunca iki kez yazılmış olabilir): silinmemişlerin ilk biteni sayılır
  const aday = g.maclar.filter((m) => { const x = taraf(m.oyuncu1, o), y = taraf(m.oyuncu2, o); return x && y && x !== y && Number.isFinite(an(m.bitis)); }), tek = new Map<number, KuralMac>();
  for (const m of aday) { const x = an(m.baslangic), e = tek.get(x), z = an(m.bitis); if (!m.silindi && Number.isFinite(x) && (!e || z < an(e.bitis) || (z === an(e.bitis) && m.id < e.id))) tek.set(x, m); }
  const teklenmis = aday.filter((m) => { const e = tek.get(an(m.baslangic)); return !e || e === m; }), maclar = teklenmis.filter((m) => an(m.bitis) >= bas);
  const macBul = new Map(maclar.map((m) => [m.id, m]));
  // Oyundan önce bitmiş maçların karşılığı: yalnız akçe, kişi başına tek satır
  for (const t of TARAFLAR) { const l = teklenmis.filter((m) => !m.silindi && an(m.bitis) < bas && taraf(m.kazanan, o) === t && m.skor1 !== m.skor2); if (l.length) { const akce = b.kasa(t, l.reduce((a, m) => a + setAkce(m), 0)); b.yaz({ tur: 'eski-mac', zaman: o.baslangic, kim: t, mac: l.length, akce }); } }

  // Maçın ilk oyununun sunucuda kaydedildiği an (yoksa maçın başlangıcı). Maç bittikten sonra yazılmış 'ilk-oyun' sayılmaz
  const macSonu = new Map<number, number>();
  for (const m of g.maclar) { const x = an(m.baslangic), z = an(m.bitis); if (Number.isFinite(x) && Number.isFinite(z)) macSonu.set(x, Math.max(macSonu.get(x) ?? 0, z)); }
  const gecKalmis = (h: Hamle) => { const son = macSonu.get(an(h.baslangic)); return son !== undefined && an(h.zaman) > son + ILK_OYUN_PAYI; };
  const ilkOyun = new Map<number, number>();
  for (const h of g.hamleler) if (h.tur === 'ilk-oyun' && !gecKalmis(h)) { const x = an(h.baslangic), z = an(h.zaman); if (Number.isFinite(x) && Number.isFinite(z)) ilkOyun.set(x, Math.min(ilkOyun.get(x) ?? Infinity, z)); }
  const macAni = (m: KuralMac) => Math.max(an(m.bitis), ilkOyun.get(an(m.baslangic)) ?? 0);

  // Seriyi bitiren maç (silinmemiş maçlardan; süren seri eski skordan başlamış olabilir)
  const bitiren = new Map<string, { seri: KuralSeri; kim: Taraf }>();
  for (const s of g.seriler) {
    const x = taraf(s.oyuncu1, o), y = taraf(s.oyuncu2, o); if (!x || !y || x === y) continue; const e = d.eskiler.find((q) => q.s === s.id), say: Record<Taraf, number> = { ferhat: e?.f ?? 0, volkan: e?.v ?? 0 };
    const l = g.maclar.filter((m) => m.seriId === s.id && !m.silindi).sort((p, q) => an(p.baslangic) - an(q.baslangic) || an(p.bitis) - an(q.bitis) || (p.id < q.id ? -1 : 1));
    for (const m of l) { const k = taraf(m.kazanan, o); if (!k) continue; if (++say[k] >= SERI_HEDEF) { bitiren.set(m.id, { seri: s, kim: k }); break; } }
  }

  const dokumler = new Map<number, Hamle[]>();
  for (const h of g.hamleler) if (h.tur === 'dokum') { const x = an(h.baslangic); if (Number.isFinite(x)) dokumler.set(x, [...(dokumler.get(x) ?? []), h]); }
  const acik = new Map<string, AcikDokum>(); for (const m of maclar) { const x = m.silindi ? null : macDokumu(m, dokumler.get(an(m.baslangic)) ?? []); if (x) acik.set(m.id, x.d); }

  const isler: Is[] = maclar.map((m) => ({ t: macAni(m), sira: 2, no: 0, kimlik: m.id, mac: m }));
  // Yeni sürümle oynanan her maçın duyuruları başladığı andaki haritadan bulunur
  for (const m of maclar) if (acik.get(m.id)?.bas) isler.push({ t: an(m.baslangic), sira: 5, no: 0, kimlik: `b${m.id}`, bas: m.baslangic });
  if (g.canli && Number.isFinite(an(g.canli))) isler.push({ t: an(g.canli), sira: 6, no: 0, kimlik: 'canli', bas: g.canli });
  const SIRA: Record<HamleTur, number> = { 'ilk-oyun': 0, 'mac-birakildi': 0, dokum: 0, duello: 1, 'duello-geri': 1, 'duello-red': 1, semt: 3, otel: 3, simge: 3, kart: 3, 'big-fish': 3, 'ev-sec': 3, al: 3, 'al-geri': 3, 'eski-sonuc': 1, 'eski-sonuc-sil': 1, 'eski-odendi': 1 };
  for (const h of g.hamleler) {
    const z = an(h.zaman); if (!Number.isFinite(z) || !Object.prototype.hasOwnProperty.call(SIRA, h.tur)) { d.reddedilen.push({ id: h.id, neden: 'gecersiz' }); continue; }
    // Ödül, maçından önce uygulanamaz (cihaz saati sunucudan ileride olabilir)
    const m = h.tur === 'big-fish' && h.hedef ? macBul.get(h.hedef) : undefined; let t = m ? Math.max(z, macAni(m)) : z;
    if (h.tur === 'simge') for (const [mid, x] of bitiren) if (x.seri.id === h.hedef) { const bm = macBul.get(mid); if (bm) t = Math.max(t, macAni(bm)); }
    isler.push({ t, sira: SIRA[h.tur], no: h.id, kimlik: String(h.id), hamle: h });
  }
  for (const x of g.olaylar ?? []) { const z = an(x.zaman); if (z >= bas) isler.push({ t: z, sira: 4, no: x.id, kimlik: `o${x.id}`, olay: x }); }
  for (const i of isler) d.an = Math.max(d.an, i.t);
  if (g.simdi !== undefined && Number.isFinite(g.simdi)) d.an = Math.max(d.an, Math.floor(g.simdi * 1000));
  for (const x of geceYarilari(bas, d.an)) isler.push({ t: x.t, sira: -2, no: 0, kimlik: x.gun, gun: x.gun });
  for (const x of ayBaslari(bas, d.an)) isler.push({ t: x.t, sira: -1, no: 0, kimlik: x.ay, ay: x.ay });
  isler.sort((p, q) => p.t - q.t || p.sira - q.sira || p.no - q.no || (p.kimlik < q.kimlik ? -1 : p.kimlik > q.kimlik ? 1 : 0));

  const basliklar = new Map<number, Baslik>(), fishAlan = new Set<string>();
  const kilitAcik = (t: number) => { if (d.kilit && t - an(d.kilit.zaman) >= o.macKilidiSaat * 3_600_000_000) d.kilit = null; return !d.kilit; };
  const isoAn = (t: number) => new Date(t / 1000).toISOString();

  const gece = (t: number, gun: string) => {
    const otel = { ferhat: kiraToplami(d, 'ferhat', semtler, o, t), volkan: kiraToplami(d, 'volkan', semtler, o, t) }, y = { ferhat: yapiToplami(d, 'ferhat', simgeler, o), volkan: yapiToplami(d, 'volkan', simgeler, o) };
    if (!(otel.ferhat + otel.volkan + y.ferhat + y.volkan)) return; for (const k of TARAFLAR) b.kasa(k, otel[k] + y[k]);
    let vergi: { kim: Taraf; tutar: number } | null = null; if (d.baskan) { const r = rakip(d.baskan), n = Math.floor(((otel[r] + y[r]) * o.baskanlik.vergi) / 100); b.kasa(r, -n); b.kasa(d.baskan, n); vergi = { kim: d.baskan, tutar: n }; }
    b.yaz({ tur: 'kira', zaman: isoAn(t), gun, otel, yapi: y, vergi });
  };
  const aySonu = (t: number, ay: string) => {
    if (!d.sayilanMac) return; const f = sehirDegeri(d, 'ferhat', semtler, o), v = sehirDegeri(d, 'volkan', semtler, o), onceki = d.baskan;
    d.baskan = f > v ? 'ferhat' : v > f ? 'volkan' : onceki; const deger = { ferhat: f, volkan: v }; d.baskanlar.push({ ay, kim: d.baskan, deger });
    b.yaz({ tur: 'baskan', zaman: isoAn(t), ay, kim: d.baskan, onceki, deger: { ...deger } });
  };
  let sonBuyukOlay = -Infinity; const kucukGun = new Map<number, number>();
  const olayIsle = (x: SehirOlayi, t: number) => {
    const O = o.olaylar, l = [...new Set(x.semtler)].filter((s) => tanim.has(s));
    if (!SEHIR_OLAY_TURLERI.includes(x.tur) || !Number.isInteger(x.yuzde) || x.yuzde < O.enAz || x.yuzde > O.enCok || !l.length || l.length > O.semtSiniri) return;
    if (x.boy === 'buyuk') { if (t - sonBuyukOlay < O.buyukAraGun * GUN) return; sonBuyukOlay = t; }
    else { const q = Math.floor((t + IST) / GUN), n = kucukGun.get(q) ?? 0; if (n >= O.kucukGunde) return; kucukGun.set(q, n + 1); }
    for (const s of l) d.etkiler.push({ tur: 'olay', semt: s, kim: null, yuzde: x.yuzde, bas: t, bitis: t + O.sureGun * GUN, kaynak: `olay-${x.id}` });
    b.yaz({ tur: 'sehir-olayi', zaman: x.zaman, olayId: x.id, boy: x.boy === 'buyuk' ? 'buyuk' : 'kucuk', cesit: x.tur, semtler: l, yuzde: x.yuzde });
  };

  const macIsle = (m: KuralMac, t: number) => {
    const z = m.bitis; d.kilit = null; if (m.silindi) return; const k = taraf(m.kazanan, o); if (!k) return;
    d.sayilanMac++; d.etkiler = d.etkiler.filter((e) => e.bitis > t); if (d.evler.ferhat && d.evler.volkan) d.evKilit = true;
    const dk = acik.get(m.id) ?? null, bs = dk?.bas ? basliklar.get(an(m.baslangic)) ?? null : null;
    if (dk) macIciIsle(b, m, t, dk.oyunlar, dk.bas, dk.ozel, bs);
    b.yaz({ tur: 'mac', zaman: z, macId: m.id, kazanan: k, skor: taraf(m.oyuncu1, o) === k ? [m.skor1, m.skor2] : [m.skor2, m.skor1], akce: b.kasa(k, setAkce(m)) });
    if (bs) { d.sonBuyuk = !!bs.buyuk; if (bs.buyuk && dk!.bas!.y === bs.buyuk) { const onceki = d.simgeler[bs.buyuk] ?? null; if (onceki !== k) { d.simgeler[bs.buyuk] = k; d.yapiMac[bs.buyuk] = d.sayilanMac; } b.yaz({ tur: 'buyuk-mac', zaman: z, macId: m.id, kim: k, yapi: bs.buyuk, onceki }); } }
    const s = bitiren.get(m.id); if (s) d.haklar.push({ tur: 'simge', seriId: s.seri.id, seriNo: s.seri.no, kim: s.kim, zaman: z });
    if (dk && dk.izleyici[k] > 0) {
      const l = semtler.filter((x) => d.semtler[x.id].sahip === k && (d.semtler[x.id].ev ?? 0) + o.ev.izleyici <= o.ev.semtSiniri); if (!l.length) return;
      const x = l[karma32(`${Math.floor(an(m.baslangic) / 1000)}|${k}|ev`) % l.length]; d.semtler[x.id].ev = (d.semtler[x.id].ev ?? 0) + o.ev.izleyici; b.yaz({ tur: 'ev', zaman: z, macId: m.id, kim: k, semt: x.id, adet: o.ev.izleyici });
    }
  };

  const evSec = (h: Hamle, t: number): RedNeden | null => {
    const yeni: Evler = { ferhat: h.semt || d.evler.ferhat, volkan: h.konan || d.evler.volkan }, deg = TARAFLAR.filter((k) => yeni[k] !== d.evler[k]);
    if (!h.semt && !h.konan) return 'gecersiz'; if (h.kim === 'volkan' ? !!h.semt && d.evSecenF === 'ferhat' : !!h.konan && d.evSecen === 'volkan') return 'senin-degil';
    if (d.evKilit) return 'ev-kilitli'; if (!kilitAcik(t)) return 'mac-basladi'; if ((yeni.ferhat && !tanim.has(yeni.ferhat)) || (yeni.volkan && !tanim.has(yeni.volkan))) return 'semt-yok'; if (yeni.ferhat === yeni.volkan) return 'ev-ayni';
    if (deg.some((k) => d.alimlar.some((x) => x.kim === k))) return 'ev-alim-var'; if (deg.some((k) => d.semtler[yeni[k]!][rakip(k)] > (d.evler[rakip(k)] === yeni[k] && deg.length === 2 ? cogunluk(tanim.get(yeni[k]!)!, o) : 0))) return 'semt-dolu';
    for (const k of deg) if (d.evler[k]) b.otel(tanim.get(d.evler[k]!)!, k, -Math.min(d.semtler[d.evler[k]!][k], cogunluk(tanim.get(d.evler[k]!)!, o)));
    for (const k of deg) { const s = tanim.get(yeni[k]!)!; b.otel(s, k, Math.min(cogunluk(s, o), bosOtel(d, s, o))); d.evler[k] = yeni[k]; }
    if (h.konan) d.evSecen = h.kim; if (h.semt) d.evSecenF = h.kim; b.yaz({ tur: 'ev-sec', zaman: h.zaman, kim: h.kim, evler: { ...d.evler } }); return null;
  };
  const hamleIsle = (h: Hamle, t: number): RedNeden | null => {
    switch (h.tur) {
      case 'semt': case 'otel': case 'duello': case 'duello-geri': case 'duello-red': return null; // 3. sürümden önceki kayıtlar: harita baştan başladı
      case 'kart': return 'kapali'; // kartlar maçın dökümünden hesaplanır, elle seçilmez
      case 'dokum': return Number.isFinite(an(h.baslangic)) && dokumAc(h.veri) ? null : 'dokum-bozuk';
      case 'ilk-oyun': if (!Number.isFinite(an(h.baslangic)) || gecKalmis(h)) return 'gecersiz'; d.kilit = { baslangic: h.baslangic!, zaman: h.zaman }; return null; // en son başlayan maç geçerli
      case 'mac-birakildi': if (d.kilit && an(d.kilit.baslangic) === an(h.baslangic)) d.kilit = null; return null;
      case 'eski-sonuc': {
        const v = eskiSonucAc(h.veri); if (!v) return 'gecersiz'; const e = d.eskiler.find((x) => x.id === h.id); if (!e) return g.hamleler.some((x) => x.tur === 'eski-sonuc-sil' && Number(x.hedef) === h.id) ? null : 'eski-var';
        if (v.s && v.s !== 'yeni' && !g.seriler.some((s) => s.id === v.s)) return 'gecersiz'; b.kasa('ferhat', v.f * o.eskiSetAkce); b.kasa('volkan', v.v * o.eskiSetAkce); b.yaz({ tur: 'eski-sonuc', zaman: h.zaman, hamleId: h.id, no: v.n, skor: [v.f, v.v] }); return null;
      }
      case 'eski-odendi': { const y = (h.veri as { o?: unknown } | null)?.o; return y !== 0 && y !== 1 ? 'gecersiz' : g.hamleler.some((x) => x.tur === 'eski-sonuc' && x.id === Number(h.hedef) && x.id < h.id) && !g.hamleler.some((x) => x.tur === 'eski-sonuc-sil' && x.id < h.id && Number(x.hedef) === Number(h.hedef)) ? null : 'eski-yok'; }
      case 'eski-sonuc-sil': return g.hamleler.some((x) => x.tur === 'eski-sonuc' && x.id === Number(h.hedef) && x.id < h.id) && !g.hamleler.some((x) => x.tur === 'eski-sonuc-sil' && x.id < h.id && Number(x.hedef) === Number(h.hedef)) ? null : 'eski-yok';
      case 'ev-sec': return evSec(h, t);
      case 'al': {
        if (!kilitAcik(t)) return 'mac-basladi'; const adet = /^\d{1,2}$/.test(h.hedef ?? '') ? Number(h.hedef) : 0, n = alimDene(d, h.kim, h.semt, adet, semtler, o); if (n) return n;
        const s = tanim.get(h.semt!)!, tutar = alimTutari(d, h.kim, s, adet, o), yarim = d.ekler[h.kim].yarim > 0; if (yarim) d.ekler[h.kim].yarim--;
        b.kasa(h.kim, -tutar); b.otel(s, h.kim, adet); d.alimlar.push({ id: h.id, kim: h.kim, semt: s.id, adet, tutar, yarim, zaman: h.zaman, mac: d.sayilanMac });
        b.yaz({ tur: 'al', zaman: h.zaman, hamleId: h.id, kim: h.kim, semt: s.id, adet, tutar }); return null;
      }
      case 'al-geri': {
        const i = d.alimlar.findIndex((x) => x.id === Number(h.hedef) && x.kim === h.kim), x = d.alimlar[i]; if (!x) return 'alim-yok'; if (!kilitAcik(t)) return 'mac-basladi';
        if (x.mac !== d.sayilanMac || an(h.zaman) - an(x.zaman) > o.geriAlDakika * 60_000_000 || d.semtler[x.semt][x.kim] < x.adet) return 'gec';
        d.alimlar.splice(i, 1); if (x.yarim) d.ekler[x.kim].yarim++; b.kasa(x.kim, x.tutar); b.otel(tanim.get(x.semt)!, x.kim, -x.adet); b.yaz({ tur: 'al-geri', zaman: h.zaman, hamleId: x.id, kim: x.kim, semt: x.semt, adet: x.adet, tutar: x.tutar }); return null;
      }
      case 'big-fish': {
        const m = h.hedef ? macBul.get(h.hedef) : undefined; if (!m) return 'mac-yok'; if (m.silindi) return 'mac-silinmis';
        const l = d.haklar.filter((x) => x.tur === 'big-fish' && x.macId === m.id), i = d.haklar.findIndex((x) => x.tur === 'big-fish' && x.macId === m.id && x.kim === h.kim); if (i < 0) return l.length ? 'kazanan-degil' : fishAlan.has(m.id) ? 'odul-alinmis' : 'mac-yok';
        const s = h.semt ? tanim.get(h.semt) : undefined; if (!s) return 'semt-yok'; if (!bigFishSemtleri(d, h.kim, semtler, o).includes(s.id)) return 'semt-dolu';
        const n = cogunluk(s, o) - otelleri(d, s, h.kim); b.otel(s, h.kim, n); d.haklar.splice(i, 1); fishAlan.add(m.id); b.yaz({ tur: 'big-fish', zaman: h.zaman, macId: m.id, kim: h.kim, semt: s.id, adet: n }); return null;
      }
      case 'simge': {
        const i = d.haklar.findIndex((x) => x.tur === 'simge' && x.seriId === h.hedef);
        if (i < 0) {
          if (d.olaylar.some((x) => x.tur === 'simge' && x.seriId === h.hedef)) return 'simge-alinmis'; if (!g.seriler.some((s) => s.id === h.hedef)) return 'gecersiz';
          return [...bitiren].some(([mid, x]) => x.seri.id === h.hedef && !macBul.has(mid)) ? 'mac-yok' : 'seri-bitmedi'; // bitiren maçı oyundan önce olan serinin hakkı yok
        }
        if (d.haklar[i].kim !== h.kim) return 'kazanan-degil'; if (!h.semt || !yapi.has(h.semt)) return 'simge-yok'; if (d.simgeler[h.semt]) return 'simge-alinmis';
        d.simgeler[h.semt] = h.kim; d.yapiMac[h.semt] = d.sayilanMac; d.haklar.splice(i, 1); b.yaz({ tur: 'simge', zaman: h.zaman, seriId: h.hedef!, kim: h.kim, simge: h.semt }); return null;
      }
    }
  };

  for (const i of isler) {
    if (i.mac) macIsle(i.mac, i.t);
    else if (i.gun) gece(i.t, i.gun);
    else if (i.ay) aySonu(i.t, i.ay);
    else if (i.bas) { const x = macBasligi(d, i.bas, semtler, simgeler, o); basliklar.set(i.t, x); if (i.kimlik === 'canli') d.bas = x; }
    else if (i.olay) olayIsle(i.olay, i.t);
    else { const n = hamleIsle(i.hamle!, i.t); if (n) d.reddedilen.push({ id: i.hamle!.id, neden: n }); }
  }
  d.etkiler = d.etkiler.filter((e) => e.bitis > d.an);
  return d;
}

/**
 * Yeni bir hamle şu anki kayıtlara eklenirse geçerli olur mu? null: geçerli; değilse nedeni. (Sunucu ve arayüz aynı işlevi kullanır.)
 * Daha önce kabul edilmiş bir hamleyi geçersiz kılacak yeni hamle de reddedilir (cihaz saati farkıyla sıraya araya girebilir):
 * önce yazılan geçerli kayıt kazanır.
 */
export function hamleDene(g: Girdi, h: Omit<Hamle, 'id'>, semtler: SemtTanim[] = SEMTLER, simgeler: SimgeTanim[] = SIMGELER, o: Oranlar = ORANLAR): RedNeden | null {
  if (ESKI_TURLER.includes(h.tur)) return 'eski-tur';
  const id = g.hamleler.reduce((a, x) => Math.max(a, x.id), 0) + 1;
  if (h.tur === 'dokum' && g.maclar.some((m) => an(m.baslangic) === an(h.baslangic))) return 'dokum-gec';
  const sonra = hesapla({ ...g, hamleler: [...g.hamleler, { ...h, id }] }, semtler, simgeler, o).reddedilen;
  const kendi = sonra.find((r) => r.id === id);
  if (kendi) return kendi.neden;
  if (!sonra.length) return null;
  const once = new Set(hesapla(g, semtler, simgeler, o).reddedilen.map((r) => r.id));
  return sonra.find((r) => !once.has(r.id))?.neden ?? null;
}

/** Satın alma kilidinin kapalı olup olmadığı (arayüz için; süresi dolan kilit sayılmaz) */
export const kilitli = (d: Pick<Durum, 'kilit'>, simdi = Date.now(), o: Oranlar = ORANLAR) => !!d.kilit && simdi * 1000 - an(d.kilit.zaman) < o.macKilidiSaat * 3_600_000_000;
