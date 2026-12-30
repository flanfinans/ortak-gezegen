/** Büyük görüntüde o an hangi kamera duracak: sıradaki oyuncu; ok saplanınca kısa süre onun tahtası (gecis.ts). Maç ekranı ve seyirci sayfası aynısını kullanır */
import { useEffect, useRef, useState } from 'react';
import { GECIS, Gecis, type GecisAn } from '../ortak/istanbul/gecis';
import { kamDuzen, type KamDuzen } from '../ortak/istanbul/kamera';
import type { KamHal } from './istemci';
/** tut: tahta gösterilirken kalan süre (ms), yoksa 0. Kutlama bu süre dolunca başlar */
export type GecisHal = { duzen: KamDuzen; tut: number };
/** okur: Autodarts'ı bu ekran okuyor */
export function useGecis(an: GecisAn | null, h: KamHal, okur = false): GecisHal {
  const g = useRef<Gecis | null>(null), [, ciz] = useState(0), t = performance.now(); g.current ??= new Gecis(); g.current.gecikme = okur ? GECIS.video : 0; if (an) g.current.isle(an, t);
  const { bas, bitis, kim } = g.current, kal = an && kim ? bitis - t : 0, suren = kal > 0, geldi = suren && t >= bas;
  useEffect(() => { if (!suren) return; const z = setTimeout(() => ciz((n) => n + 1), (geldi ? bitis : bas) - performance.now() + 4); return () => clearTimeout(z); }, [bas, bitis, suren, geldi]);
  if (!an) return { duzen: { buyuk: null, tahta: null }, tut: 0 };
  const tahta = suren ? kamDuzen(h.l, kim!, h.ayni).tahta : null; return tahta ? { duzen: geldi ? { buyuk: tahta, tahta } : kamDuzen(h.l, an.sira, h.ayni), tut: kal } : { duzen: kamDuzen(h.l, an.sira, h.ayni), tut: 0 };
}
