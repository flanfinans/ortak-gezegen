/** Ortak canlı maçın küçük şeridi: karşı tarafın onayı, kopma, rakip görünmüyorsa tek ekrana geçiş. Aynı anda en çok bir satır. */
import { useEffect, useRef, useState } from 'react';
import { TUR_PUANLARI } from '../../ortak/istanbul/dokum';
import { burada, CANLI, kisiNo, okuyor, type CanliMacDTO } from '../../ortak/istanbul/canli';
import { rakip, type Taraf } from '../../ortak/istanbul/kurallar';
import { adi, adida, adina, adinin } from '../arayuz/mantik';
import { karsiDurumu } from './davet';
import { ekIste } from './ekIste';
import type { OrtakIstemci } from './ortak';

const KISI2: [Taraf, Taraf] = ['ferhat', 'volkan'];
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
    if (z.ne) { const al = KISI2[z.yeni - 1], soz = z.ne === 'sira' ? (al === z.kim ? 'sırayı kendine aldı' : al === ben ? 'sırayı sana verdi' : `sırayı ${adina(al)} verdi`) : `son puanı ${adina(al)} geçirdi`; ic = z.kim === ben ? <span>{z.ne === 'sira' ? `Sıra ${adida(al)}.` : `Son puan ${adinin(al)} oldu.`} {m.kip === 'tek' ? '' : `${adi(r)} görüyor.`}</span> : <span>{adi(z.kim)} {soz}</span>; ic = <>{ic}<button type="button" onClick={() => void yaz({ t: z.kim === ben && !z.ba ? 'geri' : 'duzelt-geri' })}>Geri al</button></>; if (z.kim === ben && z.ba && m.kip !== 'tek' && !okuyor(m, t)) ic = <span>İlk leg’e {adi(al)} başlıyor. {adi(r)} görüyor.</span>; }
    else ic = benim ? <span>Düzeltildi: <b>{z.eski}</b> yerine <b>{z.yeni}</b>. {adi(r)} görüyor.</span> : <><span>{adi(z.kim)} son turunu düzeltti: <b>{z.eski}</b> yerine <b>{z.yeni}</b></span><button type="button" onClick={() => void yaz({ t: 'duzelt-geri' })}>Geri al</button></>;
  } else if (uyari || o.uyari) ic = <span>{uyari || o.uyari}</span>;
  else if (yok && !izle) ic = <><span>{hic ? karsiDurumu(m, ben, o.panel) ? `${karsiDurumu(m, ben, o.panel).replace(/\.$/, '')}.` : `${adi(r)} maça henüz katılmadı.` : `${adinin(r)} paneli görünmüyor.`}</span><button type="button" onClick={() => void yaz({ t: 'kip', kip: 'tek' })}>İkisini de buradan gir</button></>;
  else if (m.kip === 'tek' && !izle && (m.yazan !== ben || var2)) ic = <><span>{m.yazan === ben ? `${adi(r)} geri geldi.` : 'Kendi puanını buradan girebilirsin.'}</span><button type="button" onClick={() => void yaz({ t: 'kip', kip: 'telefon' })}>Herkes kendi girsin</button></>;
  // çağıran, daha kimse atmadan karşı tarafın daveti görüp görmediğini bilir; skor kendiliğinden okunurken gerekmez, okları kapatmasın
  if (!ic && !izle && hic && m.acan === ben && !m.e.length && m.kip !== 'tek' && !okuyor(m, t)) { const s = karsiDurumu(m, ben, o.panel); if (s) ic = <span>{s}</span>; }
  return ic ? <div className={`mc-serit ${sinif}`} role="status">{ic}</div> : null;
}

/** Set tamamlanmadan "Maçı bitir"e basıldı: leg skoru saklansın mı. Seçince maç biter, karşı tarafa sorulmaz */
export function SkorSorusu({ skor, onSec, onVazgec }: { skor: [number, number]; onSec: (kayit: boolean) => void; onVazgec: () => void }) {
  return (
    <div className="mc-sor" role="alertdialog" aria-label="Skor kaydedilsin mi?" onClick={(e) => { if (e.target === e.currentTarget) onVazgec(); }}><div>
      <h3>Skor kaydedilsin mi?</h3><p>Ferhat {skor[0]}–{skor[1]} Volkan. Set tamamlanmadı: “yarıda bitti” diye yazılır, galibi ve ödülü olmaz.</p>
      <button type="button" className="is-ana" autoFocus onClick={() => onSec(true)}>Kaydet</button><button type="button" onClick={() => onSec(false)}>Kaydetme</button><button type="button" onClick={onVazgec}>Vazgeç</button>
    </div></div>);
}
/** Maç bitiyor: basan 10 saniye içinde geri alır; karşı taraf haberi görür, skor kaydedilmeyecekse yine de kaydettirir. Süreyi sunucu tutar; ekran kapansa da maç o anda kapanır */
export function BitisSeridi({ o, m, ben, izle }: { o: OrtakIstemci; m: CanliMacDTO; ben: Taraf; izle: boolean }) {
  const b = m.bek!, benim = b.tur === 'birak' && b.kim === ben && !izle, [, ciz] = useState(0), [geri, setGeri] = useState(false), kalan = Math.max(0, b.son - o.simdi()); useEffect(() => { const z = setInterval(() => ciz((n) => n + 1), 200); return () => clearInterval(z); }, []);
  const al = async () => { setGeri(true); const c = await o.yaz({ t: 'oy', kabul: false }); if (!c?.ok) setGeri(false); }, kim = 'kim' in b ? b.kim : ben;
  const kayit = b.tur === 'birak' ? b.kayit : undefined, [is, setIs] = useState<'' | 'gidiyor' | 'oldu' | 'hata'>(''), yine = () => { setIs('gidiyor'); ekIste({ t: 'yarim-kaydet', id: m.id }).then(() => setIs('oldu'), () => setIs('hata')); }, yazilir = !!kayit || is === 'oldu', soz = kayit === undefined ? '' : yazilir ? 'Skor kaydedilecek. ' : 'Skor kaydedilmeyecek. ';
  return (
    <div className={`mc-serit is-bitis ${kim}`} role="alert"><span>{benim ? <><b>Maçı bitirdin</b><small>{geri ? 'Geri alınıyor.' : kalan > 0 ? `${soz}${Math.ceil(kalan / 1000)} saniye içinde geri alabilirsin.` : 'Maç kapanıyor.'}</small></> : <><b>{adi(kim)} maçı {kayit === null && !yazilir ? 'kaydetmeden ' : ''}bitirdi</b><small>{is === 'hata' ? 'Olmadı, bir daha dene.' : kalan > 0 ? `${yazilir ? soz : ''}Birazdan kapanacak.` : 'Maç kapanıyor.'}</small></>}</span>
      {!benim && !izle && kayit === null && !yazilir && <button type="button" className="is-ana" disabled={is === 'gidiyor'} onClick={yine}>Yine de kaydet</button>}
      {benim && kalan > 0 && <button type="button" className="is-ana" disabled={geri} onClick={() => void al()}>Geri al</button>}<i aria-hidden="true" style={{ transform: `scaleX(${Math.min(1, kalan / CANLI.geriAl)})` }} /></div>);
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

/** "Sıra kimde?" yanlışsa: yalnız sıra döner ya da son puan öbür oyuncuya geçer */
export function SiraKarti({ sira, son, onSira, onSon, onKapat }: { /** şu an sırada görünen */ sira: 1 | 2; /** son puan öbür oyuncuya geçerse: kimin olur, puan ve yeni kalanlar; olamıyorsa null */ son: { kim: 1 | 2; puan: number; kalan: [number, number, number] } | null; onSira: () => void; onSon: () => void; onKapat: () => void }) {
  const o = KISI2[2 - sira], ref = useRef<HTMLButtonElement>(null); useEffect(() => ref.current?.focus(), []);
  return (
    <div className="mc-sor" role="dialog" aria-label="Sırayı düzelt" onClick={(e) => { if (e.target === e.currentTarget) onKapat(); }}><div onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onKapat(); } }}>
      <h3>Sıra kimde?</h3>
      <button ref={ref} type="button" className="is-ana is-iki" onClick={onSira}>Sıra {adida(o)} olsun<small>Puanlar değişmez</small></button>
      {son && <button type="button" className="is-iki" onClick={onSon}>Son puan {adinin(KISI2[son.kim - 1])}dı<small>{son.puan} ona yazılır: {adi('ferhat')} {son.kalan[1]}, {adi('volkan')} {son.kalan[2]}</small></button>}
      <button type="button" onClick={onKapat}>Vazgeç</button>
    </div></div>);
}
