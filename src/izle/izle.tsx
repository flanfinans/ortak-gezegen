/**
 * İzleyici sayfası (/izle#<davet kodu>). İlk ekran kaydırmadan: leg skoru, kalan puanlar, bu turun okları, tahta, sohbet, yazma kutusu;
 * harita altında. Klavye açılınca skor ince şeride iner, yazma kutusu klavyenin üstüne oturur. Yalnız /izle/bak,
 * /izle/sec, /izle/mesaj, /izle/tahta, /izle/cik ve (panelde canlı kamera kuruluysa) /izle/kamera/izle yollarına istek atar; panelle, ortak alanla ya da başka adresle konuşmaz. Skoru yayından kendi hesaplar (mac.ts).
 */
import { StrictMode, useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { ORANLAR, SEMTLER, taraf, type Taraf } from '../ortak/istanbul/kurallar';
import { MAC_HEDEF, canliKalan, digerNo, kalanYol, kademe, ortalama, yakIsareti, type MacDurumu, type No } from '../ortak/istanbul/mac';
import { ayniGun, gunYazi, KOD, saatYazi, MESAJ, mesajKes, yayinMaci, type Bakis, type Mesaj, type MesajEki, type TahtaEki, type Yayin } from '../ortak/istanbul/izleyici';
import { adi, adida, semtBul, simgeBul } from '../istanbul/arayuz/mantik';
import { ekli } from '../istanbul/arayuz/ekler';
import { Isaret } from '../istanbul/arayuz/parca';
import { KutlamaKatmani, SURE, kademeMi, ozelGosteri, type Gosteri } from '../istanbul/mac/Kutlama';
import { OkTahtasi, okYaz } from '../istanbul/mac/OkTahtasi';
import { type KamCevap } from '../ortak/istanbul/kamera';
import { GECIS, gecisAni } from '../ortak/istanbul/gecis';
import { useGecis } from '../kamera/useGecis';
import { Canli, KameraSahnesi, useKameralar } from '../kamera/Sahne';
import { DinleDugmesi, SesDurumu } from '../kamera/SesYeri';
import type { Sor } from '../kamera/istemci';
import { Tahta } from './Tahta';
import { useKlavye, useKaydi } from './klavye';
import { Baloncuklar, balonSec } from '../istanbul/mac/Baloncuk';
import harita from './harita.json';
import BAYRAK from '../istanbul/simge/bayrak.json';
import '../istanbul/mac/mac.css';
import './izle.css';

const TARAF: Taraf[] = ['ferhat', 'volkan'];
const ondalik = (n: number) => n.toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
/** Düğmeye basınca yazı kutusu odağını, dolayısıyla klavyeyi kaybetmesin */
const odakKalsin = (e: { preventDefault(): void }) => e.preventDefault();
const rastgele = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
/** Bu telefonun bu davetteki gizli kimliği; sayfa yenilenince seçim kaybolmasın */
function kimlikAl(kod: string) { try { const v = JSON.parse(localStorage.getItem('izle') ?? 'null') as { k?: string; b?: string } | null; if (v?.k === kod && KOD.test(v.b ?? '')) return v.b!; const b = rastgele(); localStorage.setItem('izle', JSON.stringify({ k: kod, b })); return b; } catch { return rastgele(); } }
/** Oyuncunun kendi cihazı: panelin açıldığı ya da maçın kamerası olan tarayıcı. İzleyen sayısına girmez */
const oyuncuMu = () => { try { return ['ortak-gezegen:son-calisan', 'kam1', 'kam2'].some((a) => localStorage.getItem(a) !== null); } catch { return false; } };
class Hata extends Error { constructor(readonly kod: number, m: string) { super(m); } }
async function iste<T>(yol: 'bak' | 'sec' | 'mesaj', v: unknown): Promise<T> {
  const r = await fetch(`/izle/${yol}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(v), credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(8000) }), c = (await r.json().catch(() => ({}))) as T & { hata?: string };
  if (!r.ok) throw new Hata(r.status, c.hata || 'Bağlantı kurulamadı.'); return c;
}
/** İki yayın arasında olanın kutlaması; aradaki turlar kaçmış olabilir, en büyüğü gösterilir */
function kutlama(a: MacDurumu, b: MacDurumu, kim: (n: No) => Taraf): Omit<Gosteri, 'no'>[] {
  const l: Omit<Gosteri, 'no'>[] = [], skor = `${b.skor[1]}–${b.skor[2]}`; if (b.skor[1] + b.skor[2] < a.skor[1] + a.skor[2]) return l;
  for (const n of [1, 2] as No[]) { const x = a.ist[n], y = b.ist[n]; if (y.yuzSeksen > x.yuzSeksen) l.push({ tur: 'yuzseksen', kim: kim(n), yazi: '180' }); else if (b.sonAtis?.oyuncu === n && b.sonAtis.puan === 170 && y.yuzKirk > x.yuzKirk) l.push({ tur: 'big-fish', kim: kim(n), yazi: 'BIG FISH', alt: '170' }); else if (!l.length && y.yuzKirk + y.yuz > x.yuzKirk + x.yuz && b.sonAtis?.oyuncu === n) { const t = kademe(b.sonAtis.puan); if (t && t !== 'yuzseksen') l.push({ tur: t, kim: kim(n), yazi: String(b.sonAtis.puan) }); } }
  const oz = b.ozel.length > a.ozel.length ? b.ozel.at(-1) : null, ot = oz && b.oyunlar[oz[0]]?.turlar[oz[1]]; if (oz && ot) l[0] = ozelGosteri(kim(ot[0]), oz[2], l[0] as Gosteri | undefined);
  if (b.kazanan && !a.kazanan) return [...l.filter((g) => g.tur === 'yuzseksen'), { tur: 'mac', kim: kim(b.kazanan), yazi: `${b.skor[b.kazanan]}–${b.skor[digerNo(b.kazanan)]}` }];
  if (b.skor[1] + b.skor[2] > a.skor[1] + a.skor[2]) l.splice(0, 9, ...l.filter((g) => !kademeMi(g.tur))); // legi bitiren atışta bitiriş öne geçer
  for (const n of [1, 2] as No[]) if (b.skor[n] > a.skor[n]) { const p = b.ist[n].bitisler.at(-1) ?? 0; if (p === 170) { if (!l.some((g) => g.tur === 'big-fish')) l.push({ tur: 'big-fish', kim: kim(n), yazi: 'BIG FISH', alt: '170 ile bitirdi' }); } else l.push(p >= 100 ? { tur: 'bitis', kim: kim(n), yazi: String(p), alt: skor } : { tur: 'oyun', kim: kim(n), yazi: skor, alt: `${p} bitirdi` }); }
  return l;
}

/** Bir leg ne için oynanıyor: [leg, semt, null] boş oteller · iki kez aynı semt: düello · iki ayrı semt: karşı karşıya */
const legSozu = ([, a, b]: NonNullable<Yayin['l']>[number]) => (b === null ? `${ekli(semtBul(a).ad, 'daki')} binalar` : b === a ? `${ekli(semtBul(a).ad, 'daki')} bir bina` : `${ekli(semtBul(a).ad, 'a')} karşı ${semtBul(b).ad}`);
/** Setin ve legin ne için oynandığı (akçe yazmaz) */
function NeIcin({ y, leg }: { y: Yayin; leg: number }) {
  const l = [...(y.l ?? [])].sort((p, q) => p[0] - q[0]), bu = l.find((x) => x[0] === leg), sonra = l.filter((x) => x[0] > leg); if (!y.y && !bu && !sonra.length) return null;
  return <div className="iz-nicin">{y.y && <p className="iz-set"><small>Bu set</small><b>{simgeBul(y.y).ad} için</b></p>}{bu && <p><small>Bu leg</small><b>{legSozu(bu)} için</b></p>}{sonra.map((x) => <p key={x[0]} className="is-sonra"><small>{x[0] + 1}. leg</small><span>{legSozu(x)} için</span></p>)}</div>;
}
/** Mesajın çıktığı yer: haritada, taraftarının elindeki bir semtin bayrağı */
function haritaYeri(y: Yayin, m: Mesaj) {
  const h = m.t === 'ferhat' ? 'f' : 'v', l = (BAYRAK as number[][]).flatMap(([x, z], i) => { const X = (x - harita.x0) / harita.birim / harita.en, Y = (z - harita.z0) / harita.birim / harita.boy; return y.sahip[i] === h && harita.yol[i] && X > 0.03 && X < 0.97 && Y > 0.05 && Y < 0.97 ? [{ x: X, y: Y }] : []; });
  return balonSec(l, m.no) ?? { x: h === 'f' ? 0.3 : 0.7, y: 0.8 };
}
/** Alttaki satırın haberi: sohbetin başlığında bir süre görünür */
type Not = { iyi: boolean; m: string };
function MesajKutusu({ kod, kimlik, onNot, onGitti }: { kod: string; kimlik: string; onNot: (n: Not | null) => void; onGitti: () => void }) {
  const [y, setY] = useState(''), [bekle, setBekle] = useState(false), z = useRef(0), kalan = MESAJ.uzunluk - [...y].length;
  useEffect(() => () => clearTimeout(z.current), []);
  const yolla = async (e: FormEvent) => { e.preventDefault(); if (bekle || !y.trim()) return; setBekle(true); onNot(null); try { await iste('mesaj', { k: kod, b: kimlik, y }); setY(''); onNot({ iyi: true, m: 'Gönderildi.' }); onGitti(); z.current = window.setTimeout(() => { setBekle(false); onNot(null); }, MESAJ.ara); } catch (x) { onNot({ iyi: false, m: (x as Error).message }); setBekle(false); } };
  return (
    <form className="iz-mesaj" onSubmit={(e) => void yolla(e)}>
      <label className="iz-gizli" htmlFor="iz-mesaj">Mesajın</label><span><input id="iz-mesaj" value={y} placeholder="Mesaj yaz" autoComplete="off" enterKeyHint="send" onChange={(e) => setY(mesajKes(e.target.value))} />{kalan <= 20 && <i aria-label={`${kalan} harf kaldı`}>{kalan}</i>}</span>
      <button type="submit" disabled={bekle || !y.trim()} onMouseDown={odakKalsin}>Gönder</button>
    </form>
  );
}
/** Maçın sohbeti: son yirmi mesaj; oyuncuların sildiği buradan da kalkar */
type Satir = { no: number; ad: string; t: Taraf; y: string; an: number };
const TUT = 20;
function sohbetKoy(l: Satir[], e: MesajEki): Satir[] {
  const t = Date.now(), d = e.duran && new Set(e.duran), m = new Map(l.filter((x) => !d || d.has(x.no)).map((x) => [x.no, x])); for (const x of e.l) if (!m.has(x.no)) m.set(x.no, { no: x.no, ad: x.ad, t: x.t, y: x.y, an: t - x.yas }); return [...m.values()].sort((a, b) => a.no - b.no).slice(-TUT);
}
function Sohbet({ l, ust, dibe, yazar }: { l: Satir[]; ust: ReactNode; /** yazabilir ya da taraf seçip yazabilecek */ yazar: boolean; /** artınca en alta iner: kendi mesajı gitti ya da klavye açıldı */ dibe: number }) {
  const kutu = useRef<HTMLOListElement>(null), dipte = useRef(true), in_ = () => { const k = kutu.current; if (k && dipte.current) k.scrollTop = k.scrollHeight; };
  useLayoutEffect(in_, [l.at(-1)?.no, l.length]); useLayoutEffect(() => { dipte.current = true; in_(); }, [dibe]);
  useEffect(() => { if (!kutu.current) return; const g = new ResizeObserver(in_); g.observe(kutu.current); return () => g.disconnect(); }, []);
  return (
    <section className="iz-sohbet" aria-label="Sohbet">{ust}
      <ol ref={kutu} tabIndex={0} aria-live="polite" onScroll={(e) => { const k = e.currentTarget; dipte.current = k.scrollHeight - k.scrollTop - k.clientHeight < 24; }}>
        {l.map((m) => <li key={m.no} className={m.t}><p><b>{m.ad}</b><time>{new Date(m.an).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' })}</time></p><p>{m.y}</p></li>)}
        {!l.length && <li className="is-bos">{yazar ? 'Henüz mesaj yok. Yazdığın, adınla maç ekranında ve bu sohbette görünür.' : 'Henüz mesaj yok.'}</li>}
      </ol>
    </section>
  );
}
function Harita({ y, mesaj, dur, az }: { y: Yayin; mesaj: MesajEki | null; dur: boolean; az: boolean }) {
  const orta = new Set([...(y.d ?? []), ...(y.l ?? []).flatMap((x) => (x[2] ? [x[1], x[2]] : [x[1]]))]), say = (h: string) => [...y.sahip].filter((x) => x === h).length;
  return (
    <figure className="iz-harita">
      <svg viewBox={`0 0 ${harita.en} ${harita.boy}`} role="img" aria-label={`Ferhat ${say('f')} semt, Volkan ${say('v')} semt`}>
        <defs><pattern id="iz-cizgi" width="28" height="28" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="14" height="28" fill="#d99a22" /><rect x="14" width="14" height="28" fill="#cf352d" /></pattern></defs>
        {harita.yol.map((d, i) => d && <path key={i} d={d} className={y.sahip[i] === 'f' ? 'f' : y.sahip[i] === 'v' ? 'v' : y.sahip[i] === 'c' ? 'c' : ''} />)}
        {SEMTLER.map((s, i) => (orta.has(s.id) || y.ev === s.id) && harita.yol[i] && <path key={s.id} d={harita.yol[i]} className="orta" />)}
        {(BAYRAK as number[][]).map(([x, z], i) => { const k = y.sahip[i], X = (x - harita.x0) / harita.birim, Y = (z - harita.z0) / harita.birim; return (k === 'f' || k === 'v') && harita.yol[i] && X > 0 && Y > 0 && X < harita.en && Y < harita.boy && <g key={`b${i}`} className={`bay ${k}`} transform={`translate(${X.toFixed(0)} ${Y.toFixed(0)})`}><path className="direk" d="M0 0V-46" /><path className="bez" d="M0-46h36v24H0z" />{k === 'f' ? <circle cx="18" cy="-34" r="5.5" /> : <path className="im" d="M18-41l7 7-7 7-7-7z" />}</g>; })}
      </svg>
      {mesaj && <div className="bl-alan iz-balon" style={{ aspectRatio: `${harita.en} / ${harita.boy}` }}><Baloncuklar ek={mesaj} yer={(m) => haritaYeri(y, m)} dur={dur} sutun={2} az={az} /></div>}
      <figcaption><span><Isaret kim="ferhat" />{say('f')} semt</span><span><Isaret kim="volkan" />{say('v')} semt</span>{y.d && <span>Bu sette ortada: <b>{semtBul(y.d[0]).ad}</b> ve <b>{semtBul(y.d[1]).ad}</b></span>}<small>Harita © OpenStreetMap katkıcıları</small></figcaption>
    </figure>
  );
}

/** Taraf seçimi: adını yaz, tarafına dokun. Yazma kutusunun yerinde durur */
function Secim({ v, kod, kimlik, onSecti, onVazgec }: { v: Bakis; kod: string; kimlik: string; onSecti: (t: Taraf) => void; onVazgec?: () => void }) {
  const [ad, setAd] = useState(v.ben?.ad ?? ''), [hata, setHata] = useState(''), [mesgul, setMesgul] = useState(false), kutu = useRef<HTMLInputElement>(null);
  const sec = async (t: Taraf) => { if (mesgul) return; if (ad.trim().length < 2) { setHata('Önce takma adını yaz.'); kutu.current?.focus(); return; } setMesgul(true); setHata(''); try { await iste('sec', { k: kod, b: kimlik, ad, taraf: t }); onSecti(t); } catch (x) { setHata((x as Error).message); } finally { setMesgul(false); } };
  return (
    <form className="iz-secim" onSubmit={(e) => { e.preventDefault(); setHata(ad.trim().length < 2 ? 'Önce takma adını yaz.' : 'Şimdi tarafına dokun.'); }}>
      <p><b>Kimi tutuyorsun?</b><em>{!v.kilit ? 'Bonus: ilk 3 leg’de seçene' : v.ben?.bonus ? 'Değiştirirsen bonus gider' : '3. leg bitti, bonus getirmez'}</em><span className={hata ? 'iz-hata' : ''} role="status">{hata || 'Adını ve izlediğini Ferhat ile Volkan görür.'}</span>{onVazgec && <button type="button" onClick={onVazgec}>Vazgeç</button>}</p>
      <div><label className="iz-gizli" htmlFor="iz-ad">Takma adın</label><input id="iz-ad" ref={kutu} value={ad} maxLength={ORANLAR.izleyici.adUzunlugu} placeholder="Takma adın" autoComplete="off" autoCapitalize="words" spellCheck={false} enterKeyHint="done" onChange={(e) => setAd(e.target.value)} />
        {TARAF.map((k) => <button key={k} type="button" className={`${k}${v.ben?.taraf === k ? ' is-secili' : ''}`} disabled={mesgul} onMouseDown={odakKalsin} onClick={() => void sec(k)}><Isaret kim={k} />{adi(k)}</button>)}</div>
    </form>
  );
}
/** Bu turun okları: atılan dolu, sonuncusu halkalı; boş kutuda soluk bitiriş yolu */
type Tur = { kim: Taraf; oklar: (string | null)[]; toplam: number; patladi: boolean; yol: string[] };
const Kutular = ({ t }: { t: Tur }) => <>{[0, 1, 2].map((i) => { const n = t.oklar.length, o = t.oklar[i], y = t.yol[i - n]; return i < n ? <b key={i} className={`is-atilan${i === n - 1 ? ' is-son' : ''}`}>{o ? okYaz(o) : '?'}</b> : y ? <b key={i} className="is-oneri" aria-label={`Öneri ${okYaz(y)}`}>{okYaz(y)}</b> : <b key={i} />; })}</>;
/** Skorun ince hali: haritaya kaydırınca üstte, yazarken klavyeyle sohbetin üstünde */
function Serit({ d, kim, kalan, t, sabit }: { d: MacDurumu; kim: (n: No) => Taraf; kalan: (n: No) => number; t: Tur; sabit: boolean }) {
  const yan = (n: No) => <p className={`${kim(n)}${d.sira === n ? ' is-sira' : ''}`}><b>{adi(kim(n))}</b><strong>{kalan(n)}</strong></p>;
  return <div className={`iz-serit${sabit ? ' is-sabit' : ''}`} aria-hidden={sabit || undefined}><div>{yan(1)}<div><strong>{d.skor[1]} – {d.skor[2]}</strong><p className={`iz-kutular ${t.kim}${t.patladi ? ' is-patladi' : ''}`}><Kutular t={t} /></p></div>{yan(2)}</div></div>;
}

/** Canlı kamera: yalnız panelde kamera kuruluysa sorulur. Yetkiyi sunucu davet koduna bakarak verir */
const kameraSor = (kod: string, kimlik: string): Sor | null => (document.body.dataset.kamera !== '1' ? null : async (v) => {
  const r = await fetch('/izle/kamera/izle', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...v, k: kod, b: kimlik }), credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(15_000) }); return { ...((await r.json().catch(() => ({}))) as KamCevap), kod: r.status };
});

function Sayfa({ kod }: { kod: string }) {
  const [mesaj, setMesaj] = useState<MesajEki | null>(null), [izliyor, setIzliyor] = useState<number | null>(null), [tahta, setTahta] = useState<TahtaEki | null>(null), kimlik = useMemo(() => kimlikAl(kod), [kod]), [v, setV] = useState<Bakis | null>(null), [kapandi, setKapandi] = useState(false), [kopuk, setKopuk] = useState(false), [sahne, setSahne] = useState<Gosteri[]>([]), no = useRef(0), once = useRef<MacDurumu | null>(null), hemen = useRef<() => void>(() => {}), az = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  const kutu = useRef<HTMLElement>(null), klavye = useKlavye(kutu), [satir, kaydi] = useKaydi(), [dibe, setDibe] = useState(0), [degis, setDegis] = useState(false), [not, setNot] = useState<Not | null>(null), notZ = useRef(0);
  const haber = (n: Not | null, sure = 5000) => { clearTimeout(notZ.current); setNot(n); if (n) notZ.current = window.setTimeout(() => setNot(null), sure); };
  const plan = useRef(false), [sohbet, setSohbet] = useState<Satir[]>([]), duran = useRef<Satir[]>([]);
  useEffect(() => {
    let bitti = false, z = 0, surum = 0, hata = 0, sonMesaj = 0, sonTahta = 0, suren = false;
    const tur = async () => { clearTimeout(z); if (bitti || suren) return; suren = true; let ara = 1000; // okun seyirciye gelişi; kalabalıkta sunucu seyreltir
     
      try { const c = await iste<(Bakis | { surum: number; degismedi: true; mesaj?: MesajEki; tahta?: TahtaEki | null }) & { ara?: number; izliyor?: number }>('bak', { k: kod, b: kimlik, ...(oyuncuMu() ? { o: 1 } : {}), s: surum, m: sonMesaj, h: duran.current.reduce((q, x) => q + x.no, 0), t: sonTahta }); hata = 0; setKopuk(false); if (!('degismedi' in c)) { surum = c.surum; setV(c); } if (typeof c.izliyor === 'number') setIzliyor(c.izliyor); if (c.mesaj) { setMesaj(c.mesaj); duran.current = sohbetKoy(duran.current, c.mesaj); setSohbet(duran.current); sonMesaj = Math.max(sonMesaj, ...c.mesaj.l.map((m) => m.no)); } if (c.tahta !== undefined) { setTahta(c.tahta); sonTahta = c.tahta?.no ?? 0; } if (!('degismedi' in c)) plan.current = !!c.plan; if (sonBitti.current || plan.current) ara = 15_000; else if (typeof c.ara === 'number') ara = Math.min(15_000, Math.max(ara, c.ara)); /* kalabalıkta sunucu daha seyrek sorulmasını ister */ }
      catch (e) { if (e instanceof Hata && e.kod === 404) { bitti = true; setKapandi(true); return; } hata++; if (hata > 1) setKopuk(true); ara = Math.min(15_000, 2000 * hata); } finally { suren = false; }
      if (!bitti && document.visibilityState === 'visible') z = window.setTimeout(() => void tur(), ara); };
    // sayfa kapanınca hemen haber verilir; haber gitmezse sunucu 25 saniye sonra kendisi "çıktı" sayar
    const kapan = () => { try { navigator.sendBeacon('/izle/cik', new Blob([JSON.stringify({ k: kod, b: kimlik })], { type: 'application/json' })); } catch { /* sessizlik de çıkış sayılır */ } }, don = (e: PageTransitionEvent) => { if (e.persisted) void tur(); }; addEventListener('pagehide', kapan); addEventListener('pageshow', don);
    const gorun = () => { if (document.visibilityState === 'visible') void tur(); }; hemen.current = () => { surum = 0; void tur(); }; void tur(); document.addEventListener('visibilitychange', gorun); return () => { bitti = true; clearTimeout(z); document.removeEventListener('visibilitychange', gorun); removeEventListener('pagehide', kapan); removeEventListener('pageshow', don); };
  }, [kod, kimlik]);
  const sonBitti = useRef(false); sonBitti.current = !!v?.bitti;
  const d = useMemo(() => (v?.yayin ? yayinMaci(v.yayin) : null), [v?.yayin]), kim = (n: No) => taraf(d!.oyuncular[n - 1])!;
  useEffect(() => { if (!d) return; const a = once.current; once.current = d; if (!a) return; const l = kutlama(a, d, kim); if (l.length) setSahne((s) => [...s.filter((g) => g.tur === 'mac'), ...l.map((g) => ({ ...g, no: ++no.current }))]); else if (d.ist[1].ok + d.ist[2].ok < a.ist[1].ok + a.ist[2].ok) setSahne([]); }, [d]); // eslint-disable-line react-hooks/exhaustive-deps
  const kSor = useMemo(() => kameraSor(kod, kimlik), [kod, kimlik]), [kamDur, setKamDur] = useState(true), macBitti = !d || !!d.kazanan || !!v?.bitti, kam = useKameralar(!kamDur && !kapandi ? kSor : null);
  useEffect(() => { if (!macBitti) { setKamDur(false); return; } const z = setTimeout(() => setKamDur(true), GECIS.son + 300); return () => clearTimeout(z); }, [macBitti]);   // son ok tahtada gösterilene kadar görüntü kesilmez
  // ok tahtaya saplanınca kısa süre tahta kamerası; kutlama ve kazanma ekranı bu bitince gelir
  const yok = v?.yayin?.ok, { duzen, tut } = useGecis(d && v?.yayin ? gecisAni(d, v.yayin.b, yok && yok.k === d.sira && !d.bekleyen ? yok.l.length : 0, kim) : null, kam);
  const ilk = tut ? undefined : sahne[0]; useEffect(() => { if (!ilk) return; const z = setTimeout(() => setSahne((s) => s.slice(1)), SURE[ilk.tur]); return () => clearTimeout(z); }, [ilk]);

  if (kapandi) return <div className="iz-bos"><h1>Bu davet kapandı</h1><p>Bağlantı yalnız tek maç için geçerli. Yeni maç için yeni davet iste.</p></div>;
  if (!v) return <div className="iz-bos"><h1>Canlı maç</h1><p>{kopuk ? 'Bağlantı kurulamadı, yeniden deneniyor.' : 'Skor geliyor.'}</p></div>;
  const kaz = d?.kazanan && !tut ? kim(d.kazanan) : null, seciyor = !v.plan && !v.bitti && (!v.ben || degis);
  const secim = seciyor && <Secim v={v} kod={kod} kimlik={kimlik} onSecti={(t) => { setDegis(false); haber({ iyi: true, m: `${adi(t)} tribünündesin. ${!v.kilit || (v.ben?.bonus && v.ben.taraf === t) ? 'Kazanırsa şehrine bonus getirirsin.' : 'Bonus getirmez, 3. leg bitti.'}` }, 6000); hemen.current(); }} onVazgec={v.ben ? () => setDegis(false) : undefined} />;
  const ust = <p className="iz-sohbet-ust" role="status">{kopuk ? <span className="iz-hata">Bağlantı koptu, deneniyor.</span> : not ? <span className={not.iyi ? '' : 'iz-hata'}>{not.m}</span> : seciyor || v.plan ? <b>Sohbet</b> : v.ben ? <><Isaret kim={v.ben.taraf} /><span><b className={v.ben.taraf}>{v.ben.ad}</b>, {adi(v.ben.taraf)} tribünündesin.</span>{!v.bitti && <button type="button" onClick={() => setDegis(true)}>Değiştir</button>}</> : <b>Sohbet</b>}<DinleDugmesi kam={kam} /></p>;
  const yaz = secim || (mesaj && d && !v.bitti && v.ben ? mesaj.kapali ? <p className="iz-kapali">Mesajlar şu an kapalı.</p> : <MesajKutusu kod={kod} kimlik={kimlik} onNot={(n) => haber(n)} onGitti={() => setDibe((n) => n + 1)} /> : null);
  const sohbeti = <Sohbet l={sohbet} ust={ust} yazar={!!yaz && !mesaj?.kapali} dibe={dibe + (klavye ? 0.5 : 0)} />, skor = (y: MacDurumu) => <div className="iz-skor" aria-label={`Legler ${y.skor[1]}-${y.skor[2]}`}>{taraftar(1)}<strong><span>{y.skor[1]}</span><i>–</i><span>{y.skor[2]}</span></strong>{taraftar(2)}</div>;
  const taraftar = (n: No) => { const t = kim(n), k = v.sayi[t]; return <small className={t} aria-label={`${adi(t)}: ${k} taraftar`}>{v.sayi.ferhat + v.sayi.volkan > 0 && <><Isaret kim={t} />{k}</>}</small>; };
  const alt = (y: Yayin) => <><Harita y={y} mesaj={v.bitti ? null : mesaj} dur={!!ilk} az={az} /></>, son = <footer className="iz-alt">Bu sayfa yalnız bu seti gösterir. Mesajların adınla maç ekranında ve maçın sohbetinde kalır; takma adın set bitince kazanma ekranında görünür.</footer>;
  const kutlu = <div className={`mc is-telefon iz-kutlama${ilk ? ' is-acik' : ''}`}><KutlamaKatmani g={ilk ?? null} az={az} onGec={() => setSahne((s) => s.slice(1))} /></div>;
  if (d && v.yayin && !kaz) {
    const y = v.yayin, ok = y.ok && y.ok.k === d.sira && !d.bekleyen ? y.ok : null, basladi = !!ok || d.oyunlar.length > 1 || d.oyunlar[0].turlar.length > 0, /* ilk ok atılmadan kimin başlayacağı kesin değil (Autodarts'tan gelir): kimse öne çıkarılmaz */ tur = ok && { tur: ok.p, oklar: ok.l }, c = tur ? canliKalan(d.kalan[d.sira], tur) : null, kalan = (n: No) => (c && n === d.sira ? c.kalan : d.kalan[n]);
    const t: Tur = { kim: kim(d.sira), oklar: ok?.l ?? [], toplam: ok?.p ?? 0, patladi: !!c?.patladi, yol: d.bekleyen ? [] : kalanYol(d.kalan[d.sira], tur) };
    const kolon = (n: No) => { const k = kim(n), i = d.ist[n], once = d.oyunlar.at(-1)?.turlar.filter((x) => x[0] === n).at(-1)?.[1], sa = d.sonAtis?.oyuncu === n ? d.sonAtis : null;
      return <section className={`iz-kisi ${k}${basladi && d.sira === n ? ' is-sira' : ''}`} aria-label={`${adi(k)}: ${kalan(n)} kaldı`}><h2>{adi(k)}</h2><ol aria-label={`${d.skor[n]} leg`}>{Array.from({ length: MAC_HEDEF }, (_, x) => <li key={x} className={x < d.skor[n] ? 'is-dolu' : ''} />)}</ol><p className="iz-kalan" key={kalan(n)}>{kalan(n)}</p><dl><div><dt>Son tur</dt><dd>{sa?.patladi ? 'Patladı' : once ?? '–'}</dd></div><div><dt>Ortalama</dt><dd>{i.ok ? `${yakIsareti(i)}${ondalik(ortalama(i))}` : '–'}</dd></div></dl></section>; };
    const kamerali = !!duzen.buyuk;
    return (
      <>
        <div className={`iz-yer${kamerali ? ' is-kamerali' : ''}`}><main ref={kutu} className={`iz-ilk${klavye ? ' is-klavye' : ''}`}>
          {kamerali ? <KameraSahnesi h={kam} duzen={duzen} izleyen={izliyor} /> : <Canli n={izliyor} />}
          {klavye && <Serit d={d} kim={kim} kalan={kalan} t={t} sabit={false} />}
          {skor(d)}
          <div className="iz-tahta">{kolon(1)}{kolon(2)}</div>
          <div ref={satir} className={`iz-oklar ${t.kim}${t.patladi ? ' is-patladi' : ''}`} aria-label={`Bu tur ${t.patladi ? 'patladı' : t.toplam}`}>{kamerali && <p className="iz-sira">{basladi ? `Sıra ${adida(t.kim)}` : 'Maç başlıyor'}</p>}<p className="iz-kutular"><Kutular t={t} /></p><p><small>Bu tur</small><strong>{t.patladi ? 'Patladı' : t.toplam}</strong></p></div>
          {kamerali ? <div className="iz-dart"><div><OkTahtasi oklar={t.oklar} yerler={ok?.y} kim={t.kim} /></div></div> : <Tahta ek={tahta} kod={kod} kimlik={kimlik} oklar={t.oklar} yerler={ok?.y} kim={t.kim} />}
          <div className="iz-konus"><SesDurumu kam={kam} />{sohbeti}<div className="iz-yaz">{yaz}</div></div>
        </main></div>
        {kaydi && !klavye && <Serit d={d} kim={kim} kalan={kalan} t={t} sabit />}
        <NeIcin y={y} leg={d.skor[1] + d.skor[2]} />{alt(y)}{son}{kutlu}
      </>
    );
  }
  return (
    <>
      <header className="iz-ust"><h1>İstanbul</h1><p className={kopuk ? 'is-kopuk' : ''} role="status">{kopuk ? 'Bağlantı koptu, deneniyor' : v.bitti || kaz ? 'Set bitti' : 'Birazdan'}</p></header>
      {d && v.yayin && kaz ? <>{skor(d)}
        <div className={`iz-kazanan ${kaz}`}><p><Isaret kim={kaz} />{adi(kaz)} kazandı</p>{v.yayin.y && <p className="iz-ev">{simgeBul(v.yayin.y).ad} artık {adi(kaz)}’ın.</p>}{v.yayin.ev && <p className="iz-ev">{adi(kaz)} tribünü {semtBul(v.yayin.ev).ad} semtine 1 ev ekledi.</p>}{v.adlar && ([kaz, kaz === 'ferhat' ? 'volkan' : 'ferhat'] as Taraf[]).map((t) => v.adlar![t].length > 0 && <p key={t} className={`iz-adlar ${t}`}><b>{adi(t)} tribünü</b>{v.adlar![t].join(', ')}</p>)}
          <table><tbody>{([['Ortalama', (n: No) => (d.ist[n].ok ? `${yakIsareti(d.ist[n])}${ondalik(ortalama(d.ist[n]))}` : '–')], ['180', (n: No) => d.ist[n].yuzSeksen], ['En yüksek bitiriş', (n: No) => (d.ist[n].bitisler.length ? Math.max(...d.ist[n].bitisler) : '–')]] as [string, (n: No) => string | number][]).map(([a, f]) => <tr key={a}><td>{f(1)}</td><th scope="row">{a}</th><td>{f(2)}</td></tr>)}</tbody></table></div>
      </> : <p className="iz-bekle">{v.saat && v.saat > Date.now() - 600_000 ? <b>Maç {ayniGun(v.saat, Date.now()) ? '' : `${gunYazi(v.saat)} `}{saatYazi(v.saat)}’{saatEki(v.saat)} başlıyor.</b> : null} {v.plan ? 'Bu bağlantıyı sakla: maç başlayınca canlı skor burada açılır, tarafını da o zaman seçersin.' : 'Maç başlayınca skor kendiliğinden burada belirir.'}</p>}
      {(sohbet.length > 0 || v.ben || v.bitti) && !v.plan && sohbeti}{yaz}
      {v.yayin && alt(v.yayin)}{son}{kutlu}
    </>
  );
}
/** 21.00’de, 20.30’da: saatin okunuşuna göre */
const saatEki = (ms: number) => { const d = new Date(ms), n = d.getUTCMinutes() || (d.getUTCHours() + 3) % 24, S = ['da', 'de', 'de', 'te', 'te', 'te', 'da', 'de', 'de', 'da'], O: Record<number, string> = { 0: 'da', 10: 'da', 20: 'de', 30: 'da', 40: 'ta', 50: 'de' }; return n % 10 ? S[n % 10] : O[n]; };
/** Önce davetiye, üstünde büyük "Canlı izle"; davetiyeyi bir kez geçen aynı davette doğrudan skora gelir */
function Davetiye({ d, onGec }: { d: string; onGec: () => void }) {
  return <main className="iz-davetiye" onClick={onGec}><picture><source media="(min-aspect-ratio: 1/1)" srcSet={`/izle/d/${d}.jpg`} /><img src={`/izle/d/${d}-dikey.jpg`} alt="İstanbul Dart Şampiyonası, Ferhat ve Volkan" onError={onGec} /></picture><button type="button" autoFocus onClick={onGec}>Canlı izle</button></main>;
}
function Giris({ kod }: { kod: string }) {
  const d = new URLSearchParams(location.search).get('d') ?? '', [gecti, setGecti] = useState(() => { try { return !KOD.test(d) || sessionStorage.getItem('davetiye') === d; } catch { return !KOD.test(d); } });
  return gecti ? <Sayfa kod={kod} /> : <Davetiye d={d} onGec={() => { try { sessionStorage.setItem('davetiye', d); } catch { /* bir daha görünür */ } setGecti(true); }} />;
}
const kod = location.hash.slice(1);
createRoot(document.getElementById('kok')!).render(<StrictMode>{KOD.test(kod) ? <Giris kod={kod} /> : <div className="iz-bos"><h1>Davet bulunamadı</h1><p>Televizyondaki QR kodu yeniden okut.</p></div>}</StrictMode>);
addEventListener('hashchange', () => location.reload());
