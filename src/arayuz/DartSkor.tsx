/**
 * Dart skor programı (Ortak Köşe · Dart Adası; elle giriş). Dart tahtasına tıklanınca açılır.
 *
 * Yapı: OYUN → MAÇ → SERİ → ana skor tablosu.
 *  - Maç: her oyunu alan oyuncunun düğmesine basılır; 5 oyuna ilk ulaşan maçı kazanır, maç birkaç saniye sonra
 *    kendiliğinden kaydedilir ve sonuç süren serinin skoruna işlenir (Ferhat 1 – 0 öne geçer).
 *  - Seri: 5 maça ilk ulaşan seriyi kazanır ("Birinci oyun", "İkinci oyun"…). Seri bitince büyük sonuç kartı çıkar,
 *    ana tablo artar, yeni seri 0 – 0 başlar.
 *  - Ana skor tablosu (en üstte, büyük): kazanılan SERİ sayısı; altında süren serinin skoru ve oynanan maçın oyun skoru.
 *  - Para yalnızca seri bitince: (maç farkı) × maç değeri; kaybeden kazanana öder. Maç değeri (varsayılan 2.000 TL)
 *    seri başlarken seçilir, seri boyunca sabittir. Maç kartında para yok: yalnızca oyun skoru, tarih ve süre.
 *  - Biten seriler kart olarak durur (skor, tutar, kim kime, "Ödendi"; tıklanınca maçları). En altta net borç
 *    yalnızca biten ve ödenmemiş serilerden.
 *  - Maç silme ve geri alma: silinen maç seri skorundan da düşer.
 * Veri ortak alanda (Volkan ve Ferhat aynı tabloyu görür); maçın hangi seriye gideceğine ortak alan karar verir.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  DART_HEDEF, DART_MAC_DEGERI, DART_OYUNCU_AD_AZAMI, DART_SERI_HEDEF, DART_UCRET_AZAMI, dartBorclar, dartGenelTablo,
  dartSayac, dartSeriAdi, dartSiradakiNo, dartSure, dartSurenSeri, tl,
  type DartDurumDTO, type DartMacDTO, type DartSatir, type DartSeri,
} from '../ortak/dart';
import { eskiSonuclar, taraf, type EskiKayit } from '../ortak/istanbul/kurallar';
import { dartSerileri, type DefterSeri } from '../istanbul/arayuz/seriler';
import { izDinle, okumali } from '../istanbul/iz';
import { kopru, yerelBellek } from '../kopru';

const YEREL = 'fp-ortak-dart-mac';
/** Bu tarayıcıda sonuç kartı gösterilmiş (ya da açılışta zaten bitmiş) seriler */
const GORULEN = 'fp-ortak-dart-gorulen-seri';
const TZ = 'Europe/Istanbul';
const tarih = (iso: string) => new Date(iso).toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: TZ });
const saat = (iso: string | number) => new Date(iso).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: TZ });

/** Süren maç (tarayıcıda saklanır): gecmis = oyun oyun döküm (1 = o1, 2 = o2); ucret = yeni seri açılırsa maç değeri (TL) */
type Mac = { o1: string; o2: string; s1: number; s2: number; gecmis: (1 | 2)[]; baslangic: number | null; bitisSaati: string; bitti: number | null; ucret: string; kilit?: boolean };
const BOS_MAC: Mac = { o1: '', o2: '', s1: 0, s2: 0, gecmis: [], baslangic: null, bitisSaati: '', bitti: null, ucret: String(DART_MAC_DEGERI) };
/** Maç 5'e ulaşınca sonuç bu kadar sonra kendiliğinden kaydedilir (yanlış basıldıysa "Geri al" için süre) */
const OTOMATIK_KAYIT_MS = 5000;
/** "2000" → 2000; boş/geçersizse null */
const ucretSayi = (u: string) => { const n = /^\d{1,7}$/.test(u.trim()) ? Number(u.trim()) : NaN; return n >= 1 && n <= DART_UCRET_AZAMI ? n : null; };
const yerelMac = (): Mac | null => { try { return JSON.parse(yerelBellek.oku(YEREL) ?? 'null') as Mac | null; } catch { return null; } };
/** "Volkan 3 – 1 Ferhat" (önde olan solda değil, serinin/maçın kendi sırasıyla) */
const skorMetni = (a: string, s1: number, s2: number, b: string) => `${a} ${s1} – ${s2} ${b}`;

/**
 * İstanbul oyununa maçın sürdüğünü bildirir (ilk oyun kaydedilince düello kilidi; kaydetmeden çıkınca kilit kalkar).
 * Yalnız İstanbul'u bilen panelde ve maç Ferhat–Volkan arasındaysa. Dart programını asla etkilemez: sonuç beklenmez, hata yutulur.
 */
function istanbulaBildir(tur: 'ilk-oyun' | 'mac-birakildi', m: Mac) {
  try {
    const a = taraf(m.o1), b = taraf(m.o2);
    if (!m.baslangic || !a || !b || a === b || !kopru.yetenek('istanbul')) return;
    void kopru.istek('istanbul-hamle', { tur, baslangic: new Date(m.baslangic).toISOString() }).catch(() => null);
  } catch { /* İstanbul bildirimi dart programını durdurmaz */ }
}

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
  const [sonuc, setSonuc] = useState<DartSeri | null>(null);
  const surum = useRef(''), okundu = useRef(-Infinity);
  // İstanbul defterine elle girilen eski sonuçlar: süren seri eski skordan başlar (İstanbul yoksa ya da okunamazsa boş kalır)
  const [eski, setEski] = useState<Parameters<typeof eskiSonuclar>[0]>([]), eskiSurum = useRef('');

  const yenile = useCallback(async () => {
    if (kopru.yetenek('istanbul')) void kopru.istek('istanbul-durum', eskiSurum.current ? { surum: eskiSurum.current } : {})
      .then((d) => { eskiSurum.current = d.surum; if (!('degismedi' in d)) setEski(d.hamleler.filter((h) => h.tur.startsWith('eski-'))); }).catch(() => null);
    try {
      const d = await kopru.istek('dart-durum', surum.current ? { surum: surum.current } : {});
      setHata('');
      surum.current = d.surum; okundu.current = Date.now();
      if (!('degismedi' in d)) setDurum(d);
    } catch (e) { setHata((e as Error).message || 'Dart tablosu alınamadı.'); }
  }, []);
  // Açıkken 3 sn'de bir bakılır (Ferhat'ın girdiği maçlar ve ödemeler de görünsün); kayıt değişmediyse tablo yeniden istenmez, sekme gizliyken istek yok
  useEffect(() => {
    void yenile();
    const birak = izDinle(() => void yenile()), id = setInterval(() => { if (document.visibilityState === 'visible') void okumali(okundu.current, Date.now, 2500).then((o) => { if (o) void yenile(); }); }, 3000);
    return () => { birak(); clearInterval(id); };
  }, [yenile]);
  // Yarım kalmış maç varsa doğrudan maç ekranı
  useEffect(() => { if (yerelMac()?.baslangic) setEkran('yeni'); }, []);

  const seriler = useMemo(() => (durum?.seriler ? dartSerileri({ seriler: durum.seriler, maclar: durum.maclar, durum: { eskiler: eskiSonuclar(eski, durum.seriler) as EskiKayit[] } }) : []), [durum, eski]);

  // Seri bitince büyük sonuç kartı (her seri için bir kez; açılışta zaten bitmiş olanlar için gösterilmez)
  useEffect(() => {
    if (!durum?.seriler) return;
    const bitenler = seriler.filter((s) => s.durum === 'bitti');
    let gorulen: string[] | null = null;
    try { gorulen = JSON.parse(yerelBellek.oku(GORULEN) ?? 'null') as string[] | null; } catch { gorulen = null; }
    if (!Array.isArray(gorulen)) { yerelBellek.yaz(GORULEN, JSON.stringify(bitenler.map((s) => s.id).slice(-200))); return; }
    const yeni = bitenler.filter((s) => !gorulen!.includes(s.id));
    if (!yeni.length) return;
    setSonuc(yeni[yeni.length - 1]);
    yerelBellek.yaz(GORULEN, JSON.stringify([...gorulen, ...yeni.map((s) => s.id)].slice(-200)));
  }, [seriler, durum?.seriler]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key !== 'Escape' || onay || sonuc || ekran !== 'ana') return; if (dokumId) setDokumId(null); else onKapat(); };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, [onKapat, onay, sonuc, ekran, dokumId]);
  const dokumMac = dokumId ? durum?.maclar.find((x) => x.id === dokumId) ?? null : null;
  const yenidenOku = () => { surum.current = ''; void yenile(); };

  // Sahnenin düğmeleri üstüne binmesin diye pencere doğrudan <body>ye çizilir
  return createPortal(
    <div className="dk-perde" role="dialog" aria-modal="true" aria-label="Dart skor programı">
      <div className="dk-kutu">
        {ekran === 'ana' && dokumMac
          ? <Dokum m={dokumMac} seri={seriler.find((s) => s.id === dokumMac.seriId) ?? null} onGeri={() => setDokumId(null)} />
          : ekran === 'ana'
          ? <AnaEkran durum={durum} seriler={seriler} hata={hata} onYeni={() => setEkran('yeni')} onKapat={onKapat} onAc={setDokumId} yenile={yenidenOku} setDurum={setDurum} setOnay={setOnay} onDegisti={onKaydedildi} />
          : <YeniMac oyuncular={durum?.oyuncular ?? []} seriler={seriler} seriKurulu={!!durum?.seriler} setOnay={setOnay}
              onCik={() => { setEkran('ana'); }}
              onKaydedildi={() => { setEkran('ana'); yenidenOku(); onKaydedildi?.(); }}
              oyuncuEklendi={yenidenOku} />}
      </div>
      {sonuc && <SonucKarti s={sonuc} onTamam={() => setSonuc(null)} />}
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

/** Seri bitince ekranda büyük sonuç kartı: kazanan, seri skoru, ödenecek tutar */
function SonucKarti({ s, onTamam }: { s: DartSeri; onTamam: () => void }) {
  const ks = s.kazanan === s.oyuncu1 ? s.skor1 : s.skor2, ys = s.kazanan === s.oyuncu1 ? s.skor2 : s.skor1;
  return (
    <div className="dk-onay dk-sonuc-perde" role="alertdialog" aria-modal="true" aria-label="Seri sonucu">
      <div className="dk-sonuc-kart">
        <span className="dk-sonuc-ust">{s.ad} bitti</span>
        <b className="dk-sonuc-kazanan">🏆 {s.kazanan}</b>
        <span className="dk-sonuc-skor">{s.kazanan} <b>{ks} – {ys}</b> {s.kaybeden}</span>
        <span className="dk-sonuc-tutar">{s.kaybeden} → {s.kazanan}: <b>{tl(s.tutar)}</b></span>
        <small>({ks - ys} maç fark × {tl(s.macDegeri)}) · Yeni seri 0 – 0 başlıyor.</small>
        <button type="button" className="dk-dugme dk-ana dk-buyuk" onClick={onTamam} autoFocus>Tamam</button>
      </div>
    </div>
  );
}

function AnaEkran({ durum, seriler, hata, onYeni, onKapat, onAc, yenile, setDurum, setOnay, onDegisti }: {
  durum: DartDurumDTO | null; seriler: DartSeri[]; hata: string; onYeni: () => void; onKapat: () => void; onAc: (id: string) => void; yenile: () => void;
  setDurum: (f: (d: DartDurumDTO | null) => DartDurumDTO | null) => void; setOnay: (o: Onay) => void; onDegisti?: () => void;
}) {
  const tum = useMemo(() => durum?.maclar ?? [], [durum]);
  const silinenler = useMemo(() => tum.filter((m) => m.silindi), [tum]);
  const [silinenAcik, setSilinenAcik] = useState(false);
  const [acikSeri, setAcikSeri] = useState<string | null>(null);
  const suren = dartSurenSeri(seriler);
  const bitenler = useMemo(() => seriler.filter((s) => s.durum !== 'suruyor').reverse(), [seriler]);
  const oyuncular = useMemo(() => [...new Set(seriler.flatMap((s) => [s.oyuncu1, s.oyuncu2]))], [seriler]);
  const tablo = useMemo(() => dartGenelTablo(seriler, oyuncular), [seriler, oyuncular]);
  const borclar = useMemo(() => dartBorclar(seriler), [seriler]);
  const seriAdi = (id: string | null) => seriler.find((s) => s.id === id)?.ad ?? '';
  // Seri tablosu kurulmamışsa (eski ortak alan) maçlar seri olmadan listelenir
  const serisizMaclar = useMemo(() => (durum && !durum.seriler ? tum.filter((m) => !m.silindi) : []), [durum, tum]);
  const [bekleyen, setBekleyen] = useState<string | null>(null);
  const [islemHata, setIslemHata] = useState('');
  const [canli, setCanli] = useState<Mac | null>(() => yerelMac());
  useEffect(() => { const id = setInterval(() => setCanli(yerelMac()), 1000); return () => clearInterval(id); }, []);

  const odendi = async (s: DartSeri, v: boolean) => {
    setBekleyen(s.id); setIslemHata('');
    setDurum((d) => d && { ...d, seriler: d.seriler?.map((x) => (x.id === s.id ? { ...x, odendi: v, odemeTarihi: v ? new Date().toISOString() : null } : x)) ?? d.seriler });
    const e = (s as DefterSeri).eski; // eski skorla başlayan ya da elle girilen seride ödeme İstanbul defterine yazılır
    await (e ? kopru.istek('istanbul-hamle', { tur: 'eski-odendi', hedef: String(e.id), veri: { o: v ? 1 : 0 } }) as Promise<unknown> : kopru.istek('dart-seri-odendi', { id: s.id, odendi: v })).catch((e: Error) => setIslemHata(e.message || 'Kaydedilemedi.'));
    setBekleyen(null); yenile();
  };
  const sil = async (m: DartMacDTO, v: boolean) => {
    setBekleyen(m.id); setIslemHata('');
    setDurum((d) => d && { ...d, maclar: d.maclar.map((x) => (x.id === m.id ? { ...x, silindi: v } : x)) });
    await kopru.istek('dart-sil', { id: m.id, silindi: v }).catch((e: Error) => setIslemHata(e.message || 'Kaydedilemedi.'));
    setBekleyen(null); yenile(); onDegisti?.(); // lider tabelası da hemen düzelsin
  };
  const silSor = (m: DartMacDTO) => setOnay({
    metin: `Bu maçı silmek istediğine emin misin? (${seriAdi(m.seriId)} · ${skorMetni(m.oyuncu1, m.skor1, m.skor2, m.oyuncu2)}) Silinen maç seri skorundan çıkar; "Silinenler"den geri alınabilir.`,
    evet: 'Sil', tamam: () => void sil(m, true),
  });
  const canliVar = !!canli?.baslangic && !!canli.o1 && !!canli.o2;

  return (
    <>
      <header className="dk-baslik">
        <h2>🎯 Dart Skor Tablosu</h2>
        <div className="dk-satir">
          <button type="button" className="dk-dugme dk-ana" onClick={onYeni}>{canliVar ? 'Maça dön' : 'Yeni maç başlat'}</button>
          <button type="button" className="dk-dugme" onClick={onKapat}>Kapat</button>
        </div>
      </header>
      {hata && <p className="dk-uyari" role="alert">{hata}</p>}
      {durum?.seriHata && <p className="dk-uyari" role="alert">{durum.seriHata}</p>}
      {durum && durum.seriler === undefined && <p className="dk-uyari" role="alert">Bu panelin sunucusu dart serilerini henüz göndermiyor; seri skoru ve para görünmez, maç kaydedilemez (panel güncellenmeli: KOPRU.md, dart-seri-odendi).</p>}
      {islemHata && <p className="dk-uyari" role="alert">{islemHata}</p>}

      <section className="dk-skorbord" aria-label="Ana skor tablosu (kazanılan seri sayısı)">
        <h3>Skor tablosu <small>(kazanılan seri)</small></h3>
        <Skorbord tablo={tablo} yukleniyor={!durum && !hata} />
        <div className="dk-sb-alt">
          {suren
            ? <span><b>{suren.ad}</b> (süren seri, ilk {DART_SERI_HEDEF} maç): <b className="dk-sb-seri">{skorMetni(suren.oyuncu1, suren.skor1, suren.skor2, suren.oyuncu2)}</b> · maç değeri {tl(suren.macDegeri)}</span>
            : durum?.seriler ? <span><b>{dartSeriAdi(dartSiradakiNo(seriler))}</b>: 0 – 0 · yeni seri ilk maçla başlar</span> : null}
          {canliVar && <span>Oynanan maç: <b className="dk-sb-mac">{skorMetni(canli!.o1, canli!.s1, canli!.s2, canli!.o2)}</b> <small>(ilk {DART_HEDEF} oyun)</small></span>}
        </div>
      </section>

      {suren && (
        <section className="dk-bolum">
          <h3>{suren.ad} · maçlar <small>(karta tıkla: oyun oyun döküm)</small></h3>
          {suren.maclar.length === 0 ? <p className="dk-bos">Bu seride henüz maç yok.</p> : (
            <ul className="dk-kartlar">
              {[...suren.maclar].reverse().map((m) => <MacKarti key={m.id} m={m} no={suren.maclar.indexOf(m) + 1} bekleyen={bekleyen} onAc={onAc} onSil={silSor} />)}
            </ul>
          )}
        </section>
      )}
      {!suren && durum?.seriler && bitenler.length === 0 && <p className="dk-bos">Henüz maç oynanmadı. "Yeni maç başlat" ile ilkini gir.</p>}

      {serisizMaclar.length > 0 && (
        <section className="dk-bolum">
          <h3>Maçlar</h3>
          <ul className="dk-kartlar">{serisizMaclar.map((m, i) => <MacKarti key={m.id} m={m} no={serisizMaclar.length - i} bekleyen={bekleyen} onAc={onAc} onSil={silSor} />)}</ul>
        </section>
      )}

      {bitenler.length > 0 && (
        <section className="dk-bolum">
          <h3>Biten seriler <small>(karta tıkla: maçları)</small></h3>
          <ul className="dk-seriler">
            {bitenler.map((s) => {
              const acik = acikSeri === s.id, bitti = s.durum === 'bitti';
              const ks = s.kazanan === s.oyuncu1 ? s.skor1 : s.skor2, ys = s.kazanan === s.oyuncu1 ? s.skor2 : s.skor1;
              return (
                <li key={s.id} className={'dk-seri-kart' + (s.odendi ? ' is-odendi' : '') + (bitti ? '' : ' is-yarim')}>
                  <button type="button" className="dk-kart-ac" aria-expanded={acik} onClick={() => setAcikSeri(acik ? null : s.id)}>
                    <span className="dk-kart-ust"><b className="dk-no">{s.ad}</b><span>{s.bitisZamani ? tarih(s.bitisZamani) : ''}</span></span>
                    {bitti ? (
                      <>
                        <span className="dk-kart-kazanan">🏆 {s.kazanan}</span>
                        <span className="dk-kart-skor"><span className="dk-kazanan-ad">{s.kazanan}</span><b>{ks}–{ys}</b><span>{s.kaybeden}</span></span>
                        <span className="dk-odeme">{s.kaybeden} → {s.kazanan}: <b>{tl(s.tutar)}</b></span>
                        <span className="dk-kart-bilgi">{ks - ys} maç fark × {tl(s.macDegeri)}</span>
                      </>
                    ) : (
                      <>
                        <span className="dk-kart-skor"><span>{s.oyuncu1}</span><b>{s.skor1}–{s.skor2}</b><span>{s.oyuncu2}</span></span>
                        <span className="dk-kart-bilgi">Yarıda kaldı (silinen maç nedeniyle 5'e ulaşmıyor); para hesaplanmaz.</span>
                      </>
                    )}
                    <span className="dk-kart-bilgi">{acik ? '▾' : '▸'} {s.maclar.length} maç</span>
                  </button>
                  {acik && (
                    <ol className="dk-seri-maclar">
                      {s.maclar.map((m, i) => (
                        <li key={m.id}>
                          <button type="button" onClick={() => onAc(m.id)}>
                            <span>{i + 1}. maç</span>
                            <b>{skorMetni(m.oyuncu1, m.skor1, m.skor2, m.oyuncu2)}</b>
                            <small>{tarih(m.baslangic)} · {dartSure(m.sureSn)}</small>
                          </button>
                          <button type="button" className="dk-dugme dk-kucuk dk-sil" disabled={bekleyen === m.id} onClick={() => silSor(m)}>Sil</button>
                        </li>
                      ))}
                    </ol>
                  )}
                  {bitti && (
                    <div className="dk-kart-alt">
                      <label className="dk-tik">
                        <input type="checkbox" checked={s.odendi} disabled={bekleyen === s.id} onChange={(e) => void odendi(s, e.target.checked)} />
                        Ödendi{s.odendi && s.odemeTarihi ? <small> · {tarih(s.odemeTarihi)} {saat(s.odemeTarihi)}{s.odeyen ? ` · ${s.odeyen}` : ''}</small> : null}
                      </label>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {silinenler.length > 0 && (
        <section className="dk-bolum dk-silinenler">
          <button type="button" className="dk-silinen-ac" aria-expanded={silinenAcik} onClick={() => setSilinenAcik((a) => !a)}>
            {silinenAcik ? '▾' : '▸'} Silinenler ({silinenler.length})
          </button>
          {silinenAcik && (
            <ul>
              {silinenler.map((m) => (
                <li key={m.id}>
                  <span>{seriAdi(m.seriId) ? `${seriAdi(m.seriId)} · ` : ''}{tarih(m.baslangic)} · {m.oyuncu1} <b>{m.skor1}–{m.skor2}</b> {m.oyuncu2}
                    <small> · {m.silen ?? '—'} sildi{m.silmeZamani ? ` (${tarih(m.silmeZamani)} ${saat(m.silmeZamani)})` : ''}</small></span>
                  <button type="button" className="dk-dugme dk-kucuk" disabled={bekleyen === m.id} onClick={() => void sil(m, false)}>Geri al</button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section className="dk-bolum dk-borc">
        <h3>Net borç (biten ve ödenmemiş seriler)</h3>
        {borclar.length === 0 ? <p className="dk-bos">{seriler.some((s) => s.durum === 'bitti') ? 'Ödenmemiş borç yok.' : 'Henüz biten seri yok.'}</p> : (
          <ul>{borclar.map((b) => <li key={b.borclu + b.alacakli}><b>{b.borclu}</b> → <b>{b.alacakli}</b>: <span className="dk-tutar">{tl(b.tutar)}</span></li>)}</ul>
        )}
      </section>
    </>
  );
}

/** Maç kartı: yalnızca oyun skoru, tarih ve süre (para seride) */
function MacKarti({ m, no, bekleyen, onAc, onSil }: { m: DartMacDTO; no: number; bekleyen: string | null; onAc: (id: string) => void; onSil: (m: DartMacDTO) => void }) {
  const k1 = m.skor1 > m.skor2;
  return (
    <li className="dk-kart">
      <button type="button" className="dk-kart-ac" onClick={() => onAc(m.id)} aria-label={`${no}. maç: oyun oyun dökümü aç`}>
        <span className="dk-kart-ust"><b className="dk-no">{no}. maç</b><span>{tarih(m.baslangic)}</span></span>
        <span className="dk-kart-kazanan">🏆 {m.kazanan}</span>
        <span className="dk-kart-skor">
          <span className={k1 ? 'dk-kazanan-ad' : ''}>{m.oyuncu1}</span>
          <b>{m.skor1}–{m.skor2}</b>
          <span className={!k1 ? 'dk-kazanan-ad' : ''}>{m.oyuncu2}</span>
        </span>
        <span className="dk-kart-bilgi">{saat(m.baslangic)}–{saat(m.bitis)} · {dartSure(m.sureSn)}</span>
      </button>
      <div className="dk-kart-alt">
        <span />
        <button type="button" className="dk-dugme dk-kucuk dk-sil" disabled={bekleyen === m.id} onClick={() => onSil(m)}>Sil</button>
      </div>
    </li>
  );
}

/** Ana skor tablosu: kazanılan SERİ sayısı (iki oyuncuysa "Ferhat 2 – 0 Volkan"; daha çoksa her oyuncu ayrı kutu) */
function Skorbord({ tablo, yukleniyor }: { tablo: DartSatir[]; yukleniyor: boolean }) {
  const enCok = tablo.reduce((a, s) => Math.max(a, s.kazandi), 0);
  const taraf = (s: DartSatir) => {
    const net = s.kazanc - s.kayip;
    return (
      <div key={s.ad} className={'dk-sb-taraf' + (enCok > 0 && s.kazandi === enCok ? ' is-lider' : '')}>
        <span className="dk-sb-ad">{enCok > 0 && s.kazandi === enCok ? '👑 ' : ''}{s.ad}</span>
        <b className="dk-sb-sayi">{s.kazandi}</b>
        <small>{s.kaybetti} seri kaybetti · <span className={net >= 0 ? 'dk-arti' : 'dk-eksi'}>net {net > 0 ? '+' : ''}{tl(net)}</span></small>
      </div>
    );
  };
  if (tablo.length === 0) return <p className="dk-sb-bos">{yukleniyor ? 'Yükleniyor…' : <>Henüz seri yok <b>0 – 0</b></>}</p>;
  return tablo.length === 2
    ? <div className="dk-sb-ikili">{taraf(tablo[0])}<b className="dk-sb-tire">–</b>{taraf(tablo[1])}</div>
    : <div className="dk-sb-izgara">{tablo.map(taraf)}</div>;
}

/** Bir maçın oyun oyun dökümü */
function Dokum({ m, seri, onGeri }: { m: DartMacDTO; seri: DartSeri | null; onGeri: () => void }) {
  let a = 0, b = 0;
  const satirlar = m.oyunlar.map((k, i) => { if (k === 1) a++; else b++; return { no: i + 1, ad: k === 1 ? m.oyuncu1 : m.oyuncu2, a, b }; });
  const no = seri ? seri.maclar.indexOf(m) + 1 : 0;
  return (
    <>
      <header className="dk-baslik">
        <h2>🎯 {seri ? `${seri.ad} · ${no > 0 ? `${no}. maç` : 'silinen maç'}` : 'Maç'} · oyun oyun</h2>
        <button type="button" className="dk-dugme" onClick={onGeri}>← Geri</button>
      </header>
      <div className="dk-dokum-ozet">
        <span className="dk-kart-skor dk-buyuk-skor">
          <span className={m.skor1 > m.skor2 ? 'dk-kazanan-ad' : ''}>{m.oyuncu1}</span><b>{m.skor1}–{m.skor2}</b><span className={m.skor2 > m.skor1 ? 'dk-kazanan-ad' : ''}>{m.oyuncu2}</span>
        </span>
        <span>🏆 <b>{m.kazanan}</b> kazandı · {tarih(m.baslangic)} {saat(m.baslangic)}–{saat(m.bitis)} · {dartSure(m.sureSn)}</span>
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

function YeniMac({ oyuncular, seriler, seriKurulu, setOnay, onCik, onKaydedildi, oyuncuEklendi }: {
  oyuncular: string[]; seriler: DartSeri[]; seriKurulu: boolean; setOnay: (o: Onay) => void; onCik: () => void; onKaydedildi: () => void; oyuncuEklendi: () => void;
}) {
  const [m, setM] = useState<Mac>(() => ({ ...BOS_MAC, ...(yerelMac() ?? {}) }));
  const [simdi, setSimdi] = useState(() => Date.now());
  const [yeniAd, setYeniAd] = useState('');
  const [mesaj, setMesaj] = useState('');
  const [kaydediliyor, setKaydediliyor] = useState(false);
  const kayitSuruyor = useRef(false);
  const [alarm, setAlarm] = useState(false);
  const alarmSustu = useRef(false);
  const ses = useRef<AudioContext | null>(null);
  const suren = dartSurenSeri(seriler);
  // Süren seri varsa oyuncular serinin oyuncularıdır (maç başlamadıysa kendiliğinden seçilir)
  useEffect(() => {
    if (!suren || m.baslangic) return;
    const ayni = (m.o1 === suren.oyuncu1 && m.o2 === suren.oyuncu2) || (m.o1 === suren.oyuncu2 && m.o2 === suren.oyuncu1);
    if (!ayni) setM((x) => ({ ...x, o1: suren.oyuncu1, o2: suren.oyuncu2 }));
  }, [suren, m.baslangic, m.o1, m.o2]);
  // Yeni serinin değeri, değiştirilmediyse bir öncekininkidir
  const sonDeger = seriler.at(-1)?.macDegeri; useEffect(() => { if (sonDeger && !suren) setM((x) => (x.baslangic || x.ucret !== BOS_MAC.ucret ? x : { ...x, ucret: String(sonDeger) })); }, [sonDeger, !suren]);
  // Yarım kalan maç tarayıcıda saklanır (sayfa yenilense de kaybolmaz)
  useEffect(() => { yerelBellek.yaz(YEREL, JSON.stringify(m)); }, [m]);
  useEffect(() => { const id = setInterval(() => setSimdi(Date.now()), 250); return () => clearInterval(id); }, []);

  const plan = planlananBitis(m);
  const bitis = m.bitti ?? simdi;
  const gecen = m.baslangic ? bitis - m.baslangic : 0;
  const kalan = plan && !m.bitti ? plan - simdi : null;
  const lider = m.s1 === m.s2 ? null : m.s1 > m.s2 ? { k: m.o1, y: m.o2 } : { k: m.o2, y: m.o1 };
  const macDegeri = suren ? suren.macDegeri : ucretSayi(m.ucret);
  const seriAdi = suren ? suren.ad : dartSeriAdi(dartSiradakiNo(seriler));
  // Bu maç kazanılırsa seri skoru (süren serinin kendi oyuncu sırasıyla)
  const seriSonrasi = suren && m.bitti && lider
    ? { a: suren.skor1 + (lider.k === suren.oyuncu1 ? 1 : 0), b: suren.skor2 + (lider.k === suren.oyuncu2 ? 1 : 0) }
    : !suren && m.bitti && lider ? { a: lider.k === m.o1 ? 1 : 0, b: lider.k === m.o2 ? 1 : 0 } : null;
  const so1 = suren ? suren.oyuncu1 : m.o1, so2 = suren ? suren.oyuncu2 : m.o2;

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
    if (m.baslangic || suren) return;
    setM((x) => (x.o1 === ad ? { ...x, o1: x.o2, o2: '' } : x.o2 === ad ? { ...x, o2: '' } : !x.o1 ? { ...x, o1: ad } : !x.o2 ? { ...x, o2: ad } : { ...x, o2: ad }));
  };
  const basla = () => {
    if (!m.o1 || !m.o2) { setMesaj('Önce oynayacak iki kişiyi seç.'); return; }
    if (!macDegeri) { setMesaj('Önce "Maç değeri" kutusuna bu serinin maç değerini yaz.'); return; }
    try { ses.current ??= new AudioContext(); void ses.current.resume(); } catch { /* ses yok */ } // Safari: sesi kullanıcı dokunuşunda aç
    alarmSustu.current = false; setMesaj('');
    setM((x) => ({ ...x, baslangic: Date.now() }));
  };
  const oyun = (k: 1 | 2) => {
    if (m.baslangic && !m.bitti && m.gecmis.length === 0) istanbulaBildir('ilk-oyun', m);
    setM((x) => {
      if (!x.baslangic || x.bitti) return x;
      const s1 = x.s1 + (k === 1 ? 1 : 0), s2 = x.s2 + (k === 2 ? 1 : 0);
      return { ...x, s1, s2, gecmis: [...x.gecmis, k], kilit: true, bitti: s1 >= DART_HEDEF || s2 >= DART_HEDEF ? Date.now() : null };
    });
  };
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
    if (!m.bitti || !lider) { setMesaj(`Maç ${DART_HEDEF} oyuna ilk ulaşanla biter.`); return; }
    if (!macDegeri) { setMesaj('"Maç değeri" kutusu boş ya da geçersiz.'); return; }
    kayitSuruyor.current = true; setKaydediliyor(true); setMesaj('');
    let hataMetni = '';
    await kopru.istek('dart-mac', { oyuncu1: m.o1, oyuncu2: m.o2, skor1: m.s1, skor2: m.s2, oyunlar: m.gecmis, oyunUcreti: macDegeri, baslangic: new Date(m.baslangic).toISOString(), bitis: new Date(m.bitti).toISOString(), planlananBitis: plan ? new Date(plan).toISOString() : null })
      .catch((e: Error) => { hataMetni = e.message || 'Kaydedilemedi; tekrar dene.'; });
    kayitSuruyor.current = false; setKaydediliyor(false);
    if (hataMetni) { setMesaj(hataMetni); return; }
    sustur(); temizle(); onKaydedildi();
  };
  // Maç bitince (biri 5'e ulaşınca) sonuç birkaç saniye sonra kendiliğinden kaydedilir; "Geri al" bunu iptal eder
  const kaydetRef = useRef(kaydet);
  kaydetRef.current = kaydet;
  useEffect(() => {
    if (!m.bitti || !macDegeri || !seriKurulu) return;
    const id = setTimeout(() => void kaydetRef.current(), Math.max(0, m.bitti + OTOMATIK_KAYIT_MS - Date.now()));
    return () => clearTimeout(id);
  }, [m.bitti, macDegeri, seriKurulu]);
  const otomatikKalan = m.bitti && macDegeri && seriKurulu && !kaydediliyor ? Math.max(0, Math.ceil((m.bitti + OTOMATIK_KAYIT_MS - simdi) / 1000)) : null;

  const liste = oyuncular.length ? oyuncular : [m.o1, m.o2].filter(Boolean);
  return (
    <>
      <header className="dk-baslik">
        <h2>🎯 {seriAdi} · {suren ? `${suren.skor1 + suren.skor2 + 1}. maç` : 'yeni seri, 1. maç'}</h2>
        <div className="dk-satir dk-bas-sat">
          {!m.baslangic
            ? <button type="button" className="dk-dugme dk-ana dk-buyuk" onClick={basla} disabled={!m.o1 || !m.o2 || !macDegeri}>▶ Başla</button>
            : <span className="dk-rozet">Başladı: {saat(m.baslangic)}{m.bitti ? ` · Bitti: ${saat(m.bitti)}` : ''}</span>}
          <label className="dk-bitis">Bitiş saati
            <input type="time" value={m.bitisSaati} onChange={(e) => { alarmSustu.current = false; setM((x) => ({ ...x, bitisSaati: e.target.value })); }} />
          </label>
        </div>
      </header>
      {!seriKurulu && <p className="dk-uyari" role="alert">Seri sistemi hazır değil (ortak alanda dart-seri.sql çalışmamış ya da panel güncel değil); maç kaydedilemez.</p>}

      <section className="dk-seri-bilgi">
        {suren
          ? <span><b>{suren.ad}</b> sürüyor: <b>{skorMetni(suren.oyuncu1, suren.skor1, suren.skor2, suren.oyuncu2)}</b> (ilk {DART_SERI_HEDEF} maç) · maç değeri <b>{tl(suren.macDegeri)}</b> <small>(seri boyunca sabit)</small></span>
          : (
            <label className="dk-ucret">
              <span>Yeni seri (<b>{seriAdi}</b>) · Maç değeri</span>
              <input type="text" inputMode="numeric" autoComplete="off" value={m.ucret} placeholder={String(DART_MAC_DEGERI)} maxLength={7} aria-invalid={!!m.ucret && !macDegeri} disabled={!!m.baslangic}
                onChange={(e) => { const v = e.target.value.replace(/[^\d]/g, ''); setM((x) => ({ ...x, ucret: v })); }} />
              <span>TL</span>
              <small>Seri bitince kaybeden öder: maç farkı × bu değer. Seri boyunca değişmez.</small>
              {!!m.ucret && !macDegeri && <small className="dk-eksi">1 ile {DART_UCRET_AZAMI.toLocaleString('tr-TR')} TL arasında tam sayı yaz.</small>}
            </label>
          )}
      </section>

      <section className="dk-bolum">
        <h3>Oyuncular {suren ? <small>(süren serinin oyuncuları)</small> : m.baslangic ? '' : <small>(oynayacak iki kişiyi seç)</small>}</h3>
        <div className="dk-oyuncular">
          {liste.map((o) => (
            <button key={o} type="button" className="dk-oyuncu" aria-pressed={m.o1 === o || m.o2 === o} disabled={(!!m.baslangic || !!suren) && m.o1 !== o && m.o2 !== o} onClick={() => sec(o)}>
              {o}{m.o1 === o ? ' · 1' : m.o2 === o ? ' · 2' : ''}
            </button>
          ))}
        </div>
        {!m.baslangic && !suren && (
          <div className="dk-satir dk-yeni-oyuncu">
            <input type="text" value={yeniAd} maxLength={DART_OYUNCU_AD_AZAMI} placeholder="Yeni oyuncu adı" onChange={(e) => setYeniAd(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void oyuncuEkle(); }} />
            <button type="button" className="dk-dugme" onClick={() => void oyuncuEkle()} disabled={!yeniAd.trim()}>+ Ekle</button>
          </div>
        )}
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
        <span className="dk-canli">{m.o1 || '—'} {m.s1}–{m.s2} {m.o2 || '—'} <small>(ilk {DART_HEDEF} oyuna ulaşan maçı kazanır)</small></span>
        <button type="button" className="dk-dugme" onClick={geriAl} disabled={!m.gecmis.length}>↶ Geri al</button>
      </div>
      {m.bitti && lider && (
        <p className="dk-sonuc is-bitti">
          🏆 <b>{lider.k}</b> maçı kazandı ({Math.max(m.s1, m.s2)}–{Math.min(m.s1, m.s2)})
          {seriSonrasi && <> · {seriAdi}: <b>{skorMetni(so1, seriSonrasi.a, seriSonrasi.b, so2)}</b>{Math.max(seriSonrasi.a, seriSonrasi.b) >= DART_SERI_HEDEF ? ' — seri bitiyor!' : ''}</>}
        </p>
      )}
      {otomatikKalan !== null && (
        <p className="dk-otomatik" role="status">Maç bitti. Sonuç <b>{otomatikKalan} sn</b> içinde kendiliğinden kaydedilecek; yanlış basıldıysa "Geri al".</p>
      )}
      {mesaj && <p className="dk-uyari" role="status">{mesaj}</p>}

      <div className="dk-alt">
        <div className="dk-satir">
          <button type="button" className="dk-dugme" onClick={() => setOnay({ metin: 'Maç kaydedilmeden kapatılsın mı? Bu maçın skoru ve süresi silinir.', evet: 'Kaydetmeden çık', tamam: () => { if (m.kilit) istanbulaBildir('mac-birakildi', m); sustur(); temizle(); setM(BOS_MAC); onCik(); } })}>Kaydetmeden çık</button>
          <button type="button" className="dk-dugme" disabled={!m.gecmis.length} onClick={() => setOnay({ metin: 'Skor 0–0\'a sıfırlansın mı? Oyuncular ve başlangıç saati korunur.', evet: 'Skoru sıfırla', tamam: () => setM((x) => ({ ...x, s1: 0, s2: 0, gecmis: [], bitti: null })) })}>Skoru sıfırla</button>
          <button type="button" className="dk-dugme" onClick={onCik}>← Tabloya dön</button>
        </div>
        <button type="button" className="dk-dugme dk-kaydet" onClick={() => void kaydet()} disabled={kaydediliyor || !m.bitti || !lider || !seriKurulu}>{kaydediliyor ? 'Kaydediliyor…' : 'Bu maçı kaydet'}</button>
      </div>
    </>
  );
}
