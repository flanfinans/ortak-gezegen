/**
 * Kaydedilmeyen "Deneme maçı": tek başına, bota karşı da oynanabilir. Gerçek maç ekranından ayrıdır; kayıt, davet, sohbet, kart, akçe ve
 * ortak maç işlevlerinin hiçbirini tanımaz. Yaptığı tek istek 'oto-deneme'dir. Sınır sunucudadır (istanbul-6.sql): süren gerçek maç
 * varken açılmaz, başlayınca kapanır, öbür oyuncu ve seyirciler göremez.
 */
import { useEffect, useRef, useState } from 'react';
import type { OtoKare, OtoKisi } from '../../ortak/istanbul/autodarts';
import { yerelBellek } from '../../kopru';
import { rakip, type Taraf } from '../../ortak/istanbul/kurallar';
import { OkTahtasi, okYaz, useDik } from './OkTahtasi';
import { MAC_HEDEF, bitisYolu, canliKalan, kademe, type No } from '../../ortak/istanbul/mac';
import type { OtoDeneme } from '../../ortak/istanbul/oto';
import { adi } from '../arayuz/mantik';
import { Isaret } from '../arayuz/parca';
import { AcDugmesi, KimSorusu, acmaDinle, acmaHali, autodartsSayfasi } from './AdSerit';
import { EslemeSatiri } from './Esleme';
import type { OtoYer } from './esle';
import { SEBEP } from './autodarts';
import { DenemeHesabi, type DenemeGorunen } from './denemeHesap';
import { ekIste } from './ekIste';
import { KutlamaKatmani, SURE, type Gosteri } from './Kutlama';
import type { Ses } from './ses';
import './mac.css';
import './autodarts.css';

const KAPANDI: Record<NonNullable<OtoDeneme['neden']>, string> = { mac: 'Gerçek maç sürüyor. Deneme maçı onunla birlikte açılmaz.', kapali: 'Skor Autodarts’tan gelsin ayarı kapalı. Maç ayarından açınca deneme çalışır.', bitti: 'Deneme maçı kapandı.' };
const ARA = { oku: 600, hata: 1500 };
/** Denemede "bu kim?" cevabı yalnız bu cihazda durur; gerçek maçın eşlemesine karışmaz. İki hesap → Ferhat olanı */
const KIM = 'ist-deneme-kim', cift = (k: [OtoKisi, OtoKisi]) => [k[0].k, k[1].k].sort().join('|');
const kimOku = (): Record<string, string> => { try { const v = JSON.parse(yerelBellek.oku(KIM) ?? '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; } };
const kimYaz = (k: [OtoKisi, OtoKisi], yer: OtoYer) => yerelBellek.yaz(KIM, JSON.stringify(Object.fromEntries([...Object.entries(kimOku()).filter(([x]) => x !== cift(k)).slice(-19), [cift(k), k[yer[0] === 1 ? 0 : 1].k]])));
/** Önce bu cihazdaki cevap, sonra ortak eşleme. İkisi de yoksa tahmin edilmez */
const yerBul = (k: OtoKare, yer: OtoYer | null | undefined): OtoYer | null => { if (k.bot !== undefined) return yer ?? null; const f = kimOku()[cift(k.kisi)]; return f === k.kisi[0].k ? [1, 2] : f === k.kisi[1].k ? [2, 1] : yer ?? null; };

export function DenemeMaci({ ben, az, ses, onKapat }: { ben: Taraf; az: boolean; ses: Ses; onKapat: () => void }) {
  const [g, setG] = useState<DenemeGorunen | null>(null), [hal, setHal] = useState<{ yas: number | null; sebep?: OtoDeneme['sebep']; bag: boolean; kopuk: boolean }>({ yas: null, bag: true, kopuk: false }), [kapandi, setKapandi] = useState<OtoDeneme['neden'] | null>(null), [tur, setTur] = useState(0), [kim, setKim] = useState<{ kisi: [OtoKisi, OtoKisi]; yer: OtoYer | null } | null>(null), kimSec = useRef<(yer: OtoYer) => void>(() => {}), [, ciz] = useState(0), [kutla, setKutla] = useState<Gosteri | null>(null), kutlanan = useRef(''), no = useRef(0);
  const dik = useDik();
  useEffect(() => acmaDinle(() => ciz((n) => n + 1)), []);
  useEffect(() => {
    let dur = false, acildi = false, son = -1, z = 0, kare: OtoKare | null = null, sunucu: { yer?: OtoYer | null; bizim?: boolean } = {}, hesap = new DenemeHesabi(), eski = '';
    /** Oyuncular belli değilse skor gösterilmez, "bu kim?" sorulur; cevap gelince maç baştan doğru kişiye işlenir */
    const goster = (an: number) => {
      if (!kare) return; const k = kare, y = yerBul(k, sunucu.yer), z = `${k.am}|${y}`; setKim(k.bot === undefined ? { kisi: k.kisi, yer: y } : null); if (!y) { setG(null); eski = ''; return; } if (z !== eski) { eski = z; hesap = new DenemeHesabi(); }
      const ad = (n: No) => { const i = y[0] === n ? 0 : 1; return k.bot === i ? 'Bot' : k.bot !== undefined ? adi(ben) : (!sunucu.bizim && k.kisi[i].ad) || adi(n === 1 ? 'ferhat' : 'volkan'); }; setG(hesap.al(k, y, [ad(1), ad(2)], an));
    };
    kimSec.current = (y) => { if (kare) { kimYaz(kare.kisi, y); goster(Date.now()); } };
    const adim = async (): Promise<number | null> => {
      let c; try { c = await ekIste({ t: 'oto-deneme', is: acildi ? 'bak' : 'ac', ...(son >= 0 ? { no: son } : {}) }); } catch { if (!dur) setHal((h) => ({ ...h, kopuk: true })); return ARA.hata; } const v = c.deneme; if (dur) { if (!acildi) void ekIste({ t: 'oto-deneme', is: 'kapat' }).catch(() => null); return null; }
      if (!v?.acik) { setKapandi(v?.neden ?? 'bitti'); return null; } acildi = true; setHal({ yas: c.simdi - (v.sayfa ?? 0), sebep: v.sebep, bag: !!v.bag, kopuk: false });
      if (v.kare) kare = v.kare; const yeni = v.kare || son !== v.no || JSON.stringify(v.yer) !== JSON.stringify(sunucu.yer); sunucu = { yer: v.yer, bizim: v.bizim }; if (yeni) goster(c.simdi);
      son = v.no ?? -1; return ARA.oku;
    };
    const don = () => { void adim().then((ms) => { if (ms !== null && !dur) z = window.setTimeout(don, ms); }); }; don();
    return () => { dur = true; clearTimeout(z); if (acildi) void ekIste({ t: 'oto-deneme', is: 'kapat' }).catch(() => null); };
  }, [tur]);
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.key === 'Escape') onKapat(); }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, [onKapat]);
  // 100 ve üstü, üçüncü okla birlikte. Botun turu kutlanmaz
  const benNo: No = ben === 'ferhat' ? 1 : 2, d = g?.d, c = g?.canli, yer = d ? `${d.baslangic}|${d.oyunlar.length}|${d.oyunlar.at(-1)!.turlar.length}` : '', dolu = !!c && c.oyuncu === benNo && c.oklar.length === 3 && !canliKalan(d!.kalan[c.oyuncu], c).patladi;
  useEffect(() => {
    if (!dolu || kutlanan.current === yer) return; const k = kademe(c!.tur); if (!k) return; kutlanan.current = yer; setKutla({ no: ++no.current, tur: k, kim: ben, yazi: String(c!.tur) }); ({ yuz: () => ses.yuz(), yuzyirmi: () => ses.yuzYirmi(), yuzkirk: () => ses.yuzKirk(), yuzaltmis: () => ses.yuzAltmis(), yuzseksen: () => ses.yuzSeksen() })[k]();
  }, [dolu, yer, c?.tur]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!kutla) return; const z = setTimeout(() => setKutla(null), SURE[kutla.tur]); return () => clearTimeout(z); }, [kutla]);

  const ac = hal.bag ? acmaHali(hal.yas) : null, serit = (s: string, yazi: string, dugme?: React.ReactNode) => <div className={`mc-serit${s}`} role="status"><span>{yazi}</span>{dugme}</div>;
  const alt = hal.kopuk ? serit(' is-uyari', 'Bağlantı koptu, yeniden deneniyor.') : !hal.bag ? serit(' is-uyari', 'Bağlı bilgisayar yok. Maç ayarından “Bu bilgisayarı bağla”ya basın.') : ac === 'aciliyor' ? serit('', 'Autodarts açılıyor.') : ac === 'ac' ? serit(' is-uyari is-ad-ac', 'Autodarts sayfası kapalı.', <AcDugmesi />) : hal.sebep && hal.sebep !== 'bot' ? serit(' is-uyari', SEBEP[hal.sebep]) : kim && !kim.yer ? <KimSorusu kisi={kim.kisi} yalniz onSec={(n) => { if (n[0]) kimSec.current(n as [1 | 2, 1 | 2]); }} /> : g?.uymaz ? serit(' is-uyari', 'Autodarts’taki puan okunamadı.') : g?.bitti ? serit('', 'Autodarts’ta maç bitti. Yenisini açınca buraya gelir.') : null;
  const okTahtasi = d && <div className="mc-okt"><OkTahtasi oklar={c?.oyuncu === d.sira && !d.kazanan ? c.oklar : []} yerler={c?.yerler} kim={d.sira === 1 ? 'ferhat' : 'volkan'} /></div>;
  const kolon = (n: No) => {
    const t: Taraf = n === 1 ? 'ferhat' : 'volkan', sira = d!.sira === n && !d!.kazanan, cn = sira && c?.oklar.length ? c : null, ck = cn ? canliKalan(d!.kalan[n], cn) : null, yol = sira && !cn ? bitisYolu(d!.kalan[n]) : [], sonT = d!.oyunlar.at(-1)!.turlar.filter((x) => x[0] === n).at(-1)?.[1];
    return (
      <section className={`mc-kisi k${n} ${t}${sira ? ' is-sira' : ''}`} aria-label={`${d!.oyuncular[n - 1]}: ${ck?.kalan ?? d!.kalan[n]} kaldı`}>
        <i className="mc-cizgi" /><h2><Isaret kim={t} buyuk />{d!.oyuncular[n - 1]}</h2>
        <ol className="mc-oyunlar" aria-label={`${d!.skor[n]} leg`}>{Array.from({ length: MAC_HEDEF }, (_, k) => <li key={k} className={k < d!.skor[n] ? 'is-dolu' : ''} />)}</ol>
        <div className="mc-kalan">{ck?.kalan ?? d!.kalan[n]}</div>
        <dl className="mc-ist"><div><dt>Son tur</dt><dd>{sonT ?? '–'}</dd></div></dl>
        <div className="mc-alt">{cn ? <p className={`mc-atilan${ck!.patladi ? ' is-patladi' : ''}`}>{[0, 1, 2].map((o) => <b key={o} className={o < cn.oklar.length ? 'is-dolu' : ''}>{o < cn.oklar.length ? okYaz(cn.oklar[o]) : ''}</b>)}<span>{ck!.patladi ? 'Patladı' : cn.tur}</span></p> : yol.length ? <p className="mc-yol" aria-label="Bitiriş önerisi">{yol.map((o, k) => <b key={k}>{okYaz(o)}</b>)}</p> : null}</div>
      </section>);
  };
  return (
    <div className="dn" role="dialog" aria-label="Deneme maçı" lang="tr"><div className="mc is-tuslu">
      <header className="dn-ust"><b className="dn-etiket">Deneme, kaydedilmiyor</b>{kim?.yer && !kapandi && <EslemeSatiri kisi={kim.kisi} yer={[kim.yer[0], kim.yer[1]]} onDegistir={() => kimSec.current([kim.yer![1], kim.yer![0]])} />}<button type="button" onClick={onKapat}>Denemeyi kapat</button></header>
      {kapandi ? <main className="dn-orta"><p>{KAPANDI[kapandi]}</p>{kapandi === 'bitti' && <button type="button" onClick={() => { ses.uyandir(); setKapandi(null); setG(null); setKim(null); setTur((n) => n + 1); void autodartsSayfasi(); }}>Yeniden aç</button>}</main>
        : !d ? <main className="dn-orta"><p>{kim ? 'Oklar bekliyor, seçince doğru kişiye yazılır.' : 'Autodarts’ta maçı açın, skor burada görünür. Bota karşı maç da olur.'}</p>{alt}</main>
          : <main className="mc-tahta">{kolon(1)}<section className="mc-orta" aria-label={`Legler ${d.skor[1]}-${d.skor[2]}`}><p>Leg</p><strong><span>{d.skor[1]}</span><i>–</i><span>{d.skor[2]}</span></strong>{!dik && okTahtasi}</section>{kolon(2)}{dik && okTahtasi}{alt}</main>}
      <KutlamaKatmani g={kutla} az={az} onGec={() => setKutla(null)} />
    </div></div>);
}
/** "Maç ayarı"ndaki bölüm */
export const DenemeAyar = ({ kapali, ben, onAc }: { /** neden açılmıyor; açılabiliyorsa boş */ kapali: string; ben: Taraf; onAc: () => void }) => (
  <section className="ad-ayar" aria-label="Deneme maçı"><h3>Deneme maçı</h3><p className="ist-aciklama is-dar">{kapali || `Tek başına, bota karşı da oynanır. Hiçbir şey kaydedilmez, ${adi(rakip(ben))} ve seyirciler görmez.`}</p><p className="ad-dugmeler"><button type="button" className="ist-dugme" disabled={!!kapali} onClick={onAc}>Deneme maçı aç</button></p></section>);
