/** Canlı maç başlamadan: kim başlıyor, skor nereden gelecek. Yeni seri açılacaksa dart kaydının istediği maç değeri. */
import { useMemo, useState, type ReactNode } from 'react';
import { DART_MAC_DEGERI, DART_UCRET_AZAMI, dartSerileriHesapla, dartSurenSeri } from '../../ortak/dart';
import { ORANLAR, type Taraf } from '../../ortak/istanbul/kurallar';
import { BASLANGIC_PUANI, type MacOlayi, type No } from '../../ortak/istanbul/mac';
import type { Oyun } from '../arayuz/oyun';
import { adi, semtBul } from '../arayuz/mantik';
import { Isaret, Panel } from '../arayuz/parca';
import type { MacAyari } from './CanliMac';
import { gorunenKaynaklar, type KaynakId } from './kaynak';
import { yerelBellek } from '../../kopru';

/** ortak: iki panelin ortak maçını başlatır (panel yapamıyorsa null) · suren: açık ortak maç */
export function Hazirlik({ oyun, yarim, ortak, suren: acikMac, onBasla, onSurdur, onKapat, children }: { oyun: Oyun; yarim: { ozet: string } | null; ortak: ((v: { ba: No; kip: 'telefon' | 'ekran'; u: number }) => Promise<void>) | null; suren: { ad: string; katil: () => void; izle: () => void } | null; onBasla: (l: MacOlayi[], a: MacAyari) => void; onSurdur: () => void; onKapat: () => void; children?: ReactNode }) {
  const suren = useMemo(() => dartSurenSeri(dartSerileriHesapla(oyun.seriler, oyun.maclar)), [oyun.seriler, oyun.maclar]), sonMac = oyun.maclar.filter((m) => !m.silindi).at(-1);
  const [bas, setBas] = useState<No>(() => (sonMac?.kazanan === adi('ferhat') ? 2 : 1)), [kaynak, setKaynak] = useState<KaynakId>('elle'), [ucret, setUcret] = useState(String(DART_MAC_DEGERI)), n = suren ? suren.macDegeri : /^\d{1,7}$/.test(ucret) ? Number(ucret) : NaN, tamam = n >= 1 && n <= DART_UCRET_AZAMI, du = oyun.durum.duello;
  const [herkes, setHerkes] = useState(() => !!ortak && yerelBellek.oku('ist-kip') !== 'tek'), [mesgul, setMesgul] = useState(false), [hata, setHata] = useState(''), kaynaklar = gorunenKaynaklar().filter((k) => !herkes || (k.id !== 'sim' && k.id !== 'oto-dene')), okur = kaynak === 'ekran';
  const kipSec = (h: boolean) => { setHerkes(h); yerelBellek.yaz('ist-kip', h ? null : 'tek'); if (h && (kaynak === 'sim' || kaynak === 'oto-dene')) setKaynak('elle'); };
  const basla = () => { if (!herkes || !ortak) { tekBasla(); return; } setMesgul(true); setHata(''); ortak({ ba: bas, kip: okur ? 'ekran' : 'telefon', u: n }).catch((e: Error) => { setHata(e.message || 'Maç başlatılamadı.'); setMesgul(false); }); };
  const tekBasla = () => onBasla([{ tur: 'mac-basladi', zaman: Date.now(), oyuncular: [ORANLAR.oyuncular.ferhat, ORANLAR.oyuncular.volkan], baslayan: bas, puan: BASLANGIC_PUANI }], { kaynak, ucret: n });
  if (acikMac) return (
    <Panel baslik="Canlı maç" ust={`${acikMac.ad} başlattı`} onKapat={onKapat} alt={<button type="button" className="ist-dugme is-ana is-genis" onClick={acikMac.katil}>Maça katıl</button>}>
      <p className="ist-aciklama">Maç sürüyor. Katılınca herkes kendi puanını kendi panelinden girer.</p><button type="button" className="ist-dugme" onClick={acikMac.izle}>Bu ekran yalnız izlesin</button>{children}
    </Panel>);
  return (
    <Panel baslik="Canlı maç" ust={suren ? `${suren.no}. seri, ${suren.skor1 + suren.skor2 + 1}. maç` : 'Yeni seri açılacak'} onKapat={onKapat} alt={<button type="button" className="ist-dugme is-ana is-genis" disabled={!tamam || mesgul} onClick={basla}>{mesgul ? 'Başlatılıyor' : 'Maçı başlat'}</button>}>
      {hata && <p className="ist-hata" role="alert">{hata}</p>}
      {yarim && <div className="ist-yarim"><p><b>Yarım maç var</b><span>{yarim.ozet}</span></p><button type="button" className="ist-dugme" onClick={onSurdur}>Sürdür</button></div>}
      <h3>İlk oyuna kim başlıyor?</h3>
      <div className="ist-sekmeler" role="tablist">{(['ferhat', 'volkan'] as Taraf[]).map((t, i) => <button key={t} type="button" role="tab" aria-selected={bas === i + 1} onClick={() => setBas((i + 1) as No)}><Isaret kim={t} />{adi(t)}</button>)}</div>
      {ortak && <><h3>Puanı kim girer?</h3><div className="ist-sekmeler" role="tablist"><button type="button" role="tab" aria-selected={herkes} onClick={() => kipSec(true)}>Herkes kendi telefonundan</button><button type="button" role="tab" aria-selected={!herkes} onClick={() => kipSec(false)}>Tek ekrandan</button></div>
        <p className="ist-aciklama is-dar">{okur ? (herkes ? 'İkinizin puanını da bu bilgisayar yazar, öbür panel canlı gösterir. Okuma koparsa herkes kendi turunu tuşla girer.' : 'İkinizin puanı da ekrandan okunur. Okuma koparsa bu ekrandan tuşla girilir.') : herkes ? 'Maç başlayınca öbür panelde “Maça katıl” çıkar. Herkes yalnız kendi turunu girer.' : 'İkinizin puanı da bu ekrandan girilir.'}</p></>}
      <h3>Skor kaynağı</h3>
      <ul className="ist-liste">{kaynaklar.map((k) => <li key={k.id}><button type="button" className="ist-satir" disabled={!k.acik} aria-pressed={kaynak === k.id} onClick={() => setKaynak(k.id)}><span className="ist-satir-ad"><b>{k.ad}</b><small>{k.aciklama}</small></span></button></li>)}</ul>
      {!suren && <label className="ist-ucret"><span>Dart kaydı için maç değeri (TL)</span><input inputMode="numeric" value={ucret} onChange={(e) => setUcret(e.target.value.replace(/\D/g, '').slice(0, 7))} /></label>}
      {du && <p className="ist-aciklama">Bu maç düello maçı: {semtBul(du.konan).ad} ve {semtBul(du.istenen).ad} ortada.</p>}
      {children}
      <p className="ist-aciklama">Klavyede tur puanını yaz: 60, 100, 140 kendiliğinden girer, küçük sayılarda Enter’a bas. Backspace geri alır, T televizyon modunu açar.</p>
    </Panel>
  );
}
