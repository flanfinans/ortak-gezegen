/**
 * Canlı maç: ortak olay biçimi ve ondan hesaplanan skor. Skor nereden gelirse gelsin (elle giriş, simülatör, ileride başka bir
 * kaynak) yalnız bu olayları üretir; ekran, izleyici sayfası ve sunucu aynı işlevle okur. Ekrana ve ağa bağlı kod içermez.
 */
import { TUR_PUANLARI, dokumAc, enAzOk, karma32, type Dokum, type Firsat } from './dokum';
import { ORANLAR, SEMTLER, an, anlikDuelloUygun, kapmaSiniri, taraf, type Durum, type Oranlar, type SemtTanim } from './kurallar';

export const MAC_HEDEF = 5, SERI_HEDEF_MAC = 5, BASLANGIC_PUANI = 501;
export type No = 1 | 2;
export type MacOlayi =
  | { tur: 'mac-basladi'; zaman: number; oyuncular: [string, string]; baslayan: No; puan: number }
  /** bir atış turu (3 ok); oklar varsa "T20", "D16", "25", "BULL", "0" biçiminde */
  | { tur: 'atis'; zaman: number; oyuncu: No; puan: number; oklar?: string[] }
  /** ok: turun kaçıncı okunda bitti */
  | { tur: 'oyun-bitti'; zaman: number; oyuncu: No; ok: 1 | 2 | 3 }
  | { tur: 'mac-bitti'; zaman: number; oyuncu: No }
  /** son atış turunu geri alır */
  | { tur: 'duzeltme'; zaman: number }
  /** kendiliğinden başlar (kaynaktan değil, maç ekranından gelir); ilk oktan önceki itiraz onu siler */
  | { tur: 'firsat'; zaman: number; firsat: Firsat }
  | { tur: 'itiraz'; zaman: number };

export type Istatistik = { puan: number; ok: number; yuz: number; yuzKirk: number; yuzSeksen: number; bitisler: number[]; tekOk: number };
export type Oyun = { baslayan: No; ok: 0 | 1 | 2 | 3; turlar: [No, number][]; kazanan: No | null };
export type MacDurumu = {
  basladi: boolean; baslangic: number; bitis: number; oyuncular: [string, string]; puan: number;
  /** [_, oyuncu1, oyuncu2] */ kalan: [number, number, number]; skor: [number, number, number];
  sira: No; oyunlar: Oyun[]; /** bitiren tur girildi, kaçıncı okla bittiği bekleniyor */ bekleyen: { oyuncu: No; puan: number; enAz: 1 | 2 | 3 } | null;
  kazanan: No | null; ist: [Istatistik, Istatistik, Istatistik]; sonAtis: { oyuncu: No; puan: number; patladi: boolean; oklar?: string[]; no: number } | null; firsatlar: Firsat[];
};
/** Süren oyunda ilk ok atılmadan itiraz edilebilecek düello */
export function acikDuello(d: MacDurumu): Extract<Firsat, { t: 'duello' }> | null { const f = d.firsatlar.at(-1); return f?.t === 'duello' && !d.kazanan && f.o === d.oyunlar.length - 1 && !d.oyunlar[f.o].turlar.length ? f : null; }
export const digerNo = (n: No) => (3 - n) as No;
const bosIst = (): Istatistik => ({ puan: 0, ok: 0, yuz: 0, yuzKirk: 0, yuzSeksen: 0, bitisler: [], tekOk: 0 });
/** Düzeltmeler uygulanmış olay listesi */
export function etkinOlaylar(l: readonly MacOlayi[]): MacOlayi[] {
  const y: MacOlayi[] = [];
  for (const o of l) {
    if (o.tur === 'itiraz') { if (y[y.length - 1]?.tur === 'firsat') y.pop(); continue; }
    if (o.tur !== 'duzeltme') { y.push(o); continue; }
    while (y.length && y[y.length - 1].tur !== 'mac-basladi') if (y.pop()!.tur === 'atis') break;
  }
  return y;
}
/** Bu puan şu kalana yazılırsa ne olur */
export const turSonucu = (kalan: number, p: number): 'gecersiz' | 'patladi' | 'bitti' | 'surer' =>
  (!Number.isInteger(p) || p < 0 || p > 180 || !TUR_PUANLARI.has(p) ? 'gecersiz' : kalan - p < 0 || kalan - p === 1 || (kalan === p && !enAzOk(p)) ? 'patladi' : kalan === p ? 'bitti' : 'surer');

export function macHesapla(l: readonly MacOlayi[]): MacDurumu {
  const d: MacDurumu = { basladi: false, baslangic: 0, bitis: 0, oyuncular: ['', ''], puan: BASLANGIC_PUANI, kalan: [0, 0, 0], skor: [0, 0, 0], sira: 1, oyunlar: [], bekleyen: null, kazanan: null, ist: [bosIst(), bosIst(), bosIst()], sonAtis: null, firsatlar: [] };
  let ilk: No = 1, atisNo = 0;
  const yeniOyun = () => { const b = d.oyunlar.length % 2 ? digerNo(ilk) : ilk; d.oyunlar.push({ baslayan: b, ok: 0, turlar: [], kazanan: null }); d.sira = b; d.kalan = [0, d.puan, d.puan]; };
  for (const o of etkinOlaylar(l)) {
    if (o.tur === 'mac-basladi') { if (d.basladi) continue; d.basladi = true; d.baslangic = o.zaman; d.oyuncular = [o.oyuncular[0], o.oyuncular[1]]; d.puan = o.puan; ilk = o.baslayan; yeniOyun(); continue; }
    if (!d.basladi || d.kazanan) continue;
    const oy = d.oyunlar[d.oyunlar.length - 1];
    if (o.tur === 'atis') {
      if (d.bekleyen || o.oyuncu !== d.sira) continue;
      const s = turSonucu(d.kalan[o.oyuncu], o.puan); if (s === 'gecersiz') continue;
      const p = s === 'patladi' ? 0 : o.puan, i = d.ist[o.oyuncu]; oy.turlar.push([o.oyuncu, p]); d.kalan[o.oyuncu] -= p; i.puan += p; i.ok += 3;
      if (p === 180) i.yuzSeksen++; else if (p >= 140) i.yuzKirk++; else if (p >= 100) i.yuz++;
      d.sonAtis = { oyuncu: o.oyuncu, puan: p, patladi: s === 'patladi', no: ++atisNo, ...(o.oklar ? { oklar: o.oklar } : {}) };
      if (s === 'bitti') d.bekleyen = { oyuncu: o.oyuncu, puan: p, enAz: enAzOk(p) as 1 | 2 | 3 }; else d.sira = digerNo(o.oyuncu);
    } else if (o.tur === 'oyun-bitti') {
      const b = d.bekleyen; if (!b || b.oyuncu !== o.oyuncu || o.ok < b.enAz || o.ok > 3) continue;
      oy.ok = o.ok; oy.kazanan = b.oyuncu; const i = d.ist[b.oyuncu]; i.ok -= 3 - o.ok; i.bitisler.push(b.puan); if (o.ok === 1) i.tekOk++;
      d.bekleyen = null; if (++d.skor[b.oyuncu] >= MAC_HEDEF) { d.kazanan = b.oyuncu; d.bitis = o.zaman; } else yeniOyun();
    } else if (o.tur === 'firsat') { if (o.firsat.o === d.oyunlar.length - 1 && !d.bekleyen) d.firsatlar.push(o.firsat); }
  }
  return d;
}
/** Üç ok ortalaması */
export const ortalama = (i: Istatistik) => (i.ok ? (i.puan / i.ok) * 3 : 0);
/** Kayda gidecek döküm (yalnız biten oyunlar) */
export function dokumYap(d: MacDurumu): Dokum {
  const l = d.oyunlar.filter((o) => o.kazanan).map((o) => [o.baslayan, o.ok, ...o.turlar.map((t) => t[1])]);
  return { s: 1, p: d.puan, l, ...(d.firsatlar.length ? { f: d.firsatlar } : {}) };
}
/** Biten maçın dart kaydı ('dart-mac' işleminin alanları; maç değeri dışında) */
export function macKaydi(d: MacDurumu) {
  if (!d.kazanan) return null;
  return { oyuncu1: d.oyuncular[0], oyuncu2: d.oyuncular[1], skor1: d.skor[1], skor2: d.skor[2], oyunlar: d.oyunlar.map((o) => o.kazanan!) as No[], baslangic: new Date(d.baslangic).toISOString(), bitis: new Date(d.bitis).toISOString(), planlananBitis: null };
}
export const dokumTutarli = (d: MacDurumu) => !!dokumAc(dokumYap(d));

// ---------------------------------------------------------------- bitiriş önerisi
const YOL: Record<number, string> = Object.fromEntries((
  '170 T20 T20 BULL,167 T20 T19 BULL,164 T20 T18 BULL,161 T20 T17 BULL,160 T20 T20 D20,158 T20 T20 D19,157 T20 T19 D20,156 T20 T20 D18,155 T20 T19 D19,154 T20 T18 D20,153 T20 T19 D18,152 T20 T20 D16,151 T20 T17 D20,150 T20 T18 D18,149 T20 T19 D16,148 T20 T20 D14,147 T20 T17 D18,146 T20 T18 D16,145 T20 T19 D14,144 T20 T20 D12,143 T20 T17 D16,142 T20 T14 D20,141 T20 T19 D12,140 T20 T20 D10,139 T20 T13 D20,138 T20 T18 D12,137 T20 T19 D10,136 T20 T20 D8,135 T20 T17 D12,134 T20 T14 D16,133 T20 T19 D8,132 T20 T16 D12,131 T20 T13 D16,130 T20 T20 D5,129 T19 T16 D12,128 T18 T14 D16,127 T20 T17 D8,126 T19 T19 D6,125 T20 T19 D4,124 T20 T16 D8,123 T19 T16 D9,122 T18 T18 D7,121 T20 T11 D14,120 T20 20 D20,119 T19 T12 D13,118 T20 18 D20,117 T20 17 D20,116 T20 16 D20,115 T20 15 D20,114 T20 14 D20,113 T20 13 D20,112 T20 20 D16,111 T20 19 D16,110 T20 18 D16,109 T20 17 D16,108 T20 16 D16,107 T19 18 D16,106 T20 14 D16,105 T20 13 D16,104 T18 18 D16,103 T19 14 D16,102 T20 10 D16,101 T17 18 D16,'
  + '100 T20 D20,99 T19 10 D16,98 T20 D19,97 T19 D20,96 T20 D18,95 T19 D19,94 T18 D20,93 T19 D18,92 T20 D16,91 T17 D20,90 T18 D18,89 T19 D16,88 T20 D14,87 T17 D18,86 T18 D16,85 T15 D20,84 T20 D12,83 T17 D16,82 T14 D20,81 T19 D12,80 T20 D10,79 T13 D20,78 T18 D12,77 T19 D10,76 T20 D8,75 T17 D12,74 T14 D16,73 T19 D8,72 T16 D12,71 T13 D16,70 T18 D8,69 T19 D6,68 T20 D4,67 T17 D8,66 T10 D18,65 T19 D4,64 T16 D8,63 T13 D12,62 T10 D16,61 T15 D8,60 20 D20,59 19 D20,58 18 D20,57 17 D20,56 16 D20,55 15 D20,54 14 D20,53 13 D20,52 12 D20,51 11 D20,50 10 D20,49 9 D20,48 16 D16,47 15 D16,46 14 D16,45 13 D16,44 12 D16,43 11 D16,42 10 D16,41 9 D16,39 7 D16,37 5 D16,35 3 D16,33 1 D16,31 15 D8,29 13 D8,27 11 D8,25 9 D8,23 7 D8,21 5 D8,19 3 D8,17 1 D8,15 7 D4,13 5 D4,11 3 D4,9 1 D4,7 3 D2,5 1 D2,3 1 D1'
).split(',').map((s) => { const [k, ...y] = s.split(' '); return [k, y.join(' ')]; }));
/** Kalan puan için önerilen oklar (üç okla bitmiyorsa boş) */
export const bitisYolu = (kalan: number): string[] => (kalan >= 2 && kalan <= 40 && kalan % 2 === 0 ? [`D${kalan / 2}`] : (YOL[kalan]?.split(' ') ?? []));
export function okPuani(o: string) { return o === 'BULL' ? 50 : o === '0' ? 0 : o[0] === 'T' ? 3 * Number(o.slice(1)) : o[0] === 'D' ? 2 * Number(o.slice(1)) : Number(o); }

// ---------------------------------------------------------------- simülatör
const TAHTA = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
/** Bir ok: hedefe göre gerçekçi sapma. beceri 0 (acemi) – 1 (usta) */
export function okAt(hedef: string, beceri: number, r: () => number): string {
  if (hedef === 'BULL') { const q = r(), a = 0.08 + 0.3 * beceri; return q < a ? 'BULL' : q < a + 0.4 ? '25' : String(TAHTA[Math.floor(r() * 20)]); }
  const kat = hedef[0] === 'T' ? 3 : hedef[0] === 'D' ? 2 : 1, n = Number(kat > 1 ? hedef.slice(1) : hedef), i = TAHTA.indexOf(n), yan = () => TAHTA[(i + (r() < 0.5 ? 1 : 19)) % 20], q = r();
  if (kat === 1) return q < 0.78 + 0.18 * beceri ? String(n) : q < 0.98 ? String(yan()) : `T${n}`;
  if (kat === 3) { const a = 0.06 + 0.38 * beceri, b = a + 0.5; return q < a ? `T${n}` : q < b ? String(n) : q < b + (1 - b) * 0.16 ? `T${yan()}` : String(yan()); }
  const a = 0.12 + 0.38 * beceri; return q < a ? `D${n}` : q < a + (1 - a) * 0.42 ? '0' : q < a + (1 - a) * 0.84 ? String(n) : q < a + (1 - a) * 0.93 ? `D${yan()}` : String(yan());
}
/** Bir atış turu oynatır: oklar, puan (patlarsa 0) ve bitirdiyse kaçıncı ok */
export function simTur(kalan: number, beceri: number, r: () => number): { oklar: string[]; puan: number; ok: 0 | 1 | 2 | 3 } {
  const oklar: string[] = []; let k = kalan;
  for (let i = 0; i < 3; i++) {
    const elde = 3 - i, yol = bitisYolu(k), hedef = yol.length && yol.length <= elde ? yol[0] : k > 62 ? (k % 3 === 0 && k < 130 ? 'T19' : 'T20') : k > 41 ? String(Math.max(1, Math.min(20, k - 40))) : k % 2 ? String([7, 5, 3, 1].find((x) => x < k - 1) ?? 1) : `D${k / 2}`;
    const o = okAt(hedef, beceri, r); oklar.push(o); k -= okPuani(o);
    if (k === 0 && (o[0] === 'D' || o === 'BULL')) return { oklar, puan: kalan, ok: (i + 1) as 1 | 2 | 3 };
    if (k < 2) return { oklar, puan: 0, ok: 0 };
  }
  return { oklar, puan: kalan - k, ok: 0 };
}

// ---------------------------------------------------------------- maç içi fırsat önerisi
export type Oneri = { firsat: Firsat; /** kira riskinde geride olan */ geride?: No };
/** Yeni oyun başlarken önerilecek fırsat (yoksa null). gosterilen: bu maçta daha önce gösterilenlerin oyun sıraları */
export function firsatOner(m: MacDurumu, d: Pick<Durum, 'semtler'>, gosterilen: { o: number; t: string }[], semtler: SemtTanim[] = SEMTLER, o: Oranlar = ORANLAR): Oneri | null {
  const F = o.firsatlar, i = m.oyunlar.length - 1, [, a, b] = m.skor;
  if (!m.basladi || m.kazanan || m.bekleyen || i < 1 || m.oyunlar[i].turlar.length || gosterilen.length >= F.macBasinaEnFazla || gosterilen.some((g) => g.o === i)) return null;
  const t1 = taraf(m.oyuncular[0], o), t2 = taraf(m.oyuncular[1], o); if (!t1 || !t2 || t1 === t2) return null;
  if (a === b && F.duelloSkorlari.includes(a)) {
    const uygun = (t: 'ferhat' | 'volkan') => semtler.filter((s) => d.semtler[s.id]?.sahip === t && d.semtler[s.id].kapilan < kapmaSiniri(s, o)), f = uygun('ferhat'), v = uygun('volkan');
    for (let g = 5; g >= 1; g--) {
      const x = f.filter((s) => s.grup === g), y = v.filter((s) => s.grup === g); if (!x.length || !y.length) continue;
      const h = (k: string, n: number) => karma32(`${m.baslangic}|${i}|${k}`) % n, p = x[h('a', x.length)], q = y[h('b', y.length)];
      if (anlikDuelloUygun(d, p, q, o)) return { firsat: { o: i, t: 'duello', a: p.id, b: q.id } };
    }
    return null;
  }
  // Kira riski art arda iki oyunda sorulmaz; düelloya da yer kalsın diye en çok iki kez
  if (Math.abs(a - b) >= F.kiraFarki && !gosterilen.some((g) => g.o === i - 1) && gosterilen.filter((g) => g.t === 'kira').length < 2) return { firsat: { o: i, t: 'kira' }, geride: a < b ? 1 : 2 };
  return null;
}

// ---------------------------------------------------------------- kutlama düzeyi
export type Kutlama = 'yuz' | 'yuzkirk' | 'yuzseksen' | 'bitis' | 'mac' | null;
/** Yeni olayın kutlaması; önceki ve sonraki durumdan bulunur */
export function kutlamaBul(once: MacDurumu, sonra: MacDurumu): Kutlama {
  if (sonra.kazanan && !once.kazanan) return 'mac';
  const say = (d: MacDurumu, f: (i: Istatistik) => number) => f(d.ist[1]) + f(d.ist[2]);
  if (say(sonra, (i) => i.bitisler.filter((b) => b >= 100).length) > say(once, (i) => i.bitisler.filter((b) => b >= 100).length)) return 'bitis';
  if ((sonra.sonAtis?.no ?? 0) <= (once.sonAtis?.no ?? 0) || sonra.bekleyen) return null;
  const p = sonra.sonAtis!.puan; return p === 180 ? 'yuzseksen' : p >= 140 ? 'yuzkirk' : p >= 100 ? 'yuz' : null;
}
export const baslangicAni = (iso: string) => an(iso) / 1000;

// ---------------------------------------------------------------- yarım maçın saklanması (ev sahibinde en çok 20.000 karakter)
export type SaklananMac = { s: 1; b: number; z: number; ad: [string, string]; ba: No; p: number; k: string; /** tur puanı ≥ 0 · bitiren ok −1…−3 · kabul edilen fırsat */ e: (number | Firsat)[]; g: { o: number; t: string }[]; u: number };
export function macPaketle(l: readonly MacOlayi[], ek: { k: string; g: { o: number; t: string }[]; u: number }): SaklananMac | null {
  const e = etkinOlaylar(l), b = e.find((o) => o.tur === 'mac-basladi'); if (!b || b.tur !== 'mac-basladi') return null;
  let z = b.zaman; const y: (number | Firsat)[] = [];
  for (const o of e) { if (o.tur === 'atis') y.push(o.puan); else if (o.tur === 'oyun-bitti') { y.push(-o.ok); z = o.zaman; } else if (o.tur === 'firsat') y.push(o.firsat); }
  return { s: 1, b: b.zaman, z, ad: b.oyuncular, ba: b.baslayan, p: b.puan, k: ek.k, e: y, g: ek.g, u: ek.u };
}
/** Saklanan maçı olaylara açar; bozuksa null */
export function macAc(v: unknown): MacOlayi[] | null {
  const d = v as SaklananMac | null; if (!d || typeof d !== 'object' || d.s !== 1 || !Number.isFinite(d.b) || !Number.isFinite(d.z) || !Array.isArray(d.e) || d.e.length > 2000 || !Array.isArray(d.ad) || d.ad.length !== 2 || (d.ba !== 1 && d.ba !== 2)) return null;
  const l: MacOlayi[] = [{ tur: 'mac-basladi', zaman: d.b, oyuncular: [String(d.ad[0]), String(d.ad[1])], baslayan: d.ba, puan: Number(d.p) || BASLANGIC_PUANI }];
  for (const x of d.e) {
    if (typeof x === 'object' && x) { l.push({ tur: 'firsat', zaman: d.b, firsat: x }); continue; }
    if (typeof x !== 'number' || !Number.isInteger(x) || x < -3 || x > 180) return null; const m = macHesapla(l);
    if (x >= 0 && !Object.is(x, -0)) l.push({ tur: 'atis', zaman: d.b, oyuncu: m.sira, puan: x }); else if (m.bekleyen) l.push({ tur: 'oyun-bitti', zaman: d.z, oyuncu: m.bekleyen.oyuncu, ok: -x as 1 | 2 | 3 }); else return null;
  }
  return l;
}
