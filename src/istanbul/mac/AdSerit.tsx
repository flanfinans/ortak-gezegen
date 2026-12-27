/** Autodarts bağlantısının maç ekranındaki küçük şeridi: ne bekleniyor, ne soruluyor. Skor akarken hiçbir şey görünmez. */
import { kopru } from '../../kopru';
import type { OtoKisi } from '../../ortak/istanbul/autodarts';
import { adi } from '../arayuz/mantik';
import type { AdNeden, AutodartsOkuma } from './autodarts';

/** Panel sayfayı açabiliyorsa. Dokunuşun içinde, beklemeden çağrılır */
export const autodartsAcilir = () => kopru.yetenek('autodarts-ac');
export const autodartsAc = () => { if (autodartsAcilir()) void kopru.istek('autodarts-ac', {}).catch(() => null); };
const NEDEN: Record<Exclude<AdNeden, ''>, string> = { baglanti: 'Bağlantı koptu. Puanı tuşla girin, dönünce eksikler tamamlanır.', sayfa: 'Autodarts sayfası kapalı. Sayfayı açın ya da puanı tuşla girin.', eklenti: 'Eklentisi bağlı bilgisayar yok. Puanı tuşla girin.', taban: 'Autodarts’ta 501 oynanmıyor. Puanı tuşla girin.' };
/** Hangi hesabın kim olduğu adından anlaşılıyorsa o sıra önce gelir */
export const kimSirasi = (k: [OtoKisi, OtoKisi]): [1 | 2, 1 | 2] => { const x = k.map((q) => q.ad.toLocaleLowerCase('tr')); return x[0].includes('volkan') || x[1].includes('ferhat') ? [2, 1] : [1, 2]; };
export const kimAdi = (n: 1 | 2) => adi(n === 1 ? 'ferhat' : 'volkan');

export function adSerit(o: AutodartsOkuma) {
  const s = o.soru, tusla = <button type="button" onClick={() => o.tusla()}>Tuşla gir</button>, serit = (sinif: string, yazi: string, dugme?: React.ReactNode) => <div className={`mc-serit${sinif}`} role="status"><span>{yazi}</span>{dugme}</div>;
  if (o.elle) return serit('', 'Puanlar tuşla giriliyor.', <button type="button" onClick={() => o.don()}>Autodarts’a dön</button>);
  if (s?.t === 'kim') { const y = kimSirasi(s.kisi), z: [1 | 2, 1 | 2] = [y[1], y[0]], ad = (n: [1 | 2, 1 | 2]) => `${s.kisi[0].ad} ${kimAdi(n[0])}, ${s.kisi[1].ad} ${kimAdi(n[1])}`; return serit(' is-soru', 'Autodarts’taki hesaplar kimin? Bir kez sorulur.', <><button type="button" className="is-ana" onClick={() => void o.kimler(y)}>{ad(y)}</button><button type="button" onClick={() => void o.kimler(z)}>{ad(z)}</button><button type="button" onClick={() => void o.kimler([0, 0])}>Bu bizim maçımız değil</button></>); }
  if (s?.t === 'once') return serit(' is-soru', `Autodarts’ta bu maçın ${s.n} leg’i bitmiş. Bu sete sayılsın mı?`, <><button type="button" className="is-ana" onClick={() => void o.once(true)}>Evet, say</button><button type="button" onClick={() => void o.once(false)}>Hayır</button></>);
  if (s?.t === 'kazanan') return serit(' is-soru', `Autodarts’ta ${s.leg + 1}. leg’i ${kimAdi(s.kim)} almış, burada öbürü görünüyor.`, <><button type="button" className="is-ana" onClick={() => o.cevap(true)}>Autodarts doğru</button><button type="button" onClick={() => o.cevap(false)}>Böyle kalsın</button></>);
  if (s?.t === 'son-leg') return serit(' is-soru', `Autodarts’ta ${s.leg + 1}. leg’i ${kimAdi(s.kim)} almış, set bitiyor. Doğru mu?`, <><button type="button" className="is-ana" onClick={() => o.cevap(true)}>Evet, seti bitir</button><button type="button" onClick={() => o.cevap(false)}>Hayır, tuşla gir</button></>);
  if (s?.t === 'geride') return serit(' is-soru', `Tuşla girilen ${s.n} tur Autodarts’ta yok. Hangisi doğru?`, <><button type="button" onClick={() => o.cevap(true)}>Autodarts doğru</button><button type="button" className="is-ana" onClick={() => o.cevap(false)}>Buradaki doğru, tuşla sürdür</button></>);
  if (s?.t === 'puan') return serit(' is-uyari', 'Autodarts’taki puan buradakiyle uyuşmuyor.', tusla);
  if (o.hal === 'koptu') return serit(' is-uyari', NEDEN[o.neden || 'baglanti'], (o.neden === 'sayfa' || o.neden === 'eklenti') && autodartsAcilir() ? <button type="button" onClick={autodartsAc}>Autodarts’ı aç</button> : undefined);
  if (o.hal === 'bekliyor') return serit('', 'Autodarts’ta maçı açın, skor kendiliğinden gelir.');
  return null;
}
