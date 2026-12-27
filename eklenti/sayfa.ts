/**
 * Autodarts sayfasının içinde çalışan parça. Sayfanın kendi açtığı WebSocket'e bir dinleyici ekler; gelen maç durumunun yalnız
 * skor alanlarını eklentinin öbür parçasına verir.
 *  - İstek atmaz, sayfanın gönderdiklerine (send), bağlantı adresine, çerezlere ve oturuma bakmaz.
 *  - Sayfanın hiçbir şeyini değiştirmez: soket aynı sokettir, yalnız bir dinleyicisi fazladır.
 */
import { macDurumu } from '../src/ortak/istanbul/autodarts';
import { OLAY, type Gorulen } from './ortak';

const Asil = window.WebSocket, gorulen: Gorulen = { soket: 0, haber: 0, kanal: {}, alan: [] };
const ver = (v: unknown) => document.dispatchEvent(new CustomEvent(OLAY, { detail: JSON.stringify(v) }));
/** Deneme kaydı için yalnız adlar: hangi kanaldan kaç haber geldi, maç durumunda hangi alanlar var (değerleri değil) */
const say = (ham: unknown) => {
  gorulen.haber++; if (typeof ham !== 'string') { gorulen.kanal['(metin değil)'] = (gorulen.kanal['(metin değil)'] ?? 0) + 1; return; }
  const k = /"channel"\s*:\s*"([a-z.]{1,40})"/.exec(ham.slice(0, 400))?.[1] ?? '(kanalsız)', t = /"topic"\s*:\s*"[^"]{0,120}\.([a-z-]{1,20})"/.exec(ham.slice(0, 600))?.[1] ?? '', ad = `${k}${t ? ` ${t}` : ''}`; if (ad in gorulen.kanal || Object.keys(gorulen.kanal).length < 40) gorulen.kanal[ad] = (gorulen.kanal[ad] ?? 0) + 1;
  if (ad === 'autodarts.matches state' && !gorulen.alan.length) { const g = new Set<string>(); for (const m of ham.matchAll(/"([A-Za-z][A-Za-z0-9_]{0,40})"\s*:/g)) g.add(m[1]); gorulen.alan = [...g].slice(0, 200); }
};
const dinle = (e: MessageEvent) => { try { say(e.data); const d = macDurumu(e.data); if (d) ver({ d, g: gorulen }); else if (gorulen.haber % 50 === 1) ver({ g: gorulen }); } catch { /* sayfanın işine karışma */ } };
window.WebSocket = new Proxy(Asil, { construct(h, a, y) { const s = Reflect.construct(h, a, y) as WebSocket; try { s.addEventListener('message', dinle); gorulen.soket++; ver({ g: gorulen }); } catch { /* sayfanın soketi yine de çalışır */ } return s; } });
