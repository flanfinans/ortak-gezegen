/**
 * İzleyici odası: maç için açılan davet, canlı yayın kaydı ve izleyicilerin taraf seçimi. Kuralların tek yeri burasıdır;
 * deneme sunucusu bu sınıfı doğrudan kullanır, ortak alandaki SQL (yayin/istanbul.sql, "izleme" bölümü) aynı kuralları uygular.
 *
 *  - Davet kodu 128 bit rastgeledir; yalnız özeti (SHA-256) saklanır. Aynı anda tek davet geçerlidir.
 *  - Davet ilk yayınla bir maça bağlanır, başka maçta kullanılamaz. Maç bitince 2 saat, en geç 12 saat sonra kapanır; iptal edilebilir.
 *  - İzleyici yalnız Yayin'daki alanları görür: skor, tur puanları, süren turun okları, semtlerin kimde olduğu. Para, ödül, e-posta, başka maç yoktur.
 *  - Seçim maç bitene kadar yapılır ve değiştirilir; mesaj da öyle. Kazananın şehrine bonusu yalnız 3. leg bitmeden seçenler getirir (kilit): sonra
 *    seçen ya da taraf değiştiren getirmez. Kilit, atış geri alınsa da açılmaz.
 */
import { ORANLAR, SEMTLER, SIMGELER, taraf, type Taraf } from './kurallar';
import { macAc, macHesapla, type MacDurumu, type No, type SiraOlayi } from './mac';
import { canliHesap, OK_ADI } from './canli';
import { yerListesi, type Yer } from './nokta';
import { EK, type SohbetMesaji } from './ek';

export const KOD = /^[A-Za-z0-9_-]{22}$/;
/** Bu kadar leg bitince yeni seçim bonus getirmez (SQL: ortak_istanbul_davet_yay) */
export const BONUS_LEG = 3;
export const IZLEYICI = { azamiSaat: 12, yayinAzami: 14_000, olayAzami: 900,
  /** ses çıkmayınca "çıktı" sayılma · dönünce "geri geldi" denecek en kısa ara · izleyici başına en sık yazma (ms) */ sessiz: 25_000, donus: 60_000, yazma: 9_000, /** davet başına tutulan izleyici ve bir kişinin gidip gelme sınırı */ izlemeAzami: 200, gidisAzami: 40, /** davet kapandıktan sonra izleyici kaydının ve davetiyenin durma süresi */ silinme: 12 * 3_600_000, /** saatli davette maç saatinden sonra açık kalma */ saatSonrasi: 6 * 3_600_000 };
/** Davetiyenin kaynakları: iki oyuncunun fotoğrafı (herkes kendininkini değiştirir) ve dört hazır görsel */
export const GORSELLER = ['ferhat', 'volkan', 'yatay', 'dikey', 'yatay-final', 'dikey-final'] as const;
export type GorselAd = (typeof GORSELLER)[number];
/** Yalnız JPEG, base64: önizleme (yatay) 300 KB altı, öbürleri 360 KB */
export const GORSEL_KALIBI = /^\/9j\/[A-Za-z0-9+/]{100,500000}={0,2}$/, GORSEL_AZAMI = { yatay: 400_000, diger: 490_000 };
export const gorselMi = (v: unknown, azami = GORSEL_AZAMI.diger): v is string => typeof v === 'string' && v.length <= azami && GORSEL_KALIBI.test(v);

/** Dart tahtasının görüntüsü: davet başına tek kare, üstüne yazılır. azami base64 (60 KB) · sure: yeni kare gelmezse silinir · ara: iki kare arası en az (ms) */
export const TAHTA = { azami: 81_920, sure: 120_000, ara: 800 };
export const TAHTA_KALIBI = /^(UklGR|\/9j\/)[A-Za-z0-9+/]{100,}={0,2}$/, OK_KALIBI = /^(25|BULL|[DT]?([1-9]|1\d|20))$/;
/** WebP ya da JPEG mi: ilk harfler, WebP'de 8. bayttan sonraki "WEBP" */
export const tahtaMi = (v: unknown): v is string => typeof v === 'string' && v.length <= TAHTA.azami && v.length % 4 === 0 && TAHTA_KALIBI.test(v) && (v[0] === '/' || atob(v.slice(0, 16)).slice(8) === 'WEBP');
/** Süren turda okunan oklar: adı okunamayan null */
export const okListesi = (v: unknown): (string | null)[] | null => (Array.isArray(v) && v.length <= 3 && v.every((x) => x === null || (typeof x === 'string' && OK_KALIBI.test(x))) ? (v as (string | null)[]) : null);
/** Skor cevabındaki küçük ek: no değişince görüntü ayrı istekle alınır */
export type TahtaEki = { no: number; /** görüntü var; yoksa yalnız oklar bilinir */ resim: boolean; ok: (string | null)[] };
export type TahtaNeden = 'mac-yok' | 'yetki' | 'hizli';

/** İzleyicinin gördüğü her şey */
export type Yayin = {
  s: 1; /** maçın başlangıcı ve son oyunun bitişi (ms) */ b: number; z: number; ad: [string, string]; ba: No; p: number;
  /** tur puanı ≥ 0 · bitiren ok −1…−3 · sıra çevirme, özel atış (mac.ts) */ e: SiraOlayi[];
  /** SEMTLER sırasıyla her semt için bir harf: f, v, c (ikisinin de oteli var, sahipsiz) ya da nokta */ sahip: string;
  /** setin ne için oynandığı (yapı) */ y?: string; /** leglerin ne için oynandığı: [leg 0–4, semt, karşısındaki semt] */ l?: [number, string, string | null][];
  /** eski sürüm: düellodaki semtler */ d?: [string, string]; /** maç sonunda ev eklenen semt */ ev?: string;
  /** süren turun okları (e'nin üstüne): atan, oklar, toplamı, tahtadaki yerleri. Puan daha yazılmamıştır */ ok?: YayinOku;
  /** ortak maçın sürümü: geride kalan panel yeni yayının üstüne eskisini yazamaz */ v?: number;
};
export type YayinOku = { k: No; l: (string | null)[]; p: number; y?: (Yer | null)[] };
export type Sayi = Record<Taraf, number>;
export type Adlar = Record<Taraf, string[]>;
/** Kim izliyor: yalnız iki oyuncuya gider (izleyiciler birbirinin listesini görmez). Zamanlar ms */
export type IzleyenKisi = { n: number; ad: string; taraf: Taraf; geldi: number; /** en az 60 saniye aradan sonra dönüş */ donus: number | null; /** son görülme; çıktıysa çıkış anı */ son: number; burada: boolean; /** sayfayı kapatarak çıktı (ses kesilmesiyle değil) */ acik: boolean; /** oyuncular susturdu */ sus?: boolean };
/** İzleyici mesajı: no artan numara · yas ms · n: yazanın numarası (yalnız oyunculara gider, susturmak için) */
export type Mesaj = { no: number; ad: string; t: Taraf; y: string; yas: number; n?: number };
export type MesajEki = { /** oyuncular mesajları kapattı */ kapali: boolean; l: Mesaj[]; /** arada silinen olduysa duran mesajların sıraları */ duran?: number[] };
export type Izleyen = { simdi: number; toplam: number; enCok: number; /** adını yazmamış, şu an bakan */ bakan: number; kisiler: IzleyenKisi[]; /** yalnız maç bitince: sonuna kadar kalanlar */ kaldi: string[] | null };
/** İleri tarihli davetiye: maç başlayınca aynı bağlantıyla o maçın davetine dönüşür */
export type Plan = { id: number; saat: number; final: boolean; acan: Taraf; baglanti: string };
const IST = 'Europe/Istanbul';
/** "27 Aralık Pazar" · "21.00" (İstanbul saatiyle) */
export const gunYazi = (ms: number) => new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', weekday: 'long', timeZone: IST }).format(ms);
export const saatYazi = (ms: number) => new Intl.DateTimeFormat('tr-TR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: IST }).format(ms).replace(':', '.');
/** İki an İstanbul'da aynı gün mü */
export const ayniGun = (a: number, b: number) => gunYazi(a) === gunYazi(b) && Math.abs(a - b) < 86_400_000;
/** Tarih ve saat kutularından ("2026-12-27", "21:00") İstanbul saatiyle an; bozuksa null */
export function planAni(gun: string, saat: string) { if (!/^\d{4}-\d\d-\d\d$/.test(gun) || !/^\d\d:\d\d$/.test(saat)) return null; const t = Date.parse(`${gun}T${saat}:00+03:00`); return Number.isFinite(t) ? t : null; }
/** Maç başlarken kendiliğinden bağlanacak plan: saatine (önce ya da sonra) en çok 6 saat olan en yakını */
export const yakinPlan = <T extends { saat: number }>(l: readonly T[], simdi: number): T | null => l.filter((p) => Math.abs(p.saat - simdi) < PLAN.sonra).sort((a, b) => Math.abs(a.saat - simdi) - Math.abs(b.saat - simdi))[0] ?? null;
export const PLAN = { azami: 10, gun: 90 * 86_400_000, sonra: 6 * 3_600_000, once: 12 * 3_600_000 };

export type Bakis = { /** ileri tarihli davetiye: maç daha başlamadı */ plan?: true; surum: number; yayin: Yayin | null; kilit: boolean; bitti: boolean; kapanir: number; /** söylenen başlama saati (ms); eski veritabanında gelmez */ saat?: number | null; sayi: Sayi; /** yalnız maç bitince */ adlar: Adlar | null; /** bonus: tarafı kazanırsa şehrine bonus getirir; eski veritabanında gelmez */ ben: { ad: string; taraf: Taraf; bonus?: boolean } | null; /** şu an izleyen kişi sayısı (oyuncular sayılmaz) */ izliyor?: number; /** son 15 saniyenin mesajları; eski veritabanında gelmez */ mesaj?: MesajEki; /** dart tahtası; yoksa null */ tahta?: TahtaEki | null };

const tam = (v: unknown, az: number, cok: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= az && v <= cok;
const SEMT_VAR = new Set(SEMTLER.map((s) => s.id)), semtMi = (v: unknown): v is string => typeof v === 'string' && SEMT_VAR.has(v), YAPI_VAR = new Set(SIMGELER.filter((s) => s.tur !== 'ibadet').map((s) => s.id));

/** Süren turun okları; biçimi bozuksa null */
export function yayinOku(v: unknown): YayinOku | null {
  const o = v as YayinOku | null; if (!o || typeof o !== 'object' || (o.k !== 1 && o.k !== 2) || !Array.isArray(o.l) || !o.l.length || o.l.length > 3 || !o.l.every((x) => x === null || (typeof x === 'string' && OK_ADI.test(x))) || !tam(o.p, 0, 180)) return null;
  const y = yerListesi(o.y, o.l.length); return { k: o.k, l: [...o.l], p: o.p, ...(y ? { y } : {}) };
}
/** Oyuncudan gelen yayını denetler; yalnız bilinen alanlardan yeni bir nesne kurar */
export function yayinDenetle(v: unknown): { yayin: Yayin; mac: MacDurumu } | null {
  const y = v as Partial<Yayin> | null;
  if (!y || typeof y !== 'object' || y.s !== 1 || !tam(y.b, 1e12, 1e13) || !tam(y.z, y.b, y.b + 48 * 3_600_000)) return null;
  if (!Array.isArray(y.ad) || y.ad.length !== 2 || y.ad.some((a) => typeof a !== 'string' || a.length > 20) || !taraf(y.ad[0]) || !taraf(y.ad[1]) || taraf(y.ad[0]) === taraf(y.ad[1])) return null;
  if ((y.ba !== 1 && y.ba !== 2) || y.p !== 501 || !Array.isArray(y.e) || y.e.length > IZLEYICI.olayAzami) return null;
  if (typeof y.sahip !== 'string' || y.sahip.length !== SEMTLER.length || !/^[fvc.]*$/.test(y.sahip)) return null;
  const e: SiraOlayi[] = [];
  for (const x of y.e) {
    if (tam(x, -3, 180) && !Object.is(x, -0)) { e.push(x); continue; }
    const f = x as Exclude<SiraOlayi, number> | null; if (!f || typeof f !== 'object') return null; if (f.t === 'sira') { e.push({ t: 'sira' }); continue; } if (f.t === 'x') { if (f.x !== 'd' && f.x !== 't') return null; e.push({ t: 'x', x: f.x }); continue; }
    if (!tam(f.o, 0, 8)) return null; // eski sürümün fırsatları
    if (f.t === 'kira') e.push({ o: f.o, t: 'kira' }); else if (f.t === 'duello' && semtMi(f.a) && semtMi(f.b)) e.push({ o: f.o, t: 'duello', a: f.a, b: f.b }); else return null;
  }
  const yayin: Yayin = { s: 1, b: y.b, z: y.z, ad: [ORANLAR.oyuncular[taraf(y.ad[0])!], ORANLAR.oyuncular[taraf(y.ad[1])!]], ba: y.ba, p: 501, e, sahip: y.sahip };
  if (y.d !== undefined) { if (!Array.isArray(y.d) || y.d.length !== 2 || !semtMi(y.d[0]) || !semtMi(y.d[1])) return null; yayin.d = [y.d[0], y.d[1]]; }
  if (y.y !== undefined) { if (typeof y.y !== 'string' || !YAPI_VAR.has(y.y)) return null; yayin.y = y.y; }
  if (y.l !== undefined) { if (!Array.isArray(y.l) || y.l.length > 5) return null; yayin.l = []; for (const q of y.l) { if (!Array.isArray(q) || q.length !== 3 || !tam(q[0], 0, 4) || !semtMi(q[1]) || (q[2] !== null && !semtMi(q[2]))) return null; yayin.l.push([q[0], q[1], q[2]]); } }
  if (y.ev !== undefined) { if (!semtMi(y.ev)) return null; yayin.ev = y.ev; }
  const ok = yayinOku(y.ok); if (ok) yayin.ok = ok; if (tam(y.v, 0, 2_000_000_000)) yayin.v = y.v; // bozuksa yalnız düşer: skor durmasın
  if (JSON.stringify(yayin).length > IZLEYICI.yayinAzami) return null;
  const mac = yayinMaci(yayin); return mac ? { yayin, mac } : null;
}
/** Yayından skor (izleyici sayfası ve sunucu aynı işlevi kullanır) */
export function yayinMaci(y: Yayin): MacDurumu | null {
  const l = macAc({ s: 1, b: y.b, z: y.z, ad: y.ad, ba: y.ba, p: y.p, k: '', e: y.e, u: 0 }); if (!l) return null;
  const d = macHesapla(l); return d.basladi ? d : null;
}

// ---------------------------------------------------------------- takma ad
const HARF: Record<string, string> = { ı: 'i', ş: 's', ğ: 'g', ü: 'u', ö: 'o', ç: 'c', â: 'a', î: 'i', û: 'u', '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't' };
const duz = (s: string) => [...s.toLocaleLowerCase('tr-TR').normalize('NFC')].map((c) => HARF[c] ?? c).join('').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/(.)\1+/g, '$1');
const liste = (s: string) => s.split(' ').map(duz);
/** Adın içinde nerede geçerse geçsin reddedilen kökler; kısa olanlar yalnız tek başına kelimeyse (Cam, Klasik, Müzik serbest) */
const KOK = liste('orospu yarrak amcik siktir sikis sikem sikey gotveren gotun pezevenk ibne kahpe kaltak surtuk gavat serefsiz hastir fuck bitch nigger hitler porno vajina penis fasist terorist');
const KELIME = new Set(liste('am amk aq amq mk sik sikik got gotu oc pic bok sg pust dalyarak nazi pkk isid feto'));
const AYRILMIS = new Set(liste('ferhat volkan admin yonetici sistem hakem sunucu'));
export type AdNeden = 'ad-kisa' | 'ad-uzun' | 'ad-harf' | 'ad-uygunsuz' | 'ad-ayrilmis';
/** Takma ad: 2–16 harf ya da rakam; bağlantı, telefon, küfür ve oyuncu adı olamaz */
export function adDenetle(v: unknown, enUzun = ORANLAR.izleyici.adUzunlugu): { ad: string } | { neden: AdNeden } {
  if (typeof v !== 'string' || v.length > 200) return { neden: 'ad-harf' };
  const ad = v.normalize('NFKC').replace(/\s+/g, ' ').trim(), n = [...ad].length;
  if (n < 2) return { neden: 'ad-kisa' }; if (n > enUzun) return { neden: 'ad-uzun' };
  if (!/^[A-Za-zÇĞİÖŞÜçğıöşüÂÎÛâîû0-9 .'_-]+$/.test(ad) || !/[A-Za-zÇĞİÖŞÜçğıöşü]{2}/.test(ad) || /(www|http|\.(com|net|org|tr|io|me)\b)/i.test(ad) || ad.replace(/\D/g, '').length > 4) return { neden: 'ad-harf' };
  const kel = duz(ad).split(/[ .'_-]+/).filter(Boolean), bitisik = kel.join('');
  if (kel.some((k) => KELIME.has(k)) || KELIME.has(bitisik) || KOK.some((k) => bitisik.includes(k))) return { neden: 'ad-uygunsuz' };
  if (AYRILMIS.has(bitisik)) return { neden: 'ad-ayrilmis' };
  return { ad };
}
export type SecNeden = AdNeden | 'ad-alinmis' | 'davet-yok' | 'kilitli' | 'dolu' | 'gecersiz';
export const SEC_METNI: Record<SecNeden, string> = {
  'ad-kisa': 'En az 2 harf yaz.', 'ad-uzun': `En çok ${ORANLAR.izleyici.adUzunlugu} harf olabilir.`, 'ad-harf': 'Yalnız harf ve birkaç rakam kullan.', 'ad-uygunsuz': 'Bu ad uygun değil, başka bir ad yaz.',
  'ad-ayrilmis': 'Oyuncuların adı kullanılamaz.', 'ad-alinmis': 'Bu ad alınmış, başka bir ad yaz.', 'davet-yok': 'Bu davet kapandı.', kilitli: 'Maç bitti, taraf seçilemez.', dolu: 'Tribün doldu; maçı izlemeye devam edebilirsin.', gecersiz: 'İstek geçersiz.',
};

// ---------------------------------------------------------------- mesaj
/** harf · iki mesaj arası · dakikada kişi başına ve toplam. Mesajlar maçın sohbetinde kalır; sayfaya son 20'si gider */
export const MESAJ = { uzunluk: 120, ara: 8_000, dakikada: 5, toplam: 120 };
/** İzinli emojiler. Harf gibi görünenler (🅰, tek başına bayrak harfi, daire içinde rakam) yoktur: küfür ve telefon süzgeci atlatılamasın */
const EMO = '\\u2194-\\u2199\\u21A9\\u21AA\\u231A\\u231B\\u23E9-\\u23FA\\u2600-\\u2764\\u2795-\\u2797\\u27A1\\u27B0\\u27BF\\u2934\\u2935\\u2B05-\\u2B07\\u2B1B\\u2B1C\\u2B50\\u2B55\\u{1F004}\\u{1F0CF}\\u{1F300}-\\u{1F64F}\\u{1F680}-\\u{1F6FF}\\u{1F7E0}-\\u{1F7EB}\\u{1F90C}-\\u{1F9FF}\\u{1FA70}-\\u{1FAFF}';
/** Emoji (birleşikler dahil), bayrak çifti, "!!" emojisi · tuş emojisi (1️⃣) rakam sayılır. Aynısı SQL'de: ortak_istanbul_mesaj_sade */
const EMOJI = new RegExp(`[${EMO}]\\uFE0F?(\\u200D(?=[${EMO}]))?|[\\u{1F1E6}-\\u{1F1FF}]{2}|[!?]\\uFE0F`, 'gu'), TUS = /([0-9])\uFE0F?\u20E3/g, AYIP_EMOJI = /\u{1F595}/u;
/** Her yerde · kelime başında (Türkçe ekler sona gelir) · yalnız tek başına kelime · harfleri bitişik yazılınca. Aynı listeler SQL'de: ortak_istanbul_mesaj_nedeni */
const M_HER = liste('orospu pezevenk serefsiz gotveren amcik kahpe kaltak surtuk hastir fuck nigger hitler porno vajina yavsak dangalak gerizekali embesil');
const M_BAS = liste('siktir sikti sikis sikem sikey siker sikik sikec yarak gotun gotler ibne gavat bitch penis terorist fasist tasak godos gerzek salak aptal haysiyetsiz');
const M_KELIME = new Set(liste('am amk aq amq mk sik got gotu oc pic bok sg pust dalyarak nazi pkk isid feto mal esek kopek ezik anani ananin avradini')), M_BITISIK = liste('gerizekali orospu pezevenk serefsiz');
export type MesajNeden = 'bos' | 'uzun' | 'harf' | 'baglanti' | 'uygunsuz' | 'hizli' | 'kalabalik' | 'secilmedi' | 'kapali' | 'mac-yok' | 'davet-yok' | 'gecersiz';
export const MESAJ_METNI: Record<MesajNeden, string> = { bos: 'Bir şey yaz.', uzun: `En çok ${MESAJ.uzunluk} harf olabilir.`, harf: 'Yalnız harf, rakam, noktalama ve emoji yaz.', baglanti: 'Bağlantı, telefon ve e-posta yazılamaz.', uygunsuz: 'Gönderilemedi.', hizli: 'Biraz bekle, sonra yeniden yaz.', kalabalik: 'Çok mesaj geldi, biraz bekle.', secilmedi: 'Önce tarafını seç.', kapali: 'Mesajlar şu an kapalı.', 'mac-yok': 'Yalnız maç sürerken yazılabilir.', 'davet-yok': 'Bu davet kapandı.', gecersiz: 'İstek geçersiz.' };
/** "sık dişini", "sıkıştı" gibi gerçek kelimeler süzgece takılmaz */
const SIK_KELIME = /^sık(?!t[ıi]r)[^ieöü]*$/;
export function mesajDenetle(v: unknown): { y: string } | { neden: MesajNeden } {
  if (typeof v !== 'string' || v.length > 400) return { neden: 'gecersiz' };
  const y = v.normalize('NFKC').replace(/\s+/g, ' ').trim(), n = [...y].length; if (!n) return { neden: 'bos' }; if (n > MESAJ.uzunluk) return { neden: 'uzun' };
  // emoji yerine boşluk konmuş hali ve emoji hiç yokmuş gibi bitişik hali: ikisi de süzgeçten geçer
  const t = y.replace(TUS, '$1'), ayri = t.replace(EMOJI, ' '), bitisik = t.replace(EMOJI, '');
  if (y.replace(/\D/g, '').length > 7 || [ayri, bitisik].some((x) => /@|\/|www|http|\.(com|net|org|tr|io|me|co|app|link|ly|gg|info|biz|xyz)([^A-Za-zÇĞİÖŞÜçğıöşü]|$)| nokta (com|net|org)/i.test(x))) return { neden: 'baglanti' };
  if (!/^[A-Za-zÇĞİÖŞÜçğıöşüÂÎÛâîû0-9 .,!?:;'"’()+%–-]*$/.test(ayri) || (ayri === t && !/[A-Za-zÇĞİÖŞÜçğıöşü0-9]/.test(t))) return { neden: 'harf' };
  return AYIP_EMOJI.test(y) || ayipMi(ayri) || (bitisik !== ayri && ayipMi(bitisik)) ? { neden: 'uygunsuz' } : { y };
}
function ayipMi(y: string): boolean {
  const kel = y.toLocaleLowerCase('tr-TR').split(/[^a-zçğıöşüâîû0-9]+/).filter(Boolean), l = kel.filter((k) => !SIK_KELIME.test(k)).map(duz), bitisik = kel.map(duz).join(''), tek = kel.filter((k) => k.length === 1).map(duz).join('');
  return l.some((k) => M_KELIME.has(k) || M_BAS.some((r) => k.startsWith(r)) || M_HER.some((r) => k.includes(r))) || M_BITISIK.some((r) => bitisik.includes(r)) || (tek.length > 1 && (M_KELIME.has(tek) || [...M_BAS, ...M_HER].some((r) => tek.includes(r))));
}
/** Yazma kutusu: en çok bu kadar harf (emoji de sayılır) */
export const mesajKes = (y: string) => [...y].slice(0, MESAJ.uzunluk).join('');

// ---------------------------------------------------------------- oda
type Izleyici = { n: number; kimlik: string; ad: string; anahtar: string; taraf: Taraf; bonus: boolean; sus?: boolean };
type Izleme = { kimlik: string; geldi: number; donus: number | null; son: number; cikti: number | null; gidis: number };
type Davet = { tahta: { no: number; veri: string | null; ok: (string | null)[]; an: number } | null; tahtaKapali: boolean; mesaj: { no: number; n: number; y: string; an: number }[]; mesajKapali: boolean; saat: number | null; gorsel: { ozet: string; yatay: string | null; dikey: string | null } | null; izleme: Izleme[]; enCok: number; bitis: number | null; ozet: string; acan: Taraf; acildi: number; kapanir: number; b: number | null; yayin: Yayin | null; kilit: boolean; bitti: boolean; iptal: boolean; surum: number; izleyici: Izleyici[] };
export type OdaAyar = { saat: () => number; rastgele: () => string; ozet: (s: string) => Promise<string> };
/** Bellekte duran oda (deneme sunucusu ve testler) */
export class IzleyiciOdasi {
  private l: Davet[] = [];
  private n = 0;
  private planlar: { id: number; kod: string; gorsel: string; acan: Taraf; saat: number; final: boolean; yatay: string | null; dikey: string | null }[] = [];
  private gorseller = new Map<GorselAd, { veri: string; an: number }>();
  /** Maçların kalıcı sohbeti (yayin/istanbul-4.sql → ortak_istanbul_sohbet) */
  private arsiv: (SohbetMesaji & { b: number; silen: Taraf | null })[] = [];
  private azami(d: Davet) { return Math.max(d.acildi + IZLEYICI.azamiSaat * 3_600_000, d.saat === null ? 0 : d.saat + IZLEYICI.saatSonrasi); }
  constructor(private a: OdaAyar) {}
  private acik(d: Davet) { return !d.iptal && this.a.saat() < d.kapanir; }
  private son() { const d = this.l.at(-1); return d && this.acik(d) ? d : null; }
  private bul = async (kod: unknown) => { if (typeof kod !== 'string' || !KOD.test(kod)) return null; const o = await this.a.ozet(kod); return this.l.find((d) => d.ozet === o && this.acik(d)) ?? null; };
  private sayi(d: Davet): Sayi { const n = { ferhat: 0, volkan: 0 }; for (const i of d.izleyici) n[i.taraf]++; return n; }
  private bonus(d: Davet): Sayi { const n = { ferhat: 0, volkan: 0 }; for (const i of d.izleyici) if (i.bonus) n[i.taraf]++; return n; }
  private adlar(d: Davet): Adlar { const y: Adlar = { ferhat: [], volkan: [] }; for (const i of d.izleyici) y[i.taraf].push(i.ad); return y; }

  // —— oyuncu tarafı: çağıran, oturumu açık iki oyuncudan biri olmalı
  /** Yeni davet açar; önceki davet kapanır */
  async ac(acan: Taraf, hazir?: string) {
    for (const d of this.l) d.iptal = true; this.l = this.l.filter((d) => this.a.saat() - d.kapanir < IZLEYICI.silinme);
    const kod = hazir ?? this.a.rastgele(); if (!KOD.test(kod)) throw new Error('kod üretilemedi'); const t = this.a.saat();
    this.l.push({ tahta: null, tahtaKapali: false, mesaj: [], mesajKapali: false, saat: null, gorsel: null, izleme: [], enCok: 0, bitis: null, ozet: await this.a.ozet(kod), acan, acildi: t, kapanir: t + IZLEYICI.azamiSaat * 3_600_000, b: null, yayin: null, kilit: false, bitti: false, iptal: false, surum: 1, izleyici: [] }); if (this.l.length > 20) this.l.shift();
    return { kod, kapanir: this.l.at(-1)!.kapanir };
  }
  // —— ileri tarihli davetiyeler (yayin/istanbul-3.sql ile aynı)
  private planSu() { return (this.planlar = this.planlar.filter((p) => p.saat > this.a.saat() - PLAN.sonra)); }
  planEkle(acan: Taraf, saat: unknown, final: unknown) {
    const t = this.a.saat(); if (!tam(saat, 0, 9_999_999_999_999)) throw new Error('Saat geçersiz.'); if (saat <= t) throw new Error('Bu saat geçti, ileri bir saat seç.'); if (saat > t + PLAN.gun) throw new Error('En çok 90 gün sonrasına davetiye hazırlanır.');
    if (this.planSu().length >= PLAN.azami) throw new Error('En çok 10 ileri tarihli davetiye olur. Önce birini iptal et.'); const p = { id: ++this.n, kod: this.a.rastgele(), gorsel: this.a.rastgele(), acan, saat, final: final === true, yatay: null, dikey: null }; this.planlar.push(p); return p;
  }
  planGorsel(id: unknown, v: { yatay?: unknown; dikey?: unknown }) { const p = this.planSu().find((x) => x.id === id); for (const a of ['yatay', 'dikey'] as const) if (v[a] !== undefined && v[a] !== null) { if (!gorselMi(v[a], a === 'yatay' ? GORSEL_AZAMI.yatay : GORSEL_AZAMI.diger)) throw new Error('Davetiye geçersiz.'); if (p) p[a] = v[a]; } return !!p; }
  planListe() { return [...this.planSu()].sort((a, b) => a.saat - b.saat || a.id - b.id).map(({ id, saat, final, acan, kod, gorsel }) => ({ id, saat, final, acan, kod, gorsel })); }
  planIptal(id: unknown) { const n = this.planlar.length; this.planlar = this.planlar.filter((p) => p.id !== id); return this.planlar.length < n; }
  async planBasla(id: unknown) {
    const s = this.son(), t = this.a.saat(); if (s && s.b !== null && !s.bitti) return null; const p = this.planSu().find((x) => x.id === id && x.saat < t + PLAN.once); if (!p) return null;
    this.planIptal(id); const a = await this.ac(p.acan, p.kod), d = this.l.at(-1)!; d.saat = p.saat; d.kapanir = this.azami(d); d.gorsel = { ozet: await this.a.ozet(p.gorsel), yatay: p.yatay, dikey: p.dikey }; return { kapanir: d.kapanir, saat: p.saat, final: p.final, kod: a.kod, gorsel: p.gorsel };
  }
  /** Başlatılan maç bırakıldı: plandan gelen davet kapanmaz, sonraki maçı bekler */
  planBeklet() { const d = this.son(); if (!d || d.bitti) return false; d.b = null; d.yayin = null; d.kilit = false; d.tahta = null; d.surum++; return true; }
  iptal() { const d = this.son(); if (d) d.iptal = true; return !!d; }
  /** Canlı skoru yazar (yayin yoksa yalnız sorar) */
  yay(v?: unknown): { acik: boolean; sayi: Sayi; /** bonus getirecek taraftarlar */ bonus: Sayi; adlar: Adlar; kilit: boolean; kapanir: number; b: number | null; izleyen: Izleyen; mesaj: MesajEki; tahta: { kapali: boolean; /** izleyiciye şu an giden var mı */ var: boolean; resim: boolean } } | { acik: false } {
    const d = this.son(); if (!d) return { acik: false };
    if (v !== undefined && v !== null) {
      const y = yayinDenetle(v); if (!y) throw new Error('Yayın geçersiz.');
      if (d.b === null) d.b = y.yayin.b; if (d.b !== y.yayin.b) return { acik: false }; // davet başka maçın
      if ((d.yayin?.v ?? 0) > (y.yayin.v ?? Infinity)) return this.yay(); // geride kalan panel: yenisinin üstüne yazılmaz
      if (y.mac.skor[1] + y.mac.skor[2] >= BONUS_LEG) d.kilit = true;
      const bitti = !!y.mac.kazanan, t = this.a.saat(); if (bitti && !d.bitti) d.kapanir = Math.min(this.azami(d), t + ORANLAR.izleyici.sureSaat * 3_600_000); else if (!bitti && d.bitti) d.kapanir = this.azami(d);
      if (bitti !== d.bitti) d.bitis = bitti ? t : null; d.bitti = bitti; if (JSON.stringify(d.yayin) !== JSON.stringify(y.yayin)) { d.yayin = y.yayin; d.surum++; }
    }
    return { acik: true, sayi: this.sayi(d), bonus: this.bonus(d), adlar: this.adlar(d), kilit: d.kilit, kapanir: d.kapanir, b: d.b, izleyen: this.izleyen(d), mesaj: this.mesajlar(d, true), tahta: { kapali: d.tahtaKapali, var: !!this.tahtaSu(d), resim: !!this.tahtaSu(d)?.veri } };
  }
  private tahtaSu(d: Davet) { if (d.tahta && (d.bitti || this.a.saat() - d.tahta.an >= TAHTA.sure)) d.tahta = null; return d.tahta; }
  /** Ekrandan okuyan panel yazar. yoneten: süren ortak maçı okuyan taraf (null: kimse okumuyor); ortak maç yoksa verilmez, daveti açan yazar */
  tahtaYaz(kim: Taraf, v: { veri?: unknown; ok?: unknown; sil?: unknown }, yoneten?: Taraf | null): { ok: true } | { ok: false; neden: TahtaNeden } {
    const d = this.son(), ok = okListesi(v.ok ?? []); let veri = (v.veri ?? null) as string | null; if (!ok || (veri !== null && !tahtaMi(veri))) throw new Error('Görüntü geçersiz.'); if (!d || !d.yayin || d.bitti) return { ok: false, neden: 'mac-yok' }; if ((yoneten === undefined ? d.acan : yoneten) !== kim) return { ok: false, neden: 'yetki' };
    if (d.tahtaKapali) veri = null; /* okların adı yine gider */ const e = this.tahtaSu(d), t = this.a.saat(); if (v.sil === true || (veri === null && !ok.length)) { d.tahta = null; return { ok: true }; } if (e && e.veri === veri && JSON.stringify(e.ok) === JSON.stringify(ok)) { e.an = t; return { ok: true }; } if (e && t - e.an < TAHTA.ara) return { ok: false, neden: 'hizli' };
    d.tahta = { no: ++this.n, veri, ok, an: t }; return { ok: true };
  }
  /** İki oyuncu da kapatıp açabilir */
  tahtaAyar(dur: unknown) { const d = this.son(); if (!d || typeof dur !== 'boolean') return false; d.tahtaKapali = dur; const e = this.tahtaSu(d); if (dur && e?.veri) d.tahta = e.ok.length ? { ...e, no: ++this.n, veri: null } : null; return true; }
  private mesajlar(d: Davet, oyuncu: boolean): MesajEki {
    const t = this.a.saat(); if (d.mesajKapali) return { kapali: true, l: [] };
    return { kapali: false, l: d.mesaj.flatMap((m) => { const i = d.izleyici.find((x) => x.n === m.n); return i && !i.sus ? [{ no: m.no, ad: i.ad, t: i.taraf, y: m.y, yas: t - m.an, ...(oyuncu ? { n: i.n } : {}) }] : []; }).slice(-20) };
  }
  /** n: o izleyiciyi sustur ya da sesini aç · n yok: bütün mesajları kapat ya da aç */
  mesajAyar(n: unknown, dur: unknown) { const d = this.son(); if (!d || typeof dur !== 'boolean') return false; if (n === null || n === undefined) { if (d.mesajKapali !== dur) { d.mesajKapali = dur; d.surum++; } return true; } const i = d.izleyici.find((x) => x.n === n); if (i) i.sus = dur; return !!i; }
  /** Açık davete davetiye görseli ve saat ekler; verilmeyen alan değişmez. gorsel: resim adresinin gizli kodu (sunucu üretir) */
  async ek(v: { gorsel?: string; yatay?: unknown; dikey?: unknown; saat?: unknown }) {
    const d = this.son(); if (!d) return false; const t = this.a.saat();
    if (v.gorsel !== undefined) { if (!KOD.test(v.gorsel)) throw new Error('Davetiye geçersiz.'); d.gorsel = { ozet: await this.a.ozet(v.gorsel), yatay: null, dikey: null }; }
    for (const a of ['yatay', 'dikey'] as const) if (v[a] !== undefined && v[a] !== null) { if (!d.gorsel || !gorselMi(v[a], a === 'yatay' ? GORSEL_AZAMI.yatay : GORSEL_AZAMI.diger)) throw new Error('Davetiye geçersiz.'); d.gorsel[a] = v[a]; }
    if (v.saat !== undefined && v.saat !== null) { if (!tam(v.saat, 0, 1e13) || (v.saat && (v.saat < t - 3_600_000 || v.saat > t + 18 * 3_600_000))) throw new Error('Saat geçersiz.'); d.saat = v.saat || null; if (!d.bitti) d.kapanir = this.azami(d); d.surum++; }
    return true;
  }
  /** Resim adresinden: yalnız gizli kodunu bilen */
  async gorsel(kod: unknown, dikey: boolean) { if (typeof kod !== 'string' || !KOD.test(kod)) return null; const o = await this.a.ozet(kod), d = this.l.find((x) => x.gorsel?.ozet === o); return (d && this.a.saat() - d.kapanir < IZLEYICI.silinme && d.gorsel![dikey ? 'dikey' : 'yatay']) || this.planSu().find((p) => p.gorsel === kod)?.[dikey ? 'dikey' : 'yatay'] || null; }
  gorselListe() { return [...this.gorseller].map(([ad, g]) => ({ ad, an: g.an })).sort((p, q) => (p.ad < q.ad ? -1 : 1)); }
  gorselOku(ad: unknown) { return this.gorseller.get(ad as GorselAd)?.veri ?? null; }
  gorselYaz(kim: Taraf, ad: unknown, veri: unknown) {
    if (!GORSELLER.includes(ad as GorselAd) || (veri !== null && !gorselMi(veri))) throw new Error('Görsel geçersiz.'); if ((ad === 'ferhat' || ad === 'volkan') && ad !== kim) throw new Error('Herkes yalnız kendi fotoğrafını değiştirebilir.');
    if (veri === null) this.gorseller.delete(ad as GorselAd); else this.gorseller.set(ad as GorselAd, { veri: veri as string, an: this.a.saat() }); return this.gorselListe();
  }
  /** Maçın dökümüne yazılacak seçimler: yalnız o maça bağlı, iptal edilmemiş davetten. i: bonus getirenlerin sayısı · a: bütün taraftarlar */
  secimler(baslangic: number): { i: Sayi; a: Adlar } | null { const d = this.l.find((x) => x.b === baslangic && !x.iptal); return d && d.izleyici.length ? { i: this.bonus(d), a: this.adlar(d) } : null; }

  // —— kalıcı sohbet: iki oyuncu okur, ikisi de siler
  sohbet(b: number, son = 0): { l: SohbetMesaji[]; sil: number[] } {
    const l = this.arsiv.filter((m) => m.b === b); return { l: l.filter((m) => !m.silen && m.no > son).slice(-EK.mesaj).map(({ b: _b, silen: _s, ...m }) => m), sil: l.filter((m) => m.silen).slice(-EK.silinen).map((m) => m.no) };
  }
  sohbetMaclar() { const y = new Map<number, number>(); for (const m of this.arsiv) if (!m.silen) y.set(m.b, (y.get(m.b) ?? 0) + 1); return [...y].map(([b, n]) => ({ b, n })).sort((p, q) => q.b - p.b); }
  /** Seyirciden de kalkar. Silinen mesaj döner (değişiklik kaydı için) */
  sohbetSil(kim: Taraf, no: unknown) { const m = this.arsiv.find((x) => x.no === no && !x.silen); if (!m) return null; m.silen = kim; for (const d of this.l) d.mesaj = d.mesaj.filter((x) => x.no !== no); return m; }

  private burada(i: Izleme) { return i.cikti === null && this.a.saat() - i.son < IZLEYICI.sessiz; }
  private izleyen(d: Davet): Izleyen {
    const adli = new Set(d.izleyici.map((x) => x.kimlik)), b = d.bitis, kisi = d.izleyici.flatMap((x) => { const i = d.izleme.find((y) => y.kimlik === x.kimlik); return i ? [{ x, i }] : []; });
    return { simdi: this.a.saat(), toplam: d.izleme.length, enCok: d.enCok, bakan: d.izleme.filter((i) => !adli.has(i.kimlik) && this.burada(i)).length, kisiler: kisi.map(({ x, i }) => ({ n: x.n, ad: x.ad, taraf: x.taraf, geldi: i.geldi, donus: i.donus, son: i.cikti ?? i.son, burada: this.burada(i), acik: i.cikti !== null, sus: !!x.sus })),
      kaldi: b === null ? null : kisi.filter(({ i }) => i.geldi <= b && (i.donus ?? 0) <= b && (i.cikti ?? i.son + IZLEYICI.sessiz) >= b).map(({ x }) => x.ad) };
  }

  // —— herkese açık taraf: yalnız kodu bilen
  /** Sayfa sunucusu biriktirip bildirir: kimler hâlâ izliyor, kimler sayfayı kapattı. Kimlik dışında hiçbir şey gelmez */
  async nabiz(kod: unknown, gelen: unknown, cikan: unknown): Promise<boolean> {
    const d = await this.bul(kod); if (!d) return false; const al = async (v: unknown) => (Array.isArray(v) ? Promise.all(v.slice(0, 100).filter((k): k is string => typeof k === 'string' && KOD.test(k)).map((k) => this.a.ozet(k))) : []), g = await al(gelen), c = await al(cikan), t = this.a.saat();
    for (const k of g) {
      const i = d.izleme.find((x) => x.kimlik === k); if (!i) { if (d.izleme.length < IZLEYICI.izlemeAzami) d.izleme.push({ kimlik: k, geldi: t, donus: null, son: t, cikti: null, gidis: 0 }); continue; }
      const ara = t - (i.cikti ?? i.son); if (i.cikti === null && ara < IZLEYICI.yazma) continue; if (ara >= IZLEYICI.donus) i.donus = t; i.cikti = null; i.son = t;
    }
    for (const k of c) { const i = d.izleme.find((x) => x.kimlik === k); if (i && i.cikti === null && i.gidis < IZLEYICI.gidisAzami) { i.cikti = t; i.gidis++; } }
    d.enCok = Math.max(d.enCok, d.izleme.filter((i) => this.burada(i)).length); return true;
  }
  async bak(kod: unknown, kimlik?: unknown): Promise<Bakis | null> {
    const d = await this.bul(kod); if (!d) { const p = this.planSu().find((x) => x.kod === kod); return p ? { surum: 1_000_000_000 + p.id, plan: true, yayin: null, kilit: false, bitti: false, kapanir: p.saat + PLAN.sonra, saat: p.saat, sayi: { ferhat: 0, volkan: 0 }, adlar: null, ben: null, mesaj: { kapali: false, l: [] }, tahta: null } : null; } const o = typeof kimlik === 'string' && KOD.test(kimlik) ? await this.a.ozet(kimlik) : null, i = o ? d.izleyici.find((x) => x.kimlik === o) : null;
    return { surum: d.surum, yayin: d.yayin, kilit: d.kilit, bitti: d.bitti, kapanir: d.kapanir, saat: d.saat, sayi: this.sayi(d), adlar: d.bitti ? this.adlar(d) : null, ben: i ? { ad: i.ad, taraf: i.taraf, bonus: i.bonus } : null, izliyor: d.izleme.filter((x) => this.burada(x)).length, mesaj: this.mesajlar(d, false), tahta: ((t) => t && { no: t.no, resim: !!t.veri, ok: t.ok })(this.tahtaSu(d)) };
  }
  /** Görüntünün kendisi: yalnız geçerli izleme kodu olan */
  async tahta(kod: unknown): Promise<{ no: number; veri: string } | null> { const d = await this.bul(kod), t = d && this.tahtaSu(d); return t?.veri ? { no: t.no, veri: t.veri } : null; }
  async mesaj(kod: unknown, kimlik: unknown, metin: unknown): Promise<{ ok: true } | { ok: false; neden: MesajNeden }> {
    const red = (neden: MesajNeden) => ({ ok: false as const, neden }), d = await this.bul(kod); if (!d) return red('davet-yok'); if (typeof kimlik !== 'string' || !KOD.test(kimlik)) return red('gecersiz');
    const o = await this.a.ozet(kimlik), t = this.a.saat(), i = d.izleyici.find((x) => x.kimlik === o); if (!d.yayin || d.bitti) return red('mac-yok'); if (d.mesajKapali) return red('kapali'); if (!i) return red('secilmedi');
    const m = mesajDenetle(metin); if ('neden' in m) return red(m.neden); if (i.sus) return red('uygunsuz');
    const son = d.mesaj.filter((x) => t - x.an < 60_000), benim = son.filter((x) => x.n === i.n); if (benim.length >= MESAJ.dakikada || benim.some((x) => t - x.an < MESAJ.ara)) return red('hizli'); if (son.length >= MESAJ.toplam) return red('kalabalik');
    d.mesaj.push({ no: ++this.n, n: i.n, y: m.y, an: t }); const h = canliHesap(d.yayin.ba, d.yayin.e); this.arsiv.push({ no: this.n, ad: i.ad, t: i.taraf, y: m.y, an: t, l: h && [h.skor[1], h.skor[2]], b: d.yayin.b, silen: null }); return { ok: true };
  }
  async sec(kod: unknown, kimlik: unknown, ad: unknown, t: unknown): Promise<{ ok: true } | { ok: false; neden: SecNeden }> {
    const d = await this.bul(kod); if (!d) return { ok: false, neden: 'davet-yok' };
    if (typeof kimlik !== 'string' || !KOD.test(kimlik) || (t !== 'ferhat' && t !== 'volkan')) return { ok: false, neden: 'gecersiz' };
    const a = adDenetle(ad); if ('neden' in a) return { ok: false, neden: a.neden };
    const o = await this.a.ozet(kimlik); if (d.bitti) return { ok: false, neden: 'kilitli' }; // özet beklenirken maç bitmiş olabilir: denetim en sonda
    const anahtar = duz(a.ad).replace(/[ .'_-]/g, ''), ben = d.izleyici.find((x) => x.kimlik === o);
    if (d.izleyici.some((x) => x !== ben && x.anahtar === anahtar)) return { ok: false, neden: 'ad-alinmis' };
    if (ben) { ben.bonus &&= ben.taraf === t || !d.kilit; ben.ad = a.ad; ben.anahtar = anahtar; ben.taraf = t; } else { if (d.izleyici.length >= ORANLAR.izleyici.enFazla) return { ok: false, neden: 'dolu' }; d.izleyici.push({ n: ++this.n, kimlik: o, ad: a.ad, anahtar, taraf: t, bonus: !d.kilit }); }
    d.surum++; return { ok: true };
  }
}

// ---------------------------------------------------------------- gelen giden yazısı (oyuncu ekranı)
export type GelenGiden = { geldi: string[]; dondu: string[]; cikti: string[] };
/** İki yoklama arasında kim geldi, kim çıktı. Kısa süre kilitlenen telefon için yazı çıkmaz; ilk bakışta içeride olanlar yazılmaz */
export class GelenGidenIzci {
  private m: Map<number, { burada: boolean; donus: number }> | null = null;
  bak(z: Izleyen): GelenGiden {
    const y: GelenGiden = { geldi: [], dondu: [], cikti: [] }, ilk = !this.m, m = (this.m ??= new Map());
    for (const k of z.kisiler) {
      const e = m.get(k.n), donus = k.donus ?? 0; if (!e) { m.set(k.n, { burada: k.burada, donus }); if (!ilk && k.burada) y.geldi.push(k.ad); continue; }
      if (k.burada) { if (!e.burada && donus > e.donus) y.dondu.push(k.ad); e.burada = true; e.donus = donus; }
      else if (e.burada && z.simdi - k.son >= (k.acik ? 6000 : IZLEYICI.donus)) { e.burada = false; y.cikti.push(k.ad); }
    }
    return y;
  }
}
const kisiler = (l: string[]) => (l.length === 1 ? l[0] : l.length === 2 ? `${l[0]} ve ${l[1]}` : `${l[0]} ve ${l.length - 1} kişi`);
export const gelenGidenYazi = (tur: keyof GelenGiden, l: string[]) => `${kisiler(l)} ${{ geldi: 'izliyor', dondu: 'geri geldi', cikti: 'çıktı' }[tur]}`;
