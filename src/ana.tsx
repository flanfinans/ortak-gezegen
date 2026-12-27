/**
 * Ortak gezegen modülü · giriş noktası. Ev sahibi panelin açtığı yalıtılmış çerçevede çalışır:
 * 3B sahneyi (gezegen, adalar, dart adası, yapı halkası) "ortak_sahne" ayarlarından kurar, telsiz/yapı düğmelerini,
 * dart skor programını ve sahne ayarları panelini gösterir. Veriyi yalnızca köprü üzerinden alır ve gönderir.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { kopru, yerelBellek } from './kopru';
import { ortakGezegenKur, type OrtakGezegen } from './sahne/dunya';
import { ortakYapilarKur } from './sahne/yapilar';
import { atesDunyalariKur, type AtesDunyalari } from './sahne/atesDunyasi';
import { dunyaVeriAl, istanbulDunyasiKur, type DunyaVeri, type IstanbulDunyasi } from './sahne/istanbulDunyasi';
import { arada, sigdir, ucusYolu, type Kure } from './sahne/ucus';
import { sahneOku, type SahneAyar } from './ortak/sahne';
import { turAdi, type OrtakTur } from './ortak/kose';
import type { EvBilgi } from './ortak/kopruTipleri';
import { OrtakKoseHud, useOrtakKose, type SahneDenetim } from './arayuz/Hud';
import { DartSkor } from './arayuz/DartSkor';
import { SahneAyarlari } from './arayuz/SahneAyarlari';
import { Bulutlar, bulutHazirla } from './arayuz/Bulutlar';
import { DunyaDurumu, type DunyaDurum } from './arayuz/DunyaDurumu';
import { Istanbul } from './istanbul/arayuz/Istanbul';
import { girisIzi, kartiBosalt, telefonMu } from './ortak/telefon';
import { useOrtak } from './istanbul/mac/useOrtak';
import { useOkuyucu } from './istanbul/mac/okuyucu';
import { useArkaKayit } from './istanbul/mac/arka';
import { DavetKarti, DavetListesi, useDavetler } from './istanbul/mac/Davetler';
import './stiller.css';

declare const __SURUM__: string;
export const SURUM = typeof __SURUM__ === 'string' ? __SURUM__ : 'gelistirme';

// Yakalanmamış hatalar ev sahibine bildirilir (ilk saniyelerde gelirse ev sahibi önceki çalışan sürüme döner)
window.addEventListener('error', (e) => kopru.hata(e.message || 'Bilinmeyen hata'));
window.addEventListener('unhandledrejection', (e) => kopru.hata(String((e.reason as Error)?.message ?? e.reason ?? 'Bilinmeyen hata')));

type Yapi = ReturnType<typeof ortakYapilarKur>;
type Motor = {
  denetim: SahneDenetim;
  gezegeneDon(): void;
  yakinda(id: string): void;
  /** İstanbul açıkken gezegen çizilmez */
  duraklat(v: boolean): void;
  /** Ayarlar değişince gezegen yeniden kurulur (kamera yerinde kalır) */
  ayarla(A: SahneAyar): void;
  /** İstanbul dünyası sahne açıldıktan sonra yüklenir; görünürse true */
  dunyaYukle(): Promise<boolean>;
  dunyaDurum(d: DunyaDurum): void;
  /** Dünyaya uçar ya da uçuşu tersinden oynatıp kamerayı eski yerine bırakır; dünya yoksa hemen biter */
  uc(yon: 'git' | 'don', az: boolean): Promise<void>;
  gece(): boolean;
  olay: { istanbul?: () => void; secildi?: (id: string, x: number, y: number) => void; ipucu?: (m: { metin: string; x: number; y: number } | null) => void; yer?: (y: { aci: number; uzaklik: number }) => void; yapi?: (id: string) => void };
  birak(): void;
};

function motorKur(kap: HTMLDivElement, ev: EvBilgi, A0: SahneAyar, istVar: boolean): Motor {
  const kalite = ev.kalite;
  const renderer = new THREE.WebGLRenderer({ antialias: kalite !== 'dusuk', powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, kalite === 'yuksek' ? 2 : 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  kap.appendChild(renderer.domElement);
  const sahne = new THREE.Scene();
  const kamera = new THREE.PerspectiveCamera(32, 1, 0.5, 6000);
  const kontrol = new OrbitControls(kamera, renderer.domElement);
  kontrol.enableDamping = true; kontrol.dampingFactor = 0.08; kontrol.maxPolarAngle = Math.PI * 0.49;

  const hemi = new THREE.HemisphereLight('#cfe0ff', '#767b84', 1.1); sahne.add(hemi);
  const gunes = new THREE.DirectionalLight('#fff3e0', 2.4); sahne.add(gunes);
  const arka = new THREE.Color(), arkaG = new THREE.Color(), arkaN = new THREE.Color();
  sahne.background = arka;

  // Yıldızlar
  const yildizG = new THREE.BufferGeometry();
  { const p: number[] = []; for (let i = 0; i < 1800; i++) { const v = new THREE.Vector3().randomDirection().multiplyScalar(2500 + Math.random() * 1500); p.push(v.x, v.y, v.z); } yildizG.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); }
  const yildizM = new THREE.PointsMaterial({ color: '#ffffff', size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0.8, depthWrite: false });
  const yildizlar = new THREE.Points(yildizG, yildizM); sahne.add(yildizlar);

  let A = A0;
  let gezegen: OrtakGezegen = null!;
  let yapilar: Yapi = null!;
  let ates: AtesDunyalari = null!;
  // İstanbul dünyası (varsa) ve ona uçuş
  let dunya: IstanbulDunyasi | null = null, dunyaVeri: DunyaVeri | null = null, dunyaDurum: DunyaDurum | null = null, dokundu = false;
  let ucus: { yol: ReturnType<typeof ucusYolu>; t: number; yon: 1 | -1; bitti: () => void } | null = null, donus: { konum: THREE.Vector3; hedef: THREE.Vector3 } | null = null;
  // telefonda daha az bina ve vapur
  const dunyaKur = () => { dunya?.birak(); dunya = null; if (!dunyaVeri || !A.istanbul_dunyasi.goster) return; dunya = istanbulDunyasiKur(Math.min(screen.width, screen.height) < 600 ? 'dusuk' : kalite, A, dunyaVeri); if (dunyaDurum) { dunya.sahiplik(dunyaDurum.sahip, dunyaDurum.yapi); dunya.yazi(dunyaDurum.yazi); } sahne.add(dunya.kok);
    // Gezegenin gece yıldızları kameraya İstanbul'dan yakın; önce çizilirler ki haritanın üstüne noktalanmasınlar
    const y = gezegen.kok.getObjectByName('GeceYildizlari') as THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial> | undefined; if (y) { y.renderOrder = -5; y.material.transparent = false; y.material.blending = THREE.AdditiveBlending; y.material.needsUpdate = true; } };
  let arac: { tur: OrtakTur; renk: string } | null = null;
  let bitti = false, duruyor = false;
  const isikAyarla = () => {
    const g = A.gece_gunduz;
    hemi.color.set(g.isikGok); hemi.groundColor.set(g.isikYer);
    gunes.color.set(g.gunesRenk); gunes.position.set(...g.gunesYon).normalize().multiplyScalar(200);
    arkaG.set(g.arkaPlanGunduz); arkaN.set(g.arkaPlanGece);
    yildizlar.visible = g.yildiz;
  };
  const kur = () => {
    gezegen = ortakGezegenKur(kalite, A);
    yapilar = ortakYapilarKur(gezegen.icR, gezegen.icTabanY - 6);
    gezegen.yerel.add(yapilar.kok);
    sahne.add(gezegen.kok);
    ates = atesDunyalariKur(kalite, A); sahne.add(ates.kok); if (dunyaDurum) ates.skor(dunyaDurum.skor); // sağda ve solda ateş dünyaları (ortak gezegene dokunmaz)
    // Uzaklaşınca bütün dünyalar birlikte ekrana sığsın
    kontrol.maxDistance = Math.max(gezegen.R * 9, ates.kapsam * 3.2);
    isikAyarla(); dunyaKur();
  };
  kur();

  const h = new THREE.Vector3(), p = new THREE.Vector3();
  const gezegeneDon = () => { dokundu = true; gezegen.yakinPlan(h, p); kontrol.target.copy(h); kamera.position.copy(p); kontrol.update(); };
  /** İstanbul varken sahne geniş açılır: arkada İstanbul, önde ortak gezegen, yer varsa yanlarda ateş dünyaları */
  const genisPlan = () => {
    const d = A.istanbul_dunyasi, OL = A.gezegen.olcek, R = A.gezegen.R, w = kap.clientWidth || 1, y = kap.clientHeight || 1, dar = w <= 720, ar = w / y, l: Kure[] = [/* dar ekranda gezegenin alt yarısı düğmelerin arkasında kalabilir; adaların göründüğü platform yeter */ dar ? { m: new THREE.Vector3(0, R * OL * 0.65, R * OL * 0.72), r: 8 } : { m: new THREE.Vector3(0, 8, 0), r: R * OL * 1.04 }, { m: new THREE.Vector3(d.konum * OL, d.yukseklik * OL, -d.geri * OL), r: R * d.olcek * OL * 1.01 }, { m: new THREE.Vector3(d.konum * OL, (d.yukseklik + R * d.olcek * 0.18 + d.adYukseklik + 14) * OL, -d.geri * OL), r: 20 }];
    if (ar > 1.3 && ates.kapsam) for (const s of [-1, 1]) l.push({ m: new THREE.Vector3(s * A.ates_dunyalari.uzaklik * OL, 20, -A.ates_dunyalari.geri * OL), r: R * A.ates_dunyalari.olcek * OL * 1.15 });
    const g = sigdir(l, new THREE.Vector3(0, Math.sin(0.46), Math.cos(0.46)), kamera.fov, ar, { ust: (dar ? 98 : 24) / y, alt: Math.min(0.4, (dar ? 326 : 116) / y), yan: 0.012 }); kontrol.maxDistance = Math.max(kontrol.maxDistance, g.uzaklik * 1.3); kontrol.target.copy(g.hedef); kamera.position.copy(g.konum); kontrol.update();
  };
  const genis = istVar && A.istanbul_dunyasi.goster;
  kontrol.minDistance = gezegen.R * 1.2;
  kontrol.addEventListener('start', () => { dokundu = true; });

  const boyut = () => { if (duruyor && telefonMu()) return; const w = kap.clientWidth || 1, y = kap.clientHeight || 1; renderer.setSize(w, y, false); kamera.aspect = w / y; kamera.updateProjectionMatrix(); if (genis && !dokundu && !ucus && kontrol.enabled) genisPlan(); };
  boyut(); if (!genis) gezegeneDon();
  const ro = new ResizeObserver(boyut); ro.observe(kap);

  // Tıklama ve üzerine gelme
  const ray = new THREE.Raycaster(), fare = new THREE.Vector2();
  const isinKur = (x: number, y: number) => { const r = renderer.domElement.getBoundingClientRect(); fare.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1); ray.setFromCamera(fare, kamera); return r; };
  const hedefId = () => { const hit = ray.intersectObjects(gezegen.hedefler, false)[0]; return (hit?.object.userData.id as string | undefined) ?? null; };
  /** Işın İstanbul'a, önünde başka dünya olmadan değiyor mu */
  const onde = [new THREE.Sphere(), new THREE.Sphere(), new THREE.Sphere()], dunyaMi = () => { if (!dunya) return false; const u = dunya.isabet(ray.ray); if (u === null) return false; const OL = A.gezegen.olcek, R = A.gezegen.R, a = A.ates_dunyalari; onde[0].set(h.set(0, 0, 0), R * OL); onde[1].set(h.set(a.uzaklik * OL, a.yukseklik * OL, -a.geri * OL), a.goster ? R * a.olcek * OL : 0); onde[2].set(h.set(-a.uzaklik * OL, a.yukseklik * OL, -a.geri * OL), a.goster ? R * a.olcek * OL : 0); return !onde.some((k) => k.radius > 0 && ray.ray.intersectSphere(k, p) && p.distanceTo(ray.ray.origin) < u); };
  const motor: Motor = {
    gece: () => gezegen.gece() > 0.5,
    async dunyaYukle() { if (dunyaVeri) return !!dunya; if (!A.istanbul_dunyasi.goster) return false; const v = await dunyaVeriAl((ad) => kopru.istek('varlik', { ad })); if (bitti) return false; dunyaVeri = v; dunyaKur(); if (!dunya) return false; const d = dunya as IstanbulDunyasi; d.kok.visible = true; d.goster(false, true); await renderer.compileAsync(d.kok, kamera, sahne).catch(() => null); d.goster(true); return true; },
    dunyaDurum(d) { dunyaDurum = d; ates.skor(d.skor); dunya?.sahiplik(d.sahip, d.yapi); dunya?.yazi(d.yazi); },
    uc(yon, az) {
      if (!dunya || (yon === 'don' && !donus)) return Promise.resolve(); const son = { konum: new THREE.Vector3(), hedef: new THREE.Vector3() }; dunya.varis(son.hedef, son.konum);
      if (yon === 'git') donus = { konum: kamera.position.clone(), hedef: kontrol.target.clone() }; const bas = donus ?? son; kontrol.enabled = false; dunya.goster(true); dunya.vurgula(false); motor.olay.ipucu?.(null); gezegen.vurgula(null); renderer.domElement.style.cursor = '';
      const bitir = () => { ucus = null; if (yon === 'don') { kontrol.target.copy(bas.hedef); kamera.position.copy(bas.konum); donus = null; kontrol.enabled = true; if (genis && !dokundu) genisPlan(); else kontrol.update(); } };
      if (az) { bitir(); return Promise.resolve(); }
      const OL = A.gezegen.olcek, R = A.gezegen.R, a = A.ates_dunyalari, yol = ucusYolu(bas, son, [{ m: new THREE.Vector3(0, 0, 0), r: R * OL * 1.5 }, { m: dunya.merkez, r: dunya.yaricap * 0.98 }, ...(a.goster ? [-1, 1].map((s) => ({ m: new THREE.Vector3(s * a.uzaklik * OL, 0, -a.geri * OL), r: R * a.olcek * OL * 1.3 })) : [])]);
      if (yon === 'don') { yol.al(1, kamera.position, h); kamera.lookAt(h); }
      return new Promise((bit) => { ucus = { yol, t: yon === 'git' ? 0 : 1, yon: yon === 'git' ? 1 : -1, bitti: () => { bitir(); bit(); } }; });
    },
    denetim: {
      yapilariUygula: (l) => yapilar.uygula(l),
      aracSec: (a) => { arac = a; if (!a) yapilar.hayaletGoster(null, null); },
      geceAyarla: (g, aninda) => gezegen.geceAyarla(g, aninda),
      dartLiderYaz: (ad, gal) => gezegen.dartLiderYaz(ad, gal),
    },
    gezegeneDon,
    yakinda: (id) => gezegen.yakinda(id),
    duraklat(v) { if (duruyor === v) return; duruyor = v; renderer.domElement.style.visibility = v ? 'hidden' : ''; if (telefonMu()) { if (v) { kartiBosalt(sahne); renderer.setSize(2, 2, false); } else boyut(); } if (!v) { once = performance.now(); requestAnimationFrame(dongu); } },
    ayarla(yeni) { sahne.remove(gezegen.kok, ates.kok); const gece = gezegen.gece(); gezegen.birak(); ates.birak(); A = yeni; kur(); gezegen.geceAyarla(gece > 0.5, true); },
    olay: {},
    birak() { bitti = true; ro.disconnect(); kontrol.dispose(); gezegen.birak(); ates.birak(); dunya?.birak(); renderer.dispose(); renderer.domElement.remove(); },
  };
  let bas: { x: number; y: number } | null = null;
  const el = renderer.domElement;
  el.addEventListener('pointerdown', (e) => { bas = { x: e.clientX, y: e.clientY }; });
  el.addEventListener('pointerup', (e) => {
    if (ucus || !kontrol.enabled) { bas = null; return; }
    if (!bas || Math.hypot(e.clientX - bas.x, e.clientY - bas.y) > 6) { bas = null; return; }
    bas = null;
    const r = isinKur(e.clientX, e.clientY);
    if (arac) { const n = yapilar.halkaNoktasi(ray, gezegen.yerel); if (n) motor.olay.yer?.(n); return; }
    const id = hedefId();
    if (id) { motor.olay.secildi?.(id, e.clientX - r.left, e.clientY - r.top); return; }
    const y = yapilar.yapiBul(ray);
    if (y) motor.olay.yapi?.(y.id); else { motor.olay.yapi?.(''); if (dunyaMi()) motor.olay.istanbul?.(); }
  });
  el.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || e.buttons || ucus || !kontrol.enabled) return;
    const r = isinKur(e.clientX, e.clientY);
    const id = hedefId();
    gezegen.vurgula(id);
    let imlec = !!id;
    if (arac) { yapilar.hayaletGoster(arac, yapilar.halkaNoktasi(ray, gezegen.yerel)); imlec = true; motor.olay.ipucu?.(null); }
    else {
      const y = yapilar.yapiBul(ray);
      const ist = !id && !y && dunyaMi(); dunya?.vurgula(ist);
      motor.olay.ipucu?.(y ? { metin: `${y.ad || turAdi(y.tur)} · ${y.benim ? 'sen' : y.kim}`, x: e.clientX - r.left, y: e.clientY - r.top } : ist ? { metin: 'İstanbul’a uç', x: e.clientX - r.left, y: e.clientY - r.top } : null);
      if (y || ist) imlec = true;
    }
    el.style.cursor = imlec ? 'pointer' : '';
  });
  el.addEventListener('pointerleave', () => { gezegen.vurgula(null); dunya?.vurgula(false); yapilar.hayaletGoster(arac, null); motor.olay.ipucu?.(null); });

  // Çizim döngüsü (sekme gizliyken tarayıcı zaten durdurur)
  let once = performance.now();
  const dongu = (t: number) => {
    if (bitti || duruyor) return;
    const dt = Math.min(0.1, (t - once) / 1000); once = t;
    if (ucus) { const u = ucus; u.t = Math.min(1, Math.max(0, u.t + (u.yon * Math.min(dt, 0.05)) / UCUS_SN)); u.yol.al(u.t, kamera.position, h); kamera.lookAt(h); if (u.t === (u.yon > 0 ? 1 : 0)) u.bitti(); }
    else if (kontrol.enabled) kontrol.update();
    gezegen.guncelle(t, dt);
    ates.guncelle(t, dt, kamera);
    yapilar.guncelle(t / 1000);
    const gc = gezegen.gece(), g = A.gece_gunduz;
    arka.copy(arkaG).lerp(arkaN, gc);
    hemi.intensity = g.isikGuc * 1.22 * (1 - 0.55 * gc);
    gunes.intensity = g.gunesGuc * (1 - 0.7 * gc);
    yildizM.opacity = 0.35 + 0.55 * gc;
    // Arkadan bakınca İstanbul gezegenin önüne geçer: o zaman silinir, dönünce geri gelir
    if (dunya) { if (!ucus && kontrol.enabled) dunya.goster(!arada(kamera.position, kontrol.target, { m: dunya.merkez, r: dunya.yaricap * 1.06 })); dunya.guncelle(t, dt, gc, gunes, hemi); }
    renderer.render(sahne, kamera);
    requestAnimationFrame(dongu);
  };
  requestAnimationFrame(dongu);
  if (SURUM === 'gelistirme' || yerelBellek.oku('ist-denetim') === '1') Object.assign(window, { __og: { kamera, kontrol, sahne, renderer, motor, dunya: () => dunya } }); // yalnızca yerel geliştirmede (yayın sürümünde yok)
  return motor;
}

/** Uçuş süresi (sn); bulutlar son yarısında kapanır */
const UCUS_SN = 2.6;
/** İstanbul'a geçişin aşamaları: yok → git (uçuş, bulutlar kapanır) → yukle (şehir bulutların ardında hazırlanır) → sehir → kapan (bulutlar şehrin üstünü örter) → don (uçuş tersinden) → yok */
type Asama = 'yok' | 'git' | 'yukle' | 'sehir' | 'kapan' | 'don';

function Uygulama({ ev, ilkAyar }: { ev: EvBilgi; ilkAyar: SahneAyar }) {
  const kap = useRef<HTMLDivElement>(null);
  const motor = useRef<Motor | null>(null);
  const sahneDenetim = useCallback(() => motor.current?.denetim ?? null, []);
  const k = useOrtakKose(sahneDenetim);
  const [dartAcik, setDartAcik] = useState(false);
  const [ayarAcik, setAyarAcik] = useState(false);
  const ayarAnahtar = useRef(JSON.stringify(ilkSatirlar));
  // İstanbul: eski ev sahibi 'istanbul' yeteneğini bildirmez; o zaman yalnız "Panel güncellemesi gerekiyor" yazar
  const istVar = kopru.yetenek('istanbul') && kopru.yetenek('varlik');
  const az = !!ev.azHareket || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [asama, setAsama] = useState<Asama>(() => (istVar && yerelBellek.oku('ist-ac') === '1' ? 'sehir' : 'yok')), [bulut, setBulut] = useState<{ kapali: boolean; gece: boolean } | null>(null), [ilerleme, setIlerleme] = useState<number | null>(null), [dunyaVar, setDunyaVar] = useState(false), [ayarNo, setAyarNo] = useState(0), [ozet, setOzet] = useState('');
  // Ortak canlı maç burada yoklanır: davet gezegendeyken, İstanbul kapalıyken de görünür
  const ben = ev.ben.trim().toLocaleLowerCase('tr') === 'volkan' ? 'volkan' as const : 'ferhat' as const, ortak = useOrtak(ben, istVar), [macta, setMacta] = useState(false), [yazar, setYazar] = useState(false), okuyucu = useOkuyucu(ortak, ben), arka = useArkaKayit(ortak, ben, !yazar), mactaKoy = useCallback((v: boolean, y: boolean) => { setMacta(v); setYazar(y); }, []), davetler = useDavetler(ortak, ben, macta), [davetAcik, setDavetAcik] = useState(false), [giris, setGiris] = useState<{ id: number; izle: boolean } | null>(null);
  const istanbul = asama === 'yukle' || asama === 'sehir' || asama === 'kapan', kisayol = useRef<HTMLButtonElement>(null), odakla = useRef(false);
  useEffect(() => { motor.current?.duraklat(istanbul); }, [istanbul]);
  useEffect(() => { if (!telefonMu()) return; if (asama === 'kapan') { girisIzi.bitir(); return; } if (asama !== 'sehir') return; const z = setTimeout(() => girisIzi.bitir(), 25_000); return () => clearTimeout(z); }, [asama]);
  // Dünya sahne açıldıktan sonra yüklenir; ilk açılışı yavaşlatmaz
  useEffect(() => {
    if (!istVar || asama !== 'yok') return; let birakildi = false;
    const z = setTimeout(() => { motor.current?.dunyaYukle().then((v) => { if (birakildi) return; setDunyaVar(v); if (v) bulutHazirla(); }).catch(() => null); }, dunyaVar ? 0 : 500); return () => { birakildi = true; clearTimeout(z); };
  }, [istVar, ayarNo, asama]); // eslint-disable-line react-hooks/exhaustive-deps
  const dunyaDurum = useCallback((d: DunyaDurum) => { motor.current?.dunyaDurum(d); setOzet(`${d.yazi.ferhat.join(' ')} · ${d.yazi.volkan.join(' ')}`); }, []);
  const istanbulaUc = useCallback(() => {
    if (asama !== 'yok') return; const m = motor.current!, gece = m.gece(); setAsama('git'); setDartAcik(false); setAyarAcik(false);
    if (az) { setBulut({ kapali: true, gece }); void m.uc('git', true); return; }
    // bulutlar uçuşun ikinci yarısında kapanır; şehir, perde tamamen kapanınca kurulur
    setTimeout(() => setBulut({ kapali: true, gece }), dunyaVar ? (UCUS_SN - 1.25) * 1000 : 0); void m.uc('git', false);
  }, [asama, az, dunyaVar]);
  const kapandi = () => { if (asama === 'git') { if (telefonMu()) girisIzi.basla(); motor.current?.duraklat(true); /* çocuk bileşenin etkisi önce çalışır: bellek şehir kurulmadan bırakılsın */ setIlerleme(null); setAsama('yukle'); } else if (asama === 'kapan') { const m = motor.current!; setAsama('don'); odakla.current = true; const bitis = m.uc('don', az); requestAnimationFrame(() => requestAnimationFrame(() => setBulut((b) => b && { ...b, kapali: false }))); void bitis.then(() => setAsama('yok')); } };
  const acilis = useCallback((d: number | 'bitti') => { if (d !== 'bitti') { setIlerleme((i) => (i === null && d === 0 ? null : d)); return; } setIlerleme(null); setAsama((a) => (a === 'yukle' ? 'sehir' : a)); setBulut((b) => b && { ...b, kapali: false }); }, []);
  const sehirdenDon = () => { if (asama !== 'sehir') return; setAsama('kapan'); setBulut({ kapali: true, gece: motor.current!.gece() }); };
  const davetGir = (izle: boolean) => { const id = ortak?.mac?.id; if (!id) return; setDavetAcik(false); setGiris({ id, izle }); istanbulaUc(); };
  useEffect(() => { if (asama === 'don') setGiris(null); }, [asama]);
  useEffect(() => { if (asama === 'yok' && odakla.current) { odakla.current = false; kisayol.current?.focus({ preventScroll: true }); } }, [asama]);

  useEffect(() => {
    const m = motorKur(kap.current!, ev, ilkAyar, istVar);
    motor.current = m;
    k.yeniden();
    kopru.hazir(SURUM);
    return () => { m.birak(); motor.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Ortak alandan gelen sahne ayarları değişince gezegen yeniden kurulur (diğer kişinin değişikliği de böyle gelir)
  useEffect(() => kopru.durumDinle((d) => {
    const satirlar = d.sahne?.satirlar; if (!satirlar) return;
    const a = JSON.stringify(satirlar);

    if (a === ayarAnahtar.current) return;
    ayarAnahtar.current = a;
    motor.current?.ayarla(sahneOku(satirlar)); setAyarNo((n) => n + 1);
    k.yeniden();
  }), [k]);

  // Sahne olayları → arayüz
  useEffect(() => {
    const m = motor.current; if (!m) return;
    m.olay.secildi = (id) => { if (id === 'OrtakDart') setDartAcik(true); else if (id.startsWith('OrtakAda:')) m.yakinda(id); };
    m.olay.istanbul = istanbulaUc;
    m.olay.ipucu = k.setIpucu;
    m.olay.yer = k.yerlestir;
    m.olay.yapi = (id) => k.setSecili(id ? (sonYapilar(id) ?? null) : null);
  });

  return (
    <>
      <div className="og-sahne" ref={kap} />
      <OrtakKoseHud k={k} gorunur={!dartAcik && asama === 'yok'} onGezegeneDon={() => motor.current?.gezegeneDon()} onDunyayaDon={() => kopru.kapat()} onAyarlar={() => setAyarAcik((a) => !a)} />
      {istVar && asama === 'yok' && <DunyaDurumu onDurum={dunyaDurum} />}
      {dunyaVar && !dartAcik && asama === 'yok' && <small className="og-kaynak">Harita © OpenStreetMap katkıcıları</small>}
      {!dartAcik && asama === 'yok' && !ayarAcik && (
        <button type="button" ref={kisayol} className={`og-istanbul${dunyaVar ? ' is-kisa' : ''}`} disabled={!istVar} onClick={istanbulaUc} aria-label={dunyaVar ? `İstanbul’a uç. ${ozet}` : undefined}>
          <svg viewBox="0 0 34 34" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"><path d="M3 27h28M9 27V12h8v15M8 12h10l-5-8zM11.5 16h3M11.5 20h3M20 27v-6a4 4 0 0 1 8 0v6M24 17v-3" /></svg>
          <span>{dunyaVar ? 'İstanbul’a uç' : 'İstanbul'}{!dunyaVar && <small>{istVar ? 'Maç kazan, semt al' : 'Panel güncellemesi gerekiyor'}</small>}</span>
        </button>
      )}
      {davetler && !dartAcik && !ayarAcik && asama === 'yok' && <>
        <div className="og-davet"><button type="button" className="ok-dugme og-davet-ac" aria-pressed={davetAcik} onClick={() => setDavetAcik(!davetAcik)}>Davetler{davetler.sayi > 0 && <em>{davetler.sayi}</em>}</button>{davetAcik && <DavetListesi d={davetler} onGir={davetGir} onKapat={() => setDavetAcik(false)} />}</div>
        {!davetAcik && <div className="og-davet-kart"><DavetKarti d={davetler} onGir={davetGir} /></div>}
      </>}
      {istanbul && <Istanbul ev={ev} ortak={ortak} okuyucu={okuyucu} arka={arka} davetler={davetler} giris={giris} onMacta={mactaKoy} gece={bulut?.gece} onKapat={sehirdenDon} onAcilis={acilis} />}
      {bulut && <Bulutlar kapali={bulut.kapali} gece={bulut.gece} az={az} ilerleme={asama === 'yukle' ? ilerleme : null} onKapandi={kapandi} onAcildi={() => setBulut(null)} />}
      {ayarAcik && !dartAcik && asama === 'yok' && <SahneAyarlari onKapat={() => setAyarAcik(false)} />}
      {dartAcik && <DartSkor onKapat={() => setDartAcik(false)} onKaydedildi={() => k.tazele()} />}
    </>
  );
}

// Son durumdaki yapılar (seçim kartı için)
let ilkSatirlar: Record<string, unknown> | null = null;
let sonDurumYapilari: { id: string }[] = [];
kopru.durumDinle((d) => { sonDurumYapilari = d.yapilar; });
const sonYapilar = (id: string) => sonDurumYapilari.find((y) => y.id === id) as Parameters<ReturnType<typeof useOrtakKose>['setSecili']>[0] | undefined;

// Başlangıç: ev sahibinden "baslat" ve ilk durum beklenir (durum en fazla 4 sn beklenir; gelmezse yedek ayarlarla çizilir)
const kok = document.getElementById('kok')!;
kok.innerHTML = '<div class="og-yukleniyor">Ortak gezegen yükleniyor…</div>';
let basladi = false;
kopru.baslatDinle((ev) => {
  if (basladi) return; basladi = true;
  yerelBellek.yukle(ev.yerel);
  let cizildi = false;
  const ciz = (satirlar: Record<string, unknown> | null) => {
    if (cizildi) return; cizildi = true;
    ilkSatirlar = satirlar;
    kok.innerHTML = '';
    createRoot(kok).render(<Uygulama ev={ev} ilkAyar={sahneOku(satirlar)} />); // StrictMode yok: iki kez kurulum WebGL bağlamını boşa harcar
  };
  const zaman = setTimeout(() => ciz(null), 4000);
  kopru.durumDinle((d) => { if (!cizildi) { clearTimeout(zaman); ciz(d.sahne?.satirlar ?? null); } });
});
