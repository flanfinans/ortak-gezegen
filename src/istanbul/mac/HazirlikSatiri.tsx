/** "Başlat"tan sonraki kısa satır: Autodarts, kamera, ses, yayın. Hazır olan işaretlenir; hepsi tamamsa kaybolur. Maçı bekletmez, dokunulmaz. */
import { useEffect, useRef, useState } from 'react';
import { gorunen, type HazirMadde } from './hazirOlus';
import './hazirlik-satiri.css';

export function HazirlikSatiri({ l }: { l: HazirMadde[] }) {
  const t0 = useRef(performance.now()), hazir = useRef<number | null>(null), bitti = useRef(false), [, ciz] = useState(0), t = performance.now(), hepsi = l.length > 0 && l.every((x) => x.hal === 'tamam');
  hazir.current = hepsi ? hazir.current ?? t : null; const g = bitti.current ? [] : gorunen(l, t - t0.current, hazir.current === null ? null : t - hazir.current); if (!g.length && t - t0.current > 1_000) bitti.current = true;   // bir kez kaybolan satır geri gelmez
  useEffect(() => { const z = setInterval(() => { if (bitti.current) clearInterval(z); else ciz((n) => n + 1); }, 500); return () => clearInterval(z); }, []);
  if (!g.length) return null;
  return <ul className="hs" role="status" aria-label="Hazırlık">{g.map((x) => <li key={x.ad} className={`is-${x.hal}`}><i aria-hidden="true" /><b>{x.ad}</b><span>{x.hal === 'tamam' ? 'hazır' : x.not ?? (x.hal === 'yok' ? 'yok' : 'bağlanıyor')}</span></li>)}</ul>;
}
