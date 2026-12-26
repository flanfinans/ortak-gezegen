/**
 * Maçın davetiyesi: yatay (1200×630, bağlantının önizlemesi) ve dikey (1080×1350, sayfa ve hikâye). Ortak alanda hazır görsel varsa
 * o kullanılır; yoksa ya da oyunculardan biri fotoğrafını sonradan değiştirdiyse iki fotoğrafla burada çizilir. Skor,
 * para, semt, adres ve karekod yazmaz. Görseller depoya girmez, yalnız ortak alanda durur.
 */
import { kopru } from '../../kopru';
import { GORSEL_AZAMI, gunYazi, saatYazi, type GorselAd } from '../../ortak/istanbul/izleyici';
import type { Taraf } from '../../ortak/istanbul/kurallar';

export type Davetiye = { yatay: string; dikey: string };
/** Çizim değişince artar: önceden hazırlanmış ileri tarihli davetiyelerin görseli bir kez yenilenir */
export const CIZIM = 2;
/** Altın şeridin yeri: hazır görseller de aynı düzendedir, ileri tarihli davetiyede üstüne iki satır yazılır: maçın günü ve saati, altında "Tıkla ve izle" */
const SERIT = { yatay: [366, 519, 468, 72], dikey: [240, 1192, 600, 84] } as const, TARIHLI_SERIT = { yatay: [366, 508, 468, 94], dikey: [240, 1184, 600, 112] } as const;
export const BOY = { yatay: [1200, 630], dikey: [1080, 1350] } as const;
type Yon = keyof typeof BOY;
const SERIF = "'Playfair Display', Didot, 'Bodoni 72', Georgia, serif", DUZ = "Jost, 'Avenir Next', Futura, system-ui, sans-serif", ALTIN = '#d4af6a', KREM = '#f6f0e3', YESIL = '#13241f';

const tuval = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!] as const; };
const bitmap = (b64: string) => createImageBitmap(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: 'image/jpeg' }));
/** Sınırın altına inene dek kaliteyi düşürür */
async function jpeg(c: HTMLCanvasElement, azami: number) {
  for (let k = 0.88; k > 0.3; k -= 0.08) { const b = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', k)); if (!b) break; if (Math.ceil(b.size / 3) * 4 <= azami) { const d = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < d.length; i += 8192) s += String.fromCharCode(...d.subarray(i, i + 8192)); return btoa(s); } }
  throw new Error('Görsel küçültülemedi.');
}
/** Resmi kutuyu dolduracak gibi yerleştirir (fazlası kırpılır, yüz yukarıda olduğu için üstten az) */
function kapla(x: CanvasRenderingContext2D, r: ImageBitmap, X: number, Y: number, w: number, h: number, ust = 0.5) { const o = Math.max(w / r.width, h / r.height), W = w / o, H = h / o; x.drawImage(r, (r.width - W) / 2, (r.height - H) * ust, W, H, X, Y, w, h); }

/** Seçilen dosya: hazır davetiye mi (yönü oranından, finali adından) */
export async function hazirGorsel(f: File): Promise<{ ad: GorselAd; veri: string }> {
  const r = await createImageBitmap(f).catch(() => { throw new Error('Bu dosya resim değil.'); }), yon: Yon = r.width > r.height ? 'yatay' : 'dikey', [w, h] = BOY[yon], [c, x] = tuval(w, h); kapla(x, r, 0, 0, w, h);
  return { ad: `${yon}${/final/i.test(f.name) ? '-final' : ''}` as GorselAd, veri: await jpeg(c, yon === 'yatay' ? GORSEL_AZAMI.yatay : GORSEL_AZAMI.diger) };
}
export async function fotograf(f: File) { const r = await createImageBitmap(f).catch(() => { throw new Error('Bu dosya resim değil.'); }), o = Math.min(1, 1100 / Math.max(r.width, r.height)), [c, x] = tuval(Math.round(r.width * o), Math.round(r.height * o)); x.drawImage(r, 0, 0, c.width, c.height); return jpeg(c, GORSEL_AZAMI.diger); }

const SAYI = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
/** Dart tahtası: R çift halkasının dışı. Marka ve yazı yok */
function tahta(x: CanvasRenderingContext2D, X: number, Y: number, R: number) {
  x.save(); x.translate(X, Y); const dis = R * 1.33, g = x.createRadialGradient(0, 0, R, 0, 0, dis * 1.2); g.addColorStop(0, '#0b0b0b'); g.addColorStop(0.8, '#131313'); g.addColorStop(0.83, '#050505'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.beginPath(); x.arc(0, 0, dis * 1.2, 0, 7); x.fill();
  x.lineWidth = R * 0.022; x.strokeStyle = '#ffedc4'; x.shadowColor = '#e7a93c'; x.shadowBlur = R * 0.16; for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(0, 0, dis, 0, 7); x.stroke(); } x.shadowBlur = 0;
  const dilim = (i: number, a: number, b: number, r: string) => { const o = -Math.PI / 2 + (i * Math.PI) / 10; x.beginPath(); x.arc(0, 0, b * R, o - Math.PI / 20, o + Math.PI / 20); x.arc(0, 0, a * R, o + Math.PI / 20, o - Math.PI / 20, true); x.closePath(); x.fillStyle = r; x.fill(); };
  for (let i = 0; i < 20; i++) { const t = i % 2 === 0; dilim(i, 0.09, 0.95, t ? '#17161a' : '#d9caa4'); dilim(i, 0.95, 1, t ? '#b9231f' : '#1f7f46'); dilim(i, 0.58, 0.63, t ? '#b9231f' : '#1f7f46'); }
  // sisal dokusu ve ışık
  x.save(); x.beginPath(); x.arc(0, 0, R, 0, 7); x.clip(); let s = 7; const rs = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 5200; i++) { const a = rs() * 6.283, r = Math.sqrt(rs()) * R; x.fillStyle = rs() > 0.5 ? 'rgba(255,240,205,.07)' : 'rgba(0,0,0,.13)'; x.fillRect(Math.cos(a) * r, Math.sin(a) * r, R * 0.006, R * 0.013); }
  const l = x.createRadialGradient(-R * 0.25, -R * 0.45, 0, 0, 0, R * 1.05); l.addColorStop(0, 'rgba(255,238,200,.2)'); l.addColorStop(0.6, 'rgba(0,0,0,0)'); l.addColorStop(1, 'rgba(0,0,0,.34)'); x.fillStyle = l; x.fillRect(-R, -R, 2 * R, 2 * R); x.restore();
  x.strokeStyle = 'rgba(214,214,208,.85)'; x.lineWidth = Math.max(1, R * 0.006); for (const r of [0.58, 0.63, 0.95, 1]) { x.beginPath(); x.arc(0, 0, r * R, 0, 7); x.stroke(); } for (let i = 0; i < 20; i++) { const o = -Math.PI / 2 + ((i + 0.5) * Math.PI) / 10; x.beginPath(); x.moveTo(Math.cos(o) * R * 0.09, Math.sin(o) * R * 0.09); x.lineTo(Math.cos(o) * R * 1.03, Math.sin(o) * R * 1.03); x.stroke(); }
  for (const [r, k] of [[0.092, '#1f7f46'], [0.04, '#b9231f']] as const) { x.beginPath(); x.arc(0, 0, r * R, 0, 7); x.fillStyle = k; x.fill(); x.stroke(); }
  x.fillStyle = '#d6d2c6'; x.font = `500 ${R * 0.125}px ${DUZ}`; x.textAlign = 'center'; x.textBaseline = 'middle'; SAYI.forEach((n, i) => { const o = -Math.PI / 2 + (i * Math.PI) / 10; x.fillText(String(n), Math.cos(o) * R * 1.15, Math.sin(o) * R * 1.15); }); x.restore();
}
const huzme = (x: CanvasRenderingContext2D, X: number, Y: number, a: number, boy: number) => { x.save(); x.translate(X, Y); x.rotate(a); const g = x.createLinearGradient(0, 0, boy, 0); g.addColorStop(0, 'rgba(255,196,92,.75)'); g.addColorStop(0.25, 'rgba(230,150,50,.26)'); g.addColorStop(1, 'rgba(230,150,50,0)'); x.fillStyle = g; x.globalCompositeOperation = 'screen'; x.beginPath(); x.moveTo(0, -boy * 0.012); x.lineTo(boy, -boy * 0.2); x.lineTo(boy, boy * 0.2); x.lineTo(0, boy * 0.012); x.fill(); x.shadowColor = '#ffc45c'; x.shadowBlur = boy * 0.05; x.fillStyle = '#fff3d6'; x.beginPath(); x.arc(0, 0, boy * 0.016, 0, 7); x.fill(); x.restore(); };
/** Oyuncunun yeri: fotoğraf (içe ve üste doğru erir) ya da oyuncu işareti */
function oyuncu(x: CanvasRenderingContext2D, k: Taraf, r: ImageBitmap | null, X: number, Y: number, w: number, h: number) {
  const sol = k === 'ferhat', [c, q] = tuval(w, h);
  if (r) {
    kapla(q, r, 0, 0, w, h, 0.18); q.globalCompositeOperation = 'destination-in'; const y = q.createLinearGradient(sol ? 0 : w, 0, sol ? w : 0, 0); y.addColorStop(0, '#000'); y.addColorStop(0.62, '#000'); y.addColorStop(1, 'transparent'); q.fillStyle = y; q.fillRect(0, 0, w, h);
    const d = q.createLinearGradient(0, 0, 0, h); d.addColorStop(0, 'transparent'); d.addColorStop(0.16, '#000'); q.fillStyle = d; q.fillRect(0, 0, w, h); q.globalCompositeOperation = 'source-atop'; const g = q.createLinearGradient(0, h * 0.45, 0, h); g.addColorStop(0, 'transparent'); g.addColorStop(1, 'rgba(6,14,11,.7)'); q.fillStyle = g; q.fillRect(0, 0, w, h); q.fillStyle = sol ? 'rgba(217,154,34,.08)' : 'rgba(207,53,45,.08)'; q.fillRect(0, 0, w, h);
  } else {
    const dik = h > w, R = Math.min(w, h) * (dik ? 0.2 : 0.27), ox = dik ? 0.27 : 0.44; q.translate(w * (sol ? ox : 1 - ox), h * (dik ? 0.78 : 0.54)); if (dik) { const g = q.createRadialGradient(0, 0, R * 0.9, 0, 0, R * 1.5); g.addColorStop(0, 'rgba(8,15,12,.94)'); g.addColorStop(1, 'rgba(8,15,12,0)'); q.fillStyle = g; q.fillRect(-R * 1.5, -R * 1.5, R * 3, R * 3); } q.strokeStyle = q.fillStyle = sol ? '#e3a52c' : '#dc3b31'; q.shadowColor = q.fillStyle; q.shadowBlur = R * 0.35; q.lineWidth = R * 0.2;
    if (sol) { q.beginPath(); q.arc(0, 0, R * 0.9, 0, 7); q.stroke(); q.beginPath(); q.arc(0, 0, R * 0.36, 0, 7); q.fill(); } else { const e = (n: number) => { q.beginPath(); q.moveTo(0, -n); q.lineTo(n, 0); q.lineTo(0, n); q.lineTo(-n, 0); q.closePath(); }; e(R * 1.08); q.stroke(); e(R * 0.45); q.fill(); }
  }
  x.drawImage(c, X, Y);
}
/** Renkler fotoğraftaki oklarla aynı: Ferhat'ın kanadı siyah, Volkan'ınki kırmızı; gövde pirinç, sap siyah. Yandan uçan dart oku: ucu (X, Y) noktasında, sağa bakar; yon −1 sola çevirir. boy: uçtan kanada */
function ok(x: CanvasRenderingContext2D, X: number, Y: number, boy: number, yon: 1 | -1, egim: number, kanat: string, koyu: string, kenar: string) {
  x.save(); x.translate(X, Y); x.scale(yon * boy, boy); x.rotate(egim); x.shadowBlur = 0; const yol = (...n: [number, number][]) => { x.beginPath(); n.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); };
  // hız izi
  for (const [y, u, s] of [[-0.075, 0.22, 0.34], [0.004, 0.3, 0.46], [0.085, 0.18, 0.3]] as const) { const g = x.createLinearGradient(-1.02, 0, -1.02 - u, 0); g.addColorStop(0, `rgba(212,175,106,${s})`); g.addColorStop(1, 'rgba(212,175,106,0)'); x.fillStyle = g; x.fillRect(-1.02 - u, y - 0.006, u, 0.012); }
  const metal = (y: number, a: string, b: string, c: string) => { const g = x.createLinearGradient(0, -y, 0, y); g.addColorStop(0, a); g.addColorStop(0.42, b); g.addColorStop(1, c); return g; };
  yol([0, 0], [-0.21, -0.014], [-0.21, 0.014]); x.fillStyle = metal(0.012, '#fbfbf7', '#d8dad8', '#7d8280'); x.fill();
  yol([-0.2, -0.018], [-0.25, -0.044], [-0.5, -0.044], [-0.55, -0.02], [-0.55, 0.02], [-0.5, 0.044], [-0.25, 0.044], [-0.2, 0.018]); x.fillStyle = metal(0.044, '#8d744c', '#f0dcb4', '#5a4526'); x.fill(); x.fillStyle = 'rgba(16,24,22,.62)'; for (let i = 0; i < 9; i++) x.fillRect(-0.275 - i * 0.026, -0.044, 0.01, 0.088);
  yol([-0.55, -0.017], [-0.8, -0.015], [-0.8, 0.015], [-0.55, 0.017]); x.fillStyle = metal(0.017, '#59615f', '#8b9391', '#14191a'); x.fill();
  for (const s of [-1, 1]) { yol([-0.72, 0], [-0.8, s * 0.13], [-0.97, s * 0.15], [-1.02, s * 0.1], [-0.98, 0]); const g = x.createLinearGradient(0, 0, 0, s * 0.15); g.addColorStop(0, koyu); g.addColorStop(1, kanat); x.fillStyle = g; x.fill(); x.lineWidth = 0.011; x.strokeStyle = kenar; x.stroke(); }
  x.fillStyle = 'rgba(10,14,13,.75)'; x.fillRect(-0.99, -0.007, 0.27, 0.014); x.restore();
}
/** Dikey davetiyede adların arasındaki iki ok; hazır görselde oradaki "karşı" yazısının üstü kendi zemin rengiyle kapanır (zemin düz değilse dokunulmaz) */
export function oklar(x: CanvasRenderingContext2D, hazir: boolean) {
  if (hazir) { const r = [[455, 1100], [625, 1100], [455, 1178], [625, 1178], [540, 1092]].map(([a, b]) => x.getImageData(a, b, 1, 1).data); if (r.some((q) => [0, 1, 2].some((i) => Math.abs(q[i] - r[0][i]) > 14))) return; x.fillStyle = `rgb(${r[0][0]},${r[0][1]},${r[0][2]})`; x.fillRect(458, 1098, 164, 83); }
  ok(x, 531, 1137, 132, 1, -0.05, '#1b1e20', '#050607', 'rgba(226,226,218,.8)'); ok(x, 549, 1137, 132, -1, -0.05, '#c3172c', '#7c0c1a', 'rgba(255,196,196,.55)');
}
function serit(x: CanvasRenderingContext2D, yon: Yon, gun: string | null) {
  const dik = yon === 'dikey', orta = BOY[yon][0] / 2; x.shadowBlur = 0; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  const yaz = (s: string, y: number, font: string, w: number) => { x.font = `${font} ${DUZ}`; x.fillStyle = YESIL; x.fillText(s, orta, y, w - 32); };
  const [X, Y, w, h] = gun === null ? SERIT[yon] : TARIHLI_SERIT[yon]; x.fillStyle = ALTIN; x.fillRect(X, Y, w, h);
  if (gun === null) { yaz('Şimdi tıkla ve izle', Y + h / 2 + 14, `600 ${dik ? 42 : 40}px`, w); return; }
  yaz(gun, Y + (dik ? 48 : 41), `600 ${dik ? 42 : 36}px`, w); yaz('Tıkla ve izle', Y + (dik ? 94 : 79), `500 ${dik ? 34 : 29}px`, w);
}
const tarihli = (ms: number) => `${gunYazi(ms)}, ${saatYazi(ms)}`;
export function davetiyeCiz(yon: Yon, final: boolean, f: ImageBitmap | null, v: ImageBitmap | null, saat: number | null = null) {
  const [W, H] = BOY[yon], [c, x] = tuval(W, H), dik = yon === 'dikey', K = dik ? 40 : 20, bant = dik ? 1070 : 500, yaz = (s: string, X: number, Y: number, font: string, renk: string, enCok: number = W) => { x.font = font; x.fillStyle = renk; x.fillText(s, X, Y, enCok); };
  x.fillStyle = '#060b09'; x.fillRect(0, 0, W, H); const z = x.createRadialGradient(W / 2, H * 0.55, 0, W / 2, H * 0.55, W * 0.75); z.addColorStop(0, '#1d2a1d'); z.addColorStop(0.55, '#0b1411'); z.addColorStop(1, '#040706'); x.fillStyle = z; x.fillRect(0, 0, W, H);
  if (dik) { huzme(x, 66, 402, 0.72, 420); huzme(x, W - 46, 402, Math.PI - 0.72, 420); } else { huzme(x, 335, 150, 0.8, 270); huzme(x, W - 330, 150, Math.PI - 0.8, 270); }
  x.save(); x.beginPath(); x.rect(K, K, W - 2 * K, bant - K); x.clip(); if (dik) tahta(x, W / 2, 800, 252); else tahta(x, W / 2, 355, 148);
  if (dik) { oyuncu(x, 'ferhat', f, K, 430, 500, bant - 430); oyuncu(x, 'volkan', v, W - K - 500, 430, 500, bant - 430); } else { oyuncu(x, 'ferhat', f, K, 118, 440, bant - 118); oyuncu(x, 'volkan', v, W - K - 440, 118, 440, bant - 118); } x.restore();
  const u = x.createLinearGradient(0, 0, 0, dik ? 420 : 170); u.addColorStop(0, 'rgba(4,7,6,.9)'); u.addColorStop(0.7, 'rgba(4,7,6,.55)'); u.addColorStop(1, 'transparent'); x.fillStyle = u; x.fillRect(0, 0, W, dik ? 420 : 170);
  x.fillStyle = YESIL; x.fillRect(K, bant, W - 2 * K, H - K - bant); x.strokeStyle = ALTIN; x.lineWidth = 2; x.strokeRect(K + 1, K + 1, W - 2 * K - 2, H - 2 * K - 2); x.beginPath(); x.moveTo(K, bant); x.lineTo(W - K, bant); x.stroke();
  x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.shadowColor = 'rgba(0,0,0,.7)'; x.shadowBlur = 14;
  if (dik) { x.letterSpacing = '7px'; yaz('DAVETLİSİNİZ', W / 2 + 3, 113, `500 28px ${DUZ}`, ALTIN); x.letterSpacing = '0px'; yaz('İstanbul Dart', W / 2, 212, `600 94px ${SERIF}`, KREM, 900); yaz('Şampiyonası', W / 2, 310, `600 94px ${SERIF}`, KREM, 900); if (final) yaz('Final Maçı', W / 2, 402, `italic 600 58px ${SERIF}`, ALTIN); }
  else { yaz('İstanbul Dart Şampiyonası', W / 2, 88, `600 66px ${SERIF}`, KREM, 900); if (final) yaz('Final Maçı', W / 2, 136, `italic 600 42px ${SERIF}`, ALTIN); }
  serit(x, yon, saat === null ? null : tarihli(saat));
  if (dik) { yaz('Ferhat', 226, 1160, `600 80px ${SERIF}`, KREM, 300); yaz('Volkan', W - 230, 1160, `600 80px ${SERIF}`, KREM, 300); oklar(x, false); } else { yaz('Ferhat', 190, 579, `600 66px ${SERIF}`, KREM, 300); yaz('Volkan', W - 190, 579, `600 66px ${SERIF}`, KREM, 300); }
  return c;
}

let sakli: { imza: string; v: Promise<Davetiye> } | null = null;
/** Bu maçın davetiyesi. Aynı görsellerle ikinci kez sorulunca yeniden hazırlanmaz */
export async function davetiyeHazirla(final: boolean, saat: number | null = null): Promise<Davetiye> {
  const l = await kopru.istek('davetiye-liste', {}), imza = JSON.stringify([l, final, saat]); if (sakli?.imza === imza) return sakli.v;
  const v = (async () => {
    const an = (ad: GorselAd) => l.find((g) => g.ad === ad)?.an ?? 0, foto = Math.max(an('ferhat'), an('volkan')), oku = async (ad: GorselAd) => (an(ad) ? (await kopru.istek('davetiye-oku', { ad })).veri : null); let r: Promise<(ImageBitmap | null)[]> | null = null;
    const yap = async (yon: Yon) => { const ad = `${yon}${final ? '-final' : ''}` as GorselAd, h = an(ad) > foto ? await oku(ad) : null; if (h) { if (saat === null && yon === 'yatay') return h; const [w, b] = BOY[yon], [c, x] = tuval(w, b); x.drawImage(await bitmap(h), 0, 0, w, b); if (yon === 'dikey') oklar(x, true); if (saat !== null) serit(x, yon, tarihli(saat)); return jpeg(c, yon === 'yatay' ? GORSEL_AZAMI.yatay : GORSEL_AZAMI.diger); } r ??= Promise.all((['ferhat', 'volkan'] as const).map(async (k) => { const b = await oku(k); return b ? bitmap(b) : null; })); const [f, v2] = await r; return jpeg(davetiyeCiz(yon, final, f, v2, saat), yon === 'yatay' ? GORSEL_AZAMI.yatay : GORSEL_AZAMI.diger); };
    return { yatay: await yap('yatay'), dikey: await yap('dikey') };
  })(); sakli = { imza, v }; v.catch(() => { sakli = null; }); return v;
}
