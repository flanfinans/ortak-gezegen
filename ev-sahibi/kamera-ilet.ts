/**
 * Canlı kamera, kameraların kendi sunucusu OLMAYAN panel için (Volkan'ın paneli). İzleyenin isteğini kameraların sunucusuna olduğu gibi
 * iletir; yetkiyi (davet kodu, izleme bileti) yine orası denetler. Görüntü bu sunucudan geçmez, gizli anahtar burada durmaz.
 *
 *   'kamera' köprü işlemi        → oyuncu(veri)     (panelin oturumu denetlendikten sonra)
 *   POST /izle/kamera/izle       → izle(istek)      (oturumsuz, /izle altındaki öbür yollar gibi)
 *
 * Seyirci sayfası kamerayı ancak sayfada <body data-kamera="1"> varsa sorar (izleHtml'in kamera seçeneği).
 */
const GOVDE_AZAMI = 40 * 1024, CEVAP_AZAMI = 128 * 1024;
export type KameraIleti = { oyuncu(veri: unknown): Promise<Record<string, unknown> & { kod: number }>; izle(istek: Request): Promise<Response> };

/** adres: kameraların sunucusunun kökeni (https, sonunda "/" yok) */
export function kameraIleti(adres: string, iste: typeof fetch = fetch): KameraIleti | null {
  if (!/^https:\/\/[a-z0-9.-]{4,100}$/.test(adres)) return null;
  const basliklar = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };
  const ilet = async (yol: 'izle' | 'oyuncu', govde: string): Promise<[number, string]> => {
    try { const r = await iste(`${adres}/izle/kamera/${yol}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: govde, redirect: 'error', signal: AbortSignal.timeout(12_000) }), y = await r.text(); if (y.length > CEVAP_AZAMI) throw new Error(); return [r.status, y]; }
    catch { return [502, JSON.stringify({ hata: 'Yayın servisine ulaşılamadı.' })]; }
  };
  return {
    async oyuncu(veri) { const g = JSON.stringify(veri ?? {}); if (g.length > GOVDE_AZAMI) return { kod: 400, hata: 'İstek geçersiz.' }; const [kod, y] = await ilet('oyuncu', g); try { return { ...(JSON.parse(y) as Record<string, unknown>), kod }; } catch { return { kod: 502, hata: 'Yayın servisine ulaşılamadı.' }; } },
    async izle(istek) {
      const site = istek.headers.get('Sec-Fetch-Site'), g = istek.method === 'POST' && (!site || site === 'same-origin') ? await istek.text() : ''; let duz = false; try { const v = JSON.parse(g) as unknown; duz = !!v && typeof v === 'object' && !Array.isArray(v); } catch { /* aşağıda */ }
      if (!duz || g.length > GOVDE_AZAMI) return new Response(JSON.stringify({ hata: 'İstek geçersiz.' }), { status: 400, headers: basliklar }); const [kod, y] = await ilet('izle', g); return new Response(y, { status: kod, headers: basliklar });
    },
  };
}
