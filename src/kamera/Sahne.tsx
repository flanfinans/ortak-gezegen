/**
 * Canlı görüntü: büyük kamera ve sağ üstteki pencere (tahta kamerası ya da sanal dartboard). Düzeni kamDuzen kurar.
 * Bağlı bütün kameraların görüntüsü sayfada durur, gösterilmeyen saydamdır; sıra değişince geçiş anında olur.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { KamDuzen } from '../ortak/istanbul/kamera';
import { KAM_BOS, KameraIstemci, type KamAkis, type KamHal, type Sor } from './istemci';
import './sahne.css';

/** sor null iken hiçbir istek gitmez */
export function useKameralar(sor: Sor | null): KamHal & { yenile: () => void } {
  const [h, setH] = useState<KamHal>(KAM_BOS), ist = useRef<KameraIstemci | null>(null), yenile = useCallback(() => ist.current?.yenile(), []);
  useEffect(() => { if (!sor) return; const i = (ist.current = new KameraIstemci(sor, setH)); i.basla(); return () => { ist.current = null; i.durdur(); setH(KAM_BOS); }; }, [sor]); return useMemo(() => ({ ...h, yenile }), [h, yenile]);
}

function Goruntu({ a, yer, onDur }: { a: KamAkis; yer: 'buyuk' | 'kose' | 'gizli'; onDur: (dur: boolean) => void }) {
  const v = useRef<HTMLVideoElement>(null), [kare, setKare] = useState(false);
  useEffect(() => { const e = v.current!; e.srcObject = a.akis; e.play().then(() => onDur(false), (x: Error) => { if (x.name === 'NotAllowedError') onDur(true); }); return () => { e.srcObject = null; }; }, [a.akis]); // eslint-disable-line react-hooks/exhaustive-deps
  return <video ref={v} className={`ks-v is-${yer}${kare ? ' is-kare' : ''}`} muted playsInline autoPlay disablePictureInPicture aria-hidden={yer === 'gizli'} aria-label={`${a.kim === 'ferhat' ? 'Ferhat' : 'Volkan'}, ${a.rol === 'tahta' ? 'tahta' : 'oyuncu'} kamerası`}
    onResize={(e) => { const x = e.currentTarget; setKare(x.videoWidth > 0 && x.videoWidth / x.videoHeight < 1.3); }} onLoadedMetadata={(e) => { const x = e.currentTarget; setKare(x.videoWidth / x.videoHeight < 1.3); }} />;
}
/** duzen.buyuk doluyken çizilir; sanal: köşedeki sanal dartboard */
export function KameraSahnesi({ h, duzen, sanal }: { h: KamHal; duzen: KamDuzen; sanal: ReactNode }) {
  const kap = useRef<HTMLElement>(null), [dur, setDur] = useState(false), kose = duzen.kose;
  const oynat = () => { for (const v of kap.current!.querySelectorAll('video')) void v.play().then(() => setDur(false)).catch(() => null); };
  return (
    <section className="ks" ref={kap} aria-label="Canlı görüntü">
      {h.l.map((a) => <Goruntu key={a.akis.id} a={a} yer={a.iz === duzen.buyuk?.iz ? 'buyuk' : kose && kose !== 'sanal' && a.iz === kose.iz ? 'kose' : 'gizli'} onDur={setDur} />)}
      {kose === 'sanal' && <div className="ks-sanal">{sanal}</div>}
      {dur && <button type="button" className="ks-oynat" onClick={oynat}>Görüntüyü aç</button>}
    </section>);
}
