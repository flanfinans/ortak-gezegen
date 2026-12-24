/**
 * Yerel deneme verisi: uydurma dart maçları, seçilmiş ödüller, kapılmış oteller, düellolar. Gerçek kayıtlarla ilgisi yoktur.
 * Her hamle aynı kurallarla (kurallar.ts → hamleDene) kabul edilerek eklenir; biri reddedilirse kurulum hata verir.
 *
 * İçerik: 5 bitmiş + 1 süren seri (50 maç) · iki tarafta ~20'şer semt · 8 semtte kapılmış otel · 1 oynanmış ve 1 açık
 * düello · seçilmemiş 1 ödül (Ferhat'ın) · 5 simge yapı.
 */
import { ORANLAR, SEMTLER, hamleDene, rakip, an, type Girdi, type Hamle, type HamleTur, type SehirOlayi, type Taraf } from '../src/ortak/istanbul/kurallar';
import type { DartMacDTO, DartSeriDTO } from '../src/ortak/dart';
import { enAzOk, type Dokum } from '../src/ortak/istanbul/dokum';

export type Alan = { maclar: DartMacDTO[]; seriler: DartSeriDTO[]; hamleler: Hamle[]; olaylar?: SehirOlayi[] };
export const AD: Record<Taraf, string> = { ferhat: 'Ferhat', volkan: 'Volkan' };

const semtBul = (id: string) => {
  const s = SEMTLER.find((x) => x.id === id);
  if (!s) throw new Error(`Deneme verisindeki semt listede yok: ${id}`);
  return s;
};

/** Sıradaki maçın oyun dökümü: kaybedenin oyunları araya serpilir, son oyunu kazanan alır */
function dokum(kazananNo: 1 | 2, kaybedenSkor: number): (1 | 2)[] {
  const diger = (kazananNo === 1 ? 2 : 1) as 1 | 2, l: (1 | 2)[] = [];
  let k = 4, y = kaybedenSkor;
  while (k + y > 0) { if (y > 0 && (l.length % 2 === 1 || k === 0)) { l.push(diger); y--; } else { l.push(kazananNo); k--; } }
  return [...l, kazananNo];
}

/** Örnek tur puanları: verilen oyun sırasına uyan döküm. 180 ve tek ok konmaz: şans kartı açtırır, örnek ödül planını bozardı */
function turDokumu(oyunlar: (1 | 2)[], no: number): Dokum {
  let t = no * 7919 + 17; const r = (n: number) => { t = (t * 48271) % 2147483647; return t % n; };
  const l = oyunlar.map((k, i) => {
    const bas = (i % 2) + 1, son = i === oyunlar.length - 1, bitis = no % 6 === 4 && son ? 121 : [32, 36, 40, 40, 56, 60, 72, 81, 85][r(9)], ok = Math.max(2, enAzOk(bitis)), kaz: number[] = []; let kalan = 501 - bitis;
    while (kalan > 0) { const p = kalan <= 100 ? kalan : [41, 45, 60, 60, 81, 85, 95, 100, 140][r(9)]; if (kalan - p === 0 || kalan - p > 20) { kaz.push(p); kalan -= p; } }
    kaz.push(bitis); const yen: number[] = [], n = kaz.length - (bas === k ? 1 : 0); let y = 501; while (yen.length < n) { const p = [26, 41, 45, 60, 81][r(5)]; if (y - p >= 40) { yen.push(p); y -= p; } else yen.push(0); }
    const s: number[] = []; for (let a = 0; a < kaz.length; a++) { if (bas === k) { s.push(kaz[a]); if (a < n) s.push(yen[a]); } else s.push(yen[a], kaz[a]); } return [bas, ok, ...s];
  });
  return { s: 1, p: 501, l };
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

type Odul = { semt: string } | { otel: string } | { duello: [string, string] } | { bos: number };
const semt = (...l: string[]): Odul[] => l.map((s) => ({ semt: s }));

// Sıra önemli: önce semtler, sonra oteller (kapılacak semt sahipli olmalı), sonra düello ve seçilmemiş ödül
const ODULLER: Record<Taraf, Odul[]> = {
  ferhat: [
    ...semt('ortakoy', 'galata', 'moda', 'nisantasi', 'kurucesme', 'kuzguncuk', 'karakoy', 'uskudar', 'bebek', 'cihangir',
      'besiktas-carsi', 'tesvikiye', 'balat', 'yeldegirmeni', 'kurtulus', 'kasimpasa'),
    { otel: 'sultanahmet' }, { otel: 'kadikoy-carsi' },
    ...semt('sariyer', 'kanlica'),
    { otel: 'arnavutkoy-besiktas' }, { otel: 'beylerbeyi' },
    ...semt('bagcilar', 'avcilar'),
    { otel: 'emirgan' },
    { duello: ['kurucesme', 'cengelkoy'] },
    { bos: 2 },
  ],
  volkan: semt('arnavutkoy-besiktas', 'sultanahmet', 'kadikoy-carsi', 'cengelkoy', 'beylerbeyi', 'etiler', 'fenerbahce', 'emirgan',
    'taksim', 'eminonu', 'galatasaray', 'yenikoy', 'fener', 'tophane', 'samatya', 'selimiye')
    .concat([{ otel: 'ortakoy' }, { otel: 'moda' }], semt('sisli', 'caddebostan'), [{ otel: 'galata' }], semt('levent', 'ferikoy')),
};
/** Serilerin maç kazananları (F: Ferhat, V: Volkan): 5 bitmiş seri ve süren seri */
const SERILER = ['FVFVFVFVF', 'VFVFVFVFV', 'FFVFVFVF', 'VFVFVFVFV', 'FVFFVVFF', 'FVFVFVF'];
const SIMGE_SECIMI = ['galata-kulesi', 'kiz-kulesi', 'ortakoy-camii', 'ayasofya', '15-temmuz-koprusu'];

/** Deneme verisi; maçlar oyun başlangıcı ile "şimdi" arasına yayılır */
export function denemeVerisi(simdi = Date.now()): Alan {
  const a: Alan = { maclar: [], seriler: [], hamleler: [] };
  const toplam = SERILER.join('').length;
  const oyunBasi = an(ORANLAR.baslangic) / 1000 + 60_000;
  let bas = Math.max(oyunBasi, simdi - 60_000 - toplam * 5 * 3_600_000), son = simdi - 60_000;
  if (son - bas < toplam * 4000) { bas = oyunBasi; son = bas + toplam * 4000; }
  const adim = (son - bas) / toplam;
  const sira = { ferhat: 0, volkan: 0 };
  let no = 0;
  const zorunlu = (neden: string | null, ne: string) => { if (neden) throw new Error(`Deneme verisi: ${ne} reddedildi (${neden})`); };

  SERILER.forEach((kazananlar, si) => {
    const seriId = `seri-${si + 1}`;
    a.seriler.push({ id: seriId, no: si + 1, oyuncu1: AD.ferhat, oyuncu2: AD.volkan, macDegeri: 2000, odendi: si < 4, odemeTarihi: si < 4 ? new Date(bas + no * adim).toISOString() : null, odeyen: si < 4 ? AD.ferhat : null, olusturan: AD.ferhat, olusturmaZamani: new Date(bas + no * adim).toISOString() });
    for (const harf of kazananlar) {
      const kim: Taraf = harf === 'F' ? 'ferhat' : 'volkan';
      const odul = ODULLER[kim][sira[kim]++];
      if (!odul) throw new Error('Deneme verisi: ödül listesi maç sayısından kısa');
      const t = bas + no * adim;
      no++;
      let kaybeden = 1; // 5-1
      if ('semt' in odul) kaybeden = 5 - semtBul(odul.semt).grup;
      else if ('otel' in odul) kaybeden = 5 - semtBul(odul.otel).grup;
      else if ('duello' in odul) zorunlu(hamleEkle(a, 'duello', kim, t + adim * 0.1, { semt: odul.duello[1], konan: odul.duello[0] }), 'düello');
      else kaybeden = odul.bos;
      const m = macKur(no, kim, kaybeden, seriId, t + adim * 0.2, t + adim * 0.7);
      if (no > 12) zorunlu(hamleEkle(a, 'dokum', kim, t + adim * 0.7, { baslangic: m.baslangic, veri: turDokumu(m.oyunlar, no) }), 'döküm');
      a.maclar.push(m);
      const z = t + adim * 0.8, hedef = `deneme-${no}`;
      if ('semt' in odul) zorunlu(hamleEkle(a, 'semt', kim, z, { hedef, semt: odul.semt }), odul.semt);
      else if ('otel' in odul) zorunlu(hamleEkle(a, 'otel', kim, z, { hedef, semt: odul.otel }), `otel ${odul.otel}`);
    }
    if (si < SIMGE_SECIMI.length) {
      const f = [...kazananlar].filter((h) => h === 'F').length;
      zorunlu(hamleEkle(a, 'simge', f >= 5 ? 'ferhat' : 'volkan', bas + no * adim - adim * 0.15, { hedef: seriId, semt: SIMGE_SECIMI[si] }), 'simge');
    }
  });
  if (sira.ferhat !== ODULLER.ferhat.length || sira.volkan !== ODULLER.volkan.length) throw new Error('Deneme verisi: ödül listesi maç sayısıyla uyuşmuyor');
  // Açık düello: Volkan, Bebek'i istiyor; Etiler'i ortaya koyuyor
  zorunlu(hamleEkle(a, 'duello', 'volkan', son + 20_000, { semt: 'bebek', konan: 'etiler' }), 'açık düello');
  return a;
}
