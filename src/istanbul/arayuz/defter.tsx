/**
 * Defter: gerçek para. Hesap dart programınındır (src/ortak/dart.ts); burada yalnız gösterilir ve "Ödendi" aynı kayda yazılır.
 * Akçeyle, kirayla, ödülle hiçbir bağı yoktur; izleyici sayfasına hiç girmez. Uygulamadan ödeme yapılmaz.
 */
import { useMemo, useState } from 'react';
import { kopru } from '../../kopru';
import { dartBorclar, dartGenelTablo, dartSerileriHesapla, dartSurenSeri, tl, type DartSeri } from '../../ortak/dart';
import type { Oyun } from './oyun';
import { Ikon } from './parca';

const gun = (z: string | null) => (z ? new Date(z).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul' }) : '');
export function Defter({ oyun, onKapat }: { oyun: Oyun; onKapat: () => void }) {
  const seriler = useMemo(() => dartSerileriHesapla(oyun.seriler, oyun.maclar), [oyun.seriler, oyun.maclar]), oyuncular = useMemo(() => [...new Set(seriler.flatMap((s) => [s.oyuncu1, s.oyuncu2]))], [seriler]), borc = useMemo(() => dartBorclar(seriler), [seriler]), tablo = useMemo(() => dartGenelTablo(seriler, oyuncular), [seriler, oyuncular]), suren = dartSurenSeri(seriler), biten = useMemo(() => seriler.filter((s) => s.durum !== 'suruyor').reverse(), [seriler]);
  const [sor, setSor] = useState<string | null>(null), [bekle, setBekle] = useState(''), [hata, setHata] = useState('');
  const odendi = async (s: DartSeri, v: boolean) => { setSor(null); setBekle(s.id); setHata(''); try { await kopru.istek('dart-seri-odendi', { id: s.id, odendi: v }); await oyun.yenile(); } catch (e) { setHata((e as Error).message || 'Kaydedilemedi.'); } finally { setBekle(''); } };
  return (
    <section className="ist-defter" aria-label="Defter">
      <header><div><h2>Defter</h2><p>Dart serilerinin gerçek para hesabı. Oyundaki akçeyle bağı yok.</p></div><button type="button" className="ist-kare" onClick={onKapat} aria-label="Kapat"><Ikon ad="kapat" /></button></header>
      <div className="ist-defter-govde">
        <div className="ist-defter-sol">
          {borc.length ? borc.map((b) => <div key={b.borclu + b.alacakli} className="ist-borc"><p>{b.borclu}, {b.alacakli}’a borçlu</p><strong>{tl(b.tutar)}</strong></div>) : <div className="ist-borc"><p>{biten.length ? 'Kimsenin borcu yok' : 'Henüz biten seri yok'}</p><strong>{tl(0)}</strong></div>}
          {suren && <div className="ist-defter-suren"><h3>Süren seri</h3><p><b>{suren.ad}</b><span>{suren.oyuncu1} {suren.skor1}–{suren.skor2} {suren.oyuncu2}</span></p><p className="ist-soluk">Bir maçın değeri {tl(suren.macDegeri)}. Para ancak seri bitince hesaplanır.</p></div>}
          {tablo.length > 0 && <table><thead><tr><th scope="col">Oyuncu</th><th scope="col">Seri</th><th scope="col">Net</th></tr></thead><tbody>{tablo.map((t) => <tr key={t.ad}><th scope="row">{t.ad}</th><td>{t.kazandi}–{t.kaybetti}</td><td>{t.kazanc - t.kayip > 0 ? '+' : ''}{tl(t.kazanc - t.kayip)}</td></tr>)}</tbody></table>}
        </div>
        <div className="ist-defter-sag">
          <h3>Biten seriler</h3>{hata && <p className="ist-hata" role="alert">{hata}</p>}
          <ul>{biten.map((s) => <li key={s.id}>
            <span className="ist-defter-seri"><b>{s.ad}</b><small>{gun(s.bitisZamani) || 'Yarıda kaldı'}</small></span><span className="ist-defter-skor">{s.oyuncu1} {s.skor1}–{s.skor2} {s.oyuncu2}<small>{s.durum === 'bitti' ? `${Math.abs(s.skor1 - s.skor2)} maç farkı × ${tl(s.macDegeri)}` : 'Para hesaplanmaz'}</small></span>
            <span className="ist-defter-tutar">{s.durum === 'bitti' ? <><b>{tl(s.tutar)}</b><small>{s.kaybeden} öder</small></> : null}</span>
            <span className="ist-defter-odeme">{s.durum !== 'bitti' ? null : sor === s.id ? <><button type="button" className="ist-dugme is-ana" onClick={() => void odendi(s, !s.odendi)}>{s.odendi ? 'Geri al' : 'Evet, ödendi'}</button><button type="button" className="ist-dugme" onClick={() => setSor(null)}>Vazgeç</button></> : <button type="button" className={`ist-odendi${s.odendi ? ' is-var' : ''}`} disabled={bekle === s.id} onClick={() => setSor(s.id)}>{s.odendi ? <>Ödendi<small>{gun(s.odemeTarihi)}</small></> : 'Ödenmedi'}</button>}</span>
          </li>)}</ul>
          {!biten.length && <p className="ist-soluk">Bir seri 5 maç kazanılınca biter ve burada görünür.</p>}
        </div>
      </div>
      <footer>Uygulamadan ödeme yapılmaz; “Ödendi” yalnız not düşer ve dart programındaki işaretle aynıdır.</footer>
    </section>
  );
}
