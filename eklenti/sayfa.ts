/**
 * Autodarts sayfasının içinde çalışan parça. Sayfanın kendi açtığı WebSocket'e bir dinleyici ekler; gelen maç durumunun yalnız
 * skor alanlarını eklentinin öbür parçasına verir.
 *  - Canlı kanal ancak bir şey değişince haber verir. Oyuncu adları ve sıra ilk oktan önce de bilinsin diye, sayfanın maçı açarken
 *    kendi attığı "maçın hali" isteğinin CEVABINA da bakılır; yalnız o tek adresin, yalnız skor alanlarına.
 *  - Kendisi istek atmaz, sayfanın gönderdiklerine (send, istek başlıkları), çerezlere ve oturuma bakmaz.
 *  - Sayfanın hiçbir şeyini değiştirmez: soket aynı sokettir, yalnız bir dinleyicisi fazladır.
 */
import { macCevabi, macDurumu } from '../src/ortak/istanbul/autodarts';
import { OLAY, type Gorulen } from './ortak';

const Asil = window.WebSocket, gorulen: Gorulen = { soket: 0, haber: 0, kanal: {}, alan: [] };
const ver = (v: unknown) => document.dispatchEvent(new CustomEvent(OLAY, { detail: JSON.stringify(v) }));
/** Deneme kaydı için yalnız adlar: hangi kanaldan kaç haber geldi, maç durumunda hangi alanlar var (değerleri değil) */
const say = (ham: unknown) => {
  gorulen.haber++; if (typeof ham !== 'string') { gorulen.kanal['(metin değil)'] = (gorulen.kanal['(metin değil)'] ?? 0) + 1; return; }
  const k = /"channel"\s*:\s*"([a-z.]{1,40})"/.exec(ham.slice(0, 400))?.[1] ?? '(kanalsız)', t = /"topic"\s*:\s*"[^"]{0,120}\.([a-z-]{1,20})"/.exec(ham.slice(0, 600))?.[1] ?? '', ad = `${k}${t ? ` ${t}` : ''}`; if (ad in gorulen.kanal || Object.keys(gorulen.kanal).length < 40) gorulen.kanal[ad] = (gorulen.kanal[ad] ?? 0) + 1;
  if (ad === 'autodarts.matches state' && !gorulen.alan.length) { const g = new Set<string>(); for (const m of ham.matchAll(/"([A-Za-z][A-Za-z0-9_]{0,40})"\s*:/g)) g.add(m[1]); gorulen.alan = [...g].slice(0, 200); }
};
let sonCanli = { id: '', an: 0 };
const dinle = (e: MessageEvent) => { try { say(e.data); const d = macDurumu(e.data); if (d) { sonCanli = { id: String(d.id), an: performance.now() }; ver({ d, g: gorulen }); } else if (gorulen.haber % 50 === 1) ver({ g: gorulen }); } catch { /* sayfanın işine karışma */ } };
window.WebSocket = new Proxy(Asil, { construct(h, a, y) { const s = Reflect.construct(h, a, y) as WebSocket; try { s.addEventListener('message', dinle); gorulen.soket++; ver({ g: gorulen }); } catch { /* sayfanın soketi yine de çalışır */ } return s; } });
/** Yalnız Autodarts'ın "bu maçın hali" adresi: …/matches/<maç> ya da …/matches/<maç>/state */
const macAdresi = (u: string) => { try { const a = new URL(u, location.href); return (/(^|\.)autodarts\.(io|com)$/.test(a.hostname) || a.hostname === location.hostname) && /\/matches\/[0-9a-zA-Z-]{8,80}(\/state)?\/?$/.test(a.pathname); } catch { return false; } };
/** Gecikmiş cevap canlı haberin önüne geçmesin: o maçtan az önce haber geldiyse bakılmaz */
const cevapGeldi = (ham: unknown) => { try { const d = macCevabi(ham); if (!d) return; gorulen.kanal['(ilk hal)'] = (gorulen.kanal['(ilk hal)'] ?? 0) + 1; if (sonCanli.id !== d.id || performance.now() - sonCanli.an > 3000) ver({ d, g: gorulen }); } catch { /* sayfanın işine karışma */ } };
if (typeof window.fetch === 'function') window.fetch = new Proxy(window.fetch, { apply(h, t, a: [RequestInfo | URL, RequestInit?]) {
  const p = Reflect.apply(h, t, a) as Promise<Response>; try { const q = a[0], u = typeof q === 'string' ? q : q instanceof URL ? q.href : q?.url; if (u && macAdresi(u)) p.then((c) => (c.ok ? c.clone().text().then(cevapGeldi) : undefined)).catch(() => undefined); } catch { /* sayfanın isteği yine de sürer */ } return p;
} });
XMLHttpRequest.prototype.open = new Proxy(XMLHttpRequest.prototype.open, { apply(h, t: XMLHttpRequest, a) {
  try { if (macAdresi(String(a[1]))) t.addEventListener('load', () => { try { if (t.status === 200) cevapGeldi(t.responseType === 'json' ? JSON.stringify(t.response) : t.responseType === '' || t.responseType === 'text' ? t.responseText : null); } catch { /* sayfanın işine karışma */ } }, { once: true }); } catch { /* sayfanın isteği yine de sürer */ } return Reflect.apply(h, t, a);
} });
