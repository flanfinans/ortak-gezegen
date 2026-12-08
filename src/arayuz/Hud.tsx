/**
 * Ortak gezegen arayüzü: telsiz ve yapı düğmeleri (İstasyon, Gezegen, Uydu, Asteroit, Fener, Kristal, renkler, yapının adı),
 * gece/gündüz, "Gezegene dön" ve "Dünyaya dön". Veri yalnızca köprüden gelir (ev sahibi panel gönderir) ve köprüye gider.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ORTAK_RENKLER, ORTAK_TURLER, TELSIZ_AZAMI, YAPI_AD_AZAMI, turAdi, type OrtakAlanBilgi, type OrtakMesajDTO, type OrtakTur, type OrtakYapiDTO } from '../ortak/kose';
import type { DurumDTO } from '../ortak/kopruTipleri';
import { kopru, yerelBellek } from '../kopru';

/** Sahne uygulamasının arayüze verdiği denetimler */
export type SahneDenetim = {
  yapilariUygula(l: OrtakYapiDTO[]): void;
  aracSec(a: { tur: OrtakTur; renk: string } | null): void;
  geceAyarla(g: boolean, aninda: boolean): void;
  dartLiderYaz(ad: string | null, galibiyet: number): void;
};

const GECE_ANAHTAR = 'gece';

export function useOrtakKose(sahne: () => SahneDenetim | null) {
  const [mesajlar, setMesajlar] = useState<OrtakMesajDTO[]>([]);
  const [tur, setTurState] = useState<OrtakTur | null>(null);
  const [renk, setRenkState] = useState<string>(ORTAK_RENKLER[0]);
  const [ad, setAd] = useState('');
  const [secili, setSecili] = useState<OrtakYapiDTO | null>(null);
  const [durum, setDurum] = useState('');
  const [ipucu, setIpucu] = useState<{ metin: string; x: number; y: number } | null>(null);
  const [baglanti, setBaglanti] = useState<OrtakAlanBilgi | null>(null);
  // Gece/gündüz: her kişi kendi ekranında ayrı seçer (ev sahibi saklar; ortak alanda da kişiye özel tutulur)
  const [gece, setGece] = useState(() => yerelBellek.oku(GECE_ANAHTAR) === '1');
  const geceElle = useRef(false);
  const geceZaman = useRef(0);
  const son = useRef<DurumDTO | null>(null);

  useEffect(() => { sahne()?.geceAyarla(gece, !geceElle.current); }, [gece, sahne]);
  const geceDegistir = useCallback(() => {
    geceElle.current = true; geceZaman.current = Date.now();
    const yeni = !gece;
    setGece(yeni);
    yerelBellek.yaz(GECE_ANAHTAR, yeni ? '1' : '0');
    void kopru.istek('gece', { gece: yeni }).catch(() => null);
  }, [gece]);

  const uygula = useCallback((d: DurumDTO) => {
    son.current = d;
    setBaglanti(d.ortakAlan ?? null);
    if (typeof d.gece === 'boolean' && Date.now() - geceZaman.current > 5000) setGece((g) => (g === d.gece ? g : (d.gece as boolean)));
    const s = sahne();
    s?.yapilariUygula(d.yapilar);
    if (d.dartLider !== undefined) s?.dartLiderYaz(d.dartLider?.ad ?? null, d.dartLider?.galibiyet ?? 0);
    setMesajlar(d.mesajlar);
    setSecili((x) => (x ? d.yapilar.find((y) => y.id === x.id) ?? null : null));
  }, [sahne]);
  useEffect(() => kopru.durumDinle(uygula), [uygula]);

  /** Sahne yeniden kurulunca (ör. ayar değişti) son durum yeniden uygulanır */
  const yeniden = useCallback(() => {
    const d = son.current, s = sahne(); if (!s) return;
    s.geceAyarla(gece, true);
    if (d) { s.yapilariUygula(d.yapilar); s.dartLiderYaz(d.dartLider?.ad ?? null, d.dartLider?.galibiyet ?? 0); }
    if (tur) s.aracSec({ tur, renk });
  }, [sahne, gece, tur, renk]);
  const tazele = useCallback(() => { void kopru.istek('tazele', {}).catch(() => null); }, []);

  const setTur = useCallback((t: OrtakTur | null) => { setTurState(t); sahne()?.aracSec(t ? { tur: t, renk } : null); if (t) setSecili(null); }, [sahne, renk]);
  const setRenk = useCallback((r: string) => { setRenkState(r); if (tur) sahne()?.aracSec({ tur, renk: r }); }, [sahne, tur]);

  const yaz = useCallback(async <T,>(is: () => Promise<T>, hata: string) => {
    try { await is(); setDurum(''); return true; } catch (e) { setDurum((e as Error).message || hata); return false; }
  }, []);
  const yerlestir = useCallback((yer: { aci: number; uzaklik: number }) => {
    if (!tur) return;
    void yaz(() => kopru.istek('yapi-ekle', { tur, renk, ad: ad.trim().slice(0, YAPI_AD_AZAMI), aci: +yer.aci.toFixed(4), uzaklik: +yer.uzaklik.toFixed(4) }), 'Kaydedilemedi.');
  }, [tur, renk, ad, yaz]);
  const mesajGonder = useCallback((metin: string) => yaz(() => kopru.istek('telsiz', { metin: metin.trim().slice(0, TELSIZ_AZAMI) }), 'Gönderilemedi.'), [yaz]);
  const sil = useCallback(async (id: string) => { if (await yaz(() => kopru.istek('yapi-sil', { id }), 'Silinemedi.')) setSecili(null); }, [yaz]);

  return useMemo(() => ({ mesajlar, tur, setTur, renk, setRenk, ad, setAd, secili, setSecili, durum, setDurum, ipucu, setIpucu, yerlestir, mesajGonder, sil, yeniden, tazele, gece, geceDegistir, baglanti }),
    [mesajlar, tur, setTur, renk, setRenk, ad, secili, durum, ipucu, yerlestir, mesajGonder, sil, yeniden, tazele, gece, geceDegistir, baglanti]);
}
export type OrtakKose = ReturnType<typeof useOrtakKose>;

const saat = (iso: string) => { try { return new Date(iso).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' }); } catch { return ''; } };

export function OrtakKoseHud({ k, gorunur, onGezegeneDon, onDunyayaDon, onAyarlar }: { k: OrtakKose; gorunur: boolean; onGezegeneDon: () => void; onDunyayaDon: () => void; onAyarlar: () => void }) {
  const [metin, setMetin] = useState('');
  const [telsizAcik, setTelsizAcik] = useState(true);
  const [silOnay, setSilOnay] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => { const d = log.current; if (d) d.scrollTop = d.scrollHeight; }, [k.mesajlar, gorunur, telsizAcik]);
  useEffect(() => { if (matchMedia('(max-width: 720px)').matches) setTelsizAcik(false); }, []);
  useEffect(() => { setSilOnay(false); }, [k.secili]);
  if (!gorunur) return null;
  // Yalıtılmış çerçevede form gönderimi kapalıdır: Enter ve düğme ile gönderilir
  const gonder = async () => { const t = metin.trim(); if (!t) return; setMetin(''); if (!(await k.mesajGonder(t))) setMetin(t); };
  return (
    <>
      {telsizAcik ? (
        <aside className="ok-telsiz" aria-label="Telsiz">
          <header>
            <h2>Telsiz</h2>
            <button type="button" className="ok-dugme ok-kucuk" onClick={() => setTelsizAcik(false)}>Kapat</button>
          </header>
          {k.baglanti && (
            <p className={'ok-baglanti' + (k.baglanti.acik ? ' is-acik' : '')}>
              {k.baglanti.acik ? 'Ortak alan: bağlı' + (k.baglanti.tasima ? ' · eski kayıtların taşınması: ' + k.baglanti.tasima : '') : `Ortak alan kapalı${k.baglanti.eksik?.length ? ' · eksik: ' + k.baglanti.eksik.join(', ') : ''}`}
            </p>
          )}
          <div className="ok-log" ref={log}>
            {k.mesajlar.length === 0 && <p className="ok-bos">Henüz mesaj yok. İlk sinyali sen gönder.</p>}
            {k.mesajlar.map((m) => (
              <div key={m.id} className={'ok-msj' + (m.benim ? ' is-ben' : '')}>
                <b>{m.benim ? 'Sen' : m.kim}<time>{saat(m.zaman)}</time></b>
                {m.metin}
              </div>
            ))}
          </div>
          <div className="ok-gonder">
            <input value={metin} onChange={(e) => setMetin(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); void gonder(); } }} maxLength={TELSIZ_AZAMI} placeholder="Mesaj yaz" aria-label="Telsiz mesajı" autoComplete="off" />
            <button type="button" className="ok-dugme" onClick={() => void gonder()}>Gönder</button>
          </div>
        </aside>
      ) : (
        <button type="button" className="ok-dugme ok-telsiz-ac" onClick={() => setTelsizAcik(true)}>📡 Telsiz{k.mesajlar.length ? ` (${k.mesajlar.length})` : ''}</button>
      )}

      {k.secili && (
        <div className="ok-kart" role="status">
          <span>{k.secili.ad || turAdi(k.secili.tur)} · {k.secili.benim ? 'senin yapın' : `${k.secili.kim} kurdu`}</span>
          {k.secili.benim && (
            <button type="button" className="ok-dugme ok-kucuk" onClick={() => { if (silOnay) void k.sil(k.secili!.id); else setSilOnay(true); }}>{silOnay ? 'Emin misin?' : 'Sil'}</button>
          )}
          <button type="button" className="ok-dugme ok-kucuk" onClick={() => k.setSecili(null)}>Kapat</button>
        </div>
      )}
      {k.durum && <div className="ok-durum" role="alert" onClick={() => k.setDurum('')}>{k.durum}</div>}
      {k.ipucu && <div className="ok-ipucu" style={{ left: k.ipucu.x + 14, top: k.ipucu.y + 10 }}>{k.ipucu.metin}</div>}
      <button type="button" className="ok-dugme og-ayar-ac" onClick={onAyarlar}>🎨 Sahne ayarları</button>

      <section className="ok-arac" aria-label="Yapı düğmeleri">
        <div className="ok-turler">
          {ORTAK_TURLER.map((t) => (
            <button key={t.id} type="button" className="ok-dugme" aria-pressed={k.tur === t.id} onClick={() => k.setTur(k.tur === t.id ? null : t.id)}>{t.ad}</button>
          ))}
        </div>
        <div className="ok-satir">
          <input className="ok-ad" value={k.ad} onChange={(e) => k.setAd(e.target.value)} maxLength={YAPI_AD_AZAMI} placeholder="Yapının adı" aria-label="Yapının adı" />
          <div className="ok-renkler" role="group" aria-label="Renk">
            {ORTAK_RENKLER.map((r) => <button key={r} type="button" className="ok-renk" style={{ background: r }} aria-label={`Renk ${r}`} aria-pressed={k.renk === r} onClick={() => k.setRenk(r)} />)}
          </div>
          <button type="button" className="ok-dugme" aria-pressed={k.gece} onClick={k.geceDegistir} aria-label={`Gece / Gündüz (şu an ${k.gece ? 'gece' : 'gündüz'})`}>{k.gece ? '🌙' : '☀️'} Gece / Gündüz</button>
          <button type="button" className="ok-dugme" onClick={onGezegeneDon}>🌊 Gezegene dön</button>
          <button type="button" className="ok-dugme" onClick={onDunyayaDon}>🌍 Dünyaya dön</button>
        </div>
        <p className="ok-not">{k.tur ? `${turAdi(k.tur)} seçili: gezegenin çevresindeki halkaya dokun, kurulsun.` : 'Bir yapı seç, sonra halkaya dokun. Bir yapıya dokunursan kimin kurduğunu görürsün.'}</p>
      </section>
    </>
  );
}
