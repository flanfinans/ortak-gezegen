/**
 * Telefonda bellek: İstanbul açılırken arkadaki sahnelerin ekran kartı belleği bırakılır.
 * Neden: iPhone'da ofis şehri + ortak gezegen + İstanbul aynı anda bellekte kalınca tarayıcı sayfayı kapatıp baştan açabiliyor.
 */
import type * as THREE from 'three';
import { yerelBellek } from '../kopru';
declare const __SURUM__: string | undefined;
const SURUM = typeof __SURUM__ === 'string' ? __SURUM__ : 'gelistirme';
export const telefonMu = () => Math.min(screen.width, screen.height) < 600;

/** Yüklendikten sonra kapatılmış resim (eni 0 olur) yeniden yüklenemez; dokusu bırakılmaz */
const kapali = (r: unknown) => typeof ImageBitmap !== 'undefined' && r instanceof ImageBitmap && r.width === 0;

/** Geometri ve dokuları ekran kartından bırakır; veriler sayfada durur, sahne yeniden çizilince kendiliğinden geri yüklenir */
export function kartiBosalt(kok: THREE.Object3D) {
  const dokular = new Set<THREE.Texture>(), ekle = (v: unknown) => { const t = v as THREE.Texture & { isRenderTargetTexture?: boolean }; if (t?.isTexture && !t.isRenderTargetTexture && !kapali(t.image)) dokular.add(t); };
  kok.traverse((o) => {
    const m = o as THREE.Mesh & { dispose?: () => void; isInstancedMesh?: boolean }; m.geometry?.dispose(); if (m.isInstancedMesh) m.dispose?.();
    for (const mt of Array.isArray(m.material) ? m.material : m.material ? [m.material] : []) {
      for (const v of Object.values(mt)) ekle(v);
      for (const u of Object.values((mt as THREE.ShaderMaterial).uniforms ?? {})) for (const v of Array.isArray(u?.value) ? u.value : [u?.value]) ekle(v);
    }
  });
  for (const t of dokular) t.dispose();
}

// Giriş izi: açılışta yazılır, şehir 25 sn sorunsuz çalışınca ya da çıkınca silinir. Bir sonraki girişte hâlâ duruyorsa
// önceki deneme yarıda kalmıştır; bu cihaz bu sürümde en hafif görüntüyle açar (daha eski telefonlar için).
const IZ = 'ist-iz', EN_HAFIF = 'ist-en-hafif';
export const girisIzi = {
  basla() { if (yerelBellek.oku(IZ) === SURUM) yerelBellek.yaz(EN_HAFIF, SURUM); yerelBellek.yaz(IZ, SURUM); },
  bitir() { if (yerelBellek.oku(IZ) !== null) yerelBellek.yaz(IZ, null); },
  enHafif: () => yerelBellek.oku(EN_HAFIF) === SURUM,
};
