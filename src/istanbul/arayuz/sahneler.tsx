/** Sahnelerin yazıları: semt, otel, düello, simge, şans kartı, anlık düello, ev, başkanlık töreni, şehir olayı ve küçük haber şeridi. */
import type { ReactNode } from 'react';
import { rakip, type Olay, type SehirOlayi, type Taraf } from '../../ortak/istanbul/kurallar';
import { KartYuzu } from '../mac/Kutlama';
import '../mac/mac.css';
import { OLAY_ADI, ayAdi, deger, kartBul, kartSonucu, yuzdeSoz } from './metin';
import { adi, adinin, para, semtBul, simgeBul } from './mantik';
import type { Oyun } from './oyun';
import { Tapu } from './paneller';
import { Ikon, Isaret } from './parca';
import type { SahneBilgi } from './yonetmen';

/** Kartın haritada gösterilecek semti (yoksa sahne küçük şerit olur) */
export const kartYeri = (o: Extract<Olay, { tur: 'kart' }>): { semt: string; adet: number } | null => { const e = o.etki; return e.otel ? { semt: e.otel.semt, adet: 1 } : e.bos ? { semt: e.bos, adet: 0 } : e.ev ? { semt: e.ev.semt, adet: 0 } : e.zam ? { semt: e.zam.semt, adet: 0 } : e.kapali?.length ? { semt: e.kapali[0].semt, adet: 0 } : null; };
export const buyukSahne = (o: Olay) => o.tur === 'semt' || o.tur === 'otel' || o.tur === 'duello' || o.tur === 'simge' || o.tur === 'anlik-duello' || o.tur === 'ev' || (o.tur === 'baskan' && (!!o.kim || !!o.onceki)) || (o.tur === 'kart' && !!kartYeri(o)) || (o.tur === 'sehir-olayi' && o.boy === 'buyuk');

const Haber = ({ kim, ikon, baslik, metin }: { kim?: Taraf | null; ikon?: ReactNode; baslik: string; metin?: string }) => <div className={`ist-haber ${kim ?? ''}`} role="status">{ikon ?? <Isaret kim={kim ?? null} buyuk />}<span><b>{baslik}</b>{metin ? <small>{metin}</small> : null}</span></div>;
export const olayKaynagi = (o: SehirOlayi | undefined) => (o ? `${o.ornek ? 'Örnek · ' : ''}Kaynak: ${o.kaynak}` : '');

function Toren({ o, asama }: { o: Extract<Olay, { tur: 'baskan' }>; asama: number }) {
  const y = o.kim, e = o.onceki, soz = !y ? 'Bu ay makam boş kaldı' : !e ? 'İlk başkan göreve başlıyor' : e === y ? `${adi(y)} makamını korudu` : `Unvanı ${adi(e)} devretti`;
  return (
    <div className={`ist-toren a${asama} ${y ?? 'bos'} ${e ? `dan-${e}` : 'dan-yok'}`}>
      <p className="ist-toren-ay">Ay bitti, şehirlerin değeri</p>
      <div className="ist-toren-deger">{(['ferhat', 'volkan'] as Taraf[]).map((t) => <div key={t} className={`${t}${y === t ? ' is-onde' : ''}`}><span><Isaret kim={t} buyuk />{adi(t)}</span><strong>{deger(o.deger[t])}</strong><i style={{ transform: `scaleX(${o.deger[t] / Math.max(1, o.deger.ferhat, o.deger.volkan)})` }} /></div>)}</div>
      <svg className="ist-madalyon" viewBox="0 0 120 150" aria-hidden="true"><path className="zincir" d="M14 2c4 40 20 62 46 74C86 64 102 42 106 2" /><circle cx="60" cy="104" r="42" className="dis" /><circle cx="60" cy="104" r="35" className="ic" /><path className="ada" d="M32 116h56M37 116v-9h6v9M46 116c0-11 3-17 14-19 11 2 14 8 14 19M60 97v-8M78 116V92l2-6 2 6v24M57 121h6" /><path className="su" d="M34 124c4-3 7-3 10 0s7 3 11 0 7-3 11 0 7 3 10 0 6-3 9 0" /></svg>
      <div className="ist-toren-ad"><p>{soz}</p>{y && <h1>{adi(y)}</h1>}<small>{y ? `İstanbul Belediye Başkanı, ${ayAdi(o.ay)}` : 'Eşitlikte unvan mevcut başkanda kalır; başkan yoksa boş kalır'}</small></div>
    </div>
  );
}

export function SahneKatmani({ s, oyun, tam, onGec }: { s: NonNullable<SahneBilgi>; oyun: Oyun; tam: boolean; onGec: () => void }) {
  const o = s.olay, kayit = o.tur === 'sehir-olayi' ? oyun.girdi.olaylar?.find((x) => x.id === o.olayId) : undefined;
  if (!tam) switch (o.tur) {
    case 'mac': return <Haber kim={o.kazanan} baslik={`${adi(o.kazanan)} ${o.skor[0]}-${o.skor[1]} kazandı`} metin={[o.kira ? `${adi(rakip(o.kazanan))} ${para(o.kira)} kira ödedi` : o.hakKira ? 'Bu maç kira ödenmedi' : 'Henüz kira yok', o.vergi && o.vergi.tutar > 0 ? `başkana ${para(o.vergi.tutar)} vergi` : ''].filter(Boolean).join(', ')} />;
    case 'kart': return <Haber kim={o.kim} baslik={`${adi(o.kim)}: ${kartBul(o.kart).ad}`} metin={kartSonucu(o)} />;
    case 'kira-riski': return <Haber kim={o.kim} baslik={o.tuttu ? `${adi(o.kim)} kira riskini tutturdu` : `${adi(o.kim)} kira riskini kaybetti`} metin={o.tuttu ? 'Kirası yarıya indi' : 'Kirası bir buçuk katına çıktı'} />;
    case 'duello-ilan': return <Haber kim={o.kim} ikon={<Ikon ad="duello" />} baslik={`${adi(o.kim)} meydan okuyor`} metin={`${semtBul(o.istenen).ad} için ${semtBul(o.konan).ad} ortada`} />;
    case 'duello-red': return <Haber kim={o.kim} ikon={<Ikon ad="duello" />} baslik={`${adi(o.kim)} düelloyu reddetti`} metin="“Bugün git, yarın gel” kartını kullandı" />;
    case 'sehir-olayi': return <Haber ikon={<Ikon ad="olay" />} baslik={kayit?.baslik ?? OLAY_ADI[o.cesit]} metin={`${o.semtler.map((x) => semtBul(x).ad).slice(0, 3).join(', ')}: kira bir hafta ${yuzdeSoz(o.yuzde)}`} />;
    case 'baskan': return <Haber ikon={<Ikon ad="olay" />} baslik={`${ayAdi(o.ay)}: makam boş`} metin="Şehir değerleri eşit çıktı" />;
    default: return <Haber ikon={<Ikon ad="duello" />} baslik={o.tur === 'duello-geri' ? 'Düellodan vazgeçildi' : 'Düello düştü'} />;
  }
  let kim: Taraf | null = 'ferhat', ust = '', ad = '', alt = '', kart: string | null = null, baslikAc = s.asama >= 1;
  if (o.tur === 'semt') { kim = o.kim; const y = semtBul(o.semt); ust = `${adinin(kim)} yeni semti`; ad = y.ad; alt = y.ilce; if (s.asama >= 2) kart = o.semt; }
  else if (o.tur === 'otel') { kim = o.kim; const y = semtBul(o.semt); ust = o.geri ? `${adi(kim)} geri aldı` : `${adi(kim)} otel kaptı`; ad = y.ad; alt = `${o.adet} otel${o.geri ? ' yeniden sahibinde' : ', kirası artık onun'}`; if (s.asama >= 2) kart = o.semt; }
  else if (o.tur === 'duello') { kim = o.kazanan; baslikAc = s.asama >= 2; ust = `Düelloyu ${adi(kim)} kazandı`; ad = semtBul(o.degisen).ad; alt = `${semtBul(o.istenen).ad} ve ${semtBul(o.konan).ad} ${adinin(kim)}`; if (s.asama >= 3) kart = o.degisen; }
  else if (o.tur === 'simge') { kim = o.kim; ust = `Seriyi kazanan ${adi(kim)}`; ad = simgeBul(o.simge).ad; alt = 'Simge yapı'; }
  else if (o.tur === 'anlik-duello') { kim = o.kazanan; ust = `Anlık düelloyu ${adi(kim)} kazandı`; ad = semtBul(o.alinan).ad; alt = `1 otel el değiştirdi, ${semtBul(o.korunan).ad} oteli yerinde kaldı`; }
  else if (o.tur === 'ev') { kim = o.kim; ust = `Taraftarlar ${adi(kim)} için bir ev kazandı`; ad = semtBul(o.semt).ad; alt = `${o.adet} yeni ev`; }
  else if (o.tur === 'kart') { kim = o.kim; const y = kartYeri(o)!; ust = kartSonucu(o); ad = semtBul(y.semt).ad; alt = semtBul(y.semt).ilce; }
  else if (o.tur === 'sehir-olayi') { kim = null; ust = kayit?.baslik ?? OLAY_ADI[o.cesit]; ad = o.semtler.length ? semtBul(o.semtler[0]).ad : 'İstanbul'; alt = `${o.semtler.length > 1 ? `ve ${o.semtler.length - 1} semt daha. ` : ''}Kira bir hafta ${yuzdeSoz(o.yuzde)}. ${olayKaynagi(kayit)}`; }
  else if (o.tur === 'baskan') kim = o.kim ?? o.onceki;
  return (
    <div className={`ist-perde ${kim ?? 'bos'} a${s.asama}`} onClick={onGec}>
      <i className="ist-bant ust" /><i className="ist-bant alt" />
      {o.tur === 'duello' && s.asama < 2 && <div className="ist-dev-karsi"><div className={`${o.meydanOkuyan}${s.ekSemt === o.konan ? ' is-bak' : ''}`}><Isaret kim={o.meydanOkuyan} buyuk /><b>{semtBul(o.konan).ad}</b><small>{adi(o.meydanOkuyan)}</small></div><Ikon ad="duello" /><div className={`${rakip(o.meydanOkuyan)}${s.ekSemt === o.istenen ? ' is-bak' : ''}`}><Isaret kim={rakip(o.meydanOkuyan)} buyuk /><b>{semtBul(o.istenen).ad}</b><small>{adi(rakip(o.meydanOkuyan))}</small></div></div>}
      {o.tur === 'baskan' ? <Toren o={o} asama={s.asama} /> : baslikAc && <div className={`ist-manset${o.tur === 'sehir-olayi' ? ' is-olay' : ''}`}>{o.tur === 'sehir-olayi' ? <Ikon ad="olay" /> : <Isaret kim={kim} buyuk />}<p>{ust}</p><h1>{ad}</h1><small>{alt}</small></div>}
      {o.tur === 'kart' && <div className="ist-sahne-kart is-sans"><KartYuzu kart={kartBul(o.kart)} kim={o.kim} /></div>}
      {kart && <div className="ist-sahne-kart"><Tapu oyun={oyun} id={kart} hak={null} sahnede onKapat={onGec} onDuello={onGec} onOdul={onGec} /></div>}
      <button type="button" className="ist-gec" onClick={onGec}>Geç</button>
    </div>
  );
}
