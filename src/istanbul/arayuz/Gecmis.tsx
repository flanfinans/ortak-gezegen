/**
 * Oyunun geçmişi: gün gün olaylar, aralarında yarıda bitmiş maçlar (yalnız leg skoru; galibi ve ödülü yoktur); her setin altında kendi sohbeti ve bitiren ok düzeltmesi, ayrı sekmede bitmiş maçlarda ve para
 * kaydında kimin neyi değiştirdiği. Kazanan, skor ve para buradan değişmez; onlar Defter ve dart kaydındadır.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { yerelBellek } from '../../kopru';
import { enAzOk, yaklasikLegler } from '../../ortak/istanbul/dokum';
import type { Degisiklik, YarimMac } from '../../ortak/istanbul/ek';
import { macDokumu, taraf, type Olay } from '../../ortak/istanbul/kurallar';
import { ekIste } from '../mac/ekIste';
import { GecmisSohbet } from '../mac/Sohbet';
import { adi } from './mantik';
import type { Oyun } from './oyun';
import { Isaret, Panel } from './parca';
import { olayMetni, olayYeriVar } from './paneller';
import { degisiklikYazi } from './degisiklik';

const saat = (z: string | number) => new Date(z).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' });
const gunu = (z: string | number) => new Date(z).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long', timeZone: 'Europe/Istanbul' });
const GORULEN = 'ist-degisiklik';
/** Öbür oyuncunun yaptığı, bu cihazda daha görülmemiş değişiklikler. İlk açılışta eskiler sayılmaz */
export function useDegisiklikler(oyun: Oyun, acik: boolean) {
  const [l, setL] = useState<Degisiklik[]>([]), [gorulen, setGorulen] = useState(() => { const v = yerelBellek.oku(GORULEN); return v === null ? null : Number(v) || 0; });
  const oku = useCallback(() => ekIste({ t: 'degisiklikler' }).then((c) => { const y = c.degisiklikler ?? []; setL(y); setGorulen((g) => { if (g !== null) return g; const n = y[0]?.id ?? 0; yerelBellek.yaz(GORULEN, String(n)); return n; }); }).catch(() => null), []);
  useEffect(() => { if (!acik) return; void oku(); const z = setInterval(() => { if (document.visibilityState === 'visible') void oku(); }, 60_000); return () => clearInterval(z); }, [acik, oku, oyun.durum]);
  const yeni = gorulen === null ? [] : l.filter((d) => d.id > gorulen && d.kim !== oyun.ben);
  return { l, yeni, oku, gor: () => { const n = l[0]?.id ?? 0; yerelBellek.yaz(GORULEN, String(n)); setGorulen(n); } };
}
export type DegisiklikHali = ReturnType<typeof useDegisiklikler>;

/** Her leg'i bitiren ok; bilinmeyen (yaklaşık) olanlar işaretli gelir */
function BitirenOklar({ oyun, macId }: { oyun: Oyun; macId: string }) {
  const m = oyun.maclar.find((x) => x.id === macId), d = m && macDokumu(m, oyun.girdi.hamleler), [mesgul, setMesgul] = useState(-1), [hata, setHata] = useState('');
  if (!m || !d) return <p className="ist-soluk">Bu setin atışları kayıtlı değil.</p>; const yak = yaklasikLegler(d.veri);
  const duzelt = (o: number, ok: 1 | 2 | 3) => { setMesgul(o); setHata(''); ekIste({ t: 'ok-duzelt', b: Date.parse(m.baslangic), o, ok }).then(() => oyun.yenile()).catch((e: Error) => setHata(e.message)).finally(() => setMesgul(-1)); };
  return <div className="ist-bitiren">
    <ol>{d.d.oyunlar.map((x, o) => { const t = taraf(x.kazanan === 1 ? m.oyuncu1 : m.oyuncu2), az = enAzOk(x.bitis), y = yak.includes(o); return <li key={o}><span><Isaret kim={t} /><b>{o + 1}. leg</b> {t ? adi(t) : ''}, {x.bitis} bitirdi{y && <small>Kaçıncı ok olduğu bilinmiyor</small>}</span>
      <div role="group" aria-label={`${o + 1}. leg kaçıncı okla bitti`}>{([1, 2, 3] as const).map((n) => <button key={n} type="button" aria-pressed={!y && x.ok === n} disabled={mesgul >= 0 || n < az} title={n < az ? `${x.bitis} en az ${az} okla biter` : `${n}. okla bitti`} onClick={() => duzelt(o, n)}>{n}. ok</button>)}</div></li>; })}</ol>
    {hata && <p className="ist-serit" role="alert">{hata}</p>}
  </div>;
}
function SetAlti({ oyun, macId, mesaj }: { oyun: Oyun; macId: string; mesaj: Map<number, number> | null }) {
  const m = oyun.maclar.find((x) => x.id === macId), b = m ? Date.parse(m.baslangic) : 0, [acik, setAcik] = useState<'sohbet' | 'ok' | null>(null), n = mesaj?.get(b) ?? 0; if (!m || !mesaj) return null;
  return <div className="ist-set-alti"><p><button type="button" aria-expanded={acik === 'sohbet'} onClick={() => setAcik(acik === 'sohbet' ? null : 'sohbet')}>Sohbet{n ? ` (${n})` : ''}</button><button type="button" aria-expanded={acik === 'ok'} onClick={() => setAcik(acik === 'ok' ? null : 'ok')}>Bitiren oklar</button></p>{acik === 'sohbet' && <GecmisSohbet b={b} />}{acik === 'ok' && <BitirenOklar oyun={oyun} macId={macId} />}</div>;
}
type Satir = { o: Olay; y?: undefined } | { y: YarimMac; o?: undefined };
/** Olayların sırası değişmez; yarıda biten maç bittiği ana göre araya girer */
export function gunlereBol(olaylar: readonly Olay[], yarim: readonly YarimMac[]): { gun: string; l: Satir[] }[] {
  const g: { gun: string; l: Satir[] }[] = [], ekle = (z: string | number, s: Satir) => { const gun = gunu(z); if (g[g.length - 1]?.gun !== gun) g.push({ gun, l: [] }); g[g.length - 1].l.push(s); }, y = [...yarim].sort((a, b) => b.z - a.z);
  for (const o of [...olaylar].reverse()) { if (o.tur === 'kira' && !(o.otel.ferhat + o.otel.volkan + o.yapi.ferhat + o.yapi.volkan)) continue; while (y.length && y[0].z > Date.parse(o.zaman)) { const x = y.shift()!; ekle(x.z, { y: x }); } ekle(o.zaman, { o }); }
  for (const x of y) ekle(x.z, { y: x }); return g;
}
function YarimSatiri({ y }: { y: YarimMac }) { return <li className="is-yarim"><div><Isaret kim={null} /><span>Ferhat {y.skor[0]}-{y.skor[1]} Volkan <em className="ist-yarida">yarıda bitti</em><small>{adi(y.kim)} bitirdi{y.yazan === y.kim ? '' : `, ${adi(y.yazan)} kaydetti`}. Galibi ve ödülü yok.</small></span><time>{saat(y.z)}</time></div></li>; }
export function Gecmis({ oyun, yarim, ek, onKapat, onIzle }: { oyun: Oyun; /** değişince yarıda biten maçlar yeniden okunur; null: ortak alan daha güncellenmedi */ yarim: string | null; /** null: ortak alan daha güncellenmedi */ ek: DegisiklikHali | null; onKapat: () => void; onIzle: (o: Olay) => void }) {
  const [yarimlar, setYarimlar] = useState<YarimMac[]>([]), l = useMemo(() => gunlereBol(oyun.durum.olaylar, yarimlar), [oyun.durum, yarimlar]);
  useEffect(() => { if (yarim !== null) ekIste({ t: 'yarim' }).then((c) => setYarimlar(c.yarim ?? [])).catch(() => null); }, [yarim]);
  const [bol, setBol] = useState<'olay' | 'degisiklik'>(() => (ek?.yeni.length ? 'degisiklik' : 'olay')), [mesaj, setMesaj] = useState<Map<number, number> | null>(null), [taze] = useState(() => new Set(ek?.yeni.map((d) => d.id)));
  useEffect(() => { if (ek) ekIste({ t: 'sohbet-maclar' }).then((c) => setMesaj(new Map((c.maclar ?? []).map((x) => [x.b, x.n])))).catch(() => null); }, [!ek]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (bol === 'degisiklik') ek?.gor(); }, [bol, ek?.l[0]?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Panel ust={`${oyun.durum.sayilanMac} set`} baslik="Oyunun geçmişi" onKapat={onKapat}>
      {ek && <div className="ist-sekmeler" role="tablist">{([['olay', 'Olaylar'], ['degisiklik', 'Değişiklikler']] as const).map(([b, ad]) => <button key={b} type="button" role="tab" aria-selected={bol === b} onClick={() => setBol(b)}>{ad}{b === 'degisiklik' && ek.yeni.length > 0 && <em className="ist-yeni">{ek.yeni.length}</em>}</button>)}</div>}
      {bol === 'degisiklik' && ek ? (ek.l.length ? <><p className="ist-aciklama">Bitmiş maçlarda ve para kaydında yapılan her değişiklik. Kimse silemez.</p><ol className="ist-zaman">{ek.l.map((d) => { const y = degisiklikYazi(d); return <li key={d.id} className={taze.has(d.id) ? 'is-taze' : ''}><div><Isaret kim={d.kim} /><span>{y.metin}{y.ek && <small>{y.ek}</small>}</span><time>{new Date(d.an).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', timeZone: 'Europe/Istanbul' })} {saat(d.an)}</time></div></li>; })}</ol></> : <p className="ist-aciklama">Bitmiş bir maçta ya da para kaydında değişiklik yapılmadı.</p>)
        : <>{!l.length && <p className="ist-aciklama">Oyun ilk setle başlar.</p>}
          {l.map((g) => <div key={g.gun}><h3>{g.gun}</h3><ol className="ist-zaman">{g.l.map(({ o, y }, i) => { if (y) return <YarimSatiri key={i} y={y} />; const m = olayMetni(o); const ic = <><Isaret kim={m.kim} /><span>{m.metin}{m.ek ? <small>{m.ek}</small> : null}</span><time>{saat(o.zaman)}</time></>; return <li key={i} className={o.tur === 'mac' ? 'is-mac' : ''}>{olayYeriVar(o) ? <button type="button" onClick={() => onIzle(o)} title="Haritada göster">{ic}</button> : <div>{ic}</div>}{o.tur === 'mac' && ek && <SetAlti oyun={oyun} macId={o.macId} mesaj={mesaj} />}</li>; })}</ol></div>)}</>}
    </Panel>
  );
}
