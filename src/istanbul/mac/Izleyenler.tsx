/** Kim izliyor: maç ekranındaki sayı, liste, "geldi / çıktı" yazısı ve maç sonu özeti. Yalnız iki oyuncunun ekranında çizilir. */
import { useEffect, useRef, useState } from 'react';
import { yerelBellek } from '../../kopru';
import { GelenGidenIzci, gelenGidenYazi, type GelenGiden, type Izleyen, type IzleyenKisi, type Sayi } from '../../ortak/istanbul/izleyici';
import type { Taraf } from '../../ortak/istanbul/kurallar';
import { Isaret } from '../arayuz/parca';

const saat = (ms: number) => new Date(ms).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
export const izleyenSayisi = (z: Izleyen) => z.bakan + z.kisiler.filter((k) => k.burada).length;
export const GELEN_YEREL = 'ist-gelen';

/** Leg skorunun altında: taraftarlar ve o an izleyenler. Televizyonda yalnız yazı, öbür ekranlarda listeyi açar */
export function IzleyenSatiri({ sayi, z, onAc }: { sayi: Sayi; z: Izleyen | null; onAc?: () => void }) {
  const n = z ? izleyenSayisi(z) : 0, taraftar = sayi.ferhat + sayi.volkan; if (!taraftar && !z?.toplam) return null;
  const ic = <>{taraftar > 0 && (['ferhat', 'volkan'] as Taraf[]).map((t) => <span key={t}><Isaret kim={t} />{sayi[t]}</span>)}{z ? <span className={n ? 'iz-nokta' : 'iz-nokta is-yok'}>{n} izliyor</span> : <small>taraftar</small>}</>;
  return onAc ? <button type="button" className="iz-tribun" aria-label={`${n} kişi izliyor, listeyi aç`} onClick={onAc}>{ic}</button> : <p className="iz-tribun">{ic}</p>;
}

const Kisi = ({ k, onSus }: { k: IzleyenKisi; onSus?: (n: number, dur: boolean) => void }) => <li className={k.burada ? '' : 'is-cikti'}><Isaret kim={k.taraf} /><b>{k.ad}</b><span className={k.burada ? 'iz-nokta' : ''}>{k.burada ? 'izliyor' : `çıktı · ${saat(k.son)}`}</span>{onSus ? <button type="button" aria-label={`${k.ad}: ${k.sus ? 'sesini aç' : 'sustur'}`} onClick={() => onSus(k.n, !k.sus)}>{k.sus ? 'Sesini aç' : 'Sustur'}</button> : <small>geldi {saat(k.geldi)}</small>}</li>;
export function IzleyenListesi({ z, yazi, onYazi, mesajKapali, onMesaj }: { z: Izleyen; yazi: boolean; onYazi: (v: boolean) => void; /** undefined: veritabanı mesajları bilmiyor */ mesajKapali?: boolean; onMesaj: (n: number | null, dur: boolean) => void }) {
  const b = z.kisiler.filter((k) => k.burada).sort((p, q) => p.geldi - q.geldi), c = z.kisiler.filter((k) => !k.burada).sort((p, q) => q.son - p.son);
  return (
    <section className="iz-liste" aria-label="Kim izliyor">
      <h4>{izleyenSayisi(z)} kişi izliyor</h4>
      {b.length + c.length > 0 && <ul>{[...b, ...c].map((k) => <Kisi key={k.n} k={k} onSus={mesajKapali === undefined ? undefined : onMesaj} />)}</ul>}
      {z.bakan > 0 && <p>{b.length ? `${z.bakan} kişi daha bakıyor` : `${z.bakan} kişi bakıyor`}, adını yazmadı.</p>}
      {!z.toplam && <p>Henüz kimse açmadı.</p>}
      <label><input type="checkbox" checked={yazi} onChange={(e) => onYazi(e.target.checked)} />Gelen ve çıkanı ekranda yaz</label>
      {mesajKapali !== undefined && <button type="button" className="iz-mesaj-kapat" aria-pressed={mesajKapali} onClick={() => onMesaj(null, !mesajKapali)}>{mesajKapali ? 'Mesajları aç' : 'Mesajları kapat'}</button>}
    </section>
  );
}
export const gelenYaziOku = () => yerelBellek.oku(GELEN_YEREL) !== '0';
export const gelenYaziSec = (v: boolean) => yerelBellek.yaz(GELEN_YEREL, v ? null : '0');

/** "Ada izlemeye geldi": ekranın kenarında, tek satır. dur: atış, kutlama ya da düello varken sırada bekler */
export function GelenGidenYazisi({ z, acik, dur, onGeldi }: { z: Izleyen | null; acik: boolean; dur: boolean; /** biri ilk kez girdi (kopup dönen sayılmaz) */ onGeldi?: () => void }) {
  const izci = useRef(new GelenGidenIzci()), sira = useRef<GelenGiden>({ geldi: [], dondu: [], cikti: [] }), [, ciz] = useState(0), [su, setSu] = useState<{ no: number; yazi: string } | null>(null), no = useRef(0);
  useEffect(() => { if (!z) return; const y = izci.current.bak(z), s = sira.current; for (const ad of y.cikti) { const i = s.geldi.indexOf(ad); if (i >= 0) s.geldi.splice(i, 1); else s.cikti.push(ad); } s.geldi.push(...y.geldi); s.dondu.push(...y.dondu); if (y.geldi.length) onGeldi?.(); if (y.geldi.length || y.dondu.length || y.cikti.length) ciz((n) => n + 1); }, [z]);
  useEffect(() => { if (!acik) { sira.current = { geldi: [], dondu: [], cikti: [] }; setSu(null); return; } if (su || dur) return; const s = sira.current, t = (['geldi', 'dondu', 'cikti'] as const).find((k) => s[k].length); if (!t) return; const l = s[t]; s[t] = []; setSu({ no: ++no.current, yazi: gelenGidenYazi(t, l) }); });
  useEffect(() => { if (!su) return; const t = setTimeout(() => setSu(null), 3600); return () => clearTimeout(t); }, [su]);
  return su && !dur ? <p className="iz-gelen" key={su.no} role="status">{su.yazi}</p> : null;
}
/** Maç sonu: kaç kişi izledi, en kalabalık an, sonuna kadar kalanlar */
export const IzleyenOzeti = ({ z }: { z: Izleyen }) => (z.toplam ? <p className="iz-ozet"><b>{z.toplam} kişi izledi.</b> En kalabalık anda {z.enCok} kişi vardı.{z.kaldi?.length ? ` Sonuna kadar kalanlar: ${z.kaldi.join(', ')}.` : ''}</p> : null);
