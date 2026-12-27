/** Ana ekranın iki büyük düğmesi: "Başlat" (rakip, tutar ve kaynak son maçtaki gibi) ve "Süren maç" (güncel skoruyla). */
import { useEffect, useMemo, useState } from 'react';
import { yerelBellek } from '../../kopru';
import type { Taraf } from '../../ortak/istanbul/kurallar';
import type { No } from '../../ortak/istanbul/mac';
import type { Oyun } from '../arayuz/oyun';
import { adi } from '../arayuz/mantik';
import { Ikon, Isaret } from '../arayuz/parca';
import { serilerim } from '../arayuz/seriler';
import { useOtoDurum } from './AutodartsAyar';
import { gorunenKaynaklar, kaynakBul, type KaynakId } from './kaynak';
import './baslat.css';

const AYAR = 'ist-baslat';
export type SonAyar = { kaynak: KaynakId; /** herkes kendi telefonundan */ herkes: boolean };
/** Son maçta seçilenler; bu panelde artık olmayan kaynak tuşa döner. Ekrandan okuma yedektir: yalnız yedek olduktan sonra (y) seçildiyse sürer */
export function sonAyar(): SonAyar {
  let v: { k?: string; h?: unknown; y?: unknown } = {}; try { v = JSON.parse(yerelBellek.oku(AYAR) ?? '{}') as typeof v; } catch { /* bozuk kayıt: varsayılan */ }
  const k = v.k === 'ekran' && !v.y ? 'elle' : kaynakBul(v.k ?? 'elle').id, var_ = gorunenKaynaklar().some((x) => x.id === k && x.acik); return { kaynak: var_ && k !== 'sim' && k !== 'oto-dene' ? k : 'elle', herkes: v.h === undefined ? yerelBellek.oku('ist-kip') !== 'tek' : v.h !== 0 };
}
export const ayarSakla = (a: SonAyar) => yerelBellek.yaz(AYAR, JSON.stringify({ k: a.kaynak, h: a.herkes ? 1 : 0, y: 1 }));
/** Set başına tutar ve ilk leg'e başlayan: tutar süren serininki, başlayan son setin kaybedeni */
export function siradakiSet(oyun: Oyun) {
  const seri = serilerim(oyun), son = oyun.maclar.filter((m) => !m.silindi).at(-1);
  return { seri, tutar: seri.suren?.macDegeri ?? seri.bekleyen?.d ?? seri.deger, sabit: seri.suren?.macDegeri ?? seri.bekleyen?.d ?? null, ba: (son?.kazanan === adi('ferhat') ? 2 : 1) as No, no: seri.skor('ferhat') + seri.skor('volkan') + 1 };
}
const lira = (n: number) => `${n.toLocaleString('tr-TR')} TL`;

/** Skorun ana yolu; bağlı bilgisayar yoksa bağlama düğmesi burada durur */
function OtoYazi({ onBagla }: { onBagla: () => void }) {
  const [ms, setMs] = useState(4000), { d } = useOtoDurum(ms), var_ = d?.o.baglar.length; useEffect(() => { if (var_ !== undefined) setMs(var_ ? 60_000 : 4000); }, [var_]); return d && !d.o.baglar.length ? <><span>Autodarts daha bağlı değil</span><button type="button" onClick={onBagla}>Bağla</button></> : <span>Skor Autodarts’tan gelir</span>;
}
export function Baslat({ oyun, oto, mesgul, hata, onBasla, onAyar }: { oyun: Oyun; /** Autodarts bağlantısı açık */ oto?: boolean; mesgul: boolean; hata: string; onBasla: () => void; onAyar: () => void }) {
  const s = useMemo(() => siradakiSet(oyun), [oyun.seriler, oyun.maclar, oyun.durum]), a = sonAyar(); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <section className="bs" aria-label="Yeni set">
      {hata && <p className="ist-serit" role="alert">{hata}</p>}
      <div><button type="button" className="bs-ana" disabled={mesgul} onClick={onBasla}><Ikon ad="oynat" /><b>{mesgul ? 'Başlıyor' : 'Başlat'}</b></button>
        <p className="bs-tutar"><b>{lira(s.tutar)}</b><small>set başına</small></p></div>
      <p className="bs-alt"><span>{s.seri.siradakiNo}. seri, {s.no}. set</span><span>Seri <b>{s.seri.skor('ferhat')}–{s.seri.skor('volkan')}</b></span>{oto ? <OtoYazi onBagla={onAyar} /> : <span>{a.kaynak === 'ekran' ? 'Skor ekrandan okunur' : 'Skor tuşla girilir'}</span>}<button type="button" onClick={onAyar}>Değiştir</button></p>
    </section>);
}
export type SurenBilgi = { skor: [number, number]; kalan: [number, number]; sira: No; kazanan: No | null; /** okuma, kayıt ya da davet hali */ hal: string; uyari?: boolean; dugme: string };
export function SurenMac({ b, onGir, onIzle }: { b: SurenBilgi; onGir: () => void; onIzle?: () => void }) {
  const t: Taraf[] = ['ferhat', 'volkan'];
  return (
    <section className="bs is-suren" aria-label="Süren maç">
      <button type="button" className="bs-suren" onClick={onGir} aria-label={`${b.dugme}. ${adi('ferhat')} ${b.skor[0]}, ${adi('volkan')} ${b.skor[1]} leg. Kalan ${b.kalan[0]} ve ${b.kalan[1]}. ${b.hal}`}>
        <span className="bs-baslik"><i className={b.kazanan ? '' : 'is-canli'} />{b.dugme}</span>
        <span className="bs-skor">{t.map((k, i) => <span key={k} className={`${k}${b.sira === i + 1 && !b.kazanan ? ' is-sira' : ''}`}><small><Isaret kim={k} />{adi(k)}</small><b>{b.kalan[i]}</b></span>)}<strong>{b.skor[0]}<i>–</i>{b.skor[1]}</strong></span>
        <span className={`bs-hal${b.uyari ? ' is-uyari' : ''}`}>{b.hal}</span>
      </button>
      {onIzle && <button type="button" className="bs-izle" onClick={onIzle}>Yalnız izle</button>}
    </section>);
}
