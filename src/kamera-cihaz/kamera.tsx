/** Kamera cihazının sayfası (/izle/kamera). Karekodla açılır, bir kez tanıtılır; sonra maçları bekler ve yayına kendiliğinden geçer. */
import { StrictMode, useEffect, useRef, useSyncExternalStore, type PointerEvent, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { KamRol } from '../ortak/istanbul/kamera';
import type { Taraf } from '../ortak/istanbul/kurallar';
import { algiVar } from './algilayici';
import { mTusu } from '../kamera/mTusu';
import { Cihaz, telefonMu, type Hal } from './cihaz';
import type { SesHali } from './ses';
import './kamera.css';

/** Oyuncunun sesi bu cihazdan gidiyor (ya da sessize alınmış): kapatılıp açılabilir */
const SESLI = (s: SesHali) => s.hal === 'acik' || s.hal === 'sessiz' || s.hal === 'bekliyor';
const cihaz = new Cihaz(); const AD: Record<Taraf, string> = { ferhat: 'Ferhat', volkan: 'Volkan' };
const useHal = () => useSyncExternalStore(cihaz.abone, cihaz.oku);
/** Oyunun içinde küçük duruyor: yalnız işaret görünür. Boyu panel verir (ev-sahibi/kopru-ev.ts) */
const dar = matchMedia('(max-height: 80px)'), useKucuk = () => useSyncExternalStore((f) => { dar.addEventListener('change', f); return () => dar.removeEventListener('change', f); }, () => cihaz.gomulu && dar.matches);
addEventListener('keydown', (e) => { const s = cihaz.oku().ses; if (mTusu(e) && SESLI(s)) cihaz.ses.sessiz(s.hal !== 'sessiz'); });
if (cihaz.gomulu) { document.documentElement.classList.add('is-ic'); addEventListener('keydown', (e) => { if (e.key === 'Escape') cihaz.soyle({ iste: 'kucuk' }); }); }

function Secenek<T extends string>({ ad, deger, secenekler, sec }: { ad: string; deger: T; secenekler: readonly (readonly [T, string])[]; sec: (v: T) => void }) {
  return <fieldset className="ka-sec"><legend>{ad}</legend><div>{secenekler.map(([v, y]) => <button key={v} type="button" aria-pressed={v === deger} onClick={() => { if (v !== deger) sec(v); }}>{y}</button>)}</div></fieldset>;
}

const SES_ADI: Record<SesHali['hal'], string> = { kapali: 'Mikrofon hazır', acik: 'Sesin yayında', sessiz: 'Sesin kapalı', bekliyor: 'Ses bağlanıyor', yedek: 'Ses başka cihazdan alınıyor', yok: 'Mikrofon yok', izin: 'Mikrofon izni verilmemiş' };
/** Durum yazısı; "YAYINDA" yalnız görüntü gerçekten gidiyorken görünür */
function durumYaz(h: Hal): { sinif: string; ad: string; alt: string } {
  if (h.durdurdu) return { sinif: 'is-durdu', ad: 'Durduruldu', alt: 'Görüntü ve ses gitmiyor. Devam et dersen yeniden başlar.' };
  if (h.baglantiYok) return { sinif: 'is-kopuk', ad: 'Bağlantı yok', alt: 'İnternet gelince kendiliğinden devam eder.' };
  if (h.mac && h.sinir) return { sinif: 'is-durdu', ad: 'Aylık sınır doldu', alt: 'Görüntü gitmiyor, maç kamerasız sürer. Eski günler sayımdan düştükçe kendiliğinden açılır.' };
  if (h.yalnizSes) return h.ses.hal === 'acik' ? { sinif: 'is-yayin', ad: 'SES YAYINDA', alt: 'Bu cihaz yalnız mikrofon. Kamera takarsan kendiliğinden açılır.' } : { sinif: h.ses.hal === 'sessiz' ? 'is-durdu' : '', ad: h.ses.hal === 'sessiz' ? 'Sesin kapalı' : h.mac ? SES_ADI[h.ses.hal] : 'Beklemede', alt: h.mac ? 'Bu cihaz yalnız mikrofon.' : 'Maç başlayınca ses kendiliğinden açılır.' };
  if (h.yayinda) return { sinif: 'is-yayin', ad: 'YAYINDA', alt: `${h.izleyen ? `${h.izleyen} ekran izliyor` : 'Şu an izleyen yok'}${h.sira ? '' : ' · sıra öbür oyuncuda'}` };
  if (h.mac && h.baska) return { sinif: '', ad: 'Yedekte', alt: 'Bu görevi başka bir kamera yapıyor. O koparsa bu devreye girer.' };
  if (h.mac) return { sinif: 'is-kopuk', ad: 'Bağlanıyor', alt: 'Yayın birazdan başlar.' };
  return { sinif: '', ad: 'Beklemede', alt: h.dinleniyor ? 'Kamera dinleniyor. Maç başlayınca kendiliğinden açılır.' : 'Maç başlayınca yayın kendiliğinden başlar.' };
}

/** Mikrofonun giriş seviyesi */
const Seviye = ({ n }: { n: number }) => <span className="ka-seviye" aria-hidden="true">{[1, 2, 3, 4, 5, 6, 7, 8].map((i) => <i key={i} className={i <= n ? 'is-dolu' : ''} />)}</span>;
/** Sesin yayında mı, giriş seviyesi, sessize alma; karşı oyuncunun sesi buradan çalsın mı */
function SesBolumu({ h }: { h: Hal }) {
  const s = h.ses, kapali = s.hal === 'sessiz';
  return <section className={`ka-ses is-${s.hal}`} aria-label="Ses">
    <p role="status"><b>{SES_ADI[s.hal]}</b>{s.mikrofon && <small>{s.mikrofon}</small>}{s.hal === 'acik' && <Seviye n={s.seviye} />}</p>
    {SESLI(s) && <button type="button" className={kapali ? 'is-ana' : ''} title="M" onClick={() => cihaz.ses.sessiz(!kapali)}>{kapali ? 'Sesini aç' : 'Sesini kapat'}</button>}
    {s.hal === 'izin' && <button type="button" onClick={() => cihaz.ses.mikAc()}>Mikrofonu aç</button>}
    {s.engel && <button type="button" className="is-ana is-genis" onClick={() => cihaz.ses.calAc()}>Karşı oyuncunun sesini aç</button>}
    <label className="ka-tik"><input type="checkbox" checked={s.burada} onChange={(e) => cihaz.ses.buradaKoy(e.target.checked)} /><span>Karşı oyuncunun sesi bu cihazdan çalsın</span></label>
  </section>;
}

/** Oyunun içindeki küçük işaret. Kamera açıkken ya da yayındayken hep görünür; dokununca pencere büyür, izin bekliyorsa doğrudan ister */
function Isaret({ h }: { h: Hal }) {
  const izin = h.sayfa === 'dokun', d = durumYaz(h), ad = izin ? 'Kamerayı aç' : h.hata ? 'Kamera yok' : h.mac || h.durdurdu ? d.ad : 'Kamera açık';
  return <><button type="button" className={`ka-isaret ${izin ? 'is-izin' : h.hata ? 'is-kopuk' : d.sinif}`} disabled={h.mesgul} aria-label={`${ad}. Kamera ayarını aç`} title={h.ses.hal === 'acik' || h.ses.hal === 'sessiz' ? SES_ADI[h.ses.hal] : undefined} onClick={() => { if (izin) void cihaz.ac().then(() => { if (cihaz.oku().sayfa !== 'hazir') cihaz.soyle({ iste: 'buyuk' }); }); else cihaz.soyle({ iste: 'buyuk' }); }}>{h.yayinda && <i aria-hidden="true" />}{ad}{h.ses.hal === 'acik' && <Seviye n={h.ses.seviye} />}</button>
    {h.sayfa === 'hazir' && <div className="ka-gizli" aria-hidden="true"><Onizleme h={h} gizli /></div>}</>;
}

function Onizleme({ h, gizli }: { h: Hal; gizli?: boolean }) {
  const kap = useRef<HTMLDivElement>(null), kutu = useRef<HTMLDivElement>(null), video = cihaz.cekim.video;
  useEffect(() => { const k = kap.current!; k.prepend(video); void video.play().catch(() => null); return () => video.remove(); }, [video]);
  // Yayına giden yer çerçeveyle gösterilir
  useEffect(() => { let z = 0; const ciz = () => { z = requestAnimationFrame(ciz); const k = cihaz.cekim.kadraj, o = kutu.current, W = video.videoWidth, H = video.videoHeight; if (kap.current && W) { kap.current.style.aspectRatio = `${W} / ${H}`; kap.current.style.setProperty('--o', String(W / H)); } if (!o) return; o.hidden = !k || !W; if (k && W) Object.assign(o.style, { left: `${(k.x / W) * 100}%`, top: `${(k.y / H) * 100}%`, width: `${(k.s / W) * 100}%`, height: `${(k.s / H) * 100}%` }); }; ciz(); return () => cancelAnimationFrame(z); }, [video]);
  const oyuncu = h.rol === 'oyuncu', dokun = (e: PointerEvent<HTMLDivElement>) => { if (!oyuncu) return; const r = kap.current!.getBoundingClientRect(); cihaz.yerKoy([Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))]); };
  return <div className={`ka-goruntu ${h.yayinda ? 'is-yayin' : ''}`} ref={kap} onPointerUp={dokun}>
    <div className="ka-kadraj" ref={kutu} hidden />{h.cift && !gizli && <><span className="ka-taraf">{h.secim.yon === 'on' ? 'Ön kamera' : 'Arka kamera'}</span><button type="button" className="ka-cevir" aria-busy={h.ceviriyor} onPointerUp={(e) => e.stopPropagation()} onClick={() => void cihaz.cevir()}>{h.ceviriyor ? 'Çevriliyor' : 'Kamerayı çevir'}</button></>}{oyuncu && <i className="ka-yer" style={{ left: `${h.yer[0] * 100}%`, top: `${h.yer[1] * 100}%` }} aria-hidden="true" />}{h.dinleniyor && !h.ceviriyor && <p>Kamera dinleniyor</p>}
  </div>;
}

function Hazir({ h }: { h: Hal }) {
  const d = durumYaz(h), c = cihaz.cekim, tel = telefonMu(); useEffect(() => { document.title = h.yayinda ? '● YAYINDA' : 'Kamera · İstanbul'; }, [h.yayinda]);
  return <main className={`ka-sayfa ${h.kim}`}>
    <header className={`ka-durum ${d.sinif}`} role="status"><b>{h.yayinda && <i aria-hidden="true" />}{d.ad}</b><p>{d.alt}</p>{cihaz.gomulu && <button type="button" className="ka-tamam" onClick={() => cihaz.soyle({ iste: 'kucuk' })}>Tamam</button>}</header>
    {h.hata && <p className="ka-hata" role="alert">{h.hata}</p>}
    {h.not && <p className="ka-not" role="status">{h.not}</p>}
    {!h.yalnizSes && <Onizleme h={h} />}
    <SesBolumu h={h} />
    {h.rol === 'oyuncu' && !h.yalnizSes && <p className="ka-bilgi">{!algiVar() ? 'Kişi algılama bu panelde kurulu değil. Oyuncunun atış yaptığı yere dokun, o yerin çevresi yayınlanır.' : c.cihazTakibi ? 'Bu cihazın kendi takibi (Center Stage) açık; uygulamanın takibi karışmıyor.' : c.yuk >= 2 ? 'Cihaz zorlandığı için takip durdu, geniş görüntü gidiyor. Rahatlayınca geri açılır.' : !h.takip ? 'Takip kapalı. Oyuncunun atış yaptığı yere dokun, o yerin çevresi yayınlanır.' : 'Oyuncunun atış yaptığı yere dokun. En iyi görüntü için oyuncu ortada dursun.'}</p>}
    <section className="ka-ayar">
      <Secenek<Taraf> ad="Kimin kamerası" deger={h.kim} secenekler={[['ferhat', AD.ferhat], ['volkan', AD.volkan]]} sec={(v) => void cihaz.gorev(v, h.rol)} />
      <Secenek<KamRol> ad="Ne çekiyor" deger={h.rol} secenekler={[['oyuncu', 'Oyuncu'], ['tahta', 'Tahta']]} sec={(v) => void cihaz.gorev(h.kim, v)} />
      {!tel && h.aygitlar.length > 1 && <fieldset className="ka-sec is-aygit"><legend>Hangi kamera</legend><div>{h.aygitlar.map((a) => <button key={a.id} type="button" aria-pressed={a.id === h.secim.aygit} disabled={h.mesgul} onClick={() => void cihaz.kameraSec({ aygit: a.id })}>{a.ad}</button>)}</div></fieldset>}
      {tel && h.aygitlar.length > 2 && <label className="ka-liste"><span>Başka mercek</span><select value={h.secim.aygit ?? ''} onChange={(e) => void cihaz.kameraSec({ aygit: e.target.value })}>{!h.aygitlar.some((a) => a.id === h.secim.aygit) && <option value="">Seç</option>}{h.aygitlar.map((a) => <option key={a.id} value={a.id}>{a.ad}</option>)}</select></label>}
      {h.rol === 'oyuncu' && !h.yalnizSes && <label className="ka-tik"><input type="checkbox" checked={h.takip} onChange={(e) => void cihaz.takipKoy(e.target.checked)} /><span>Atan oyuncuyu takip et</span></label>}
    </section>
    <footer><button type="button" className={h.durdurdu ? 'is-ana' : ''} onClick={() => void cihaz.durdur(!h.durdurdu)}>{h.durdurdu ? 'Yayına devam et' : 'Yayını durdur'}</button><button type="button" onClick={() => { if (confirm('Bu cihaz kamera listesinden çıkarılsın mı?')) void cihaz.unut(); }}>Bu cihazı çıkar</button></footer>
    <p className="ka-bilgi">{cihaz.gomulu ? 'Kamera maç başlayınca kendiliğinden açılır, bitince kapanır. Oyundan çıkarsan yayın durur.' : h.ekranAcik ? 'Bu sayfa açık kaldıkça ekran kapanmaz.' : 'Ekranın kapanmasını tarayıcı engelleyemiyor; cihazın ayarından ekran kilidini kapat.'} Görüntü ve ses kaydedilmez.</p>
  </main>;
}

const Bos = ({ baslik, children }: { baslik: string; children: ReactNode }) => <main className="ka-bos"><h1>{baslik}</h1>{children}{cihaz.gomulu && <button type="button" onClick={() => cihaz.soyle({ iste: 'kucuk' })}>Kapat</button>}</main>;
function Sayfa() {
  const h = useHal(), kucuk = useKucuk(); useEffect(() => { void cihaz.basla(); }, []);
  const mac = h.sayfa === 'hazir' && h.mac, yok = h.sayfa === 'yok' || (h.sayfa === 'kod' && !cihaz.oto) || h.sayfa === 'baska-sekme', gor = h.sayfa === 'dokun' || (h.sayfa === 'hazir' && (h.yalnizSes ? h.mac : !h.dinleniyor || (h.mac && !h.baska) || !!h.hata));
  const kamera = h.sayfa === 'dokun' ? 'izin' : h.yalnizSes ? 'yok' : cihaz.cekim.akiyor ? 'acik' : h.hata ? 'yok' : 'bekliyor';
  useEffect(() => { if (h.sayfa !== 'acilis') cihaz.soyle({ hal: { gor, mac, yok, d: { kamera, yayin: h.yayinda, rol: h.rol, ses: h.ses.hal } } }); }, [h.sayfa === 'acilis', gor, mac, yok, kamera, h.yayinda, h.rol, h.ses.hal]); useEffect(() => { if (h.sayfa === 'hazir') cihaz.pencereKoy(!kucuk); }, [h.sayfa, kucuk]);
  if (kucuk) return h.sayfa === 'acilis' || h.sayfa === 'kod' || yok ? null : <Isaret h={h} />;
  const ac = <><button type="button" className="is-ana" disabled={h.mesgul} onClick={() => void cihaz.ac()}>{h.mesgul ? 'Açılıyor' : 'Kamerayı aç'}</button>{h.hata && <p className="ka-hata" role="alert">{h.hata}{cihaz.ayriSayfa && <> <a href={cihaz.ayriSayfa} target="_blank" rel="noopener" onClick={() => cihaz.soyle({ iste: 'kucuk' })}>Ayrı sayfada aç</a></>}</p>}</>;
  if (h.sayfa === 'acilis') return null; if (h.sayfa === 'hazir') return <Hazir h={h} />;
  if (h.sayfa === 'baska-sekme') return <Bos baslik="Kamera zaten açık"><p>Bu bilgisayarın iki kamerası da başka sekmelerde açık. Onlardan birini kullan.</p></Bos>;
  if (h.sayfa === 'yok') return <Bos baslik="Bu cihaz tanıtılmamış"><p>Maç ekranında Kameralar bölümünden “Kamera ekle”ye bas, çıkan karekodu bu cihazla okut.</p>{h.hata && <p className="ka-hata" role="alert">{h.hata}</p>}</Bos>;
  if (h.sayfa === 'kod') return <Bos baslik="Bu cihaz kamera olsun"><p>Tarayıcı kamera ve mikrofon için izin isteyecek. Görüntü ve ses kaydedilmez. Yayını yalnız maçın oyuncuları ve davetli seyircileri görür ve duyar.</p>{ac}</Bos>;
  return <Bos baslik={`${AD[h.kim]} · ${h.rol === 'tahta' ? 'tahta' : 'oyuncu'} kamerası`}><p>Kamera açılınca maçı bekler; maç başlayınca yayın kendiliğinden başlar.</p>{ac}</Bos>;
}
createRoot(document.getElementById('kok')!).render(<StrictMode><Sayfa /></StrictMode>);
