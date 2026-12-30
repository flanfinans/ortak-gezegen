/** Kameraların maç kaydı: maç sonunda ve "Kameralar" bölümünde. Yalnız iki oyuncuya görünür; sayıları cihazlar toplar, bu ekranın yaşadığı takılmalar ayrıca eklenir */
import { useEffect, useRef, useState } from 'react';
import { yerelBellek } from '../../kopru';
import { izlenenOku } from '../../kamera/istemci';
import type { Sor } from '../../kamera/istemci';
import { ROL_ADI } from '../../ortak/istanbul/kamera';
import { ozetOku, ozetSoz, type Izlenen, type KamOzet } from '../../ortak/istanbul/kamera-ozet';
import { adi } from '../arayuz/mantik';
import './kameralar.css';

const YER = 'ist-kam-ozet'; type Sakli = { b: number; suren: boolean; l: KamOzet[]; e: Record<string, Izlenen> };
const sakliOku = (): Sakli | null => { try { const s = JSON.parse(yerelBellek.oku(YER) ?? 'null') as Sakli | null; return s && Array.isArray(s.l) && s.l.length ? s : null; } catch { return null; } };
/** sor: oyuncunun kamera kapısı · bekle: ilk soru (ms); maç yeni bittiyse cihazlar son sayılarını birazdan yollar */
export function KameraOzeti({ sor, son = false }: { sor: Sor; /** maç yeni bitti */ son?: boolean }) {
  const [s, setS] = useState<Sakli | null>(() => (son ? null : sakliOku())), sorRef = useRef(sor); sorRef.current = sor;
  useEffect(() => {
    let bitti = false; const bak = async () => { const c = await sorRef.current({ is: 'ozet' }).catch(() => null), l = ozetOku(c?.oz?.l); if (bitti || !c?.oz || !l.length) return; const y = { b: c.oz.b, suren: c.oz.suren === true, l, e: izlenenOku() }; setS(y); if (!y.suren) yerelBellek.yaz(YER, JSON.stringify(y)); };
    const z = (son ? [1_200, 4_500, 12_000] : [0]).map((ms) => setTimeout(() => void bak(), ms)); return () => { bitti = true; z.forEach(clearTimeout); };
  }, [son]);
  if (!s) return null;
  return <div className="km-ozet"><h4>{s.suren ? 'Bu maçta kameralar' : son ? 'Kameralar' : 'Son maçta kameralar'}</h4><ul>{s.l.map((o, i) => { const [a, b] = ozetSoz(o, s.e[`${o.kim}.${o.rol}`]); return <li key={i}><b>{adi(o.kim)}, {ROL_ADI[o.rol].toLocaleLowerCase('tr-TR')} kamerası</b><span>{a}</span><small>{b}</small></li>; })}</ul></div>;
}
