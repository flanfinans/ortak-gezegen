/**
 * Maçın sohbeti: seyirci mesajları maç ekranının kenarında kalır. Yeni mesaj uzaktan okunacak büyüklükte çıkar, sonra küçülüp
 * listede durur; yukarı kaydırınca maçın bütün mesajları okunur. Aynı liste maç geçmişinde de görünür.
 * Mesajlar iki yoldan gelir: canlı yayının cevabı (hemen) ve kalıcı kayıt (açılışta ve arada bir; istanbul-4.sql).
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { kopru } from '../../kopru';
import { EK_METNI, sohbetKat, type EkCevap, type EkIs, type SohbetMesaji } from '../../ortak/istanbul/ek';
import type { Izleyen, MesajEki, Sayi } from '../../ortak/istanbul/izleyici';
import { adi } from '../arayuz/mantik';
import { Ikon, Isaret } from '../arayuz/parca';
import { izleyenSayisi } from './Izleyenler';
import './sohbet.css';

/** Yeni mesaj bu kadar büyük durur (ms) */
export const BUYUK = 18_000;
/** Maça bağlı olmayan işler: panele yeni işlem eklenmesin diye canlı maçın yolundan gider */
let ekNo = 0; const cihaz = Array.from(crypto.getRandomValues(new Uint8Array(6)), (x) => (x % 36).toString(36)).join('');
export async function ekIste(o: EkIs): Promise<EkCevap> {
  const c = (await kopru.istek('canli-yaz', { mac: 1, n: 0, k: `ek${cihaz}.${++ekNo}`, o: o as never })) as unknown as EkCevap;
  if (!c?.ek) throw new Error('Ortak alan daha güncellenmedi.'); if (!c.ok) throw new Error(EK_METNI[c.neden ?? 'gecersiz']); return c;
}
const saat = (ms: number) => new Date(ms).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' });

export type SohbetHali = { l: SohbetMesaji[]; /** büyük duran yeni mesajlar */ yeni: ReadonlySet<number>; sil?: (no: number) => void; hata: string };
/** b: maçın başlangıcı (ms) · ek: canlı yayının cevabındaki son mesajlar · kalici: istanbul-4.sql var · skor: şu anki leg skoru */
export function useSohbet({ b, ek, kalici, acik, skor, simdi, onYeni }: { b: number; ek: MesajEki | null; kalici: boolean; acik: boolean; skor: [number, number]; simdi: () => number; onYeni?: () => void }): SohbetHali {
  const [l, setL] = useState<SohbetMesaji[]>([]), [yeni, setYeni] = useState<ReadonlySet<number>>(new Set()), [hata, setHata] = useState(''), lRef = useRef(l), silinen = useRef(new Set<number>()), gorulen = useRef<number | null>(null), skorRef = useRef(skor), a = useRef({ simdi, onYeni }); skorRef.current = skor; a.current = { simdi, onYeni };
  const koy = useCallback((y: SohbetMesaji[], sil: number[] = []) => {
    for (const n of sil) silinen.current.add(n); const e = lRef.current, z = sohbetKat(e, y.filter((m) => !silinen.current.has(m.no)), sil); if (JSON.stringify(z) === JSON.stringify(e)) return; lRef.current = z; setL(z);
    const t = a.current.simdi(), ilk = gorulen.current === null, taze = z.filter((m) => m.no > (gorulen.current ?? -1) && t - m.an < (ilk ? 6000 : 60_000)).map((m) => m.no); if (z.length) gorulen.current = Math.max(gorulen.current ?? 0, ...z.map((m) => m.no)); if (!taze.length) return;
    a.current.onYeni?.(); setYeni((q) => new Set([...q, ...taze])); setTimeout(() => setYeni((q) => new Set([...q].filter((n) => !taze.includes(n)))), BUYUK);
  }, []);
  useEffect(() => { lRef.current = []; silinen.current = new Set(); gorulen.current = null; setL([]); setYeni(new Set()); }, [b]);
  useEffect(() => { if (!acik || !ek || ek.kapali) return; const t = a.current.simdi(); koy(ek.l.map((m) => ({ no: m.no, ad: m.ad, t: m.t, y: m.y, an: lRef.current.find((x) => x.no === m.no)?.an ?? t - m.yas, l: m.yas < 8000 ? skorRef.current : null }))); }, [ek, acik, koy]);
  useEffect(() => {
    if (!acik || !kalici) return; let bitti = false; const oku = () => { if (document.visibilityState !== 'visible') return; ekIste({ t: 'sohbet', b }).then((c) => { if (!bitti) koy(c.l ?? [], c.sil); }).catch(() => null); }; oku(); const z = setInterval(oku, 20_000); return () => { bitti = true; clearInterval(z); };
  }, [b, acik, kalici, koy]);
  const sil = useCallback((no: number) => { setHata(''); ekIste({ t: 'sohbet-sil', no }).then(() => koy([], [no])).catch((e: Error) => setHata(e.message)); }, [koy]);
  return { l, yeni, sil: kalici ? sil : undefined, hata };
}

/** Bir mesaj. Dokununca (yetkisi olanda) silme düğmesi açılır */
function Satir({ m, buyuk, secili, onSec, onSil }: { m: SohbetMesaji; buyuk?: boolean; secili: boolean; onSec?: () => void; onSil?: () => void }) {
  const ic = <><small><b>{m.ad}</b><time>{saat(m.an)}</time>{m.l && <i>{m.l[0]}–{m.l[1]}</i>}</small><span>{m.y}</span></>;
  return <li className={`${m.t}${buyuk ? ' is-buyuk' : ''}${secili ? ' is-secili' : ''}`}>{onSec ? <button type="button" className="sh-ic" aria-expanded={secili} aria-label={`${m.ad}, ${saat(m.an)}: ${m.y}`} onClick={onSec}>{ic}</button> : <div className="sh-ic">{ic}</div>}{secili && onSil && <button type="button" className="sh-sil" onClick={onSil}>Mesajı sil</button>}</li>;
}
/** Maç ekranının kenarındaki alan */
export function SohbetAlani({ h, izleyen, sayi, kapali, sesAcik, onSes, onListe }: { h: SohbetHali; izleyen: Izleyen | null; sayi: Sayi | null; /** oyuncular mesajları kapattı */ kapali: boolean; sesAcik: boolean; onSes: () => void; onListe?: () => void }) {
  const kutu = useRef<HTMLOListElement>(null), dipte = useRef(true), [secili, setSecili] = useState<number | null>(null), [asagida, setAsagida] = useState(0), n = izleyen ? izleyenSayisi(izleyen) : 0, son = h.l.at(-1)?.no ?? 0;
  const inDibe = () => { const k = kutu.current; if (k) k.scrollTop = k.scrollHeight; dipte.current = true; setAsagida(0); };
  useLayoutEffect(() => { if (dipte.current) inDibe(); else if (son) setAsagida((q) => q + 1); }, [son]); useLayoutEffect(() => { if (dipte.current) inDibe(); }, [h.yeni, secili]);
  useEffect(() => { const k = kutu.current; if (!k) return; const ro = new ResizeObserver(() => { if (dipte.current) k.scrollTop = k.scrollHeight; }); ro.observe(k); return () => ro.disconnect(); }, []);
  return (
    <aside className="sh" aria-label="Seyirci sohbeti">
      <header>{onListe ? <button type="button" className="sh-kim" onClick={onListe} aria-label={`${n} kişi izliyor, listeyi aç`}><i className={n ? 'is-var' : ''} />{n} izliyor</button> : <p className="sh-kim"><i className={n ? 'is-var' : ''} />{n} izliyor</p>}{sayi && sayi.ferhat + sayi.volkan > 0 && <p className="sh-tribun">{(['ferhat', 'volkan'] as const).map((t) => <span key={t} title={`${adi(t)} taraftarı`}><Isaret kim={t} />{sayi[t]}</span>)}</p>}
        <button type="button" className="sh-ses" aria-pressed={sesAcik} aria-label={sesAcik ? 'Sesleri kapat' : 'Sesleri aç'} title={sesAcik ? 'Sesleri kapat (S)' : 'Sesleri aç (S)'} onClick={onSes}><Ikon ad={sesAcik ? 'ses' : 'sessiz'} /></button></header>
      <ol ref={kutu} tabIndex={0} aria-live="polite" onScroll={(e) => { const k = e.currentTarget; dipte.current = k.scrollHeight - k.scrollTop - k.clientHeight < 24; if (dipte.current) setAsagida(0); }}>
        {!h.l.length && <li className="sh-bos">{kapali ? 'Mesajlar kapalı.' : 'Seyirci mesajları burada kalır.'}</li>}
        {h.l.map((m) => <Satir key={m.no} m={m} buyuk={h.yeni.has(m.no)} secili={secili === m.no} onSec={h.sil ? () => setSecili(secili === m.no ? null : m.no) : undefined} onSil={() => { setSecili(null); h.sil?.(m.no); }} />)}
      </ol>
      {asagida > 0 && <button type="button" className="sh-asagi" onClick={inDibe}>{asagida} yeni mesaj</button>}
      {h.hata && <p className="sh-hata" role="alert">{h.hata}</p>}
    </aside>);
}
/** Geçmişteki bir maçın sohbeti */
export function GecmisSohbet({ b }: { b: number }) {
  const [l, setL] = useState<SohbetMesaji[] | null>(null), [hata, setHata] = useState(''), [secili, setSecili] = useState<number | null>(null);
  useEffect(() => { let bitti = false; ekIste({ t: 'sohbet', b }).then((c) => { if (!bitti) setL(c.l ?? []); }).catch((e: Error) => { if (!bitti) setHata(e.message); }); return () => { bitti = true; }; }, [b]);
  const sil = (no: number) => { setSecili(null); ekIste({ t: 'sohbet-sil', no }).then(() => setL((q) => q && q.filter((m) => m.no !== no))).catch((e: Error) => setHata(e.message)); };
  return <div className="sh sh-gecmis">{hata && <p className="sh-hata" role="alert">{hata}</p>}{!l && !hata ? <p className="sh-bos">Yükleniyor</p> : l && !l.length ? <p className="sh-bos">Bu maçta mesaj yok.</p> : l && <ol>{l.map((m) => <Satir key={m.no} m={m} secili={secili === m.no} onSec={() => setSecili(secili === m.no ? null : m.no)} onSil={() => sil(m.no)} />)}</ol>}</div>;
}
