/**
 * 100 ve üstünün dört kademesi (180 ayrı ve en büyüğü). Her kademenin üç çeşidi var; aynısı art arda gelmez.
 * 100–119 tek ışık halkası · 120–139 Boğaz'dan geçen dalga ve iki çeşme · 140–159 üç küçük fişek ve köprü ışıkları · 160–179 lale, martı, yıldız ve Kız Kulesi.
 * Hepsi atanın renginde. Konumlar zamandan hesaplanır (kare atlansa da aynı yerde olur); çizgiler toplu çizilir ki zayıf telefon yorulmasın.
 */
import type { Fisek, RENK, Nokta } from './fisek';
import { cik, saydam, sik, yumus, type Cizim, type Kutu, type Sahne } from './gosteri';
export type Kademe = 'yuz' | 'yuzyirmi' | 'yuzkirk' | 'yuzaltmis';
type Renk = (typeof RENK)[keyof typeof RENK];
const TAU = Math.PI * 2, ust = (k: Kutu) => k.y - k.h / 2, dip = (k: Kutu) => k.y + k.h / 2;

/** Sıradaki çeşit: rastgele başlar, sonra dönerek gider */
const sonCesit: Record<string, number> = {};
export const cesitAl = (tur: string) => (sonCesit[tur] = ((sonCesit[tur] ?? Math.floor(Math.random() * 3)) + 1) % 3);

/** Kıvılcımlar: b anında doğar, s saniye yaşar; kısa iz çizgisi. Üç parlaklıkta toplu çizilir. */
type Kivilcim = { x: number; y: number; vx: number; vy: number; b: number; s: number; r: number };
function kivilcimlar(c: CanvasRenderingContext2D, l: readonly Kivilcim[], t: number, o: number, yer: number, renk: readonly string[], a = 1) {
  const yeri = (q: Kivilcim, z: number): [number, number] => { const e = (1 - Math.exp(-1.6 * z)) / 1.6; return [q.x + q.vx * e * o, q.y + q.vy * e * o + yer * o * z * z]; };
  c.lineCap = 'round';
  renk.forEach((ren, ri) => { for (let kat = 0; kat < 3; kat++) {
    c.beginPath(); let var_ = false;
    for (let i = ri; i < l.length; i += renk.length) { const q = l[i], z = t - q.b; if (z <= 0 || z >= q.s) continue; const p = 1 - z / q.s; if (Math.min(2, Math.floor(p * 3)) !== kat) continue; const [x, y] = yeri(q, z), [x2, y2] = yeri(q, Math.max(0, z - 0.045)); c.moveTo(x2, y2); c.lineTo(x + 0.01, y); var_ = true; }
    if (var_) { c.strokeStyle = saydam(ren, a * [0.3, 0.7, 1][kat]); c.lineWidth = Math.max(1, Math.min(o * 0.011, c.canvas.width * 0.0042) * [0.6, 0.85, 1][kat]); c.stroke(); }
  } });
}

/** 100–119: puan ışıkla yazılırken arkasından tek halka açılır. Çeşit: yuvarlak · basık (ufuk) · alttan doğan yarım */
function tekHalka(r: Renk, ce: number): Cizim {
  const l: Kivilcim[] = Array.from({ length: 16 }, (_, i) => { const a = ce === 2 ? -Math.PI * (0.08 + (i / 15) * 0.84) : (i / 16) * TAU + Math.random() * 0.25, v = 1.1 + Math.random() * 0.5; return { x: 0, y: 0, vx: Math.cos(a) * v * (ce === 1 ? 2.1 : 1.3), vy: Math.sin(a) * v * (ce === 1 ? 0.4 : 0.8), b: 0.22 + Math.random() * 0.06, s: 0.55 + Math.random() * 0.3, r: 1 }; });
  return (c, t, k) => {
    const y = ce === 2 ? dip(k) - k.h * 0.12 : k.y, z = t - 0.16, son = 1 - sik((z - 0.25) / 0.7), R = k.h * (0.2 + 0.75 * cik(z / 0.85)), rx = Math.min(R * (ce === 1 ? 2.4 : 1.25), k.en * 0.48), ry = R * (ce === 1 ? 0.42 : 1) * Math.min(1, rx / R); c.translate(k.x, y); c.globalCompositeOperation = 'lighter';
    // yazan ışık: soldan sağa bir kez geçer
    const w = Math.min(k.h * 0.62, k.en * 0.34), p = t / 0.42; if (p < 1.25) { const x = -w + w * 2 * yumus(p), g = c.createRadialGradient(x, 0, 0, x, 0, k.h * 0.34), a = 1 - sik((p - 0.95) / 0.3); g.addColorStop(0, saydam(r[2], 0.9 * a)); g.addColorStop(0.25, saydam(r[0], 0.5 * a)); g.addColorStop(1, saydam(r[0], 0)); c.fillStyle = g; c.fillRect(x - k.h * 0.34, (ce === 2 ? k.y - y : 0) - k.h * 0.34, k.h * 0.68, k.h * 0.68); }
    if (z > 0 && son > 0) { const a0 = ce === 2 ? Math.PI : 0, a1 = ce === 2 ? TAU : TAU; for (const [en, a, ren] of [[0.075, 0.22, r[1]], [0.03, 0.55, r[0]], [0.01, 1, r[2]]] as const) { c.strokeStyle = saydam(ren, a * son); c.lineWidth = Math.max(1, k.h * en * (0.35 + son * 0.65)); c.beginPath(); c.ellipse(0, 0, rx, ry, 0, a0, a1); c.stroke(); } }
    kivilcimlar(c, l, t, k.h * 0.62, 0.22, [r[0], r[2]]);
  };
}

/** 120–139: Boğaz'dan geçen ışık dalgası, iki yandan çeşme. Çeşit: sağa · sola · ortadan iki yana */
function dalgaVeCesme(r: Renk, ce: number): Cizim {
  const l: Kivilcim[] = Array.from({ length: 340 }, (_, i) => { const sag = i % 2 ? 1 : -1, a = (Math.random() + Math.random() - 1) * 0.42 - sag * 0.14; return { x: sag, y: 0, vx: Math.sin(a) * 3.4, vy: -Math.cos(a) * (1.7 + Math.random() * 1.5), b: 0.08 + (ce === 2 ? 0.1 : (sag > 0) === (ce === 0) ? 0.22 : 0) + Math.random() * 0.62, s: 0.6 + Math.random() * 0.4, r: 1 }; });
  return (c, t, k) => {
    const son = 1 - sik((t - 1.2) / 0.35), y0 = dip(k) - k.h * 0.17, adim = Math.max(5, k.en / 150), bas = yumus(t / 1.05); c.globalCompositeOperation = 'lighter';
    const uz = (x: number) => { const q = x / k.en; return ce === 0 ? q - (-0.2 + bas * 1.4) : ce === 1 ? 1 - q - (-0.2 + bas * 1.4) : Math.abs(q - 0.5) * 2 - (-0.2 + bas * 1.4); };
    for (let s = 0; s < 5; s++) { const y = y0 + (s - 1) * k.h * 0.055;
      for (const [en, a] of s < 2 ? [[0.05, 0.16], [0.016, 0.95]] : [[0.01, 0.55]]) { c.lineWidth = Math.max(1, k.h * en * (1 - s * 0.1)); const g = c.createLinearGradient(0, 0, k.en, 0); for (let i = 0; i <= 14; i++) { const u = uz((i / 14) * k.en), par = Math.exp(-((u / (u > 0 ? 0.07 : 0.34)) ** 2)); g.addColorStop(i / 14, saydam(s % 2 ? r[2] : r[0], a * son * (0.07 + par * 0.93))); } c.strokeStyle = g; c.beginPath();
        for (let x = 0; x <= k.en + adim; x += adim) { const u = uz(x), kab = Math.exp(-((u / 0.13) ** 2)) * k.h * 0.17 * (1 - s * 0.13), yy = y - kab + Math.sin(x / (k.h * 0.21) + t * 7 + s) * k.h * 0.012; if (x) c.lineTo(x, yy); else c.moveTo(x, yy); } c.stroke(); } }
    const kay = Math.min(k.en * 0.36, k.h * 1.35), o = k.h * 0.78; c.save(); c.translate(k.x, y0);
    for (const y of [-1, 1]) { const g = c.createRadialGradient(y * kay, 0, 0, y * kay, 0, k.h * 0.26); g.addColorStop(0, saydam(r[0], 0.6 * son * sik(t / 0.15))); g.addColorStop(1, saydam(r[0], 0)); c.fillStyle = g; c.fillRect(y * kay - k.h * 0.26, -k.h * 0.26, k.h * 0.52, k.h * 0.52); }
    kivilcimlar(c, l.map((q) => ({ ...q, x: q.x * kay })), t, o, 1.25, [r[0], r[2], r[1]], son); c.restore();
  };
}

/** Köprü: iki ayak, tabliye, ana halat. Işıklar atanın renginde bir uçtan öbürüne bir kez yanıp geçer */
function kopru(r: Renk, ce: number, sn: number): Cizim {
  const N = 46;
  return (c, t, k) => {
    const son = (1 - sik((t - (sn - 0.4)) / 0.4)) * cik(t / 0.25), en = Math.min(k.en * 0.96, k.h * 4.6), y0 = dip(k) - k.h * 0.13, boy = k.h * 0.62, A = 0.27; c.translate(k.x, y0);
    const yol = (u: number) => -boy * 0.05 * (1 - u * u), halat = (u: number) => { const a = Math.abs(u); return a < A * 2 ? -boy * (0.16 + 0.84 * (a / (A * 2)) ** 2) : -boy * (1 - ((a - A * 2) / (1 - A * 2)) * 0.96); }, X = (u: number) => (u * en) / 2;
    c.strokeStyle = `rgba(214,226,236,${0.32 * son})`; c.lineWidth = Math.max(1, k.h * 0.008); c.beginPath(); for (let i = 0; i <= 60; i++) { const u = i / 30 - 1; if (i) c.lineTo(X(u), halat(u)); else c.moveTo(X(u), halat(u)); } for (let i = 1; i < 30; i++) { const u = i / 15 - 1; c.moveTo(X(u), halat(u)); c.lineTo(X(u), yol(u)); } c.stroke();
    c.strokeStyle = `rgba(214,226,236,${0.6 * son})`; c.lineWidth = Math.max(1.5, k.h * 0.017); c.beginPath(); c.moveTo(X(-1), yol(1)); c.quadraticCurveTo(0, yol(0) * 2, X(1), yol(1)); for (const u of [-A * 2, A * 2]) for (const d of [-0.007, 0.007]) { c.moveTo(X(u + d), k.h * 0.06); c.lineTo(X(u + d * 0.6), -boy * 1.03); } c.stroke();
    c.globalCompositeOperation = 'lighter'; const bas = -0.15 + yumus((t - 0.15) / 1.25) * 1.45;
    for (const [cap, a, ren] of [[0.055, 0.22, r[0]], [0.026, 0.8, r[0]], [0.012, 1, r[2]]] as const) for (let kat = 1; kat <= 3; kat++) { c.beginPath(); for (let i = 0; i < N; i++) for (const ust_ of [true, false]) { const u = (i / (N - 1)) * 2 - 1, q = ce === 0 ? (u + 1) / 2 : ce === 1 ? (1 - u) / 2 : Math.abs(u), f = q - bas, p = Math.exp(-((f / (f > 0 ? 0.05 : 0.28)) ** 2)); if (Math.ceil(p * 3 - 0.3) !== kat) continue; const x = X(u), y = ust_ ? halat(u) : yol(u), R = k.h * cap * (0.5 + kat / 6); c.moveTo(x + R, y); c.arc(x, y, R, 0, TAU); } c.fillStyle = saydam(ren, (a * son * kat) / 3); c.fill(); }
  };
}

/** Kız Kulesi: küçük adada kule; feneri döner. Çeşit: solda · sağda · solda, ters yöne */
function kizKulesi(r: Renk, ce: number, sn: number): Cizim {
  return (c, t, k) => {
    const son = (1 - sik((t - (sn - 0.4)) / 0.4)) * cik(t / 0.3), uzun = 'uzun' in k, b = k.h * (uzun ? 0.56 : 0.78), x = k.x + (ce === 1 ? 1 : -1) * Math.min(k.en * (uzun ? 0.32 : 0.36), k.h * 1.45), y = dip(k) + k.h * (uzun ? 0.27 : -0.07), fy = -b * 0.79; c.translate(x, y);
    c.globalCompositeOperation = 'lighter'; const don = (ce === 2 ? -1 : 1) * t * 3.1 + 0.6, uz = Math.max(k.en, k.h) * 0.95;
    for (const e of [0, Math.PI]) { const co = Math.cos(don + e), si = Math.sin(don + e), en = uz * co, g = c.createRadialGradient(0, fy, 0, 0, fy, Math.max(k.h * 0.3, Math.abs(en))), a = son * (0.6 + 0.4 * Math.max(0, si)); g.addColorStop(0, saydam(r[2], a)); g.addColorStop(0.4, saydam(r[0], a * 0.6)); g.addColorStop(1, saydam(r[0], 0)); c.fillStyle = g; c.beginPath(); c.moveTo(0, fy - b * 0.012); c.lineTo(en, fy - k.h * 0.24 - si * k.h * 0.05); c.lineTo(en, fy + k.h * 0.13 - si * k.h * 0.05); c.lineTo(0, fy + b * 0.012); c.fill(); }
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = son; const u = b / 100;
    c.fillStyle = '#16222c'; c.beginPath(); c.moveTo(-46 * u, 6 * u); c.lineTo(-38 * u, -4 * u); c.lineTo(38 * u, -4 * u); c.lineTo(46 * u, 6 * u); c.fill();
    c.fillStyle = '#c9bfa9'; c.fillRect(-30 * u, -19 * u, 22 * u, 15 * u); c.fillRect(8 * u, -17 * u, 20 * u, 13 * u); c.fillRect(-9.5 * u, -56 * u, 19 * u, 52 * u); c.fillRect(-6.5 * u, -72 * u, 13 * u, 13 * u);
    c.fillStyle = '#7d3b2c'; for (const [a, d, yy] of [[-33, -5, -19], [5, 31, -17]]) { c.beginPath(); c.moveTo(a * u, yy * u); c.lineTo((a + 6) * u, (yy - 7) * u); c.lineTo((d - 6) * u, (yy - 7) * u); c.lineTo(d * u, yy * u); c.fill(); }
    c.fillStyle = '#3b4a55'; c.fillRect(-12.5 * u, -60 * u, 25 * u, 4 * u); c.beginPath(); c.moveTo(-8 * u, -85 * u); c.quadraticCurveTo(-6 * u, -94 * u, 0, -97 * u); c.quadraticCurveTo(6 * u, -94 * u, 8 * u, -85 * u); c.fill(); c.fillRect(-0.7 * u, -108 * u, 1.4 * u, 12 * u);
    c.fillStyle = r[2]; c.fillRect(-5 * u, -85 * u, 10 * u, 13 * u); c.fillStyle = r[0]; for (const yy of [-50, -36, -22]) c.fillRect(-1.8 * u, yy * u, 3.6 * u, 6 * u);
    c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(0, fy, 0, 0, fy, b * 0.24); g.addColorStop(0, saydam(r[2], 0.55)); g.addColorStop(1, saydam(r[0], 0)); c.fillStyle = g; c.fillRect(-b * 0.24, fy - b * 0.24, b * 0.48, b * 0.48);
  };
}

// ---- fişek şekilleri: çizginin üstünde eşit aralıklı noktalar (−1…1)
const es = (l: Nokta[], n: number): Nokta[] => { const u = [0]; for (let i = 1; i < l.length; i++) u.push(u[i - 1] + Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1])); const son: Nokta[] = []; for (let i = 0, j = 0; i < n; i++) { const h = (u[u.length - 1] * i) / (n - 1); while (j < u.length - 2 && u[j + 1] < h) j++; const p = (h - u[j]) / (u[j + 1] - u[j] || 1); son.push([l[j][0] + (l[j + 1][0] - l[j][0]) * p, l[j][1] + (l[j + 1][1] - l[j][1]) * p]); } return son; };
const egri = (a: Nokta, b: Nokta, c: Nokta, d: Nokta): Nokta[] => Array.from({ length: 17 }, (_, i) => { const t = i / 16, q = 1 - t, f = (k: 0 | 1) => q ** 3 * a[k] + 3 * q * q * t * b[k] + 3 * q * t * t * c[k] + t ** 3 * d[k]; return [f(0), f(1)]; });
const ayna = (l: Nokta[]): Nokta[] => l.map(([x, y]) => [-x, y]);
const laleYari = [...egri([0, 0.42], [0.5, 0.42], [0.62, 0], [0.42, -0.35]), ...egri([0.42, -0.35], [0.4, -0.6], [0.5, -0.8], [0.62, -0.98]), ...egri([0.62, -0.98], [0.34, -0.86], [0.22, -0.62], [0.17, -0.42])], tac = egri([0.17, -0.42], [0.16, -0.7], [0.06, -0.9], [0, -1.08]), yaprak = [...egri([0, 0.98], [0.28, 0.95], [0.52, 0.7], [0.56, 0.4]), ...egri([0.56, 0.4], [0.34, 0.46], [0.1, 0.66], [0, 0.9])];
const kanat = [...egri([0.06, 0.06], [0.24, -0.34], [0.52, -0.46], [1.05, -0.2]), ...egri([1.05, -0.2], [0.62, -0.22], [0.36, -0.06], [0.16, 0.26])];
export const SEKIL = {
  lale: [...es(laleYari, 34), ...es(ayna(laleYari), 34), ...es(tac, 10), ...es(ayna(tac), 10), ...es([[0, 0.42], [0, 1.05]], 9), ...es(yaprak, 16), ...es(ayna(yaprak), 16)] as Nokta[],
  marti: [...es(kanat, 44), ...es(ayna(kanat), 44), ...es(egri([-0.16, 0.26], [-0.1, 0.42], [0.1, 0.42], [0.16, 0.26]), 9), ...es(egri([-0.06, 0.06], [-0.05, -0.08], [0.05, -0.08], [0.06, 0.06]), 8)] as Nokta[],
  /** sekiz köşeli yıldız */
  yildiz: es(Array.from({ length: 17 }, (_, i): Nokta => { const a = (i / 16) * TAU - Math.PI / 2, y = i % 2 ? 0.62 : 1; return [Math.cos(a) * y, Math.sin(a) * y]; }), 96),
} as const;

/** Şehrin ışıkları gösteriyi bastırmasın: bant kademeyle koyulaşır. İzleyicinin dar, uzun ekranında sahne enine göre küçülür */
const perde = (koyu: number, sn: number, f: Cizim): Cizim => (c, t, k0) => { const k = k0.h > k0.en * 0.75 ? { ...k0, h: k0.en * 0.75, uzun: true } : k0, a = koyu * cik(t / 0.18) * (1 - sik((t - (sn - 0.35)) / 0.35)), y = dip(k0), g = c.createLinearGradient(0, 0, 0, y + k.h * 0.1); g.addColorStop(0, `rgba(4,8,14,${a})`); g.addColorStop(0.9, `rgba(4,8,14,${a})`); g.addColorStop(1, 'rgba(4,8,14,0)'); c.fillStyle = g; c.fillRect(0, 0, k.en, y + k.h * 0.1); f(c, t, k); };
/** Kademeyi başlatır. az: hareketi azalt (yalnız yazı görünür, buraya gelinmez) */
export function kademeOyna(tur: Kademe, ce: number, r: Renk, sn: number, s: Sahne, f: Fisek, yazi: Element | null) {
  const bant = yazi && s.tuval.clientHeight ? (yazi.getBoundingClientRect().bottom - s.tuval.getBoundingClientRect().top) / s.tuval.clientHeight : 0.4;
  const dar = s.tuval.clientWidth < 620, uzun = dar && bant * s.tuval.clientHeight > s.tuval.clientWidth * 0.75;   // uzun: izleyicinin telefonu; fişekler yazının üstünde ve altında
  if (tur === 'yuz') s.oyna(sn, perde(0.5, sn, tekHalka(r, ce)), yazi);
  else if (tur === 'yuzyirmi') s.oyna(sn, perde(0.62, sn, dalgaVeCesme(r, ce)), yazi);
  else if (tur === 'yuzkirk') { s.oyna(sn, perde(0.72, sn, kopru(r, ce, sn)), yazi); [[0.17, 0.83, 0.33], [0.83, 0.17, 0.67], [0.33, 0.67, 0.86]][ce].forEach((yer, i) => f.tek(yer, bant * (uzun ? [0.16, 0.24, 0.12][i] : i === 2 ? 0.26 : 0.4), r, { gec: i * 0.24, cap: bant * 0.3, bicim: ['dolu', 'halka', 'sogut'][ce] as 'dolu' })); }
  else { s.oyna(sn, perde(0.78, sn, kizKulesi(r, ce, sn)), yazi); const l = (['lale', 'marti', 'yildiz'] as const).map((_, i, a) => a[(i + ce) % 3]), tel = dar && !uzun, y = tel ? (ce === 1 ? [0.26, 0.1] : [0.74, 0.9]) : uzun ? (ce === 1 ? [0.24, 0.8, 0.5] : [0.76, 0.2, 0.5]) : ce === 1 ? [0.27, 0.86, 0.1] : [0.73, 0.14, 0.9]; l.slice(0, y.length).forEach((ad, i) => f.tek(y[i], bant * (tel ? [0.34, 0.74] : uzun ? [0.2, 0.17, 0.86] : [0.44, 0.4, 0.5])[i], i === 1 ? [r[0], r[1], r[0]] : r, { gec: [0, 0.35, 0.6][i], cap: bant * (tel ? [0.36, 0.22] : [0.44, 0.36, 0.32])[i], sekil: SEKIL[ad] })); }
}
/** 180'e eklenenler: açılışta ekranı geçen halka, dipten yükselen çeşmeler. Çeşit: çeşmelerin sırası */
export function yuzseksenEk(r: Renk, ce: number): Cizim {
  const l: Kivilcim[] = Array.from({ length: 700 }, (_, i) => { const yer = (i % 7) / 6 - 0.5, sira = ce === 0 ? Math.abs(yer) * 1.1 : ce === 1 ? (yer + 0.5) * 0.7 : (0.5 - yer) * 0.7, a = (Math.random() + Math.random() - 1) * 0.5; return { x: yer * 1.86, y: 0, vx: Math.sin(a) * 1.5, vy: -Math.cos(a) * (0.8 + Math.random() * 1.1), b: 0.15 + sira + Math.random() * 1.7, s: 0.7 + Math.random() * 0.5, r: 1 }; });
  return (c, t, k) => {
    c.globalCompositeOperation = 'lighter'; const D = Math.hypot(k.en, k.boy) * 0.62; for (const g of [0, 0.16]) { const z = t - g; if (z <= 0 || z > 1.1) continue; const R = D * cik(z / 1.1), a = (1 - z / 1.1) ** 1.4 * (g ? 0.5 : 1); for (const [en, q, ren] of [[0.07, 0.2, r[1]], [0.022, 0.6, r[0]], [0.006, 1, r[2]]] as const) { c.strokeStyle = saydam(ren, q * a); c.lineWidth = k.boy * en; c.beginPath(); c.arc(k.en / 2, k.boy * 0.46, R, 0, TAU); c.stroke(); } }
    c.translate(k.en / 2, k.boy * 1.01); kivilcimlar(c, l.map((q) => ({ ...q, x: (q.x * k.en) / 2 })), t, k.boy * 0.62, 0.85, [r[0], r[2], r[1]]);
  };
}
