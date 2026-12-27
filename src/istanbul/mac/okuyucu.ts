/**
 * Ortak maçın otomatik skor okuyucusu. Maç ekranından bağımsız yaşar (ana.tsx kurar): ekran kapanıp İstanbul'a ya da gezegene
 * dönülse de okuma ve yazma sürer, geri gelince kaldığı yerden görünür. Kuralları otomatik.ts'tedir; burası işleri ortak maça yazar.
 */
import { useEffect, useRef, useState } from 'react';
import { kopru, yerelBellek } from '../../kopru';
import { OK_ADI, canliHesap, okuyor } from '../../ortak/istanbul/canli';
import { ORANLAR, type Taraf } from '../../ortak/istanbul/kurallar';
import { BASLANGIC_PUANI, macHesapla, oklardanOzel, type MacDurumu } from '../../ortak/istanbul/mac';
import { kaynakBul, type KaynakId } from './kaynak';
import { ortakOlaylar, type OrtakIstemci } from './ortak';
import { OtoOturum, type OtoIs } from './otomatik';

/** Bu cihazın okuduğu ortak maç */
const OKUYAN = 'ist-okuyan';
const ADLAR: [string, string] = [ORANLAR.oyuncular.ferhat, ORANLAR.oyuncular.volkan];
export class Okuyucu {
  oturum: OtoOturum | null = null; kaynak: KaynakId | null = null; /** maç ekranı açıksa yazılan her işten haberi olur */ haber: ((i: OtoIs) => void) | null = null;
  private macId = 0; private imza = ''; private okImza = ''; private son: MacDurumu = macHesapla([{ tur: 'mac-basladi', zaman: 0, oyuncular: ADLAR, baslayan: 1, puan: BASLANGIC_PUANI }]);
  constructor(private a: { ortak: () => OrtakIstemci | null; ben: () => Taraf; degisti: () => void }) {}
  private oku(): MacDurumu { const o = this.a.ortak(), l = o?.mac ? ortakOlaylar(o.mac, o.e(), ADLAR) : null; return l ? (this.son = macHesapla(l)) : this.son; }
  /** Kaynağın dedikleri ortak maça yazılır. Leg'i bitiren tur tek işte gider: arada kopsa da yarım kalmaz */
  uygula(l: OtoIs[]) {
    const o = this.a.ortak(), m = o?.mac; if (!o || !m) return;
    for (let k = 0; k < l.length; k++) {
      const i = l[k], b = l[k + 1]; if (i.t === 'bitti' && !this.oku().bekleyen) continue; this.haber?.(i);
      if (i.t === 'atis') { const x = o.s >= 2 ? oklardanOzel(i.oklar) : null, bit = o.v >= 4 && b?.t === 'bitti' ? { ok: b.ok } : {}; if (o.v >= 4 && b?.t === 'bitti') k++; void o.yaz({ t: 'atis', p: i.puan, ...(x ? { x } : {}), ...bit }); }
      else if (i.t === 'bitti') void o.yaz({ t: 'bitti', ok: i.ok || (o.v >= 4 ? 0 : 3) });
      else if (i.t === 'geri') void o.yaz({ t: 'geri' });
      else if (i.t === 'duzelt') { const h = canliHesap(m.ba, o.e()); if (h && h.son[i.oyuncu] >= 0) void o.yaz({ t: 'duzelt', i: h.son[i.oyuncu], p: i.puan, ...(o.v >= 4 ? { ok: 0 as const } : {}) }); }
      else if (i.t === 'sira') void o.yaz({ t: 'sira', kim: i.oyuncu }); else void o.baslayanSec(i.oyuncu);
    }
  }
  get acik() { return !!this.oturum && this.oturum.hal !== 'kapali'; }
  basla(id: KaynakId) {
    const o = this.a.ortak(), k = kaynakBul(id).oto; if (!o?.mac || !k) return; this.oturum?.kapat(); this.kaynak = id; this.macId = o.mac.id; this.okImza = '';
    this.oturum = new OtoOturum({ kaynak: k(), oku: () => this.oku(), uygula: (i) => this.uygula(i), degisti: () => { this.oklar(); this.a.degisti(); },
      yaziyor: (v) => { const q = this.a.ortak(), m = q?.mac, ben = this.a.ben(); if (!q || !m) return; if (v) { yerelBellek.yaz(OKUYAN, String(m.id)); if (m.kip !== 'ekran' || !m.okuma || m.yazan !== ben || q.bekleyen) void q.yaz({ t: 'kip', kip: 'ekran' }); } else if (m.kip === 'ekran' && m.yazan === ben) void q.yaz({ t: 'okuma', acik: false }); } });
    this.oturum.basla();
  }
  kapat() { const o = this.oturum; this.oturum = null; this.kaynak = null; o?.kapat(); }
  /** Süren turun okları öbür ekrana da gider (yalnız gösterilir) */
  private oklar() {
    const o = this.a.ortak(), c = this.oturum?.yazar ? this.oturum.canli : null, l = c ? c.oklar.map((x) => (x && OK_ADI.test(x) ? x : null)) : [], z = l.length ? `${c!.oyuncu}|${l.join()}|${c!.tur}` : ''; if (!o?.mac || z === this.okImza) return;
    const vardi = this.okImza; this.okImza = z; if (l.length) void o.yaz({ t: 'oklar', kim: c!.oyuncu, l, p: c!.tur }); else if (vardi && o.mac.ok && o.mac.ok.n === o.e().length) void o.yaz({ t: 'oklar', kim: o.mac.ok.kim, l: [], p: 0 });
  }
  /** Ortak maç her değiştiğinde */
  bak() {
    const o = this.a.ortak(), m = o?.mac ?? null, s = this.oturum, ben = this.a.ben(); if (!o) return;
    if (s && (!m || !o.acik() || m.id !== this.macId)) { if (o.hazir) this.kapat(); return; }
    if (!m || !o.acik()) return;
    const z = `${m.id}|${m.surum}|${o.bekleyen}`; if (z === this.imza) return; this.imza = z;
    if (!s) { if (m.kip === 'ekran' && m.okuma && m.yazan === ben && yerelBellek.oku(OKUYAN) === String(m.id)) void o.yaz({ t: 'okuma', acik: false }); return; } // sayfa yenilendi: okuma durmuştur
    if (s.yazar && !o.bekleyen && (m.kip !== 'ekran' || !m.okuma || m.yazan !== ben)) s.tusla(); // öbür panel tuşla girişe geçti
    s.skor();
  }
  /** Okuma bu cihazdaydı ve durdu (yenileme, pencere kapandı) */
  get durdu() { const o = this.a.ortak(), m = o?.mac; return !!o && !!m && !this.oturum && m.kip === 'ekran' && m.yazan === this.a.ben() && !okuyor(m, o.simdi()) && kopru.yetenek('ekran-oku'); }
}
export function useOkuyucu(ortak: OrtakIstemci | null, ben: Taraf): Okuyucu {
  const [, ciz] = useState(0), o = useRef(ortak), b = useRef(ben), r = useRef<Okuyucu | null>(null); o.current = ortak; b.current = ben;
  r.current ??= new Okuyucu({ ortak: () => o.current, ben: () => b.current, degisti: () => ciz((n) => n + 1) }); const k = r.current;
  useEffect(() => k.bak()); useEffect(() => () => k.kapat(), [k]); return k;
}
