/** Oyun ekranları: tapu kartı, ev seçimi, Genişle, Big Fish ve yapı seçimi, varlıklar, başkanlık, geçmiş, arama. */
import { GelirAyrinti } from './kart';
import { useEffect, useMemo, useRef, useState } from 'react';
import { GECISLER, ORANLAR, apartmanKirasi, alimDene, alimTutari, alinabilir, bigFishSemtleri, bosOtel, cogunluk, evMi, otelFiyati, otelKirasi, otelSayisi, otelleri, rakip, semtKirasi, yapiGeliri, type Olay, type Taraf } from '../../ortak/istanbul/kurallar';
import type { Oyun } from './oyun';
import { SIMGE_YER, YAPILAR, YERLER, adi, adinin, eksikOtel, para, paylar, sade, semtBul, simgeBul, tarihSaat, type FishHak, type SemtYer, type SimgeHak, type Varlik } from './mantik';
import { Ikon, Isaret, Oteller, Panel } from './parca';
import { OLAY_ADI, UNVAN, ayAdi, deger, kartBul, kartSonucu, yuzdeSoz } from './metin';
import { Makam, RozetSirasi, RozetVitrini, kazanilan } from './rozet';
import { ATIS_ADI } from './mantik';
import { binaSozu, binalar, siradakiler } from './oteller';
import type { Rozet } from '../../ortak/istanbul/rozetler';

/** Haritada öne çıkacak semtler: adın yanına yazı; soluk: parası yetmiyor */
export type Adaylar = Map<string, { yazi: string; soluk: boolean }> | null;
const SemtSatir = ({ s, kim, sag, secili, soluk, onSec }: { s: SemtYer; kim: Taraf | null; sag?: React.ReactNode; secili?: boolean; soluk?: boolean; onSec: () => void }) => (
  <li><button type="button" className={`ist-satir${soluk ? ' is-soluk' : ''}`} aria-pressed={secili} onClick={onSec}><Isaret kim={kim} /><span className="ist-satir-ad"><b>{s.ad}</b><small>{s.ilce}</small></span>{sag}</button></li>
);
/** Haritada dokunulan semt, açık seçim ekranına buradan gelir */
const useHaritaSec = (f: (id: string) => void) => { const r = useRef(f); r.current = f; useEffect(() => { const g = (e: Event) => r.current((e as CustomEvent<string>).detail); addEventListener('ist-harita-sec', g); return () => removeEventListener('ist-harita-sec', g); }, []); };
const artik = (o: Olay) => (o.s ?? []).map(([id, y]) => (y ? `${semtBul(id).ad} artık ${adinin(y)}` : `${semtBul(id).ad} artık sahipsiz`)).join(', ');
export const olayMetni = (o: Olay): { kim: Taraf | null; metin: string; ek?: string } => {
  const ek = (...l: string[]) => [...l, artik(o)].filter(Boolean).join('. ') || undefined;
  switch (o.tur) {
    case 'mac': return { kim: o.kazanan, metin: `${adi(o.kazanan)} seti ${o.skor[0]}-${o.skor[1]} kazandı`, ek: `Kasasına ${para(o.akce)}` };
    case 'al': return { kim: o.kim, metin: `${adi(o.kim)} ${semtBul(o.semt).ad} semtinden ${o.adet} bina aldı`, ek: ek(para(o.tutar)) };
    case 'al-geri': return { kim: o.kim, metin: `${adi(o.kim)} ${semtBul(o.semt).ad} alımını geri aldı`, ek: ek(para(o.tutar)) };
    case 'ev-sec': return { kim: o.kim, metin: 'Başlangıç semtleri işaretlendi', ek: (['ferhat', 'volkan'] as Taraf[]).filter((t) => o.evler[t]).map((t) => `${adi(t)}: ${semtBul(o.evler[t]!).ad}`).join(', ') };
    case 'atis': return { kim: o.kim, metin: `${adi(o.kim)}: ${ATIS_ADI[o.ne]}`, ek: ek(o.akce ? `Kasasına ${para(o.akce)}` : 'Bir semt kazandı', o.semt ? `${semtBul(o.semt).ad} semtinde 1 bina` : '') };
    case 'big-fish': return { kim: o.kim, metin: `${adi(o.kim)} Big Fish’le ${semtBul(o.semt).ad} semtini aldı` };
    case 'ozel-leg': return { kim: o.kazanan, metin: `${adi(o.kazanan)} özel leg’i kazandı`, ek: ek(`${semtBul(o.semt).ad} semtinden ${o.adet} bina`) };
    case 'otel-duello': return { kim: o.kazanan, metin: `${adi(o.kazanan)} bina düellosunu kazandı`, ek: ek(o.semt ? `${semtBul(o.semt).ad} semtinden 1 bina` : `${adi(rakip(o.kazanan))} ${para(o.akce)} ödedi`) };
    case 'duello-red': return { kim: o.kim, metin: `${adi(o.kim)} bina düellosunu kartla reddetti` };
    case 'buyuk-mac': return { kim: o.kim, metin: o.onceki === o.kim ? `${adi(o.kim)} ${simgeBul(o.yapi).ad} yapısını korudu` : `${adi(o.kim)} Büyük Maç’ı kazandı`, ek: o.onceki === o.kim ? undefined : `${simgeBul(o.yapi).ad} artık ${adinin(o.kim)}` };
    case 'simge': return { kim: o.kim, metin: `${adi(o.kim)} serinin yapısını seçti`, ek: simgeBul(o.simge).ad };
    case 'kart': return { kim: o.kim, metin: `${adi(o.kim)} şans kartı çekti: ${kartBul(o.kart).ad}`, ek: ek(kartSonucu(o)) };
    case 'ev': return { kim: o.kim, metin: `Taraftarlar ${semtBul(o.semt).ad} semtine ${o.adet} ev kurdu` };
    case 'kira': return { kim: null, metin: 'Günün kirası', ek: `${adi('ferhat')} ${para(o.otel.ferhat + o.yapi.ferhat)}, ${adi('volkan')} ${para(o.otel.volkan + o.yapi.volkan)}${o.vergi && o.vergi.tutar > 0 ? `. ${adi(rakip(o.vergi.kim))} başkana ${para(o.vergi.tutar)} vergi verdi` : ''}` };
    case 'baskan': return { kim: o.kim, metin: o.kim ? `${ayAdi(o.ay)} başkanı ${adi(o.kim)}` : `${ayAdi(o.ay)} başkansız geçiyor`, ek: `Şehir değeri ${deger(o.deger.ferhat)} – ${deger(o.deger.volkan)}` };
    case 'sehir-olayi': return { kim: null, metin: OLAY_ADI[o.cesit], ek: `${o.semtler.slice(0, 3).map((s) => semtBul(s).ad).join(', ')}: kira ${yuzdeSoz(o.yuzde)}` };
    case 'eski-mac': return { kim: o.kim, metin: `Eski maçların karşılığı: ${o.mac} maç`, ek: para(o.akce) };
    case 'eski-sonuc': return { kim: null, metin: `Eski sonuç: ${o.no}. maç, ${o.skor[0]}-${o.skor[1]}`, ek: `Set başına ${para(ORANLAR.eskiSetAkce)}` };
  }
};
const semtli = (o: Olay, id: string) => ('semt' in o && o.semt === id) || !!o.p?.some((q) => q[0] === id) || !!o.s?.some((q) => q[0] === id);
/** Bu tarafın semtin sahibi olması için ne gerektiğini söyler */
const sahipSozu = (oyun: Oyun, s: SemtYer, ek = 0) => { const d = oyun.durum, ben = oyun.ben, x = eksikOtel(d, s, ben), y = d.semtler[s.id].sahip; if (y === ben) return 'Bu semt senin.'; if (y) return `Bu semt ${adinin(y)}; çoğunluğu ancak düelloyla alırsın.`; if (x === null) return 'Kalan boş binalar çoğunluğa yetmez.'; return x - ek <= 0 ? 'Semt senin olur.' : `Semtin sahibi olmak için ${x - ek} bina daha gerekir.`; };

/** Semtin binaları: oteller gerçek adlarıyla, apartmanlar sayıyla; önce Ferhat'ınkiler, sonra Volkan'ınkiler, sonra boşlar */
const BinaListesi = ({ semt, f, v, toplam }: { semt: string; f: number; v: number; toplam: number }) => <ul className="ist-otel-adlari" aria-label="Binalar">{binalar(semt, f, v, toplam).flatMap((g) => [
  ...g.oteller.map((ad) => <li key={ad}><Isaret kim={g.kim} /><span>{ad}</span></li>), ...(g.apartman ? [<li key={`a${g.kim}`}><Isaret kim={g.kim} /><span>{g.apartman} apartman</span></li>] : [])])}</ul>;

export function Tapu({ oyun, id, onKapat, onGenisle, rozetler, alt }: { oyun: Oyun; id: string; rozetler?: Record<Taraf, Rozet[]>; alt?: React.ReactNode; onKapat: () => void; /** verilmezse satın alma düğmesi yok */ onGenisle?: (id: string) => void }) {
  const s = semtBul(id), d = oyun.durum.semtler[id], n = otelSayisi(s), kira = otelKirasi(s), bos = bosOtel(oyun.durum, s), gecmis = useMemo(() => oyun.durum.olaylar.filter((o) => o.tur !== 'kira' && semtli(o, id)).reverse(), [oyun.durum, id]), alinir = useMemo(() => !!onGenisle && alinabilir(oyun.durum, oyun.ben).includes(id), [oyun, id, onGenisle]), sinirda = GECISLER.filter((g) => g[0] === id || g[1] === id);
  const etki = useMemo(() => { const l: { metin: string; sure: string }[] = [], t = oyun.durum.an; for (const e of oyun.durum.etkiler) if (e.semt === id && e.bitis > t) l.push({ metin: e.tur === 'kapali' ? `${adi(e.kim!)}: 1 bina mühürlü, kira getirmez` : e.tur === 'zam' ? `Kaçak kat: ${adinin(e.kim!)} kirası ${yuzdeSoz(e.yuzde)}` : `${oyun.girdi.olaylar?.find((x) => `olay-${x.id}` === e.kaynak)?.baslik ?? 'Şehir olayı'}: kira ${yuzdeSoz(e.yuzde)}`, sure: `${Math.max(1, Math.ceil((e.bitis - t) / 86_400_000_000))} gün daha` }); if (d.ev) l.push({ metin: `${d.ev} ev, her biri günde ${para(ORANLAR.ev.kira)}`, sure: 'Taraftarlardan ve imar affından' }); return l; }, [oyun, id, d]);
  const evi = (['ferhat', 'volkan'] as Taraf[]).find((t) => oyun.durum.evler[t] === id);
  return (
    <section className={`ist-panel ist-tapu ${d.sahip ?? 'bos'}`} aria-label={`${s.ad} tapu kartı`}>
      <div className="ist-senet">
        <div className="ist-senet-ust"><span>Tapu senedi</span><span>No {String(YERLER.indexOf(s) + 1).padStart(3, '0')}</span></div>
        <h2>{s.ad}</h2><p className="ist-ilce">{s.ilce}</p>
        <div className="ist-muhur"><Isaret kim={d.sahip} buyuk /></div>
        <p className="ist-sahip">{d.sahip ? <>Sahibi <b>{adi(d.sahip)}</b>{oyun.durum.baskan === d.sahip && <Makam />}</> : d.ferhat && d.volkan ? 'Sahibi yok, ikinizin de binası var' : 'Sahibi yok'}{evi && <small className="ist-evi"><Ikon ad="ev" />{adinin(evi)} başlangıç semti</small>}</p>
        {d.sahip && rozetler && <RozetSirasi l={rozetler[d.sahip]} />}
        <dl className="ist-alanlar"><div><dt>Bir binanın fiyatı</dt><dd>{para(otelFiyati(s))}</dd></div>{(s.otel ?? 0) > 0 && <div><dt>Otelin günlük kirası</dt><dd>{para(kira)}</dd></div>}<div><dt>Apartmanın günlük kirası</dt><dd>{para(apartmanKirasi(s, ORANLAR, oyun.durum.an))}</dd></div></dl>
        <div className="ist-otel-kutu"><Oteller f={d.ferhat} v={d.volkan} toplam={n} />
          <ul className="ist-kira">{(['ferhat', 'volkan'] as Taraf[]).filter((t) => d[t]).map((t) => <li key={t}><Isaret kim={t} /><span>{d[t]} bina{d.sahip === t ? ', sahibi olduğu için %50 fazla' : ''}</span><b>{para(semtKirasi(oyun.durum, s, t))}</b></li>)}{bos > 0 && <li><Isaret kim={null} /><span>{bos} boş bina</span></li>}</ul>
          {!d.sahip && <p className="ist-soluk">Semt, {n} binanın en az {cogunluk(s)} tanesini alanın olur.</p>}
          <BinaListesi semt={id} f={d.ferhat} v={d.volkan} toplam={n} />
        </div>
        {sinirda.length > 0 && <p className="ist-soluk ist-gecis">{sinirda.map((g) => `${semtBul(g[0] === id ? g[1] : g[0]).ad} (${g[2] === 'kopru' ? 'köprü' : g[2] === 'tunel' ? 'tünel' : 'vapur'})`).join(', ')} ile bağlı.</p>}
        {etki.length > 0 && <ul className="ist-etki">{etki.map((e, i) => <li key={i}><Ikon ad="olay" /><span>{e.metin}<small>{e.sure}</small></span></li>)}</ul>}
        <details className="ist-gecmis-kisa" open={gecmis.length > 0 && gecmis.length < 4}><summary>Geçmişi{gecmis.length ? ` (${gecmis.length})` : ''}</summary>{gecmis.length ? <ol>{gecmis.map((o, i) => { const m = olayMetni(o); return <li key={i}><Isaret kim={m.kim} /><span>{m.metin}{m.ek ? <small>{m.ek}</small> : null}</span><time>{tarihSaat(o.zaman)}</time></li>; })}</ol> : <p className="ist-soluk">Henüz kimse bina almadı.</p>}</details>
      </div>
      <button type="button" className="ist-kare ist-tapu-kapat" onClick={onKapat} aria-label="Kapat"><Ikon ad="kapat" /></button>
      {(alinir || alt) && <footer>{alinir && <button type="button" className="ist-dugme is-ana" onClick={() => onGenisle!(id)}><Ikon ad="genis" />Buradan bina al</button>}{alt}</footer>}
    </section>
  );
}

/** Başlangıç semtleri: Ferhat önce kendininkini, sonra Volkan'ınkini işaretler; Volkan kendisininkini ilk sete kadar değiştirebilir */
export function EvSecimi({ oyun, onKapat, onBak, onAl, mesgul, hata }: { oyun: Oyun; onKapat: () => void; onBak: (id: string | null) => void; onAl: (v: { semt?: string; konan?: string }) => void; mesgul: boolean; hata: string }) {
  const { durum: d, ben } = oyun, ikisi = ben === 'ferhat' && d.evSecen !== 'volkan', sira: Taraf[] = ikisi ? ['ferhat', 'volkan'] : [ben], [secim, setSecim] = useState<Record<Taraf, string | null>>({ ...d.evler }), [adim, setAdim] = useState<Taraf>(sira[0]), [ara, setAra] = useState('');
  const olur = (id: string) => { const s = semtBul(id); return secim[rakip(adim)] !== id && !evMi({ evler: { ...d.evler, [adim]: null } }, id) && (otelleri(d, s, rakip(adim)) === 0 || d.evler[rakip(adim)] === id); }, sec = (id: string) => { if (!olur(id)) return; setSecim({ ...secim, [adim]: id }); onBak(id); }; useHaritaSec(sec);
  const l = useMemo(() => { const q = sade(ara).trim(); return YERLER.filter((s) => !q || sade(s.ad).includes(q) || sade(s.ilce).startsWith(q)).sort((a, b) => a.ad.localeCompare(b.ad, 'tr')).slice(0, q ? 40 : 257); }, [ara]), sonraki = sira[sira.indexOf(adim) + 1], degisti = sira.some((t) => secim[t] !== d.evler[t]), s = secim[adim] ? semtBul(secim[adim]!) : null;
  return (
    <Panel sinif="ist-ev-sec" ust="Başlangıç" baslik={adim === ben ? 'Kendi semtini seç' : `${adinin(adim)} semtini seç`} onKapat={onKapat}
      alt={<>{hata && <p className="ist-hata" role="alert">{hata}</p>}{sonraki ? <button type="button" className="ist-dugme is-ana is-genis" disabled={!secim[adim]} onClick={() => { setAdim(sonraki); setAra(''); if (secim[sonraki]) onBak(secim[sonraki]); }}>{s ? `Devam: ${adinin(sonraki)} semti` : 'Haritadan ya da listeden seç'}</button> : <button type="button" className="ist-dugme is-ana is-genis" disabled={sira.some((t) => !secim[t]) || !degisti || mesgul} onClick={() => onAl({ ...(secim.ferhat !== d.evler.ferhat && sira.includes('ferhat') ? { semt: secim.ferhat! } : {}), ...(secim.volkan !== d.evler.volkan && sira.includes('volkan') ? { konan: secim.volkan! } : {}) })}>{mesgul ? 'Kaydediliyor' : d.evler[ben] ? 'Değiştir' : 'Başlat'}</button>}</>}>
      {ben === 'volkan' && d.evSecen === 'ferhat' && d.evler.volkan && <p className="ist-not">{adi('ferhat')} başlangıç semtini {semtBul(d.evler.volkan).ad} olarak işaretledi. İlk set oynanana kadar değiştirebilirsin.</p>}
      {ikisi && <div className="ist-sekmeler" role="tablist">{sira.map((t) => <button key={t} type="button" role="tab" aria-selected={adim === t} onClick={() => { setAdim(t); if (secim[t]) onBak(secim[t]); }}><Isaret kim={t} />{secim[t] ? semtBul(secim[t]!).ad : adi(t)}</button>)}</div>}
      <p className="ist-aciklama">Harita buradan büyür. Semtin çoğunluğu bedava gelir ve hiç kaybedilmez; kalan otellerini yalnız sahibi alabilir. Yalnız semt adı saklanır.</p>
      <input className="ist-suz" value={ara} placeholder="Semt ara" aria-label="Semt ara" autoComplete="off" spellCheck={false} onChange={(e) => setAra(e.target.value)} />
      <ul className="ist-liste">{l.map((x) => <SemtSatir key={x.id} s={x} kim={secim.ferhat === x.id ? 'ferhat' : secim.volkan === x.id ? 'volkan' : d.semtler[x.id].sahip} secili={secim[adim] === x.id} soluk={!olur(x.id) && secim[adim] !== x.id} onSec={() => sec(x.id)} />)}</ul>
    </Panel>
  );
}

/** Genişle: oteli olan semtlerden ve komşularından otel alma */
export function Genisle({ oyun, ilk, kapali, onKapat, onBak, onAdaylar, onAl, mesgul, hata }: { oyun: Oyun; ilk: string | null; /** set sürüyor */ kapali: boolean; onKapat: () => void; onBak: (id: string | null) => void; onAdaylar: (a: Adaylar) => void; onAl: (id: string, adet: number) => void; mesgul: boolean; hata: string }) {
  const { durum: d, ben } = oyun, kasa = d.bakiye[ben], [secili, setSecili] = useState<string | null>(ilk), [adet, setAdet] = useState(1);
  const l = useMemo(() => alinabilir(d, ben).map(semtBul).map((s) => ({ s, tutar: alimTutari(d, ben, s, 1), bizim: otelleri(d, s, ben) })).sort((a, b) => Number(a.tutar > kasa) - Number(b.tutar > kasa) || Number(!a.bizim) - Number(!b.bizim) || a.s.ad.localeCompare(b.s.ad, 'tr')), [d, ben, kasa]);
  useEffect(() => { onAdaylar(kapali ? null : new Map(l.map((x) => [x.s.id, { yazi: x.tutar.toLocaleString('tr-TR'), soluk: x.tutar > kasa }]))); }, [l, kapali]); // eslint-disable-line react-hooks/exhaustive-deps
  const x = l.find((q) => q.s.id === secili), s = x?.s ?? null, sec = (id: string) => { if (!l.some((q) => q.s.id === id)) return; setSecili(id); setAdet(1); onBak(id); }; useHaritaSec(sec); useEffect(() => { if (ilk) { setSecili(ilk); setAdet(1); } }, [ilk]);
  const bos = s ? bosOtel(d, s) : 0, eksik = s ? eksikOtel(d, s, ben) : null, enCok = s ? Math.max(1, Math.min(bos, Math.floor(kasa / Math.max(1, x!.tutar)))) : 1, n = Math.min(adet, Math.max(1, bos)), tutar = s ? alimTutari(d, ben, s, n) : 0, p = s ? paylar(d, s, ben) : null, neden = s ? alimDene(d, ben, s.id, n) : null, simdi = s ? d.semtler[s.id] : null;
  const fazla = s && simdi ? (() => { const y = { ...simdi, [ben]: simdi[ben] + n }; if (y[ben] >= cogunluk(s)) y.sahip = ben; return semtKirasi({ ...d, semtler: { [s.id]: y } }, s, ben) - semtKirasi(d, s, ben); })() : 0;
  const adlar = s && simdi ? binaSozu(siradakiler(s.id, ben, simdi.ferhat, simdi.volkan, otelSayisi(s), n)) : null;
  if (kapali || !d.evler.ferhat || !d.evler.volkan) return <Panel ust="Genişle" baslik={<>Kasanda {para(kasa)}</>} onKapat={onKapat}><p className="ist-aciklama">{kapali ? 'Set sürerken bina alınmaz. Set bitince buradan genişlersin.' : 'Önce iki başlangıç semti de işaretlenmeli. Kazandığın akçe bu arada birikir.'}</p></Panel>;
  return (
    <Panel sinif="ist-genisle" ust="Genişle" baslik={<>Kasanda {para(kasa)}</>} onKapat={onKapat}
      alt={s ? <>{hata && <p className="ist-hata" role="alert">{hata}</p>}
        <p className="ist-onay"><b>{s.ad}, {n} bina, {para(tutar)}.</b> {simdi!.sahip !== ben && eksik !== null && n >= eksik ? 'Semt senin olur. ' : ''}{neden === 'para-yetmiyor' ? `Kasanda ${para(tutar - kasa)} eksik.` : `Kasanda ${para(kasa - tutar)} kalır.`}</p>
        <button type="button" className="ist-dugme is-ana is-genis" disabled={!!neden || mesgul} onClick={() => onAl(s.id, n)}>{mesgul ? 'Kaydediliyor' : 'Satın al'}</button></> : undefined}>
      {s && p ? <div className="ist-secim">
        <div className="ist-secim-ad"><Isaret kim={simdi!.sahip} buyuk /><span><b>{s.ad}</b><small>{s.ilce}</small></span><button type="button" className="ist-kare" onClick={() => { setSecili(null); onBak(null); }} aria-label="Listeye dön"><Ikon ad="kapat" /></button></div>
        <Oteller f={simdi!.ferhat} v={simdi!.volkan} toplam={otelSayisi(s)} yeni={{ kim: ben, adet: n }} />
        {n <= bos && adlar && <p className="ist-alinacak">{adlar}</p>}
        <p className="ist-paylar"><b>Sen {p.ben}</b><span>{adi(rakip(ben))} {p.o}</span><span>boş {p.bos}</span></p>
        <p className="ist-soluk">{sahipSozu(oyun, s, 0)}</p>
        <div className="ist-adet"><button type="button" className="ist-dugme" aria-label="Bir bina azalt" disabled={n <= 1} onClick={() => setAdet(n - 1)}><Ikon ad="eksi" /></button><strong aria-live="polite">{n} bina</strong><button type="button" className="ist-dugme" aria-label="Bir bina artır" disabled={n >= enCok} onClick={() => setAdet(n + 1)}><Ikon ad="arti" /></button></div>
        {eksik !== null && eksik > 1 && eksik !== n && <button type="button" className="ist-dugme is-genis is-kisa" disabled={alimTutari(d, ben, s, eksik) > kasa} onClick={() => setAdet(eksik)}>Çoğunluğu al: {eksik} bina, {para(alimTutari(d, ben, s, eksik))}</button>}
        <dl className="ist-alanlar"><div><dt>Bir binanın fiyatı</dt><dd>{para(x!.tutar)}</dd></div><div><dt>Günlük kiran artar</dt><dd>+{para(fazla)}</dd></div></dl>
        {d.ekler[ben].yarim > 0 && <p className="ist-not">“Tapuda tanıdık” kartın var: bu alım yarı fiyatına.</p>}
      </div> : <><p className="ist-aciklama">Binan olan semtlerden ve komşularından alabilirsin. Haritada parlayan bir semte dokun ya da listeden seç.{d.ekler[ben].yarim > 0 ? ' Sıradaki alımın yarı fiyatına.' : ''}</p>
        <ul className="ist-liste">{l.map((q) => <SemtSatir key={q.s.id} s={q.s} kim={d.semtler[q.s.id].sahip} soluk={q.tutar > kasa} onSec={() => sec(q.s.id)} sag={<span className="ist-sag">{para(q.tutar)}<small>{q.bizim ? `${q.bizim} binan var, ` : ''}{bosOtel(d, q.s)} boş</small></span>} />)}</ul></>}
    </Panel>
  );
}

export function BigFishSecimi({ oyun, hak, onKapat, onBak, onAdaylar, onAl, mesgul, hata }: { oyun: Oyun; hak: FishHak; onKapat: () => void; onBak: (id: string | null) => void; onAdaylar: (a: Adaylar) => void; onAl: (id: string) => void; mesgul: boolean; hata: string }) {
  const d = oyun.durum, [secili, setSecili] = useState<string | null>(null), l = useMemo(() => bigFishSemtleri(d, hak.kim).map(semtBul).sort((a, b) => otelFiyati(b) - otelFiyati(a) || a.ad.localeCompare(b.ad, 'tr')), [d, hak.kim]), alacak = (s: SemtYer) => cogunluk(s) - otelleri(d, s, hak.kim);
  useEffect(() => { onAdaylar(new Map(l.map((s) => [s.id, { yazi: '', soluk: false }]))); }, [l]); // eslint-disable-line react-hooks/exhaustive-deps
  const sec = (id: string) => { if (l.some((s) => s.id === id)) { setSecili(id); onBak(id); } }; useHaritaSec(sec); const s = secili ? semtBul(secili) : null;
  return (
    <Panel ust="Big Fish" baslik="Bir semt senin olsun" onKapat={onKapat} alt={<>{hata && <p className="ist-hata" role="alert">{hata}</p>}{s && <p className="ist-onay"><b>{s.ad}</b>: {alacak(s)} bina bedava. Semt senin olur.</p>}<button type="button" className="ist-dugme is-ana is-genis" disabled={!s || mesgul} onClick={() => s && onAl(s.id)}>{mesgul ? 'Kaydediliyor' : s ? `${s.ad} benim olsun` : 'Semtini seç'}</button></>}>
      <p className="ist-aciklama">170’i Big Fish’le bitirdin. Sahipsiz bir semt seç; komşu olması gerekmez, oradan da genişleyebilirsin.</p>
      <ul className="ist-liste">{l.map((x) => <SemtSatir key={x.id} s={x} kim={null} secili={secili === x.id} onSec={() => sec(x.id)} sag={<span className="ist-sag">{alacak(x)} bina<small>tanesi {para(otelFiyati(x))}</small></span>} />)}</ul>
    </Panel>
  );
}

const gunluk = (id: string) => `günde ${para(yapiGeliri(simgeBul(id)))}`;
export function SimgeSecimi({ oyun, hak, onKapat, onBak, onAl, mesgul, hata }: { oyun: Oyun; hak: SimgeHak; onKapat: () => void; onBak: (id: string) => void; onAl: (id: string) => void; mesgul: boolean; hata: string }) {
  const [secili, setSecili] = useState<string | null>(null), bos = YAPILAR.filter((s) => !oyun.durum.simgeler[s.id]).sort((a, b) => yapiGeliri(b) - yapiGeliri(a) || a.ad.localeCompare(b.ad, 'tr'));
  return (
    <Panel ust={`${hak.seriNo}. seri senin`} baslik="Bir yapı seç" onKapat={onKapat} alt={<>{hata && <p className="ist-hata" role="alert">{hata}</p>}<button type="button" className="ist-dugme is-ana is-genis" disabled={!secili || mesgul} onClick={() => secili && onAl(secili)}>{mesgul ? 'Kaydediliyor' : secili ? `${simgeBul(secili).ad} benim olsun` : 'Yapını seç'}</button></>}>
      <p className="ist-aciklama">Seriyi kazandın. Sahipsiz bir yapı senin olur ve her gün gelir getirir.</p>
      <ul className="ist-liste">{bos.map((s) => <li key={s.id}><button type="button" className="ist-satir" aria-pressed={secili === s.id} onClick={() => { setSecili(s.id); onBak(s.id); }}><Isaret kim={null} /><span className="ist-satir-ad"><b>{s.ad}</b></span><span className="ist-sag">{gunluk(s.id)}</span></button></li>)}</ul>
    </Panel>
  );
}

export function VarlikPaneli({ oyun, ozet, bakiye, rozetler, baskan, onBaskan, onKapat, onSemt, onSimge, ilk, onTaraf }: { ilk: Taraf; onTaraf: (t: Taraf) => void; oyun: Oyun; ozet: Record<Taraf, Varlik>; bakiye: Record<Taraf, number>; rozetler: Record<Taraf, Rozet[]>; baskan: Taraf | null; onBaskan: () => void; onKapat: () => void; onSemt: (id: string) => void; onSimge: (id: string) => void }) {
  const t = ilk, d = oyun.durum, hepsi = YERLER.filter((s) => d.semtler[s.id][t]).map((s) => ({ s, kira: semtKirasi(d, s, t) })).sort((a, b) => b.kira - a.kira), semtler = hepsi.filter((x) => d.semtler[x.s.id].sahip === t), oteli = hepsi.filter((x) => d.semtler[x.s.id].sahip !== t), simge = YAPILAR.filter((s) => d.simgeler[s.id] === t), o = ozet[t], ek = d.ekler[t], haklar = [ek.yarim ? 'Sıradaki satın alması yarı fiyatına' : '', ek.duelloRed ? 'Rakibin bir bina düellosunu reddetme hakkı' : ''].filter(Boolean);
  const liste = (l: typeof hepsi) => <ul className="ist-liste">{l.map(({ s, kira }) => <SemtSatir key={s.id} s={s} kim={d.semtler[s.id].sahip} onSec={() => onSemt(s.id)} sag={<span className="ist-sag">{para(kira)}<small>{d.semtler[s.id][t]} / {otelSayisi(s)} bina</small></span>} />)}</ul>;
  return (
    <Panel ust="Günlük gelir ve mal varlığı" baslik={<span className="ist-adli">{adi(t)}{baskan === t && <Makam />}</span>} onKapat={onKapat}>
      <div className="ist-sekmeler" role="tablist">{(['ferhat', 'volkan'] as Taraf[]).map((k) => <button key={k} type="button" role="tab" aria-selected={t === k} onClick={() => onTaraf(k)}><Isaret kim={k} />{adi(k)}</button>)}</div>
      <GelirAyrinti oyun={oyun} t={t} onSemt={onSemt} onSimge={onSimge} />
      <h3>Mal varlığı</h3><dl className="ist-ozet"><div><dt>Kasa</dt><dd>{para(bakiye[t])}</dd></div><div><dt>Günlük gelir</dt><dd>{para(o.kira + o.yapiKira)}</dd></div><div><dt>Semt</dt><dd>{o.semt}</dd></div><div><dt>Bina</dt><dd>{o.otel}</dd></div><div><dt>Şehir değeri</dt><dd>{o.deger.toLocaleString('tr-TR')}</dd></div><div><dt>Ev</dt><dd>{o.ev}</dd></div></dl>
      <button type="button" className="ist-satir ist-baskan-satir" onClick={onBaskan}><Makam /><span className="ist-satir-ad"><b>{baskan ? `Belediye başkanı ${adi(baskan)}` : 'Belediye başkanı yok'}</b><small>Ay sonunda en değerli şehrin sahibi başkan olur</small></span><Ikon ad="ok" /></button>
      {haklar.length > 0 && <><h3>Kartlardan kalan haklar</h3><ul className="ist-etki">{haklar.map((h) => <li key={h}><Ikon ad="olay" /><span>{h}</span></li>)}</ul></>}
      {simge.length > 0 && <><h3>Yapıları, günde {para(o.yapiKira)}</h3><ul className="ist-liste">{simge.map((s) => <li key={s.id}><button type="button" className="ist-satir" onClick={() => onSimge(s.id)}><Isaret kim={t} /><span className="ist-satir-ad"><b>{s.ad}</b></span><span className="ist-sag">{para(yapiGeliri(s))}</span></button></li>)}</ul></>}
      {semtler.length > 0 && <><h3>Semtleri</h3>{liste(semtler)}</>}
      {oteli.length > 0 && <><h3>Binası olduğu semtler</h3>{liste(oteli)}</>}
      {!hepsi.length && <p className="ist-aciklama">{adi(t)} henüz haritada yok. Başlangıç semti işaretlenince buradan görünür.</p>}
      <h3>Rozetler, {kazanilan(rozetler[t]).length} / {rozetler[t].length}</h3><RozetVitrini l={rozetler[t]} />
    </Panel>
  );
}

export function Baskanlik({ oyun, ozet, onKapat }: { oyun: Oyun; ozet: Record<Taraf, Varlik>; onKapat: () => void }) {
  const d = oyun.durum, l = [...d.baskanlar].reverse(), en = Math.max(1, ozet.ferhat.deger, ozet.volkan.deger), fark = ozet.ferhat.deger - ozet.volkan.deger, once = fark > 0 ? 'ferhat' : fark < 0 ? 'volkan' : d.baskan;
  return (
    <Panel ust="Aylık başkanlık" baslik={d.baskan ? `Başkan ${adi(d.baskan)}` : 'Makam boş'} onKapat={onKapat}>
      <p className="ist-aciklama">Ay bitince (İstanbul saati) en değerli şehrin sahibi {UNVAN} olur. Ertesi ay rakibinin her günkü kirasının %{ORANLAR.baskanlik.vergi}’u vergi olarak ona gider.</p>
      <h3>Bu ayın durumu</h3>
      {(['ferhat', 'volkan'] as Taraf[]).map((t) => <div key={t} className={`ist-yaris ${t}`}><span><Isaret kim={t} />{adi(t)}</span><b>{deger(ozet[t].deger)}</b><i style={{ transform: `scaleX(${ozet[t].deger / en})` }} /></div>)}
      <p className="ist-soluk">{once ? `Ay bugün bitse başkan ${adi(once)} olur.` : 'Değerler eşit; makam boş kalır.'}</p>
      <h3>Geçmiş başkanlar</h3>
      {l.length ? <ul className="ist-liste ist-baskanlar">{l.map((b) => <li key={b.ay}><Isaret kim={b.kim} /><span className="ist-satir-ad"><b>{b.kim ? adi(b.kim) : 'Makam boş'}</b><small>{ayAdi(b.ay)}</small></span><span className="ist-sag">{deger(b.deger.ferhat)}<small>{deger(b.deger.volkan)}</small></span></li>)}</ul> : <p className="ist-soluk">İlk tören ay sonunda yapılır.</p>}
    </Panel>
  );
}

export const olayYeriVar = (o: Olay) => o.tur === 'simge' || o.tur === 'buyuk-mac' || (o.tur !== 'kira' && !!(o.s?.length || o.p?.length));
export function Gecmis({ oyun, onKapat, onIzle }: { oyun: Oyun; onKapat: () => void; onIzle: (o: Olay) => void }) {
  const l = useMemo(() => { const g: { gun: string; o: Olay[] }[] = []; for (const o of [...oyun.durum.olaylar].reverse()) { if (o.tur === 'kira' && !(o.otel.ferhat + o.otel.volkan + o.yapi.ferhat + o.yapi.volkan)) continue; const gun = new Date(o.zaman).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long', timeZone: 'Europe/Istanbul' }); if (g[g.length - 1]?.gun !== gun) g.push({ gun, o: [] }); g[g.length - 1].o.push(o); } return g; }, [oyun.durum]);
  return (
    <Panel ust={`${oyun.durum.sayilanMac} set`} baslik="Oyunun geçmişi" onKapat={onKapat}>
      {!l.length && <p className="ist-aciklama">Oyun ilk setle başlar.</p>}
      {l.map((g) => <div key={g.gun}><h3>{g.gun}</h3><ol className="ist-zaman">{g.o.map((o, i) => { const m = olayMetni(o); const ic = <><Isaret kim={m.kim} /><span>{m.metin}{m.ek ? <small>{m.ek}</small> : null}</span><time>{new Date(o.zaman).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' })}</time></>; return <li key={i} className={o.tur === 'mac' ? 'is-mac' : ''}>{olayYeriVar(o) ? <button type="button" onClick={() => onIzle(o)} title="Haritada göster">{ic}</button> : <div>{ic}</div>}</li>; })}</ol></div>)}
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
      {m.trim() && <ul className="ist-liste ist-govde">{l.map((x, k) => (x.t === 'semt' ? <SemtSatir key={x.s.id} s={x.s} kim={oyun.durum.semtler[x.s.id].sahip} secili={k === i} onSec={() => ac(x)} /> : <li key={`y-${x.s.id}`}><button type="button" className="ist-satir" aria-pressed={k === i} onClick={() => ac(x)}><Isaret kim={oyun.durum.simgeler[x.s.id] ?? null} /><span className="ist-satir-ad"><b>{x.s.ad}</b><small>Yapı</small></span></button></li>))}{!l.length && <li className="ist-aciklama">Bu adla bir semt yok.</li>}</ul>}
    </section>
  );
}


