/** "Autodarts bağlantısı" ayarı: tek aç kapa, bağlı bilgisayarlar, hesap eşleştirmesi. İki oyuncuya da aynı görünür. */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { OtoDurum, OtoIsleri } from '../../ortak/istanbul/oto';
import { OTO } from '../../ortak/istanbul/oto';
import type { EkCevap } from '../../ortak/istanbul/ek';
import { adi } from '../arayuz/mantik';
import { autodartsAc, autodartsAcilir } from './AdSerit';
import { ekIste } from './ekIste';
import { EslemeSatiri, useEsleme } from './Esleme';
import { kopyala } from './kopyala';
import './autodarts.css';

type Hal = { o: OtoDurum; /** sunucu saati eksi bu cihazınki */ kay: number };
/** Bağlantının hali */
export function useOtoDurum(ms: number) {
  const [d, setD] = useState<Hal | null>(null), sag = useRef(true);
  const al = useCallback((c: EkCevap) => { if (sag.current && c.oto) setD({ o: c.oto, kay: c.simdi - Date.now() }); return c; }, []), sor = useCallback(() => void ekIste({ t: 'oto-bak' }).then(al).catch(() => null), [al]);
  useEffect(() => { sag.current = true; return () => { sag.current = false; }; }, []);
  useEffect(() => { sor(); const z = setInterval(() => { if (!document.hidden) sor(); }, ms); return () => clearInterval(z); }, [ms, sor]);
  return { d, sor, /** Autodarts sayfası bir bilgisayarda açık */ canli: !!d && Date.now() + d.kay - d.o.sayfa < OTO.sessiz };
}
const once = (ms: number) => { const d = Math.floor(ms / 60_000); return d < 2 ? 'şimdi açık' : d < 60 ? `${d} dakika önce` : d < 1440 ? `${Math.floor(d / 60)} saat önce` : `${Math.floor(d / 1440)} gün önce`; };

export function AutodartsAyar() {
  const { d, sor, canli } = useOtoDurum(4000), [mesgul, setMesgul] = useState(false), [hata, setHata] = useState(''), [kod, setKod] = useState(''), [kopya, setKopya] = useState(false), [sil, setSil] = useState(0), o = d?.o;
  const yap = async (i: OtoIsleri) => { setMesgul(true); setHata(''); try { const c = await ekIste(i); if (c.kod) { setKod(c.kod); setKopya(false); } sor(); } catch (e) { setHata((e as Error).message || 'Olmadı, tekrar dene.'); } finally { setMesgul(false); } };
  const es = useEsleme(4000);
  return (
    <section className="ad-ayar is-ust" aria-label="Autodarts bağlantısı">
      <h3>Autodarts bağlantısı</h3>
      {hata && <p className="ist-hata" role="alert">{hata}</p>}
      <button type="button" className="ist-satir ad-anahtar" role="switch" aria-checked={!!o?.acik} disabled={!o || mesgul} onClick={() => void yap({ t: 'oto-ac', acik: !o!.acik })}><span className="ist-satir-ad"><b>Skor Autodarts’tan gelsin</b><small>{!o ? 'Bakılıyor' : !o.acik ? 'Kapalı. Puan tuşla girilir.' : !o.baglar.length ? 'Daha bağlı bilgisayar yok. Bağlanana kadar puan tuşla girilir.' : canli ? 'Açık, Autodarts sayfası bağlı.' : 'Açık, Autodarts sayfası şu an kapalı.'}</small></span><i /></button>
      {!!o?.baglar.length && <ul className="ist-liste">{o.baglar.map((b) => <li key={b.id} className="ad-bag"><span className="ist-satir-ad"><b>{adi(b.kim)} bağladı</b><small>{b.son ? once(Date.now() + d!.kay - b.son) : 'Kod daha kullanılmadı'}</small></span>{sil === b.id ? <button type="button" className="ist-dugme is-ana" disabled={mesgul} onClick={() => { setSil(0); void yap({ t: 'oto-kaldir', id: b.id }); }}>Evet, kaldır</button> : <button type="button" className="ist-dugme" onClick={() => setSil(b.id)}>Kaldır</button>}</li>)}</ul>}
      {kod ? <div className="ad-kod"><p>Bu kodu eklentinin penceresine yapıştır. Bir kez görünür.</p><code>{kod}</code><button type="button" className="ist-dugme is-ana" onClick={() => setKopya(kopyala(kod))}>{kopya ? 'Kopyalandı' : 'Kodu kopyala'}</button></div>
        : <p className="ad-dugmeler"><button type="button" className={`ist-dugme${o?.acik && !o.baglar.length ? ' is-ana' : ''}`} disabled={!o || mesgul} onClick={() => void yap({ t: 'oto-bagla' })}>Bu bilgisayarı bağla</button>{autodartsAcilir() && !canli && <button type="button" className="ist-dugme" onClick={autodartsAc}>Autodarts’ı aç</button>}</p>}
      {es.kisi && es.yer && <><EslemeSatiri kisi={es.kisi} yer={es.yer} mesgul={es.mesgul} hata={es.hata} onDegistir={es.degistir} /><p className="ist-aciklama is-dar ad-kim">Değiştirince son setin puanları da öbür oyuncuya geçer. <button type="button" disabled={mesgul} onClick={() => void yap({ t: 'oto-kim-sil' })}>Hepsini unut, yeniden sor</button></p></>}
      {!es.yer && o?.sebep === 'baska' && <p className="ist-aciklama is-dar ad-kim">Autodarts’taki maç “bizim değil” diye işaretli. <button type="button" disabled={mesgul} onClick={() => void yap({ t: 'oto-kim-sil' })}>Yeniden sor</button></p>}
    </section>);
}
