/**
 * İzleyici mesajları: şehrin göründüğü alanda, taraftarının elindeki bir semtin üstünden çıkan baloncuk; 5 saniye sonra dağılır; uzun mesaj okunacak kadar daha çok durur.
 * Aynı anda en çok 4; gerisi sırada bekler, 15 saniyeden eskisi atlanır. Sessizdir. Maç ekranı ve izleyici sayfası aynı bileşeni kullanır.
 */
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { type Mesaj, type MesajEki } from '../../ortak/istanbul/izleyici';
import './baloncuk.css';

export const BALON_SURE = 4800;
const boyu = (y: string) => [...y].length, /** 40 harften sonra her harf için biraz daha; en çok 9 saniye */ suresi = (y: string) => Math.min(9000, BALON_SURE + Math.max(0, boyu(y) - 40) * 50);
/** Bundan eskisi baloncuk olarak çıkmaz; mesaj zaten sohbette durur */
const BEKLEME = 15_000;
type Balon = { m: Mesaj; serit: number; x: number; y: number };
/** Mesajın numarasından sabit seçim: iki panelde aynı semtin üstünden çıksın */
export const balonSec = <T,>(l: readonly T[], no: number): T | null => (l.length ? l[(no * 7919) % l.length] : null);

/** yer: mesajın çıktığı nokta (alanın oranı, 0–1) · dur: kutlama ya da maç sonu, yenisi çıkmaz · sutun: yan yana kaç baloncuk · bas: solda boş bırakılan pay (maç başlığı) · onSus: yalnız oyuncuda */
export function Baloncuklar({ ek, yer, dur, sutun, bas = 0, az, onSus }: { ek: MesajEki | null; yer: (m: Mesaj) => { x: number; y: number }; dur: boolean; sutun: number; bas?: number; az: boolean; onSus?: (m: Mesaj) => void }) {
  const [l, setL] = useState<Balon[]>([]), [secili, setSecili] = useState<number | null>(null), sira = useRef<{ m: Mesaj; an: number }[]>([]), son = useRef<number | null>(null), [uyan, setUyan] = useState(0), kapali = !!ek?.kapali;
  useEffect(() => {
    if (!ek) return; const t = performance.now(), ilk = son.current === null, yeni = ek.l.filter((m) => m.no > (son.current ?? -1)); son.current = Math.max(son.current ?? 0, ...ek.l.map((m) => m.no)); if (!yeni.length) return;
    for (const m of yeni) if (!ilk || m.yas < 4000) sira.current.push({ m, an: t - m.yas }); setUyan((n) => n + 1);
  }, [ek]);
  useEffect(() => { if (!kapali) return; sira.current = []; setL([]); }, [kapali]);
  useEffect(() => {
    if (dur || kapali || !sira.current.length || l.length >= sutun) return;
    const t = performance.now(); sira.current = sira.current.filter((x) => t - x.an < BEKLEME); const x = sira.current[0]; if (!x || (l.length && (genis(x.m) || l.some((b) => genis(b.m))))) return; sira.current.shift();
    const p = yer(x.m), X = (i: number) => bas + ((i + 0.5) / sutun) * (1 - bas), bos = Array.from({ length: sutun }, (_, i) => i).filter((i) => !l.some((b) => b.serit === i)).sort((a, b) => Math.abs(X(a) - p.x) - Math.abs(X(b) - p.x));
    setL([...l, { m: x.m, serit: bos[0], x: p.x, y: p.y }]);
  }, [uyan, l, dur, kapali]); // eslint-disable-line react-hooks/exhaustive-deps
  /** dar alanda (telefon) uzun mesaj bütün genişliği alır, o sırada başkası çıkmaz */
  const genis = (m: Mesaj) => sutun <= 2 && boyu(m.y) > 50;
  const sil = (no: number) => setL((e) => e.filter((b) => b.m.no !== no));
  useEffect(() => { if (secili === null) return; const z = setTimeout(() => { sil(secili); setSecili(null); }, 6000); return () => clearTimeout(z); }, [secili]);
  if (!l.length) return null;
  return (
    <ul className={`bl${az ? ' is-az' : ''}`} aria-label="İzleyici mesajları">
      {l.map((b) => { const tek = genis(b.m), lx = bas + (tek ? 0.5 : (b.serit + 0.5) / sutun) * (1 - bas), ly = b.serit % 2 ? 0.52 : 0.4, ic = <><b>{b.m.ad}</b><span>{b.m.y}</span></>;
        return <li key={b.m.no} className={`${b.m.t}${boyu(b.m.y) > 50 ? ' is-uzun' : ''}${secili === b.m.no ? ' is-secili' : ''}`} style={{ left: `${lx * 100}%`, top: `${ly * 100}%`, '--ly': `${ly * 100}cqh`, '--en': `${(94 / (tek ? 1 : sutun)) * (1 - bas)}cqw`, '--dx': `${(b.x - lx) * 100}cqw`, '--dy': `${(b.y - ly) * 100}cqh`, '--sure': `${suresi(b.m.y)}ms` } as CSSProperties} onAnimationEnd={(e) => { if (e.target === e.currentTarget && e.animationName.startsWith('bl-yol')) sil(b.m.no); }}>
          {onSus ? <button type="button" className="bl-ic" aria-label={`${b.m.ad}: ${b.m.y}. Susturmak için dokun`} onClick={() => setSecili(secili === b.m.no ? null : b.m.no)}>{ic}</button> : <div className="bl-ic">{ic}</div>}
          {secili === b.m.no && onSus && <button type="button" className="bl-sus" onClick={() => { onSus(b.m); setSecili(null); setL((e) => e.filter((q) => q.m.n !== b.m.n)); sira.current = sira.current.filter((q) => q.m.n !== b.m.n); }}>Sustur</button>}
          <i aria-hidden="true" />
        </li>; })}
    </ul>
  );
}
