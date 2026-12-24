/** Arayüzün saf hesapları (tarayıcısız sınanır): olayları sırayla "yansıtır", varlık özeti, adlar, arama. */
import { ORANLAR, SEMTLER, SIMGELER, TARAFLAR, kiraToplami, otelKirasi, otelSayisi, otelleri, rakip, sehirDegeri, type Durum, type Hak, type Olay, type SemtTanim, type SimgeTanim, type Taraf } from '../../ortak/istanbul/kurallar';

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
export const para = (n: number) => `${Math.round(n).toLocaleString('tr-TR')} ${ORANLAR.paraAdi}`;
export type OdulHak = Extract<Hak, { tur: 'odul' }>;
export type SimgeHak = Extract<Hak, { tur: 'simge' }>;
export const kiraEtkisi = (s: SemtTanim, otel: number) => otel * otelKirasi(s);
export const semtOtel = otelSayisi;

/** Olayların ilk n tanesinden sonraki görünen durum: 0 boş, 1 Ferhat, 2 Volkan */
export type Gorunen = { sahip: Uint8Array; kapilan: Uint8Array; /** boş semtte alınmış oteller: [Ferhat, Volkan] × semt */ bos: Uint8Array; ev: Uint8Array; bakiye: Record<Taraf, number>; simge: Record<string, Taraf>; baskan: Taraf | null };
const no = (t: Taraf) => (t === 'ferhat' ? 1 : 2);
export const tarafNo = no;
export const noTaraf = (n: number): Taraf | null => (n === 1 ? 'ferhat' : n === 2 ? 'volkan' : null);
export function yansit(olaylar: Olay[], n = olaylar.length): Gorunen {
  const g: Gorunen = { sahip: new Uint8Array(YERLER.length), kapilan: new Uint8Array(YERLER.length), bos: new Uint8Array(YERLER.length * 2), ev: new Uint8Array(YERLER.length), baskan: null, bakiye: { ferhat: ORANLAR.baslangicBakiyesi, volkan: ORANLAR.baslangicBakiyesi }, simge: {} };
  const devret = (id: string, t: Taraf) => { const i = SIRA.get(id); if (i === undefined || g.sahip[i] === no(t)) return; g.kapilan[i] = g.sahip[i] ? 0 : g.bos[i * 2 + 2 - no(t)]; g.bos[i * 2] = g.bos[i * 2 + 1] = 0; g.sahip[i] = no(t); };
  const kasa = (t: Taraf, m: number) => { g.bakiye[t] += m; }, kap = (id: string, m: number) => { const i = SIRA.get(id); if (i !== undefined) g.kapilan[i] += m; }, evKur = (id: string, m: number) => { const i = SIRA.get(id); if (i !== undefined) g.ev[i] += m; };
  for (let k = 0; k < n && k < olaylar.length; k++) {
    const o = olaylar[k];
    if (o.tur === 'mac') { kasa(o.kazanan, o.kira); kasa(rakip(o.kazanan), -o.kira); if (o.vergi) { kasa(o.vergi.kim, o.vergi.tutar); kasa(rakip(o.vergi.kim), -o.vergi.tutar); } }
    else if (o.tur === 'kart') { const e = o.etki; for (const t of TARAFLAR) kasa(t, e.bakiye?.[t] ?? 0); if (e.otel) kap(e.otel.semt, e.otel.geri ? -1 : 1); if (e.ev) evKur(e.ev.semt, e.ev.adet); if (e.bos) { const i = SIRA.get(e.bos); if (i !== undefined) g.bos[i * 2 + no(o.kim) - 1]++; } }
    else if (o.tur === 'anlik-duello') kap(o.alinan, 1);
    else if (o.tur === 'ev') evKur(o.semt, o.adet);
    else if (o.tur === 'baskan') g.baskan = o.kim;
    else if (o.tur === 'semt') devret(o.semt, o.kim);
    else if (o.tur === 'otel') { const i = SIRA.get(o.semt); if (i !== undefined) g.kapilan[i] += o.geri ? -o.adet : o.adet; }
    else if (o.tur === 'duello') { devret(o.istenen, o.kazanan); devret(o.konan, o.kazanan); }
    else if (o.tur === 'simge') g.simge[o.simge] = o.kim;
  }
  return g;
}
export const olayKimlik = (o: Olay) => `${o.tur}|${o.zaman}|${'macId' in o ? o.macId : 'seriId' in o ? o.seriId : 'istenen' in o ? o.istenen : 'ay' in o ? o.ay : 'olayId' in o ? o.olayId : ''}${o.tur === 'kart' ? `|${o.kart}` : 'oyun' in o ? `|${o.oyun}` : ''}`;

export type Varlik = { semt: number; otel: number; kapilan: number; ev: number; kira: number; simge: number; deger: number };
/** Görünen durumun özeti; süren etkiler verilirse kira onlarla hesaplanır */
export function varlikOzeti(g: Gorunen, t: Taraf, sure?: Pick<Durum, 'etkiler' | 'an'>): Varlik {
  const v: Varlik = { semt: 0, otel: 0, kapilan: 0, ev: 0, kira: 0, simge: 0, deger: 0 }, d = gorunenDurum(g);
  YERLER.forEach((s, i) => {
    const n = otelleri(d, s, t); if (g.sahip[i] === no(t)) { v.semt++; v.ev += g.ev[i]; } else v.kapilan += n;
    v.otel += n;
  });
  for (const k of Object.values(g.simge)) if (k === t) v.simge++;
  v.kira = kiraToplami(sure ? { ...d, ...sure } : d, t); v.deger = sehirDegeri(d, t);
  return v;
}
/** Görünen durumu kural işlevlerinin beklediği biçime çevirir */
export function gorunenDurum(g: Gorunen): Pick<Durum, 'semtler' | 'simgeler'> {
  const semtler: Durum['semtler'] = {};
  YERLER.forEach((s, i) => { const f = g.bos[i * 2], w = g.bos[i * 2 + 1]; semtler[s.id] = { sahip: noTaraf(g.sahip[i]), kapilan: g.kapilan[i], ...(g.ev[i] ? { ev: g.ev[i] } : {}), ...(f || w ? { bos: { ...(f ? { ferhat: f } : {}), ...(w ? { volkan: w } : {}) } } : {}) }; });
  return { semtler, simgeler: g.simge };
}

/** Türkçe aramada büyük/küçük harf ve şapka farkı aranmaz */
export const sade = (s: string) => s.toLocaleLowerCase('tr-TR').replace(/[ıİ]/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/[âî]/g, (c) => (c === 'â' ? 'a' : 'i')).replace(/[^a-z0-9 ]/g, ' ');
export const GRUP_ADI = ['', '1. değer', '2. değer', '3. değer', '4. değer', '5. değer'];
export const tarihSaat = (iso: string) => new Date(iso).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' });
