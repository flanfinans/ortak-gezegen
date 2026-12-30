/**
 * Kameradan yayına giden görüntü. Tahta kamerası olduğu gibi gider; oyuncu kamerasında kişi bu cihazda, ayrı iş parçacığında algılanır, etrafı
 * kesilir (takip.ts). Görüntü kaydedilmez. Takip kapalıyken, model yokken ya da cihaz zorlanınca atış yerinin çevresindeki sabit geniş kare gider;
 * daha da zorlanırsa kameranın kendi görüntüsü. Yayın kesilmez. Kare yalnız kamera yeni kare verince çizilir: hiçbiri iki kez gitmez.
 */
import type { KamRol } from '../ortak/istanbul/kamera';
import { tahtaPuani } from '../../ev-sahibi/kamera-aday';
import { algilayiciAc, algiVar, type Algilayici } from './algilayici';
import { algiAraligi, Kademe, type Yuk } from './kademe';
import { kisiKur, Takipci, type Kadraj } from './takip';
import { YirtikBakici } from './yirtik';

/** Telefonun ön ya da arka kamerası */
export type Yon = 'on' | 'arka';
export type Secim = { /** belirli bir kamera (deviceId); yoksa yön */ aygit: string | null; yon: Yon };
export type Aygit = { id: string; ad: string };
type Yuzlu = MediaTrackSettings & { faceFraming?: boolean };
/** ms: görüntü bu kadar süre bit bit aynı kalırsa kamera gitmiştir (gerçek kamerada her karede ufak fark olur) · yeni takılan kameranın uyanma payı · tarayıcı kamerayı bu sürede açamazsa vazgeçilir */
const DONUK = 4_000, UYANMA = 12_000, ACILIS = 25_000, /** kamera çevrilirken */ CEVIR = 5_000, GOZ = { en: 96, boy: 54, ara: 500 };
const kapat = (a: MediaStream | null) => { for (const t of a?.getTracks() ?? []) t.stop(); };
const sureli = (p: Promise<MediaStream>, sure = ACILIS) => new Promise<MediaStream>((coz, red) => { let gec = false; const z = setTimeout(() => { gec = true; red(new DOMException('kamera cevap vermedi', 'TimeoutError')); }, sure); p.then((a) => { clearTimeout(z); if (gec) kapat(a); else coz(a); }, (e) => { clearTimeout(z); red(e); }); });
export const kameraAdi = (ad: string) => ad.replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)\s*$/i, '').trim();

export class Cekim {
  readonly video = document.createElement('video'); private tuval = document.createElement('canvas'); private kucuk = document.createElement('canvas'); private akis: MediaStream | null = null; private kesik: MediaStreamTrack | null = null;
  private algi: Algilayici | null = null; private algiAciliyor = false; private algiOlmadi = 0; private algiSonra = 0; private takipci: Takipci | null = null; private kademe = new Kademe(); private sonAlgi = -1e9; private algiSure = 0; private kareler = 0; private sonOlcum = 0; private cpu = false; private sonKare = -1; private taban = 0; private atla = 0; private yirtikci = new YirtikBakici();
  yuk: Yuk = 0; kadraj: Kadraj | null = null; /** iPad'in Center Stage'i gibi cihazın kendi takibi açık: bizimki karışmaz */ cihazTakibi = false; /** kameranın verdiği kare hızı */ fps = 0; /** sırası gelen ya da gelmek üzere olan: tam hız ve takip */ sirada = true; /** yayının kısa kenarı (kalite.ts) */ kenar = 540; /** görüntü yırtık geliyor: kamera yeniden açılmalı */ yirtik = false;
  constructor(public rol: KamRol, public takip: boolean, public yer: [number, number], private degisti: () => void) {
    const v = this.video; v.muted = true; v.autoplay = true; v.playsInline = true; v.setAttribute('playsinline', ''); this.tuval.width = this.tuval.height = this.kenar;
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
  private get algilar() { return this.kesiyor && this.takip && !this.cihazTakibi && this.yuk < 2 && !!this.algi && !this.algi.bitti; }
  get izliyor() { return this.algilar && !!this.takipci?.izliyor; }
  /** Açık olan ön kamera mı, arka mı; bilinmiyorsa null */
  get yon(): Yon | null { const y = this.ham?.getSettings().facingMode; return y === 'user' ? 'on' : y === 'environment' ? 'arka' : null; }
  /** Cihazın hem ön hem arka kamerası var mı */
  async cift() {
    const l = (await navigator.mediaDevices.enumerateDevices().catch(() => [])).filter((d) => d.kind === 'videoinput'), y = l.map((d) => (d as InputDeviceInfo).getCapabilities?.().facingMode?.[0]);
    return l.length > 1 && (y.some((x) => !x) || new Set(y).size > 1);
  }
  /** Kamera çevriliyor: yenisinin ilk karesine kadar izleyenlerde son kare durur; yayın kesilmez, bağlantı yenilenmez */
  private bekleten = false; private sonBekleten = 0;
  private beklet() {
    const v = this.video, c = this.tuval; if (this.bekleten || !this.akiyor || !v.videoWidth) return;
    if (this.kesiyor) void this.cikis; else { c.width = Math.round(v.videoWidth / this.kucult); c.height = Math.round(v.videoHeight / this.kucult); c.getContext('2d', { alpha: false })!.drawImage(v, 0, 0, c.width, c.height); this.kesik = c.captureStream().getVideoTracks()[0]; }
    this.bekleten = true;
  }
  /** Yeni açılan kameradan ilk kare geldi mi */
  async geldi(sure: number) { for (const t = performance.now(); performance.now() - t < sure; ) { if (this.acik && this.sonKare >= 0) return true; await new Promise((r) => setTimeout(r, 40)); } return false; }
  /** Yayına verilecek görüntü */
  get cikis(): MediaStreamTrack | null {
    if (this.bekleten) return this.kesik;
    if (!this.akiyor) return null; if (!this.kesiyor) return this.ham; if (!this.kesik || this.kesik.readyState !== 'live') { this.kesik = this.tuval.captureStream().getVideoTracks()[0]; try { this.kesik.contentHint = 'motion'; } catch { /* eski tarayıcı */ } } return this.kesik;
  }
  /** Kameranın görüntüsü olduğu gibi gidiyorsa kaç kat küçültülecek (kesilen görüntü zaten istenen boyda çizilir) */
  get kucult() { const v = this.video; return this.kesiyor || !v.videoWidth ? 1 : Math.max(1, Math.min(v.videoWidth, v.videoHeight) / this.kenar); }
  /** geri: kopan kamera yeniden açılıyor */
  /** mik: ilk açılışta mikrofon da istenir (tek izin penceresi). Ses ayrı verilir; mikrofon açılamazsa kamera yine açılır · cevir: ön ile arka arasında geçiliyor, tam istenen taraf açılır ya da hiç açılmaz */
  async ac(s: Secim, geri = false, mik: { istek: MediaTrackConstraints; al: (t: MediaStreamTrack) => void } | null = null, cevir = false) {
    // En çok 720p: 1080p çekmek telefonu ısıtıyor ve akışı bozuyordu
    const oyuncu = this.rol === 'oyuncu', yuz = s.yon === 'on' ? 'user' : 'environment', kip = s.aygit ? { deviceId: { exact: s.aygit } } : { facingMode: cevir ? { exact: yuz } : { ideal: yuz } };
    if (cevir) this.beklet(); this.birak(); /* telefon iki kamerayı birden açamaz: önce eskisi kapanır */ const n = this.nesil, video = { ...kip, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 } }, iste = (audio: false | MediaTrackConstraints) => sureli(navigator.mediaDevices.getUserMedia({ audio, video }), cevir ? CEVIR : ACILIS);
    const akis = await (mik ? iste(mik.istek).catch((e: Error) => { if (e.name === 'TimeoutError') throw e; return iste(false); }) : iste(false)); for (const t of akis.getAudioTracks()) { akis.removeTrack(t); if (mik && n === this.nesil) mik.al(t); else t.stop(); }
    if (n !== this.nesil) { kapat(akis); throw new DOMException('başka kamera istendi', 'AbortError'); }
    this.akis = akis; this.kanitli = !geri; this.oynadi = 0; this.iz = null; this.yirtikci.sifirla(geri); this.yirtik = false; this.sonKare = -1; this.sonGoz = this.sonDegisim = performance.now(); const t = akis.getVideoTracks()[0]; try { t.contentHint = oyuncu ? 'motion' : 'detail'; } catch { /* eski tarayıcı */ }
    t.addEventListener('ended', () => { if (this.akis === akis) this.degisti(); }); await this.kendiTakibi(t); t.addEventListener('configurationchange', () => void this.kendiTakibi(t).then(this.degisti));
    this.video.srcObject = akis; void this.video.play().catch(() => null);   /* beklenmez: görüntü gelmeyen kamerada hiç bitmez */ this.takipci = null; this.kademe = new Kademe(); this.yuk = 0; this.sonOlcum = 0; this.taban = 0; this.degisti();
  }
  /** Cihazın kendi yüz takibi varsa kapatılır; kapanmıyorsa bizimki kapanır, ikisi çakışmaz */
  private async kendiTakibi(t: MediaStreamTrack) {
    const acikMi = () => (t.getSettings() as Yuzlu).faceFraming === true; if (acikMi()) await t.applyConstraints({ advanced: [{ faceFraming: false } as MediaTrackConstraintSet] }).catch(() => null); this.cihazTakibi = acikMi();
  }
  birak() { this.nesil++; kapat(this.akis); this.akis = null; this.video.srcObject = null; this.takipci = null; this.kadraj = null; if (!this.bekleten) { this.kesik?.stop(); this.kesik = null; } }
  /** Çevirme olmadı, eski kamera da açılamadı */
  vazgec() { this.bekleten = false; this.birak(); }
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
    const p = new Uint8Array(y.buffer), v2 = new Uint8Array(y.length); for (let i = 0, j = 0; i < v2.length; i++, j += 4) v2[i] = (p[j] * 77 + p[j + 1] * 150 + p[j + 2] * 29) >> 8; if (this.yirtikci.bak({ en: GOZ.en, boy: GOZ.boy, v: v2 })) this.yirtik = true;
  }
  /** Karede dart tahtası görünüyor mu (0–1); ilk tanıtmada iki kameranın görevini ayırmak için */
  tahtaPuani() { const v = this.video; if (!this.akiyor || !v.videoWidth) return 0; const c = document.createElement('canvas'); c.width = 240; c.height = Math.round((240 * v.videoHeight) / v.videoWidth); const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(v, 0, 0, c.width, c.height); return tahtaPuani({ en: c.width, boy: c.height, v: g.getImageData(0, 0, c.width, c.height).data }); }
  /** Telefonda sayfa arkadayken kamerayı işletim sistemi durdurur; kopma sayılmaz */
  gozdenKacti(t: number) { this.sonGoz = this.sonDegisim = t; }

  private algiAc() {
    if (this.algi?.bitti) { this.algi = null; this.algiOlmadi++; this.algiSonra = performance.now() + 30_000; this.takipci?.birak(); this.degisti(); }   // algılama bozuldu: geniş görüntüyle sürer, bir süre sonra yeniden denenir
    if (this.algi || this.algiAciliyor || this.algiOlmadi > 2 || performance.now() < this.algiSonra || !algiVar()) return; this.algiAciliyor = true;
    algilayiciAc((l, t, sure) => { this.algiSure += (sure - this.algiSure) * 0.3; const p = this.takipci; if (p && this.algilar) p.gor(l.map((x) => kisiKur(x, p.W, p.H)).filter((x) => x !== null), t); })
      .then((x) => { this.algi = x; }, () => { this.algiOlmadi++; this.algiSonra = performance.now() + 30_000; }).finally(() => { this.algiAciliyor = false; this.degisti(); });
  }
  /** Kare görünür görünmez çizilir; tarayıcı bunu söylemiyorsa (sayfa arkada, eski sürüm) sayaç bakar */
  private kareSor() { const v = this.video as HTMLVideoElement & { requestVideoFrameCallback?: (f: () => void) => number }; if (this.kareBekler || !v.requestVideoFrameCallback) return; this.kareBekler = true; v.requestVideoFrameCallback(() => { this.kareBekler = false; if (this.calisiyor && this.acik) { this.kareSor(); this.vur(performance.now()); } }); }
  private kareBekler = false; private calisiyor = false;
  dur() { this.calisiyor = false; }

  /** Sayacın her vuruşunda (saniyede 60) ve her yeni karede: yeni kare yoksa iş yapılmaz */
  vur(t: number) {
    this.calisiyor = true; if (this.bekleten && t - this.sonBekleten > 150) { this.sonBekleten = t; this.tuval.getContext('2d', { alpha: false })!.drawImage(this.tuval, 0, 0); } if (this.acik) this.bak(t); if (!this.acik || this.video.readyState < 2) return; const v = this.video, W = v.videoWidth, H = v.videoHeight; if (!W || !H) return; this.kareSor();
    // Telefon uyanırken ya da sekme geri gelirken video durmuş olabilir
    if (v.paused) void v.play().catch(() => null);
    if (!this.sonOlcum) { this.sonOlcum = t; this.kareler = 0; }
    if (t - this.sonOlcum >= 2_000) { this.fps = (this.kareler * 1000) / (t - this.sonOlcum); this.kareler = 0; this.sonOlcum = t; this.taban = Math.max(this.taban, this.fps); /* loş yerde kamera kendiliğinden yavaş çeker: bu zorlanma sayılmaz */ const once = this.yuk; if (this.rol === 'oyuncu') this.yuk = this.kademe.olc({ t, fps: this.fps, istenen: Math.min(this.taban, 30), algi: this.algilar && this.sirada ? this.algiSure : 0, cpu: this.cpu }); if (once !== this.yuk) { if (this.yuk >= 2) this.takipci?.birak(); if (this.yuk === 3) this.takipci = null; this.degisti(); } }
    if (v.currentTime === this.sonKare) return; this.sonKare = v.currentTime; this.kareler++; if (this.bekleten) { this.bekleten = false; if (!this.kesiyor) { this.kesik?.stop(); this.kesik = null; } this.degisti(); } if (!this.kesiyor) { this.kadraj = null; return; } if (!this.sirada && ++this.atla % 2) return;   // sırası değil: yarı hız
    if (this.takip && !this.cihazTakibi && this.sirada) this.algiAc();
    if (!this.takipci || this.takipci.W !== W || this.takipci.H !== H) this.takipci = new Takipci(W, H, this.yer);
    if (!this.algilar || !this.sirada) { if (this.takipci.izliyor) this.takipci.birak(); }
    else if (t - this.sonAlgi >= algiAraligi(this.yuk, this.sirada) && !this.algi!.dolu) {
      this.sonAlgi = t; const o = 640 / Math.max(W, H), k = this.kucuk, en = Math.round(W * o), boy = Math.round(H * o); if (k.width !== en || k.height !== boy) { k.width = en; k.height = boy; }
      k.getContext('2d')!.drawImage(v, 0, 0, en, boy); this.algi!.bul(k, t);
    }
    const c = this.tuval; if (c.width !== this.kenar || c.height !== this.kenar) c.width = c.height = this.kenar;
    const q = (this.kadraj = this.takipci.kare(t)); c.getContext('2d', { alpha: false })!.drawImage(v, q.x, q.y, q.s, q.s, 0, 0, c.width, c.height);
  }
}
