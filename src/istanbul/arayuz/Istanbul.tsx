/** İstanbul oyunu: şehri kurar, oyun durumunu haritaya yansıtır, ekranları ve sahneleri yönetir. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { kopru, yerelBellek } from '../../kopru';
import type { EvBilgi } from '../../ortak/kopruTipleri';
import { kilitli, rakip, type Taraf, type Olay } from '../../ortak/istanbul/kurallar';
import { KALITE, Sehir, type Kalite } from '../motor/sehir';
import type { Zaman } from '../motor/isik';
import type { Bakis } from '../motor/kamera';
import { Etiketler } from './etiket';
import { Yonetmen, semtBakisi, type SahneBilgi } from './yonetmen';
import { useOyun } from './oyun';
import { SIMGE_YER, SIRA, YERLER, adi, adinin, olayKimlik, para, semtBul, simgeBul, varlikOzeti, yansit, type OdulHak, type SimgeHak } from './mantik';
import { Ikon, Isaret } from './parca';
import { Arama, Baskanlik, Duello, Gecmis, OdulSecimi, SimgeSecimi, Tapu, VarlikPaneli, type Adaylar } from './paneller';
import { SahneKatmani, buyukSahne } from './sahneler';
import { Defter } from './defter';
import { Makam } from './rozet';
import { rozetleriHesapla } from '../../ortak/istanbul/rozetler';
import { Akicilik } from './akicilik';
import { CanliMac, MAC_YEREL, type MacAyari } from '../mac/CanliMac';
import { Hazirlik } from '../mac/Hazirlik';
import { IzleyiciDavet, useIzleyiciler } from '../mac/Izleyici';
import { macAc, macHesapla, macPaketle, type MacOlayi } from '../../ortak/istanbul/mac';
import { esitligeGetir } from '../mac/esitlik';
import { kaynakBul } from '../mac/kaynak';
import type { OrtakIstemci } from '../mac/ortak';
import { DavetListesi, KART as DAVET_KART, type Davetler } from '../mac/Davetler';
import { ortakOlaylar } from '../mac/ortak';
import { canliHesap } from '../../ortak/istanbul/canli';
import { HaberBandi, SokakKarti, olayYeri, surenOlaylar, useYasayanSehir, type SokakBilgi } from './yasayan';
import { sokakBul } from '../motor/sokak';
import { enlemBoylam } from '../../ortak/istanbul/konum';
import type { SehirOlayi } from '../../ortak/istanbul/kurallar';
import './istanbul.css';

type PanelTuru = { tur: 'tapu'; semt: string } | { tur: 'odul'; semt: string | null } | { tur: 'simge' } | { tur: 'duello'; semt: string | null } | { tur: 'varlik' } | { tur: 'gecmis' } | { tur: 'arama' } | { tur: 'mac' } | { tur: 'baskan' } | null;
const ORTAK = 'ist-ortak', GORULEN = 'ist-gorulen', ZAMAN = 'ist-zaman', HAVA = 'ist-hava';
const BASLANGIC: Bakis = { x: 1750, z: -900, uz: 2300, az: 0.62, eg: 0.23 };
const ZAMANLAR: { z: Zaman; ad: string }[] = [{ z: 'gunduz', ad: 'Gündüz' }, { z: 'gunbatimi', ad: 'Gün batımı' }, { z: 'gece', ad: 'Gece' }];
type Motor = { S: Sehir; et: Etiketler; yon: Yonetmen; kaydir: { x: number; y: number }; akis: Akicilik };

function Sayac({ n }: { n: number }) {
  const [v, setV] = useState(n), son = useRef(n);
  useEffect(() => { const a = son.current; if (a === n) return; let k = 0; const t0 = performance.now(), don = (t: number) => { const u = Math.min(1, (t - t0) / 900), e = 1 - (1 - u) ** 3; son.current = a + (n - a) * e; setV(son.current); if (u < 1) k = requestAnimationFrame(don); }; k = requestAnimationFrame(don); return () => cancelAnimationFrame(k); }, [n]);
  return <>{para(v)}</>;
}

export function Istanbul({ ev, ortak: ortakGelen, davetler, giris, onMacta, gece, onKapat, onAcilis }: { ev: EvBilgi; ortak: OrtakIstemci | null; davetler: Davetler | null; /** gezegendeki davetten gelindi: şehir açılınca maça girilir */ giris: { id: number; izle: boolean } | null; onMacta: (v: boolean) => void; /** ortak sahneden uçarak girildiyse oradaki vakit: gece ise şehir de gece açılır */ gece?: boolean; onKapat: () => void; /** yükleme ilerlemesi (0–1); şehir göründüğünde ya da açılamadığında 'bitti' */ onAcilis?: (d: number | 'bitti') => void }) {
  const kap = useRef<HTMLDivElement>(null), motor = useRef<Motor | null>(null), [hazir, setHazir] = useState(false), [ilerleme, setIlerleme] = useState(0), [hata, setHata] = useState('');
  const acilis = useRef(onAcilis); acilis.current = onAcilis; useEffect(() => { acilis.current?.(hazir || hata ? 'bitti' : ilerleme); }, [hazir, hata, ilerleme]);
  const oyun = useOyun(), { durum, ben } = oyun, olaylar = durum.olaylar;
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
  const ortagaGir = (izle: boolean, kaynak: MacAyari['kaynak'] = 'elle') => { const m = ortak?.mac; if (!ortak || !m) return; const l = ortakOlaylar(m, ortak.e(), AD2); if (!l) return; yerelBellek.yaz(ORTAK, izle ? null : String(m.id)); if (yerelBellek.oku(DAVET_KART)) yerelBellek.yaz(DAVET_KART, null); /* maça giren çıkınca "Maça dön" kartını yine görür */ macBasla(l, { kaynak, ucret: m.u }, { ortak: true, izle }); };
  const ortakBasla = async (v: { ba: 1 | 2; kip: 'telefon' | 'ekran'; u: number }) => { if (!ortak) return; await ortak.ac(v); ortagaGir(false, v.kip === 'ekran' ? 'ekran' : 'elle'); };
  // sayfa yenilendiyse ya da panel kapanıp açıldıysa kaldığı maça kendisi döner
  const donuldu = useRef(false); useEffect(() => { if (donuldu.current || !ortak?.hazir || !hazir || mac) return; donuldu.current = true; if (ortakMac && giris?.id === ortakMac.id) ortagaGir(giris.izle); else if (ortakMac && yerelBellek.oku(ORTAK) === String(ortakMac.id)) ortagaGir(false); }, [ortak, ortak?.hazir, hazir]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!deneme || !ortak) return; const f = () => { const m = ortak.mac, l = m && ortakOlaylar(m, m.e, AD2), y = l && esitligeGetir(l); if (y) void kopru.istek('canli-yaz', { mac: -1, n: 0, k: 'deneme.1', o: { t: 'koy', e: macPaketle(y, { k: '', g: [], u: 1 })!.e } as never }).then(() => ortak.uyandir()); }; addEventListener('ist-deneme-esitle', f); return () => removeEventListener('ist-deneme-esitle', f); }, [deneme, ortak]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { onMacta(!!mac); return () => onMacta(false); }, [!!mac, onMacta]); // eslint-disable-line react-hooks/exhaustive-deps
  const [davetAcik, setDavetAcik] = useState(false);
  const iz = useIzleyiciler();
  const macBitir = (kaydedildi: boolean, birakildi = false) => { if (macRef.current?.ortak) yerelBellek.yaz(ORTAK, null); if (kaydedildi) iz.birak(); else if (birakildi && iz.davet) void iz.iptal(); setMac(null); const m = motor.current; m?.S.zamanSec(zamanRef.current); if (m) { const s = m.S.kamera.su; m.S.kamera.git({ x: s.x, z: s.z, uz: 1600, az: s.az, eg: 0.36 }, az ? 0.01 : 2.4); } if (kaydedildi) { izle.current = true; setIzleSay((k) => k + 1); } };
  useEffect(() => kopru.durumDinle((d) => { if (deneme && d.deneme) setKomut((k) => (k?.no === d.deneme!.no ? k : d.deneme!)); }), [deneme]);
  useEffect(() => { if (komut?.ad === 'mac' && !macRef.current && hazir && oyun.hazir) macBasla([{ tur: 'mac-basladi', zaman: Date.now(), oyuncular: [adi('ferhat'), adi('volkan')], baslayan: 1, puan: 501 }], { kaynak: 'sim', ucret: 2000 }); if (komut?.ad === 'izleyici' && hazir && !iz.davet) void iz.ac(); }, [komut, hazir, oyun.hazir]); // eslint-disable-line react-hooks/exhaustive-deps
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
    if (adayRef.current && p) { if (!adayRef.current.has(id)) return; if (p.tur === 'odul') { setPanel({ tur: 'odul', semt: id }); bak(id); } else if (p.tur === 'duello') dispatchEvent(new CustomEvent('ist-harita-sec', { detail: id })); return; }
    setPanel({ tur: 'tapu', semt: id }); bak(id, uc);
  }, [bak]);
  const simgeAc = useCallback((i: number) => { const m = motor.current, s = SIMGE_YER[i]; if (!m || !s || m.yon.suren) return; const k = s.id.includes('koprusu'); m.S.kamera.git({ x: s.x, z: s.z, uz: k ? 1500 : 380, eg: k ? 0.24 : 0.34, az: -0.4 }, 2.6); }, []);
  const semtAcRef = useRef(semtAc); semtAcRef.current = semtAc; const simgeAcRef = useRef(simgeAc); simgeAcRef.current = simgeAc;

  useEffect(() => {
    const k = kap.current!, tuval = document.createElement('canvas'); tuval.className = 'ist-tuval'; k.prepend(tuval); let bitti = false, kare = 0;
    const secim = telefon || ev.kalite === 'dusuk' ? KALITE.telefon : KALITE.yuksek, kal: Kalite = { ...secim, agac: { ...secim.agac } };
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
        if (bitti) return; kare = requestAnimationFrame(don); const ham = t - son, dt = Math.min(0.1, Math.max(0.001, ham / 1000)); son = t;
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
    if (goster < 0) { const g = yerelBellek.oku(GORULEN), i = g ? yeniKimlik.lastIndexOf(g) : -1, n = g ? i + 1 : yeniKimlik.length, basi = g && i < 0 ? yeniKimlik.length : n; setGoster(basi); setKacan(yeniKimlik.length - basi); return; }
    if (eski.length > yeniKimlik.length || eski.slice(0, goster).some((k, i) => k !== yeniKimlik[i])) { motor.current?.yon.gec(); setGoster(yeniKimlik.length); setKacan(0); }
  }, [yeniKimlik, oyun.hazir]); // eslint-disable-line react-hooks/exhaustive-deps
  const gorunen = useMemo(() => yansit(olaylar, Math.max(0, goster)), [olaylar, goster]);
  const sahiplikYaz = useCallback((g: typeof gorunen) => { const m = motor.current; if (!m) return; m.S.sahiplik(g.sahip, (s, no) => (no <= g.kapilan[s] ? 3 - g.sahip[s] : 0)); m.et.sahiplik(g.sahip); m.yon.kapilan = (i) => g.kapilan[i]; }, []);
  useEffect(() => { if (hazir && goster >= 0) sahiplikYaz(gorunen); }, [gorunen, hazir, goster, sahiplikYaz]);
  useEffect(() => { if (goster > 0 && yeniKimlik[goster - 1] && yerelBellek.oku(GORULEN) !== yeniKimlik[goster - 1]) yerelBellek.yaz(GORULEN, yeniKimlik[goster - 1]); }, [goster]); // eslint-disable-line react-hooks/exhaustive-deps
  const secimAcik = panel?.tur === 'odul' || panel?.tur === 'duello' || panel?.tur === 'simge', izle = useRef(false), [izleSay, setIzleSay] = useState(0);
  useEffect(() => {
    if (!hazir || mac || goster < 0 || oynuyor || secimAcik || mesgul || goster >= olaylar.length || (kacan > 0 && !izle.current)) return;
    const m = motor.current!, o = olaylar[goster], n = goster; setOynuyor(true); setPanel(null); m.et.sec(-1); m.S.secimYap(-1); m.et.gizli = buyukSahne(o); if (haritaRef.current && buyukSahne(o)) { setHarita(false); m.S.haritaSec(false); oncekiBakis.current = null; }
    let yazildi = false; const uygula = () => { if (yazildi) return; yazildi = true; sahiplikYaz(yansit(olaylar, n + 1)); setGoster((g) => (g === n ? n + 1 : g)); };
    setSokak(null); void m.yon.oyna(o, uygula).finally(() => { if (!motor.current) return; uygula(); m.et.gizli = false; if (o.tur === 'semt' || o.tur === 'otel') { if (n + 1 >= kimlikler.current.length) setPanel({ tur: 'tapu', semt: o.semt }); } else if (o.tur === 'duello' && n + 1 >= kimlikler.current.length) setPanel({ tur: 'tapu', semt: o.degisen }); setKacan((k) => { const y = Math.max(0, k - 1); if (!y) izle.current = false; return y; }); setOynuyor(false); });
  }, [hazir, goster, olaylar, oynuyor, secimAcik, mesgul, kacan, sahiplikYaz, izleSay, mac]);
  const kacaniGec = () => { izle.current = false; setKacan(0); setGoster(olaylar.length); };
  const tekrarIzle = (o: Olay) => { const m = motor.current; if (!m || m.yon.suren) return; const id = o.tur === 'semt' || o.tur === 'otel' ? o.semt : o.tur === 'duello' ? o.degisen : null; if (id) semtAc(id); else if (o.tur === 'simge') { setPanel(null); simgeAc(SIMGE_YER.findIndex((s) => s.id === o.simge)); } };

  // —— ekran düzeni: panel açılınca harita ortası kayar
  useEffect(() => { const m = motor.current; if (!m) return; const acik = panel && !(panel.tur === 'arama'); m.kaydir.x = acik && !telefon ? 185 : 0; m.kaydir.y = acik && telefon ? innerHeight * 0.24 : 0; if (!panel || (panel.tur !== 'tapu' && panel.tur !== 'odul' && panel.tur !== 'duello')) { m.et.sec(-1); m.S.secimYap(-1); } if (panel?.tur !== 'odul' && panel?.tur !== 'duello') setAdaylar(null); if (panel?.tur === 'tapu') { m.et.sec(SIRA.get(panel.semt) ?? -1); m.S.secimYap(SIRA.get(panel.semt) ?? -1); } setIslemHata(''); }, [panel, hazir, telefon]);
  useEffect(() => { motor.current?.et.adaylar(adaylar ? new Set([...adaylar].map((id) => SIRA.get(id)!)) : null); }, [adaylar, hazir]);
  const zamanSec = (z: Zaman) => { setZaman(z); motor.current?.S.zamanSec(z); yerelBellek.yaz(ZAMAN, z); };
  const haritaDegis = () => { const m = motor.current; if (!m || m.yon.suren) return; const v = !harita; setHarita(v); m.S.haritaSec(v); const k = m.S.kamera, dar = innerWidth < innerHeight; if (v) { oncekiBakis.current = { ...k.su }; setPanel(null); k.git({ x: dar ? -1200 : -3500, z: dar ? -5500 : -5000, uz: dar ? 78000 : 62000, az: 0, eg: 1.45 }, 2.8); } else if (oncekiBakis.current) { k.git(oncekiBakis.current, 2.6); oncekiBakis.current = null; } };

  const haklar = durum.haklar.filter((h) => h.kim === ben), odul = (haklar.find((h) => h.tur === 'odul') as OdulHak | undefined) ?? null, simgeHak = (haklar.find((h) => h.tur === 'simge') as SimgeHak | undefined) ?? null, rakipHak = durum.haklar.some((h) => h.kim !== ben), odulSay = haklar.filter((h) => h.tur === 'odul').length, kilit = kilitli(durum);
  useEffect(() => { if (panel?.tur === 'odul' && !odul) setPanel(null); if (panel?.tur === 'simge' && !simgeHak) setPanel(null); }, [panel, odul, simgeHak]);
  const gonder = async (is: () => Promise<void>, sonra?: () => void) => { if (mesgul) return; setMesgul(true); setIslemHata(''); try { await is(); sonra?.(); } catch (e) { setIslemHata((e as Error).message || 'Kaydedilemedi.'); void oyun.yenile(); } finally { setMesgul(false); } };
  const davetAcikRef = useRef(false); davetAcikRef.current = davetAcik; useEffect(() => { if (panel) setDavetAcik(false); }, [panel]);
  const kapa = () => { setPanel(null); }; const [defter, setDefter] = useState(false), defterRef = useRef(false); useEffect(() => { defterRef.current = defter; }, [defter]);
  useEffect(() => { const f = (e: KeyboardEvent) => { if (macRef.current || (e.target as HTMLElement)?.tagName === 'INPUT') return; if (e.key === 'Escape') { if (motor.current?.yon.suren) motor.current.yon.gec(); else if (defterRef.current) setDefter(false); else if (davetAcikRef.current) setDavetAcik(false); else if (panelRef.current) setPanel(null); else if (sokakRef.current) { sokakNo.current++; setSokak(null); } } else if (e.key === '/' && !motor.current?.yon.suren) { e.preventDefault(); setPanel({ tur: 'arama' }); } }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, []);

  const rozetler = useMemo(() => rozetleriHesapla(oyun.girdi, durum), [oyun.girdi, durum]);
  const ozet = useMemo(() => ({ ferhat: varlikOzeti(gorunen, 'ferhat', { etkiler: durum.etkiler, an: durum.an }), volkan: varlikOzeti(gorunen, 'volkan', { etkiler: durum.etkiler, an: durum.an }) }), [gorunen, durum]), yerSemt = yer ? semtBul(yer) : null, tamSahne = !!sahne && buyukSahne(sahne.olay);
  const taraf = (t: Taraf) => <span className={`ist-taraf ${t}`}><Isaret kim={t} buyuk /><span><b>{adi(t)}{gorunen.baskan === t && <Makam />}</b><small><i>{ozet[t].semt} semt</i><i>{ozet[t].otel} otel</i></small></span><strong><Sayac n={gorunen.bakiye[t]} /></strong></span>;
  return (
    <div className={`ist ist-${zaman}${tamSahne ? ' is-sahne' : ''}${panel ? ' is-panelli' : ''}${mac ? ' is-mac' : ''}`} ref={kap}>
      {!hazir && <div className="ist-acilis"><h1>İstanbul</h1>{hata ? <><p role="alert">{hata}</p><button type="button" className="ist-dugme" onClick={onKapat}>Gezegene dön</button></> : <><div className="ist-cubuk"><i style={{ transform: `scaleX(${0.06 + ilerleme * 0.94})` }} /></div><p>Şehir hazırlanıyor</p></>}</div>}
      {hazir && hata && <p className="ist-serit" role="alert">{hata}</p>}
      {hazir && <div className="ist-arayuz" inert={tamSahne || !!mac || defter}>
        <div className="ist-sol-ust"><button type="button" className="ist-cam ist-yuvar" onClick={onKapat} aria-label="Gezegene dön"><Ikon ad="geri" /></button></div>
        {oyun.hazir && <button type="button" className="ist-cam ist-skor" onClick={() => setPanel(panel?.tur === 'varlik' ? null : { tur: 'varlik' })} aria-label="Mal varlıkları">{taraf('ferhat')}{taraf('volkan')}</button>}
        <nav className="ist-cam ist-araclar" aria-label="Harita araçları">
          <button type="button" className="is-mac-ac" onClick={() => setPanel(panel?.tur === 'mac' ? null : { tur: 'mac' })} aria-pressed={panel?.tur === 'mac'} title="Canlı maç"><Ikon ad="hedef" /><span>Canlı maç</span></button>
          {davetler && ortak && <button type="button" className="is-davet-ac" onClick={() => { setPanel(null); setDavetAcik(!davetAcik); }} aria-pressed={davetAcik} title="Davetler" aria-label={davetler.sayi ? `Davetler, ${davetler.sayi} açık` : 'Davetler'}><Ikon ad="davet" /><span>Davetler</span>{davetler.sayi > 0 && <em className="is-sayi">{davetler.sayi}</em>}</button>}
          <button type="button" onClick={() => setPanel(panel?.tur === 'arama' ? null : { tur: 'arama' })} aria-pressed={panel?.tur === 'arama'} title="Semt ara"><Ikon ad="ara" /><span>Ara</span></button>
          <button type="button" onClick={haritaDegis} aria-pressed={harita} title="Sahiplik haritası"><Ikon ad="harita" /><span>Sahiplik haritası</span></button>
          <button type="button" onClick={() => setPanel(panel?.tur === 'gecmis' ? null : { tur: 'gecmis' })} aria-pressed={panel?.tur === 'gecmis'} title="Oyunun geçmişi"><Ikon ad="gecmis" /><span>Geçmiş</span></button>
          <button type="button" onClick={() => setPanel(panel?.tur === 'duello' ? null : { tur: 'duello', semt: null })} aria-pressed={panel?.tur === 'duello'} title="Düello"><Ikon ad="duello" /><span>Düello</span>{durum.duello && <em aria-label="Açık düello var" />}</button>
          <button type="button" onClick={() => { setPanel(null); setDefter(true); }} title="Defter: gerçek para"><Ikon ad="defter" /><span>Defter</span></button>
          <button type="button" onClick={() => zamanSec(ZAMANLAR[(ZAMANLAR.findIndex((z) => z.z === zaman) + 1) % 3].z)} title={`Işık: ${ZAMANLAR.find((z) => z.z === zaman)!.ad}`} aria-label={`Günün saati: ${ZAMANLAR.find((z) => z.z === zaman)!.ad}. Değiştir`}><Ikon ad={zaman} /><span>{ZAMANLAR.find((z) => z.z === zaman)!.ad}</span></button>
        </nav>
        <div className="ist-alt">
          {(oyun.hata || (islemHata && !panel)) && <p className="ist-serit" role="alert">{oyun.hata || islemHata}</p>}
          {davetler?.haber && !davetler.kart && !mac && <div className="ist-cam ist-cagri"><span><b>{davetler.haber.metin}</b></span><button type="button" className="ist-dugme" onClick={davetler.haberKapat}>Tamam</button></div>}
          {ortakMac && !mac && (!davetler || davetler.kart) && !davetAcik ? (() => { const h = canliHesap(ortakMac.ba, ortakMac.e), rk = rakip(ben), donus = ortakMac.gorulme[ben] > 0; return (
            <div className="ist-cam ist-cagri is-canli"><Isaret kim={donus ? ben : rk} buyuk /><span><b>{donus ? 'Maçın sürüyor' : `${adi(ortakMac.acan)} maçı başlattı`}</b><small>{ortakMac.durum === 'suruyor' ? 'Canlı' : 'Bitti'}, {adi('ferhat')} {h?.skor[1] ?? 0}–{h?.skor[2] ?? 0} {adi('volkan')}</small></span><button type="button" className="ist-dugme" onClick={() => ortagaGir(true)}>Yalnız izle</button><button type="button" className="ist-dugme is-ana" onClick={() => ortagaGir(false)}>{donus ? 'Maça dön' : 'Maça katıl'}</button>{davetler && <button type="button" className="ist-kare" aria-label="Kapat, davet Davetler’de kalsın" onClick={davetler.kartKapat}><Ikon ad="kapat" /></button>}</div>); })()
            : kacan > 0 && !izle.current ? <div className="ist-cam ist-cagri"><span><b>Sen yokken {kacan} olay oldu</b><small>{(() => { const o = olaylar[olaylar.length - 1]; return o ? `Sonuncusu: ${o.tur === 'semt' || o.tur === 'otel' ? semtBul(o.semt).ad : o.tur === 'duello' ? `${adi(o.kazanan)} düello kazandı` : o.tur === 'mac' ? `${adi(o.kazanan)} maç kazandı` : 'düello'}` : ''; })()}</small></span><button type="button" className="ist-dugme" onClick={kacaniGec}>Geç</button><button type="button" className="ist-dugme is-ana" onClick={() => { const fazla = kacan - 8; if (fazla > 0) { setGoster(goster + fazla); setKacan(8); } izle.current = true; setPanel(null); setIzleSay((k) => k + 1); }}>İzle</button></div>
            : !oynuyor && !secimAcik && (odul ? <div className="ist-cam ist-cagri is-odul"><span><b>{odulSay > 1 ? `${odulSay} ödülün bekliyor` : `5-${5 - odul.fark} kazandın`}</b><small>Yeni bir semt al ya da otel kap</small></span><button type="button" className="ist-dugme is-ana" onClick={() => { if (harita) haritaDegis(); setPanel({ tur: 'odul', semt: null }); }}>Ödülünü seç</button></div>
              : simgeHak ? <div className="ist-cam ist-cagri is-odul"><span><b>{simgeHak.seriNo}. seriyi kazandın</b><small>Bir simge yapı senin olacak</small></span><button type="button" className="ist-dugme is-ana" onClick={() => setPanel({ tur: 'simge' })}>Yapını seç</button></div>
              : durum.duello ? <button type="button" className="ist-cam ist-cagri" onClick={() => setPanel({ tur: 'duello', semt: null })}><Ikon ad="duello" /><span><b>{kilit ? 'Düello maçı sürüyor' : 'Sıradaki maç düello'}</b><small>{semtBul(durum.duello.istenen).ad} ve {semtBul(durum.duello.konan).ad} ortada</small></span></button>
              : rakipHak ? <p className="ist-cam ist-cagri"><span><small>{adi(rakip(ben))} ödülünü henüz seçmedi</small></span></p> : null)}
        </div>
        {davetAcik && davetler && !panel && <div className="ist-davetler"><DavetListesi d={davetler} onKapat={() => setDavetAcik(false)} onGir={(v) => { setDavetAcik(false); ortagaGir(v); }} /></div>}
        {yerSemt && !harita && <button type="button" className="ist-yer" onClick={() => semtAc(yerSemt.id, false)}><Isaret kim={durum.semtler[yerSemt.id].sahip} /><b>{yerSemt.ad}</b><span>{yerSemt.ilce}</span></button>}
        {!harita && !panel && <HaberBandi hava={gorunenHava} acik={havaAcik} onHava={() => { setHavaAcik(!havaAcik); yerelBellek.yaz(HAVA, havaAcik ? '0' : null); }} olaylar={suren} an={oyun.simdi} azHareket={az} onOlay={olayaGit} />}
        {sokak && !panel && !harita && <><div className="ist-igne" ref={igne} aria-hidden><i /></div><SokakKarti s={sokak} acabilir={kopru.yetenek('sokak')} hata={sokakHata} onIn={sokagaIn} onKapat={sokakKapa} /></>}
        {harita && <p className="ist-cam ist-aciklik"><span><Isaret kim="ferhat" />{adi('ferhat')}</span><span><Isaret kim="volkan" />{adi('volkan')}</span><span><Isaret kim={null} />Boş</span></p>}
        <p className="ist-kaynak">Harita verisi © OpenStreetMap katkıcıları</p>
        {panel && <div className={`ist-yan ist-yan-${panel.tur}`} key={panel.tur}>
          {panel.tur === 'tapu' && <Tapu oyun={oyun} id={panel.semt} hak={odul} onKapat={kapa} rozetler={rozetler} onDuello={(semt) => setPanel({ tur: 'duello', semt })} onOdul={(semt) => setPanel({ tur: 'odul', semt })} />}
          {panel.tur === 'odul' && odul && <OdulSecimi key={odul.macId} oyun={oyun} hak={odul} kalan={odulSay} ilk={panel.semt} onKapat={kapa} onBak={bak} onAdaylar={setAdaylar} mesgul={mesgul} hata={islemHata} onAl={(tur, semt) => void gonder(() => oyun.hamle({ tur, hedef: odul.macId, semt }), kapa)} />}
          {panel.tur === 'simge' && simgeHak && <SimgeSecimi oyun={oyun} hak={simgeHak} onKapat={kapa} onBak={(id) => simgeAc(SIMGE_YER.findIndex((s) => s.id === id))} mesgul={mesgul} hata={islemHata} onAl={(semt) => void gonder(() => oyun.hamle({ tur: 'simge', hedef: simgeHak.seriId, semt }), kapa)} />}
          {panel.tur === 'duello' && <Duello oyun={oyun} ilk={panel.semt} onKapat={kapa} onBak={bak} onAdaylar={setAdaylar} mesgul={mesgul} hata={islemHata} onIlan={(semt, konan) => void gonder(() => oyun.hamle({ tur: 'duello', semt, konan }), kapa)} onGeri={() => void gonder(() => oyun.hamle({ tur: 'duello-geri' }), kapa)} onRed={() => void gonder(() => oyun.hamle({ tur: 'duello-red' }), kapa)} />}
          {panel.tur === 'mac' && <Hazirlik oyun={oyun} yarim={(() => { const y = yarimOku(); return y ? { ozet: `${y.d.oyuncular[0]} ${y.d.skor[1]}–${y.d.skor[2]} ${y.d.oyuncular[1]}` } : null; })()} ortak={ortak ? ortakBasla : null} suren={ortakMac ? { ad: adi(ortakMac.acan), katil: () => ortagaGir(false), izle: () => ortagaGir(true) } : null} onBasla={macBasla} onSurdur={() => { const y = yarimOku(); if (y) macBasla(y.l, y.ayar); }} onKapat={kapa}>{iz.var && <><h3>İzleyiciler</h3><IzleyiciDavet iz={iz} /></>}</Hazirlik>}
          {panel.tur === 'varlik' && <VarlikPaneli oyun={oyun} ozet={ozet} bakiye={gorunen.bakiye} rozetler={rozetler} baskan={gorunen.baskan} onBaskan={() => setPanel({ tur: 'baskan' })} onKapat={kapa} onSemt={(id) => semtAc(id)} onSimge={(id) => simgeAc(SIMGE_YER.findIndex((s) => s.id === id))} />}
          {panel.tur === 'baskan' && <Baskanlik oyun={oyun} ozet={ozet} onKapat={kapa} />}
          {panel.tur === 'gecmis' && <Gecmis oyun={oyun} onKapat={kapa} onIzle={tekrarIzle} />}
          {panel.tur === 'arama' && <Arama oyun={oyun} onKapat={kapa} onSemt={(id) => { if (harita) haritaDegis(); semtAc(id); }} onSimge={(id) => { setPanel(null); simgeAc(SIMGE_YER.findIndex((s) => s.id === id)); }} />}
        </div>}
      </div>}
      {defter && !mac && !sahne && <div className="ist-defter-perde" onClick={(e) => { if (e.target === e.currentTarget) setDefter(false); }}><Defter oyun={oyun} onKapat={() => setDefter(false)} /></div>}
      {mac && hazir && <CanliMac key={mac.no} oyun={oyun} S={motor.current?.S ?? null} ilk={mac.ilk} ayar={mac.ayar} az={az} telefon={telefon} deneme={deneme} komut={komut} rozetler={rozetler} iz={iz} ortak={mac.ortak ? ortak : null} izle={mac.izle} onKatil={() => { yerelBellek.yaz(ORTAK, String(ortak?.mac?.id ?? '')); setMac({ ...mac, izle: false }); }} onCik={(b) => macBitir(false, b)} onKaydedildi={() => macBitir(true)} />}
      {sahne && <SahneKatmani s={sahne} oyun={oyun} tam={tamSahne} onGec={() => motor.current?.yon.gec()} />}
    </div>
  );
}
