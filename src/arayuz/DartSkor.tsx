

/**
 * Dart skor programı (Ortak Köşe · Dart Adası; elle giriş). Dart tahtasına tıklanınca açılır.
 * Yapı: OYUN (el) → MAÇ → ana skor tablosu. Bir maçın her oyununu alan oyuncunun düğmesine basılır (1–0, 2–1 …);
 * 5 oyuna ilk ulaşan maçı kazanır, maç kendiliğinden biter ve birkaç saniye sonra kendiliğinden kaydedilir.
 * Ana ekran: en üstte büyük ana skor tablosu (kazanılan MAÇ sayısı), altında her maç ayrı kart (ızgara; tıklanınca
 * oyun oyun döküm), en altta netleştirilmiş borç özeti. Bir oyunun değeri (TL) her maçta elle girilir;
 * tutar = (oyun farkı) × bir oyunun değeri; kaybeden kazanana öder. Veri ortak alanda (Volkan ve Ferhat aynı tabloyu görür).
 * Maçlar silinemez; yalnızca "Ödendi" tiki değişir (ödeme tarihi kaydedilir).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  DART_HEDEF, DART_OYUNCU_AD_AZAMI, DART_UCRET_AZAMI, dartBorclar, dartGenelTablo, dartSayac, dartSure, dartTutar, tl,
  type DartDurumDTO, type DartMacDTO, type DartSatir,
} from '../ortak/dart';
import { kopru, yerelBellek } from '../kopru';

const YEREL = 'fp-ortak-dart-mac';
const TZ = 'Europe/Istanbul';
const tarih = (iso: string) => new Date(iso).toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: TZ });
const saat = (iso: string | number) => new Date(iso).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: TZ });

/** Süren maç (tarayıcıda saklanır): gecmis = oyun oyun döküm (1 = o1, 2 = o2); ucret = bir oyunun değeri (elle, TL) */
type Mac = { o1: string; o2: string; s1: number; s2: number; gecmis: (1 | 2)[]; baslangic: number | null; bitisSaati: string; bitti: number | null; ucret: string };
const BOS_MAC: Mac = { o1: '', o2: '', s1: 0, s2: 0, gecmis: [], baslangic: null, bitisSaati: '', bitti: null, ucret: '' };
/** Maç 5'e ulaşınca sonuç bu kadar sonra kendiliğinden kaydedilir (yanlış basıldıysa "Geri al" için süre) */
const OTOMATIK_KAYIT_MS = 5000;
/** "1500" → 1500; boş/geçersizse null */
const ucretSayi = (u: string) => { const n = /^\d{1,7}$/.test(u.trim()) ? Number(u.trim()) : NaN; return n >= 1 && n <= DART_UCRET_AZAMI ? n : null; };

/** "HH:MM" bitiş saatini başlangıçtan sonraki ilk o saate çevirir (gece yarısını geçebilir) */
function planlananBitis(m: Mac): number | null {
  if (!m.baslangic || !/^\d{2}:\d{2}$/.test(m.bitisSaati)) return null;
  const [h, d] = m.bitisSaati.split(':').map(Number);
  // İstanbul saatiyle (UTC+3, yaz saati yok)
  const bas = new Date(m.baslangic), ist = new Date(bas.getTime() + 3 * 3600_000);
  let t = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate(), h, d) - 3 * 3600_000;
  if (t <= m.baslangic) t += 24 * 3600_000;
  return t;
}

type Onay = { metin: string; evet: string; tamam: () => void } | null;

export function DartSkor({ onKapat, onKaydedildi }: { onKapat: () => void; onKaydedildi?: () => void }) {
  const [durum, setDurum] = useState<DartDurumDTO | null>(null);
  const [hata, setHata] = useState('');
  const [ekran, setEkran] = useState<'ana' | 'yeni'>('ana');
  const [dokumId, setDokumId] = useState<string | null>(null);
  const [onay, setOnay] = useState<Onay>(null);
  const surum = useRef('');

  const yenile = useCallback(async () => {
    try {
      const d = await kopru.istek('dart-durum', surum.current ? { surum: surum.current } : {});
      setHata('');
      surum.current = d.surum;
      if (!('degismedi' in d)) setDurum(d);
    } catch (e) { setHata((e as Error).message || 'Dart tablosu alınamadı.'); }
  }, []);
  // Açıkken 3 sn'de bir (Ferhat'ın girdiği maçlar ve ödemeler de görünsün); sekme gizliyken istek yok
  useEffect(() => {
    void yenile();
    const id = setInterval(() => { if (document.visibilityState === 'visible') void yenile(); }, 3000);
    return () => clearInterval(id);
  }, [yenile]);
  // Yarım kalmış maç varsa doğrudan maç ekranı
  useEffect(() => { try { const m = JSON.parse(yerelBellek.oku(YEREL) ?? 'null') as Mac | null; if (m?.baslangic) setEkran('yeni'); } catch { /* yok */ } }, []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key !== 'Escape' || onay || ekran !== 'ana') return; if (dokumId) setDokumId(null); else onKapat(); };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, [onKapat, onay, ekran, dokumId]);
  const dokumMac = dokumId ? durum?.maclar.find((x) => x.id === dokumId) ?? null : null;

  // Sahnenin düğmeleri (2B/3B, tam ekran) üstüne binmesin diye pencere doğrudan <body>ye (tam ekrandaysa tam ekran öğesine) çizilir
  return createPortal(
    <div className="dk-perde" role="dialog" aria-modal="true" aria-label="Dart skor programı">
      <div className="dk-kutu">
        {ekran === 'ana' && dokumMac
          ? <Dokum m={dokumMac} onGeri={() => setDokumId(null)} />
          : ekran === 'ana'
          ? <AnaEkran durum={durum} hata={hata} onYeni={() => setEkran('yeni')} onKapat={onKapat} onAc={setDokumId} yenile={() => { surum.current = ''; void yenile(); }} setDurum={setDurum} setOnay={setOnay} onDegisti={onKaydedildi} />
          : <YeniMac oyuncular={durum?.oyuncular ?? []} setOnay={setOnay}
              onCik={() => { setEkran('ana'); }}
              onKaydedildi={() => { setEkran('ana'); surum.current = ''; void yenile(); onKaydedildi?.(); }}
              oyuncuEklendi={() => { surum.current = ''; void yenile(); }} />}
      </div>
      {onay && (
        <div className="dk-onay" role="alertdialog" aria-modal="true">
          <div>
            <p>{onay.metin}</p>
            <div className="dk-satir">
              <button type="button" className="dk-dugme" onClick={() => setOnay(null)}>Vazgeç</button>
              <button type="button" className="dk-dugme dk-tehlike" onClick={() => { const f = onay.tamam; setOnay(null); f(); }}>{onay.evet}</button>
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}

function AnaEkran({ durum, hata, onYeni, onKapat, onAc, yenile, setDurum, setOnay, onDegisti }: {
  durum: DartDurumDTO | null; hata: string; onYeni: () => void; onKapat: () => void; onAc: (id: string) => void; yenile: () => void;
  setDurum: (f: (d: DartDurumDTO | null) => DartDurumDTO | null) => void; setOnay: (o: Onay) => void; onDegisti?: () => void;
}) {
  const tum = useMemo(() => durum?.maclar ?? [], [durum]);
  // Silinen maçlar skor tablosuna, borçlara ve lidere girmez; altta "Silinenler"de durur, geri alınabilir
  const maclar = useMemo(() => tum.filter((m) => !m.silindi), [tum]);
  const silinenler = useMemo(() => tum.filter((m) => m.silindi), [tum]);
  const [silinenAcik, setSilinenAcik] = useState(false);
  const tablo = useMemo(() => dartGenelTablo(maclar), [maclar]);
  const borclar = useMemo(() => dartBorclar(maclar), [maclar]);
  const [bekleyen, setBekleyen] = useState<string | null>(null);
  const [islemHata, setIslemHata] = useState('');
  const odendi = async (m: DartMacDTO, v: boolean) => {
    setBekleyen(m.id); setIslemHata('');
    setDurum((d) => d && { ...d, maclar: d.maclar.map((x) => (x.id === m.id ? { ...x, odendi: v, odemeTarihi: v ? new Date().toISOString() : null } : x)) });
    await kopru.istek('dart-odendi', { id: m.id, odendi: v }).catch((e: Error) => setIslemHata(e.message || 'Kaydedilemedi.'));
    setBekleyen(null); yenile();
  };
  const sil = async (m: DartMacDTO, v: boolean) => {
    setBekleyen(m.id); setIslemHata('');
    setDurum((d) => d && { ...d, maclar: d.maclar.map((x) => (x.id === m.id ? { ...x, silindi: v } : x)) });
    await kopru.istek('dart-sil', { id: m.id, silindi: v }).catch((e: Error) => setIslemHata(e.message || 'Kaydedilemedi.'));
    setBekleyen(null); yenile(); onDegisti?.(); // lider tabelası da hemen düzelsin
  };
  const silSor = (m: DartMacDTO) => setOnay({
    metin: `Bu maçı silmek istediğine emin misin? (${m.no}. Maç · ${m.oyuncu1} ${m.skor1}–${m.skor2} ${m.oyuncu2} · ${tl(m.tutar)}) Silinen maç skor tablosundan ve borçlardan çıkar; "Silinenler"den geri alınabilir.`,
    evet: 'Sil', tamam: () => void sil(m, true),
  });
  return (
    <>
      <header className="dk-baslik">
        <h2>🎯 Dart Skor Tablosu</h2>
        <div className="dk-satir">
          <button type="button" className="dk-dugme dk-ana" onClick={onYeni}>Yeni maç başlat</button>
          <button type="button" className="dk-dugme" onClick={onKapat}>Kapat</button>
        </div>
      </header>
      {hata && <p className="dk-uyari" role="alert">{hata}</p>}
      {islemHata && <p className="dk-uyari" role="alert">{islemHata}</p>}

      <Skorbord tablo={tablo} yukleniyor={!durum && !hata} />

      <section className="dk-bolum">
        <h3>Maçlar <small>(karta tıkla: oyun oyun döküm)</small></h3>
        {maclar.length === 0 ? <p className="dk-bos">{durum ? 'Henüz maç oynanmadı. "Yeni maç başlat" ile ilkini gir.' : hata ? '—' : 'Yükleniyor…'}</p> : (
          <ul className="dk-kartlar">
            {maclar.map((m) => {
              const k1 = m.skor1 > m.skor2;
              return (
                <li key={m.id} className={'dk-kart' + (m.odendi ? ' is-odendi' : '')}>
                  <button type="button" className="dk-kart-ac" onClick={() => onAc(m.id)} aria-label={`${m.no}. Maç: oyun oyun dökümü aç`}>
                    <span className="dk-kart-ust"><b className="dk-no">{m.no}. Maç</b><span>{tarih(m.baslangic)}</span></span>
                    <span className="dk-kart-kazanan">🏆 {m.kazanan}</span>
                    <span className="dk-kart-skor">
                      <span className={k1 ? 'dk-kazanan-ad' : ''}>{m.oyuncu1}</span>
                      <b>{m.skor1}–{m.skor2}</b>
                      <span className={!k1 ? 'dk-kazanan-ad' : ''}>{m.oyuncu2}</span>
                    </span>
                    <span className="dk-kart-bilgi">{saat(m.baslangic)}–{saat(m.bitis)} · {dartSure(m.sureSn)}</span>
                    <span className="dk-kart-bilgi">1 oyun = {tl(m.oyunUcreti)} · fark {Math.abs(m.skor1 - m.skor2)}</span>
                    <span className="dk-odeme">{m.kaybeden} → {m.kazanan}: <b>{tl(m.tutar)}</b></span>
                  </button>
                  <div className="dk-kart-alt">
                    <label className="dk-tik">
                      <input type="checkbox" checked={m.odendi} disabled={bekleyen === m.id} onChange={(e) => void odendi(m, e.target.checked)} />
                      Ödendi{m.odendi && m.odemeTarihi ? <small> · {tarih(m.odemeTarihi)} {saat(m.odemeTarihi)}</small> : null}
                    </label>
                    <button type="button" className="dk-dugme dk-kucuk dk-sil" disabled={bekleyen === m.id} onClick={() => silSor(m)}>Sil</button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {silinenler.length > 0 && (
        <section className="dk-bolum dk-silinenler">
          <button type="button" className="dk-silinen-ac" aria-expanded={silinenAcik} onClick={() => setSilinenAcik((a) => !a)}>
            {silinenAcik ? '▾' : '▸'} Silinenler ({silinenler.length})
          </button>
          {silinenAcik && (
            <ul>
              {silinenler.map((m) => (
                <li key={m.id}>
                  <span>{tarih(m.baslangic)} · {m.oyuncu1} <b>{m.skor1}–{m.skor2}</b> {m.oyuncu2} · {tl(m.tutar)}
                    <small> · {m.silen ?? '—'} sildi{m.silmeZamani ? ` (${tarih(m.silmeZamani)} ${saat(m.silmeZamani)})` : ''}</small></span>
                  <button type="button" className="dk-dugme dk-kucuk" disabled={bekleyen === m.id} onClick={() => void sil(m, false)}>Geri al</button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section className="dk-bolum dk-borc">
        <h3>Toplam borç (ödenmemiş maçlar, netleştirilmiş)</h3>
        {borclar.length === 0 ? <p className="dk-bos">{maclar.length ? 'Ödenmemiş borç yok.' : '—'}</p> : (
          <ul>{borclar.map((b) => <li key={b.borclu + b.alacakli}><b>{b.borclu}</b> → <b>{b.alacakli}</b>: <span className="dk-tutar">{tl(b.tutar)}</span></li>)}</ul>
        )}
      </section>
    </>
  );
}

/** Ana skor tablosu: kazanılan MAÇ sayısı (iki oyuncuysa "Volkan 1 – 0 Ferhat"; daha çoksa her oyuncu ayrı kutu) */
function Skorbord({ tablo, yukleniyor }: { tablo: DartSatir[]; yukleniyor: boolean }) {
  const enCok = tablo.reduce((a, s) => Math.max(a, s.kazandi), 0);
  const taraf = (s: DartSatir) => {
    const net = s.kazanc - s.kayip;
    return (
      <div key={s.ad} className={'dk-sb-taraf' + (enCok > 0 && s.kazandi === enCok ? ' is-lider' : '')}>
        <span className="dk-sb-ad">{enCok > 0 && s.kazandi === enCok ? '👑 ' : ''}{s.ad}</span>
        <b className="dk-sb-sayi">{s.kazandi}</b>
        <small>{s.kaybetti} maç kaybetti · <span className={net >= 0 ? 'dk-arti' : 'dk-eksi'}>net {net > 0 ? '+' : ''}{tl(net)}</span></small>
      </div>
    );
  };
  return (
    <section className="dk-skorbord" aria-label="Ana skor tablosu (kazanılan maç sayısı)">
      <h3>Skor tablosu <small>(kazanılan maç)</small></h3>
      {tablo.length === 0
        ? <p className="dk-sb-bos">{yukleniyor ? 'Yükleniyor…' : <>Henüz maç yok <b>0 – 0</b></>}</p>
        : tablo.length === 2
        ? <div className="dk-sb-ikili">{taraf(tablo[0])}<b className="dk-sb-tire">–</b>{taraf(tablo[1])}</div>
        : <div className="dk-sb-izgara">{tablo.map(taraf)}</div>}
    </section>
  );
}

/** Bir maçın oyun oyun dökümü: hangi oyunu kim aldı, skor nasıl ilerledi */
function Dokum({ m, onGeri }: { m: DartMacDTO; onGeri: () => void }) {
  let a = 0, b = 0;
  const satirlar = m.oyunlar.map((k, i) => { if (k === 1) a++; else b++; return { no: i + 1, ad: k === 1 ? m.oyuncu1 : m.oyuncu2, a, b }; });
  return (
    <>
      <header className="dk-baslik">
        <h2>🎯 {m.no}. Maç · oyun oyun</h2>
        <button type="button" className="dk-dugme" onClick={onGeri}>← Maçlara dön</button>
      </header>
      <div className="dk-dokum-ozet">
        <span className="dk-kart-skor dk-buyuk-skor">
          <span className={m.skor1 > m.skor2 ? 'dk-kazanan-ad' : ''}>{m.oyuncu1}</span><b>{m.skor1}–{m.skor2}</b><span className={m.skor2 > m.skor1 ? 'dk-kazanan-ad' : ''}>{m.oyuncu2}</span>
        </span>
        <span>🏆 <b>{m.kazanan}</b> kazandı · {tarih(m.baslangic)} {saat(m.baslangic)}–{saat(m.bitis)} · {dartSure(m.sureSn)}</span>
        <span>1 oyun = {tl(m.oyunUcreti)} · <b className="dk-tutar">{m.kaybeden} → {m.kazanan}: {tl(m.tutar)}</b> · {m.odendi ? `Ödendi${m.odemeTarihi ? ` (${tarih(m.odemeTarihi)})` : ''}` : 'Ödenmedi'}</span>
      </div>
      {satirlar.length === 0 ? <p className="dk-bos">Bu maçın oyun dökümü yok.</p> : (
        <ol className="dk-dokum">
          {satirlar.map((s) => (
            <li key={s.no}>
              <span className="dk-dokum-no">{s.no}. oyun</span>
              <span><b>{s.ad}</b> aldı</span>
              <span className="dk-dokum-skor">{m.oyuncu1} {s.a}–{s.b} {m.oyuncu2}</span>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}

function YeniMac({ oyuncular, setOnay, onCik, onKaydedildi, oyuncuEklendi }: {
  oyuncular: string[]; setOnay: (o: Onay) => void; onCik: () => void; onKaydedildi: () => void; oyuncuEklendi: () => void;
}) {
  const [m, setM] = useState<Mac>(() => { try { return { ...BOS_MAC, ...(JSON.parse(yerelBellek.oku(YEREL) ?? 'null') ?? {}) }; } catch { return BOS_MAC; } });
  const [simdi, setSimdi] = useState(() => Date.now());
  const [yeniAd, setYeniAd] = useState('');
  const [mesaj, setMesaj] = useState('');
  const [kaydediliyor, setKaydediliyor] = useState(false);
  const kayitSuruyor = useRef(false);
  const [alarm, setAlarm] = useState(false);
  const alarmSustu = useRef(false);
  const ses = useRef<AudioContext | null>(null);
  // Yarım kalan maç tarayıcıda saklanır (sayfa yenilense de kaybolmaz)
  useEffect(() => { yerelBellek.yaz(YEREL, JSON.stringify(m)); }, [m]);
  useEffect(() => { const id = setInterval(() => setSimdi(Date.now()), 250); return () => clearInterval(id); }, []);

  const plan = planlananBitis(m);
  const bitis = m.bitti ?? simdi;
  const gecen = m.baslangic ? bitis - m.baslangic : 0;
  const kalan = plan && !m.bitti ? plan - simdi : null;
  const lider = m.s1 === m.s2 ? null : m.s1 > m.s2 ? { k: m.o1, y: m.o2 } : { k: m.o2, y: m.o1 };
  const ucret = ucretSayi(m.ucret);
  const tutar = ucret ? dartTutar(m.s1, m.s2, ucret) : null;

  // Bitiş saati gelince alarm (sessize alınana ya da 60 sn geçene kadar her saniye bip)
  useEffect(() => {
    if (kalan === null || kalan > 0 || alarmSustu.current || m.bitti) return;
    setAlarm(true);
  }, [kalan, m.bitti]);
  useEffect(() => {
    if (!alarm) return;
    const bip = () => {
      try {
        const c = ses.current ?? (ses.current = new AudioContext());
        void c.resume();
        [0, 0.22, 0.44].forEach((t) => {
          const o = c.createOscillator(), g = c.createGain();
          o.type = 'square'; o.frequency.value = 880; g.gain.setValueAtTime(0.0001, c.currentTime + t);
          g.gain.exponentialRampToValueAtTime(0.25, c.currentTime + t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + t + 0.18);
          o.connect(g).connect(c.destination); o.start(c.currentTime + t); o.stop(c.currentTime + t + 0.2);
        });
      } catch { /* ses yok */ }
    };
    bip();
    const id = setInterval(bip, 1000), son = setTimeout(() => setAlarm(false), 60_000);
    return () => { clearInterval(id); clearTimeout(son); };
  }, [alarm]);
  const sustur = () => { alarmSustu.current = true; setAlarm(false); };

  const sec = (ad: string) => {
    if (m.baslangic) return;
    setM((x) => (x.o1 === ad ? { ...x, o1: x.o2, o2: '' } : x.o2 === ad ? { ...x, o2: '' } : !x.o1 ? { ...x, o1: ad } : !x.o2 ? { ...x, o2: ad } : { ...x, o2: ad }));
  };
  const basla = () => {
    if (!m.o1 || !m.o2) { setMesaj('Önce oynayacak iki kişiyi seç.'); return; }
    if (!ucret) { setMesaj('Önce "Bir oyun kaç TL?" kutusuna bir oyunun değerini yaz.'); return; }
    try { ses.current ??= new AudioContext(); void ses.current.resume(); } catch { /* ses yok */ } // Safari: sesi kullanıcı dokunuşunda aç
    alarmSustu.current = false; setMesaj('');
    setM((x) => ({ ...x, baslangic: Date.now() }));
  };
  const oyun = (k: 1 | 2) => setM((x) => {
    if (!x.baslangic || x.bitti) return x;
    const s1 = x.s1 + (k === 1 ? 1 : 0), s2 = x.s2 + (k === 2 ? 1 : 0);
    return { ...x, s1, s2, gecmis: [...x.gecmis, k], bitti: s1 >= DART_HEDEF || s2 >= DART_HEDEF ? Date.now() : null };
  });
  const geriAl = () => setM((x) => {
    const g = x.gecmis.slice(0, -1), son = x.gecmis[x.gecmis.length - 1];
    if (!son) return x;
    return { ...x, gecmis: g, s1: x.s1 - (son === 1 ? 1 : 0), s2: x.s2 - (son === 2 ? 1 : 0), bitti: null };
  });
  const temizle = () => { yerelBellek.yaz(YEREL, null); };
  const oyuncuEkle = async () => {
    const ad = yeniAd.trim().replace(/\s+/g, ' ');
    if (!ad) return;
    if (oyuncular.some((o) => o.toLocaleLowerCase('tr') === ad.toLocaleLowerCase('tr'))) { setMesaj(`${ad} zaten listede.`); return; }
    try { await kopru.istek('dart-oyuncu', { ad }); } catch (e) { setMesaj((e as Error).message || 'Oyuncu eklenemedi.'); return; }
    setYeniAd(''); setMesaj(`${ad} eklendi.`); oyuncuEklendi();
  };
  const kaydet = async () => {
    if (kayitSuruyor.current) return;
    if (!m.baslangic) { setMesaj('Maç başlamadı.'); return; }
    if (!lider) { setMesaj('Berabere maç kaydedilemez; bir oyun daha oynayın.'); return; }
    if (!ucret) { setMesaj('"Bir oyun kaç TL?" kutusu boş ya da geçersiz.'); return; }
    kayitSuruyor.current = true; setKaydediliyor(true); setMesaj('');
    const bitisAni = m.bitti ?? Date.now();
    let hataMetni = '';
    await kopru.istek('dart-mac', { oyuncu1: m.o1, oyuncu2: m.o2, skor1: m.s1, skor2: m.s2, oyunlar: m.gecmis, oyunUcreti: ucret, baslangic: new Date(m.baslangic).toISOString(), bitis: new Date(bitisAni).toISOString(), planlananBitis: plan ? new Date(plan).toISOString() : null })
      .catch((e: Error) => { hataMetni = e.message || 'Kaydedilemedi; tekrar dene.'; });
    kayitSuruyor.current = false; setKaydediliyor(false);
    if (hataMetni) { setMesaj(hataMetni); return; }
    sustur(); temizle(); onKaydedildi();
  };
  // Maç bitince (biri 5'e ulaşınca) sonuç birkaç saniye sonra kendiliğinden kaydedilir; "Geri al" bunu iptal eder
  const kaydetRef = useRef(kaydet);
  kaydetRef.current = kaydet;
  useEffect(() => {
    if (!m.bitti || !ucret) return;
    const id = setTimeout(() => void kaydetRef.current(), Math.max(0, m.bitti + OTOMATIK_KAYIT_MS - Date.now()));
    return () => clearTimeout(id);
  }, [m.bitti, ucret]);
  const otomatikKalan = m.bitti && ucret && !kaydediliyor ? Math.max(0, Math.ceil((m.bitti + OTOMATIK_KAYIT_MS - simdi) / 1000)) : null;

  const liste = oyuncular.length ? oyuncular : [m.o1, m.o2].filter(Boolean);
  return (
    <>
      <header className="dk-baslik">
        <h2>🎯 Yeni maç</h2>
        <div className="dk-satir dk-bas-sat">
          {!m.baslangic
            ? <button type="button" className="dk-dugme dk-ana dk-buyuk" onClick={basla} disabled={!m.o1 || !m.o2 || !ucret}>▶ Başla</button>
            : <span className="dk-rozet">Başladı: {saat(m.baslangic)}{m.bitti ? ` · Bitti: ${saat(m.bitti)}` : ''}</span>}
          <label className="dk-bitis">Bitiş saati
            <input type="time" value={m.bitisSaati} onChange={(e) => { alarmSustu.current = false; setM((x) => ({ ...x, bitisSaati: e.target.value })); }} />
          </label>
        </div>
      </header>

      <section className="dk-bolum">
        <h3>Oyuncular {m.baslangic ? '' : <small>(oynayacak iki kişiyi seç)</small>}</h3>
        <div className="dk-oyuncular">
          {liste.map((o) => (
            <button key={o} type="button" className="dk-oyuncu" aria-pressed={m.o1 === o || m.o2 === o} disabled={!!m.baslangic && m.o1 !== o && m.o2 !== o} onClick={() => sec(o)}>
              {o}{m.o1 === o ? ' · 1' : m.o2 === o ? ' · 2' : ''}
            </button>
          ))}
        </div>
        {!m.baslangic && (
          <div className="dk-satir dk-yeni-oyuncu">
            <input type="text" value={yeniAd} maxLength={DART_OYUNCU_AD_AZAMI} placeholder="Yeni oyuncu adı" onChange={(e) => setYeniAd(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void oyuncuEkle(); }} />
            <button type="button" className="dk-dugme" onClick={() => void oyuncuEkle()} disabled={!yeniAd.trim()}>+ Ekle</button>
          </div>
        )}
      </section>

      <section className="dk-bolum">
        <label className="dk-ucret">
          <span>Bir oyun kaç TL?</span>
          <input type="text" inputMode="numeric" autoComplete="off" value={m.ucret} placeholder="—" maxLength={7} aria-invalid={!!m.ucret && !ucret}
            onChange={(e) => { const v = e.target.value.replace(/[^\d]/g, ''); setM((x) => ({ ...x, ucret: v })); }} />
          <span>TL</span>
          {!m.ucret && <small>Her maçta elle yazılır; tutar = oyun farkı × bu değer.</small>}
          {!!m.ucret && !ucret && <small className="dk-eksi">1 ile {DART_UCRET_AZAMI.toLocaleString('tr-TR')} TL arasında tam sayı yaz.</small>}
        </label>
      </section>

      <section className="dk-sayaclar">
        <div><span>Geçen süre</span><b>{dartSayac(gecen)}</b></div>
        <div className={kalan !== null && kalan <= 0 ? 'is-doldu' : ''}><span>Bitişe kalan</span><b>{kalan === null ? (m.bitti ? 'Bitti' : '—') : kalan > 0 ? dartSayac(kalan) : 'Süre doldu'}</b></div>
      </section>
      {alarm && (
        <div className="dk-alarm" role="alert">⏰ Bitiş saati geldi! <button type="button" className="dk-dugme" onClick={sustur}>Alarmı sustur</button></div>
      )}

      <section className="dk-skorlar">
        {([1, 2] as const).map((k) => {
          const ad = k === 1 ? m.o1 : m.o2, s = k === 1 ? m.s1 : m.s2;
          return (
            <div key={k} className={'dk-taraf' + (m.bitti && lider?.k === ad ? ' is-kazanan' : '')}>
              <span className="dk-ad">{ad || (k === 1 ? '1. oyuncu' : '2. oyuncu')}</span>
              <b className="dk-sayi">{s}</b>
              <button type="button" className="dk-dugme dk-ana" disabled={!m.baslangic || !!m.bitti || !ad} onClick={() => oyun(k)}>Oyunu aldı +1</button>
            </div>
          );
        })}
      </section>
      <div className="dk-satir dk-orta">
        <span className="dk-canli">{m.o1 || '—'} {m.s1}–{m.s2} {m.o2 || '—'} <small>(ilk {DART_HEDEF}'e ulaşan kazanır)</small></span>
        <button type="button" className="dk-dugme" onClick={geriAl} disabled={!m.gecmis.length}>↶ Geri al</button>
      </div>
      {lider && (
        <p className={'dk-sonuc' + (m.bitti ? ' is-bitti' : '')}>
          {m.bitti ? <>🏆 <b>{lider.k}</b> kazandı ({Math.max(m.s1, m.s2)}–{Math.min(m.s1, m.s2)}) · </> : 'Şu anki skora göre: '}
          {tutar !== null
            ? <b>{lider.y} → {lider.k}: {tl(tutar)}</b>
            : <span className="dk-eksi">tutar için "Bir oyun kaç TL?" kutusunu doldur</span>}
        </p>
      )}
      {otomatikKalan !== null && (
        <p className="dk-otomatik" role="status">Maç bitti. Sonuç <b>{otomatikKalan} sn</b> içinde kendiliğinden kaydedilecek; yanlış basıldıysa "Geri al".</p>
      )}
      {mesaj && <p className="dk-uyari" role="status">{mesaj}</p>}

      <div className="dk-alt">
        <div className="dk-satir">
          <button type="button" className="dk-dugme" onClick={() => setOnay({ metin: 'Maç kaydedilmeden kapatılsın mı? Bu maçın skoru ve süresi silinir.', evet: 'Kaydetmeden çık', tamam: () => { sustur(); temizle(); setM(BOS_MAC); onCik(); } })}>Kaydetmeden çık</button>
          <button type="button" className="dk-dugme" disabled={!m.gecmis.length} onClick={() => setOnay({ metin: 'Skor 0–0\'a sıfırlansın mı? Oyuncular ve başlangıç saati korunur.', evet: 'Skoru sıfırla', tamam: () => setM((x) => ({ ...x, s1: 0, s2: 0, gecmis: [], bitti: null })) })}>Skoru sıfırla</button>
        </div>
        <button type="button" className="dk-dugme dk-kaydet" onClick={() => void kaydet()} disabled={kaydediliyor || !m.baslangic || !lider}>{kaydediliyor ? 'Kaydediliyor…' : 'Bu maçı kaydet'}</button>
      </div>
    </>
  );
}
