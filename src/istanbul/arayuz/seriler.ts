/** Seriler, elle girilen eski sonuçlarla birlikte: süren seri eski skordan başlar, biten eski seriler deftere eklenir. Gerçek para burada hesaplanır, akçeye karışmaz. */
import { DART_MAC_DEGERI, DART_SERI_HEDEF, dartSeriAdi, dartSerileriHesapla, dartSeriTutar, dartSurenSeri, type DartMacDTO, type DartSeri, type DartSeriDTO } from '../../ortak/dart';
import { an, ORANLAR, type EskiKayit, type Taraf } from '../../ortak/istanbul/kurallar';

export type DefterSeri = DartSeri & { /** elle girilen kaydı (biten eski seri ya da başlangıç skoru) */ eski?: EskiKayit };
type Kayitlar = { seriler: DartSeriDTO[]; maclar: DartMacDTO[]; durum: { eskiler: EskiKayit[] } };
const AD = ORANLAR.oyuncular;

export function serilerim({ seriler, maclar, durum: { eskiler } }: Kayitlar) {
  let kay = 0;
  const dart = dartSerileriHesapla(seriler, maclar).map((s): DefterSeri => {
    const e = eskiler.find((x) => x.s === s.id); if (e) kay = e.n - s.no; const no = s.no + kay, ad = `${no}. seri`; if (!e) return { ...s, no, ad };
    // Seri 5'e gelince biter; açılamamış yeni seri yüzünden üstüne yazılan set varsa sayılmaz
    let a = s.oyuncu1 === AD.ferhat ? e.f : e.v, b = s.oyuncu1 === AD.ferhat ? e.v : e.f, bitisZamani: string | null = null;
    for (const m of s.maclar) { if (m.kazanan === s.oyuncu1) a++; else if (m.kazanan === s.oyuncu2) b++; if (a >= DART_SERI_HEDEF || b >= DART_SERI_HEDEF) { bitisZamani = m.bitis; break; } }
    const bitti = !!bitisZamani, kazanan = bitti ? (a > b ? s.oyuncu1 : s.oyuncu2) : null;
    return { ...s, no, ad, macDegeri: e.d, skor1: a, skor2: b, durum: bitti ? 'bitti' : s.durum === 'bitti' ? 'suruyor' : s.durum, kazanan, kaybeden: kazanan ? (kazanan === s.oyuncu1 ? s.oyuncu2 : s.oyuncu1) : null, tutar: bitti ? dartSeriTutar(a, b, e.d) : 0, bitisZamani, odendi: s.odendi || e.o === 1, odemeTarihi: s.odemeTarihi ?? e.oz ?? null, eski: e };
  });
  const eski = eskiler.filter((e) => !e.s).map((e): DefterSeri => {
    const bitti = Math.max(e.f, e.v) >= DART_SERI_HEDEF && e.f !== e.v, k = e.f > e.v ? AD.ferhat : AD.volkan;
    return { id: `eski-${e.id}`, no: e.n, ad: `${e.n}. seri`, oyuncu1: AD.ferhat, oyuncu2: AD.volkan, skor1: e.f, skor2: e.v, macDegeri: e.d, maclar: [], durum: bitti ? 'bitti' : 'yarim', kazanan: bitti ? k : null, kaybeden: bitti ? (k === AD.ferhat ? AD.volkan : AD.ferhat) : null, tutar: bitti ? dartSeriTutar(e.f, e.v, e.d) : 0, bitisZamani: null, odendi: e.o === 1, odemeTarihi: e.oz ?? null, odeyen: null, olusturan: AD[e.kim], olusturmaZamani: e.zaman, eski: e };
  });
  const suren = dartSurenSeri(dart) as DefterSeri | null, bekleyen = eskiler.find((e) => e.s === 'yeni') ?? null, hepsi = [...eski, ...dart].sort((a, b) => a.no - b.no || (a.id < b.id ? -1 : 1)), son = Math.max(0, ...hepsi.map((s) => s.no));
  return {
    hepsi, suren, /** ilk seti oynanınca açılacak, eski skordan başlayan seri */ bekleyen: suren ? null : bekleyen, siradakiNo: suren ? suren.no : bekleyen ? bekleyen.n : son + 1, yeniNo: Math.max(son, bekleyen?.n ?? 0) + 1,
    /** yeni serinin set değeri: bir öncekininki */ deger: bekleyen?.d || dart.at(-1)?.macDegeri || [...eski].sort((a, b) => a.no - b.no).at(-1)?.macDegeri || DART_MAC_DEGERI,
    /** sıradaki setten önceki skor */ skor: (t: Taraf) => (suren ? (suren.oyuncu1 === AD[t] ? suren.skor1 : suren.skor2) : bekleyen ? (t === 'ferhat' ? bekleyen.f : bekleyen.v) : 0),
  };
}

/** Gezegenlerin yörüngesindeki kayalar: süren serinin set skoru; seri bitmişse yenisi başlayana dek son serininki */
export function seriSkoru(k: Kayitlar): Record<Taraf, number> {
  const h = serilerim(k), son = h.hepsi.at(-1); if (h.suren || h.bekleyen || !son) return { ferhat: h.skor('ferhat'), volkan: h.skor('volkan') };
  const on = son.oyuncu1 === AD.ferhat; return { ferhat: on ? son.skor1 : son.skor2, volkan: on ? son.skor2 : son.skor1 };
}

/** Gezegendeki Dart ekranı için aynı seriler, onun adlarıyla. İlk seti oynanmamış başlangıç skoru "süren seri" olarak eklenir. */
export function dartSerileri(k: Kayitlar): DefterSeri[] {
  const { hepsi, bekleyen: e } = serilerim(k), l = hepsi.map((s) => ({ ...s, ad: dartSeriAdi(s.no) })); if (!e) return l;
  return [...l, { id: `bekleyen-${e.id}`, no: e.n, ad: dartSeriAdi(e.n), oyuncu1: AD.ferhat, oyuncu2: AD.volkan, skor1: e.f, skor2: e.v, macDegeri: e.d, maclar: [], durum: 'suruyor', kazanan: null, kaybeden: null, tutar: 0, bitisZamani: null, odendi: false, odemeTarihi: null, odeyen: null, olusturan: AD[e.kim], olusturmaZamani: e.zaman, eski: e }];
}

/** Oyundan önce oynanmış setlerin akçe karşılığı, set set (toplamı kuralların yazdığı tek satırdır) */
export function eskiDokum(maclar: DartMacDTO[], t: Taraf) {
  const bas = an(ORANLAR.baslangic), gorulen = new Set<number>(), l = maclar.filter((m) => !m.silindi && an(m.bitis) < bas && m.kazanan === AD[t] && [m.oyuncu1, m.oyuncu2].every((x) => x === AD.ferhat || x === AD.volkan) && m.skor1 !== m.skor2).sort((a, b) => an(a.bitis) - an(b.bitis) || (a.id < b.id ? -1 : 1));
  return l.filter((m) => { const x = an(m.baslangic); if (gorulen.has(x)) return false; gorulen.add(x); return true; }).map((m) => ({ id: m.id, zaman: m.bitis, skor: `${Math.max(m.skor1, m.skor2)}-${Math.min(m.skor1, m.skor2)}`, akce: ORANLAR.setAkce[String(Math.max(1, Math.min(5, Math.abs(m.skor1 - m.skor2)))) as keyof typeof ORANLAR.setAkce] }));
}
/** Oyundan önce bitmiş ama okunamayan kayıtlar: sayılmaz, defterde söylenir */
export const bozukEski = (maclar: DartMacDTO[]) => { const bas = an(ORANLAR.baslangic); return maclar.filter((m) => !m.silindi && [m.oyuncu1, m.oyuncu2].includes(AD.ferhat) && [m.oyuncu1, m.oyuncu2].includes(AD.volkan) && (!Number.isFinite(an(m.bitis)) || (an(m.bitis) < bas && m.skor1 === m.skor2))).length; };
