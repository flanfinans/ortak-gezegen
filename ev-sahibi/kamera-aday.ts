/**
 * Takılı kameralardan ve mikrofonlardan hangisi kendiliğinden kullanılacak. Yalnız ada bakılır; elle seçilen her zaman önce gelir (cihaz.ts).
 * Yakındaki iPhone'un Mac'e verdiği kamera (Continuity) kendiliğinden açılmaz: telefon cepte de olabilir. Elle seçilebilir.
 */
export type Aday = { id: string; ad: string };

const GOPRO = /gopro|\bhero\s?\d/i, YERLESIK = /facetime|built-?in|yerle[sş]ik|dahili|macbook|imac|integrated/i, TELEFON = /iphone|ipad/i;
const SANAL = /\bobs\b|virtual|sanal|desk view|masa g[oö]r[uü]n[uü]m[uü]|snap camera|mmhmm|manycam|ecamm|screen|ekran/i;

/** 4 GoPro · 3 kabloyla takılan başka kamera · 2 bilgisayarın kendi kamerası · 0 kendiliğinden açılmaz */
export const kameraPuani = (ad: string): number => (SANAL.test(ad) || TELEFON.test(ad) || !ad ? 0 : GOPRO.test(ad) ? 4 : YERLESIK.test(ad) ? 2 : 3);
export const goproMu = (ad: string) => GOPRO.test(ad);
/** Kendiliğinden açılabilecek kameralar, en uygunu önce. Aynı adlı iki kamera ayrı sayılır */
export const kameraSirala = <T extends Aday>(l: readonly T[]): T[] => l.filter((a) => a.id && kameraPuani(a.ad) > 0).map((a, i) => ({ a, i, p: kameraPuani(a.ad) })).sort((x, y) => y.p - x.p || x.i - y.i).map((x) => x.a);
/**
 * Bu bilgisayarda ikinci kamera: birinciden başka, kabloyla takılı olan. Bilgisayarın kendi kamerası ikinci kamera sayılmaz (ekranın üstünden odayı çeker).
 */
export const ikinciKamera = <T extends Aday>(l: readonly T[], birinci: string | null): T | null => kameraSirala(l).find((a) => a.id !== birinci && kameraPuani(a.ad) >= 3) ?? null;

const ZOOM = /^\s*(zoom\s+)?h\s?\d(?!\d)/i, SANAL_SES = /zoomaudio|zoom audio device|blackhole|loopback|soundflower|virtual|sanal|\bobs\b|\bndi\b|aggregate|multi-output|teams audio|background music|eqmac|vb-?audio|stereo mix/i;
/** "Varsayılan - H8": tarayıcı sistemin seçtiği mikrofonu ayrıca böyle de listeler */
const VARSAYILAN = /^(varsay[ıi]lan|default)\s*-\s*/i;
/** 3 Zoom ses kaydedici · 2 kabloyla takılan başka mikrofon · 1 bilgisayarın kendi mikrofonu · 0 kendiliğinden açılmaz (sanal aygıt, yakındaki iPhone) */
export const mikPuani = (ad: string): 0 | 1 | 2 | 3 => (!ad ? 0 : ZOOM.test(ad) ? 3 : SANAL_SES.test(ad) || TELEFON.test(ad) ? 0 : YERLESIK.test(ad) ? 1 : 2);
/** Kendiliğinden kullanılacak mikrofon: Zoom takılıysa o; değilse uygun olanlardan sistemin varsayılanı. null: uygun mikrofon yok */
export const mikSec = <T extends Aday>(l: readonly T[]): T | null => {
  const v = l.find((a) => a.id === 'default')?.ad.replace(VARSAYILAN, ''), g = l.filter((a) => a.id && a.id !== 'default' && a.id !== 'communications' && mikPuani(a.ad) > 0);
  return g.map((a, i) => ({ a, i, p: mikPuani(a.ad) === 3 ? 9 : a.ad === v ? 5 : mikPuani(a.ad) })).sort((x, y) => y.p - x.p || x.i - y.i)[0]?.a ?? null;
};
/**
 * Çok kanallı ses kaydedicide mikrofonun takılı olduğu kanal: ortalaması en yüksek olan. Kanal değiştirmek duyulur, bu yüzden ancak öbürü belirgin biçimde
 * (yaklaşık 6 dB) güçlüyse geçilir. e: kanalların son saniyelerdeki ortalama gücü
 */
export function kanalSec(e: readonly number[], simdiki: number): number {
  let en = 0; for (let i = 1; i < e.length; i++) if (e[i] > e[en]) en = i; if (simdiki < 0 || simdiki >= e.length) return en; return e[en] > 1e-7 && e[en] > e[simdiki] * 4 ? en : simdiki;
}

// ---------------------------------------------------------------- tahta mı görünüyor
const DILIM = 20;
/**
 * Karede dart tahtası var mı (0–1). Tahtanın kırmızı ve yeşil halkaları aynı merkezin çevresinde sırayla dizilir; odada, giyside böyle bir düzen olmaz.
 * Küçük bir kareyle (yaklaşık 240×135) çalışır, kare hiçbir yere kaydedilmez.
 */
export function tahtaPuani({ en, boy, v }: { en: number; boy: number; v: Uint8ClampedArray | Uint8Array }): number {
  const x: number[] = [], y: number[] = [], k: boolean[] = [];
  for (let j = 0, i = 0; j < boy; j++) for (let n = 0; n < en; n++, i += 4) {
    const r = v[i], g = v[i + 1], b = v[i + 2], kir = r > 80 && r > g * 1.7 && r > b * 1.6, yes = g > 45 && g > r * 1.35 && g > b * 1.15; if (kir || yes) { x.push(n); y.push(j); k.push(kir); }
  }
  const kir = k.filter(Boolean).length, yes = k.length - kir, alan = en * boy; if (kir < alan * 0.0015 || yes < alan * 0.0015) return 0;
  // Merkez: iki rengin ortancası (dağınık birkaç nokta merkezi kaydırmasın). Yandan görünen tahta basıktır: iki yön ayrı ölçeklenir
  const orta = (l: number[], o = 0.5) => [...l].sort((a, b) => a - b)[Math.floor((l.length - 1) * o)], mx = orta(x), my = orta(y), sx = orta(x.map((q) => Math.abs(q - mx)), 0.95), sy = orta(y.map((q) => Math.abs(q - my)), 0.95); if (Math.min(sx, sy) < Math.min(en, boy) * 0.05 || sx / sy > 3 || sy / sx > 3) return 0;
  // Dış halkada: iki renk de her yöne dağılmış mı, komşu dilimlerde renk değişiyor mu, halka dolu mu (saçılmış noktalar halka değildir)
  const s = Array.from({ length: DILIM * 2 }, () => [0, 0]); let icte = 0, halka = 0;
  for (let i = 0; i < x.length; i++) { const dx = (x[i] - mx) / sx, dy = (y[i] - my) / sy, u = Math.hypot(dx, dy); if (u > 1.25) continue; icte++; if (u < 0.35) continue; if (u > 0.85) halka++; s[Math.floor(((Math.atan2(dy, dx) + Math.PI) / (2 * Math.PI)) * s.length) % s.length][k[i] ? 0 : 1]++; }
  const renk = s.map(([a, b]) => (a + b < 1 ? 0 : a > b ? 1 : 2)), dolu = renk.filter(Boolean).length / renk.length, doluluk = halka / (Math.PI * (1.1 ** 2 - 0.9 ** 2) * sx * sy); let degisim = 0, onceki = renk.filter(Boolean).at(-1) ?? 0; for (const r of renk) { if (r && r !== onceki) degisim++; if (r) onceki = r; }
  return Math.max(0, Math.min(1, (icte / x.length) * dolu * Math.min(1, degisim / 8) * Math.min(1, doluluk / 0.25)));
}
/** İki kameradan hangisi tahtayı görüyor. null: emin değil */
export const tahtaHangisi = (a: number, b: number): 0 | 1 | null => (Math.max(a, b) >= 0.45 && Math.abs(a - b) >= 0.25 ? (a > b ? 0 : 1) : null);
