/** Maç başı ekranının saf hesapları: hangi leg ne için, önerilen karşılık, ekranda okunan cümleler. Ekrana bağlı değildir; sınanır. */
import { ORANLAR, SEMTLER, bosOtel, cogunluk, evMi, itirazOlur, otelFiyati, otelleri, rakip, teklifDene, type Baslik, type Durum, type Olay, type OzelLeg, type Taraf } from '../../ortak/istanbul/kurallar';
import type { MacBasi, Teklif } from '../../ortak/istanbul/dokum';
import type { Yayin } from '../../ortak/istanbul/izleyici';
import { ATIS_ADI, adi, adina, adinin, para, semtBul, simgeBul } from '../arayuz/mantik';
import { ekli } from '../arayuz/ekler';

/** bos: bedava otel · sinir: iki semtten birer otel · duello: teklif edilen otel */
export type LegIsi = { leg: number; ne: 'bos' | 'sinir' | 'duello'; semt: string; karsi: string | null; adet: number; /** teklif eden */ kim?: Taraf };
/** Teklif sonuçta işlemiyor mu: itiraz edildi ya da kartla reddedildi (kurallardaki sırayla) */
export const teklifDustu = (d: Durum, l: readonly Teklif[], i: number) => (l[i].r === 1 && itirazOlur(d, l, i)) || (l[i].r === 2 && d.ekler[rakip(l[i].k)].duelloRed > l.slice(0, i).filter((x) => x.k === l[i].k && x.r === 2).length);
/** Legler 1–5 ne için oynanıyor; boş leg null */
export function legIsleri(d: Durum, bl: Baslik | null, mb: MacBasi): (LegIsi | null)[] {
  const y: (LegIsi | null)[] = [null, null, null, null, null], oz = bl?.ozel, l = mb.t ?? [];
  if (oz) y[oz.leg] = oz.tur === 'sinir' && !mb.i ? { leg: oz.leg, ne: 'sinir', semt: oz.a!, karsi: oz.b!, adet: 1 } : oz.semt && bosOtel(d, semtBul(oz.semt)) > 0 ? { leg: oz.leg, ne: 'bos', semt: oz.semt, karsi: null, adet: Math.min(ORANLAR.ozelLeg.adet, bosOtel(d, semtBul(oz.semt))) } : null;
  l.forEach((t, i) => { if (!teklifDustu(d, l, i) && !teklifDene(d, t, l.slice(0, i), oz ?? null)) y[t.o] = { leg: t.o, ne: 'duello', semt: t.a, karsi: t.b, adet: 1, kim: t.k }; });
  return y;
}
/** İzleyicinin göreceği: aynı semt iki kez yazılırsa tek otel düellosudur */
export const yayinLegleri = (l: readonly (LegIsi | null)[]): NonNullable<Yayin['l']> => l.flatMap((x) => (x ? [[x.leg, x.semt, x.ne === 'bos' ? null : x.ne === 'sinir' ? x.karsi : x.semt] as [number, string, string | null]] : []));
/** "Moda’daki 2 otel" */
export const legNeIcin = (x: Pick<LegIsi, 'ne' | 'semt' | 'karsi' | 'adet'>) => (x.ne === 'sinir' && x.semt !== x.karsi ? `${ekli(semtBul(x.semt).ad, 'a')} karşı ${semtBul(x.karsi!).ad}` : x.ne === 'sinir' ? `${ekli(semtBul(x.semt).ad, 'daki')} birer bina` : `${ekli(semtBul(x.semt).ad, 'daki')} ${x.ne === 'bos' && x.adet > 1 ? `${x.adet} bina` : 'bir bina'}`);
/** Özel legin duyurusu */
export function ozelSozu(d: Durum, o: OzelLeg, itiraz: boolean): { baslik: string; metin: string } {
  const s = o.tur === 'sinir' && !itiraz, n = o.semt ? Math.min(ORANLAR.ozelLeg.adet, bosOtel(d, semtBul(o.semt))) : 0;
  if (s && o.a === o.b) return { baslik: `${o.leg + 1}. leg ${ekli(semtBul(o.a!).ad, 'daki')} birer bina için`, metin: 'Kaybeden oradaki bir binasını kazanana verir.' };
  if (s) return { baslik: `${o.leg + 1}. leg: ${ekli(semtBul(o.a!).ad, 'a')} karşı ${semtBul(o.b!).ad}`, metin: 'İkiniz de birer bina koydunuz. Leg’i alan ikisini de alır.' };
  return n ? { baslik: `${o.leg + 1}. leg ${ekli(semtBul(o.semt!).ad, 'daki')} ${n > 1 ? `${n} bina` : 'bir bina'} için`, metin: 'Leg’i alana bedava, kaybeden bir şey vermez.' } : { baslik: `${o.leg + 1}. leg ödülsüz`, metin: 'Yakında boş bina kalmadı.' };
}
/** "Ferhat 4. leg’de Bebek’ten bir otel istiyor. Kaybederse Moda’dan bir otel verir." */
export const teklifSozu = (t: Teklif) => `${adi(t.k)} ${t.o + 1}. leg’de ${ekli(semtBul(t.a).ad, 'dan')} bir bina istiyor. Kaybederse ${karsilikSozu(t.a, t.b)} verir.`;
export const karsilikSozu = (a: string, b: string | null) => (b ? `${ekli(semtBul(b).ad, 'dan')} bir bina` : para(otelFiyati(semtBul(a))));
/** Kazanınca ne olur; semt el değiştiriyorsa onu söyler */
export function kazanirsan(d: Durum, k: Taraf, a: string, sen: boolean): string {
  const s = semtBul(a), x = d.semtler[a], n = cogunluk(s), y = rakip(k), senin = sen ? 'senin' : adinin(k);
  if (x[k] + 1 >= n && x[k] < n) return `${sen ? 'Kazanırsan' : 'Kazanırsa'} ${s.ad} ${senin} olur.`;
  if (x[y] >= n && x[y] - 1 < n) return `${sen ? 'Kazanırsan' : 'Kazanırsa'} ${s.ad} artık ${adinin(y)} olmaz.`;
  return `${sen ? 'Kazanırsan' : 'Kazanırsa'} ${ekli(s.ad, 'da')} ${x[k] + 1} bina${sen ? 'in' : 'i'} olur.`;
}
/** Verilebilecek karşılıklar, en uygunu başta: yakın değer, sahipliği bozmayan, bol olan. Sonda (parası yetiyorsa) akçe: null */
export function karsiliklar(d: Durum, k: Taraf, a: string): (string | null)[] {
  const s = semtBul(a), l = SEMTLER.filter((b) => b.id !== a && otelleri(d, b, k) > 0 && !evMi(d, b.id) && Math.abs(b.grup - s.grup) <= ORANLAR.teklif.grupFarki), bozar = (b: (typeof l)[number]) => (d.semtler[b.id][k] === cogunluk(b) ? 1 : 0);
  l.sort((p, q) => Math.abs(p.grup - s.grup) - Math.abs(q.grup - s.grup) || bozar(p) - bozar(q) || d.semtler[q.id][k] - d.semtler[p.id][k]);
  return [...l.map((b) => b.id), ...(d.bakiye[k] >= otelFiyati(s) ? [null] : [])];
}
/** Otel istenebilecek semtler: önce kazanınca senin olacaklar, sonra değerliler */
export function istenebilir(d: Durum, k: Taraf): string[] {
  const y = rakip(k), alir = (s: (typeof SEMTLER)[number]) => (d.semtler[s.id][k] + 1 === cogunluk(s) ? 1 : 0);
  return SEMTLER.filter((s) => otelleri(d, s, y) > 0 && !evMi(d, s.id) && karsiliklar(d, k, s.id).length).sort((p, q) => alir(q) - alir(p) || q.grup - p.grup || d.semtler[q.id][k] - d.semtler[p.id][k]).map((s) => s.id);
}
/** "Volkan’ın Galata Kulesi" · sahipsizse yalnız adı */
export const yapiSozu = (d: Pick<Durum, 'simgeler'>, id: string) => `${d.simgeler[id] ? `${adinin(d.simgeler[id])} ` : ''}${simgeBul(id).ad}`;
/** Leg ya da maç içi olayın kısa haberi */
export function icSoz(x: Olay): { kim: Taraf; baslik: string; metin: string; semt?: string } | null {
  if (x.tur === 'ozel-leg') return { kim: x.kazanan, semt: x.semt, baslik: `${adi(x.kazanan)} ${x.oyun}. leg’i aldı`, metin: `${ekli(semtBul(x.semt).ad, 'dan')} ${x.adet} bina ${adinin(x.kazanan)}${sahipSozu(x)}` };
  if (x.tur === 'otel-duello') return { kim: x.kazanan, ...(x.semt ? { semt: x.semt } : {}), baslik: `${adi(x.kazanan)} düelloyu kazandı`, metin: x.semt ? `${ekli(semtBul(x.semt).ad, 'dan')} bir bina ${adinin(x.kazanan)}${sahipSozu(x)}` : `${para(x.akce)} ${adina(x.kazanan)}` };
  if (x.tur === 'atis') return { kim: x.kim, ...(x.semt ? { semt: x.semt } : {}), baslik: `${adi(x.kim)}: ${ATIS_ADI[x.ne]}`, metin: [x.akce ? para(x.akce) : '', x.semt ? `${semtBul(x.semt).ad} semtinde 1 bina` : '', x.ne === 'big-fish' && x.bitirdi && x.akce <= ORANLAR.atisOdul.bigFish ? 'istediği sahipsiz semt' : ''].filter(Boolean).join(' ve ') };
  if (x.tur === 'duello-red') return { kim: x.kim, baslik: `${adi(x.kim)} düelloyu reddetti`, metin: `${semtBul(x.istenen).ad} binası için kart kullandı` };
  return null;
}
const sahipSozu = (x: Olay) => { const s = x.s?.find((q) => q[1]); return s ? `. ${semtBul(s[0]).ad} artık ${adinin(s[1]!)}` : ''; };
