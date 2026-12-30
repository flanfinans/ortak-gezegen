/** İstanbul oyunu: şehri kurar, oyun durumunu haritaya yansıtır, ekranları ve sahneleri yönetir. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { kopru, yerelBellek } from '../../kopru';
import type { EvBilgi } from '../../ortak/kopruTipleri';
import { macBasligi, ORANLAR, an, kilitli, otelSayisi, rakip, type Taraf, type Olay } from '../../ortak/istanbul/kurallar';
import { KALITE, Sehir, type Kalite } from '../motor/sehir';
import { girisIzi, telefonMu } from '../../ortak/telefon';
import type { Zaman } from '../motor/isik';
import type { Bakis } from '../motor/kamera';
import { Etiketler } from './etiket';
import { Yonetmen, semtBakisi, yapiBakisi, type SahneBilgi } from './yonetmen';
import { useOyun } from './oyun';
import { SIMGE_YER, SIRA, YERLER, adi, adinin, kiraAraligi, olayKimlik, otelKimin, para, renkler, semtBul, varlikOzeti, yansit, type FishHak, type SimgeHak } from './mantik';
import { Ikon, Isaret } from './parca';
import { Gecmis, useDegisiklikler } from './Gecmis';
import { degisiklikYazi } from './degisiklik';
import { Arama, Baskanlik, BigFishSecimi, EvSecimi, Genisle, SimgeSecimi, Tapu, olayMetni, olayYeriVar, VarlikPaneli, type Adaylar } from './paneller';
import { SahneKatmani, buyukSahne, olayYerleri } from './sahneler';
import { Defter } from './defter';
import { Makam } from './rozet';
import { rozetleriHesapla } from '../../ortak/istanbul/rozetler';
import { Akicilik } from './akicilik';
import { CanliMac, MAC_YEREL, type MacAyari } from '../mac/CanliMac';
import { autodartsSayfasi } from '../mac/AdSerit';
import { AutodartsAyar } from '../mac/AutodartsAyar';
import { Kameralar, kameraVar } from '../mac/Kameralar';
import { DenemeAyar, DenemeMaci } from '../mac/DenemeMaci';
import { Hazirlik } from '../mac/Hazirlik';
import { IzleyiciDavet, useIzleyiciler } from '../mac/Izleyici';
import { macAc, macHesapla, macPaketle, type MacOlayi } from '../../ortak/istanbul/mac';
import { legeGetir } from '../mac/esitlik';
import { kaynakBul } from '../mac/kaynak';
import type { OrtakIstemci } from '../mac/ortak';
import type { Okuyucu } from '../mac/okuyucu';
import { surenSkor, useArkaYayin, type ArkaKayit } from '../mac/arka';
import { Baslat, SurenMac, siradakiSet, sonAyar, type SurenBilgi } from '../mac/Baslat';
import { Ses } from '../mac/ses';
import { SiradakiMac } from '../mac/Siradaki';
import { DavetListesi, KART as DAVET_KART, KaydetmedenKarti, type Davetler } from '../mac/Davetler';
import { ortakOlaylar } from '../mac/ortak';
import { burada, okuyor } from '../../ortak/istanbul/canli';
import { HaberBandi, SokakKarti, olayYeri, surenOlaylar, useYasayanSehir, type SokakBilgi } from './yasayan';
import { sokakBul } from '../motor/sokak';
import { enlemBoylam } from '../../ortak/istanbul/konum';
import type { SehirOlayi } from '../../ortak/istanbul/kurallar';
import './istanbul.css';

import { SahsiKart, type Birikim } from './kart';
type PanelTuru = { tur: 'tapu'; semt: string } | { tur: 'genisle'; semt: string | null } | { tur: 'ev-sec' } | { tur: 'big-fish' } | { tur: 'simge' } | { tur: 'varlik'; kim: Taraf } | { tur: 'gecmis' } | { tur: 'arama' } | { tur: 'mac' } | { tur: 'baskan' } | null;
const ORTAK = 'ist-ortak', GORULEN = 'ist-gorulen', ZAMAN = 'ist-zaman', HAVA = 'ist-hava';
const BASLANGIC: Bakis = { x: 1750, z: -900, uz: 2300, az: 0.62, eg: 0.23 };
const ZAMANLAR: { z: Zaman; ad: string }[] = [{ z: 'gunduz', ad: 'Gündüz' }, { z: 'gunbatimi', ad: 'Gün batımı' }, { z: 'gece', ad: 'Gece' }];
type Motor = { S: Sehir; et: Etiketler; yon: Yonetmen; kaydir: { x: number; y: number }; akis: Akicilik };

export function Istanbul({ ev, ortak: ortakGelen, okuyucu, arka, davetler, giris, onMacta, gece, onKapat, onAcilis }: { ev: EvBilgi; ortak: OrtakIstemci | null; /** skor okuyucusu ve biten setin kaydı: ikisi de maç ekranından bağımsız sürer */ okuyucu: Okuyucu; arka: ArkaKayit; davetler: Davetler | null; /** gezegendeki davetten gelindi: şehir açılınca maça girilir */ giris: { id: number; izle: boolean } | null; /** yaz: bu ekran puan da girebilir (yalnız izlemiyor) */ onMacta: (v: boolean, yaz: boolean) => void; /** ortak sahneden uçarak girildiyse oradaki vakit: gece ise şehir de gece açılır */ gece?: boolean; onKapat: () => void; /** yükleme ilerlemesi (0–1); şehir göründüğünde ya da açılamadığında 'bitti' */ onAcilis?: (d: number | 'bitti') => void }) {
  const kap = useRef<HTMLDivElement>(null), motor = useRef<Motor | null>(null), [hazir, setHazir] = useState(false), [ilerleme, setIlerleme] = useState(0), [hata, setHata] = useState('');
  const acilis = useRef(onAcilis); acilis.current = onAcilis; useEffect(() => { acilis.current?.(hazir || hata ? 'bitti' : ilerleme); }, [hazir, hata, ilerleme]);
  const oyun = useOyun(), { durum, ben } = oyun, olaylar = durum.olaylar, sesR = useRef<Ses | null>(null); if (!sesR.current) { sesR.current = new Ses(); sesR.current.acik = yerelBellek.oku('ist-ses') !== '0'; } const ses = sesR.current; useEffect(() => () => ses.birak(), [ses]);
  const [panel, setPanel] = useState<PanelTuru>(null), [zaman, setZaman] = useState<Zaman>(() => { const z = ZAMANLAR.some((q) => q.z === yerelBellek.oku(ZAMAN)) ? (yerelBellek.oku(ZAMAN) as Zaman) : 'gunduz'; return gece ? 'gece' : gece === false && z === 'gece' ? 'gunduz' : z; }), [harita, setHarita] = useState(false), oncekiBakis = useRef<Bakis | null>(null);
  const [sahne, setSahne] = useState<SahneBilgi>(null), [oynuyor, setOynuyor] = useState(false), [goster, setGoster] = useState(-1), kimlikler = useRef<string[]>([]), [kacan, setKacan] = useState(0), [adaylar, setAdaylar] = useState<Adaylar>(null), [mesgul, setMesgul] = useState(false), [islemHata, setIslemHata] = useState(''), [yer, setYer] = useState('');
  const telefon = useMemo(() => matchMedia('(max-width: 760px), (max-height: 480px)').matches, []), panelRef = useRef(panel), oyunRef = useRef(oyun); panelRef.current = panel; oyunRef.current = oyun;
  const haritaRef = useRef(harita); haritaRef.current = harita; const zamanRef = useRef(zaman); zamanRef.current = zaman; const adayRef = useRef<Adaylar>(null); adayRef.current = adaylar;

  // —— canlı maç
  const [mac, setMac] = useState<{ ilk: MacOlayi[]; ayar: MacAyari; no: number; /** iki panelin ortak maçı */ ortak?: boolean; izle?: boolean } | null>(null), macRef = useRef(mac); macRef.current = mac; const [komut, setKomut] = useState<{ no: number; ad: string } | null>(null), deneme = kopru.yetenek('deneme'), macNo = useRef(0), oncekiIsik = useRef<Zaman | null>(null);
  const az = !!ev.azHareket || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const yarimOku = () => { try { const v = JSON.parse(yerelBellek.oku(MAC_YEREL) ?? 'null') as { k?: string; u?: number } | null, l = macAc(v); return l && l.length > 1 ? { l, d: macHesapla(l), ayar: { kaynak: kaynakBul(v!.k ?? '').id, ucret: v!.u ?? 2000 } as MacAyari } : null; } catch { return null; } };
  const macBasla = (ilk: MacOlayi[], ayar: MacAyari, ek: { ortak?: boolean; izle?: boolean } = {}) => { const m = motor.current; m?.yon.gec(); if (haritaRef.current) { setHarita(false); m?.S.haritaSec(false); } setPanel(null); m?.S.zamanSec('gece'); setMac({ ilk, ayar, no: ++macNo.current, ...ek }); };
  // iki panelin ortak maçı: ana.tsx yoklar, böylece davet gezegendeyken de görünür
  const ortak = hazir && oyun.hazir ? ortakGelen : null, ortakMac = ortak?.acik() ? ortak.mac : null, AD2: [string, string] = [adi('ferhat'), adi('volkan')];
  const ekVar = !!ortak && ortak.v >= 4, degisiklikler = useDegisiklikler(oyun, ekVar);
  const ortagaGir = (izle: boolean, kaynak: MacAyari['kaynak'] = 'elle') => { const m = ortak?.mac; if (!ortak || !m) return; const l = ortakOlaylar(m, ortak.e(), AD2); if (!l) return; yerelBellek.yaz(ORTAK, izle ? null : String(m.id)); if (yerelBellek.oku(DAVET_KART)) yerelBellek.yaz(DAVET_KART, null); /* maça giren çıkınca "Maça dön" kartını yine görür */ const kalan = !izle && m.kip === 'tek' && m.yazan !== ben && !burada(m, rakip(ben), ortak.simdi()), oto = !izle && ortak.oto && (kaynak === 'autodarts' || m.kip === 'ekran' || kalan); if (kalan && !oto) void ortak.yaz({ t: 'kip', kip: 'tek' }); /* öbür evde kalan maç burada sürer */ ses.uyandir(); macBasla(l, { kaynak: oto ? 'autodarts' : kaynak, ucret: m.u }, { ortak: true, izle }); };
  const ortakBasla = async (v: { ba: 1 | 2; kaynak: MacAyari['kaynak']; herkes: boolean; u: number }) => { if (!ortak) return; const okur = v.kaynak === 'ekran' || v.kaynak === 'autodarts'; await ortak.ac({ ba: v.ba, kip: okur ? 'ekran' : 'telefon', u: v.u }); if (!okur && !v.herkes) void ortak.yaz({ t: 'kip', kip: 'tek' }); ortagaGir(false, okur ? v.kaynak : 'elle'); };
  const otoAcik = !!ortak?.oto;
  /** "Başlat" ve "Süren maç": Autodarts sayfası bu bilgisayarda öne gelir, kapalıysa açılır (telefonda açılmaz). Dokunuşun içinde çağrılır */
  const sayfaAc = () => { if (otoAcik) void autodartsSayfasi(); };
  /** Kaydedilmeyen deneme maçı: gerçek maçın hiçbir yolundan geçmez */
  const [denemede, setDenemede] = useState(false), denemeKapat = useCallback(() => setDenemede(false), []);
  // büyük "Başlat": rakip, tutar ve kaynak son maçtaki gibi; ses de bu dokunuşta açılır
  const [baslar, setBaslar] = useState(false), [basHata, setBasHata] = useState('');
  const basla = () => { ses.uyandir(); if (baslar) return; sayfaAc(); const a = sonAyar(), q = siradakiSet(oyunRef.current); setBasHata(''); if (!ortak) { macBasla([{ tur: 'mac-basladi', zaman: Date.now(), oyuncular: [ORANLAR.oyuncular.ferhat, ORANLAR.oyuncular.volkan], baslayan: q.ba, puan: 501 }], { kaynak: a.kaynak, ucret: q.tutar }); return; } setBaslar(true); ortakBasla({ ba: q.ba, kaynak: ortak.oto ? 'autodarts' : a.kaynak, herkes: a.herkes, u: q.tutar }).catch((e: Error) => setBasHata(e.message || 'Maç başlatılamadı.')).finally(() => setBaslar(false)); };
  // sayfa yenilendiyse ya da panel kapanıp açıldıysa kaldığı maça kendisi döner
  const donuldu = useRef(false); useEffect(() => { if (donuldu.current || !ortak?.hazir || !hazir || mac) return; donuldu.current = true; if (ortakMac && giris?.id === ortakMac.id) ortagaGir(giris.izle); else if (ortakMac && yerelBellek.oku(ORTAK) === String(ortakMac.id)) ortagaGir(false); }, [ortak, ortak?.hazir, hazir]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!deneme || !ortak) return; const f = (olay: Event) => { const m = ortak.mac, l = m && ortakOlaylar(m, m.e, AD2), y = l && legeGetir(l, (olay as CustomEvent<number>).detail); if (y) void kopru.istek('canli-yaz', { mac: -1, n: 0, k: 'deneme.1', o: { t: 'koy', e: macPaketle(y, { k: '', u: 1 })!.e } as never }).then(() => ortak.uyandir()); }; addEventListener('ist-deneme-leg', f); return () => removeEventListener('ist-deneme-leg', f); }, [deneme, ortak]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { onMacta(!!mac, !!mac && !mac.izle); return () => onMacta(false, false); }, [!!mac, mac?.izle, onMacta]); // eslint-disable-line react-hooks/exhaustive-deps
  const [davetAcik, setDavetAcik] = useState(false);
  const iz = useIzleyiciler(); useArkaYayin(ortak, oyun, iz, !mac);
  // set arkadayken bittiyse: kayıt görününce şehir yenilenir, davet bırakılır
  const arkaId = useRef(0); useEffect(() => { const m = ortak?.mac; if (mac) { arkaId.current = 0; return; } if (m && ortak!.acik()) { arkaId.current = m.id; return; } if (!m || m.id !== arkaId.current) return; arkaId.current = 0; void oyun.yenile(); if (m.durum === 'kaydedildi') { iz.birak(); izle.current = true; setIzleSay((k) => k + 1); } else iz.birakildi(); }, [ortak?.mac?.id, ortak?.mac?.durum, mac]); // eslint-disable-line react-hooks/exhaustive-deps
  // Başlayan maça, saati gelen ileri tarihli davetiye bağlanır. Önce maçı açan panel dener; onun paneli eskiyse öbürü birkaç saniye sonra
  useEffect(() => { if (!mac || !iz.var || iz.davet || mac.ayar.kaynak === 'sim') return; const z = setTimeout(() => void iz.planBagla(), mac.ortak && ortak?.mac && ortak.mac.acan !== oyun.ben ? 5000 : 300); return () => clearTimeout(z); }, [mac?.no, iz.var]); // eslint-disable-line react-hooks/exhaustive-deps
  /** Kazanılınca seriyi bitirecek set mi (davetiyede "Final Maçı") */
  const finalMi = () => { const s = siradakiSet(oyun).seri; return Math.max(s.skor('ferhat'), s.skor('volkan')) >= 4; };
  // Yarıda bitirilen maç bir kez işlenir: bitiren yazar; onun ekranı kapandıysa öbür panel. İkincisini veritabanı reddeder
  const birakilan = ortak && kopru.yetenek('istanbul') && durum.kilit ? ortak.kapanan.find((k) => k.kapanis.ne === 'birakildi' && k.skor[0] + k.skor[1] > 0 && k.b * 1000 === an(durum.kilit!.baslangic)) : undefined;
  useEffect(() => { if (!birakilan) return; const z = setTimeout(() => { void kopru.istek('istanbul-hamle', { tur: 'mac-birakildi', baslangic: new Date(birakilan.b).toISOString() }).catch(() => null).then(() => oyun.yenile()); }, birakilan.kapanis.kim === ben ? 0 : 4000); return () => clearTimeout(z); }, [birakilan?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const macBitir = (kaydedildi: boolean, birakildi = false) => { if (macRef.current?.ortak) yerelBellek.yaz(ORTAK, null); if (kaydedildi) iz.birak(); else if (birakildi) iz.birakildi(); setMac(null); const m = motor.current; m?.S.zamanSec(zamanRef.current); if (m) { const s = m.S.kamera.su; m.S.kamera.git({ x: s.x, z: s.z, uz: 1600, az: s.az, eg: 0.36 }, az ? 0.01 : 2.4); } if (kaydedildi) { izle.current = true; setIzleSay((k) => k + 1); } };
  useEffect(() => kopru.durumDinle((d) => { if (deneme && d.deneme) setKomut((k) => (k?.no === d.deneme!.no ? k : d.deneme!)); }), [deneme]);
  useEffect(() => { if (komut?.ad === 'buyuk' && !macRef.current && hazir && oyun.hazir) { let z = Date.now(); for (let i = 0; i < 400 && !macBasligi(oyun.durum, new Date(z).toISOString()).buyuk; i++) z--; macBasla([{ tur: 'mac-basladi', zaman: z, oyuncular: [adi('ferhat'), adi('volkan')], baslayan: 1, puan: 501 }], { kaynak: 'elle', ucret: 2000 }); }
    if (komut?.ad === 'mac' && !macRef.current && hazir && oyun.hazir) macBasla([{ tur: 'mac-basladi', zaman: Date.now(), oyuncular: [adi('ferhat'), adi('volkan')], baslayan: 1, puan: 501 }], { kaynak: 'sim', ucret: 2000 }); if (komut?.ad === 'izleyici' && hazir && !iz.davet) void iz.ac({ final: finalMi(), saat: null }); }, [komut, hazir, oyun.hazir]); // eslint-disable-line react-hooks/exhaustive-deps
  // deneme çubuğu hangi düğmenin işe yaradığını bilsin
  useEffect(() => { if (!deneme) return; yerelBellek.yaz('ist-ekran', mac ? 'mac' : hazir ? 'sehir' : null); return () => yerelBellek.yaz('ist-ekran', null); }, [deneme, !!mac, hazir]); // eslint-disable-line react-hooks/exhaustive-deps
  // —— yaşayan şehir: hava, süren olaylar, sokak görüntüsü
  const [havaAcik, setHavaAcik] = useState(() => yerelBellek.oku(HAVA) !== '0'), [zorlaKar, setZorlaKar] = useState(false), [sokak, setSokak] = useState<SokakBilgi | null>(null), sokakRef = useRef(sokak), [sokakHata, setSokakHata] = useState(''), igne = useRef<HTMLDivElement>(null), sokakNo = useRef(0); sokakRef.current = sokak;
  const suren = useMemo(() => surenOlaylar(oyun.girdi.olaylar, olaylar, oyun.simdi), [oyun.girdi.olaylar, olaylar, oyun.simdi]), gorunenHava = useYasayanSehir(hazir ? motor.current?.S ?? null : null, oyun.hava, suren, oyun.simdi, havaAcik, zorlaKar ? 'kar' : null);
  useEffect(() => { if (komut?.ad === 'kar') setZorlaKar((k) => !k); }, [komut]);
  const olayaGit = (o: SehirOlayi) => { const m = motor.current; if (!m || m.yon.suren || harita) return; const y = olayYeri(o); setSokak(null); const deniz = o.tur === 'tanker' ? m.S.canli.ariza : null; m.S.kamera.git({ x: deniz?.x ?? y.x, z: deniz?.z ?? y.z, uz: o.tur === 'elektrik' || o.tur === 'trafik' ? 1500 : 1100, eg: 0.42 }, az ? 0.01 : 2.4); };
  const sokagaBak = (x: number, y: number) => {
    const m = motor.current; if (!m || m.yon.suren || haritaRef.current) return; const p = m.S.kamera.yerNokta(x, y), i = p ? m.S.veri.semtBul(p.x, p.z) : -1; if (!p || i < 0) return; const no = ++sokakNo.current, s = semtBul(YERLER[i].id), ilk = { semt: s.ad, ilce: s.ilce, x: p.x, z: p.z, ...enlemBoylam(p.x, p.z) };
    setPanel(null); m.et.sec(-1); m.S.secimYap(-1); setSokakHata(''); setSokak({ ...ilk, ad: null, durum: 'araniyor' }); m.S.kamera.git({ x: p.x, z: p.z, uz: 210, eg: 0.62 }, az ? 0.01 : 1.9);
    sokakBul((ad) => kopru.istek('varlik', { ad }), p.x, p.z).then((q) => { if (no !== sokakNo.current) return; setSokak(q ? { ...ilk, x: q.x, z: q.z, ad: q.ad, ...enlemBoylam(q.x, q.z), durum: 'var' } : { ...ilk, ad: null, durum: 'yok' }); }, () => { if (no === sokakNo.current) { setSokak({ ...ilk, ad: null, durum: 'yok' }); setSokakHata('Sokak listesi yüklenemedi. Yeniden çift tıkla.'); } });
  };
  const sokakKapa = () => { sokakNo.current++; setSokak(null); }, sokagaBakRef = useRef(sokagaBak); sokagaBakRef.current = sokagaBak;
  const sokagaIn = () => { if (sokak?.durum !== 'var') return; setSokakHata(''); kopru.istek('sokak', { enlem: Math.round(sokak.enlem * 1e6) / 1e6, boylam: Math.round(sokak.boylam * 1e6) / 1e6 }).catch((e: Error) => setSokakHata(e.message || 'Açılamadı.')); };
  // —— şehir
  const bak = useCallback((id: string | null, yakin = true) => { const m = motor.current; if (!m) return; const i = id ? SIRA.get(id) ?? -1 : -1; m.et.sec(i); m.S.secimYap(i); if (i < 0) return; const b = semtBakisi(m.S, i, true), s = m.S.kamera.su, u = Math.hypot(b.x - s.x, b.z - s.z); if (haritaRef.current) return; if (yakin || u > s.uz) m.S.kamera.git(b, ev.azHareket ? 0.01 : Math.min(3.4, 1.3 + Math.log10(1 + u / 300))); }, [ev.azHareket]);
  const semtAc = useCallback((id: string, uc = true) => {
    const p = panelRef.current; if (motor.current?.yon.suren) return;
    if (p && (p.tur === 'ev-sec' || adayRef.current)) { if (p.tur === 'ev-sec' || adayRef.current!.has(id)) dispatchEvent(new CustomEvent('ist-harita-sec', { detail: id })); return; }
    setPanel({ tur: 'tapu', semt: id }); bak(id, uc);
  }, [bak]);
  const simgeAc = useCallback((i: number) => { const m = motor.current, s = SIMGE_YER[i]; if (!m || !s || m.yon.suren) return; m.S.kamera.git(yapiBakisi(s.id), 2.6); }, []);
  const semtAcRef = useRef(semtAc); semtAcRef.current = semtAc; const simgeAcRef = useRef(simgeAc); simgeAcRef.current = simgeAc;

  useEffect(() => {
    const k = kap.current!, tuval = document.createElement('canvas'); tuval.className = 'ist-tuval'; k.prepend(tuval); let bitti = false, kare = 0;
    const secim = telefonMu() ? (girisIzi.enHafif() ? KALITE.enHafif : KALITE.hafif) : telefon || ev.kalite === 'dusuk' ? KALITE.telefon : KALITE.yuksek, kal: Kalite = { ...secim, agac: { ...secim.agac } };
    let S: Sehir; try { S = new Sehir(tuval, (ad) => kopru.istek('varlik', { ad }), kal); } catch { setHata('Bu tarayıcı 3B görüntüyü açamadı.'); return; }
    const kayip = (e: Event) => { e.preventDefault(); setHata('Ekran kartı görüntüyü bıraktı. Sayfayı yenile.'); }; tuval.addEventListener('webglcontextlost', kayip);
    const ro = new ResizeObserver(() => { if (S.hazir) S.boyut(); });
    S.basla((o) => { if (!bitti) setIlerleme(o); }).then(() => {
      if (bitti) { S.birak(); return; }
      S.zamanKoy(zaman); const et = new Etiketler(k, S, (i) => semtAcRef.current(YERLER[i].id, S.kamera.su.uz > 2600), (i) => simgeAcRef.current(i), telefon), yon = new Yonetmen(S, setSahne, !!ev.azHareket), akis = new Akicilik(S, kal), m: Motor = { S, et, yon, kaydir: { x: 0, y: 0 }, akis }; motor.current = m;
      S.kamera.ciftAcik = () => !adayRef.current && !macRef.current && !yon.suren; S.kamera.cift = (x, y) => sokagaBakRef.current(x, y);
      S.kamera.tikla = (x, y) => { if (yon.suren) return; if (sokakRef.current) { sokakNo.current++; setSokak(null); } const p = S.kamera.yerNokta(x, y), i = p ? S.veri.semtBul(p.x, p.z) : -1; if (i >= 0) semtAcRef.current(YERLER[i].id, S.kamera.su.uz > 2600); else if (!adayRef.current) { setPanel((q) => (q?.tur === 'tapu' ? null : q)); et.sec(-1); S.secimYap(-1); } };
      const dar = tuval.clientWidth < tuval.clientHeight; if (ev.azHareket) S.kamera.koy(BASLANGIC); else { S.kamera.koy({ ...BASLANGIC, uz: 9000, eg: 0.75, az: 0.2 }); S.kamera.git({ ...BASLANGIC, uz: BASLANGIC.uz * (dar ? 1.25 : 1) }, 5.2); }
      ro.observe(tuval); if (yerelBellek.oku('ist-denetim') === '1') Object.assign(window, { __ist: m });
      let son = performance.now(), yerZ = 0; const ofs = { x: 0, y: 0 };
      const don = (t: number) => {
        if (bitti) return; kare = requestAnimationFrame(don); const ham = t - son, dt = Math.min(0.1, Math.max(0.001, ham / 1000)); son = t; if (S.uyku) return;
        ofs.x += (m.kaydir.x - ofs.x) * (1 - Math.exp(-dt * 6)); ofs.y += (m.kaydir.y - ofs.y) * (1 - Math.exp(-dt * 6)); const w = tuval.clientWidth || 1, h = tuval.clientHeight || 1; if (Math.abs(ofs.x) + Math.abs(ofs.y) > 0.5) S.kamera.kam.setViewOffset(w, h, ofs.x, ofs.y, w, h); else if (S.kamera.kam.view?.enabled) S.kamera.kam.clearViewOffset();
        yon.kare(dt); S.kare(dt); const yk = S.kamera.kam.position.y; et.guncelle(t, yk); akis.kare(ham); { const s = sokakRef.current, g = igne.current; if (s && g) { const q = S.ekranda(s.x, Math.max(0, S.veri.yukseklik(s.x, s.z)) + 1, s.z); g.style.visibility = q ? 'visible' : 'hidden'; if (q) g.style.transform = `translate3d(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px,0)`; } }
        if (t - yerZ > 400) { yerZ = t; const s = S.kamera.su, i = s.uz < 5200 ? S.veri.semtBul(s.x, s.z) : -1; setYer(i >= 0 ? YERLER[i].id : ''); }
      };
      kare = requestAnimationFrame(don); setHazir(true);
    }).catch((e: Error) => { if (!bitti) setHata(e.message || 'Şehir yüklenemedi.'); });
    return () => { bitti = true; cancelAnimationFrame(kare); ro.disconnect(); tuval.removeEventListener('webglcontextlost', kayip); const m = motor.current; motor.current = null; m?.yon.gec(); m?.et.birak(); if (S.hazir) S.birak(); S.r.forceContextLoss(); tuval.remove(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // —— olaylar: görünen durum, kaçırılanlar, sahneler
  const yeniKimlik = useMemo(() => olaylar.map(olayKimlik), [olaylar]);
  useEffect(() => {
    if (!oyun.hazir) return; const eski = kimlikler.current; kimlikler.current = yeniKimlik;
    if (goster < 0) { const g = yerelBellek.oku(GORULEN), i = g ? yeniKimlik.lastIndexOf(g) : -1, n = g ? i + 1 : yeniKimlik.length, basi = g && i < 0 ? yeniKimlik.length : n, son = yeniKimlik.length, kira = olaylar.slice(basi).filter((o) => o.tur === 'kira');
      // yokken biriken kira bir kez toplanır ve kasaya akar; başka olay yoksa "izle" sorusu çıkmaz
      if (kira.length) setGiris7({ gun: kira.length, tutar: { ferhat: kiraAraligi(olaylar, basi, son, 'ferhat'), volkan: kiraAraligi(olaylar, basi, son, 'volkan') }, akti: false, bas: basi, son });
      if (kira.length === son - basi) { setGoster(son); setKacan(0); } else { setGoster(basi); setKacan(son - basi); } return; }
    if (eski.length > yeniKimlik.length || eski.slice(0, goster).some((k, i) => k !== yeniKimlik[i])) { motor.current?.yon.gec(); setGoster(yeniKimlik.length); setKacan(0); setGiris7(null); }
  }, [yeniKimlik, oyun.hazir]); // eslint-disable-line react-hooks/exhaustive-deps
  const [giris7, setGiris7] = useState<(Birikim & { bas: number; son: number; gizli?: boolean }) | null>(null);
  useEffect(() => { if (!hazir || !giris7 || giris7.gizli) return; const id = setTimeout(() => setGiris7((g) => g && (g.akti ? { ...g, gizli: true } : { ...g, akti: true })), giris7.akti ? 2300 : 3200); return () => clearTimeout(id); }, [hazir, giris7]);
  const gorunen = useMemo(() => yansit(olaylar, Math.max(0, goster)), [olaylar, goster]);
  const sahiplikYaz = useCallback((g: typeof gorunen) => { const m = motor.current; if (!m) return; const r = renkler(g); m.S.sahiplik(r, (s, no) => otelKimin(g.f[s], g.v[s], otelSayisi(YERLER[s]), no), [g.evler.ferhat, g.evler.volkan].map((e) => (e ? SIRA.get(e) : undefined))); m.S.bayrak.yapilar(g.simge); m.et.sahiplik(r, g.simge); m.yon.kac = (i) => [g.f[i], g.v[i]]; }, []);
  useEffect(() => { if (hazir && goster >= 0) sahiplikYaz(gorunen); }, [gorunen, hazir, goster, sahiplikYaz, !mac]); // eslint-disable-line react-hooks/exhaustive-deps
  const icGoster = useCallback((l: Olay[]) => sahiplikYaz(yansit([...olaylar, ...l])), [olaylar, sahiplikYaz]);
  useEffect(() => { if (goster > 0 && yeniKimlik[goster - 1] && yerelBellek.oku(GORULEN) !== yeniKimlik[goster - 1]) yerelBellek.yaz(GORULEN, yeniKimlik[goster - 1]); }, [goster]); // eslint-disable-line react-hooks/exhaustive-deps
  const secimAcik = panel?.tur === 'big-fish' || panel?.tur === 'simge' || panel?.tur === 'ev-sec', izle = useRef(false), [izleSay, setIzleSay] = useState(0);
  useEffect(() => {
    if (!hazir || mac || goster < 0 || oynuyor || secimAcik || mesgul || goster >= olaylar.length || (kacan > 0 && !izle.current)) return;
    const m = motor.current!; let o = olaylar[goster], adet = 1; if (o.tur === 'kira' && giris7 && goster < giris7.son) { let k = goster; while (k < giris7.son && olaylar[k].tur === 'kira') k++; const n = k - goster; setGoster(k); setKacan((q) => Math.max(0, q - n)); return; } if (o.tur === 'kira') { const t = { ferhat: 0, volkan: 0 }, y = { ferhat: 0, volkan: 0 }; for (adet = 0; olaylar[goster + adet]?.tur === 'kira'; adet++) { const q = olaylar[goster + adet] as typeof o; for (const k of ['ferhat', 'volkan'] as Taraf[]) { t[k] += q.otel[k]; y[k] += q.yapi[k]; } } o = { ...o, otel: t, yapi: y }; }
    const n = goster, sessiz = !buyukSahne(o); setOynuyor(true); if (!sessiz) setPanel(null); if (!sessiz) m.et.sec(-1); if (!sessiz) m.S.secimYap(-1); m.et.gizli = !sessiz; if (haritaRef.current && !sessiz) { setHarita(false); m.S.haritaSec(false); oncekiBakis.current = null; }
    let yazildi = false; const uygula = () => { if (yazildi) return; yazildi = true; sahiplikYaz(yansit(olaylar, n + adet)); setGoster((g) => (g === n ? n + adet : g)); };
    if (!sessiz) setSokak(null); void m.yon.oyna(o, uygula, adet).finally(() => { if (!motor.current) return; uygula(); m.et.gizli = false; const y = sessiz ? undefined : olayYerleri(o)[0]; if (y && n + adet >= kimlikler.current.length) setPanel({ tur: 'tapu', semt: y.semt }); setKacan((k) => { const q = Math.max(0, k - adet); if (!q) izle.current = false; return q; }); setOynuyor(false); });
  }, [hazir, goster, olaylar, oynuyor, secimAcik, mesgul, kacan, sahiplikYaz, izleSay, mac]);
  const kacaniGec = () => { izle.current = false; setKacan(0); setGoster(olaylar.length); };
  const tekrarIzle = (o: Olay) => { const m = motor.current; if (!m || m.yon.suren || !olayYeriVar(o)) return; if (o.tur === 'simge' || o.tur === 'buyuk-mac') { const id = o.tur === 'simge' ? o.simge : o.yapi; setPanel(null); simgeAc(SIMGE_YER.findIndex((s) => s.id === id)); return; } const id = olayYerleri(o)[0]?.semt ?? o.s?.[0]?.[0] ?? o.p?.[0]?.[0]; if (id) semtAc(id); };

  // —— ekran düzeni: panel açılınca harita ortası kayar
  useEffect(() => { const m = motor.current; if (!m) return; const acik = panel && !(panel.tur === 'arama'); m.kaydir.x = acik && !telefon ? 185 : 0; m.kaydir.y = acik && telefon ? innerHeight * 0.24 : 0; if (!panel || !['tapu', 'genisle', 'big-fish', 'ev-sec'].includes(panel.tur)) { m.et.sec(-1); m.S.secimYap(-1); } if (panel?.tur !== 'genisle' && panel?.tur !== 'big-fish') setAdaylar(null); if (panel?.tur === 'tapu') { m.et.sec(SIRA.get(panel.semt) ?? -1); m.S.secimYap(SIRA.get(panel.semt) ?? -1); } setIslemHata(''); }, [panel, hazir, telefon]);
  useEffect(() => { const m = motor.current; if (!m) return; const l = adaylar ? [...adaylar].map(([id, a]) => [SIRA.get(id)!, a] as const) : null; m.et.adaylar(l ? new Map(l) : null); m.S.adaylar(l ? new Map(l.map(([i, a]) => [i, a.soluk ? 1 : 2] as const)) : null); }, [adaylar, hazir]);
  useEffect(() => { motor.current?.S.bayrak.gecisler(harita || panel?.tur === 'genisle'); }, [harita, panel, hazir]);
  useEffect(() => { const m = motor.current; if (m) m.S.bayrak.durgun = az; }, [az, hazir]);
  const zamanSec = (z: Zaman) => { setZaman(z); motor.current?.S.zamanSec(z); yerelBellek.yaz(ZAMAN, z); };
  const haritaDegis = () => { const m = motor.current; if (!m || m.yon.suren) return; const v = !harita; setHarita(v); m.S.haritaSec(v); const k = m.S.kamera, dar = innerWidth < innerHeight; if (v) { oncekiBakis.current = { ...k.su }; setPanel(null); k.git({ x: dar ? -1200 : -3500, z: dar ? -5500 : -5000, uz: dar ? 78000 : 62000, az: 0, eg: 1.45 }, 2.8); } else if (oncekiBakis.current) { k.git(oncekiBakis.current, 2.6); oncekiBakis.current = null; } };

  const fishHak = (durum.haklar.find((h) => h.kim === ben && h.tur === 'big-fish') as FishHak | undefined) ?? null, simgeHak = (durum.haklar.find((h) => h.kim === ben && h.tur === 'simge') as SimgeHak | undefined) ?? null, rakipHak = durum.haklar.some((h) => h.kim !== ben);
  // satın alma set aralarında; yeni düğmeler ancak veritabanı hazırsa görünür
  const yeniDuzen = oyun.s >= 2, evHazir = !!durum.evler.ferhat && !!durum.evler.volkan, kapali = kilitli(durum, oyun.simdi) || ortakMac?.durum === 'suruyor', evAcik = yeniDuzen && !durum.evKilit && !kapali, evDegisir = evAcik && !durum.alimlar.some((a) => a.kim === ben), sonAlim = [...durum.alimlar].reverse().find((a) => a.kim === ben), geriAl = yeniDuzen && !kapali && sonAlim && sonAlim.mac === durum.sayilanMac && oyun.simdi * 1000 - an(sonAlim.zaman) < (ORANLAR.geriAlDakika - 1) * 60_000_000 ? sonAlim : null;
  useEffect(() => { if (panel?.tur === 'big-fish' && !fishHak) setPanel(null); if (panel?.tur === 'simge' && !simgeHak) setPanel(null); if (panel?.tur === 'ev-sec' && !evDegisir) setPanel(null); }, [panel, fishHak, simgeHak, evDegisir]);
  const genisleAc = (semt: string | null) => { if (harita) haritaDegis(); setPanel({ tur: 'genisle', semt }); if (semt) bak(semt); else { const m = motor.current, ev = durum.evler[ben], i = ev ? SIRA.get(ev)! : -1; if (m && i >= 0) { const b = m.S.bayrak.konum(i); m.et.sec(-1); m.S.secimYap(-1); m.S.kamera.git({ x: b.x, z: b.z, uz: telefon ? 9500 : 7000, eg: 0.95 }, az ? 0.01 : 2.2); } } };
  const gonder = async (is: () => Promise<void>, sonra?: () => void) => { if (mesgul) return; setMesgul(true); setIslemHata(''); try { await is(); sonra?.(); } catch (e) { setIslemHata((e as Error).message || 'Kaydedilemedi.'); void oyun.yenile(); } finally { setMesgul(false); } };
  const davetAcikRef = useRef(false); davetAcikRef.current = davetAcik; useEffect(() => { if (panel) setDavetAcik(false); }, [panel]);
  const kapa = () => { setPanel(null); }; const [defter, setDefter] = useState(false), defterRef = useRef(false); useEffect(() => { defterRef.current = defter; }, [defter]);
  useEffect(() => { const f = (e: KeyboardEvent) => { if (macRef.current || (e.target as HTMLElement)?.tagName === 'INPUT') return; if (e.key === 'Escape') { if (motor.current?.yon.suren) motor.current.yon.gec(); else if (defterRef.current) setDefter(false); else if (davetAcikRef.current) setDavetAcik(false); else if (panelRef.current) setPanel(null); else if (sokakRef.current) { sokakNo.current++; setSokak(null); } } else if (e.key === '/' && !motor.current?.yon.suren) { e.preventDefault(); setPanel({ tur: 'arama' }); } }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, []);

  const yerelYarim = useMemo(() => (mac || !hazir || ortakMac ? null : yarimOku()), [!!mac, hazir, !!ortakMac]); // eslint-disable-line react-hooks/exhaustive-deps
  const suren_ = ((): { b: SurenBilgi; gir: () => void; izle?: () => void } | null => {
    if (ortakMac && ortak) {
      const s = surenSkor(ortak, okuyucu); if (!s) return null; const t = ortak.simdi(), geldi = ortakMac.gorulme[ben] > 0 || ortakMac.acan === ben, k = arka.hal.d;
      const hal = !ortak.bagli ? 'Bağlantı koptu, yeniden deneniyor' : ortakMac.durum !== 'suruyor' ? (k === 'suruyor' || ortakMac.durum === 'kaydediliyor' ? 'Kaydediliyor' : k === 'hata' ? `Kaydedilemedi: ${arka.hal.m ?? ''} Yeniden denenecek` : arka.kalan !== null ? `Set bitti, ${arka.kalan} saniye sonra kaydedilir` : 'Set bitti') : okuyucu.otoHali ? okuyucu.otoHali : okuyor(ortakMac, t) ? (ortak.oto ? 'Skor Autodarts’tan geliyor' : 'Skor okunuyor') : okuyucu.acik ? 'Okuma bağlanıyor' : okuyucu.durdu ? 'Okuma durdu, dokunup sürdür' : ortakMac.kip === 'ekran' ? 'Okuma durdu, tuşla girilir' : 'Skor tuşla girilir';
      return { b: { ...s, hal, uyari: !ortak.bagli || k === 'hata' || (!!okuyucu.otoHali && ortakMac.durum === 'suruyor') || (okuyucu.durdu && ortakMac.durum === 'suruyor'), dugme: geldi ? 'Süren maç' : `${adi(ortakMac.acan)} maçı başlattı` }, gir: () => { sayfaAc(); ortagaGir(false, okuyucu.ekrandan ? 'ekran' : 'elle'); }, izle: () => ortagaGir(true) };
    }
    return yerelYarim ? { b: { skor: [yerelYarim.d.skor[1], yerelYarim.d.skor[2]], kalan: [yerelYarim.d.kalan[1], yerelYarim.d.kalan[2]], sira: yerelYarim.d.sira, kazanan: yerelYarim.d.kazanan, hal: 'Yalnız bu cihazda', dugme: 'Süren maç' }, gir: () => { ses.uyandir(); macBasla(yerelYarim.l, yerelYarim.ayar); } } : null;
  })();
  const rozetler = useMemo(() => rozetleriHesapla(oyun.girdi, durum), [oyun.girdi, durum]);
  const ozet = useMemo(() => ({ ferhat: varlikOzeti(gorunen, 'ferhat', { etkiler: durum.etkiler, an: durum.an }), volkan: varlikOzeti(gorunen, 'volkan', { etkiler: durum.etkiler, an: durum.an }) }), [gorunen, durum]), yerSemt = yer ? semtBul(yer) : null, tamSahne = !!sahne && buyukSahne(sahne.olay);
  const kasa = (t: Taraf) => gorunen.bakiye[t] + (!giris7 ? 0 : giris7.akti ? kiraAraligi(olaylar, Math.max(goster, giris7.bas), giris7.son, t) : -kiraAraligi(olaylar, giris7.bas, Math.min(goster, giris7.son), t));
  return (
    <div className={`ist ist-${zaman}${tamSahne ? ' is-sahne' : ''}${panel ? ' is-panelli' : ''}${mac ? ' is-mac' : ''}`} ref={kap}>
      {!hazir && <div className="ist-acilis"><h1>İstanbul</h1>{hata ? <><p role="alert">{hata}</p><button type="button" className="ist-dugme" onClick={onKapat}>Gezegene dön</button></> : <><div className="ist-cubuk"><i style={{ transform: `scaleX(${0.06 + ilerleme * 0.94})` }} /></div><p>Şehir hazırlanıyor</p></>}</div>}
      {hazir && hata && <p className="ist-serit" role="alert">{hata}</p>}
      {hazir && <div className="ist-arayuz" inert={tamSahne || !!mac || defter || denemede}>
        <div className="ist-sol-ust"><button type="button" className="ist-cam ist-yuvar" onClick={onKapat} aria-label="Gezegene dön"><Ikon ad="geri" /></button></div>
        {oyun.hazir && <div className="ist-kartlar">{(['ferhat', 'volkan'] as Taraf[]).map((t) => <SahsiKart key={t} oyun={oyun} t={t} o={ozet[t]} kasa={kasa(t)} baskan={gorunen.baskan === t} birikim={giris7 && !giris7.gizli ? giris7 : null} acik={panel?.tur === 'varlik' && panel.kim === t} onAc={() => setPanel(panel?.tur === 'varlik' && panel.kim === t ? null : { tur: 'varlik', kim: t })} />)}</div>}
        <nav className="ist-cam ist-araclar" aria-label="Harita araçları">
          <button type="button" className="is-mac-ac" onClick={() => setPanel(panel?.tur === 'mac' ? null : { tur: 'mac' })} aria-pressed={panel?.tur === 'mac'} title="Maç ayarı: kaynak, tutar, davet"><Ikon ad="ayar" /><span>Maç ayarı</span></button>
          {yeniDuzen && <button type="button" onClick={() => (panel?.tur === 'genisle' ? setPanel(null) : genisleAc(null))} aria-pressed={panel?.tur === 'genisle'} title="Genişle: bina al"><Ikon ad="genis" /><span>Genişle</span></button>}
          {davetler && ortak && <button type="button" className="is-davet-ac" onClick={() => { setPanel(null); setDavetAcik(!davetAcik); }} aria-pressed={davetAcik} title="Davetler" aria-label={davetler.sayi ? `Davetler, ${davetler.sayi} açık` : 'Davetler'}><Ikon ad="davet" /><span>Davetler</span>{davetler.sayi > 0 && <em className="is-sayi">{davetler.sayi}</em>}</button>}
          <button type="button" onClick={() => setPanel(panel?.tur === 'arama' ? null : { tur: 'arama' })} aria-pressed={panel?.tur === 'arama'} title="Semt ara"><Ikon ad="ara" /><span>Ara</span></button>
          <button type="button" onClick={haritaDegis} aria-pressed={harita} title="Sahiplik haritası"><Ikon ad="harita" /><span>Harita</span></button>
          <button type="button" onClick={() => setPanel(panel?.tur === 'gecmis' ? null : { tur: 'gecmis' })} aria-pressed={panel?.tur === 'gecmis'} title="Oyunun geçmişi"><Ikon ad="gecmis" /><span>Geçmiş</span>{degisiklikler.yeni.length > 0 && <em className="is-sayi">{degisiklikler.yeni.length}</em>}</button>
          <button type="button" onClick={() => { setPanel(null); setDefter(true); }} title="Defter: gerçek para"><Ikon ad="defter" /><span>Defter</span></button>
          <button type="button" onClick={() => zamanSec(ZAMANLAR[(ZAMANLAR.findIndex((z) => z.z === zaman) + 1) % 3].z)} title={`Işık: ${ZAMANLAR.find((z) => z.z === zaman)!.ad}`} aria-label={`Günün saati: ${ZAMANLAR.find((z) => z.z === zaman)!.ad}. Değiştir`}><Ikon ad={zaman} /><span>{ZAMANLAR.find((z) => z.z === zaman)!.ad}</span></button>
        </nav>
        <div className="ist-alt">
          {(oyun.hata || (islemHata && !panel)) && <p className="ist-serit" role="alert">{oyun.hata || islemHata}</p>}
          {davetler?.kaydetmeden && !davetler.kart && !mac && <KaydetmedenKarti d={davetler} sinif="ist-cam ist-cagri is-kaydetmeden" dugme="ist-dugme" />}
          {davetler?.haber && !davetler.kaydetmeden && !davetler.kart && !mac && <div className="ist-cam ist-cagri"><span><b>{davetler.haber.metin}</b></span><button type="button" className="ist-dugme" onClick={davetler.haberKapat}>Tamam</button></div>}
          {kacan > 0 && !izle.current ? <div className="ist-cam ist-cagri"><span><b>Sen yokken {olaylar.slice(goster).filter((q) => q.tur !== 'kira').length} olay oldu</b><small>{(() => { const o = [...olaylar].reverse().find((q) => q.tur !== 'kira') ?? olaylar[olaylar.length - 1]; return o ? `Sonuncusu: ${olayMetni(o).metin}` : ''; })()}</small></span><button type="button" className="ist-dugme" onClick={kacaniGec}>Geç</button><button type="button" className="ist-dugme is-ana" onClick={() => { const fazla = kacan - 8; if (fazla > 0) { setGoster(goster + fazla); setKacan(8); } izle.current = true; setPanel(null); setIzleSay((k) => k + 1); }}>İzle</button></div>
            : !oynuyor && !secimAcik && (evAcik && !evHazir ? <div className="ist-cam ist-cagri is-odul"><span><b>Haritan nereden başlasın?</b><small>{durum.evler[ben] ? `${adinin(rakip(ben))} semtini işaretle` : 'Kendi semtini işaretle'}</small></span><button type="button" className="ist-dugme is-ana" onClick={() => { if (harita) haritaDegis(); setPanel({ tur: 'ev-sec' }); }}>Semt seç</button></div>
              : evDegisir && evHazir && (ben === 'volkan' ? durum.evSecen : durum.evSecenF) === rakip(ben) ? <div className="ist-cam ist-cagri"><Isaret kim={rakip(ben)} buyuk /><span><b>{adi(rakip(ben))} başlangıç semtini {semtBul(durum.evler[ben]!).ad} olarak işaretledi</b><small>İlk set oynanana kadar değiştirebilirsin</small></span><button type="button" className="ist-dugme" onClick={() => { if (harita) haritaDegis(); setPanel({ tur: 'ev-sec' }); }}>Değiştir</button></div>
              : yeniDuzen && fishHak ? <div className="ist-cam ist-cagri is-odul"><span><b>Big Fish’in semti seni bekliyor</b><small>Sahipsiz bir semt senin olacak</small></span><button type="button" className="ist-dugme is-ana" onClick={() => { if (harita) haritaDegis(); setPanel({ tur: 'big-fish' }); }}>Semtini seç</button></div>
              : simgeHak ? <div className="ist-cam ist-cagri is-odul"><span><b>{simgeHak.seriNo}. seriyi kazandın</b><small>Bir yapı senin olacak</small></span><button type="button" className="ist-dugme is-ana" onClick={() => setPanel({ tur: 'simge' })}>Yapını seç</button></div>
              : geriAl ? <div className="ist-cam ist-cagri"><span><b>{semtBul(geriAl.semt).ad}: {geriAl.adet} bina aldın</b><small>{para(geriAl.tutar)}, {ORANLAR.geriAlDakika} dakika içinde geri alabilirsin</small></span><button type="button" className="ist-dugme" disabled={mesgul} onClick={() => void gonder(() => oyun.hamle({ tur: 'al-geri', hedef: String(geriAl.id) }), kapa)}>Geri al</button></div>
              : evDegisir && evHazir && !panel ? <div className="ist-cam ist-cagri"><span><b>{semtBul(durum.evler.ferhat!).ad} ve {semtBul(durum.evler.volkan!).ad}</b><small>Başlangıç semtleri, ilk set oynanana kadar değişebilir</small></span><button type="button" className="ist-dugme" onClick={() => { if (harita) haritaDegis(); setPanel({ tur: 'ev-sec' }); }}>Değiştir</button></div>
              : degisiklikler.yeni.length > 0 && panel?.tur !== 'gecmis' ? <div className="ist-cam ist-cagri"><Isaret kim={degisiklikler.yeni[0].kim} buyuk /><span><b>{degisiklikYazi(degisiklikler.yeni[0]).metin}</b><small>{degisiklikler.yeni.length > 1 ? `${degisiklikler.yeni.length} değişiklik var` : degisiklikYazi(degisiklikler.yeni[0]).ek}</small></span><button type="button" className="ist-dugme" onClick={degisiklikler.gor}>Tamam</button><button type="button" className="ist-dugme is-ana" onClick={() => setPanel({ tur: 'gecmis' })}>Bak</button></div>
              : rakipHak ? <p className="ist-cam ist-cagri"><span><small>{adi(rakip(ben))} ödülünü henüz seçmedi</small></span></p> : null)}
          {oyun.hazir && !mac && !harita && !secimAcik && !davetAcik && (suren_ ? <SurenMac b={suren_.b} onGir={suren_.gir} onIzle={suren_.izle} /> : <Baslat oyun={oyun} oto={otoAcik} mesgul={baslar} hata={basHata} onBasla={basla} onAyar={() => setPanel({ tur: 'mac' })} />)}
        </div>
        {davetler && ortak && !suren_ && !mac && !harita && !sokak && <SiradakiMac yenile={davetAcik} plan={ortak.plan} onAc={() => { setPanel(null); setDavetAcik(true); }} />}
        {davetAcik && davetler && !panel && <div className="ist-davetler"><DavetListesi d={davetler} onKapat={() => setDavetAcik(false)} onGir={(v) => { setDavetAcik(false); ortagaGir(v); }} /></div>}
        {yerSemt && !harita && <button type="button" className="ist-yer" onClick={() => semtAc(yerSemt.id, false)}><Isaret kim={durum.semtler[yerSemt.id].sahip} /><b>{yerSemt.ad}</b><span>{yerSemt.ilce}</span></button>}
        {!harita && !panel && !davetAcik && <HaberBandi hava={gorunenHava} acik={havaAcik} onHava={() => { setHavaAcik(!havaAcik); yerelBellek.yaz(HAVA, havaAcik ? '0' : null); }} olaylar={suren} an={oyun.simdi} azHareket={az} onOlay={olayaGit} />}
        {sokak && !panel && !harita && <><div className="ist-igne" ref={igne} aria-hidden><i /></div><SokakKarti s={sokak} acabilir={kopru.yetenek('sokak')} hata={sokakHata} onIn={sokagaIn} onKapat={sokakKapa} /></>}
        {harita && <p className="ist-cam ist-aciklik"><span><Isaret kim="ferhat" />{adi('ferhat')}</span><span><Isaret kim="volkan" />{adi('volkan')}</span><span><Isaret kim={null} />Boş</span><span><i className="ist-cizgili" />İkinizin de binası var</span><span><i className="ist-gecit" />Köprü, tünel, vapur</span></p>}
        <p className="ist-kaynak">Harita verisi © OpenStreetMap katkıcıları · Trafik: İBB (CC BY 4.0)</p>
        {panel && <div className={`ist-yan ist-yan-${panel.tur}`} key={panel.tur}>
          {panel.tur === 'tapu' && <Tapu oyun={oyun} id={panel.semt} onKapat={kapa} rozetler={rozetler} onGenisle={yeniDuzen && !kapali ? genisleAc : undefined} />}
          {panel.tur === 'genisle' && <Genisle oyun={oyun} ilk={panel.semt} kapali={kapali} onKapat={kapa} onBak={bak} onAdaylar={setAdaylar} mesgul={mesgul} hata={islemHata} onAl={(semt, adet) => void gonder(() => oyun.hamle({ tur: 'al', semt, hedef: String(adet) }))} />}
          {panel.tur === 'ev-sec' && <EvSecimi oyun={oyun} onKapat={kapa} onBak={bak} mesgul={mesgul} hata={islemHata} onAl={(v) => void gonder(() => oyun.hamle({ tur: 'ev-sec', ...v }), kapa)} />}
          {panel.tur === 'big-fish' && fishHak && <BigFishSecimi oyun={oyun} hak={fishHak} onKapat={kapa} onBak={bak} onAdaylar={setAdaylar} mesgul={mesgul} hata={islemHata} onAl={(semt) => void gonder(() => oyun.hamle({ tur: 'big-fish', hedef: fishHak.macId, semt }), kapa)} />}
          {panel.tur === 'simge' && simgeHak && <SimgeSecimi oyun={oyun} hak={simgeHak} onKapat={kapa} onBak={(id) => simgeAc(SIMGE_YER.findIndex((s) => s.id === id))} mesgul={mesgul} hata={islemHata} onAl={(semt) => void gonder(() => oyun.hamle({ tur: 'simge', hedef: simgeHak.seriId, semt }), kapa)} />}
          {panel.tur === 'mac' && <Hazirlik oyun={oyun} yarim={(() => { const y = yarimOku(); return y ? { ozet: `${y.d.oyuncular[0]} ${y.d.skor[1]}–${y.d.skor[2]} ${y.d.oyuncular[1]}` } : null; })()} ortak={ortak ? (v) => { if (v.kaynak === 'autodarts') sayfaAc(); return ortakBasla(v); } : null} oto={otoAcik} suren={ortakMac ? { ad: adi(ortakMac.acan), katil: () => { sayfaAc(); ortagaGir(false); }, izle: () => ortagaGir(true) } : null} onBasla={macBasla} onSurdur={() => { const y = yarimOku(); if (y) macBasla(y.l, y.ayar); }} onKapat={kapa} baglanti={ortak && ortak.v >= 5 ? <><AutodartsAyar />{kameraVar() && <Kameralar ben={ben} />}{ortak.v >= 6 && <DenemeAyar ben={ben} kapali={ortakMac || yerelYarim ? 'Süren maç varken açılmaz. Önce o maçı tamamlayın ya da bitirin.' : !otoAcik ? 'Skor Autodarts’tan gelsin ayarı açıkken çalışır.' : ''} onAc={() => { ses.uyandir(); setPanel(null); setDenemede(true); sayfaAc(); }} />}</> : null}>{iz.var && <><h3>İzleyiciler</h3><IzleyiciDavet iz={iz} final={finalMi()} ben={oyun.ben} s={oyun.s} /></>}</Hazirlik>}
          {panel.tur === 'varlik' && <VarlikPaneli ilk={panel.kim} onTaraf={(kim) => setPanel({ tur: 'varlik', kim })} oyun={oyun} ozet={ozet} bakiye={{ ferhat: kasa('ferhat'), volkan: kasa('volkan') }} rozetler={rozetler} baskan={gorunen.baskan} onBaskan={() => setPanel({ tur: 'baskan' })} onKapat={kapa} onSemt={(id) => semtAc(id)} onSimge={(id) => simgeAc(SIMGE_YER.findIndex((s) => s.id === id))} />}
          {panel.tur === 'baskan' && <Baskanlik oyun={oyun} ozet={ozet} onKapat={kapa} />}
          {panel.tur === 'gecmis' && <Gecmis oyun={oyun} yarim={ortak && ortak.v >= 9 ? ortak.kapanan.map((x) => `${x.id}${x.kapanis.kayit ?? ''}`).join() : null} ek={ekVar ? degisiklikler : null} onKapat={kapa} onIzle={tekrarIzle} />}
          {panel.tur === 'arama' && <Arama oyun={oyun} onKapat={kapa} onSemt={(id) => { if (harita) haritaDegis(); semtAc(id); }} onSimge={(id) => { setPanel(null); simgeAc(SIMGE_YER.findIndex((s) => s.id === id)); }} />}
        </div>}
      </div>}
      {defter && !mac && !sahne && <div className="ist-defter-perde" onClick={(e) => { if (e.target === e.currentTarget) setDefter(false); }}><Defter oyun={oyun} onKapat={() => setDefter(false)} /></div>}
      {mac && hazir && <CanliMac key={mac.no} okuyucu={okuyucu} ses={ses} oyun={oyun} S={motor.current?.S ?? null} ilk={mac.ilk} ayar={mac.ayar} az={az} telefon={telefon} deneme={deneme} komut={komut} rozetler={rozetler} iz={iz} ortak={mac.ortak ? ortak : null} izle={mac.izle} onKatil={() => { yerelBellek.yaz(ORTAK, String(ortak?.mac?.id ?? '')); setMac({ ...mac, izle: false }); }} onCik={(b) => macBitir(false, b)} onKaydedildi={() => macBitir(true)} onIc={icGoster} />}
      {denemede && !mac && <DenemeMaci ben={ben} az={az} ses={ses} onKapat={denemeKapat} />}
      {sahne && <SahneKatmani s={sahne} oyun={oyun} tam={tamSahne} onGec={() => motor.current?.yon.gec()} />}
    </div>
  );
}
