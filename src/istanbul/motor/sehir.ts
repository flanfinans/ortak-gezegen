/** İstanbul sahnesi: bütün parçaları kurar, her karede sırayla günceller. */
import * as THREE from 'three';
import { SEMTLER } from '../../ortak/istanbul/kurallar';
import { HAVA, ISIK, havaUygula, pusYukseklik, zamanUygula, type Zaman } from './isik';
import { ACIK_HAVA, type Hava } from '../../ortak/istanbul/hava';
import { Yagis } from './yagis';
import { SehirOlaylari, type OlayYeri } from './olay';
import { D, Veri, ac, oku, resim, resimDokusu, type Paket, type VarlikAl } from './veri';
import { ZeminDoku } from './doku';
import { Zemin, type ZeminOrtak } from './zemin';
import { Golge } from './golge';
import { SU_U, Su, bulutDokusu, dalgaDokusu } from './su';
import { AYR_U } from './yapi';
import { BINA_U, Binalar } from './bina';
import { Agaclar, AGAC_VARLIK } from './agac';
import { cepheDokulari } from './cephe';
import { Kamera } from './kamera';
import { Simgeler } from './simgeler';
import { Canli } from './canli';
import { Trafik } from './trafik';
import { Isaretler } from './isaret';
import { SemtBayraklari } from './bayrak';
import { SAHIP_U } from './sahip';
import { Secim } from './secim';
import { Senlik } from './senlik';
import { Yansima } from './yansima';
import { Ornekleme } from './ornekleme';
import { atlasDizisi, rastgele } from './yardim';
export type Kalite = { ad: string; oran: number; golge: number; zemin: number; r1: number; r0: number; agac: { yakin: number; orta: number; uzak: number }; bolge: number; bolgeDoku: number; cephe: 128 | 256; insaat: number; paket: number; yogun: [number, number]; /** zamansal örnekleme (ornekleme.ts); kapalıysa tuvalin kendi kenar yumuşatması */ zamanli: boolean };
export const KALITE: Record<'yuksek' | 'telefon' | 'hafif' | 'enHafif', Kalite> = {
  yuksek: { ad: 'yuksek', oran: 2, golge: 4096, zemin: 2048, r1: 2700, r0: 330, agac: { yakin: 85, orta: 240, uzak: 4200 }, bolge: 17000, bolgeDoku: 1, cephe: 256, insaat: 5, paket: 30, yogun: [4200, 15000], zamanli: true },
  telefon: { ad: 'telefon', oran: 1.5, golge: 1024, zemin: 1024, r1: 1700, r0: 170, agac: { yakin: 45, orta: 130, uzak: 2000 }, bolge: 8000, bolgeDoku: 2, cephe: 128, insaat: 3, paket: 10, yogun: [2600, 9000], zamanli: false },
  // gerçek telefonların varsayılanı (25.12.2026: iPhone 18 Pro 'telefon' ayarıyla açamadı, bununla açtı); ad 'telefon' kalır, motor telefon ayarlarını kullanır
  hafif: { ad: 'telefon', oran: 1, golge: 512, zemin: 512, r1: 1200, r0: 110, agac: { yakin: 28, orta: 80, uzak: 1100 }, bolge: 6000, bolgeDoku: 2, cephe: 128, insaat: 2, paket: 7, yogun: [1800, 6500], zamanli: false },
  // önceki giriş yarıda kaldıysa (ortak/telefon.ts → girisIzi)
  enHafif: { ad: 'telefon', oran: 1, golge: 256, zemin: 512, r1: 800, r0: 70, agac: { yakin: 15, orta: 45, uzak: 600 }, bolge: 4000, bolgeDoku: 4, cephe: 128, insaat: 1, paket: 4, yogun: [1200, 4500], zamanli: false },
};
export class Sehir {
  readonly r: THREE.WebGLRenderer; readonly sahne = new THREE.Scene(); veri: Veri; kamera!: Kamera; doku!: ZeminDoku; zemin!: Zemin; golge!: Golge; su!: Su; bina!: Binalar; agac?: Agaclar; simge!: Simgeler; canli!: Canli; isaret!: Isaretler; bayrak!: SemtBayraklari; t = 0; hazir = false; zaman: Zaman = 'gunduz'; private gecis: { a: Zaman; b: Zaman; t: number } | null = null;
  readonly ortak: ZeminOrtak = { uGenelR: { value: null }, uGenelV: { value: null }, uSahip: { value: null }, uHarita: { value: 0 }, uAday: { value: 0 }, uDunya: { value: new THREE.Vector4(D.x0, D.z0, 1 / (D.x1 - D.x0), 1 / (D.z1 - D.z0)) }, uSahipK: { value: new THREE.Vector4() } };
  /** şehir görünmüyor (maçta canlı kamera açık): çizilmez, ekran kartı kameraya kalır */ uyku = false;
  readonly olcum = { cpu: 0, kare: 0 }; private uSemt = { value: null as THREE.Texture | null };
  constructor(readonly tuval: HTMLCanvasElement, readonly al: VarlikAl, readonly kalite: Kalite) {
    const r = (this.r = new THREE.WebGLRenderer({ canvas: tuval, antialias: !kalite.zamanli, powerPreference: 'high-performance', stencil: false })); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.info.autoReset = false; r.setPixelRatio(Math.min(kalite.oran, window.devicePixelRatio || 1)); this.sahne.matrixWorldAutoUpdate = true; this.orn = kalite.zamanli ? new Ornekleme() : null; this.veri = new Veri(al, kalite.paket);
  }
  async basla(ilerle?: (o: number) => void) {
    zamanUygula('gunduz'); const k = this.kalite, il = (o: number) => ilerle?.(o); const [, gr, gv, ayr, cr, cv, cn] = await Promise.all([this.veri.basla(), this.al('genel-renk.webp').then((b) => (k.bolgeDoku > 1 ? createImageBitmap(new Blob([b]), { premultiplyAlpha: 'none', colorSpaceConversion: 'none', resizeWidth: 2048, resizeQuality: 'medium' }) : resim(b))), this.al('genel-veri.webp').then((b) => resim(b)), this.al('ayrinti.webp').then((b) => resim(b)), this.al('cephe-renk.webp'), this.al('cephe-veri.webp'), this.al('cephe-normal.webp')]); il(0.45);
    this.ortak.uGenelR.value = resimDokusu(gr, true); this.ortak.uGenelV.value = resimDokusu(gv, false); AYR_U.uAyr.value = atlasDizisi(ayr, 512, 4, 8); SU_U.uDalga.value = dalgaDokusu(); ISIK.uBulut.value = bulutDokusu();
    const { ix, iz } = this.veri.genel.b; this.sahipVeri = new Uint8Array(ix * iz * 4); const st = (this.sahipDoku = new THREE.DataTexture(this.sahipVeri, ix, iz, THREE.RGBAFormat)); st.minFilter = st.magFilter = THREE.LinearFilter; st.generateMipmaps = false; st.needsUpdate = true; this.ortak.uSahip.value = st; this.ortak.uSahipK.value.set(D.x0 - 31.25, D.z0 - 31.25, 1 / (ix * 62.5), 1 / (iz * 62.5)); this.otelVeri = new Uint8Array(16 * 512); const ot = (this.otelDoku = new THREE.DataTexture(this.otelVeri, 16, 512, THREE.RedFormat)); ot.needsUpdate = true; BINA_U.uSahipT.value = ot;
    this.doku = new ZeminDoku(k.zemin, this.uSemt); this.doku.sinirlar(this.veri); this.golge = new Golge(k.golge); this.zemin = new Zemin(this.veri, this.ortak, this.doku, k.bolgeDoku); this.su = new Su({ uGenelV: this.ortak.uGenelV, uDunya: this.ortak.uDunya }); this.bina = new Binalar(this.veri, this.golge, this.doku); BINA_U.uYogun.value.set(...k.yogun);
    const cd = await cepheDokulari({ 'cephe-renk.webp': cr, 'cephe-veri.webp': cv, 'cephe-normal.webp': cn }, k.cephe); BINA_U.uCepheRenk.value = cd.renk; BINA_U.uCepheVeri.value = cd.veri; il(0.7);
    this.simge = new Simgeler(this.veri, this.golge); await this.simge.yukle(); this.doku.kopruda = (x, z) => this.simge.kopruda(x, z); this.canli = new Canli(this.veri, this.simge); this.canli.kur(); this.yagis = new Yagis(k.ad === 'telefon' ? 3200 : 10000); this.olay = new SehirOlaylari(this.canli, (x, z) => this.veri.yukseklik(x, z)); this.sahne.add(this.yagis.ag, this.olay.grup); this.isaret = new Isaretler(this.veri); this.bayrak = new SemtBayraklari(this.veri, (id) => { const q = this.simge.yerler.get(id), k = this.simge.kopru[id]; return q ? { x: q.x, y: k ? k.y[k.y.length >> 1] : q.y + q.m.h * 0.62, z: q.z } : null; }); const suG = new THREE.Group(); suG.matrixWorldAutoUpdate = true; suG.add(this.su.deniz, this.su.gok); this.zemin.grup.renderOrder = 2; suG.renderOrder = 3; /* önden arkaya: önce binalar, sonra ağaçlar, zemin, deniz, gök; örtülen pahalı zemin hiç boyanmaz (Ortaköy'de kare 20 → 14 ms) */ this.sahne.add(this.isaret.grup, this.bayrak.ag, this.bayrak.gecis, this.zemin.grup, this.bina.grup, this.simge.grup, this.canli.grup, suG); this.kamera = new Kamera(this.tuval, (x, z) => this.veri.yukseklik(x, z), { x0: D.x0 + 3000, z0: D.z0 + 3000, x1: D.x1 - 3000, z1: D.z1 - 3000 });
    this.veri.paketGeldi = (p) => { this.zemin.paketGeldi(p); this.doku.paketEkle(p); this.bina.paketGeldi(p); this.canli.paketEkle(p); this.isaret.paketEkle(p); this.agacEkle(p); }; this.veri.paketGitti = (p) => { this.zemin.paketGitti(p); this.doku.paketCikar(p); this.bina.paketGitti(p); this.canli.paketCikar(p); this.isaret.paketCikar(p); this.agac?.karoCikar(`${p.i}-${p.j}`); }; this.veri.bolgeGeldi = (b) => { this.zemin.bolgeGeldi(b); this.bina.bolgeGeldi(b); };
    Promise.all(AGAC_VARLIK.map(async (a) => [a, await this.al(a)] as const)).then((l) => Agaclar.yukle(Object.fromEntries(l))).then((a) => { this.agac = a; a.grup.renderOrder = 1; this.sahne.add(a.grup); for (const p of this.veri.paketler.values()) this.agacEkle(p); this.golge.kirle(); }).catch((e) => console.warn('ağaçlar', e));
    this.al('trafik.bin').then(ac).then((b) => { const t = new Trafik(oku<{ n: number }>(b)); t.an(this.trafikAn || Date.now()); this.canli.trafik = t; }).catch((e) => console.warn('trafik', e)); // yoksa araçlar hep aynı sıklıkta akar
    this.boyut(); this.hazir = true; il(1);
  }
  // —— hava ve olaylar
  private yagis!: Yagis; private olay!: SehirOlaylari; private havaHedef: Hava = { ...ACIK_HAVA }; private havaYolda = false;
  /** Hava birkaç saniyede yumuşakça değişir; hemen: geçişsiz */
  havaSec(h: Hava, hemen = false) { this.havaHedef = { ...h }; this.havaYolda = true; if (hemen) this.havaAdim(1e3); }
  private havaAdim(dt: number) {
    if (!this.havaYolda) return; const h = this.havaHedef, k = 1 - Math.exp(-dt * 0.9), k2 = 1 - Math.exp(-dt * 0.35); let fark = 0; const y = (a: keyof typeof HAVA, v: number, u: number) => { const d = v - HAVA[a]; fark = Math.max(fark, Math.abs(d)); HAVA[a] += d * u; };
    for (const a of ['bulut', 'yagmur', 'kar', 'sis', 'ruzgar'] as const) y(a, h[a], k); y('ortu', h.ortu, k2); y('islak', Math.min(1, h.yagmur * 2.2 + h.kar * 0.4), k2); HAVA.yon = h.yon; if (fark < 0.002) this.havaYolda = false; havaUygula();
  }
  /** Süren şehir olayları: köprü boşalır, trafik kilitlenir, tanker demirler, semt kararır, konser ışıkları yanar */
  olaylariKoy(l: OlayYeri[]) { this.olay.koy(l); }
  /** Yollardaki araçları o gün ve saatin olağan trafiğine göre seyreltir, sıklaştırır, yavaşlatır */
  trafikSaati(an: number) { this.trafikAn = an; this.canli?.trafik?.an(an); } private trafikAn = 0;
  sahipVeri!: Uint8Array; sahipDoku!: THREE.DataTexture; otelVeri!: Uint8Array; otelDoku!: THREE.DataTexture;
  /** sahip[semt]: 0 boş, 1 Ferhat, 2 Volkan, 3 ikisinin de oteli var ama sahibi yok (iki renk çizgili) · otel(semt, no): otelin sahibi · evler: ev semtleri */
  sahiplik(sahip: ArrayLike<number>, otel?: (semt: number, no: number) => number, evler: (number | undefined)[] = []) {
    const id = this.veri.genel.d.id, en = this.veri.genel.b.ix, v = this.sahipVeri; for (let i = 0; i < id.length; i++) { let s = id[i] ? sahip[id[i] - 1] : 0; if (s === 3) s = (((i % en) + Math.floor(i / en)) >> 2) & 1 ? 2 : 1; v[i * 4] = s === 1 ? 255 : 0; v[i * 4 + 1] = s === 2 ? 255 : 0; } this.sahipDoku.needsUpdate = true;
    for (let s = 0; s < sahip.length; s++) { this.otelVeri[s * 16] = sahip[s]; for (let n = 1; n < 16; n++) this.otelVeri[s * 16 + n] = otel ? otel(s, n) : sahip[s] % 3; } this.otelDoku.needsUpdate = true; this.bayrak.sahiplik(sahip, evler); this.doku.hepsiKirli();
  }
  private adayHedef = 0;
  /** Satın alma görünümü: 2 parlak (alınabilir), 1 soluk (parası yetmez), gerisi söner. null: kapat */
  adaylar(a: Map<number, 1 | 2> | null) { this.adayHedef = a ? 1 : 0; if (!a) return; const id = this.veri.genel.d.id, v = this.sahipVeri; for (let i = 0; i < id.length; i++) { const k = id[i] ? a.get(id[i] - 1) : 0; v[i * 4 + 2] = k === 2 ? 255 : k === 1 ? 118 : 0; } this.sahipDoku.needsUpdate = true; }
  private agacEkle(p: Paket) {
    if (!this.agac) return; const d = p.k.d, v: number[] = [], r = rastgele(p.i * 131 + p.j * 7919); let k = 0; for (let c = 0; c < 256; c++) { let x = 0; const cx = (c % 16) * 125, cz = (c >> 4) * 125; for (let i = 0; i < d.agn[c]; i++, k++) { x += d.axx[k]; const X = cx + x / 2 + 0.2, Z = cz + d.azz[k] / 2 + 0.2, t = d.agt[k]; v.push(X, p.yuk(p.x0 + X, p.z0 + Z) - 0.12, Z, (t >> 3) / 2, 0.45 + ((t & 7) / 7) * 0.85 + (r() - 0.5) * 0.1, r() * 6.28); } }
    if (d.orman) for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) { const o = d.orman[j * 128 + i]; if (!o || r() > 0.8) continue; const X = (i + r()) * 15.6, Z = (j + r()) * 15.6, q = r(), tu = o === 2 ? (q < 0.7 ? 4 : 3) : q < 0.5 ? 2 : q < 0.75 ? 0 : q < 0.93 ? 1 : 4; v.push(X, p.yuk(p.x0 + X, p.z0 + Z) - 0.2, Z, tu + (r() < 0.5 ? 0.5 : 0), 0.72 + r() * 0.45, r() * 6.28); }
    this.agac.karoEkle(`${p.i}-${p.j}`, p.x0, p.z0, Float32Array.from(v)); }
  // —— Arayüzün kullandığı işlevler
  /** Akıcılık denetimi: su yansıması ve gölge tazeleme sıklığı */
  yansima = true; golgeSeyrek = false; private haritaHedef = 0; private vur: { t: number; s: number; bitti?: () => void } | null = null; private v4 = new THREE.Vector4();
  /** Sahiplik haritası görünümü: şehir sönükleşir, semtler sahibinin rengine boyanır */
  haritaSec(acik: boolean) { this.haritaHedef = acik ? 1 : 0; }
  /** Bir semtin (no = 0) ya da tek otelin (no ≥ 1) işaretlerini baştan açar: bayraklar yükselir, ışıklar yanar. semt: sıra no */
  vurgula(semt: number, no = 0, sure = 3.2, bitti?: () => void, son = no) { SAHIP_U.uVurgu.value.set(semt, no && no + son * 16, 0, 1); this.vur = { t: 0, s: sure, bitti }; }
  /** Vurgu başlamadan önce işaretleri kapalı tutar (kamera uçarken) */
  vurguHazirla(semt: number, no = 0, son = no) { this.vur = null; SAHIP_U.uVurgu.value.set(semt, no && no + son * 16, 0, 0); }
  /** Semtin otelleri (no 1'den): yer, yükseklik, en, boy */
  oteller(semt: number) { const o = this.veri.genel.d.ot, l: { no: number; x: number; z: number; y: number; h: number }[] = []; for (let i = 0; i < o.length; i += 9) if (o[i] === semt) l.push({ no: o[i + 1], x: o[i + 2], z: o[i + 3], y: o[i + 4], h: o[i + 5] }); return l.sort((a, b) => a.no - b.no); }
  private yan = new Yansima(); private secimC?: Secim; private senlikler: Senlik[] = []; private senlikSira = 0;
  /** Bir semti beyaz ışıklı çizgiyle seçer (−1: seçim yok) */
  secimYap(semt: number) { if (!this.secimC) { this.secimC = new Secim(this.veri); this.sahne.add(this.secimC.ag); } this.secimC.sec(semt); }
  /** Semtin üstünde kâğıt şerit ve ışık şenliği (gece havai fişek gibi parlar) */
  senlikYap(x: number, z: number, renk: 1 | 2, en = 160) { const i = this.senlikSira++ % 5; let s = this.senlikler[i]; if (!s) { s = this.senlikler[i] = new Senlik(); this.sahne.add(s.ag); } s.basla(x, Math.max(0, this.veri.yukseklik(x, z)), z, renk, en, this.t); }
  private senlikSure = 0; private senlikT = 0;
  /** Kutlama: şehrin ışıkları sn saniye boyunca yavaşça parlar ve söner (yanıp sönme yok) */
  kutla(sn: number) { this.senlikSure = sn; this.senlikT = 0; }
  vurguBitir() { this.vur = null; SAHIP_U.uVurgu.value.set(-1, 0, 1, 0); }
  /** Semt merkezinin dünya yeri (sıra no: genel.b.semt dizisindeki yeri) */
  semtYer(i: number, o = new THREE.Vector3()) { const s = SEMTLER[i] as unknown as { x: number; z: number }; return o.set(s.x, Math.max(0, this.veri.yukseklik(s.x, s.z)), s.z); }
  /** Dünya noktası → tuvalde CSS pikseli; z: kameraya uzaklık, görünür değilse null */
  ekranda(x: number, y: number, z: number) { const c = this.kamera.kam, v = this.v4.set(x, y, z, 1).applyMatrix4(c.matrixWorldInverse).applyMatrix4(c.projectionMatrix); if (v.w <= 1) return null; const X = v.x / v.w, Y = v.y / v.w; if (Math.abs(X) > 1.1 || Math.abs(Y) > 1.1) return null; return { x: (X * 0.5 + 0.5) * this.tuval.clientWidth, y: (0.5 - Y * 0.5) * this.tuval.clientHeight, u: v.w }; }
  zamanSec(z: Zaman) { if (z === this.zaman) return; this.gecis = { a: this.zaman, b: z, t: 0 }; this.zaman = z; }
  zamanKoy(z: Zaman) { this.gecis = null; this.zaman = z; zamanUygula(z); }
  boyut() { const w = this.tuval.clientWidth || 1, h = this.tuval.clientHeight || 1; this.r.setSize(w, h, false); this.kamera.boyut(w, h); }
  get dolu() { return this.veri.kuyruk.dolu > 0 || this.bina.isVar; }
  kare(dt: number, bol = 1) {
    if (!this.hazir) return; const t0 = performance.now(), k = this.kalite; this.t += dt; ISIK.uSaat.value = this.t; if (this.gecis) { const g = this.gecis; g.t = Math.min(1, g.t + dt / 2.2); zamanUygula(g.a, g.b, g.t * g.t * (3 - 2 * g.t)); if (g.t >= 1) this.gecis = null; }
    this.havaAdim(dt); this.ortak.uHarita.value += (this.haritaHedef - this.ortak.uHarita.value) * (1 - Math.exp(-dt * 5)); if (this.vur) { const u = this.vur; u.t = Math.min(1, u.t + dt / u.s); const v = SAHIP_U.uVurgu.value; v.z = Math.min(1, u.t * 1.35); v.w = Math.sin(Math.min(1, u.t) * Math.PI) ** 0.7; if (u.t >= 1) { this.vur = null; v.set(-1, 0, 1, 0); u.bitti?.(); } }
    if (this.senlikSure) { this.senlikT += dt; const u = this.senlikT / this.senlikSure; ISIK.uSenlik.value = u >= 1 ? 0 : Math.min(1, u * 5) * Math.min(1, (1 - u) * 2.2) * (0.82 + 0.18 * Math.sin(this.senlikT * 4.2)); if (u >= 1) this.senlikSure = 0; }
    this.kamera.guncelle(dt); const c = this.kamera.kam, p = c.position, o = this.kamera.odak, uz = this.kamera.su.uz; ISIK.uKam.value.copy(p); pusYukseklik(p.y); const yk = p.y - Math.max(0, this.veri.yukseklik(p.x, p.z)), ileri = Math.min(uz * 0.8, k.r1 * 0.45), dx = o.x - p.x, dz = o.z - p.z, l = Math.hypot(dx, dz) || 1, fx = p.x + (dx / l) * Math.min(l, ileri), fz = p.z + (dz / l) * Math.min(l, ileri);
    this.veri.guncelle(fx, fz, yk < k.r1 * 1.05 ? k.r1 * 0.92 : 0, k.bolge); this.zemin.guncelle(p.x, p.z, dt); this.bina.guncelle(p, k.r1, k.r0, k.insaat * bol); this.su.guncelle(p); this.simge.guncelle(p, k.ad === 'telefon' ? 0.6 : 1); this.canli.guncelle(c, o, this.t, k.ad === 'telefon' ? 0.6 : 1, yk); this.isaret.guncelle(c, this.tuval.clientHeight, yk); this.bayrak.guncelle(c, this.tuval.clientHeight, dt); this.ortak.uAday.value += (this.adayHedef - this.ortak.uAday.value) * (1 - Math.exp(-dt * 5)); this.secimC?.guncelle(c, this.tuval.clientHeight, this.t); for (const s of this.senlikler) s.guncelle(this.t); this.yagis.guncelle(c, uz, yk, this.tuval.clientHeight); this.olay.guncelle(this.t, dt);
    // zemin dokusunun odağı: yakın katlar bakılan yere, uzak kat ikisinin arasına
    const oz = Math.min(l, 150 + yk * 0.9); this.doku.guncelle(this.r, p.x + (dx / l) * oz, p.z + (dz / l) * oz, yk);
    if (this.agac) this.agac.guncelle(c, k.agac); this.golge.seyrek = this.golgeSeyrek; const go = new THREE.Vector3(p.x + (dx / l) * Math.min(l, uz * 0.9), o.y, p.z + (dz / l) * Math.min(l, uz * 0.9)); this.golge.guncelle(this.r, go, uz, this.t, (yakin) => { this.bina.golgeOncesi(yakin); if (this.agac) { if (this.agac.grup.parent !== this.golge.sahne) this.golge.sahne.add(this.agac.grup); this.agac.golgeyeHazirla(true); this.agacGolgede = true; } });
    if (this.agacGolgede && this.agac) { this.agac.golgeyeHazirla(false); this.sahne.add(this.agac.grup); this.agacGolgede = false; }
    this.r.info.reset(); this.yan.guncelle(this.r, this.sahne, c, p.y, this.yansima, k.ad === 'telefon' ? 0.34 : 0.5, [this.su.deniz, this.su.gok, this.secimC?.ag, this.bayrak.gecis, ...this.senlikler.map((s) => s.ag), this.yagis.ag]); ISIK.uOrnek.value.z = (2 * Math.tan((c.fov * Math.PI) / 360)) / Math.max(1, this.tuval.height); if (this.orn) this.orn.ciz(this.r, this.sahne, c); else { this.r.setRenderTarget(null); this.r.render(this.sahne, c); } this.olcum.cpu = performance.now() - t0; this.olcum.kare++;
  }
  private agacGolgede = false; readonly orn: Ornekleme | null;
  birak() { this.yan.birak(); this.orn?.birak(); this.kamera?.birak(); this.zemin?.birak(); this.bina?.birak(); this.golge?.birak(); this.bayrak?.birak(); this.doku?.birak(); this.agac?.birak(); this.r.dispose(); }
}
