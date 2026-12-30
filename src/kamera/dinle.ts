/**
 * Oyuncuların sesini duymak: ses başına ayrı bağlantı ve görünmeyen bir çalar. Maç ekranı, seyirci sayfası ve oyuncunun mikrofonlu cihazı kullanır.
 * Görüntüden bağımsızdır: kamera kopsa da sürer. Tarayıcı dokunmadan ses başlatmıyorsa "engel" söylenir, ac() bir dokunuşla başlatır.
 */
import type { SesYayin } from '../ortak/istanbul/kamera';
import type { Taraf } from '../ortak/istanbul/kurallar';
import { Baglanti } from './baglanti';
import type { Sor } from './istemci';

/** l: sesi şu an gelen oyuncular · engel: "Sesi aç" düğmesi gerekiyor */
export type Duyulan = { l: readonly Taraf[]; engel: boolean };
export const SES_BOS: Duyulan = { l: [], engel: false };
type Bir = { b: Baglanti<SesYayin>; e: HTMLAudioElement; akis: MediaStream | null; cikti: number };

export class SesDinle {
  hal: Duyulan = SES_BOS; private m = new Map<string, Bir>(); private hata = new Map<string, { n: number; sonra: number }>(); private istenen: SesYayin[] = []; private z = 0; private olcuyor = false;
  constructor(private sor: Sor, private degisti: () => void) {}
  /** Duyulması gereken sesler. Boş liste hepsini kapatır */
  esitle(l: SesYayin[]) {
    this.istenen = l; const t = performance.now(); for (const x of this.m.values()) if (!l.some((y) => y.iz === x.b.yayin.iz)) x.cikti ||= t; else x.cikti = 0;
    for (const y of l) if (!this.m.has(y.iz) && t >= (this.hata.get(y.iz)?.sonra ?? 0)) this.baglan(y); if (this.m.size && !this.z) this.z = window.setInterval(() => void this.olc(), 500); this.temizle(); this.duyur();
  }
  private baglan(y: SesYayin) {
    const e = document.createElement('audio'); e.autoplay = true; e.setAttribute('playsinline', ''); e.hidden = true; document.body.append(e); const b = new Baglanti(y, this.sor, 'audio'), x: Bir = { b, e, akis: null, cikti: 0 }; this.m.set(y.iz, x);
    b.kur().catch(() => { if (b.bitti) return; this.ertele(y.iz); this.at(y.iz); });
  }
  private ertele(iz: string) { const n = (this.hata.get(iz)?.n ?? 0) + 1; if (this.hata.size > 20) this.hata.clear(); this.hata.set(iz, { n, sonra: performance.now() + Math.min(10_000, 500 * 2 ** n) }); }
  private at(iz: string) { const x = this.m.get(iz); if (!x) return; this.m.delete(iz); x.b.kapat(); x.e.srcObject = null; x.e.remove(); if (!this.m.size) { clearInterval(this.z); this.z = 0; } }
  /** Eski yayın, yerine yenisi duyulana kadar durur: mikrofon değişince ses kesilmez */
  private temizle() { const t = performance.now(); for (const [iz, x] of [...this.m]) { const yeni = [...this.m.values()].some((o) => o !== x && !o.cikti && o.b.canli && o.b.yayin.kim === x.b.yayin.kim); if (x.cikti ? !this.istenen.length || !x.b.canli || yeni || t - x.cikti > 4_000 : x.b.kopuk) { if (!x.cikti) this.ertele(iz); this.at(iz); } } }
  private async olc() {
    if (this.olcuyor) return; this.olcuyor = true; await Promise.all([...this.m.values()].map((x) => x.b.olc())); this.olcuyor = false;
    for (const x of this.m.values()) { if (x.b.akis && x.akis !== x.b.akis) { x.akis = x.b.akis; x.e.srcObject = x.akis; this.cal(x); } if (x.b.canli) this.hata.delete(x.b.yayin.iz); } this.temizle();
    const t = performance.now(); for (const y of this.istenen) if (!this.m.has(y.iz) && t >= (this.hata.get(y.iz)?.sonra ?? 0)) this.baglan(y); if (!this.m.size && this.istenen.length && !this.z) this.z = window.setInterval(() => void this.olc(), 500); this.duyur();
  }
  private engelli = false; private cal(x: Bir) { x.e.play().then(() => { this.engelli = false; this.duyur(); }, (h: Error) => { if (h.name === 'NotAllowedError') { this.engelli = true; this.duyur(); } }); }
  /** Bir dokunuşun içinden çağrılır */
  ac() { for (const x of this.m.values()) this.cal(x); }
  /** Karşı taraf şu an ne kadar yüksek konuşuyor (0–1) */
  get seviye() { return Math.max(0, ...[...this.m.values()].map((x) => (x.b.canli ? x.b.seviye : 0))); }
  private duyur() {
    const l = [...new Set([...this.m.values()].filter((x) => x.b.canli && x.akis).map((x) => x.b.yayin.kim))].sort(), engel = this.engelli && l.length > 0; if (engel === this.hal.engel && l.join() === this.hal.l.join()) return; this.hal = { l, engel }; this.degisti();
  }
  kapat() { this.istenen = []; for (const iz of [...this.m.keys()]) this.at(iz); this.engelli = false; this.duyur(); }
}
