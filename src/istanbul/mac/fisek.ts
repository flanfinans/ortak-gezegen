/** Ekran havai fişekleri: bütün ekranı kaplayan 2B tuval; yalnız kutlama sürerken çalışır. Hızlı yanıp sönme yoktur, ışıklar söner. */
type Parca = { x: number; y: number; vx: number; vy: number; t: number; s: number; r: number; k: string; iz: boolean; g?: number; sek?: boolean };
export type Nokta = readonly [number, number];
type Bicim = { /** patlamanın yarıçapı, ekran yüksekliğinin payı */ cap: number; bicim?: 'dolu' | 'halka' | 'sogut'; sekil?: readonly Nokta[] };
type Mermi = { x: number; y: number; hy: number; vy: number; k: string[]; n: number; guc: number; gec: number; b?: Bicim };
export const RENK = { ferhat: ['#ffd36b', '#ffb52e', '#fff3d0'], volkan: ['#ff6a55', '#ff3b2f', '#ffd9c9'] } as const;
export class Fisek {
  private c: CanvasRenderingContext2D; private l: Parca[] = []; private m: Mermi[] = []; private id = 0; private son = 0; private en = 1; private boy = 1; suren = false;
  constructor(readonly tuval: HTMLCanvasElement) { this.c = tuval.getContext('2d')!; }
  private boyut() { const o = Math.min(1.5, devicePixelRatio || 1, 2200 / Math.max(1, this.tuval.clientWidth)); this.en = this.tuval.width = Math.max(1, Math.round(this.tuval.clientWidth * o)); this.boy = this.tuval.height = Math.max(1, Math.round(this.tuval.clientHeight * o)); }
  /** n mermi, sn saniyeye yayılmış; yer 0–1 (yatay merkez), yay: yayılma */
  at(n: number, sn: number, renk: readonly string[], ek: { yer?: number; yay?: number; guc?: number; alt?: number; ust?: number } = {}) {
    if (!this.suren) { this.boyut(); this.son = performance.now(); this.suren = true; this.id = requestAnimationFrame(this.kare); }
    const { yer = 0.5, yay = 0.9, guc = 1, alt = 0.5, ust = 0.12 } = ek;
    for (let i = 0; i < n; i++) { const hy = this.boy * (ust + Math.random() * (alt - ust)), k = i % 4 === 3 ? ['#ffffff', '#e9f0ff', renk[2]] : [...renk]; this.m.push({ x: this.en * Math.min(0.96, Math.max(0.04, yer + ((i + 0.5) / n - 0.5) * yay + (Math.random() - 0.5) * 0.08)), y: this.boy * 1.02, hy, vy: 0, k, n: Math.round((90 + Math.random() * 60) * guc), guc, gec: (i / n) * sn + Math.random() * 0.15 }); }
    this.m.sort(() => Math.random() - 0.5).forEach((q, i) => { q.gec = (i / n) * sn; });
  }
  /** Tek fişek: yeri belli (yer 0–1 yatay, hy 0–1 dikey), istenirse şekilli */
  tek(yer: number, hy: number, renk: readonly string[], ek: Bicim & { gec?: number }) {
    if (!this.suren) { this.boyut(); this.son = performance.now(); this.suren = true; this.id = requestAnimationFrame(this.kare); }
    const Y = this.boy * hy; this.m.push({ x: this.en * yer, y: Math.min(this.boy * 1.02, Y + this.boy * 0.16), hy: Y, vy: 0, k: [renk[0], renk[1], renk[2] ?? '#fff'], n: 0, guc: 1, gec: ek.gec ?? 0, b: ek });
  }
  /** Sürtünme e^(−1,75t): v hızıyla çıkan parça v/1,75 yol alır; şeklin noktalarına varacak hız buradan bulunur */
  private bicimli(q: Mermi, b: Bicim) {
    const R = Math.min(this.boy * b.cap, this.en * 0.3), son = 1.75, r0 = Math.max(1.3, R * 0.024);
    if (b.sekil) { b.sekil.forEach(([x, y], i) => { this.l.push({ x: q.x, y: q.y, vx: x * R * son * 1.12, vy: (y * 1.12 - 0.12) * R * son, t: 0, s: 1.45 + (i % 5) * 0.06, r: r0, k: q.k[i % 4 ? 1 : 0], iz: false, sek: true }); }); return; }
    const sog = b.bicim === 'sogut', n = b.bicim === 'halka' ? 54 : sog ? 60 : 84; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + (b.bicim === 'dolu' ? Math.random() : 0), v = R * son * (b.bicim === 'halka' ? (i % 3 ? 1 : 0.55) : sog ? 0.35 + Math.random() * 0.5 : Math.sqrt(Math.random())); this.l.push({ x: q.x, y: q.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (sog ? R * 0.7 : 0), t: 0, s: sog ? 1.5 + Math.random() * 0.4 : 1 + Math.random() * 0.5, r: r0 * 0.95, k: q.k[i % 6 === 5 ? 2 : i % 3 ? 1 : 0], iz: i % 5 === 0, sek: true, g: sog ? R * 1.5 : undefined }); }
  }
  private patlat(q: Mermi) { if (q.b) { this.bicimli(q, q.b); return; } const b = this.boy, yari = b * (0.16 + Math.random() * 0.09) * (0.7 + q.guc * 0.3), halka = Math.random() < 0.3; const n = halka ? q.n * 0.6 : q.n; for (let i = 0; i < n; i++) { const a = halka ? (i / n) * 6.283 : Math.random() * 6.283, v = (halka ? 0.95 + Math.random() * 0.05 : Math.sqrt(Math.random())) * yari * 2.6; this.l.push({ x: q.x, y: q.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * (halka ? 0.6 : 1), t: 0, s: 1.3 + Math.random() * 1.1, r: b * (0.0013 + Math.random() * 0.0016), k: q.k[i % q.k.length], iz: i % 3 === 0 }); } }
  private kare = (z: number) => {
    const dt = Math.min(0.05, (z - this.son) / 1000), c = this.c; this.son = z; c.globalCompositeOperation = 'destination-out'; c.fillStyle = `rgba(0,0,0,${1 - Math.exp(-dt * 7)})`; c.fillRect(0, 0, this.en, this.boy); c.globalCompositeOperation = 'lighter';
    this.m = this.m.filter((q) => { if ((q.gec -= dt) > 0) return true; q.vy = Math.max(this.boy * 0.35, (q.y - q.hy) * 2.6); q.y -= q.vy * dt; c.fillStyle = q.k[2] ?? '#fff'; c.globalAlpha = 0.8; c.fillRect(q.x - this.boy * 0.0012, q.y, this.boy * 0.0024, Math.max(this.boy * 0.012, q.vy * dt * 1.6)); if (q.y > q.hy + this.boy * 0.02) return true; this.patlat(q); return false; });
    const s = Math.exp(-dt * 1.75), g = this.boy * 0.11;
    this.l = this.l.filter((p) => { p.t += dt; if (p.t > p.s) return false; p.vx *= s; p.vy = p.vy * s + (p.g ?? g) * dt; p.x += p.vx * dt; p.y += p.vy * dt; const o = 1 - p.t / p.s, r = p.r * (0.6 + o * 0.6) * (p.sek ? Math.min(1, 0.25 + p.t * 2.2) : 1); c.globalAlpha = Math.min(1, o * 1.5) * (p.sek ? Math.min(0.8, 0.12 + p.t * 2.5) : 1); c.fillStyle = p.k; c.beginPath(); c.arc(p.x, p.y, r, 0, 6.283); c.fill(); if (p.iz) { c.globalAlpha = o * 0.12; c.beginPath(); c.arc(p.x, p.y, r * 5, 0, 6.283); c.fill(); } return true; });
    c.globalAlpha = 1; if (this.l.length || this.m.length) this.id = requestAnimationFrame(this.kare); else { this.suren = false; c.clearRect(0, 0, this.en, this.boy); }
  };
  dur() { cancelAnimationFrame(this.id); this.l = []; this.m = []; this.suren = false; this.c.clearRect(0, 0, this.tuval.width, this.tuval.height); }
}
