/** Görüntünün (ve ayrı hattan sesin, ses.ts) yayın servisine gidişi (WebRTC). Tek yönlü. Koparsa Cihaz yeniden kurar. */
import type { KamRol } from '../ortak/istanbul/kamera';
import type { Basamak } from './kalite';
export type Ice = { urls: string[]; username?: string; credential?: string }[];
/** H264 önce: iPhone ve Mac'te donanımda kodlanır, daha az ısıtır; her izleyici açabilir */
function h264Once(tr: RTCRtpTransceiver) { try { const l = RTCRtpSender.getCapabilities('video')?.codecs ?? [], p = (c: { mimeType: string; sdpFmtpLine?: string }) => (/h264/i.test(c.mimeType) ? (/42e0/i.test(c.sdpFmtpLine ?? '') && /packetization-mode=1/.test(c.sdpFmtpLine ?? '') ? 0 : 1) : 2); if (l.length) tr.setCodecPreferences([...l].sort((a, b) => p(a) - p(b))); } catch { /* tarayıcının kendi sırası */ } }
/** Chrome hattı 300 kbit'ten yoklamaya başlar; ilk saniyeler bulanık olmasın diye daha yüksekten başlatılır (bilmeyen tarayıcı atlar) */
const baslangic = (sdp: string, kbit: number) => sdp.replace(/^(a=fmtp:\d+ .*profile-level-id=[^\r\n]*)$/gim, `$1;x-google-start-bitrate=${kbit}`);

/** Tek yönlü bağlantı: teklif, kurulma, kopma */
export class Hat {
  readonly pc: RTCPeerConnection; protected tr: RTCRtpTransceiver; iz: string | null = null; readonly kuruldu = performance.now(); private koptu = 0;
  constructor(track: MediaStreamTrack, ice: Ice, kodlama: RTCRtpEncodingParameters) {
    this.pc = new RTCPeerConnection({ iceServers: ice, bundlePolicy: 'max-bundle' }); this.tr = this.pc.addTransceiver(track, { direction: 'sendonly', sendEncodings: [kodlama] });
    this.pc.addEventListener('connectionstatechange', () => { const d = this.pc.connectionState; this.koptu = d === 'disconnected' ? this.koptu || performance.now() : 0; });
  }
  /** Teklif; bağlantı yolları (ICE) içinde gider, en çok 1,5 sn beklenir */
  async teklif() {
    await this.pc.setLocalDescription(await this.pc.createOffer());
    await new Promise<void>((r) => { if (this.pc.iceGatheringState === 'complete') { r(); return; } setTimeout(r, 1_500); this.pc.addEventListener('icegatheringstatechange', () => { if (this.pc.iceGatheringState === 'complete') r(); }); });
    return { sdp: this.pc.localDescription!.sdp, mid: this.tr.mid ?? '0' };
  }
  async kur(sdp: string, iz: string) { this.iz = iz; await this.pc.setRemoteDescription({ type: 'answer', sdp }); }
  get bagli() { return this.pc.connectionState === 'connected'; }
  /** Yeniden kurulmalı mı: kapandı, 4 sn'dir kopuk ya da 12 sn'de bağlanamadı */
  get bozuk() { const d = this.pc.connectionState, t = performance.now(); return d === 'failed' || d === 'closed' || (this.koptu > 0 && t - this.koptu > 4_000) || (d !== 'connected' && d !== 'disconnected' && t - this.kuruldu > 12_000); }
  /** Bu bağlantının başından beri giden bayt; sunucu aylık sınırı bununla sayar. Tarayıcı vermezse null (sunucu en yüksek hızı sayar) */
  async giden() {
    let hat = 0, iz = 0; (await this.pc.getStats().catch(() => null))?.forEach((r: { type: string; bytesSent?: number; headerBytesSent?: number }) => { if (r.type === 'transport') hat += r.bytesSent ?? 0; if (r.type === 'outbound-rtp') iz += (r.bytesSent ?? 0) + (r.headerBytesSent ?? 0); });
    const g = Math.round(Math.max(hat, iz)); return g > 0 ? g : null;
  }
  /** Görüntü ya da ses değişti: bağlantı kopmadan yenisi geçer */
  async degistir(track: MediaStreamTrack | null) { if (this.tr.sender.track !== track) await this.tr.sender.replaceTrack(track).catch(() => null); }
  kapat() { this.pc.close(); }
}

/** Son ölçümden bu yana hattın hali */
export type HatDurum = { fps: number; /** bir karenin kodlanması (ms) */ kodlama: number; cpu: boolean; /** hattın taşıyabileceği (bit/sn) */ hat: number | null; kayip: number; /** gidiş dönüş (ms) */ gecikme: number | null; en: number; boy: number; bps: number; anahtar: number; /** bu sürede hiç kare kodlanmadı */ durgun: boolean };
type Rapor = { id: string; type: string; kind?: string; framesEncoded?: number; totalEncodeTime?: number; keyFramesEncoded?: number; frameWidth?: number; frameHeight?: number; bytesSent?: number; packetsSent?: number; packetsLost?: number; roundTripTime?: number; qualityLimitationReason?: string; availableOutgoingBitrate?: number; nominated?: boolean; state?: string };

export class Yayin extends Hat {
  private hiz = ''; private is: Promise<unknown> = Promise.resolve(); private son: { t: number; kare: number; sure: number; bayt: number; paket: number; kayip: number; anahtar: number } | null = null; private durgunluk = 0;
  constructor(track: MediaStreamTrack, readonly rol: KamRol, ice: Ice, private b: Basamak) { super(track, ice, { maxBitrate: b.b, maxFramerate: b.f }); h264Once(this.tr); }
  override async kur(sdp: string, iz: string) { await super.kur(baslangic(sdp, Math.round(this.b.b / 1_300)), iz); this.hiz = ''; await this.uygula(this.b, 1); }
  /** Ayarlar sırayla yazılır: tarayıcı aynı anda iki değişikliği kabul etmez */
  private yaz(degis: (p: RTCRtpSendParameters) => void, anahtar = false) {
    const y = this.is.then(async () => { const p = this.tr.sender.getParameters(); if (!p.encodings?.length) return false; degis(p); const set = this.tr.sender.setParameters.bind(this.tr.sender) as (p: RTCRtpSendParameters, o?: unknown) => Promise<void>; await (anahtar ? set(p, { encodingOptions: p.encodings.map(() => ({ keyFrame: true })) }) : set(p)); return true; }).catch(() => false); this.is = y; return y;
  }
  /** Boy, kare hızı, en çok bit. kucult: kamera görüntüsü olduğu gibi gidiyorsa kaç kat küçültülecek. Hat daralınca tarayıcı boyu kendisi düşürmesin (480p'nin altına inmesin) */
  async uygula(b: Basamak, kucult: number) {
    this.b = b; const a = `${b.b}.${b.f}.${kucult.toFixed(3)}`; if (a === this.hiz) return; this.hiz = a;
    if (!(await this.yaz((p) => { Object.assign(p, { degradationPreference: 'maintain-resolution' }); Object.assign(p.encodings[0], { maxBitrate: b.b, maxFramerate: b.f, scaleResolutionDownBy: Math.max(1, kucult) }); }))) this.hiz = '';
  }
  /** Tam kare iste: bozulan ya da yeni gösterilen görüntü hemen toparlansın. Tarayıcı bilmiyorsa false döner (çağıran boyu kıpırdatır, o da tam kare doğurur) */
  async anahtar(): Promise<boolean> {
    const say = async () => { let n = 0; (await this.pc.getStats().catch(() => null))?.forEach((r: Rapor) => { if (r.type === 'outbound-rtp') n += r.keyFramesEncoded ?? 0; }); return n; }, once = await say(); await this.yaz(() => undefined, true);
    for (let i = 0; i < 5; i++) { await new Promise((r) => setTimeout(r, 150)); if ((await say()) > once) return true; } return false;
  }
  async olc(): Promise<HatDurum | null> {
    const t = performance.now(), s = await this.pc.getStats().catch(() => null); if (!s) return null; let v: Rapor | undefined, u: Rapor | undefined, c: Rapor | undefined;
    s.forEach((r: Rapor) => { if (r.type === 'outbound-rtp' && r.kind !== 'audio') v = r; if (r.type === 'remote-inbound-rtp') u = r; if (r.type === 'candidate-pair' && r.state === 'succeeded' && (r.nominated || !c)) c = r; }); if (!v) return null;
    const y = { t, kare: v.framesEncoded ?? 0, sure: v.totalEncodeTime ?? 0, bayt: v.bytesSent ?? 0, paket: v.packetsSent ?? 0, kayip: u?.packetsLost ?? 0, anahtar: v.keyFramesEncoded ?? 0 }, e = this.son; this.son = y; if (!e || t - e.t < 200) return null;
    const sn = (t - e.t) / 1000, kare = y.kare - e.kare, paket = y.paket - e.paket, durgun = kare === 0 && this.bagli && !!this.tr.sender.track; this.durgunluk = durgun ? this.durgunluk + sn : 0;
    return { fps: kare / sn, kodlama: kare > 0 ? ((y.sure - e.sure) * 1000) / kare : 0, cpu: v.qualityLimitationReason === 'cpu', hat: c?.availableOutgoingBitrate ?? null, kayip: paket > 0 ? Math.min(1, Math.max(0, y.kayip - e.kayip) / paket) : 0, gecikme: u?.roundTripTime === undefined ? null : u.roundTripTime * 1000, en: v.frameWidth ?? 0, boy: v.frameHeight ?? 0, bps: ((y.bayt - e.bayt) * 8) / sn, anahtar: y.anahtar - e.anahtar, durgun: this.durgunluk > 4 };
  }
}
