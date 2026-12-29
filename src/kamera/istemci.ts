/**
 * Canlı kameraları izleme: hangi kameralar yayında, her biri için ayrı ve hazır bekleyen bağlantı. Maç ekranı ve seyirci sayfası kullanır.
 * Bütün kameralar (sırası olmayanınki de) bağlı kalır; sıra değişince geçiş beklemez. Kopan kendiliğinden yeniden bağlanır.
 * Yetkiyi sunucu denetler: sor() isteğe davet kodunu ya da oyuncunun biletini ekler.
 */
import { KAM, yayinListesi, type KamCevap, type KamSoru, type KamYayin } from '../ortak/istanbul/kamera';

export type Sor = (v: KamSoru) => Promise<KamCevap>;
export type KamAkis = KamYayin & { akis: MediaStream };
export type KamHal = { /** görüntüsü şu an gerçekten gelen kameralar */ l: readonly KamAkis[]; ayni: boolean };
export const KAM_BOS: KamHal = { l: [], ayni: false };
const GIZLI = 30_000;   // sayfa bu kadar görünmezse bağlantılar bırakılır: boşa veri akmaz

/** Tek kameranın bağlantısı */
class Baglanti {
  akis: MediaStream | null = null; canli = false; /** listeden çıktığı an */ cikti = 0; bitti = false; private pc: RTCPeerConnection | null = null; private o: string | null = null; private kare = 0; private sonKare = 0; private basladi = performance.now(); private cozulen = 0; private sonCozulen = 0; private tazelendi = -Infinity;
  constructor(public yayin: KamYayin, private sor: Sor) {}
  async kur() {
    const c = await this.sor({ is: 'baglan', iz: this.yayin.iz }); if (c.kod !== 200 || !c.sdp || !c.o) throw new Error(c.hata ?? 'baglan'); this.o = c.o; if (this.bitti) { this.birak(); return; }
    const pc = (this.pc = new RTCPeerConnection({ iceServers: c.ice ?? [], bundlePolicy: 'max-bundle' })); pc.addEventListener('track', (e) => { this.akis = new MediaStream([e.track]); });
    await pc.setRemoteDescription({ type: 'offer', sdp: c.sdp }); await pc.setLocalDescription(await pc.createAnswer());
    await new Promise<void>((r) => { if (pc.iceGatheringState === 'complete') { r(); return; } setTimeout(r, 1_500); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') r(); }); }); if (this.bitti) return;
    const y = await this.sor({ is: 'cevap', o: this.o, sdp: pc.localDescription!.sdp }); if (y.kod !== 200) throw new Error(y.hata ?? 'cevap');
  }
  /** Görüntü geliyor mu: yeni kare sayılır, bağlantı durumuna güvenilmez */
  async olc() {
    const t = performance.now(); let n = 0, c = 0; (await this.pc?.getStats().catch(() => null))?.forEach((r: { type: string; kind?: string; framesReceived?: number; framesDecoded?: number }) => { if (r.type === 'inbound-rtp' && r.kind === 'video') { n = r.framesReceived ?? 0; c = r.framesDecoded ?? n; } });
    if (n !== this.kare) { this.kare = n; this.sonKare = t; } if (c !== this.cozulen) { this.cozulen = c; this.sonCozulen = t; } this.canli = !this.bitti && n > 0 && t - this.sonKare < KAM.donuk;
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

export class KameraIstemci {
  hal: KamHal = KAM_BOS; private m = new Map<string, Baglanti>(); private hata = new Map<string, { n: number; sonra: number }>(); private z = 0; private olcum = 0; private bitti = true; private gizlendi = 0; private ayni = false; private suren = false; private bozuk = 0; private acilis = 0;
  constructor(private sor: Sor, private degisti: (h: KamHal) => void) {}
  basla() { if (!this.bitti || typeof RTCPeerConnection === 'undefined') return; this.bitti = false; this.acilis = performance.now(); document.addEventListener('visibilitychange', this.gorunum); this.olcum = window.setInterval(() => void this.olc(), 500); void this.tur(); }
  durdur() { if (this.bitti) return; this.bitti = true; clearTimeout(this.z); clearInterval(this.olcum); document.removeEventListener('visibilitychange', this.gorunum); this.bosalt(); }
  /** "Görüntüyü yenile": önce kamera onarılır; 20 sn içinde yine basılırsa bu ekranın bağlantısı da baştan kurulur */
  yenile() { const t = performance.now(), yine = t - this.yenilendi < 20_000; this.yenilendi = t; for (const [iz, b] of [...this.m]) { if (b.cikti) continue; b.tazele(true); if (yine) { b.kapat(); this.m.delete(iz); this.hata.delete(iz); } } if (yine) { this.duyur(); void this.tur(); } }
  private yenilendi = -Infinity;
  private bosalt() { for (const b of this.m.values()) b.kapat(); this.m.clear(); this.hata.clear(); this.duyur(); }
  private gorunum = () => { if (document.visibilityState === 'visible') { this.gizlendi = 0; void this.tur(); } else this.gizlendi = performance.now(); };
  private get uyur() { return this.gizlendi > 0 && performance.now() - this.gizlendi > GIZLI; }

  private async tur() {
    clearTimeout(this.z); if (this.bitti || this.suren) return; if (this.uyur) { this.bosalt(); return; } this.suren = true; let ara = KAM.bos;
    try {
      const c = await this.sor({ is: 'bak' }); if (this.bitti) return;
      if (c.kod === 200) { this.bozuk = 0; this.ayni = c.ayni === true; const l = yayinListesi(c.l); this.esitle(l); /* maç yeni açıldıysa kameralar birazdan gelir: ilk dakikada sık sorulur */ ara = l.length || performance.now() - this.acilis < 60_000 ? KAM.canli : KAM.bos; }
      else if (c.kod === 404 || c.neden === 'kapali') { this.bosalt(); ara = KAM.kapali; } else ara = Math.min(30_000, KAM.bos * ++this.bozuk);
    } catch { ara = Math.min(30_000, KAM.bos * ++this.bozuk); /* sunucuya ulaşılamadı: açık görüntüler sürer */ } finally { this.suren = false; if (!this.bitti) this.z = window.setTimeout(() => void this.tur(), ara); }
  }
  /** Listedekilere bağlanır; listeden çıkan, görüntüsü kesilene ya da yerine yenisi gelene kadar durur (geçişte ekran kararmaz) */
  private esitle(l: KamYayin[]) {
    const t = performance.now(), var_ = new Set(l.map((x) => x.iz)); for (const [iz, b] of this.m) { if (var_.has(iz)) b.cikti = 0; else b.cikti ||= t; }
    for (const y of l) { const b = this.m.get(y.iz); if (b) { b.yayin = y; continue; } if (t < (this.hata.get(y.iz)?.sonra ?? 0)) continue; this.baglan(y); } this.temizle(); this.duyur();
  }
  private baglan(y: KamYayin) {
    const b = new Baglanti(y, this.sor); this.m.set(y.iz, b); b.kur().catch(() => { if (b.bitti) return; this.ertele(y.iz); b.kapat(); if (this.m.get(y.iz) === b) this.m.delete(y.iz); });
  }
  private ertele(iz: string) { const n = (this.hata.get(iz)?.n ?? 0) + 1; if (this.hata.size > 20) this.hata.clear(); this.hata.set(iz, { n, sonra: performance.now() + Math.min(10_000, 500 * 2 ** n) }); }
  private temizle() {
    const t = performance.now(); for (const [iz, b] of this.m) {
      const yeni = [...this.m.values()].some((x) => x !== b && !x.cikti && x.canli && x.yayin.kim === b.yayin.kim && x.yayin.rol === b.yayin.rol);
      if (b.cikti ? !b.canli || yeni || t - b.cikti > 4_000 : b.kopuk) { if (!b.cikti) this.ertele(iz); b.kapat(); this.m.delete(iz); }
    }
  }
  private async olc() {
    if (this.uyur) { if (this.m.size) this.bosalt(); return; } await Promise.all([...this.m.values()].map((b) => b.olc())); if (this.bitti) return;
    for (const [iz, b] of this.m) if (b.canli) this.hata.delete(iz); this.temizle(); this.duyur();
  }
  private duyur() {
    const l: KamAkis[] = []; for (const b of [...this.m.values()].filter((x) => x.canli && x.akis).sort((a, c) => a.cikti - c.cikti)) if (!l.some((x) => x.kim === b.yayin.kim && x.rol === b.yayin.rol)) l.push({ ...b.yayin, akis: b.akis! });
    const e = this.hal; if (e.ayni === this.ayni && e.l.length === l.length && l.every((x, i) => x.akis === e.l[i].akis && x.kim === e.l[i].kim && x.rol === e.l[i].rol)) return; this.hal = l.length || this.ayni ? { l, ayni: this.ayni } : KAM_BOS; this.degisti(this.hal);
  }
}
