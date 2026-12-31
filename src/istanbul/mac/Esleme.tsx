/**
 * "Autodarts: ferhatp = Ferhat, volkan = Volkan" satırı ve "Oyuncuları değiştir". İki panelde de aynı görünür; maçı hangi bilgisayarın
 * okuduğundan bağımsızdır, kendi sorar. Eşleme ortak alandadır (oto.ts), burada tahmin yapılmaz.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { OtoKisi } from '../../ortak/istanbul/autodarts';
import type { EkCevap } from '../../ortak/istanbul/ek';
import type { OtoIsleri, SoruYeri } from '../../ortak/istanbul/oto';
import { kimAdi } from './AdSerit';
import { ekIste } from './ekIste';
import './autodarts.css';

type Yer = [1 | 2, 1 | 2];
export type EslemeHali = { /** en az bir cevap geldi */ hazir: boolean; kisi: [OtoKisi, OtoKisi] | null; yer: Yer | null; /** Autodarts'taki maç bizim sete bağlandı ve bitmedi */ bagli: boolean; soru: { kisi: [OtoKisi, OtoKisi]; yer?: SoruYeri } | null; mesgul: boolean; hata: string; degistir: () => void; kimler: (n: [number, number]) => void };
const BOS = { hazir: false, kisi: null, yer: null, bagli: false, soru: null } as const;
/** ms: yoklama aralığı; 0 ise kapalı */
export function useEsleme(ms: number): EslemeHali {
  const [h, setH] = useState<Pick<EslemeHali, 'hazir' | 'kisi' | 'yer' | 'bagli' | 'soru'>>(BOS), [mesgul, setMesgul] = useState(false), [hata, setHata] = useState(''), ic = useRef<{ no: number; kisi: [OtoKisi, OtoKisi] | null; bit: boolean; sag: boolean }>({ no: -1, kisi: null, bit: false, sag: true });
  const al = useCallback((c: EkCevap) => {
    const o = c.oto, q = ic.current; if (!o || !q.sag) return; if (o.kare) { q.kisi = o.kare.kisi; q.bit = !!o.kare.bit; } else if (o.no !== q.no) q.kisi = null; q.no = o.no;
    const y = { hazir: true, kisi: o.yer ? q.kisi : null, yer: o.yer, bagli: !!o.yer && !!o.bag && !q.bit, soru: o.soru ? { kisi: o.soru, ...(o.soruYer ? { yer: o.soruYer } : {}) } : null }; setH((e) => (JSON.stringify(e) === JSON.stringify(y) ? e : y));
  }, []), sor = useCallback(() => ekIste({ t: 'oto-bak', no: ic.current.no }).then(al, () => undefined), [al]);
  useEffect(() => { const q = ic.current; q.sag = true; return () => { q.sag = false; }; }, []);
  useEffect(() => { if (!ms) { ic.current.no = -1; setH(BOS); return; } void sor(); const z = setInterval(() => { if (!document.hidden) void sor(); }, ms); return () => clearInterval(z); }, [ms, sor]);
  useEffect(() => { if (!hata) return; const z = setTimeout(() => setHata(''), 6000); return () => clearTimeout(z); }, [hata]);
  const yap = async (i: OtoIsleri) => { setMesgul(true); setHata(''); try { await ekIste(i); } catch (e) { setHata((e as Error).message || 'Olmadı, tekrar dene.'); } await sor(); setMesgul(false); };
  return { ...h, mesgul, hata, degistir: () => { if (h.kisi && h.yer && !mesgul) void yap({ t: 'oto-degistir', k: [h.kisi[0].k, h.kisi[1].k], n: [h.yer[1], h.yer[0]] }); }, kimler: (n) => { if (h.soru && !mesgul) void yap({ t: 'oto-kim', k: [h.soru.kisi[0].k, h.soru.kisi[1].k], n }); } };
}
/** Ferhat hep önce yazılır */
export function EslemeSatiri({ kisi, yer, mesgul, hata, onDegistir }: { kisi: [OtoKisi, OtoKisi]; yer: Yer; mesgul?: boolean; hata?: string; onDegistir: () => void }) {
  const s = yer[0] === 1 ? [0, 1] : [1, 0], ad = (i: number) => `${kisi[i].ad || 'adsız'} = ${kimAdi(yer[i])}`;
  return <span className="ad-es"><span>Autodarts: <strong>{ad(s[0])}</strong>, <strong>{ad(s[1])}</strong></span><button type="button" disabled={mesgul} onClick={onDegistir}>{mesgul ? 'Değişiyor' : 'Oyuncuları değiştir'}</button>{hata && <em role="alert">{hata}</em>}</span>;
}
