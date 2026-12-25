/**
 * Sahne ayarları paneli: "ortak_sahne" tablosundaki bir anahtarı (ör. gezegen, kamp_atesleri) JSON olarak düzenler.
 * Kaydedilen değişiklik iki panelde de birkaç saniye içinde görünür. Her değişiklik kimin, ne zaman yaptığıyla ve eski
 * değeriyle geçmişe yazılır; geçmişteki herhangi bir değişiklik "Geri al" ile eski değerine döndürülebilir.
 */
import { useCallback, useEffect, useState } from 'react';
import { kopru } from '../kopru';
import { SAHNE_ANAHTARLARI, VARSAYILAN, type SahneAnahtar } from '../ortak/sahne';
import { PANEL_DUZENI, type DurumDTO, type IslemCevap, type SahneGecmis } from '../ortak/kopruTipleri';

const zaman = (iso: string) => { try { return new Date(iso).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' }); } catch { return iso; } };
const ISLEM: Record<string, string> = { ekle: 'ilk kayıt', degistir: 'değiştirdi', geri_al: 'geri aldı' };

/** Oyunun sürümü ve "Sürümü güncelle" */
function Surum() {
  const [s, setS] = useState<IslemCevap['surum-bak'] | 'eski' | null>(null), [not, setNot] = useState(''), [mesgul, setMesgul] = useState(false);
  useEffect(() => { void kopru.istek('surum-bak', {}).then(setS).catch(() => setS('eski')); }, []);
  const guncelle = async () => {
    setMesgul(true); setNot('');
    try { const c = await kopru.istek('surum-gec', {}); if (c.yeni) { setNot('Yeni sürüm açılıyor…'); return; } const b = await kopru.istek('surum-bak', {}); setS(b); setNot(b.guncel ? 'En yeni sürümdesin.' : 'Yayın adresine ulaşılamadı, biraz sonra yeniden dene.'); } catch (e) { setNot((e as Error).message || 'Olmadı, tekrar dene.'); }
    setMesgul(false);
  };
  if (!s) return null; const eskiPanel = s === 'eski' || s.panel < PANEL_DUZENI;
  return (
    <section className="og-surum" aria-label="Oyunun sürümü">
      {s !== 'eski' && <p><span>Oyun sürümü {s.calisan}{s.guncel && s.guncel !== s.calisan && !s.sabit ? <b> · yeni sürüm var: {s.guncel}</b> : null}</span><button type="button" className="ok-dugme ok-kucuk" disabled={mesgul || s.sabit} onClick={() => void guncelle()}>Sürümü güncelle</button></p>}
      {eskiPanel && <p className="og-hata">Panelinin kendi parçası eski, yeni özelliklerin bir kısmı görünmez. Panelin bir kez güncellenmesi gerekiyor.</p>}
      {not && <p className="og-bilgi" role="status">{not}</p>}
    </section>
  );
}

export function SahneAyarlari({ onKapat }: { onKapat: () => void }) {
  const [anahtar, setAnahtar] = useState<SahneAnahtar>('gezegen');
  const [durum, setDurum] = useState<DurumDTO['sahne'] | null>(null);
  const [metin, setMetin] = useState('');
  const [kirli, setKirli] = useState(false);
  const [hata, setHata] = useState('');
  const [bilgi, setBilgi] = useState('');
  const [gecmis, setGecmis] = useState<SahneGecmis[] | null>(null);
  const [mesgul, setMesgul] = useState(false);

  useEffect(() => kopru.durumDinle((d) => setDurum(d.sahne ?? null)), []);
  const satir = durum?.bilgi.find((b) => b.anahtar === anahtar) ?? null;
  const deger = durum?.satirlar[anahtar] ?? VARSAYILAN[anahtar];
  // Kişi düzenlemiyorsa metin her zaman tablodaki son değeri gösterir (diğer kişinin değişikliği de)
  useEffect(() => { if (!kirli) setMetin(JSON.stringify(deger, null, 2)); }, [deger, kirli]);
  useEffect(() => { setKirli(false); setHata(''); setBilgi(''); }, [anahtar]);

  const gecmisYukle = useCallback(async () => {
    try { setGecmis(await kopru.istek('sahne-gecmis', { anahtar })); } catch (e) { setGecmis([]); setHata((e as Error).message); }
  }, [anahtar]);
  useEffect(() => { void gecmisYukle(); }, [gecmisYukle, satir?.surum]);

  const kaydet = async () => {
    let yeni: unknown;
    try { yeni = JSON.parse(metin); } catch (e) { setHata('JSON okunamadı: ' + (e as Error).message); return; }
    if (!yeni || typeof yeni !== 'object' || Array.isArray(yeni)) { setHata('Değer bir JSON nesnesi olmalı ({ ... }).'); return; }
    setMesgul(true); setHata('');
    try {
      const b = await kopru.istek('sahne-degistir', { anahtar, deger: yeni as Record<string, unknown>, surum: satir?.surum ?? null });
      setKirli(false); setBilgi(`Kaydedildi (sürüm ${b.surum}). İki panelde de birkaç saniye içinde görünür.`);
      void kopru.istek('tazele', {}).catch(() => null);
    } catch (e) { setHata((e as Error).message); } finally { setMesgul(false); }
  };
  const geriAl = async (g: SahneGecmis) => {
    setMesgul(true); setHata('');
    try {
      const b = await kopru.istek('sahne-geri-al', { gecmisId: g.id });
      setKirli(false); setBilgi(`Geri alındı (sürüm ${b.surum}).`);
      void kopru.istek('tazele', {}).catch(() => null);
    } catch (e) { setHata((e as Error).message); } finally { setMesgul(false); }
  };

  return (
    <aside className="og-ayar" aria-label="Sahne ayarları">
      <header>
        <h2>🎨 Sahne ayarları</h2>
        <button type="button" className="ok-dugme ok-kucuk" onClick={onKapat}>Kapat</button>
      </header>
      <Surum />
      <select value={anahtar} onChange={(e) => setAnahtar(e.target.value as SahneAnahtar)} aria-label="Ayar">
        {SAHNE_ANAHTARLARI.map((a) => <option key={a} value={a}>{a}</option>)}
      </select>
      <p className="og-bilgi">
        {satir ? `Sürüm ${satir.surum} · son değiştiren: ${satir.degistiren ?? '—'} · ${zaman(satir.zaman)}` : durum ? 'Bu ayar tabloda yok; yedek değer gösteriliyor. Kaydedince tabloya eklenir.' : 'Ortak sahne tablosu okunamadı; yedek değerler gösteriliyor.'}
      </p>
      <textarea value={metin} spellCheck={false} onChange={(e) => { setMetin(e.target.value); setKirli(true); }} aria-label="Ayarın JSON değeri" />
      {hata && <p className="og-hata" role="alert">{hata}</p>}
      {bilgi && !hata && <p className="og-bilgi">{bilgi}</p>}
      <div className="og-satir">
        <button type="button" className="ok-dugme" disabled={mesgul || !kirli} onClick={() => void kaydet()}>Kaydet</button>
        <button type="button" className="ok-dugme" disabled={mesgul || !kirli} onClick={() => { setKirli(false); setHata(''); }}>Vazgeç</button>
      </div>
      <h2 style={{ fontSize: 13, margin: '4px 0 0' }}>Geçmiş</h2>
      <ul className="og-gecmis">
        {gecmis === null && <li><small>Yükleniyor…</small></li>}
        {gecmis?.length === 0 && <li><small>Henüz değişiklik yok.</small></li>}
        {gecmis?.map((g) => (
          <li key={g.id}>
            <span>{g.degistiren ?? '—'} {ISLEM[g.islem] ?? g.islem} <small>· {zaman(g.zaman)} · sürüm {g.eskiSurum ?? '—'} → {g.yeniSurum ?? '—'}</small></span>
            {g.eski !== null && g.eski !== undefined && (
              <button type="button" className="ok-dugme ok-kucuk" disabled={mesgul} title="Bu değişiklikten önceki değere döndür" onClick={() => void geriAl(g)}>Geri al</button>
            )}
          </li>
        ))}
      </ul>
    </aside>
  );
}
