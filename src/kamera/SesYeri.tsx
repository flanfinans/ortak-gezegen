/** Ses düğmeleri: oyuncunun kendi mikrofonu (işaret ve sessize alma aynı düğmede), büyük "Sesin kapalı" yazısı, tarayıcı dokunuş isterse "Sesi aç", seyircinin aç/kapası */
import type { Kameralar } from './Sahne';
import './ses.css';

/** Oyuncunun sesi yayında mı. Dokununca (ya da M ile) kapanır, yine dokununca açılır. Mikrofonu olan cihaz yoksa görünmez */
export function SesDugmesi({ kam }: { kam: Kameralar }) {
  const s = kam.ses; if (!s || (!s.cihaz && !s.kapali)) return null; const hal = s.kapali ? 'kapali' : s.var ? 'acik' : 'bekler';
  return <button type="button" className={`ses-d is-${hal}`} aria-pressed={s.kapali} title={s.kapali ? 'Sesini aç (M)' : 'Sesini kapat (M)'} onClick={() => kam.sessiz(!s.kapali)}><i aria-hidden="true" /><b>{hal === 'acik' ? 'Sesin yayında' : hal === 'kapali' ? 'Sesin kapalı' : 'Ses bağlanıyor'}</b><span>{s.kapali ? 'Aç' : 'Kapat'}</span></button>;
}
/** Uzaktan okunur. Cihaz sustuğunu onaylayana kadar "kapanıyor" der */
export function SesDurumu({ kam }: { kam: Kameralar }) {
  if (kam.dinle && kam.duyulan.engel) return <button type="button" className="ses-y is-ac" onClick={kam.sesAc}>Sesi aç</button>;
  return kam.ses?.kapali ? <p className="ses-y" role="status">{kam.bekler || !kam.ses.tamam ? 'Sesin kapanıyor' : 'Sesin kapalı'}</p> : null;
}
/** Seyirci */
export function DinleDugmesi({ kam }: { kam: Kameralar }) { return kam.sesVar ? <button type="button" className="ses-s" aria-pressed={!kam.dinle} onClick={() => kam.dinleKoy(!kam.dinle)}>{kam.dinle ? 'Sesi kapat' : 'Sesi aç'}</button> : null; }
