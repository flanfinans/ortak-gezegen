/**
 * Defter: gerçek para. Hesap dart programınındır (src/ortak/dart.ts); burada gösterilir, "Ödendi" aynı kayda yazılır, eski seriler elle eklenir.
 * Paranın akçeyle bağı yoktur; izleyici sayfasına hiç girmez. Uygulamadan ödeme yapılmaz.
 */
import { useMemo, useState } from 'react';
import { kopru } from '../../kopru';
import { DART_SERI_HEDEF, DART_UCRET_AZAMI, dartBorclar, dartGenelTablo, tl } from '../../ortak/dart';
import { ORANLAR, TARAFLAR, type Taraf } from '../../ortak/istanbul/kurallar';
import { adi, para } from './mantik';
import type { Oyun } from './oyun';
import { Ikon, Isaret } from './parca';
import { bozukEski, eskiDokum, serilerim, type DefterSeri } from './seriler';

const gun = (z: string | null) => (z ? new Date(z).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul' }) : '');
export function Defter({ oyun, onKapat }: { oyun: Oyun; onKapat: () => void }) {
  const h = useMemo(() => serilerim(oyun), [oyun.seriler, oyun.maclar, oyun.durum]), seriler = h.hepsi, oyuncular = useMemo(() => [...new Set(seriler.flatMap((s) => [s.oyuncu1, s.oyuncu2]))], [seriler]), borc = useMemo(() => dartBorclar(seriler), [seriler]), tablo = useMemo(() => dartGenelTablo(seriler, oyuncular), [seriler, oyuncular]), suren = h.suren, biten = useMemo(() => seriler.filter((s) => s !== suren).reverse(), [seriler, suren]);
  const [sor, setSor] = useState<string | null>(null), [bekle, setBekle] = useState(''), [hata, setHata] = useState(''), [ekle, setEkle] = useState(false), yazar = oyun.s >= 2;
  const yap = async (id: string, is: () => Promise<unknown>) => { setSor(null); setBekle(id); setHata(''); try { await is(); await oyun.yenile(); return true; } catch (e) { setHata((e as Error).message || 'Kaydedilemedi.'); return false; } finally { setBekle(''); } };
  const odendi = (s: DefterSeri, v: boolean) => yap(s.id, () => (s.eski ? oyun.hamle({ tur: 'eski-odendi', hedef: String(s.eski.id), veri: { o: v ? 1 : 0 } }) : kopru.istek('dart-seri-odendi', { id: s.id, odendi: v })));
  const eskiSil = (id: number) => yap(`sil-${id}`, () => oyun.hamle({ tur: 'eski-sonuc-sil', hedef: String(id) }));
  const sil = (id: number, soz = 'Kaydı sil') => (!yazar ? null : sor === `sil-${id}` ? <span className="ist-defter-sil"><button type="button" onClick={() => void eskiSil(id)}>Evet, sil</button><button type="button" onClick={() => setSor(null)}>Vazgeç</button></span> : <button type="button" className="ist-defter-silme" disabled={bekle === `sil-${id}`} onClick={() => setSor(`sil-${id}`)}>{soz}</button>);
  return (
    <section className="ist-defter" aria-label="Defter">
      <header><div><h2>Defter</h2><p>Dart serilerinin gerçek para hesabı. Akçeyle karışmaz.</p></div><button type="button" className="ist-kare" onClick={onKapat} aria-label="Kapat"><Ikon ad="kapat" /></button></header>
      <div className={`ist-defter-govde${ekle ? ' is-ekle' : ''}`}>
        <div className="ist-defter-sol">
          {borc.length ? borc.map((b) => <div key={b.borclu + b.alacakli} className="ist-borc"><p>{b.borclu}, {b.alacakli}’a borçlu</p><strong>{tl(b.tutar)}</strong></div>) : <div className="ist-borc"><p>{biten.length ? 'Kimsenin borcu yok' : 'Henüz biten seri yok'}</p><strong>{tl(0)}</strong></div>}
          {suren ? <div className="ist-defter-suren"><h3>Süren seri</h3><p><b>{suren.ad}</b><span>{suren.oyuncu1} {suren.skor1}–{suren.skor2} {suren.oyuncu2}</span></p><p className="ist-soluk">Bir setin değeri {tl(suren.macDegeri)}. Para ancak seri bitince hesaplanır.{suren.eski ? ` ${suren.eski.f}–${suren.eski.v} skorundan başladı.` : ''}</p>{suren.eski && sil(suren.eski.id, 'Başlangıç skorunu sil')}</div>
            : h.bekleyen && <div className="ist-defter-suren"><h3>Süren seri</h3><p><b>{h.bekleyen.n}. seri</b><span>{adi('ferhat')} {h.bekleyen.f}–{h.bekleyen.v} {adi('volkan')}</span></p><p className="ist-soluk">Bir setin değeri {tl(h.bekleyen.d)}. Sıradaki set bu skorun üstüne yazılır.</p>{sil(h.bekleyen.id, 'Başlangıç skorunu sil')}</div>}
          {tablo.length > 0 && <table><thead><tr><th scope="col">Oyuncu</th><th scope="col">Seri</th><th scope="col">Net</th></tr></thead><tbody>{tablo.map((t) => <tr key={t.ad}><th scope="row">{t.ad}</th><td>{t.kazandi}–{t.kaybetti}</td><td>{t.kazanc - t.kayip > 0 ? '+' : ''}{tl(t.kazanc - t.kayip)}</td></tr>)}</tbody></table>}
          <EskiMaclar oyun={oyun} />
        </div>
        <div className="ist-defter-sag">{ekle ? <EskiEkle oyun={oyun} h={h} onKapat={() => setEkle(false)} /> : <>
          <div className="ist-defter-ust"><h3>Biten seriler</h3>{yazar && <button type="button" className="ist-dugme" onClick={() => { setSor(null); setEkle(true); }}>Eski maç ekle</button>}</div>{hata && <p className="ist-hata" role="alert">{hata}</p>}
          <ul>{biten.map((s) => <li key={s.id}>
            <span className="ist-defter-seri"><b>{s.ad}</b><small>{gun(s.bitisZamani) || (s.eski && s.durum === 'bitti' ? 'Eski maç' : 'Yarıda kaldı')}</small>{s.eski && sil(s.eski.id)}</span><span className="ist-defter-skor">{s.oyuncu1} {s.skor1}–{s.skor2} {s.oyuncu2}<small>{s.durum === 'bitti' ? `${Math.abs(s.skor1 - s.skor2)} set farkı × ${tl(s.macDegeri)}` : 'Para hesaplanmaz'}</small></span>
            <span className="ist-defter-tutar">{s.durum === 'bitti' ? <><b>{tl(s.tutar)}</b><small>{s.kaybeden} öder</small></> : null}</span>
            <span className="ist-defter-odeme">{s.durum !== 'bitti' ? null : sor === s.id ? <><button type="button" className="ist-dugme is-ana" onClick={() => void odendi(s, !s.odendi)}>{s.odendi ? 'Geri al' : 'Evet, ödendi'}</button><button type="button" className="ist-dugme" onClick={() => setSor(null)}>Vazgeç</button></> : <button type="button" className={`ist-odendi${s.odendi ? ' is-var' : ''}`} disabled={bekle === s.id} onClick={() => setSor(s.id)}>{s.odendi ? <>Ödendi<small>{gun(s.odemeTarihi)}</small></> : 'Ödenmedi'}</button>}</span>
          </li>)}</ul>
          {!biten.length && <p className="ist-soluk">Bir seri 5 set kazanılınca biter ve burada görünür.</p>}</>}
        </div>
      </div>
      <footer>Uygulamadan ödeme yapılmaz; “Ödendi” yalnız not düşer.</footer>
    </section>
  );
}

/** Oyundan önceki setlerin akçe karşılığı: kişi başına tek satır, dokununca set set */
function EskiMaclar({ oyun }: { oyun: Oyun }) {
  const [acik, setAcik] = useState<Taraf | null>(null), satir = TARAFLAR.map((t) => { const l = eskiDokum(oyun.maclar, t), e = oyun.durum.eskiler.reduce((a, x) => a + (t === 'ferhat' ? x.f : x.v), 0); return { t, l, e, akce: l.reduce((a, x) => a + x.akce, 0) + e * ORANLAR.eskiSetAkce }; }).filter((x) => x.l.length + x.e), bozuk = useMemo(() => bozukEski(oyun.maclar), [oyun.maclar]);
  if (!satir.length && !bozuk) return null;
  return (
    <div className="ist-defter-eski"><h3>Eski maçların akçe karşılığı</h3>
      {satir.map(({ t, l, e, akce }) => <div key={t}><button type="button" aria-expanded={acik === t} onClick={() => setAcik(acik === t ? null : t)}><Isaret kim={t} /><b>{adi(t)}</b><span>{l.length + e} set, {para(akce)}</span></button>
        {acik === t && <ul>{l.map((m) => <li key={m.id}><span>{gun(m.zaman)}</span><span>{m.skor}</span><b>{para(m.akce)}</b></li>)}{e > 0 && <li><span>Elle girilen</span><span>{e} set</span><b>{para(e * ORANLAR.eskiSetAkce)}</b></li>}</ul>}</div>)}
      {bozuk > 0 && <p className="ist-soluk">{bozuk} kayıt eksik olduğu için sayılmadı.</p>}
    </div>);
}

/** Eski maç ekle: biten seri ya da süren serinin başlangıç skoru. Leg skoru ve tarih sorulmaz, uydurulmaz. */
function EskiEkle({ oyun, h, onKapat }: { oyun: Oyun; h: ReturnType<typeof serilerim>; onKapat: () => void }) {
  const surebilir = !h.suren?.eski && !h.bekleyen, [tur, setTur] = useState<'biten' | 'suren'>('biten'), suren = tur === 'suren', numara = (x: 'biten' | 'suren') => String(x === 'suren' && h.suren ? h.suren.no : x === 'biten' ? ilkBos(h) : h.yeniNo);
  const [no, setNo] = useState(() => numara('biten')), [f, setF] = useState(0), [v, setV] = useState(0), [deger, setDeger] = useState(String(h.deger)), [odendi, setOdendi] = useState(false), [soru, setSoru] = useState(false), [mesgul, setMesgul] = useState(false), [hata, setHata] = useState('');
  const kayitli = suren ? (h.suren?.maclar ?? []) : oyun.maclar.filter((m) => !m.silindi && [m.oyuncu1, m.oyuncu2].includes(adi('ferhat')) && [m.oyuncu1, m.oyuncu2].includes(adi('volkan'))), kf = kayitli.filter((m) => m.kazanan === adi('ferhat')).length, kv = kayitli.length - kf;
  const n = Number(no), d = /^\d{1,7}$/.test(deger) ? Number(deger) : NaN, enCok = suren ? DART_SERI_HEDEF - 1 : DART_SERI_HEDEF, neden = !(n >= 1 && n <= 999) ? 'Seri numarasını yaz.' : !(d >= 1 && d <= DART_UCRET_AZAMI) ? 'Set değerini yaz.' : f + v < 1 ? 'Set sonucunu seç.' : !suren && (Math.max(f, v) < DART_SERI_HEDEF || f === v) ? 'Biten seride bir taraf 5 set almış olmalı.' : '';
  const sec = (x: 'biten' | 'suren') => { setTur(x); setNo(numara(x)); setSoru(false); setHata(''); if (x === 'suren') { setF((a) => Math.min(a, 4)); setV((a) => Math.min(a, 4)); if (h.suren) setDeger(String(h.suren.macDegeri)); } };
  const yaz = async (ff: number, vv: number) => { setMesgul(true); setHata(''); try { await oyun.hamle({ tur: 'eski-sonuc', veri: { n, f: ff, v: vv, d, o: !suren && odendi ? 1 : 0, ...(suren ? { s: h.suren?.id ?? 'yeni' } : {}) } }); onKapat(); } catch (e) { setHata((e as Error).message || 'Kaydedilemedi.'); setMesgul(false); setSoru(false); } };
  const icinde = f >= kf && v >= kv && f + v > kf + kv;
  return (
    <div className="ist-eski-ekle">
      <div className="ist-defter-ust"><h3>Eski maç ekle</h3><button type="button" className="ist-dugme" onClick={onKapat}>Vazgeç</button></div>
      <div className="ist-sekmeler" role="tablist"><button type="button" role="tab" aria-selected={!suren} onClick={() => sec('biten')}>Biten seri</button><button type="button" role="tab" aria-selected={suren} disabled={!surebilir} onClick={() => sec('suren')}>Süren seriyi şu skordan başlat</button></div>
      {TARAFLAR.map((t) => { const x = t === 'ferhat' ? f : v, koy = t === 'ferhat' ? setF : setV; return <div key={t} className="ist-eski-set" role="group" aria-label={`${adi(t)} kaç set aldı`}><span><Isaret kim={t} />{adi(t)}</span>{Array.from({ length: enCok + 1 }, (_, i) => <button key={i} type="button" aria-pressed={x === i} onClick={() => { koy(i); setSoru(false); }}>{i}</button>)}</div>; })}
      <div className="ist-eski-alan"><label><span>Seri no</span><input inputMode="numeric" value={no} onChange={(e) => setNo(e.target.value.replace(/\D/g, '').slice(0, 3))} /></label><label><span>Bir setin değeri (TL)</span><input inputMode="numeric" value={deger} onChange={(e) => setDeger(e.target.value.replace(/\D/g, '').slice(0, 7))} /></label>
        {!suren && <label className="is-kutu"><input type="checkbox" checked={odendi} onChange={(e) => setOdendi(e.target.checked)} /><span>Ödendi</span></label>}</div>
      <p className="ist-soluk">Kayıtlı setler: {kayitli.length}{kayitli.length ? ` (${adi('ferhat')} ${kf}, ${adi('volkan')} ${kv})` : ''}. Kasaya girecek: {adi('ferhat')} {para(f * ORANLAR.eskiSetAkce)}, {adi('volkan')} {para(v * ORANLAR.eskiSetAkce)}.</p>
      {hata && <p className="ist-hata" role="alert">{hata}</p>}
      {soru ? <div className="ist-eski-soru" role="alertdialog" aria-label="Aynı setler iki kez sayılmasın">
        {suren ? <><p><b>Yazdığın {f}–{v}, bu seride kayıtlı {kayitli.length} seti içeriyor mu?</b></p><div><button type="button" className="ist-dugme is-ana" disabled={mesgul || !icinde} onClick={() => void yaz(f - kf, v - kv)}>Evet, içinde</button><button type="button" className="ist-dugme" disabled={mesgul || f + kf > DART_SERI_HEDEF || v + kv > DART_SERI_HEDEF} onClick={() => void yaz(f, v)}>Hayır, üstüne ekle</button></div></>
          : <><p><b>Bu serinin setleri dart kaydında da var mı?</b> Varsa zaten sayıldı; yeniden eklenirse iki kez sayılır.</p><div><button type="button" className="ist-dugme is-ana" disabled={mesgul} onClick={() => void yaz(f, v)}>Hayır, kayıtta yok</button><button type="button" className="ist-dugme" disabled={mesgul} onClick={onKapat}>Evet, ekleme</button></div></>}
      </div> : <button type="button" className="ist-dugme is-ana is-genis" disabled={!!neden || mesgul} onClick={() => (kayitli.length ? setSoru(true) : void yaz(f, v))}>{mesgul ? 'Kaydediliyor' : neden || 'Kaydet'}</button>}
    </div>);
}
/** Kullanılmayan en küçük seri numarası */
const ilkBos = (h: ReturnType<typeof serilerim>) => { const dolu = new Set([...h.hepsi.map((s) => s.no), h.bekleyen?.n]); let n = 1; while (dolu.has(n)) n++; return n; };
