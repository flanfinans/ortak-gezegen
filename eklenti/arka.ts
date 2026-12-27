/**
 * Eklentinin arka parçası: son skor karesini İstanbul oyununun sunucusuna yollar. Başka hiçbir adrese bağlanmaz (manifest de izin vermez).
 *  - Aynı anda tek istek yoldadır; o sürerken gelenlerin yalnız en yenisi gider. Kare bütün maçı taşıdığı için arada kaybolan önemli değildir.
 *  - Ulaşmazsa kendiliğinden yeniden dener. Yarım dakikada bir "buradayım" der.
 *  - Bağlantı kodu yalnız bu tarayıcıda durur ve yalnız maç skoru yazabilir.
 */
import type { OtoKare } from '../src/ortak/istanbul/autodarts';
import type { Hal, Istek, SonDurum, Soru } from './ortak';

declare const __SUNUCU__: string;
const NABIZ = 'nabiz', SUS = 45_000, KOD = /^[0-9a-f]{32}$/;
type Oturum = { /** açık Autodarts sekmeleri */ sekmeler?: number[]; /** skoru alınan sekme */ sahip?: { tab: number; am: string; an: number } | null; kare?: OtoKare | null; son?: SonDurum | null; izler?: { am: string; iz: unknown }[]; /** başkalarının maçı: bir daha yollanmaz */ degil?: string[] };
const oku = async (): Promise<Oturum> => (await chrome.storage.session.get(null)) as Oturum, yaz = (v: Oturum) => chrome.storage.session.set(v), kodOku = async (): Promise<string | null> => { const { kod } = (await chrome.storage.local.get('kod')) as { kod?: string }; return typeof kod === 'string' && KOD.test(kod) ? kod : null; };
const cift = (k: OtoKare) => `${k.kisi[0].k}|${k.kisi[1].k}`;

async function yolla(kod: string, s: OtoKare | null, y: boolean): Promise<SonDurum> {
  const an = Date.now(); try {
    const c = await fetch(__SUNUCU__, { method: 'POST', credentials: 'omit', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ k: kod, s, ...(y ? { y: true } : {}) }), signal: AbortSignal.timeout(8000) });
    if (!c.ok) return { an, ok: false, neden: 'sunucu' }; const v = (await c.json()) as { ok?: boolean; neden?: SonDurum['neden']; bizim?: boolean | null; oteki?: boolean }; return { an, ok: v.ok === true, ...(v.neden ? { neden: v.neden } : {}), ...(v.bizim === undefined ? {} : { bizim: v.bizim }), ...(v.oteki ? { oteki: true } : {}) };
  } catch { return { an, ok: false, neden: 'ag' }; }
}
let yolda = false, sirada: OtoKare | null = null, hata = 0, sorulan = 0, zaman: ReturnType<typeof setTimeout> | undefined;
/** Yeni skor: hemen gider */
async function gonder(k: OtoKare) {
  sirada = k; if (yolda) return; yolda = true; clearTimeout(zaman);
  try {
    while (sirada) {
      const s: OtoKare = sirada, kod = await kodOku(), o = await oku(); if (!kod || o.son?.neden === 'anahtar' || o.degil?.includes(cift(s))) { sirada = null; break; }
      if (o.son?.neden === 'kapali' && Date.now() - o.son.an < 20_000) { sirada = null; break; } // bağlantı oyundan kapatılmış: yarım dakikada bir bakılır
      const c = await yolla(kod, s, false); await yaz({ son: c, ...(c.bizim === false ? { degil: [...(o.degil ?? []), cift(s)].slice(-20) } : {}) });
      if (c.neden === 'ag' || c.neden === 'sunucu') { hata++; zaman = setTimeout(() => { if (sirada) void gonder(sirada); }, Math.min(10_000, 800 * 1.8 ** hata)); return; }
      hata = 0; if (sirada === s) sirada = null; sorulan = c.bizim === null || c.oteki ? sorulan + 1 : 0;
      if (sorulan && sorulan < (c.oteki ? 7 : 40) && !sirada) zaman = setTimeout(() => { if (!sirada) void gonder(s); }, 3000); // hesaplar oyunda soruluyor ya da skor öbür bilgisayardan yeni geçiyor: sonraki oku beklemeden aksın
    }
  } finally { yolda = false; }
}
/** Sekmedeki parçaya sorar; sekme kapandıysa null */
const sekmeyeSor = async <T,>(tab: number, m: Soru): Promise<T | null> => { try { return (await chrome.tabs.sendMessage(tab, m)) as T; } catch { return null; } };
async function nabiz() {
  const o = await oku(), acik: number[] = [], kareler = new Map<number, OtoKare | null>(); for (const t of o.sekmeler ?? []) { const c = await sekmeyeSor<{ s: OtoKare | null }>(t, { t: 'ver' }); if (c) { acik.push(t); kareler.set(t, c.s); } }
  const sahip = o.sahip && kareler.has(o.sahip.tab) ? { ...o.sahip, an: Date.now() } : null; await yaz({ sekmeler: acik, sahip }); if (!acik.length) { await chrome.alarms.clear(NABIZ); return; }
  const kod = await kodOku(); if (!kod || o.son?.neden === 'anahtar' || yolda) return; const k = sahip ? kareler.get(sahip.tab) ?? null : [...kareler.values()].find(Boolean) ?? null, c = await yolla(kod, k && !o.degil?.includes(cift(k)) ? k : null, true); await yaz({ son: { ...c, ...(k && o.degil?.includes(cift(k)) ? { bizim: false } : {}) } });
}
async function sekmeGeldi(tab: number) {
  const o = await oku(); if (!o.sekmeler?.includes(tab)) { await yaz({ sekmeler: [...(o.sekmeler ?? []), tab].slice(-8) }); void chrome.tabs.update(tab, { autoDiscardable: false }).catch(() => null); /* tarayıcı maçın ortasında sekmeyi uyutmasın */ }
  if (!(await chrome.alarms.get(NABIZ))) await chrome.alarms.create(NABIZ, { periodInMinutes: 0.5 });
}
async function kareGeldi(tab: number, k: OtoKare, iz: unknown) {
  await sekmeGeldi(tab); const o = await oku(), s = o.sahip, an = Date.now(), benim = !s || s.tab === tab || s.am !== k.am || an - s.an > SUS; if (!benim) return; // aynı maç iki sekmede açık: skor birinden alınır
  await yaz({ sahip: { tab, am: k.am, an }, kare: k, izler: [...(o.izler ?? []).filter((x) => x.am !== k.am), { am: k.am, iz }].slice(-3) }); sorulan = 0; await gonder(k);
}
async function isle(m: Istek, tab: number | undefined): Promise<unknown> {
  if (m.t === 'basla') { if (tab === undefined) return null; await sekmeGeldi(tab); void nabiz(); return (await oku()).izler?.at(-1)?.iz ?? null; }
  if (m.t === 'kare') { if (tab !== undefined) await kareGeldi(tab, m.s, m.iz); return null; }
  return null;
}
/** Yalnız eklentinin kendi penceresinden */
async function pencereden(m: Istek): Promise<unknown> {
  if (m.t === 'bagla') { const kod = m.kod.trim().toLowerCase(); if (!KOD.test(kod)) return { ok: false, neden: 'gecersiz' }; const c = await yolla(kod, null, true); if (c.ok || c.neden === 'kapali') { await chrome.storage.local.set({ kod }); await yaz({ son: c, degil: [] }); const o = await oku(); if (o.kare) void gonder(o.kare); } return c; }
  if (m.t === 'cikar') { await chrome.storage.local.remove('kod'); await yaz({ son: null }); return { ok: true }; }
  if (m.t === 'hal') { await nabiz(); const o = await oku(); return { bagli: !!(await kodOku()), son: o.son ?? null, sayfa: !!o.sekmeler?.length, kare: o.kare ?? null } satisfies Hal; }
  return null;
}
chrome.runtime.onMessage.addListener((m: Istek, kim, cevap) => { if (kim.id !== chrome.runtime.id) return false; void (kim.url?.startsWith(`chrome-extension://${chrome.runtime.id}/`) ? pencereden(m) : isle(m, kim.tab?.id)).then(cevap, () => cevap(null)); return true; });
chrome.alarms.onAlarm.addListener((a) => { if (a.name === NABIZ) void nabiz(); });
