/** Arayüzün küçük parçaları: simgeler, sahiplik işareti, semt satırı, bölüm başlığı. */
import type { ReactNode } from 'react';
import { ORANLAR, type Taraf } from '../../ortak/istanbul/kurallar';
import { noTaraf, otelKimin } from './mantik';
const YOL: Record<string, ReactNode> = {
  geri: <path d="M14.5 5 8 12l6.5 7" />, kapat: <path d="m6 6 12 12M18 6 6 18" />, ara: <><circle cx="10.5" cy="10.5" r="6" /><path d="m15 15 5 5" /></>,
  harita: <><path d="m3.5 6.5 5.5-2 6 2.5 5.5-2v12.5l-5.5 2-6-2.5-5.5 2z" /><path d="M9 4.5v12.5M15 7v12.5" /></>,
  gecmis: <><path d="M4 12a8 8 0 1 0 2.6-5.9L4 8.5" /><path d="M4 4v4.5h4.5M12 7.5V12l3 2" /></>,
  gunduz: <><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3 7 7M17 17l1.7 1.7M5.3 18.7 7 17M17 7l1.7-1.7" /></>,
  gunbatimi: <><path d="M7 15a5 5 0 0 1 10 0M2.5 15h2M19.5 15h2M12 5v2.5M5 8l1.6 1.6M19 8l-1.6 1.6M3 19h18" /></>,
  gece: <path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z" />,
  duello: <><path d="m4 4 11 11M20 4 9 15" /><path d="m13 17 4-4M11 17l-4-4M16 16l4 4M8 16l-4 4" /></>,
  hedef: <><circle cx="11" cy="13" r="8" /><circle cx="11" cy="13" r="3.4" /><path d="m11 13 8.5-8.5M16.5 7.5v-4M16.5 7.5h4" /></>,
  defter: <><path d="M6 3.5h11a2 2 0 0 1 2 2v15H8a2 2 0 0 1-2-2z" /><path d="M6 18.5a2 2 0 0 1 2-2h11M9.5 8h6M9.5 11.5h4" /></>,
  olay: <><path d="M4 10v4h3l7 4.5v-13L7 10z" /><path d="M17.5 9.5a3.5 3.5 0 0 1 0 5M8 14.5l1 5h2.5" /></>,
  davet: <><path d="M3.5 6h17v12.5h-17z" /><path d="m4 7 8 6.5L20 7" /></>,
  ok: <path d="M5 12h14M13 6l6 6-6 6" />, genis: <><path d="M4 20V9.5L9 7v13M9 20V4.5l6-2V20M15 9.5l5 2V20M3 20h18" /></>, ev: <><path d="m3.5 11.5 8.5-7 8.5 7" /><path d="M6 10v10h12V10M10 20v-5.5h4V20" /></>, arti: <path d="M12 5v14M5 12h14" />, ses: <><path d="M4 9.5v5h3.5l5 4v-13l-5 4z" /><path d="M15.5 9.5a3.6 3.6 0 0 1 0 5M18 7a7 7 0 0 1 0 10" /></>, sessiz: <><path d="M4 9.5v5h3.5l5 4v-13l-5 4z" /><path d="m16 9.5 5 5M21 9.5l-5 5" /></>, ayar: <><path d="M4 7h9M17.5 7H20M4 17h2.5M11 17h9" /><circle cx="15.2" cy="7" r="2.3" /><circle cx="8.8" cy="17" r="2.3" /></>, oynat: <path d="M7.5 4.8v14.4L19.5 12z" />, sohbet: <path d="M4 5h16v11.5h-9L6.5 20v-3.5H4z" />, eksi: <path d="M5 12h14" />, git: <><path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z" /><circle cx="12" cy="10" r="2.3" /></>,
};
export const Ikon = ({ ad }: { ad: keyof typeof YOL | string }) => <svg className="ist-ikon" viewBox="0 0 24 24" aria-hidden="true">{YOL[ad]}</svg>;
/** Ferhat: altın halka · Volkan: kırmızı baklava · boş: açık halka (renk seçemeyen de ayırsın) */
export const Isaret = ({ kim, buyuk }: { kim: Taraf | null; buyuk?: boolean }) => (
  <svg className={`ist-isaret ${kim ?? 'bos'}${buyuk ? ' is-buyuk' : ''}`} viewBox="0 0 20 20" aria-hidden="true">
    {kim === 'volkan' ? <><rect x="3.6" y="3.6" width="12.8" height="12.8" rx="1.6" transform="rotate(45 10 10)" className="z" /><rect x="7.3" y="7.3" width="5.4" height="5.4" rx=".6" transform="rotate(45 10 10)" className="i" /></>
      : kim === 'ferhat' ? <><circle cx="10" cy="10" r="8.5" className="z" /><circle cx="10" cy="10" r="3.7" className="i" /></> : <circle cx="10" cy="10" r="7" className="z" />}
  </svg>
);
/** Otel silüetleri; her biri kiminse onun renginde: Ferhat'ınkiler baştan, Volkan'ınkiler sondan. yeni: alınmak üzere olanlar */
export function Oteller({ f, v, toplam, yeni }: { f: number; v: number; toplam: number; yeni?: { kim: Taraf; adet: number } }) {
  const nf = yeni?.kim === 'ferhat' ? f + yeni.adet : f, nv = yeni?.kim === 'volkan' ? v + yeni.adet : v;
  return <span className="ist-oteller" role="img" aria-label={`${toplam} bina`}>{Array.from({ length: toplam }, (_, i) => { const k = otelKimin(nf, nv, toplam, i + 1), y = k !== otelKimin(f, v, toplam, i + 1); return <svg key={i} viewBox="0 0 14 20" className={`${noTaraf(k) ?? 'bos'}${y ? ' is-yeni' : ''}`}><path d="M1.5 19V3.5L7 1l5.5 2.5V19z" /><path className="c" d="M4 6.5h2v2H4zm4 0h2v2H8zM4 10.5h2v2H4zm4 0h2v2H8zM5.8 14.8h2.4V19H5.8z" /></svg>; })}</span>;
}
export const Panel = ({ baslik, ust, onKapat, children, alt, sinif }: { baslik: ReactNode; ust?: ReactNode; onKapat: () => void; children: ReactNode; alt?: ReactNode; sinif?: string }) => (
  <section className={`ist-panel ${sinif ?? ''}`} aria-label={typeof baslik === 'string' ? baslik : undefined}>
    <header><div>{ust && <p className="ist-ust">{ust}</p>}<h2>{baslik}</h2></div><button type="button" className="ist-kare" onClick={onKapat} aria-label="Kapat"><Ikon ad="kapat" /></button></header>
    <div className="ist-govde">{children}</div>
    {alt && <footer>{alt}</footer>}
  </section>
);
export const PARA = ORANLAR.paraAdi;
