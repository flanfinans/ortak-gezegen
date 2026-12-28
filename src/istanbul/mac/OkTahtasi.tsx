/**
 * Çizim dart tahtası ve okların yeri: maç ekranında ve seyirci sayfasında aynı. Konumu bilinen ok numaralı noktadır, sonuncusu büyük ve halkalı.
 * Konumu bilinmeyen ok (eski eklenti, elle düzeltilmiş) için nokta uydurulmaz; yalnız geldiği bölüm yanar.
 */
import { HALKA as H, SAYI_SIRASI, noktaYeri, type Yer } from '../../ortak/istanbul/nokta';
import { useEffect, useState } from 'react';
import './oktahtasi.css';

/** Maç ekranı dik mi: tahta o zaman ortadaki dar sütunda değil, puanların altında durur */
const DIK = '(max-aspect-ratio: 1 / 1)';
export function useDik(): boolean { const [dik, setDik] = useState(() => matchMedia(DIK).matches); useEffect(() => { const m = matchMedia(DIK), f = () => setDik(m.matches); f(); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []); return dik; }

const ACI = Math.PI / 10, uc = (a: number, r: number) => `${(Math.sin(a) * r).toFixed(2)} ${(-Math.cos(a) * r).toFixed(2)}`;
const dilim = (i: number, r0: number, r1: number) => { const a = (i - 0.5) * ACI, b = (i + 0.5) * ACI; return `M${uc(a, r0)}L${uc(a, r1)}A${r1} ${r1} 0 0 1 ${uc(b, r1)}L${uc(b, r0)}A${r0} ${r0} 0 0 0 ${uc(a, r0)}Z`; };
export const okYaz = (o: string) => (o === 'BULL' ? 'Bull' : o);
const sayisi = (o: string | null) => (o && !/^(BULL|25|0)$/.test(o) ? +o.replace(/\D/g, '') : 0);
const Bolum = ({ o }: { o: string }) => {
  if (o === 'BULL' || o === '25') return <circle r={o === 'BULL' ? H.bull : H.dis} className="vur" />; const i = SAYI_SIRASI.indexOf(sayisi(o)); if (i < 0) return null;
  return <path className="vur" d={o[0] === 'T' ? dilim(i, H.uc0, H.uc1) : o[0] === 'D' ? dilim(i, H.c0, H.c1) : `${dilim(i, H.dis, H.uc0)}${dilim(i, H.uc1, H.c0)}`} />;
};
const DILIMLER = SAYI_SIRASI.map((n, i) => ({ n, tek: dilim(i, H.dis, H.c0), halka: `${dilim(i, H.uc0, H.uc1)}${dilim(i, H.c0, H.c1)}` }));

/** zemin: false iken yalnız sayılar ve noktalar çizilir (altında tahtanın gerçek görüntüsü var) */
export function OkTahtasi({ oklar, yerler, kim, zemin = true }: { oklar: (string | null)[]; yerler?: (Yer | null)[] | null; kim: string; zemin?: boolean }) {
  const nokta = oklar.map((o, i) => noktaYeri(o, yerler?.[i])), vuran = new Set(oklar.map(sayisi)), son = oklar.length - 1;
  return (
    <svg className={`ot ${kim}`} viewBox="-122 -122 244 244" role="img" aria-label={oklar.length ? `Tahta: ${oklar.map((o) => (o ? okYaz(o) : 'okunamadı')).join(', ')}` : 'Dart tahtası'}>
      <circle r="111" className="cember" />
      {zemin && <g className="sade">{DILIMLER.map((x, i) => <g key={x.n} className={i % 2 ? 'a' : 'k'}><path d={x.tek} /><path className="h" d={x.halka} /></g>)}<circle r={H.dis} className="yesil" /><circle r={H.bull} className="kir" /></g>}
      {[...new Set(oklar.filter((o, i) => o && !nokta[i]))].map((o) => <Bolum key={o} o={o!} />)}
      {SAYI_SIRASI.map((n, i) => <text key={n} className={vuran.has(n) ? 'is-vuran' : ''} x={Math.sin(i * ACI) * 111} y={-Math.cos(i * ACI) * 111}>{n}</text>)}
      {nokta.map((p, i) => p && <g key={i} className={`nokta${i === son ? ' is-son' : ''}`} transform={`translate(${p.x.toFixed(2)} ${p.y.toFixed(2)})`}><g>{i === son && <circle r="15.5" className="halka" />}<circle r={i === son ? 10.5 : 7.5} className="ic" /><text>{i + 1}</text></g></g>)}
    </svg>
  );
}
