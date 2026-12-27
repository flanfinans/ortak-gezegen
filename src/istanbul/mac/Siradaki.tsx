/** Sıradaki maç ilanı: ileri tarihli davetiye varsa şehrin üstünde, en üstte durur. Dokununca Davetler açılır. */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { kopru } from '../../kopru';
import type { SiradakiPlan } from '../../ortak/istanbul/canli';
import { ayniGun, gunYazi, saatYazi } from '../../ortak/istanbul/izleyici';
import { adi } from '../arayuz/mantik';
import { kalanYazi, siradakiPlan } from './ilan';

/** Okların renkleri fotoğraftakilerle aynı: Ferhat siyah, Volkan kırmızı */
const Ok = ({ ters }: { ters?: boolean }) => (
  <svg viewBox="0 0 62 18" width="50" height="15" aria-hidden="true" style={ters ? { transform: 'scaleX(-1)' } : undefined}>
    <path d="M62 9 48 8.2v1.6z" fill="#e9ebe8" /><path d="M48.5 7.9 46 6.6H32L29 8v2l3 1.4h14l2.5-1.3z" fill="#d9bf8c" /><path d="M34 6.6v4.8M36.5 6.6v4.8M39 6.6v4.8M41.5 6.6v4.8M44 6.6v4.8" stroke="#5f4a28" strokeWidth=".9" />
    <path d="M29 8.2H15v1.6h14z" fill="#767e7c" /><path d="M18 9 13 1.5H3.5L1 4l3 5-3 5 2.5 2.5H13z" fill={ters ? '#c3172c' : '#121516'} stroke={ters ? '#f0a0a4' : '#dcdcd2'} strokeWidth=".9" /><path d="M1.5 9H18" stroke="rgba(0,0,0,.45)" strokeWidth=".9" />
  </svg>);

export function SiradakiMac({ yenile, plan, onAc }: { /** ortak alanın bildirdiği ilk maç; undefined: bildirmiyor. Panelin kendi listesi eskiyse de ilan bununla çıkar */ plan?: SiradakiPlan | null; /** değişince liste yeniden okunur */ yenile: unknown; onAc: () => void }) {
  const [l, setL] = useState<SiradakiPlan[]>([]), [an, setAn] = useState(Date.now), kok = useRef<HTMLButtonElement>(null);
  useEffect(() => { let bitti = false; const oku = () => { setAn(Date.now()); if (document.visibilityState === 'visible') kopru.istek('plan-liste', {}).then((v) => { if (!bitti) setL(v); }).catch(() => null); /* panel eskiyse ortak alanın bildirdiği maç kalır */ }; oku(); const z = setInterval(oku, 30_000); return () => { bitti = true; clearInterval(z); }; }, [yenile]);
  const p = siradakiPlan(plan && !l.some((x) => x.id === plan.id) ? [...l, plan] : l, an);
  // Sahiplik kartlarıyla araçların arasına sığıyorsa oraya, sığmıyorsa hemen altlarına yerleşir
  useLayoutEffect(() => {
    const k = kok.current, ust = k?.parentElement; if (!k || !ust) return;
    const yer = () => {
      const u = ust.getBoundingClientRect(), al = (l: string[]) => l.map((s) => ust.querySelector(s)?.getBoundingClientRect()).filter((q): q is DOMRect => !!q && q.width > 0 && q.top - u.top < u.height * 0.35), r = al(['.ist-sol-ust', '.ist-kartlar', '.ist-araclar']), hepsi = [...r, ...al(['.ist-haberler', '.ist-kaynak'])]; // telefonda hava ve kaynak satırı da yukarıdadır
      const w = k.offsetWidth, orta = u.left + u.width / 2, sol = Math.max(u.left, ...r.filter((q) => q.left + q.width / 2 < orta).map((q) => q.right)), sag = Math.min(u.right, ...r.filter((q) => q.left + q.width / 2 >= orta).map((q) => q.left)), sigar = sag - sol >= w + 28;
      const x = sigar ? Math.min(sag - 14 - w, Math.max(sol + 14, orta - w / 2)) : orta - w / 2, alt = Math.max(0, ...hepsi.filter((q) => q.right > x - 8 && q.left < x + w + 8).map((q) => q.bottom - u.top));
      k.style.left = `${Math.max(8, x - u.left)}px`; k.style.top = sigar ? `${Math.max(8, Math.min(...r.map((q) => q.top - u.top)))}px` : `${alt + 8}px`; k.style.visibility = 'visible';
    };
    yer(); const ro = new ResizeObserver(yer); ro.observe(ust); ro.observe(k); for (const s of ['.ist-kartlar', '.ist-araclar', '.ist-haberler']) { const q = ust.querySelector(s); if (q) ro.observe(q); } return () => ro.disconnect();
  }, [!!p]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!p) return null; const gun = ayniGun(p.saat, an) ? 'Bugün' : ayniGun(p.saat, an + 86_400_000) ? 'Yarın' : gunYazi(p.saat);
  return (
    <button type="button" ref={kok} className="ist-ilan" style={{ visibility: 'hidden' }} onClick={onAc} aria-label={`Sıradaki maç: ${adi('ferhat')} ve ${adi('volkan')}, ${gun}, ${saatYazi(p.saat)}${p.final ? ', final maçı' : ''}. Davetleri aç`}>
      <small>{p.final ? 'Sıradaki maç: Final' : 'Sıradaki maç'}</small>
      <strong><span>{adi('ferhat')}</span><Ok /><Ok ters /><span>{adi('volkan')}</span></strong>
      <em><b>{gun}, {saatYazi(p.saat)}</b><i>{kalanYazi(p.saat, an)}</i></em>
    </button>);
}
