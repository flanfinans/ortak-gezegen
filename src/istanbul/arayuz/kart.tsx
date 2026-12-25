/** Şahsi kart: şehre girince üstte duran günlük gelir özeti ve dokununca açılan ayrıntı. İzleyici sayfasında yoktur. */
import { useEffect, useRef, useState } from 'react';
import type { Taraf } from '../../ortak/istanbul/kurallar';
import { semtKirasi, yapiGeliri } from '../../ortak/istanbul/kurallar';
import { Isaret } from './parca';
import { Makam } from './rozet';
import { YAPILAR, YERLER, adi, gunGeliri, para, sonGunler, yarinGeliri, type Varlik } from './mantik';
import type { Oyun } from './oyun';

export const sayi = (n: number) => Math.round(n).toLocaleString('tr-TR');
const arti = (n: number) => `${n < 0 ? '−' : '+'}${sayi(Math.abs(n))}`;
/** Değişince yeni değere akan sayı */
export function Sayac({ n, ms = 900 }: { n: number; ms?: number }) {
  const [v, setV] = useState(n), son = useRef(n);
  useEffect(() => { const a = son.current; if (a === n) return; let k = 0; const t0 = performance.now(), don = (t: number) => { const u = Math.min(1, (t - t0) / ms), e = 1 - (1 - u) ** 3; son.current = a + (n - a) * e; setV(son.current); if (u < 1) k = requestAnimationFrame(don); }; k = requestAnimationFrame(don); return () => cancelAnimationFrame(k); }, [n]); // eslint-disable-line react-hooks/exhaustive-deps
  return <>{para(v)}</>;
}
export type Birikim = { gun: number; tutar: Record<Taraf, number>; akti: boolean };
export function SahsiKart({ oyun, t, o, kasa, baskan, birikim, acik, onAc }: { oyun: Oyun; t: Taraf; o: Varlik; kasa: number; baskan: boolean; birikim: Birikim | null; acik: boolean; onAc: () => void }) {
  const son = sonGunler(oyun.durum.olaylar, oyun.simdi).at(-1)?.o ?? null, g = son ? gunGeliri(son, t) : yarinGeliri(oyun.durum, oyun.simdi, t);
  return (
    <button type="button" className={`ist-cam ist-kart ${t}`} aria-pressed={acik} onClick={onAc} aria-label={`${adi(t)}: ${son ? 'bugün' : 'bu gece'} ${arti(g.net)} akçe. Ayrıntı`}>
      <span className="ist-kart-ad"><Isaret kim={t} /><b>{adi(t)}</b>{baskan && <Makam />}</span>
      <span className="ist-kart-gelir"><small>{son ? 'Bugün' : 'Bu gece'}</small><strong>{arti(g.net)}</strong><small>akçe</small></span>
      <span className="ist-kart-ayri"><i>Otellerden {sayi(g.otel)}</i><i>Yapılardan {sayi(g.yapi)}</i></span>
      <span className="ist-kart-kasa"><i>Kasa <b><Sayac n={kasa} ms={1600} /></b></i><i className="ist-kart-sayi">{o.otel} otel, {o.semt} semt, {o.simge} yapı</i></span>
      {birikim && birikim.tutar[t] !== 0 && <span className={`ist-birikim${birikim.akti ? ' is-akti' : ''}`}><i>Sen yokken </i>{birikim.gun > 1 ? `${birikim.gun} günde ` : ''}<b>{arti(birikim.tutar[t])}</b></span>}
    </button>
  );
}

const gunAdi = (g: string, bicim: Intl.DateTimeFormatOptions) => new Date(`${g}T12:00:00+03:00`).toLocaleDateString('tr-TR', { ...bicim, timeZone: 'Europe/Istanbul' });
/** Son 7 günün çubukları: tek dizi; yalnız bugün ve en yüksek gün yazılır, öbürleri dokununca */
function Cubuklar({ oyun, t }: { oyun: Oyun; t: Taraf }) {
  const l = sonGunler(oyun.durum.olaylar, oyun.simdi).map((x) => ({ gun: x.gun, g: x.o ? gunGeliri(x.o, t) : { otel: 0, yapi: 0, vergi: 0, net: 0 } })), [sec, setSec] = useState<number | null>(null);
  if (l.length < 2) return <p className="ist-soluk">{l.length ? 'Yarından sonra günler burada yan yana görünür.' : 'İlk kira bu gece yarısı gelir.'}</p>;
  const en = Math.max(1, ...l.map((x) => x.g.net)), tepe = l.findIndex((x) => x.g.net === en), i = sec !== null && sec < l.length ? sec : l.length - 1, x = l[i];
  return <><div className="ist-gunler" onPointerLeave={() => setSec(null)}>{l.map((y, k) => <button key={y.gun} type="button" className={`${t}${k === i ? ' is-secili' : ''}`} onPointerEnter={() => setSec(k)} onFocus={() => setSec(k)} onClick={() => setSec(k)} aria-label={`${gunAdi(y.gun, { day: 'numeric', month: 'long' })}: ${para(y.g.net)}`}><span><b>{k === i || k === tepe || k === l.length - 1 ? sayi(y.g.net) : ''}</b><i style={{ height: `${Math.max(3, (y.g.net / en) * 72)}px` }} /></span><small>{k === l.length - 1 ? 'Bugün' : gunAdi(y.gun, { weekday: 'short' })}</small></button>)}</div>
    <p className="ist-gun-ayri"><b>{gunAdi(x.gun, { day: 'numeric', month: 'long' })}</b> oteller {sayi(x.g.otel)}, yapılar {sayi(x.g.yapi)}{x.g.vergi ? `, vergi ${arti(x.g.vergi)}` : ''}</p></>;
}
export function GelirAyrinti({ oyun, t, onSemt, onSimge }: { oyun: Oyun; t: Taraf; onSemt: (id: string) => void; onSimge: (id: string) => void }) {
  const d = oyun.durum, y = yarinGeliri(d, oyun.simdi, t), en = [...YERLER.filter((s) => d.semtler[s.id][t]).map((s) => ({ id: s.id, ad: s.ad, ne: `${d.semtler[s.id][t]} otel`, n: semtKirasi(d, s, t), yapi: false })), ...YAPILAR.filter((s) => d.simgeler[s.id] === t).map((s) => ({ id: s.id, ad: s.ad, ne: 'Yapı', n: yapiGeliri(s), yapi: true }))].filter((x) => x.n > 0).sort((a, b) => b.n - a.n || (a.ad < b.ad ? -1 : 1)).slice(0, 5);
  return <>
    <h3>Son 7 günün geliri</h3><Cubuklar key={t} oyun={oyun} t={t} />
    <p className="ist-yarin"><span>Yarın beklenen</span><b>{arti(y.net)} akçe</b></p>
    {en.length > 0 && <><h3>En çok kazandıranlar</h3><ul className="ist-liste">{en.map((x) => <li key={x.id}><button type="button" className="ist-satir" onClick={() => (x.yapi ? onSimge : onSemt)(x.id)}><Isaret kim={t} /><span className="ist-satir-ad"><b>{x.ad}</b><small>{x.ne}</small></span><span className="ist-sag">{para(x.n)}<small>günde</small></span></button></li>)}</ul></>}
  </>;
}
