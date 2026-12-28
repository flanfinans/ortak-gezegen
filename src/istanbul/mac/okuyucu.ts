/**
 * Ortak maçın otomatik skor okuyucusu. Maç ekranından bağımsız yaşar (ana.tsx kurar): ekran kapanıp İstanbul'a ya da gezegene
 * dönülse de okuma ve yazma sürer, geri gelince kaldığı yerden görünür. Kuralları otomatik.ts'tedir; burası işleri ortak maça yazar.
 */
import { useEffect, useRef, useState } from 'react';
import { kopru, yerelBellek } from '../../kopru';
import { OK_ADI, burada, canliHesap, okuyor, type CanliIs } from '../../ortak/istanbul/canli';
import { ORANLAR, rakip, type Taraf } from '../../ortak/istanbul/kurallar';
import { BASLANGIC_PUANI, macHesapla, oklardanOzel, type MacDurumu } from '../../ortak/istanbul/mac';
import { acmaDinle } from './AdSerit';
import { AutodartsOkuma, SEBEP, type AdYazma } from './autodarts';
import { ekIste } from './ekIste';
import { kaynakBul, type KaynakId } from './kaynak';
import { ortakOlaylar, type OrtakIstemci } from './ortak';
import { OtoOturum, type OtoIs } from './otomatik';

/** Bu cihazın okuduğu ortak maç (Autodarts'tansa sonunda ":a") */
const OKUYAN = 'ist-okuyan';
const ADLAR: [string, string] = [ORANLAR.oyuncular.ferhat, ORANLAR.oyuncular.volkan];
/** Dış dünya: gerçekte köprü, cihazın belleği ve saat; sınamada taklidi */
export type OkuyucuOrtam = { iste: typeof ekIste; bellek: Pick<typeof yerelBellek, 'oku' | 'yaz'>; saat: () => number; kur: (f: () => void, ms: number) => unknown; birak: (z: unknown) => void };
const GERCEK: OkuyucuOrtam = { iste: ekIste, bellek: yerelBellek, saat: Date.now, kur: (f, ms) => setTimeout(f, ms), birak: (z) => clearTimeout(z as number) };
export class Okuyucu {
  oturum: OtoOturum | AutodartsOkuma | null = null; kaynak: KaynakId | null = null; /** maç ekranı açıksa yazılan her işten haberi olur */ haber: ((i: OtoIs) => void) | null = null;
  private macId = 0; private imza = ''; private okImza = ''; /** ayar kapandı: ortak alan söyleyene kadar yeniden açılmaz */ private kapandi = 0; private son: MacDurumu = macHesapla([{ tur: 'mac-basladi', zaman: 0, oyuncular: ADLAR, baslayan: 1, puan: BASLANGIC_PUANI }]);
  constructor(private a: { ortak: () => OrtakIstemci | null; ben: () => Taraf; degisti: () => void }, private d: OkuyucuOrtam = GERCEK) {}
  private oku(): MacDurumu { const o = this.a.ortak(), l = o?.mac ? ortakOlaylar(o.mac, o.e(), ADLAR) : null; return l ? (this.son = macHesapla(l)) : this.son; }
  /** Kaynağın dedikleri ortak maça yazılır. Leg'i bitiren tur tek işte gider: arada kopsa da yarım kalmaz */
  uygula(l: OtoIs[]): Promise<unknown> {
    const o = this.a.ortak(), m = o?.mac, p: Promise<unknown>[] = []; if (!o || !m) return Promise.resolve(); const oto = this.kaynak === 'autodarts';
    /* Autodarts'ta bütün maç her seferinde yeniden karşılaştırılır: reddedilen iş uyarı çıkarmaz, sonraki adımda düzelir */
    const yaz = (i: CanliIs) => { p.push(o.yaz(i).then((c) => { if (oto && c && !c.ok) o.uyariSil(); })); };
    for (let k = 0; k < l.length; k++) {
      const i = l[k], b = l[k + 1]; if (i.t === 'bitti' && !this.oku().bekleyen) continue; this.haber?.(i);
      if (i.t === 'atis') { const x = o.s >= 2 ? (i.x ?? oklardanOzel(i.oklar)) : null, bit = o.v >= 4 && b?.t === 'bitti' ? { ok: b.ok } : {}; if (o.v >= 4 && b?.t === 'bitti') k++; yaz({ t: 'atis', p: i.puan, ...(x ? { x } : {}), ...bit }); }
      else if (i.t === 'bitti') yaz({ t: 'bitti', ok: i.ok || (o.v >= 4 ? 0 : 3) });
      else if (i.t === 'geri') yaz({ t: 'geri' });
      else if (i.t === 'duzelt') { const h = canliHesap(m.ba, o.e()); if (h && h.son[i.oyuncu] >= 0) yaz({ t: 'duzelt', i: h.son[i.oyuncu], p: i.puan, ...(o.v >= 4 ? { ok: 0 as const } : {}) }); }
      else if (i.t === 'sira') yaz({ t: 'sira', kim: i.oyuncu }); else p.push(o.baslayanSec(i.oyuncu));
    }
    return Promise.all(p);
  }
  get acik() { return !!this.oturum && this.oturum.hal !== 'kapali'; }
  /** Autodarts bağlantısı: skor eklentiden gelir, pencere seçilmez */
  private otoBasla(o: OrtakIstemci) {
    this.oturum?.kapat(); this.kaynak = 'autodarts'; this.macId = o.mac!.id; this.okImza = '';
    const s = new AutodartsOkuma({ iste: this.d.iste, oku: () => this.oku(), bos: () => !this.a.ortak()?.bekleyen, uygula: (i) => this.uygula(i), yazma: (v) => this.yazma(v), degisti: () => { this.oklar(); if (s.hal === 'kapali' && this.oturum === s) { this.oturum = null; this.kaynak = null; this.kapandi = this.d.saat(); this.d.kur(() => this.a.degisti(), 6100); } this.a.degisti(); }, onde: () => { const q = this.a.ortak(); return !!q && q.gor && !q.arkada; }, saat: this.d.saat, kur: this.d.kur, birak: this.d.birak });
    this.oturum = s; s.basla();
  }
  private yazma(v: AdYazma) {
    const o = this.a.ortak(), m = o?.mac, ben = this.a.ben(); if (!o || !m || !o.acik()) return; this.d.bellek.yaz(OKUYAN, v === 'elle' ? null : `${m.id}:a`); o.okuyan = v === 'okuyor';
    if (v === 'okuyor') { if (m.kip !== 'ekran' || !m.okuma || m.yazan !== ben || o.bekleyen) void o.yaz({ t: 'kip', kip: 'ekran' }); return; }
    // tuşla giriş: öbür panel açık değilse iki tarafın puanı da bu ekrandan girilir
    if (!burada(m, rakip(ben), o.simdi())) { if (m.kip !== 'tek' || m.yazan !== ben) void o.yaz({ t: 'kip', kip: 'tek' }); } else if (v === 'elle') void o.yaz({ t: 'kip', kip: 'telefon' }); else if (m.kip === 'ekran' && m.yazan === ben && m.okuma) void o.yaz({ t: 'okuma', acik: false });
  }
  /** Bağlantı açıkken süren maçı kim okumalı: maçı başlatan, sayfası yenilenen ya da okuyan cihaz susunca herhangi biri */
  private otoOlur(o: OrtakIstemci) {
    const m = o.mac!, benim = this.d.bellek.oku(OKUYAN) === `${m.id}:a`; if (!o.oto || m.durum === 'kaydediliyor' || this.d.saat() - this.kapandi < 6000 || (m.kip !== 'ekran' && !benim)) return false; return !okuyor(m, o.simdi()) || (benim && m.yazan === this.a.ben()) || (m.acan === this.a.ben() && !m.e.length && o.gor);
  }
  basla(id: KaynakId) {
    const o = this.a.ortak(); if (id === 'autodarts') { if (o?.mac && o.oto) this.otoBasla(o); return; } const k = kaynakBul(id).oto; if (!o?.mac || !k) return; this.oturum?.kapat(); this.kaynak = id; this.macId = o.mac.id; this.okImza = '';
    this.oturum = new OtoOturum({ kaynak: k(), oku: () => this.oku(), uygula: (i) => this.uygula(i), degisti: () => { this.oklar(); this.a.degisti(); },
      yaziyor: (v) => { const q = this.a.ortak(), m = q?.mac, ben = this.a.ben(); if (!q || !m) return; if (v) { this.d.bellek.yaz(OKUYAN, String(m.id)); if (m.kip !== 'ekran' || !m.okuma || m.yazan !== ben || q.bekleyen) void q.yaz({ t: 'kip', kip: 'ekran' }); } else if (m.kip === 'ekran' && m.yazan === ben) void q.yaz({ t: 'okuma', acik: false }); } });
    this.oturum.basla();
  }
  kapat() { const o = this.oturum, q = this.a.ortak(); this.oturum = null; this.kaynak = null; if (q) q.okuyan = false; o?.kapat(); }
  /** Süren turun okları öbür ekrana da gider (yalnız gösterilir) */
  private oklar() {
    const o = this.a.ortak(), c = this.oturum?.yazar ? this.oturum.canli : null, l = c ? c.oklar.map((x) => (x && OK_ADI.test(x) ? x : null)) : [], y = l.length ? c!.yerler : undefined, z = l.length ? `${c!.oyuncu}|${l.join()}|${c!.tur}|${JSON.stringify(y ?? 0)}` : ''; if (!o?.mac || z === this.okImza) return;
    const vardi = this.okImza; this.okImza = z; if (l.length) void o.yaz({ t: 'oklar', kim: c!.oyuncu, l, p: c!.tur, ...(y ? { y } : {}) }); else if (vardi && o.mac.ok && o.mac.ok.n === o.e().length) void o.yaz({ t: 'oklar', kim: o.mac.ok.kim, l: [], p: 0 });
  }
  /** Ortak maç her değiştiğinde */
  bak() {
    const o = this.a.ortak(), m = o?.mac ?? null, s = this.oturum, ben = this.a.ben(); if (!o) return;
    if (s && (!m || !o.acik() || m.id !== this.macId)) { if (o.hazir) this.kapat(); return; }
    if (!m || !o.acik()) return;
    const z = `${m.id}|${m.surum}|${o.bekleyen}|${o.sonIs}|${o.oto}|${okuyor(m, o.simdi())}|${!!s}|${this.d.saat() - this.kapandi < 6000}`; if (z === this.imza) return; this.imza = z;
    if (!s && this.otoOlur(o)) { this.otoBasla(o); return; }
    if (s instanceof AutodartsOkuma) { if (s.yazar && !o.bekleyen && m.kip !== 'ekran') { s.elle = true; s.canli = null; this.d.bellek.yaz(OKUYAN, null); o.okuyan = false; this.a.degisti(); } else if (s.elle && !o.bekleyen && okuyor(m, o.simdi())) s.don(); return; } // öbür cihaz tuşla girişe geçti ya da yeniden okumaya başladı
    // Autodarts bağlantısı kapatıldı: pencere seçtirilmez, tuşlar gelir. Bağlantı yeniden açılırsa bu cihaz kendiliğinden döner
    if (!s && !o.oto && !o.bekleyen && m.kip === 'ekran' && m.yazan === ben && this.d.bellek.oku(OKUYAN) === `${m.id}:a`) { void o.yaz({ t: 'kip', kip: burada(m, rakip(ben), o.simdi()) ? 'telefon' : 'tek' }); return; }
    if (!s) { if (m.kip === 'ekran' && m.okuma && m.yazan === ben && this.d.bellek.oku(OKUYAN) === String(m.id)) void o.yaz({ t: 'okuma', acik: false }); return; } // sayfa yenilendi: okuma durmuştur
    if (s.yazar && !o.bekleyen && (m.kip !== 'ekran' || !m.okuma || m.yazan !== ben)) s.tusla(); // öbür panel tuşla girişe geçti
    s.skor();
  }
  /** Ana ekrandaki "Süren maç" düğmesinin sözü; Autodarts'tan okunmuyorsa null */
  get otoHali(): string | null { const s = this.oturum; if (!(s instanceof AutodartsOkuma)) return null; return s.elle ? 'Skor tuşla girilir' : s.soru ? 'Autodarts bir şey soruyor, maça gir' : s.durum?.sebep && s.hal !== 'baska' ? SEBEP[s.durum.sebep] : s.hal === 'bekliyor' ? 'Autodarts’ta maç bekleniyor' : s.hal === 'koptu' ? (s.neden === 'sayfa' ? 'Autodarts sayfası kapalı' : 'Autodarts bağlantısı yok, tuşla girilir') : null; }
  /** Okuma bu cihazdaydı ve durdu (yenileme, pencere kapandı) */
  get durdu() { const o = this.a.ortak(), m = o?.mac; return !!o && !!m && !this.oturum && m.kip === 'ekran' && m.yazan === this.a.ben() && !okuyor(m, o.simdi()) && this.d.bellek.oku(OKUYAN) !== `${m.id}:a` && kopru.yetenek('ekran-oku'); }
  /** Maça dönünce ekran okuma sürmeli mi; Autodarts'tan okunan maç hiçbir zaman pencere seçtirmez */
  get ekrandan() { return (this.acik && this.kaynak !== 'autodarts') || this.durdu; }
}
export function useOkuyucu(ortak: OrtakIstemci | null, ben: Taraf): Okuyucu {
  const [, ciz] = useState(0), o = useRef(ortak), b = useRef(ben), r = useRef<Okuyucu | null>(null); o.current = ortak; b.current = ben;
  r.current ??= new Okuyucu({ ortak: () => o.current, ben: () => b.current, degisti: () => ciz((n) => n + 1) }); const k = r.current;
  useEffect(() => k.bak()); useEffect(() => () => k.kapat(), [k]); useEffect(() => acmaDinle(() => ciz((n) => n + 1)), []); return k;
}
