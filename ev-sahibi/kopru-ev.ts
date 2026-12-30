/**
 * Ev sahibi köprüsü (her iki panel de bunu kullanır): ortak gezegen modülünü yalıtılmış bir çerçevede açar ve onunla
 * yalnızca postMessage üzerinden konuşur. Modülün dosyaları (ana.js, ana.css) yayın adresinden indirilir ve
 * sandbox="allow-scripts" (allow-same-origin YOK) çerçeveye verilir: modül ayrı, boş bir kökende çalışır;
 * panelin çerezlerine, sayfasına, API'sine ve tarayıcı belleğine erişemez. Çerçevenin güvenlik politikası (CSP) ağa
 * çıkmayı da kapatır: modül hiçbir adrese istek atamaz, veriyi yalnızca ev sahibinden alır.
 *
 * Modülün istekleri yalnızca İZİN LİSTESİNDEKİ işlemlerdir (ISLEMLER). Ev sahibi her isteği boyut ve biçim yönünden
 * süzer, sonra kendi sunucusuna iletir (sunucu da ayrıca doğrular). Modüle giden tek veri: ortak alanın durumu.
 *
 * Çerçeve iki yoldan açılabilir (sırayla denenir):
 *  1. "sayfa": panelin kendi adresindeki yükleyici sayfa (cerceve.ts; ör. /ortak-gezegen-cerceve). Kodu postMessage ile
 *     alır. Mac'te Dock'a eklenen Safari web uygulamaları kapsam dışı gezintiyi açmadığı için srcdoc orada yüklenmeyebilir;
 *     bu sayfa kapsam içindedir. Sunucu sayfayı "sandbox allow-scripts" CSP başlığıyla verir.
 *  2. "srcdoc": dosyalar çerçeveye satır içi gömülür (ev sahibi yükleyici sayfa sunmuyorsa ya da sayfa açılmazsa).
 *
 * Sürüm seçimi ve geri dönüş: kanal.json'daki güncel sürüm → bu tarayıcıda en son çalışmış sürüm → önceki sürümler.
 * Bekleme iki aşamalıdır: çerçevenin betiği çalışmaya başlamalı ("yuklendi"; sayfa yolunda 8 sn, olmazsa aynı sürüm srcdoc
 * ile denenir; srcdoc'ta 15 sn); başladıktan sonra sahnenin
 * kurulması için 90 sn beklenir (yavaş cihazlar: telefon, Safari). Bu sürelerde "hazir" gelmezse ya da ondan önce hata
 * bildirilirse çerçeve kaldırılır ve sıradaki sürüme geçilir. Hata metni ekranda gösterilir.
 * Panelin sunucusu sürümü sabitleyebilir (ör. ORTAK_GEZEGEN_SURUM=1.0.12); o zaman yalnızca o sürüm açılır.
 *
 * Varlık yolu ('varlik' işlemi): modülün büyük dosyaları (model, doku, bölge verisi) yayın adresinde içerik adresli durur
 * (v/<sha256>.bin; sürümün s/<sürüm>/varliklar.json listesi). Modül yalnız listedeki bir ADI isteyebilir; adres addan değil
 * listedeki özetten kurulur, boyut ve SHA-256 doğrulanır, veri çerçeveye ikili olarak aktarılır. Panel sunucusuna gitmez.
 *
 * Çerçeveden bağımsızdır (React gerekmez). Kullanım: KOPRU.md.
 */
import { ISLEMLER, KOPRU_KANAL, KOPRU_PROTOKOL, PANEL_DUZENI, type DurumDTO, type EvBilgi, type Islem } from './kopruTipleri';
import { CERCEVE_CSP as CSP } from './cerceve';
import { ekranOkunabilir, ekranOkuyucu } from './ekran-oku';
import { ikinciKamera, kameraSirala, mikSec } from './kamera-aday';

export type EvAyar = {
  /** Modülün yayın adresi, sonu "/" ile (ör. https://flanfinans.github.io/ortak-gezegen/) */
  adres: string;
  /** Sabitlenmiş sürüm (yoksa null: kanal.json'daki güncel sürüm) */
  sabitSurum: string | null;
  /**
   * Panelin kendi adresindeki yükleyici sayfa (cerceve.ts'deki CERCEVE_HTML, CERCEVE_BASLIKLARI başlıklarıyla sunulur);
   * yoksa null: yalnızca srcdoc kullanılır
   */
  cerceveSayfasi?: string | null;
  /**
   * Kamera cihazının sayfası PANELİN KENDİ adresindeyse yolu ("/izle/kamera"): bu cihazın kamerası oyunun içinde açılır, ayrı sekme gerekmez.
   * Panel sayfasının Permissions-Policy'si camera=(self) olmalı, kamera sayfası frame-ancestors 'self' ile sunulmalı. Yoksa null: yeni sekmede açılır.
   */
  readonly kameraSayfasi?: string | null;
  /** Çerçevenin ekleneceği kap (tam ekran katman) */
  kap: HTMLElement;
  ev: Omit<EvBilgi, 'yerel'>;
  /** Modülün küçük değerleri (yarım kalan dart maçı, gece seçimi); ev sahibi saklar */
  yerelOku(): Record<string, string>;
  yerelYaz(anahtar: string, deger: string | null): void;
  /** İzinli bir işlemi ev sahibinin sunucusuna iletir; hata metniyle reddeder */
  islem(islem: 'tahta-yaz' | Exclude<Islem, 'surum-bak' | 'surum-gec' | 'yerel-yaz' | 'varlik' | 'ekran' | 'ekran-oku' | 'izleyici-paylas' | 'plan-paylas' | 'davetiye-indir' | 'sokak' | 'kamera-ac' | 'kamera-durum'>, veri: Record<string, unknown>): Promise<unknown>;
  /** Modül "Dünyaya dön" dedi */
  kapat(): void;
  /** Yükleme durumu (ekranda gösterilir): 'yukleniyor' | 'hazir' | 'hata' */
  durum?(d: 'yukleniyor' | 'hazir' | 'hata', bilgi: string): void;
};

const SURUM_KALIBI = /^[0-9A-Za-z._-]{1,40}$/;
const SON_CALISAN = 'ortak-gezegen:son-calisan', KAM_KANAL = 'istanbul-kamera';
const VERI_AZAMI = 64 * 1024, GORSEL_AZAMI = 512 * 1024;   // yalnız davetiye görselleri büyük olabilir
const GORSELLI = new Set<string>(['izleyici-davetiye', 'plan-gorsel', 'davetiye-yaz', 'davetiye-indir']);
const YEREL_AZAMI = { anahtar: 40, deger: 20_000, adet: 24 };
const BASLAMA_SURESI = { sayfa: 8_000, srcdoc: 15_000 };  // betik çalışmaya başlamalı ("yuklendi")
type Yol = keyof typeof BASLAMA_SURESI;
const YOL_ADI: Record<Yol, string> = { sayfa: 'panel sayfası', srcdoc: 'srcdoc' };
const HAZIR_SURESI = 90_000;    // betik başladıktan sonra sahnenin kurulması (yavaş cihazlar)
/** Varlık yolunun sınırları (scripts/derle.mjs aynı sınırlarla üretir) */
export const VARLIK = {
  ad: /^[a-z0-9][a-z0-9._-]{0,60}$/, ozet: /^[0-9a-f]{64}$/,
  dosyaAzami: 12 * 1024 * 1024, listeAdetAzami: 4000, listeBoyutAzami: 400 * 1024, oturumAzami: 400 * 1024 * 1024, esZamanli: 6,
  onbellek: 'ortak-gezegen-varlik',
};
type VarlikListesi = Map<string, { h: string; b: number }>;
/** Hatası sürümü düşürmeyen, zararsız tarayıcı uyarıları */
const ZARARSIZ = /ResizeObserver loop/i;
/** İstanbul'un sınır kutusu (derece): bunun dışındaki nokta için sokak görüntüsü açılmaz */
export const ISTANBUL = { enlemAz: 40.75, enlemCok: 41.65, boylamAz: 27.9, boylamCok: 30.0 };
/** Modül adres veremez; dışarı açılan her sayfa burada yazılıdır */
const AUTODARTS_ADRESI = 'https://play.autodarts.com/';
/** "İstanbul Dart Skoru" eklentisi (eklenti/kimlik.json). Panelin adresi eklentide yazılıysa cevap verir, değilse sessiz kalır */
const EKLENTI_KIMLIGI = 'dacpaolninmbmkdoafleinlnolkibolo', EKLENTI_SURESI = 2500;
type EklentiYolu = { sendMessage?: (kimlik: string, m: unknown, f: (v?: { acildi?: unknown; arkada?: unknown }) => void) => void; lastError?: unknown };
/** Bu bilgisayardaki eklentiden açık Autodarts sekmesini öne getirmesini, yoksa açmasını ister. Eklenti yoksa null */
const eklentidenIste = (arkada = false): Promise<{ arkada: boolean } | null> => new Promise((r) => {
  const c = (window as unknown as { chrome?: { runtime?: EklentiYolu } }).chrome?.runtime; if (typeof c?.sendMessage !== 'function') { r(null); return; } const z = setTimeout(() => r(null), EKLENTI_SURESI);
  try { c.sendMessage(EKLENTI_KIMLIGI, { t: 'autodarts', ...(arkada ? { arkada: true } : {}) }, (v) => { void c.lastError; clearTimeout(z); r(v?.acildi === true ? { arkada: v.arkada === true } : null); }); } catch { clearTimeout(z); r(null); }
});
/** Google Sokak Görünümü'nün anahtarsız resmî bağlantısı; sayılar geçersizse null */
export function sokakAdresi(enlem: unknown, boylam: unknown): string | null {
  if (typeof enlem !== 'number' || typeof boylam !== 'number' || !Number.isFinite(enlem) || !Number.isFinite(boylam)) return null;
  if (enlem < ISTANBUL.enlemAz || enlem > ISTANBUL.enlemCok || boylam < ISTANBUL.boylamAz || boylam > ISTANBUL.boylamCok) return null;
  return `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${enlem.toFixed(6)},${boylam.toFixed(6)}`;
}
/** Davet bağlantısı: yalnız bu biçim paylaşılır */
const DAVET_BAGLANTISI = /^https?:\/\/[a-z0-9.:-]{1,120}\/izle(\?d=[A-Za-z0-9_-]{22})?#[A-Za-z0-9_-]{22}$/i, SON_DAVET = 'ortak-gezegen:son-davet';

async function metin(url: string) {
  const r = await fetch(url, { cache: 'no-cache', credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.text();
}
/** Modülün sayfası: dosyalar satır içine gömülür (çerçeve ayrı kökende olduğu için dışarıdan dosya yükleyemez) */
const sayfa = (js: string, css: string) => `<!doctype html><html lang="tr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="${CSP}"><meta name="referrer" content="no-referrer">
<style>${css.replace(/<\/style/gi, '<\\/style')}</style></head><body><div id="kok"></div>
<script>${ONCU}</script>
<script>${js.replace(/<\/script/gi, '<\\/script')}</script></body></html>`;
/**
 * Modülden önce çalışan küçük betik: çerçevenin betik çalıştırabildiğini bildirir ("yuklendi") ve modülün kendisi daha
 * ayağa kalkmadan oluşan hataları (ör. tarayıcının tanımadığı bir sözdizimi) ev sahibine iletir; böylece sessizce
 * zaman aşımına düşmek yerine gerçek neden görünür.
 */
const ONCU = `(function(){var g=function(m){try{m.kanal=${JSON.stringify(KOPRU_KANAL)};m.protokol=${KOPRU_PROTOKOL};parent.postMessage(m,'*')}catch(e){}};
addEventListener('error',function(e){g({tip:'hata',mesaj:String((e&&e.message)||'betik hatası')})});
g({tip:'yuklendi'})})();`;

const sonCalisanOku = () => { try { return localStorage.getItem(SON_CALISAN); } catch { return null; } };
const sonCalisanYaz = (s: string) => { try { localStorage.setItem(SON_CALISAN, s); } catch { /* özel mod */ } };

/** Yayındaki sürüm (panel sabitlediyse o); ulaşılamazsa null */
async function guncelSurum(a: EvAyar): Promise<string | null> {
  if (a.sabitSurum) return a.sabitSurum;
  try {
    const r = await fetch(`${a.adres}kanal.json?t=${Date.now()}`, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' }), k = r.ok ? ((await r.json()) as { guncel?: unknown }) : null;
    return typeof k?.guncel === 'string' && SURUM_KALIBI.test(k.guncel) ? k.guncel : null;
  } catch { return null; }
}
async function adaylar(a: EvAyar): Promise<string[]> {
  if (a.sabitSurum) return [a.sabitSurum];
  const liste: string[] = [];
  try {
    const r = await fetch(`${a.adres}kanal.json?t=${Date.now()}`, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (r.ok) {
      const k = (await r.json()) as { guncel?: unknown; gecmis?: unknown };
      if (typeof k.guncel === 'string') liste.push(k.guncel);
      const son = sonCalisanOku(); if (son) liste.push(son);
      if (Array.isArray(k.gecmis)) for (const s of k.gecmis.slice(0, 5)) if (typeof s === 'string') liste.push(s);
    }
  } catch { /* yayın adresine ulaşılamadı: yalnızca son çalışan denenir */ }
  if (!liste.length) { const son = sonCalisanOku(); if (son) liste.push(son); }
  return [...new Set(liste)].filter((s) => SURUM_KALIBI.test(s));
}

const varlikAyar: RequestInit = { credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error' };

/** Cevabı en çok "azami" bayt olacak biçimde okur (fazlasını indirmeden keser) */
async function sinirliOku(r: Response, azami: number): Promise<ArrayBuffer> {
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  if (!r.body) { const t = await r.arrayBuffer(); if (t.byteLength > azami) throw new Error('dosya çok büyük'); return t; }
  const okuyucu = r.body.getReader(), parcalar: Uint8Array[] = [];
  let n = 0;
  for (;;) {
    const { done, value } = await okuyucu.read();
    if (done) break;
    n += value.byteLength;
    if (n > azami) { void okuyucu.cancel(); throw new Error('dosya çok büyük'); }
    parcalar.push(value);
  }
  const hepsi = new Uint8Array(n);
  let yer = 0;
  for (const p of parcalar) { hepsi.set(p, yer); yer += p.byteLength; }
  return hepsi.buffer;
}

async function varlikListesiAl(url: string): Promise<VarlikListesi> {
  const ham = await sinirliOku(await fetch(url, { ...varlikAyar, cache: 'no-cache' }), VARLIK.listeBoyutAzami);
  const nesne = JSON.parse(new TextDecoder().decode(ham)) as unknown;
  if (!nesne || typeof nesne !== 'object' || Array.isArray(nesne)) throw new Error('liste bozuk');
  const girdiler = Object.entries(nesne as Record<string, { h?: unknown; b?: unknown }>);
  if (girdiler.length > VARLIK.listeAdetAzami) throw new Error('liste çok uzun');
  const liste: VarlikListesi = new Map();
  for (const [ad, v] of girdiler) {
    const h = v?.h, b = v?.b;
    if (VARLIK.ad.test(ad) && typeof h === 'string' && VARLIK.ozet.test(h) && typeof b === 'number' && Number.isInteger(b) && b >= 0 && b <= VARLIK.dosyaAzami) liste.set(ad, { h, b });
  }
  return liste;
}

async function ozetTutuyor(veri: ArrayBuffer, v: { h: string; b: number }) {
  if (veri.byteLength !== v.b) return false;
  const o = new Uint8Array(await crypto.subtle.digest('SHA-256', veri));
  return Array.from(o, (x) => x.toString(16).padStart(2, '0')).join('') === v.h;
}

/** Önce tarayıcı önbelleği (varsa), sonra ağ; iki durumda da boyut ve özet doğrulanır */
async function varlikIndir(url: string, v: { h: string; b: number }): Promise<ArrayBuffer> {
  let onbellek: Cache | null = null;
  try {
    onbellek = await caches.open(VARLIK.onbellek);
    const r = await onbellek.match(url);
    if (r) {
      const veri = await r.arrayBuffer();
      if (await ozetTutuyor(veri, v)) return veri;
      await onbellek.delete(url);
    }
  } catch { /* önbellek yok ya da dolu: ağdan */ }
  const veri = await sinirliOku(await fetch(url, varlikAyar), v.b);
  if (!(await ozetTutuyor(veri, v))) throw new Error('bütünlük denetimi tutmadı');
  try { await onbellek?.put(url, new Response(veri.slice(0), { headers: { 'Content-Type': 'application/octet-stream' } })); } catch { /* yer yok */ }
  return veri;
}

/** Gelen isteğin verisi düz bir nesne ve makul boyutta mı */
function veriGecerli(v: unknown, azami = VERI_AZAMI): v is Record<string, unknown> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false;
  try { return JSON.stringify(v).length <= azami; } catch { return false; }
}

export function ortakGezegenAc(a: EvAyar) {
  let cerceve: HTMLIFrameElement | null = null;
  let surum = '';
  let hazir = false, basladi = false, bitti = false;
  let yol: Yol = 'srcdoc', yuklemeSayisi = 0;
  let kod: { js: string; css: string } | null = null;
  const denenen: string[] = [];
  let sonDurum: DurumDTO | null = null;
  let zaman: ReturnType<typeof setTimeout> | null = null;
  let sira: string[] = [];
  const yerel = { ...a.yerelOku() };

  // --- ekran: tam ekran ve uyanık ekran. Çerçevenin kendisine izin verilmez; ikisini de ev sahibi yapar (dokunma izni çerçeveden gelir)
  let uyanikIstek = false, uyku: { release(): Promise<void> } | null = null;
  const tamMi = () => document.fullscreenElement === a.kap || (document as { webkitFullscreenElement?: Element }).webkitFullscreenElement === a.kap;
  const uyanikTut = async () => {
    try {
      if (!uyanikIstek || bitti) { const u = uyku; uyku = null; await u?.release(); }
      else if (!uyku && document.visibilityState === 'visible') { const u = await navigator.wakeLock?.request('screen'); if (u) { if (!uyanikIstek || bitti) { await u.release(); return; } uyku = u; u.addEventListener('release', () => { if (uyku === u) uyku = null; }); } }
    } catch { /* desteklenmiyor ya da pil tasarrufu: ekran uyuyabilir */ }
  };
  const gorunum = () => { if (document.visibilityState === 'visible') void uyanikTut(); };
  document.addEventListener('visibilitychange', gorunum);
  const ekranIsle = async (v: Record<string, unknown>) => {
    if (v.sor !== true) {
      if (typeof v.uyanik === 'boolean') { uyanikIstek = v.uyanik; await uyanikTut(); }
      const k = a.kap as HTMLElement & { webkitRequestFullscreen?: () => void }, d = document as Document & { webkitExitFullscreen?: () => void };
      try {
        if (v.tam === true && !tamMi()) await (k.requestFullscreen ? k.requestFullscreen({ navigationUI: 'hide' }) : k.webkitRequestFullscreen?.());
        else if (v.tam === false && tamMi()) await (d.exitFullscreen ? d.exitFullscreen() : d.webkitExitFullscreen?.());
      } catch { /* tarayıcı izin vermedi: pencere içinde kalır */ }
    }
    return { tam: tamMi(), uyanik: !!uyku };
  };

  // --- davet bağlantısı ve sokak görüntüsü: modül adres veremez, ikisini de ev sahibi bilir ya da kurar
  let sonDavet: string | null = (() => { try { const b = sessionStorage.getItem(SON_DAVET); return b && DAVET_BAGLANTISI.test(b) ? b : null; } catch { return null; } })(), sokakKarti: HTMLElement | null = null;
  /** İleri tarihli davetiyelerin bağlantıları (son listeden) */
  const planlar = new Map<number, { baglanti: string; saat: number }>();
  const planAl = (v: unknown) => { const p = v as { id?: unknown; saat?: unknown; baglanti?: unknown }; if (typeof p?.id !== 'number' || typeof p.saat !== 'number' || typeof p.baglanti !== 'string' || !DAVET_BAGLANTISI.test(p.baglanti)) throw new Error('Davet bağlantısı geçersiz.'); planlar.set(p.id, { baglanti: p.baglanti, saat: p.saat }); };
  const planBaslik = (ms: number) => `Ferhat – Volkan · ${new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', weekday: 'long', timeZone: 'Europe/Istanbul' }).format(ms)}, ${new Intl.DateTimeFormat('tr-TR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Europe/Istanbul' }).format(ms).replace(':', '.')}`;
  const sonDavetYaz = (b: unknown) => { if (typeof b !== 'string' || !DAVET_BAGLANTISI.test(b)) throw new Error('Davet bağlantısı geçersiz.'); sonDavet = b; try { sessionStorage.setItem(SON_DAVET, b); } catch { /* sayfa yenilenirse bağlantı yeniden kurulamaz */ } };
  /** Paylaşma seçenekleri panelin kendi sayfasında açılır: dokunuş burada olduğu için tarayıcı kopyalamaya, paylaşmaya ve WhatsApp'ı açmaya izin verir */
  let paylasKarti: HTMLElement | null = null;
  const paylas = (url: string | null = sonDavet, title = 'Ferhat – Volkan · Şimdi tıkla ve izle') => {
    if (!url) return { yol: 'olmadi' };
    paylasKarti?.remove(); const yazi = `${title}\n${url}`, d = /\?d=([A-Za-z0-9_-]{22})/.exec(url)?.[1], dokunmatik = matchMedia('(pointer: coarse)').matches, once = document.activeElement as HTMLElement | null;
    const k = document.createElement('div'), p = document.createElement('div'), not = document.createElement('p');
    k.style.cssText = 'position:absolute;inset:0;z-index:6;display:grid;place-items:center;padding:16px;background:rgba(4,8,14,.62);font:500 16px/1.35 system-ui,sans-serif;color:#15242f';
    p.setAttribute('role', 'dialog'); p.setAttribute('aria-modal', 'true'); p.setAttribute('aria-label', 'Davetiyeyi paylaş'); p.style.cssText = 'width:min(380px,100%);max-height:100%;overflow:auto;box-sizing:border-box;padding:16px;border-radius:18px;background:#fbf8f0;display:grid;gap:10px';
    const kapa = () => { k.remove(); removeEventListener('keydown', tus, true); if (paylasKarti === k) paylasKarti = null; once?.focus?.(); }, tus = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); kapa(); } };
    const bicim = (o: HTMLElement, ana: boolean) => { o.style.cssText = `display:block;box-sizing:border-box;width:100%;min-height:48px;padding:13px 16px;border-radius:11px;border:1px solid ${ana ? '#1fa855' : '#b9ae95'};background:${ana ? '#1fa855' : '#fff'};color:${ana ? '#fff' : '#15242f'};font:600 16px system-ui,sans-serif;text-align:center;text-decoration:none;cursor:pointer`; return o; };
    const dugme = (ad: string, f: () => void) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = ad; b.addEventListener('click', f); return bicim(b, false); };
    const gonder = async (v: ShareData) => { try { await navigator.share(v); kapa(); } catch (e) { if ((e as Error).name !== 'AbortError') not.textContent = 'Paylaşma penceresi açılamadı. Bağlantıyı kopyalayıp yapıştır.'; } };
    if (d) { const r = document.createElement('img'); r.src = `/izle/d/${d}.jpg`; r.alt = 'Davetiye'; r.style.cssText = 'display:block;width:100%;aspect-ratio:1200/630;object-fit:cover;border-radius:11px;background:#ddd3bd'; r.addEventListener('error', () => r.remove()); p.append(r); }
    const w = document.createElement('a'); w.textContent = 'WhatsApp'; w.href = `https://wa.me/?text=${encodeURIComponent(yazi)}`; w.rel = 'noopener noreferrer'; w.target = '_blank'; w.addEventListener('click', () => setTimeout(kapa, 300)); p.append(bicim(w, true));
    // Görsel önceden alınır: dokunuştan sonra beklemek paylaşma iznini düşürür
    if (d && typeof navigator.canShare === 'function') { const b = dugme('Fotoğrafla gönder', () => {
      // AirDrop ve WhatsApp fotoğrafın yanındaki yazıyı düşürüyor: bağlantı aynı dokunuşta kopyalanır, fotoğrafın altına yapıştırılır
      if (!dosya) return; void navigator.clipboard.writeText(yazi).then(() => { not.textContent = dokunmatik ? 'Bağlantı kopyalandı. Fotoğrafın altındaki yazı kutusuna yapıştır.' : 'Bağlantı kopyalandı. Fotoğraf telefona gidince WhatsApp’ta fotoğrafın altına yapıştır.'; }, () => { not.textContent = 'Bağlantı kopyalanamadı; aşağıdaki tuşla kopyala.'; });
      navigator.share({ files: [dosya] }).catch((e: Error) => { if (e.name !== 'AbortError') not.textContent = 'Paylaşma penceresi açılamadı.'; });
    }) as HTMLButtonElement; let dosya: File | null = null; b.hidden = true; b.style.display = 'none'; p.append(b);
      void fetch(`/izle/d/${d}.jpg`).then((r) => (r.ok ? r.blob() : null)).then((q) => { if (!q) return; const f = new File([q], 'davetiye.jpg', { type: 'image/jpeg' }); if (navigator.canShare({ files: [f] })) { dosya = f; b.hidden = false; b.style.display = 'block'; } }).catch(() => null); }
    if (typeof navigator.share === 'function') p.append(dugme(dokunmatik ? 'Diğer uygulamalar' : 'Mesajlar, AirDrop ve diğerleri', () => void gonder({ title, url })));
    p.append(dugme('Bağlantıyı kopyala', () => { navigator.clipboard.writeText(url).then(() => { not.textContent = 'Bağlantı kopyalandı.'; }, () => { not.textContent = 'Kopyalanamadı.'; }); }));
    not.setAttribute('role', 'status'); not.style.cssText = 'margin:0;font-size:14px;color:#5a6770;text-align:center'; p.append(not); const v = dugme('Vazgeç', kapa); v.style.border = '0'; v.style.background = 'none'; p.append(v);
    k.append(p); k.addEventListener('click', (e) => { if (e.target === k) kapa(); }); addEventListener('keydown', tus, true); a.kap.appendChild(k); paylasKarti = k; w.focus({ preventScroll: true });
    return { yol: 'secenek' };
  };
  /** Yalnız JPEG iner; dosyanın adını ev sahibi koyar */
  const indir = (v: Record<string, unknown>) => {
    if (typeof v.veri !== 'string' || !/^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(v.veri)) throw new Error('Görsel geçersiz.');
    const u = URL.createObjectURL(new Blob([Uint8Array.from(atob(v.veri), (c) => c.charCodeAt(0))], { type: 'image/jpeg' })), b = document.createElement('a'); b.href = u; b.download = 'istanbul-dart-davetiye.jpg'; document.body.append(b); b.click(); b.remove(); setTimeout(() => URL.revokeObjectURL(u), 60_000); return { indi: true };
  };
  /** Dokunma izni çerçeveden panele geçmediyse (bazı tarayıcılar) panelin kendi düğmesi gösterilir; ona dokunan açar */
  /** Yeni sekme dokunuşla açılır; dokunuşun süresi geçtiyse küçük bir kart çıkar */
  const disariAc = (adres: string, yazi: string, yalnizKart = false) => {
    sokakKarti?.remove(); sokakKarti = null;
    const b = document.createElement('a'); b.href = adres; b.target = '_blank'; b.rel = 'noopener noreferrer';
    if (!yalnizKart && navigator.userActivation?.isActive) { b.click(); return { acildi: true }; }
    const k = document.createElement('div'), x = document.createElement('button');
    k.style.cssText = 'position:absolute;left:50%;bottom:max(24px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:5;display:flex;gap:8px;padding:10px;border-radius:14px;background:#15242f;font:600 16px system-ui,sans-serif'; b.textContent = yazi; b.style.cssText = 'padding:12px 16px;border-radius:9px;background:#e0a11b;color:#15242f;text-decoration:none'; x.type = 'button'; x.textContent = 'Vazgeç'; x.style.cssText = 'padding:12px;border:0;background:none;color:#fff;font:inherit';
    const kapa = () => { k.remove(); if (sokakKarti === k) sokakKarti = null; }; b.addEventListener('click', () => setTimeout(kapa, 0)); x.addEventListener('click', kapa); k.append(b, x); a.kap.appendChild(k); sokakKarti = k; return { acildi: false };
  };
  /** Autodarts: önce eklenti (açık sekmeyi öne getirir; arkada istenirse hiçbir şeyi öne getirmeden açar), yoksa yeni sekme. Tarayıcı sekmeyi engellerse bunu söyler */
  const autodartsAc = async (v: Record<string, unknown>) => {
    const e = await eklentidenIste(v.arkada === true); if (e) { sokakKarti?.remove(); sokakKarti = null; return { acildi: true, eklenti: true, ...(e.arkada ? { arkada: true } : {}) }; } if (v.yalniz === 'eklenti') return { acildi: false };
    if (navigator.userActivation?.isActive !== false) { const w = window.open(AUTODARTS_ADRESI, '_blank'); if (w) { try { w.opener = null; } catch { /* sayfa açıldı, gerisi önemli değil */ } sokakKarti?.remove(); sokakKarti = null; return { acildi: true }; } }
    return v.kart === false ? { acildi: false } : disariAc(AUTODARTS_ADRESI, 'Autodarts’ı aç', true);
  };
  const sokakAc = (v: Record<string, unknown>) => { const adres = sokakAdresi(v.enlem, v.boylam); if (!adres) throw new Error('Bu nokta İstanbul sınırının dışında.'); return disariAc(adres, 'Sokak görüntüsünü aç'); };
  /** Kamera sayfası: adresini modül veremez, panelin sunucusunun son cevabından bilinir */
  let kameraAdresi = '';
  const kameraAc = (v: Record<string, unknown>) => {
    if (v.kod !== undefined && !/^[0-9a-f]{32}$/.test(String(v.kod))) throw new Error('Kod geçersiz.'); if (a.kameraSayfasi && (!kameraAdresi || kameraAdresi === location.origin)) return v.oto === true && v.kod ? kamOto(v.kod as string) : kamGoster(v.kod as string | undefined);
    if (!kameraAdresi) throw new Error('Kamera sunucusuna ulaşılamadı.');
    return disariAc(`${kameraAdresi}/izle/kamera${v.kod ? `#${v.kod}` : ''}`, 'Kamera sayfasını aç');
  };

  // --- bu cihazın kamerası oyunun içinde. Kamerayı açan, yayını yapan ve "YAYINDA" işaretini çizen, panelin kendi kamera sayfasıdır; burada yalnız
  // yeri ve boyu verilir. Modülün çerçevesi yalıtılmıştır: bu çerçeveye ulaşamaz, kamera izni ona geçmez. Oyundan çıkınca kamera da kapanır.
  type Kam = { f: HTMLIFrameElement; /** gösterilecek bir şey var: kamera açık, yayında ya da izin bekliyor */ gor: boolean; mac: boolean; /** tanıtılmamış: küçülünce kaldırılır */ yok: boolean; /** kendiliğinden tanıtılıyor */ oto: boolean; /** sayfanın bildirdiği hal */ d: Record<string, unknown> | null };
  let kamlar: Kam[] = [], buyuk: Kam | null = null; const perde = document.createElement('div'); perde.style.cssText = 'position:absolute;inset:0;z-index:6;background:rgba(5,8,12,.72)'; perde.addEventListener('click', () => kamKucult());
  /** Bu tarayıcıda tanıtılmış kamera sayısı (kamera sayfası kendi yuvalarını böyle işaretler; en çok iki) */
  const kamSayisi = () => { try { return ['kam1', 'kam2'].filter((k) => localStorage.getItem(k) === '1').length; } catch { return 0; } };
  const kamYer = () => {
    const W = a.kap.clientWidth, genis = W >= 700, en = W >= 1000 ? 140 : 100, ust = W >= 1400 ? 230 : W >= 1000 ? 190 : genis ? 120 : 10; let i = 0;   // üstte: set yazısı ile köşe penceresinin arası
    for (const k of kamlar) {
      const s = k.f.style; if (k === buyuk) { s.cssText = `position:absolute;border:0;z-index:7;background:#05080c;${genis ? 'left:50%;top:50%;transform:translate(-50%,-50%);width:min(960px,calc(100% - 48px));height:min(620px,calc(100% - 48px));border-radius:16px' : 'left:0;top:0;width:100%;height:100%'}`; continue; }
      const n = k.gor ? i++ : 0, sol = (k.mac ? ust : 12) + (W >= 1000 ? n * (en + 6) : 0), dik = W >= 1000 ? 0 : n * 36;   // maçta üstte, görüntünün köşesinde; maç yokken altta solda
      s.cssText = `position:absolute;border:0;z-index:4;width:${en}px;height:${W >= 1000 ? 36 : 30}px;color-scheme:dark;background:transparent;left:calc(${sol}px + env(safe-area-inset-left));${k.mac ? `top:calc(${(genis ? 10 : 4) + dik}px + env(safe-area-inset-top))` : `bottom:calc(${(genis ? 34 : 12) + dik}px + env(safe-area-inset-bottom))`};${k.gor ? '' : 'opacity:0;pointer-events:none'}`; k.f.tabIndex = k.gor ? 0 : -1; k.f.setAttribute('aria-hidden', String(!k.gor));
    }
    if (buyuk) { if (!perde.isConnected) a.kap.appendChild(perde); buyuk.f.tabIndex = 0; buyuk.f.setAttribute('aria-hidden', 'false'); } else perde.remove();
  };
  const kamSil = (k: Kam) => { kamlar = kamlar.filter((x) => x !== k); if (buyuk === k) buyuk = null; k.f.remove(); kamYer(); };
  const kamKur = (kod?: string, oto = false) => {
    const f = document.createElement('iframe'), k: Kam = { f, gor: false, mac: false, yok: false, oto, d: null }; f.setAttribute('allow', 'camera; microphone; autoplay; screen-wake-lock'); f.title = 'Bu cihazın kamerası'; f.src = `${a.kameraSayfasi}${kod ? `#${kod}${oto ? '.oto' : ''}` : ''}`; kamlar.push(k); if (kod && !oto) buyuk = k; kamYer(); a.kap.appendChild(f); return k;
  };
  /** Tuşla skor girilebilsin diye odak oyuna döner */
  const kamKucult = () => { const k = buyuk; buyuk = null; if (k?.yok) kamSil(k); else kamYer(); cerceve?.focus(); };
  const kamGoster = (kod?: string) => {
    for (const k of kamlar.filter((x) => x.yok)) kamSil(k); if (!kod && !kamlar.length) { if (!kamSayisi()) throw new Error('Bu cihaz kamera değil. Önce “Kamera ekle”ye bas.'); kamKur(); }
    if (kod) kamKur(kod); else { buyuk = kamlar[0]; kamYer(); } buyuk?.f.focus(); return { acildi: true };
  };
  // Takılı kameranın kendiliğinden tanıtılması. Kamerayı seçen ve açan, panelin kamera sayfasıdır; burada yalnız gerekip gerekmediğine bakılır.
  // Oyuna yalnız "tanıtma kodu gerek", "izin yok", "takılı değil" ve açık olanların hali gider; aygıtların adı gitmez.
  let kamEngel: { n: 'izin' | 'yok' | 'hata'; an: number } | null = null; const kamElle = () => { try { return ['kam-oto1', 'kam-oto2'].map((k) => localStorage.getItem(k) === '0'); } catch { return [true, true]; } }, kamTakildi = () => { if (kamEngel?.n !== 'izin') kamEngel = null; };
  if (a.kameraSayfasi) navigator.mediaDevices?.addEventListener?.('devicechange', kamTakildi);
  const kamOto = (kod: string) => { if (kamlar.some((k) => k.oto && !k.d)) return { acildi: false }; kamKur(kod, true); return { acildi: true }; };
  const kamDurum = async () => {
    if (!a.kameraSayfasi || !kamOtoOlur()) return { gerek: null, engel: null, l: [] }; const l = kamlar.filter((k) => !k.yok && k.d).map((k) => k.d!), n = kamSayisi(), [e1, e2] = kamElle(); let gerek: 'ilk' | 'ikinci' | null = null, engel: 'izin' | 'yok' | 'hata' | null = null;
    if (!kamlar.some((k) => k.oto && !k.d) && !buyuk) {
      if (kamEngel?.n === 'izin' && (await navigator.permissions?.query({ name: 'camera' as PermissionName }).then((p) => p.state !== 'denied', () => false))) kamEngel = null; if (kamEngel?.n === 'hata' && Date.now() - kamEngel.an > 15_000) kamEngel = null;
      const hep = await navigator.mediaDevices.enumerateDevices().catch(() => []), v = hep.filter((x) => x.kind === 'videoinput'), mik = hep.filter((x) => x.kind === 'audioinput'), adli = v.filter((x) => x.label).map((x) => ({ id: x.deviceId, ad: x.label }));
      if (n === 0 && !e1) { if (kamEngel) engel = kamEngel.n; else if ((adli.length ? kameraSirala(adli).length : v.length) || (mik.some((x) => x.label) ? mikSec(mik.map((x) => ({ id: x.deviceId, ad: x.label }))) : mik.length)) gerek = 'ilk'; /* kamera yoksa mikrofon tek başına da tanıtılır */ else engel = 'yok'; }
      else if (n === 1 && !e2 && !kamEngel) { let bir: string | null = null; try { bir = localStorage.getItem('kam1-aygit'); if (!adli.some((x) => x.id === bir)) bir = adli.find((x) => kamAdi(x.ad) === localStorage.getItem('kam1-aygit-ad'))?.id ?? null; } catch { /* özel mod */ } if (bir && ikinciKamera(adli, bir)) gerek = 'ikinci'; }
    }
    return { gerek, engel, l };
  };
  /** Oyun açılınca tanıtılmış kameralar sessizce hazır bekler; kamera ancak maç başlayınca açılır */
  const kamOtoOlur = () => matchMedia('(pointer: fine)').matches && !!navigator.mediaDevices?.enumerateDevices, kamAdi = (ad: string) => ad.replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)\s*$/i, '').trim();
  const kamHazirla = () => { if (a.kameraSayfasi) for (let n = kamlar.length; n < kamSayisi(); n++) kamKur(); };
  /** Maç başladı: kamera sayfası sıradaki yoklamayı beklemesin */
  const kamHaber = () => { for (const k of kamlar) k.f.contentWindow?.postMessage({ kanal: KAM_KANAL, tip: 'bak' }, location.origin); };
  const kamDinle = (e: MessageEvent) => {
    const k = kamlar.find((x) => x.f.contentWindow === e.source), m = e.data as { kanal?: unknown; hal?: { gor?: unknown; mac?: unknown; yok?: unknown; d?: unknown }; oto?: unknown; iste?: unknown }; if (!k || e.origin !== location.origin || m?.kanal !== KAM_KANAL) return;
    if (m.oto === 'izin' || m.oto === 'yok' || m.oto === 'hata') { if (k.oto) { kamEngel = { n: m.oto, an: Date.now() }; kamSil(k); } return; }
    if (m.hal) { k.d = m.hal.d && typeof m.hal.d === 'object' ? (m.hal.d as Record<string, unknown>) : null; k.gor = m.hal.gor === true; k.mac = m.hal.mac === true; k.yok = m.hal.yok === true; if (k.yok && buyuk !== k) kamSil(k); else kamYer(); }
    if (m.iste === 'buyuk') { buyuk = k; kamYer(); } else if (m.iste === 'kucuk' && buyuk === k) kamKucult();
  };
  addEventListener('message', kamDinle); addEventListener('resize', kamYer);

  const gonder = (m: Record<string, unknown>) => cerceve?.contentWindow?.postMessage({ kanal: KOPRU_KANAL, protokol: KOPRU_PROTOKOL, ...m }, '*');
  const cevap = (id: string, ok: boolean, veriVeyaHata: unknown) => gonder(ok ? { tip: 'cevap', id, ok, veri: veriVeyaHata } : { tip: 'cevap', id, ok, hata: String(veriVeyaHata).slice(0, 300) });

  /** skoru ekrandan okuma: yalnız olayları modüle geçirir (ekran-oku.ts) */
  const okuyucu = ekranOkunabilir() ? ekranOkuyucu({ kap: a.kap, olay: (o) => gonder({ tip: 'ekran-olay', veri: o }), tahta: (v) => a.islem('tahta-yaz', v) }) : null;

  const kaldir = () => { okuyucu?.birak(); if (zaman) clearTimeout(zaman); zaman = null; cerceve?.remove(); cerceve = null; hazir = false; basladi = false; };
  // --- varlık yolu: sürümün listesi bir kez okunur; aynı anda en çok VARLIK.esZamanli indirme, oturum toplamı sınırlı
  const listeler = new Map<string, Promise<VarlikListesi>>();
  let varlikToplam = 0, varlikAcik = 0;
  const varlikSirasi: (() => void)[] = [];
  const varlikAl = async (ad: unknown): Promise<ArrayBuffer> => {
    if (typeof ad !== 'string' || !VARLIK.ad.test(ad)) throw new Error('Geçersiz dosya adı.');
    const s = surum;
    let liste = listeler.get(s);
    if (!liste) {
      liste = varlikListesiAl(`${a.adres}s/${encodeURIComponent(s)}/varliklar.json`);
      listeler.set(s, liste);
      liste.catch(() => listeler.delete(s)); // sonraki istekte yeniden denensin
    }
    const v = (await liste.catch(() => { throw new Error('Dosya listesi alınamadı.'); })).get(ad);
    if (!v) throw new Error('Bu dosya sürümün listesinde yok.');
    if (varlikAcik >= VARLIK.esZamanli) await new Promise<void>((coz) => varlikSirasi.push(coz));
    else varlikAcik++;
    try {
      if (bitti) throw new Error('Kapatıldı.');
      if (varlikToplam + v.b > VARLIK.oturumAzami) throw new Error('Bu oturum için dosya sınırı doldu.');
      varlikToplam += v.b;
      try { return await varlikIndir(`${a.adres}v/${v.h}.bin`, v); }
      catch (e) { varlikToplam -= v.b; throw new Error(`Dosya indirilemedi (${(e as Error).message}).`); }
    } finally {
      const sonrakiIs = varlikSirasi.shift();
      if (sonrakiIs) sonrakiIs(); else varlikAcik--; // sıradaki iş yerimizi devralır
    }
  };
  const bekle = (ms: number, neden: string) => { if (zaman) clearTimeout(zaman); zaman = setTimeout(() => { if (!hazir) sonraki(neden); }, ms); };
  const sonraki = (neden: string) => {
    kaldir();
    if (bitti) return;
    const s = sira.shift();
    if (!s) { a.durum?.('hata', `Ortak gezegen yüklenemedi (${neden}).${denenen.length ? ` Denenen: ${denenen.join(', ')}.` : ''}`); return; }
    if (surum) console.warn(`[ortak-gezegen] ${surum} açılamadı (${neden}); ${s} deneniyor`);
    void yukle(s);
  };
  const yukle = async (s: string) => {
    surum = s; hazir = false; basladi = false;
    a.durum?.('yukleniyor', `sürüm ${s} indiriliyor`);
    const taban = `${a.adres}s/${encodeURIComponent(s)}/`;
    let js: string, css: string;
    try { [js, css] = await Promise.all([metin(taban + 'ana.js'), metin(taban + 'ana.css').catch(() => '')]); }
    catch (e) { if (surum === s && !bitti) sonraki(`indirilemedi: ${(e as Error).message}`); return; }
    if (surum !== s || bitti) return;
    kod = { js, css };
    ac(a.cerceveSayfasi ? 'sayfa' : 'srcdoc');
  };
  /** Çerçeveyi verilen yoldan açar (aynı sürüm) */
  const ac = (y: Yol) => {
    if (!kod || bitti) return;
    if (zaman) clearTimeout(zaman); zaman = null;
    cerceve?.remove(); cerceve = null; basladi = false;
    yol = y; yuklemeSayisi = 0;
    const { js, css } = kod;
    const f = document.createElement('iframe');
    f.setAttribute('sandbox', 'allow-scripts'); // allow-same-origin YOK: modül panelin kökenine erişemez
    f.setAttribute('allow', 'autoplay *'); // oyuncuların sesi; başka hiçbir izin geçmez
    f.referrerPolicy = 'no-referrer';
    f.title = 'Ortak gezegen';
    f.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;display:block;background:#03050f';
    f.addEventListener('load', () => {
      if (cerceve !== f) return;
      yuklemeSayisi++;
      // srcdoc: modül sayfayla birlikte yüklendi, başlat gönderilir. Sayfa yolunda kod "yuklendi" gelince verilir.
      if (y === 'srcdoc') basla();
    });
    if (y === 'sayfa') f.src = a.cerceveSayfasi!;
    else f.srcdoc = sayfa(js, css);
    cerceve = f;
    a.kap.appendChild(f);
    if (zaman) clearTimeout(zaman);
    zaman = setTimeout(() => {
      if (hazir || basladi || cerceve !== f) return;
      denenen.push(`${YOL_ADI[y]} (${yuklemeSayisi ? 'açıldı, betik çalışmadı' : 'açılmadı'})`);
      if (y === 'sayfa') ac('srcdoc'); else sonraki('modülün betiği bu tarayıcıda çalışmadı');
    }, BASLAMA_SURESI[y]);
  };
  const basla = () => {
    // 'varlik' yeteneğini köprü kendisi bildirir (SHA-256 için güvenli bağlam gerekir); diğerleri panelden gelir
    const yetenekler = [...new Set([...(globalThis.crypto?.subtle ? ['varlik'] : []), 'ekran', 'sokak', 'autodarts-ac', 'autodarts-getir', ...(okuyucu ? ['ekran-oku'] : []), ...(a.kameraSayfasi ? ['kamera-ic', ...(kamOtoOlur() ? ['kamera-oto'] : [])] : []), ...(a.ev.yetenekler ?? [])])];
    gonder({ tip: 'baslat', ev: { ...a.ev, yetenekler, yerel } });
    if (sonDurum) gonder({ tip: 'durum', veri: sonDurum });
  };

  const dinle = async (e: MessageEvent) => {
    if (!cerceve || e.source !== cerceve.contentWindow) return; // yalnızca kendi çerçevemiz
    const m = e.data as { kanal?: unknown; tip?: unknown; id?: unknown; islem?: unknown; veri?: unknown; surum?: unknown; mesaj?: unknown };
    if (!m || typeof m !== 'object' || m.kanal !== KOPRU_KANAL) return;
    if (m.tip === 'hazir') {
      if (hazir) return;
      hazir = true; if (zaman) clearTimeout(zaman); zaman = null;
      sonCalisanYaz(surum); kamHazirla();
      a.durum?.('hazir', `Sürüm ${surum}`);
      return;
    }
    if (m.tip === 'yuklendi') {
      // Sayfa yolu: yükleyici hazır, modülün kodu ve başlat gönderilir (çerçeve yeniden yüklenirse yeniden)
      if (yol === 'sayfa' && kod) { gonder({ tip: 'kod', js: kod.js, css: kod.css }); basla(); }
      if (hazir || basladi) return;
      basladi = true;
      a.durum?.('yukleniyor', `sürüm ${surum} kuruluyor`);
      bekle(HAZIR_SURESI, 'sahne 90 sn içinde kurulamadı');
      return;
    }
    if (m.tip === 'hata') {
      const ham = String(m.mesaj ?? 'hata').slice(0, 200);
      // Ayrı kökenli çerçevede tarayıcı sözdizimi hatasının ayrıntısını gizler ("Script error.")
      const mesaj = /^script error\.?$/i.test(ham.trim()) ? 'modülün betiği bu tarayıcıda çalışmadı; tarayıcı sürümü eski olabilir' : ham;
      if (hazir || ZARARSIZ.test(mesaj)) console.warn('[ortak-gezegen]', mesaj);
      else sonraki(mesaj);
      return;
    }
    if (m.tip === 'kapat') { a.kapat(); return; }
    if (m.tip !== 'istek' || typeof m.id !== 'string' || m.id.length > 60) return;
    const id = m.id, islem = m.islem as Islem;
    if (!ISLEMLER.includes(islem)) { cevap(id, false, 'Bu işleme izin yok.'); return; }
    if (!veriGecerli(m.veri, GORSELLI.has(islem) ? GORSEL_AZAMI : VERI_AZAMI)) { cevap(id, false, 'İstek geçersiz ya da çok büyük.'); return; }
    if (islem === 'surum-bak' || islem === 'surum-gec') {
      const calisan = surum, guncel = await guncelSurum(a), yeni = !!guncel && guncel !== calisan;
      if (islem === 'surum-bak') { cevap(id, true, { calisan, guncel, sabit: !!a.sabitSurum, panel: PANEL_DUZENI }); return; }
      cevap(id, true, { yeni }); if (yeni) setTimeout(() => { if (!bitti && surum === calisan) yeniden(); }, 250); // önce cevap gitsin
      return;
    }
    if (islem === 'yerel-yaz') {
      const { anahtar, deger } = m.veri as { anahtar?: unknown; deger?: unknown };
      if (typeof anahtar !== 'string' || !/^[a-z0-9_:-]{1,40}$/i.test(anahtar) || (deger !== null && (typeof deger !== 'string' || deger.length > YEREL_AZAMI.deger))) { cevap(id, false, 'Geçersiz değer.'); return; }
      if (deger === null) delete yerel[anahtar];
      else { if (!(anahtar in yerel) && Object.keys(yerel).length >= YEREL_AZAMI.adet) { cevap(id, false, 'Yer yok.'); return; } yerel[anahtar] = deger; }
      a.yerelYaz(anahtar, deger as string | null);
      cevap(id, true, null);
      return;
    }
    if (islem === 'ekran') { cevap(id, true, await ekranIsle(m.veri)); return; }
    if (islem === 'ekran-oku') { try { if (!okuyucu) throw new Error('Bu tarayıcı ekranı okuyamıyor.'); cevap(id, true, okuyucu.istek(m.veri)); } catch (err) { cevap(id, false, (err as Error).message); } return; }
    if (islem === 'izleyici-paylas') { cevap(id, true, paylas()); return; }
    if (islem === 'plan-paylas') { const p = planlar.get((m.veri as { id?: unknown }).id as number); cevap(id, true, p ? paylas(p.baglanti, planBaslik(p.saat)) : { yol: 'olmadi' }); return; }
    if (islem === 'davetiye-indir') { try { cevap(id, true, indir(m.veri)); } catch (err) { cevap(id, false, (err as Error).message); } return; }
    if (islem === 'sokak') { try { cevap(id, true, sokakAc(m.veri)); } catch (err) { cevap(id, false, (err as Error).message); } return; }
    if (islem === 'kamera-durum') { kamDurum().then((c) => cevap(id, true, c), () => cevap(id, true, { gerek: null, engel: 'hata', l: [] })); return; }
    if (islem === 'kamera-ac') { try { cevap(id, true, kameraAc((m.veri ?? {}) as Record<string, unknown>)); } catch (err) { cevap(id, false, (err as Error).message); } return; }
    if (islem === 'autodarts-ac') { cevap(id, true, await autodartsAc((m.veri ?? {}) as Record<string, unknown>)); return; }
    if (islem === 'varlik') {
      const hedef = cerceve;
      try {
        const veri = await varlikAl((m.veri as { ad?: unknown }).ad);
        if (cerceve !== hedef) return;
        // ArrayBuffer kopyalanmadan çerçeveye devredilir
        hedef.contentWindow?.postMessage({ kanal: KOPRU_KANAL, protokol: KOPRU_PROTOKOL, tip: 'cevap', id, ok: true, veri }, '*', [veri]);
      } catch (err) { cevap(id, false, (err as Error)?.message || 'Dosya alınamadı.'); }
      return;
    }
    // Oyuncu sesini kapattı: bu bilgisayardaki mikrofon sunucunun cevabını beklemeden susar
    if (islem === 'kamera') { const v = m.veri as { is?: unknown; v?: unknown; kim?: unknown } | null; if (v?.is === 'sessiz') for (const k of kamlar) k.f.contentWindow?.postMessage({ kanal: KAM_KANAL, tip: 'sessiz', v: v.v, kim: v.kim }, location.origin); }
    try {
      const c = await a.islem(islem, m.veri);
      if (islem === 'izleyici-davet' || (islem === 'plan-basla' && c)) sonDavetYaz((c as { baglanti?: unknown })?.baglanti);
      if (islem === 'kamera') { const k = String((c as { adres?: unknown } | null)?.adres ?? ''); if (/^(https:\/\/[a-z0-9.-]{4,100}|http:\/\/(localhost|127\.0\.0\.1)(:\d{2,5})?)$/.test(k)) kameraAdresi = k; }
      if (islem === 'canli-ac' || islem === 'plan-basla') kamHaber();
      if (islem === 'plan-ekle') planAl(c); else if (islem === 'plan-liste') { planlar.clear(); for (const p of Array.isArray(c) ? c : []) planAl(p); }
      cevap(id, true, c);
    } catch (err) { cevap(id, false, (err as Error)?.message || 'İşlem yapılamadı.'); }
  };
  addEventListener('message', dinle);

  const yeniden = () => { surum = ''; void adaylar(a).then((l) => { sira = l; sonraki('yeniden'); }); };
  void adaylar(a).then((l) => { if (bitti) return; sira = l; if (!l.length) a.durum?.('hata', 'Ortak gezegenin yayın adresine ulaşılamadı.'); else sonraki('başlangıç'); });

  return {
    /** Ortak alanın son durumu (ev sahibi her değişiklikte çağırır) */
    durumGonder(d: DurumDTO) { sonDurum = d; if (cerceve) gonder({ tip: 'durum', veri: d }); },
    /** Çalışan sürüm ('' : henüz yok) */
    surum: () => (hazir ? surum : ''),
    /** Yeniden dene (hata ekranından) */
    yeniden,
    birak() { bitti = true; removeEventListener('message', dinle); removeEventListener('message', kamDinle); navigator.mediaDevices?.removeEventListener?.('devicechange', kamTakildi); removeEventListener('resize', kamYer); for (const k of [...kamlar]) kamSil(k); document.removeEventListener('visibilitychange', gorunum); sokakKarti?.remove(); void uyanikTut(); if (tamMi()) void document.exitFullscreen?.().catch(() => null); kaldir(); },
  };
}
export type OrtakGezegenEv = ReturnType<typeof ortakGezegenAc>;
