/**
 * Gerçek İstanbul havası: toplama betiğinin yazdığı saatlik satırlardan o anki görünüm.
 * Oyunun parasına etkisi yoktur (etki yalnız kayda geçen şehir olayından gelir); burada yalnız görüntü var.
 */
/** Bir saat: t (ms), bulut 0–100, yağmur mm, kar cm (o saat yağan), yerde kar cm, görüş m, rüzgâr km/sa, yön (nereden, derece), sıcaklık °C */
export type HavaSaat = { t: number; bulut: number; yagmur: number; kar: number; yerdeKar: number; gorus: number; ruzgar: number; yon: number; derece: number };
export type HavaDTO = { kaynak: string; alinma: number; saatler: HavaSaat[] };
/** Görüntü katsayıları, hepsi 0–1; yon: rüzgârın geldiği yön (derece) */
export type Hava = { bulut: number; yagmur: number; kar: number; ortu: number; sis: number; ruzgar: number; yon: number };
export const ACIK_HAVA: Hava = { bulut: 0.35, yagmur: 0, kar: 0, ortu: 0, sis: 0, ruzgar: 0.15, yon: 45 };
const SAAT = 3600_000, ALAN: [keyof HavaSaat, number, number][] = [['t', 0, 4e12], ['bulut', 0, 100], ['yagmur', 0, 200], ['kar', 0, 100], ['yerdeKar', 0, 500], ['gorus', 0, 200000], ['ruzgar', 0, 300], ['yon', 0, 360], ['derece', -40, 60]];
const kis = (v: number) => Math.min(1, Math.max(0, v));

/** Dışarıdan gelen satırı ayıklar: sayılar sınırların içinde değilse hepsi reddedilir */
export function havaDenetle(x: unknown): HavaDTO | null {
  const h = x as HavaDTO; if (!h || typeof h !== 'object' || !Array.isArray(h.saatler) || !h.saatler.length || h.saatler.length > 100) return null;
  const saatler: HavaSaat[] = [];
  for (const s of h.saatler) { const y = {} as HavaSaat; if (!s || typeof s !== 'object') return null; for (const [a, en, cok] of ALAN) { const v = (s as HavaSaat)[a]; if (typeof v !== 'number' || !Number.isFinite(v) || v < en || v > cok) return null; y[a] = v; } if (saatler.length && y.t <= saatler[saatler.length - 1].t) return null; saatler.push(y); }
  return { kaynak: String(h.kaynak ?? '').slice(0, 60), alinma: Number(h.alinma) || 0, saatler };
}

/** O ana denk gelen saat (iki saat arası yumuşak geçer); elde o ana ait satır yoksa null */
export function havaSaati(h: HavaDTO | null | undefined, an: number): HavaSaat | null {
  const l = h?.saatler; if (!l?.length || an < l[0].t - SAAT || an > l[l.length - 1].t + 2 * SAAT) return null;
  let i = 0; while (i + 1 < l.length && l[i + 1].t <= an) i++;
  const a = l[i], b = l[Math.min(l.length - 1, i + 1)], u = b.t > a.t ? kis((an - a.t) / (b.t - a.t)) : 0, k = (x: number, y: number) => x + (y - x) * u, dy = ((b.yon - a.yon + 540) % 360) - 180;
  return { t: an, bulut: k(a.bulut, b.bulut), yagmur: k(a.yagmur, b.yagmur), kar: k(a.kar, b.kar), yerdeKar: k(a.yerdeKar, b.yerdeKar), gorus: k(a.gorus, b.gorus), ruzgar: k(a.ruzgar, b.ruzgar), yon: (a.yon + dy * u + 360) % 360, derece: k(a.derece, b.derece) };
}
/** Ölçümden görüntüye. Sis hafif tutulur: binalar her havada seçilir. */
export function havaGorunumu(s: HavaSaat): Hava {
  return { bulut: kis(s.bulut / 100), yagmur: s.yagmur < 0.05 ? 0 : kis(0.22 + s.yagmur / 5), kar: s.kar < 0.02 ? 0 : kis(0.3 + s.kar / 2), ortu: kis(s.yerdeKar / 6), sis: kis((6000 - s.gorus) / 5600), ruzgar: kis(s.ruzgar / 62), yon: s.yon };
}
/** Haritadaki hava ile kutudaki yazı tek yerden çıkar: sahnede kar varsa yazı da kar der. kaynak: verinin geldiği yer */
export type SahneHavasi = { gorunum: Hava; yazi: string; alt: string };
export function sahneHavasi(saat: HavaSaat | null, kaynak: string, acik: boolean, zorla: 'kar' | null = null): SahneHavasi | null {
  if (zorla === 'kar') { const s: HavaSaat = { t: saat?.t ?? 0, bulut: 100, yagmur: 0, kar: 0.9, yerdeKar: 5.4, gorus: 5160, ruzgar: 18, yon: 20, derece: Math.min(-1, saat?.derece ?? -1) }; return { gorunum: havaGorunumu(s), yazi: havaSozu(s), alt: 'Deneme: kar açık' }; }
  if (!saat) return null;
  return acik ? { gorunum: havaGorunumu(saat), yazi: havaSozu(saat), alt: `Hava: ${kaynak}` } : { gorunum: ACIK_HAVA, yazi: 'Açık hava', alt: `Gerçekte ${havaSozu(saat)}` };
}
export function havaSozu(s: HavaSaat): string {
  const y = s.kar >= 0.02 ? (s.kar > 1 ? 'yoğun kar' : 'kar yağışlı') : s.yagmur >= 0.05 ? (s.yagmur > 4 ? 'kuvvetli yağmur' : s.yagmur < 0.5 ? 'hafif yağmur' : 'yağmurlu') : s.gorus < 1500 ? 'sisli' : s.gorus < 4000 ? 'puslu' : s.bulut > 80 ? 'kapalı' : s.bulut > 35 ? 'parçalı bulutlu' : 'açık';
  return `${Math.round(s.derece)}° ${y}${s.ruzgar > 40 ? (s.yon > 125 && s.yon < 250 ? ', lodos' : s.yon < 80 || s.yon > 325 ? ', poyraz' : ', rüzgârlı') : ''}`;
}
