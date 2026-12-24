/** Oyun ekranları: tapu kartı, ödül seçimi, simge yapı seçimi, düello, varlıklar, geçmiş, arama. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { ORANLAR, duelloSecenekleri, kapmaSiniri, kilitli, odulSecenekleri, otelKirasi, otelSayisi, rakip, type Olay, type Taraf } from '../../ortak/istanbul/kurallar';
import type { Oyun } from './oyun';
import { SIMGE_YER, YERLER, adi, adina, adinin, para, sade, semtBul, simgeBul, tarihSaat, type OdulHak, type SemtYer, type SimgeHak, type Varlik } from './mantik';
import { Deger, Ikon, Isaret, Oteller, Panel, semtKira } from './parca';
import { OLAY_ADI, UNVAN, ayAdi, deger, kartBul, kartSonucu, yuzdeSoz } from './metin';
import { Makam, RozetSirasi, RozetVitrini, kazanilan } from './rozet';
import type { Rozet } from '../../ortak/istanbul/rozetler';

export type Adaylar = Set<string> | null;
const SemtSatir = ({ s, kim, sag, secili, onSec }: { s: SemtYer; kim: Taraf | null; sag?: React.ReactNode; secili?: boolean; onSec: () => void }) => (
  <li><button type="button" className="ist-satir" aria-pressed={secili} onClick={onSec}><Isaret kim={kim} /><span className="ist-satir-ad"><b>{s.ad}</b><small>{s.ilce}</small></span>{sag ?? <Deger grup={s.grup} />}</button></li>
);
export const olayMetni = (o: Olay): { kim: Taraf | null; metin: string; ek?: string } => {
  switch (o.tur) {
    case 'mac': return { kim: o.kazanan, metin: `${adi(o.kazanan)} maçı ${o.skor[0]}-${o.skor[1]} kazandı`, ek: o.kira ? `${para(o.kira)} kira aldı` : 'Kira yok' };
    case 'semt': return { kim: o.kim, metin: `${adi(o.kim)} ${semtBul(o.semt).ad} semtini aldı` };
    case 'otel': return { kim: o.kim, metin: o.geri ? `${adi(o.kim)} ${semtBul(o.semt).ad} semtindeki ${o.adet} otelini geri aldı` : `${adi(o.kim)} ${semtBul(o.semt).ad} semtinden ${o.adet} otel kaptı` };
    case 'duello-ilan': return { kim: o.kim, metin: `${adi(o.kim)} düello ilan etti`, ek: `${semtBul(o.istenen).ad} için ${semtBul(o.konan).ad} ortada` };
    case 'duello-geri': return { kim: o.kim, metin: `${adi(o.kim)} düellodan vazgeçti` };
    case 'duello-dustu': return { kim: null, metin: 'Düello düştü', ek: o.neden === 'mac-silindi' ? 'Maç silindi' : 'Semtlerden biri el değiştirmişti' };
    case 'duello': return { kim: o.kazanan, metin: `${adi(o.kazanan)} düelloyu kazandı`, ek: `${semtBul(o.istenen).ad} ve ${semtBul(o.konan).ad} artık ${adinin(o.kazanan)}` };
    case 'simge': return { kim: o.kim, metin: `${adi(o.kim)} simge yapı aldı`, ek: simgeBul(o.simge).ad };
    case 'kart': return { kim: o.kim, metin: `${adi(o.kim)} şans kartı çekti: ${kartBul(o.kart).ad}`, ek: kartSonucu(o) };
    case 'anlik-duello': return { kim: o.kazanan, metin: `${adi(o.kazanan)} anlık düelloyu kazandı`, ek: `${semtBul(o.alinan).ad} semtinden 1 otel` };
    case 'kira-riski': return { kim: o.kim, metin: `${adi(o.kim)} kira riskine girdi`, ek: o.tuttu ? 'Tuttu: borcu yarıya indi' : 'Tutmadı: borcu bir buçuk katı' };
    case 'ev': return { kim: o.kim, metin: `Taraftarlar ${semtBul(o.semt).ad} semtine ${o.adet} ev kurdu` };
    case 'baskan': return { kim: o.kim, metin: o.kim ? `${ayAdi(o.ay)} başkanı ${adi(o.kim)}` : `${ayAdi(o.ay)} başkansız geçiyor`, ek: `Şehir değeri ${deger(o.deger.ferhat)} – ${deger(o.deger.volkan)}` };
    case 'sehir-olayi': return { kim: null, metin: OLAY_ADI[o.cesit], ek: `${o.semtler.slice(0, 3).map((s) => semtBul(s).ad).join(', ')}: kira ${yuzdeSoz(o.yuzde)}` };
    case 'duello-red': return { kim: o.kim, metin: `${adi(o.kim)} düelloyu kartla reddetti` };
  }
};
const semtli = (o: Olay, id: string) => ('semt' in o && o.semt === id) || ('istenen' in o && (o.istenen === id || o.konan === id));

export function Tapu({ oyun, id, onKapat, onDuello, onOdul, hak, sahnede, rozetler, alt }: { oyun: Oyun; id: string; rozetler?: Record<Taraf, Rozet[]>; alt?: React.ReactNode; onKapat: () => void; onDuello: (istenen: string) => void; onOdul: (id: string) => void; hak: OdulHak | null; sahnede?: boolean }) {
  const s = semtBul(id), d = oyun.durum.semtler[id], r = d.sahip ? rakip(d.sahip) : null, n = otelSayisi(s), kira = otelKirasi(s), gecmis = useMemo(() => oyun.durum.olaylar.filter((o) => semtli(o, id)).reverse(), [oyun.durum, id]);
  const olay = useMemo(() => (hak ? odulSecenekleri(oyun.durum, hak) : null), [oyun.durum, hak]), alinir = !!olay?.semtler.includes(id), otel = olay?.oteller.find((o) => o.id === id);
  const istenir = useMemo(() => d.sahip === rakip(oyun.ben) && !oyun.durum.duello && !kilitli(oyun.durum) && duelloSecenekleri(oyun.durum, oyun.ben).some((x) => x.istenen === id), [oyun, d.sahip, id]);
  const etki = useMemo(() => { const l: { metin: string; sure: string }[] = [], t = oyun.durum.an; for (const e of oyun.durum.etkiler) if (e.semt === id && e.bitis > t) l.push({ metin: e.tur === 'kapali' ? `${adi(e.kim!)}: 1 otel mühürlü, kira getirmez` : e.tur === 'zam' ? `Kaçak kat: ${adinin(e.kim!)} kirası ${yuzdeSoz(e.yuzde)}` : `${oyun.girdi.olaylar?.find((x) => `olay-${x.id}` === e.kaynak)?.baslik ?? 'Şehir olayı'}: kira ${yuzdeSoz(e.yuzde)}`, sure: `${Math.max(1, Math.ceil((e.bitis - t) / 86_400_000_000))} gün daha` }); if (d.ev) l.push({ metin: `${d.ev} ev, her biri ${para(ORANLAR.ev.kira)} kira`, sure: 'Taraftarlardan ve imar affından' }); for (const k of ['ferhat', 'volkan'] as Taraf[]) if (d.bos?.[k]) l.push({ metin: `${adinin(k)} burada ${d.bos[k]} oteli var`, sure: 'Semt sahipsiz' }); return l; }, [oyun, id, d]);
  return (
    <section className={`ist-panel ist-tapu ${d.sahip ?? 'bos'}`} aria-label={`${s.ad} tapu kartı`}>
      <div className="ist-senet">
        <div className="ist-senet-ust"><span>Tapu senedi</span><span>No {String(YERLER.indexOf(s) + 1).padStart(3, '0')}</span></div>
        <h2>{s.ad}</h2><p className="ist-ilce">{s.ilce}</p>
        <div className="ist-muhur"><Isaret kim={d.sahip} buyuk /></div>
        <p className="ist-sahip">{d.sahip ? <>Sahibi <b>{adi(d.sahip)}</b>{oyun.durum.baskan === d.sahip && <Makam />}</> : <>Sahibi yok</>}</p>
        {d.sahip && rozetler && <RozetSirasi l={rozetler[d.sahip]} />}
        <dl className="ist-alanlar"><div><dt>Değer</dt><dd><Deger grup={s.grup} /> {s.grup}/5</dd></div><div><dt>Otel başına kira</dt><dd>{para(kira)}</dd></div></dl>
        <div className="ist-otel-kutu"><Oteller sahip={d.sahip} rakip={r} kapilan={d.kapilan} toplam={n} />
          {d.sahip ? <ul className="ist-kira"><li><Isaret kim={d.sahip} /><span>{n - d.kapilan} otel</span><b>{para((n - d.kapilan) * kira)}</b></li>{r && d.kapilan > 0 && <li><Isaret kim={r} /><span>{d.kapilan} kapılmış otel</span><b>{para(d.kapilan * kira)}</b></li>}</ul> : <p className="ist-soluk">{n} otel. Alan kişi, kazandığı her maçta {para(n * kira)} kira toplar.</p>}
        </div>
        {etki.length > 0 && <ul className="ist-etki">{etki.map((e, i) => <li key={i}><Ikon ad="olay" /><span>{e.metin}<small>{e.sure}</small></span></li>)}</ul>}
        {!sahnede && <details className="ist-gecmis-kisa" open={gecmis.length > 0 && gecmis.length < 4}><summary>Geçmişi{gecmis.length ? ` (${gecmis.length})` : ''}</summary>{gecmis.length ? <ol>{gecmis.map((o, i) => { const m = olayMetni(o); return <li key={i}><Isaret kim={m.kim} /><span>{m.metin}{m.ek ? <small>{m.ek}</small> : null}</span><time>{tarihSaat(o.zaman)}</time></li>; })}</ol> : <p className="ist-soluk">Henüz el değiştirmedi.</p>}</details>}
      </div>
      {!sahnede && <>
        <button type="button" className="ist-kare ist-tapu-kapat" onClick={onKapat} aria-label="Kapat"><Ikon ad="kapat" /></button>
        {(alinir || otel || istenir || alt) && <footer>
          {alinir && <button type="button" className="ist-dugme is-ana" onClick={() => onOdul(id)}>Ödül olarak bu semti al</button>}
          {otel && <button type="button" className="ist-dugme is-ana" onClick={() => onOdul(id)}>{otel.geri ? `${otel.adet} otelini geri al` : `Buradan ${otel.adet} otel kap`}</button>}
          {istenir && <button type="button" className="ist-dugme" onClick={() => onDuello(id)}><Ikon ad="duello" />Bu semt için düello</button>}
          {alt}
        </footer>}
      </>}
    </section>
  );
}

type Sekme = 'semt' | 'otel' | 'geri';
export function OdulSecimi({ oyun, hak, kalan, ilk, onKapat, onBak, onAdaylar, onAl, mesgul, hata }: { oyun: Oyun; hak: OdulHak; kalan: number; ilk: string | null; onKapat: () => void; onBak: (id: string | null) => void; onAdaylar: (a: Adaylar) => void; onAl: (tur: 'semt' | 'otel', id: string) => void; mesgul: boolean; hata: string }) {
  const sec = useMemo(() => odulSecenekleri(oyun.durum, hak), [oyun.durum, hak]), kapilacak = useMemo(() => sec.oteller.filter((o) => !o.geri).map((o) => ({ ...o, s: semtBul(o.id) })).sort((a, b) => b.adet * otelKirasi(b.s) - a.adet * otelKirasi(a.s)), [sec]), geri = useMemo(() => sec.oteller.filter((o) => o.geri).map((o) => ({ ...o, s: semtBul(o.id) })).sort((a, b) => b.adet * otelKirasi(b.s) - a.adet * otelKirasi(a.s)), [sec]), semtler = useMemo(() => sec.semtler.map(semtBul).sort((a, b) => a.ilce.localeCompare(b.ilce, 'tr') || a.ad.localeCompare(b.ad, 'tr')), [sec]);
  const yeri = (id: string | null): Sekme => (id && kapilacak.some((o) => o.id === id) ? 'otel' : id && geri.some((o) => o.id === id) ? 'geri' : semtler.length ? 'semt' : kapilacak.length ? 'otel' : 'geri');
  const [sekme, setSekme] = useState<Sekme>(() => yeri(ilk)), [secili, setSecili] = useState<string | null>(ilk), mac = oyun.maclar.find((m) => m.id === hak.macId), kucuk = mac ? Math.min(mac.skor1, mac.skor2) : 5 - hak.fark;
  const ids = sekme === 'semt' ? semtler.map((s) => s.id) : (sekme === 'otel' ? kapilacak : geri).map((o) => o.id), gecerli = secili && ids.includes(secili) ? secili : null, s = gecerli ? semtBul(gecerli) : null, adet = sekme === 'semt' ? (s ? otelSayisi(s) : 0) : (sec.oteller.find((o) => o.id === gecerli)?.adet ?? 0);
  useEffect(() => { onAdaylar(new Set(ids)); }, [sekme, sec]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (ilk) { setSecili(ilk); setSekme(yeri(ilk)); } }, [ilk]); // eslint-disable-line react-hooks/exhaustive-deps
  const bak = (id: string) => { setSecili(id); onBak(id); }, sekmeSec = (k: Sekme) => { setSekme(k); setSecili(null); onBak(null); };
  return (
    <Panel sinif="ist-odul" ust={kalan > 1 ? `${kalan} ödül bekliyor` : 'Maç ödülü'} baslik={<>5-{kucuk} kazandın</>} onKapat={onKapat}
      alt={<>{hata && <p className="ist-hata" role="alert">{hata}</p>}{s ? <p className="ist-kazanc">Her kazandığın maçta <b>+{para(adet * otelKirasi(s))}</b> kira</p> : <p className="ist-soluk">Listeden ya da haritadan bir semt seç.</p>}<button type="button" className="ist-dugme is-ana is-genis" disabled={!gecerli || mesgul} onClick={() => gecerli && onAl(sekme === 'semt' ? 'semt' : 'otel', gecerli)}>{mesgul ? 'Kaydediliyor' : !s ? 'Ödülünü seç' : sekme === 'semt' ? `${s.ad} benim olsun` : sekme === 'otel' ? `${s.ad}: ${adet} otel kap` : `${s.ad}: ${adet} oteli geri al`}</button></>}>
      <div className="ist-sekmeler" role="tablist">
        <button type="button" role="tab" aria-selected={sekme === 'semt'} disabled={!semtler.length} onClick={() => sekmeSec('semt')}>Yeni semt<small>{semtler.length}</small></button>
        <button type="button" role="tab" aria-selected={sekme === 'otel'} disabled={!kapilacak.length} onClick={() => sekmeSec('otel')}>Otel kap<small>{kapilacak.length}</small></button>
        {geri.length > 0 && <button type="button" role="tab" aria-selected={sekme === 'geri'} onClick={() => sekmeSec('geri')}>Geri al<small>{geri.length}</small></button>}
      </div>
      <p className="ist-aciklama">{sekme === 'semt' ? (sec.grup === hak.grup ? `${hak.grup}. değer grubundan boş bir semt seç.` : `${hak.grup}. grupta boş semt kalmadı; ${sec.grup}. gruptan seçebilirsin.`) : sekme === 'otel' ? `${adinin(rakip(oyun.ben))} semtinden en çok ${hak.otel} otel. Semt onda kalır, kirası sana gelir.` : 'Kendi semtlerinde kapılmış otelleri geri al.'}</p>
      <ul className="ist-liste">{sekme === 'semt' ? semtler.map((x) => <SemtSatir key={x.id} s={x} kim={null} secili={gecerli === x.id} onSec={() => bak(x.id)} sag={<span className="ist-sag">{para(semtKira(x))}</span>} />) : (sekme === 'otel' ? kapilacak : geri).map((o) => <SemtSatir key={o.id} s={o.s} kim={oyun.durum.semtler[o.id].sahip} secili={gecerli === o.id} onSec={() => bak(o.id)} sag={<span className="ist-sag">{o.adet} otel<small>{para(o.adet * otelKirasi(o.s))}</small></span>} />)}</ul>
    </Panel>
  );
}

export function SimgeSecimi({ oyun, hak, onKapat, onBak, onAl, mesgul, hata }: { oyun: Oyun; hak: SimgeHak; onKapat: () => void; onBak: (id: string) => void; onAl: (id: string) => void; mesgul: boolean; hata: string }) {
  const [secili, setSecili] = useState<string | null>(null), bos = SIMGE_YER.filter((s) => !oyun.durum.simgeler[s.id]);
  return (
    <Panel ust={`${hak.seriNo}. seri senin`} baslik="Bir simge yapı seç" onKapat={onKapat} alt={<>{hata && <p className="ist-hata" role="alert">{hata}</p>}<button type="button" className="ist-dugme is-ana is-genis" disabled={!secili || mesgul} onClick={() => secili && onAl(secili)}>{mesgul ? 'Kaydediliyor' : secili ? `${simgeBul(secili).ad} benim olsun` : 'Yapını seç'}</button></>}>
      <p className="ist-aciklama">Seriyi kazandın. Şehrin simgelerinden biri senin adına geçiyor.</p>
      <ul className="ist-liste">{bos.map((s) => <li key={s.id}><button type="button" className="ist-satir" aria-pressed={secili === s.id} onClick={() => { setSecili(s.id); onBak(s.id); }}><Isaret kim={null} /><span className="ist-satir-ad"><b>{s.ad}</b></span></button></li>)}</ul>
    </Panel>
  );
}

const Yuva = ({ baslik, id, kim, bos, acik, onAc }: { baslik: string; id: string | null; kim: Taraf; bos: string; acik?: boolean; onAc?: () => void }) => { const s = id ? semtBul(id) : null; return (
  <button type="button" className={`ist-yuva ${kim}${acik ? ' is-acik' : ''}`} onClick={onAc} disabled={!onAc}><small>{baslik}</small><Isaret kim={kim} buyuk /><b>{s ? s.ad : bos}</b><span>{s ? s.ilce : ''}</span>{s && <Deger grup={s.grup} />}</button>); };
export function Duello({ oyun, ilk, onKapat, onBak, onAdaylar, onIlan, onGeri, onRed, mesgul, hata }: { oyun: Oyun; ilk: string | null; onRed: () => void; onKapat: () => void; onBak: (id: string | null) => void; onAdaylar: (a: Adaylar) => void; onIlan: (istenen: string, konan: string) => void; onGeri: () => void; mesgul: boolean; hata: string }) {
  const { durum, ben } = oyun, o = rakip(ben), sec = useMemo(() => duelloSecenekleri(durum, ben), [durum, ben]), [istenen, setIstenen] = useState<string | null>(ilk), [konan, setKonan] = useState<string | null>(null), [adim, setAdim] = useState<'istenen' | 'konan'>(ilk ? 'konan' : 'istenen');
  const du = durum.duello, kilit = kilitli(durum), konabilir = sec.find((x) => x.istenen === istenen)?.konabilir ?? [], secim = !du && !kilit && sec.length > 0;
  useEffect(() => { if (ilk) { setIstenen(ilk); setKonan(null); setAdim('konan'); } }, [ilk]);
  useEffect(() => { onAdaylar(secim ? new Set(adim === 'istenen' ? sec.map((x) => x.istenen) : konabilir) : null); }, [adim, istenen, secim, sec]); // eslint-disable-line react-hooks/exhaustive-deps
  const liste = adim === 'istenen' ? sec.map((x) => semtBul(x.istenen)) : konabilir.map(semtBul);
  const secYap = (id: string) => { onBak(id); if (adim === 'istenen') { setIstenen(id); setKonan(null); setAdim('konan'); } else setKonan(id); };
  useEffect(() => { const f = (e: Event) => { const id = (e as CustomEvent<string>).detail; if (secim && liste.some((s) => s.id === id)) secYap(id); }; addEventListener('ist-harita-sec', f); return () => removeEventListener('ist-harita-sec', f); });
  if (du) { const benim = du.meydanOkuyan === ben, red = !benim && durum.ekler[ben].duelloRed > 0; return (
    <Panel sinif="ist-duello" ust="Sıradaki maç düello" baslik={benim ? 'Meydan okudun' : `${adi(du.meydanOkuyan)} meydan okuyor`} onKapat={onKapat} alt={kilit || benim || red ? <>{hata && <p className="ist-hata" role="alert">{hata}</p>}{kilit ? <p className="ist-soluk">Maç başladı; düello artık değişmez.</p> : benim ? <button type="button" className="ist-dugme is-genis" disabled={mesgul} onClick={onGeri}>Düellodan vazgeç</button> : <button type="button" className="ist-dugme is-genis" disabled={mesgul} onClick={onRed}>Düelloyu reddet (Bugün git, yarın gel)</button>}</> : undefined}>
      <div className="ist-karsi"><Yuva baslik="Ortaya konan" id={du.konan} kim={du.meydanOkuyan} bos="" onAc={() => onBak(du.konan)} /><span className="ist-karsi-orta"><Ikon ad="duello" /></span><Yuva baslik="İstenen" id={du.istenen} kim={rakip(du.meydanOkuyan)} bos="" onAc={() => onBak(du.istenen)} /></div>
      <p className="ist-aciklama">Sıradaki maçı kazanan iki semti de alır. O maçta ayrıca ödül seçilmez.</p>
    </Panel>); }
  return (
    <Panel sinif="ist-duello" ust="Maçtan önce" baslik="Düello ilan et" onKapat={onKapat} alt={secim ? <>{hata && <p className="ist-hata" role="alert">{hata}</p>}<button type="button" className="ist-dugme is-ana is-genis" disabled={!istenen || !konan || mesgul} onClick={() => istenen && konan && onIlan(istenen, konan)}>{mesgul ? 'Kaydediliyor' : 'Meydan oku'}</button></> : undefined}>
      {kilit ? <p className="ist-aciklama">Sürmekte olan maçın ilk oyunu kaydedildi. Bir sonraki maçtan önce yeniden meydan okuyabilirsin.</p> : !sec.length ? <p className="ist-aciklama">Düello için, {adinin(o)} bir semtiyle aynı değer grubunda kendi semtin olmalı. Şu an uygun bir eşleşme yok.</p> : <>
        <div className="ist-karsi"><Yuva baslik="Ortaya koyduğun" id={konan} kim={ben} bos="Semt seç" acik={adim === 'konan'} onAc={istenen ? () => setAdim('konan') : undefined} /><span className="ist-karsi-orta"><Ikon ad="duello" /></span><Yuva baslik="İstediğin" id={istenen} kim={o} bos="Semt seç" acik={adim === 'istenen'} onAc={() => setAdim('istenen')} /></div>
        <p className="ist-aciklama">{adim === 'istenen' ? `${adinin(o)} hangi semtini istiyorsun?` : istenen && konan ? 'Maçı kazanan iki semti de alır; ayrıca ödül seçilmez.' : `Karşılığında aynı değerden hangi semtini ortaya koyuyorsun?`}</p>
        <ul className="ist-liste">{liste.map((s) => <SemtSatir key={s.id} s={s} kim={durum.semtler[s.id].sahip} secili={(adim === 'istenen' ? istenen : konan) === s.id} onSec={() => secYap(s.id)} />)}</ul></>}
    </Panel>
  );
}

export function VarlikPaneli({ oyun, ozet, bakiye, rozetler, baskan, onBaskan, onKapat, onSemt, onSimge }: { oyun: Oyun; ozet: Record<Taraf, Varlik>; bakiye: Record<Taraf, number>; rozetler: Record<Taraf, Rozet[]>; baskan: Taraf | null; onBaskan: () => void; onKapat: () => void; onSemt: (id: string) => void; onSimge: (id: string) => void }) {
  const [t, setT] = useState<Taraf>(oyun.ben), d = oyun.durum, semtler = YERLER.filter((s) => d.semtler[s.id].sahip === t), kapik = YERLER.filter((s) => d.semtler[s.id].sahip === rakip(t) && d.semtler[s.id].kapilan > 0), simge = SIMGE_YER.filter((s) => d.simgeler[s.id] === t), o = ozet[t], ek = d.ekler[t], haklar = [ek.ustGrup ? 'Sıradaki ödül bir üst değer grubundan' : '', ek.fazlaOtel ? 'Sıradaki ödülde bir otel fazla' : '', ek.duelloRed ? 'Rakibin bir düellosunu reddetme hakkı' : ''].filter(Boolean);
  return (
    <Panel ust="Mal varlığı" baslik={<span className="ist-adli">{adi(t)}{baskan === t && <Makam />}</span>} onKapat={onKapat}>
      <div className="ist-sekmeler" role="tablist">{(['ferhat', 'volkan'] as Taraf[]).map((k) => <button key={k} type="button" role="tab" aria-selected={t === k} onClick={() => setT(k)}><Isaret kim={k} />{adi(k)}</button>)}</div>
      <dl className="ist-ozet"><div><dt>Kasa</dt><dd>{para(bakiye[t])}</dd></div><div><dt>Maç başına kira</dt><dd>{para(o.kira)}</dd></div><div><dt>Semt</dt><dd>{o.semt}</dd></div><div><dt>Otel</dt><dd>{o.otel}{o.kapilan ? <small> ({o.kapilan} kapılmış)</small> : null}</dd></div><div><dt>Şehir değeri</dt><dd>{o.deger.toLocaleString('tr-TR')}</dd></div><div><dt>Ev</dt><dd>{o.ev}</dd></div></dl>
      <button type="button" className="ist-satir ist-baskan-satir" onClick={onBaskan}><Makam /><span className="ist-satir-ad"><b>{baskan ? `Belediye başkanı ${adi(baskan)}` : 'Belediye başkanı yok'}</b><small>Ay sonunda en değerli şehrin sahibi başkan olur</small></span><Ikon ad="ok" /></button>
      {haklar.length > 0 && <><h3>Kartlardan kalan haklar</h3><ul className="ist-etki">{haklar.map((h) => <li key={h}><Ikon ad="olay" /><span>{h}</span></li>)}</ul></>}
      <h3>Rozetler, {kazanilan(rozetler[t]).length} / {rozetler[t].length}</h3><RozetVitrini l={rozetler[t]} />
      {simge.length > 0 && <><h3>Simge yapılar</h3><div className="ist-hapler">{simge.map((s) => <button key={s.id} type="button" onClick={() => onSimge(s.id)}>{s.ad}</button>)}</div></>}
      {[5, 4, 3, 2, 1].map((g) => { const l = semtler.filter((s) => s.grup === g); return l.length ? <div key={g}><h3>{g}. değer <Deger grup={g} /></h3><ul className="ist-liste">{l.map((s) => { const k = d.semtler[s.id].kapilan; return <SemtSatir key={s.id} s={s} kim={t} onSec={() => onSemt(s.id)} sag={<span className="ist-sag">{para((otelSayisi(s) - k) * otelKirasi(s))}{k ? <small>{k} oteli kapılmış</small> : null}</span>} />; })}</ul></div> : null; })}
      {kapik.length > 0 && <><h3>{adinin(rakip(t))} semtlerinde kaptıkları</h3><ul className="ist-liste">{kapik.map((s) => <SemtSatir key={s.id} s={s} kim={rakip(t)} onSec={() => onSemt(s.id)} sag={<span className="ist-sag">{d.semtler[s.id].kapilan} otel<small>en çok {kapmaSiniri(s)}</small></span>} />)}</ul></>}
      {!semtler.length && <p className="ist-aciklama">{adi(t)} henüz semt almadı. İlk maçı kazanınca {adina(t)} ödül hakkı doğar.</p>}
    </Panel>
  );
}

export function Baskanlik({ oyun, ozet, onKapat }: { oyun: Oyun; ozet: Record<Taraf, Varlik>; onKapat: () => void }) {
  const d = oyun.durum, l = [...d.baskanlar].reverse(), en = Math.max(1, ozet.ferhat.deger, ozet.volkan.deger), fark = ozet.ferhat.deger - ozet.volkan.deger, once = fark > 0 ? 'ferhat' : fark < 0 ? 'volkan' : d.baskan;
  return (
    <Panel ust="Aylık başkanlık" baslik={d.baskan ? `Başkan ${adi(d.baskan)}` : 'Makam boş'} onKapat={onKapat}>
      <p className="ist-aciklama">Ay bitince (İstanbul saati) en değerli şehrin sahibi {UNVAN} olur. Ertesi ay rakibi, ödenen her kiranın %{ORANLAR.baskanlik.vergi}’unu vergi verir.</p>
      <h3>Bu ayın durumu</h3>
      {(['ferhat', 'volkan'] as Taraf[]).map((t) => <div key={t} className={`ist-yaris ${t}`}><span><Isaret kim={t} />{adi(t)}</span><b>{deger(ozet[t].deger)}</b><i style={{ transform: `scaleX(${ozet[t].deger / en})` }} /></div>)}
      <p className="ist-soluk">{once ? `Ay bugün bitse başkan ${adi(once)} olur.` : 'Değerler eşit; makam boş kalır.'}</p>
      <h3>Geçmiş başkanlar</h3>
      {l.length ? <ul className="ist-liste ist-baskanlar">{l.map((b) => <li key={b.ay}><Isaret kim={b.kim} /><span className="ist-satir-ad"><b>{b.kim ? adi(b.kim) : 'Makam boş'}</b><small>{ayAdi(b.ay)}</small></span><span className="ist-sag">{deger(b.deger.ferhat)}<small>{deger(b.deger.volkan)}</small></span></li>)}</ul> : <p className="ist-soluk">İlk tören ay sonunda yapılır.</p>}
    </Panel>
  );
}

export function Gecmis({ oyun, onKapat, onIzle }: { oyun: Oyun; onKapat: () => void; onIzle: (o: Olay) => void }) {
  const l = useMemo(() => { const g: { gun: string; o: Olay[] }[] = []; for (const o of [...oyun.durum.olaylar].reverse()) { const gun = new Date(o.zaman).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long', timeZone: 'Europe/Istanbul' }); if (g[g.length - 1]?.gun !== gun) g.push({ gun, o: [] }); g[g.length - 1].o.push(o); } return g; }, [oyun.durum]);
  return (
    <Panel ust={`${oyun.durum.sayilanMac} maç`} baslik="Oyunun geçmişi" onKapat={onKapat}>
      {!l.length && <p className="ist-aciklama">Oyun ilk maçla başlar.</p>}
      {l.map((g) => <div key={g.gun}><h3>{g.gun}</h3><ol className="ist-zaman">{g.o.map((o, i) => { const m = olayMetni(o), yer = o.tur === 'semt' || o.tur === 'otel' || o.tur === 'duello' || o.tur === 'simge'; const ic = <><Isaret kim={m.kim} /><span>{m.metin}{m.ek ? <small>{m.ek}</small> : null}</span><time>{new Date(o.zaman).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' })}</time></>; return <li key={i} className={o.tur === 'mac' ? 'is-mac' : ''}>{yer ? <button type="button" onClick={() => onIzle(o)} title="Haritada göster">{ic}</button> : <div>{ic}</div>}</li>; })}</ol></div>)}
    </Panel>
  );
}

export function Arama({ oyun, onKapat, onSemt, onSimge }: { oyun: Oyun; onKapat: () => void; onSemt: (id: string) => void; onSimge: (id: string) => void }) {
  const [m, setM] = useState(''), [i, setI] = useState(0), g = useRef<HTMLInputElement>(null); useEffect(() => g.current?.focus(), []);
  const l = useMemo(() => { const q = sade(m).trim(); if (!q) return []; const puan = (ad: string, ek = '') => { const a = sade(ad); return a.startsWith(q) ? 0 : a.split(' ').some((k) => k.startsWith(q)) ? 1 : a.includes(q) ? 2 : sade(ek).startsWith(q) ? 3 : 9; };
    return [...YERLER.map((s) => ({ t: 'semt' as const, s, p: puan(s.ad, s.ilce) })), ...SIMGE_YER.map((s) => ({ t: 'simge' as const, s, p: puan(s.ad) }))].filter((x) => x.p < 9).sort((a, b) => a.p - b.p || a.s.ad.localeCompare(b.s.ad, 'tr')).slice(0, 40); }, [m]);
  const ac = (x: (typeof l)[number]) => (x.t === 'semt' ? onSemt(x.s.id) : onSimge(x.s.id));
  return (
    <section className="ist-panel ist-arama" aria-label="Semt ara">
      <div className="ist-ara-kutu"><Ikon ad="ara" /><input ref={g} value={m} placeholder="Semt, ilçe ya da yapı ara" aria-label="Semt ara" autoComplete="off" spellCheck={false} onChange={(e) => { setM(e.target.value); setI(0); }} onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); setI(Math.min(l.length - 1, i + 1)); } else if (e.key === 'ArrowUp') { e.preventDefault(); setI(Math.max(0, i - 1)); } else if (e.key === 'Enter' && l[i]) ac(l[i]); else if (e.key === 'Escape') { e.stopPropagation(); onKapat(); } }} /><button type="button" className="ist-kare" onClick={onKapat} aria-label="Kapat"><Ikon ad="kapat" /></button></div>
      {m.trim() && <ul className="ist-liste ist-govde">{l.map((x, k) => (x.t === 'semt' ? <SemtSatir key={x.s.id} s={x.s} kim={oyun.durum.semtler[x.s.id].sahip} secili={k === i} onSec={() => ac(x)} /> : <li key={`y-${x.s.id}`}><button type="button" className="ist-satir" aria-pressed={k === i} onClick={() => ac(x)}><Isaret kim={oyun.durum.simgeler[x.s.id] ?? null} /><span className="ist-satir-ad"><b>{x.s.ad}</b><small>Simge yapı</small></span></button></li>))}{!l.length && <li className="ist-aciklama">Bu adla bir semt yok.</li>}</ul>}
    </section>
  );
}


