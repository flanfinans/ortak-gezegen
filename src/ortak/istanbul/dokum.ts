/**
 * Maç dökümü: canlı ekranda girilen atış turlarının kısa kaydı. Kart çekme, maç içi fırsat ve rozetler yalnız buradan
 * hesaplanır; döküm dart kaydındaki oyun sırasıyla (`oyunlar`) tutmuyorsa hiç yok sayılır. Python karşılığı aynı dosyada
 * (ev-sahibi/istanbul_kurallar.py); ikisi birlikte değişir.
 */
export type Firsat =
  /** o: hangi oyun için (0'dan) · a: Ferhat'ın, b: Volkan'ın ortaya koyduğu otelin semti */
  | { o: number; t: 'duello'; a: string; b: string }
  | { o: number; t: 'kira' };
export type Dokum = {
  /** biçim sürümü */ s: 1;
  /** başlangıç puanı */ p: number;
  /** oyunlar: [başlayan (1|2), bitiren turda atılan ok (1–3), sırayla tur puanları…] (patlayan tur 0) */
  l: number[][];
  /** iki tarafın da kabul ettiği fırsatlar */
  f?: Firsat[];
  /** izleyici seçimleri; istemciden gelen okunmaz, sunucu yazar */
  i?: { ferhat: number; volkan: number };
  /** taraftar adları (yalnız gösterim) */
  a?: { ferhat: string[]; volkan: string[] };
};

const TEK = [...Array.from({ length: 20 }, (_, i) => i + 1), 25];
const CIFT = TEK.map((n) => n * 2);
const OK = [...new Set([0, ...TEK, ...CIFT, ...TEK.slice(0, 20).map((n) => n * 3)])];
const IKI = new Set(OK.flatMap((a) => OK.map((b) => a + b)));
/** Üç okla atılabilen tur puanları */
export const TUR_PUANLARI = new Set([...IKI].flatMap((a) => OK.map((b) => a + b)));
/** Bu puanı çiftle bitirmek için gereken en az ok (0: üç okla bitmez) */
export function enAzOk(p: number): 0 | 1 | 2 | 3 {
  if (CIFT.includes(p)) return 1;
  if (CIFT.some((c) => p > c && OK.includes(p - c))) return 2;
  return CIFT.some((c) => p > c && IKI.has(p - c)) ? 3 : 0;
}

export type DokumOyun = {
  baslayan: 1 | 2; kazanan: 1 | 2; ok: 1 | 2 | 3; bitis: number;
  /** [oyuncu, puan] sırayla */ turlar: [1 | 2, number][];
};
const tam = (v: unknown, az: number, cok: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= az && v <= cok;
const SEMT = /^[a-z0-9-]{1,60}$/;

/** Dökümü denetleyip açar; tutarsızsa null */
export function dokumAc(v: unknown): { oyunlar: DokumOyun[]; firsatlar: Firsat[]; izleyici: { ferhat: number; volkan: number } } | null {
  const d = v as Dokum | null;
  if (!d || typeof d !== 'object' || d.s !== 1 || !tam(d.p, 101, 1001) || !Array.isArray(d.l) || d.l.length < 1 || d.l.length > 9) return null;
  const oyunlar: DokumOyun[] = [];
  for (const l of d.l) {
    if (!Array.isArray(l) || l.length < 3 || l.length > 202 || !tam(l[0], 1, 2) || !tam(l[1], 1, 3)) return null;
    const kalan = [0, d.p, d.p], turlar: [1 | 2, number][] = [];
    let k = l[0] as 1 | 2;
    for (let i = 2; i < l.length; i++) {
      const p = l[i], son = i === l.length - 1;
      if (!tam(p, 0, 180) || !TUR_PUANLARI.has(p)) return null;
      const y = kalan[k] - p;
      if (y < 0 || y === 1 || (y === 0) !== son) return null;
      if (son) { const n = enAzOk(p); if (!n || l[1] < n) return null; }
      kalan[k] = y; turlar.push([k, p]); k = (3 - k) as 1 | 2;
    }
    const [kazanan, bitis] = turlar[turlar.length - 1];
    oyunlar.push({ baslayan: l[0] as 1 | 2, kazanan, ok: l[1] as 1 | 2 | 3, bitis, turlar });
  }
  const firsatlar: Firsat[] = [];
  if (d.f !== undefined) {
    if (!Array.isArray(d.f) || d.f.length > 9) return null;
    for (const f of d.f) {
      if (!f || typeof f !== 'object' || !tam(f.o, 0, 8)) return null;
      if (f.t === 'duello') { if (typeof f.a !== 'string' || typeof f.b !== 'string' || !SEMT.test(f.a) || !SEMT.test(f.b)) return null; firsatlar.push({ o: f.o, t: 'duello', a: f.a, b: f.b }); }
      else if (f.t === 'kira') firsatlar.push({ o: f.o, t: 'kira' });
      else return null;
    }
  }
  const i = d.i;
  if (i !== undefined && (!i || typeof i !== 'object' || !tam(i.ferhat, 0, 9999) || !tam(i.volkan, 0, 9999))) return null;
  return { oyunlar, firsatlar, izleyici: i ? { ferhat: i.ferhat, volkan: i.volkan } : { ferhat: 0, volkan: 0 } };
}

/** Yazıdan 32 bit sayı (FNV-1a + son karıştırma); tarayıcı ve Python'da aynı */
export function karma32(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ (s.charCodeAt(i) & 255), 0x01000193);
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return h >>> 0;
}
