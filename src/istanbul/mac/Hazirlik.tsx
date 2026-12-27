/** Canlı maç başlamadan: kim başlıyor, skor nereden gelecek. Yeni seri açılacaksa dart kaydının istediği maç değeri. */
import { useMemo, useState, type ReactNode } from 'react';
import { DART_UCRET_AZAMI } from '../../ortak/dart';
import { ORANLAR, type Taraf } from '../../ortak/istanbul/kurallar';
import { BASLANGIC_PUANI, type MacOlayi, type No } from '../../ortak/istanbul/mac';
import type { Oyun } from '../arayuz/oyun';
import { adi } from '../arayuz/mantik';
import { Isaret, Panel } from '../arayuz/parca';
import type { MacAyari } from './CanliMac';
import { gorunenKaynaklar, type KaynakId } from './kaynak';
import { ayarSakla, siradakiSet, sonAyar } from './Baslat';

/** ortak: iki panelin ortak maçını başlatır (panel yapamıyorsa null) · suren: açık ortak maç */
export function Hazirlik({ oyun, yarim, ortak, oto, suren: acikMac, baglanti, onBasla, onSurdur, onKapat, children }: { oyun: Oyun; yarim: { ozet: string } | null; ortak: ((v: { ba: No; kaynak: KaynakId; herkes: boolean; u: number }) => Promise<void>) | null; /** Autodarts bağlantısı açık: kaynak sorulmaz */ oto?: boolean; suren: { ad: string; katil: () => void; izle: () => void } | null; onBasla: (l: MacOlayi[], a: MacAyari) => void; onSurdur: () => void; onKapat: () => void; /** Autodarts bağlantısı bölümü: skorun ana yolu, en üstte durur */ baglanti?: ReactNode; children?: ReactNode }) {
  const { seri, sabit, ba, tutar, no } = useMemo(() => siradakiSet(oyun), [oyun.seriler, oyun.maclar, oyun.durum]), suren = seri.suren, ilkAyar = useMemo(sonAyar, []);
  const [bas, setBas] = useState<No>(ba), [secilen, setKaynak] = useState<KaynakId>(ilkAyar.kaynak), oto_ = !!oto && !!ortak, kaynak: KaynakId = oto_ && secilen !== 'sim' && secilen !== 'oto-dene' ? 'autodarts' : secilen, [ucret, setUcret] = useState(String(tutar)), n = sabit ? sabit : /^\d{1,7}$/.test(ucret) ? Number(ucret) : NaN, tamam = n >= 1 && n <= DART_UCRET_AZAMI;
  const [herkes, setHerkes] = useState(ilkAyar.herkes), [mesgul, setMesgul] = useState(false), [hata, setHata] = useState(''), kaynaklar = gorunenKaynaklar(), okur = kaynak === 'ekran' || kaynak === 'autodarts';
  const deneme = kaynak === 'sim' || kaynak === 'oto-dene', basla = () => { if (!deneme) ayarSakla({ kaynak: secilen, herkes }); if (deneme || !ortak) { tekBasla(); return; } setMesgul(true); setHata(''); ortak({ ba: bas, kaynak, herkes, u: n }).catch((e: Error) => { setHata(e.message || 'Maç başlatılamadı.'); setMesgul(false); }); };
  const tekBasla = () => onBasla([{ tur: 'mac-basladi', zaman: Date.now(), oyuncular: [ORANLAR.oyuncular.ferhat, ORANLAR.oyuncular.volkan], baslayan: bas, puan: BASLANGIC_PUANI }], { kaynak, ucret: n });
  if (acikMac) return (
    <Panel baslik="Maç ayarı" ust={`${acikMac.ad} başlattı`} onKapat={onKapat} alt={<button type="button" className="ist-dugme is-ana is-genis" onClick={acikMac.katil}>Maça katıl</button>}>
      <p className="ist-aciklama">Maç sürüyor. Çıksanız da açık kalır; “Süren maç” düğmesinden dönersiniz.</p><button type="button" className="ist-dugme" onClick={acikMac.izle}>Bu ekran yalnız izlesin</button>{baglanti}{children}
    </Panel>);
  return (
    <Panel baslik="Maç ayarı" ust={suren || seri.bekleyen ? `${seri.siradakiNo}. seri, ${no}. set` : 'Yeni seri açılacak'} onKapat={onKapat} alt={<button type="button" className="ist-dugme is-ana is-genis" disabled={!tamam || mesgul} onClick={basla}>{mesgul ? 'Başlıyor' : 'Başlat'}</button>}>
      {hata && <p className="ist-hata" role="alert">{hata}</p>}
      {yarim && <div className="ist-yarim"><p><b>Yarım maç var</b><span>{yarim.ozet}</span></p><button type="button" className="ist-dugme" onClick={onSurdur}>Sürdür</button></div>}
      {baglanti}
      <h3>İlk oyuna kim başlıyor?</h3>
      <div className="ist-sekmeler" role="tablist">{(['ferhat', 'volkan'] as Taraf[]).map((t, i) => <button key={t} type="button" role="tab" aria-selected={bas === i + 1} onClick={() => setBas((i + 1) as No)}><Isaret kim={t} />{adi(t)}</button>)}</div>
      {ortak && <><h3>Puanı kim girer?</h3><div className="ist-sekmeler" role="tablist"><button type="button" role="tab" aria-selected={herkes} onClick={() => setHerkes(true)}>Herkes kendi telefonundan</button><button type="button" role="tab" aria-selected={!herkes} onClick={() => setHerkes(false)}>Tek ekrandan</button></div>
        <p className="ist-aciklama is-dar">{oto_ && okur ? 'Skor Autodarts’tan gelir. Bağlantı koparsa tuşla girilir, dönünce eksikler tamamlanır.' : okur ? (herkes ? 'İkinizin puanını da bu bilgisayar yazar, öbür panel canlı gösterir. Okuma koparsa herkes kendi turunu tuşla girer.' : 'İkinizin puanı da ekrandan okunur. Okuma koparsa bu ekrandan tuşla girilir.') : herkes ? 'Maç başlayınca öbür panelde “Süren maç” çıkar. Herkes yalnız kendi turunu girer.' : 'İkinizin puanı da bu ekrandan girilir, öbür panel canlı gösterir.'}</p></>}
      {(!oto_ || kaynaklar.some((k) => k.id === 'sim')) && <h3>Skor kaynağı</h3>}
      <ul className="ist-liste">{kaynaklar.filter((k) => k.id !== 'autodarts' && (!oto_ || k.id === 'sim' || k.id === 'oto-dene')).map((k) => <li key={k.id}><button type="button" className="ist-satir" disabled={!k.acik} aria-pressed={kaynak === k.id} onClick={() => setKaynak(k.id)}><span className="ist-satir-ad"><b>{k.ad}</b><small>{k.aciklama}</small></span></button></li>)}</ul>
      {!sabit && <label className="ist-ucret"><span>Dart kaydı için bir setin değeri (TL)</span><input inputMode="numeric" value={ucret} onChange={(e) => setUcret(e.target.value.replace(/\D/g, '').slice(0, 7))} /></label>}
      {children}
      <p className="ist-aciklama">Klavyede tur puanını yaz: 60, 100, 140 kendiliğinden girer, küçük sayılarda Enter’a bas. Backspace geri alır, T televizyon modunu açar.</p>
    </Panel>
  );
}
