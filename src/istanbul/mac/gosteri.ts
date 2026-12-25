/** Kutlama sahneleri: 2B tuvalde her karede baştan çizilen kısa gösteriler (izi kalan fişekler fisek.ts'te). Hepsi kendi çizimimiz. */
import { RENK } from './fisek';
export type Kutu = { en: number; boy: number; /** yazının ortası ve yüksekliği */ x: number; y: number; h: number };
/** t: başından beri saniye */
export type Cizim = (c: CanvasRenderingContext2D, t: number, k: Kutu) => void;
type Renk = (typeof RENK)[keyof typeof RENK];

export class Sahne {
  private c: CanvasRenderingContext2D; private l: { b: number; sn: number; f: Cizim }[] = []; private id = 0; private k: Kutu = { en: 1, boy: 1, x: 0, y: 0, h: 0 };
  constructor(readonly tuval: HTMLCanvasElement) { this.c = tuval.getContext('2d')!; }
  oyna(sn: number, f: Cizim, yazi?: Element | null) {
    const t = this.tuval, o = Math.min(1.5, devicePixelRatio || 1, 2000 / Math.max(1, t.clientWidth)), a = t.getBoundingClientRect(), y = yazi?.getBoundingClientRect(); t.width = Math.max(1, Math.round(t.clientWidth * o)); t.height = Math.max(1, Math.round(t.clientHeight * o));
    this.k = { en: t.width, boy: t.height, x: y ? (y.left - a.left + y.width / 2) * o : t.width / 2, y: y ? (y.top - a.top + y.height / 2) * o : t.height / 2, h: y ? y.height * o : t.height }; this.l.push({ b: performance.now(), sn, f }); if (!this.id) this.id = requestAnimationFrame(this.kare);
  }
  private kare = (z: number) => {
    const { c, k } = this; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, k.en, k.boy); this.l = this.l.filter((x) => (z - x.b) / 1000 < x.sn);
    for (const x of this.l) { c.save(); x.f(c, Math.max(0, (z - x.b) / 1000), k); c.restore(); } this.id = this.l.length ? requestAnimationFrame(this.kare) : 0;
  };
  dur() { cancelAnimationFrame(this.id); this.id = 0; this.l = []; this.c.setTransform(1, 0, 0, 1, 0, 0); this.c.clearRect(0, 0, this.tuval.width, this.tuval.height); }
}
export const sik = (v: number) => Math.max(0, Math.min(1, v)), yumus = (v: number) => { const x = sik(v); return x * x * (3 - 2 * x); }, cik = (v: number) => 1 - (1 - sik(v)) ** 3;
export const saydam = (r: string, a: number) => `${r}${Math.round(sik(a) * 255).toString(16).padStart(2, '0')}`;

/** Üç triple / üç double: dart tahtasının halkasında üç parça sırayla yanar (triple iç halkada, double dışta) */
export function ucHalka(tur: 't' | 'd', r: Renk, sn: number): Cizim {
  const don = Math.random() * 0.7 - 0.35;
  return (c, t, k) => {
    const son = 1 - sik((t - (sn - 0.35)) / 0.35), R = Math.min(k.h * 0.7, k.en * 0.36), ic = R * 0.72, yer = tur === 't' ? ic : R; c.translate(k.x, k.y); const g0 = c.createRadialGradient(0, 0, 0, 0, 0, R * 1.35); g0.addColorStop(0, `rgba(5,8,12,${0.86 * son * cik(t / 0.2)})`); g0.addColorStop(0.7, `rgba(5,8,12,${0.7 * son * cik(t / 0.2)})`); g0.addColorStop(1, 'rgba(5,8,12,0)'); c.fillStyle = g0; c.beginPath(); c.arc(0, 0, R * 1.35, 0, 7); c.fill();
    for (const [y, kal] of [[R, tur === 'd'], [ic, tur === 't']] as const) { c.strokeStyle = saydam(kal ? r[0] : '#ffffff', (kal ? 0.55 : 0.16) * son); c.lineWidth = Math.max(1, R * 0.008); for (const e of [-0.045, 0.045]) { c.beginPath(); c.arc(0, 0, y + R * e, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * cik(t / 0.5)); c.stroke(); } }
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) { const s = t - 0.18 - i * 0.2; if (s < 0) continue; const a = -Math.PI / 2 + don + (i * Math.PI * 2) / 3, g = cik(s / 0.18), par = Math.exp(-s * 5); c.lineWidth = R * 0.09 * g; c.strokeStyle = saydam(r[0], son * 0.95); c.beginPath(); c.arc(0, 0, yer, a - 0.157, a + 0.157); c.stroke(); c.lineWidth = R * (0.09 + par * 0.24); c.strokeStyle = saydam(r[2], son * par * 0.7); c.beginPath(); c.arc(0, 0, yer, a - 0.18, a + 0.18); c.stroke(); }
  };
}

/** Lüfer: gövde bir kez çizilir, sonra dilim dilim kıvrılır */
let balikResmi: HTMLCanvasElement | null = null;
function balik(): HTMLCanvasElement {
  if (balikResmi) return balikResmi; const t = (balikResmi = document.createElement('canvas')); t.width = 960; t.height = 440; const c = t.getContext('2d')!;
  const yuzgec = (f: () => void, a = '#16323f', b = '#5d8795') => { const g = c.createLinearGradient(0, 60, 0, 400); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.beginPath(); f(); c.closePath(); c.fill(); };
  yuzgec(() => { c.moveTo(190, 205); c.bezierCurveTo(120, 180, 70, 110, 18, 52); c.bezierCurveTo(40, 130, 62, 180, 84, 220); c.bezierCurveTo(62, 262, 40, 312, 18, 392); c.bezierCurveTo(72, 330, 120, 262, 190, 238); }, '#1c4252', '#2c5969'); // kuyruk
  yuzgec(() => { c.moveTo(300, 140); c.bezierCurveTo(330, 90, 380, 50, 430, 44); c.bezierCurveTo(424, 70, 440, 96, 470, 104); }); yuzgec(() => { c.moveTo(480, 106); c.lineTo(520, 58); c.lineTo(548, 82); c.lineTo(580, 56); c.lineTo(604, 86); c.lineTo(640, 72); c.lineTo(668, 112); }); // sırt
  yuzgec(() => { c.moveTo(300, 296); c.bezierCurveTo(320, 340, 350, 384, 400, 398); c.bezierCurveTo(398, 366, 410, 344, 450, 328); }, '#5d8795', '#8fb1b8'); // alt
  const govde = () => { c.beginPath(); c.moveTo(930, 232); c.bezierCurveTo(880, 150, 760, 92, 610, 92); c.bezierCurveTo(440, 92, 300, 150, 176, 202); c.lineTo(176, 240); c.bezierCurveTo(300, 296, 450, 344, 620, 342); c.bezierCurveTo(770, 340, 880, 300, 930, 244); c.closePath(); };
  let g = c.createLinearGradient(0, 88, 0, 346); g.addColorStop(0, '#0f2b38'); g.addColorStop(0.3, '#2f6273'); g.addColorStop(0.52, '#8fb4bc'); g.addColorStop(0.72, '#e6efea'); g.addColorStop(1, '#b9cbc8'); c.fillStyle = g; govde(); c.fill();
  c.save(); govde(); c.clip(); c.strokeStyle = 'rgba(255,255,255,.13)'; c.lineWidth = 2; for (let x = 200; x < 760; x += 24) for (let y = 100; y < 330; y += 20) { c.beginPath(); c.arc(x + ((y / 20) % 2) * 12, y, 13, -1.2, 1.2); c.stroke(); }
  c.fillStyle = 'rgba(12,34,45,.32)'; for (let i = 0; i < 7; i++) { c.beginPath(); c.ellipse(300 + i * 64, 138 - i * 3, 13, 52, 0.3, 0, 7); c.fill(); }
  g = c.createLinearGradient(0, 196, 0, 224); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(170, 196, 580, 28); c.restore();
  c.strokeStyle = 'rgba(10,30,40,.65)'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.arc(700, 218, 98, -0.86, 0.86); c.stroke(); c.lineWidth = 4; c.beginPath(); c.moveTo(930, 240); c.quadraticCurveTo(884, 252, 850, 274); c.stroke();
  yuzgec(() => { c.moveTo(690, 246); c.bezierCurveTo(650, 262, 600, 306, 566, 312); c.bezierCurveTo(590, 278, 620, 240, 684, 228); }, '#4c7886', '#cfe0dd');
  c.fillStyle = '#f4e7b8'; c.beginPath(); c.arc(852, 200, 19, 0, 7); c.fill(); c.fillStyle = '#071218'; c.beginPath(); c.arc(855, 200, 11, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(860, 195, 4, 0, 7); c.fill(); return t;
}
/** Big Fish: su yükselir, dev bir lüfer Boğaz'dan sıçrayıp geri dalar */
export function buyukBalik(r: Renk, sn: number): Cizim {
  const yon = Math.random() < 0.5 ? 1 : -1, damla = Array.from({ length: 170 }, (_, i) => ({ d: i % 5 < 2 ? 0 : 1, a: (Math.random() - 0.5) * 1.9, v: 0.35 + Math.random() * 0.75, r: 0.0016 + Math.random() ** 3 * 0.0075, g: Math.random() * 0.22, k: Math.random() })), CIK = 0.55, DAL = 2.55;
  return (c, t, k) => {
    const { en, boy } = k, su = boy * (1 - 0.2 * yumus(t / 0.55) * (1 - yumus((t - (sn - 0.6)) / 0.6))), uz = Math.min(en * 0.52, boy * 0.86), u = (t - CIK) / (DAL - CIK), x0 = en * 0.5 - (yon * Math.min(en * 0.36, boy * 0.62)), dx = (en * 0.5 - x0) * 2, tepe = boy * 0.52;
    const yeri = (v: number): [number, number] => [x0 + dx * v, boy * 0.98 - tepe * 4 * v * (1 - v) * 1.02], dalga = (x: number, f: number) => Math.sin(x / (en * 0.05) + t * 2.1 + f) * boy * 0.006 + Math.sin(x / (en * 0.021) - t * 3.2 + f * 2) * boy * 0.003;
    // sudaki ışık ve halkalar
    if (u > -0.1 && u < 1.1) {
      const [x, y] = yeri(u), [x2, y2] = yeri(u + 0.02), b = balik(), o = uz / b.width, aci = Math.atan2(y2 - y, (x2 - x) * yon); c.save(); c.translate(x, y); c.scale(yon, 1); c.rotate(aci); c.shadowColor = saydam(r[1], 0.8);
      const n = 40, d = b.width / n; for (let i = 0; i < n; i++) { const q = i / n, kay = Math.sin(q * 4.4 + t * 15) * (1 - q) ** 1.7 * b.height * 0.13; c.drawImage(b, i * d, 0, d + 1, b.height, (i * d - b.width * 0.55) * o, (kay - b.height / 2) * o, (d + 1) * o, b.height * o); } c.restore();
    }
    const g = c.createLinearGradient(0, su, 0, boy); g.addColorStop(0, '#17485a'); g.addColorStop(0.35, '#0c2c3a'); g.addColorStop(1, '#061620'); c.fillStyle = g; c.beginPath(); c.moveTo(0, boy); for (let x = 0; x <= en + 8; x += Math.max(6, en / 160)) c.lineTo(x, su + dalga(x, 0)); c.lineTo(en, boy); c.fill();
    c.lineWidth = Math.max(1, boy * 0.0022); for (let s = 0; s < 4; s++) { c.strokeStyle = saydam(s ? r[s % 2] : '#ffffff', s ? 0.34 - s * 0.07 : 0.55); c.beginPath(); for (let x = 0; x <= en + 8; x += Math.max(6, en / 160)) { const y = su + s * s * boy * 0.014 + dalga(x, s * 1.7); if (x) c.lineTo(x, y); else c.moveTo(x, y); } c.stroke(); }
    for (const [i, b] of [CIK + 0.1, DAL - 0.12].entries()) {
      const s = t - b; if (s < 0 || s > 2.2) continue; const x = x0 + dx * (i ? 0.95 : 0.05); c.strokeStyle = saydam('#e8f6f6', (1 - s / 2.2) * 0.6); for (const h of [0, 0.25, 0.5]) if (s > h) { const e = (s - h) * boy * 0.22; c.beginPath(); c.ellipse(x, su + boy * 0.03, e, e * 0.16, 0, 0, 7); c.stroke(); }
      for (const q of damla) { if (q.d !== i) continue; const z = s - q.g * 0.6; if (z < 0) continue; const v = q.v * (i ? 1.25 : 0.95) * boy, px = x + Math.sin(q.a) * v * z * 0.75 + yon * z * boy * 0.1, py = su - Math.cos(q.a) * v * z + boy * 1.15 * z * z; if (py > su + boy * 0.02) continue; c.globalAlpha = Math.min(1, 1.6 - z); c.fillStyle = q.k < 0.28 ? r[0] : q.k < 0.7 ? '#dff1f2' : '#8fc0cc'; c.beginPath(); c.arc(px, py, q.r * boy, 0, 7); c.fill(); } c.globalAlpha = 1;
    }
  };
}
