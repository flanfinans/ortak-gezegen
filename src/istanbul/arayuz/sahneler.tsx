/** Sahnelerin yazıları: sahibi değişen semt, el değiştiren oteller, yapılar, evler, şans kartı, başkanlık töreni, şehir olayı ve küçük haber şeridi. */
import type { ReactNode } from 'react';
import { rakip, type AtisTuru, type Olay, type SehirOlayi, type Taraf } from '../../ortak/istanbul/kurallar';
import { KartYuzu } from '../mac/Kutlama';
import '../mac/mac.css';
import { OLAY_ADI, ayAdi, deger, kartBul, kartSonucu, yuzdeSoz } from './metin';
import { adi, adinin, para, semtBul, simgeBul } from './mantik';
import type { Oyun } from './oyun';
import { Ikon, Isaret } from './parca';
import type { SahneBilgi } from './yonetmen';

/** Olayda haritada gösterilecek yerler: sahibi değişen semtler önce, sonra otel gelenler */
export function olayYerleri(o: Olay): { semt: string; kim: Taraf; sahibi: boolean }[] {
  const l: { semt: string; kim: Taraf; sahibi: boolean }[] = []; for (const [semt, yeni] of o.s ?? []) if (yeni) l.push({ semt, kim: yeni, sahibi: true });
  for (const [semt, kim, n] of o.p ?? []) if (n > 0 && !l.some((x) => x.semt === semt)) l.push({ semt, kim, sahibi: false });
  if (o.tur === 'ev') l.push({ semt: o.semt, kim: o.kim, sahibi: false });
  if (o.tur === 'kart' && !l.length) { const e = o.etki, y = e.ev?.semt ?? e.zam?.semt ?? e.kapali?.[0]?.semt; if (y) l.push({ semt: y, kim: o.kim, sahibi: false }); }
  return l.slice(0, 2);
}
const YERLI: Olay['tur'][] = ['ozel-leg', 'otel-duello', 'big-fish', 'atis', 'kart', 'ev'];
export const buyukSahne = (o: Olay) => o.tur === 'simge' || o.tur === 'buyuk-mac' || (o.tur === 'ev-sec' && !!o.evler.ferhat && !!o.evler.volkan) || (o.tur === 'baskan' && (!!o.kim || !!o.onceki)) || (o.tur === 'sehir-olayi' && o.boy === 'buyuk') || (o.tur === 'al' && !!o.s?.length) || (YERLI.includes(o.tur) && olayYerleri(o).length > 0);
export const ATIS_ADI: Record<AtisTuru, string> = { double: 'Üç double', triple: 'Üç triple', 'big-fish': 'Big Fish' };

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
    case 'mac': return <Haber kim={o.kazanan} baslik={`${adi(o.kazanan)} ${o.skor[0]}-${o.skor[1]} kazandı`} metin={`Kasasına ${para(o.akce)}`} />;
    case 'kart': return <Haber kim={o.kim} baslik={`${adi(o.kim)}: ${kartBul(o.kart).ad}`} metin={kartSonucu(o)} />;
    case 'atis': return <Haber kim={o.kim} baslik={`${adi(o.kim)}: ${ATIS_ADI[o.ne]}`} metin={o.akce ? `Kasasına ${para(o.akce)}` : 'Bir semt seçecek'} />;
    case 'otel-duello': return <Haber kim={o.kazanan} ikon={<Ikon ad="duello" />} baslik={`${o.oyun + 1}. leg’deki düelloyu ${adi(o.kazanan)} kazandı`} metin={`${adi(rakip(o.kazanan))} ${para(o.akce)} ödedi`} />;
    case 'duello-red': return <Haber kim={o.kim} ikon={<Ikon ad="duello" />} baslik={`${adi(o.kim)} otel düellosunu reddetti`} metin="“Bugün git, yarın gel” kartını kullandı" />;
    case 'kira': { const t = (k: Taraf) => o.otel[k] + o.yapi[k]; return <Haber kim={null} baslik={s.gun && s.gun > 1 ? `${s.gun} günün kirası kasada` : 'Günün kirası kasada'} metin={`${adi('ferhat')} +${para(t('ferhat'))}, ${adi('volkan')} +${para(t('volkan'))}`} />; }
    case 'al': return <Haber kim={o.kim} baslik={`${adi(o.kim)} ${semtBul(o.semt).ad} semtinden ${o.adet} otel aldı`} metin={para(o.tutar)} />;
    case 'ev-sec': return <Haber kim={o.kim} baslik="Başlangıç semti işaretlendi" metin={(['ferhat', 'volkan'] as Taraf[]).filter((t) => o.evler[t]).map((t) => `${adi(t)}: ${semtBul(o.evler[t]!).ad}`).join(', ')} />;
    case 'eski-mac': return <Haber kim={o.kim} baslik={`${adi(o.kim)}: eski maçların karşılığı`} metin={`${o.mac} maç, ${para(o.akce)}`} />;
    case 'sehir-olayi': return <Haber ikon={<Ikon ad="olay" />} baslik={kayit?.baslik ?? OLAY_ADI[o.cesit]} metin={`${o.semtler.map((x) => semtBul(x).ad).slice(0, 3).join(', ')}: kira bir hafta ${yuzdeSoz(o.yuzde)}`} />;
    case 'baskan': return <Haber ikon={<Ikon ad="olay" />} baslik={`${ayAdi(o.ay)}: makam boş`} metin="Şehir değerleri eşit çıktı" />;
    default: return null;
  }
  let kim: Taraf | null = 'ferhat', ust = '', ad = '', alt = '', baslikAc = s.asama >= 1; const yerler = olayYerleri(o), y = yerler[Math.min(yerler.length - 1, s.asama >> 1)];
  if (o.tur === 'simge') { kim = o.kim; ust = `Seriyi kazanan ${adi(kim)}`; ad = simgeBul(o.simge).ad; alt = `artık ${adinin(kim)}`; }
  else if (o.tur === 'buyuk-mac') { kim = o.kim; ust = o.onceki === kim ? 'Büyük Maç’ı kazandı, yapısını korudu' : 'Büyük Maç’ın kazananı'; ad = simgeBul(o.yapi).ad; alt = o.onceki === kim ? `hâlâ ${adinin(kim)}` : `artık ${adinin(kim)}`; }
  else if (o.tur === 'ev-sec') { kim = s.asama >= 2 ? 'volkan' : 'ferhat'; ust = `${adinin(kim)} başlangıç semti`; ad = semtBul(o.evler[kim]!).ad; alt = 'Buradan genişleyecek'; }
  else if (o.tur === 'sehir-olayi') { kim = null; ust = kayit?.baslik ?? OLAY_ADI[o.cesit]; ad = o.semtler.length ? semtBul(o.semtler[0]).ad : 'İstanbul'; alt = `${o.semtler.length > 1 ? `ve ${o.semtler.length - 1} semt daha. ` : ''}Kira bir hafta ${yuzdeSoz(o.yuzde)}. ${olayKaynagi(kayit)}`; }
  else if (o.tur === 'baskan') kim = o.kim ?? o.onceki;
  else if (y) {
    kim = y.kim; baslikAc = s.asama % 2 === 1; const n = (o.p ?? []).filter(([q, t, m]) => q === y.semt && t === y.kim && m > 0).reduce((a, x) => a + x[2], 0), otel = n ? `${n} otel${o.tur === 'ozel-leg' || o.tur === 'otel-duello' ? ' el değiştirdi' : ' onun oldu'}` : '';
    ad = y.sahibi ? `${semtBul(y.semt).ad} artık ${adinin(kim)}` : semtBul(y.semt).ad; alt = otel || semtBul(y.semt).ilce;
    ust = o.tur === 'al' ? `${adi(o.kim)} ${o.adet} otel aldı` : o.tur === 'ozel-leg' ? `Özel leg’i ${adi(o.kazanan)} kazandı` : o.tur === 'otel-duello' ? `Otel düellosunu ${adi(o.kazanan)} kazandı` : o.tur === 'big-fish' ? `${adinin(kim)} Big Fish’i` : o.tur === 'atis' ? `${adi(o.kim)}: ${ATIS_ADI[o.ne]}` : o.tur === 'ev' ? `Taraftarlar ${adi(o.kim)} için bir ev kazandı` : o.tur === 'kart' ? kartSonucu(o) : '';
    if (o.tur === 'ev') alt = `${o.adet} yeni ev`; if (o.tur === 'kart' && !n) alt = semtBul(y.semt).ilce;
  }
  return (
    <div className={`ist-perde ${kim ?? 'bos'} a${s.asama}`} onClick={onGec}>
      <i className="ist-bant ust" /><i className="ist-bant alt" />
      {o.tur === 'baskan' ? <Toren o={o} asama={s.asama} /> : baslikAc && <div className={`ist-manset${o.tur === 'sehir-olayi' ? ' is-olay' : ''}`}>{o.tur === 'sehir-olayi' ? <Ikon ad="olay" /> : <Isaret kim={kim} buyuk />}<p>{ust}</p><h1>{ad}</h1><small>{alt}</small></div>}
      {o.tur === 'kart' && <div className="ist-sahne-kart is-sans"><KartYuzu kart={kartBul(o.kart)} kim={o.kim} /></div>}
      <button type="button" className="ist-gec" onClick={onGec}>Geç</button>
    </div>
  );
}
