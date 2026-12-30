/** Bir yayının (tek kamera ya da tek ses) bu ekrandaki bağlantısı. Canlı olduğuna bağlantı durumundan değil, gelen veriden karar verilir. */
import { KAM } from '../ortak/istanbul/kamera';
import type { Sor } from './istemci';

export class Baglanti<Y extends { iz: string }> {
  akis: MediaStream | null = null; canli = false; /** listeden çıktığı an */ cikti = 0; bitti = false; private pc: RTCPeerConnection | null = null; private o: string | null = null; private kare = 0; private sonKare = 0; private basladi = performance.now(); private cozulen = 0; private sonCozulen = 0; private tazelendi = -Infinity;
  /** görüntü takıldı ve yeniden aktı: ne kadar durduğu (ms) */ donduHaber: ((ms: number) => void) | null = null; private gizliydi = false;
  constructor(public yayin: Y, private sor: Sor, private tur: 'video' | 'audio' = 'video') {}
  async kur() {
    const c = await this.sor({ is: 'baglan', iz: this.yayin.iz }); if (c.kod !== 200 || !c.sdp || !c.o) throw new Error(c.hata ?? 'baglan'); this.o = c.o; if (this.bitti) { this.birak(); return; }
    const pc = (this.pc = new RTCPeerConnection({ iceServers: c.ice ?? [], bundlePolicy: 'max-bundle' })); pc.addEventListener('track', (e) => { this.akis = new MediaStream([e.track]); });
    await pc.setRemoteDescription({ type: 'offer', sdp: c.sdp }); await pc.setLocalDescription(await pc.createAnswer());
    await new Promise<void>((r) => { if (pc.iceGatheringState === 'complete') { r(); return; } setTimeout(r, 1_500); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') r(); }); }); if (this.bitti) return;
    const y = await this.sor({ is: 'cevap', o: this.o, sdp: pc.localDescription!.sdp }); if (y.kod !== 200) throw new Error(y.hata ?? 'cevap');
  }
  /** Sesin o anki gücü (0–1) */ seviye = 0;
  /** Veri geliyor mu: görüntüde yeni kare, seste yeni paket sayılır */
  async olc() {
    const t = performance.now(); let n = 0, c = 0; (await this.pc?.getStats().catch(() => null))?.forEach((r: { type: string; kind?: string; framesReceived?: number; framesDecoded?: number; packetsReceived?: number; audioLevel?: number }) => { if (r.type !== 'inbound-rtp' || r.kind !== this.tur) return; if (this.tur === 'audio') { n = r.packetsReceived ?? 0; this.seviye = r.audioLevel ?? 0; } else { n = r.framesReceived ?? 0; c = r.framesDecoded ?? n; } });
    if (n !== this.kare) { this.kare = n; this.sonKare = t; } const gizli = document.visibilityState !== 'visible'; if (gizli) this.gizliydi = true; if (c !== this.cozulen) { if (this.sonCozulen && t - this.sonCozulen > 1_200 && !this.gizliydi) this.donduHaber?.(t - this.sonCozulen); this.gizliydi = gizli; this.cozulen = c; this.sonCozulen = t; } this.canli = !this.bitti && n > 0 && t - this.sonKare < KAM.donuk;
    // Görüntü takıldı (kare gelmiyor ya da gelen çözülmüyor): önce kameradan tam kare istenir; sürerse bağlantı yenilenir (kopuk)
    if (this.sonCozulen && t - this.sonCozulen > KAM.takildi && document.visibilityState === 'visible') this.tazele();
  }
  /** Kameradan görüntüyü onarmasını iste. Elle istenirse hemen gider */
  tazele(elle = false) { const t = performance.now(); if (this.bitti || t - this.tazelendi < (elle ? 1_000 : KAM.tazeleAra)) return; this.tazelendi = t; void this.sor({ is: 'tazele', iz: this.yayin.iz }).catch(() => null); }
  /** Yeniden kurulmalı mı */
  get kopuk() { const t = performance.now(); return this.pc?.connectionState === 'failed' || t - (this.sonKare || this.basladi + 7_000) > KAM.kopuk || (this.sonCozulen > 0 && document.visibilityState === 'visible' && t - this.sonCozulen > KAM.kopuk + 2_000); }
  kapat() { if (this.bitti) return; this.bitti = true; this.canli = false; this.pc?.close(); this.birak(); }
  private birak() { if (this.o) void this.sor({ is: 'birak', o: this.o }).catch(() => null); this.o = null; }
}
