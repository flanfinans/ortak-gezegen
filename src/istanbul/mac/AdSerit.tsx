/** Autodarts bağlantısının maç ekranındaki küçük şeridi: ne bekleniyor, ne soruluyor. Skor akarken hiçbir şey görünmez. */
import { kopru } from '../../kopru';
import type { OtoKisi } from '../../ortak/istanbul/autodarts';
import { adi } from '../arayuz/mantik';
import { OTO } from '../../ortak/istanbul/oto';
import { SEBEP, type AdNeden, type AutodartsOkuma } from './autodarts';
import { ekIste } from './ekIste';

/** Panel sayfayı açabiliyor ve burası bilgisayar (telefonda açılan sayfadan skor alınmaz) */
export const autodartsAcilir = () => kopru.yetenek('autodarts-ac') && matchMedia('(pointer: fine)').matches;
/** Son açma denemesi: tarayıcı engellediyse maç ekranında büyük düğme durur, açıldıysa sayfanın ses vermesi biraz beklenir */
/** Eklenti arka planda açabiliyor mu; eski sürümü sayfayı öne getirir, maç ortasında ona bir daha sorulmaz */ let arkadaOlur: boolean | null = null;
const PAY = { /** yeni açılan sayfanın ilk sesi */ ilk: 20_000, /** daha önce ses vermiş sayfa */ sonra: 6_000 }; let acma: { oldu: boolean; an: number; goruldu?: boolean } | null = null; const dinleyen = new Set<() => void>(), haber = () => { for (const f of dinleyen) f(); };
const koy = (oldu: boolean) => { acma = { oldu, an: Date.now() }; haber(); if (oldu) for (const ms of [PAY.sonra, PAY.ilk]) setTimeout(haber, ms + 200); }, iste = (v: { yalniz?: 'eklenti'; kart?: boolean; arkada?: boolean }) => kopru.istek('autodarts-ac', v).then((c) => { if (v.arkada) arkadaOlur = c.acildi && !!c.arkada; return !!c.acildi; }, () => false);
export const acmaDinle = (f: () => void) => { dinleyen.add(f); return () => { dinleyen.delete(f); }; };
/** Büyük düğme: dokunuşun içinde çağrılır */
export const autodartsAc = () => { if (autodartsAcilir()) void iste({}).then(koy); };
/**
 * "Başlat" ve "Süren maç": Autodarts bu bilgisayarda kapalıysa eklenti onu arka planda açar; oyun önde kalır, açık sayfa öne getirilmez.
 * Eklenti yoksa sayfa açılmaz (açılsa da skor gelmez, üstelik oyunun önüne geçer): maç ekranında "Autodarts'ı aç" düğmesi durur.
 */
export async function autodartsSayfasi(): Promise<void> {
  if (!autodartsAcilir()) return; if (kopru.yetenek('autodarts-getir') && (await iste({ yalniz: 'eklenti', arkada: true }))) { koy(true); return; }
  const c = await ekIste({ t: 'oto-bak' }).catch(() => null); koy(!!c?.oto && c.simdi - c.oto.sayfa <= OTO.sessiz);
}
/** Maç sürerken sayfa kapandı: arka planda yeniden açılır. Üst üste açılmasın diye aralıklı; maç başına en çok sekiz kez */
const YENIDEN = { ara: 20_000, enCok: 8 }; let yeniden = { n: 0, son: 0, b: 0 };
export function sayfayiAcikTut(mac: number, yas: number | null): void {
  if (yeniden.b !== mac) yeniden = { n: 0, son: 0, b: mac }; if (yas === null || yas <= OTO.sessiz || !autodartsAcilir() || !kopru.yetenek('autodarts-getir') || arkadaOlur === false || yeniden.n >= YENIDEN.enCok || Date.now() - yeniden.son < YENIDEN.ara) return;
  yeniden.son = Date.now(); yeniden.n++; void iste({ yalniz: 'eklenti', arkada: true }).then((oldu) => { if (oldu) koy(true); });
}
/** Bu bilgisayarda sayfa görünmüyor: 'ac' büyük düğme, 'aciliyor' az önce açıldı, null gerek yok */
export function acmaHali(yas: number | null): 'ac' | 'aciliyor' | null {
  if (!autodartsAcilir()) return null; const g = acma ? Date.now() - acma.an : Infinity, kapali = yas !== null && yas > OTO.sessiz;
  if (acma && yas !== null && !kapali) acma.goruldu = true;
  if (acma?.oldu && g < (acma.goruldu ? PAY.sonra : PAY.ilk)) return kapali ? 'aciliyor' : null; return kapali || (acma && !acma.oldu && (yas === null || yas > g)) ? 'ac' : null;
}
/** Son açma denemesini tarayıcı engelledi */
const acilamadi = () => autodartsAcilir() && acma?.oldu === false;
export const AcDugmesi = () => <button type="button" className="is-ana ad-ac" onClick={autodartsAc}>Autodarts’ı aç</button>;
const NEDEN: Record<Exclude<AdNeden, ''>, string> = { baglanti: 'Bağlantı koptu. Puanı tuşla girin, dönünce eksikler tamamlanır.', sayfa: 'Autodarts sayfası kapalı. Bilgisayarda açın ya da puanı tuşla girin.', eklenti: 'Eklentisi bağlı bilgisayar yok. Puanı tuşla girin.', taban: 'Autodarts’ta 501 oynanmıyor. Puanı tuşla girin.' };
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
  const ac = o.hal === 'calisiyor' || o.neden === 'baglanti' || o.neden === 'eklenti' ? null : acmaHali(o.sayfaYasi); if (ac === 'aciliyor') return serit('', 'Autodarts açılıyor.');
  if (ac === 'ac') return serit(' is-uyari is-ad-ac', o.hal === 'baska' || o.hal === 'bekliyor' ? 'Autodarts bu bilgisayarda açılmadı.' : 'Autodarts sayfası kapalı. Açın ya da puanı tuşla girin.', <AcDugmesi />);
  if (o.durum?.sebep && o.hal !== 'baska') return serit(' is-uyari', SEBEP[o.durum.sebep]);
  if (o.hal === 'koptu' && o.neden === 'eklenti' && acilamadi()) return serit(' is-uyari is-ad-ac', 'Autodarts açılmadı. Eklentisi bağlı bilgisayar da yok, puan tuşla girilir.', <AcDugmesi />);
  if (o.hal === 'koptu') return serit(' is-uyari', NEDEN[o.neden || 'baglanti'], o.neden === 'eklenti' && autodartsAcilir() ? <button type="button" onClick={autodartsAc}>Autodarts’ı aç</button> : undefined);
  if (o.hal === 'bekliyor') return serit('', 'Autodarts’ta maçı açın, skor kendiliğinden gelir.', autodartsAcilir() ? <button type="button" onClick={autodartsAc}>Autodarts’ı aç</button> : undefined);
  return null;
}
