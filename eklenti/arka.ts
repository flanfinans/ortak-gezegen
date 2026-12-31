/**
 * Eklentinin arka parçası: son skor karesini İstanbul oyununun sunucusuna yollar. Başka hiçbir adrese bağlanmaz (manifest de izin vermez).
 *  - Aynı anda tek istek yoldadır; o sürerken gelenlerin yalnız en yenisi gider. Kare bütün maçı taşıdığı için arada kaybolan önemli değildir.
 *  - Ulaşmazsa kendiliğinden yeniden dener. Yarım dakikada bir "buradayım" der; Autodarts sekmesi kapanınca bunu hemen söyler.
 *  - Skoru alınmayan maçın yalnız nedeni gider (bota karşı, tek kişilik…). Botlu maçın skoru, ancak oyunda "Deneme maçı" açıksa gider.
 *  - Oyunun paneli "Autodarts'ı aç" derse açık sekmeyi öne getirir, yoksa açar. "Başlat"ta ise hiçbir şeyi öne getirmez: kapalıysa arka planda açar. Autodarts'a başka hiçbir şey yapmaz.
 *  - Bağlantı kodu yalnız bu tarayıcıda durur ve yalnız maç skoru yazabilir.
 */
import { EKLENTI_SURUMU, type OtoKare, type OtoNeden, type OtoSoz } from '../src/ortak/istanbul/autodarts';
import type { DisCevap, DisIstek, Hal, Istek, SonDurum, Soru, Verilen } from './ortak';

declare const __SUNUCU__: string;
declare const __AUTODARTS__: string;
const NABIZ = 'nabiz', SUS = 45_000, KOD = /^[0-9a-f]{32}$/;
type Oturum = { /** açık Autodarts sekmeleri */ sekmeler?: number[]; /** skoru alınan sekme */ sahip?: { tab: number; am: string; an: number } | null; kare?: OtoKare | null; son?: SonDurum | null; izler?: { am: string; iz: unknown }[]; /** başkalarının maçı: bir daha yollanmaz */ degil?: string[]; /** açık maçın skoru neden alınmıyor */ neden?: OtoNeden | null };
const oku = async (): Promise<Oturum> => (await chrome.storage.session.get(null)) as Oturum, yaz = (v: Oturum) => chrome.storage.session.set(v), kodOku = async (): Promise<string | null> => { const { kod } = (await chrome.storage.local.get('kod')) as { kod?: string }; return typeof kod === 'string' && KOD.test(kod) ? kod : null; };
const cift = (k: OtoKare) => [k.kisi[0].k, k.kisi[1].k].sort().join('|');

const soz = (n: OtoSoz['n']): OtoSoz => ({ e: EKLENTI_SURUMU, n }), bekle = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
async function yolla(kod: string, s: OtoKare | OtoSoz | null, y: boolean): Promise<SonDurum> {
  const an = Date.now(); try {
    const c = await fetch(__SUNUCU__, { method: 'POST', credentials: 'omit', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ k: kod, s, ...(y ? { y: true } : {}) }), signal: AbortSignal.timeout(8000) });
    if (!c.ok) return { an, ok: false, neden: 'sunucu' }; const v = (await c.json()) as { ok?: boolean; neden?: SonDurum['neden']; bizim?: boolean | null; oteki?: boolean; deneme?: boolean; bos?: boolean }; return { an, ok: v.ok === true, ...(v.neden ? { neden: v.neden } : {}), ...(v.bizim === undefined ? {} : { bizim: v.bizim }), ...(v.oteki ? { oteki: true } : {}), ...(v.deneme === true ? { deneme: true } : {}), ...(v.bos === true ? { bos: true } : {}) };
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
      const bot = s.bot !== undefined, sozle = bot && !o.son?.deneme, c = await yolla(kod, sozle ? soz('bot') : s, false); await yaz({ son: c, ...(c.bizim === false ? { degil: [...(o.degil ?? []), cift(s)].slice(-20) } : {}) });
      if (c.neden === 'ag' || c.neden === 'sunucu') { hata++; zaman = setTimeout(() => { if (sirada) void gonder(sirada); }, Math.min(10_000, 800 * 1.8 ** hata)); return; }
      hata = 0; if (sozle && c.deneme) continue; /* deneme maçı açık: aynı skor bu kez kendisi gider */ if (sirada === s) sirada = null; if (bot) { sorulan = 0; continue; } sorulan = c.bizim === null || c.oteki ? sorulan + 1 : 0;
      if (sorulan && sorulan < (c.oteki ? 7 : 40) && !sirada) zaman = setTimeout(() => { if (!sirada) void gonder(s); }, 3000); // hesaplar oyunda soruluyor ya da skor öbür bilgisayardan yeni geçiyor: sonraki oku beklemeden aksın
    }
  } finally { yolda = false; }
}
/** Sekmedeki parçaya sorar; sekme kapandıysa ya da başka siteye geçtiyse null. Uyuyan sekme cevap vermez ama açıktır */
const SUSKUN: Verilen = { s: null }, sekmeyeSor = async (tab: number): Promise<Verilen | null> => { try { return (await Promise.race([chrome.tabs.sendMessage(tab, { t: 'ver' } satisfies Soru), bekle(700).then(() => SUSKUN)])) as Verilen | undefined ?? SUSKUN; } catch { return null; } };
async function nabiz() {
  const o = await oku(), acik: number[] = [], kareler = new Map<number, Verilen>(); for (const t of o.sekmeler ?? []) { const c = await sekmeyeSor(t); if (c) { acik.push(t); kareler.set(t, c); } }
  const sahip = o.sahip && kareler.has(o.sahip.tab) ? { ...o.sahip, an: Date.now() } : null; await yaz({ sekmeler: acik, sahip }); if (!acik.length) { await chrome.alarms.clear(NABIZ); if (o.sekmeler?.length) await kapandi(); return; }
  const kod = await kodOku(); if (!kod || o.son?.neden === 'anahtar' || yolda) return; const v = sahip ? kareler.get(sahip.tab) : [...kareler.values()].find((x) => x.s) ?? [...kareler.values()].find((x) => x.n), k = v?.s ?? null, yabanci = !!k && !!o.degil?.includes(cift(k)), n = k ? (k.bot !== undefined ? 'bot' : yabanci ? 'baska' : null) : v?.n ?? null;
  const c = await yolla(kod, n && !(n === 'bot' && k && o.son?.deneme) ? soz(n) : k, true); await yaz({ son: { ...c, ...(yabanci ? { bizim: false } : {}) }, neden: n, ...(c.bos ? { degil: [] } : {}) }); if (yabanci && k && c.bos) { await gonder(k); return; } /* oyunda "yeniden sor" denmiş */ if (n === 'bot' && k && c.deneme && !o.son?.deneme) await gonder(k);
}
/** Bu bilgisayarda açık Autodarts sayfası kalmadı: oyun beklemeden öğrenir */
async function kapandi() {
  sirada = null; clearTimeout(zaman); for (let i = 0; yolda && i < 20; i++) await bekle(150); const kod = await kodOku(), o = await oku(); if (!kod || o.sekmeler?.length || o.son?.neden === 'anahtar') return;
  for (let i = 0; i < 3; i++) { const c = await yolla(kod, soz('kapandi'), true); await yaz({ son: { ...c, deneme: false }, neden: null }); if (c.neden !== 'ag' && c.neden !== 'sunucu') return; await bekle(1500); if ((await oku()).sekmeler?.length) return; }
}
/** Sekme kapandı */
async function sekmeGitti(tab: number) { const o = await oku(); if (!o.sekmeler?.includes(tab)) return; const l = o.sekmeler.filter((x) => x !== tab); await yaz({ sekmeler: l, ...(o.sahip?.tab === tab ? { sahip: null } : {}) }); if (l.length) { await nabiz(); return; } await chrome.alarms.clear(NABIZ); await kapandi(); }
/** Açık Autodarts sekmesini öne getirir; yoksa açar. Aynı anda iki istek iki sekme açmaz */
let getiriliyor: Promise<DisCevap> | null = null;
async function getir(arkada: boolean): Promise<DisCevap> {
  const o = await oku(), l = [...(o.sekmeler ?? [])].reverse(), s = o.sahip?.tab; if (s !== undefined && l.includes(s)) l.unshift(...l.splice(l.indexOf(s), 1)); const one = async (w: number | undefined) => { if (w !== undefined) await chrome.windows.update(w, { focused: true }).catch(() => null); };
  for (const t of l) { if (!(await sekmeyeSor(t))) continue; if (arkada) { void nabiz(); return { acildi: true, arkada: true }; } try { await one((await chrome.tabs.update(t, { active: true }))?.windowId); void nabiz(); return { acildi: true }; } catch { /* o arada kapanmış */ } }
  if (arkada) { try { const y = await chrome.tabs.create({ url: __AUTODARTS__, active: false }); return { acildi: y.id !== undefined, yeni: true, arkada: true }; } catch { /* sekme açacak pencere yok (yalnız yüklü uygulama açık): küçültülmüş pencerede açılır */ } try { await chrome.windows.create({ url: __AUTODARTS__, focused: false, state: 'minimized' }); return { acildi: true, yeni: true, arkada: true }; } catch { return { acildi: false }; } }
  try { await one((await chrome.tabs.create({ url: __AUTODARTS__, active: true })).windowId); } catch { try { await chrome.windows.create({ url: __AUTODARTS__, focused: true }); } catch { return { acildi: false }; } } /* yalnız yüklü uygulama penceresi açıksa sekme açacak pencere olmayabilir */
  return { acildi: true, yeni: true };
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
  if (m.t === 'gitti') { if (tab !== undefined) { await bekle(2500); await nabiz(); } return null; } // yenilenen sayfa bu sürede geri gelir
  if (m.t === 'neden') { if (tab === undefined) return null; await sekmeGeldi(tab); const o = await oku(); if (!o.sahip || o.sahip.tab === tab || Date.now() - o.sahip.an > SUS) { await yaz({ sahip: null }); await nabiz(); } return null; }
  if (m.t === 'basla') { if (tab === undefined) return null; await sekmeGeldi(tab); void nabiz(); return (await oku()).izler?.at(-1)?.iz ?? null; }
  if (m.t === 'kare') { if (tab !== undefined) await kareGeldi(tab, m.s, m.iz); return null; }
  return null;
}
/** Yalnız eklentinin kendi penceresinden */
async function pencereden(m: Istek): Promise<unknown> {
  if (m.t === 'bagla') { const kod = m.kod.trim().toLowerCase(); if (!KOD.test(kod)) return { ok: false, neden: 'gecersiz' }; const c = await yolla(kod, null, true); if (c.ok || c.neden === 'kapali') { await chrome.storage.local.set({ kod }); await yaz({ son: c, degil: [] }); const o = await oku(); if (o.kare) void gonder(o.kare); } return c; }
  if (m.t === 'cikar') { await chrome.storage.local.remove('kod'); await yaz({ son: null }); return { ok: true }; }
  if (m.t === 'hal') { await nabiz(); const o = await oku(); return { bagli: !!(await kodOku()), son: o.son ?? null, sayfa: !!o.sekmeler?.length, kare: o.kare ?? null, neden: o.neden ?? null } satisfies Hal; }
  return null;
}
chrome.runtime.onMessage.addListener((m: Istek, kim, cevap) => { if (kim.id !== chrome.runtime.id) return false; void (kim.url?.startsWith(`chrome-extension://${chrome.runtime.id}/`) ? pencereden(m) : isle(m, kim.tab?.id)).then(cevap, () => cevap(null)); return true; });
chrome.alarms.onAlarm.addListener((a) => { if (a.name === NABIZ) void nabiz(); });
chrome.tabs.onRemoved.addListener((t) => void sekmeGitti(t));
// yalnız manifest'te yazan panel adresi buraya ulaşabilir; tek istek vardır ve cevabı yalnız "açıldı"dır
chrome.runtime.onMessageExternal.addListener((m, _kim, cevap) => { if ((m as DisIstek | null)?.t !== 'autodarts') return false; getiriliyor ??= getir((m as DisIstek).arkada === true).finally(() => { getiriliyor = null; }); void getiriliyor.then(cevap, () => cevap({ acildi: false } satisfies DisCevap)); return true; });
