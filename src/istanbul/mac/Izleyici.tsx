/** Canlı maçın izleyicileri: davet (QR, bağlantı, iptal), canlı yayının gönderilmesi, tribün sayısı ve maç sonundaki adlar. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { kopru, yerelBellek } from '../../kopru';
import { SEMTLER, type Durum, type Taraf } from '../../ortak/istanbul/kurallar';
import { macPaketle, type MacOlayi } from '../../ortak/istanbul/mac';
import type { Adlar, Izleyen, Sayi, Yayin } from '../../ortak/istanbul/izleyici';
import { qrYolu } from '../../ortak/qr';
import { adi } from '../arayuz/mantik';
import { Isaret } from '../arayuz/parca';

const YEREL = 'ist-davet', ARALIK = 4000;
type Davet = { baglanti: string; kapanir: number };
export type Izleyiciler = { var: boolean; davet: Davet | null; sayi: Sayi; /** açık davetin izleyenleri (bu panel açmamış olsa da) ve bağlı olduğu maçın başlangıcı */ izleyen: Izleyen | null; b: number | null; /** ortak maç ekranı açıkken daveti öbür panel açmış olabilir */ dinle: (v: boolean) => void; adlar: Adlar; mesgul: boolean; not: string; ac: () => Promise<void>; iptal: () => Promise<void>; paylas: () => Promise<void>; yay: (y: Yayin) => void; /** maç kapandı: davet izleyicide 2 saat daha açık kalır, burada unutulur */ birak: () => void };
const BOS_SAYI: Sayi = { ferhat: 0, volkan: 0 }, BOS_AD: Adlar = { ferhat: [], volkan: [] };

/** İzleyicinin göreceği kayıt: skor, tur puanları, semtler kimde. Maç değeri ve başka hiçbir bilgi girmez */
export function yayinYap(l: readonly MacOlayi[], durum: Durum, ek: { ev?: string; /** istanbul-2.sql çalışmış */ yeni: boolean; y?: string; l?: Yayin['l'] }): Yayin | null {
  const p = macPaketle(l, { k: '', u: 0 }); if (!p) return null; const s = SEMTLER.map((x) => { const k = durum.semtler[x.id]; return k?.sahip === 'ferhat' ? 'f' : k?.sahip === 'volkan' ? 'v' : ek.yeni && k?.ferhat && k.volkan ? 'c' : '.'; }).join('');
  return { s: 1, b: p.b, z: Math.max(p.b, p.z), ad: p.ad, ba: p.ba, p: p.p, e: ek.yeni ? p.e : p.e.filter((x) => typeof x === 'number'), sahip: s, ...(ek.yeni && ek.y ? { y: ek.y } : {}), ...(ek.yeni && ek.l?.length ? { l: ek.l } : {}), ...(ek.ev ? { ev: ek.ev } : {}) };
}

export function useIzleyiciler(): Izleyiciler {
  const yetenek = kopru.yetenek('izleyici');
  const [davet, setDavet] = useState<Davet | null>(() => { try { const d = JSON.parse(yerelBellek.oku(YEREL) ?? 'null') as Davet | null; return d && d.kapanir > Date.now() && yetenek ? d : null; } catch { return null; } });
  const [sayi, setSayi] = useState(BOS_SAYI), [adlar, setAdlar] = useState(BOS_AD), [mesgul, setMesgul] = useState(false), [not, setNot] = useState(''), [izleyen, setIzleyen] = useState<Izleyen | null>(null), [b, setB] = useState<number | null>(null), [dinler, dinle] = useState(false), dinleRef = useRef(false); dinleRef.current = dinler;
  const son = useRef<Yayin | null>(null), yeni = useRef(false), suren = useRef(false), davetRef = useRef(davet); davetRef.current = davet;
  const sakla = (d: Davet | null) => { davetRef.current = d; setDavet(d); yerelBellek.yaz(YEREL, d ? JSON.stringify(d) : null); if (!d) bosalt(); };
  const bosalt = () => { setSayi((e) => (e.ferhat + e.volkan ? BOS_SAYI : e)); setAdlar((e) => (e.ferhat.length + e.volkan.length ? BOS_AD : e)); setIzleyen(null); setB(null); };
  const gonder = useCallback(async () => {
    if (suren.current || (!davetRef.current && !dinleRef.current)) return; suren.current = true; const d = davetRef.current;
    try { do { const y = d && yeni.current ? son.current : null; yeni.current = false; const c = await kopru.istek('izleyici-yay', y ? { yayin: y } : {}); if (davetRef.current !== d) break; if (!c.acik) { if (d) { sakla(null); setNot('Davet kapandı.'); } else bosalt(); break; } setIzleyen(c.izleyen ?? null); setB(c.b ?? null); setSayi((e) => (e.ferhat === c.sayi.ferhat && e.volkan === c.sayi.volkan ? e : c.sayi)); setAdlar((e) => (JSON.stringify(e) === JSON.stringify(c.adlar) ? e : c.adlar)); } while (d && yeni.current); }
    catch { yeni.current = !!son.current; /* bir sonraki turda yeniden denenir */ } finally { suren.current = false; }
  }, []);
  useEffect(() => { if (!davet && !dinler) return; void gonder(); const z = setInterval(() => void gonder(), davet ? ARALIK : ARALIK * 1.5); return () => clearInterval(z); }, [davet, dinler, gonder]);
  const yay = useCallback((y: Yayin) => { if (JSON.stringify(y) === JSON.stringify(son.current)) return; son.current = y; yeni.current = true; if (davetRef.current) void gonder(); }, [gonder]);
  const is = async (f: () => Promise<void>) => { if (mesgul) return; setMesgul(true); setNot(''); try { await f(); } catch (e) { setNot((e as Error).message || 'Olmadı, tekrar dene.'); } finally { setMesgul(false); } };
  const ac = () => is(async () => { const d = await kopru.istek('izleyici-davet', {}); yeni.current = !!son.current; sakla({ baglanti: d.baglanti, kapanir: d.kapanir }); });
  const iptal = () => is(async () => { await kopru.istek('izleyici-kapat', {}); sakla(null); setNot('Davet iptal edildi; bağlantı artık açılmaz.'); });
  const paylas = () => is(async () => { const c = await kopru.istek('izleyici-paylas', {}); setNot(c.yol === 'kopyalandi' ? 'Bağlantı kopyalandı.' : c.yol === 'olmadi' ? 'Kopyalanamadı; QR kodu okut.' : ''); });
  const birak = useCallback(() => { son.current = null; yeni.current = false; sakla(null); setNot(''); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return { var: yetenek, davet, sayi, izleyen, b, dinle, adlar, mesgul, not, ac, iptal, paylas, yay, birak };
}

const Qr = ({ metin }: { metin: string }) => { const q = useMemo(() => qrYolu(metin), [metin]); return <svg className="iz-qr" viewBox={`0 0 ${q.n} ${q.n}`} role="img" aria-label="İzleyici sayfasının QR kodu" shapeRendering="crispEdges"><rect width={q.n} height={q.n} fill="#fff" /><path d={q.yol} fill="#0b1118" /></svg>; };
const toplam = (s: Sayi) => s.ferhat + s.volkan;
export const Tribun = ({ sayi }: { sayi: Sayi }) => (toplam(sayi) ? <p className="iz-tribun">{(['ferhat', 'volkan'] as Taraf[]).map((t) => <span key={t}><Isaret kim={t} />{sayi[t]}</span>)}<small>taraftar</small></p> : null);

/** Davetin içi: hazırlık panelinde ve maç ekranında aynı */
export function IzleyiciDavet({ iz, kilit }: { iz: Izleyiciler; kilit?: boolean }) {
  if (!iz.var) return null;
  return (
    <div className="iz-davet">
      {iz.davet ? <><Qr metin={iz.davet.baglanti} /><div><p>Telefon kamerasıyla okutan, kayıt olmadan bu maçı izler. Bağlantı maçtan 2 saat sonra kapanır.</p>{toplam(iz.sayi) ? <Tribun sayi={iz.sayi} /> : <p><small>Henüz taraf seçen yok.</small></p>}<p className="iz-dugmeler"><button type="button" disabled={iz.mesgul} onClick={() => void iz.paylas()}>Bağlantıyı paylaş</button><button type="button" className="is-iptal" disabled={iz.mesgul} onClick={() => void iz.iptal()}>Daveti iptal et</button></p></div></>
        : <div><p>{kilit ? 'İlk leg bitti: yeni gelen izler ama taraf seçemez.' : 'Arkadaşların telefondan izler ve taraf seçer. Tuttukları taraf kazanırsa o tarafın bir semtine ev eklenir.'}</p><p className="iz-dugmeler"><button type="button" disabled={iz.mesgul} onClick={() => void iz.ac()}>{iz.mesgul ? 'Hazırlanıyor' : 'İzleyici davet et'}</button></p></div>}
      {iz.not && <p className="iz-not" role="status">{iz.not}</p>}
    </div>
  );
}
/** Kazanma ekranında taraftar adları: küçük harflerle, önce kazananın tribünü */
export function TaraftarAdlari({ adlar, kazanan }: { adlar: Adlar; kazanan: Taraf }) {
  const l = ([kazanan, kazanan === 'ferhat' ? 'volkan' : 'ferhat'] as Taraf[]).filter((t) => adlar[t].length); if (!l.length) return null;
  return <div className="mc-taraftar">{l.map((t) => <p key={t} className={t}><b><Isaret kim={t} />{adi(t)} tribünü</b>{adlar[t].join(', ')}</p>)}</div>;
}
