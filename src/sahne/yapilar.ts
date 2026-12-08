

/**
 * Ortak Köşe yapıları (yalnızca 3B): okyanus gezegeninin çevresindeki yörünge halkası ve Volkan ile Ferhat'ın oraya kurduğu
 * yapılar (İstasyon, Gezegen, Uydu, Asteroit, Fener, Kristal; altı renk). Konumlar gezegenin kendi çerçevesinde (açı ve
 * uzaklık) saklanır, bu yüzden iki kişinin ayrı sahnelerinde de aynı yerde görünür.
 * Hafif: geometriler türe göre ortak, malzemeler tür+renk başına bir kez; gerçek ışık yok (fener parlayan hale ile).
 */
import * as THREE from 'three';
import { radyal } from './yardimci';
import { HALKA_DIS, HALKA_IC, ORTAK_RENKLER, type OrtakRenk, type OrtakTur, type OrtakYapiDTO } from '../ortak/kose';


function geometriler() {
  const asteroit = new THREE.DodecahedronGeometry(1.8, 1);
  const p = asteroit.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = 0.8 + 0.4 * Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
  asteroit.computeVertexNormals();
  return {
    halka: new THREE.TorusGeometry(2.4, 0.35, 10, 40).rotateX(Math.PI / 2),
    govde: new THREE.CylinderGeometry(0.5, 0.5, 3.2, 14),
    kol: new THREE.BoxGeometry(2.4, 0.12, 0.18),
    kure: new THREE.SphereGeometry(2.2, 28, 20),
    gezegenHalka: new THREE.RingGeometry(2.9, 3.8, 48).rotateX(Math.PI / 2.4),
    uyduGovde: new THREE.BoxGeometry(1, 1, 1.4),
    panel: new THREE.BoxGeometry(2.2, 0.06, 1),
    canak: new THREE.ConeGeometry(0.5, 0.6, 14, 1, true).rotateX(-Math.PI / 2).translate(0, 0, 1),
    asteroit,
    fenerGovde: new THREE.CylinderGeometry(0.25, 0.5, 4, 12),
    kristal: new THREE.OctahedronGeometry(1.6, 0).scale(1, 1.8, 1),
  };
}

export function ortakYapilarKur(R: number, halkaY: number) {
  const S = 2.4 * (R / 40); // yapı ölçeği gezegenle orantılı (yarıçap 40'ta 2,4)
  const YUK = 3.5 * (R / 40), SAL = 0.9 * (R / 40);
  const kok = new THREE.Group(); kok.name = 'OrtakYapilar';
  const G = geometriler();
  const haleDoku = radyal('rgba(255,255,255,0.95)', 'rgba(255,255,255,0)', 64);

  // Yörünge halkası: ince çember ve ışın çizgileri (araç seçilince belirginleşir); görünmez tıklama yüzeyi
  const ic = R * HALKA_IC, dis = R * HALKA_DIS;
  const izgaraM = new THREE.LineBasicMaterial({ color: '#5b63c9', transparent: true, opacity: 0.28, depthWrite: false });
  // Tek çizim çağrısı: beş çember ve 24 ışın aynı çizgi bölütleri listesinde
  const izgaraP: THREE.Vector3[] = [];
  for (let i = 0; i <= 4; i++) {
    const r = ic + (dis - ic) * (i / 4), n = 128;
    for (let k = 0; k < n; k++) { const a0 = (k / n) * Math.PI * 2, a1 = ((k + 1) / n) * Math.PI * 2; izgaraP.push(new THREE.Vector3(Math.cos(a0) * r, 0, Math.sin(a0) * r), new THREE.Vector3(Math.cos(a1) * r, 0, Math.sin(a1) * r)); }
  }
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    izgaraP.push(new THREE.Vector3(Math.cos(a) * ic, 0, Math.sin(a) * ic), new THREE.Vector3(Math.cos(a) * dis, 0, Math.sin(a) * dis));
  }
  const izgara = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(izgaraP), izgaraM); izgara.position.y = halkaY; kok.add(izgara);
  const yuzey = new THREE.Mesh(new THREE.RingGeometry(ic, dis, 64, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }));
  yuzey.position.y = halkaY; yuzey.userData.id = 'OrtakHalka'; kok.add(yuzey);

  // Malzemeler: tür+renk başına bir kez
  const malzOnbellek = new Map<string, THREE.Material>();
  const malz = (anahtar: string, yap: () => THREE.Material) => { let m = malzOnbellek.get(anahtar); if (!m) { m = yap(); malzOnbellek.set(anahtar, m); } return m; };
  const std = (renk: string) => malz('std' + renk, () => { const c = new THREE.Color(renk); return new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0.35, emissive: c, emissiveIntensity: 0.18 }); });

  function modelKur(tur: OrtakTur, renk: string): THREE.Group {
    const g = new THREE.Group(), m = std(renk), c = new THREE.Color(renk);
    const ekle = (geo: THREE.BufferGeometry, mat: THREE.Material, f?: (o: THREE.Mesh) => void) => { const o = new THREE.Mesh(geo, mat); f?.(o); g.add(o); return o; };
    if (tur === 'istasyon') {
      ekle(G.halka, m); ekle(G.govde, m);
      for (let i = 0; i < 4; i++) ekle(G.kol, m, (o) => { o.rotation.y = (i * Math.PI) / 4; });
    } else if (tur === 'gezegen') {
      ekle(G.kure, m);
      ekle(G.gezegenHalka, malz('halka' + renk, () => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, transparent: true, opacity: 0.45, depthWrite: false })));
    } else if (tur === 'uydu') {
      ekle(G.uyduGovde, m);
      const pm = malz('panel', () => new THREE.MeshStandardMaterial({ color: '#2a3a8a', metalness: 0.6, roughness: 0.3, emissive: '#101840' }));
      for (const sx of [-1, 1]) ekle(G.panel, pm, (o) => { o.position.x = sx * 1.7; });
      ekle(G.canak, m);
    } else if (tur === 'asteroit') {
      ekle(G.asteroit, malz('ast' + renk, () => new THREE.MeshStandardMaterial({ color: c.clone().multiplyScalar(0.6), roughness: 0.95, flatShading: true })));
    } else if (tur === 'fener') {
      ekle(G.fenerGovde, m);
      const hale = new THREE.Sprite(<THREE.SpriteMaterial>malz('hale' + renk, () => new THREE.SpriteMaterial({ map: haleDoku, color: c, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false })));
      hale.scale.setScalar(4); hale.position.y = 2.4; g.add(hale);
    } else {
      ekle(G.kristal, malz('kri' + renk, () => new THREE.MeshStandardMaterial({ color: c, metalness: 0.1, roughness: 0.1, transparent: true, opacity: 0.85, emissive: c, emissiveIntensity: 0.4 })));
    }
    g.scale.setScalar(S);
    return g;
  }

  // Kurulmuş yapılar
  type Kayit = { dto: OrtakYapiDTO; g: THREE.Group; faz: number; anahtar: string };
  const yapilar = new Map<string, Kayit>();
  const yapiGrubu = new THREE.Group(); kok.add(yapiGrubu);
  const yerlestir = (g: THREE.Object3D, aci: number, uzaklik: number) => g.position.set(Math.cos(aci) * uzaklik * R, halkaY + YUK, Math.sin(aci) * uzaklik * R);

  // Yerleştirme önizlemesi (yarı saydam)
  const hayalet = new THREE.Group(); hayalet.visible = false; kok.add(hayalet);
  let hayaletAnahtar = '';
  const hayaletKur = (tur: OrtakTur, renk: string) => {
    const a = tur + renk; if (a === hayaletAnahtar) return; hayaletAnahtar = a;
    hayalet.clear();
    const m = modelKur(tur, renk);
    m.traverse((o) => { const x = o as THREE.Mesh; if (x.material) { const k = (x.material as THREE.Material).clone(); k.transparent = true; k.opacity = 0.4; k.depthWrite = false; x.material = k; } });
    hayalet.add(m);
  };

  const v = new THREE.Vector3();
  return {
    kok, yuzey,
    /** Sunucudan gelen listeyi sahneye uygular (yalnızca değişenler yeniden kurulur) */
    uygula(liste: OrtakYapiDTO[]) {
      const gorulen = new Set<string>();
      for (const d of liste) {
        if (!ORTAK_RENKLER.includes(d.renk as OrtakRenk)) continue;
        gorulen.add(d.id);
        const anahtar = `${d.tur}|${d.renk}|${d.aci}|${d.uzaklik}`;
        const eski = yapilar.get(d.id);
        if (eski && eski.anahtar === anahtar) { eski.dto = d; continue; }
        if (eski) yapiGrubu.remove(eski.g);
        const g = modelKur(d.tur, d.renk);
        yerlestir(g, d.aci, d.uzaklik);
        g.userData.ortakYapi = d.id;
        g.traverse((o) => { o.userData.ortakYapi = d.id; });
        yapiGrubu.add(g);
        yapilar.set(d.id, { dto: d, g, faz: (d.aci * 7.3) % 6.28, anahtar });
      }
      for (const [id, k] of yapilar) if (!gorulen.has(id)) { yapiGrubu.remove(k.g); yapilar.delete(id); }
    },
    /** Işının değdiği yapı (yoksa null) */
    yapiBul(ray: THREE.Raycaster): OrtakYapiDTO | null {
      const h = ray.intersectObject(yapiGrubu, true)[0];
      const id = h?.object.userData.ortakYapi as string | undefined;
      return id ? yapilar.get(id)?.dto ?? null : null;
    },
    /** Işının halka yüzeyine değdiği nokta: gezegen çerçevesinde açı ve uzaklık (yoksa null) */
    halkaNoktasi(ray: THREE.Raycaster, yerel: THREE.Object3D): { aci: number; uzaklik: number } | null {
      const h = ray.intersectObject(yuzey, false)[0];
      if (!h) return null;
      yerel.worldToLocal(v.copy(h.point));
      const u = Math.hypot(v.x, v.z) / R;
      if (u < HALKA_IC || u > HALKA_DIS) return null;
      return { aci: Math.atan2(v.z, v.x), uzaklik: u };
    },
    /** Araç seçiliyken önizleme ve belirgin halka */
    hayaletGoster(arac: { tur: OrtakTur; renk: string } | null, nokta: { aci: number; uzaklik: number } | null) {
      izgaraM.opacity = arac ? 0.6 : 0.28;
      if (!arac || !nokta) { hayalet.visible = false; return; }
      hayaletKur(arac.tur, arac.renk);
      yerlestir(hayalet, nokta.aci, nokta.uzaklik);
      hayalet.visible = true;
    },
    guncelle(s: number) {
      for (const k of yapilar.values()) {
        k.g.position.y = halkaY + YUK + Math.sin(s * 0.8 + k.faz) * SAL;
        k.g.rotation.y = s * 0.15 + k.faz;
      }
      if (hayalet.visible) hayalet.rotation.y = s * 0.3;
    },
  };
}
