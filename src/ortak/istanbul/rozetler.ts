/**
 * Rozetler: kalıcı, yalnız gösterim. Hiçbir yere yazılmaz; dart maçlarından, dökümlerden ve oyunun olaylarından her seferinde
 * hesaplanır. Skora bağlı olanlar oyun başlamadan önceki maçlar için de verilir (geriye dönük). Kuralı etkilemez, bu yüzden
 * Python karşılığı yoktur.
 */
import { SEMTLER, TARAFLAR, an, macDokumu, taraf, type Durum, type Girdi, type Hamle, type Taraf } from './kurallar';

/** Boğaz kıyısındaki semtler, güneyden kuzeye: Avrupa yakası, Anadolu yakası */
export const BOGAZ = ['besiktas-carsi', 'ortakoy', 'kurucesme', 'arnavutkoy-besiktas', 'bebek', 'rumeli-hisari', 'baltalimani', 'emirgan', 'istinye', 'yenikoy', 'tarabya', 'kirecburnu', 'buyukdere', 'sariyer', 'rumeli-kavagi',
  'uskudar', 'kuzguncuk', 'beylerbeyi', 'cengelkoy', 'vanikoy', 'kandilli', 'kucuksu', 'anadolu-hisari', 'kanlica', 'cubuklu', 'pasabahce', 'beykoz', 'anadolu-kavagi'];
const ANADOLU = new Set(['Adalar', 'Ataşehir', 'Beykoz', 'Çekmeköy', 'Kadıköy', 'Kartal', 'Maltepe', 'Pendik', 'Sancaktepe', 'Sultanbeyli', 'Şile', 'Tuzla', 'Ümraniye', 'Üsküdar']);
export const yaka = (ilce: string): 'anadolu' | 'avrupa' => (ANADOLU.has(ilce) ? 'anadolu' : 'avrupa');

export type RozetId = 'bogaz' | 'demir-kol' | 'geri-donus' | 'adali' | 'iki-yaka' | 'tek-ok' | 'havai-fisek' | 'buyuk-final' | 'supurge' | 'seri' | 'surici' | 'kartpostal' | 'baskan' | 'gozu-kara' | 'uc-triple' | 'uc-double' | 'big-fish';
export const ROZETLER: { id: RozetId; ad: string; ne: string; hedef: number }[] = [
  { id: 'havai-fisek', ad: 'Havai Fişek', ne: 'İlk 180', hedef: 180 },
  { id: 'demir-kol', ad: 'Demir Kol', ne: 'Bir sette üç 180', hedef: 3 },
  { id: 'tek-ok', ad: 'Tek Ok', ne: 'Bir leg’i tek okla bitirmek', hedef: 1 },
  { id: 'buyuk-final', ad: 'Büyük Final', ne: '100 ve üstü bitiriş', hedef: 100 },
  { id: 'uc-triple', ad: 'Üç Triple', ne: 'Bir turda üç triple', hedef: 1 },
  { id: 'uc-double', ad: 'Üç Double', ne: 'Bir turda üç double', hedef: 1 },
  { id: 'big-fish', ad: 'Big Fish', ne: 'T20, T20 ve Bull: bir turda 170', hedef: 1 },
  { id: 'geri-donus', ad: 'Geri Dönüş', ne: '0-4’ten set kazanmak', hedef: 4 },
  { id: 'supurge', ad: 'Süpürge', ne: '5-0 set kazanmak', hedef: 5 },
  { id: 'seri', ad: 'Seri Ustası', ne: 'Bir seriyi kazanmak', hedef: 5 },
  { id: 'gozu-kara', ad: 'Gözü Kara', ne: 'Üç bina düellosu kazanmak', hedef: 3 },
  { id: 'iki-yaka', ad: 'İki Yaka', ne: 'İki yakada da beşer semt', hedef: 5 },
  { id: 'adali', ad: 'Adalı', ne: 'Bütün Adalar aynı anda', hedef: 4 },
  { id: 'surici', ad: 'Suriçi', ne: 'Fatih’te aynı anda sekiz semt', hedef: 8 },
  { id: 'kartpostal', ad: 'Kartpostal', ne: 'Aynı anda üç yapı', hedef: 3 },
  { id: 'baskan', ad: 'Makam Arabası', ne: 'Bir ay İstanbul Belediye Başkanı olmak', hedef: 1 },
  { id: 'bogaz', ad: 'Boğaz’ın Efendisi', ne: 'Bütün Boğaz semtleri aynı anda', hedef: BOGAZ.length },
];
export type Rozet = { id: RozetId; /** kazanıldığı an (yoksa kazanılmadı) */ zaman: string | null; /** şimdiye kadarki en iyi */ enIyi: number; hedef: number };

export function rozetleriHesapla(g: Girdi, d: Pick<Durum, 'olaylar'>): Record<Taraf, Rozet[]> {
  const s = Object.fromEntries(TARAFLAR.map((t) => [t, Object.fromEntries(ROZETLER.map((r) => [r.id, { id: r.id, zaman: null, enIyi: 0, hedef: r.hedef }]))])) as unknown as Record<Taraf, Record<RozetId, Rozet>>;
  const yaz = (t: Taraf, id: RozetId, n: number, zaman: string) => { const r = s[t][id]; if (n > r.enIyi) r.enIyi = Math.min(n, id === 'buyuk-final' ? 170 : r.hedef); if (n >= r.hedef && (r.zaman === null || an(zaman) < an(r.zaman))) r.zaman = zaman; };

  // —— dart kaydından (oyunun başlamasından önceki maçlar da)
  const dokumler = new Map<number, Hamle[]>();
  for (const h of g.hamleler) if (h.tur === 'dokum') { const b = an(h.baslangic); if (Number.isFinite(b)) dokumler.set(b, [...(dokumler.get(b) ?? []), h]); }
  const seri = new Map<string, Record<Taraf, number>>();
  for (const m of g.maclar.filter((x) => !x.silindi).sort((a, b) => an(a.bitis) - an(b.bitis))) {
    const kisi = [null, taraf(m.oyuncu1), taraf(m.oyuncu2)] as (Taraf | null)[], k = taraf(m.kazanan);
    if (k) {
      const [ben, o] = kisi[1] === k ? [m.skor1, m.skor2] : [m.skor2, m.skor1], ben1 = kisi[1] === k ? 1 : 2, l = m.oyunlar ?? [];
      if (ben >= 5 && o === 0) yaz(k, 'supurge', 5, m.bitis); else yaz(k, 'supurge', Math.max(0, 4 - o), m.bitis);
      if (l.length === m.skor1 + m.skor2 && l.length) { let y = 0; while (y < l.length && l[y] !== ben1) y++; yaz(k, 'geri-donus', y, m.bitis); }
      if (m.seriId && kisi[1] && kisi[2]) { const x = seri.get(m.seriId) ?? { ferhat: 0, volkan: 0 }; x[k]++; seri.set(m.seriId, x); yaz(k, 'seri', x[k], m.bitis); }
    }
    const dk = dokumler.has(an(m.baslangic)) ? macDokumu(m, dokumler.get(an(m.baslangic))!)?.d : null;
    if (!dk) continue;
    const yuz = [0, 0, 0]; for (const [i, j, x] of dk.ozel) { const t = kisi[dk.oyunlar[i].turlar[j][0]]; if (t) yaz(t, x === 't' ? 'uc-triple' : 'uc-double', 1, m.bitis); }
    for (const oy of dk.oyunlar) {
      for (const [n, p] of oy.turlar) { const t = kisi[n]; if (!t) continue; if (p === 180) { yuz[n]++; yaz(t, 'uc-triple', 1, m.bitis); } else if (p === 170) yaz(t, 'big-fish', 1, m.bitis); yaz(t, 'havai-fisek', p, m.bitis); }
      const t = kisi[oy.kazanan]; if (!t) continue; yaz(t, 'buyuk-final', oy.bitis, m.bitis); if (oy.ok === 1) yaz(t, 'tek-ok', 1, m.bitis);
    }
    for (const n of [1, 2]) if (kisi[n] && yuz[n]) yaz(kisi[n]!, 'demir-kol', yuz[n], m.bitis);
  }

  // —— şehirden: sahiplik sırayla izlenir
  const semt = new Map(SEMTLER.map((x) => [x.id, x])), bogaz = new Set(BOGAZ), say = () => ({ bogaz: 0, ada: 0, fatih: 0, anadolu: 0, avrupa: 0 });
  const elde: Record<Taraf, ReturnType<typeof say>> = { ferhat: say(), volkan: say() }, duello = { ferhat: 0, volkan: 0 }, yapi = new Map<string, Taraf>();
  const ekle = (id: string, t: Taraf, n: 1 | -1) => { const x = semt.get(id); if (!x) return; const e = elde[t]; if (bogaz.has(id)) e.bogaz += n; if (x.ilce === 'Adalar') e.ada += n; if (x.ilce === 'Fatih') e.fatih += n; e[yaka(x.ilce)] += n; };
  for (const o of d.olaylar) {
    const kim = new Set<Taraf>(); for (const [id, y, e] of o.s ?? []) { if (e) ekle(id, e, -1); if (y) { ekle(id, y, 1); kim.add(y); } }
    if (o.tur === 'otel-duello' || (o.tur === 'ozel-leg' && o.ne === 'sinir')) yaz(o.kazanan, 'gozu-kara', ++duello[o.kazanan], o.zaman);
    else if (o.tur === 'simge' || o.tur === 'buyuk-mac') { yapi.set(o.tur === 'simge' ? o.simge : o.yapi, o.kim); yaz(o.kim, 'kartpostal', [...yapi.values()].filter((t) => t === o.kim).length, o.zaman); }
    else if (o.tur === 'baskan' && o.kim) yaz(o.kim, 'baskan', 1, o.zaman);
    for (const t of kim) { const e = elde[t]; yaz(t, 'bogaz', e.bogaz, o.zaman); yaz(t, 'adali', e.ada, o.zaman); yaz(t, 'surici', e.fatih, o.zaman); yaz(t, 'iki-yaka', Math.min(e.anadolu, e.avrupa), o.zaman); }
  }
  return Object.fromEntries(TARAFLAR.map((t) => [t, ROZETLER.map((r) => s[t][r.id])])) as Record<Taraf, Rozet[]>;
}
