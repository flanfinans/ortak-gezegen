/**
 * Yerel deneme verisi: uydurma dart maçları, örnek evler, satın almalar, düellolar. Gerçek kayıtlarla ilgisi yoktur; evler de örnektir.
 * Her hamle aynı kurallarla (kurallar.ts → hamleDene) kabul edilerek eklenir; biri reddedilirse kurulum hata verir.
 *
 * İçerik: 5 bitmiş + 1 süren seri (50 maç), otuz kadar semt, birkaç çizgili semt, 5 seri yapısı, son maçların akçesi harcanmamış.
 */
import { ORANLAR, SEMTLER, SIMGELER, alimTutari, alinabilir, bosOtel, cogunluk, hamleDene, hesapla, otelleri, rakip, an, type Girdi, type Hamle, type HamleTur, type SehirOlayi, type Taraf } from '../src/ortak/istanbul/kurallar';
import type { DartMacDTO, DartSeriDTO } from '../src/ortak/dart';
import type { Degisiklik } from '../src/ortak/istanbul/ek';
import { istenebilir, karsiliklar } from '../src/istanbul/mac/bas';
import { enAzOk, type Dokum, type MacBasi } from '../src/ortak/istanbul/dokum';

export type Alan = { maclar: DartMacDTO[]; seriler: DartSeriDTO[]; hamleler: Hamle[]; olaylar?: SehirOlayi[]; degisiklikler?: Degisiklik[] };
export const AD: Record<Taraf, string> = { ferhat: 'Ferhat', volkan: 'Volkan' };

/** Sıradaki maçın oyun dökümü: kaybedenin oyunları araya serpilir, son oyunu kazanan alır */
function dokum(kazananNo: 1 | 2, kaybedenSkor: number): (1 | 2)[] {
  const diger = (kazananNo === 1 ? 2 : 1) as 1 | 2, l: (1 | 2)[] = [];
  let k = 4, y = kaybedenSkor;
  while (k + y > 0) { if (y > 0 && (l.length % 2 === 1 || k === 0)) { l.push(diger); y--; } else { l.push(kazananNo); k--; } }
  return [...l, kazananNo];
}

/** Örnek tur puanları: verilen oyun sırasına uyan döküm. 180 ve tek ok konmaz: şans kartı açtırırdı */
function turDokumu(oyunlar: (1 | 2)[], no: number): Dokum {
  let t = no * 7919 + 17; const r = (n: number) => { t = (t * 48271) % 2147483647; return t % n; };
  const l = oyunlar.map((k, i) => {
    const bas = (i % 2) + 1, son = i === oyunlar.length - 1, bitis = no % 6 === 4 && son ? 121 : [32, 36, 40, 40, 56, 60, 72, 81, 85][r(9)], ok = Math.max(2, enAzOk(bitis)), kaz: number[] = []; let kalan = 501 - bitis;
    while (kalan > 0) { const p = kalan <= 100 ? kalan : [41, 45, 60, 60, 81, 85, 95, 100, 140][r(9)]; if (kalan - p === 0 || kalan - p > 20) { kaz.push(p); kalan -= p; } }
    kaz.push(bitis); const yen: number[] = [], n = kaz.length - (bas === k ? 1 : 0); let y = 501; while (yen.length < n) { const p = [26, 41, 45, 60, 81][r(5)]; if (y - p >= 40) { yen.push(p); y -= p; } else yen.push(0); }
    const s: number[] = []; for (let a = 0; a < kaz.length; a++) { if (bas === k) { s.push(kaz[a]); if (a < n) s.push(yen[a]); } else s.push(yen[a], kaz[a]); } return [bas, ok, ...s];
  });
  const x = no % 5 === 2 ? l.flatMap((o, i) => { const j = o.slice(2, -1).indexOf(60); return j < 0 ? [] : [[i, j, 'd'] as [number, number, 'd']]; }).slice(0, 1) : [];
  return { s: 1, p: 501, l, m: {}, ...(x.length ? { x } : {}) };
}

/** Örnek maç başı: çıkan Büyük Maç kabul edilir, arada bir otel düellosu teklif edilir */
function basAnlasmasi(a: Alan, baslangic: string, no: number): MacBasi {
  const d = hesapla({ ...a, canli: baslangic }), k: Taraf = no % 2 ? 'ferhat' : 'volkan', leg = d.bas?.ozel?.leg === 1 ? 2 : 1, istenen = no % 4 === 1 && d.evler.ferhat ? istenebilir(d, k)[no % 3] : undefined, b = istenen ? karsiliklar(d, k, istenen)[0] : null;
  return { ...(d.bas?.buyuk ? { y: d.bas.buyuk } : {}), ...(istenen && b !== undefined ? { t: [{ k, o: leg, a: istenen, b }] } : {}) };
}

/** Bir maç kaydı kurar (deneme ve deneme düğmeleri) */
export function macKur(no: number, kazanan: Taraf, kaybedenSkor: number, seriId: string, baslangic: number, bitis: number): DartMacDTO {
  const k1 = kazanan === 'ferhat';
  return {
    id: `deneme-${no}`, seriId, oyuncu1: AD.ferhat, oyuncu2: AD.volkan, skor1: k1 ? 5 : kaybedenSkor, skor2: k1 ? kaybedenSkor : 5,
    oyunlar: dokum(k1 ? 1 : 2, kaybedenSkor), kazanan: AD[kazanan], kaybeden: AD[rakip(kazanan)],
    baslangic: new Date(baslangic).toISOString(), bitis: new Date(bitis).toISOString(), planlananBitis: null,
    sureSn: Math.round((bitis - baslangic) / 1000), ekleyen: AD[kazanan], silindi: false, silen: null, silmeZamani: null,
  };
}

/** Kurallardan geçirerek hamle ekler; reddedilirse nedeni döner */
export function hamleEkle(a: Alan, tur: HamleTur, kim: Taraf, zaman: number, ek: Partial<Hamle> = {}) {
  const g: Girdi = a;
  const h = { tur, kim, zaman: new Date(zaman).toISOString(), ...ek };
  const neden = hamleDene(g, h);
  if (!neden) a.hamleler.push({ ...h, id: a.hamleler.reduce((x, y) => Math.max(x, y.id), 0) + 1 });
  return neden;
}

/** Örnek evler */
export const EVLER: [string, string] = ['cihangir', 'moda'];
/** Bir tarafın kasasıyla alabildiği en iyi yer; para biriktirmez. Dönen: alınan semt */
export function otoAl(a: Alan, kim: Taraf, zaman: number, no: number): string | null {
  const d = hesapla(a), l = alinabilir(d, kim).map((id) => { const s = SEMTLER.find((x) => x.id === id)!, bos = bosOtel(d, s), ger = cogunluk(s) - otelleri(d, s, kim), adet = ger > 0 && ger <= bos ? ger : ger > bos ? 0 : no % 3 ? 0 : 1; return { id, adet, tutar: adet ? alimTutari(d, kim, s, adet) : 0, puan: s.grup * 10 + ((no * 7 + id.length * 13) % 11) }; })
    .filter((x) => x.adet > 0 && x.tutar <= d.bakiye[kim]).sort((p, q) => q.puan - p.puan || (p.id < q.id ? -1 : 1))[0];
  return l && !hamleEkle(a, 'al', kim, zaman, { semt: l.id, hedef: String(l.adet) }) ? l.id : null;
}
/** Serilerin maç kazananları (F: Ferhat, V: Volkan): 5 bitmiş seri ve süren seri */
const SERILER = ['FVFVFVFVF', 'VFVFVFVFV', 'FFVFVFVF', 'VFVFVFVFV', 'FVFFVVFF', 'FVFVFVF'], SKOR = [2, 0, 3, 1, 4, 2, 3, 0, 1];
export const SIMGE_SECIMI = ['galata-kulesi', 'kiz-kulesi', 'topkapi', 'dolmabahce', '15-temmuz-koprusu', 'pera-palas', 'rumeli-hisari', 'fsm-koprusu'].filter((x) => SIMGELER.some((s) => s.id === x && s.tur !== 'ibadet'));

/** Deneme verisi; maçlar oyun başlangıcı ile "şimdi" arasına yayılır */
export function denemeVerisi(simdi = Date.now()): Alan {
  const a: Alan = { maclar: [], seriler: [], hamleler: [] }, toplam = SERILER.join('').length, oyunBasi = an(ORANLAR.baslangic) / 1000 + 60_000;
  let bas = Math.max(oyunBasi, simdi - 60_000 - toplam * 7 * 3_600_000), son = simdi - 60_000; if (son - bas < toplam * 4000) { bas = oyunBasi; son = bas + toplam * 4000; }
  const adim = (son - bas) / toplam, zorunlu = (neden: string | null, ne: string) => { if (neden) throw new Error(`Deneme verisi: ${ne} reddedildi (${neden})`); }; let no = 0;
  zorunlu(hamleEkle(a, 'ev-sec', 'ferhat', bas - 30_000, { semt: EVLER[0], konan: EVLER[1] }), 'ev');
  SERILER.forEach((kazananlar, si) => {
    const seriId = `seri-${si + 1}`, odeme = si < 4 ? new Date(bas + no * adim).toISOString() : null;
    a.seriler.push({ id: seriId, no: si + 1, oyuncu1: AD.ferhat, oyuncu2: AD.volkan, macDegeri: 2000, odendi: si < 4, odemeTarihi: odeme, odeyen: si < 4 ? AD.ferhat : null, olusturan: AD.ferhat, olusturmaZamani: new Date(bas + no * adim).toISOString() });
    [...kazananlar].forEach((harf, mi) => {
      const kim: Taraf = harf === 'F' ? 'ferhat' : 'volkan', t = bas + no * adim, m = macKur(++no, kim, SKOR[no % SKOR.length], seriId, t + adim * 0.2, t + adim * 0.7);
      if (no > 6) zorunlu(hamleEkle(a, 'dokum', kim, t + adim * 0.7, { baslangic: m.baslangic, veri: { ...turDokumu(m.oyunlar, no), m: basAnlasmasi(a, m.baslangic, no) } }), 'döküm'); a.maclar.push(m);
      if (si < 5 && mi === kazananlar.length - 1) zorunlu(hamleEkle(a, 'simge', kim, t + adim * 0.8, { hedef: seriId, semt: [...SIMGE_SECIMI, ...SIMGELER.filter((s) => s.tur !== 'ibadet').map((s) => s.id)].find((x) => !hesapla(a).simgeler[x])! }), 'yapı');
      if (no <= toplam - 3) (['ferhat', 'volkan'] as Taraf[]).forEach((k, i) => otoAl(a, k, t + adim * (0.85 + i * 0.05), no + i));
    });
  });
  return a;
}
