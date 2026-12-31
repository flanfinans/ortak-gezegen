/** Maç sonu: skor, karşılaştırma, şehirde olacaklar ve sonucun kayda yazılması (bir kez, onayla). */
import type { ReactNode } from 'react';
import { ORANLAR, type Taraf } from '../../ortak/istanbul/kurallar';
import { ortalama, yakIsareti, type Istatistik, type MacDurumu, type No } from '../../ortak/istanbul/mac';
import { adi, adina, adinin, para, semtBul, simgeBul } from '../arayuz/mantik';
import { ATIS_ADI } from '../arayuz/mantik';
import { ekli } from '../arayuz/ekler';
import { kartBul, kartSonucu } from '../arayuz/metin';
import { Isaret } from '../arayuz/parca';
import { RozetCizim, rozetTanim } from '../arayuz/rozet';
import { ondalik, type SonHesap } from './CanliMac';

const SATIR: [string, (i: Istatistik) => string][] = [
  ['Üç ok ortalaması', (i) => `${yakIsareti(i)}${ondalik(ortalama(i))}`], ['180', (i) => String(i.yuzSeksen)], ['140 ve üstü', (i) => String(i.yuzKirk)], ['100 ve üstü', (i) => String(i.yuz)], ['En yüksek bitiriş', (i) => (i.bitisler.length ? String(Math.max(...i.bitisler)) : '–')],
];
export function SonEkran({ d, kisi, canli, kayit, yazilir, izle, geriOlur, deneme, izleyen, esleme, kamera, kayda, onKaydet, onDokumsuz, onGeri, onCik, onAna }: { d: MacDurumu; kisi: [Taraf, Taraf]; canli: SonHesap | null; kayit: { d: string; m?: string }; yazilir: boolean; /** yalnız izleyen ekran */ izle: boolean; /** son tur buradan geri alınabilir */ geriOlur: boolean; deneme: boolean; izleyen?: ReactNode; /** Autodarts'taki adlar kimin; yanlışsa buradan değişir */ esleme?: ReactNode; /** kameraların maç kaydı */ kamera?: ReactNode; /** kendiliğinden kayda kalan saniye */ kayda: number | null; onKaydet: () => void; onDokumsuz: () => void; onGeri: () => void; onCik: () => void; /** set açık kalır, ana ekrana döner */ onAna: () => void }) {
  const k = d.kazanan as No, kt = kisi[k - 1], mac = canli?.olaylar.find((o) => o.tur === 'mac'), ol = canli?.olaylar ?? [], fish = canli?.durum.haklar.filter((h) => h.tur === 'big-fish' && h.macId === 'canli') ?? [];
  return (
    <div className={`mc-son ${kt}`} role="dialog" aria-label="Maç sonucu">
      <header><p><Isaret kim={kt} buyuk />{adi(kt)} kazandı</p><strong>{d.skor[1]}<i>–</i>{d.skor[2]}</strong></header>
      <table><thead><tr><th scope="col" className={kisi[0]}>{d.oyuncular[0]}</th><td /><th scope="col" className={kisi[1]}>{d.oyuncular[1]}</th></tr></thead><tbody>{SATIR.map(([ad, f]) => <tr key={ad}><td>{f(d.ist[1])}</td><th scope="row">{ad}</th><td>{f(d.ist[2])}</td></tr>)}</tbody></table>
      <ul className="mc-sehirde">
        {mac?.tur === 'mac' && <li><b>{adinin(kt)} kasasına {para(mac.akce)}</b><span>{Math.abs(mac.skor[0] - mac.skor[1])} leg farkla</span></li>}
        {ol.map((o, i) => (o.tur === 'buyuk-mac' ? <li key={i}><b>{simgeBul(o.yapi).ad} {adinin(o.kim)}</b><span>{o.onceki === o.kim ? 'Yapısını savundu' : 'Büyük Maç’ı kazandı'}</span></li>
          : o.tur === 'ozel-leg' ? <li key={i}><b>{ekli(semtBul(o.semt).ad, 'dan')} {o.adet} bina {adina(o.kazanan)}</b><span>{o.oyun}. leg’i aldı</span></li>
          : o.tur === 'otel-duello' ? <li key={i}><b>{o.semt ? `${ekli(semtBul(o.semt).ad, 'dan')} 1 bina ${adina(o.kazanan)}` : `${adina(o.kazanan)} ${para(o.akce)}`}</b><span>{o.oyun}. leg’in düellosu</span></li>
          : o.tur === 'atis' ? <li key={i}><b>{ATIS_ADI[o.ne]}</b><span>{adi(o.kim)} · {[o.akce > 0 && para(o.akce), o.semt && `${ekli(semtBul(o.semt).ad, 'da')} 1 bina`].filter(Boolean).join(', ') || 'ödülü haritada seçilir'}</span></li>
          : o.tur === 'kart' ? <li key={i}><b>{kartBul(o.kart).ad}</b><span>{adi(o.kim)} · {kartSonucu(o)}</span></li> : o.tur === 'ev' ? <li key={i}><b>{semtBul(o.semt).ad} semtine {o.adet} ev</b><span>{adi(o.kim)} tribününden</span></li> : null))}
        {fish.map((h, i) => <li key={`f${i}`}><b>{adi(h.kim)} bir semti haritada seçer</b><span>Big Fish ödülü</span></li>)}
      </ul>
      {!!canli?.yeniRozet.length && <ul className="mc-yenirozet">{canli.yeniRozet.map((r) => <li key={r.kim + r.id}><RozetCizim id={r.id} /><span><b>{rozetTanim(r.id).ad}</b><small>{adi(r.kim)}’a yeni rozet</small></span></li>)}</ul>}
      {izleyen}
      {esleme}
      {kamera}
      <footer>
        {kayit.d === 'oldu' ? <p className="is-tamam" role="status">Kaydedildi</p> : izle ? <p>Sonucu oyuncular kendi panelinden kaydeder.</p> : !yazilir ? <><p>Simülatör maçı kayda yazılmaz.</p><button type="button" className="is-ana" onClick={onCik}>Haritaya dön</button></>
          : <><button type="button" className="is-ana" disabled={kayit.d === 'suruyor'} onClick={onKaydet}>{kayit.d === 'suruyor' ? 'Kaydediliyor' : deneme ? 'Şimdi kaydet (örnek veri)' : 'Şimdi kaydet'}<kbd>Enter</kbd></button>{kayit.d === 'hata' && <button type="button" onClick={onDokumsuz}>Kartlar olmadan kaydet</button>}{geriOlur && <button type="button" onClick={onGeri}>Son turu geri al</button>}<button type="button" onClick={onAna}>Ana ekran</button><button type="button" className="is-sade" onClick={onCik}>Kaydetmeden bitir</button></>}
        {kayda !== null && kayit.d !== 'suruyor' && kayit.d !== 'oldu' && <p className="mc-kayda" role="timer">{kayit.d === 'hata' ? `${kayda} saniye sonra yeniden denenecek.` : `${kayda} saniye sonra kendiliğinden kaydedilir.`}</p>}
        {(kayit.d === 'hata' || kayit.d === 'oteki') && <p className="mc-hata" role="alert">{kayit.m}</p>}
      </footer>
      <p className="mc-not">{ORANLAR.paraAdi === 'akçe' ? 'Akçe yalnız oyun parasıdır.' : ''}</p>
    </div>
  );
}
