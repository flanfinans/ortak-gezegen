/** Otomatik kaynağın (ekrandan okuma) maç ekranındaki küçük şeridi: koptu, emin değilim, tuşla giriliyor. Aynı anda tek satır. */
import type { OtoSoru } from '../../ortak/kopruTipleri';
import type { MacDurumu } from '../../ortak/istanbul/mac';
import { adi, adida } from '../arayuz/mantik';
import { adSerit } from './AdSerit';
import { AutodartsOkuma } from './autodarts';
import { ekranaGetir, eksikLeg, type OtoOturum } from './otomatik';

const NEDEN: Record<string, string> = { kapandi: 'Okunan pencere kapandı.', okunmuyor: 'Skor ekranı okunamıyor.', kucuk: 'Pencere çok küçük, okunamıyor.', vazgecti: 'Ekrandan okuma kapalı.' };
export function soruMetni(s: OtoSoru, d: MacDurumu): string {
  const ad = (n: 1 | 2) => d.oyuncular[n - 1], o = s.oneri; if (o?.length === 1) return o[0].bitti ? `${ad(o[0].oyuncu)} ${o[0].puan} ile leg’i bitirdi. Doğru mu?` : `${ad(o[0].oyuncu)} bu tur ${o[0].puan} attı. Doğru mu?`;
  if (o?.length) return `${o.map((x) => `${ad(x.oyuncu)} ${x.puan}`).join(', ')} attı. Doğru mu?`; const oy = s.oyun && (s.oyun[0] !== d.skor[1] || s.oyun[1] !== d.skor[2]) ? `, leg ${s.oyun[0]}–${s.oyun[1]}` : ''; return `Ekrandaki skor tutmuyor: ${ad(1)} ${s.kalan[0]}, ${ad(2)} ${s.kalan[1]}${oy}.`;
}
export const legSorusu = (s: OtoSoru, d: MacDurumu) => `Ekranda leg ${s.oyun![0]}–${s.oyun![1]}, burada ${d.skor[1]}–${d.skor[2]}. Aynı leg’i mi oynuyorsunuz?`;
/** Ekranda fazladan görünen legler için kazananı seçilecek oyuncular; fazlalık tam bir set sonucuysa (5–3) önceki settendir, kaçan leg yoktur */
export const legSecenek = (s: OtoSoru, d: MacDurumu): (1 | 2)[] => { const e = s.eksik; return !e || Math.min(...e) < 0 || (Math.max(...e) === 5 && Math.min(...e) < 5) ? [] : ([1, 2] as const).filter((n) => e[n - 1] > 0 && eksikLeg(d, n)); };
const legDugmeleri = (o: OtoOturum, s: OtoSoru, d: MacDurumu) => legSecenek(s, d).map((n) => <button key={n} type="button" onClick={() => o.legAldi(n)}>{`${d.oyunlar.length}. leg’i ${d.oyuncular[n - 1]} aldı`}</button>);
/** Gösterecek bir şey yoksa null */
export function otoSerit(o: OtoOturum | AutodartsOkuma | null, d: MacDurumu, durdu: boolean, yenidenAc: () => void, siraOlur: boolean) {
  if (d.kazanan) return null; if (o instanceof AutodartsOkuma) return adSerit(o);
  if (!o || o.hal === 'kapali') return durdu ? <div className="mc-serit is-uyari" role="status"><span>Ekrandan okuma durdu, puanı tuşla girin.</span><button type="button" onClick={yenidenAc}>Yeniden oku</button></div> : null;
  if (o.elle) return <div className="mc-serit" role="status"><span>Puanlar tuşla giriliyor.</span><button type="button" onClick={() => o.don()}>Ekrandan okumaya dön</button></div>;
  if (o.hal === 'koptu') { const k = o.neden === 'kapandi' || o.neden === 'vazgecti'; return <div className="mc-serit is-uyari" role="status"><span>{NEDEN[o.neden] ?? NEDEN.okunmuyor} {k ? 'Puanı tuşla girin.' : 'Puanı tuşla girin, ekran dönünce okuma sürer.'}</span><button type="button" onClick={() => o.ayarla()}>{k ? 'Pencereyi yeniden seç' : 'Yeniden ayarla'}</button></div>; }
  const s = siraOlur ? o.soru?.sira : undefined, bos = s && o.soru!.oneri?.length === 1 && !o.soru!.oneri[0].puan;
  if (s) return <div className="mc-serit is-soru" role="status"><span>Ekranda sıra {adida(s === 1 ? 'ferhat' : 'volkan')} görünüyor.</span><button type="button" className="is-ana" onClick={() => o.siraEvet()}>Sıra {adida(s === 1 ? 'ferhat' : 'volkan')} olsun</button>{bos && <button type="button" onClick={() => o.evet()}>{adi(s === 1 ? 'volkan' : 'ferhat')} boş attı</button>}<button type="button" onClick={() => o.siraKalsin()}>Böyle kalsın</button></div>;
  if (o.soru?.leg) return <div className="mc-serit is-soru" role="status"><span>{legSorusu(o.soru, d)}</span><button type="button" className="is-ana" onClick={() => o.legEvet()}>Evet, okumaya devam</button>{legDugmeleri(o, o.soru, d)}<button type="button" onClick={() => o.tusla()}>Hayır, tuşla gir</button></div>;
  if (o.soru && !o.soru.oneri && o.soru.ekran && ekranaGetir(d, o.soru.ekran)) return <div className="mc-serit is-soru" role="status"><span>{soruMetni(o.soru, d)}</span><button type="button" className={legSecenek(o.soru, d).length ? undefined : 'is-ana'} onClick={() => o.ekraniAl()}>{o.soru.eksik ? `Leg ${d.skor[1]}–${d.skor[2]} kalsın, skoru al` : 'Ekrandaki skoru al'}</button>{legSecenek(o.soru, d).length ? legDugmeleri(o, o.soru, d) /* "Tuşla gir" hemen altta da var, satır taşmasın */ : <button type="button" onClick={() => o.tusla()}>Tuşla gir</button>}</div>;
  if (o.soru) return <div className="mc-serit is-soru" role="status"><span>{soruMetni(o.soru, d)}</span>{o.soru.oneri && <button type="button" className="is-ana" onClick={() => o.evet()}>Evet</button>}<button type="button" onClick={() => o.tusla()}>{o.soru.oneri ? 'Hayır, tuşla gir' : 'Tuşla düzelt'}</button></div>;
  return null;
}
