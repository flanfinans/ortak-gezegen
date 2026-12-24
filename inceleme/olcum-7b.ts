/** 7b: fırsatlar kendiliğinden uygulanınca otel el değiştirme ve kira payı (200'er set). Kabul oranı: eski düzende iki tarafın da "kabul" dediği varsayılan pay (tahmin). */
import { dokumYap, firsatOner, macHesapla, macKaydi, simTur, type MacOlayi } from '../src/ortak/istanbul/mac';
import { SEMTLER, hesapla, odulSecenekleri, type Girdi, type Hamle, type KuralMac } from '../src/ortak/istanbul/kurallar';
const rast = (t: number) => () => ((t = (t * 48271) % 2147483647) / 2147483647);
function oyna(tohum: number, kabul: number, set = 200) {
  const r = rast(tohum), rk = rast(tohum + 99991), g: Girdi = { maclar: [], seriler: [], hamleler: [] }; let id = 0, z = Date.parse('2026-12-25T18:00:00Z'), firsat = 0;
  for (let i = 0; i < set; i++) {
    const d = hesapla(g), l: MacOlayi[] = [{ tur: 'mac-basladi', zaman: z, oyuncular: ['Ferhat', 'Volkan'], baslayan: i % 2 ? 2 : 1, puan: 501 }], gos: { o: number; t: string }[] = []; let m = macHesapla(l);
    while (!m.kazanan) {
      const f = firsatOner(m, d, gos); if (f) { gos.push({ o: f.firsat.o, t: f.firsat.t }); if (rk() < kabul) { l.push({ tur: 'firsat', zaman: z, firsat: f.firsat }); firsat++; } }
      const t = simTur(m.kalan[m.sira], 0.45, r), s = m.sira; l.push({ tur: 'atis', zaman: z, oyuncu: s, puan: t.puan }); if (t.ok) l.push({ tur: 'oyun-bitti', zaman: z + 1_800_000, oyuncu: s, ok: t.ok }); m = macHesapla(l);
    }
    const k = macKaydi(m)!, mac: KuralMac = { ...k, id: `m${i}`, seriId: null, kazanan: k[m.kazanan === 1 ? 'oyuncu1' : 'oyuncu2'], silindi: false } as KuralMac;
    g.maclar.push(mac); g.hamleler.push({ id: ++id, tur: 'dokum', kim: 'ferhat', zaman: new Date(z + 1_800_500).toISOString(), baslangic: k.baslangic, veri: dokumYap(m) });
    const y = hesapla(g), hak = y.haklar.find((h) => h.tur === 'odul'); if (hak?.tur === 'odul') { const s = odulSecenekleri(y, hak), otel = s.oteller.length && r() < 0.35, h = { id: ++id, kim: hak.kim, hedef: hak.macId, zaman: new Date(z + 1_900_000).toISOString() }; if (otel) g.hamleler.push({ ...h, tur: 'otel', semt: s.oteller[Math.floor(r() * s.oteller.length)].id } as Hamle); else if (s.semtler.length) g.hamleler.push({ ...h, tur: 'semt', semt: s.semtler[Math.floor(r() * s.semtler.length)] } as Hamle); }
    z += 12 * 3_600_000;
  }
  const d = hesapla(g), say = (t: string) => d.olaylar.filter((o) => o.tur === t).length, mac = d.olaylar.filter((o) => o.tur === 'mac') as { kira: number; yuzde: number }[], riskli = new Set(d.olaylar.filter((o) => o.tur === 'kira-riski').map((o) => (o as { macId: string }).macId));
  return { firsat, duello: say('anlik-duello'), risk: say('kira-riski'), kira: mac.reduce((a, o) => a + o.kira, 0), kiraSet: riskli.size, semt: Object.values(d.semtler).filter((s) => s.sahip).length };
}
export default () => {
  for (const kabul of [0, 0.5, 1]) { const l = [11, 222, 3333, 44444, 555555].map((t) => oyna(t, kabul)), o = (k: keyof (typeof l)[0]) => Math.round(l.reduce((a, x) => a + x[k], 0) / l.length); console.log(`kabul %${kabul * 100}: işleyen fırsat ${o('firsat')}, düelloyla el değiştiren otel ${o('duello')}, kira riski ${o('risk')} (${o('kiraSet')} set), ödenen toplam kira ${o('kira')}, sahipli semt ${o('semt')}`); }
};
