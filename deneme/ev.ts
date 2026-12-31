/**
 * Yerel deneme ev sahibi: gerçek ev-sahibi/kopru-ev.ts (aynı sandbox ve güvenlik politikası) + bellekte ortak alan taklidi.
 * İstanbul hamleleri gerçek kurallarla (kurallar.ts) doğrulanır. Hiçbir sunucuya yazılmaz; sayfa yenilenince sıfırlanır.
 */
import './ozet';
import { ortakGezegenAc, type OrtakGezegenEv } from '../ev-sahibi/kopru-ev';
import type { DurumDTO } from '../ev-sahibi/kopruTipleri';
import { serilerim } from '../src/istanbul/arayuz/seriler';
import { dartLider, dartSerileriHesapla, type DartMacDTO } from '../src/ortak/dart';
import {
  RED_METNI, SEMTLER, an, eskiSonuclar, hesapla, type Hamle, type HamleTur, type Taraf,
} from '../src/ortak/istanbul/kurallar';
import { AD, SIMGE_SECIMI, denemeVerisi, hamleEkle, macKur, otoAl, type Alan } from './veri';
import type { Dokum } from '../src/ortak/istanbul/dokum';
import { ORNEK_OLAYLAR, ornekHava } from './olaylar';
import { dokumCevir, kayitCevir, okDuzelt, type Degisiklik, type EkCevap, type EkIs } from '../src/ortak/istanbul/ek';
import type { HavaDTO } from '../src/ortak/istanbul/hava';

const sorgu = new URLSearchParams(location.search);
const kalite = (['dusuk', 'orta', 'yuksek'] as const).find((k) => k === sorgu.get('kalite')) ?? 'yuksek';
let eskiPanel = sorgu.get('eski') === '1';
/** ?sqlsiz=1: istanbul-2.sql çalışmamış ortak alan gibi davranır */
const SQLSIZ = sorgu.get('sqlsiz') === '1';
/** ?ben=volkan: ikinci pencere Volkan'ın paneli gibi açılır. ?oda=…: iki pencere aynı örnek veriyi ve aynı canlı maçı görür */
const BEN: Taraf = sorgu.get('ben') === 'volkan' ? 'volkan' : 'ferhat';
const odaVerildi = /^[a-z0-9]{2,16}$/.test(sorgu.get('oda') ?? ''), oda = odaVerildi ? sorgu.get('oda')! : Math.random().toString(36).slice(2, 12);
let paylasim = odaVerildi, kopuk = false;

let alan: Alan;
/** Yalnız sınama betikleri için: örnek maç sayısı */
(window as unknown as { __maclar: () => number }).__maclar = () => alan.maclar.length;
Object.assign(window, { __davet: () => sonDavet, __yapiSay: () => yapilar.length, __haklar: (t: Taraf) => hesapla(alan).haklar.filter((h) => h.kim === t).map((h) => h.tur), __sonDokum: () => { const v = alan.hamleler.filter((h) => h.tur === 'dokum').at(-1)?.veri as Dokum | undefined; return { i: v?.i, a: v?.a }; } });
let surum = 0;
let yapilar: DurumDTO['yapilar'] = [], mesajlar: DurumDTO['mesajlar'] = [];
let sahne: Record<string, unknown> = {}, sahneBilgi: { anahtar: string; surum: number; degistiren: string; zaman: string }[] = [];
let oyuncular: string[] = [];
let gece: boolean | undefined;
const yerel = new Map<string, string>();
/** Deneme saati: "Ay sonu" düğmesi ileri alır */
let kay = 0;
const saat = () => Date.now() + kay;
/** Toplama betiğinin yazdığı gerçek hava (varsa); yoksa örnek hava */
let hava: HavaDTO | null = null;
void fetch('/deneme/hava').then((r) => (r.status === 200 ? r.json() : null)).then((h) => { if (h) { hava = h; degisti(); } }).catch(() => {});
let komutNo = 0, komut: { no: number; ad: string } | null = null;
const sifirla = () => {
  alan = denemeVerisi(); if (sorgu.get('bos') === '1') alan = { ...alan, maclar: [], seriler: [], hamleler: [] }; surum++; yapilar = []; mesajlar = []; sahne = {}; sahneBilgi = []; oyuncular = [AD.ferhat, AD.volkan]; gece = undefined; kay = 0;
  yerel.clear(); if (odaVerildi) try { for (const [k, v] of Object.entries(JSON.parse(sessionStorage.getItem('deneme-yerel') ?? '{}'))) yerel.set(k, String(v)); } catch { /* yok */ } if (sorgu.get('istanbul') === '1') yerel.set('ist-ac', '1'); if (sorgu.get('yok')) { const k = hesapla({ ...alan, simdi: Date.now() }).olaylar.filter((o) => o.tur === 'kira').at(-1 - Number(sorgu.get('yok'))); if (k?.tur === 'kira') yerel.set('ist-gorulen', `kira|${k.zaman}|${k.gun}`); } if (sorgu.get('denetim') === '1') yerel.set('ist-denetim', '1');
};

const durum = (): DurumDTO => ({
  surum: String(surum), yapilar, mesajlar, gece, ortakAlan: { acik: true },
  dartLider: dartLider(dartSerileriHesapla(alan.seriler, alan.maclar)),
  sahne: Object.keys(sahne).length ? { satirlar: sahne, bilgi: sahneBilgi } : null,
  ...(komut ? { deneme: komut } : {}),
});
let ev: OrtakGezegenEv | null = null;
const degisti = () => { surum++; ev?.durumGonder(durum()); if (paylasim && !islemde) void alanYaz(); };
/** Modüle deneme isteği gönderir (bir kez) */
const komutVer = (ad: string) => { komut = { no: ++komutNo, ad }; ev?.durumGonder(durum()); komut = null; document.querySelector('iframe')?.focus(); };
const simdiIso = () => new Date(saat()).toISOString();
/** İzleyici odası deneme sunucusunda durur; anahtar yalnız bu bilgisayara verilir */
const denemeAnahtari = (window as unknown as { __DENEME?: string | null }).__DENEME ?? null;
let sonDavet: string | null = null, izlePencere: Window | null = null;
async function izleyiciIste<T>(v: Record<string, unknown>): Promise<T> {
  const r = await fetch('/deneme/izleyici', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-deneme': denemeAnahtari ?? '' }, body: JSON.stringify({ ben: BEN, sqlsiz: SQLSIZ, ...v }) }), c = (await r.json()) as T & { hata?: string };
  if (!r.ok) throw new Error(c.hata || 'Olmadı.'); if (SQLSIZ && v.ne === 'yay') { delete (c as { izleyen?: unknown }).izleyen; delete (c as { b?: unknown }).b; delete (c as { mesaj?: unknown }).mesaj; } return c;
}
/** Yan yana iki pencere: örnek veri deneme sunucusunda bir kez durur. Yazarken "gördüğüm son hal" numarası gider, arada öbür pencere yazdıysa baştan alınır */
let alanNo = 0, islemde = false;
async function odaIste<T>(v: Record<string, unknown>): Promise<T> {
  if (kopuk) throw new Error('Bağlantı yok.'); const r = await fetch('/deneme/oda', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-deneme': denemeAnahtari ?? '' }, body: JSON.stringify({ oda, ben: BEN, ...v }) }), c = (await r.json()) as T & { hata?: string };
  if (!r.ok) throw new Error(c.hata || 'Olmadı.'); return c;
}
type Paylasilan = { alan: Alan; kay: number; yapilar: typeof yapilar; mesajlar: typeof mesajlar; sahne: typeof sahne; sahneBilgi: typeof sahneBilgi; oyuncular: string[]; gece?: boolean };
const alanKoy = (c: { no: number; alan?: Paylasilan | null }) => { if (!c.alan || c.no === alanNo) return; alanNo = c.no; ({ alan, kay, yapilar, mesajlar, sahne, sahneBilgi, oyuncular, gece } = c.alan); surum++; ev?.durumGonder(durum()); };
const alanOku = async () => alanKoy(await odaIste({ ne: 'alan-oku', no: alanNo }));
const alanYaz = async () => { const c = await odaIste<{ oldu: boolean; no: number; alan?: Paylasilan }>({ ne: 'alan-yaz', no: alanNo, alan: { alan, kay, yapilar, mesajlar, sahne, sahneBilgi, oyuncular, gece } }); if (c.oldu) alanNo = c.no; else if (c.alan) alanKoy(c); else { alanNo = c.no; } return c.oldu; };
setInterval(() => { if (paylasim && !islemde && !kopuk) void alanOku().catch(() => {}); }, 1000);
const metin = (v: unknown, azami: number) => (typeof v === 'string' ? v.slice(0, azami) : '');

/** Sıradaki maç hangi seriye gider (ortak alanın yaptığı gibi): son seri bitmediyse ona, bittiyse yeni seri */
function seriSec() {
  const h = serilerim({ ...alan, durum: { eskiler: eskiSonuclar(alan.hamleler, alan.seriler) } }), s = dartSerileriHesapla(alan.seriler, alan.maclar), son = s[s.length - 1];
  if (h.suren) return h.suren.id;
  const no = (son?.no ?? 0) + 1;
  alan.seriler.push({ id: `seri-${no}`, no, oyuncu1: AD.ferhat, oyuncu2: AD.volkan, macDegeri: h.deger, odendi: false, odemeTarihi: null, odeyen: null, olusturan: AD.ferhat, olusturmaZamani: simdiIso() });
  return `seri-${no}`;
}
/** Deneme maçı: önceki her kayıttan sonra başlar ve şimdi biter (açık düello bu maça işlesin) */
function macEkle(kazanan: Taraf, kaybedenSkor: number) {
  const sonAn = Math.max(0, ...alan.maclar.map((m) => an(m.bitis) / 1000), ...alan.hamleler.map((h) => an(h.zaman) / 1000));
  const simdi = Math.max(saat(), Math.ceil(sonAn) + 3);
  const bas = Math.max(Math.ceil(sonAn) + 1, simdi - 12 * 60_000);
  const no = alan.maclar.length + 1;
  alan.maclar.push(macKur(no, kazanan, kaybedenSkor, seriSec(), bas, simdi));
  return `deneme-${no}`;
}
/** Volkan kasasındaki akçeyle bir yer alır (yetmiyorsa biriktirir) */
function volkanAlir() { const id = otoAl(alan, 'volkan', saat() + 5, alan.maclar.length); return id ? ` ${semtAdi(id)} semtinden otel aldı.` : ''; }
const semtAdi = (id: string) => SEMTLER.find((s) => s.id === id)?.ad ?? id;
/** Süren serinin bitişiyle Volkan'a simge hakkı doğduysa o da seçsin */
function volkanSimge() {
  const hak = hesapla(alan).haklar.find((h) => h.tur === 'simge' && h.kim === 'volkan');
  if (!hak || hak.tur !== 'simge') return;
  for (const s of SIMGE_SECIMI) if (!hamleEkle(alan, 'simge', 'volkan', saat() + 8, { hedef: hak.seriId, semt: s })) return;
}

const OKUYAN = new Set(['plan-ekle', 'plan-gorsel', 'plan-liste', 'plan-iptal', 'plan-basla', 'plan-beklet', 'dart-durum', 'istanbul-durum', 'sahne-gecmis', 'izleyici-davet', 'izleyici-yay', 'izleyici-kapat', 'izleyici-mesaj', 'izleyici-tahta', 'tahta-yaz', 'izleyici-davetiye', 'davetiye-liste', 'davetiye-oku', 'davetiye-yaz', 'tazele']);
async function islem(ad: string, v: Record<string, unknown>): Promise<unknown> {
  if (eskiPanel && (ad.startsWith('istanbul-') || ad.startsWith('canli-'))) throw new Error('Bu işleme izin yok.');
  if (kopuk) throw new Error('Bağlantı yok.');
  if (ad === 'canli-yaz') { const o = v.o as EkIs, y = { simdi: saat(), ek: true as const, ok: true }; if (o.t === 'degisiklikler') return { ...y, degisiklikler: [...(alan.degisiklikler ?? [])].reverse() }; if (o.t === 'ok-duzelt') return paylasim ? (islemSirasi = islemSirasi.then(() => paylasarak(ad, v), () => paylasarak(ad, v))) : okDuzeltDeneme(o); if (!denemeAnahtari && (o.t === 'sohbet' || o.t === 'sohbet-maclar')) return { ...y, l: [], sil: [], maclar: [] }; }
  if (ad === 'canli-yaz' && (v.o as EkIs).t === 'oto-degistir') { // gerçekte veritabanı tek adımda yapar
    const c = await odaIste<EkCevap>({ ne: ad, ...v, odul: odulKullanildi() }), b = c.cevir; if (b === undefined) return c;
    const f = () => paylasarak('kayit-cevir', { b }); await (paylasim ? (islemSirasi = islemSirasi.then(f, f)) : islemYap('kayit-cevir', { b })); return c;
  }
  if (ad.startsWith('canli-')) return odaIste({ ne: ad, ...v });
  if (paylasim && !OKUYAN.has(ad)) return (islemSirasi = islemSirasi.then(() => paylasarak(ad, v), () => paylasarak(ad, v)));
  const c = await islemYap(ad, v); if (ad === 'dart-mac' && denemeAnahtari) await odaIste({ ne: 'kayit', b: Date.parse(String(v.baslangic)) }); return c;
}
let islemSirasi: Promise<unknown> = Promise.resolve();
/** Son setten sonra ödül kullanıldı ya da serisi ödendi: oyuncular artık değiştirilemez */
const odulKullanildi = () => { const m = alan.maclar.filter((x) => !x.silindi).at(-1), son = m && Date.parse(m.bitis); return !!m && (alan.hamleler.some((h) => !['dokum', 'ilk-oyun', 'mac-birakildi'].includes(h.tur) && Date.parse(h.zaman) > son!) || alan.seriler.some((s) => s.id === m.seriId && s.odendi)); };
/** Kimin neyi değiştirdiği (gerçekte veritabanı yazar) */
function kaydaGec(tur: Degisiklik['tur'], b: number | null, eski: Degisiklik['eski'], yeni: Degisiklik['yeni']) { const l = (alan.degisiklikler ??= []); l.push({ id: l.length + 1, an: saat(), kim: BEN, tur, b, eski, yeni }); }
function okDuzeltDeneme(o: Extract<EkIs, { t: 'ok-duzelt' }>): EkCevap {
  const y = { simdi: saat(), ek: true as const, ok: true }, h = alan.hamleler.find((x) => x.tur === 'dokum' && Date.parse(x.baslangic ?? '') === o.b); if (!h || !alan.maclar.some((m) => Date.parse(m.baslangic) === o.b)) return { ...y, ok: false, neden: 'yok' };
  const eski = (h.veri as Dokum).l[o.o]?.[1] ?? null, d = okDuzelt(h.veri as Dokum, o.o, o.ok); if (typeof d === 'string') return { ...y, ok: false, neden: d }; if (JSON.stringify(d) === JSON.stringify(h.veri)) return y; h.veri = d; kaydaGec('ok-duzelt', o.b, { o: o.o, ok: eski }, { o: o.o, ok: o.ok }); kay++; degisti(); return y;
}
async function paylasarak(ad: string, v: Record<string, unknown>): Promise<unknown> {
  islemde = true; try { for (let i = 0; i < 6; i++) { await alanOku(); const c = await islemYap(ad, v); if (await alanYaz()) { if (ad === 'dart-mac') await odaIste({ ne: 'kayit', b: Date.parse(String(v.baslangic)) }); return c; } } throw new Error('Yazılamadı, tekrar dene.'); } finally { islemde = false; }
}
async function islemYap(ad: string, v: Record<string, unknown>): Promise<unknown> {
  if (ad === 'canli-yaz') return okDuzeltDeneme(v.o as Extract<EkIs, { t: 'ok-duzelt' }>); // ötekiler odaya gider
  switch (ad) {
    case 'kayit-cevir': alan.maclar = alan.maclar.map((m) => { if (Date.parse(m.baslangic) !== v.b || m.silindi) return m; const y = kayitCevir(m); kaydaGec('mac-skor', v.b as number, { skor1: m.skor1, skor2: m.skor2, oyunlar: m.oyunlar }, { skor1: y.skor1, skor2: y.skor2, oyunlar: y.oyunlar }); return y; }); for (const h of alan.hamleler) if (h.tur === 'dokum' && Date.parse(h.baslangic ?? '') === v.b) h.veri = dokumCevir(h.veri as Dokum); kay++; break;
    case 'yapi-ekle': yapilar = [...yapilar, { id: `y${surum}`, tur: metin(v.tur, 20), renk: metin(v.renk, 7), ad: metin(v.ad, 24), aci: Number(v.aci), uzaklik: Number(v.uzaklik), kim: AD[BEN], benim: true, zaman: simdiIso() } as DurumDTO['yapilar'][number]]; break;
    case 'yapi-sil': yapilar = yapilar.filter((y) => y.id !== v.id); break;
    case 'telsiz': mesajlar = [...mesajlar, { id: `t${surum}`, metin: metin(v.metin, 400), kim: AD[BEN], benim: true, zaman: simdiIso() }]; break;
    case 'gece': gece = v.gece === true; break;
    case 'tazele': surum++; break;
    case 'dart-durum': {
      const s = `d${surum}`;
      return v.surum === s ? { surum: s, degismedi: true } : structuredClone({ surum: s, oyuncular, maclar: alan.maclar, seriler: alan.seriler });
    }
    case 'dart-oyuncu': oyuncular = [...new Set([...oyuncular, metin(v.ad, 20)])]; break;
    case 'dart-mac': {
      const m = v as unknown as { oyuncu1: string; oyuncu2: string; skor1: number; skor2: number; oyunlar: (1 | 2)[]; baslangic: string; bitis: string };
      const k = m.skor1 > m.skor2 ? m.oyuncu1 : m.oyuncu2;
      const yeni: DartMacDTO = { id: `deneme-${alan.maclar.length + 1}`, seriId: seriSec(), oyuncu1: m.oyuncu1, oyuncu2: m.oyuncu2, skor1: m.skor1, skor2: m.skor2, oyunlar: m.oyunlar, kazanan: k, kaybeden: k === m.oyuncu1 ? m.oyuncu2 : m.oyuncu1,
        baslangic: m.baslangic, bitis: m.bitis, planlananBitis: null, sureSn: Math.round((Date.parse(m.bitis) - Date.parse(m.baslangic)) / 1000), ekleyen: AD[BEN], silindi: false, silen: null, silmeZamani: null };
      alan.maclar.push(yeni); break;
    }
    case 'dart-seri-odendi': alan.seriler = alan.seriler.map((s) => (s.id === v.id ? { ...s, odendi: v.odendi === true, odemeTarihi: v.odendi ? simdiIso() : null, odeyen: AD.ferhat } : s)); break;
    case 'dart-sil': { const m = alan.maclar.find((x) => x.id === v.id); if (m) kaydaGec(v.silindi ? 'mac-sil' : 'mac-geri', Date.parse(m.baslangic), null, null); } alan.maclar = alan.maclar.map((m) => (m.id === v.id ? { ...m, silindi: v.silindi === true, silen: v.silindi ? AD.ferhat : null, silmeZamani: v.silindi ? simdiIso() : null } : m)); break;
    case 'sahne-degistir': {
      const anahtar = metin(v.anahtar, 30);
      const b = { anahtar, surum: (sahneBilgi.find((x) => x.anahtar === anahtar)?.surum ?? 0) + 1, degistiren: AD.ferhat, zaman: simdiIso() };
      sahne = { ...sahne, [anahtar]: v.deger }; sahneBilgi = [...sahneBilgi.filter((x) => x.anahtar !== anahtar), b];
      degisti(); return b;
    }
    case 'sahne-gecmis': return [];
    case 'istanbul-durum': {
      const s = `i${alan.hamleler.length}.${alan.olaylar?.length ?? 0}.${kay}.${hava ? 1 : 0}`;
      return v.surum === s ? { surum: s, degismedi: true } : structuredClone({ surum: s, hamleler: alan.hamleler, ben: BEN, ...(SQLSIZ ? {} : { s: 2 }), olaylar: alan.olaylar ?? [], simdi: saat(), hava: hava ?? ornekHava(saat()) });
    }
    case 'istanbul-hamle': {
      const ek = { hedef: (v.hedef as string) ?? null, semt: (v.semt as string) ?? null, konan: (v.konan as string) ?? null, baslangic: (v.baslangic as string) ?? null, ...(v.tur === 'dokum' || v.tur === 'eski-sonuc' || v.tur === 'eski-odendi' ? { veri: (v.veri as Hamle['veri']) ?? null } : {}) };
      // İzleyici seçimleri modülden okunmaz: davetin kaydından eklenir (gerçek panelde de sunucu yazar)
      if (ek.veri && v.tur === 'dokum') { const { i: _i, a: _a, ...d } = ek.veri as Dokum, s = denemeAnahtari ? await izleyiciIste<Pick<Dokum, 'i' | 'a'> | null>({ ne: 'secim', baslangic: Date.parse(ek.baslangic ?? '') }) : null; ek.veri = { ...d, ...(s ?? {}) }; }
      const neden = hamleEkle(alan, v.tur as HamleTur, BEN, saat(), ek);
      if (neden) throw new Error(RED_METNI[neden]);
      degisti(); return { id: alan.hamleler[alan.hamleler.length - 1].id };
    }
    case 'izleyici-davet': { const d = await izleyiciIste<{ baglanti: string; kapanir: number }>({ ne: 'ac' }); sonDavet = d.baglanti; if (izlePencere && !izlePencere.closed) izlePencere.location.replace(d.baglanti); izlePencere = null; return d; }
    case 'izleyici-yay': return izleyiciIste({ ne: 'yay', ...(v.yayin ? { yayin: v.yayin } : {}) });
    case 'plan-ekle': case 'plan-gorsel': case 'plan-liste': case 'plan-iptal': case 'plan-beklet': return izleyiciIste({ ...v, ne: ad });
    case 'plan-basla': { const p = await izleyiciIste<{ baglanti: string } | null>({ ...v, ne: ad }); if (p) sonDavet = p.baglanti; return p; }
    case 'izleyici-kapat': sonDavet = null; return izleyiciIste({ ne: 'kapat' });
    case 'izleyici-mesaj': return izleyiciIste({ ne: 'mesaj', n: v.n, dur: v.dur });
    case 'izleyici-tahta': return izleyiciIste({ ne: 'tahta', dur: v.dur });
    case 'tahta-yaz': return izleyiciIste({ ne: 'tahta-yaz', veri: v.veri, ok: v.ok, sil: v.sil, ...(paylasim ? { oda } : {}) });
    case 'izleyici-davetiye': return izleyiciIste({ ne: 'ek', yatay: v.yatay, dikey: v.dikey, saat: v.saat });
    case 'davetiye-liste': return izleyiciIste({ ne: 'gorsel-liste' });
    case 'davetiye-oku': return izleyiciIste({ ne: 'gorsel-oku', ad: v.ad });
    case 'davetiye-yaz': return izleyiciIste({ ne: 'gorsel-yaz', ad: v.ad, veri: v.veri });
    default: throw new Error('Deneme sürümünde bu işlem yok.');
  }
  degisti();
  return null;
}

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

// ---------------------------------------------------------------- çubuk: tek grup açık, tek satırda ne olacağı yazar
type Ekran = 'gezegen' | 'sehir' | 'mac';
const GRUP_SOZU: Record<string, string> = {
  sonuc: 'Bitmiş bir maç kaydeder. Fark büyüdükçe kasaya giren akçe artar.',
  mac: 'Canlı maç ekranını dener. Simülatör atar, sen izlersin.',
  sehir: 'Şehirde olup biteni dener.',
  diger: 'Bütün veriler uydurmadır, gerçek kayda dokunmaz.',
};
/** Basınca ne olur */
const NE: Record<string, () => string> = {
  kazan: () => `Sen 5-${kaybedenSkor()} kazanmış olursun, akçesi kasana girer.`,
  kaybet: () => `Volkan 5-${kaybedenSkor()} kazanmış olur ve parası yeterse otel alır.`,
  gun: () => 'Saati ertesi güne alır: gece yarısı kirası iki kasaya da girer.',
  canli: () => 'Maçı simülatör oynatır. Hızını maç ekranının sağ üstünden seç.',
  ikinci: () => 'Volkan’ın panelini yan pencerede açar. Maçı “Herkes kendi telefonundan” başlat, orada “Maça katıl” çıkar.',
  kopar: () => (kopuk ? 'Bu pencerenin bağlantısını geri verir.' : 'Bu pencerenin internetini kesilmiş gibi yapar; maç öbür pencerede sürer.'),
  'skor-ekrani': () => 'Autodarts yerine geçen uydurma bir skor penceresi açar. Maçı “Ekrandan oku” ile başlat, bu pencereyi seç.',
  yuzseksen: () => 'Sıradaki oyuncu 180 atar.',
  kart: () => 'Rastgele bir şans kartı gösterir, oyunu değiştirmez.',
  anlik: () => 'Maçı özel legin başına getirir: o legi alan ortaya konanı alır.',
  buyuk: () => 'Başında Büyük Maç sorusu çıkan bir maç açar; puanı sen girersin.',
  izleyici: () => 'Maçı izleyen birinin telefonunda ne gördüğünü ayrı pencerede açar.',
  olay: () => 'Uydurma bir haber gelir, birkaç semtin kirası bir hafta değişir.',
  kar: () => 'Karı açar ya da kapatır. Yalnız görüntü, oyunu değiştirmez.',
  ay: () => 'Saati ay sonuna alır: devir töreni oynar, ayın başkanı değişir.',
  bastan: () => 'Yaptığın her şey silinir, örnek veri baştan kurulur.',
  eski: () => (eskiPanel ? 'İstanbul’un açık olduğu yeni panele döner.' : 'Paneli güncellenmemiş biri ne görür: İstanbul kapalı, gezegen ve dart çalışır.'),
};
const ekranOku = (): Ekran => (yerel.get('ist-ekran') as Ekran | undefined) ?? 'gezegen';
/** Düğme şu an işe yaramıyorsa nedeni; '' ise basılabilir, null ise hiç görünmez */
function engel(id: string): string | null {
  const e = ekranOku(), sehirli = ['canli', 'buyuk', 'yuzseksen', 'kart', 'anlik', 'izleyici', 'olay', 'kar', 'ay'].includes(id);
  if (sehirli && eskiPanel) return 'Eski panelde İstanbul yok.';
  if (id === 'ikinci') return denemeAnahtari && BEN === 'ferhat' ? '' : null;
  if (id === 'kopar') return denemeAnahtari && paylasim ? '' : null;
  if (sehirli && e === 'gezegen') return 'Önce İstanbul’a gir.';
  if ((id === 'canli' || id === 'buyuk') && e === 'mac') return null;
  if (['yuzseksen', 'kart', 'anlik'].includes(id) && e !== 'mac') return 'Önce canlı maçı başlat.';
  if (['kazan', 'kaybet', 'gun', 'ay'].includes(id) && e === 'mac') return 'Canlı maç sürerken olmaz, önce maçtan çık.';
  return '';
}
let grup = 'sonuc', sonucSozu = '';
const dugmeler = () => [...document.querySelectorAll<HTMLButtonElement>('.grup button')];
const satirYaz = (m: string, sonuc = false) => { const n = $('not'); n.textContent = m; n.classList.toggle('sonuc', sonuc); };
const satirDon = () => satirYaz(sonucSozu || GRUP_SOZU[grup], !!sonucSozu);
/** Basılan düğmenin sonucu; başka gruba geçince silinir */
const bildir = (m: string) => { sonucSozu = m; satirDon(); };
function cubukYenile() {
  document.querySelectorAll<HTMLElement>('.grup').forEach((g) => { g.hidden = g.dataset.grup !== grup; });
  document.querySelectorAll<HTMLElement>('#gruplar button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.ac === grup)));
  for (const b of dugmeler()) { const n = engel(b.id); b.hidden = n === null; b.setAttribute('aria-disabled', String(!!n)); }
  $('yuzseksen').classList.toggle('ana', ekranOku() === 'mac');
}
document.querySelectorAll<HTMLElement>('#gruplar button').forEach((b) => { b.onclick = () => { grup = b.dataset.ac!; sonucSozu = ''; cubukYenile(); satirDon(); }; });
for (const b of dugmeler()) {
  const goster = () => { const n = engel(b.id); satirYaz(n ? n : NE[b.id]?.() ?? ''); };
  b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') goster(); }); b.addEventListener('focus', () => { if (b.matches(':focus-visible')) goster(); });
  b.addEventListener('pointerleave', satirDon); b.addEventListener('blur', satirDon);
  // işe yaramayan düğme basılınca nedenini söyler
  b.addEventListener('click', (e) => { const n = engel(b.id); if (n) { e.stopImmediatePropagation(); bildir(n); } }, true);
}
$('skor').onchange = () => { sonucSozu = ''; satirYaz(NE.kazan()); };
const kaybedenSkor = () => Number($<HTMLSelectElement>('skor').value);

function ac() {
  ev?.birak(); yerel.delete('ist-ekran'); cubukYenile();
  $('yukleme').hidden = false;
  $('eski').textContent = eskiPanel ? 'Yeni panel gibi aç' : 'Eski panel gibi aç';
  ev = ortakGezegenAc({
    adres: `${location.origin}/`, sabitSurum: 'yerel', cerceveSayfasi: '/cerceve', kap: $('kap'),
    ev: { kalite, ben: AD[BEN], ...(eskiPanel ? {} : { yetenekler: ['istanbul', 'deneme', ...(denemeAnahtari ? ['izleyici', 'canli'] : [])] }) },
    yerelOku: () => Object.fromEntries(yerel),
    yerelYaz: (k, v) => { if (v === null) yerel.delete(k); else yerel.set(k, v); if (odaVerildi) sessionStorage.setItem('deneme-yerel', JSON.stringify(Object.fromEntries(yerel))); if (k === 'ist-ekran') { if (v === 'mac' && grup !== 'mac') { grup = 'mac'; sonucSozu = ''; satirDon(); } cubukYenile(); } },
    islem,
    kapat: () => { bildir('Modül "Dünyaya dön" dedi; yeniden açılıyor.'); setTimeout(ac, 300); },
    durum: (d, bilgi) => {
      $('yukleme').hidden = d === 'hazir';
      $('yukleme').textContent = bilgi;
      document.documentElement.dataset.durum = d; // otomatik denetim buradan okur
    },
  });
  ev.durumGonder(durum());
}

$('kazan').onclick = () => { macEkle('ferhat', kaybedenSkor()); degisti(); bildir(`Sen 5-${kaybedenSkor()} kazandın, akçesi kasanda.`); };
$('kaybet').onclick = () => {
  macEkle('volkan', kaybedenSkor()); const ek = volkanAlir();
  volkanSimge(); degisti(); bildir(`Volkan 5-${kaybedenSkor()} kazandı.${ek}`);
};
$('gun').onclick = () => { const once = saat(), y = Math.floor((once + 3 * 3_600_000) / 86_400_000) + 1; kay += y * 86_400_000 - 3 * 3_600_000 + 60_000 - once; degisti(); bildir('Gece yarısı geçti: günün kirası iki kasaya da girdi.'); };
$('buyuk').onclick = () => { komutVer('buyuk'); bildir('Maç başı ekranı açılıyor. Son set Büyük Maç’sa üst üste çıkmaz; bir set daha kaydet.'); };
$('canli').onclick = () => { komutVer('mac'); bildir('Simülatör maçı oynatıyor. Hızı sağ üstten seç (fareyi oynat).'); };
$('skor-ekrani').onclick = () => { const p = window.open('/skor', 'sahte-skor', 'popup,width=460,height=940'); bildir(p ? 'Sahte skor penceresi açıldı. Maçı “Ekrandan oku” ile başlat, “Sahte skor ekranı” penceresini seç, sonra orada “Maçı başlat”a bas.' : 'Tarayıcı pencereyi engelledi. Bu adrese izin ver.'); };
$('ikinci').onclick = () => {
  // Yarım ekran genişliğinde, sağda: iki panel yan yana dursun
  if (!paylasim) { paylasim = true; void alanYaz().catch(() => {}); } cubukYenile(); const g = Math.max(700, Math.floor(screen.availWidth / 2)), w = window.open(`/?ben=volkan&oda=${oda}`, 'volkan', `popup,left=${((screen as unknown as { availLeft?: number }).availLeft ?? 0) + screen.availWidth - g},top=0,width=${g},height=${screen.availHeight}`);
  bildir(w ? 'Volkan’ın paneli yan pencerede. Canlı maç → Herkes kendi telefonundan → Maçı başlat.' : 'Tarayıcı yeni pencereye izin vermedi; adres çubuğunun sağından izin ver.');
};
$('kopar').onclick = () => { kopuk = !kopuk; $('kopar').textContent = kopuk ? 'Bağlantıyı geri ver' : 'Bağlantıyı kes'; bildir(kopuk ? 'Bu pencere kopuk. Puan girersen saklanır, bağlanınca bir kez yazılır.' : 'Bağlantı geri geldi.'); };
$('yuzseksen').onclick = () => { komutVer('180'); bildir('Sıradaki tur 180 olacak.'); };
$('izleyici').onclick = () => {
  // Telefon boyunda ayrı pencere: iki ekran yan yana izlenebilsin. Davet yoksa modül açar, adresi bu pencereye gelir
  const w = window.open(sonDavet ?? 'about:blank', 'izleyici', 'popup,width=400,height=840'); if (!sonDavet) { izlePencere = w; komutVer('izleyici'); } setTimeout(() => komutVer('mac'), 700);
  bildir(w ? 'İzleyici sayfası ayrı pencerede. Takma ad yaz, taraf seç; maçı bu pencere oynatıyor.' : 'Tarayıcı yeni pencereye izin vermedi; maç ekranındaki "İzleyiciler" düğmesinden QR kodu kullan.');
};
$('kart').onclick = () => { komutVer('kart'); bildir('Rastgele bir şans kartı gösterildi; oyunu değiştirmez.'); };
$('anlik').onclick = () => { komutVer('firsat'); bildir('Maç özel legin başında. Bu legi alan ortaya konanı alır.'); };
/** İstanbul saatiyle gelecek ayın ilk dakikası */
const aySonu = () => { const [y, a] = new Date(saat()).toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' }).split('-').map(Number); return Date.UTC(a === 12 ? y + 1 : y, a === 12 ? 0 : a, 1) - 3 * 3_600_000 + 60_000; };
$('ay').onclick = () => { kay += aySonu() - saat(); degisti(); bildir('Deneme saati ay sonuna alındı: devir töreni birkaç saniye içinde oynar.'); };
/** Örnek olay: bir büyük bir küçük sırayla; haftada bir büyük kuralı takılmasın diye deneme saati ilerler */
let olayNo = 0;
$('olay').onclick = () => {
  const o = ORNEK_OLAYLAR[olayNo++ % ORNEK_OLAYLAR.length], l = (alan.olaylar ??= []), ayni = l.filter((x) => x.boy === o.boy).map((x) => Date.parse(x.zaman)), son = Math.max(0, ...ayni), ara = (o.boy === 'buyuk' ? 7 : 1) * 86_400_000 + 60_000;
  if (son && saat() - son < ara) kay += ara - (saat() - son); l.push({ ...o, id: l.length + 1, zaman: simdiIso(), kaynak: 'örnek veri', ornek: true }); degisti();
  bildir(`${o.baslik}. Örnek olaydır; semtlerin kirası bir hafta değişir, sağ alttaki banttan yerine gidilir.`);
};
$('kar').onclick = () => { komutVer('kar'); bildir('Kar açıldı ya da kapandı; yalnız görüntü, oyunu değiştirmez.'); };
$('bastan').onclick = () => { sessionStorage.removeItem('deneme-yerel'); sifirla(); if (denemeAnahtari) void odaIste({ ne: 'sifirla' }).then(() => { alanNo = 0; return paylasim ? alanYaz() : null; }).catch(() => {}); ac(); bildir('Deneme verisi başa alındı.'); };
$('eski').onclick = () => { eskiPanel = !eskiPanel; ac(); bildir(eskiPanel ? 'Eski panel: İstanbul yeteneği yok; gezegen ve dart aynen çalışmalı.' : 'Yeni panel: İstanbul açık.'); };
// Oyun alanı deneme çubuğunun üstünde kalır (hiçbir şeyi örtmesin)
const sigdir = () => document.documentElement.style.setProperty('--cubuk', $('cubuk').hidden ? '0px' : `${$('cubuk').offsetHeight}px`);
new ResizeObserver(sigdir).observe($('cubuk'));
$('gizle').onclick = () => { $('cubuk').hidden = true; $('ac').hidden = false; sigdir(); };
$('ac').onclick = () => { $('cubuk').hidden = false; $('ac').hidden = true; sigdir(); };

cubukYenile(); satirDon();
// Telefonda çubuk kapalı başlar (sağdaki "Deneme" açar): oyun ekranın tamamını kullansın
if (matchMedia('(max-width: 760px), (max-height: 480px)').matches || BEN === 'volkan') $('gizle').click();
document.title = `${AD[BEN]} · İstanbul denemesi`; if (BEN === 'volkan') $('ac').textContent = 'Volkan';
sifirla();
if (odaVerildi) void odaIste<{ no: number; alan?: Paylasilan | null }>({ ne: 'alan-oku', no: -1 }).then((c) => (c.alan ? alanKoy(c) : alanYaz())).catch(() => {}).finally(ac); else ac();
