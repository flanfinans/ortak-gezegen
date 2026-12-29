/**
 * Oyuncu takibi: algılanan kişilerden hangisi atan, görüntünün neresi yayınlanacak. Saf hesap; kamera, model ve ekran bilmez.
 *  - Yalnız vücudun yeri kullanılır, kimlik ya da yüz tanıma yoktur. Hiçbir konum saklanmaz ve cihazdan çıkmaz.
 *  - Kadraj gövdeye bağlıdır, kola değil: atışta kol hızla oynarken görüntü oynamaz. Kolun uzandığı yer için pay bırakılır.
 *  - Sağ üstteki köşe penceresi yüzü ve kolu kapatmasın diye kişi görüntünün soluna ya da altına yerleştirilir.
 *  - Atış yerinde duran izlenir; arkadan geçen (hızlı, küçük ya da uzak) alınmaz. Kişi yoksa yavaşça geniş kadraja dönülür.
 */
import { KOSE, KOSE_YERI } from '../ortak/istanbul/kamera';

/** MediaPipe'ın 33 vücut noktasından biri; x, y 0–1 */
export type Nokta = { x: number; y: number; visibility?: number };
/** Pikselle: gövdenin ortası, omuz–kalça boyu, baş–kol–kalça kutusu */
export type Kisi = { x: number; y: number; boy: number; sol: number; sag: number; ust: number; alt: number };
/** Kaynak görüntüden kesilecek kare (piksel) */
export type Kadraj = { x: number; y: number; s: number };

const sinir = (v: number, a: number, b: number) => Math.min(Math.max(v, a), Math.max(a, b));
const ort = (l: Nokta[]) => ({ x: l.reduce((t, n) => t + n.x, 0) / l.length, y: l.reduce((t, n) => t + n.y, 0) / l.length });
export function kisiKur(l: readonly Nokta[], W: number, H: number): Kisi | null {
  const gor = (...no: number[]) => no.map((i) => l[i]).filter((n) => n && (n.visibility ?? 1) >= 0.5).map((n) => ({ x: n.x * W, y: n.y * H }));
  const omuzlar = gor(11, 12); if (!omuzlar.length) return null;
  const omuz = ort(omuzlar), kalcalar = gor(23, 24), bas = gor(0, 7, 8), kollar = gor(13, 14, 15, 16), b = bas.length ? ort(bas) : null;
  const kalca = kalcalar.length ? ort(kalcalar) : { x: omuz.x, y: omuz.y + (b ? 2.4 * Math.max(0, omuz.y - b.y) : 0) };
  const boy = Math.hypot(kalca.x - omuz.x, kalca.y - omuz.y); if (!(boy > H * 0.04) || !Number.isFinite(boy)) return null;
  const xs = [...omuzlar, ...kollar].map((n) => n.x).concat(b ? [b.x - boy * 0.22, b.x + boy * 0.22] : []);
  return { x: (omuz.x + kalca.x) / 2, y: (omuz.y + kalca.y) / 2, boy, sol: Math.min(...xs), sag: Math.max(...xs), ust: b ? b.y - boy * 0.4 : omuz.y - boy * 0.85, alt: kalca.y };
}

type Hedef = Kisi & { t: number; hiz: number; /** yatay yürüyüş (piksel/sn, yumuşatılmış) ve son ham yer */ vx: number; hamX: number; /** gövdenin ortasından kolların ve başın uzandığı yer, gövde boyu cinsinden */ uz: { sol: number; sag: number; ust: number } };
type Aday = { k: Kisi; ilk: number; t: number; hiz: number };
/** Üstel yumuşatma katsayısı: dt sonra farkın ne kadarı kapanır */
const pay = (dt: number, sure: number) => 1 - Math.exp(-Math.max(0, dt) / sure);
/** Kritik sönümlü yay: hedefe yumuşak kalkıp yumuşak durur, titremez, geçip geri gelmez */
function yay(v: { d: number; h: number }, hedef: number, sure: number, dt: number) {
  const w = 2 / sure, x = w * dt, e = 1 / (1 + x + 0.48 * x * x + 0.235 * x ** 3), f = v.d - hedef, g = (v.h + w * f) * dt; v.h = (v.h - w * g) * e; v.d = hedef + (f + g) * e;
}

export const TAKIP = { /** atış yerine bu kadar yakın olan "çizgide" sayılır (görüntü eninin payı) */ cizgi: 0.13, uzak: 0.24, /** ms */ kayip: 1_200, bekle: 1_500, tut: 500, devral: 800, uzaktan: 2_500, /** en çok yakınlaştırma: kaynağın kısa kenarının payı */ enKucuk: 0.42, /** yürürken önüne bırakılan yer: algılama ve yumuşatmanın gecikmesi (sn) */ onde: 1.1 };

export class Takipci {
  private hedef: Hedef | null = null; private aday: Aday | null = null; private devralan: Aday | null = null; private kayip = -Infinity; private secim = 0;
  private nisan: Kadraj; private hareket = true; private son = -1; private x; private y; private ls;
  /** yer: kullanıcının işaretlediği atış yeri (0–1); işaretlenmediyse görüntünün ortası */
  constructor(readonly W: number, readonly H: number, private yer: readonly [number, number] = [0.5, 0.55]) {
    this.nisan = this.genis(); this.x = { d: this.nisan.x + this.nisan.s / 2, h: 0 }; this.y = { d: this.nisan.y + this.nisan.s / 2, h: 0 }; this.ls = { d: Math.log(this.nisan.s), h: 0 };
  }
  get izliyor() { return !!this.hedef; }
  yerKoy(yer: readonly [number, number]) { this.yer = yer; this.hedef = this.aday = this.devralan = null; this.kayip = -Infinity; }
  /** İzlemeyi bırakır, yavaşça geniş kadraja döner */
  birak() { this.yerKoy(this.yer); }
  /** Geniş kadraj: kesilebilen en büyük kare, atış yeri köşe penceresinin solunda */
  genis(): Kadraj { const s = Math.min(this.W, this.H); return { x: sinir(this.yer[0] * this.W - s * 0.36, 0, this.W - s), y: sinir(this.yer[1] * this.H - s / 2, 0, this.H - s), s }; }
  private uzaklik(k: Kisi) { return Math.hypot(k.x - this.yer[0] * this.W, (k.y - this.yer[1] * this.H) * 0.4) / this.W; }
  /** a ile b aynı kişi olabilir mi (küçük: olabilir) */
  private benzer(a: Kisi, b: Kisi) { return Math.hypot(a.x - b.x, a.y - b.y) / b.boy + 1.6 * Math.abs(Math.log(a.boy / b.boy)); }
  private adayla(a: Aday | null, k: Kisi, t: number): Aday {
    if (!a || this.benzer(k, a.k) > 0.9 + (t - a.t) / 500) return { k, ilk: t, t, hiz: 0 };
    const dt = Math.max(1, t - a.t), v = Math.hypot(k.x - a.k.x, k.y - a.k.y) / k.boy / (dt / 1000); return { k, ilk: a.ilk, t, hiz: a.hiz + (v - a.hiz) * pay(dt, 400) };
  }

  /** Yeni algılama (saniyede birkaç kez). t: ms */
  gor(kisiler: readonly Kisi[], t: number) {
    const h = this.hedef; let bulunan: Kisi | null = null;
    if (h) {
      const esik = 0.9 + Math.min(1.6, ((t - h.t) / 1000) * 1.6), yakin = kisiler.map((k) => [this.benzer(k, h), k] as const).sort((a, b) => a[0] - b[0])[0];
      if (yakin && yakin[0] < esik) bulunan = yakin[1];
      else if (t - h.t > TAKIP.kayip) { this.hedef = null; this.kayip = t; }
    }
    if (h && bulunan) {
      const dt = t - h.t, v = Math.hypot(bulunan.x - h.x, bulunan.y - h.y) / bulunan.boy / (Math.max(1, dt) / 1000), hizli = pay(dt, 260), yavas = pay(dt, 900), uz = this.uzanim(bulunan);
      // Kol uzanınca yer hemen açılır, geri çekilince uzun süre saklanır: her atışta kadraj daralıp genişlemesin
      const kol = (a: number, b: number) => (b > a ? a + (b - a) * pay(dt, 300) : a + (b - a) * pay(dt, 25_000));
      Object.assign(h, { x: h.x + (bulunan.x - h.x) * hizli, y: h.y + (bulunan.y - h.y) * hizli, boy: h.boy + (bulunan.boy - h.boy) * yavas, hiz: h.hiz + (v - h.hiz) * pay(dt, 400), vx: h.vx + (((bulunan.x - h.hamX) / Math.max(1, dt)) * 1000 - h.vx) * pay(dt, 350), hamX: bulunan.x, t, uz: { sol: kol(h.uz.sol, uz.sol), sag: kol(h.uz.sag, uz.sag), ust: h.uz.ust + (uz.ust - h.uz.ust) * yavas } });
      // Atış yerine başkası geçtiyse ve izlenen oradan ayrıldıysa ona geçilir (aynı mekânda sıra değişimi)
      const sirada = this.uzaklik(h) > TAKIP.uzak ? kisiler.filter((k) => k !== bulunan && this.uzaklik(k) < TAKIP.cizgi && k.boy > h.boy * 0.6).sort((a, b) => this.uzaklik(a) - this.uzaklik(b))[0] : undefined;
      this.devralan = sirada ? this.adayla(this.devralan, sirada, t) : null;
      if (this.devralan && t - this.devralan.ilk >= TAKIP.devral && this.devralan.hiz < 0.8) { this.al(this.devralan.k, t); this.devralan = null; }
      this.aday = null; return;
    }
    if (this.hedef) return;   // bir an görünmedi: beklenir
    const enBoy = Math.max(0, ...kisiler.map((k) => k.boy)), puan = (k: Kisi) => this.uzaklik(k) / 0.25 + 0.8 * (1 - k.boy / enBoy), iyi = [...kisiler].sort((a, b) => puan(a) - puan(b))[0];
    if (!iyi) { if (this.aday && t - this.aday.t > 700) this.aday = null; return; }
    this.aday = this.adayla(this.aday, iyi, t); const dur = t - this.aday.ilk, yakin = this.uzaklik(iyi) < TAKIP.uzak;
    // Yürüyüp geçen alınmaz; çizgide duran hemen, uzakta duran ancak uzun süre durursa alınır
    if (this.aday.hiz < 0.8 && dur >= (yakin ? TAKIP.tut : TAKIP.uzaktan)) { this.al(iyi, t); this.aday = null; }
  }
  private uzanim(k: Kisi) { return { sol: sinir((k.x - k.sol) / k.boy, 0.55, 1.9), sag: sinir((k.sag - k.x) / k.boy, 0.55, 1.9), ust: sinir((k.y - k.ust) / k.boy, 0.9, 1.7) }; }
  private al(k: Kisi, t: number) { this.hedef = { ...k, t, hiz: 0, vx: 0, hamX: k.x, uz: this.uzanim(k) }; this.hareket = true; }

  /** İzlenen kişinin baş, gövde ve kollarını köşe penceresinin dışında tutan en yakın kadraj. Yürüyorsa gittiği yönde yer bırakılır: görüntü hep biraz geriden gelir, kişi kenardan taşmasın */
  private kur(h: Hedef): Kadraj {
    const hz = Math.abs(h.vx) / h.boy, on = h.vx * TAKIP.onde * sinir((hz - 0.3) / 0.4, 0, 1);   // yerinde sallanma sayılmaz
    const enBuyuk = Math.min(this.W, this.H), k = { sol: h.x - h.uz.sol * h.boy + Math.min(0, on), sag: h.x + h.uz.sag * h.boy + Math.max(0, on), ust: h.y - h.uz.ust * h.boy, alt: h.y + 0.68 * h.boy }, en = k.sag - k.sol, boy = k.alt - k.ust, ustAlt = k.ust + boy * 0.55;
    const yerlestir = (ek: number, s0: number, x: (s: number) => number, y: (s: number) => number) => {
      const s = sinir(s0, enBuyuk * TAKIP.enKucuk, enBuyuk), c = { x: sinir(x(s), 0, this.W - s), y: sinir(y(s), 0, this.H - s), s };
      // Yüz ve kollar (gövdenin üst yarısı) köşe penceresinin altında kalıyor mu, kadrajdan taşıyor mu
      const kx = c.x + s * (1 - KOSE_YERI.en), ky = c.y + s * KOSE_YERI.boy, kapali = (Math.max(0, k.sag - Math.max(k.sol, kx)) / en) * (Math.max(0, Math.min(ustAlt, ky) - k.ust) / (ustAlt - k.ust));
      const tasan = (Math.max(0, c.x - k.sol) + Math.max(0, k.sag - c.x - s)) / en + (Math.max(0, c.y - k.ust) + Math.max(0, k.alt - c.y - s)) / boy; return { c, bedel: ek + s / enBuyuk + (kapali > 0 ? 0.3 + 3 * kapali : 0) + 3 * tasan };
    };
    // Önce rahat paylarla; kişi görüntünün kenarındaysa dar paylarla. Her birinde kişi ya solda ya altta durur
    const secenek = ([[KOSE, 0.035, 0], [KOSE_YERI, 0.012, 0.12]] as const).flatMap(([q, p, ek]) => [
      yerlestir(ek, Math.max(en / (1 - q.en - 2 * p), boy / (1 - 2 * p)), (s) => k.sol - p * s - Math.max(0, (1 - q.en - 2 * p) * s - en) / 2, (s) => (k.ust + k.alt) / 2 - s / 2),
      yerlestir(ek, Math.max(en / (1 - 2 * p), boy / (1 - q.boy - 2 * p)), (s) => (k.sol + k.sag) / 2 - s / 2, (s) => k.alt + p * s - s)]);
    const iyi = secenek.reduce((x, o, i) => (o.bedel < secenek[x].bedel ? i : x), 0); if (secenek[iyi].bedel < secenek[this.secim].bedel - 0.15) this.secim = iyi;
    return secenek[this.secim].c;
  }

  /** Bu karede yayınlanacak yer (her karede bir kez). t: ms */
  kare(t: number): Kadraj {
    const dt = this.son < 0 ? 0 : Math.min(0.25, (t - this.son) / 1000), h = this.hedef; this.son = t; let sure = 0.6;
    if (h) {
      const y = this.kur(h), o = (k: Kadraj) => [k.x + k.s / 2, k.y + k.s / 2] as const, [ax, ay] = o(y), [bx, by] = o(this.nisan);
      // Küçük salınımda görüntü durur; eşik aşılınca yeni yere kadar gider, sonra yine durur
      if (Math.hypot(ax - bx, ay - by) / y.s > 0.045 || Math.abs(Math.log(y.s / this.nisan.s)) > 0.09) this.hareket = true;
      if (this.hareket) { this.nisan = y; if (Math.hypot(ax - this.x.d, ay - this.y.d) / y.s < 0.012 && Math.abs(Math.log(y.s) - this.ls.d) < 0.015) this.hareket = false; }
      const s = Math.exp(this.ls.d); if (h.x - h.boy * 0.5 < this.x.d - s / 2 || h.x + h.boy * 0.5 > this.x.d + s / 2) sure = 0.38;   // kadrajdan çıkmak üzere
    } else if (t - this.kayip > TAKIP.bekle) { this.nisan = this.genis(); sure = 2.2; this.hareket = true; }
    yay(this.x, this.nisan.x + this.nisan.s / 2, sure, dt); yay(this.y, this.nisan.y + this.nisan.s / 2, sure, dt); yay(this.ls, Math.log(this.nisan.s), sure * 1.25, dt);
    const s = Math.min(Math.exp(this.ls.d), this.W, this.H); return { x: sinir(this.x.d - s / 2, 0, this.W - s), y: sinir(this.y.d - s / 2, 0, this.H - s), s };
  }
}
