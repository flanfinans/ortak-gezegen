/** Maç boyunca şehirde yavaş gezinti: bu setin ortaya koydukları, son kazanılanlar ve simge yapılar. Uzak yerler arasında karartarak geçer. */
import type { Sehir } from '../motor/sehir';
import type { Bakis } from '../motor/kamera';
import type { Durum, Taraf } from '../../ortak/istanbul/kurallar';
import { SIRA, adi, adinin, semtBul, simgeBul } from '../arayuz/mantik';
import { semtBakisi } from '../arayuz/yonetmen';

export type Durak = { tur: 'semt' | 'simge'; id: string; ad: string; not: string; kim: Taraf | null; bakis?: Bakis };
/** Gezilecek yerler: önce ortaya konanlar, sonra son kazanılanlar */
export function duraklar(d: Durum, onde: { id: string; not: string; yapi?: boolean }[] = []): Durak[] {
  const l: Durak[] = [], var_ = new Set<string>();
  const semt = (id: string, not: string) => { if (var_.has(id) || !SIRA.has(id)) return; var_.add(id); l.push({ tur: 'semt', id, ad: semtBul(id).ad, not, kim: d.semtler[id]?.sahip ?? null }); };
  for (const x of onde) if (x.yapi) { var_.add(x.id); l.push({ tur: 'simge', id: x.id, ad: simgeBul(x.id).ad, not: x.not, kim: d.simgeler[x.id] ?? null }); } else semt(x.id, x.not);
  const son = [...d.olaylar].reverse(), yapi = (id: string, kim: Taraf, not: string) => { if (var_.has(id)) return; var_.add(id); l.push({ tur: 'simge', id, ad: simgeBul(id).ad, not, kim }); }; let n = 0;
  for (const o of son) {
    if (n >= 7) break;
    if (o.tur === 'al' || o.tur === 'big-fish') { semt(o.semt, `${adi(o.kim)} ${o.adet} otel aldı`); n++; } else if (o.tur === 'ozel-leg' || (o.tur === 'otel-duello' && o.semt)) { semt(o.semt!, `Leg’i ${adi(o.kazanan)} kazandı`); n++; }
    else if (o.tur === 'simge') yapi(o.simge, o.kim, `${adinin(o.kim)} yapısı`); else if (o.tur === 'buyuk-mac') yapi(o.yapi, o.kim, `Büyük Maç’ı ${adi(o.kim)} kazandı`);
  }
  if (l.length < 3) for (const id of ['ortakoy', 'galata', 'moda', 'bebek']) semt(id, semtBul(id).ilce);
  return l;
}
export class Gezgin {
  private l: Durak[] = []; private i = -1; private t = 0; private sure = 24; private iptal = 0; private birakildi = false; private asil: { gorus: number; kilit: boolean }; donus = 0.012;
  /** perde(true): karart · bildir: ekranda adı yazacak yer */
  constructor(readonly S: Sehir, readonly perde: (v: boolean) => void, readonly bildir: (d: Durak | null) => void, readonly az: boolean) { const k = S.kamera; this.asil = { gorus: k.gorus, kilit: k.kilit }; k.gorus = 21; k.kilit = true; }
  kur(l: Durak[]) { const once = this.l[this.i]?.id; this.l = l; this.i = l.findIndex((x) => x.id === once); if (this.i < 0) this.sonraki(); }
  /** Belirli bir yere hemen geç (sırası gelen leg) */
  git(id: string) { const i = this.l.findIndex((x) => x.id === id); if (i >= 0 && i !== this.i) { this.i = i - 1; this.sonraki(); } }
  /** Aynı yerde bekler (maç başı ekranı) */ tut = false;
  get su() { return this.l[this.i] ?? null; }
  private bakis(d: Durak): Bakis {
    if (d.bakis) return d.bakis; const S = this.S;
    if (d.tur === 'simge') { const s = simgeBul(d.id), k = s.tur === 'kopru'; return (d.bakis = { x: s.x, z: s.z, uz: k ? 3400 : 760, az: -0.5, eg: k ? 0.17 : 0.2 }); }
    const b = semtBakisi(S, SIRA.get(d.id)!); return (d.bakis = { ...b, uz: Math.min(2600, b.uz * 1.75), eg: 0.25 });
  }
  private sonraki() {
    if (!this.l.length || this.birakildi) return; const k = this.S.kamera; this.i = (this.i + 1) % this.l.length; this.t = 0; const no = ++this.iptal, d = this.l[this.i], b = this.bakis(d), bas: Bakis = { ...b, az: b.az - 0.16 }, u = Math.hypot(b.x - k.su.x, b.z - k.su.z); this.sure = 24 + (u > 5000 ? 2 : 0);
    if (u < 3200 && !this.az && k.su.uz < 6000) { this.bildir(d); k.git(bas, 7); return; }
    this.perde(true); this.bildir(null);
    setTimeout(() => { if (no !== this.iptal || this.birakildi) return; k.koy(bas); let n = 0; const bekle = () => { if (no !== this.iptal || this.birakildi) return; if (n++ < 5 || (this.S.dolu && n < 34)) { setTimeout(bekle, 110); return; } this.t = 0; this.perde(false); this.bildir(d); }; bekle(); }, 850);
  }
  kare(dt: number) {
    if (this.birakildi || this.i < 0) return; this.t += dt; const k = this.S.kamera;
    if (!k.ucuyor && !this.az) { k.hedef.az += this.donus * dt; k.hedef.uz *= Math.exp(-0.0042 * dt); }
    if (!this.tut && this.t > this.sure && this.l.length > 1) this.sonraki();
  }
  birak() { this.birakildi = true; const k = this.S.kamera; k.gorus = this.asil.gorus; k.kilit = this.asil.kilit; this.perde(false); }
}
