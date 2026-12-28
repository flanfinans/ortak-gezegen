/**
 * Seyirci sayfasında ekran klavyesi. iPhone Safari ve Android Chrome'da klavye sayfayı küçültmez, yalnız görünen alanı (visualViewport)
 * kısaltır; WhatsApp'ın içinden açılan bazı sayfalarda ise pencerenin kendisi kısalır. İkisi de aynı ölçüyle anlaşılır: yazı kutusu
 * seçiliyken görünen yükseklik, bu genişlikte görülmüş en büyük yükseklikten belirgin kısa.
 */
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';

/** Tarayıcı çubuklarının açılıp kapanması (en çok ~110 px) klavye sayılmaz */
export const KLAVYE_PAYI = 130;
export function useKlavye(kutu: RefObject<HTMLElement | null>): boolean {
  const [acik, setAcik] = useState(false);
  useEffect(() => {
    const g = window.visualViewport; if (!g) return; let en = 0, tavan = 0, z = 0;
    const olc = () => {
      const w = Math.round(g.width * g.scale), h = g.height * g.scale; if (Math.abs(w - en) > 60) { en = w; tavan = 0; } tavan = Math.max(tavan, h, innerHeight);
      const yazar = document.activeElement instanceof HTMLInputElement && !!kutu.current?.contains(document.activeElement), k = yazar && tavan - h > KLAVYE_PAYI, s = kutu.current?.style;
      if (k) { s?.setProperty('--kb', `${Math.round(g.height)}px`); s?.setProperty('--kt', `${Math.max(0, Math.round(g.offsetTop))}px`); } const kok = document.documentElement.classList; kok.toggle('is-klavye', k); kok.toggle('is-dar', k && g.height < 230); setAcik(k);
    };
    // odak bir kutudan öbürüne geçerken bir an boşta kalır
    const odak = () => { clearTimeout(z); z = window.setTimeout(olc, 30); };
    olc(); g.addEventListener('resize', olc); g.addEventListener('scroll', olc); addEventListener('resize', olc); document.addEventListener('focusin', odak); document.addEventListener('focusout', odak);
    return () => { clearTimeout(z); document.documentElement.classList.remove('is-klavye', 'is-dar'); g.removeEventListener('resize', olc); g.removeEventListener('scroll', olc); removeEventListener('resize', olc); document.removeEventListener('focusin', odak); document.removeEventListener('focusout', odak); };
  }, [kutu]);
  return acik;
}
/** Bu satır yukarı kayıp ekrandan çıktı mı (üstteki sabit şerit o zaman görünür) */
export function useKaydi(): [(e: HTMLElement | null) => void, boolean] {
  const [kaydi, setKaydi] = useState(false), g = useRef<IntersectionObserver | null>(null);
  const bagla = useCallback((e: HTMLElement | null) => { g.current?.disconnect(); g.current = null; if (!e) { setKaydi(false); return; } g.current = new IntersectionObserver((l) => { const x = l.at(-1)!; setKaydi(x.intersectionRatio < 1 && x.boundingClientRect.height > 0 && x.boundingClientRect.top < 0); }, { threshold: [0, 0.5, 0.98, 1] }); g.current.observe(e); }, []);
  return [bagla, kaydi];
}
