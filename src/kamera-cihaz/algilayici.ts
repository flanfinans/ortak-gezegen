/** Kişi algılayan iş parçacığının (algila.ts) sayfadaki ucu. Aynı anda tek kare sorulur; cevap gecikirse kare atlanır, hiçbir şey sıraya girmez. */
import type { AlgiCevap, AlgiIste } from './algila';
import type { Nokta } from './takip';

const YOL = '/izle/kamera/', CEVAPSIZ = 6_000;
/** Dosyaların sürümü sayfadadır (wasm.model.algi); boşsa bu panelde model yoktur ve takip kapalı kalır */
const surum = () => document.body.dataset.model ?? '';
export const algiVar = () => /^[0-9a-f-]+\.[0-9a-f-]+\.[0-9a-f-]+$/.test(surum()) && typeof OffscreenCanvas !== 'undefined' && typeof createImageBitmap === 'function';
export type Algilayici = { /** cevap bekleniyor */ readonly dolu: boolean; readonly bitti: boolean; bul(k: HTMLCanvasElement, t: number): void; kapat(): void };
/** al: her algılamanın sonucu. sure: iş parçacığında geçen süre (ms) */
export function algilayiciAc(al: (l: Nokta[][], t: number, sure: number) => void): Promise<Algilayici> {
  const [w, m, a] = surum().split('.'), i = new Worker(`${YOL}algi.js?${a}`), yolla = (v: AlgiIste, t: Transferable[] = []) => i.postMessage(v, t); let bekleyen = 0, an = 0, bitti = false;
  const d: Algilayici = {
    get dolu() { if (bekleyen && performance.now() - bekleyen > CEVAPSIZ) d.kapat(); return bekleyen > 0; }, get bitti() { return bitti; },
    bul: (k, t) => { bekleyen = performance.now(); an = t; createImageBitmap(k).then((b) => { if (bitti) b.close(); else yolla({ k: b, t }, [b]); }, () => { bekleyen = 0; }); },
    kapat: () => { bitti = true; bekleyen = 0; i.terminate(); },
  };
  return new Promise((coz, red) => {
    const z = setTimeout(() => { d.kapat(); red(new Error('model açılmadı')); }, 60_000); i.onerror = () => { clearTimeout(z); d.kapat(); red(new Error('algılama açılmadı')); };
    i.onmessage = (e: MessageEvent<AlgiCevap>) => { const v = e.data; if ('hazir' in v) { clearTimeout(z); if (v.hazir) coz(d); else { d.kapat(); red(new Error('model açılmadı')); } } else if ('l' in v) { bekleyen = 0; if (!bitti) al(v.l, an, v.sure); } else d.kapat(); };
    yolla({ ac: { yol: `${location.origin}${YOL}`, w, m } });
  });
}
