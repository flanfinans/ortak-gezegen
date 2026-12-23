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
import { sahneOku, type SahneAyar } from './ortak/sahne';
import { turAdi, type OrtakTur } from './ortak/kose';
import type { EvBilgi } from './ortak/kopruTipleri';
import { OrtakKoseHud, useOrtakKose, type SahneDenetim } from './arayuz/Hud';
import { DartSkor } from './arayuz/DartSkor';
import { SahneAyarlari } from './arayuz/SahneAyarlari';
import { Istanbul } from './istanbul/arayuz/Istanbul';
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
  olay: { secildi?: (id: string, x: number, y: number) => void; ipucu?: (m: { metin: string; x: number; y: number } | null) => void; yer?: (y: { aci: number; uzaklik: number }) => void; yapi?: (id: string) => void };
  birak(): void;
};

function motorKur(kap: HTMLDivElement, ev: EvBilgi, A0: SahneAyar): Motor {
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
    ates = atesDunyalariKur(kalite, A); sahne.add(ates.kok); // sağda ve solda ateş dünyaları (ortak gezegene dokunmaz)
    // Uzaklaşınca üç dünya birlikte ekrana sığsın
    kontrol.maxDistance = Math.max(gezegen.R * 9, ates.kapsam * 3.2);
    isikAyarla();
  };
  kur();

  const h = new THREE.Vector3(), p = new THREE.Vector3();
  const gezegeneDon = () => { gezegen.yakinPlan(h, p); kontrol.target.copy(h); kamera.position.copy(p); kontrol.update(); };
  gezegeneDon();
  kontrol.minDistance = gezegen.R * 1.2;

  const boyut = () => { const w = kap.clientWidth || 1, y = kap.clientHeight || 1; renderer.setSize(w, y, false); kamera.aspect = w / y; kamera.updateProjectionMatrix(); };
  boyut();
  const ro = new ResizeObserver(boyut); ro.observe(kap);

  // Tıklama ve üzerine gelme
  const ray = new THREE.Raycaster(), fare = new THREE.Vector2();
  const isinKur = (x: number, y: number) => { const r = renderer.domElement.getBoundingClientRect(); fare.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1); ray.setFromCamera(fare, kamera); return r; };
  const hedefId = () => { const hit = ray.intersectObjects(gezegen.hedefler, false)[0]; return (hit?.object.userData.id as string | undefined) ?? null; };
  const motor: Motor = {
    denetim: {
      yapilariUygula: (l) => yapilar.uygula(l),
      aracSec: (a) => { arac = a; if (!a) yapilar.hayaletGoster(null, null); },
      geceAyarla: (g, aninda) => gezegen.geceAyarla(g, aninda),
      dartLiderYaz: (ad, gal) => gezegen.dartLiderYaz(ad, gal),
    },
    gezegeneDon,
    yakinda: (id) => gezegen.yakinda(id),
    duraklat(v) { if (duruyor === v) return; duruyor = v; renderer.domElement.style.visibility = v ? 'hidden' : ''; if (!v) { once = performance.now(); requestAnimationFrame(dongu); } },
    ayarla(yeni) { sahne.remove(gezegen.kok, ates.kok); const gece = gezegen.gece(); gezegen.birak(); ates.birak(); A = yeni; kur(); gezegen.geceAyarla(gece > 0.5, true); },
    olay: {},
    birak() { bitti = true; ro.disconnect(); kontrol.dispose(); gezegen.birak(); ates.birak(); renderer.dispose(); renderer.domElement.remove(); },
  };
  let bas: { x: number; y: number } | null = null;
  const el = renderer.domElement;
  el.addEventListener('pointerdown', (e) => { bas = { x: e.clientX, y: e.clientY }; });
  el.addEventListener('pointerup', (e) => {
    if (!bas || Math.hypot(e.clientX - bas.x, e.clientY - bas.y) > 6) { bas = null; return; }
    bas = null;
    const r = isinKur(e.clientX, e.clientY);
    if (arac) { const n = yapilar.halkaNoktasi(ray, gezegen.yerel); if (n) motor.olay.yer?.(n); return; }
    const id = hedefId();
    if (id) { motor.olay.secildi?.(id, e.clientX - r.left, e.clientY - r.top); return; }
    const y = yapilar.yapiBul(ray);
    if (y) motor.olay.yapi?.(y.id); else motor.olay.yapi?.('');
  });
  el.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || e.buttons) return;
    const r = isinKur(e.clientX, e.clientY);
    const id = hedefId();
    gezegen.vurgula(id);
    let imlec = !!id;
    if (arac) { yapilar.hayaletGoster(arac, yapilar.halkaNoktasi(ray, gezegen.yerel)); imlec = true; motor.olay.ipucu?.(null); }
    else {
      const y = yapilar.yapiBul(ray);
      motor.olay.ipucu?.(y ? { metin: `${y.ad || turAdi(y.tur)} · ${y.benim ? 'sen' : y.kim}`, x: e.clientX - r.left, y: e.clientY - r.top } : null);
      if (y) imlec = true;
    }
    el.style.cursor = imlec ? 'pointer' : '';
  });
  el.addEventListener('pointerleave', () => { gezegen.vurgula(null); yapilar.hayaletGoster(arac, null); motor.olay.ipucu?.(null); });

  // Çizim döngüsü (sekme gizliyken tarayıcı zaten durdurur)
  let once = performance.now();
  const dongu = (t: number) => {
    if (bitti || duruyor) return;
    const dt = Math.min(0.1, (t - once) / 1000); once = t;
    kontrol.update();
    gezegen.guncelle(t, dt);
    ates.guncelle(t, dt);
    yapilar.guncelle(t / 1000);
    const gc = gezegen.gece(), g = A.gece_gunduz;
    arka.copy(arkaG).lerp(arkaN, gc);
    hemi.intensity = g.isikGuc * 1.22 * (1 - 0.55 * gc);
    gunes.intensity = g.gunesGuc * (1 - 0.7 * gc);
    yildizM.opacity = 0.35 + 0.55 * gc;
    renderer.render(sahne, kamera);
    requestAnimationFrame(dongu);
  };
  requestAnimationFrame(dongu);
  if (SURUM === 'gelistirme') Object.assign(window, { __og: { kamera, kontrol, sahne } }); // yalnızca yerel geliştirmede (yayın sürümünde yok)
  return motor;
}

function Uygulama({ ev, ilkAyar }: { ev: EvBilgi; ilkAyar: SahneAyar }) {
  const kap = useRef<HTMLDivElement>(null);
  const motor = useRef<Motor | null>(null);
  const sahneDenetim = useCallback(() => motor.current?.denetim ?? null, []);
  const k = useOrtakKose(sahneDenetim);
  const [dartAcik, setDartAcik] = useState(false);
  const [ayarAcik, setAyarAcik] = useState(false);
  const ayarAnahtar = useRef('');
  // İstanbul: eski ev sahibi 'istanbul' yeteneğini bildirmez; o zaman yalnız "Panel güncellemesi gerekiyor" yazar
  const istVar = kopru.yetenek('istanbul') && kopru.yetenek('varlik');
  const [istanbul, setIstanbul] = useState(() => istVar && yerelBellek.oku('ist-ac') === '1');
  useEffect(() => { motor.current?.duraklat(istanbul); }, [istanbul]);

  useEffect(() => {
    const m = motorKur(kap.current!, ev, ilkAyar);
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
    if (!ayarAnahtar.current) { ayarAnahtar.current = a; if (a === JSON.stringify(ilkSatirlar)) return; }
    if (a === ayarAnahtar.current) return;
    ayarAnahtar.current = a;
    motor.current?.ayarla(sahneOku(satirlar));
    k.yeniden();
  }), [k]);

  // Sahne olayları → arayüz
  useEffect(() => {
    const m = motor.current; if (!m) return;
    m.olay.secildi = (id) => { if (id === 'OrtakDart') setDartAcik(true); else if (id.startsWith('OrtakAda:')) m.yakinda(id); };
    m.olay.ipucu = k.setIpucu;
    m.olay.yer = k.yerlestir;
    m.olay.yapi = (id) => k.setSecili(id ? (sonYapilar(id) ?? null) : null);
  });

  return (
    <>
      <div className="og-sahne" ref={kap} />
      <OrtakKoseHud k={k} gorunur={!dartAcik && !istanbul} onGezegeneDon={() => motor.current?.gezegeneDon()} onDunyayaDon={() => kopru.kapat()} onAyarlar={() => setAyarAcik((a) => !a)} />
      {!dartAcik && !istanbul && !ayarAcik && (
        <button type="button" className="og-istanbul" disabled={!istVar} onClick={() => setIstanbul(true)}>
          <svg viewBox="0 0 34 34" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"><path d="M3 27h28M9 27V12h8v15M8 12h10l-5-8zM11.5 16h3M11.5 20h3M20 27v-6a4 4 0 0 1 8 0v6M24 17v-3" /></svg>
          <span>İstanbul<small>{istVar ? 'Maç kazan, semt al' : 'Panel güncellemesi gerekiyor'}</small></span>
        </button>
      )}
      {istanbul && <Istanbul ev={ev} onKapat={() => setIstanbul(false)} />}
      {ayarAcik && !dartAcik && !istanbul && <SahneAyarlari onKapat={() => setAyarAcik(false)} />}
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
