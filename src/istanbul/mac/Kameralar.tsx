/** "Kameralar" bölümü: cihaz ekleme (karekod), görevini değiştirme, çıkarma, "aynı yerdeyiz". İki oyuncuya da aynı görünür. Maç ayarında ve maç ekranında durur. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { kopru } from '../../kopru';
import { KAM, ROL_ADI, type KamCihaz, type KamDurum, type KamIsleri, type KamRol } from '../../ortak/istanbul/kamera';
import type { EkCevap } from '../../ortak/istanbul/ek';
import type { Taraf } from '../../ortak/istanbul/kurallar';
import type { Sor } from '../../kamera/istemci';
import { adi } from '../arayuz/mantik';
import { ekIste } from './ekIste';
import { KameraOzeti } from './KameraOzeti';
import { Qr } from './Izleyici';
import './autodarts.css';
import './kameralar.css';

export const kameraVar = () => kopru.yetenek('kamera');
/** Oyuncunun kameraları izlemesi: süreli bileti veritabanından alır, süresi geçince bir kez yeniler */
export function oyuncuSor(): Sor {
  let bilet: Promise<string> | null = null; const al = () => (bilet ??= ekIste({ t: 'kam-bilet' }).then((c) => c.kod ?? '')).catch((e) => { bilet = null; throw e; });
  return async (v) => { const c = await kopru.istek('kamera', { ...v, b: await al() }); if (c.kod !== 401) return c; bilet = null; return kopru.istek('kamera', { ...v, b: await al() }); };
}
const once = (ms: number) => { const d = Math.floor(ms / 60_000); return d < 1 ? 'az önce kapandı' : d < 60 ? `${d} dakikadır kapalı` : d < 1440 ? `${Math.floor(d / 60)} saattir kapalı` : `${Math.floor(d / 1440)} gündür kapalı`; };
const gb = (b: number) => (b / 1e9).toLocaleString('tr-TR', { maximumFractionDigits: b < 10e9 ? 1 : 0 });
type Hal = { d: KamDurum; /** sunucu saati eksi bu cihazınki */ kay: number };

export function Kameralar({ ben, onYenile }: { ben: Taraf; /** maç ekranında: takılan ya da bozuk görüntüyü elle onar */ onYenile?: () => void }) {
  const [h, setH] = useState<Hal | null>(null), [mesgul, setMesgul] = useState(false), [hata, setHata] = useState(''), [sil, setSil] = useState(0), [ekle, setEkle] = useState<{ kim: Taraf; rol: KamRol } | null>(null), [kod, setKod] = useState<{ kod: string; adres: string; n: number } | null>(null), [not, setNot] = useState(''), sag = useRef(true);
  /** kendi telefonlarımdan ön ve arka kamerası olanlar · çevrilmesini beklediğim */
  const [ciftler, setCiftler] = useState<{ id: number; yon: 'on' | 'arka' }[]>([]), [donen, setDonen] = useState(0), kamSor = useRef<Sor | null>(null), kamera: Sor = (v) => (kamSor.current ??= oyuncuSor())(v);
  const al = useCallback((c: EkCevap) => { if (sag.current && c.kam) setH({ d: c.kam, kay: c.simdi - Date.now() }); return c; }, []), sor = useCallback(() => void ekIste({ t: 'kam-bak' }).then(al).catch(() => null), [al]);
  useEffect(() => { sag.current = true; sor(); const z = setInterval(() => { if (!document.hidden) sor(); }, 4000); return () => { sag.current = false; clearInterval(z); }; }, [sor]);
  const yap = async (i: KamIsleri) => { setMesgul(true); setHata(''); try { al(await ekIste(i)); sor(); } catch (e) { setHata((e as Error).message || 'Olmadı, tekrar dene.'); } finally { setMesgul(false); } };
  const kul = h?.d.kul ?? 0, l = h?.d.l ?? [], simdi = Date.now() + (h?.kay ?? 0), acik = (k: KamCihaz) => simdi - k.son < KAM.sessiz;
  const cihazVar = l.length > 0; useEffect(() => { if (!cihazVar) return; const bak = () => void kamera({ is: 'bak' }).then((c) => { if (sag.current) setCiftler(c.c ?? []); }).catch(() => null); bak(); const z = setInterval(() => { if (!document.hidden) bak(); }, 4000); return () => clearInterval(z); }, [cihazVar]);
  const cevir = async (id: number, yon: 'on' | 'arka') => {
    setDonen(id); setHata('');
    try { const c = await kamera({ is: 'cevir', id, yon }); if (c.kod !== 200) throw new Error(c.hata || 'Olmadı, tekrar dene.'); for (let i = 0; ; i++) { await new Promise((r) => setTimeout(r, 600)); if (!sag.current) return; const y = (await kamera({ is: 'bak' }).catch(() => null))?.c; if (y) setCiftler(y); if (y?.some((x) => x.id === id && x.yon === yon)) return; if (i > 14) throw new Error('Kamera çevrilemedi. Cihazda kamera sayfası açık mı?'); } }
    catch (e) { if (sag.current) setHata((e as Error).message); } finally { if (sag.current) setDonen(0); }
  };
  // karekodu okutan cihaz listeye düşünce kod kapanır
  useEffect(() => { if (kod && l.length > kod.n) { setKod(null); setEkle(null); setNot('Kamera eklendi.'); } }, [l.length, kod]);
  const kodAl = async (ac: boolean) => {
    if (!ekle) return; setMesgul(true); setHata(''); setNot('');
    try { const adres = (await oyuncuSor()({ is: 'bak' })).adres; if (!adres) throw new Error('Kamera sunucusuna ulaşılamadı.'); const c = await ekIste({ t: 'kam-ekle', ...ekle }); if (!c.kod) throw new Error('Kod alınamadı, tekrar dene.'); if (ac) { await kopru.istek('kamera-ac', { kod: c.kod }); setEkle(null); } else setKod({ kod: c.kod, adres, n: l.length }); }
    catch (e) { setHata((e as Error).message || 'Olmadı, tekrar dene.'); } finally { setMesgul(false); }
  };
  const yeniEkle = () => { setNot(''); setKod(null); setEkle({ kim: ben, rol: l.some((k) => k.kim === ben && k.rol === 'oyuncu') ? 'tahta' : 'oyuncu' }); };
  return (
    <section className="ad-ayar km-ayar" aria-label="Kameralar">
      <h3>Kameralar</h3>
      {hata && <p className="ist-hata" role="alert">{hata}</p>}
      {!l.length ? <p className="ist-aciklama">{h ? 'Kamera yok. Eklersen maç başlayınca görüntü kendiliğinden gelir; eklemezsen maç bugünkü gibi oynanır.' : 'Bakılıyor'}</p>
        : <ul className="ist-liste">{l.map((k) => { const c = acik(k) ? ciftler.find((x) => x.id === k.id) : undefined; return <li key={k.id} className="km-cihaz"><span className="ist-satir-ad"><b>{k.ad || 'Kamera'}</b><small className={acik(k) ? 'is-acik' : ''}>{acik(k) ? `Açık, hazır${c ? c.yon === 'on' ? ', ön kamera' : ', arka kamera' : ''}` : k.son ? once(simdi - k.son) : 'Daha açılmadı'}</small></span>
          <select aria-label={`${k.ad}: görevi`} value={`${k.kim}.${k.rol}`} disabled={mesgul} onChange={(e) => { const [kim, rol] = e.target.value.split('.') as [Taraf, KamRol]; void yap({ t: 'kam-gorev', id: k.id, kim, rol }); }}>{(['ferhat', 'volkan'] as Taraf[]).flatMap((t) => (['oyuncu', 'tahta'] as KamRol[]).map((r) => <option key={`${t}.${r}`} value={`${t}.${r}`}>{adi(t)}, {ROL_ADI[r].toLocaleLowerCase('tr-TR')}</option>))}</select>
          {c && <button type="button" className="ist-dugme" disabled={!!donen} title="Ön ve arka kamera arasında geçer" onClick={() => void cevir(k.id, c.yon === 'on' ? 'arka' : 'on')}>{donen === k.id ? 'Çevriliyor' : 'Çevir'}</button>}
          {sil === k.id ? <button type="button" className="ist-dugme is-ana" disabled={mesgul} onClick={() => { setSil(0); void yap({ t: 'kam-kaldir', id: k.id }); }}>Evet, çıkar</button> : <button type="button" className="ist-dugme" onClick={() => setSil(k.id)}>Çıkar</button>}</li>; })}</ul>}
      {kul >= KAM.uyari ? <p className="ist-hata" role="alert">{kul >= KAM.dur ? `Kameralar durdu: son 31 günde yaklaşık ${gb(kul)} GB görüntü gitti, ücretsiz sınır ${gb(KAM.hak)} GB. Maç kamerasız sürer.` : `Görüntü sınırına yaklaşıldı: son 31 günde yaklaşık ${gb(kul)} GB gitti. ${gb(KAM.dur)} GB olunca kameralar kendiliğinden durur, maç sürer.`}</p>
        : l.length > 0 && <p className="ist-aciklama">Son 31 günde yaklaşık {gb(kul)} GB görüntü gitti. Ücretsiz sınır ayda {gb(KAM.hak)} GB.</p>}
      {cihazVar && <KameraOzeti sor={kamera} />}
      {not && !ekle && <p className="ist-aciklama" role="status">{not}</p>}
      {kod ? <div className="km-kod"><Qr metin={`${kod.adres}/izle/kamera#${kod.kod}`} ad="Kamera ekleme kodu" /><div><p>Kamera olacak telefonun kamerasıyla okut, sonra “Kamerayı aç”a dokun.</p><p className="ist-aciklama">15 dakika geçerli, tek cihaz içindir.</p><button type="button" className="ist-dugme" onClick={() => { setKod(null); setEkle(null); }}>Vazgeç</button></div></div>
        : ekle ? <div className="km-ekle">
          <div className="km-sec" role="group" aria-label="Kimin kamerası">{(['ferhat', 'volkan'] as Taraf[]).map((t) => <button key={t} type="button" className="ist-dugme" aria-pressed={ekle.kim === t} onClick={() => setEkle({ ...ekle, kim: t })}>{adi(t)}</button>)}</div>
          <div className="km-sec" role="group" aria-label="Ne çekecek">{(['oyuncu', 'tahta'] as KamRol[]).map((r) => <button key={r} type="button" className="ist-dugme" aria-pressed={ekle.rol === r} onClick={() => setEkle({ ...ekle, rol: r })}>{r === 'oyuncu' ? 'Oyuncuyu çeksin' : 'Tahtayı çeksin'}</button>)}</div>
          <p className="ad-dugmeler"><button type="button" className="ist-dugme is-ana" disabled={mesgul} onClick={() => void kodAl(false)}>Telefon için karekod</button><button type="button" className="ist-dugme" disabled={mesgul} onClick={() => void kodAl(true)}>Bu cihazda aç</button><button type="button" className="ist-dugme" onClick={() => setEkle(null)}>Vazgeç</button></p></div>
        : <p className="ad-dugmeler"><button type="button" className="ist-dugme" disabled={!h || mesgul} onClick={yeniEkle}>Kamera ekle</button>{l.length > 0 && kopru.yetenek('kamera-ic') && <button type="button" className="ist-dugme" onClick={() => { setHata(''); setNot(''); kopru.istek('kamera-ac', {}).catch((e: Error) => setHata(e.message || 'Olmadı, tekrar dene.')); }}>Bu cihazın kamerası</button>}{l.length > 0 && onYenile && <button type="button" className="ist-dugme" title="Takılan ya da bozuk görüntüyü onarır; maç durmaz" onClick={() => { onYenile(); setNot('Görüntü yenileniyor.'); }}>Görüntüyü yenile</button>}</p>}
      {l.length > 0 && <button type="button" className="ist-satir ad-anahtar" role="switch" aria-checked={h!.d.ayni} disabled={mesgul} onClick={() => void yap({ t: 'kam-yer', ayni: !h!.d.ayni })}><span className="ist-satir-ad"><b>Aynı yerdeyiz</b><small>Açıkken kameralar iki oyuncu için de geçerli olur.</small></span><i /></button>}
    </section>);
}
