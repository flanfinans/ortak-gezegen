/**
 * Uydurma Autodarts maçı (yalnız deneme ve sınama): Autodarts sayfasına gelen maç durumunun biçiminde kareler üretir. Autodarts'a bağlanmaz.
 * Gerçekte nasıl olduğu ancak gerçek maçta belli olacak üç şey seçenektir, hepsi ayrı ayrı sınanır:
 *   dus: kalan puan her okla mı düşer, tur bitince mi · gecmis: "turns" bütün leg'i mi, yalnız süren turu mu taşır · patla: patlayan turda ne yazar
 */
import { bitisYolu, okAt, okPuani } from '../src/ortak/istanbul/mac';
import { HALKA, SAYI_SIRASI } from '../src/ortak/istanbul/nokta';

export type SahteSecenek = { dus?: boolean; gecmis?: boolean; patla?: 'bas' | 'eksi'; /** oyuncuların dizideki yeri her leg'de değişsin; 'atis': gerçekteki gibi, ilk sırada hep o leg'e başlayan */ yerDegis?: boolean | 'atis'; /** insanın gücü boş değil 0 gelsin */ guc0?: boolean; legArtar?: boolean; /** bilgisayar oyuncunun yeri */ bot?: 0 | 1; /** listede yalnız ilk oyuncu */ tek?: boolean; /** listede fazladan bir kişi */ cok?: boolean; /** oyunun türü; verilmezse X01 */ tur?: string; /** okların yeri hiç gelmesin */ yersiz?: boolean };
export type SahteOyuncu = { id: string; ad: string; /** hesabı yok; 'ev': "user" alanında onu ekleyenin hesabı yazıyor */ konuk?: boolean | 'ev' };
type Atis = { id: string; o: string; xy: { x: number; y: number }; giris: string }; type Tur = { id: string; p: 0 | 1; round: number; bas: number; oklar: Atis[] };
export type SahteLeg = { bas: 0 | 1; turlar: { p: 0 | 1; puan: number; oklar: string[] }[]; kazanan: 0 | 1 | null; ok: 0 | 1 | 2 | 3 };
const segment = (o: string) => o === '0' ? { name: 'Miss', number: 0, bed: 'Outside', multiplier: 0 } : o === 'BULL' ? { name: 'Bull', number: 25, bed: 'Double', multiplier: 2 } : o === '25' ? { name: '25', number: 25, bed: 'Single', multiplier: 1 } : o[0] === 'T' ? { name: o, number: +o.slice(1), bed: 'Triple', multiplier: 3 } : o[0] === 'D' ? { name: o, number: +o.slice(1), bed: 'Double', multiplier: 2 } : { name: `S${o}`, number: +o, bed: 'SingleOuter', multiplier: 1 };
/** Bölümün içinde bir yer, Autodarts ölçüsüyle (1 = çiftin dış kenarı, y yukarı) */
export function okYeri(o: string, r: () => number): { x: number; y: number } {
  const m = /^([DT]?)(\d+)$/.exec(o), n = m ? SAYI_SIRASI.indexOf(+m[2]) : -1, [r0, r1] = o === '0' ? [HALKA.c1 + 2, HALKA.c1 + 14] : o === 'BULL' ? [0.3, HALKA.bull] : n < 0 ? [HALKA.bull, HALKA.dis] : m![1] === 'T' ? [HALKA.uc0, HALKA.uc1] : m![1] === 'D' ? [HALKA.c0, HALKA.c1] : r() < 0.4 ? [HALKA.dis + 12, HALKA.uc0] : [HALKA.uc1, HALKA.c0];
  const R = (r0 + (r1 - r0) * (0.12 + 0.76 * r())) / 100, a = n < 0 ? r() * 2 * Math.PI : ((n + (r() - 0.5) * 0.86) * Math.PI) / 10; return { x: R * Math.sin(a), y: R * Math.cos(a) };
}
const topla = (l: readonly string[]) => l.reduce((a, o) => a + okPuani(o), 0);
const patlar = (bas: number, l: readonly string[]) => { const k = bas - topla(l), son = l.at(-1); return k < 0 || k === 1 || (k === 0 && !!son && son[0] !== 'D' && son !== 'BULL'); };

export class SahteAutodarts {
  legler: SahteLeg[] = []; /** yeni leg'de sıfırlanan */ private kapali: Tur[] = []; tur!: Tur; private no = 0; skor: [number, number] = [0, 0]; kazanan: 0 | 1 | null = null; bitti = false; hedef: number; private sifir = 0;
  constructor(private r: () => number, public id: string, private kisi: [SahteOyuncu, SahteOyuncu], private ilk: 0 | 1, private s: SahteSecenek = {}, hedef = 5) { this.hedef = hedef; this.legAc(); }
  private yerR = ((t: number) => () => { t = (t * 48271) % 2147483647; return t / 2147483647; })(4711); // okun yeri için ayrı sayaç: maçın kendisi değişmesin
  private kim() { return `t${++this.no}-${this.id.slice(0, 4)}`; }
  private legAc() { const b = ((this.legler.length + this.ilk) % 2) as 0 | 1; this.legler.push({ bas: b, turlar: [], kazanan: null, ok: 0 }); this.kapali = []; this.kazanan = null; this.tur = { id: this.kim(), p: b, round: 1, bas: 501, oklar: [] }; }
  get oklar() { return this.tur.oklar.map((x) => x.o); }
  get patladi() { return patlar(this.tur.bas, this.oklar); }
  get kalan(): [number, number] { const k: [number, number] = [501, 501]; for (const t of this.kapali) if (!patlar(t.bas, t.oklar.map((x) => x.o))) k[t.p] -= topla(t.oklar.map((x) => x.o)); return k; }
  /** tur doldu: oklar tahtadan çekilmeyi bekliyor */
  get dolu() { return this.kazanan !== null || this.patladi || this.tur.oklar.length === 3; }
  /** Bir ok. Verilmezse beceriye göre atar */
  at(o?: string, beceri = 0.5) {
    if (this.dolu) return; const k = this.tur.bas - topla(this.oklar), yol = bitisYolu(k), hedef = yol.length && yol.length <= 3 - this.tur.oklar.length ? yol[0] : k > 62 ? 'T20' : k > 41 ? String(Math.min(20, k - 40)) : k % 2 ? '1' : `D${Math.max(1, k / 2)}`;
    const x = o ?? okAt(hedef, beceri, this.r); this.tur.oklar.push({ id: this.kim(), o: x, xy: okYeri(x, this.yerR), giris: 'detected' }); this.bitisBak();
  }
  private bitisBak() { const son = this.oklar.at(-1), b = this.tur.bas - topla(this.oklar) === 0 && !!son && (son[0] === 'D' || son === 'BULL'); this.kazanan = b ? this.tur.p : null; }
  /** Oklar çekildi: tur kapanır; leg bittiyse sıradaki leg */
  cek() {
    if (this.bitti) return; const l = this.legler.at(-1)!, o = this.oklar, p = this.tur.p; if (this.kazanan !== null) { l.turlar.push({ p, puan: this.tur.bas, oklar: o }); l.kazanan = p; l.ok = o.length as 1 | 2 | 3; this.skor[p]++; if (this.skor[p] >= this.hedef) { this.bitti = true; return; } this.legAc(); return; }
    l.turlar.push({ p, puan: this.patladi ? 0 : topla(o), oklar: o }); this.kapali.push(this.tur); const y = (1 - p) as 0 | 1; this.tur = { id: this.kim(), p: y, round: y === l.bas ? this.tur.round + 1 : this.tur.round, bas: this.kalan[y], oklar: [] };
  }
  /** Süren turda i. oku değiştirir (okun kimliği aynı kalır) */
  duzelt(i: number, o: string) { const t = this.tur.oklar[i]; if (!t || this.bitti) return false; const e = t.o; t.o = o; t.giris = 'corrected_lens'; /* konum eski yerinde kalır */ for (let n = 1; n < this.tur.oklar.length; n++) if (patlar(this.tur.bas, this.oklar.slice(0, n)) || this.tur.bas - topla(this.oklar.slice(0, n)) === 0) { t.o = e; t.giris = 'detected'; return false; } this.bitisBak(); return true; }
  /** Bir önceki tura dönülür: o turun okları yeniden süren tur olur */
  geri() { if (this.bitti || this.kazanan !== null) return false; const e = this.kapali.pop(); if (!e) return false; this.legler.at(-1)!.turlar.pop(); this.tur = e; this.bitisBak(); return true; }
  /** Ok eksik kaldı, tur elle geçildi */
  gec() { this.cek(); }
  /** Autodarts'ın yolladığı durum. Bizim okumadığımız alanlar da (bilerek) vardır: eklenti onları hiçbir yere taşımamalı */
  durum() {
    const yer: [number, number] = (this.s.yerDegis === 'atis' ? this.legler.at(-1)!.bas === 1 : this.s.yerDegis && this.legler.length % 2 === 0) ? [1, 0] : [0, 1], sira = <T,>(f: (i: 0 | 1) => T) => [f(yer[0] as 0 | 1), f(yer[1] as 0 | 1)], at = (i: number) => yer.indexOf(i), t = this.tur, k = this.kalan, canli = this.patladi ? (this.s.patla === 'eksi' ? t.bas - topla(this.oklar) : t.bas) : this.s.dus === false && this.kazanan === null ? t.bas : t.bas - topla(this.oklar);
    const turDto = (x: Tur) => { const o = x.oklar.map((q) => q.o), b = patlar(x.bas, o); return { id: x.id, createdAt: '2026-01-01T00:00:00Z', round: x.round, turn: x.p, playerId: `${this.id}-p${x.p}`, score: x.bas - (b ? 0 : topla(o)), points: b ? 0 : topla(o), busted: b, throws: x.oklar.map((q, i) => ({ id: q.id, throw: i, createdAt: '2026-01-01T00:00:00Z', segment: segment(q.o), ...(this.s.yersiz ? {} : { coords: q.xy }), entry: q.giris, marks: null })) }; };
    const artar = this.kazanan !== null && (this.s.legArtar || this.bitti) ? 1 : 0;
    return {
      id: this.id, createdAt: '2026-01-01T00:00:00Z', type: 'Lobby', variant: this.s.tur ?? 'X01', settings: { baseScore: 501, inMode: 'Straight', outMode: 'Double', bullMode: '25/50' }, host: { id: 'gizli-ev-sahibi', name: 'x', email: 'gizli@ornek.test' }, token: 'GIZLI-ANAHTAR',
      players: ((l) => (this.s.tek ? l.slice(0, 1) : this.s.cok ? [...l, { ...l[1], id: `${this.id}-p2`, index: 2, name: 'üçüncü', userId: null }] : l))(sira((i) => { const o = this.kisi[i]; return { id: `${this.id}-p${i}`, index: at(i), name: o.ad, userId: o.konuk ? null : o.id, boardId: 'gizli-tahta', boardName: 'Tahta', hostId: 'gizli-ev-sahibi', cpuPPR: this.s.bot === i ? 40 : this.s.guc0 ? 0 : null, avatarUrl: 'https://ornek.test/gizli.png', ...(o.konuk === 'ev' ? { user: { id: 'gizli-ev-sahibi', name: 'x' } } : o.konuk ? {} : { user: { id: o.id, name: o.ad, country: 'tr' } }) }; })),
      scores: sira((i) => ({ legs: this.skor[i] + (this.bitti ? 0 : artar && this.kazanan === i ? 1 : 0), sets: 0 })), set: 1, leg: this.legler.length, sets: 0, legs: this.hedef, finished: this.bitti, winner: this.bitti ? at(this.kazanan!) : -1,
      turns: this.s.gecmis ? [turDto(t), ...[...this.kapali].reverse().map(turDto)] : [turDto(t)], round: t.round, player: at(t.p), turnScore: this.patladi ? 0 : topla(this.oklar), turnBusted: this.patladi, gameScores: sira((i) => (i === t.p ? canli : k[i])), gameFinished: this.kazanan !== null, gameWinner: this.kazanan !== null ? at(this.kazanan) : -1, state: { checkoutGuide: [] },
    };
  }
  /** WebSocket'ten geldiği haliyle */
  metin() { return JSON.stringify({ channel: 'autodarts.matches', topic: `${this.id}.state`, data: this.durum() }); }
}
