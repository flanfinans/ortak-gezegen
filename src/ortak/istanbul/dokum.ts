/**
 * Maç dökümü: canlı ekranda girilen atış turlarının kısa kaydı. Kart çekme, maç başı anlaşmaları, atış ödülleri ve rozetler yalnız buradan
 * hesaplanır; döküm dart kaydındaki oyun sırasıyla (`oyunlar`) tutmuyorsa hiç yok sayılır. Python karşılığı aynı dosyada
 * (ev-sahibi/istanbul_kurallar.py); ikisi birlikte değişir.
 */
/** Eski sürümün maç içi fırsatları: eski dökümler okunabilsin diye durur, artık bir şey yapmaz */
export type Firsat =
  /** o: hangi oyun için (0'dan) · a: Ferhat'ın, b: Volkan'ın ortaya koyduğu otelin semti */
  | { o: number; t: 'duello'; a: string; b: string }
  | { o: number; t: 'kira' };
/** Tek leg için otel düellosu · k: teklif eden · o: leg (0–4) · a: istenen semt · b: karşılığında verilen semt (null: otelin fiyatı kadar akçe) · r: 1 itiraz edildi, 2 kartla reddedildi */
export type Teklif = { k: 'ferhat' | 'volkan'; o: number; a: string; b: string | null; r?: 1 | 2 };
/** Maç başı anlaşmaları (yeni sürümün işareti; yoksa bölüm 5 ve 7d–7f ödülleri işlemez) · y: iki tarafın kabul ettiği Büyük Maç yapısı · i: özel leg'in sınır düellosuna itiraz edildi */
export type MacBasi = { y?: string; i?: 1; t?: Teklif[] };
/** Özel atış: [leg, legdeki kaçıncı tur (0'dan), d: üç double · t: üç triple]. 170 (Big Fish) ve 180 puandan bilinir, yazılmaz */
export type OzelAtis = [number, number, 'd' | 't'];
export type Dokum = {
  /** biçim sürümü */ s: 1;
  /** başlangıç puanı */ p: number;
  /** oyunlar: [başlayan (1|2), bitiren turda atılan ok (1–3), sırayla tur puanları…] (patlayan tur 0) */
  l: number[][];
  /** maç başı anlaşmaları */
  m?: MacBasi;
  /** sırası elle çevrilen yerler: [leg, bu turdan önce] */
  d?: [number, number][];
  /** özel atışlar */
  x?: OzelAtis[];
  /** bitiren oku kesin bilinmeyen leg'ler (0'dan): üçüncü ok sayıldı, ortalama yaklaşıktır. Kurallara girmez, denetlenmez */
  y?: number[];
  /** eski sürüm: iki tarafın da kabul ettiği fırsatlar */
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
const UCLU = (l: number[]) => new Set(l.flatMap((a) => l.flatMap((b) => l.map((c) => a + b + c))));
/** Üç oku da double / triple olarak atılabilen tur puanları */
export const UC_DOUBLE = UCLU(CIFT), UC_TRIPLE = UCLU(TEK.slice(0, 20).map((n) => n * 3));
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

export type AcikDokum = { oyunlar: DokumOyun[]; firsatlar: Firsat[]; izleyici: { ferhat: number; volkan: number }; bas: MacBasi | null; ozel: OzelAtis[] };
/** Maç başı anlaşmasının biçimi; bozuksa null */
export function macBasiAc(v: unknown): MacBasi | null {
  const m = v as MacBasi | null; if (!m || typeof m !== 'object' || Array.isArray(m)) return null; const y: MacBasi = {};
  if (m.y !== undefined) { if (typeof m.y !== 'string' || !SEMT.test(m.y)) return null; y.y = m.y; }
  if (m.i !== undefined) { if (m.i !== 1) return null; y.i = 1; }
  if (m.t !== undefined) {
    if (!Array.isArray(m.t) || m.t.length > 8) return null; y.t = [];
    for (const t of m.t) {
      if (!t || typeof t !== 'object' || (t.k !== 'ferhat' && t.k !== 'volkan') || !tam(t.o, 0, 4) || typeof t.a !== 'string' || !SEMT.test(t.a) || (t.b !== null && (typeof t.b !== 'string' || !SEMT.test(t.b))) || (t.r !== undefined && t.r !== 1 && t.r !== 2)) return null;
      y.t.push({ k: t.k, o: t.o, a: t.a, b: t.b, ...(t.r ? { r: t.r } : {}) });
    }
  }
  return y;
}
/** Dökümü denetleyip açar; tutarsızsa null */
export function dokumAc(v: unknown): AcikDokum | null {
  const d = v as Dokum | null;
  if (!d || typeof d !== 'object' || d.s !== 1 || !tam(d.p, 101, 1001) || !Array.isArray(d.l) || d.l.length < 1 || d.l.length > 9) return null;
  const oyunlar: DokumOyun[] = [], cevir = new Set<number>();
  if (d.d !== undefined) { if (!Array.isArray(d.d) || d.d.length > 60) return null; for (const c of d.d) { if (!Array.isArray(c) || c.length !== 2 || !tam(c[0], 0, d.l.length - 1) || !tam(c[1], 0, 200)) return null; const n = c[0] * 1000 + c[1]; if (cevir.has(n)) return null; cevir.add(n); } }
  for (const [no, l] of d.l.entries()) {
    if (!Array.isArray(l) || l.length < 3 || l.length > 202 || !tam(l[0], 1, 2) || !tam(l[1], 1, 3)) return null;
    const kalan = [0, d.p, d.p], turlar: [1 | 2, number][] = [];
    let k = l[0] as 1 | 2;
    for (let i = 2; i < l.length; i++) {
      const p = l[i], son = i === l.length - 1;
      if (!tam(p, 0, 180) || !TUR_PUANLARI.has(p)) return null;
      if (cevir.has(no * 1000 + i - 2)) k = (3 - k) as 1 | 2;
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
  const bas = d.m === undefined ? null : macBasiAc(d.m); if (d.m !== undefined && !bas) return null;
  const ozel: OzelAtis[] = [];
  if (d.x !== undefined) {
    if (!Array.isArray(d.x) || d.x.length > 200) return null; const gor = new Set<number>();
    for (const x of d.x) {
      if (!Array.isArray(x) || x.length !== 3 || !tam(x[0], 0, oyunlar.length - 1) || (x[2] !== 'd' && x[2] !== 't')) return null; const o = oyunlar[x[0]];
      if (!tam(x[1], 0, o.turlar.length - 1) || gor.has(x[0] * 1000 + x[1]) || !(x[2] === 'd' ? UC_DOUBLE : UC_TRIPLE).has(o.turlar[x[1]][1]) || (x[1] === o.turlar.length - 1 && o.ok < 3)) return null;
      gor.add(x[0] * 1000 + x[1]); ozel.push([x[0], x[1], x[2]]);
    }
  }
  return { oyunlar, firsatlar, izleyici: i ? { ferhat: i.ferhat, volkan: i.volkan } : { ferhat: 0, volkan: 0 }, bas, ozel };
}

/** Bitiren oku kesin bilinmeyen leg'ler; bozuksa boş */
export const yaklasikLegler = (v: unknown): number[] => { const y = (v as Dokum | null)?.y; return Array.isArray(y) ? [...new Set(y.filter((o) => tam(o, 0, 8)))].sort((a, b) => a - b) : []; };
/** Yazıdan 32 bit sayı (FNV-1a + son karıştırma); tarayıcı ve Python'da aynı */
export function karma32(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ (s.charCodeAt(i) & 255), 0x01000193);
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return h >>> 0;
}
