/** İleri tarihli davetiyeler: gün ve saat seçilir, davetiye hazırlanır, bağlantısı şimdiden gönderilir. Maç başlayınca aynı bağlantı o maçı gösterir. */
import { kopyala, paylasNotu } from './kopyala';
import { useCallback, useEffect, useRef, useState } from 'react';
import { kopru, yerelBellek } from '../../kopru';
import { ayniGun, gunYazi, PLAN, planAni, saatYazi, type Plan } from '../../ortak/istanbul/izleyici';
import type { Taraf } from '../../ortak/istanbul/kurallar';
import { CIZIM, davetiyeHazirla } from './davetiye';
import { GorselAyari } from './Izleyici';

const YENI = 'ist-plan-cizim';
/** Tarih kutusu için İstanbul günü: "2026-12-27" */
const gunKutusu = (ms: number) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Istanbul' }).format(ms);
const neZaman = (ms: number) => { const t = Date.now(); return `${ayniGun(ms, t) ? 'Bugün' : ayniGun(ms, t + 86_400_000) ? 'Yarın' : gunYazi(ms)}, ${saatYazi(ms)}`; };

export function Planlar({ ben }: { ben: Taraf }) {
  const [l, setL] = useState<Plan[] | null>(null), [form, setForm] = useState(false), [gun, setGun] = useState(''), [saat, setSaat] = useState('21:00'), [final, setFinal] = useState(false), [mesgul, setMesgul] = useState(''), [not, setNot] = useState(''), [emin, setEmin] = useState(0), [resim, setResim] = useState<{ id: number; veri: string } | null>(null);
  const oku = useCallback(() => kopru.istek('plan-liste', {}).then(setL).catch(() => null), []); // panel ya da veritabanı eskiyse bölüm hiç görünmez
  useEffect(() => { void oku(); const z = setInterval(() => { if (document.visibilityState === 'visible') void oku(); }, 30_000); return () => clearInterval(z); }, [oku]);
  // Eski çizimle hazırlanmış davetiyelerin görseli bir kez yenilenir; bağlantı aynı kalır
  const yenilenen = useRef(false);
  useEffect(() => {
    if (!l || yenilenen.current) return; const oku2 = (): string[] => { try { const v = JSON.parse(yerelBellek.oku(YENI) ?? '[]') as unknown; return Array.isArray(v) ? v.map(String) : []; } catch { return []; } }, eski = l.filter((p) => !oku2().includes(`${CIZIM}:${p.id}`)); if (!eski.length) return; yenilenen.current = true;
    void (async () => { for (const p of eski) { const g = await davetiyeHazirla(p.final, p.saat); await kopru.istek('plan-gorsel', { id: p.id, yatay: g.yatay }); await kopru.istek('plan-gorsel', { id: p.id, dikey: g.dikey }); yerelBellek.yaz(YENI, JSON.stringify([...oku2(), `${CIZIM}:${p.id}`].slice(-20))); } })().catch(() => null).finally(() => { yenilenen.current = false; });
  }, [l]);
  if (!l) return null;
  const is = async (yazi: string, f: () => Promise<string | void>) => { if (mesgul) return; setMesgul(yazi); setNot(''); try { setNot((await f()) || ''); } catch (e) { setNot((e as Error).message || 'Olmadı, tekrar dene.'); } finally { setMesgul(''); } };
  const an = planAni(gun, saat), hazirla = () => is('Davetiye hazırlanıyor', async () => {
    if (an === null) return 'Gün ve saat seç.'; if (an <= Date.now()) return 'Bu saat geçti, ileri bir saat seç.';
    const g = await davetiyeHazirla(final, an), p = await kopru.istek('plan-ekle', { saat: an, final });
    try { await kopru.istek('plan-gorsel', { id: p.id, yatay: g.yatay }); await kopru.istek('plan-gorsel', { id: p.id, dikey: g.dikey }); } catch (e) { await kopru.istek('plan-iptal', { id: p.id }).catch(() => null); throw e; }
    setResim({ id: p.id, veri: g.yatay }); setForm(false); setFinal(false); await oku(); return 'Davetiye hazır. Bağlantıyı şimdi gönderebilirsin.';
  });
  const paylas = (p: Plan) => { if (mesgul) return; const k = kopyala(p.baglanti); return is('Paylaşılıyor', async () => paylasNotu(await kopru.istek('plan-paylas', { id: p.id }).then((c) => c.yol, () => 'olmadi'), k)); };
  const indir = (p: Plan) => is('Görsel hazırlanıyor', async () => { await kopru.istek('davetiye-indir', { veri: (await davetiyeHazirla(p.final, p.saat)).dikey }); });
  const iptal = (p: Plan) => { if (emin !== p.id) { setEmin(p.id); return; } setEmin(0); void is('İptal ediliyor', async () => { await kopru.istek('plan-iptal', { id: p.id }); if (resim?.id === p.id) setResim(null); await oku(); return 'Davetiye iptal edildi, bağlantısı artık açılmaz.'; }); };
  return (
    <section className="dv-plan" aria-label="İleri tarihli davetiyeler">
      <h3>İleri tarihli maç</h3>
      {!l.length && !form && <p className="dv-bos">Gününü ve saatini seç, davetiyeyi arkadaşlarına şimdiden gönder.</p>}
      {resim && l.some((p) => p.id === resim.id) && <img src={`data:image/jpeg;base64,${resim.veri}`} alt="Hazırlanan davetiye" />}
      <ul>{l.map((p) => (
        <li key={p.id}><div><b>{neZaman(p.saat)}</b><small>{p.final ? 'Final maçı davetiyesi' : 'Davetiye'} · maç başlayınca bağlantı kendiliğinden açılır</small></div>
          <p><button type="button" className="is-ana" disabled={!!mesgul} onClick={() => void paylas(p)}>Bağlantıyı paylaş</button><button type="button" disabled={!!mesgul} onClick={() => void indir(p)}>Görseli indir</button><button type="button" className={emin === p.id ? 'is-tehlike' : ''} disabled={!!mesgul} onClick={() => iptal(p)}>{emin === p.id ? 'Evet, iptal et' : 'İptal et'}</button></p></li>))}</ul>
      {form ? <div className="dv-form">{/* form değil: modülün çerçevesi form göndermeyi engeller */}
        <label><span>Gün</span><input type="date" required value={gun} min={gunKutusu(Date.now())} max={gunKutusu(Date.now() + PLAN.gun - 86_400_000)} onChange={(e) => setGun(e.target.value)} /></label>
        <label><span>Saat</span><input type="time" required value={saat} onChange={(e) => setSaat(e.target.value)} /></label>
        <label className="is-tik"><input type="checkbox" checked={final} onChange={(e) => setFinal(e.target.checked)} /><span>Davetiyede “Final Maçı” yazsın</span></label>
        {an !== null && <small>Davetiyede yazacak: {gunYazi(an)}, {saatYazi(an)}</small>}
        <p><button type="button" className="is-ana" disabled={!!mesgul || an === null} onClick={() => void hazirla()}>{mesgul || 'Davetiyeyi hazırla'}</button><button type="button" disabled={!!mesgul} onClick={() => setForm(false)}>Vazgeç</button></p>
      </div> : l.length < PLAN.azami && <p><button type="button" disabled={!!mesgul} onClick={() => { if (!gun) setGun(gunKutusu(Date.now() + 86_400_000)); setNot(''); setForm(true); }}>Davetiye oluştur</button></p>}
      {not && <p className="dv-bos" role="status">{not}</p>}
      <GorselAyari ben={ben} />
    </section>);
}
