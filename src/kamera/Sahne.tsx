/**
 * Canlı görüntü: atan oyuncunun kamerası, bütün alanda. Üstünde hiçbir pencere durmaz; sanal dartboard yanda ya da altta kendi yerindedir. Düzeni kamDuzen kurar.
 * Bağlı bütün kameraların görüntüsü sayfada durur, gösterilmeyen saydamdır; sıra değişince geçiş anında olur.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { KamDuzen } from '../ortak/istanbul/kamera';
import type { Taraf } from '../ortak/istanbul/kurallar';
import { KAM_BOS, KameraIstemci, type KamAkis, type KamHal, type Sor } from './istemci';
import './sahne.css';

const SES_K = 'ist-dinle', sesOku = () => { try { return localStorage.getItem(SES_K) !== '0'; } catch { return true; } };
export type Kameralar = KamHal & { yenile: () => void; /** oyuncu: kendi sesini kapat ya da aç */ sessiz: (v: boolean) => void; /** seyirci: sesi kapat ya da aç */ dinleKoy: (v: boolean) => void; /** tarayıcı dokunuş istiyorsa */ sesAc: () => void };
/** sor null iken hiçbir istek gitmez. kim: soran oyuncu; seyircide null · cal: bu ekran sesleri çalar */
export function useKameralar(sor: Sor | null, kim: Taraf | null = null, cal = true): Kameralar {
  const [h, setH] = useState<KamHal>(KAM_BOS), ist = useRef<KameraIstemci | null>(null);
  const is = useMemo(() => ({ yenile: () => ist.current?.yenile(), sessiz: (v: boolean) => ist.current?.sessiz(v), sesAc: () => ist.current?.sesAc(), dinleKoy: (v: boolean) => { try { localStorage.setItem(SES_K, v ? '1' : '0'); } catch { /* özel mod */ } ist.current?.dinleKoy(v); } }), []);
  useEffect(() => { if (!sor) return; const i = (ist.current = new KameraIstemci(sor, setH)); i.kim = kim; if (!cal || (!kim && !sesOku())) i.dinleKoy(false); i.basla(); return () => { ist.current = null; i.durdur(); setH(KAM_BOS); }; }, [sor, kim, cal]); return useMemo(() => ({ ...h, ...is }), [h, is]);
}

function Goruntu({ a, yer, onDur }: { a: KamAkis; yer: 'buyuk' | 'gizli'; onDur: (dur: boolean) => void }) {
  const v = useRef<HTMLVideoElement>(null), [kare, setKare] = useState(false);
  useEffect(() => { const e = v.current!; e.srcObject = a.akis; e.play().then(() => onDur(false), (x: Error) => { if (x.name === 'NotAllowedError') onDur(true); }); return () => { e.srcObject = null; }; }, [a.akis]); // eslint-disable-line react-hooks/exhaustive-deps
  return <video ref={v} className={`ks-v is-${yer}${kare ? ' is-kare' : ''}`} muted playsInline autoPlay disablePictureInPicture aria-hidden={yer === 'gizli'} aria-label={`${a.kim === 'ferhat' ? 'Ferhat' : 'Volkan'}, ${a.rol === 'tahta' ? 'tahta' : 'oyuncu'} kamerası`}
    onResize={(e) => { const x = e.currentTarget; setKare(x.videoWidth > 0 && x.videoWidth / x.videoHeight < 1.3); }} onLoadedMetadata={(e) => { const x = e.currentTarget; setKare(x.videoWidth / x.videoHeight < 1.3); }} />;
}
/** "Canlı" ve yanında o an kaç kişinin izlediği. n bilinmiyorsa (davet yok, eski veritabanı) yalnız "Canlı" */
export const Canli = ({ n }: { n?: number | null }) => <p className="canli"><b>Canlı</b>{typeof n === 'number' && <span>{n} izliyor</span>}</p>;
/** duzen.buyuk doluyken çizilir */
export function KameraSahnesi({ h, duzen, izleyen }: { h: KamHal; duzen: KamDuzen; izleyen?: number | null }) {
  const kap = useRef<HTMLElement>(null), [dur, setDur] = useState(false);
  const oynat = () => { for (const v of kap.current!.querySelectorAll('video')) void v.play().then(() => setDur(false)).catch(() => null); };
  return (
    <section className="ks" ref={kap} aria-label="Canlı görüntü">
      {h.l.map((a) => <Goruntu key={a.akis.id} a={a} yer={a.iz === duzen.buyuk?.iz ? 'buyuk' : 'gizli'} onDur={setDur} />)}
      <Canli n={izleyen} />
      {dur && <button type="button" className="ks-oynat" onClick={oynat}>Görüntüyü aç</button>}
    </section>);
}
