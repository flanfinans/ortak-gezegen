/**
 * Ortak canlı maçın panel tarafı. Kurallar src/ortak/istanbul/canli.ts içindedir; burada yalnız gidiş geliş var:
 *  - yazılan puan önce ekranda görünür, sonra gider; cevap gelmezse aynı anahtarla yeniden gönderilir (ikinci kez yazılmaz)
 *  - istekler tek tek gider, böylece eski bir cevap yeninin üstüne yazamaz
 *  - sunucu reddederse ekrandaki tahmin silinir, gerçek skor görünür
 * Ekrana ve React'e bağlı değildir; sınamalar iki istemciyi kopan bir ağda birbirine karşı oynatır.
 */
import { CANLI_METNI, acikMi, basAnlasma, sonDiger, type KapananDavet, type SiradakiPlan, burada, canliDuzelt, canliHesap, okuyor, type CanliCevap, type CanliIs, type CanliKip, type CanliMacDTO, type CanliOlay } from '../../ortak/istanbul/canli';
import { BASLANGIC_PUANI, macAc, ozelOlur, type MacOlayi, type No } from '../../ortak/istanbul/mac';
import type { Taraf } from '../../ortak/istanbul/kurallar';

export type OrtakIstek = { (ad: 'canli-ac', v: { ba: No; kip: CanliKip; u: number }): Promise<CanliCevap>; (ad: 'canli-bak', v: { surum?: number; gor?: boolean }): Promise<CanliCevap>; (ad: 'canli-yaz', v: { mac: number; n: number; k: string; o: CanliIs }): Promise<CanliCevap> };
type Sira = { mac: number; n: number; k: string; o: CanliIs; coz: (c: CanliCevap | null) => void };
/** Yoklama aralıkları (ms): maç ekranında, maç var ama ekranda değil, maç yok, pencere arkada */
export const ARA = { mac: 900, var: 2500, yok: 5000, arka: 15000, sure: 7000 };

/** İşin ekranda hemen görünecek sonucu; sunucunun yapacağının aynısı, bilinemiyorsa null */
export function tahminEt(ba: No, e: readonly CanliOlay[], o: CanliIs): CanliOlay[] | null {
  const uc = (y: CanliOlay[], ok?: number) => { const d = canliHesap(ba, y), b = d?.bekleyen; return !d ? null : b && (b.enAz === 3 || ok !== undefined) ? [...y, ok && ok >= b.enAz ? -ok : -3] : y; };
  const isaretli = (y: CanliOlay[] | null, x: 'd' | 't') => { const z = y && [...y, { t: 'x' as const, x }]; return z && canliHesap(ba, z) ? z : y; }, sonSira = (x: CanliOlay | undefined) => typeof x === 'object' && x.t === 'sira';
  if (o.t === 'atis') { if (!o.x) return uc([...e, o.p], o.ok); let y = uc([...e, o.p]); if (y && canliHesap(ba, y)!.bekleyen && ozelOlur(o.p).includes(o.x)) y = [...y, -3]; return isaretli(y && uc(y, o.ok), o.x); }
  if (o.t === 'bitti') return canliHesap(ba, e)?.bekleyen ? uc(o.ok ? [...e, -o.ok] : [...e], o.ok) : null; if (o.t === 'ozel') { const y = isaretli([...e], o.x); return y && y.length > e.length ? y : null; } if (o.t === 'son-diger') return sonDiger(ba, e);
  if (o.t === 'sira') { const d = canliHesap(ba, e); return !d || !e.length || d.sira === o.kim || d.bekleyen || d.kazanan ? null : sonSira(e.at(-1)) ? e.slice(0, -1) : [...e, { t: 'sira' }]; }
  if (o.t === 'geri') { if (sonSira(e.at(-1))) return e.slice(0, -1); const d = canliHesap(ba, e); const i = d ? Math.max(d.son[1], d.son[2]) : -1; return i < 0 ? null : e.slice(0, i); }
  if (o.t === 'duzelt') { const y = canliDuzelt(ba, e, o.i, o.p); return y && uc(y, o.ok); } return null;
}
/** Sunucudaki sıra → ekranın okuduğu ortak maç olayları */
export const ortakOlaylar = (m: CanliMacDTO, e: readonly CanliOlay[], ad: [string, string]): MacOlayi[] | null => macAc({ s: 1, b: m.b, z: m.z, ad, ba: m.ba, p: BASLANGIC_PUANI, k: '', e: [...e], ...(m.m ? { m: basAnlasma(m.m) } : {}), u: m.u, ...(m.yak?.length ? { y: m.yak } : {}) });

export class OrtakIstemci {
  mac: CanliMacDTO | null = null; bagli = true; uyari = ''; /** en az bir cevap geldi */ hazir = false; /** ortak alanın sürümü (1: istanbul-2.sql çalışmamış) */ s = 1; /** yeni özellikler: 4 = istanbul-4.sql çalışmış (bitiren ok sorulmaz, kalıcı sohbet, düzeltme) */ v = 0; /** günü gelen ilk ileri tarihli maç; undefined: ortak alan söylemiyor */ plan: SiradakiPlan | null | undefined = undefined; ben: Taraf | null = null; kapanan: KapananDavet[] = []; /** karşı tarafın kaydetmeden bitirdiği maçlar (istanbul-9.sql) */ kaydetmeden: KapananDavet[] = []; panel: Record<Taraf, number> | null = null; /** Autodarts bağlantısı açık mı (istanbul-5.sql yoksa hep false) */ oto = false; /** skoru bu cihaz okuyor: maç ekranı kapalıyken de "burada" sayılır */ okuyan = false;
  /** bu cihaz maç ekranında ve puan girebilir; yalnız izleyen ekran için false */ gor = false; /** maç ekranı açık (sık yokla) */ ekranda = false; arkada = false;
  /** yeni iş geldi: beklemeden gönder */ uyandir: () => void = () => {};
  private kuyruk: Sira[] = []; private no = 0; private kay = 0; private hata = 0; private zincir: Promise<unknown> = Promise.resolve(); private imza = '';
  constructor(private a: { istek: OrtakIstek; cihaz: string; ben: () => Taraf; saat: () => number; degisti: () => void; /** kayıtların değişiklik imzası (istanbul-11.sql) */ iz?: (iz: string) => void }) {}
  /** sunucunun saati (ms) */
  simdi() { return this.a.saat() + this.kay; }
  /** sunucudaki sıra + henüz gitmemiş olanlar */
  e(): CanliOlay[] { const m = this.mac; if (!m) return []; let e = m.e; for (const s of this.kuyruk) e = (s.o.t === 'geri' && e === m.e && m.duz?.ne === 'son' && m.duz.n === e.length ? m.duz.once : tahminEt(m.ba, e, s.o)) ?? e; return e; }
  get bekleyen() { return this.kuyruk.length; }
  /** Son verilen işin numarası. Kopukken bir puan bekleyen "oklar"ın yerini alır: bekleyen sayısı değişmez, skor değişir */
  get sonIs() { return this.no; }
  acik() { return !!this.mac && acikMi(this.mac); }
  private bildir() {
    const m = this.mac, t = this.simdi(), i = [m?.id, m?.surum, this.kapanan.map((x) => `${x.id}${x.kapanis.kayit ?? ''}`).join(), this.kaydetmeden.map((x) => x.id).join(), this.panel && [this.panel.ferhat > 0, this.panel.volkan > 0].join(), this.kuyruk.map((s) => s.k).join(), this.plan && [this.plan.id, this.plan.saat, this.plan.final].join(), this.v, this.oto, this.bagli, this.uyari, this.hazir, m && burada(m, 'ferhat', t), m && burada(m, 'volkan', t), m && okuyor(m, t)].join('|'); if (i === this.imza) return; this.imza = i; this.a.degisti();
  }
  private al(c: CanliCevap, t0: number) {
    if (c.iz) this.a.iz?.(c.iz); const t1 = this.a.saat(); this.kay = c.simdi - (t0 + t1) / 2; this.hazir = true; this.bagli = true; this.hata = 0; if (c.panel) this.panel = c.panel; if (c.s) { this.s = c.s; this.v = c.v ?? 0; this.oto = c.oto === true; if (c.plan !== undefined) this.plan = c.plan; this.ben = c.ben ?? this.ben; this.kapanan = c.kapanan ?? []; this.kaydetmeden = c.kaydetmeden ?? []; }
    if (c.degismedi) { if (this.mac && c.gorulme) this.mac = { ...this.mac, gorulme: c.gorulme }; return; }
    if (this.kuyruk.length && c.mac?.id !== this.kuyruk[0].mac) this.bosalt(); this.mac = c.mac;
  }
  private bosalt() { const l = this.kuyruk; this.kuyruk = []; for (const s of l) s.coz(null); }
  private sirayla<T>(f: () => Promise<T>): Promise<T> { const p = this.zincir.then(f, f); this.zincir = p.catch(() => null); return p; }
  /** Cevap gecikirse beklemeyi bırakır; istek yine de ulaşmış olabilir, aynı anahtar bunun içindir */
  private async sureli(p: Promise<CanliCevap>) { let z: ReturnType<typeof setTimeout> | undefined; try { return await Promise.race([p, new Promise<never>((_, r) => { z = setTimeout(() => r(new Error('Bağlantı yok, tekrar dene.')), ARA.sure); })]); } finally { clearTimeout(z); } }

  /** Bir gidiş geliş yapar; sonraki için beklenecek süreyi döner */
  adim(): Promise<number> {
    return this.sirayla(async () => {
      const t0 = this.a.saat(), s = this.kuyruk[0];
      try {
        if (s) {
          const c = await this.sureli(this.a.istek('canli-yaz', { mac: s.mac, n: s.n, k: s.k, o: s.o })); if (this.kuyruk[0] === s) this.kuyruk.shift(); this.al(c, t0); s.coz(c);
          if (!c.ok && s.o.t !== 'oklar') { this.bosalt(); if (s.o.t !== 'kaydedildi' && s.o.t !== 'gordu') this.uyari = CANLI_METNI[c.neden ?? 'gecersiz']; } this.bildir(); if (this.kuyruk.length) return 0;
        } else { this.al(await this.sureli(this.a.istek('canli-bak', { ...(this.acik() ? { surum: this.mac!.surum } : {}) /* kapanmış maçın sürümü sorulmaz: yeni davetinkiyle çakışabilir */, gor: this.gor || this.okuyan })), t0); this.bildir(); }
        return this.ekranda ? ARA.mac : this.arkada ? ARA.arka : this.acik() ? ARA.var : ARA.yok;
      } catch { this.hata++; if (this.hata > 1 || s) this.bagli = false; this.bildir(); return Math.min(4000, 500 * 1.6 ** this.hata); }
    });
  }
  /** İşi sıraya koyar. Ekrandaki sıra kurala uymuyorsa hiç göndermez. Cevap gelince çözülür (null: vazgeçildi) */
  yaz(o: CanliIs): Promise<CanliCevap | null> {
    const m = this.mac; if (!m) return Promise.resolve(null); const e = this.e();
    if ((o.t === 'atis' || o.t === 'bitti') && !tahminEt(m.ba, e, o)) return Promise.resolve(null);
    // süren turun okları yalnız gösterilir: gitmemiş eskisinin yerini yenisi alır, puan yazılınca gereksizleşir
    if (o.t === 'oklar') { if (this.v < 4 || o.kim !== canliHesap(m.ba, e)?.sira) return Promise.resolve(null); } if (o.t === 'oklar' || o.t === 'atis') this.kuyruk = this.kuyruk.filter((x, i) => !i || x.o.t !== 'oklar' || (x.coz(null), false));
    if (o.t !== 'oklar') this.uyari = ''; return new Promise((coz) => { this.kuyruk.push({ mac: m.id, n: e.length, k: `${this.a.cihaz}.${++this.no}`, o, coz }); this.bildir(); this.uyandir(); });
  }
  /** Bağlantı yokken girilen, daha gitmemiş puandan vazgeçer */
  vazgec() { if (!this.kuyruk.length) return false; this.bosalt(); this.bildir(); return true; }
  /** "Yine de kaydet" kabul edildi: açık maç varken liste kendiliğinden yenilenmez, o yüzden burada da düşer */
  kaydettim(id: number) { const ben = this.ben ?? this.a.ben(); this.kaydetmeden = this.kaydetmeden.filter((x) => x.id !== id); this.kapanan = this.kapanan.map((x) => (x.id === id ? { ...x, kapanis: { ...x.kapanis, kayit: ben } } : x)); this.bildir(); }
  uyariSil() { if (this.uyari) { this.uyari = ''; this.bildir(); } }
  /** Daha atış yokken ilk leg'e başlayanı değiştirir. 'canli-ac' bunu yalnız maçı açana yapar; maçı öbür panel açtıysa sıra çevrilir */
  baslayanSec(kim: No): Promise<CanliCevap | null> { const m = this.mac; if (!m) return Promise.resolve(null); return this.s >= 2 && m.acan !== (this.ben ?? this.a.ben()) ? this.yaz({ t: 'sira', kim }) : this.ac({ ba: kim, kip: 'ekran', u: m.u }).catch(() => null); }
  async ac(v: { ba: No; kip: CanliKip; u: number }): Promise<CanliCevap> { return this.sirayla(async () => { const t0 = this.a.saat(), c = await this.sureli(this.a.istek('canli-ac', v)); this.al(c, t0); this.bildir(); return c; }); }
}
