/**
 * Oyuncunun sesi: mikrofon, görüntüden ayrı bağlantıyla yayın, sessize alma ve karşı oyuncunun sesini bu cihazda çalma (yankı, sesi alan cihaz çalınca silinir).
 * Buradaki hiçbir hata görüntüyü ya da maçı durdurmaz. Ses ancak sunucu "açık" derse gider; bağlantı kopup gelince son durumda kalır.
 */
import { sesListesi, type SesYayin } from '../ortak/istanbul/kamera';
import type { KamCevap } from '../ortak/istanbul/kamera';
import { SesDinle } from '../kamera/dinle';
import { Mikrofon } from './mikrofon';
import { Hat, type Ice } from './yayin';

/** Sunucunun cihaza söylediği (kamera.py) */
export type SesCevap = { yayin?: boolean; taniyor?: boolean; kapali?: boolean; b?: number | null; l?: SesYayin[] };
/** kapali: maç yok · acik: sesi yayında · sessiz: oyuncu kapattı · bekliyor: bağlanıyor · yedek: ses başka cihazdan alınıyor · yok, izin: mikrofon yok ya da izni verilmemiş */
export type SesHali = { /** sessize alma sunucuya henüz ulaşmadı */ bekler: boolean; hal: 'kapali' | 'acik' | 'sessiz' | 'bekliyor' | 'yedek' | 'yok' | 'izin'; mikrofon: string; /** 0–8 */ seviye: number; /** karşı oyuncunun sesi burada çalıyor */ caliyor: boolean; engel: boolean; /** kullanıcının seçimi */ burada: boolean };
type Iste = (is: string, ek?: Record<string, unknown>) => Promise<{ kod: number; ice?: Ice; sdp?: string; sz?: string; ses?: SesCevap }>;
const SON = 'ses-son', BURADA = 'ses-burada', KODLAMA: RTCRtpEncodingParameters = { maxBitrate: 40_000, priority: 'high', networkPriority: 'high' };
const oku = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, sakla = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* özel mod */ } };

export class OyuncuSesi {
  hal: SesHali = { bekler: false, hal: 'kapali', mikrofon: '', seviye: 0, caliyor: false, engel: false, burada: oku(BURADA) !== '0' };
  readonly mik: Mikrofon; private hat: Hat | null = null; private dinle: SesDinle; private c: SesCevap = {}; private kuruluyor = false; private sonraki = 0; private geri = 1_000; private gereksiz = 0; /** bu ana kadar gönderilen soruların "açık" cevabına uyulmaz */ private sustum = -Infinity; private kapaliMi = true; private son: [number, boolean] | null = null; private seviyeSor = false; private sonSeviye = 0; private sonBak = -1e9; /** sunucuya ulaşmamış son basış */ private istek: boolean | null = null; private istekte = false; private sonIstek = 0; /** telefonda kamera açıkken mikrofon da hazır bekler: izin maç başında sorulmasın */ hazirBekle = false;
  constructor(private iste: Iste, private telefon: boolean, private degisti: () => void, /** sunucuya beklemeden yeniden sor: sustuğumuz hemen bilinsin */ private hemen: () => void) {
    this.dinle = new SesDinle((v) => this.iste('dinle', { d: v }) as Promise<KamCevap>, () => this.tazele()); this.mik = new Mikrofon(telefon, () => this.tazele(), () => this.dinle.seviye);
    try { const v = JSON.parse(oku(SON) ?? 'null') as unknown; if (Array.isArray(v) && Number.isInteger(v[0]) && typeof v[1] === 'boolean') this.son = [v[0] as number, v[1]]; } catch { /* bozuk kayıt */ }
  }
  /** Her soruda sunucuya bildirilen. so: cihazdan ses çıkmıyor */
  bildir(): Record<string, unknown> { return { m: this.mik.puan, so: !this.mik.iz?.enabled, sz: this.hat?.iz ?? null, cal: this.hal.burada && !this.dinle.hal.engel, ...(this.son ? { ss: this.son } : {}) }; }
  giden() { return this.hat?.giden() ?? Promise.resolve(null); }
  /** Sunucunun cevabı. an: sorunun gönderildiği an */
  isle(c: SesCevap | undefined, an: number) {
    if (!c) return; if (c.kapali === false && (an < this.sustum || this.istek === true)) c = { ...c, kapali: true };   // soru, sessize basılmadan önce gitmişti
    this.c = c; if (typeof c.b === 'number' && typeof c.kapali === 'boolean' && (this.son?.[0] !== c.b || this.son[1] !== c.kapali)) { this.son = [c.b, c.kapali]; sakla(SON, JSON.stringify(this.son)); }
    this.kapaliMi = c.kapali !== false; this.uygula(); if (this.hat?.iz && c.taniyor === false && performance.now() - this.hat.kuruldu > 3_000) this.hatKapat(); this.dinle.esitle(c.yayin && this.hal.burada ? sesListesi(c.l) : []); void this.kur(); this.tazele();
  }
  /** Ses yalnız burada açılır: yayın isteniyor ve sunucu "kapalı değil" dedi */
  private uygula() { const t = this.mik.iz, v = !!this.c.yayin && !this.kapaliMi; if (t && t.enabled !== v) { t.enabled = v; if (!v) this.hemen(); } }
  /** Oyuncu sessize aldı ya da açtı. Kapatma beklemeden olur; açma sunucunun cevabını bekler */
  sessiz(v: boolean) { this.istek = v; if (v) { this.sustum = performance.now(); this.kapaliMi = true; this.uygula(); } this.tazele(); this.sonIstek = 0; void this.istekYolla(performance.now()); }
  private async istekYolla(t: number) {
    const v = this.istek; if (v === null || this.istekte || t - this.sonIstek < 1_000) return; this.istekte = true; this.sonIstek = t; const c = await this.iste('sessiz', { v }).catch(() => null); this.istekte = false; if (c?.kod !== 200) return;
    if (this.istek === v) { this.istek = null; if (!v) this.sustum = -Infinity; this.isle(c.ses, t); } else { this.sonIstek = 0; void this.istekYolla(performance.now()); }
  }
  buradaKoy(v: boolean) { sakla(BURADA, v ? '1' : '0'); this.hal = { ...this.hal, burada: v }; this.dinle.esitle(v && this.c.yayin ? sesListesi(this.c.l) : []); this.degisti(); }
  /** İzin verilmemiş mikrofonu bir dokunuşla yeniden iste */
  mikAc() { void this.mik.ac(true).then(() => this.uygula()); }
  /** "Sesi aç" dokunuşu */
  calAc() { this.dinle.ac(); }

  /** Olması gereken ile olanı eşitler: saniyede birkaç kez çağrılır */
  vur(t: number, calis: boolean) {
    void this.istekYolla(t); if (!calis) { if (this.hat || this.mik.acik) this.durdur(); return; } if (this.c.yayin || this.hazirBekle) { this.gereksiz = 0; if (t - this.sonBak > (this.mik.acik ? 3_000 : 1_000)) { this.sonBak = t; void this.mik.ac().then(async (i) => { this.uygula(); if (i && this.hat) await this.hat.degistir(i); void this.kur(); }); } }
    else if (this.mik.acik) { this.gereksiz ||= t; if (t - this.gereksiz > 3_000) this.mik.birak(); } else if (t - this.sonBak > 5_000) { this.sonBak = t; void this.mik.bak(); }
    if (!this.c.yayin && this.hat) this.hatKapat(); void this.kur(); if (this.hat && !this.seviyeSor && t - this.sonSeviye > 150 && document.visibilityState === 'visible') { this.sonSeviye = t; void this.seviyeBak(); }
  }
  durdur() { this.hatKapat(); this.mik.birak(); this.dinle.kapat(); this.c = {}; this.tazele(); }
  private hatKapat() { this.hat?.kapat(); this.hat = null; }
  private async kur() {
    if (this.hat?.bozuk) this.hatKapat(); const i = this.mik.iz; if (this.kuruluyor || this.hat || !this.c.yayin || !i || i.readyState !== 'live' || performance.now() < this.sonraki) return; this.kuruluyor = true; let h: Hat | null = null;
    try {
      const a = await this.iste('ice'); if (a.kod !== 200 || !a.ice) throw new Error('ice'); h = new Hat(i, a.ice, KODLAMA); const an = performance.now(), c = await this.iste('ses', await h.teklif()); if (c.ses && c.kod !== 200) this.isle(c.ses, an); if (c.kod !== 200 || !c.sdp || !c.sz) throw new Error('ses');
      await h.kur(c.sdp, c.sz); this.hat = h; h = null; this.geri = 1_000; this.isle(c.ses, an); if (this.mik.iz && this.mik.iz !== i) await this.hat?.degistir(this.mik.iz);
    } catch { h?.kapat(); this.sonraki = performance.now() + this.geri; this.geri = Math.min(this.geri * 2, 10_000); } finally { this.kuruluyor = false; this.tazele(); }
  }
  /** Giriş seviyesi, yayının kendi ölçüsünden okunur: ayrı bir dinleme açılmaz */
  private async seviyeBak() { this.seviyeSor = true; let g = 0; (await this.hat?.pc.getStats().catch(() => null))?.forEach((r: { type: string; kind?: string; audioLevel?: number }) => { if (r.type === 'media-source' && r.kind === 'audio') g = r.audioLevel ?? 0; }); this.seviyeSor = false; const db = g > 0 ? 20 * Math.log10(g) : -99, s = this.mik.iz?.enabled ? Math.max(0, Math.min(8, Math.round((db + 54) / 6))) : 0; if (s !== this.hal.seviye) { this.hal = { ...this.hal, seviye: s }; this.degisti(); } }
  private tazele() {
    const m = this.mik, c = this.c, hal: SesHali['hal'] = !c.b ? 'kapali' : m.hal !== 'hazir' && !m.acik ? m.hal : this.kapaliMi && c.yayin ? 'sessiz' : !c.yayin ? 'yedek' : this.hat?.bagli && m.iz?.enabled ? 'acik' : 'bekliyor', y: SesHali = { ...this.hal, hal, mikrofon: m.ad, caliyor: this.dinle.hal.l.length > 0 && !this.dinle.hal.engel, engel: this.dinle.hal.engel, bekler: this.istek !== null };
    if (y.hal !== 'acik') y.seviye = 0; if ((Object.keys(y) as (keyof SesHali)[]).every((k) => y[k] === this.hal[k])) return; this.hal = y; this.degisti();
  }
}
