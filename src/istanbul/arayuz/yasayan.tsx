/** Yaşayan şehir: gerçek hava, süren olayların haber bandı, sokak görüntüsü kartı. */
import { useEffect, useMemo, useState } from 'react';
import { havaGorunumu, havaSaati, havaSozu, ACIK_HAVA, type HavaDTO } from '../../ortak/istanbul/hava';
import type { SehirOlayi } from '../../ortak/istanbul/kurallar';
import type { OlayYeri } from '../motor/olay';
import type { Sehir } from '../motor/sehir';
import { SIMGE_YER, semtBul } from './mantik';
import { yuzdeSoz } from './metin';
import { Ikon } from './parca';

const GUN = 86_400_000;
/** Etkisi süren olaylar, yeniden eskiye. Kurallar hangilerini işlediyse yalnız onlar görünür. */
export function surenOlaylar(kayit: SehirOlayi[] | undefined, islenen: { tur: string; olayId?: number }[], an: number, sureGun = 7) {
  const var_ = new Set(islenen.flatMap((o) => (o.tur === 'sehir-olayi' && o.olayId !== undefined ? [o.olayId] : [])));
  return (kayit ?? []).filter((o) => var_.has(o.id) && Date.parse(o.zaman) <= an + 60_000 && an - Date.parse(o.zaman) < sureGun * GUN).sort((a, b) => Date.parse(b.zaman) - Date.parse(a.zaman));
}
/** Olayın haritadaki yeri: köprüyse köprü, değilse ilk semt */
export function olayYeri(o: SehirOlayi): OlayYeri {
  const l = o.semtler.map((s) => semtBul(s) as unknown as { x: number; z: number }).filter(Boolean).map((s) => ({ x: s.x, z: s.z })), k = o.yer ? SIMGE_YER.find((s) => s.id === o.yer) : undefined, m = k ?? l[0] ?? { x: 0, z: 0 };
  return { tur: o.tur, x: m.x, z: m.z, semtler: l, kopru: o.tur === 'kopru' ? o.yer ?? undefined : undefined };
}

/** Havayı ve olayları motora işler */
export function useYasayanSehir(S: Sehir | null, hava: HavaDTO | null, olaylar: SehirOlayi[], an: number, acik: boolean, zorla: 'kar' | null) {
  const saat = havaSaati(hava, an), anahtar = saat ? [saat.bulut, saat.yagmur * 10, saat.kar * 10, saat.yerdeKar, saat.gorus / 500, saat.ruzgar, saat.yon / 10].map(Math.round).join() : '';
  useEffect(() => { if (!S) return; S.havaSec(zorla === 'kar' ? { bulut: 1, yagmur: 0, kar: 0.75, ortu: 0.9, sis: 0.15, ruzgar: 0.3, yon: 20 } : acik && saat ? havaGorunumu(saat) : ACIK_HAVA); }, [S, anahtar, acik, zorla]); // eslint-disable-line react-hooks/exhaustive-deps
  const olayAnahtar = olaylar.map((o) => o.id).join(); useEffect(() => { S?.olaylariKoy(olaylar.map(olayYeri)); }, [S, olayAnahtar]); // eslint-disable-line react-hooks/exhaustive-deps
  return saat;
}

/** Alt köşedeki bant: hava ve son olay. Olaylar 9 saniyede bir değişir; dokununca harita oraya gider. */
export function HaberBandi({ hava, saat, acik, onHava, olaylar, an, azHareket, onOlay }: { hava: HavaDTO | null; saat: ReturnType<typeof havaSaati>; acik: boolean; onHava: () => void; olaylar: SehirOlayi[]; an: number; azHareket: boolean; onOlay: (o: SehirOlayi) => void }) {
  const [n, setN] = useState(0), dur = azHareket || olaylar.length < 2; useEffect(() => { if (dur) return; const id = setInterval(() => setN((k) => k + 1), 9000); return () => clearInterval(id); }, [dur]);
  const o = olaylar.length ? olaylar[n % olaylar.length] : null, gun = o ? Math.min(7, Math.max(1, Math.ceil((Date.parse(o.zaman) + 7 * GUN - an) / GUN))) : 0;
  const yer = useMemo(() => (o ? o.semtler.map((s) => semtBul(s)?.ad).filter(Boolean) : []), [o]);
  if (!o && !saat) return null;
  return <div className="ist-haberler" role="region" aria-label="Şehirden haberler">
    {saat && <button type="button" className="ist-hava" onClick={onHava} aria-pressed={acik} title={acik ? 'Gerçek hava açık. Dokun: açık havaya geç' : 'Açık hava gösteriliyor. Dokun: gerçek havaya dön'}><b>{havaSozu(saat)}</b><small>{acik ? `Hava: ${hava!.kaynak}` : 'Haritada açık hava'}</small></button>}
    {o && <button type="button" className="ist-son-haber" key={o.id} onClick={() => onOlay(o)}><Ikon ad="olay" /><span><b>{o.baslik}</b><small>{yer.slice(0, 2).join(', ')}{yer.length > 2 ? ` ve ${yer.length - 2} semt` : ''}: kira {yuzdeSoz(o.yuzde)}, {gun} gün daha. Kaynak: {o.kaynak}</small></span>{olaylar.length > 1 && <em aria-hidden>{(n % olaylar.length) + 1}/{olaylar.length}</em>}</button>}
  </div>;
}

export type SokakBilgi = { semt: string; ilce: string; ad: string | null; durum: 'araniyor' | 'var' | 'yok'; enlem: number; boylam: number; x: number; z: number };
/** Çift tıklanan yerin kartı. Oyunun içinde açılan gömülü görüntü ileride .ist-sokak-gomulu alanına gelir (Maps Embed API, anahtar ister; şimdilik boş). */
export function SokakKarti({ s, acabilir, hata, onIn, onKapat }: { s: SokakBilgi; acabilir: boolean; hata: string; onIn: () => void; onKapat: () => void }) {
  return <section className="ist-cam ist-sokak" aria-label="Sokak görüntüsü">
    <div><p>{s.semt}<span>{s.ilce}</span></p><h2>{s.durum === 'araniyor' ? 'Sokak aranıyor' : s.durum === 'yok' ? 'Yakında sokak yok' : s.ad || 'Adı haritada yok'}</h2></div>
    <button type="button" className="ist-kare" onClick={onKapat} aria-label="Kartı kapat"><Ikon ad="kapat" /></button>
    {s.durum !== 'yok' && (acabilir ? <button type="button" className="ist-dugme is-ana" disabled={s.durum !== 'var'} onClick={onIn}>Sokağa in</button> : <small>Bu panel sokak görüntüsünü açamıyor.</small>)}
    <small role={hata ? 'alert' : undefined}>{hata || (s.durum === 'yok' ? 'Biraz daha içeriye çift dokun.' : acabilir ? 'Google Sokak Görünümü ayrı pencerede açılır.' : '')}</small>
  </section>;
}
