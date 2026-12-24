/**
 * Yerel deneme ev sahibi: gerçek ev-sahibi/kopru-ev.ts (aynı sandbox ve güvenlik politikası) + bellekte ortak alan taklidi.
 * İstanbul hamleleri gerçek kurallarla (kurallar.ts) doğrulanır. Hiçbir sunucuya yazılmaz; sayfa yenilenince sıfırlanır.
 */
import './ozet';
import { ortakGezegenAc, type OrtakGezegenEv } from '../ev-sahibi/kopru-ev';
import type { DurumDTO } from '../ev-sahibi/kopruTipleri';
import { dartLider, dartSerileriHesapla, type DartMacDTO } from '../src/ortak/dart';
import {
  RED_METNI, SEMTLER, an, duelloSecenekleri, hesapla, odulSecenekleri, rakip, type Hamle, type HamleTur, type Taraf,
} from '../src/ortak/istanbul/kurallar';
import { AD, denemeVerisi, hamleEkle, macKur, type Alan } from './veri';
import { ORNEK_OLAYLAR, ornekHava } from './olaylar';
import type { HavaDTO } from '../src/ortak/istanbul/hava';

const sorgu = new URLSearchParams(location.search);
const kalite = (['dusuk', 'orta', 'yuksek'] as const).find((k) => k === sorgu.get('kalite')) ?? 'yuksek';
let eskiPanel = sorgu.get('eski') === '1';
const BEN: Taraf = 'ferhat';

let alan: Alan;
/** Yalnız sınama betikleri için: örnek maç sayısı */
(window as unknown as { __maclar: () => number }).__maclar = () => alan.maclar.length;
Object.assign(window, { __davet: () => sonDavet, __sonDokum: () => { const v = alan.hamleler.filter((h) => h.tur === 'dokum').at(-1)?.veri; return { i: v?.i, a: v?.a }; } });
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
  alan = denemeVerisi(); surum++; yapilar = []; mesajlar = []; sahne = {}; sahneBilgi = []; oyuncular = [AD.ferhat, AD.volkan]; gece = undefined; kay = 0;
  yerel.clear(); if (sorgu.get('istanbul') !== '0') yerel.set('ist-ac', '1'); if (sorgu.get('denetim') === '1') yerel.set('ist-denetim', '1');
};

const durum = (): DurumDTO => ({
  surum: String(surum), yapilar, mesajlar, gece, ortakAlan: { acik: true },
  dartLider: dartLider(dartSerileriHesapla(alan.seriler, alan.maclar)),
  sahne: Object.keys(sahne).length ? { satirlar: sahne, bilgi: sahneBilgi } : null,
  ...(komut ? { deneme: komut } : {}),
});
let ev: OrtakGezegenEv | null = null;
const degisti = () => { surum++; ev?.durumGonder(durum()); };
/** Modüle deneme isteği gönderir (bir kez) */
const komutVer = (ad: string) => { komut = { no: ++komutNo, ad }; ev?.durumGonder(durum()); komut = null; document.querySelector('iframe')?.focus(); };
const simdiIso = () => new Date(saat()).toISOString();
/** İzleyici odası deneme sunucusunda durur; anahtar yalnız bu bilgisayara verilir */
const denemeAnahtari = (window as unknown as { __DENEME?: string | null }).__DENEME ?? null;
let sonDavet: string | null = null, izlePencere: Window | null = null;
async function izleyiciIste<T>(v: Record<string, unknown>): Promise<T> {
  const r = await fetch('/deneme/izleyici', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-deneme': denemeAnahtari ?? '' }, body: JSON.stringify(v) }), c = (await r.json()) as T & { hata?: string };
  if (!r.ok) throw new Error(c.hata || 'Olmadı.'); return c;
}
const metin = (v: unknown, azami: number) => (typeof v === 'string' ? v.slice(0, azami) : '');

/** Sıradaki maç hangi seriye gider (ortak alanın yaptığı gibi): son seri bitmediyse ona, bittiyse yeni seri */
function seriSec() {
  const s = dartSerileriHesapla(alan.seriler, alan.maclar), son = s[s.length - 1];
  if (son && son.durum === 'suruyor') return son.id;
  const no = (son?.no ?? 0) + 1;
  alan.seriler.push({ id: `seri-${no}`, no, oyuncu1: AD.ferhat, oyuncu2: AD.volkan, macDegeri: 2000, odendi: false, odemeTarihi: null, odeyen: null, olusturan: AD.ferhat, olusturmaZamani: simdiIso() });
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
/** Volkan'ın yeni kazandığı maçın ödülünü seçer (yoksa hak beklemede kalır) */
function volkanSecer(macId: string) {
  const d = hesapla(alan), hak = d.haklar.find((h) => h.tur === 'odul' && h.macId === macId);
  if (!hak || hak.tur !== 'odul') return '';
  const s = odulSecenekleri(d, hak);
  const tur: HamleTur = s.semtler.length ? 'semt' : 'otel';
  const hedefSemt = s.semtler[0] ?? s.oteller[0]?.id;
  if (!hedefSemt || hamleEkle(alan, tur, 'volkan', saat() + 5, { hedef: macId, semt: hedefSemt })) return '';
  return ` Volkan ${semtAdi(hedefSemt)} ${tur === 'semt' ? 'semtini aldı' : 'semtinden otel kaptı'}.`;
}
const semtAdi = (id: string) => SEMTLER.find((s) => s.id === id)?.ad ?? id;
/** Süren serinin bitişiyle Volkan'a simge hakkı doğduysa o da seçsin */
function volkanSimge() {
  const hak = hesapla(alan).haklar.find((h) => h.tur === 'simge' && h.kim === 'volkan');
  if (!hak || hak.tur !== 'simge') return;
  for (const s of ['suleymaniye', 'haydarpasa', 'rumeli-hisari', 'dolmabahce', 'topkapi', 'camlica-kulesi']) if (!hamleEkle(alan, 'simge', 'volkan', saat() + 8, { hedef: hak.seriId, semt: s })) return;
}

async function islem(ad: string, v: Record<string, unknown>): Promise<unknown> {
  if (eskiPanel && ad.startsWith('istanbul-')) throw new Error('Bu işleme izin yok.');
  switch (ad) {
    case 'yapi-ekle': yapilar = [...yapilar, { id: `y${surum}`, tur: metin(v.tur, 20), renk: metin(v.renk, 7), ad: metin(v.ad, 24), aci: Number(v.aci), uzaklik: Number(v.uzaklik), kim: AD.ferhat, benim: true, zaman: simdiIso() } as DurumDTO['yapilar'][number]]; break;
    case 'yapi-sil': yapilar = yapilar.filter((y) => y.id !== v.id); break;
    case 'telsiz': mesajlar = [...mesajlar, { id: `t${surum}`, metin: metin(v.metin, 400), kim: AD.ferhat, benim: true, zaman: simdiIso() }]; break;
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
        baslangic: m.baslangic, bitis: m.bitis, planlananBitis: null, sureSn: Math.round((Date.parse(m.bitis) - Date.parse(m.baslangic)) / 1000), ekleyen: AD.ferhat, silindi: false, silen: null, silmeZamani: null };
      alan.maclar.push(yeni); break;
    }
    case 'dart-seri-odendi': alan.seriler = alan.seriler.map((s) => (s.id === v.id ? { ...s, odendi: v.odendi === true, odemeTarihi: v.odendi ? simdiIso() : null, odeyen: AD.ferhat } : s)); break;
    case 'dart-sil': alan.maclar = alan.maclar.map((m) => (m.id === v.id ? { ...m, silindi: v.silindi === true, silen: v.silindi ? AD.ferhat : null, silmeZamani: v.silindi ? simdiIso() : null } : m)); break;
    case 'sahne-degistir': {
      const anahtar = metin(v.anahtar, 30);
      const b = { anahtar, surum: (sahneBilgi.find((x) => x.anahtar === anahtar)?.surum ?? 0) + 1, degistiren: AD.ferhat, zaman: simdiIso() };
      sahne = { ...sahne, [anahtar]: v.deger }; sahneBilgi = [...sahneBilgi.filter((x) => x.anahtar !== anahtar), b];
      degisti(); return b;
    }
    case 'sahne-gecmis': return [];
    case 'istanbul-durum': {
      const s = `i${alan.hamleler.length}.${alan.olaylar?.length ?? 0}.${kay}.${hava ? 1 : 0}`;
      return v.surum === s ? { surum: s, degismedi: true } : structuredClone({ surum: s, hamleler: alan.hamleler, ben: BEN, olaylar: alan.olaylar ?? [], simdi: saat(), hava: hava ?? ornekHava(saat()) });
    }
    case 'istanbul-hamle': {
      const ek = { hedef: (v.hedef as string) ?? null, semt: (v.semt as string) ?? null, konan: (v.konan as string) ?? null, baslangic: (v.baslangic as string) ?? null, ...(v.tur === 'dokum' ? { veri: (v.veri as Hamle['veri']) ?? null } : {}) };
      // İzleyici seçimleri modülden okunmaz: davetin kaydından eklenir (gerçek panelde de sunucu yazar)
      if (ek.veri) { const { i: _i, a: _a, ...d } = ek.veri as NonNullable<Hamle['veri']>, s = denemeAnahtari ? await izleyiciIste<Pick<NonNullable<Hamle['veri']>, 'i' | 'a'> | null>({ ne: 'secim', baslangic: Date.parse(ek.baslangic ?? '') }) : null; ek.veri = { ...d, ...(s ?? {}) }; }
      const neden = hamleEkle(alan, v.tur as HamleTur, BEN, saat(), ek);
      if (neden) throw new Error(RED_METNI[neden]);
      degisti(); return { id: alan.hamleler[alan.hamleler.length - 1].id };
    }
    case 'izleyici-davet': { const d = await izleyiciIste<{ baglanti: string; kapanir: number }>({ ne: 'ac' }); sonDavet = d.baglanti; if (izlePencere && !izlePencere.closed) izlePencere.location.replace(d.baglanti); izlePencere = null; return d; }
    case 'izleyici-yay': return izleyiciIste({ ne: 'yay', ...(v.yayin ? { yayin: v.yayin } : {}) });
    case 'izleyici-kapat': sonDavet = null; return izleyiciIste({ ne: 'kapat' });
    default: throw new Error('Deneme sürümünde bu işlem yok.');
  }
  degisti();
  return null;
}

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const bildir = (m: string) => { $('not').textContent = m; };
const kaybedenSkor = () => Number($<HTMLSelectElement>('skor').value);

function ac() {
  ev?.birak();
  $('yukleme').hidden = false;
  $('eski').textContent = eskiPanel ? 'Yeni panel gibi aç' : 'Eski panel gibi aç';
  ev = ortakGezegenAc({
    adres: `${location.origin}/`, sabitSurum: 'yerel', cerceveSayfasi: '/cerceve', kap: $('kap'),
    ev: { kalite, ben: AD.ferhat, ...(eskiPanel ? {} : { yetenekler: ['istanbul', 'deneme', ...(denemeAnahtari ? ['izleyici'] : [])] }) },
    yerelOku: () => Object.fromEntries(yerel),
    yerelYaz: (k, v) => { if (v === null) yerel.delete(k); else yerel.set(k, v); },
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

$('kazan').onclick = () => { macEkle('ferhat', kaybedenSkor()); degisti(); bildir(`Sen 5-${kaybedenSkor()} kazandın: ödülünü İstanbul'da seç.`); };
$('kaybet').onclick = () => {
  const id = macEkle('volkan', kaybedenSkor()), ek = volkanSecer(id);
  volkanSimge(); degisti(); bildir(`Volkan 5-${kaybedenSkor()} kazandı.${ek}`);
};
$('kap-otel').onclick = () => {
  // Açık düello varsa ilan eden vazgeçer; yoksa bu maç düello maçı sayılır ve otel kapılamaz
  const acik = hesapla(alan).duello;
  if (acik) hamleEkle(alan, 'duello-geri', acik.meydanOkuyan, saat());
  const id = macEkle('ferhat', 1); // 5-1: 4. grup, 2 otel
  const d = hesapla(alan), hak = d.haklar.find((h) => h.tur === 'odul' && h.macId === id);
  if (!hak || hak.tur !== 'odul') { degisti(); bildir('Maç kaydedildi; bu bir düello maçıydı, ayrıca otel kapılmaz.'); return; }
  const secenek = odulSecenekleri(d, hak).oteller.filter((x) => !x.geri);
  const s = secenek[Math.floor(Math.random() * secenek.length)];
  if (s && !hamleEkle(alan, 'otel', BEN, saat() + 5, { hedef: id, semt: s.id })) bildir(`5-1 kazandın ve ${semtAdi(s.id)} semtinden ${s.adet} otel kaptın.`);
  else bildir('5-1 kazandın ama kapılabilecek otel yok; ödül bekliyor.');
  degisti();
};
$('duello').onclick = () => {
  let d = hesapla(alan);
  let ilk = '';
  if (!d.duello) {
    const s = duelloSecenekleri(d, BEN);
    if (!s.length) { bildir('Düello için aynı gruptan semtin yok.'); return; }
    const x = s[Math.floor(Math.random() * s.length)];
    const neden = hamleEkle(alan, 'duello', BEN, saat(), { semt: x.istenen, konan: x.konabilir[0] });
    if (neden) { bildir(RED_METNI[neden]); return; }
    d = hesapla(alan); ilk = 'Düello ilan edildi. ';
  }
  const du = d.duello!;
  // açık düelloyu oynat: sen kazanırsın
  macEkle('ferhat', 3); volkanSimge(); degisti();
  bildir(`${ilk}Düello: ${semtAdi(du.istenen)} ↔ ${semtAdi(du.konan)} (ilan eden ${AD[du.meydanOkuyan]}). Sen 5-3 kazandın, ${semtAdi(du.meydanOkuyan === BEN ? du.istenen : du.konan)} ${AD[rakip(BEN)]}'dan sana geçti.`);
};
$('canli').onclick = () => { komutVer('mac'); bildir('Simülatör maçı oynatıyor. Hızı sağ üstten seç (fareyi oynat).'); };
$('yuzseksen').onclick = () => { komutVer('180'); bildir('Sıradaki tur 180 olacak (canlı maç açıkken).'); };
$('izleyici').onclick = () => {
  // Telefon boyunda ayrı pencere: iki ekran yan yana izlenebilsin. Davet yoksa modül açar, adresi bu pencereye gelir
  const w = window.open(sonDavet ?? 'about:blank', 'izleyici', 'popup,width=400,height=840'); if (!sonDavet) { izlePencere = w; komutVer('izleyici'); } setTimeout(() => komutVer('mac'), 700);
  bildir(w ? 'İzleyici sayfası ayrı pencerede. Takma ad yaz, taraf seç; maçı bu pencere oynatıyor.' : 'Tarayıcı yeni pencereye izin vermedi; maç ekranındaki "İzleyiciler" düğmesinden QR kodu kullan.');
};
$('kart').onclick = () => { komutVer('kart'); bildir('Rastgele bir şans kartı gösterildi; oyunu değiştirmez.'); };
$('anlik').onclick = () => { komutVer('firsat'); bildir('Anlık düello teklifi: iki taraf da kabul ederse sıradaki oyuna işler.'); };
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
$('bastan').onclick = () => { sifirla(); ac(); bildir('Deneme verisi başa alındı.'); };
$('eski').onclick = () => { eskiPanel = !eskiPanel; ac(); bildir(eskiPanel ? 'Eski panel: İstanbul yeteneği yok; gezegen ve dart aynen çalışmalı.' : 'Yeni panel: İstanbul açık.'); };
// Oyun alanı deneme çubuğunun üstünde kalır (hiçbir şeyi örtmesin)
const sigdir = () => document.documentElement.style.setProperty('--cubuk', $('cubuk').hidden ? '0px' : `${$('cubuk').offsetHeight}px`);
new ResizeObserver(sigdir).observe($('cubuk'));
$('gizle').onclick = () => { $('cubuk').hidden = true; $('ac').hidden = false; sigdir(); };
$('ac').onclick = () => { $('cubuk').hidden = false; $('ac').hidden = true; sigdir(); };

// Telefonda çubuk kapalı başlar (sağdaki "Deneme" açar): oyun ekranın tamamını kullansın
if (matchMedia('(max-width: 760px), (max-height: 480px)').matches) $('gizle').click();
sifirla();
ac();
