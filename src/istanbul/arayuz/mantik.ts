/** Arayüzün saf hesapları (tarayıcısız sınanır): olayları sırayla "yansıtır", varlık özeti, adlar, arama. */
import { ekli } from './ekler';
import { ORANLAR, SEMTLER, SIMGELER, bosOtel, cogunluk, kiraToplami, rakip, sehirDegeri, yapiToplami, type Durum, type Evler, type Hak, type Olay, type SemtTanim, type SimgeTanim, type Taraf } from '../../ortak/istanbul/kurallar';

export type SemtYer = SemtTanim & { x: number; z: number };
export type SimgeYer = SimgeTanim & { x: number; z: number };
export const YERLER = SEMTLER as SemtYer[];
export const SIMGE_YER = SIMGELER as SimgeYer[];
export const SIRA = new Map(YERLER.map((s, i) => [s.id, i]));
export const semtBul = (id: string) => YERLER[SIRA.get(id) ?? 0];
export const simgeBul = (id: string) => SIMGE_YER.find((s) => s.id === id) ?? SIMGE_YER[0];
export const adi = (t: Taraf) => ORANLAR.oyuncular[t];
/** Ferhat'ın / Volkan'ın */
export const adinin = (t: Taraf) => `${adi(t)}’ın`;
export const adina = (t: Taraf) => `${adi(t)}’a`;
/** Ferhat’ta / Volkan’da */
export const adida = (t: Taraf) => ekli(adi(t), 'da');
export const para = (n: number) => `${Math.round(n).toLocaleString('tr-TR')} ${ORANLAR.paraAdi}`;
export type SimgeHak = Extract<Hak, { tur: 'simge' }>;
export type FishHak = Extract<Hak, { tur: 'big-fish' }>;
/** Oyunda sahibi olabilen yapılar (ibadet yapıları şehirde görünür, oyuna girmez) */
export const YAPILAR = SIMGE_YER.filter((s) => s.tur !== 'ibadet');

/** Olayların ilk n tanesinden sonraki görünen durum. f, v: semtteki oteller */
export type Gorunen = { f: Uint8Array; v: Uint8Array; ev: Uint8Array; bakiye: Record<Taraf, number>; simge: Record<string, Taraf>; baskan: Taraf | null; evler: Evler };
const no = (t: Taraf) => (t === 'ferhat' ? 1 : 2);
export const tarafNo = no;
export const noTaraf = (n: number): Taraf | null => (n === 1 ? 'ferhat' : n === 2 ? 'volkan' : null);
/** Her olay ne değiştirdiğini kendi fişinde taşır (kurallar.ts → Fis); burada yalnız toplanır */
export function yansit(olaylar: Olay[], n = olaylar.length): Gorunen {
  const g: Gorunen = { f: new Uint8Array(YERLER.length), v: new Uint8Array(YERLER.length), ev: new Uint8Array(YERLER.length), baskan: null, bakiye: { ferhat: ORANLAR.baslangicBakiyesi, volkan: ORANLAR.baslangicBakiyesi }, simge: {}, evler: { ferhat: null, volkan: null } };
  const evKur = (id: string, m: number) => { const i = SIRA.get(id); if (i !== undefined) g.ev[i] += m; };
  for (let k = 0; k < n && k < olaylar.length; k++) {
    const o = olaylar[k];
    if (o.k) { g.bakiye.ferhat += o.k.ferhat ?? 0; g.bakiye.volkan += o.k.volkan ?? 0; }
    if (o.p) for (const [id, t, m] of o.p) { const i = SIRA.get(id); if (i !== undefined) g[t === 'ferhat' ? 'f' : 'v'][i] += m; }
    if (o.tur === 'ev') evKur(o.semt, o.adet); else if (o.tur === 'kart' && o.etki.ev) evKur(o.etki.ev.semt, o.etki.ev.adet);
    else if (o.tur === 'baskan') g.baskan = o.kim; else if (o.tur === 'simge') g.simge[o.simge] = o.kim; else if (o.tur === 'buyuk-mac') g.simge[o.yapi] = o.kim; else if (o.tur === 'ev-sec') g.evler = o.evler;
  }
  return g;
}
/** Haritadaki renk: 0 boş, 1 Ferhat, 2 Volkan, 3 ikisinin de oteli var ama sahibi yok (iki renk çizgili) */
export function renkler(g: Pick<Gorunen, 'f' | 'v'>): Uint8Array { return Uint8Array.from(YERLER, (s, i) => { const c = cogunluk(s); return g.f[i] >= c ? 1 : g.v[i] >= c ? 2 : g.f[i] && g.v[i] ? 3 : 0; }); }
/** n numaralı otel (1'den) kimin: Ferhat'ınkiler baştan, Volkan'ınkiler sondan dizilir; aradakiler boş */
export const otelKimin = (f: number, v: number, toplam: number, n: number): 0 | 1 | 2 => (n <= f ? 1 : n > toplam - v ? 2 : 0);
/** Tarafın semtteki otellerinin numaraları: son alınanlar ortaya en yakın olanlardır */
export const otelAraligi = (t: Taraf, adet: number, toplam: number, son = adet): [number, number] => (t === 'ferhat' ? [adet - son + 1, adet] : [toplam - adet + 1, toplam - adet + son]);
export const olayKimlik = (o: Olay) => `${o.tur}|${o.zaman}|${'macId' in o ? o.macId : 'seriId' in o ? o.seriId : 'hamleId' in o ? o.hamleId : 'ay' in o ? o.ay : 'gun' in o ? o.gun : 'olayId' in o ? o.olayId : ''}${o.tur === 'kart' ? `|${o.kart}|${o.kim}` : 'oyun' in o ? `|${o.oyun}` : ''}`;

export type Varlik = { semt: number; otel: number; ev: number; /** bir gecelik */ kira: number; yapiKira: number; simge: number; deger: number };
/** Görünen durumun özeti; süren etkiler verilirse kira onlarla hesaplanır */
export function varlikOzeti(g: Gorunen, t: Taraf, sure?: Pick<Durum, 'etkiler' | 'an'>): Varlik {
  const v: Varlik = { semt: 0, otel: 0, ev: 0, kira: 0, yapiKira: 0, simge: 0, deger: 0 }, d = gorunenDurum(g), r = renkler(g), k = t === 'ferhat' ? g.f : g.v;
  YERLER.forEach((_, i) => { v.otel += k[i]; if (r[i] === no(t)) { v.semt++; v.ev += g.ev[i]; } });
  for (const q of Object.values(g.simge)) if (q === t) v.simge++;
  v.kira = kiraToplami(sure ? { ...d, ...sure } : d, t); v.yapiKira = yapiToplami(d, t); v.deger = sehirDegeri(d, t);
  return v;
}
/** Görünen durumu kural işlevlerinin beklediği biçime çevirir */
export function gorunenDurum(g: Gorunen): Pick<Durum, 'semtler' | 'simgeler'> {
  const semtler: Durum['semtler'] = {}, r = renkler(g);
  YERLER.forEach((s, i) => { semtler[s.id] = { sahip: noTaraf(r[i]), ferhat: g.f[i], volkan: g.v[i], ...(g.ev[i] ? { ev: g.ev[i] } : {}) }; });
  return { semtler, simgeler: g.simge };
}
/** "Sen 4 · Volkan 2 · boş 6" */
export const paylar = (d: Pick<Durum, 'semtler'>, s: SemtTanim, ben: Taraf) => { const x = d.semtler[s.id]; return { ben: x[ben], o: x[rakip(ben)], bos: bosOtel(d, s) }; };
/** Tarafın semtin sahibi olması için eksik otel; olamıyorsa null */
export const eksikOtel = (d: Pick<Durum, 'semtler'>, s: SemtTanim, t: Taraf): number | null => { const n = cogunluk(s) - d.semtler[s.id][t]; return n <= 0 ? 0 : n <= bosOtel(d, s) ? n : null; };

/** Türkçe aramada büyük/küçük harf ve şapka farkı aranmaz */
export const sade = (s: string) => s.toLocaleLowerCase('tr-TR').replace(/[ıİ]/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/[âî]/g, (c) => (c === 'â' ? 'a' : 'i')).replace(/[^a-z0-9 ]/g, ' ');
export const tarihSaat = (iso: string) => new Date(iso).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' });
