/** Maç başı ekranı: Büyük Maç sorusu, özel leg, otel düellosu teklifleri. İlk ok atılınca kapanır; hiçbirine dokunmadan da başlanır. */
import { useMemo, useState } from 'react';
import { itirazOlur, rakip, yapiGeliri, type Baslik, type Durum, type Taraf } from '../../ortak/istanbul/kurallar';
import type { BasIs, CanliBas } from '../../ortak/istanbul/canli';
import { adi, para, sade, semtBul, simgeBul } from '../arayuz/mantik';
import { Ikon, Isaret } from '../arayuz/parca';
import { istenebilir, karsiliklar, karsilikSozu, kazanirsan, legNeIcin, ozelSozu, teklifDustu, teklifSozu, yapiSozu, type LegIsi } from './bas';

const IKI: Taraf[] = ['ferhat', 'volkan'];
export function MacBasi({ durum, baslik, bas, legler, ben, hepsi, izle, bekleyen, basla, onBaslayan, onIs, onBasla }: {
  durum: Durum; baslik: Baslik; bas: CanliBas; legler: (LegIsi | null)[]; ben: Taraf; /** iki taraf da bu ekrandan basar */ hepsi: boolean; izle: boolean; /** daha katılmayan taraf */ bekleyen: Taraf | null;
  /** ilk leg'e başlayan */ basla: Taraf; onBaslayan?: () => void; onIs: (o: BasIs, kim: Taraf) => void; onBasla: () => void;
}) {
  const [teklif, setTeklif] = useState<{ leg: number } | null>(null), benler = izle ? [] : hepsi ? IKI : [ben], b = baslik.buyuk, oy = (t: Taraf) => (b && bas.oy[t] === b ? 1 : bas.oy[t] === 0 ? 0 : null), hayir = IKI.some((t) => oy(t) === 0), tamam = IKI.every((t) => oy(t) === 1), oz = baslik.ozel, soz = oz && ozelSozu(durum, oz, !!bas.i);
  const hakli = benler.filter((t) => bas.t.filter((x) => x.k === t).length < 2 && istenebilir(durum, t).length > 0), bosLeg = legler.map((x, i) => !x && oz?.leg !== i), teklifOlur = hakli.length > 0 && bosLeg.some(Boolean);
  return (
    <section className={`mb${b ? ' is-yapili' : ''}`} aria-label="Maç başı">
      <div className="mb-ic">
        {b && <div className="mb-buyuk">
          <p className="mb-ust">Büyük Maç</p><h2 className={simgeBul(b).ad.length > 22 ? 'is-uzun' : ''}>{simgeBul(b).ad}</h2>
          <p className="mb-soru">{tamam ? `Bu set ${yapiSozu(durum, b)} için.` : hayir ? 'Bu set normal oynanacak.' : `Bu seti ${yapiSozu(durum, b)} için oynuyorsunuz. Kabul ediyor musunuz?`}</p>
          <p className="mb-getiri">Kazanana günde {para(yapiGeliri(simgeBul(b)))}{durum.simgeler[b] ? `. ${adi(durum.simgeler[b])} savunuyor` : ''}</p>
          <div className="mb-oylar">{IKI.map((t) => {
            const v = oy(t), basar = benler.includes(t);
            return <div key={t} className={`mb-oy ${t}`}><p><Isaret kim={t} />{adi(t)}</p>{basar ? <span role="group" aria-label={`${adi(t)}: kabul`}><button type="button" className={v === 1 ? 'is-secili' : ''} aria-pressed={v === 1} onClick={() => onIs({ t: 'bas-oy', y: b }, t)}>Kabul</button><button type="button" className={`is-hayir${v === 0 ? ' is-secili' : ''}`} aria-pressed={v === 0} onClick={() => onIs({ t: 'bas-oy', y: 0 }, t)}>Hayır</button></span> : <b>{v === 1 ? 'Kabul etti' : v === 0 ? 'Hayır dedi' : bekleyen === t ? 'Bekleniyor' : 'Daha cevap vermedi'}</b>}</div>;
          })}</div>
        </div>}
        {soz && <div className="mb-ozel"><h3>{soz.baslik}</h3><p>{bas.i ? `${adi(bas.i)} itiraz etti, leg bedava ödüllü oldu. ` : ''}{soz.metin}</p>
          {oz!.tur === 'sinir' && !izle && (!bas.i ? benler.map((t) => <button key={t} type="button" onClick={() => onIs({ t: 'itiraz', i: -1, r: 1 }, t)}>{hepsi ? `${adi(t)} itiraz ediyor` : 'İtiraz et'}</button>) : benler.includes(bas.i) && <button type="button" onClick={() => onIs({ t: 'itiraz', i: -1, r: 0 }, bas.i!)}>İtirazdan vazgeç</button>)}</div>}
        <ol className="mb-legler" aria-label="Legler ne için">{legler.map((x, i) => (
          <li key={i} className={`${x ? `is-dolu ${x.ne} ${x.kim ?? ''}` : ''}`}><small>{i + 1}. leg</small>{x ? <span><b>{semtBul(x.semt).ad}{x.ne === 'sinir' && x.karsi !== x.semt && ` – ${semtBul(x.karsi!).ad}`}</b>{x.ne === 'bos' ? `${x.adet} bina` : x.ne === 'sinir' ? 'birer bina' : 'düello, 1 bina'}</span> : teklifOlur && bosLeg[i] ? <button type="button" aria-label={`${i + 1}. leg için düello teklif et`} onClick={() => setTeklif({ leg: i })}><Ikon ad="arti" /></button> : <i>–</i>}</li>))}</ol>
        {bas.t.length > 0 && <ul className="mb-teklifler">{bas.t.map((t, i) => {
          const r = rakip(t.k), dustu = teklifDustu(durum, bas.t, i), olur = itirazOlur(durum, bas.t, i), kart = durum.ekler[r].duelloRed > 0;
          return <li key={i} className={`${t.k}${dustu ? ' is-dustu' : ''}`}><p><Isaret kim={t.k} />{teklifSozu(t)}{!olur && !dustu && <small>Üst üste ikinci teklif, itiraz edilemez.</small>}</p>
            {dustu ? <><span>{adi(r)} {t.r === 2 ? 'kartla reddetti' : 'itiraz etti'}</span>{benler.includes(r) && <button type="button" onClick={() => onIs({ t: 'itiraz', i, r: 0 }, r)}>Vazgeç</button>}</>
              : <>{benler.includes(r) && olur && <button type="button" onClick={() => onIs({ t: 'itiraz', i, r: 1 }, r)}>İtiraz et</button>}{benler.includes(r) && !olur && kart && <button type="button" onClick={() => onIs({ t: 'itiraz', i, r: 2 }, r)}>Reddetme kartını kullan</button>}{benler.includes(t.k) && !t.r && <button type="button" className="is-sade" onClick={() => onIs({ t: 'teklif-sil', i }, t.k)}>Geri çek</button>}</>}</li>;
        })}</ul>}
      </div>
      <footer>
        <p>{bekleyen ? `${adi(bekleyen)} bekleniyor` : `İlk leg’e ${adi(basla)} başlıyor`}{onBaslayan && <button type="button" className="mb-baslayan" onClick={onBaslayan}>Değiştir</button>}</p>
        {teklifOlur && <button type="button" className="is-teklif" onClick={() => setTeklif({ leg: bosLeg.indexOf(true) })}>Düello teklif et</button>}
        <button type="button" className="is-basla" onClick={onBasla}>{izle ? 'Skora geç' : 'Başla'}</button>
      </footer>
      {teklif && teklifOlur && <TeklifKarti durum={durum} kimler={hakli} bosLeg={bosLeg} ilk={teklif.leg} sen={!hepsi} onKapat={() => setTeklif(null)} onGonder={(k, o, a, kar) => { setTeklif(null); onIs({ t: 'teklif', o, a, b: kar }, k); }} />}
    </section>
  );
}

function TeklifKarti({ durum, kimler, bosLeg, ilk, sen, onGonder, onKapat }: { durum: Durum; kimler: Taraf[]; bosLeg: boolean[]; ilk: number; sen: boolean; onGonder: (k: Taraf, leg: number, a: string, b: string | null) => void; onKapat: () => void }) {
  const [k, setK] = useState(kimler[0]), [leg, setLeg] = useState(ilk), [a, setA] = useState<string | null>(null), [kar, setKar] = useState<string | null | undefined>(undefined), [degis, setDegis] = useState(false), [ara, setAra] = useState('');
  const l = useMemo(() => istenebilir(durum, k), [durum, k]), r = rakip(k), gor = l.filter((id) => sade(semtBul(id).ad).includes(sade(ara).trim())), secenek = useMemo(() => (a ? karsiliklar(durum, k, a) : []), [durum, k, a]), kr = kar === undefined ? secenek[0] : kar;
  return (
    <div className="mc-sor" role="dialog" aria-label="Düello teklif et" onClick={(e) => { if (e.target === e.currentTarget) onKapat(); }} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onKapat(); } }}><div className={`mb-kart ${k}`}>
      <h3>Düello teklif et</h3>
      {kimler.length > 1 && <div className="mb-sec" role="group" aria-label="Kim teklif ediyor">{kimler.map((t) => <button key={t} type="button" aria-pressed={k === t} onClick={() => { setK(t); setA(null); setKar(undefined); }}><Isaret kim={t} />{adi(t)}</button>)}</div>}
      <p>{adi(r)} hangi semtten bir bina koysun?</p>
      {l.length > 8 && <input value={ara} onChange={(e) => setAra(e.target.value)} placeholder="Semt ara" aria-label="Semt ara" />}
      <ul className="mb-semtler">{gor.map((id) => { const x = durum.semtler[id]; return <li key={id}><button type="button" aria-pressed={a === id} onClick={() => { setA(id); setKar(undefined); setDegis(false); }}><b>{semtBul(id).ad}</b><span><Isaret kim={k} />{x[k]}<Isaret kim={r} />{x[r]}</span></button></li>; })}{!gor.length && <li><p>Böyle bir semt yok.</p></li>}</ul>
      <p>Hangi leg için?</p>
      <div className="mb-sec is-leg" role="group" aria-label="Leg">{bosLeg.map((v, i) => <button key={i} type="button" disabled={!v} aria-pressed={leg === i} onClick={() => setLeg(i)}>{i + 1}</button>)}</div>
      {a && <><p className="mb-sonuc"><b>{kazanirsan(durum, k, a, sen)}</b><span>{sen ? 'Kaybedersen' : 'Kaybederse'} {karsilikSozu(a, kr ?? null)} {sen ? 'verirsin' : 'verir'}.</span>{secenek.length > 1 && <button type="button" aria-expanded={degis} onClick={() => setDegis((v) => !v)}>Değiştir</button>}</p>
        {degis && <div className="mb-sec is-karsilik" role="group" aria-label="Karşılık">{secenek.slice(0, 11).concat(secenek.length > 11 && secenek.at(-1) === null ? [null] : []).map((x) => <button key={x ?? '-'} type="button" aria-pressed={kr === x} onClick={() => { setKar(x); setDegis(false); }}>{x ? semtBul(x).ad : karsilikSozu(a, null)}</button>)}</div>}</>}
      <button type="button" className="is-ana" disabled={!a || !bosLeg[leg]} onClick={() => a && onGonder(k, leg, a, kr ?? null)}>Teklif et</button><button type="button" onClick={onKapat}>Vazgeç</button>
    </div></div>
  );
}
/** Skorun altında duran küçük leg şeridi: hangi leg bir şey için oynanıyor, hangisindeyiz */
export const LegSeridi = ({ legler, su }: { legler: (LegIsi | null)[]; su: number }) => (legler.some(Boolean) ? <ol className="mb-serit" aria-label="Legler">{legler.map((x, i) => <li key={i} className={`${x ? `is-dolu ${x.kim ?? ''}` : ''}${i === su ? ' is-su' : i < su ? ' is-gecti' : ''}`} title={x ? `${i + 1}. leg: ${legNeIcin(x)}` : undefined}>{i + 1}</li>)}</ol> : null);
