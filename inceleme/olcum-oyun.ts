/**
 * 7c–7h, 5 ve 6. bölümlerin ölçümü: iki oyuncunun setleri simüle edilir, akçe geldikçe otel alınır.
 *   node inceleme/olcum.mjs oyun [seri|gun|payda|fark]
 * Alım tutumu (varsayım): önce çoğunluğu alabildiği en kârlı semt; param yetmezse biriktirir. Günde bir set (varsayım).
 */
import { UC_DOUBLE, UC_TRIPLE, type Dokum, type OzelAtis, type Teklif } from '../src/ortak/istanbul/dokum';
import { dokumYap, macHesapla, macKaydi, simTur, type MacOlayi } from '../src/ortak/istanbul/mac';
import { SEMTLER, ORANLAR, TARAFLAR, alinabilir, alimTutari, bigFishSemtleri, bosOtel, cogunluk, evMi, hesapla, kiraToplami, otelFiyati, otelKirasi, otelSayisi, otelleri, rakip, sehirDegeri, teklifDene, type Durum, type Girdi, type Hamle, type KuralMac, type Taraf } from '../src/ortak/istanbul/kurallar';
const rast = (t: number) => () => ((t = (t * 48271) % 2147483647) / 2147483647), S = new Map(SEMTLER.map((s) => [s.id, s]));
export type Ayar = { tohum: number; set: number; evler: [string, string]; kasa?: [number, number]; beceri?: [number, number]; saat?: number; teklif?: number; adim?: (d: Durum, i: number) => boolean | void; gunSonu?: number };
export function oyna(a: Ayar) {
  const r = rast(a.tohum), bec = a.beceri ?? [0.45, 0.45], g: Girdi = { maclar: [], seriler: [{ id: 's1', no: 1, oyuncu1: 'Ferhat', oyuncu2: 'Volkan' }], hamleler: [] }; let id = 0, z = Date.parse('2026-12-25T17:00:00Z'), seri = 1; const say = { ferhat: 0, volkan: 0 };
  const h = (tur: Hamle['tur'], kim: Taraf, ek: Partial<Hamle>) => { g.hamleler.push({ id: ++id, tur, kim, zaman: new Date((z += 1000)).toISOString(), ...ek }); };
  if (a.kasa) h('eski-sonuc', 'ferhat', { veri: { n: 1, f: a.kasa[0], v: a.kasa[1], d: 0, o: 1 } }); h('ev-sec', 'ferhat', { semt: a.evler[0], konan: a.evler[1] });
  const alisveris = () => { for (const k of TARAFLAR) for (let n = 0; n < 8; n++) {
    const d = hesapla({ ...g, simdi: z }), l = alinabilir(d, k).map((x) => { const s = S.get(x)!, benim = otelleri(d, s, k), bos = bosOtel(d, s), sahip = d.semtler[x].sahip === k, ger = sahip ? 1 : cogunluk(s) - benim, olur = ger <= bos, adet = olur ? ger : 0; return { s, adet, tutar: alimTutari(d, k, s, adet), kar: adet ? (sahip ? 1.5 : 1.5 + 0.5 * benim / Math.max(1, adet)) * otelKirasi(s) / otelFiyati(s) * (sahip ? 1 : 1.15) * (1 + s.grup * 0.04) * (0.9 + r() * 0.2) : 0 }; }).filter((x) => x.adet > 0 && x.tutar <= d.bakiye[k]).sort((p, q) => q.kar - p.kar)[0];
    if (!l) break; h('al', k, { semt: l.s.id, hedef: String(l.adet) }); } };
  alisveris();
  for (let i = 0; i < a.set; i++) {
    z += (a.saat ?? 24) * 3_600_000; if (a.gunSonu) alisveris(); const b = z, iso = new Date(b).toISOString(), d = hesapla({ ...g, canli: iso, simdi: b }), t: Teklif[] = [];
    if (a.adim?.(d, i)) break;
    for (const k of TARAFLAR) for (let q = 0; q < 2; q++) if (r() < (a.teklif ?? 0)) { const l = SEMTLER.filter((s) => otelleri(d, s, rakip(k)) && !evMi(d, s.id)), x = l[Math.floor(r() * l.length)], v = x && SEMTLER.filter((s) => otelleri(d, s, k) && !evMi(d, s.id) && Math.abs(s.grup - x.grup) <= 1), y = v?.[Math.floor(r() * (v?.length ?? 0))]; if (!x) continue; const tk: Teklif = { k, o: Math.floor(r() * 5), a: x.id, b: y?.id ?? null }; if (!teklifDene(d, tk, t, d.bas!.ozel)) t.push(tk); }
    const l: MacOlayi[] = [{ tur: 'mac-basladi', zaman: b, oyuncular: ['Ferhat', 'Volkan'], baslayan: i % 2 ? 2 : 1, puan: 501 }], ozel: OzelAtis[] = []; let m = macHesapla(l);
    while (!m.kazanan) { const s = m.sira, o = m.oyunlar.length - 1, j = m.oyunlar[o].turlar.length, y = simTur(m.kalan[s], bec[s - 1], r); if (y.oklar.length === 3 && y.puan) { if (UC_TRIPLE.has(y.puan) && y.puan !== 180 && y.oklar.every((q) => q[0] === 'T')) ozel.push([o, j, 't']); else if (UC_DOUBLE.has(y.puan) && y.oklar.every((q) => q[0] === 'D' || q === 'BULL')) ozel.push([o, j, 'd']); } l.push({ tur: 'atis', zaman: b, oyuncu: s, puan: y.puan }); if (y.ok) l.push({ tur: 'oyun-bitti', zaman: b + 1_800_000, oyuncu: s, ok: y.ok }); m = macHesapla(l); }
    const k = macKaydi(m)!, kaz: Taraf = m.kazanan === 1 ? 'ferhat' : 'volkan', veri: Dokum = { ...dokumYap(m), m: { ...(d.bas!.buyuk ? { y: d.bas!.buyuk } : {}), ...(t.length ? { t } : {}) }, ...(ozel.length ? { x: ozel } : {}) };
    z = b + 1_800_000; g.maclar.push({ ...k, id: `m${i}`, seriId: `s${seri}`, kazanan: kaz === 'ferhat' ? 'Ferhat' : 'Volkan', silindi: false } as KuralMac); h('dokum', 'ferhat', { baslangic: iso, veri });
    if (++say[kaz] === 5) { const e = hesapla(g), bosY = ['topkapi', 'dolmabahce', 'fsm-koprusu', 'yss-koprusu', '15-temmuz-koprusu', 'galata-koprusu', 'ciragan', 'kiz-kulesi', 'galata-kulesi', 'beylerbeyi-sarayi', 'pera-palas'].find((x) => !e.simgeler[x]); if (bosY) h('simge', kaz, { hedef: `s${seri}`, semt: bosY }); seri++; say.ferhat = say.volkan = 0; g.seriler.push({ id: `s${seri}`, no: seri, oyuncu1: 'Ferhat', oyuncu2: 'Volkan' }); }
    const e = hesapla(g); for (const q of e.haklar) if (q.tur === 'big-fish') { const w = bigFishSemtleri(e, q.kim); if (w.length) h('big-fish', q.kim, { hedef: q.macId, semt: w[w.length - 1] }); }
    alisveris();
  }
  return { g, d: hesapla({ ...g, simdi: z }) };
}
const degiyor = (d: Durum) => { const v = new Set(SEMTLER.filter((s) => otelleri(d, s, 'volkan')).map((s) => s.id)); return SEMTLER.some((s) => otelleri(d, s, 'ferhat') && alinabilirKomsu(s.id).some((x) => v.has(x))); };
import { KOMSU } from '../src/ortak/istanbul/kurallar';
const alinabilirKomsu = (id: string) => [id, ...KOMSU[id]], TOPLAM = SEMTLER.reduce((a, s) => a + otelSayisi(s), 0), DEGER = SEMTLER.reduce((a, s) => a + otelSayisi(s) * otelFiyati(s), 0);
const orta = (l: number[]) => { const s = l.filter(Number.isFinite).sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : NaN; }, yuz = (a: number, b: number) => `%${Math.round((100 * a) / (b || 1))}`;
/** Evler: yalnız örnek (gerçek ev seçimi değildir) */
const YAKIN: [string, string] = ['cihangir', 'galata'], UZAK: [string, string] = ['atakoy', 'pendik-pendik'], ORTA: [string, string] = ['levent', 'erenkoy'];
const secUzak = (): [string, string] => (S.has(UZAK[1]) ? UZAK : ['atakoy', SEMTLER.find((s) => s.ilce === 'Pendik')!.id]);
export default ([ne = 'hepsi', adetSoz = '40']: string[]) => {
  const N = Number(adetSoz); console.log(`${SEMTLER.length} semt, ${TOPLAM} otel, hepsinin fiyatı ${DEGER.toLocaleString('tr-TR')}`);
  if (ne === 'seri' || ne === 'hepsi') for (const [ad, evler] of [['yakın ev', YAKIN], ['orta', ORTA], ['uzak ev', secUzak()]] as const) for (const kasa of [undefined, [14, 4] as [number, number]]) {
    const temas: number[] = [], yetis: number[] = [], dolu: number[] = [], kopma: number[] = [], pay20: number[] = []; const gir = { set: 0, kira: 0, yapi: 0, atis: 0, eski: 0, kart: 0 }; let duello = 0, ozel = 0, sinir = 0, setler = 0, sifir = 0;
    for (let i = 0; i < N; i++) { let te = Infinity, ye = Infinity, dol = Infinity, on = 0, degis = 0, son20 = 0; const y = oyna({ tohum: 1000 + i * 77, set: 60, evler, kasa, teklif: 0.35, adim: (d, n) => { if (te === Infinity && degiyor(d)) te = n; const f = sehirDegeri(d, 'ferhat') + d.bakiye.ferhat, v = sehirDegeri(d, 'volkan') + d.bakiye.volkan; if (n && v >= f && ye === Infinity) ye = n; const o = Math.sign(f - v); if (o && o !== on) { on = o; degis++; } if (n === 20) son20 = f / (f + v); if (!Math.min(d.bakiye.ferhat, d.bakiye.volkan)) sifir++; const al = SEMTLER.reduce((a, s) => a + otelleri(d, s, 'ferhat') + otelleri(d, s, 'volkan'), 0); if (dol === Infinity && al >= TOPLAM * 0.95) dol = n; } });
      temas.push(te); yetis.push(ye); dolu.push(dol); kopma.push(degis); pay20.push(Math.max(son20, 1 - son20)); setler += 60;
      for (const o of y.d.olaylar) { if (o.tur === 'mac') gir.set += o.akce; else if (o.tur === 'kira') { gir.kira += o.otel.ferhat + o.otel.volkan; gir.yapi += o.yapi.ferhat + o.yapi.volkan; } else if (o.tur === 'atis') gir.atis += o.akce; else if (o.tur === 'kart') gir.kart += Object.values(o.etki.akce ?? {}).reduce((a, b) => a + b, 0); else if (o.tur === 'otel-duello') duello += o.semt ? 1 : 0; else if (o.tur === 'ozel-leg') { ozel += o.adet; if (o.ne === 'sinir') sinir++; } } }
    const top = gir.set + gir.kira + gir.yapi + gir.atis + gir.kart;
    console.log(`${ad}${kasa ? ', 56.000/16.000 başlangıç' : ''}: ilk temas ${orta(temas)}. set · ${kasa ? `Volkan 20 set içinde yetişti ${yuz(yetis.filter((x) => x <= 20).length, N)} · 60 sette ${yuz(yetis.filter(Number.isFinite).length, N)}` : `önde olan 60 sette ortalama ${(kopma.reduce((a, b) => a + b, 0) / N).toFixed(1)} kez değişti`} · 20. sette öndekinin payı ${yuz(orta(pay20), 1)} · harita %95 dolu ${orta(dolu)}. set (${yuz(dolu.filter(Number.isFinite).length, N)} oyunda 60 sette)`);
    console.log(`   gelir payı: set ${yuz(gir.set, top)}, otel kirası ${yuz(gir.kira, top)}, yapı ${yuz(gir.yapi, top)}, özel atış ${yuz(gir.atis, top)}, kart ${yuz(gir.kart, top)} · 200 sette düelloyla el değiştiren otel ${Math.round((duello / setler) * 200)}, özel leg oteli ${Math.round((ozel / setler) * 200)} (${Math.round((sinir / setler) * 200)} sınır) · kasası boş taraf olan set başı ${yuz(sifir, setler)}`);
  }
  if (ne === 'gun' || ne === 'hepsi') { const l: string[] = []; for (const gun of [10, 20, 30, 45, 60, 90]) { const k: number[] = [], c: number[] = [], b: number[] = []; for (let i = 0; i < Math.min(N, 12); i++) { const y = oyna({ tohum: 500 + i * 31, set: Math.round(gun * 0.7), evler: ORTA, kasa: [14, 4], saat: 24 / 0.7, gunSonu: 1 }).d; k.push(kiraToplami(y, 'ferhat') + kiraToplami(y, 'volkan')); c.push(y.bakiye.ferhat + y.bakiye.volkan); b.push(SEMTLER.reduce((a, s) => a + otelleri(y, s, 'ferhat') + otelleri(y, s, 'volkan'), 0) / TOPLAM); } l.push(`${gun}. gün: ikisinin günlük otel kirası ${orta(k)}, kasada ${orta(c)}, harita ${yuz(orta(b), 1)} dolu`); } console.log('günlük kira, haftada 5 set:\n  ' + l.join('\n  ')); }
};
void ORANLAR;
