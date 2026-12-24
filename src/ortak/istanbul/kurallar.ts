/**
 * İstanbul oyunu · KURALLAR (tek kaynak). Sahiplik hiçbir yerde saklanmaz: dart maçları + hamle kayıtlarından her seferinde
 * baştan hesaplanır; aynı kayıtlar her cihazda aynı sonucu verir. Oranlar oranlar.json'dadır.
 * Panel sunucuları aynı kuralı doğrulama için kullanır (Python karşılığı: ev-sahibi/istanbul_kurallar.py; ikisi de
 * testler/istanbul-vektorler.json ile sınanır).
 *
 * Hesap sırası: bütün olaylar zamana göre tek sıraya dizilir (maç = bitişi, hamle = sunucunun yazdığı an).
 *  - ay sonu (İstanbul saati): en değerli şehrin sahibi başkan olur.
 *  - maç: dökümü varsa önce maç içi olaylar oyun oyun işlenir (şans kartları, anlık düello, kira riski)
 *         → kaybeden kazanana kira öder, başkan vergisini alır → düello varsa semtler el değiştirir, yoksa kazanana ödül
 *         hakkı doğar → seri bittiyse kazanana simge yapı hakkı doğar → izleyicisi olan kazanana bir ev eklenir.
 *  - şehir olayı: belirli semtlerin kirasını bir hafta değiştirir.
 *  - hamle: yalnız o anki duruma göre geçerliyse uygulanır; geçersiz hamle yok sayılır (nedeni "reddedilen"de durur).
 *  - silinen maç: hiç oynanmamış gibi; ödülü ve ona bağlı düello düşer, sonrası yeniden hesaplanır.
 */
import oranlarJson from './oranlar.json';
import semtlerJson from './semtler.json';
import { dokumAc, karma32, type Dokum, type Firsat } from './dokum';

export type Taraf = 'ferhat' | 'volkan';
export const TARAFLAR: Taraf[] = ['ferhat', 'volkan'];
export const rakip = (t: Taraf): Taraf => (t === 'ferhat' ? 'volkan' : 'ferhat');

export type Grup = 1 | 2 | 3 | 4 | 5;
export type SemtTanim = { id: string; ad: string; ilce: string; grup: Grup };
export type SimgeTanim = { id: string; ad: string };
export type Oranlar = {
  surum: number; baslangic: string; oyuncular: Record<Taraf, string>; paraAdi: string; baslangicBakiyesi: number;
  farkGrubu: Record<string, number>; farkOtel: Record<string, number>; kapmaPayi: number;
  grupOtel: Record<string, number>; grupKira: Record<string, number>; macKilidiSaat: number;
  macKiraTavani: number;
  firsatlar: { macBasinaEnFazla: number; duelloSkorlari: number[]; kiraFarki: number; kiraKazanirsa: number; kiraKaybederse: number; beklemeSaniye: number };
  ev: { kira: number; deger: number; semtSiniri: number; izleyici: number };
  sehirDegeri: { semt: Record<string, number>; otel: Record<string, number>; simge: number };
  baskanlik: { vergi: number };
  olaylar: { sureGun: number; enAz: number; enCok: number; buyukAraGun: number; kucukGunde: number; semtSiniri: number };
  izleyici: { sureSaat: number; adUzunlugu: number; enFazla: number; dakikadaIstek: number };
  sansKartlari: { acik: boolean; macBasinaEnFazla: number; yerineAkce: number; kartlar: KartTanim[] };
};
export type KartTanim = { id: string; agirlik: number } & (
  | { tur: 'mac-kira'; yuzde: number } | { tur: 'otel-kapat'; kime: 'rakip' | 'iki'; gun: number } | { tur: 'ust-grup' } | { tur: 'fazla-otel'; adet: number }
  | { tur: 'duello-red' } | { tur: 'bos-otel'; enCokGrup: number } | { tur: 'zam'; yuzde: number; gun: number } | { tur: 'geri-otel' }
  | { tur: 'otel-kap'; enCokGrup: number } | { tur: 'kira-affi' } | { tur: 'rakipten' | 'kasadan' | 'kasaya'; akce: number } | { tur: 'ev'; adet: number });
export const ORANLAR = oranlarJson as unknown as Oranlar;
export const SEMTLER = semtlerJson.semtler as SemtTanim[];
export const SIMGELER = semtlerJson.simgeler as SimgeTanim[];

/** Dart maçının kurallara gereken alanları (DartMacDTO'nun parçası) */
export type KuralMac = { id: string; seriId: string | null; oyuncu1: string; oyuncu2: string; skor1: number; skor2: number; kazanan: string; baslangic: string; bitis: string; silindi: boolean; /** oyun oyun kazanan (döküm bununla tutmalı) */ oyunlar?: number[] };
export type KuralSeri = { id: string; no: number; oyuncu1: string; oyuncu2: string };

export type HamleTur = 'semt' | 'otel' | 'simge' | 'duello' | 'duello-geri' | 'ilk-oyun' | 'mac-birakildi' | 'kart' | 'dokum' | 'duello-red';
export type Hamle = {
  id: number; tur: HamleTur; kim: Taraf; zaman: string;
  /** semt/otel: ödülün maçı · simge: seri kimliği */
  hedef?: string | null;
  /** semt/otel: seçilen semt · duello: istenen semt · simge: simge kimliği */
  semt?: string | null;
  /** duello: ortaya konan kendi semti */
  konan?: string | null;
  /** ilk-oyun / mac-birakildi / dokum: maçın başlangıç anı */
  baslangic?: string | null;
  /** dokum: maçın dökümü (dokum.ts) */
  veri?: Dokum | null;
};
export type SehirOlayTuru = 'hava' | 'trafik' | 'kopru' | 'bogaz' | 'tanker' | 'mac-gunu' | 'konser' | 'festival' | 'elektrik' | 'su' | 'sira-disi';
export const SEHIR_OLAY_TURLERI: SehirOlayTuru[] = ['hava', 'trafik', 'kopru', 'bogaz', 'tanker', 'mac-gunu', 'konser', 'festival', 'elektrik', 'su', 'sira-disi'];
/** Şehirde olan bir şey: toplama betiği yazar, iki taraf da aynı satırı okur */
export type SehirOlayi = { id: number; zaman: string; boy: 'buyuk' | 'kucuk'; tur: SehirOlayTuru; baslik: string; kaynak: string; adres?: string | null; semtler: string[]; /** bir hafta kira yüzdesi */ yuzde: number; ornek?: boolean; /** haritadaki yeri (yapı kimliği); yalnız görüntü için, hesaba girmez */ yer?: string | null };
export type Girdi = { maclar: KuralMac[]; seriler: KuralSeri[]; hamleler: Hamle[]; olaylar?: SehirOlayi[]; /** şu an (ms): ay sonunun geldiğini bilmek için */ simdi?: number };

export type SemtDurum = {
  sahip: Taraf | null; /** Sahibin rakibinin bu semtte kaptığı otel sayısı */ kapilan: number;
  /** eklenen evler (yalnız varsa) */ ev?: number;
  /** sahipsiz semtte tek tek alınmış oteller (yalnız varsa) */ bos?: Partial<Record<Taraf, number>>;
};
/** Süreli etkiler: olay (semtin bütün kirası), zam (kim'in kirası), kapali (kim'in adet oteli kira getirmez). bas/bitis mikrosaniye */
export type Etki = { tur: 'olay' | 'zam' | 'kapali'; semt: string; kim: Taraf | null; yuzde: number; bas: number; bitis: number; kaynak: string };
export type Ekler = { ustGrup: number; fazlaOtel: number; duelloRed: number };
export type KartEtki = {
  bakiye?: Partial<Record<Taraf, number>>; /** kapılan ya da geri alınan otel */ otel?: { semt: string; geri: boolean }; bos?: string; ev?: { semt: string; adet: number };
  kapali?: { semt: string; kim: Taraf }[]; zam?: { semt: string; yuzde: number }; /** maçın kira yüzdesi */ kira?: number; af?: true; ek?: keyof Ekler; /** kart uygulanamadı, yerine akçe */ yerine?: true;
};
export type Baskan = { ay: string; kim: Taraf | null; deger: Record<Taraf, number> };
export type Duello = { hamleId: number; meydanOkuyan: Taraf; istenen: string; konan: string; zaman: string };
export type Hak = { tur: 'odul'; macId: string; kim: Taraf; fark: number; grup: number; otel: number; zaman: string } | { tur: 'simge'; seriId: string; seriNo: number; kim: Taraf; zaman: string };
export type Olay =
  | { tur: 'mac'; zaman: string; macId: string; kazanan: Taraf; skor: [number, number]; kira: number; hakKira: number; /** kartların ve kira riskinin sonucu */ yuzde: number; vergi: { kim: Taraf; tutar: number } | null }
  | { tur: 'kart'; zaman: string; macId: string; kim: Taraf; kart: string; neden: '180' | 'tek-ok'; oyun: number; etki: KartEtki }
  | { tur: 'anlik-duello'; zaman: string; macId: string; kazanan: Taraf; oyun: number; /** kaybedenin kapılan otelinin semti */ alinan: string; korunan: string }
  | { tur: 'kira-riski'; zaman: string; macId: string; kim: Taraf; oyun: number; tuttu: boolean }
  | { tur: 'ev'; zaman: string; macId: string; kim: Taraf; semt: string; adet: number }
  | { tur: 'baskan'; zaman: string; ay: string; kim: Taraf | null; onceki: Taraf | null; deger: Record<Taraf, number> }
  | { tur: 'sehir-olayi'; zaman: string; olayId: number; boy: 'buyuk' | 'kucuk'; cesit: SehirOlayTuru; semtler: string[]; yuzde: number }
  | { tur: 'duello-red'; zaman: string; kim: Taraf; istenen: string; konan: string }
  | { tur: 'semt'; zaman: string; macId: string; kim: Taraf; semt: string }
  | { tur: 'otel'; zaman: string; macId: string; kim: Taraf; semt: string; adet: number; geri: boolean }
  | { tur: 'duello-ilan'; zaman: string; kim: Taraf; istenen: string; konan: string }
  | { tur: 'duello-geri'; zaman: string; kim: Taraf }
  | { tur: 'duello-dustu'; zaman: string; neden: 'mac-silindi' | 'uygun-degil' }
  | { tur: 'duello'; zaman: string; macId: string; kazanan: Taraf; meydanOkuyan: Taraf; istenen: string; konan: string; degisen: string }
  | { tur: 'simge'; zaman: string; seriId: string; kim: Taraf; simge: string };
export type RedNeden =
  | 'mac-yok' | 'mac-silinmis' | 'kazanan-degil' | 'duello-maci' | 'odul-alinmis' | 'semt-yok' | 'semt-dolu' | 'grup-uymuyor'
  | 'otel-kalmadi' | 'seri-bitmedi' | 'simge-alinmis' | 'simge-yok' | 'mac-basladi' | 'duello-var' | 'duello-yok' | 'senin-degil'
  | 'rakibin-degil' | 'kapali' | 'gecersiz' | 'dokum-bozuk' | 'dokum-gec' | 'kart-yok';
export type Durum = {
  semtler: Record<string, SemtDurum>;
  simgeler: Record<string, Taraf>;
  bakiye: Record<Taraf, number>;
  haklar: Hak[];
  duello: Duello | null;
  /** İlk oyunu kaydedilmiş, henüz bitmemiş maç var mı (düello kilidi) */
  kilit: { baslangic: string; zaman: string } | null;
  olaylar: Olay[];
  reddedilen: { id: number; neden: RedNeden }[];
  sayilanMac: number;
  /** süren etkiler (süresi dolanlar düşer) */
  etkiler: Etki[];
  /** kartlardan kalan haklar */
  ekler: Record<Taraf, Ekler>;
  baskan: Taraf | null;
  baskanlar: Baskan[];
  /** hesabın yapıldığı an (mikrosaniye): son olay ya da "şimdi" */
  an: number;
};

export const RED_METNI: Record<RedNeden, string> = {
  'mac-yok': 'Bu maç oyunda sayılmıyor.', 'mac-silinmis': 'Bu maç silinmiş, ödülü yok.', 'kazanan-degil': 'Ödülü yalnızca maçı kazanan seçebilir.',
  'duello-maci': 'Bu maç düello maçıydı; ayrıca ödül seçilmez.', 'odul-alinmis': 'Bu maçın ödülü zaten alınmış.', 'semt-yok': 'Böyle bir semt yok.',
  'semt-dolu': 'Bu semtin sahibi var.', 'grup-uymuyor': 'Bu semtin değer grubu bu ödüle uymuyor.', 'otel-kalmadi': 'Bu semtte alınabilecek otel kalmadı.',
  'seri-bitmedi': 'Bu seri henüz bitmedi.', 'simge-alinmis': 'Bu serinin simge yapısı zaten seçilmiş ya da yapı sahipli.', 'simge-yok': 'Böyle bir simge yapı yok.',
  'mac-basladi': 'İlk oyun kaydedildi; düello artık ilan edilemez ve değiştirilemez.', 'duello-var': 'Bu maç için zaten bir düello ilan edilmiş.',
  'duello-yok': 'Geri alınacak bir düellon yok.', 'senin-degil': 'Ortaya koyduğun semt senin değil.', 'rakibin-degil': 'İstediğin semt rakibinin değil.',
  kapali: 'Şans kartını kimse seçemez; maçın dökümünden çekilir.', gecersiz: 'İstek geçersiz.',
  'dokum-bozuk': 'Maçın dökümü okunamadı.', 'dokum-gec': 'Bu maç zaten kaydedilmiş; dökümü sonradan eklenemez.', 'kart-yok': 'Düelloyu reddetme hakkın yok.',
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

export const otelSayisi = (s: SemtTanim, o: Oranlar = ORANLAR) => o.grupOtel[s.grup];
export const kapmaSiniri = (s: SemtTanim, o: Oranlar = ORANLAR) => Math.floor(otelSayisi(s, o) * o.kapmaPayi);
export const otelKirasi = (s: SemtTanim, o: Oranlar = ORANLAR) => o.grupKira[s.grup];

/** Tarafın bir semtteki otel sayısı (kendi semtinde kapılmayanlar, rakip semtte kaptıkları, boş semtte aldıkları) */
export function otelleri(d: Pick<Durum, 'semtler'>, s: SemtTanim, t: Taraf, o: Oranlar = ORANLAR) {
  const x = d.semtler[s.id]; if (!x) return 0;
  return x.sahip === null ? x.bos?.[t] ?? 0 : x.sahip === t ? otelSayisi(s, o) - x.kapilan : x.kapilan;
}
/** Bir semtin bu an geçerli kira yüzdesi (şehir olayları sınırlı, zam ayrıca) */
export function semtYuzdesi(etkiler: Etki[], semt: string, t: Taraf, zaman: number, o: Oranlar = ORANLAR) {
  let y = 100;
  for (const e of etkiler) if (e.tur === 'olay' && e.semt === semt && e.bas <= zaman && zaman < e.bitis) y = Math.floor((y * e.yuzde) / 100);
  y = Math.max(o.olaylar.enAz, Math.min(o.olaylar.enCok, y));
  for (const e of etkiler) if (e.tur === 'zam' && e.semt === semt && e.kim === t && e.bas <= zaman && zaman < e.bitis) y = Math.floor((y * e.yuzde) / 100);
  return y;
}
/** Tarafın bir semtten bir maçta alacağı kira; zaman verilmezse durumun hesaplandığı an */
export function semtKirasi(d: Pick<Durum, 'semtler'> & Partial<Pick<Durum, 'etkiler' | 'an'>>, s: SemtTanim, t: Taraf, o: Oranlar = ORANLAR, zaman = d.an ?? 0) {
  const x = d.semtler[s.id]; let n = otelleri(d, s, t, o);
  const l = d.etkiler ?? [], ev = x?.sahip === t ? (x.ev ?? 0) * o.ev.kira : 0;
  if (n) for (const e of l) if (e.tur === 'kapali' && e.semt === s.id && e.kim === t && e.bas <= zaman && zaman < e.bitis) n--;
  return (n > 0 ? Math.floor((n * otelKirasi(s, o) * (l.length ? semtYuzdesi(l, s.id, t, zaman, o) : 100)) / 100) : 0) + ev;
}
/** Bir tarafın, bir maç kazanınca alacağı toplam kira (kendi otelleri + kaptıkları + evleri; süren etkilerle) */
export function kiraToplami(d: Pick<Durum, 'semtler'> & Partial<Pick<Durum, 'etkiler' | 'an'>>, t: Taraf, semtler: SemtTanim[] = SEMTLER, o: Oranlar = ORANLAR, zaman?: number) {
  let k = 0;
  for (const s of semtler) k += semtKirasi(d, s, t, o, zaman);
  return k;
}
/** Şehrin değeri: semtler, oteller, evler, simge yapılar (kasa sayılmaz) */
export function sehirDegeri(d: Pick<Durum, 'semtler' | 'simgeler'>, t: Taraf, semtler: SemtTanim[] = SEMTLER, o: Oranlar = ORANLAR) {
  let v = 0;
  for (const s of semtler) {
    const x = d.semtler[s.id]; if (!x) continue;
    v += otelleri(d, s, t, o) * o.sehirDegeri.otel[s.grup];
    if (x.sahip === t) v += o.sehirDegeri.semt[s.grup] + (x.ev ?? 0) * o.ev.deger;
  }
  for (const k of Object.keys(d.simgeler)) if (d.simgeler[k] === t) v += o.sehirDegeri.simge;
  return v;
}

/** Yeni semt ödülünde seçilebilecek grup: ödülün grubu, orada boş semt yoksa bir altı… (hiç yoksa 0) */
export function bosGrup(d: Pick<Durum, 'semtler'>, grup: number, semtler: SemtTanim[] = SEMTLER) {
  for (let g = grup; g >= 1; g--) if (semtler.some((s) => s.grup === g && !d.semtler[s.id]?.sahip)) return g;
  return 0;
}
/** Bir otel hamlesinde el değiştirecek otel sayısı (0: yapılamaz) */
export function otelAdedi(d: Pick<Durum, 'semtler'>, s: SemtTanim, kim: Taraf, hak: { grup: number; otel: number }, o: Oranlar = ORANLAR) {
  const x = d.semtler[s.id];
  if (!x?.sahip || s.grup > hak.grup) return 0;
  return Math.max(0, Math.min(hak.otel, x.sahip === kim ? x.kapilan : kapmaSiniri(s, o) - x.kapilan));
}
/** Bir ödül hakkının bütün geçerli seçenekleri */
export function odulSecenekleri(d: Pick<Durum, 'semtler'>, hak: { kim: Taraf; grup: number; otel: number }, semtler: SemtTanim[] = SEMTLER, o: Oranlar = ORANLAR) {
  const g = bosGrup(d, hak.grup, semtler);
  return {
    grup: g,
    semtler: g ? semtler.filter((s) => s.grup === g && !d.semtler[s.id]?.sahip).map((s) => s.id) : [],
    oteller: semtler.map((s) => ({ id: s.id, adet: otelAdedi(d, s, hak.kim, hak, o), geri: d.semtler[s.id]?.sahip === hak.kim })).filter((x) => x.adet > 0),
  };
}
/** Düelloda istenebilecek rakip semtleri ve her biri için ortaya konabilecek kendi semtleri */
export function duelloSecenekleri(d: Pick<Durum, 'semtler'>, kim: Taraf, semtler: SemtTanim[] = SEMTLER) {
  const benim = semtler.filter((s) => d.semtler[s.id]?.sahip === kim);
  return semtler.filter((s) => d.semtler[s.id]?.sahip === rakip(kim))
    .map((s) => ({ istenen: s.id, konabilir: benim.filter((b) => b.grup === s.grup).map((b) => b.id) })).filter((x) => x.konabilir.length > 0);
}

const SERI_HEDEF = 5;
/** Maç bittikten bu kadar sonra yazılan 'ilk-oyun' kaydı o maçın sayılmaz (cihaz saati sunucudan az geride olabilir) */
export const ILK_OYUN_PAYI = 120_000_000; // mikrosaniye
/** Maç bittikten sonra bu süre içinde yazılan döküm o maçın sayılır (sonuç onayla kaydedilir, onay gecikebilir) */
export const DOKUM_PAYI = 43_200_000_000;
const GUN = 86_400_000_000, IST = 10_800_000_000; // İstanbul: UTC+3
type Is = { t: number; sira: number; no: number; kimlik: string; mac?: KuralMac; hamle?: Hamle; ay?: string; olay?: SehirOlayi };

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

/** Bir maçın dökümü (varsa ve oyun sırasıyla tutuyorsa): aynı başlangıçlı son tutarlı kayıt */
export function macDokumu(m: KuralMac, hamleler: Hamle[]) {
  if (!m.oyunlar?.length) return null;
  const b = an(m.baslangic), son = an(m.bitis) + DOKUM_PAYI; let en: { z: number; id: number; d: NonNullable<ReturnType<typeof dokumAc>>; veri: Dokum } | null = null;
  for (const h of hamleler) {
    if (h.tur !== 'dokum' || an(h.baslangic) !== b) continue;
    const z = an(h.zaman); if (!(z <= son) || (en && (z < en.z || (z === en.z && h.id < en.id)))) continue;
    const d = dokumAc(h.veri);
    if (d && d.oyunlar.length === m.oyunlar.length && d.oyunlar.every((x, i) => x.kazanan === m.oyunlar![i])) en = { z, id: h.id, d, veri: h.veri! };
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
/** Kartı çeker (rastgele ama kayıttan yeniden hesaplanır): aynı maçta aynı oyuncuya aynı kart çıkmaz */
export function kartCek(baslangic: string, kim: Taraf, no: number, haric: string[], o: Oranlar = ORANLAR): KartTanim {
  const l = o.sansKartlari.kartlar.filter((k) => !haric.includes(k.id)), top = l.reduce((a, k) => a + k.agirlik, 0);
  let r = karma32(`${Math.floor(an(baslangic) / 1000)}|${kim}|${no}|kart`) % top;
  for (const k of l) { r -= k.agirlik; if (r < 0) return k; }
  return l[0];
}
/** Kartın etkisini duruma işler. Uygulanacak yer yoksa yerine küçük bir akçe gelir. */
export function kartUygula(d: Durum, k: KartTanim, kim: Taraf, tohum: string, t: number, semtler: SemtTanim[] = SEMTLER, o: Oranlar = ORANLAR): KartEtki {
  const y = rakip(kim), sec = (l: SemtTanim[], ek = '') => (l.length ? l[karma32(`${tohum}|semt${ek}`) % l.length] : null);
  const akce = (a: Taraf, n: number, b?: Taraf): KartEtki => { // a kazanır (n eksi olabilir), b öder
    const m = (b ? Math.min(n, d.bakiye[b]) : Math.max(n, -d.bakiye[a])) || 0; // || 0: eksi sıfır kalmasın
    d.bakiye[a] += m; if (b) d.bakiye[b] -= m;
    return { bakiye: b ? { [a]: m, [b]: m ? -m : 0 } : { [a]: m } };
  };
  const yerine = (): KartEtki => ({ ...akce(kim, o.sansKartlari.yerineAkce), yerine: true });
  const acikOtel = (s: SemtTanim, z: Taraf) => otelleri(d, s, z, o) > d.etkiler.filter((e) => e.tur === 'kapali' && e.semt === s.id && e.kim === z && e.bitis > t).length;
  switch (k.tur) {
    case 'mac-kira': return { kira: k.yuzde };
    case 'kira-affi': return { af: true };
    case 'ust-grup': d.ekler[kim].ustGrup++; return { ek: 'ustGrup' };
    case 'fazla-otel': d.ekler[kim].fazlaOtel += k.adet; return { ek: 'fazlaOtel' };
    case 'duello-red': d.ekler[kim].duelloRed++; return { ek: 'duelloRed' };
    case 'rakipten': return akce(kim, k.akce, y);
    case 'kasadan': return akce(kim, k.akce);
    case 'kasaya': return akce(kim, -k.akce);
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
    case 'bos-otel': {
      const s = sec(semtler.filter((x) => { const q = d.semtler[x.id]; return !q.sahip && x.grup <= k.enCokGrup && (q.bos?.ferhat ?? 0) + (q.bos?.volkan ?? 0) < kapmaSiniri(x, o); })); if (!s) return yerine();
      const q = d.semtler[s.id]; q.bos = { ...q.bos, [kim]: (q.bos?.[kim] ?? 0) + 1 }; return { bos: s.id };
    }
    case 'geri-otel': {
      const s = sec(semtler.filter((x) => d.semtler[x.id].sahip === kim && d.semtler[x.id].kapilan > 0)); if (!s) return yerine();
      d.semtler[s.id].kapilan--; return { otel: { semt: s.id, geri: true } };
    }
    case 'otel-kap': {
      const s = sec(semtler.filter((x) => d.semtler[x.id].sahip === y && x.grup <= k.enCokGrup && d.semtler[x.id].kapilan < kapmaSiniri(x, o))); if (!s) return yerine();
      d.semtler[s.id].kapilan++; return { otel: { semt: s.id, geri: false } };
    }
    case 'ev': {
      const s = sec(semtler.filter((x) => d.semtler[x.id].sahip === kim && (d.semtler[x.id].ev ?? 0) + k.adet <= o.ev.semtSiniri)); if (!s) return yerine();
      d.semtler[s.id].ev = (d.semtler[s.id].ev ?? 0) + k.adet; return { ev: { semt: s.id, adet: k.adet } };
    }
  }
}
/** Anlık düello için ortaya konabilecek otel çiftleri: aynı değer grubundan, ikisi de kapılabilir */
export function anlikDuelloUygun(d: Pick<Durum, 'semtler'>, a: SemtTanim | undefined, b: SemtTanim | undefined, o: Oranlar = ORANLAR) {
  return !!a && !!b && a.grup === b.grup && d.semtler[a.id].sahip === 'ferhat' && d.semtler[b.id].sahip === 'volkan' && d.semtler[a.id].kapilan < kapmaSiniri(a, o) && d.semtler[b.id].kapilan < kapmaSiniri(b, o);
}

/** Maç içi olayların okuduğu oyun: süren oyunda kazanan yok, ok 0 */
export type IcOyun = { kazanan: 1 | 2 | null; ok: number; turlar: [1 | 2, number][] };
/**
 * Maç içi olaylar: oyun oyun kartlar, sonra o oyunun fırsatı. Durumu değiştirir, olayları d.olaylar'a yazar, maçın kira
 * yüzdesini döndürür. Canlı ekran da süren maçı aynı işlevle önceden gösterir (kaybeden: henüz bilinmiyorsa null).
 */
export function macIciIsle(d: Durum, m: Pick<KuralMac, 'id' | 'oyuncu1' | 'oyuncu2' | 'baslangic' | 'bitis'>, y: Taraf | null, t: number, oyunlar: IcOyun[], tumFirsatlar: Firsat[], semtler: SemtTanim[] = SEMTLER, o: Oranlar = ORANLAR): number {
  const z = m.bitis, no = (n: 1 | 2) => taraf(n === 1 ? m.oyuncu1 : m.oyuncu2, o)!, F = o.firsatlar, tanim = new Map(semtler.map((s) => [s.id, s]));
  const hak = kartHaklari(oyunlar, o), cekilen: Record<Taraf, string[]> = { ferhat: [], volkan: [] }, skor: Record<Taraf, number> = { ferhat: 0, volkan: 0 };
  const firsatlar = tumFirsatlar.slice(0, F.macBasinaEnFazla); let yuzde = 100, af = false;
  oyunlar.forEach((oy, i) => {
    for (const h of hak) if (h.oyun === i) {
      const kim = no(h.oyuncu), kart = kartCek(m.baslangic, kim, h.no, cekilen[kim], o); cekilen[kim].push(kart.id);
      const etki = kartUygula(d, kart, kim, `${Math.floor(an(m.baslangic) / 1000)}|${kim}|${h.no}`, t, semtler, o);
      if (etki.kira !== undefined) yuzde = Math.floor((yuzde * etki.kira) / 100);
      if (etki.af && kim === y) af = true;
      d.olaylar.push({ tur: 'kart', zaman: z, macId: m.id, kim, kart: kart.id, neden: h.neden, oyun: i + 1, etki });
    }
    if (!oy.kazanan) return;
    const kazanan = no(oy.kazanan), a = skor.ferhat, b = skor.volkan;
    for (const f of ['duello', 'kira'] as const) {
      const x = firsatlar.find((q) => q.o === i && q.t === f); if (!x) continue;
      if (x.t === 'duello') {
        if (a !== b || !F.duelloSkorlari.includes(a) || !anlikDuelloUygun(d, tanim.get(x.a), tanim.get(x.b), o)) continue;
        const alinan = kazanan === 'ferhat' ? x.b : x.a; d.semtler[alinan].kapilan++;
        d.olaylar.push({ tur: 'anlik-duello', zaman: z, macId: m.id, kazanan, oyun: i + 1, alinan, korunan: kazanan === 'ferhat' ? x.a : x.b });
      } else {
        if (Math.abs(a - b) < F.kiraFarki) continue;
        const geride: Taraf = a < b ? 'ferhat' : 'volkan', tuttu = kazanan === geride;
        if (geride === y) yuzde = Math.floor((yuzde * (tuttu ? F.kiraKazanirsa : F.kiraKaybederse)) / 100);
        d.olaylar.push({ tur: 'kira-riski', zaman: z, macId: m.id, kim: geride, oyun: i + 1, tuttu });
      }
    }
    skor[kazanan]++;
  });
  return af ? 0 : Math.min(yuzde, o.macKiraTavani);
}

/** Kayıtlardan oyunun tamamını hesaplar */
export function hesapla(g: Girdi, semtler: SemtTanim[] = SEMTLER, simgeler: SimgeTanim[] = SIMGELER, o: Oranlar = ORANLAR): Durum {
  const tanim = new Map(semtler.map((s) => [s.id, s]));
  const simgeVar = new Set(simgeler.map((s) => s.id));
  const bas = an(o.baslangic);
  const d: Durum = {
    semtler: Object.fromEntries(semtler.map((s) => [s.id, { sahip: null, kapilan: 0 } as SemtDurum])), simgeler: {},
    bakiye: { ferhat: o.baslangicBakiyesi, volkan: o.baslangicBakiyesi }, haklar: [], duello: null, kilit: null, olaylar: [], reddedilen: [], sayilanMac: 0,
    etkiler: [], ekler: { ferhat: { ustGrup: 0, fazlaOtel: 0, duelloRed: 0 }, volkan: { ustGrup: 0, fazlaOtel: 0, duelloRed: 0 } }, baskan: null, baskanlar: [], an: bas,
  };

  // Oyunda sayılan maçlar: Ferhat–Volkan, başlangıçtan sonra biten (silinenler de sırada durur: düelloyu düşürürler)
  // Aynı anda başlamış iki kayıt tek maçtır (ağ kopunca iki kez yazılmış olabilir): silinmemişlerin ilk biteni sayılır, ödül bir kez doğar
  const aday = g.maclar.filter((m) => { const a = taraf(m.oyuncu1, o), b = taraf(m.oyuncu2, o); return a && b && a !== b && an(m.bitis) >= bas; }), tek = new Map<number, KuralMac>();
  for (const m of aday) { const b = an(m.baslangic), e = tek.get(b), z = an(m.bitis); if (!m.silindi && Number.isFinite(b) && (!e || z < an(e.bitis) || (z === an(e.bitis) && m.id < e.id))) tek.set(b, m); }
  const maclar = aday.filter((m) => { const e = tek.get(an(m.baslangic)); return !e || e === m; });
  const macBul = new Map(maclar.map((m) => [m.id, m]));
  // Maçın ilk oyununun sunucuda kaydedildiği an (yoksa maçın başlangıcı). Maç bittikten sonra yazılmış 'ilk-oyun' sayılmaz:
  // yoksa sonucu bilen biri maçın hesap anını ileri atıp ona sonradan düello bağlayabilirdi.
  const macSonu = new Map<number, number>();
  for (const m of g.maclar) {
    const b = an(m.baslangic), z = an(m.bitis);
    if (Number.isFinite(b) && Number.isFinite(z)) macSonu.set(b, Math.max(macSonu.get(b) ?? 0, z));
  }
  const gecKalmis = (h: Hamle) => { const son = macSonu.get(an(h.baslangic)); return son !== undefined && an(h.zaman) > son + ILK_OYUN_PAYI; };
  const ilkOyun = new Map<number, number>();
  for (const h of g.hamleler) if (h.tur === 'ilk-oyun' && !gecKalmis(h)) {
    const b = an(h.baslangic), z = an(h.zaman);
    if (Number.isFinite(b) && Number.isFinite(z)) ilkOyun.set(b, Math.min(ilkOyun.get(b) ?? Infinity, z));
  }
  const ilkAn = (m: KuralMac) => ilkOyun.get(an(m.baslangic)) ?? an(m.baslangic);
  const macAni = (m: KuralMac) => Math.max(an(m.bitis), ilkOyun.get(an(m.baslangic)) ?? 0);

  // Seriyi bitiren maç (silinmemiş maçlardan; serinin bütün maçları sayılır, yalnız bitiren maçın oyuna girmiş olması gerekir)
  const bitiren = new Map<string, { seri: KuralSeri; kim: Taraf }>();
  for (const s of g.seriler) {
    const a = taraf(s.oyuncu1, o), b = taraf(s.oyuncu2, o); if (!a || !b || a === b) continue;
    const say: Record<Taraf, number> = { ferhat: 0, volkan: 0 };
    const l = g.maclar.filter((m) => m.seriId === s.id && !m.silindi).sort((x, y) => an(x.baslangic) - an(y.baslangic) || an(x.bitis) - an(y.bitis) || (x.id < y.id ? -1 : 1));
    for (const m of l) { const k = taraf(m.kazanan, o); if (!k) continue; if (++say[k] >= SERI_HEDEF) { bitiren.set(m.id, { seri: s, kim: k }); break; } }
  }

  const isler: Is[] = maclar.map((m) => ({ t: macAni(m), sira: 2, no: 0, kimlik: m.id, mac: m }));
  const SIRA: Record<HamleTur, number> = { 'ilk-oyun': 0, 'mac-birakildi': 0, dokum: 0, duello: 1, 'duello-geri': 1, 'duello-red': 1, semt: 3, otel: 3, simge: 3, kart: 3 };
  for (const h of g.hamleler) {
    const z = an(h.zaman); if (!Number.isFinite(z) || !Object.prototype.hasOwnProperty.call(SIRA, h.tur)) { d.reddedilen.push({ id: h.id, neden: 'gecersiz' }); continue; }
    // Ödül, maçından önce uygulanamaz (cihaz saati sunucudan ileride olabilir)
    const m = (h.tur === 'semt' || h.tur === 'otel') && h.hedef ? macBul.get(h.hedef) : undefined;
    let t = m ? Math.max(z, macAni(m)) : z;
    if (h.tur === 'simge') for (const [mid, b] of bitiren) if (b.seri.id === h.hedef) { const bm = macBul.get(mid); if (bm) t = Math.max(t, macAni(bm)); }
    isler.push({ t, sira: SIRA[h.tur], no: h.id, kimlik: String(h.id), hamle: h });
  }
  for (const x of g.olaylar ?? []) { const z = an(x.zaman); if (z >= bas) isler.push({ t: z, sira: 4, no: x.id, kimlik: `o${x.id}`, olay: x }); }
  for (const i of isler) d.an = Math.max(d.an, i.t);
  if (g.simdi !== undefined && Number.isFinite(g.simdi)) d.an = Math.max(d.an, Math.floor(g.simdi * 1000));
  for (const x of ayBaslari(bas, d.an)) isler.push({ t: x.t, sira: -1, no: 0, kimlik: x.ay, ay: x.ay });
  isler.sort((a, b) => a.t - b.t || a.sira - b.sira || a.no - b.no || (a.kimlik < b.kimlik ? -1 : a.kimlik > b.kimlik ? 1 : 0));

  const dokumler = new Map<number, Hamle[]>();
  for (const h of g.hamleler) if (h.tur === 'dokum') { const b = an(h.baslangic); if (Number.isFinite(b)) dokumler.set(b, [...(dokumler.get(b) ?? []), h]); }
  const duelloMaci = new Set<string>(), odulAlan = new Set<string>();
  const kilitAcik = (t: number) => { if (d.kilit && t - an(d.kilit.zaman) >= o.macKilidiSaat * 3_600_000_000) d.kilit = null; return !d.kilit; };
  const duelloUygun = (x: { meydanOkuyan: Taraf; istenen: string; konan: string }): RedNeden | null => {
    const i = tanim.get(x.istenen), k = tanim.get(x.konan);
    if (!i || !k) return 'semt-yok';
    if (d.semtler[i.id].sahip !== rakip(x.meydanOkuyan)) return 'rakibin-degil';
    if (d.semtler[k.id].sahip !== x.meydanOkuyan) return 'senin-degil';
    return i.grup === k.grup ? null : 'grup-uymuyor';
  };
  /** Semt el değiştirir: yeni sahibin orada kaptığı oteller semte katılır */
  const devret = (id: string, yeni: Taraf) => { const x = d.semtler[id]; if (x.sahip !== yeni) { x.sahip = yeni; x.kapilan = 0; } };

  const izleyiciEvi = (m: KuralMac, k: Taraf, n: number) => {
    if (n < 1) return; const l = semtler.filter((s) => d.semtler[s.id].sahip === k && (d.semtler[s.id].ev ?? 0) + o.ev.izleyici <= o.ev.semtSiniri); if (!l.length) return;
    const s = l[karma32(`${Math.floor(an(m.baslangic) / 1000)}|${k}|ev`) % l.length]; d.semtler[s.id].ev = (d.semtler[s.id].ev ?? 0) + o.ev.izleyici;
    d.olaylar.push({ tur: 'ev', zaman: m.bitis, macId: m.id, kim: k, semt: s.id, adet: o.ev.izleyici });
  };
  const aySonu = (t: number, ay: string) => {
    if (!d.sayilanMac) return; const f = sehirDegeri(d, 'ferhat', semtler, o), v = sehirDegeri(d, 'volkan', semtler, o), onceki = d.baskan;
    d.baskan = f > v ? 'ferhat' : v > f ? 'volkan' : onceki; const deger = { ferhat: f, volkan: v }; d.baskanlar.push({ ay, kim: d.baskan, deger });
    d.olaylar.push({ tur: 'baskan', zaman: new Date(t / 1000).toISOString(), ay, kim: d.baskan, onceki, deger: { ...deger } });
  };
  let sonBuyuk = -Infinity; const kucukGun = new Map<number, number>();
  const olayIsle = (x: SehirOlayi, t: number) => {
    const O = o.olaylar, l = [...new Set(x.semtler)].filter((s) => tanim.has(s));
    if (!SEHIR_OLAY_TURLERI.includes(x.tur) || !Number.isInteger(x.yuzde) || x.yuzde < O.enAz || x.yuzde > O.enCok || !l.length || l.length > O.semtSiniri) return;
    if (x.boy === 'buyuk') { if (t - sonBuyuk < O.buyukAraGun * GUN) return; sonBuyuk = t; }
    else { const g = Math.floor((t + IST) / GUN), n = kucukGun.get(g) ?? 0; if (n >= O.kucukGunde) return; kucukGun.set(g, n + 1); }
    for (const s of l) d.etkiler.push({ tur: 'olay', semt: s, kim: null, yuzde: x.yuzde, bas: t, bitis: t + O.sureGun * GUN, kaynak: `olay-${x.id}` });
    d.olaylar.push({ tur: 'sehir-olayi', zaman: x.zaman, olayId: x.id, boy: x.boy === 'buyuk' ? 'buyuk' : 'kucuk', cesit: x.tur, semtler: l, yuzde: x.yuzde });
  };

  const macIsle = (m: KuralMac, t: number) => {
    const z = m.bitis;
    const du = d.duello && an(d.duello.zaman) < ilkAn(m) ? d.duello : null;
    d.kilit = null;
    if (m.silindi) { if (du) { d.duello = null; d.olaylar.push({ tur: 'duello-dustu', zaman: z, neden: 'mac-silindi' }); } return; }
    const k = taraf(m.kazanan, o); if (!k) return;
    const y = rakip(k), fark = Math.abs(m.skor1 - m.skor2), a1 = taraf(m.oyuncu1, o) === k;
    d.sayilanMac++;
    d.etkiler = d.etkiler.filter((e) => e.bitis > t);
    const dk = macDokumu(m, dokumler.get(an(m.baslangic)) ?? [])?.d ?? null, yuzde = dk ? macIciIsle(d, m, y, t, dk.oyunlar, dk.firsatlar, semtler, o) : 100;
    const hakKira = Math.floor((kiraToplami(d, k, semtler, o, t) * yuzde) / 100), kira = Math.min(hakKira, d.bakiye[y]);
    d.bakiye[y] -= kira; d.bakiye[k] += kira;
    let vergi: { kim: Taraf; tutar: number } | null = null;
    if (d.baskan) { const b = d.baskan, r = rakip(b), n = Math.min(Math.floor((kira * o.baskanlik.vergi) / 100), d.bakiye[r]); d.bakiye[r] -= n; d.bakiye[b] += n; vergi = { kim: b, tutar: n }; }
    d.olaylar.push({ tur: 'mac', zaman: z, macId: m.id, kazanan: k, skor: a1 ? [m.skor1, m.skor2] : [m.skor2, m.skor1], kira, hakKira, yuzde, vergi });
    let duelloOldu = false;
    if (du) {
      d.duello = null;
      if (duelloUygun(du)) d.olaylar.push({ tur: 'duello-dustu', zaman: z, neden: 'uygun-degil' });
      else {
        duelloOldu = true; duelloMaci.add(m.id);
        const degisen = k === du.meydanOkuyan ? du.istenen : du.konan;
        devret(du.istenen, k); devret(du.konan, k);
        d.olaylar.push({ tur: 'duello', zaman: z, macId: m.id, kazanan: k, meydanOkuyan: du.meydanOkuyan, istenen: du.istenen, konan: du.konan, degisen });
      }
    }
    if (!duelloOldu) {
      const e = d.ekler[k], ust = e.ustGrup > 0 ? 1 : 0; e.ustGrup -= ust; // karttan gelen "bir üst grup" ve fazla otel ilk ödülde kullanılır
      d.haklar.push({ tur: 'odul', macId: m.id, kim: k, fark, grup: Math.min(5, (o.farkGrubu[fark] ?? 1) + ust), otel: (o.farkOtel[fark] ?? 1) + e.fazlaOtel, zaman: z }); e.fazlaOtel = 0;
    }
    const b = bitiren.get(m.id);
    if (b) d.haklar.push({ tur: 'simge', seriId: b.seri.id, seriNo: b.seri.no, kim: b.kim, zaman: z });
    if (dk) izleyiciEvi(m, k, dk.izleyici[k]);
  };

  const hamleIsle = (h: Hamle, t: number): RedNeden | null => {
    if (h.tur === 'kart') return 'kapali'; // kartlar maçın dökümünden hesaplanır, elle seçilmez
    if (h.tur === 'dokum') return Number.isFinite(an(h.baslangic)) && dokumAc(h.veri) ? null : 'dokum-bozuk';
    if (h.tur === 'ilk-oyun') { if (!Number.isFinite(an(h.baslangic)) || gecKalmis(h)) return 'gecersiz'; d.kilit = { baslangic: h.baslangic!, zaman: h.zaman }; return null; } // en son başlayan maç geçerli
    if (h.tur === 'mac-birakildi') { if (d.kilit && an(d.kilit.baslangic) === an(h.baslangic)) d.kilit = null; return null; }
    if (h.tur === 'duello' || h.tur === 'duello-geri' || h.tur === 'duello-red') {
      if (!kilitAcik(t)) return 'mac-basladi';
      if (h.tur === 'duello-red') {
        const x = d.duello; if (!x || x.meydanOkuyan === h.kim) return 'duello-yok';
        if (d.ekler[h.kim].duelloRed < 1) return 'kart-yok';
        d.ekler[h.kim].duelloRed--; d.duello = null; d.olaylar.push({ tur: 'duello-red', zaman: h.zaman, kim: h.kim, istenen: x.istenen, konan: x.konan }); return null;
      }
      if (h.tur === 'duello-geri') {
        if (d.duello?.meydanOkuyan !== h.kim) return 'duello-yok';
        d.duello = null; d.olaylar.push({ tur: 'duello-geri', zaman: h.zaman, kim: h.kim }); return null;
      }
      // Açık düello artık uygun değilse (semt el değiştirdiyse) yenisini engellemez
      if (d.duello && d.duello.meydanOkuyan !== h.kim && !duelloUygun(d.duello)) return 'duello-var';
      const x: Duello = { hamleId: h.id, meydanOkuyan: h.kim, istenen: h.semt ?? '', konan: h.konan ?? '', zaman: h.zaman };
      const n = duelloUygun(x); if (n) return n;
      d.duello = x; d.olaylar.push({ tur: 'duello-ilan', zaman: h.zaman, kim: h.kim, istenen: x.istenen, konan: x.konan }); return null;
    }
    if (h.tur === 'simge') {
      const i = d.haklar.findIndex((x) => x.tur === 'simge' && x.seriId === h.hedef);
      if (i < 0) {
        if (d.olaylar.some((x) => x.tur === 'simge' && x.seriId === h.hedef)) return 'simge-alinmis';
        if (!g.seriler.some((s) => s.id === h.hedef)) return 'gecersiz';
        // bitmiş ama bitiren maçı oyundan önce olan seri: oyunda hakkı yok
        return [...bitiren].some(([mid, b]) => b.seri.id === h.hedef && !macBul.has(mid)) ? 'mac-yok' : 'seri-bitmedi';
      }
      if (d.haklar[i].kim !== h.kim) return 'kazanan-degil';
      if (!h.semt || !simgeVar.has(h.semt)) return 'simge-yok';
      if (d.simgeler[h.semt]) return 'simge-alinmis';
      d.simgeler[h.semt] = h.kim; d.haklar.splice(i, 1);
      d.olaylar.push({ tur: 'simge', zaman: h.zaman, seriId: h.hedef!, kim: h.kim, simge: h.semt }); return null;
    }
    // Maç ödülü: yeni semt ya da otel
    const m = h.hedef ? macBul.get(h.hedef) : undefined;
    if (!m) return 'mac-yok';
    if (m.silindi) return 'mac-silinmis';
    if (duelloMaci.has(m.id)) return 'duello-maci';
    if (odulAlan.has(m.id)) return 'odul-alinmis';
    const i = d.haklar.findIndex((x) => x.tur === 'odul' && x.macId === m.id);
    if (i < 0) return 'mac-yok';
    const hak = d.haklar[i] as Extract<Hak, { tur: 'odul' }>;
    if (hak.kim !== h.kim) return 'kazanan-degil';
    const s = h.semt ? tanim.get(h.semt) : undefined; if (!s) return 'semt-yok';
    const x = d.semtler[s.id];
    if (h.tur === 'semt') {
      if (x.sahip) return 'semt-dolu';
      if (s.grup !== bosGrup(d, hak.grup, semtler)) return 'grup-uymuyor';
      x.sahip = h.kim; x.kapilan = x.bos?.[rakip(h.kim)] ?? 0; delete x.bos; // boş semtte rakibin aldığı oteller onda kalır
      d.olaylar.push({ tur: 'semt', zaman: h.zaman, macId: m.id, kim: h.kim, semt: s.id });
    } else {
      if (!x.sahip) return 'rakibin-degil';
      if (s.grup > hak.grup) return 'grup-uymuyor';
      const n = otelAdedi(d, s, h.kim, hak, o); if (!n) return 'otel-kalmadi';
      const geri = x.sahip === h.kim;
      x.kapilan += geri ? -n : n;
      d.olaylar.push({ tur: 'otel', zaman: h.zaman, macId: m.id, kim: h.kim, semt: s.id, adet: n, geri });
    }
    odulAlan.add(m.id); d.haklar.splice(i, 1);
    return null;
  };

  for (const i of isler) {
    if (i.mac) macIsle(i.mac, i.t);
    else if (i.ay) aySonu(i.t, i.ay);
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
  const id = g.hamleler.reduce((a, x) => Math.max(a, x.id), 0) + 1;
  if (h.tur === 'dokum' && g.maclar.some((m) => an(m.baslangic) === an(h.baslangic))) return 'dokum-gec';
  const sonra = hesapla({ ...g, hamleler: [...g.hamleler, { ...h, id }] }, semtler, simgeler, o).reddedilen;
  const kendi = sonra.find((r) => r.id === id);
  if (kendi) return kendi.neden;
  if (!sonra.length) return null;
  const once = new Set(hesapla(g, semtler, simgeler, o).reddedilen.map((r) => r.id));
  return sonra.find((r) => !once.has(r.id))?.neden ?? null;
}

/** Düello kilidinin açık olup olmadığı (arayüz için; süresi dolan kilit sayılmaz) */
export const kilitli = (d: Durum, simdi = Date.now(), o: Oranlar = ORANLAR) => !!d.kilit && simdi * 1000 - an(d.kilit.zaman) < o.macKilidiSaat * 3_600_000_000;
