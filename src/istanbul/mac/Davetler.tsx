/** Davetler: açık maç ve son bir günde kapananlar. Ortak Köşe'nin ana ekranında da İstanbul'da da aynı liste. */
import { useEffect, useRef, useState } from 'react';
import { yerelBellek } from '../../kopru';
import type { Taraf } from '../../ortak/istanbul/kurallar';
import { acikMi } from '../../ortak/istanbul/canli';
import { Isaret } from '../arayuz/parca';
import { davetSatirlari, kapanisHaberi, neZaman, type DavetSatiri } from './davet';
import type { OrtakIstemci } from './ortak';
import { Planlar } from './Planlar';
import { Ses } from './ses';

export const KART = 'ist-davet-kart';
const HABER = 'ist-davet-haber';
export type Davetler = {
  ortak: OrtakIstemci; ben: Taraf; satirlar: DavetSatiri[]; /** açık davet sayısı */ sayi: number;
  /** kapatılmamış gelen davet */ kart: DavetSatiri | null; kartKapat: () => void; /** karşı tarafın kapattığı davetin haberi */ haber: { id: number; metin: string } | null; haberKapat: () => void;
  vazgec: (s: DavetSatiri) => void;
};
/** macta: maç ekranı açık (kart, ses ve haber çıkmaz; bilgisi zaten orada) */
export function useDavetler(ortak: OrtakIstemci | null, varsayilanBen: Taraf, macta: boolean): Davetler | null {
  const [, ciz] = useState(0), ses = useRef<Ses | null>(null), calinan = useRef(0), ben = ortak?.ben ?? varsayilanBen, mac = ortak?.mac ?? null, acik = !!mac && acikMi(mac), gorunur = typeof document === 'undefined' || document.visibilityState === 'visible';
  // tarayıcı sesi ancak bir dokunuştan sonra açar
  useEffect(() => { if (!ortak) return; const f = () => { ses.current ??= new Ses(); ses.current.uyandir(); removeEventListener('pointerdown', f); }; addEventListener('pointerdown', f); return () => { removeEventListener('pointerdown', f); ses.current?.birak(); ses.current = null; }; }, [ortak]);
  useEffect(() => { const f = () => ciz((n) => n + 1), z = setInterval(f, 30_000); document.addEventListener('visibilitychange', f); return () => { clearInterval(z); document.removeEventListener('visibilitychange', f); }; }, []);
  const geldi = acik && mac.acan !== ben && mac.gorulme[ben] === 0;
  useEffect(() => { if (!ortak || !geldi || !mac) return; if (gorunur && ortak.s >= 2 && !mac.gordu?.[ben] && !ortak.bekleyen) void ortak.yaz({ t: 'gordu' }); if (calinan.current !== mac.id && !macta) { calinan.current = mac.id; if (yerelBellek.oku('ist-ses') !== '0' && yerelBellek.oku(KART) !== String(mac.id)) ses.current?.davet(); } }, [ortak, geldi, mac?.id, gorunur, macta]); // eslint-disable-line react-hooks/exhaustive-deps
  const son = ortak?.kapanan[0], yeniHaber = !macta && !!son && !!son.kapanis.kim && son.kapanis.kim !== ben && (ortak?.simdi() ?? 0) - son.kapanis.an < 3_600_000 && yerelBellek.oku(HABER) !== String(son.id);
  if (!ortak) return null; const satirlar = davetSatirlari(mac, ortak.kapanan, ben, ortak.panel, ortak.s >= 2), ilk = satirlar[0]?.acik ? satirlar[0] : null;
  return { ortak, ben, satirlar, sayi: ilk ? 1 : 0, kart: ilk && !macta && yerelBellek.oku(KART) !== String(ilk.id) ? ilk : null, kartKapat: () => { if (ilk) yerelBellek.yaz(KART, String(ilk.id)); ciz((n) => n + 1); },
    haber: yeniHaber ? { id: son!.id, metin: kapanisHaberi(son!.kapanis) } : null, haberKapat: () => { if (son) yerelBellek.yaz(HABER, String(son.id)); ciz((n) => n + 1); }, vazgec: (s) => { void ortak.yaz(s.vazgec === 'olmaz' ? { t: 'olmaz' } : { t: 'birak' }); } };
}
const Skor = ({ s }: { s: DavetSatiri }) => <>Ferhat {s.skor[0]}–{s.skor[1]} Volkan</>;
export function DavetListesi({ d, onGir, onKapat }: { d: Davetler; onGir: (izle: boolean) => void; onKapat: () => void }) {
  const [emin, setEmin] = useState(false), kutu = useRef<HTMLElement>(null), an = d.ortak.simdi(); useEffect(() => { kutu.current?.focus({ preventScroll: true }); }, []);
  return (
    <section className="dv" ref={kutu} tabIndex={-1} aria-label="Davetler" onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onKapat(); } }}>
      <header><h2>Davetler</h2><button type="button" onClick={onKapat}>Kapat</button></header>
      {!d.ortak.bagli && <p className="dv-uyari">Bağlantı koptu, yeniden deneniyor.</p>}
      {!d.satirlar.length && <p className="dv-bos">Açık davet yok. İstanbul’da “Canlı maç”tan maç başlatınca burada görünür.</p>}
      <ul>{d.satirlar.map((s) => (
        <li key={s.id} className={s.acik ? '' : 'is-kapali'}>
          <Isaret kim={s.acan} buyuk /><div><b>{s.baslik}</b><small>{neZaman(s.an, an)} · <Skor s={s} /></small><small className="dv-durum">{s.durum}</small>{s.karsi && <small>{s.karsi}</small>}</div>
          {s.acik && <p><button type="button" className="is-ana" onClick={() => onGir(false)}>{s.dugme}</button><button type="button" onClick={() => onGir(true)}>Yalnız izle</button>{s.vazgec && <button type="button" className={emin ? 'is-tehlike' : ''} onClick={() => { if (s.vazgec === 'iptal' && !emin) setEmin(true); else { setEmin(false); d.vazgec(s); } }}>{s.vazgec === 'olmaz' ? 'Şimdi olmaz' : emin ? 'Evet, iptal et' : 'Daveti iptal et'}</button>}</p>}
        </li>))}</ul>
      <Planlar ben={d.ben} />
    </section>);
}
/** Gelen davetin ya da karşı tarafın kapattığı davetin kartı; kapatılsa da listede kalır */
export function DavetKarti({ d, onGir }: { d: Davetler; onGir: (izle: boolean) => void }) {
  if (d.haber && !d.kart) return <div className="dv-kart" role="status"><span><b>{d.haber.metin}</b></span><button type="button" onClick={d.haberKapat}>Tamam</button></div>;
  const s = d.kart; if (!s) return null;
  return (
    <div className="dv-kart" role="status"><Isaret kim={s.acan} buyuk /><span><b>{s.dugme === 'Maça dön' ? 'Maçın açık duruyor' : s.baslik}</b><small>{s.durum} · <Skor s={s} /></small></span>
      <button type="button" className="is-ana" onClick={() => onGir(false)}>{s.dugme}</button><button type="button" onClick={() => onGir(true)}>Yalnız izle</button><button type="button" onClick={d.kartKapat}>Kapat</button></div>);
}

