/** Ortak canlı maçın küçük şeridi: karşı tarafın onayı, kopma, rakip görünmüyorsa tek ekrana geçiş. Aynı anda en çok bir satır. */
import { useEffect, useRef, useState } from 'react';
import { TUR_PUANLARI } from '../../ortak/istanbul/dokum';
import { burada, kisiNo, okuyor, type CanliMacDTO } from '../../ortak/istanbul/canli';
import { rakip, type Taraf } from '../../ortak/istanbul/kurallar';
import { adi, adinin } from '../arayuz/mantik';
import { karsiDurumu } from './davet';
import type { OrtakIstemci } from './ortak';

export function OrtakSerit({ o, m, ben, izle, sira, uyari }: { o: OrtakIstemci; m: CanliMacDTO; ben: Taraf; izle: boolean; sira: 1 | 2; uyari: string }) {
  const r = rakip(ben), t = o.simdi(), var2 = burada(m, r, t), hic = !m.gorulme[r], b = m.bek, yaz = o.yaz.bind(o);
  // rakip görünmüyor bilgisi hemen değil, sıra ondayken ve 30 saniye sonra çıkar (hiç katılmadıysa maçın başından sayılır)
  const yok = m.kip !== 'tek' && !okuyor(m, t) && !var2 && (sira === kisiNo(r)) && t - Math.max(m.b, m.gorulme[r]) > 30_000;
  let ic: React.ReactNode = null, sinif = '';
  if (!o.bagli) { sinif = 'is-uyari'; ic = <><span>{o.bekleyen ? 'Bağlantı koptu. Girdiğin puan saklı, bağlanınca gider.' : 'Bağlantı koptu, yeniden deneniyor.'}</span>{o.bekleyen > 0 && <button type="button" onClick={() => o.vazgec()}>Puanı sil</button>}</>; }
  else if (b?.tur === 'duzelt' || b?.tur === 'birak') {
    const soz = b.tur === 'duzelt' ? <>{adi(b.kim)} son turunu düzeltmek istiyor: <b>{b.eski}</b> yerine <b>{b.yeni}</b></> : <>{adi(b.kim)} maçı bırakmak istiyor</>; sinif = b.kim;
    ic = izle || b.kim === ben ? <><span>{b.kim === ben ? <>{adinin(r)} onayı bekleniyor{b.tur === 'duzelt' && <>: <b>{b.eski}</b> yerine <b>{b.yeni}</b></>}</> : soz}</span>{!izle && <button type="button" onClick={() => void yaz({ t: 'oy', kabul: false })}>Vazgeç</button>}</> : <><span>{soz}</span><button type="button" className="is-ana" onClick={() => void yaz({ t: 'oy', kabul: true })}>Onayla</button><button type="button" onClick={() => void yaz({ t: 'oy', kabul: false })}>{b.tur === 'duzelt' ? 'Eskisi doğru' : 'Devam edelim'}</button></>;
  } else if (m.duz && !izle) {
    const z = m.duz, benim = z.kim === ben && m.kip !== 'tek' && !okuyor(m, t); sinif = z.kim;
    ic = benim ? <span>Düzeltildi: <b>{z.eski}</b> yerine <b>{z.yeni}</b>. {adi(r)} görüyor.</span> : <><span>{adi(z.kim)} son turunu düzeltti: <b>{z.eski}</b> yerine <b>{z.yeni}</b></span><button type="button" onClick={() => void yaz({ t: 'duzelt-geri' })}>Geri al</button></>;
  } else if (uyari || o.uyari) ic = <span>{uyari || o.uyari}</span>;
  else if (yok && !izle) ic = <><span>{hic ? karsiDurumu(m, ben, o.panel) ? `${karsiDurumu(m, ben, o.panel).replace(/\.$/, '')}.` : `${adi(r)} maça henüz katılmadı.` : `${adinin(r)} paneli görünmüyor.`}</span><button type="button" onClick={() => void yaz({ t: 'kip', kip: 'tek' })}>İkisini de buradan gir</button></>;
  else if (m.kip === 'tek' && !izle && (m.yazan !== ben || var2)) ic = <><span>{m.yazan === ben ? `${adi(r)} geri geldi.` : 'Kendi puanını buradan girebilirsin.'}</span><button type="button" onClick={() => void yaz({ t: 'kip', kip: 'telefon' })}>Herkes kendi girsin</button></>;
  // çağıran, daha kimse atmadan karşı tarafın daveti görüp görmediğini bilir
  if (!ic && !izle && hic && m.acan === ben && !m.e.length && m.kip !== 'tek') { const s = karsiDurumu(m, ben, o.panel); if (s) ic = <span>{s}</span>; }
  return ic ? <div className={`mc-serit ${sinif}`} role="status">{ic}</div> : null;
}

/** Kendi son turunu düzeltme: rakip sonradan attıysa hemen işler, ona bildirilir. (Yalıtılmış çerçeve form göndermeye izin vermez: form yok.) */
export function DuzeltKarti({ eski, kime, eskiAlan = false, onGonder, onKapat }: { eski: number; /** onay verecek kişi, yoksa hemen yazılır */ kime: Taraf | null; /** istanbul-2.sql çalışmamış: rakibin onayı gerekir */ eskiAlan?: boolean; onGonder: (p: number) => void; onKapat: () => void }) {
  const [v, setV] = useState(''), al = useRef<HTMLInputElement>(null), n = v === '' ? NaN : Number(v), tamam = TUR_PUANLARI.has(n) && n !== eski; useEffect(() => al.current?.focus(), []);
  return (
    <div className="mc-sor" role="dialog" aria-label="Son turu düzelt" onClick={(e) => { if (e.target === e.currentTarget) onKapat(); }}><div onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onKapat(); } else if (e.key === 'Enter' && e.target === al.current && tamam) { e.preventDefault(); onGonder(n); } }}>
      <h3>Son turun {eski} yazıldı</h3><p>{kime ? `${adi(kime)} sonradan attı. Doğrusunu yaz, skor hemen düzelir${eskiAlan ? ' (onaylayınca)' : ' ve ona bildirilir'}.` : 'Doğrusunu yaz, skor hemen düzelir.'}</p>
      <input ref={al} inputMode="numeric" aria-label="Doğru puan" value={v} onChange={(e) => setV(e.target.value.replace(/\D/g, '').slice(0, 3))} />
      <button type="button" className="is-ana" disabled={!tamam} onClick={() => onGonder(n)}>{kime && eskiAlan ? `${adi(kime)} onaylasın` : 'Düzelt'}</button><button type="button" onClick={onKapat}>Vazgeç</button>
    </div></div>);
}
