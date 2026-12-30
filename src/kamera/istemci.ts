/**
 * Canlı kameraları izleme: hangi kameralar yayında, her biri için ayrı ve hazır bekleyen bağlantı. Maç ekranı ve seyirci sayfası kullanır.
 * Bütün kameralar (sırası olmayanınki de) bağlı kalır; sıra değişince geçiş beklemez. Kopan kendiliğinden yeniden bağlanır.
 * Yetkiyi sunucu denetler: sor() isteğe davet kodunu ya da oyuncunun biletini ekler.
 */
import { KAM, sesListesi, yayinListesi, type KamCevap, type KamSoru, type KamYayin, type SesBen, type SesYayin } from '../ortak/istanbul/kamera';
import type { Taraf } from '../ortak/istanbul/kurallar';
import { SES_BOS, SesDinle, type Duyulan } from './dinle';
import { Baglanti } from './baglanti';
import type { Izlenen } from '../ortak/istanbul/kamera-ozet';

export type Sor = (v: KamSoru) => Promise<KamCevap>;
export type KamAkis = KamYayin & { akis: MediaStream };
/** l: görüntüsü şu an gerçekten gelen kameralar · ses: oyuncunun kendi sesi (seyircide null) · bekler: sessize alma sunucuya ulaşmadı · duyulan: bu ekranda çalan sesler */
export type KamHal = { l: readonly KamAkis[]; ayni: boolean; ses: SesBen | null; bekler: boolean; duyulan: Duyulan; /** seyirci sesi kapattıysa false */ dinle: boolean; /** yayında ses var mı */ sesVar: boolean };
export const KAM_BOS: KamHal = { l: [], ayni: false, ses: null, bekler: false, duyulan: SES_BOS, dinle: true, sesVar: false };
/** Bu ekranın izlerken yaşadığı takılmalar, kamera başına ("ferhat.oyuncu"). Uzun aradan sonra başlayan izleme yeni maçtır */
const izlenen = new Map<string, Izlenen>(), YENI_MAC = 10 * 60_000; let izlenenAn = 0;
export const izlenenOku = (): Record<string, Izlenen> => Object.fromEntries([...izlenen].map(([a, o]) => [a, { ...o, donmaSn: Math.round(o.donmaSn) }]));
const izlenenYaz = (y: KamYayin, f: (o: Izlenen) => void) => { const a = `${y.kim}.${y.rol}`, o = izlenen.get(a) ?? { donma: 0, donmaSn: 0, yeniden: 0 }; f(o); izlenen.set(a, o); };
const GIZLI = 30_000;   // sayfa bu kadar görünmezse bağlantılar bırakılır: boşa veri akmaz

export class KameraIstemci {
  hal: KamHal = KAM_BOS; private m = new Map<string, Baglanti<KamYayin>>(); private hata = new Map<string, { n: number; sonra: number }>(); private z = 0; private olcum = 0; private bitti = true; private gizlendi = 0; private ayni = false; private suren = false; private bozuk = 0; private acilis = 0;
  private dinleyen: SesDinle; private ben: SesBen | null = null; private sesler: SesYayin[] = []; private dinle = true; /** sunucuya ulaşmamış son basış */ private istek: boolean | null = null; private istekte = false; private basis = 0;
  constructor(private sor: Sor, private degisti: (h: KamHal) => void) { this.dinleyen = new SesDinle(sor, () => this.duyur()); }
  basla() { if (!this.bitti || typeof RTCPeerConnection === 'undefined') return; this.bitti = false; this.acilis = performance.now(); if (this.acilis - izlenenAn > YENI_MAC) izlenen.clear(); izlenenAn = this.acilis; document.addEventListener('visibilitychange', this.gorunum); this.olcum = window.setInterval(() => void this.olc(), 500); void this.tur(); }
  durdur() { if (this.bitti) return; this.bitti = true; clearTimeout(this.z); clearInterval(this.olcum); document.removeEventListener('visibilitychange', this.gorunum); this.sesler = []; this.ben = null; this.dinleyen.kapat(); this.bosalt(); }
  /** Oyuncu kendi sesini kapatır ya da açar. Kapatma ekranda hemen görünür; sunucuya ulaşana kadar yeniden denenir */
  sessiz(v: boolean) { this.istek = v; this.basis++; if (this.ben) this.ben = { ...this.ben, kapali: v, tamam: v && !this.ben.var }; this.duyur(); void this.istekYolla(); }
  private async istekYolla() {
    if (this.istek === null || this.istekte || this.bitti) return; this.istekte = true; const v = this.istek; let oldu = false; try { const c = await this.sor({ is: 'sessiz', v, ...(this.kim ? { kim: this.kim } : {}) }); if (c.kod === 200) { oldu = true; if (this.istek === v) { this.istek = null; if (c.ses) this.ben = c.ses; } } } catch { /* yeniden denenir */ } this.istekte = false; this.duyur();
    if (this.istek !== null) setTimeout(() => void this.istekYolla(), oldu ? 0 : 700); else if (oldu) void this.tur();
  }
  kim: Taraf | null = null;
  /** Seyirci: ses açık mı */
  dinleKoy(v: boolean) { this.dinle = v; this.sesEsitle(); this.duyur(); if (v) this.dinleyen.ac(); }
  /** "Sesi aç" dokunuşu */
  sesAc() { this.dinleyen.ac(); }
  /** Oyuncunun mikrofonlu cihazı karşı tarafı kendisi çalıyorsa bu ekran çalmaz: yankı orada silinir */
  private sesEsitle() { this.dinleyen.esitle(this.dinle && !this.ben?.calar ? this.sesler : []); }
  /** "Görüntüyü yenile": önce kamera onarılır; 20 sn içinde yine basılırsa bu ekranın bağlantısı da baştan kurulur */
  yenile() { const t = performance.now(), yine = t - this.yenilendi < 20_000; this.yenilendi = t; for (const [iz, b] of [...this.m]) { if (b.cikti) continue; b.tazele(true); if (yine) { b.kapat(); this.m.delete(iz); this.hata.delete(iz); } } if (yine) { this.duyur(); void this.tur(); } }
  private yenilendi = -Infinity; private kurulan = new Set<string>();
  private bosalt() { for (const b of this.m.values()) b.kapat(); this.m.clear(); this.hata.clear(); this.duyur(); }
  private gorunum = () => { if (document.visibilityState === 'visible') { this.gizlendi = 0; void this.tur(); } else this.gizlendi = performance.now(); };
  private get uyur() { return this.gizlendi > 0 && performance.now() - this.gizlendi > GIZLI; }

  private async tur() {
    clearTimeout(this.z); if (this.bitti || this.suren) return; if (this.uyur) { this.bosalt(); if (!this.sesler.length) return; } this.suren = true; let ara: number = KAM.bos; const basis = this.basis;   // sayfa görünmese de ses sürer
    try {
      const c = await this.sor({ is: 'bak' }); if (this.bitti) return;
      if (c.kod === 200) { this.bozuk = 0; this.ayni = c.ayni === true; const l = this.uyur ? [] : yayinListesi(c.l); this.sesler = sesListesi(c.s); if (this.istek === null && basis === this.basis) this.ben = c.ses ?? null; this.sesEsitle(); this.esitle(l); /* maç yeni açıldıysa kameralar birazdan gelir: ilk dakikada sık sorulur */ ara = this.ben?.kapali && !this.ben.tamam ? 700 : l.length || this.sesler.length || performance.now() - this.acilis < 60_000 ? KAM.canli : KAM.bos; }
      else if (c.kod === 404 || c.neden === 'kapali') { this.sesler = []; this.ben = null; this.sesEsitle(); this.bosalt(); ara = KAM.kapali; } else ara = Math.min(30_000, KAM.bos * ++this.bozuk);
    } catch { ara = Math.min(30_000, KAM.bos * ++this.bozuk); /* sunucuya ulaşılamadı: açık görüntüler sürer */ } finally { this.suren = false; if (!this.bitti) this.z = window.setTimeout(() => void this.tur(), ara); }
  }
  /** Listedekilere bağlanır; listeden çıkan, görüntüsü kesilene ya da yerine yenisi gelene kadar durur (geçişte ekran kararmaz) */
  private esitle(l: KamYayin[]) {
    const t = performance.now(), var_ = new Set(l.map((x) => x.iz)); for (const [iz, b] of this.m) { if (var_.has(iz)) b.cikti = 0; else b.cikti ||= t; }
    for (const y of l) { const b = this.m.get(y.iz); if (b) { b.yayin = y; continue; } if (t < (this.hata.get(y.iz)?.sonra ?? 0)) continue; this.baglan(y); } this.temizle(); this.duyur();
  }
  private baglan(y: KamYayin) {
    const b = new Baglanti(y, this.sor); this.m.set(y.iz, b); if (this.kurulan.has(y.iz)) izlenenYaz(y, (o) => o.yeniden++); this.kurulan.add(y.iz); b.donduHaber = (ms) => izlenenYaz(y, (o) => { o.donma++; o.donmaSn += ms / 1000; }); b.kur().catch(() => { if (b.bitti) return; this.ertele(y.iz); b.kapat(); if (this.m.get(y.iz) === b) this.m.delete(y.iz); });
  }
  private ertele(iz: string) { const n = (this.hata.get(iz)?.n ?? 0) + 1; if (this.hata.size > 20) this.hata.clear(); this.hata.set(iz, { n, sonra: performance.now() + Math.min(10_000, 500 * 2 ** n) }); }
  private temizle() {
    const t = performance.now(); for (const [iz, b] of this.m) {
      const yeni = [...this.m.values()].some((x) => x !== b && !x.cikti && x.canli && x.yayin.kim === b.yayin.kim && x.yayin.rol === b.yayin.rol);
      if (b.cikti ? !b.canli || yeni || t - b.cikti > 4_000 : b.kopuk) { if (!b.cikti) this.ertele(iz); b.kapat(); this.m.delete(iz); }
    }
  }
  private async olc() {
    izlenenAn = performance.now(); if (this.uyur) { if (this.m.size) this.bosalt(); this.kurulan.clear(); return; } await Promise.all([...this.m.values()].map((b) => b.olc())); if (this.bitti) return;
    for (const [iz, b] of this.m) if (b.canli) this.hata.delete(iz); this.temizle(); this.duyur();
  }
  private duyur() {
    const l: KamAkis[] = []; for (const b of [...this.m.values()].filter((x) => x.canli && x.akis).sort((a, c) => a.cikti - c.cikti)) if (!l.some((x) => x.kim === b.yayin.kim && x.rol === b.yayin.rol)) l.push({ ...b.yayin, akis: b.akis! });
    const e = this.hal, d = this.dinleyen.hal, bekler = this.istek !== null, sesVar = this.sesler.length > 0; if (e.ayni === this.ayni && e.bekler === bekler && e.dinle === this.dinle && e.sesVar === sesVar && e.duyulan === d && JSON.stringify(e.ses) === JSON.stringify(this.ben) && e.l.length === l.length && l.every((x, i) => x.akis === e.l[i].akis && x.kim === e.l[i].kim && x.rol === e.l[i].rol)) return; this.hal = { l, ayni: this.ayni, ses: this.ben, bekler, duyulan: d, dinle: this.dinle, sesVar }; this.degisti(this.hal);
  }
}
