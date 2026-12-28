/**
 * Seyircinin gördüğü dart tahtası: çizim, üstünde bu turun okları. Oyuncu ekran okumada tahta görüntüsünü paylaşıyorsa çizimin yerine
 * o kare gelir (yalnız çift halkasının içi); sayıları ve noktaları her iki durumda da burası yazar.
 */
import { useEffect, useRef, useState } from 'react';
import type { TahtaEki } from '../ortak/istanbul/izleyici';
import type { Yer } from '../ortak/istanbul/nokta';
import { OkTahtasi } from '../istanbul/mac/OkTahtasi';

export function Tahta({ ek, kod, kimlik, oklar, yerler, kim }: { ek: TahtaEki | null; kod: string; kimlik: string; oklar: (string | null)[]; yerler?: (Yer | null)[]; kim: string }) {
  const c = useRef<HTMLCanvasElement>(null), [geldi, setGeldi] = useState(false), elde = useRef(0), [yeniden, setYeniden] = useState(0), no = ek?.resim ? ek.no : 0;
  useEffect(() => {
    if (!no) { setGeldi(false); elde.current = 0; return; } let iptal = false, z = 0;
    void (async () => {
      try {
        const r = await fetch('/izle/tahta', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ k: kod, b: kimlik, no: elde.current }), credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(8000) }); if (r.status === 204) return; if (!r.ok) throw new Error();
        const b = await createImageBitmap(await r.blob()), t = c.current; if (iptal || !t) return; if (t.width !== b.width) { t.width = b.width; t.height = b.height; } t.getContext('2d')!.drawImage(b, 0, 0); b.close(); elde.current = no; setGeldi(true);
      } catch { if (!iptal) z = window.setTimeout(() => setYeniden((n) => n + 1), 2500); }
    })();
    return () => { iptal = true; clearTimeout(z); };
  }, [no, kod, kimlik, yeniden]);
  const resim = !!ek?.resim && geldi;
  return <section className="iz-dart" aria-label="Dart tahtası"><div><canvas ref={c} hidden={!resim} aria-label="Tahtanın son görüntüsü" /><OkTahtasi oklar={oklar} yerler={yerler} kim={kim} zemin={!resim} /></div></section>;
}
