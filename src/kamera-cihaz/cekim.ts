/**
 * Kameradan yayına giden görüntü. Tahta kamerası olduğu gibi gider; oyuncu kamerasında kişi bu cihazda algılanır, etrafı kesilip
 * büyütülür (takip.ts). Ses hiç istenmez, görüntü kaydedilmez. Takip kapalıyken, model yokken ya da cihaz zorlanınca atış yerinin çevresindeki
 * sabit geniş kare gider; daha da zorlanırsa kameranın kendi görüntüsü. Yayın kesilmez.
 */
import type { KamRol } from '../ortak/istanbul/kamera';
import { algilayiciAc, algiVar, type Algilayici } from './algilayici';
import { algiAraligi, Kademe, type Yuk } from './kademe';
import { kisiKur, Takipci, type Kadraj } from './takip';

export type Secim = { /** belirli bir kamera (deviceId); yoksa yön */ aygit: string | null; yon: 'on' | 'arka' };
export type Aygit = { id: string; ad: string };
type Yuzlu = MediaTrackSettings & { faceFraming?: boolean };
const CIKIS = 960;   // yayınlanan karenin kenarı; H264'ün 3.1 seviyesinde 30 kare sınırı
/** ms: görüntü bu kadar süre bit bit aynı kalırsa kamera gitmiştir (gerçek kamerada her karede ufak fark olur) · yeni takılan kameranın uyanma payı · tarayıcı kamerayı bu sürede açamazsa vazgeçilir */
const DONUK = 6_000, UYANMA = 12_000, ACILIS = 25_000, GOZ = { en: 96, boy: 54, ara: 500 };
const kapat = (a: MediaStream | null) => { for (const t of a?.getTracks() ?? []) t.stop(); };
const sureli = (p: Promise<MediaStream>) => new Promise<MediaStream>((coz, red) => { let gec = false; const z = setTimeout(() => { gec = true; red(new DOMException('kamera cevap vermedi', 'TimeoutError')); }, ACILIS); p.then((a) => { clearTimeout(z); if (gec) kapat(a); else coz(a); }, (e) => { clearTimeout(z); red(e); }); });
export const kameraAdi = (ad: string) => ad.replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)\s*$/i, '').trim();

export class Cekim {
  readonly video = document.createElement('video'); private tuval = document.createElement('canvas'); private kucuk = document.createElement('canvas'); private akis: MediaStream | null = null; private kesik: MediaStreamTrack | null = null;
  private algi: Algilayici | null = null; private algiAciliyor = false; private algiOlmadi = false; private takipci: Takipci | null = null; private kademe = new Kademe(); private sonAlgi = -1e9; private algiSure = 0; private kareler = 0; private sonOlcum = 0; private cpu = false; private sonKare = -1; private taban = 0;
  yuk: Yuk = 0; kadraj: Kadraj | null = null; /** iPad'in Center Stage'i gibi cihazın kendi takibi açık: bizimki karışmaz */ cihazTakibi = false; /** ölçülen kare hızı */ fps = 0; sirada = true;
  constructor(public rol: KamRol, public takip: boolean, public yer: [number, number], private degisti: () => void) {
    const v = this.video; v.muted = true; v.autoplay = true; v.playsInline = true; v.setAttribute('playsinline', ''); this.tuval.width = this.tuval.height = CIKIS;
  }
  get acik() { return this.akis?.getVideoTracks()[0]?.readyState === 'live'; }
  private nesil = 0; private goz = document.createElement('canvas'); private iz: Uint32Array | null = null; private sonGoz = 0; private sonDegisim = 0; private oynadi = 0; private kanitli = true;
  /** Açık ve gerçekten görüntü veriyor. Koptuktan sonra yeniden açılan kamera, görüntüsü oynayana kadar yayına verilmez */
  get akiyor() { return this.acik && this.kanitli; }
  /** Açık görünüyor ama görüntü donmuş, siyah ya da hiç gelmiyor */
  get donuk() { return this.acik && this.sonGoz - this.sonDegisim > (this.kanitli ? DONUK : UYANMA); }
  get ham() { return this.akis?.getVideoTracks()[0] ?? null; }
  get aygitAdi() { return kameraAdi(this.ham?.label ?? ''); }
  /** Oyuncu görüntüsü burada kareye kesiliyor mu */
  get kesiyor() { return this.rol === 'oyuncu' && this.yuk < 3; }
  /** Kişi algılanıyor mu */
  private get algilar() { return this.kesiyor && this.takip && !this.cihazTakibi && this.yuk < 2 && !!this.algi; }
  get izliyor() { return this.algilar && !!this.takipci?.izliyor; }
  /** Yayına verilecek görüntü */
  get cikis(): MediaStreamTrack | null {
    if (!this.akiyor) return null; if (!this.kesiyor) return this.ham; if (!this.kesik || this.kesik.readyState !== 'live') { this.kesik = this.tuval.captureStream(30).getVideoTracks()[0]; try { this.kesik.contentHint = 'motion'; } catch { /* eski tarayıcı */ } } return this.kesik;
  }
  /** geri: kopan kamera yeniden açılıyor */
  async ac(s: Secim, geri = false) {
    // Oyuncu kamerası olabildiğince geniş ve net çeker (içinden kesilecek); tahta için 720p yeter
    const oyuncu = this.rol === 'oyuncu', kip = s.aygit ? { deviceId: { exact: s.aygit } } : { facingMode: { ideal: s.yon === 'on' ? 'user' : 'environment' } };
    this.birak(); const n = this.nesil, akis = await sureli(navigator.mediaDevices.getUserMedia({ audio: false, video: { ...kip, width: { ideal: oyuncu ? 1920 : 1280 }, height: { ideal: oyuncu ? 1080 : 720 }, frameRate: { ideal: 30, max: 30 } } }));
    if (n !== this.nesil) { kapat(akis); throw new DOMException('başka kamera istendi', 'AbortError'); }
    this.akis = akis; this.kanitli = !geri; this.oynadi = 0; this.iz = null; this.sonGoz = this.sonDegisim = performance.now(); const t = akis.getVideoTracks()[0]; try { t.contentHint = oyuncu ? 'motion' : 'detail'; } catch { /* eski tarayıcı */ }
    t.addEventListener('ended', () => { if (this.akis === akis) this.degisti(); }); await this.kendiTakibi(t); t.addEventListener('configurationchange', () => void this.kendiTakibi(t).then(this.degisti));
    this.video.srcObject = akis; void this.video.play().catch(() => null);   /* beklenmez: görüntü gelmeyen kamerada hiç bitmez */ this.takipci = null; this.kademe = new Kademe(); this.yuk = 0; this.sonOlcum = 0; this.taban = 0; this.degisti();
  }
  /** Cihazın kendi yüz takibi varsa kapatılır; kapanmıyorsa bizimki kapanır, ikisi çakışmaz */
  private async kendiTakibi(t: MediaStreamTrack) {
    const acikMi = () => (t.getSettings() as Yuzlu).faceFraming === true; if (acikMi()) await t.applyConstraints({ advanced: [{ faceFraming: false } as MediaTrackConstraintSet] }).catch(() => null); this.cihazTakibi = acikMi();
  }
  birak() { this.nesil++; kapat(this.akis); this.akis = null; this.video.srcObject = null; this.takipci = null; this.kadraj = null; this.kesik?.stop(); this.kesik = null; }
  yerKoy(yer: [number, number]) { this.yer = yer; this.takipci?.yerKoy(yer); }
  /** Kodlayıcının söylediği: işlemci yetmiyor */
  zorlandi(cpu: boolean) { this.cpu = cpu; }
  async aygitlar(): Promise<Aygit[]> { const l = await navigator.mediaDevices.enumerateDevices().catch(() => []); return l.filter((d) => d.kind === 'videoinput' && d.deviceId).map((d, i) => ({ id: d.deviceId, ad: kameraAdi(d.label) || `Kamera ${i + 1}` })); }

  /**
   * Seçili kameranın şimdiki kimliği. GoPro'nun Mac uygulaması kablo her takıldığında kameraya yeni kimlik verir: kimlik bulunmazsa aynı adlı kamera alınır.
   * null: takılı değil · undefined: tarayıcı kameraları adıyla söylemiyor
   */
  async bul(id: string, ad: string | null): Promise<string | null | undefined> {
    const l = (await navigator.mediaDevices.enumerateDevices().catch(() => [])).filter((d) => d.kind === 'videoinput'); if (id && l.some((d) => d.deviceId === id)) return id;
    const ayni = ad && l.find((d) => d.deviceId && kameraAdi(d.label) === ad); return ayni ? ayni.deviceId : l.some((d) => !d.deviceId || !d.label) ? undefined : null;
  }
  /** Görüntü oynuyor mu: karenin seyrek noktalarına bakılır, hiçbir yere kaydedilmez */
  private bak(t: number) {
    if (t - this.sonGoz > 3_000) this.sonDegisim = t; /* beklemedeki sekmede bakılmamıştı: baştan sayılır */ else if (t - this.sonGoz < GOZ.ara) return; this.sonGoz = t; const v = this.video; if (v.readyState < 2 || !v.videoWidth) return;
    const g = this.goz; if (g.width !== GOZ.en) { g.width = GOZ.en; g.height = GOZ.boy; } const c = g.getContext('2d', { willReadFrequently: true })!; c.imageSmoothingEnabled = false; c.drawImage(v, 0, 0, GOZ.en, GOZ.boy);
    const y = new Uint32Array(c.getImageData(0, 0, GOZ.en, GOZ.boy).data.buffer), e = this.iz; this.iz = y; if (!e || y.every((x, i) => x === e[i])) return;
    this.sonDegisim = t; if (!this.kanitli && ++this.oynadi >= 2) { this.kanitli = true; this.degisti(); }
  }
  /** Telefonda sayfa arkadayken kamerayı işletim sistemi durdurur; kopma sayılmaz */
  gozdenKacti(t: number) { this.sonGoz = this.sonDegisim = t; }

  /** Her vuruşta (saniyede 30, sırası değilken 15) bir kez */
  vur(t: number) {
    if (this.acik) this.bak(t); if (!this.acik || this.video.readyState < 2) return; const v = this.video, W = v.videoWidth, H = v.videoHeight; if (!W || !H) return;
    // Telefon uyanırken ya da sekme geri gelirken video durmuş olabilir
    if (v.paused) void v.play().catch(() => null);
    if (v.currentTime !== this.sonKare) { this.sonKare = v.currentTime; this.kareler++; }
    if (!this.sonOlcum) { this.sonOlcum = t; this.kareler = 0; }
    if (t - this.sonOlcum >= 2_000) { this.fps = (this.kareler * 1000) / (t - this.sonOlcum); this.kareler = 0; this.sonOlcum = t; this.taban = Math.max(this.taban, this.fps); /* loş yerde kamera kendiliğinden yavaş çeker: bu zorlanma sayılmaz */ const once = this.yuk; if (this.rol === 'oyuncu') this.yuk = this.kademe.olc({ t, fps: this.fps, istenen: Math.min(this.taban, this.sirada ? 30 : 15), algi: this.algilar ? this.algiSure : 0, cpu: this.cpu }); if (once !== this.yuk) { if (this.yuk >= 2) this.takipci?.birak(); if (this.yuk === 3) this.takipci = null; this.degisti(); } }
    if (this.rol === 'oyuncu' && this.takip && !this.cihazTakibi && !this.algi && !this.algiAciliyor && !this.algiOlmadi && algiVar()) { this.algiAciliyor = true; algilayiciAc().then((a) => { this.algi = a; }, () => { this.algiOlmadi = true; }).finally(() => { this.algiAciliyor = false; this.degisti(); }); }
    if (!this.kesiyor) { this.kadraj = null; return; }
    if (!this.takipci || this.takipci.W !== W || this.takipci.H !== H) this.takipci = new Takipci(W, H, this.yer);
    if (!this.algilar) { if (this.takipci.izliyor) this.takipci.birak(); }
    else if (t - this.sonAlgi >= algiAraligi(this.yuk, this.sirada)) {
      this.sonAlgi = t; const o = 640 / Math.max(W, H), k = this.kucuk, en = Math.round(W * o), boy = Math.round(H * o); if (k.width !== en || k.height !== boy) { k.width = en; k.height = boy; }
      try { const b = performance.now(); k.getContext('2d')!.drawImage(v, 0, 0, en, boy); const l = this.algi!.bul(k, t); this.algiSure += (performance.now() - b - this.algiSure) * 0.3; this.takipci.gor(l.map((x) => kisiKur(x, W, H)).filter((x) => x !== null), t); }
      catch { this.algi = null; this.algiOlmadi = true; this.degisti(); return; }   // algılama bozuldu: geniş görüntüyle sürer
    }
    const q = (this.kadraj = this.takipci.kare(t)); this.tuval.getContext('2d', { alpha: false })!.drawImage(v, q.x, q.y, q.s, q.s, 0, 0, CIKIS, CIKIS);
  }
}
