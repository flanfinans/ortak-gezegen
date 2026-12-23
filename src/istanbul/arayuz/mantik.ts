/** Arayüzün saf hesapları (tarayıcısız sınanır): olayları sırayla "yansıtır", varlık özeti, adlar, arama. */
import { ORANLAR, SEMTLER, SIMGELER, otelKirasi, otelSayisi, type Hak, type Olay, type SemtTanim, type SimgeTanim, type Taraf } from '../../ortak/istanbul/kurallar';

export type SemtYer = SemtTanim & { x: number; z: number };
export type SimgeYer = SimgeTanim & { x: number; z: number };
export const YERLER = SEMTLER as SemtYer[];
export const SIMGE_YER = SIMGELER as SimgeYer[];
export const SIRA = new Map(YERLER.map((s, i) => [s.id, i]));
export const semtBul = (id: string) => YERLER[SIRA.get(id) ?? 0];
export const simgeBul = (id: string) => SIMGE_YER.find((s) => s.id === id) ?? SIMGE_YER[0];
export const adi = (t: Taraf) => ORANLAR.oyuncular[t];
/** Ferhat'ın / Volkan'ın */
export const adinin = (t: Taraf) => `${adi(t)}'ın`;
export const adina = (t: Taraf) => `${adi(t)}'a`;
export const para = (n: number) => `${Math.round(n).toLocaleString('tr-TR')} ${ORANLAR.paraAdi}`;
export type OdulHak = Extract<Hak, { tur: 'odul' }>;
export type SimgeHak = Extract<Hak, { tur: 'simge' }>;
export const kiraEtkisi = (s: SemtTanim, otel: number) => otel * otelKirasi(s);
export const semtOtel = otelSayisi;

/** Olayların ilk n tanesinden sonraki görünen durum: 0 boş, 1 Ferhat, 2 Volkan */
export type Gorunen = { sahip: Uint8Array; kapilan: Uint8Array; bakiye: Record<Taraf, number>; simge: Record<string, Taraf> };
const no = (t: Taraf) => (t === 'ferhat' ? 1 : 2);
export const tarafNo = no;
export const noTaraf = (n: number): Taraf | null => (n === 1 ? 'ferhat' : n === 2 ? 'volkan' : null);
export function yansit(olaylar: Olay[], n = olaylar.length): Gorunen {
  const g: Gorunen = { sahip: new Uint8Array(YERLER.length), kapilan: new Uint8Array(YERLER.length), bakiye: { ferhat: ORANLAR.baslangicBakiyesi, volkan: ORANLAR.baslangicBakiyesi }, simge: {} };
  const devret = (id: string, t: Taraf) => { const i = SIRA.get(id); if (i === undefined || g.sahip[i] === no(t)) return; g.sahip[i] = no(t); g.kapilan[i] = 0; };
  for (let k = 0; k < n && k < olaylar.length; k++) {
    const o = olaylar[k];
    if (o.tur === 'mac') { g.bakiye[o.kazanan] += o.kira; g.bakiye[o.kazanan === 'ferhat' ? 'volkan' : 'ferhat'] -= o.kira; }
    else if (o.tur === 'semt') devret(o.semt, o.kim);
    else if (o.tur === 'otel') { const i = SIRA.get(o.semt); if (i !== undefined) g.kapilan[i] += o.geri ? -o.adet : o.adet; }
    else if (o.tur === 'duello') { devret(o.istenen, o.kazanan); devret(o.konan, o.kazanan); }
    else if (o.tur === 'simge') g.simge[o.simge] = o.kim;
  }
  return g;
}
export const olayKimlik = (o: Olay) => `${o.tur}|${o.zaman}|${'macId' in o ? o.macId : 'seriId' in o ? o.seriId : 'istenen' in o ? o.istenen : ''}`;

export type Varlik = { semt: number; otel: number; kapilan: number; kira: number; simge: number };
export function varlikOzeti(g: Gorunen, t: Taraf): Varlik {
  const v: Varlik = { semt: 0, otel: 0, kapilan: 0, kira: 0, simge: 0 };
  YERLER.forEach((s, i) => {
    if (!g.sahip[i]) return;
    const benim = g.sahip[i] === no(t), n = benim ? otelSayisi(s) - g.kapilan[i] : g.kapilan[i];
    if (benim) v.semt++; else v.kapilan += n;
    v.otel += n; v.kira += n * otelKirasi(s);
  });
  for (const k of Object.values(g.simge)) if (k === t) v.simge++;
  return v;
}

/** Türkçe aramada büyük/küçük harf ve şapka farkı aranmaz */
export const sade = (s: string) => s.toLocaleLowerCase('tr-TR').replace(/[ıİ]/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/[âî]/g, (c) => (c === 'â' ? 'a' : 'i')).replace(/[^a-z0-9 ]/g, ' ');
export const GRUP_ADI = ['', '1. değer', '2. değer', '3. değer', '4. değer', '5. değer'];
export const tarihSaat = (iso: string) => new Date(iso).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' });
