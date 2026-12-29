/** Görüntünün yayın servisine gidişi (WebRTC). Tek yönlü, yalnız görüntü. Koparsa Cihaz yeniden kurar. */
import type { KamRol } from '../ortak/istanbul/kamera';
export type Ice = { urls: string[]; username?: string; credential?: string }[];
/** Sırası olmayan kamera bağlı kalır ama az veri yollar; sıra gelince bağlantı kurmadan açılır */
const HIZ: Record<KamRol, { aktif: number; bekler: number }> = { oyuncu: { aktif: 1_800_000, bekler: 300_000 }, tahta: { aktif: 1_000_000, bekler: 250_000 } };
/** H264 önce: iPhone ve Mac'te donanımda kodlanır, daha az ısıtır; her izleyici açabilir */
function h264Once(tr: RTCRtpTransceiver) { try { const l = RTCRtpSender.getCapabilities('video')?.codecs ?? [], p = (c: { mimeType: string; sdpFmtpLine?: string }) => (/h264/i.test(c.mimeType) ? (/42e0/i.test(c.sdpFmtpLine ?? '') && /packetization-mode=1/.test(c.sdpFmtpLine ?? '') ? 0 : 1) : 2); if (l.length) tr.setCodecPreferences([...l].sort((a, b) => p(a) - p(b))); } catch { /* tarayıcının kendi sırası */ } }

export class Yayin {
  readonly pc: RTCPeerConnection; private tr: RTCRtpTransceiver; iz: string | null = null; readonly kuruldu = performance.now(); private koptu = 0; private hiz = '';
  constructor(track: MediaStreamTrack, private rol: KamRol, ice: Ice, private sirada: boolean) {
    this.pc = new RTCPeerConnection({ iceServers: ice, bundlePolicy: 'max-bundle' }); this.tr = this.pc.addTransceiver(track, { direction: 'sendonly', sendEncodings: [{ maxBitrate: HIZ[rol][sirada ? 'aktif' : 'bekler'] }] }); h264Once(this.tr);
    this.pc.addEventListener('connectionstatechange', () => { const d = this.pc.connectionState; this.koptu = d === 'disconnected' ? this.koptu || performance.now() : 0; });
  }
  /** Teklif; bağlantı yolları (ICE) içinde gider, en çok 1,5 sn beklenir */
  async teklif() {
    await this.pc.setLocalDescription(await this.pc.createOffer());
    await new Promise<void>((r) => { if (this.pc.iceGatheringState === 'complete') { r(); return; } setTimeout(r, 1_500); this.pc.addEventListener('icegatheringstatechange', () => { if (this.pc.iceGatheringState === 'complete') r(); }); });
    return { sdp: this.pc.localDescription!.sdp, mid: this.tr.mid ?? '0' };
  }
  async kur(sdp: string, iz: string) { this.iz = iz; await this.pc.setRemoteDescription({ type: 'answer', sdp }); await this.hizAyarla(true); }
  get bagli() { return this.pc.connectionState === 'connected'; }
  /** Yeniden kurulmalı mı: kapandı, 4 sn'dir kopuk ya da 12 sn'de bağlanamadı */
  get bozuk() { const d = this.pc.connectionState, t = performance.now(); return d === 'failed' || d === 'closed' || (this.koptu > 0 && t - this.koptu > 4_000) || (d !== 'connected' && d !== 'disconnected' && t - this.kuruldu > 12_000); }
  /** Görüntü ya da görev değişti: bağlantı kopmadan yenisi geçer */
  async degistir(track: MediaStreamTrack | null, rol: KamRol, sirada: boolean) { if (this.tr.sender.track !== track) await this.tr.sender.replaceTrack(track).catch(() => null); this.rol = rol; this.sirada = sirada; await this.hizAyarla(); }
  private async hizAyarla(zorla = false) {
    const b = HIZ[this.rol][this.sirada ? 'aktif' : 'bekler'], f = this.sirada ? 30 : 15, a = `${b}.${f}`; if (!zorla && a === this.hiz) return;
    const p = this.tr.sender.getParameters(); if (!p.encodings?.length) return; p.encodings[0].maxBitrate = b; p.encodings[0].maxFramerate = f; await this.tr.sender.setParameters(p).then(() => { this.hiz = a; }, () => null);
  }
  /** Kodlayıcı "işlemci yetmiyor" diyor mu (telefon ısınınca) */
  async zorda() { let z = false; (await this.pc.getStats().catch(() => null))?.forEach((r: { type: string; qualityLimitationReason?: string }) => { if (r.type === 'outbound-rtp' && r.qualityLimitationReason === 'cpu') z = true; }); return z; }
  /** Bu bağlantının başından beri giden bayt; sunucu aylık sınırı bununla sayar. Tarayıcı vermezse null (sunucu en yüksek hızı sayar) */
  async giden() {
    let hat = 0, iz = 0; (await this.pc.getStats().catch(() => null))?.forEach((r: { type: string; bytesSent?: number; headerBytesSent?: number }) => { if (r.type === 'transport') hat += r.bytesSent ?? 0; if (r.type === 'outbound-rtp') iz += (r.bytesSent ?? 0) + (r.headerBytesSent ?? 0); });
    const g = Math.round(Math.max(hat, iz)); return g > 0 ? g : null;
  }
  kapat() { this.pc.close(); }
}
