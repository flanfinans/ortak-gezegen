/**
 * Oyuncunun mikrofonu: hangisi kullanılacak, açma, kopunca yenisine geçme. Yankı engelleme, gürültü azaltma ve otomatik ses seviyesi açıktır; ses tek kanaldır.
 * İkiden çok kanal veren kaydedicide (Zoom H8 gibi) mikrofonun takılı olduğu kanal bulunur; tarayıcı o zaman yankıyı silemediği için karşı taraf konuşurken ses kısılır.
 * Ses kaydedilmez.
 */
import { kanalSec, mikPuani, mikSec } from '../../ev-sahibi/kamera-aday';

export type MikHal = 'yok' | 'izin' | 'hazir';
const ISLENMIS = { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: { ideal: 1 } } as const;
const temizAd = (ad: string) => ad.replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)\s*$/i, '').trim();

export class Mikrofon {
  iz: MediaStreamTrack | null = null; ad = ''; hal: MikHal = 'yok'; /** sunucuya bildirilen uygunluk (0: yok) */ puan: 0 | 1 | 2 | 3 = 0; private ham: MediaStream | null = null; private id = ''; private aciliyor = false; private /** izin verilmedi: kullanıcı dokunmadan ya da izin açılmadan yeniden sorulmaz */ red = false; private kanal: { ctx: AudioContext; kapat: () => void } | null = null;
  /** karsi: karşı oyuncunun şu anki ses gücü */
  constructor(private telefon: boolean, private degisti: () => void, private karsi: () => number) {}
  /** İzin penceresi kamerayla birlikte tek kez çıksın diye ilk açılışta kameranın isteğine eklenir */
  get istek(): MediaTrackConstraints { return { ...ISLENMIS }; }
  get acik() { return this.iz?.readyState === 'live'; }
  /** Kameranın isteğiyle gelen ses: telefonda olduğu gibi kullanılır; bilgisayarda yalnız izin içindir, doğru mikrofon sonra seçilir */
  al(t: MediaStreamTrack) { this.red = false; if (!this.telefon || this.acik) { t.stop(); void this.bak(); return; } this.koy(new MediaStream([t]), t); }

  /** Takılı mikrofonlara bakar. Adlar izin verilmeden okunamaz: ad yoksa izin durumu sorulur */
  async bak() {
    const l = (await navigator.mediaDevices.enumerateDevices().catch(() => [])).filter((d) => d.kind === 'audioinput'); if (!l.length) { this.durum('yok', 0, ''); return null; }
    const p = this.acik ? 'granted' : await navigator.permissions?.query({ name: 'microphone' as PermissionName }).then((x) => x.state, () => 'prompt'); if (p === 'granted') this.red = false; if (p === 'denied' || this.red) { this.durum('izin', 0, ''); return null; }
    if (!l.some((d) => d.label)) { this.durum('hazir', 1, ''); return null; }
    if (this.telefon) { this.durum('hazir', 1, 'Telefonun mikrofonu'); return null; } const s = mikSec(l.map((d) => ({ id: d.deviceId, ad: temizAd(d.label) }))); this.durum(s ? 'hazir' : 'yok', s ? mikPuani(s.ad) : 0, s?.ad ?? ''); return s;
  }
  private durum(hal: MikHal, puan: 0 | 1 | 2 | 3, ad: string) { if (hal === this.hal && puan === this.puan && ad === this.ad) return; this.hal = hal; this.puan = puan; this.ad = ad; this.degisti(); }

  /** Açık değilse açar; daha uygun mikrofon takıldıysa ona geçer. Bir kez reddedilirse yeniden sormaz */
  async ac(elle = false): Promise<MediaStreamTrack | null> {
    if (this.aciliyor) return this.iz; this.aciliyor = true; if (elle) this.red = false;
    try {
      const s = await this.bak(); if (this.acik && (this.telefon || !s || s.id === this.id)) return this.iz; if (!this.acik && (this.hal === 'yok' || this.hal === 'izin')) return null;
      const a = await navigator.mediaDevices.getUserMedia({ audio: { ...ISLENMIS, ...(s ? { deviceId: { exact: s.id } } : {}) } }), t = a.getAudioTracks()[0], once = !s && !this.telefon; this.red = false;
      if (once) { const d = await this.bak(); if (d && d.id !== t.getSettings().deviceId) { t.stop(); this.aciliyor = false; return await this.ac(); } }   // izin yeni geldi: adlar artık okunuyor, doğrusu seçilir
      this.id = s?.id ?? t.getSettings().deviceId ?? ''; await this.koy(a, t); return this.iz;
    } catch (e) { this.red = (e as Error).name === 'NotAllowedError'; this.durum(this.red ? 'izin' : 'yok', 0, ''); return null; } finally { this.aciliyor = false; }
  }
  private async koy(a: MediaStream, t: MediaStreamTrack) {
    const eski = this.ham, eskiKanal = this.kanal; this.ham = a; this.kanal = null; let iz = t; const cok = (t.getCapabilities?.() as { channelCount?: { max?: number } } | undefined)?.channelCount?.max ?? 1;
    if (!this.telefon && cok > 2) iz = (await this.kanalAyir(t, cok).catch(() => null)) ?? t;
    iz.enabled = false; this.iz = iz; try { iz.contentHint = 'speech'; } catch { /* eski tarayıcı */ } t.addEventListener('ended', () => { if (this.ham === a) { this.birak(); this.degisti(); } }); if (eski && eski !== a) for (const x of eski.getTracks()) x.stop(); eskiKanal?.kapat(); this.degisti();
  }
  /** Çok kanallı kaydedici: işlenmemiş ses alınır, konuşulan kanal seçilip tek kanala indirilir */
  private async kanalAyir(t: MediaStreamTrack, n: number): Promise<MediaStreamTrack | null> {
    const h = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: { exact: t.getSettings().deviceId ?? this.id }, echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: { ideal: n } } }), k = h.getAudioTracks()[0], say = k.getSettings().channelCount ?? 1; if (say <= 2) { k.stop(); return null; }
    const ctx = new AudioContext(); await Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, 1_000))]); if (ctx.state !== 'running') { k.stop(); void ctx.close(); return null; }
    const kay = ctx.createMediaStreamSource(h), bol = ctx.createChannelSplitter(say), topla = ctx.createGain(), sikistir = ctx.createDynamicsCompressor(), cik = ctx.createMediaStreamDestination(); cik.channelCount = 1; kay.connect(bol); topla.connect(sikistir).connect(cik);
    const kol = Array.from({ length: say }, (_, i) => { const o = ctx.createAnalyser(), g = ctx.createGain(); o.fftSize = 1024; g.gain.value = 0; bol.connect(o, i); bol.connect(g, i); g.connect(topla); return { o, g, v: new Float32Array(1024), e: 0 }; }); let secili = -1;
    const z = setInterval(() => { for (const x of kol) { x.o.getFloatTimeDomainData(x.v); let q = 0; for (const y of x.v) q += y * y; x.e += (q / x.v.length - x.e) * 0.08; } const y = kanalSec(kol.map((x) => x.e), secili); if (y !== secili) { secili = y; kol.forEach((x, i) => x.g.gain.setTargetAtTime(i === y ? 1 : 0, ctx.currentTime, 0.05)); } topla.gain.setTargetAtTime(this.karsi() > 0.02 ? 0.2 : 1, ctx.currentTime, 0.08); }, 100);
    t.stop(); this.ham = h; k.addEventListener('ended', () => { if (this.ham === h) { this.birak(); this.degisti(); } }); this.kanal = { ctx, kapat: () => { clearInterval(z); k.stop(); void ctx.close(); } }; return cik.stream.getAudioTracks()[0];
  }
  birak() { for (const t of this.ham?.getTracks() ?? []) t.stop(); this.iz?.stop(); this.kanal?.kapat(); this.kanal = null; this.ham = null; this.iz = null; this.id = ''; }
}
