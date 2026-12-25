/** Kutlama katmanı: 100 üstünün dört kademesi (kademe.ts), 180, büyük bitiriş, oyun ve maç kazanma; şans kartı yüzü ve kısa sonuç şeridi. */
import { useEffect, useRef, type ReactNode } from 'react';
import type { Taraf } from '../../ortak/istanbul/kurallar';
import type { KartMetni } from '../arayuz/metin';
import { adi } from '../arayuz/mantik';
import { Isaret } from '../arayuz/parca';
import { Fisek, RENK } from './fisek';
import { Sahne, buyukBalik, ucHalka } from './gosteri';
import { SEKIL, cesitAl, kademeOyna, yuzseksenEk, type Kademe } from './kademe';

export type Gosteri = { no: number; tur: Kademe | 'yuzseksen' | 'uc-triple' | 'uc-double' | 'big-fish' | 'bitis' | 'oyun' | 'mac'; kim: Taraf; yazi: string; alt?: string; /** aynı turun özel atışı: halka da yanar */ ozel?: 't' | 'd' };
/** Gösterilerin süresi (ms) */
export const SURE: Record<Gosteri['tur'], number> = { yuz: 1250, yuzyirmi: 1600, yuzkirk: 2100, yuzaltmis: 2600, yuzseksen: 5800, 'uc-triple': 1900, 'uc-double': 1900, 'big-fish': 5200, bitis: 4000, oyun: 2100, mac: 6200 };
export const buyukMu = (t: Gosteri['tur'] | undefined) => t === 'yuzseksen' || t === 'mac' || t === 'bitis' || t === 'big-fish';
/** 180'in altındaki kademeler: maçı bekletmez, arkasını karartmaz */
export const kademeMi = (t: Gosteri['tur'] | undefined): t is Kademe => t === 'yuz' || t === 'yuzyirmi' || t === 'yuzkirk' || t === 'yuzaltmis';
/** Özel atış gösterisi: 100 üstünün kutlaması sürüyorsa ona halka eklenir */
export const ozelGosteri = (kim: Taraf, x: 't' | 'd', su?: Gosteri): Omit<Gosteri, 'no'> => (su && kademeMi(su.tur) ? { ...su, ozel: x, alt: x === 't' ? 'üç triple' : 'üç double' } : { tur: x === 't' ? 'uc-triple' : 'uc-double', kim, yazi: x === 't' ? 'Üç triple' : 'Üç double', ozel: x });

export function KutlamaKatmani({ g, az, onGec }: { g: Gosteri | null; az: boolean; onGec?: () => void }) {
  const tuval = useRef<HTMLCanvasElement>(null), f = useRef<Fisek | null>(null), tuval2 = useRef<HTMLCanvasElement>(null), s2 = useRef<Sahne | null>(null), yazi = useRef<HTMLDivElement>(null);
  useEffect(() => { f.current = new Fisek(tuval.current!); s2.current = new Sahne(tuval2.current!); return () => { f.current?.dur(); f.current = null; s2.current?.dur(); s2.current = null; }; }, []);
  useEffect(() => {
    const k = f.current, s = s2.current; if (!k || !s) return; s.dur(); if (!g || az) { k.dur(); return; } const r = RENK[g.kim], sn = SURE[g.tur] / 1000; if (kademeMi(g.tur)) kademeOyna(g.tur, cesitAl(g.tur), r, sn, s, k, yazi.current); if (g.ozel) s.oyna(sn, ucHalka(g.ozel, r, sn), yazi.current); if (g.tur === 'big-fish') { s.oyna(sn, buyukBalik(r, sn)); k.at(6, 1.6, r, { yay: 0.9, guc: 0.8, alt: 0.3 }); }
    if (g.tur === 'yuzseksen') { k.at(3, 0.5, r, { guc: 1.5, alt: 0.4 }); const dar = s.tuval.clientWidth < 620; k.at(dar ? 13 : 24, 3.8, r, { yay: 1, guc: 1.2, alt: 0.6, ust: 0.08 }); const ce = cesitAl(g.tur), l = [SEKIL.lale, SEKIL.marti, SEKIL.yildiz]; s.oyna(sn, yuzseksenEk(r, ce)); [0.2, 0.8, 0.5].forEach((x, i) => k.tek(x, dar ? [0.2, 0.26, 0.74][i] : i === 2 ? 0.3 : 0.34, r, { gec: 1.3 + i * 0.5, cap: dar ? 0.17 : 0.27, sekil: l[(i + ce) % 3] })); } else if (g.tur === 'mac') k.at(18, 4.2, r, { yay: 1, guc: 1, alt: 0.42 }); else if (g.tur === 'bitis') k.at(7, 1.4, r, { yay: 0.8, guc: 0.9, alt: 0.34 });
    return () => { if (g.tur === 'yuzseksen' || g.tur === 'mac' || kademeMi(g.tur)) k.dur(); };
  }, [g, az]);
  const alt = g && { yuz: adi(g.kim), yuzyirmi: adi(g.kim), yuzkirk: adi(g.kim), yuzaltmis: adi(g.kim), yuzseksen: adi(g.kim), bitis: `${adi(g.kim)} · büyük bitiriş`, oyun: `${adi(g.kim)} leg’i aldı`, mac: 'Seti kazandı', 'uc-triple': adi(g.kim), 'uc-double': adi(g.kim), 'big-fish': adi(g.kim) }[g.tur];
  return (
    <div className={`mc-kutla${g ? ` is-acik t-${g.tur} ${g.kim}` : ''}`} onClick={g ? onGec : undefined} role="status">
      {g && buyukMu(g.tur) && <i className="mc-karart" key={`p${g.no}`} />}
      <canvas ref={tuval2} aria-hidden="true" /><canvas ref={tuval} aria-hidden="true" />
      {g && <div className="mc-yazi" key={g.no} ref={yazi}>
        <i className="mc-isin" />
        {g.tur === 'mac' ? <><small><Isaret kim={g.kim} buyuk />{alt}</small><b>{adi(g.kim)}</b><em>{g.yazi}</em></>
          : <><b aria-label={g.yazi}>{[...g.yazi].map((h, i) => <span key={i} style={{ animationDelay: `${i * (g.yazi.length > 4 ? 0.035 : 0.09)}s` }}>{h === ' ' ? '\u00a0' : h}</span>)}</b><small><Isaret kim={g.kim} buyuk />{alt}{g.alt && g.tur !== 'yuzseksen' ? <em>{g.alt}</em> : null}</small></>}
      </div>}
    </div>
  );
}
export const SonucSeridi = ({ kim, baslik, metin }: { kim: Taraf | null; baslik: string; metin: string }) => <div className={`mc-sonuc ${kim ?? 'is-duyuru'}`} role="status"><i /><b>{baslik}</b><span>{metin}</span></div>;

/** Şans kartı resimleri: hepsi aynı çizgiden (kendi çizimimiz) */
const CIZIM: Record<string, ReactNode> = {
  zarf: <><rect x="10" y="20" width="44" height="28" rx="3" /><path d="m10 23 22 16 22-16M20 14h24" /></>, sis: <path d="M8 24h30a7 7 0 1 0-7-7M6 33h46M14 42h40M8 51h28" />, muhur: <><path d="M22 34c0-6 4-8 4-14a6 6 0 0 1 12 0c0 6 4 8 4 14z" /><path d="M16 34h32v9H16zM12 51h40" /></>,
  ruzgar: <path d="M6 26h34a7 7 0 1 0-7-7M6 35h44a7 7 0 1 1-7 7M6 44h22" />, tapu: <><path d="M14 10h28l8 8v36H14z" /><path d="M42 10v8h8M21 24h18M21 31h22M21 38h12" /><circle cx="42" cy="45" r="5" /></>, fes: <><path d="m18 44 4-24h20l4 24z" /><path d="M32 20v-7M32 13c10 0 16 4 16 16v6M14 50h36" /></>,
  gise: <><rect x="12" y="12" width="40" height="40" rx="3" /><path d="M12 24h40M22 36h20M27 24v12M37 24v12" /></>, anahtar: <><circle cx="21" cy="25" r="10" /><path d="m28 32 22 22M43 47l6-6M37 41l5-5" /></>, kat: <><path d="M16 54V26h24v28M24 26V14h24v40M10 54h44" /><path d="M22 34h4M30 34h4M22 43h4M30 43h4M31 20h4M40 20h4M44 30h0M44 40h0" /></>,
  cay: <><path d="M24 16c0 8 3 9 3 14 0 5-5 6-5 13 0 5 4 7 10 7s10-2 10-7c0-7-5-8-5-13 0-5 3-6 3-14z" /><path d="M14 54h36M25 26h14" /></>, kup: <><path d="M24 12h16M26 12c0 6-12 10-12 24 0 11 8 18 18 18s18-7 18-18c0-14-12-18-12-24" /><path d="M16 30h32M16 40h32" /></>, marti: <path d="M6 22c10-6 18-2 24 10 4-14 14-20 28-18M30 32c-4 8-2 14 6 18 8-1 12-6 12-12M44 38l6 2" />, ev: <><path d="m8 32 16-14 16 14M13 29v23h22V29M34 22l8-7 14 12M52 24v28H35" /><path d="M21 52V40h7v12" /></>,
};
export const KartYuzu = ({ kart, kim }: { kart: KartMetni; kim: Taraf }) => (
  <article className={`mc-kart ${kim}`} role="status"><header><span>Şans kartı</span><span><Isaret kim={kim} />{adi(kim)}</span></header><svg viewBox="0 0 64 64" aria-hidden="true">{CIZIM[kart.simge]}</svg><h3>{kart.ad}</h3><p className="mc-kart-soz">{kart.soz}</p><p className="mc-kart-ne">{kart.ne}</p></article>
);
