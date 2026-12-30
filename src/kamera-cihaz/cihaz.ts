/**
 * Kamera cihazının beyni: tanıtma, beklemede durma, maç başlayınca yayına geçme, bitince durma, kopunca yeniden bağlanma.
 * Sunucuya yalnız /izle/kamera/cihaz yolundan sorar. Kalıcı anahtar çerezdedir ve bu betik onu göremez.
 */
import type { KamRol } from '../ortak/istanbul/kamera';
import type { Taraf } from '../ortak/istanbul/kurallar';
import { goproMu, ikinciKamera, kameraPuani, kameraSirala, tahtaHangisi } from '../../ev-sahibi/kamera-aday';
import { Cekim, type Aygit, type Secim, type Yon } from './cekim';
import { Kalite } from './kalite';
import { OyuncuSesi, type SesCevap, type SesHali } from './ses';
import { Tutanak } from './tutanak';
import { Yayin, type HatDurum, type Ice } from './yayin';

type Cevap = { kam?: { kim: Taraf; rol: KamRol; ad: string; ayar: Ayar }; ayni?: boolean; mac?: boolean; yayin?: boolean; baska?: boolean; sinir?: boolean; taniyor?: boolean; sira?: boolean; /** sıra birazdan bu oyuncuya geçecek */ yakin?: boolean; /** izleyenlerin "görüntü bozuk" deme sayısı */ tazele?: number; /** oyundan kaç kez "çevir" dendi, hangi tarafa */ cevir?: [number, Yon | null]; ses?: SesCevap; sz?: string; izleyen?: number; ice?: Ice; sdp?: string; iz?: string; hata?: string; neden?: string };
type Ayar = { yon?: Yon; cift?: boolean; kamera?: string; takip?: boolean; yer?: [number, number] };
export type Hal = {
  /** yok: tanıtılmamış cihaz · kod: karekodla gelindi · dokun: kamera bir dokunuş bekliyor · hazir */
  sayfa: 'acilis' | 'yok' | 'kod' | 'dokun' | 'hazir' | 'baska-sekme'; mesgul: boolean; hata: string | null; kim: Taraf; rol: KamRol; ad: string; ayni: boolean;
  mac: boolean; /** aynı görevi yapan başka kamera var */ baska: boolean; /** aylık görüntü sınırı doldu */ sinir: boolean; sira: boolean; izleyen: number; durdurdu: boolean; /** gönderilen görüntü sunucuya ulaşıyor */ yayinda: boolean; baglaniyor: boolean; baglantiYok: boolean;
  aygitlar: Aygit[]; secim: Secim; takip: boolean; yer: [number, number]; ekranAcik: boolean; dinleniyor: boolean; ses: SesHali; /** kamera yok, cihaz yalnız mikrofon */ yalnizSes: boolean;
  /** hem ön hem arka kamerası var: çevrilebilir */ cift: boolean; ceviriyor: boolean; /** birkaç saniye görünen bilgi */ not: string | null;
};
const YOL = '/izle/kamera/cihaz', ARA = { canli: 1_000, bos: 3_000, uzun: 20_000 }, DINLEN = 10 * 60_000, /** oyunun içindeyken maç bitince */ DINLEN_IC = 8_000, KANAL = 'istanbul-kamera', GOREV_KANALI = 'istanbul-kamera-gorev', /** hatırlanan kamera bu kadar gelmezse kabloyla takılı başka kamera açılır */ YEDEK = 8_000, UZUN = 3 * 3600_000;
const KOPUK = 'Kamera koptu. Takılınca görüntü kendiliğinden geri gelir.';
const bekle = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
export const telefonMu = () => matchMedia('(pointer: coarse)').matches && navigator.maxTouchPoints > 0;
const cihazAdi = () => { const u = navigator.userAgent; return /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1) ? 'iPad' : /Android/.test(u) ? 'Android telefon' : /Mac/.test(u) ? 'Mac' : 'Bilgisayar'; };
const yerel = { oku: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, yaz: (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* özel mod */ } } };
const kameraHatasi = (e: unknown) => { const a = (e as Error)?.name; return a === 'NotAllowedError' ? `Kamera izni verilmedi. ${matchMedia('(display-mode: standalone)').matches ? 'Yeniden dene ve sorunca izin ver. Sormuyorsa uygulamayı kapatıp aç; Mac’te Sistem Ayarları, Gizlilik ve Güvenlik, Kamera bölümünde de açık olmalı.' : 'Tarayıcının adres çubuğundaki ayardan bu site için kameraya izin ver, sonra yeniden dene.'}` : a === 'NotFoundError' || a === 'OverconstrainedError' ? `Seçilen kamera bulunamadı. Takılı ve açık olduğundan emin ol.${/Macintosh/.test(navigator.userAgent) && !telefonMu() ? ' Takılıysa Mac bu tarayıcıya kamera izni vermemiştir: Sistem Ayarları, Gizlilik ve Güvenlik, Kamera. İzni verince tarayıcıyı Command Q ile kapatıp aç.' : ''}` : a === 'NotReadableError' ? 'Kamerayı başka bir uygulama kullanıyor. Onu kapatıp yeniden dene.' : 'Kamera açılamadı.'; };

/** Oyunun içindeyken panele bildirilen hal (kopru-ev.ts okur). kamera: açık · bekliyor · yok (takılı değil) · izin (izin verilmemiş) */
export type IcHal = { kamera: 'acik' | 'bekliyor' | 'yok' | 'izin'; yayin: boolean; rol: KamRol; ses: SesHali['hal'] };
export class Cihaz {
  /** Sayfa oyunun içinde (panelin kendi çerçevesinde): maç yokken kamera kapalı bekler, maç başlayınca kendiliğinden açılır */
  readonly gomulu = window.parent !== window; /** oyunun içinde büyük açık: önizleme görünüyor */ private pencere = false;
  hal: Hal = { sayfa: 'acilis', mesgul: false, hata: null, kim: 'ferhat', rol: 'oyuncu', ad: '', ayni: false, mac: false, baska: false, sinir: false, sira: false, izleyen: 0, durdurdu: false, yayinda: false, baglaniyor: false, baglantiYok: false,
    aygitlar: [], secim: { aygit: null, yon: telefonMu() ? 'arka' : 'on' }, takip: true, yer: [0.5, 0.55], ekranAcik: false, dinleniyor: false, ses: { bekler: false, hal: 'kapali', mikrofon: '', seviye: 0, caliyor: false, engel: false, burada: true }, yalnizSes: false, cift: false, ceviriyor: false, not: null };
  readonly ses = new OyuncuSesi((is, ek) => this.sor(is, ek), telefonMu(), () => this.koy({ ses: this.ses.hal }), () => { this.sonSoru = -1e9; });
  readonly cekim: Cekim; yuva: 1 | 2 = 1; private kod: string | null = null; /** oyun kendiliğinden tanıtıyor: düğme beklenmez */ oto = false; private yedekte = false; private yokluk = 0; private gorevKanali: BroadcastChannel | null = null; private dinle = new Set<() => void>(); private yayin: Yayin | null = null; private kuruluyor = false; private sonraki = 0; private geri = 1_000; private soruyor = false; private sonSoru = -1e9; private sonIyi = 0; private bosta = performance.now(); private kilit: WakeLockSentinel | null = null; private saat: Worker | null = null; private sonStat = 0; private kalite = new Kalite('oyuncu'); private hedefte = false; private olcuyor = false; private tazele: number | null = null; private onarim = { n: 0, son: -Infinity }; private kayipli = 0; private sonAnahtar = -Infinity; private sonYirtik = -Infinity; /** son ölçüm (tanı) */ hat: HatDurum | null = null;
  constructor() { this.cekim = new Cekim('oyuncu', true, this.hal.yer, () => this.cekimDegisti()); this.koy({ ses: this.ses.hal }); }
  /** Uygulamanın içinde kamera açılamazsa yedek yol: aynı sayfa ayrı sekmede (kullanılmamış kod onunla gider) */
  get ayriSayfa() { return this.gomulu ? `/izle/kamera${this.kod ? `#${this.kod}` : ''}` : null; }
  /** Oyunun içindeyken panele haber (yalnız kendi kökenimiz) */
  soyle(m: { hal?: { gor: boolean; mac: boolean; yok: boolean; d: IcHal }; /** kendiliğinden tanıtma olmadı */ oto?: 'izin' | 'yok' | 'hata'; iste?: 'buyuk' | 'kucuk' }) { if (this.gomulu) window.parent.postMessage({ kanal: KANAL, ...m }, location.origin); }
  /** Pencere büyüdü ya da küçüldü. Büyükken önizleme için kamera açılır */
  pencereKoy(acik: boolean) { if (!this.gomulu || acik === this.pencere) return; this.pencere = acik; this.bosta = performance.now(); if (acik && this.hal.sayfa === 'hazir' && this.hal.dinleniyor && !this.hal.yalnizSes) this.kameraAc(true).catch(async (e: Error) => this.koy({ hata: e.name === 'NotFoundError' ? KOPUK : kameraHatasi(e), aygitlar: await this.cekim.aygitlar() })); }
  abone = (f: () => void) => { this.dinle.add(f); return () => { this.dinle.delete(f); }; }; oku = () => this.hal;
  private koy(d: Partial<Hal>) { if (Object.entries(d).every(([k, v]) => this.hal[k as keyof Hal] === v)) return; this.hal = { ...this.hal, ...d }; for (const f of this.dinle) f(); }
  private async sor(is: string, ek: Record<string, unknown> = {}): Promise<Cevap & { kod: number }> {
    const d = new AbortController(), z = setTimeout(() => d.abort(), 15_000);
    try { const r = await fetch(YOL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...(is === 'tani' ? {} : this.ses.bildir()), ...(this.hal.yalnizSes ? { kz: true } : {}), ...ek, is, y: this.yuva }), signal: d.signal, cache: 'no-store' }); return { ...((await r.json().catch(() => ({}))) as Cevap), kod: r.status }; } finally { clearTimeout(z); }
  }

  /** Sayfa açıldı. Bir bilgisayara iki kamera takılabilir: ikinci sekme ikinci yuvayı kullanır */
  async basla() {
    const k = /^#([0-9a-f]{32})(\.oto)?$/.exec(location.hash); this.kod = k?.[1] ?? null; this.oto = !!k?.[2] && this.gomulu; this.gorevDinle(); if (k) history.replaceState(null, '', location.pathname);
    const dolu = (n: number) => yerel.oku(`kam${n}`) === '1', sira = (this.kod ? [1, 2].sort((a, b) => Number(dolu(a)) - Number(dolu(b))) : [1, 2].sort((a, b) => Number(dolu(b)) - Number(dolu(a)))) as (1 | 2)[];
    let aldi = !navigator.locks; for (const n of sira) { if (aldi) break; aldi = await this.yuvaAl(n); if (aldi) this.yuva = n; } if (!aldi) { this.koy({ sayfa: 'baska-sekme' }); return; } if (this.yonKayit) this.koy({ secim: { ...this.hal.secim, yon: this.yonKayit } });
    if (this.kod) { this.koy({ sayfa: 'kod' }); if (this.oto) await this.otoAc(); return; }
    try { const c = await this.sor('bak'); if (c.kod === 401) { this.unutuldu(); this.koy({ sayfa: 'yok' }); return; } if (c.kod !== 200) throw new Error(c.hata); this.isle(c); } catch (e) { this.koy({ sayfa: 'dokun', hata: (e as Error).message || 'Sunucuya ulaşılamadı.' }); return; }
    // Daha önce izin verildiyse dokunmadan açılır; tarayıcı istemezse düğme görünür
    this.koy({ sayfa: 'dokun' }); if (yerel.oku('kam-izin') !== '1') return; if (!this.gomulu) { await this.ac(true); return; } this.panelDinle(); if (yerel.oku(`kam${this.yuva}-ses`) === '1') this.koy({ yalnizSes: true });
    this.koy({ sayfa: 'hazir', dinleniyor: true }); this.saatKur(); this.bosta = performance.now();
  }
  private yuvaAl(n: number) { return new Promise<boolean>((coz) => { navigator.locks.request(`kam${n}`, { ifAvailable: true }, (l) => { coz(!!l); return l ? new Promise<void>(() => undefined) : undefined; }).catch(() => coz(true)); }); }

  private panelDinlendi = false;
  private panelDinle() { if (this.panelDinlendi) return; this.panelDinlendi = true; addEventListener('message', (e) => { if (e.source === window.parent && e.origin === location.origin && (e.data as { kanal?: unknown })?.kanal === KANAL) { const m = e.data as { tip?: unknown; v?: unknown; kim?: unknown }; if (m.tip === 'sessiz' && typeof m.v === 'boolean' && (this.hal.ayni || m.kim === this.hal.kim)) this.ses.sessiz(m.v); if (m.tip === 'bak' || m.tip === 'sessiz') this.sonSoru = -1e9; } }); }
  private unutuldu() { this.ses.durdur(); yerel.yaz(`kam${this.yuva}`, null); yerel.yaz(`kam${this.yuva}-ses`, null); if (this.gomulu) yerel.yaz(`kam-oto${this.yuva}`, '0'); /* elle çıkarılan cihaz kendiliğinden geri eklenmez */ }
  private get obur() { return this.yuva === 1 ? 2 : 1; }
  /** Bu bilgisayarın öbür yuvasındaki kamera: ikisi aynı kamerayı açmasın */
  private async bosKameralar() { const id = yerel.oku(`kam${this.obur}-aygit`), ad = yerel.oku(`kam${this.obur}`) === '1' ? yerel.oku(`kam${this.obur}-aygit-ad`) : null, l = kameraSirala(await this.cekim.aygitlar()), o = l.find((a) => a.id === id) ?? l.find((a) => a.ad === ad); return ad === null && !id ? l : l.filter((a) => a !== o); }

  /** Oyun "Başlat"la kendiliğinden tanıtıyor: izin (yalnız ilk kez) sorulur, takılı kameralardan uygun olan seçilir, hiçbir düğme beklenmez */
  private async otoAc() {
    this.panelDinle(); const olmadi = (n: 'izin' | 'yok' | 'hata') => this.soyle({ oto: n });
    // Aygıtların adı izin verilmeden okunamaz: ilk kurulumda kamera ve mikrofon izni tek pencerede, kısa bir açılışla istenir
    const d = await navigator.mediaDevices.enumerateDevices().catch(() => []), kam = d.filter((x) => x.kind === 'videoinput'), mik = d.filter((x) => x.kind === 'audioinput'), adsiz = (l: MediaDeviceInfo[]) => l.length > 0 && l.every((x) => !x.label); let hata = '';
    if (adsiz(kam) || adsiz(mik)) {
      const iste = (video: boolean, audio: boolean) => (video || audio ? navigator.mediaDevices.getUserMedia({ video, audio }).then((a) => { for (const t of a.getTracks()) t.stop(); return ''; }, (e: Error) => e.name) : Promise.resolve('NotFoundError'));
      hata = await iste(kam.length > 0, mik.length > 0); if (hata && kam.length && mik.length) { hata = await iste(true, false); if (hata) await iste(false, true); }
    }
    const l = await this.bosKameralar(), s = this.yuva === 2 ? l.find((a) => kameraPuani(a.ad) >= 3) : l[0];
    if (!s) {   // kamera yok ya da izni verilmedi: mikrofon varsa cihaz yalnız sesiyle katılır, kamera sonradan takılınca açılır
      if (this.yuva === 1 && (await this.ses.mik.bak())) { this.koy({ yalnizSes: true }); await this.ac(); if (this.oku().sayfa === 'hazir') return; } olmadi(hata === 'NotAllowedError' ? 'izin' : hata && hata !== 'NotFoundError' ? 'hata' : 'yok'); return;
    }
    this.koy({ secim: { ...this.hal.secim, aygit: s.id } }); await this.ac(); if (this.oku().sayfa !== 'hazir') { olmadi(/izni/.test(this.hal.hata ?? '') ? 'izin' : 'hata'); return; }
    yerel.yaz(`kam${this.yuva}-aygit`, this.hal.secim.aygit); if (this.yuva === 2) void this.gorevAyir();
  }
  // Aynı bilgisayarda iki kamera: hangisi tahtayı görüyor, ilk tanıtmada bir kez bakılır. Sonra görevler değişmez, elle düzeltilir
  private gorevDinle() {
    if (typeof BroadcastChannel === 'undefined') return; const k = (this.gorevKanali = new BroadcastChannel(GOREV_KANALI)); k.onmessage = (e: MessageEvent) => {
      const m = e.data as { tip?: string; rol?: KamRol } | null; if (this.yuva !== 1 || this.hal.sayfa !== 'hazir') return;
      if (m?.tip === 'sor') void this.tahtaBak().then((p) => k.postMessage({ tip: 'puan', p, rol: this.hal.rol, gopro: goproMu(this.cekim.aygitAdi || yerel.oku('kam1-aygit-ad') || '') })); else if (m?.tip === 'gorev' && (m.rol === 'tahta' || m.rol === 'oyuncu') && m.rol !== this.hal.rol) void this.gorev(this.hal.kim, m.rol);
    };
  }
  private async tahtaBak() { let en = 0; for (let i = 0; i < 4; i++) { en = Math.max(en, this.cekim.tahtaPuani()); await bekle(250); } return en; }
  private async gorevAyir() {
    const k = this.gorevKanali; if (!k) return; for (let i = 0; i < 20 && !this.cekim.akiyor; i++) await bekle(250); await bekle(700); const ben = await this.tahtaBak();
    const o = await new Promise<{ p: number; rol: KamRol; gopro: boolean } | null>((r) => { const z = setTimeout(() => r(null), 3_000), eski = k.onmessage; k.onmessage = (e: MessageEvent) => { const m = e.data as { tip?: string; p: number; rol: KamRol; gopro: boolean }; if (m?.tip !== 'puan') return; clearTimeout(z); k.onmessage = eski; r(m); }; k.postMessage({ tip: 'sor' }); });
    if (!o) return; const h = tahtaHangisi(ben, o.p), rol: KamRol = o.rol === 'tahta' ? 'oyuncu' : h === 0 ? 'tahta' : h === 1 ? 'oyuncu' : goproMu(this.cekim.aygitAdi) && !o.gopro ? 'oyuncu' : 'tahta';   // emin değilse: GoPro oyuncu, öbürü tahta
    if (rol !== this.hal.rol) await this.gorev(this.hal.kim, rol); if (rol === 'oyuncu' && o.rol === 'oyuncu') k.postMessage({ tip: 'gorev', rol: 'tahta' });
  }

  /** "Kamerayı aç" düğmesi */
  async ac(sessiz = false) {
    if (this.hal.mesgul) return; this.koy({ mesgul: true, hata: null });
    try {
      try { if (this.hal.yalnizSes) { if (!(await this.ses.mik.ac(true))) throw new DOMException('mikrofon', this.ses.mik.hal === 'izin' ? 'NotAllowedError' : 'NotFoundError'); } else await this.kameraAc(); yerel.yaz('kam-izin', '1'); } catch (e) { if (!sessiz) this.koy({ hata: kameraHatasi(e) }); return; }
      if (this.kod) {
        const c = await this.sor('tani', { kod: this.kod, ad: this.hal.yalnizSes ? this.ses.mik.ad || 'Mikrofon' : this.cekim.aygitAdi && !telefonMu() ? this.cekim.aygitAdi : cihazAdi() }).catch(() => ({ kod: 0, hata: 'Sunucuya ulaşılamadı.' }) as Cevap & { kod: number });
        if (c.kod !== 200) { this.cekim.birak(); this.koy({ hata: c.hata ?? 'Cihaz eklenemedi.', ...(c.neden === 'kod' ? { sayfa: 'yok' as const } : {}) }); return; } this.kod = null; yerel.yaz(`kam${this.yuva}`, '1'); yerel.yaz(`kam${this.yuva}-ses`, this.hal.yalnizSes ? '1' : null); yerel.yaz(`kam-oto${this.yuva}`, null); this.panelDinle(); this.isle(c); await this.rolUygula(); void this.ayarYolla();
      }
      this.koy({ sayfa: 'hazir', ...(this.hal.yalnizSes ? { dinleniyor: true } : {}) }); this.uyanik(); this.saatKur(); this.bosta = performance.now();
    } finally { this.koy({ mesgul: false }); }
  }
  /** geri: kamera kendiliğinden açılıyor (koptu ya da oyunun içinde maç başladı); yerine başka kamera açılmaz, takılı değilse beklenir */
  private async kameraAc(geri = false) { this.aciyor++; try { await this.kameraSecAc(geri); } finally { this.aciyor--; } }
  private aciyor = 0; private sonrakiAc = 0; private koptu = 0;
  private async kameraSecAc(geri: boolean) {
    this.cekim.rol = this.hal.rol; this.cekim.takip = this.hal.takip; const anahtar = `kam${this.yuva}-aygit`, id = yerel.oku(anahtar), ad = telefonMu() ? null : yerel.oku(`${anahtar}-ad`), s = this.hal.secim, istenen = s.aygit ?? id, simdi = istenen || (geri && ad) ? await this.cekim.bul(istenen ?? '', ad) : undefined;
    this.yedekte = false; let yedek = false, yerine: string | null = null;
    if (geri && simdi === null) {   // hatırlanan kamera takılı değil: bir süre beklenir, sonra kabloyla takılı başka bir kamera onun yerine geçer
      const t = performance.now(); this.yokluk ||= t; yerine = this.gomulu && t - this.yokluk > YEDEK ? (await this.bosKameralar()).find((a) => kameraPuani(a.ad) >= 3)?.id ?? null : null; if (!yerine) throw new DOMException('takılı değil', 'NotFoundError'); yedek = true;
    }
    const secim = { ...s, aygit: yerine ?? simdi ?? (geri ? null : istenen) };
    // Safari kameraların adını, sayfa bir kamera açana kadar söylemez: hangisi olduğu bilinmeden açılan görüntü yayına verilmez, adına bakılıp doğrusuna geçilir
    const mik = this.ses.mik.acik || (this.gomulu && geri) ? null : { istek: this.ses.mik.istek, al: (t: MediaStreamTrack) => this.ses.mik.al(t) };   // mikrofon izni kamerayla birlikte istenir
    try { await this.cekim.ac(secim, geri && (simdi === undefined || !this.hal.dinleniyor), mik); } catch (e) { if (geri || !secim.aygit || /NotAllowed|Abort/.test((e as Error).name)) throw e; yedek = true; await this.cekim.ac({ ...secim, aygit: null }); }   // kayıtlı kamera takılı değil
    if (!yerine && ad && this.cekim.aygitAdi !== ad && (yedek || (geri && simdi === undefined))) { const asil = await this.cekim.bul('', ad); if (asil) { await this.cekim.ac({ ...secim, aygit: asil }, geri); yedek = false; } else if (geri) { this.cekim.birak(); throw new DOMException('takılı değil', 'NotFoundError'); } }
    this.yedekte = yedek; if (!yedek) this.yokluk = 0; const acilan = this.cekim.ham?.getSettings().deviceId; if (!yedek && acilan) { if (id) yerel.yaz(anahtar, acilan); if (this.cekim.aygitAdi) yerel.yaz(`${anahtar}-ad`, this.cekim.aygitAdi); }
    this.koy({ aygitlar: await this.cekim.aygitlar(), dinleniyor: false, ...(this.hal.hata && this.hal.hata !== KOPUK ? { hata: null } : {}), secim: { ...s, aygit: yedek ? s.aygit : this.cekim.ham?.getSettings().deviceId ?? secim.aygit } }); if (this.saat) this.uyanik();
    if (telefonMu()) { const cift = await this.cekim.cift(); this.koy({ cift }); if (!this.kod && this.hal.sayfa !== 'kod' && this.ciftBildirildi !== cift) { this.ciftBildirildi = cift; void this.ayarYolla(); } }
  }
  /**
   * Kopan kamerayı geri getirir. Aygıtın takıldığı haberi (devicechange) hızlandırır ama ona güvenilmez: Safari söylemeyebilir, kamera listeye girdiğinde
   * henüz hazır olmayabilir. Bu yüzden kamera açılana ve görüntüsü oynayana kadar birkaç saniyede bir yeniden denenir.
   */
  private gozle(t: number) {
    if (document.hidden && telefonMu()) { this.cekim.gozdenKacti(t); return; } if (this.aciyor) return;
    if (this.yedekte && this.cekim.acik && t > this.asilSor) { this.asilSor = t + 3_000; void this.asilGeldi(); }
    if (this.cekim.acik) { const y = this.cekim.yirtik && t - this.sonYirtik > 30_000; this.cekim.yirtik = false; if (y) this.sonYirtik = t; if (y || this.cekim.donuk) { this.cekim.birak(); this.sonrakiAc = t + (y ? 200 : 1_000); this.cekimDegisti(); } return; }
    if (this.hal.dinleniyor && !(this.istenen && !this.hal.durdurdu)) return; if (t < this.sonrakiAc) return; this.sonrakiAc = t + (t - this.koptu > 120_000 ? 5_000 : 2_000);
    this.kameraAc(this.gomulu || !this.hal.dinleniyor).catch((e: Error) => { this.sonrakiAc = Math.max(this.sonrakiAc, performance.now() + 1_500); if (e.name === 'NotFoundError' && this.hal.dinleniyor) this.koy({ hata: KOPUK }); if (e.name === 'NotAllowedError') this.koy({ hata: kameraHatasi(e), sayfa: 'dokun' }); });
  }
  /** Yerine başka kamera açıkken asıl kamera takıldı: ona dönülür */
  private asilSor = 0; private async asilGeldi() { const a = `kam${this.yuva}-aygit`; if (await this.cekim.bul(yerel.oku(a) ?? '', yerel.oku(`${a}-ad`)) && this.yedekte && !this.aciyor) { this.yedekte = false; this.yokluk = 0; this.cekim.birak(); this.sonrakiAc = 0; this.cekimDegisti(); } }
  private cekimDegisti() {
    const kopuk = this.hal.sayfa === 'hazir' && !this.cekim.akiyor && !this.hal.dinleniyor && !this.hal.mesgul; if (kopuk && !this.koptu) this.koptu = performance.now();
    if (kopuk) this.koy({ hata: KOPUK }); else { if (this.cekim.akiyor) { this.koptu = 0; if (this.hal.hata === KOPUK) this.koy({ hata: null }); } this.hal = { ...this.hal }; } for (const f of this.dinle) f(); void this.yayinTazele(); }

  // ---------------------------------------------------------------- kullanıcının seçimleri
  async gorev(kim: Taraf, rol: KamRol) { const c = await this.sor('gorev', { kim, rol, iz: this.yayin?.iz ?? null }).catch(() => null); if (c?.kod !== 200) { this.koy({ hata: c?.hata ?? 'Değiştirilemedi, yeniden dene.' }); return; } this.koy({ hata: null }); this.isle(c); await this.rolUygula(); }
  private async rolUygula() { if (this.cekim.rol === this.hal.rol || this.hal.dinleniyor || this.hal.ceviriyor) return; /* dinlenen kamera açılırken yeni görevini alır */ await this.yeniden(); }
  private async yeniden() { try { await this.kameraAc(); this.koy({ hata: null }); } catch (e) { this.koy({ hata: kameraHatasi(e) }); } await this.yayinTazele(); }
  async kameraSec(s: Partial<Secim>) { this.yedekte = false; this.koy({ secim: { ...this.hal.secim, aygit: null, ...s } }); yerel.yaz(`kam${this.yuva}-aygit`, s.aygit ?? null); await this.yeniden(); const y = telefonMu() && s.aygit ? this.cekim.yon : null; if (y) { yerel.yaz(`kam${this.yuva}-mercek-${y}`, s.aygit!); this.yonKoy(y); this.koy({ secim: { ...this.hal.secim, yon: y } }); } void this.ayarYolla(); }

  // ---------------------------------------------------------------- ön ve arka kamera
  private istenenYon: Yon | null = null; private cevirNo: number | null = null; private ciftBildirildi: boolean | undefined; private notSaati = 0;
  /** Bu cihazda en son kullanılan taraf; sonraki maçta o açılır */
  private get yonKayit(): Yon | null { const y = telefonMu() ? yerel.oku(`kam${this.yuva}-yon`) : null; return y === 'on' || y === 'arka' ? y : null; }
  /** Her tarafın atış yeri ayrı işaretlenir: arkadaki işaret önde başka bir yeri gösterir */
  private yonKoy(yeni: Yon) {
    const eski = this.hal.secim.yon; yerel.yaz(`kam${this.yuva}-yon`, yeni); if (eski === yeni) return; yerel.yaz(`kam${this.yuva}-yer-${eski}`, JSON.stringify(this.hal.yer));
    let yer: [number, number] = [0.5, 0.55]; try { const y = JSON.parse(yerel.oku(`kam${this.yuva}-yer-${yeni}`) ?? 'null') as unknown; if (Array.isArray(y) && y.length === 2 && y.every((x) => typeof x === 'number' && x >= 0 && x <= 1)) yer = y as [number, number]; } catch { /* bozuk kayıt */ } this.cekim.yerKoy(yer); this.koy({ yer });
  }
  /**
   * Ön ile arka kamera arasında geçer. Yayın ve ses kesilmez: aynı bağlantıdan yeni kameranın görüntüsü gider, o gelene kadar son kare durur.
   * Açılamazsa öncekine dönülür. Üst üste basılırsa işler birikmez, en son istenen taraf geçerlidir.
   */
  async cevir(yon?: Yon) {
    const h = this.hal, simdi = this.istenenYon ?? h.secim.yon; if (!h.cift || h.sayfa !== 'hazir' || h.yalnizSes || yon === simdi) return; this.istenenYon = yon ?? (simdi === 'on' ? 'arka' : 'on'); if (h.ceviriyor) return;
    this.koy({ ceviriyor: true, not: null });
    try {
      for (let y: Yon | null; (y = this.istenenYon) && y !== this.hal.secim.yon; ) {
        const eski = this.hal.secim, mercek = yerel.oku(`kam${this.yuva}-mercek-${y}`), yeni: Secim = { yon: y, aygit: mercek && this.hal.aygitlar.some((a) => a.id === mercek) ? mercek : null };
        if (!this.hal.dinleniyor && !(await this.yonAc(yeni))) { if (!(await this.yonAc(eski))) { this.cekim.vazgec(); this.sonrakiAc = 0; } this.notYaz(this.cekim.acik ? 'Öbür kamera açılamadı, önceki kamera sürüyor.' : 'Kamera çevrilemedi.'); break; }
        this.yonKoy(y); yerel.yaz(`kam${this.yuva}-aygit`, yeni.aygit); this.koy({ secim: { yon: y, aygit: this.hal.dinleniyor ? yeni.aygit : this.cekim.ham?.getSettings().deviceId ?? null } });
      }
    } finally { this.istenenYon = null; this.koy({ ceviriyor: false }); }
    this.cekimDegisti(); await this.yayinTazele(); if (this.yayin) void this.anahtar(); void this.ayarYolla();
  }
  private async yonAc(s: Secim) {
    this.aciyor++; try {
      for (const d of s.aygit ? [s, { ...s, aygit: null }] : [s]) for (let i = 0; i < 2; i++) {
        try { await this.cekim.ac(d, false, null, true); if ((this.cekim.yon ?? s.yon) === s.yon && (await this.cekim.geldi(2_500))) return true; break; }
        catch (e) { const a = (e as Error).name; if (a === 'NotAllowedError') return false; if (a !== 'NotReadableError' || i) break; await bekle(300); }   // eski kamera daha bırakılmamış olabilir
      } return false;
    } finally { this.aciyor--; }
  }
  private notYaz(not: string) { clearTimeout(this.notSaati); this.koy({ not }); this.notSaati = window.setTimeout(() => this.koy({ not: null }), 8_000); }
  async takipKoy(takip: boolean) { this.koy({ takip }); this.cekim.takip = takip; await this.yayinTazele(); void this.ayarYolla(); }
  yerKoy(yer: [number, number]) { this.koy({ yer }); this.cekim.yerKoy(yer); void this.ayarYolla(); }
  private async ayarYolla() { const { secim, takip, yer } = this.hal; await this.sor('ayar', { ayar: { yon: secim.yon, ...(this.hal.cift ? { cift: true } : {}), kamera: this.cekim.aygitAdi, takip, yer }, ...(telefonMu() ? {} : { ad: this.cekim.aygitAdi || cihazAdi() }), iz: this.yayin?.iz ?? null }).then((c) => { if (c.kod === 200) this.isle(c); }).catch(() => null); }
  async durdur(durdurdu: boolean) { this.koy({ durdurdu }); if (durdurdu) { this.yayinKapat(); this.ses.durdur(); await this.sor('dur').catch(() => null); } else this.sonSoru = -1e9; }
  async unut() { this.yayinKapat(); this.ses.durdur(); await this.sor('kaldir').catch(() => null); this.unutuldu(); this.cekim.birak(); this.saat?.terminate(); this.saat = null; void this.kilit?.release().catch(() => null); this.koy({ sayfa: 'yok', yayinda: false }); }

  // ---------------------------------------------------------------- döngü
  private saatKur() {
    if (this.saat) return; this.saat = new Worker('/izle/kamera/saat.js'); this.saat.onmessage = () => this.vur(); this.saat.postMessage(16);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { this.uyanik(); this.sonSoru = -1e9; this.sonrakiAc = 0; } });
    navigator.mediaDevices.addEventListener?.('devicechange', () => void this.cekim.aygitlar().then((aygitlar) => { this.koy({ aygitlar }); this.sonrakiAc = 0; void this.kameraGeldi(); })); void this.kameraGeldi();
  }
  /** Yalnız mikrofonla katılan bilgisayara sonradan kamera takıldı: bu cihaz artık kameradır */
  private kameraSoruldu = false;
  private async kameraGeldi() {
    if (!this.hal.yalnizSes) return; const adsiz = (await navigator.mediaDevices.enumerateDevices().catch(() => [])).filter((x) => x.kind === 'videoinput'); if (adsiz.length && adsiz.every((x) => !x.label)) { if (this.kameraSoruldu) return; this.kameraSoruldu = true; await navigator.mediaDevices.getUserMedia({ video: true }).then((a) => { for (const t of a.getTracks()) t.stop(); }, () => null); }   // kamera izni hiç verilmemiş: bir kez sorulur
    const k = (await this.bosKameralar())[0]; if (!k) return; yerel.yaz(`kam${this.yuva}-ses`, null); yerel.yaz(`kam${this.yuva}-aygit`, k.id); yerel.yaz(`kam${this.yuva}-aygit-ad`, k.ad); this.koy({ yalnizSes: false, secim: { ...this.hal.secim, aygit: k.id } }); this.sonSoru = -1e9;
  }
  private vur() {
    const t = performance.now(), s = this.hal, canli = s.mac && !s.durdurdu; if (s.sayfa !== 'hazir') return; if (!s.yalnizSes) this.gozle(t); this.ses.hazirBekle = telefonMu() && this.cekim.acik; this.ses.vur(t, !s.durdurdu);
    if (canli || !document.hidden) this.cekim.vur(t); else this.cekim.dur();
    const ara = canli ? ARA.canli : t - this.bosta > UZUN ? ARA.uzun : ARA.bos; if (!this.soruyor && t - this.sonSoru >= ara) void this.yokla(t);
    this.tutanak.vur(t, this.yayin ? this.yayin.bagli : null, this.cekim.akiyor, s.ceviriyor || s.durdurdu || s.yalnizSes || !this.istenen || t - this.onardi < 6_000);
    if (this.yayin) { this.koy({ yayinda: this.yayin.bagli && (this.cekim.akiyor || s.ceviriyor), baglaniyor: !this.yayin.bagli }); if (t - this.sonStat > 1_000 && !this.olcuyor) { this.sonStat = t; void this.olc(this.yayin); } }
    if (s.hata === KOPUK && s.dinleniyor && !canli && !this.pencere) this.koy({ hata: null });   // maç bitti: takılı olmayan kamera artık beklenmiyor
    if (canli || this.pencere) this.bosta = t; else if (!s.dinleniyor && this.cekim.acik && t - this.bosta > (this.gomulu ? DINLEN_IC : DINLEN)) { this.koy({ dinleniyor: true }); this.cekim.birak(); if (this.gomulu) void this.kilit?.release().catch(() => null); }   // uzun beklemede kamera kapanır, telefon ısınmaz; maç başlayınca açılır
  }
  /** Saniyede bir: hat ve kodlayıcı rahat mı, kare gidiyor mu. Kalite buna göre iner çıkar; paket kaybolduysa tam kare istenir */
  private async olc(y: Yayin) {
    this.olcuyor = true; const d = await y.olc().finally(() => { this.olcuyor = false; }); if (!d || y !== this.yayin) return; this.hat = d; const t = performance.now(); this.tutanak.olc(d, t); this.cekim.zorlandi(d.cpu);
    if (d.durgun && this.cekim.akiyor) { this.yayinKapat(); void this.yayinTazele(); return; }   // kamera oynuyor ama hiç kare gitmiyor: kodlayıcı takıldı
    if (d.kayip > 0.02) this.kayipli = t; else if (this.kayipli && t - this.kayipli > 900 && t - this.sonAnahtar > 4_000) { this.kayipli = 0; void this.anahtar(); }
    // İşlemci yetmiyorsa önce takip hafifler (kademe.ts); kalite ancak o da yetmezse iner
    if (this.kalite.olc({ t, fps: d.fps, kaynak: this.cekim.fps, kodlama: d.kodlama, cpu: d.cpu && (this.cekim.yuk >= 2 || !this.cekim.izliyor), hat: d.hat, kayip: d.kayip })) await this.hizUygula();
  }
  /** Tam kare: bozulan görüntü toparlansın, sırası gelen hemen net başlasın. Tarayıcı isteği bilmiyorsa boy kıl payı oynatılır */
  private async anahtar() { const y = this.yayin; if (!y) return; this.sonAnahtar = performance.now(); if (!(await y.anahtar()) && y === this.yayin) { this.oynat = this.oynat ? 0 : 16; await this.hizUygula(); } }
  private oynat = 0;
  private async hizUygula() { const b = this.kalite.istenen(this.hedefte, performance.now()); this.cekim.kenar = b.p + this.oynat; await this.yayin?.uygula(b, this.cekim.kucult); }
  /** İzleyen "görüntü bozuk" dedi: önce tam kare, geçmediyse yayın baştan, o da yetmediyse kamera baştan */
  private onardi = -Infinity;   // kamerayı biz kapatıp açtık: maç kaydında kopma sayılmaz
  private async onar() {
    const t = performance.now(), o = this.onarim; o.n = t - o.son > 60_000 ? 1 : o.n + 1; o.son = t;
    if (o.n === 1) await this.anahtar(); else if (o.n === 2) { this.yayinKapat(); await this.yayinTazele(); } else if (this.cekim.acik && !this.aciyor) { this.onardi = t; this.cekim.birak(); this.sonrakiAc = t + 200; this.cekimDegisti(); }
  }
  private async yokla(t: number) {
    this.soruyor = true; this.sonSoru = t;
    try {
      const y = this.yayin, g = y ? await y.giden() : null, sg = await this.ses.giden(), an = performance.now(), kay = this.tutanak.gonder(an), c = await this.sor('bak', { iz: y?.iz ?? null, g, sg, ...(kay ? { t: kay } : {}) });
      if (c.kod === 401) { this.yayinKapat(); this.cekim.birak(); this.unutuldu(); this.koy({ sayfa: 'yok', hata: 'Bu cihaz listeden çıkarıldı.' }); return; }
      if (c.kod === 200) { this.sonIyi = performance.now(); this.isle(c); this.ses.isle(c.ses, an); await this.rolUygula(); } if (this.sonIyi && performance.now() - this.sonIyi > 10_000) this.koy({ baglantiYok: true });
    } catch { if (performance.now() - this.sonIyi > 10_000) this.koy({ baglantiYok: true }); } finally { this.soruyor = false; }
    await this.yayinTazele();
  }
  private isle(c: Cevap) {
    const k = c.kam; if (!k) return; const a = k.ayar ?? {}, ilk = this.hal.sayfa === 'acilis';
    this.koy({ kim: k.kim, rol: k.rol, ad: k.ad, ayni: c.ayni === true, mac: c.mac === true, baska: c.baska === true, sinir: c.sinir === true, sira: c.sira === true, izleyen: c.izleyen ?? 0, baglantiYok: false, ...(ilk ? { takip: a.takip !== false, ...(a.yer ? { yer: a.yer } : {}), secim: { ...this.hal.secim, ...(a.yon && !this.yonKayit ? { yon: a.yon } : {}) } } : {}) });
    if (ilk && a.yer) this.cekim.yer = a.yer; if (ilk) this.ciftBildirildi = a.cift === true;
    /* oyundaki Kameralar bölümünden "çevir" dendi */ if (Array.isArray(c.cevir)) { const [n, y] = c.cevir; if (this.cevirNo !== null && n > this.cevirNo && (y === 'on' || y === 'arka')) void this.cevir(y); this.cevirNo = n; }
    this.istenen = c.yayin === true; this.tutanak.macKoy(c.mac === true && typeof c.ses?.b === 'number' ? c.ses.b : null, performance.now());
    const once = this.hedefte, sira = this.sonSira; this.sonSira = c.sira === true; this.hedefte = c.sira === true || c.yakin === true; this.cekim.sirada = this.hedefte || !c.mac;
    if (once !== this.hedefte) void this.hizUygula(); if (this.sonSira && !sira) void this.anahtar();   // sırası geldi: izleyenler hemen net görsün
    if (typeof c.tazele === 'number') { if (this.tazele !== null && c.tazele > this.tazele) void this.onar(); this.tazele = c.tazele; }
    // Sunucu yayınımızı bilmiyor (yeniden başladı ya da maç değişti): baştan kurulur
    if (this.yayin?.iz && c.taniyor === false && performance.now() - this.yayin.kuruldu > 3_000) this.yayinKapat();
  }
  private istenen = false; private tutanak = new Tutanak(); private bosluk = 0; private sonSira = false;
  private yayinKapat() { this.yayin?.kapat(); this.yayin = null; this.koy({ yayinda: false, baglaniyor: false }); }
  /** Olması gereken ile olanı eşitler: yayın gerekiyorsa kurar, gerekmiyorsa kapatır, koptuysa yeniler */
  private async yayinTazele() {
    if (this.kuruluyor || this.hal.sayfa !== 'hazir') return; const gerek = this.istenen && !this.hal.durdurdu;
    if (!gerek) { if (this.yayin) this.yayinKapat(); return; }
    // Kamera 10 sn'den uzun koparsa yayın kapanır: servis görüntüsüz kalan bağlantıyı kendisi düşürebilir, kamera gelince yenisi kurulur
    const cikis = this.cekim.cikis; if (cikis) this.bosluk = 0; else if (!this.bosluk) this.bosluk = performance.now(); else if (this.yayin && performance.now() - this.bosluk > 10_000) this.yayinKapat();
    if (this.kalite.rol !== this.hal.rol) this.kalite = new Kalite(this.hal.rol); if (this.yayin && !this.yayin.bozuk) { await this.yayin.degistir(cikis); await this.hizUygula(); return; }
    if (this.yayin) this.yayinKapat(); if (!cikis || performance.now() < this.sonraki) return;
    this.kuruluyor = true; this.koy({ baglaniyor: true });
    try {
      const i = await this.sor('ice', { iz: null }); if (i.kod !== 200 || !i.ice) throw new Error('ice');
      const y = new Yayin(cikis, this.hal.rol, i.ice, this.kalite.istenen(this.hedefte, performance.now())); try { const c = await this.sor('yayin', await y.teklif()); if (c.kod !== 200 || !c.sdp || !c.iz) throw new Error('yayin'); await y.kur(c.sdp, c.iz); this.tutanak.kuruldu(performance.now()); } catch (e) { y.kapat(); throw e; }
      if (this.hal.durdurdu) { y.kapat(); return; } this.yayin = y; this.tazele = null; await this.hizUygula(); this.geri = 1_000; if (this.hal.hata) this.koy({ hata: null });
    } catch { this.sonraki = performance.now() + this.geri; this.geri = Math.min(this.geri * 2, 10_000); this.koy({ baglaniyor: false }); } finally { this.kuruluyor = false; }
  }
  /** Ekran kapanmasın; sayfa arkadan öne gelince tarayıcı izni düşürdüğü için yeniden istenir */
  private uyanik() { if (!navigator.wakeLock || this.kilit || (this.gomulu && this.hal.dinleniyor) || document.visibilityState !== 'visible') return; navigator.wakeLock.request('screen').then((k) => { this.kilit = k; this.koy({ ekranAcik: true }); k.addEventListener('release', () => { this.kilit = null; this.koy({ ekranAcik: false }); if (document.visibilityState === 'visible' && this.saat) void bekle(1_000).then(() => this.uyanik()); }); }).catch(() => null); }
}
