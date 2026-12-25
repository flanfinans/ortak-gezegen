/**
 * Canlı maç ekranı: bilgisayarda ve televizyonda maç boyunca açık durur. Skor hangi kaynaktan gelirse gelsin yalnız ortak
 * maç olaylarını (MacOlayi) okur. Üstte canlı İstanbul, altta skor tablosu; elle girişte en altta tuşlar.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { kopru, yerelBellek } from '../../kopru';
import { serilerim } from '../arayuz/seriler';
import { Defter, ORANLAR, an, hesapla, macBasligi, macIciIsle, rakip, taraf, type Baslik, type Durum, type Olay, type Taraf } from '../../ortak/istanbul/kurallar';
import { MAC_HEDEF, bitisYolu, digerNo, dokumYap, kutlamaBul, macAc, macHesapla, macKaydi, macPaketle, oklardanOzel, ortalama, ozelOlur, turSonucu, type MacDurumu, type MacOlayi, type No } from '../../ortak/istanbul/mac';
import { enAzOk, type Dokum } from '../../ortak/istanbul/dokum';
import type { Mesaj, Sayi } from '../../ortak/istanbul/izleyici';
import type { Sehir } from '../motor/sehir';
import { YERLER, adi, adida, simgeBul } from '../arayuz/mantik';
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
import { TAHTA_YAYINI_ACIK } from '../../ortak/kopruTipleri';
import { OtoOturum, yereleUygula, type OtoIs } from './otomatik';
import { otoSerit } from './OtoSerit';
import { KartYuzu, KutlamaKatmani, SURE, SonucSeridi, buyukMu, kademeMi, ozelGosteri, type Gosteri } from './Kutlama';
import { SonEkran } from './SonEkran';
import { Ses } from './ses';
import { GelenGidenYazisi, IzleyenListesi, IzleyenOzeti, IzleyenSatiri, gelenYaziOku, gelenYaziSec } from './Izleyenler';
import { Baloncuklar, balonSec } from './Baloncuk';
import { IzleyiciDavet, TaraftarAdlari, yayinYap, type Izleyiciler } from './Izleyici';
import { BOS_BAS, basAnlasma, basIsle, burada, canliHesap, kisiNo, okuyor, sonDiger, yazabilir, type BasIs, type CanliBas, type CanliOlay } from '../../ortak/istanbul/canli';
import { ortakOlaylar, type OrtakIstemci } from './ortak';
import { kapanisHaberi } from './davet';
import { DuzeltKarti, OrtakSerit, SiraKarti } from './OrtakSerit';
import './mac.css';

export const MAC_YEREL = 'ist-mac';
/** Bu cihazın ekrandan okuduğu ortak maç */
const OKUYAN = 'ist-okuyan';
export type MacAyari = { kaynak: KaynakId; ucret: number };
const KISILER: [Taraf, Taraf] = ['ferhat', 'volkan'];
const HIZLI = [26, 41, 45, 60, 81, 85, 100, 121, 140, 180];
const iso = (ms: number) => new Date(ms).toISOString();
export const ondalik = (n: number) => n.toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Süren maçın kart, atış ve leg sonuçları: kurallarla aynı işlev, durumun kopyası üstünde. bl null: eski düzen, yalnız kartlar */
export function icOlaylar(durum: Durum, d: MacDurumu, bl: Baslik | null): Olay[] {
  const k: Durum = { ...durum, semtler: structuredClone(durum.semtler), bakiye: { ...durum.bakiye }, ekler: structuredClone(durum.ekler), itirazli: { ...durum.itirazli }, haklar: [...durum.haklar], etkiler: [...durum.etkiler], olaylar: [] };
  macIciIsle(new Defter(k), { id: 'canli', oyuncu1: d.oyuncular[0], oyuncu2: d.oyuncular[1], baslangic: iso(d.baslangic), bitis: iso(d.baslangic) }, an(iso(d.baslangic)), d.oyunlar, bl ? d.bas : null, d.ozel, bl); return k.olaylar;
}
/** Kayda giden döküm; istanbul-2.sql çalışmadıysa yeni alanlar gönderilmez */
const dokumu = (d: MacDurumu, yeni: boolean): Dokum => { const y = dokumYap(d); return yeni ? y : { s: y.s, p: y.p, l: y.l }; };

/** Sayarak değişen büyük rakam */
function Rakam({ n, az, sinif }: { n: number; az: boolean; sinif?: string }) {
  const el = useRef<HTMLSpanElement>(null), son = useRef(n);
  useEffect(() => { const a = son.current, e = el.current!; son.current = n; if (a === n || az || Math.abs(a - n) > 181) { e.textContent = String(n); return; } let k = 0; const t0 = performance.now(); const f = (t: number) => { const u = Math.min(1, (t - t0) / 520), y = 1 - (1 - u) ** 3; e.textContent = String(Math.round(a + (n - a) * y)); if (u < 1) k = requestAnimationFrame(f); }; k = requestAnimationFrame(f); return () => { cancelAnimationFrame(k); e.textContent = String(n); }; }, [n, az]);
  return <span ref={el} className={sinif}>{n}</span>;
}

export function CanliMac({ oyun, S, ilk, ayar, az, telefon, deneme, komut, rozetler, iz, ortak, izle = false, onKatil, onCik, onKaydedildi, onIc }: {
  oyun: Oyun; S: Sehir | null; ilk: MacOlayi[]; ayar: MacAyari; az: boolean; telefon: boolean; deneme: boolean; rozetler: Record<Taraf, Rozet[]>;
  /** deneme çubuğundan gelen istek */ komut: { no: number; ad: string } | null; iz: Izleyiciler; onCik: (birakildi: boolean) => void; onKaydedildi: () => void;
  /** iki panelin ortak maçı (yoksa maç yalnız bu cihazda) */ ortak?: OrtakIstemci | null; /** bu ekran yalnız izler */ izle?: boolean; onKatil?: () => void; /** maç içinde kazanılanlar: şehir hemen gösterir */ onIc: (l: Olay[]) => void;
}) {
  const [l, setL] = useState(ilk), lRef = useRef(ilk), d = useMemo(() => macHesapla(l), [l]), dRef = useRef(d), oyunRef = useRef(oyun); oyunRef.current = oyun;
  const [giris, setGiris] = useState(''), girisRef = useRef(''), [uyari, setUyari] = useState(''), [sahne, setSahne] = useState<Gosteri[]>([]), sahneRef = useRef<Gosteri[]>([]), [kartlar, setKartlar] = useState<{ kim: Taraf; kart: string; no: number }[]>([]), [sonuclar, setSonuclar] = useState<{ no: number; kim: Taraf | null; baslik: string; metin: string; semt?: string }[]>([]), sonuc = sonuclar[0] ?? null;
  const [tv, setTv] = useState(false), tvRef = useRef(false), [sakin, setSakin] = useState(false), [sesAcik, setSesAcik] = useState(yerelBellek.oku('ist-ses') !== '0'), ses = useRef<Ses | null>(null), [cikSor, setCikSor] = useState(false), [bitirSor, setBitirSor] = useState(false), [davetAcik, setDavetAcik] = useState(false), [durak, setDurak] = useState<Durak | null>(null), [perde, setPerde] = useState(false), [hiz, setHiz] = useState(1), hizRef = useRef(1), zor = useRef(false), no = useRef(0), durSon = useRef(0);
  const [kayit, setKayit] = useState<{ d: 'yok' | 'suruyor' | 'oldu' | 'hata' | 'oteki'; m?: string }>({ d: 'yok' }), kayitRef = useRef(kayit); kayitRef.current = kayit;
  // —— ortak maç: kim yazabilir, tahminli sıra
  const om = ortak?.mac ?? null, oe = ortak ? ortak.e() : [], ben = oyun.ben, ortakRef = useRef(ortak); ortakRef.current = ortak; const [duzelt, setDuzelt] = useState<{ i: number; eski: number } | null>(null), birakIstedim = useRef(false);
  const yazarMi = (n: No) => { const o = ortakRef.current; return !o || (!izle && !!o.mac && yazabilir(o.mac, ben, n, o.simdi())); }, yazarRef = useRef(yazarMi); yazarRef.current = yazarMi;
  const oto = useRef<OtoOturum | null>(null), [, otoCiz] = useState(0), okunuyor = ortak ? !!om && okuyor(om, ortak.simdi()) : !!oto.current?.yazar, okunuyorRef = useRef(false); okunuyorRef.current = okunuyor && !d.bekleyen;
  const siraSonda = (() => { const x = oe.at(-1); return (typeof x === 'object' && x.t === 'sira') || (om?.duz?.ne === 'son' && om.duz.n === oe.length); })();
  const hepsiBende = !ortak || (!!om && yazarMi(1) && yazarMi(2)), oh = ortak && om ? canliHesap(om.ba, oe) : null, sonBen = oh ? oh.son[kisiNo(ben)] : -1, geriOlur = !ortak || (!!oh && !izle && Math.max(oh.son[1], oh.son[2]) >= 0 && (hepsiBende || siraSonda || sonBen === Math.max(oh.son[1], oh.son[2])));
  // —— maç başı: duyurular başlangıç anından bulunur, anlaşmalar ilk ata kadar değişir
  const yeni = ortak ? ortak.s >= 2 && !!om?.m : oyun.s >= 2, [yerelBas, setYerelBas] = useState<CanliBas>(() => { const b = macHesapla(ilk).bas; return { oy: b.y ? { ferhat: b.y, volkan: b.y } : {}, ...(b.i ? { i: 'ferhat' as const } : {}), t: b.t ?? [] }; }), bas = ortak ? om?.m ?? BOS_BAS : yerelBas;
  const baslikSon = useRef<Baslik | null>(null), baslik = useMemo(() => (kayitRef.current.d === 'oldu' ? baslikSon.current : (baslikSon.current = yeni ? macBasligi(oyun.durum, iso(d.baslangic)) : null)), [yeni, oyun.durum, d.baslangic]), baslikRef = useRef(baslik); baslikRef.current = baslik;
  const atisYok = !d.kazanan && d.oyunlar.length === 1 && !d.oyunlar[0].turlar.length && !oe.length, [basKapali, setBasKapali] = useState(false), basAcik = !!baslik && atisYok && !basKapali, basRef = useRef(basAcik); basRef.current = basAcik;
  const legler = useMemo(() => legIsleri(oyun.durum, baslik, d.bas), [oyun.durum, baslik, d.bas]), legNo = d.oyunlar.length - 1, legIsi = d.kazanan ? null : legler[legNo] ?? null, buyukYapi = baslik?.buyuk && d.bas.y === baslik.buyuk ? baslik.buyuk : null;
  const elle = ayar.kaynak !== 'sim', kisi = d.oyuncular.map((a) => taraf(a)!) as [Taraf, Taraf], kimdir = (n: No) => kisi[n - 1];
  if (!ses.current) { ses.current = new Ses(); ses.current.acik = sesAcik; }

  // —— kutlama sırası
  const sahneKoy = (f: (g: Gosteri[]) => Gosteri[]) => { sahneRef.current = f(sahneRef.current); setSahne(sahneRef.current); };
  const gec = useCallback(() => sahneKoy((g) => g.slice(1)), []);
  const ilkSahne = sahne[0]; useEffect(() => { if (!ilkSahne) return; const z = setTimeout(gec, SURE[ilkSahne.tur]); return () => clearTimeout(z); }, [ilkSahne, gec]);

  // —— olay işleme
  const yay = useCallback((o: MacOlayi): boolean => {
    if (!ortakRef.current && (kayitRef.current.d === 'suruyor' || kayitRef.current.d === 'oldu')) return false;
    const once = dRef.current, yl = [...lRef.current, o], sonra = macHesapla(yl); if ((o.tur === 'atis' && sonra.sonAtis?.no === once.sonAtis?.no) || (o.tur === 'oyun-bitti' && sonra.bekleyen)) return false;
    lRef.current = yl; dRef.current = sonra; setL(yl); const s = ses.current!, oy = oyunRef.current, kim = (n: No) => taraf(sonra.oyuncular[n - 1])!;
    if (o.tur === 'duzeltme') { sahneKoy(() => []); setKartlar([]); setSonuclar([]); return true; }
    if (o.tur === 'atis') { s.tur(); }
    const k = kutlamaBul(once, sonra), n = ++no.current, ekle = (g: Omit<Gosteri, 'no'>) => sahneKoy((x) => [...x.filter((q) => q.tur === 'mac'), { ...g, no: n }]);
    if (o.tur === 'ozel') { const t = sonra.oyunlar[sonra.ozel.at(-1)?.[0] ?? 0]?.turlar[sonra.ozel.at(-1)?.[1] ?? 0]; if (sonra.ozel.length > once.ozel.length && t) { const su = sahneRef.current[0], g = { ...ozelGosteri(kim(t[0]), o.x, su), no: n }; sahneKoy((x) => (g.tur !== 'uc-triple' && g.tur !== 'uc-double' ? [g] : [...x.filter((q) => q.tur === 'mac' || q.tur === 'oyun' || q.tur === 'bitis'), g])); s.oyun(); } }
    const balik = sonra.ist[1].bitisler.length + sonra.ist[2].bitisler.length > once.ist[1].bitisler.length + once.ist[2].bitisler.length && o.tur === 'oyun-bitti' && sonra.ist[o.oyuncu].bitisler.at(-1) === 170; if (balik && k !== 'mac') ekle({ tur: 'big-fish', kim: kim(o.oyuncu), yazi: 'BIG FISH', alt: '170 ile bitirdi' });
    else if (k === 'yuzaltmis' && o.tur === 'atis' && o.puan === 170) ekle({ tur: 'big-fish', kim: kim(o.oyuncu), yazi: 'BIG FISH', alt: '170' });
    else if (k === 'mac') ekle({ tur: 'mac', kim: kim(sonra.kazanan!), yazi: `${sonra.skor[sonra.kazanan!]}–${sonra.skor[digerNo(sonra.kazanan!)]}` });
    else if (o.tur === 'oyun-bitti') { const b = sonra.ist[o.oyuncu].bitisler.at(-1)!, yazi = `${sonra.skor[1]}–${sonra.skor[2]}`; ekle(k === 'bitis' ? { tur: 'bitis', kim: kim(o.oyuncu), yazi: String(b), alt: yazi } : { tur: 'oyun', kim: kim(o.oyuncu), yazi, alt: o.ok === 1 ? 'Tek okla bitirdi' : `${b} bitirdi` }); }
    else if (k && o.tur === 'atis') ekle({ tur: k as Gosteri['tur'], kim: kim(o.oyuncu), yazi: String(o.puan) });
    if (o.tur === 'oyun-bitti') durSon.current = performance.now() + 3200; if (balik || (k === 'yuzaltmis' && o.tur === 'atis' && o.puan === 170)) s.balik(); else if (k) ({ yuz: () => s.yuz(), yuzyirmi: () => s.yuzYirmi(), yuzkirk: () => s.yuzKirk(), yuzaltmis: () => s.yuzAltmis(), yuzseksen: () => s.yuzSeksen(), bitis: () => s.bitis(), mac: () => s.mac() })[k](); else if (o.tur === 'oyun-bitti') s.oyun();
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
    else { sahneKoy(() => []); setKartlar([]); setSonuclar([]); } lRef.current = yl; dRef.current = macHesapla(yl); setL(yl);
  }, [oImza, yay]);
  // —— skor kaynağı
  useEffect(() => ortak ? undefined : kaynakBul(ayar.kaynak).basla({ oku: () => dRef.current, yay: (o) => void yay(o), hiz: () => hizRef.current, zorla: () => { const v = zor.current; zor.current = false; return v; }, bekle: () => basRef.current || sahneRef.current.some((g) => !kademeMi(g.tur)) || performance.now() < durSon.current }), [ayar.kaynak, yay]);
  // —— otomatik kaynak (ekrandan okuma): olayları otomatik.ts maç olaylarına çevirir, burası yerine yazar
  const otoOku = () => { const o = ortakRef.current, y = o?.mac ? ortakOlaylar(o.mac, o.e(), dRef.current.oyuncular) : null; return y ? macHesapla(y) : dRef.current; };
  const otoUygula = (isler: OtoIs[]) => {
    for (const i of isler) {
      const o = ortakRef.current, m = o?.mac, m0 = otoOku(); if (i.t === 'bitti' && !m0.bekleyen) continue; if (i.t === 'atis') { sahneKoy((g) => g.filter((x) => x.tur === 'mac')); setUyari(''); if (i.oklar?.length === 3 && i.oklar.every(Boolean)) netRef.current = performance.now(); }
      if (o && m) { if (i.t === 'atis') { const x = o.s >= 2 ? oklardanOzel(i.oklar) : null; void o.yaz({ t: 'atis', p: i.puan, ...(x ? { x } : {}) }); } else if (i.t === 'bitti') void o.yaz({ t: 'bitti', ok: i.ok }); else if (i.t === 'geri') void o.yaz({ t: 'geri' }); else if (i.t === 'duzelt') { const h = canliHesap(m.ba, o.e()); if (h && h.son[i.oyuncu] >= 0) void o.yaz({ t: 'duzelt', i: h.son[i.oyuncu], p: i.puan }); } else if (i.t === 'sira') void o.yaz({ t: 'sira', kim: i.oyuncu }); else void o.ac({ ba: i.oyuncu, kip: 'ekran', u: m.u }).catch(() => null); }
      else if (i.t === 'atis') { yay({ tur: 'atis', zaman: Date.now(), oyuncu: i.oyuncu, puan: i.puan, ...(i.oklar ? { oklar: i.oklar } : {}) }); const x = oklardanOzel(i.oklar); if (dRef.current.bekleyen && (dRef.current.bekleyen.enAz === 3 || x)) yay({ tur: 'oyun-bitti', zaman: Date.now(), oyuncu: i.oyuncu, ok: 3 }); if (x && baslikRef.current) yay({ tur: 'ozel', zaman: Date.now(), x }); }
      else if (i.t === 'bitti') yay({ tur: 'oyun-bitti', zaman: Date.now(), oyuncu: i.oyuncu, ok: i.ok });
      else { const yl = yereleUygula(lRef.current, [i], Date.now()); lRef.current = yl; dRef.current = macHesapla(yl); sahneKoy(() => []); setL(yl); }
    }
  };
  const otoIs = useRef({ otoOku, otoUygula }); otoIs.current = { otoOku, otoUygula };
  const otoBasla = useCallback((id: KaynakId) => {
    if (izle) return; const k = kaynakBul(id).oto; if (!k) return; oto.current?.kapat();
    oto.current = new OtoOturum({ kaynak: k(), oku: () => otoIs.current.otoOku(), uygula: (i) => otoIs.current.otoUygula(i), degisti: () => otoCiz((n) => n + 1),
      yaziyor: (v) => { const o = ortakRef.current, m = o?.mac; if (!o || !m) return; if (v) { yerelBellek.yaz(OKUYAN, String(m.id)); if (m.kip !== 'ekran' || !m.okuma || m.yazan !== ben || o.bekleyen) void o.yaz({ t: 'kip', kip: 'ekran' }); } else if (m.kip === 'ekran' && m.yazan === ben) void o.yaz({ t: 'okuma', acik: false }); } });
    oto.current.basla();
  }, [izle, ben]);
  useEffect(() => { otoBasla(ayar.kaynak); return () => { const o = oto.current; oto.current = null; o?.kapat(); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { oto.current?.skor(); }, [d, oImza]);
  // öbür panel tuşla girişe geçtiyse okuma da bekler; sayfa yenilendiyse okuma durmuştur
  useEffect(() => { const o = oto.current; if (ortak && om && o?.yazar && !ortak.bekleyen && (om.kip !== 'ekran' || !om.okuma || om.yazan !== ben)) o.tusla(); if (!o && ortak && om && !izle && om.kip === 'ekran' && om.okuma && om.yazan === ben && yerelBellek.oku(OKUYAN) === String(om.id)) { void ortak.yaz({ t: 'okuma', acik: false }); } }, [ortak, om?.surum, izle, ben]); // eslint-disable-line react-hooks/exhaustive-deps
  const netRef = useRef(0), okumaDurdu = !izle && !oto.current && !!ortak && !!om && om.kip === 'ekran' && om.yazan === ben && !okunuyor && kopru.yetenek('ekran-oku'), tuslaGec = () => { if (oto.current) oto.current.tusla(); else if (ortak && om) void ortak.yaz(om.yazan === ben ? { t: 'okuma', acik: false } : { t: 'kip', kip: 'telefon' }); };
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
  const gir = useCallback((p: number) => { const m = dRef.current; setBasKapali(true); girisYaz(''); if (m.bekleyen || m.kazanan) return; sahneKoy(() => []); if (turSonucu(m.kalan[m.sira], p) === 'gecersiz') { setUyari(`Üç okla ${p} atılamaz`); return; } setUyari(''); const kim = m.sira, o = ortakRef.current; if (o) { if (yazarRef.current(kim)) void o.yaz({ t: 'atis', p }); else setUyari('Sıra sende değil'); return; } if (!yay({ tur: 'atis', zaman: Date.now(), oyuncu: kim, puan: p })) return; if (dRef.current.bekleyen?.enAz === 3) yay({ tur: 'oyun-bitti', zaman: Date.now(), oyuncu: kim, ok: 3 }); }, [yay]);
  const bitirdi = useCallback((ok: 1 | 2 | 3) => { const b = dRef.current.bekleyen, o = ortakRef.current; if (b && ok >= b.enAz && o) { if (yazarRef.current(b.oyuncu)) void o.yaz({ t: 'bitti', ok }); } else if (b && ok >= b.enAz) yay({ tur: 'oyun-bitti', zaman: Date.now(), oyuncu: b.oyuncu, ok }); }, [yay]);
  const duzeltAc = useRef<() => void>(() => {}); duzeltAc.current = () => { if (geriOlur) void ortakRef.current?.yaz({ t: 'geri' }); else if (sonBen >= 0 && !izle && om?.durum !== 'kaydediliyor') setDuzelt({ i: sonBen, eski: oe[sonBen] as number }); };
  // —— sıra yanlışsa: yalnız sıra döner ya da son puan öbür oyuncuya geçer (tek cihazda yerelde, iki panelde ortak maça yazılır)
  const [siraSor, setSiraSor] = useState(false), siraOlur = !izle && !d.kazanan && !d.bekleyen && (!ortak || (ortak.s >= 2 && !!om && om.durum === 'suruyor')), siraOlurRef = useRef(false); siraOlurRef.current = siraOlur; useEffect(() => { if (!siraOlur) setSiraSor(false); }, [siraOlur]);
  const devir = useRef<{ once: MacOlayi[]; sonra: MacOlayi[] } | null>(null), yerineKoy = (yl: MacOlayi[]) => { lRef.current = yl; dRef.current = macHesapla(yl); sahneKoy(() => []); setKartlar([]); setSonuclar([]); setL(yl); };
  const siraVer = (kim: No) => { setSiraSor(false); girisYaz(''); const o = ortakRef.current; if (o) void o.yaz({ t: 'sira', kim }); else yerineKoy(yereleUygula(lRef.current, [{ t: 'sira', oyuncu: kim }], Date.now())); };
  const devirBak = () => { const p = macPaketle(l, { k: '', u: 0 }), y = p && sonDiger(p.ba, p.e as CanliOlay[]), h = y && canliHesap(p.ba, y), t = d.oyunlar.at(-1)?.turlar.at(-1); return p && y && h && t ? { yl: macAc({ ...p, e: y }), kim: digerNo(t[0]), puan: t[1], kalan: h.kalan } : null; };
  const sonDevret = () => { setSiraSor(false); girisYaz(''); const o = ortakRef.current; if (o) { void o.yaz({ t: 'son-diger' }); return; } const y = devirBak(); if (y?.yl) { devir.current = { once: lRef.current, sonra: y.yl }; yerineKoy(y.yl); } };
  const geri = useCallback(() => { if (ortakRef.current) { setUyari(''); girisYaz(''); duzeltAc.current(); return; } if (kayitRef.current.d === 'suruyor' || kayitRef.current.d === 'oldu') return; setUyari(''); girisYaz(''); const v = devir.current; devir.current = null; if (v && v.sonra === lRef.current) { lRef.current = v.once; dRef.current = macHesapla(v.once); setL(v.once); return; } yay({ tur: 'duzeltme', zaman: Date.now() }); }, [yay]);
  const rakamBas = useCallback((r: string) => {
    const m = dRef.current; if (m.kazanan) return; if (!yazarRef.current(m.bekleyen?.oyuncu ?? m.sira)) return; if (m.bekleyen) { const o = Number(r); if (o >= 1 && o <= 3) bitirdi(o as 1 | 2 | 3); return; }
    setBasKapali(true); sahneKoy((g) => g.filter((x) => x.tur === 'mac')); setUyari(''); const y = girisRef.current === '0' ? r : girisRef.current + r, n = Number(y); if (y.length === 3 || n > 18 || y === '0') gir(n); else girisYaz(y);
  }, [bitirdi, gir]);
  const sil = useCallback(() => { if (girisRef.current) girisYaz(girisRef.current.slice(0, -1)); else geri(); }, [geri]);

  // —— televizyon modu, uyanık ekran
  const tvSec = useCallback((v: boolean) => { tvRef.current = v; setTv(v); if (kopru.yetenek('ekran')) void kopru.istek('ekran', { tam: v, uyanik: true }).catch(() => null); }, []);
  useEffect(() => { if (kopru.yetenek('ekran')) void kopru.istek('ekran', { uyanik: true }).catch(() => null); return () => { if (kopru.yetenek('ekran')) void kopru.istek('ekran', { tam: false, uyanik: false }).catch(() => null); }; }, []);
  useEffect(() => { if (!tv || !kopru.yetenek('ekran')) return; let z = 0; const f = () => { clearTimeout(z); z = window.setTimeout(() => { void kopru.istek('ekran', { sor: true }).then((c) => { if (tvRef.current && !c.tam) { tvRef.current = false; setTv(false); } }).catch(() => null); }, 700); }; addEventListener('resize', f); return () => { clearTimeout(z); removeEventListener('resize', f); }; }, [tv]);
  useEffect(() => { let z = 0; const f = () => { setSakin(false); clearTimeout(z); z = window.setTimeout(() => setSakin(true), tvRef.current ? 2400 : 6000); }; f(); addEventListener('pointermove', f); addEventListener('pointerdown', f); return () => { clearTimeout(z); removeEventListener('pointermove', f); removeEventListener('pointerdown', f); }; }, [tv]);
  const sesSec = useCallback(() => { setSesAcik((v) => { ses.current!.sec(!v); yerelBellek.yaz('ist-ses', v ? '0' : '1'); return !v; }); }, []);
  useEffect(() => { const s = ses.current!, f = () => s.uyandir(); f(); addEventListener('pointerdown', f); addEventListener('keydown', f); return () => { removeEventListener('pointerdown', f); removeEventListener('keydown', f); s.birak(); ses.current = null; }; }, []);

  // —— şehir gezintisi
  const gezgin = useRef<Gezgin | null>(null);
  useEffect(() => { if (!S) return; const g = (gezgin.current = new Gezgin(S, setPerde, setDurak, az)); g.kur(duraklar(oyunRef.current.durum)); S.boyut(); let k = 0, son = performance.now(); const f = (t: number) => { k = requestAnimationFrame(f); g.kare(Math.min(0.1, (t - son) / 1000)); son = t; }; k = requestAnimationFrame(f); return () => { cancelAnimationFrame(k); g.birak(); gezgin.current = null; S.boyut(); }; }, [S, az]);
  useEffect(() => {
    const g = gezgin.current; if (!g) return; const sira = [legNo, ...legler.keys()].filter((i, j, q) => q.indexOf(i) === j && i >= legNo);
    g.kur(duraklar(oyun.durum, [...(baslik?.buyuk && (basAcik || buyukYapi) ? [{ id: baslik.buyuk, yapi: true, not: 'Bu set bunun için' }] : []), ...sira.flatMap((i) => { const x = legler[i], not = `${i + 1}. leg bunun için`; return x ? [{ id: x.semt, not }, ...(x.ne === 'sinir' ? [{ id: x.karsi!, not }] : [])] : []; })]));
    g.tut = basAcik; if (basAcik) { const y = baslik?.buyuk ?? legler.find(Boolean)?.semt; if (y) g.git(y); }
  }, [oyun.durum, legler, legNo, baslik, buyukYapi, basAcik, S]);
  // 180'de ve maç sonunda şehir de kutlar
  useEffect(() => { if (!S || !ilkSahne || az || !buyukMu(ilkSahne.tur)) return; const r = ilkSahne.kim === 'ferhat' ? 1 : 2, k = S.kamera.su, n = ilkSahne.tur === 'bitis' ? 2 : 5, z = Array.from({ length: n }, (_, i) => window.setTimeout(() => { const a = k.az + Math.PI + (i - (n - 1) / 2) * 0.5, m = k.uz * (0.1 + (i % 3) * 0.22); S.senlikYap(k.x + Math.sin(a) * m, k.z + Math.cos(a) * m, r, Math.min(420, k.uz * 0.3)); }, 150 + i * 480)); S.kutla(ilkSahne.tur === 'yuzseksen' ? 5 : 3.5); return () => z.forEach(clearTimeout); }, [S, ilkSahne, az]);

  // —— kayıt: bir kez, onayla
  const kaydet = useCallback(async (dokumsuz = false) => {
    const m = dRef.current, k = macKaydi(m); if (!k || kayitRef.current.d === 'suruyor' || kayitRef.current.d === 'oldu') return; if (ayar.kaynak === 'sim' && !deneme) return;
    setKayit({ d: 'suruyor' }); kayitRef.current = { d: 'suruyor' }; const o = ortakRef.current;
    if (o) { const c = await o.yaz({ t: 'kaydet' }); if (!c?.izin) { const h = { d: 'oteki' as const, m: c?.ok ? 'Öbür panel kaydediyor.' : 'Bağlantı yok, tekrar dene.' }; if (kayitRef.current.d === 'suruyor') { kayitRef.current = h; setKayit(h); } return; } } // izin tek cihaza verilir
    try {
      const varMi = async () => { const c = await kopru.istek('dart-durum', {}); return !('degismedi' in c) && c.maclar.some((x) => an(x.baslangic) === an(k.baslangic) && x.oyuncu1 === k.oyuncu1); };
      if (!(await varMi())) {
        if (!dokumsuz && kopru.yetenek('istanbul')) await kopru.istek('istanbul-hamle', { tur: 'dokum', baslangic: k.baslangic, veri: dokumu(m, !!baslikRef.current) });
        try { await kopru.istek('dart-mac', { ...k, oyunUcreti: ayar.ucret }); } catch (e) { if (!(await varMi().catch(() => false))) throw e; }
      }
      if (o) void o.yaz({ t: 'kaydedildi' }); else yerelBellek.yaz(MAC_YEREL, null); kayitRef.current = { d: 'oldu' }; setKayit({ d: 'oldu' }); ses.current?.tamam(); await oyunRef.current.yenile(); setTimeout(onKaydedildi, 1100);
    } catch (e) { const h = { d: 'hata' as const, m: (e as Error).message || 'Kaydedilemedi.' }; kayitRef.current = h; setKayit(h); if (o) void o.yaz({ t: 'kayit-olmadi' }); }
  }, [ayar, deneme, onKaydedildi]);
  // öbür panel kaydettiyse ya da maç bırakıldıysa bu ekran da kapanır
  useEffect(() => {
    if (!ortak) return; const dur = om?.durum; if (dur === 'kaydedildi' && kayitRef.current.d !== 'oldu') { kayitRef.current = { d: 'oldu' }; setKayit({ d: 'oldu' }); void oyunRef.current.yenile().then(() => setTimeout(onKaydedildi, 1100)); return; }
    if (dur === 'kaydediliyor' && kayitRef.current.d === 'yok') setKayit({ d: 'oteki', m: 'Öbür panel kaydediyor.' }); else if (dur === 'suruyor' && kayitRef.current.d !== 'yok') { kayitRef.current = { d: 'yok' }; setKayit({ d: 'yok' }); }
    if (dur === 'birakildi' || (!om && ortak.hazir && kayitRef.current.d !== 'oldu')) { if (birakIstedim.current && dRef.current.skor[1] + dRef.current.skor[2] > 0 && kopru.yetenek('istanbul')) void kopru.istek('istanbul-hamle', { tur: 'mac-birakildi', baslangic: iso(dRef.current.baslangic) }).catch(() => null); birakIstedim.current = false; const z = setTimeout(() => onCik(true), 1600); return () => clearTimeout(z); }
  }, [ortak, om?.durum, !om]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!ortak) return; ortak.ekranda = true; ortak.gor = !izle; ortak.uyandir(); return () => { ortak.ekranda = false; ortak.gor = false; }; }, [ortak, izle]);
  useEffect(() => { if (!ortak || (!uyari && !ortak.uyari)) return; const z = setTimeout(() => { setUyari(''); ortak.uyariSil(); }, 4200); return () => clearTimeout(z); }, [ortak, uyari, ortak?.uyari]);
  const cik = (birak: boolean) => { if (ortak) { if (birak && !izle && om && om.durum !== 'birakildi') { birakIstedim.current = true; setCikSor(false); void ortak.yaz({ t: 'birak' }); } else onCik(false); return; } if (birak) { yerelBellek.yaz(MAC_YEREL, null); if (d.skor[1] + d.skor[2] > 0 && kopru.yetenek('istanbul')) void kopru.istek('istanbul-hamle', { tur: 'mac-birakildi', baslangic: iso(d.baslangic) }).catch(() => null); } onCik(birak); };

  useEffect(() => { if (!cikSor) setBitirSor(false); }, [cikSor]);
  const davetRef = useRef(false); davetRef.current = davetAcik;
  // —— klavye
  const bitti = !!d.kazanan && !sahne.length;
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement)?.tagName === 'INPUT') return; const t = e.key.toLocaleLowerCase('tr-TR'); let is = true;
      if (/^\d$/.test(e.key)) { if (elle && !okunuyorRef.current) rakamBas(e.key); } else if (e.key === 'Enter') { if ((e.target as HTMLElement)?.tagName === 'BUTTON' && basRef.current) return; if (sahneRef.current.length) gec(); else if (girisRef.current) gir(Number(girisRef.current)); else if (dRef.current.kazanan) { if (!e.repeat) void kaydet(); } else if (basRef.current) setBasKapali(true); else is = false; }
      else if (e.key === 'Backspace') { if ((elle && !okunuyorRef.current) || dRef.current.kazanan) sil(); } else if (t === 'z') { if (!okunuyorRef.current) geri(); } else if (e.key === ' ') { if (sahneRef.current.length) gec(); else if (basRef.current) setBasKapali(true); else { setKartlar((k) => k.slice(1)); setSonuclar((q) => q.slice(1)); } }
      else if (t === 'b' && elle && !okunuyorRef.current) { const m = dRef.current; if (enAzOk(m.kalan[m.sira])) gir(m.kalan[m.sira]); } else if (t === 't') tvSec(!tvRef.current); else if (t === 's') sesSec(); else if (t === 'd' && siraOlurRef.current && !basRef.current) setSiraSor((v) => !v);
      else if (e.key === 'Escape') { if (sahneRef.current.length) gec(); else if (girisRef.current) girisYaz(''); else if (davetRef.current) setDavetAcik(false); else if (tvRef.current) tvSec(false); else setCikSor((v) => !v); } else is = false;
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
  const canli = useMemo(() => (bitti ? sonHesap(oyun, d, suren?.id ?? null, iz.sayi, yeni) : null), [bitti, oyun, d, suren?.id, iz.sayi, yeni]);
  const icL = useMemo(() => canli?.olaylar ?? icOlaylar(oyun.durum, d, baslik), [canli, oyun.durum, d, baslik]), icImza = JSON.stringify(icL); useEffect(() => { if (kayitRef.current.d !== 'oldu') onIc(icL); }, [icImza, onIc]); // eslint-disable-line react-hooks/exhaustive-deps
  // izleyicilere canlı yayın: her olayda; maç bitince eklenen evle birlikte
  const yazilir = ayar.kaynak !== 'sim' || deneme, davetVar = yazilir && iz.var, yay2 = iz.yay, evi = canli?.olaylar.find((o) => o.tur === 'ev' && o.kim === kisi[(d.kazanan ?? 1) - 1]), evSemt = evi?.tur === 'ev' ? evi.semt : undefined;
  useEffect(() => { if (!davetVar || !iz.davet) return; const y = yayinYap(l, oyun.durum, { ev: evSemt, yeni, ...(buyukYapi ? { y: buyukYapi } : {}), l: yayinLegleri(legler) }); if (y) yay2(y); }, [l, oyun.durum, evSemt, yeni, buyukYapi, legler, davetVar, iz.davet, yay2]);
  // kim izliyor: daveti öbür panel açtıysa da görünür; başka maçın daveti sayılmaz
  // tahtanın görüntüsünü ev sahibi yollar (ekran-oku.ts); burası yalnız açar kapatır
  const okuyorum = !!oto.current?.yazar && ayar.kaynak !== 'oto-dene' && kopru.yetenek('ekran-oku'), tahtaVar = TAHTA_YAYINI_ACIK && davetVar && !!iz.tahta && iz.b === d.baslangic && !bitti, tahtaAc = okuyorum && tahtaVar, tahtaResim = tahtaAc && !iz.tahta!.kapali;
  useEffect(() => { if (!tahtaAc) return; void kopru.istek('ekran-oku', { is: 'tahta', ac: true, resim: tahtaResim }).catch(() => null); }, [tahtaAc, tahtaResim]);
  useEffect(() => { if (!tahtaAc) return; return () => { void kopru.istek('ekran-oku', { is: 'tahta', ac: false, resim: false }).catch(() => null); }; }, [tahtaAc]);
  const dinler = davetVar && !!ortak && ortak.s >= 2, izDinle = iz.dinle; useEffect(() => { if (!dinler) return; izDinle(true); return () => izDinle(false); }, [dinler, izDinle]);
  const buMacin = iz.b === null || iz.b === d.baslangic, izleyen = davetVar && buMacin && (iz.davet || iz.b !== null) ? iz.izleyen : null, izSayi = davetVar && (iz.davet || izleyen) && buMacin ? iz.sayi : null, [gelenYazi, setGelenYazi] = useState(gelenYaziOku);
  const buyukSahne = buyukMu(ilkSahne?.tur) || bitti;

  useEffect(() => { const t = setTimeout(() => S?.boyut(), 0); return () => clearTimeout(t); }, [S, tv, buyukSahne, bitti]);
  const kolon = (n: No) => {
    const t = kimdir(n), sira = d.sira === n && !d.kazanan, i = d.ist[n], cn = oto.current?.canli, y = sira && !d.bekleyen ? bitisYolu(d.kalan[n]) : [], sonT = d.oyunlar.at(-1)?.turlar.filter((x) => x[0] === n).at(-1)?.[1], bekler = d.bekleyen?.oyuncu === n && elle && yazarMi(n), sa = d.sonAtis?.oyuncu === n ? d.sonAtis : null;
    return (
      <section className={`mc-kisi k${n} ${t}${sira ? ' is-sira' : ''}`} aria-label={`${adi(t)}: ${d.kalan[n]} kaldı`}>
        <i className="mc-cizgi" /><h2><Isaret kim={t} buyuk />{d.oyuncular[n - 1]}{oyun.durum.baskan === t && <Makam />}<RozetSirasi l={rozetler[t]} cok={telefon ? 1 : 3} /></h2>
        <ol className="mc-oyunlar" aria-label={`${d.skor[n]} leg`}>{Array.from({ length: MAC_HEDEF }, (_, k) => <li key={k} className={k < d.skor[n] ? 'is-dolu' : ''} />)}</ol>
        <div className="mc-kalan"><Rakam n={d.kalan[n]} az={az} /></div>
        <dl className="mc-ist"><div><dt>Son tur</dt><dd key={sa?.no ?? 'x'} className={sa ? `is-yeni${sa.patladi ? ' is-patladi' : ''}` : ''}>{sa?.patladi ? 'Patladı' : sonT ?? '–'}</dd></div><div><dt>Ortalama</dt><dd>{i.ok ? ondalik(ortalama(i)) : '–'}</dd></div></dl>
        <div className="mc-alt">
          {bekler ? <div className="mc-kacinci" role="group" aria-label="Kaçıncı okla bitirdi?"><p>Kaçıncı okla?</p>{([1, 2, 3] as const).map((o) => <button key={o} type="button" disabled={o < d.bekleyen!.enAz} onClick={() => bitirdi(o)}>{o}</button>)}</div>
            : sira && giris ? <p className="mc-yazilan"><b>{giris}</b><span>{(() => { const p = Number(giris), s = turSonucu(d.kalan[n], p); return s === 'patladi' ? 'patlar' : s === 'bitti' ? 'bitirir' : `${d.kalan[n] - p} kalır`; })()}</span></p>
            : sira && uyari && !ortak ? <p className="mc-uyari" role="alert">{uyari}</p>
            : sira && cn?.oyuncu === n && cn.oklar.length ? <p className="mc-yazilan is-oklar"><b>{cn.tur || ''}</b><span>{cn.oklar.map((o) => (o ? okYaz(o) : '–')).join('  ')}</span></p>
            : y.length ? <p className="mc-yol" aria-label="Bitiriş önerisi">{y.map((o, k) => <b key={k}>{okYaz(o)}</b>)}</p>
            : sira ? (siraOlur ? <button type="button" className="mc-sirada" title="Sırayı düzelt (D)" onClick={() => setSiraSor(true)}>{ortak && t === ben && yazarMi(n) ? 'Sıra sende' : `Sıra ${adida(t)}`}<i>değiştir</i></button> : <p className="mc-sirada">{d.bekleyen ? 'Kaçıncı okla bitirdi?' : `Sıra ${adida(t)}`}</p>) : sa?.oklar ? <p className="mc-oklar">{sa.oklar.map((o, k) => <span key={k}>{okYaz(o)}</span>)}</p> : null}
          {ozelSec(n).length > 0 && <p className="mc-ozel">{ozelSec(n).map((x) => <button key={x} type="button" onClick={() => ozelYaz(x)}>{x === 't' ? 'Üç triple' : 'Üç double'}</button>)}</p>}
          <p className="mc-kira">Seti alırsa <b>{setAkcesi(n).toLocaleString('tr-TR')}</b> akçe</p>
        </div>
      </section>);
  };
  /** Mesaj, taraftarın elindeki ve şu an ekranda görünen bir semtin üstünden çıkar */
  const balonYeri = (m: Mesaj) => {
    const T = S?.tuval, W = T?.clientWidth ?? 1, H = T?.clientHeight ?? 1, l = T ? YERLER.filter((y) => oyun.durum.semtler[y.id]?.sahip === m.t).flatMap((y) => { const p = S!.ekranda(y.x, Math.max(0, S!.veri.yukseklik(y.x, y.z)) + 40, y.z); return p && p.x > W * 0.06 && p.x < W * 0.94 && p.y > H * 0.2 && p.y < H * 0.95 ? [{ x: p.x / W, y: p.y / H }] : []; }) : [];
    return balonSec(l, m.no) ?? { x: kisi[0] === m.t ? 0.25 : 0.75, y: 0.9 };
  };
  const tuslu = elle && !bitti && !izle && !okunuyor && !basAcik, siradaki = d.bekleyen?.oyuncu ?? d.sira, kapali = tuslu && !yazarMi(siradaki), yazar = !!ortak && !izle && !!om, okumaAyagi = elle && okunuyor && !bitti && !izle && !basAcik, seriti = izle ? null : otoSerit(oto.current, d, okumaDurdu, () => otoBasla('ekran'), siraOlur);
  return (
    <div className={`mc${tv ? ' is-tv' : ''}${tuslu || okumaAyagi ? ' is-tuslu' : ''}${kapali ? ' is-beklemede' : ''}${sakin ? ' is-sakin' : ''}${buyukSahne ? ' is-buyuk' : ''}${basAcik ? ' is-bas' : ''}${telefon ? ' is-telefon' : ''}${az ? ' is-az' : ''}`} lang="tr">
      <div className={`mc-gok${perde ? ' is-kapali' : ''}`} />
      <header className="mc-ust">
        <p className="mc-seri"><b>{`${seri.siradakiNo}. seri`}</b><span>{macNo}. set</span></p>
        {durak && <p className={`mc-yer ${durak.kim ?? ''}`} key={durak.id}><Isaret kim={durak.kim} /><b>{durak.ad}</b><span>{durak.not}</span></p>}
        {!basAcik && (legIsi || buyukYapi) && <div className="mc-duello">{buyukYapi && <p><small>Bu set</small><b>{simgeBul(buyukYapi).ad}</b></p>}{legIsi && <p><small>Bu leg</small><b>{legNeIcin(legIsi)}</b></p>}</div>}
      </header>
      <main className="mc-tahta">
        {kolon(1)}
        <section className="mc-orta" aria-label={`Legler ${d.skor[1]}-${d.skor[2]}`}><p>Leg</p><strong><span key={`a${d.skor[1]}`}>{d.skor[1]}</span><i>–</i><span key={`b${d.skor[2]}`}>{d.skor[2]}</span></strong><p className="mc-serisk">Seri <b>{seriSkor(1)}–{seriSkor(2)}</b></p>{baslik && <LegSeridi legler={legler} su={legNo} />}{izSayi && <IzleyenSatiri sayi={izSayi} z={izleyen} onAc={izleyen && !tv ? () => setDavetAcik(true) : undefined} />}</section>
        {kolon(2)}
        {!ilkSahne && seriti}
        {ortak && om && !ilkSahne && (!seriti || !!om.bek || !!om.duz) && <OrtakSerit o={ortak} m={om} ben={ben} izle={izle} sira={siradaki} uyari={uyari} />}
      </main>
      {basAcik && !ilkSahne && !buyukSahne && <MacBasi durum={oyun.durum} baslik={baslik!} bas={bas} legler={legler} ben={ben} hepsi={!izle && hepsiBende} izle={izle} bekleyen={ortak && om && om.kip !== 'tek' && !hepsiBende && !om.gorulme[rakip(ben)] ? rakip(ben) : null} basla={kimdir(d.sira)} onBaslayan={siraOlur ? () => siraVer(digerNo(d.sira)) : undefined} onIs={basYap} onBasla={() => setBasKapali(true)} />}
      {okumaAyagi && <footer className="mc-tuslar is-kapali is-okuma"><p><b>{oto.current?.hal === 'seciliyor' ? 'Pencere seçiliyor' : 'Puanlar ekrandan okunuyor'}</b><button type="button" onClick={tuslaGec}>Tuşla gir</button>{oto.current && ayar.kaynak !== 'oto-dene' && <button type="button" onClick={() => oto.current?.ayarla()}>Yeniden ayarla</button>}{tahtaVar && <button type="button" role="switch" aria-checked={!iz.tahta!.kapali} className={`mc-goster${iz.tahta!.kapali ? '' : iz.tahta!.resim ? ' is-gidiyor' : ' is-acik'}`} onClick={() => iz.tahtaAyar(!iz.tahta!.kapali)}><i />Tahtayı izleyicilere göster</button>}</p></footer>}
      {tuslu && kapali && <footer className="mc-tuslar is-kapali"><p className={kimdir(siradaki)}><Isaret kim={kimdir(siradaki)} buyuk /><b>{om?.kip === 'tek' ? `Puanları ${adi(om.yazan ?? 'ferhat')} giriyor` : `Sıra ${adida(kimdir(siradaki))}`}</b>{geriOlur && !om?.bek && <button type="button" onClick={geri}>{siraSonda ? 'Geri al' : 'Son turumu geri al'}</button>}{siraOlur && <button type="button" onClick={() => setSiraSor(true)}>Sıra yanlış mı?</button>}</p></footer>}
      {tuslu && !kapali && <footer className="mc-tuslar">
        <div>{HIZLI.map((p) => <button key={p} type="button" onClick={() => gir(p)}>{p}</button>)}<button type="button" className="is-soz" onClick={() => gir(0)}>Boş</button>{enAzOk(d.kalan[d.sira]) > 0 && !d.bekleyen && <button type="button" className="is-soz is-ana" onClick={() => gir(d.kalan[d.sira])}>Bitirdi</button>}</div>
        <div>{['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map((r) => <button key={r} type="button" className="is-rakam" onClick={() => rakamBas(r)}>{r}</button>)}<button type="button" className="is-soz is-ana" disabled={!giris} onClick={() => gir(Number(giris))}>Gir</button><button type="button" className="is-soz" disabled={!giris && !geriOlur && (sonBen < 0 || !!om?.bek)} onClick={sil}>{giris ? 'Sil' : geriOlur ? 'Geri al' : 'Son turumu düzelt'}</button></div>
      </footer>}
      <nav className="mc-arac" aria-label="Maç araçları">
        {ayar.kaynak === 'sim' && <span className="mc-hiz">Simülatör{[1, 3, 8].map((h) => <button key={h} type="button" aria-pressed={hiz === h} onClick={() => { hizRef.current = h; setHiz(h); }}>{h}×</button>)}</span>}
        {izle && <button type="button" onClick={onKatil}>Puan gir</button>}
        {!!baslik && atisYok && basKapali && <button type="button" onClick={() => setBasKapali(false)}>Maç başı</button>}
        {elle && !izle && !bitti && !okumaDurdu && (!oto.current || oto.current.hal === 'kapali') && (!om || !okunuyor) && kopru.yetenek('ekran-oku') && <button type="button" onClick={() => otoBasla('ekran')}>Ekrandan oku</button>}
        {davetVar && !izle && <button type="button" aria-pressed={davetAcik} onClick={() => setDavetAcik((v) => !v)}>{iz.davet || izleyen ? 'İzleyiciler' : 'İzleyici davet et'}</button>}
        <button type="button" aria-pressed={sesAcik} onClick={sesSec} title="S">{sesAcik ? 'Ses açık' : 'Ses kapalı'}</button>
        <button type="button" aria-pressed={tv} onClick={() => tvSec(!tv)} title="T">{tv ? 'Televizyon modundan çık' : 'Televizyon modu'}</button>
        <button type="button" onClick={() => setCikSor(true)} title="Esc">Çık</button>
      </nav>
      {kartSu && !bitti && <div className="mc-kart-yeri" key={kartSu.no}><KartYuzu kart={kartBul(kartSu.kart)} kim={kartSu.kim} /></div>}
      {sonuc && !ilkSahne && !kartSu && !bitti && <SonucSeridi {...sonuc} key={sonuc.no} />}
      {izleyen && iz.mesaj && !basAcik && !bitti && <div className="bl-alan mc-balon"><Baloncuklar ek={iz.mesaj} yer={balonYeri} dur={!!ilkSahne || !!kartSu || buyukSahne || perde || davetAcik} sutun={telefon ? 2 : 4} bas={telefon ? 0 : 0.27} az={az} onSus={izle ? undefined : (m) => m.n !== undefined && iz.mesajAyar(m.n, true)} /></div>}
      <GelenGidenYazisi z={izleyen} acik={gelenYazi} dur={!!ilkSahne || !!giris || !!sonuc || !!kartSu || basAcik || bitti || siraSor || davetAcik} />
      <KutlamaKatmani g={ilkSahne ?? null} az={az} onGec={gec} />
      {bitti && <SonEkran d={d} kisi={kisi} canli={canli} kayit={kayit} yazilir={yazilir} izle={izle} geriOlur={geriOlur} deneme={deneme} izleyen={izSayi && <><TaraftarAdlari adlar={iz.adlar} kazanan={kisi[d.kazanan! - 1]} />{izleyen && <IzleyenOzeti z={izleyen} />}</>} onKaydet={() => void kaydet()} onDokumsuz={() => void kaydet(true)} onGeri={geri} onCik={() => cik(true)} />}
      {davetAcik && davetVar && !bitti && <div className="mc-sor" role="dialog" aria-label="İzleyiciler" onClick={(e) => { if (e.target === e.currentTarget) setDavetAcik(false); }}><div className="is-davet"><h3>İzleyiciler</h3>{iz.davet || !izleyen ? <IzleyiciDavet iz={iz} kilit={d.skor[1] + d.skor[2] > 0} tv={tv} final={Math.max(seriSkor(1), seriSkor(2)) >= 4} basladi ben={ben} s={ortak ? ortak.s : oyun.s} /> : <p>Daveti öbür panel açtı.</p>}{izleyen && !tv && <IzleyenListesi z={izleyen} yazi={gelenYazi} onYazi={(v) => { gelenYaziSec(v); setGelenYazi(v); }} mesajKapali={iz.mesaj?.kapali} onMesaj={iz.mesajAyar} />}<button type="button" onClick={() => setDavetAcik(false)}>Maça dön</button></div></div>}
      {siraSor && siraOlur && !bitti && (() => { const y = devirBak(); return <SiraKarti sira={d.sira} son={y} onSira={() => siraVer(digerNo(d.sira))} onSon={sonDevret} onKapat={() => setSiraSor(false)} />; })()}
      {duzelt && ortak && !bitti && <DuzeltKarti eski={duzelt.eski} kime={geriOlur ? null : rakip(ben)} eskiAlan={eskiAlan} onKapat={() => setDuzelt(null)} onGonder={(p) => { setDuzelt(null); void ortak.yaz({ t: 'duzelt', i: duzelt.i, p }); }} />}
      {ortak && (om?.durum === 'birakildi' || (!om && ortak.hazir && kayit.d !== 'oldu')) && <div className="mc-sor" role="status"><div><h3>{om?.kapanis ? kapanisHaberi(om.kapanis) : 'Maç bırakıldı'}</h3><p>{oe.length ? 'Sonuç kaydedilmedi.' : 'Davetler listesinde bir gün görünür.'}</p></div></div>}
      {cikSor && !bitti && yazar && <div className="mc-sor" role="alertdialog" aria-label="Maçtan çık">{bitirSor ? <div><h3>{oe.length ? 'Maç kaydedilmeden kapansın mı?' : om?.acan === ben ? 'Davet iptal edilsin mi?' : 'Davet geri çevrilsin mi?'}</h3><p>{!oe.length ? `${adi(rakip(ben))} bunu görür.` : burada(om!, rakip(ben), ortak!.simdi()) && om!.kip !== 'tek' ? `${adi(rakip(ben))} onaylayınca kapanır, skor silinir.` : 'Skor silinir, geri alınamaz.'}</p><button type="button" className="is-ana" autoFocus onClick={() => setBitirSor(false)}>Vazgeç</button><button type="button" className="is-tehlike" onClick={() => { setBitirSor(false); cik(true); }}>{oe.length ? 'Evet, maçı iptal et' : om?.acan === ben ? 'Evet, daveti iptal et' : 'Şimdi olmaz'}</button></div>
        : <div><h3>Maçtan çık</h3><p>Maç açık kalır. Davetler’den kaldığın yere, doğru skora dönersin.</p><button type="button" className="is-ana" autoFocus onClick={() => cik(false)}>Çık, maç açık kalsın</button><button type="button" onClick={() => setCikSor(false)}>Maça devam et</button><button type="button" className="is-tehlike" onClick={() => setBitirSor(true)}>Maçı bitir / iptal et</button></div>}</div>}
      {cikSor && !bitti && izle && <div className="mc-sor" role="alertdialog" aria-label="Ekrandan çık"><div><h3>Bu ekran yalnız izliyor</h3><p>Çıkman maçı etkilemez.</p><button type="button" className="is-ana" autoFocus onClick={() => setCikSor(false)}>İzlemeye devam et</button><button type="button" onClick={() => cik(false)}>Haritaya dön</button></div></div>}
      {cikSor && !bitti && !ortak && <div className="mc-sor" role="alertdialog" aria-label="Maçtan çık"><div><h3>Maç sürüyor</h3><p>Skor bu cihazda saklanır, sonra kaldığın yerden sürdürebilirsin.</p><button type="button" className="is-ana" autoFocus onClick={() => setCikSor(false)}>Maça dön</button><button type="button" onClick={() => cik(false)}>Haritaya dön, maç kalsın</button><button type="button" className="is-tehlike" onClick={() => cik(true)}>Maçı bırak, kaydetme</button></div></div>}
    </div>
  );
}
/** "T20" → "T20", "BULL" → "Bull" */
const okYaz = (o: string) => (o === 'BULL' ? 'Bull' : o);

/** Maç kaydedilirse olacaklar: gerçek kurallarla, varsayılan kayıt eklenerek */
export type SonHesap = { olaylar: Olay[]; durum: Durum; yeniRozet: { kim: Taraf; id: RozetId }[] };
function sonHesap(oyun: Oyun, d: MacDurumu, seriId: string | null, izleyici: Sayi, yeni: boolean): SonHesap | null {
  const k = macKaydi(d); if (!k) return null; const id = 'canli', simdi = iso(Math.max(Date.now(), d.bitis));
  const girdi = { ...oyun.girdi, maclar: [...oyun.girdi.maclar, { ...k, id, seriId, kazanan: d.oyuncular[d.kazanan! - 1], silindi: false }], hamleler: [...oyun.girdi.hamleler, { id: 1e9, tur: 'dokum' as const, kim: 'ferhat' as const, zaman: simdi, baslangic: k.baslangic, veri: { ...dokumu(d, yeni), ...(izleyici.ferhat + izleyici.volkan ? { i: izleyici } : {}) } }] }, durum = hesapla(girdi), a = rozetleriHesapla(oyun.girdi, oyun.durum), b = rozetleriHesapla(girdi as typeof oyun.girdi, durum);
  return { yeniRozet: (['ferhat', 'volkan'] as Taraf[]).flatMap((kim) => ROZETLER.filter((_, i) => b[kim][i].zaman && !a[kim][i].zaman).map((r) => ({ kim, id: r.id }))), olaylar: durum.olaylar.filter((o) => 'macId' in o && o.macId === id), durum };
}
