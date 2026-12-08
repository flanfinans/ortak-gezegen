/**
 * Ev sahibi köprüsü (her iki panel de bunu kullanır): ortak gezegen modülünü yalıtılmış bir çerçevede açar ve onunla
 * yalnızca postMessage üzerinden konuşur. Modülün dosyaları (ana.js, ana.css) yayın adresinden indirilir ve
 * sandbox="allow-scripts" (allow-same-origin YOK) çerçeveye srcdoc olarak konur: modül ayrı, boş bir kökende çalışır;
 * panelin çerezlerine, sayfasına, API'sine ve tarayıcı belleğine erişemez. Çerçevenin güvenlik politikası (CSP) ağa
 * çıkmayı da kapatır: modül hiçbir adrese istek atamaz, veriyi yalnızca ev sahibinden alır.
 *
 * Modülün istekleri yalnızca İZİN LİSTESİNDEKİ işlemlerdir (ISLEMLER). Ev sahibi her isteği boyut ve biçim yönünden
 * süzer, sonra kendi sunucusuna iletir (sunucu da ayrıca doğrular). Modüle giden tek veri: ortak alanın durumu.
 *
 * Sürüm seçimi ve geri dönüş: kanal.json'daki güncel sürüm → bu tarayıcıda en son çalışmış sürüm → önceki sürümler.
 * Bir sürüm 20 sn içinde "hazir" demezse ya da ondan önce hata bildirirse çerçeve kaldırılır ve sıradakine geçilir.
 * Panelin sunucusu sürümü sabitleyebilir (ör. ORTAK_GEZEGEN_SURUM=1.0.12); o zaman yalnızca o sürüm açılır.
 *
 * Çerçeveden bağımsızdır (React gerekmez). Kullanım: KOPRU.md.
 */
import { ISLEMLER, KOPRU_KANAL, KOPRU_PROTOKOL, type DurumDTO, type EvBilgi, type Islem } from './kopruTipleri';

export type EvAyar = {
  /** Modülün yayın adresi, sonu "/" ile (ör. https://flanfinans.github.io/ortak-gezegen/) */
  adres: string;
  /** Sabitlenmiş sürüm (yoksa null: kanal.json'daki güncel sürüm) */
  sabitSurum: string | null;
  /** Çerçevenin ekleneceği kap (tam ekran katman) */
  kap: HTMLElement;
  ev: Omit<EvBilgi, 'yerel'>;
  /** Modülün küçük değerleri (yarım kalan dart maçı, gece seçimi); ev sahibi saklar */
  yerelOku(): Record<string, string>;
  yerelYaz(anahtar: string, deger: string | null): void;
  /** İzinli bir işlemi ev sahibinin sunucusuna iletir; hata metniyle reddeder */
  islem(islem: Exclude<Islem, 'yerel-yaz'>, veri: Record<string, unknown>): Promise<unknown>;
  /** Modül "Dünyaya dön" dedi */
  kapat(): void;
  /** Yükleme durumu (ekranda gösterilir): 'yukleniyor' | 'hazir' | 'hata' */
  durum?(d: 'yukleniyor' | 'hazir' | 'hata', bilgi: string): void;
};

const SURUM_KALIBI = /^[0-9A-Za-z._-]{1,40}$/;
const SON_CALISAN = 'ortak-gezegen:son-calisan';
const VERI_AZAMI = 64 * 1024;
const YEREL_AZAMI = { anahtar: 40, deger: 20_000, adet: 24 };
const HAZIR_SURESI = 20_000;
const CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'; font-src 'none'; media-src 'none'; frame-src 'none'; worker-src 'none'; base-uri 'none'; form-action 'none'";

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
<script>${js.replace(/<\/script/gi, '<\\/script')}</script></body></html>`;

const sonCalisanOku = () => { try { return localStorage.getItem(SON_CALISAN); } catch { return null; } };
const sonCalisanYaz = (s: string) => { try { localStorage.setItem(SON_CALISAN, s); } catch { /* özel mod */ } };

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

/** Gelen isteğin verisi düz bir nesne ve makul boyutta mı */
function veriGecerli(v: unknown): v is Record<string, unknown> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false;
  try { return JSON.stringify(v).length <= VERI_AZAMI; } catch { return false; }
}

export function ortakGezegenAc(a: EvAyar) {
  let cerceve: HTMLIFrameElement | null = null;
  let surum = '';
  let hazir = false, bitti = false;
  let sonDurum: DurumDTO | null = null;
  let zaman: ReturnType<typeof setTimeout> | null = null;
  let sira: string[] = [];
  const yerel = { ...a.yerelOku() };

  const gonder = (m: Record<string, unknown>) => cerceve?.contentWindow?.postMessage({ kanal: KOPRU_KANAL, protokol: KOPRU_PROTOKOL, ...m }, '*');
  const cevap = (id: string, ok: boolean, veriVeyaHata: unknown) => gonder(ok ? { tip: 'cevap', id, ok, veri: veriVeyaHata } : { tip: 'cevap', id, ok, hata: String(veriVeyaHata).slice(0, 300) });

  const kaldir = () => { if (zaman) clearTimeout(zaman); zaman = null; cerceve?.remove(); cerceve = null; hazir = false; };
  const sonraki = (neden: string) => {
    kaldir();
    if (bitti) return;
    const s = sira.shift();
    if (!s) { a.durum?.('hata', `Ortak gezegen yüklenemedi (${neden}).`); return; }
    if (surum) console.warn(`[ortak-gezegen] ${surum} açılamadı (${neden}); ${s} deneniyor`);
    void yukle(s);
  };
  const yukle = async (s: string) => {
    surum = s; hazir = false;
    a.durum?.('yukleniyor', `Sürüm ${s} yükleniyor…`);
    const taban = `${a.adres}s/${encodeURIComponent(s)}/`;
    let js: string, css: string;
    try { [js, css] = await Promise.all([metin(taban + 'ana.js'), metin(taban + 'ana.css').catch(() => '')]); }
    catch (e) { if (surum === s && !bitti) sonraki(`indirilemedi: ${(e as Error).message}`); return; }
    if (surum !== s || bitti) return;
    const f = document.createElement('iframe');
    f.setAttribute('sandbox', 'allow-scripts'); // allow-same-origin YOK: modül panelin kökenine erişemez
    f.setAttribute('allow', '');
    f.referrerPolicy = 'no-referrer';
    f.title = 'Ortak gezegen';
    f.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;display:block;background:#03050f';
    f.srcdoc = sayfa(js, css);
    f.addEventListener('load', () => { if (cerceve !== f) return; gonder({ tip: 'baslat', ev: { ...a.ev, yerel } }); if (sonDurum) gonder({ tip: 'durum', veri: sonDurum }); });
    cerceve = f;
    a.kap.appendChild(f);
    zaman = setTimeout(() => { if (!hazir) sonraki('zaman aşımı'); }, HAZIR_SURESI);
  };

  const dinle = async (e: MessageEvent) => {
    if (!cerceve || e.source !== cerceve.contentWindow) return; // yalnızca kendi çerçevemiz
    const m = e.data as { kanal?: unknown; tip?: unknown; id?: unknown; islem?: unknown; veri?: unknown; surum?: unknown; mesaj?: unknown };
    if (!m || typeof m !== 'object' || m.kanal !== KOPRU_KANAL) return;
    if (m.tip === 'hazir') {
      if (hazir) return;
      hazir = true; if (zaman) clearTimeout(zaman); zaman = null;
      sonCalisanYaz(surum);
      a.durum?.('hazir', `Sürüm ${surum}`);
      return;
    }
    if (m.tip === 'hata') { if (!hazir) sonraki(String(m.mesaj ?? 'hata').slice(0, 200)); else console.warn('[ortak-gezegen]', String(m.mesaj ?? '').slice(0, 300)); return; }
    if (m.tip === 'kapat') { a.kapat(); return; }
    if (m.tip !== 'istek' || typeof m.id !== 'string' || m.id.length > 60) return;
    const id = m.id, islem = m.islem as Islem;
    if (!ISLEMLER.includes(islem)) { cevap(id, false, 'Bu işleme izin yok.'); return; }
    if (!veriGecerli(m.veri)) { cevap(id, false, 'İstek geçersiz ya da çok büyük.'); return; }
    if (islem === 'yerel-yaz') {
      const { anahtar, deger } = m.veri as { anahtar?: unknown; deger?: unknown };
      if (typeof anahtar !== 'string' || !/^[a-z0-9_:-]{1,40}$/i.test(anahtar) || (deger !== null && (typeof deger !== 'string' || deger.length > YEREL_AZAMI.deger))) { cevap(id, false, 'Geçersiz değer.'); return; }
      if (deger === null) delete yerel[anahtar];
      else { if (!(anahtar in yerel) && Object.keys(yerel).length >= YEREL_AZAMI.adet) { cevap(id, false, 'Yer yok.'); return; } yerel[anahtar] = deger; }
      a.yerelYaz(anahtar, deger as string | null);
      cevap(id, true, null);
      return;
    }
    try { cevap(id, true, await a.islem(islem, m.veri)); } catch (err) { cevap(id, false, (err as Error)?.message || 'İşlem yapılamadı.'); }
  };
  addEventListener('message', dinle);

  void adaylar(a).then((l) => { if (bitti) return; sira = l; if (!l.length) a.durum?.('hata', 'Ortak gezegenin yayın adresine ulaşılamadı.'); else sonraki('başlangıç'); });

  return {
    /** Ortak alanın son durumu (ev sahibi her değişiklikte çağırır) */
    durumGonder(d: DurumDTO) { sonDurum = d; if (cerceve) gonder({ tip: 'durum', veri: d }); },
    /** Çalışan sürüm ('' : henüz yok) */
    surum: () => (hazir ? surum : ''),
    /** Yeniden dene (hata ekranından) */
    yeniden() { surum = ''; void adaylar(a).then((l) => { sira = l; sonraki('yeniden'); }); },
    birak() { bitti = true; removeEventListener('message', dinle); kaldir(); },
  };
}
export type OrtakGezegenEv = ReturnType<typeof ortakGezegenAc>;
