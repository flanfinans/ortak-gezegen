/**
 * İstanbul oyunu · KURALLAR (tek kaynak). Sahiplik hiçbir yerde saklanmaz: dart maçları + hamle kayıtlarından her seferinde
 * baştan hesaplanır; aynı kayıtlar her cihazda aynı sonucu verir. Oranlar oranlar.json'dadır.
 * Panel sunucuları aynı kuralı doğrulama için kullanır (Python karşılığı: ev-sahibi/istanbul_kurallar.py; ikisi de
 * testler/istanbul-vektorler.json ile sınanır).
 *
 * Hesap sırası: bütün olaylar zamana göre tek sıraya dizilir (maç = bitişi, hamle = sunucunun yazdığı an).
 *  - maç: kaybeden kazanana kira öder → düello varsa semtler el değiştirir, yoksa kazanana ödül hakkı doğar
 *         → seri bittiyse kazanana simge yapı hakkı doğar.
 *  - hamle: yalnız o anki duruma göre geçerliyse uygulanır; geçersiz hamle yok sayılır (nedeni "reddedilen"de durur).
 *  - silinen maç: hiç oynanmamış gibi; ödülü ve ona bağlı düello düşer, sonrası yeniden hesaplanır.
 */
import oranlarJson from './oranlar.json';
import semtlerJson from './semtler.json';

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
  sansKartlari: { acik: boolean; yuzSeksen: unknown; tekOkBitiris: unknown };
};
export const ORANLAR = oranlarJson as unknown as Oranlar;
export const SEMTLER = semtlerJson.semtler as SemtTanim[];
export const SIMGELER = semtlerJson.simgeler as SimgeTanim[];

/** Dart maçının kurallara gereken alanları (DartMacDTO'nun parçası) */
export type KuralMac = { id: string; seriId: string | null; oyuncu1: string; oyuncu2: string; skor1: number; skor2: number; kazanan: string; baslangic: string; bitis: string; silindi: boolean };
export type KuralSeri = { id: string; no: number; oyuncu1: string; oyuncu2: string };

export type HamleTur = 'semt' | 'otel' | 'simge' | 'duello' | 'duello-geri' | 'ilk-oyun' | 'mac-birakildi' | 'kart';
export type Hamle = {
  id: number; tur: HamleTur; kim: Taraf; zaman: string;
  /** semt/otel: ödülün maçı · simge: seri kimliği */
  hedef?: string | null;
  /** semt/otel: seçilen semt · duello: istenen semt · simge: simge kimliği */
  semt?: string | null;
  /** duello: ortaya konan kendi semti */
  konan?: string | null;
  /** ilk-oyun / mac-birakildi: maçın başlangıç anı */
  baslangic?: string | null;
};
export type Girdi = { maclar: KuralMac[]; seriler: KuralSeri[]; hamleler: Hamle[] };

export type SemtDurum = { sahip: Taraf | null; /** Sahibin rakibinin bu semtte kaptığı otel sayısı */ kapilan: number };
export type Duello = { hamleId: number; meydanOkuyan: Taraf; istenen: string; konan: string; zaman: string };
export type Hak = { tur: 'odul'; macId: string; kim: Taraf; fark: number; grup: number; otel: number; zaman: string } | { tur: 'simge'; seriId: string; seriNo: number; kim: Taraf; zaman: string };
export type Olay =
  | { tur: 'mac'; zaman: string; macId: string; kazanan: Taraf; skor: [number, number]; kira: number; hakKira: number }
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
  | 'rakibin-degil' | 'kapali' | 'gecersiz';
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
};

export const RED_METNI: Record<RedNeden, string> = {
  'mac-yok': 'Bu maç oyunda sayılmıyor.', 'mac-silinmis': 'Bu maç silinmiş, ödülü yok.', 'kazanan-degil': 'Ödülü yalnızca maçı kazanan seçebilir.',
  'duello-maci': 'Bu maç düello maçıydı; ayrıca ödül seçilmez.', 'odul-alinmis': 'Bu maçın ödülü zaten alınmış.', 'semt-yok': 'Böyle bir semt yok.',
  'semt-dolu': 'Bu semtin sahibi var.', 'grup-uymuyor': 'Bu semtin değer grubu bu ödüle uymuyor.', 'otel-kalmadi': 'Bu semtte alınabilecek otel kalmadı.',
  'seri-bitmedi': 'Bu seri henüz bitmedi.', 'simge-alinmis': 'Bu serinin simge yapısı zaten seçilmiş ya da yapı sahipli.', 'simge-yok': 'Böyle bir simge yapı yok.',
  'mac-basladi': 'İlk oyun kaydedildi; düello artık ilan edilemez ve değiştirilemez.', 'duello-var': 'Bu maç için zaten bir düello ilan edilmiş.',
  'duello-yok': 'Geri alınacak bir düellon yok.', 'senin-degil': 'Ortaya koyduğun semt senin değil.', 'rakibin-degil': 'İstediğin semt rakibinin değil.',
  kapali: 'Bu özellik henüz kapalı.', gecersiz: 'İstek geçersiz.',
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

/** Bir tarafın, bir maç kazanınca alacağı toplam kira (kendi otelleri + rakibin semtinde kaptıkları) */
export function kiraToplami(d: Pick<Durum, 'semtler'>, t: Taraf, semtler: SemtTanim[] = SEMTLER, o: Oranlar = ORANLAR) {
  let k = 0;
  for (const s of semtler) {
    const x = d.semtler[s.id]; if (!x?.sahip) continue;
    k += (x.sahip === t ? otelSayisi(s, o) - x.kapilan : x.kapilan) * otelKirasi(s, o);
  }
  return k;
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
type Is = { t: number; sira: number; no: number; kimlik: string; mac?: KuralMac; hamle?: Hamle };

/** Kayıtlardan oyunun tamamını hesaplar */
export function hesapla(g: Girdi, semtler: SemtTanim[] = SEMTLER, simgeler: SimgeTanim[] = SIMGELER, o: Oranlar = ORANLAR): Durum {
  const tanim = new Map(semtler.map((s) => [s.id, s]));
  const simgeVar = new Set(simgeler.map((s) => s.id));
  const bas = an(o.baslangic);
  const d: Durum = {
    semtler: Object.fromEntries(semtler.map((s) => [s.id, { sahip: null, kapilan: 0 } as SemtDurum])), simgeler: {},
    bakiye: { ferhat: o.baslangicBakiyesi, volkan: o.baslangicBakiyesi }, haklar: [], duello: null, kilit: null, olaylar: [], reddedilen: [], sayilanMac: 0,
  };

  // Oyunda sayılan maçlar: Ferhat–Volkan, başlangıçtan sonra biten (silinenler de sırada durur: düelloyu düşürürler)
  const maclar = g.maclar.filter((m) => { const a = taraf(m.oyuncu1, o), b = taraf(m.oyuncu2, o); return a && b && a !== b && an(m.bitis) >= bas; });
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
  const SIRA: Record<HamleTur, number> = { 'ilk-oyun': 0, 'mac-birakildi': 0, duello: 1, 'duello-geri': 1, semt: 3, otel: 3, simge: 3, kart: 3 };
  for (const h of g.hamleler) {
    const z = an(h.zaman); if (!Number.isFinite(z) || !Object.prototype.hasOwnProperty.call(SIRA, h.tur)) { d.reddedilen.push({ id: h.id, neden: 'gecersiz' }); continue; }
    // Ödül, maçından önce uygulanamaz (cihaz saati sunucudan ileride olabilir)
    const m = (h.tur === 'semt' || h.tur === 'otel') && h.hedef ? macBul.get(h.hedef) : undefined;
    let t = m ? Math.max(z, macAni(m)) : z;
    if (h.tur === 'simge') for (const [mid, b] of bitiren) if (b.seri.id === h.hedef) { const bm = macBul.get(mid); if (bm) t = Math.max(t, macAni(bm)); }
    isler.push({ t, sira: SIRA[h.tur], no: h.id, kimlik: String(h.id), hamle: h });
  }
  isler.sort((a, b) => a.t - b.t || a.sira - b.sira || a.no - b.no || (a.kimlik < b.kimlik ? -1 : a.kimlik > b.kimlik ? 1 : 0));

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

  const macIsle = (m: KuralMac) => {
    const z = m.bitis;
    const du = d.duello && an(d.duello.zaman) < ilkAn(m) ? d.duello : null;
    d.kilit = null;
    if (m.silindi) { if (du) { d.duello = null; d.olaylar.push({ tur: 'duello-dustu', zaman: z, neden: 'mac-silindi' }); } return; }
    const k = taraf(m.kazanan, o); if (!k) return;
    const y = rakip(k), fark = Math.abs(m.skor1 - m.skor2), a1 = taraf(m.oyuncu1, o) === k;
    d.sayilanMac++;
    const hakKira = kiraToplami(d, k, semtler, o), kira = Math.min(hakKira, d.bakiye[y]);
    d.bakiye[y] -= kira; d.bakiye[k] += kira;
    d.olaylar.push({ tur: 'mac', zaman: z, macId: m.id, kazanan: k, skor: a1 ? [m.skor1, m.skor2] : [m.skor2, m.skor1], kira, hakKira });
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
    if (!duelloOldu) d.haklar.push({ tur: 'odul', macId: m.id, kim: k, fark, grup: o.farkGrubu[fark] ?? 1, otel: o.farkOtel[fark] ?? 1, zaman: z });
    const b = bitiren.get(m.id);
    if (b) d.haklar.push({ tur: 'simge', seriId: b.seri.id, seriNo: b.seri.no, kim: b.kim, zaman: z });
  };

  const hamleIsle = (h: Hamle, t: number): RedNeden | null => {
    if (h.tur === 'kart') return 'kapali'; // Şans kartları: yeri hazır, oranlar.json sansKartlari.acik ile gelecek
    if (h.tur === 'ilk-oyun') { if (!Number.isFinite(an(h.baslangic)) || gecKalmis(h)) return 'gecersiz'; d.kilit = { baslangic: h.baslangic!, zaman: h.zaman }; return null; } // en son başlayan maç geçerli
    if (h.tur === 'mac-birakildi') { if (d.kilit && an(d.kilit.baslangic) === an(h.baslangic)) d.kilit = null; return null; }
    if (h.tur === 'duello' || h.tur === 'duello-geri') {
      if (!kilitAcik(t)) return 'mac-basladi';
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
      x.sahip = h.kim; x.kapilan = 0;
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
    if (i.mac) macIsle(i.mac);
    else { const n = hamleIsle(i.hamle!, i.t); if (n) d.reddedilen.push({ id: i.hamle!.id, neden: n }); }
  }
  return d;
}

/**
 * Yeni bir hamle şu anki kayıtlara eklenirse geçerli olur mu? null: geçerli; değilse nedeni. (Sunucu ve arayüz aynı işlevi kullanır.)
 * Daha önce kabul edilmiş bir hamleyi geçersiz kılacak yeni hamle de reddedilir (cihaz saati farkıyla sıraya araya girebilir):
 * önce yazılan geçerli kayıt kazanır.
 */
export function hamleDene(g: Girdi, h: Omit<Hamle, 'id'>, semtler: SemtTanim[] = SEMTLER, simgeler: SimgeTanim[] = SIMGELER, o: Oranlar = ORANLAR): RedNeden | null {
  const id = g.hamleler.reduce((a, x) => Math.max(a, x.id), 0) + 1;
  const sonra = hesapla({ ...g, hamleler: [...g.hamleler, { ...h, id }] }, semtler, simgeler, o).reddedilen;
  const kendi = sonra.find((r) => r.id === id);
  if (kendi) return kendi.neden;
  if (!sonra.length) return null;
  const once = new Set(hesapla(g, semtler, simgeler, o).reddedilen.map((r) => r.id));
  return sonra.find((r) => !once.has(r.id))?.neden ?? null;
}

/** Düello kilidinin açık olup olmadığı (arayüz için; süresi dolan kilit sayılmaz) */
export const kilitli = (d: Durum, simdi = Date.now(), o: Oranlar = ORANLAR) => !!d.kilit && simdi * 1000 - an(d.kilit.zaman) < o.macKilidiSaat * 3_600_000_000;
