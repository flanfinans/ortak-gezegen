/**
 * Canlı maç ekranı: bilgisayarda ve televizyonda maç boyunca açık durur. Skor hangi kaynaktan gelirse gelsin yalnız ortak
 * maç olaylarını (MacOlayi) okur. Üstte canlı İstanbul, altta skor tablosu; elle girişte en altta tuşlar.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { kopru, yerelBellek } from '../../kopru';
import { dartSerileriHesapla, dartSurenSeri } from '../../ortak/dart';
import { ORANLAR, an, hesapla, kiraToplami, macIciIsle, taraf, type Durum, type Olay, type Taraf } from '../../ortak/istanbul/kurallar';
import { MAC_HEDEF, bitisYolu, digerNo, dokumYap, firsatOner, kutlamaBul, macHesapla, macKaydi, macPaketle, ortalama, turSonucu, type MacDurumu, type MacOlayi, type No, type Oneri } from '../../ortak/istanbul/mac';
import { enAzOk } from '../../ortak/istanbul/dokum';
import type { Sayi } from '../../ortak/istanbul/izleyici';
import type { Sehir } from '../motor/sehir';
import { adi, semtBul } from '../arayuz/mantik';
import { kartBul } from '../arayuz/metin';
import type { Oyun } from '../arayuz/oyun';
import { Isaret } from '../arayuz/parca';
import { Makam, RozetSirasi } from '../arayuz/rozet';
import { ROZETLER, rozetleriHesapla, type Rozet, type RozetId } from '../../ortak/istanbul/rozetler';
import { Gezgin, duraklar, type Durak } from './gezgin';
import { kaynakBul, type KaynakId } from './kaynak';
import { KartYuzu, KutlamaKatmani, SonucSeridi, type Gosteri } from './Kutlama';
import { SonEkran } from './SonEkran';
import { Ses } from './ses';
import { IzleyiciDavet, TaraftarAdlari, Tribun, yayinYap, type Izleyiciler } from './Izleyici';
import './mac.css';

export const MAC_YEREL = 'ist-mac';
export type MacAyari = { kaynak: KaynakId; ucret: number };
const HIZLI = [26, 41, 45, 60, 81, 85, 100, 121, 140, 180];
const SURE: Record<Gosteri['tur'], number> = { yuz: 1500, yuzkirk: 2500, yuzseksen: 5600, bitis: 4000, oyun: 2100, mac: 6200 };
const iso = (ms: number) => new Date(ms).toISOString();
export const ondalik = (n: number) => n.toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Süren maçın kart ve fırsat sonuçları: kurallarla aynı işlev, durumun kopyası üstünde */
export function icOlaylar(durum: Durum, d: MacDurumu): Olay[] {
  const k: Durum = { ...durum, semtler: structuredClone(durum.semtler), bakiye: { ...durum.bakiye }, ekler: structuredClone(durum.ekler), etkiler: [...durum.etkiler], olaylar: [] };
  macIciIsle(k, { id: 'canli', oyuncu1: d.oyuncular[0], oyuncu2: d.oyuncular[1], baslangic: iso(d.baslangic), bitis: iso(d.baslangic) }, null, an(iso(d.baslangic)), d.oyunlar, d.firsatlar); return k.olaylar;
}

/** Sayarak değişen büyük rakam */
function Rakam({ n, az, sinif }: { n: number; az: boolean; sinif?: string }) {
  const el = useRef<HTMLSpanElement>(null), son = useRef(n);
  useEffect(() => { const a = son.current, e = el.current!; son.current = n; if (a === n || az || Math.abs(a - n) > 181) { e.textContent = String(n); return; } let k = 0; const t0 = performance.now(); const f = (t: number) => { const u = Math.min(1, (t - t0) / 520), y = 1 - (1 - u) ** 3; e.textContent = String(Math.round(a + (n - a) * y)); if (u < 1) k = requestAnimationFrame(f); }; k = requestAnimationFrame(f); return () => { cancelAnimationFrame(k); e.textContent = String(n); }; }, [n, az]);
  return <span ref={el} className={sinif}>{n}</span>;
}

export function CanliMac({ oyun, S, ilk, ayar, az, telefon, deneme, komut, rozetler, iz, onCik, onKaydedildi }: {
  oyun: Oyun; S: Sehir | null; ilk: MacOlayi[]; ayar: MacAyari; az: boolean; telefon: boolean; deneme: boolean; rozetler: Record<Taraf, Rozet[]>;
  /** deneme çubuğundan gelen istek */ komut: { no: number; ad: string } | null; iz: Izleyiciler; onCik: (birakildi: boolean) => void; onKaydedildi: () => void;
}) {
  const [l, setL] = useState(ilk), lRef = useRef(ilk), d = useMemo(() => macHesapla(l), [l]), dRef = useRef(d), oyunRef = useRef(oyun); oyunRef.current = oyun;
  const [giris, setGiris] = useState(''), girisRef = useRef(''), [uyari, setUyari] = useState(''), [sahne, setSahne] = useState<Gosteri[]>([]), sahneRef = useRef<Gosteri[]>([]), [kartlar, setKartlar] = useState<{ kim: Taraf; kart: string; no: number }[]>([]), [sonuc, setSonuc] = useState<{ no: number; kim: Taraf; baslik: string; metin: string } | null>(null);
  const [tv, setTv] = useState(false), tvRef = useRef(false), [sakin, setSakin] = useState(false), [sesAcik, setSesAcik] = useState(yerelBellek.oku('ist-ses') !== '0'), ses = useRef<Ses | null>(null), [cikSor, setCikSor] = useState(false), [davetAcik, setDavetAcik] = useState(false), [durak, setDurak] = useState<Durak | null>(null), [perde, setPerde] = useState(false), [hiz, setHiz] = useState(1), hizRef = useRef(1), zor = useRef(false), no = useRef(0), durSon = useRef(0);
  const saklanan = useMemo(() => { try { return JSON.parse(yerelBellek.oku(MAC_YEREL) ?? 'null') as { g?: { o: number; t: string }[] } | null; } catch { return null; } }, []), gosterilen = useRef<{ o: number; t: string }[]>(ilk.length > 1 ? saklanan?.g ?? [] : []), [oneri, setOneri] = useState<(Oneri & { kabul: [boolean, boolean]; son: number }) | null>(null), oneriRef = useRef(oneri); oneriRef.current = oneri;
  const [kayit, setKayit] = useState<{ d: 'yok' | 'suruyor' | 'oldu' | 'hata'; m?: string }>({ d: 'yok' }), kayitRef = useRef(kayit); kayitRef.current = kayit;
  const elle = ayar.kaynak === 'elle', kisi = d.oyuncular.map((a) => taraf(a)!) as [Taraf, Taraf], kimdir = (n: No) => kisi[n - 1];
  if (!ses.current) { ses.current = new Ses(); ses.current.acik = sesAcik; }

  // —— kutlama sırası
  const sahneKoy = (f: (g: Gosteri[]) => Gosteri[]) => { sahneRef.current = f(sahneRef.current); setSahne(sahneRef.current); };
  const gec = useCallback(() => sahneKoy((g) => g.slice(1)), []);
  const ilkSahne = sahne[0]; useEffect(() => { if (!ilkSahne) return; const z = setTimeout(gec, SURE[ilkSahne.tur]); return () => clearTimeout(z); }, [ilkSahne, gec]);

  // —— olay işleme
  const yay = useCallback((o: MacOlayi): boolean => {
    if (kayitRef.current.d === 'suruyor' || kayitRef.current.d === 'oldu') return false;
    const once = dRef.current, yl = [...lRef.current, o], sonra = macHesapla(yl); if ((o.tur === 'atis' && sonra.sonAtis?.no === once.sonAtis?.no) || (o.tur === 'oyun-bitti' && sonra.bekleyen)) return false;
    lRef.current = yl; dRef.current = sonra; setL(yl); const s = ses.current!, oy = oyunRef.current, kim = (n: No) => taraf(sonra.oyuncular[n - 1])!;
    if (o.tur === 'duzeltme') { sahneKoy(() => []); setKartlar([]); setSonuc(null); setOneri(null); return true; }
    if (o.tur === 'atis') { s.tur(); if (oneriRef.current && sonra.oyunlar[sonra.oyunlar.length - 1].turlar.length > 2) setOneri(null); }
    const k = kutlamaBul(once, sonra), n = ++no.current, ekle = (g: Omit<Gosteri, 'no'>) => sahneKoy((x) => [...x.filter((q) => q.tur === 'mac'), { ...g, no: n }]);
    if (k === 'mac') ekle({ tur: 'mac', kim: kim(sonra.kazanan!), yazi: `${sonra.skor[sonra.kazanan!]}–${sonra.skor[digerNo(sonra.kazanan!)]}` });
    else if (o.tur === 'oyun-bitti') { const b = sonra.ist[o.oyuncu].bitisler.at(-1)!, yazi = `${sonra.skor[1]}–${sonra.skor[2]}`; ekle(k === 'bitis' ? { tur: 'bitis', kim: kim(o.oyuncu), yazi: String(b), alt: yazi } : { tur: 'oyun', kim: kim(o.oyuncu), yazi, alt: o.ok === 1 ? 'Tek okla bitirdi' : `${b} bitirdi` }); }
    else if (k && o.tur === 'atis') ekle({ tur: k as Gosteri['tur'], kim: kim(o.oyuncu), yazi: String(o.puan) });
    if (o.tur === 'oyun-bitti') durSon.current = performance.now() + 3200; if (k) ({ yuz: () => s.yuz(), yuzkirk: () => s.yuzKirk(), yuzseksen: () => s.yuzSeksen(), bitis: () => s.bitis(), mac: () => s.mac() })[k](); else if (o.tur === 'oyun-bitti') s.oyun();
    // kart ve fırsat sonuçları (kurallarla aynı hesap)
    const a = icOlaylar(oy.durum, once), b = icOlaylar(oy.durum, sonra);
    for (const x of b.slice(a.length)) {
      if (x.tur === 'kart') setKartlar((q) => [...q, { kim: x.kim, kart: x.kart, no: ++no.current }]);
      else if (x.tur === 'anlik-duello') setSonuc({ no: ++no.current, kim: x.kazanan, baslik: `${adi(x.kazanan)} iki oteli de aldı`, metin: `${semtBul(x.alinan).ad} semtinden 1 otel artık onun` });
      else if (x.tur === 'kira-riski') setSonuc({ no: ++no.current, kim: x.kim, baslik: x.tuttu ? `${adi(x.kim)} riski tutturdu` : `${adi(x.kim)} riski kaybetti`, metin: x.tuttu ? 'Bu maçın kirası yarıya iner' : 'Bu maçın kirası bir buçuk katına çıkar' });
    }
    // ilk oyun bitince düello kilidi (eski elle girişteki gibi)
    if (ayar.kaynak !== 'sim' || deneme) if (o.tur === 'oyun-bitti' && once.skor[1] + once.skor[2] === 0 && kopru.yetenek('istanbul')) void kopru.istek('istanbul-hamle', { tur: 'ilk-oyun', baslangic: iso(sonra.baslangic) }).catch(() => null);
    return true;
  }, [ayar.kaynak, deneme]);

  // —— skor kaynağı
  useEffect(() => kaynakBul(ayar.kaynak).basla({ oku: () => dRef.current, yay: (o) => void yay(o), hiz: () => hizRef.current, zorla: () => { const v = zor.current; zor.current = false; return v; }, bekle: () => !!oneriRef.current || sahneRef.current.some((g) => g.tur !== 'yuz' && g.tur !== 'yuzkirk') || performance.now() < durSon.current }), [ayar.kaynak, yay]);
  // —— yarım maç saklanır
  useEffect(() => { if (kayit.d === 'oldu') return; const z = setTimeout(() => { const p = macPaketle(l, { k: ayar.kaynak, g: gosterilen.current, u: ayar.ucret }); if (p) yerelBellek.yaz(MAC_YEREL, JSON.stringify(p)); }, 250); return () => clearTimeout(z); }, [l, oneri, kayit.d, ayar]);

  // —— maç içi fırsat
  const oynNo = d.oyunlar.length;
  useEffect(() => {
    if (d.kazanan || sahne.length || oneri) return; const o = firsatOner(dRef.current, oyunRef.current.durum, gosterilen.current); if (!o) return;
    const z = setTimeout(() => { gosterilen.current = [...gosterilen.current, { o: o.firsat.o, t: o.firsat.t }]; setOneri({ ...o, kabul: [false, false], son: Date.now() + ORANLAR.firsatlar.beklemeSaniye * 1000 }); ses.current?.firsat(); }, 350); return () => clearTimeout(z);
  }, [oynNo, sahne.length, d.kazanan, oneri]);
  useEffect(() => { if (!oneri) return; const z = setTimeout(() => setOneri(null), Math.max(0, oneri.son - Date.now())); return () => clearTimeout(z); }, [oneri]);
  const kabul = useCallback((i: 0 | 1) => { const o = oneriRef.current; if (!o) return; const k: [boolean, boolean] = [o.kabul[0] || i === 0, o.kabul[1] || i === 1]; ses.current?.tamam(); if (k[0] && k[1]) { setOneri(null); if (yay({ tur: 'firsat', zaman: Date.now(), firsat: o.firsat })) setSonuc({ no: ++no.current, kim: 'ferhat', baslik: o.firsat.t === 'duello' ? 'Anlık düello başladı' : 'Kira riski başladı', metin: 'Bu oyunu alan kazanır' }); } else setOneri({ ...o, kabul: k }); }, [yay]);
  useEffect(() => { if (!oneri || ayar.kaynak !== 'sim' || oneri.kabul[1]) return; const z = setTimeout(() => kabul(oneri.kabul[0] ? 1 : 0), (oneri.kabul[0] ? 1500 : 3600) / hizRef.current); return () => clearTimeout(z); }, [oneri, ayar.kaynak, kabul]);
  useEffect(() => { if (!sonuc) return; const z = setTimeout(() => setSonuc(null), 4800); return () => clearTimeout(z); }, [sonuc]);
  const kartSu = !ilkSahne && !oneri ? kartlar[0] : undefined; useEffect(() => { if (!kartSu) return; ses.current?.kart(); const z = setTimeout(() => setKartlar((k) => k.slice(1)), 7500); return () => clearTimeout(z); }, [kartSu]);

  // —— elle giriş
  const girisYaz = (g: string) => { girisRef.current = g; setGiris(g); };
  const gir = useCallback((p: number) => { const m = dRef.current; girisYaz(''); if (m.bekleyen || m.kazanan) return; sahneKoy(() => []); if (turSonucu(m.kalan[m.sira], p) === 'gecersiz') { setUyari(`Üç okla ${p} atılamaz`); return; } setUyari(''); const kim = m.sira; if (!yay({ tur: 'atis', zaman: Date.now(), oyuncu: kim, puan: p })) return; if (dRef.current.bekleyen?.enAz === 3) yay({ tur: 'oyun-bitti', zaman: Date.now(), oyuncu: kim, ok: 3 }); }, [yay]);
  const bitirdi = useCallback((ok: 1 | 2 | 3) => { const b = dRef.current.bekleyen; if (b && ok >= b.enAz) yay({ tur: 'oyun-bitti', zaman: Date.now(), oyuncu: b.oyuncu, ok }); }, [yay]);
  const geri = useCallback(() => { if (kayitRef.current.d === 'suruyor' || kayitRef.current.d === 'oldu') return; setUyari(''); girisYaz(''); yay({ tur: 'duzeltme', zaman: Date.now() }); }, [yay]);
  const rakamBas = useCallback((r: string) => {
    const m = dRef.current; if (m.kazanan) return; if (m.bekleyen) { const o = Number(r); if (o >= 1 && o <= 3) bitirdi(o as 1 | 2 | 3); return; }
    sahneKoy((g) => g.filter((x) => x.tur === 'mac')); setUyari(''); const y = girisRef.current === '0' ? r : girisRef.current + r, n = Number(y); if (y.length === 3 || n > 18 || y === '0') gir(n); else girisYaz(y);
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
  const aktifDuello = d.firsatlar.find((f) => f.t === 'duello' && f.o === oynNo - 1) as { a: string; b: string } | undefined, ortadaki = oneri?.firsat.t === 'duello' ? oneri.firsat : aktifDuello;
  useEffect(() => { const g = gezgin.current; if (!g) return; g.kur(duraklar(oyun.durum, ortadaki ? [{ id: ortadaki.a, not: 'Anlık düelloda' }, { id: ortadaki.b, not: 'Anlık düelloda' }] : [])); if (ortadaki) g.git(ortadaki.a); }, [oyun.durum, ortadaki?.a, ortadaki?.b, S]); // eslint-disable-line react-hooks/exhaustive-deps
  // 180'de ve maç sonunda şehir de kutlar
  useEffect(() => { if (!S || !ilkSahne || az || (ilkSahne.tur !== 'yuzseksen' && ilkSahne.tur !== 'mac' && ilkSahne.tur !== 'bitis')) return; const r = ilkSahne.kim === 'ferhat' ? 1 : 2, k = S.kamera.su, n = ilkSahne.tur === 'bitis' ? 2 : 5, z = Array.from({ length: n }, (_, i) => window.setTimeout(() => { const a = k.az + Math.PI + (i - (n - 1) / 2) * 0.5, m = k.uz * (0.1 + (i % 3) * 0.22); S.senlikYap(k.x + Math.sin(a) * m, k.z + Math.cos(a) * m, r, Math.min(420, k.uz * 0.3)); }, 150 + i * 480)); S.kutla(ilkSahne.tur === 'yuzseksen' ? 5 : 3.5); return () => z.forEach(clearTimeout); }, [S, ilkSahne, az]);

  // —— kayıt: bir kez, onayla
  const kaydet = useCallback(async (dokumsuz = false) => {
    const m = dRef.current, k = macKaydi(m); if (!k || kayitRef.current.d === 'suruyor' || kayitRef.current.d === 'oldu') return; if (ayar.kaynak === 'sim' && !deneme) return;
    setKayit({ d: 'suruyor' }); kayitRef.current = { d: 'suruyor' };
    try {
      const varMi = async () => { const c = await kopru.istek('dart-durum', {}); return !('degismedi' in c) && c.maclar.some((x) => an(x.baslangic) === an(k.baslangic) && x.oyuncu1 === k.oyuncu1); };
      if (!(await varMi())) {
        if (!dokumsuz && kopru.yetenek('istanbul')) await kopru.istek('istanbul-hamle', { tur: 'dokum', baslangic: k.baslangic, veri: dokumYap(m) });
        try { await kopru.istek('dart-mac', { ...k, oyunUcreti: ayar.ucret }); } catch (e) { if (!(await varMi().catch(() => false))) throw e; }
      }
      yerelBellek.yaz(MAC_YEREL, null); kayitRef.current = { d: 'oldu' }; setKayit({ d: 'oldu' }); ses.current?.tamam(); await oyunRef.current.yenile(); setTimeout(onKaydedildi, 1100);
    } catch (e) { const h = { d: 'hata' as const, m: (e as Error).message || 'Kaydedilemedi.' }; kayitRef.current = h; setKayit(h); }
  }, [ayar, deneme, onKaydedildi]);
  const cik = (birak: boolean) => { if (birak) { yerelBellek.yaz(MAC_YEREL, null); if (d.skor[1] + d.skor[2] > 0 && kopru.yetenek('istanbul')) void kopru.istek('istanbul-hamle', { tur: 'mac-birakildi', baslangic: iso(d.baslangic) }).catch(() => null); } onCik(birak); };

  const davetRef = useRef(false); davetRef.current = davetAcik;
  // —— klavye
  const bitti = !!d.kazanan && !sahne.length;
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement)?.tagName === 'INPUT') return; const t = e.key.toLocaleLowerCase('tr-TR'); let is = true;
      if (/^\d$/.test(e.key)) { if (elle) rakamBas(e.key); } else if (e.key === 'Enter') { if (sahneRef.current.length) gec(); else if (girisRef.current) gir(Number(girisRef.current)); else if (dRef.current.kazanan) { if (!e.repeat) void kaydet(); } else is = false; }
      else if (e.key === 'Backspace') { if (elle || dRef.current.kazanan) sil(); } else if (t === 'z') geri(); else if (e.key === ' ') { if (sahneRef.current.length) gec(); else { setKartlar((k) => k.slice(1)); setSonuc(null); } }
      else if (t === 'b' && elle) { const m = dRef.current; if (enAzOk(m.kalan[m.sira])) gir(m.kalan[m.sira]); } else if (t === 'a') kabul(0); else if (t === 'l') kabul(1); else if (t === 'r') setOneri(null); else if (t === 't') tvSec(!tvRef.current); else if (t === 's') sesSec();
      else if (e.key === 'Escape') { if (sahneRef.current.length) gec(); else if (girisRef.current) girisYaz(''); else if (davetRef.current) setDavetAcik(false); else if (tvRef.current) tvSec(false); else setCikSor((v) => !v); } else is = false;
      if (is) { e.preventDefault(); e.stopPropagation(); }
    };
    addEventListener('keydown', f, true); return () => removeEventListener('keydown', f, true);
  }, [elle, rakamBas, gec, gir, sil, geri, kabul, tvSec, sesSec, kaydet]);
  // —— deneme çubuğu
  useEffect(() => { if (!komut) return; if (komut.ad === '180') { const m = dRef.current; if (elle) { if (m.kalan[m.sira] > 181) gir(180); else { zor.current = true; } } else zor.current = true; } else if (komut.ad === 'kart') { const kim = kimdir(dRef.current.sira); setKartlar((k) => [...k, { kim, kart: ORANLAR.sansKartlari.kartlar[Math.floor(Math.random() * 16)].id, no: ++no.current }]); }
    else if (komut.ad === 'firsat') { const o = oyunRef.current.durum, bul = (t: Taraf, g?: number) => Object.keys(o.semtler).find((s) => o.semtler[s].sahip === t && (!g || semtBul(s).grup === g)); const a = bul('ferhat', 5) ?? bul('ferhat'), b = a && (bul('volkan', semtBul(a).grup) ?? bul('volkan')); if (a && b) { ses.current?.firsat(); setOneri({ firsat: { o: Math.max(0, dRef.current.oyunlar.length - 1), t: 'duello', a, b }, kabul: [false, false], son: Date.now() + ORANLAR.firsatlar.beklemeSaniye * 1000 }); } } }, [komut?.no]); // eslint-disable-line react-hooks/exhaustive-deps

  // —— seri ve kira
  const seriler = useMemo(() => dartSerileriHesapla(oyun.seriler, oyun.maclar), [oyun.seriler, oyun.maclar]), suren = dartSurenSeri(seriler), seriSkor = (n: No) => (suren ? (suren.oyuncu1 === d.oyuncular[n - 1] ? suren.skor1 : suren.skor2) : 0), macNo = seriSkor(1) + seriSkor(2) + 1;
  const kira = useMemo(() => [kiraToplami(oyun.durum, kisi[0]), kiraToplami(oyun.durum, kisi[1])], [oyun.durum, kisi[0], kisi[1]]); // eslint-disable-line react-hooks/exhaustive-deps
  const canli = useMemo(() => (bitti ? sonHesap(oyun, d, suren?.id ?? null, iz.sayi) : null), [bitti, oyun, d, suren?.id, iz.sayi]);
  // izleyicilere canlı yayın: her olayda; maç bitince eklenen evle birlikte
  const yazilir = ayar.kaynak !== 'sim' || deneme, davetVar = yazilir && iz.var, yay2 = iz.yay, evi = canli?.olaylar.find((o) => o.tur === 'ev' && o.kim === kisi[(d.kazanan ?? 1) - 1]), evSemt = evi?.tur === 'ev' ? evi.semt : undefined;
  useEffect(() => { if (!davetVar || !iz.davet) return; const y = yayinYap(l, oyun.durum, evSemt); if (y) yay2(y); }, [l, oyun.durum, evSemt, davetVar, iz.davet, yay2]);
  const du = oyun.durum.duello, buyukSahne = ilkSahne?.tur === 'yuzseksen' || ilkSahne?.tur === 'mac' || ilkSahne?.tur === 'bitis' || bitti;

  useEffect(() => { const t = setTimeout(() => S?.boyut(), 0); return () => clearTimeout(t); }, [S, tv, buyukSahne, bitti]);
  const kolon = (n: No) => {
    const t = kimdir(n), sira = d.sira === n && !d.kazanan, i = d.ist[n], y = sira && !d.bekleyen ? bitisYolu(d.kalan[n]) : [], sonT = d.oyunlar.at(-1)?.turlar.filter((x) => x[0] === n).at(-1)?.[1], bekler = d.bekleyen?.oyuncu === n && elle, sa = d.sonAtis?.oyuncu === n ? d.sonAtis : null;
    return (
      <section className={`mc-kisi k${n} ${t}${sira ? ' is-sira' : ''}`} aria-label={`${adi(t)}: ${d.kalan[n]} kaldı`}>
        <i className="mc-cizgi" /><h2><Isaret kim={t} buyuk />{d.oyuncular[n - 1]}{oyun.durum.baskan === t && <Makam />}<RozetSirasi l={rozetler[t]} cok={telefon ? 1 : 3} /></h2>
        <ol className="mc-oyunlar" aria-label={`${d.skor[n]} oyun`}>{Array.from({ length: MAC_HEDEF }, (_, k) => <li key={k} className={k < d.skor[n] ? 'is-dolu' : ''} />)}</ol>
        <div className="mc-kalan"><Rakam n={d.kalan[n]} az={az} /></div>
        <dl className="mc-ist"><div><dt>Son tur</dt><dd key={sa?.no ?? 'x'} className={sa ? `is-yeni${sa.patladi ? ' is-patladi' : ''}` : ''}>{sa?.patladi ? 'Patladı' : sonT ?? '–'}</dd></div><div><dt>Ortalama</dt><dd>{i.ok ? ondalik(ortalama(i)) : '–'}</dd></div></dl>
        <div className="mc-alt">
          {bekler ? <div className="mc-kacinci" role="group" aria-label="Kaçıncı okla bitirdi?"><p>Kaçıncı okla?</p>{([1, 2, 3] as const).map((o) => <button key={o} type="button" disabled={o < d.bekleyen!.enAz} onClick={() => bitirdi(o)}>{o}</button>)}</div>
            : sira && giris ? <p className="mc-yazilan"><b>{giris}</b><span>{(() => { const p = Number(giris), s = turSonucu(d.kalan[n], p); return s === 'patladi' ? 'patlar' : s === 'bitti' ? 'bitirir' : `${d.kalan[n] - p} kalır`; })()}</span></p>
            : sira && uyari ? <p className="mc-uyari" role="alert">{uyari}</p>
            : y.length ? <p className="mc-yol" aria-label="Bitiriş önerisi">{y.map((o, k) => <b key={k}>{okYaz(o)}</b>)}</p>
            : sira ? <p className="mc-sirada">Sıra {adi(t)}’da</p> : sa?.oklar && !elle ? <p className="mc-oklar">{sa.oklar.map((o, k) => <span key={k}>{okYaz(o)}</span>)}</p> : null}
          <p className="mc-kira">Kazanırsa kira <b>{kira[n - 1].toLocaleString('tr-TR')}</b></p>
        </div>
      </section>);
  };
  return (
    <div className={`mc${tv ? ' is-tv' : ''}${elle && !bitti ? ' is-tuslu' : ''}${sakin ? ' is-sakin' : ''}${buyukSahne ? ' is-buyuk' : ''}${telefon ? ' is-telefon' : ''}${az ? ' is-az' : ''}`} lang="tr">
      <div className={`mc-gok${perde ? ' is-kapali' : ''}`} />
      <header className="mc-ust">
        <p className="mc-seri"><b>{suren?.ad ?? 'Yeni seri'}</b><span>{macNo}. maç</span></p>
        {durak && <p className={`mc-yer ${durak.kim ?? ''}`} key={durak.id}><Isaret kim={durak.kim} /><b>{durak.ad}</b><span>{durak.not}</span></p>}
        {du && <p className="mc-duello"><small>Bu maçta ortada</small><b>{semtBul(du.konan).ad}</b><i>–</i><b>{semtBul(du.istenen).ad}</b></p>}
      </header>
      <main className="mc-tahta">
        {kolon(1)}
        <section className="mc-orta" aria-label={`Oyunlar ${d.skor[1]}-${d.skor[2]}`}><p>Oyun</p><strong><span key={`a${d.skor[1]}`}>{d.skor[1]}</span><i>–</i><span key={`b${d.skor[2]}`}>{d.skor[2]}</span></strong><p className="mc-serisk">Seri <b>{seriSkor(1)}–{seriSkor(2)}</b></p>{davetVar && iz.davet && <Tribun sayi={iz.sayi} />}</section>
        {kolon(2)}
      </main>
      {elle && !bitti && <footer className="mc-tuslar">
        <div>{HIZLI.map((p) => <button key={p} type="button" onClick={() => gir(p)}>{p}</button>)}<button type="button" className="is-soz" onClick={() => gir(0)}>Boş</button>{enAzOk(d.kalan[d.sira]) > 0 && !d.bekleyen && <button type="button" className="is-soz is-ana" onClick={() => gir(d.kalan[d.sira])}>Bitirdi</button>}</div>
        <div>{['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map((r) => <button key={r} type="button" className="is-rakam" onClick={() => rakamBas(r)}>{r}</button>)}<button type="button" className="is-soz is-ana" disabled={!giris} onClick={() => gir(Number(giris))}>Gir</button><button type="button" className="is-soz" onClick={sil}>{giris ? 'Sil' : 'Geri al'}</button></div>
      </footer>}
      <nav className="mc-arac" aria-label="Maç araçları">
        {ayar.kaynak === 'sim' && <span className="mc-hiz">Simülatör{[1, 3, 8].map((h) => <button key={h} type="button" aria-pressed={hiz === h} onClick={() => { hizRef.current = h; setHiz(h); }}>{h}×</button>)}</span>}
        {davetVar && <button type="button" aria-pressed={davetAcik} onClick={() => setDavetAcik((v) => !v)}>{iz.davet ? 'İzleyiciler' : 'İzleyici davet et'}</button>}
        <button type="button" aria-pressed={sesAcik} onClick={sesSec} title="S">{sesAcik ? 'Ses açık' : 'Ses kapalı'}</button>
        <button type="button" aria-pressed={tv} onClick={() => tvSec(!tv)} title="T">{tv ? 'Televizyon modundan çık' : 'Televizyon modu'}</button>
        <button type="button" onClick={() => setCikSor(true)} title="Esc">Çık</button>
      </nav>
      {oneri && <FirsatKarti o={oneri} d={d} kisi={kisi} onKabul={kabul} onRet={() => setOneri(null)} />}
      {kartSu && !bitti && <div className="mc-kart-yeri" key={kartSu.no}><KartYuzu kart={kartBul(kartSu.kart)} kim={kartSu.kim} /></div>}
      {sonuc && !ilkSahne && !kartSu && !bitti && <SonucSeridi {...sonuc} key={sonuc.no} />}
      <KutlamaKatmani g={ilkSahne ?? null} az={az} onGec={gec} />
      {bitti && <SonEkran d={d} kisi={kisi} canli={canli} kayit={kayit} yazilir={yazilir} deneme={deneme} izleyen={<TaraftarAdlari adlar={iz.adlar} kazanan={kisi[d.kazanan! - 1]} />} onKaydet={() => void kaydet()} onDokumsuz={() => void kaydet(true)} onGeri={geri} onCik={() => cik(true)} />}
      {davetAcik && davetVar && !bitti && <div className="mc-sor" role="dialog" aria-label="İzleyiciler" onClick={(e) => { if (e.target === e.currentTarget) setDavetAcik(false); }}><div className="is-davet"><h3>İzleyiciler</h3><IzleyiciDavet iz={iz} kilit={d.skor[1] + d.skor[2] > 0} /><button type="button" onClick={() => setDavetAcik(false)}>Maça dön</button></div></div>}
      {cikSor && !bitti && <div className="mc-sor" role="alertdialog" aria-label="Maçtan çık"><div><h3>Maç sürüyor</h3><p>Skor bu cihazda saklanır, sonra kaldığın yerden sürdürebilirsin.</p><button type="button" className="is-ana" autoFocus onClick={() => setCikSor(false)}>Maça dön</button><button type="button" onClick={() => cik(false)}>Haritaya dön, maç kalsın</button><button type="button" className="is-tehlike" onClick={() => cik(true)}>Maçı bırak, kaydetme</button></div></div>}
    </div>
  );
}
/** "T20" → "T20", "BULL" → "Bull" */
const okYaz = (o: string) => (o === 'BULL' ? 'Bull' : o);

/** Maç kaydedilirse olacaklar: gerçek kurallarla, varsayılan kayıt eklenerek */
export type SonHesap = { olaylar: Olay[]; durum: Durum; yeniRozet: { kim: Taraf; id: RozetId }[] };
function sonHesap(oyun: Oyun, d: MacDurumu, seriId: string | null, izleyici: Sayi): SonHesap | null {
  const k = macKaydi(d); if (!k) return null; const id = 'canli', simdi = iso(Math.max(Date.now(), d.bitis));
  const girdi = { ...oyun.girdi, maclar: [...oyun.girdi.maclar, { ...k, id, seriId, kazanan: d.oyuncular[d.kazanan! - 1], silindi: false }], hamleler: [...oyun.girdi.hamleler, { id: 1e9, tur: 'dokum' as const, kim: 'ferhat' as const, zaman: simdi, baslangic: k.baslangic, veri: { ...dokumYap(d), ...(izleyici.ferhat + izleyici.volkan ? { i: izleyici } : {}) } }] }, durum = hesapla(girdi), a = rozetleriHesapla(oyun.girdi, oyun.durum), b = rozetleriHesapla(girdi as typeof oyun.girdi, durum);
  return { yeniRozet: (['ferhat', 'volkan'] as Taraf[]).flatMap((kim) => ROZETLER.filter((_, i) => b[kim][i].zaman && !a[kim][i].zaman).map((r) => ({ kim, id: r.id }))), olaylar: durum.olaylar.filter((o) => 'macId' in o && o.macId === id), durum };
}

function FirsatKarti({ o, d, kisi, onKabul, onRet }: { o: Oneri & { kabul: [boolean, boolean]; son: number }; d: MacDurumu; kisi: [Taraf, Taraf]; onKabul: (i: 0 | 1) => void; onRet: () => void }) {
  const f = o.firsat, sn = Math.max(0, (o.son - Date.now()) / 1000), g = o.geride ? adi(kisi[o.geride - 1]) : '';
  return (
    <div className="mc-firsat" role="dialog" aria-label={f.t === 'duello' ? 'Anlık düello' : 'Kira riski'}>
      <i className="mc-sayac" style={{ animationDuration: `${ORANLAR.firsatlar.beklemeSaniye}s`, animationDelay: `${sn - ORANLAR.firsatlar.beklemeSaniye}s` }} />
      {f.t === 'duello' ? <><h3>Anlık düello</h3><p className="mc-karsilik"><span className="ferhat"><Isaret kim="ferhat" buyuk /><b>{semtBul(f.a).ad}</b><small>1 otel</small></span><span className="volkan"><Isaret kim="volkan" buyuk /><b>{semtBul(f.b).ad}</b><small>1 otel</small></span></p><p>{d.skor[1]}–{d.skor[2]}. Sıradaki oyunu alan iki oteli de alır.</p></>
        : <><h3>Kira riski</h3><p className="mc-karsilik is-kira"><span><b>½</b><small>{g} bu oyunu alırsa</small></span><span><b>1½</b><small>{g} kaybederse</small></span></p><p>Bu maçta ödeyeceği kira yarıya iner ya da bir buçuk katına çıkar.</p></>}
      <div className="mc-onaylar">{([0, 1] as const).map((i) => <button key={i} type="button" className={`${kisi[i]}${o.kabul[i] ? ' is-tamam' : ''}`} disabled={o.kabul[i]} onClick={() => onKabul(i)}>{o.kabul[i] ? `${adi(kisi[i])} kabul etti` : `${adi(kisi[i])} kabul`}<kbd>{i ? 'L' : 'A'}</kbd></button>)}<button type="button" className="mc-ret" onClick={onRet}>Geç<kbd>R</kbd></button></div>
    </div>);
}
