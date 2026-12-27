/** Autodarts sekmesinde, sayfadan ayrı çalışan parça: durumu bizim kısa skor karemize çevirir, arka parçaya verir. Sayfaya dokunmaz. */
import { EKLENTI_SURUMU, MacIzleyici } from '../src/ortak/istanbul/autodarts';
import { OLAY, type Gorulen, type Istek, type Kayit, type Soru } from './ortak';

let iz: MacIzleyici | null = null, gorulen: Gorulen | null = null, son = '', kopuk = false; const bekleyen: Record<string, unknown>[] = [], durumlar: Kayit['durumlar'] = [], AZAMI = 4000;
const sor = async (i: Istek): Promise<unknown> => { if (kopuk) return null; try { return await chrome.runtime.sendMessage(i); } catch { if (!chrome.runtime?.id) kopuk = true; /* eklenti yenilendi: bu sekme yenilenene kadar susar */ return null; } };
const isle = (d: Record<string, unknown>) => {
  const y = JSON.stringify(d); if (durumlar.length < AZAMI && y !== son) durumlar.push({ an: Date.now(), d }); if (y === son) return; son = y;
  const kare = iz!.al(d); if (kare) void sor({ t: 'kare', s: kare, iz: iz!.sakla() });
};
document.addEventListener(OLAY, (e) => {
  let v: { d?: unknown; g?: Gorulen }; try { v = JSON.parse(String((e as CustomEvent).detail)) as typeof v; } catch { return; } if (!v || typeof v !== 'object') return; if (v.g) gorulen = v.g;
  if (v.d && typeof v.d === 'object') { if (iz) isle(v.d as Record<string, unknown>); else bekleyen.push(v.d as Record<string, unknown>); }
});
void sor({ t: 'basla' }).then((s) => { iz = new MacIzleyici(s ?? undefined); for (const d of bekleyen.splice(0)) isle(d); });
chrome.runtime.onMessage.addListener((m: Soru, _k, cevap) => {
  if (m?.t === 'ver') cevap({ s: iz?.kare() ?? null }); else if (m?.t === 'kayit') cevap({ surum: EKLENTI_SURUMU, an: new Date().toISOString(), gorulen, durumlar } satisfies Kayit);
});
