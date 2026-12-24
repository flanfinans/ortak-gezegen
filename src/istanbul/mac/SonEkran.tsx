/** Maç sonu: skor, karşılaştırma, şehirde olacaklar ve sonucun kayda yazılması (bir kez, onayla). */
import type { ReactNode } from 'react';
import { ORANLAR, rakip, type Taraf } from '../../ortak/istanbul/kurallar';
import { ortalama, type Istatistik, type MacDurumu, type No } from '../../ortak/istanbul/mac';
import { adi, para, semtBul } from '../arayuz/mantik';
import { kartBul, kartSonucu } from '../arayuz/metin';
import { Isaret } from '../arayuz/parca';
import { RozetCizim, rozetTanim } from '../arayuz/rozet';
import { ondalik, type SonHesap } from './CanliMac';

const SATIR: [string, (i: Istatistik) => string][] = [
  ['Üç ok ortalaması', (i) => ondalik(ortalama(i))], ['180', (i) => String(i.yuzSeksen)], ['140 ve üstü', (i) => String(i.yuzKirk)], ['100 ve üstü', (i) => String(i.yuz)], ['En yüksek bitiriş', (i) => (i.bitisler.length ? String(Math.max(...i.bitisler)) : '–')],
];
export function SonEkran({ d, kisi, canli, kayit, yazilir, izle, geriOlur, deneme, izleyen, onKaydet, onDokumsuz, onGeri, onCik }: { d: MacDurumu; kisi: [Taraf, Taraf]; canli: SonHesap | null; kayit: { d: string; m?: string }; yazilir: boolean; /** yalnız izleyen ekran */ izle: boolean; /** son tur buradan geri alınabilir */ geriOlur: boolean; deneme: boolean; izleyen?: ReactNode; onKaydet: () => void; onDokumsuz: () => void; onGeri: () => void; onCik: () => void }) {
  const k = d.kazanan as No, kt = kisi[k - 1], mac = canli?.olaylar.find((o) => o.tur === 'mac'), ol = canli?.olaylar ?? [], hak = canli?.durum.haklar.find((h) => h.tur === 'odul' && h.macId === 'canli');
  return (
    <div className={`mc-son ${kt}`} role="dialog" aria-label="Maç sonucu">
      <header><p><Isaret kim={kt} buyuk />{adi(kt)} kazandı</p><strong>{d.skor[1]}<i>–</i>{d.skor[2]}</strong></header>
      <table><thead><tr><th scope="col" className={kisi[0]}>{d.oyuncular[0]}</th><td /><th scope="col" className={kisi[1]}>{d.oyuncular[1]}</th></tr></thead><tbody>{SATIR.map(([ad, f]) => <tr key={ad}><td>{f(d.ist[1])}</td><th scope="row">{ad}</th><td>{f(d.ist[2])}</td></tr>)}</tbody></table>
      <ul className="mc-sehirde">
        {mac?.tur === 'mac' && <li><b>{adi(rakip(kt))} {para(mac.kira)} kira öder</b>{mac.yuzde !== 100 && <span>{mac.yuzde === 0 ? 'Kira affı kartı işledi' : `Kira %${mac.yuzde}`}</span>}{mac.vergi && mac.vergi.tutar > 0 && <span>Başkanın payı {para(mac.vergi.tutar)}</span>}</li>}
        {ol.map((o, i) => (o.tur === 'duello' ? <li key={i}><b>{semtBul(o.degisen).ad} el değiştirir</b><span>Düelloyu {adi(o.kazanan)} aldı</span></li> : o.tur === 'anlik-duello' ? <li key={i}><b>{semtBul(o.alinan).ad} semtinden 1 otel {adi(o.kazanan)}’a</b><span>Anlık düello</span></li> : o.tur === 'kart' ? <li key={i}><b>{kartBul(o.kart).ad}</b><span>{adi(o.kim)} · {kartSonucu(o)}</span></li> : o.tur === 'ev' ? <li key={i}><b>{semtBul(o.semt).ad} semtine {o.adet} ev</b><span>{adi(o.kim)} tribününden</span></li> : null))}
        {hak && hak.tur === 'odul' && <li><b>{adi(kt)} ödülünü haritada seçer</b><span>{hak.grup}. değer grubu ya da {hak.otel} otel</span></li>}
      </ul>
      {!!canli?.yeniRozet.length && <ul className="mc-yenirozet">{canli.yeniRozet.map((r) => <li key={r.kim + r.id}><RozetCizim id={r.id} /><span><b>{rozetTanim(r.id).ad}</b><small>{adi(r.kim)}’a yeni rozet</small></span></li>)}</ul>}
      {izleyen}
      <footer>
        {kayit.d === 'oldu' ? <p className="is-tamam" role="status">Kaydedildi</p> : izle ? <p>Sonucu oyuncular kendi panelinden kaydeder.</p> : !yazilir ? <><p>Simülatör maçı kayda yazılmaz.</p><button type="button" className="is-ana" onClick={onCik}>Haritaya dön</button></>
          : <><button type="button" className="is-ana" disabled={kayit.d === 'suruyor'} onClick={onKaydet}>{kayit.d === 'suruyor' ? 'Kaydediliyor' : deneme ? 'Sonucu kaydet (örnek veri)' : 'Sonucu dart kaydına yaz'}<kbd>Enter</kbd></button>{kayit.d === 'hata' && <button type="button" onClick={onDokumsuz}>Kartlar olmadan kaydet</button>}{geriOlur && <button type="button" onClick={onGeri}>Son turu geri al</button>}<button type="button" onClick={onCik}>Kaydetme, bırak</button></>}
        {(kayit.d === 'hata' || kayit.d === 'oteki') && <p className="mc-hata" role="alert">{kayit.m}</p>}
      </footer>
      <p className="mc-not">{ORANLAR.paraAdi === 'akçe' ? 'Akçe yalnız oyun parasıdır.' : ''}</p>
    </div>
  );
}
