/** İstanbul'a giriş ve çıkıştaki bulut perdesi. Hareket yalnız CSS dönüşümüyle (tarayıcının birleştiricisinde) yürür;
 *  şehir yüklenirken ana iş parçacığı dolu olsa da bulutlar takılmaz. Resim dosyası yok: bulut bir kez küçük tuvalde üretilir. */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

const BOY = 384, hazir = new Map<string, HTMLCanvasElement>();
/** Bir küme bulut: arkadan öne üst üste binen yumuşak yuvarlaklar; üstü ışıklı, altı gölgeli */
function kume(no: number, gece: boolean): HTMLCanvasElement {
  const k = `${no}${gece}`, var1 = hazir.get(k); if (var1) return var1; const cv = document.createElement('canvas'); cv.width = cv.height = BOY; const g = cv.getContext('2d')!, r = (i: number, t: number) => { const s = Math.sin(i * 12.9898 + t * 78.233 + no * 37.719) * 43758.5453; return s - Math.floor(s); }, renk = (c: number[], a: number) => `rgba(${c.map(Math.round).join(',')},${a})`, kar = (p: number[], q: number[], u: number) => p.map((x, i) => x + (q[i] - x) * u);
  const isik = gece ? [206, 206, 226] : [255, 255, 255], orta = gece ? [134, 144, 190] : [228, 236, 246], golge = gece ? [74, 86, 138] : [166, 186, 214], P = Array.from({ length: 95 }, (_, i) => { const a = r(i, 1) * Math.PI * 2, u = Math.sqrt(r(i, 2)); return { x: Math.cos(a) * u * 0.6, y: Math.sin(a) * u * 0.44, b: (0.34 - 0.2 * u) * (0.65 + 0.7 * r(i, 3)) }; }).sort((p, q) => p.y + p.b * 0.5 - (q.y + q.b * 0.5));
  for (const { x, y, b } of P) { const X = (x * 0.5 + 0.5) * BOY, Y = (y * 0.5 + 0.5) * BOY, B = b * 0.5 * BOY, alt = Math.min(1, Math.max(0, y * 0.9 + 0.42)), ust = kar(isik, orta, alt * 0.75), dip = kar(orta, golge, alt * 0.9), q = g.createRadialGradient(X - B * 0.22, Y - B * 0.38, 0, X, Y, B); q.addColorStop(0, renk(ust, 0.92)); q.addColorStop(0.42, renk(kar(ust, dip, 0.35), 0.66)); q.addColorStop(0.75, renk(dip, 0.26)); q.addColorStop(1, renk(dip, 0)); g.fillStyle = q; g.fillRect(X - B, Y - B, B * 2, B * 2); }
  hazir.set(k, cv); return cv;
}
/** Sahne açıldıktan sonra boş anda hazırlanır; ilk uçuşta beklenmez */
export const bulutHazirla = () => { const f = () => { for (let i = 0; i < 3; i++) kume(i, false); }; if ('requestIdleCallback' in window) requestIdleCallback(f, { timeout: 4000 }); else setTimeout(f, 1500); };
function boya(cv: HTMLCanvasElement, no: number, gece: boolean) { const g = cv.getContext('2d')!; g.clearRect(0, 0, BOY, BOY); g.drawImage(kume(no % 3, gece), 0, 0); }

/** kapali: perde kapansın mı. Kapanınca ve tamamen açılınca bir kez haber verir. */
export function Bulutlar({ kapali, gece, az, ilerleme, onKapandi, onAcildi }: { kapali: boolean; gece: boolean; az: boolean; /** 0–1: şehir hazırlanıyor; null: yazı yok */ ilerleme: number | null; onKapandi?: () => void; onAcildi?: () => void }) {
  const kap = useRef<HTMLDivElement>(null), [ici, setIci] = useState(false), son = useRef({ onKapandi, onAcildi }); son.current = { onKapandi, onAcildi };
  const parca = useMemo(() => { if (az) return []; const dar = innerWidth < innerHeight, sut = dar ? 2 : innerWidth / innerHeight > 2.4 ? 6 : 4, sat = dar ? 4 : 3, l = []; for (let j = 0; j < sat; j++) for (let i = 0; i < sut; i++) { const no = j * sut + i, r = (k: number) => { const s = Math.sin(no * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s); }, x = ((i + 0.5 + (r(1) - 0.5) * 0.6) / sut) * 100, y = ((j + 0.5 + (r(2) - 0.5) * 0.5) / sat) * 100, dx = x - 50, dy = y - 50, u = Math.hypot(dx, dy) || 1; l.push({ no, x, y, git: `translate(${((dx / u) * 78).toFixed(1)}vmax, ${((dy / u) * 62 + 8).toFixed(1)}vmax) scale(1.9)`, don: (r(3) - 0.5) * 16, en: (dar ? 100 : 62 + r(4) * 20) * (sut === 6 ? 0.72 : 1), gec: r(5) * 0.18, ayna: r(6) > 0.5 ? -1 : 1 }); } return l; }, [az]);
  useLayoutEffect(() => { kap.current?.querySelectorAll('canvas').forEach((c, i) => boya(c, i, gece)); }, [gece, parca]);
  // ilk karede açık durur, sonra sınıf değişir; geçiş böylece başlar
  useEffect(() => { if (!kapali) { setIci(false); return; } const e = kap.current!; void e.offsetWidth; const k = requestAnimationFrame(() => setIci(true)); return () => cancelAnimationFrame(k); }, [kapali]);
  useEffect(() => { const z = setTimeout(() => (kapali ? son.current.onKapandi?.() : son.current.onAcildi?.()), az ? 280 : kapali ? 1080 : 1500); return () => clearTimeout(z); }, [kapali, az]);
  return (
    <div ref={kap} className={`og-bulut${ici && kapali ? ' is-kapali' : ''}${gece ? ' is-gece' : ''}${az ? ' is-az' : ''}`}>
      <i className="og-bulut-zemin" />
      {parca.map((p) => <span key={p.no} style={{ left: `${p.x}%`, top: `${p.y}%`, width: `${p.en}vmax`, height: `${p.en}vmax`, margin: `${-p.en / 2}vmax`, transform: ici && kapali ? 'none' : p.git, transitionDelay: `${kapali ? p.gec : p.gec * 0.5}s` }}><canvas width={BOY} height={BOY} style={{ transform: `rotate(${p.don}deg) scaleX(${p.ayna})` }} /></span>)}
      {ilerleme !== null && <div className="og-bulut-yazi" role="status"><b>İstanbul</b><i><i style={{ transform: `scaleX(${0.06 + ilerleme * 0.94})` }} /></i><span>Şehir hazırlanıyor</span></div>}
    </div>
  );
}
