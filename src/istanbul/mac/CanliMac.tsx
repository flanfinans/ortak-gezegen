/**
 * Canlı maç ekranı: bilgisayarda ve televizyonda maç boyunca açık durur. Skor hangi kaynaktan gelirse gelsin yalnız ortak
 * maç olaylarını (MacOlayi) okur. Üstte canlı İstanbul, altta skor tablosu; elle girişte en altta tuşlar.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { kopru, yerelBellek } from '../../kopru';
import { serilerim } from '../arayuz/seriler';
import { Defter, ORANLAR, an, hesapla, macBasligi, macIciIsle, rakip, taraf, type Baslik, type Durum, type Olay, type Taraf } from '../../ortak/istanbul/kurallar';
import { MAC_HEDEF, bitisYolu, canliKalan, digerNo, kademe as kademeAdi, kutlamaBul, macAc, macHesapla, macKaydi, macPaketle, oklardanOzel, ortalama, ozelOlur, turSonucu, yakIsareti, type Kutlama, type MacDurumu, type MacOlayi, type No } from '../../ortak/istanbul/mac';
import { enAzOk } from '../../ortak/istanbul/dokum';
import type { Sayi } from '../../ortak/istanbul/izleyici';
import type { Sehir } from '../motor/sehir';
import { adi, adida, adinin, simgeBul } from '../arayuz/mantik';
import { kartBul } from '../arayuz/metin';
import type { Oyun } from '../arayuz/oyun';
import { Isaret } from '../arayuz/parca';
import { Makam, RozetSirasi } from '../arayuz/rozet';
import { ROZETLER, rozetleriHesapla, type Rozet, type RozetId } from '../../ortak/istanbul/rozetler';
import { Gezgin, duraklar, type Durak } from './gezgin';
import { legeGetir } from './esitlik';
import { icSoz, legIsleri, legNeIcin, yayinLegleri } from './bas';
import { LegSeridi, MacBasi } from './MacBasi';
import { kaynakBul, type KaynakId } from './kaynak';
import { OkTahtasi, okYaz, useDik } from './OkTahtasi';
import { TAHTA_YAYINI_ACIK } from '../../ortak/kopruTipleri';
import { OtoOturum, legBitti, yereleUygula, type OtoIs } from './otomatik';
import type { Okuyucu } from './okuyucu';
import { dokumu, macKaydet, oncelikli, useOtoKayit, type KayitHali } from './kayit';
import { SohbetAlani, useSohbet } from './Sohbet';
import { otoSerit } from './OtoSerit';
import { EslemeSatiri, useEsleme } from './Esleme';
import { KartYuzu, KutlamaKatmani, SURE, SonucSeridi, buyukMu, kademeMi, ozelGosteri, type Gosteri } from './Kutlama';
import { SonEkran } from './SonEkran';
import type { Ses } from './ses';
import { GelenGidenYazisi, IzleyenListesi, IzleyenOzeti, IzleyenSatiri, gelenYaziOku, gelenYaziSec, izleyenSayisi } from './Izleyenler';
import { IzleyiciDavet, TaraftarAdlari, yayinYap, type Izleyiciler } from './Izleyici';
import { BOS_BAS, basAnlasma, basIsle, burada, canliHesap, kisiNo, okuyor, oynandi, sonDiger, yazabilir, type BasIs, type CanliBas, type CanliOlay } from '../../ortak/istanbul/canli';
import { ortakOlaylar, type OrtakIstemci } from './ortak';
import { kapanisHaberi } from './davet';
import { DuzeltKarti, BitisSeridi, OrtakSerit, SiraKarti, SkorSorusu } from './OrtakSerit';
import { useGecis } from '../../kamera/useGecis';
import { gecisAni } from '../../ortak/istanbul/gecis';
import { KameraSahnesi, useKameralar } from '../../kamera/Sahne';
import { BONUS_LEG } from '../../ortak/istanbul/izleyici';
import { SesDugmesi, SesDurumu } from '../../kamera/SesYeri';
import { Kameralar, kameraVar, oyuncuSor } from './Kameralar';
import { KameraOzeti } from './KameraOzeti';
import { OTO } from '../../ortak/istanbul/oto';
import { KimSorusu, sayfayiAcikTut } from './AdSerit';
import { AutodartsOkuma } from './autodarts';
import { HazirlikSatiri } from './HazirlikSatiri';
import { kameraMaddeleri, sesMaddesi, type HazirMadde } from './hazirOlus';
import { useKamKayit, useYerelKamera } from './yerelKamera';
import './mac.css';
import './kamerali.css';

export const MAC_YEREL = 'ist-mac';
export type MacAyari = { kaynak: KaynakId; ucret: number };
const KISILER: [Taraf, Taraf] = ['ferhat', 'volkan'];
const HIZLI = [26, 41, 45, 60, 81, 85, 100, 121, 140, 180];
const iso = (ms: number) => new Date(ms).toISOString();
export const ondalik = (n: number) => n.toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

const kademeSesi = (s: Ses, k: NonNullable<Kutlama>) => ({ yuz: () => s.yuz(), yuzyirmi: () => s.yuzYirmi(), yuzkirk: () => s.yuzKirk(), yuzaltmis: () => s.yuzAltmis(), yuzseksen: () => s.yuzSeksen(), bitis: () => s.bitis(), mac: () => s.mac() })[k]();
/** Süren maçın kart, atış ve leg sonuçları: kurallarla aynı işlev, durumun kopyası üstünde. bl null: eski düzen, yalnız kartlar */
export function icOlaylar(durum: Durum, d: MacDurumu, bl: Baslik | null): Olay[] {
  const k: Durum = { ...durum, semtler: structuredClone(durum.semtler), bakiye: { ...durum.bakiye }, ekler: structuredClone(durum.ekler), itirazli: { ...durum.itirazli }, haklar: [...durum.haklar], etkiler: [...durum.etkiler], olaylar: [] };
  macIciIsle(new Defter(k), { id: 'canli', oyuncu1: d.oyuncular[0], oyuncu2: d.oyuncular[1], baslangic: iso(d.baslangic), bitis: iso(d.baslangic) }, an(iso(d.baslangic)), d.oyunlar, bl ? d.bas : null, d.ozel, bl); return k.olaylar;
}

/** Sayarak değişen büyük rakam */
function Rakam({ n, az, sinif }: { n: number; az: boolean; sinif?: string }) {
  const el = useRef<HTMLSpanElement>(null), son = useRef(n);
  useEffect(() => { const a = son.current, e = el.current!; son.current = n; if (a === n || az || Math.abs(a - n) > 181) { e.textContent = String(n); return; } let k = 0; const t0 = performance.now(); const f = (t: number) => { const u = Math.min(1, (t - t0) / 520), y = 1 - (1 - u) ** 3; e.textContent = String(Math.round(a + (n - a) * y)); if (u < 1) k = requestAnimationFrame(f); }; k = requestAnimationFrame(f); return () => { cancelAnimationFrame(k); e.textContent = String(n); }; }, [n, az]);
  return <span ref={el} className={sinif}>{n}</span>;
}

export function CanliMac({ oyun, S, ilk, ayar, az, telefon, deneme, komut, rozetler, iz, ortak, okuyucu, ses: sesi, izle = false, onKatil, onCik, onKaydedildi, onIc }: {
  oyun: Oyun; S: Sehir | null; ilk: MacOlayi[]; ayar: MacAyari; az: boolean; telefon: boolean; deneme: boolean; rozetler: Record<Taraf, Rozet[]>;
  /** deneme çubuğundan gelen istek */ komut: { no: number; ad: string } | null; iz: Izleyiciler; onCik: (birakildi: boolean) => void; onKaydedildi: () => void;
  /** iki panelin ortak maçı (yoksa maç yalnız bu cihazda) */ ortak?: OrtakIstemci | null; /** ortak maçın skor okuyucusu: ekran kapanınca da sürer */ okuyucu: Okuyucu; /** "Başlat" dokunuşunda açılan ses */ ses: Ses; /** bu ekran yalnız izler */ izle?: boolean; onKatil?: () => void; /** maç içinde kazanılanlar: şehir hemen gösterir */ onIc: (l: Olay[]) => void;
}) {
  const [l, setL] = useState(ilk), lRef = useRef(ilk), d = useMemo(() => macHesapla(l), [l]), dRef = useRef(d), oyunRef = useRef(oyun); oyunRef.current = oyun;
  const [giris, setGiris] = useState(''), girisRef = useRef(''), [uyari, setUyari] = useState(''), [sahne, setSahne] = useState<Gosteri[]>([]), sahneRef = useRef<Gosteri[]>([]), [kartlar, setKartlar] = useState<{ kim: Taraf; kart: string; no: number }[]>([]), [sonuclar, setSonuclar] = useState<{ no: number; kim: Taraf | null; baslik: string; metin: string; semt?: string }[]>([]), sonuc = sonuclar[0] ?? null;
  const [tv, setTv] = useState(false), tvRef = useRef(false), [sakin, setSakin] = useState(false), [sesAcik, setSesAcik] = useState(sesi.acik), ses = useRef<Ses | null>(sesi), [bitirSor, setBitirSor] = useState(false), [davetAcik, setDavetAcik] = useState(false), [durak, setDurak] = useState<Durak | null>(null), [perde, setPerde] = useState(false), [hiz, setHiz] = useState(1), hizRef = useRef(1), zor = useRef(false), no = useRef(0), durSon = useRef(0);
  const [kayit, setKayit] = useState<KayitHali>({ d: 'yok' }), kayitRef = useRef(kayit); kayitRef.current = kayit;
  // —— ortak maç: kim yazabilir, tahminli sıra
  const om = ortak?.mac ?? null, oe = ortak ? ortak.e() : [], ben = oyun.ben, ortakRef = useRef(ortak); ortakRef.current = ortak; const [duzelt, setDuzelt] = useState<{ i: number; eski: number } | null>(null);
  const yazarMi = (n: No) => { const o = ortakRef.current; return !o || (!izle && !!o.mac && yazabilir(o.mac, ben, n, o.simdi())); }, yazarRef = useRef(yazarMi); yazarRef.current = yazarMi;
  const yerelOto = useRef<OtoOturum | null>(null), [, otoCiz] = useState(0), oto = { get current() { return ortakRef.current ? okuyucu.oturum : yerelOto.current; } }, okunuyor = ortak ? !!om && okuyor(om, ortak.simdi()) : !!oto.current?.yazar, okunuyorRef = useRef(false); okunuyorRef.current = okunuyor && !d.bekleyen;
  const siraSonda = (() => { const x = oe.at(-1); return (typeof x === 'object' && x.t === 'sira') || (om?.duz?.ne === 'son' && om.duz.n === oe.length); })();
  const hepsiBende = !ortak || (!!om && yazarMi(1) && yazarMi(2)), oh = ortak && om ? canliHesap(om.ba, oe) : null, sonBen = oh ? oh.son[kisiNo(ben)] : -1, geriOlur = !ortak || (!!oh && !izle && Math.max(oh.son[1], oh.son[2]) >= 0 && (hepsiBende || siraSonda || sonBen === Math.max(oh.son[1], oh.son[2])));
  // —— maç başı: duyurular başlangıç anından bulunur, anlaşmalar ilk ata kadar değişir
  const yeni = ortak ? ortak.s >= 2 && !!om?.m : oyun.s >= 2, [yerelBas, setYerelBas] = useState<CanliBas>(() => { const b = macHesapla(ilk).bas; return { oy: b.y ? { ferhat: b.y, volkan: b.y } : {}, ...(b.i ? { i: 'ferhat' as const } : {}), t: b.t ?? [] }; }), bas = ortak ? om?.m ?? BOS_BAS : yerelBas;
  const baslikSon = useRef<Baslik | null>(null), baslik = useMemo(() => (kayitRef.current.d === 'oldu' ? baslikSon.current : (baslikSon.current = yeni ? macBasligi(oyun.durum, iso(d.baslangic)) : null)), [yeni, oyun.durum, d.baslangic]), baslikRef = useRef(baslik); baslikRef.current = baslik;
  const atisYok = !d.kazanan && d.oyunlar.length === 1 && !d.oyunlar[0].turlar.length && !oe.length, [basKapali, setBasKapali] = useState(true), basAcik = !!baslik && atisYok && !basKapali, basRef = useRef(basAcik); basRef.current = basAcik;
  const legler = useMemo(() => legIsleri(oyun.durum, baslik, d.bas), [oyun.durum, baslik, d.bas]), legNo = d.oyunlar.length - 1, legIsi = d.kazanan ? null : legler[legNo] ?? null, buyukYapi = baslik?.buyuk && d.bas.y === baslik.buyuk ? baslik.buyuk : null;
  const elle = ayar.kaynak !== 'sim', kisi = d.oyuncular.map((a) => taraf(a)!) as [Taraf, Taraf], kimdir = (n: No) => kisi[n - 1];
  // süren turun okları: bu cihaz okuyorsa ondan, yoksa öbür panelden. Puan oklar çekilince kesinleşir, ekranda her okta düşer
  const okur = oto.current?.yazar ? oto.current.canli : null, omOk = !okur && om?.ok && om.ok.n === oe.length ? { oyuncu: om.ok.kim, tur: om.ok.p, oklar: om.ok.l, yerler: om.ok.y } : null, canliTur = (okur ?? omOk)?.oyuncu === d.sira && !d.bekleyen && !d.kazanan ? okur ?? omOk : null, erken = useRef<{ yer: string; p: number } | null>(null), turYeri = `${d.oyunlar.length}.${d.oyunlar.at(-1)?.turlar.length ?? 0}`;

  // —— kutlama sırası
  const sahneKoy = (f: (g: Gosteri[]) => Gosteri[]) => { sahneRef.current = f(sahneRef.current); setSahne(sahneRef.current); };
  const gec = useCallback(() => sahneKoy((g) => g.slice(1)), []);
  const ilkSahne = sahne[0];
  // —— canlı kamera: atan oyuncunun kameralarına göre düzen (kamera yoksa ekran aynen eskisi gibidir). Ok tahtaya saplanınca tahta kamerası gösterilir; kutlama ve sesi bu bitince başlar
  const bitti = !!d.kazanan && !sahne.length, kSor = useMemo(() => (kameraVar() ? oyuncuSor() : null), []), kam = useKameralar(ortak && om?.durum !== 'birakildi' && !bitti ? kSor : null, ben, !izle), { duzen, tut } = useGecis(ortak && om ? gecisAni(d, om.id, canliTur?.oklar.length ?? 0, kimdir) : null, kam, !!ortak?.okuyan), oynayan = tut ? undefined : ilkSahne;
  const sesler = useRef<(() => void)[]>([]), sesZ = useRef(0), sesle = (f: () => void) => { sesler.current.push(f); }; useEffect(() => { if (!sesler.current.length) return; clearTimeout(sesZ.current); const cal = () => { for (const f of sesler.current.splice(0)) f(); }; if (tut) sesZ.current = window.setTimeout(cal, tut); else cal(); }); useEffect(() => () => clearTimeout(sesZ.current), []);
  useEffect(() => { if (!oynayan) return; const z = setTimeout(gec, SURE[oynayan.tur]); return () => clearTimeout(z); }, [oynayan, gec]);

  // —— olay işleme
  const yay = useCallback((o: MacOlayi): boolean => {
    if (!ortakRef.current && (kayitRef.current.d === 'suruyor' || kayitRef.current.d === 'oldu')) return false;
    const once = dRef.current, yl = [...lRef.current, o], sonra = macHesapla(yl); if ((o.tur === 'atis' && sonra.sonAtis?.no === once.sonAtis?.no) || (o.tur === 'oyun-bitti' && sonra.bekleyen)) return false;
    lRef.current = yl; dRef.current = sonra; setL(yl); const s = ses.current!, oy = oyunRef.current, kim = (n: No) => taraf(sonra.oyuncular[n - 1])!;
    if (o.tur === 'duzeltme') { sahneKoy(() => []); setKartlar([]); setSonuclar([]); return true; }
    if (o.tur === 'atis') { s.tur(); }
    const k0 = kutlamaBul(once, sonra), er = erken.current, kutlandi = o.tur === 'atis' && !!er && er.p === o.puan && er.yer === `${once.oyunlar.length}.${once.oyunlar.at(-1)?.turlar.length ?? 0}`, k = kutlandi && k0 !== 'mac' && k0 !== 'bitis' ? null : k0, n = ++no.current; if (o.tur === 'atis') erken.current = null; const ekle = (g: Omit<Gosteri, 'no'>) => sahneKoy((x) => [...x.filter((q) => q.tur === 'mac'), { ...g, no: n }]);
    if (o.tur === 'ozel') { const t = sonra.oyunlar[sonra.ozel.at(-1)?.[0] ?? 0]?.turlar[sonra.ozel.at(-1)?.[1] ?? 0]; if (sonra.ozel.length > once.ozel.length && t) { const su = sahneRef.current[0], g = { ...ozelGosteri(kim(t[0]), o.x, su), no: n }; sahneKoy((x) => (g.tur !== 'uc-triple' && g.tur !== 'uc-double' ? [g] : [...x.filter((q) => q.tur === 'mac' || q.tur === 'oyun' || q.tur === 'bitis'), g])); s.oyun(); } }
    const balik = sonra.ist[1].bitisler.length + sonra.ist[2].bitisler.length > once.ist[1].bitisler.length + once.ist[2].bitisler.length && o.tur === 'oyun-bitti' && sonra.ist[o.oyuncu].bitisler.at(-1) === 170; if (balik && k !== 'mac') ekle({ tur: 'big-fish', kim: kim(o.oyuncu), yazi: 'BIG FISH', alt: '170 ile bitirdi' });
    else if (k === 'yuzaltmis' && o.tur === 'atis' && o.puan === 170) ekle({ tur: 'big-fish', kim: kim(o.oyuncu), yazi: 'BIG FISH', alt: '170' });
    else if (k === 'mac') ekle({ tur: 'mac', kim: kim(sonra.kazanan!), yazi: `${sonra.skor[sonra.kazanan!]}–${sonra.skor[digerNo(sonra.kazanan!)]}` });
    else if (o.tur === 'oyun-bitti') { const b = sonra.ist[o.oyuncu].bitisler.at(-1)!, yazi = `${sonra.skor[1]}–${sonra.skor[2]}`; ekle(k === 'bitis' ? { tur: 'bitis', kim: kim(o.oyuncu), yazi: String(b), alt: yazi } : { tur: 'oyun', kim: kim(o.oyuncu), yazi, alt: o.ok === 1 && !o.yak ? 'Tek okla bitirdi' : `${b} bitirdi` }); }
    else if (k && o.tur === 'atis') ekle({ tur: k as Gosteri['tur'], kim: kim(o.oyuncu), yazi: String(o.puan) });
    if (o.tur === 'oyun-bitti') durSon.current = performance.now() + 3200; if (balik || (k === 'yuzaltmis' && o.tur === 'atis' && o.puan === 170)) sesle(() => s.balik()); else if (k) sesle(() => kademeSesi(s, k)); else if (o.tur === 'oyun-bitti') sesle(() => s.oyun());
    // kart ve fırsat sonuçları (kurallarla aynı hesap)
    const a = new Set(icOlaylar(oy.durum, once, baslikRef.current).map((x) => JSON.stringify(x))), haber: { no: number; kim: Taraf; baslik: string; metin: string; semt?: string }[] = [];
    for (const x of icOlaylar(oy.durum, sonra, baslikRef.current)) {
      if (a.has(JSON.stringify(x))) continue; if (x.tur === 'kart') setKartlar((q) => [...q, { kim: x.kim, kart: x.kart, no: ++no.current }]); const y = icSoz(x); if (y) haber.push({ no: ++no.current, ...y });
    }
    if (haber.length) setSonuclar((q) => [...q, ...haber]);
    // ilk oyun bitince düello kilidi (eski elle girişteki gibi)
    if (ayar.kaynak !== 'sim' || deneme) if (o.tur === 'oyun-bitti' && once.skor[1] + once.skor[2] === 0 && kopru.yetenek('istanbul') && yazarRef.current(o.oyuncu)) void kopru.istek('istanbul-hamle', { tur: 'ilk-oyun', baslangic: iso(sonra.baslangic) }).catch(() => null);
    return true;
  }, [ayar.kaynak, deneme]);

  // —— ortak maç: sıra uzadıysa yeni olaylar kutlamasıyla oynar, değiştiyse (düzeltme, geri alma, uzun kopma) sessizce yerine konur
  const eRef = useRef<CanliOlay[]>(ortak ? ortak.e() : []), oImza = om ? `${om.z}|${om.ba}|${JSON.stringify(oe)}|${JSON.stringify(om.m ?? null)}` : '';
  useEffect(() => {
    const m = ortakRef.current?.mac; if (!m) return; const yeniE = ortakRef.current!.e(), eski = eRef.current, yl = ortakOlaylar(m, yeniE, dRef.current.oyuncular); if (!yl) return; eRef.current = yeniE; const kay = yl.length - yeniE.length;
    const uzadi = yeniE.length >= eski.length && yeniE.length - eski.length <= 3 && eski.every((x, i) => (typeof x === 'object' ? JSON.stringify(x) === JSON.stringify(yeniE[i]) : x === yeniE[i]));
    if (uzadi) for (let i = eski.length; i < yeniE.length; i++) yay(yl[i + kay]);
    else { sahneKoy(() => []); sesler.current = []; setKartlar([]); setSonuclar([]); } lRef.current = yl; dRef.current = macHesapla(yl); setL(yl);
  }, [oImza, yay]);
  // —— skor kaynağı
  useEffect(() => ortak ? undefined : kaynakBul(ayar.kaynak).basla({ oku: () => dRef.current, yay: (o) => void yay(o), hiz: () => hizRef.current, zorla: () => { const v = zor.current; zor.current = false; return v; }, bekle: () => basRef.current || sahneRef.current.some((g) => !kademeMi(g.tur)) || performance.now() < durSon.current }), [ayar.kaynak, yay]);
  // —— otomatik kaynak: ortak maçta okuma okuyucu.ts'te, ekrandan bağımsız sürer; burada yalnız tek cihazlı maç okunur
  const okundu = (i: OtoIs) => { if (i.t !== 'atis') return; if (erken.current?.p !== i.puan) sahneKoy((g) => g.filter((x) => x.tur === 'mac')); setUyari(''); if (okuyucu.kaynak === 'autodarts' || (i.oklar?.length === 3 && i.oklar.every(Boolean))) netRef.current = performance.now(); };
  const otoUygula = (isler: OtoIs[]) => {
    for (const i of isler) {
      if (i.t === 'bitti' && !dRef.current.bekleyen) continue; okundu(i);
      if (i.t === 'atis') { yay({ tur: 'atis', zaman: Date.now(), oyuncu: i.oyuncu, puan: i.puan, ...(i.oklar ? { oklar: i.oklar } : {}) }); const x = oklardanOzel(i.oklar); if (dRef.current.bekleyen && x) yay({ tur: 'oyun-bitti', zaman: Date.now(), oyuncu: i.oyuncu, ok: 3 }); if (x && baslikRef.current) yay({ tur: 'ozel', zaman: Date.now(), x }); }
      else if (i.t === 'bitti') yay(legBitti(i.oyuncu, i.ok, Date.now()));
      else { const yl = yereleUygula(lRef.current, [i], Date.now()); lRef.current = yl; dRef.current = macHesapla(yl); sahneKoy(() => []); setL(yl); }
    }
  };
  const otoIs = useRef({ otoUygula, okundu }); otoIs.current = { otoUygula, okundu };
  const otoBasla = useCallback((id: KaynakId) => {
    if (izle) return; if (ortakRef.current) { okuyucu.basla(id); return; } const k = kaynakBul(id).oto; if (!k) return; yerelOto.current?.kapat();
    yerelOto.current = new OtoOturum({ kaynak: k(), oku: () => dRef.current, uygula: (i) => otoIs.current.otoUygula(i), degisti: () => otoCiz((n) => n + 1) }); yerelOto.current.basla();
  }, [izle, okuyucu]);
  useEffect(() => { if (!ortakRef.current || !okuyucu.acik) otoBasla(ayar.kaynak); return () => { const o = yerelOto.current; yerelOto.current = null; o?.kapat(); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (izle) return; const f = (i: OtoIs) => otoIs.current.okundu(i); okuyucu.haber = f; return () => { if (okuyucu.haber === f) okuyucu.haber = null; }; }, [okuyucu, izle]);
  useEffect(() => { yerelOto.current?.skor(); }, [d]);
  const dik = useDik();
  const netRef = useRef(0), okumaDurdu = !izle && !!ortak && okuyucu.durdu && !okunuyor, tuslaGec = () => { if (oto.current) oto.current.tusla(); else if (ortak && om) void ortak.yaz(om.yazan === ben ? { t: 'okuma', acik: false } : { t: 'kip', kip: 'telefon' }); };
  // üçüncü ok saplanınca 100 ve üstü hemen kutlanır; puan oklar çekilince yazılır, kart ve ödül o zaman gelir
  const canliImza = canliTur ? `${canliTur.oyuncu}|${canliTur.oklar.join()}|${canliTur.tur}` : '', yerImza = JSON.stringify(canliTur?.yerler ?? 0);
  useEffect(() => {
    if (!canliTur) return; ses.current?.uyandir(); const p = canliTur.tur, e = erken.current; if (canliTur.oklar.length < 3 || canliTur.oklar.some((x) => !x) || p < 100 || turSonucu(d.kalan[d.sira], p) !== 'surer') return;
    const once = e?.yer === turYeri ? e.p : 0; erken.current = { yer: turYeri, p }; const k = kutlamaBul(d, macHesapla([...lRef.current, { tur: 'atis', zaman: Date.now(), oyuncu: d.sira, puan: p }])); if (!k || p <= once || k === kademeAdi(once)) return;
    const kim = kimdir(d.sira), g: Omit<Gosteri, 'no'> = p === 170 ? { tur: 'big-fish', kim, yazi: 'BIG FISH', alt: '170' } : { tur: k as Gosteri['tur'], kim, yazi: String(p) }; sahneKoy((x) => [...x.filter((q) => q.tur === 'mac'), { ...g, no: ++no.current }]); sesle(() => { if (p === 170) ses.current?.balik(); else kademeSesi(ses.current!, k); });
  }, [canliImza, turYeri]); // eslint-disable-line react-hooks/exhaustive-deps
  // leg'i bitiren okun kaçıncı olduğu sorulmaz: açık kalmış eski soru da kendiliğinden kapanır
  useEffect(() => { const b = d.bekleyen; if (!b || izle || ayar.kaynak === 'sim' || !yazarMi(b.oyuncu)) return; const z = setTimeout(() => bitirdi(0), 900); return () => clearTimeout(z); }, [!!d.bekleyen, oImza, izle]); // eslint-disable-line react-hooks/exhaustive-deps
  // —— yarım maç saklanır
  useEffect(() => { if (kayit.d === 'oldu' || ortak) return; const z = setTimeout(() => { const p = macPaketle(l, { k: ayar.kaynak, u: ayar.ucret }); if (p) yerelBellek.yaz(MAC_YEREL, JSON.stringify(p)); }, 250); return () => clearTimeout(z); }, [l, kayit.d, ayar]);

  // —— maç başı işleri ve sırası gelen legin hatırlatması
  const eskiAlan = !!ortak && ortak.s < 2;
  const basYap = (o: BasIs, kim: Taraf) => { const q = ortakRef.current; if (q) { void q.yaz(hepsiBende ? { ...o, kim } : o); return; } const y = basIsle(yerelBas, kim, o); if (typeof y === 'string') return; setYerelBas(y); yay({ tur: 'bas', zaman: Date.now(), bas: basAnlasma(y) }); };
  const legSon = useRef(-1), suredenGirdi = useRef(!atisYok); useEffect(() => { if (basAcik || legSon.current === legNo) return; const ilkBakis = legSon.current < 0 && suredenGirdi.current; legSon.current = legNo; if (legIsi && !ilkBakis) { ses.current?.firsat(); setSonuclar((q) => [...q, { no: ++no.current, kim: legIsi.kim ?? null, baslik: `${legNo + 1}. leg`, metin: `${legNeIcin(legIsi)}${legIsi.ne === 'sinir' && legIsi.karsi !== legIsi.semt ? ', kazanan ikisini de alır' : ' için'}`, semt: legIsi.semt }]); } }, [legNo, basAcik, legIsi]);
  useEffect(() => { if (!sonuc || ilkSahne) return; if (sonuc.semt) gezgin.current?.git(sonuc.semt); const z = setTimeout(() => setSonuclar((q) => q.slice(1)), 4800); return () => clearTimeout(z); }, [sonuc, ilkSahne]);
  const kartSu = !ilkSahne ? kartlar[0] : undefined; useEffect(() => { if (!kartSu) return; ses.current?.kart(); const z = setTimeout(() => setKartlar((k) => k.slice(1)), 7500); return () => clearTimeout(z); }, [kartSu]);

  // —— özel atış: tuşla girilen (ya da okları seçilemeyen) turda, yalnız o puan üç double/triple olabiliyorsa küçük düğme; 15 sn sonra ya da yeni atışta kaybolur
  const [ozelNo, setOzelNo] = useState(0), sonNo = d.sonAtis?.no ?? 0, sonNoRef = useRef(sonNo); useEffect(() => { const yeniAtis = sonNo > sonNoRef.current; sonNoRef.current = sonNo; if (!yeniAtis || performance.now() - netRef.current < 3000) { setOzelNo(0); return; } setOzelNo(sonNo); const z = setTimeout(() => setOzelNo(0), 15_000); return () => clearTimeout(z); }, [sonNo]);
  const ozelSec = (n: No): ('t' | 'd')[] => { const s = d.sonAtis; if (!baslik || !elle || izle || !s || s.oyuncu !== n || s.no !== ozelNo || s.patladi || d.bekleyen || !yazarMi(n)) return []; const i = d.oyunlar.at(-1)?.turlar.length ? d.oyunlar.length - 1 : d.oyunlar.length - 2, y = d.oyunlar[i]; return !y || (y.kazanan && y.ok < 3) || d.ozel.some((q) => q[0] === i && q[1] === y.turlar.length - 1) ? [] : ozelOlur(s.puan); };
  const ozelYaz = (x: 't' | 'd') => { setOzelNo(0); const o = ortakRef.current; if (o) void o.yaz({ t: 'ozel', x }); else yay({ tur: 'ozel', zaman: Date.now(), x }); };
  // —— elle giriş
  const girisYaz = (g: string) => { girisRef.current = g; setGiris(g); };
  const gir = useCallback((p: number) => { const m = dRef.current; setBasKapali(true); girisYaz(''); if (m.bekleyen || m.kazanan) return; sahneKoy(() => []); if (turSonucu(m.kalan[m.sira], p) === 'gecersiz') { setUyari(`Üç okla ${p} atılamaz`); return; } setUyari(''); const kim = m.sira, o = ortakRef.current; if (o) { if (yazarRef.current(kim)) void o.yaz({ t: 'atis', p, ...(o.v >= 4 ? { ok: 0 as const } : {}) }); else setUyari('Sıra sende değil'); return; } if (!yay({ tur: 'atis', zaman: Date.now(), oyuncu: kim, puan: p })) return; const b = dRef.current.bekleyen; if (b) yay(legBitti(kim, b.enAz === 3 ? 3 : 0, Date.now())); }, [yay]);
  const bitirdi = useCallback((ok: 0 | 1 | 2 | 3) => { const b = dRef.current.bekleyen, o = ortakRef.current; if (!b || (ok && ok < b.enAz)) return; if (o) { if (yazarRef.current(b.oyuncu)) void o.yaz({ t: 'bitti', ok: ok || (o.v >= 4 ? 0 : 3) }); } else yay(legBitti(b.oyuncu, b.enAz === 3 ? 3 : ok, Date.now())); }, [yay]);
  const duzeltAc = useRef<() => void>(() => {}); duzeltAc.current = () => { if (geriOlur) void ortakRef.current?.yaz({ t: 'geri' }); else if (sonBen >= 0 && !izle && om?.durum !== 'kaydediliyor') setDuzelt({ i: sonBen, eski: oe[sonBen] as number }); };
  // —— sıra yanlışsa: yalnız sıra döner ya da son puan öbür oyuncuya geçer (tek cihazda yerelde, iki panelde ortak maça yazılır)
  const [siraSor, setSiraSor] = useState(false), siraOlur = !izle && !d.kazanan && !d.bekleyen && (!ortak || (ortak.s >= 2 && !!om && om.durum === 'suruyor')), siraOlurRef = useRef(false); siraOlurRef.current = siraOlur; useEffect(() => { if (!siraOlur) setSiraSor(false); }, [siraOlur]);
  const devir = useRef<{ once: MacOlayi[]; sonra: MacOlayi[] } | null>(null), yerineKoy = (yl: MacOlayi[]) => { lRef.current = yl; dRef.current = macHesapla(yl); sahneKoy(() => []); setKartlar([]); setSonuclar([]); setL(yl); };
  const siraVer = (kim: No) => { setSiraSor(false); girisYaz(''); const o = ortakRef.current; if (o) void o.yaz({ t: 'sira', kim }); else yerineKoy(yereleUygula(lRef.current, [{ t: 'sira', oyuncu: kim }], Date.now())); };
  const devirBak = () => { const p = macPaketle(l, { k: '', u: 0 }), y = p && sonDiger(p.ba, p.e as CanliOlay[]), h = y && canliHesap(p.ba, y), t = d.oyunlar.at(-1)?.turlar.at(-1); return p && y && h && t ? { yl: macAc({ ...p, e: y }), kim: digerNo(t[0]), puan: t[1], kalan: h.kalan } : null; };
  const sonDevret = () => { setSiraSor(false); girisYaz(''); const o = ortakRef.current; if (o) { void o.yaz({ t: 'son-diger' }); return; } const y = devirBak(); if (y?.yl) { devir.current = { once: lRef.current, sonra: y.yl }; yerineKoy(y.yl); } };
  const geri = useCallback(() => { if (ortakRef.current) { setUyari(''); girisYaz(''); duzeltAc.current(); return; } if (kayitRef.current.d === 'suruyor' || kayitRef.current.d === 'oldu') return; setUyari(''); girisYaz(''); const v = devir.current; devir.current = null; if (v && v.sonra === lRef.current) { lRef.current = v.once; dRef.current = macHesapla(v.once); setL(v.once); return; } yay({ tur: 'duzeltme', zaman: Date.now() }); }, [yay]);
  const rakamBas = useCallback((r: string) => {
    const m = dRef.current; if (m.kazanan) return; if (m.bekleyen || !yazarRef.current(m.sira)) return;
    setBasKapali(true); sahneKoy((g) => g.filter((x) => x.tur === 'mac')); setUyari(''); const y = girisRef.current === '0' ? r : girisRef.current + r, n = Number(y); if (y.length === 3 || n > 18 || y === '0') gir(n); else girisYaz(y);
  }, [gir]);
  const sil = useCallback(() => { if (girisRef.current) girisYaz(girisRef.current.slice(0, -1)); else geri(); }, [geri]);

  // —— televizyon modu, uyanık ekran
  const tvSec = useCallback((v: boolean) => { tvRef.current = v; setTv(v); if (kopru.yetenek('ekran')) void kopru.istek('ekran', { tam: v, uyanik: true }).catch(() => null); }, []);
  useEffect(() => { if (kopru.yetenek('ekran')) void kopru.istek('ekran', { uyanik: true }).catch(() => null); return () => { if (kopru.yetenek('ekran')) void kopru.istek('ekran', { tam: false, uyanik: false }).catch(() => null); }; }, []);
  useEffect(() => { if (!tv || !kopru.yetenek('ekran')) return; let z = 0; const f = () => { clearTimeout(z); z = window.setTimeout(() => { void kopru.istek('ekran', { sor: true }).then((c) => { if (tvRef.current && !c.tam) { tvRef.current = false; setTv(false); } }).catch(() => null); }, 700); }; addEventListener('resize', f); return () => { clearTimeout(z); removeEventListener('resize', f); }; }, [tv]);
  useEffect(() => { let z = 0; const f = () => { setSakin(false); clearTimeout(z); z = window.setTimeout(() => setSakin(true), tvRef.current ? 2400 : 6000); }; f(); addEventListener('pointermove', f); addEventListener('pointerdown', f); return () => { clearTimeout(z); removeEventListener('pointermove', f); removeEventListener('pointerdown', f); }; }, [tv]);
  const sesSec = useCallback(() => { setSesAcik((v) => { ses.current!.sec(!v); yerelBellek.yaz('ist-ses', v ? '0' : '1'); return !v; }); }, []);
  useEffect(() => { const s = ses.current!, f = () => s.uyandir(); f(); addEventListener('pointerdown', f); addEventListener('keydown', f); return () => { removeEventListener('pointerdown', f); removeEventListener('keydown', f); }; }, []);

  // —— şehir gezintisi
  const gezgin = useRef<Gezgin | null>(null);
  useEffect(() => { if (!S) return; const g = (gezgin.current = new Gezgin(S, setPerde, setDurak, az)); g.kur(duraklar(oyunRef.current.durum)); S.boyut(); let k = 0, son = performance.now(); const f = (t: number) => { k = requestAnimationFrame(f); g.kare(Math.min(0.1, (t - son) / 1000)); son = t; }; k = requestAnimationFrame(f); return () => { cancelAnimationFrame(k); g.birak(); gezgin.current = null; S.boyut(); }; }, [S, az]);
  useEffect(() => {
    const g = gezgin.current; if (!g) return; const sira = [legNo, ...legler.keys()].filter((i, j, q) => q.indexOf(i) === j && i >= legNo);
    g.kur(duraklar(oyun.durum, [...(baslik?.buyuk && (basAcik || buyukYapi) ? [{ id: baslik.buyuk, yapi: true, not: 'Bu set bunun için' }] : []), ...sira.flatMap((i) => { const x = legler[i], not = `${i + 1}. leg bunun için`; return x ? [{ id: x.semt, not }, ...(x.ne === 'sinir' ? [{ id: x.karsi!, not }] : [])] : []; })]));
    g.tut = basAcik; if (basAcik) { const y = baslik?.buyuk ?? legler.find(Boolean)?.semt; if (y) g.git(y); }
  }, [oyun.durum, legler, legNo, baslik, buyukYapi, basAcik, S]);
  // 180'de ve maç sonunda şehir de kutlar
  useEffect(() => { if (!S || !oynayan || az || !buyukMu(oynayan.tur)) return; const ilkSahne = oynayan, r = ilkSahne.kim === 'ferhat' ? 1 : 2, k = S.kamera.su, n = ilkSahne.tur === 'bitis' ? 2 : 5, z = Array.from({ length: n }, (_, i) => window.setTimeout(() => { const a = k.az + Math.PI + (i - (n - 1) / 2) * 0.5, m = k.uz * (0.1 + (i % 3) * 0.22); S.senlikYap(k.x + Math.sin(a) * m, k.z + Math.cos(a) * m, r, Math.min(420, k.uz * 0.3)); }, 150 + i * 480)); S.kutla(ilkSahne.tur === 'yuzseksen' ? 5 : 3.5); return () => z.forEach(clearTimeout); }, [S, oynayan, az]);

  // —— kayıt: bir kez, onayla
  const kaydet = useCallback(async (dokumsuz = false) => {
    const m = dRef.current, o = ortakRef.current; if (!macKaydi(m) || kayitRef.current.d === 'suruyor' || kayitRef.current.d === 'oldu') return; if (ayar.kaynak === 'sim' && !deneme) return;
    setKayit({ d: 'suruyor' }); kayitRef.current = { d: 'suruyor' }; const h = await macKaydet({ d: m, ucret: ayar.ucret, yeni: !!baslikRef.current, ortak: o ?? null, dokumsuz });
    if (h.d === 'oteki' && kayitRef.current.d !== 'suruyor') return; kayitRef.current = h; setKayit(h); if (h.d !== 'oldu') return;
    if (!o) yerelBellek.yaz(MAC_YEREL, null); ses.current?.tamam(); await oyunRef.current.yenile(); setTimeout(onKaydedildi, 1100);
  }, [ayar, deneme, onKaydedildi]);
  // öbür panel kaydettiyse ya da maç bırakıldıysa bu ekran da kapanır
  useEffect(() => {
    if (!ortak) return; const dur = om?.durum; if (dur === 'kaydedildi' && kayitRef.current.d !== 'oldu') { kayitRef.current = { d: 'oldu' }; setKayit({ d: 'oldu' }); void oyunRef.current.yenile().then(() => setTimeout(onKaydedildi, 1100)); return; }
    if (dur === 'kaydediliyor' && kayitRef.current.d === 'yok') setKayit({ d: 'oteki', m: 'Öbür panel kaydediyor.' }); else if (dur === 'suruyor' && kayitRef.current.d !== 'yok') { kayitRef.current = { d: 'yok' }; setKayit({ d: 'yok' }); }
    if (dur === 'birakildi' || (!om && ortak.hazir && kayitRef.current.d !== 'oldu')) { const z = setTimeout(() => onCik(true), 1600); return () => clearTimeout(z); }
  }, [ortak, om?.durum, !om]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!ortak) return; ortak.ekranda = true; ortak.gor = !izle; ortak.uyandir(); return () => { ortak.ekranda = false; ortak.gor = false; }; }, [ortak, izle]);
  useEffect(() => { if (!ortak || (!uyari && !ortak.uyari)) return; const z = setTimeout(() => { setUyari(''); ortak.uyariSil(); }, 4200); return () => clearTimeout(z); }, [ortak, uyari, ortak?.uyari]);
  const cik = (birak: boolean, kayit?: boolean) => { if (ortak) { if (birak && !izle && om && om.durum !== 'birakildi') void ortak.yaz({ t: 'birak', ...(kayit === undefined ? {} : { kayit }) }); else onCik(false); return; } if (birak) { yerelBellek.yaz(MAC_YEREL, null); if (d.skor[1] + d.skor[2] > 0 && kopru.yetenek('istanbul')) void kopru.istek('istanbul-hamle', { tur: 'mac-birakildi', baslangic: iso(d.baslangic) }).catch(() => null); } onCik(birak); };

  /** "Maçı bitir" (istanbul-9.sql): leg ya da ok oynandıysa skor kaydedilsin mi diye sorulur, seçince biter, basan 10 saniye içinde geri alır; oynanmadıysa hemen biter. Tek cihazlı maçta ve eski ortak alanda önceki soru kalır */
  const tekTus = !!ortak && ortak.v >= 9 && om?.durum === 'suruyor', bitiyor = om?.bek?.tur === 'birak' && !!om.bek.kesin && om.durum === 'suruyor';
  const [skorSor, setSkorSor] = useState(false), skorSorusu = skorSor && tekTus && !bitiyor && !bitti && !izle; useEffect(() => { if (skorSor && !skorSorusu) setSkorSor(false); }, [skorSor, skorSorusu]); // set bu arada tamamlandıysa ya da karşı taraf bitirdiyse soru kalkar
  const bitirRef = useRef(false); bitirRef.current = bitirSor || skorSorusu; const skorRef = useRef(false); skorRef.current = skorSorusu;
  /** M: oyuncunun kendi mikrofonu (null: mikrofonu yok) */ const sesimRef = useRef<(() => void) | null>(null);
  const davetRef = useRef(false), kamRef = useRef(false), cikRef = useRef<() => void>(() => {}); davetRef.current = davetAcik; cikRef.current = () => cik(false);
  // —— klavye
  const yazilir = ayar.kaynak !== 'sim' || deneme, kayda = useOtoKayit(bitti && yazilir && !izle && !bitirSor && (!ortak || om?.durum === 'bitti' || om?.durum === 'kaydediliyor'), kayit.d, oncelikli(ortak ?? null, ben), () => void kaydet());
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test((e.target as HTMLElement)?.tagName) || (e.target as HTMLElement)?.isContentEditable) return; if (skorRef.current && e.key !== 'Escape') return; const t = e.key.toLocaleLowerCase('tr-TR'); let is = true;
      if (/^\d$/.test(e.key)) { if (elle && !okunuyorRef.current) rakamBas(e.key); } else if (e.key === 'Enter') { if ((e.target as HTMLElement)?.tagName === 'BUTTON' && basRef.current) return; if (sahneRef.current.length) gec(); else if (girisRef.current) gir(Number(girisRef.current)); else if (dRef.current.kazanan) { if (!e.repeat) void kaydet(); } else if (basRef.current) setBasKapali(true); else is = false; }
      else if (e.key === 'Backspace') { if ((elle && !okunuyorRef.current) || dRef.current.kazanan) sil(); } else if (t === 'z') { if (!okunuyorRef.current) geri(); } else if (e.key === ' ') { if (sahneRef.current.length) gec(); else if (basRef.current) setBasKapali(true); else { setKartlar((k) => k.slice(1)); setSonuclar((q) => q.slice(1)); } }
      else if (t === 'b' && elle && !okunuyorRef.current) { const m = dRef.current; if (enAzOk(m.kalan[m.sira])) gir(m.kalan[m.sira]); } else if (t === 't') tvSec(!tvRef.current); else if (t === 'm' && sesimRef.current) { if (!e.repeat) sesimRef.current(); } else if (t === 's') sesSec(); else if (t === 'd' && siraOlurRef.current && !basRef.current) setSiraSor((v) => !v);
      else if (e.key === 'Escape') { if (sahneRef.current.length) gec(); else if (girisRef.current) girisYaz(''); else if (bitirRef.current) { setBitirSor(false); setSkorSor(false); } else if (davetRef.current) setDavetAcik(false); else if (kamRef.current) setKamAcik(false); else if (tvRef.current) tvSec(false); else cikRef.current(); } else is = false;
      if (is) { e.preventDefault(); e.stopPropagation(); }
    };
    addEventListener('keydown', f, true); return () => removeEventListener('keydown', f, true);
  }, [elle, rakamBas, gec, gir, sil, geri, tvSec, sesSec, kaydet]);
  // —— deneme çubuğu
  useEffect(() => { if (!komut) return; if (komut.ad === '180') { const m = dRef.current; if (elle) { if (m.kalan[m.sira] > 181) gir(180); else { zor.current = true; } } else zor.current = true; } else if (komut.ad === 'kart') { const kim = kimdir(dRef.current.sira); setKartlar((k) => [...k, { kim, kart: ORANLAR.sansKartlari.kartlar[Math.floor(Math.random() * 16)].id, no: ++no.current }]); }
    else if (komut.ad === 'firsat' && ortak) dispatchEvent(new CustomEvent('ist-deneme-leg', { detail: baslikRef.current?.ozel?.leg ?? 2 })); else if (komut.ad === 'firsat') { const y = legeGetir(lRef.current, baslikRef.current?.ozel?.leg ?? 2); if (y) { durSon.current = performance.now() + 1500; lRef.current = y; dRef.current = macHesapla(y); setKartlar([]); setSonuclar([]); sahneKoy(() => []); setL(y); } } }, [komut?.no]); // eslint-disable-line react-hooks/exhaustive-deps

  // —— seri ve kira
  const seri = useMemo(() => serilerim(oyun), [oyun.seriler, oyun.maclar, oyun.durum]), suren = seri.suren, seriSkor = (n: No) => seri.skor(kimdir(n)), macNo = seriSkor(1) + seriSkor(2) + 1;
  const setAkcesi = (n: No) => ORANLAR.setAkce[String(MAC_HEDEF - Math.min(d.skor[digerNo(n)], MAC_HEDEF - 1)) as keyof typeof ORANLAR.setAkce];
  const canli = useMemo(() => (bitti ? sonHesap(oyun, d, suren?.id ?? null, iz.bonus, yeni) : null), [bitti, oyun, d, suren?.id, iz.bonus, yeni]);
  const icL = useMemo(() => canli?.olaylar ?? icOlaylar(oyun.durum, d, baslik), [canli, oyun.durum, d, baslik]), icImza = JSON.stringify(icL); useEffect(() => { if (kayitRef.current.d !== 'oldu') onIc(icL); }, [icImza, onIc]); // eslint-disable-line react-hooks/exhaustive-deps
  // izleyicilere canlı yayın: her olayda; maç bitince eklenen evle birlikte
  const davetVar = yazilir && iz.var, yay2 = iz.yay, evi = canli?.olaylar.find((o) => o.tur === 'ev' && o.kim === kisi[(d.kazanan ?? 1) - 1]), evSemt = evi?.tur === 'ev' ? evi.semt : undefined;
  useEffect(() => { if (!davetVar || izle || (!iz.davet && !ortak)) return; const y = yayinYap(l, oyun.durum, { ev: evSemt, tur: canliTur, ...(om ? { v: om.surum } : {}), yeni, ...(buyukYapi ? { y: buyukYapi } : {}), l: yayinLegleri(legler) }); /* Autodarts'ı okuyan cihaz oku ilk bilendir: daveti öbür cihaz açmış olsa da beklemeden yollar */ if (y) yay2(y, om && !ortak!.okuyan && burada(om, rakip(ben), ortak!.simdi())); }, [l, oyun.durum, evSemt, yeni, buyukYapi, legler, davetVar, iz.davet, yay2, canliImza, yerImza, ortak?.okuyan ? om?.surum : 0]);
  // kim izliyor: daveti öbür panel açtıysa da görünür; başka maçın daveti sayılmaz
  // tahtanın görüntüsünü ev sahibi yollar (ekran-oku.ts); burası yalnız açar kapatır
  const adOku = !!ortak && (okuyucu.kaynak === 'autodarts' || (!okuyucu.oturum && ortak.oto)), okuyorum = !!oto.current?.yazar && ayar.kaynak !== 'oto-dene' && !adOku && kopru.yetenek('ekran-oku'), tahtaVar = TAHTA_YAYINI_ACIK && davetVar && !!iz.tahta && iz.b === d.baslangic && !bitti, tahtaAc = okuyorum && tahtaVar, tahtaResim = tahtaAc && !iz.tahta!.kapali;
  useEffect(() => { if (!tahtaAc) return; void kopru.istek('ekran-oku', { is: 'tahta', ac: true, resim: tahtaResim }).catch(() => null); }, [tahtaAc, tahtaResim]);
  useEffect(() => { if (!tahtaAc) return; return () => { void kopru.istek('ekran-oku', { is: 'tahta', ac: false, resim: false }).catch(() => null); }; }, [tahtaAc]);
  const dinler = davetVar && !!ortak && ortak.s >= 2, izDinle = iz.dinle; useEffect(() => { if (!dinler) return; izDinle(true); return () => izDinle(false); }, [dinler, izDinle]);
  const buMacin = iz.b === null || iz.b === d.baslangic, izleyen = davetVar && buMacin && (iz.davet || iz.b !== null) ? iz.izleyen : null, izSayi = davetVar && (iz.davet || izleyen) && buMacin ? iz.sayi : null, [gelenYazi, setGelenYazi] = useState(gelenYaziOku);
  const buyukSahne = buyukMu(oynayan?.tur) || bitti;
  const kamerali = !!duzen.buyuk && !basAcik && !bitti, [kamAcik, setKamAcik] = useState(false); kamRef.current = kamAcik; sesimRef.current = kam.ses && (kam.ses.cihaz || kam.ses.kapali) ? () => kam.sessiz(!kam.ses!.kapali) : null;
  // "Başlat"tan sonra: takılı kamera kendiliğinden tanıtılır, Autodarts sayfası arka planda açık tutulur, hazırlık satırı ne eksik olduğunu gösterir. Hiçbiri maçı bekletmez
  const macta = !!ortak && !izle && !bitti && om?.durum !== 'birakildi', yerelKam = useYerelKamera(ben, macta), kamKayit = useKamKayit(macta), okuma = oto.current instanceof AutodartsOkuma ? oto.current : null, es = useEsleme(ortak?.oto && ortak.v >= 10 && !izle && om && om.durum !== 'birakildi' ? 2500 : 0), sayfaYasi = okuma?.sayfaYasi ?? null;
  useEffect(() => { if (!macta || !okuma) return; const f = () => sayfayiAcikTut(d.baslangic, okuma.sayfaYasi); f(); const z = setInterval(f, 1_000); return () => clearInterval(z); }, [macta, okuma, d.baslangic]);
  // Sıra ve eşleme Autodarts'tan gelir. İlk ok atılmadan oradaki maç görülmediyse sıranın kimde olduğu söylenmez: "ilk Ferhat'tır" denmez
  const soruVar = !!es.soru || okuma?.soru?.t === 'kim', eslesti = es.kisi && es.yer && !soruVar && (es.bagli || !atisYok) ? { kisi: es.kisi, yer: es.yer, mesgul: es.mesgul, hata: es.hata, onDegistir: es.degistir } : null, siraYok = macta && !!ortak!.oto && (soruVar || (atisYok && okunuyor && (okuma ? !okuma.siraBelli : !es.bagli))), otoSira = adOku && okunuyor && !!eslesti && es.bagli;
  const hazirlik: HazirMadde[] = !macta ? [] : [...(ortak!.oto ? [sayfaYasi !== null && sayfaYasi <= OTO.sessiz ? { ad: 'Autodarts', hal: 'tamam' } as const : okuma?.neden === 'eklenti' ? { ad: 'Autodarts', hal: 'yok', not: 'eklentisi bağlı değil' } as const : { ad: 'Autodarts', hal: 'bekliyor' } as const] : []), ...(kSor ? kameraMaddeleri(ben, yerelKam, kamKayit, kam.l.some((x) => x.kim === ben)) : [])]; if (macta && kSor) hazirlik.splice(hazirlik.findIndex((x) => x.ad === 'Kamera') + 1, 0, sesMaddesi(ben, yerelKam, kamKayit, kam.ses));
  useEffect(() => { if (!S) return; S.uyku = kamerali; return () => { S.uyku = false; }; }, [S, kamerali]);
  const sohbetVar = davetVar && buMacin && !!iz.mesaj && (!!iz.davet || iz.b !== null), sohbet = useSohbet({ b: d.baslangic, ek: sohbetVar ? iz.mesaj : null, kalici: !!ortak && ortak.v >= 4, acik: davetVar && !!ortak, skor: [d.skor[kisiNo('ferhat')], d.skor[kisiNo('volkan')]], simdi: () => ortakRef.current?.simdi() ?? Date.now(), onYeni: () => ses.current?.baloncuk() }), sohbetAcik = sohbetVar || sohbet.l.length > 0;

  useEffect(() => { const t = setTimeout(() => S?.boyut(), 0); return () => clearTimeout(t); }, [S, tv, buyukSahne, bitti, kamerali]);
  const siraYazi = (n: No) => (siraYok ? <p className="mc-sirada is-yok">{soruVar ? '' : 'Sıra Autodarts’tan gelecek'}</p> : siraOlur && !otoSira ? <button type="button" className="mc-sirada" title="Sırayı düzelt (D)" onClick={() => setSiraSor(true)}>{ortak && kimdir(n) === ben && yazarMi(n) ? 'Sıra sende' : `Sıra ${adida(kimdir(n))}`}<i>değiştir</i></button> : <p className="mc-sirada">{`Sıra ${adida(kimdir(n))}`}</p>);
  const kolon = (n: No) => {
    const t = kimdir(n), sira = d.sira === n && !d.kazanan, belli = sira && !siraYok, i = d.ist[n], cn = sira && canliTur?.oklar.length ? canliTur : null, ck = cn ? canliKalan(d.kalan[n], cn) : null, gorunen = ck?.kalan ?? d.kalan[n], y = sira && !d.bekleyen && !cn ? bitisYolu(d.kalan[n]) : [], sonT = d.oyunlar.at(-1)?.turlar.filter((x) => x[0] === n).at(-1)?.[1], sa = d.sonAtis?.oyuncu === n ? d.sonAtis : null;
    return (
      <section className={`mc-kisi k${n} ${t}${belli ? ' is-sira' : ''}`} aria-label={`${adi(t)}: ${gorunen} kaldı`}>
        <i className="mc-cizgi" /><h2><Isaret kim={t} buyuk />{d.oyuncular[n - 1]}{oyun.durum.baskan === t && <Makam />}<RozetSirasi l={rozetler[t]} cok={telefon ? 1 : 3} /></h2>
        <ol className="mc-oyunlar" aria-label={`${d.skor[n]} leg`}>{Array.from({ length: MAC_HEDEF }, (_, k) => <li key={k} className={k < d.skor[n] ? 'is-dolu' : ''} />)}</ol>
        <div className="mc-kalan"><Rakam n={gorunen} az={az} /></div>
        <dl className="mc-ist"><div><dt>Son tur</dt><dd key={sa?.no ?? 'x'} className={sa ? `is-yeni${sa.patladi ? ' is-patladi' : ''}` : ''}>{sa?.patladi ? 'Patladı' : sonT ?? '–'}</dd></div><div><dt>Ortalama</dt><dd title={i.yak ? 'Yaklaşık: bitiren okun kaçıncı olduğu kesin bilinmiyor' : undefined}>{i.ok ? `${yakIsareti(i)}${ondalik(ortalama(i))}` : '–'}</dd></div></dl>
        <div className="mc-alt">
          {kamerali ? null : sira && giris ? <p className="mc-yazilan"><b>{giris}</b><span>{(() => { const p = Number(giris), s = turSonucu(d.kalan[n], p); return s === 'patladi' ? 'patlar' : s === 'bitti' ? 'bitirir' : `${d.kalan[n] - p} kalır`; })()}</span></p>
            : sira && uyari && !ortak ? <p className="mc-uyari" role="alert">{uyari}</p>
            : cn ? <p className={`mc-atilan${ck!.patladi ? ' is-patladi' : ''}`}>{[0, 1, 2].map((o) => <b key={o} className={o < cn.oklar.length ? 'is-dolu' : ''}>{o < cn.oklar.length ? (cn.oklar[o] ? okYaz(cn.oklar[o]!) : '?') : ''}</b>)}<span>{ck!.patladi ? 'Patladı' : cn.tur}</span></p>
            : y.length ? <p className="mc-yol" aria-label="Bitiriş önerisi">{y.map((o, k) => <b key={k}>{okYaz(o)}</b>)}</p>
            : sira ? siraYazi(n) : sa?.oklar ? <p className="mc-oklar">{sa.oklar.map((o, k) => <span key={k}>{okYaz(o)}</span>)}</p> : null}
          {ozelSec(n).length > 0 && <p className="mc-ozel">{ozelSec(n).map((x) => <button key={x} type="button" onClick={() => ozelYaz(x)}>{x === 't' ? 'Üç triple' : 'Üç double'}</button>)}</p>}
          <p className="mc-kira"><span>Seti alırsa</span> <span><b>{setAkcesi(n).toLocaleString('tr-TR')}</b> akçe</span></p>
        </div>
      </section>);
  };
  // Kamera varken sıra, atılan üç ok ve bitiriş önerisi tek yerde, tahtanın altında durur; sütunlarda yalnız skor kalır
  const turu = () => {
    const n = d.sira, cn = canliTur?.oklar.length ? canliTur : null, ck = cn ? canliKalan(d.kalan[n], cn) : null, y = !d.bekleyen && !cn ? bitisYolu(d.kalan[n]) : [], p = Number(giris), s = giris ? turSonucu(d.kalan[n], p) : null;
    return <section className={`mc-tur ${kimdir(n)}${ck?.patladi ? ' is-patladi' : ''}`} aria-label="Bu tur">{siraYazi(n)}
      {giris ? <p className="mc-yazilan"><b>{giris}</b><span>{s === 'patladi' ? 'patlar' : s === 'bitti' ? 'bitirir' : `${d.kalan[n] - p} kalır`}</span></p> : uyari && !ortak ? <p className="mc-uyari" role="alert">{uyari}</p>
        : <p className={`mc-atilan${ck?.patladi ? ' is-patladi' : ''}`} aria-label={y.length ? 'Bitiriş önerisi' : undefined}>{[0, 1, 2].map((o) => <b key={o} className={cn && o < cn.oklar.length ? 'is-dolu' : y[o] ? 'is-oneri' : ''}>{cn && o < cn.oklar.length ? (cn.oklar[o] ? okYaz(cn.oklar[o]!) : '?') : y[o] ? okYaz(y[o]) : ''}</b>)}<span>{cn ? (ck!.patladi ? 'Patladı' : cn.tur) : ''}</span></p>}
    </section>;
  };
  const tuslu = elle && !bitti && !izle && !okunuyor && !basAcik, siradaki = d.bekleyen?.oyuncu ?? d.sira, kapali = tuslu && !yazarMi(siradaki), okumaAyagi = elle && okunuyor && !bitti && !izle && !basAcik, seriti = izle ? null : otoSerit(oto.current, d, okumaDurdu, () => otoBasla(ortak?.oto ? 'autodarts' : 'ekran'), siraOlur) ?? (es.soru && !bitti ? <KimSorusu kisi={es.soru.kisi} yer={es.soru.yer} onSec={es.kimler} /> : null);
  // Autodarts okunurken bu turun okları tahtada; tuşlar açıkken yeri yoktur
  const okTahtasi = adOku && !bitti && !tuslu && !kamerali && <div className="mc-okt"><OkTahtasi oklar={canliTur?.oklar ?? []} yerler={canliTur?.yerler} kim={kimdir(d.sira)} /></div>;
  return (<>
    <div className={`mc${tv ? ' is-tv' : ''}${sohbetAcik && !basAcik ? ' is-sohbetli' : ''}${tuslu || okumaAyagi ? ' is-tuslu' : ''}${kapali ? ' is-beklemede' : ''}${sakin ? ' is-sakin' : ''}${buyukSahne ? ' is-buyuk' : ''}${basAcik ? ' is-bas' : ''}${telefon ? ' is-telefon' : ''}${az ? ' is-az' : ''}${kamerali ? ' is-kamerali' : ''}`} lang="tr">
      {kamerali && <><KameraSahnesi h={kam} duzen={duzen} izleyen={izleyen && izleyenSayisi(izleyen)} /><div className="mc-okt"><OkTahtasi oklar={canliTur?.oklar ?? []} yerler={canliTur?.yerler} kim={kimdir(d.sira)} /></div>{turu()}</>}
      <div className={`mc-gok${perde ? ' is-kapali' : ''}`} />
      <header className="mc-ust">
        <p className="mc-seri"><b>{`${seri.siradakiNo}. seri`}</b><span>{macNo}. set</span></p>
        {durak && <p className={`mc-yer ${durak.kim ?? ''}`} key={durak.id}><Isaret kim={durak.kim} /><b>{durak.ad}</b><span>{durak.not}</span></p>}
        {!basAcik && (legIsi || buyukYapi) && <div className="mc-duello">{buyukYapi && <p><small>Bu set</small><b>{simgeBul(buyukYapi).ad}</b></p>}{legIsi && <p><small>Bu leg</small><b>{legNeIcin(legIsi)}</b></p>}</div>}
      </header>
      <main className="mc-tahta">
        {kolon(1)}
        <section className="mc-orta" aria-label={`Legler ${d.skor[1]}-${d.skor[2]}`}><p>Leg</p><strong><span key={`a${d.skor[1]}`}>{d.skor[1]}</span><i>–</i><span key={`b${d.skor[2]}`}>{d.skor[2]}</span></strong><p className="mc-serisk">Seri <b>{seriSkor(1)}–{seriSkor(2)}</b></p>{baslik && <LegSeridi legler={legler} su={legNo} />}{izSayi && !sohbetAcik && <IzleyenSatiri sayi={izSayi} z={izleyen} onAc={izleyen && !tv ? () => setDavetAcik(true) : undefined} />}{!dik && okTahtasi}</section>
        {kolon(2)}{dik && okTahtasi}
        {bitiyor ? <BitisSeridi o={ortak!} m={om!} ben={ben} izle={izle} /> : !ilkSahne && seriti}
        {ortak && om && !bitiyor && !ilkSahne && (!seriti || !!om.bek || !!om.duz) && <OrtakSerit o={ortak} m={om} ben={ben} izle={izle} sira={siradaki} uyari={uyari} />}
      </main>
      {!bitti && <SesDurumu kam={kam} />}
      {macta && !basAcik && !ilkSahne && <HazirlikSatiri l={hazirlik} />}
      {basAcik && !ilkSahne && !buyukSahne && <MacBasi durum={oyun.durum} baslik={baslik!} bas={bas} legler={legler} ben={ben} hepsi={!izle && hepsiBende} izle={izle} bekleyen={ortak && om && om.kip !== 'tek' && !hepsiBende && !om.gorulme[rakip(ben)] ? rakip(ben) : null} basla={kimdir(d.sira)} onBaslayan={siraOlur ? () => siraVer(digerNo(d.sira)) : undefined} onIs={basYap} onBasla={() => setBasKapali(true)} />}
      {okumaAyagi && <footer className="mc-tuslar is-kapali is-okuma"><p>{adOku && eslesti ? <EslemeSatiri {...eslesti} /> : <b>{soruVar ? 'Cevap bekleniyor' : adOku ? (oto.current?.hal === 'bekliyor' ? 'Autodarts bekleniyor' : 'Skor Autodarts’tan geliyor') : oto.current?.hal === 'seciliyor' ? 'Pencere seçiliyor' : 'Puanlar ekrandan okunuyor'}</b>}<button type="button" onClick={tuslaGec}>Tuşla gir</button>{oto.current && ayar.kaynak !== 'oto-dene' && !adOku && <button type="button" onClick={() => oto.current?.ayarla()}>Yeniden ayarla</button>}{tahtaVar && !adOku && <button type="button" role="switch" aria-checked={!iz.tahta!.kapali} className={`mc-goster${iz.tahta!.kapali ? '' : iz.tahta!.resim ? ' is-gidiyor' : ' is-acik'}`} onClick={() => iz.tahtaAyar(!iz.tahta!.kapali)}><i />Tahtayı izleyicilere göster</button>}</p></footer>}
      {tuslu && kapali && soruVar && <footer className="mc-tuslar is-kapali"><p><b>Cevap bekleniyor</b></p></footer>}
      {tuslu && kapali && !soruVar && <footer className="mc-tuslar is-kapali"><p className={kimdir(siradaki)}><Isaret kim={kimdir(siradaki)} buyuk /><b>{om?.kip === 'tek' ? `Puanları ${adi(om.yazan ?? 'ferhat')} giriyor` : `Sıra ${adida(kimdir(siradaki))}`}</b>{geriOlur && !om?.bek && <button type="button" onClick={geri}>{siraSonda ? 'Geri al' : 'Son turumu geri al'}</button>}{siraOlur && <button type="button" onClick={() => setSiraSor(true)}>Sıra yanlış mı?</button>}</p></footer>}
      {tuslu && !kapali && <footer className="mc-tuslar">
        <div>{HIZLI.map((p) => <button key={p} type="button" onClick={() => gir(p)}>{p}</button>)}<button type="button" className="is-soz" onClick={() => gir(0)}>Boş</button>{enAzOk(d.kalan[d.sira]) > 0 && !d.bekleyen && <button type="button" className="is-soz is-ana" onClick={() => gir(d.kalan[d.sira])}>Bitirdi</button>}</div>
        <div>{['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map((r) => <button key={r} type="button" className="is-rakam" onClick={() => rakamBas(r)}>{r}</button>)}<button type="button" className="is-soz is-ana" disabled={!giris} onClick={() => gir(Number(giris))}>Gir</button><button type="button" className="is-soz" disabled={!giris && !geriOlur && (sonBen < 0 || !!om?.bek)} onClick={sil}>{giris ? 'Sil' : geriOlur ? 'Geri al' : 'Son turumu düzelt'}</button></div>
      </footer>}
      <nav className="mc-arac" aria-label="Maç araçları">
        {ayar.kaynak === 'sim' && <span className="mc-hiz">Simülatör{[1, 3, 8].map((h) => <button key={h} type="button" aria-pressed={hiz === h} onClick={() => { hizRef.current = h; setHiz(h); }}>{h}×</button>)}</span>}
        {!bitti && <SesDugmesi kam={kam} />}
        {izle && <button type="button" onClick={onKatil}>Puan gir</button>}
        {!!baslik && atisYok && basKapali && (() => { const r = rakip(ben), t = !!ortak && !izle && (bas.t ?? []).some((x) => x.k === r && !x.r), o = !!ortak && !izle && !!bas.oy?.[r] && bas.oy[r] !== bas.oy[ben]; return <button type="button" className={t || o ? 'is-teklifli' : ''} onClick={() => setBasKapali(false)}>{t ? `${adinin(r)} düello teklifi` : o ? `${adinin(r)} büyük maç teklifi` : 'Düello'}</button>; })()}
        {elle && !izle && !bitti && !okumaDurdu && (!oto.current || oto.current.hal === 'kapali') && (!om || !okunuyor) && (ortak?.oto ? <button type="button" onClick={() => otoBasla('autodarts')}>Autodarts’tan oku</button> : kopru.yetenek('ekran-oku') && <button type="button" onClick={() => otoBasla('ekran')}>Ekrandan oku</button>)}
        {davetVar && !izle && <button type="button" aria-pressed={davetAcik} onClick={() => setDavetAcik((v) => !v)}>{iz.davet || izleyen ? 'Seyirciler' : 'Davet et'}</button>}
        {kSor && ortak && !izle && !bitti && <button type="button" aria-pressed={kamAcik} onClick={() => setKamAcik((v) => !v)}>Kameralar</button>}
        <button type="button" aria-pressed={sesAcik} onClick={sesSec} title="S">{sesAcik ? 'Ses açık' : 'Ses kapalı'}</button>
        <button type="button" aria-pressed={tv} onClick={() => tvSec(!tv)} title="T">{tv ? 'Televizyondan çık' : 'Televizyon'}</button>
        {!izle && !bitti && !bitiyor && om?.durum !== 'bitti' && om?.durum !== 'kaydediliyor' && <button type="button" onClick={() => (!tekTus ? setBitirSor(true) : oe.length > 0 || oynandi(om!) ? setSkorSor(true) : cik(true))}>Maçı bitir</button>}
        <button type="button" className="is-ana" onClick={() => cik(false)} title="Esc: maç açık kalır">Ana ekran</button>
      </nav>
      {kartSu && !bitti && <div className="mc-kart-yeri" key={kartSu.no}><KartYuzu kart={kartBul(kartSu.kart)} kim={kartSu.kim} /></div>}
      {sonuc && !ilkSahne && !kartSu && !bitti && <SonucSeridi {...sonuc} key={sonuc.no} />}
      <GelenGidenYazisi z={izleyen} acik={gelenYazi} onGeldi={() => ses.current?.geldi()} dur={!!ilkSahne || !!giris || !!sonuc || !!kartSu || basAcik || bitti || siraSor || davetAcik} />
      <KutlamaKatmani g={oynayan ?? null} az={az} onGec={gec} />
      {bitti && <SonEkran d={d} kisi={kisi} canli={canli} kayit={kayit} yazilir={yazilir} izle={izle} geriOlur={geriOlur} deneme={deneme} izleyen={izSayi && <><TaraftarAdlari adlar={iz.adlar} kazanan={kisi[d.kazanan! - 1]} />{izleyen && <IzleyenOzeti z={izleyen} />}</>} esleme={eslesti && kayit.d !== 'suruyor' ? <EslemeSatiri {...eslesti} /> : undefined} kamera={!izle && ortak && kSor ? <KameraOzeti sor={kSor} son /> : undefined} kayda={kayda} onKaydet={() => void kaydet()} onDokumsuz={() => void kaydet(true)} onGeri={geri} onCik={() => (yazilir ? setBitirSor(true) : cik(true))} onAna={() => cik(false)} />}
      {davetAcik && davetVar && !bitti && <div className="mc-sor" role="dialog" aria-label="İzleyiciler" onClick={(e) => { if (e.target === e.currentTarget) setDavetAcik(false); }}><div className="is-davet"><h3>İzleyiciler</h3>{iz.davet || !izleyen ? <IzleyiciDavet iz={iz} kilit={d.skor[1] + d.skor[2] >= BONUS_LEG} tv={tv} final={Math.max(seriSkor(1), seriSkor(2)) >= 4} basladi ben={ben} s={ortak ? ortak.s : oyun.s} /> : <div className="iz-davet"><p>Daveti öbür panel açtı. Bağlantı onda; kapatmak ikinizin de elinde.</p><p className="iz-dugmeler"><button type="button" className="is-iptal" disabled={iz.mesgul} onClick={() => void iz.iptal()}>Daveti kapat</button></p></div>}{izleyen && !tv && <IzleyenListesi z={izleyen} yazi={gelenYazi} onYazi={(v) => { gelenYaziSec(v); setGelenYazi(v); }} mesajKapali={iz.mesaj?.kapali} onMesaj={iz.mesajAyar} />}<button type="button" onClick={() => setDavetAcik(false)}>Maça dön</button></div></div>}
      {kamAcik && !bitti && <div className="mc-sor" role="dialog" aria-label="Kameralar" onClick={(e) => { if (e.target === e.currentTarget) setKamAcik(false); }}><div className="is-kameralar"><Kameralar ben={ben} onYenile={kam.l.length ? kam.yenile : undefined} /><button type="button" onClick={() => setKamAcik(false)}>Maça dön</button></div></div>}
      {siraSor && siraOlur && !bitti && (() => { const y = devirBak(); return <SiraKarti sira={d.sira} son={y} onSira={() => siraVer(digerNo(d.sira))} onSon={sonDevret} onKapat={() => setSiraSor(false)} />; })()}
      {duzelt && ortak && !bitti && <DuzeltKarti eski={duzelt.eski} kime={geriOlur ? null : rakip(ben)} eskiAlan={eskiAlan} onKapat={() => setDuzelt(null)} onGonder={(p) => { setDuzelt(null); void ortak.yaz({ t: 'duzelt', i: duzelt.i, p, ...(ortak.v >= 4 ? { ok: 0 as const } : {}) }); }} />}
      {ortak && (om?.durum === 'birakildi' || (!om && ortak.hazir && kayit.d !== 'oldu')) && <div className="mc-sor" role="status"><div><h3>{om?.kapanis ? (om.kapanis.kim === ben && om.kapanis.ne === 'birakildi' ? 'Maçı bitirdin' : kapanisHaberi(om.kapanis)) : 'Maç bitirildi'}</h3><p>{om?.kapanis?.kayit ? `Skor kaydedildi: Ferhat ${d.skor[1]}–${d.skor[2]} Volkan, yarıda bitti.` : oe.length ? 'Skor kaydedilmedi.' : 'Davetler listesinde bir gün görünür.'}</p></div></div>}
      {skorSorusu && <SkorSorusu skor={[d.skor[1], d.skor[2]]} onSec={(v) => { setSkorSor(false); cik(true, v); }} onVazgec={() => setSkorSor(false)} />}
      {bitirSor && !izle && <div className="mc-sor" role="alertdialog" aria-label="Maçı bitir"><div><h3>{ortak && !oe.length ? (om?.acan === ben ? 'Maç başlamadan kapansın mı?' : 'Davet geri çevrilsin mi?') : 'Maç kaydedilmeden bitsin mi?'}</h3><p>{!ortak ? 'Skor silinir, geri alınamaz.' : !oe.length ? `${adi(rakip(ben))} bunu görür.` : om && burada(om, rakip(ben), ortak.simdi()) && om.kip !== 'tek' ? `${adi(rakip(ben))} onaylayınca kapanır, skor silinir.` : 'Skor silinir, geri alınamaz. Ara verecekseniz “Ana ekran”a dön; maç açık kalır.'}</p><button type="button" className="is-ana" autoFocus onClick={() => setBitirSor(false)}>Maça devam et</button><button type="button" className="is-tehlike" onClick={() => { setBitirSor(false); cik(true); }}>{ortak && !oe.length ? 'Evet, kapat' : 'Evet, kaydetmeden bitir'}</button></div></div>}
    </div>
    {sohbetAcik && !basAcik && <SohbetAlani h={sohbet} izleyen={izleyen} sayi={izSayi} kapali={!!iz.mesaj?.kapali} sesAcik={sesAcik} onSes={sesSec} onListe={izleyen && !tv ? () => setDavetAcik(true) : undefined} />}
  </>);
}

/** Maç kaydedilirse olacaklar: gerçek kurallarla, varsayılan kayıt eklenerek */
export type SonHesap = { olaylar: Olay[]; durum: Durum; yeniRozet: { kim: Taraf; id: RozetId }[] };
export function sonHesap(oyun: Oyun, d: MacDurumu, seriId: string | null, izleyici: Sayi, yeni: boolean): SonHesap | null {
  const k = macKaydi(d); if (!k) return null; const id = 'canli', simdi = iso(Math.max(Date.now(), d.bitis));
  const girdi = { ...oyun.girdi, maclar: [...oyun.girdi.maclar, { ...k, id, seriId, kazanan: d.oyuncular[d.kazanan! - 1], silindi: false }], hamleler: [...oyun.girdi.hamleler, { id: 1e9, tur: 'dokum' as const, kim: 'ferhat' as const, zaman: simdi, baslangic: k.baslangic, veri: { ...dokumu(d, yeni, 4), ...(izleyici.ferhat + izleyici.volkan ? { i: izleyici } : {}) } }] }, durum = hesapla(girdi), a = rozetleriHesapla(oyun.girdi, oyun.durum), b = rozetleriHesapla(girdi as typeof oyun.girdi, durum);
  return { yeniRozet: (['ferhat', 'volkan'] as Taraf[]).flatMap((kim) => ROZETLER.filter((_, i) => b[kim][i].zaman && !a[kim][i].zaman).map((r) => ({ kim, id: r.id }))), olaylar: durum.olaylar.filter((o) => 'macId' in o && o.macId === id), durum };
}
