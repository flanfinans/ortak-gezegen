/**
 * Değişiklik imzası (yayin/istanbul-11.sql): canlı maç cevabıyla birkaç harf olarak gelir, "dart kaydı · hamleler · gezegen · telsiz".
 * Kayıtlar yalnız imzanın ilk iki parçası değişince yeniden okunur; değişmedikçe ne dart ne İstanbul geçmişi istenir.
 * İmza gelmiyorsa (istanbul-11.sql çalışmamış) hiçbir şey değişmez: eskisi gibi süreyle okunur.
 */
import { kopru } from '../kopru';

let son: string | null = null, an = -Infinity, yok = -Infinity; const dinleyen = new Set<() => void>();
/** İmza bu kadar süre gelmediyse canlı maç sorulmuyordur: küçük soruyla öğrenilir */
const TAZE = 20_000;
/** İmza değişmese de bu kadarda bir okunur (emniyet) */
export const EMNIYET = 120_000;

export function izGeldi(iz: unknown, simdi = Date.now()) {
  if (typeof iz !== 'string' || !iz.includes('.')) return;
  const k = iz.split('.').slice(0, 2).join('.'); an = simdi; if (k === son) return; son = k; for (const f of [...dinleyen]) f();
}
/** Kayıtlar değişince çağrılır */
export const izDinle = (f: () => void) => { dinleyen.add(f); return () => { dinleyen.delete(f); }; };
/** Kayıtları yeniden okumak gerekiyor mu? taze: imza en çok bu kadar eski olabilir. Değişiklik olduysa dinleyenler zaten okur, o yüzden burada yalnız "imza yok" ve emniyet süresi evet der */
export async function okumali(okundu: number, simdi = Date.now, taze = TAZE): Promise<boolean> {
  if (simdi() - okundu > EMNIYET) return true;
  if (simdi() - an > taze) {
    if (!kopru.yetenek('canli') || simdi() - yok < 600_000) return true;
    try { const { iz } = await kopru.istek('canli-bak', { gor: false }); if (iz) izGeldi(iz, simdi()); else yok = simdi(); } catch { return true; }
  }
  return simdi() - an > taze;
}
/** yalnız sınamalar için */
export const izSifirla = () => { son = null; an = yok = -Infinity; dinleyen.clear(); };
