/**
 * Okun tahtadaki yeri. Autodarts'ın ölçüsü: 1 = çift halkanın dış kenarı (170 mm), x sağa, y YUKARI; bizde binde biriyle tam sayı.
 * Yön ve ölçek gerçek atış kayıtlarıyla doğrulandı (testler/istanbul-nokta.test.ts).
 *  - Nokta her zaman okun yazılan bölümüne düşer. Tele değen ok (en çok 1,5 mm taşar) bölümün içine çekilir.
 *  - Konum bölüme uymuyorsa (düzeltilmiş ok, bozuk veri) nokta uydurulmaz: null; o zaman yalnız bölüm yanar.
 */
/** [x, y] binde bir · null: konum yok */
export type Yer = [number, number];
export const YER_AZAMI = 1500;
/** Tahtadaki sayılar, tepeden saat yönünde */
export const SAYI_SIRASI = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
/** Halkaların dış kenarı (yarıçap 100): iç bull, dış bull, üçlü (iç, dış), çift (iç, dış) */
export const HALKA = { bull: 3.735, dis: 9.353, uc0: 58.235, uc1: 62.941, c0: 95.294, c1: 100 };
const PAY = 0.9, IC = 0.55, YARIM = Math.PI / 20, /** ıska: sayıların üstüne kadar; daha uzağı gösterilmez */ DISARI = 118;

const tam = (v: unknown) => typeof v === 'number' && Number.isInteger(v) && Math.abs(v) <= YER_AZAMI;
export const yerMi = (v: unknown): v is Yer => Array.isArray(v) && v.length === 2 && tam(v[0]) && tam(v[1]);
/** Okların yanındaki konum listesi: her ok için bir yer ya da null. Bozuksa ya da hepsi boşsa null (oklar yine de geçerlidir) */
export function yerListesi(v: unknown, oklar: number): (Yer | null)[] | null {
  return Array.isArray(v) && v.length === oklar && oklar <= 3 && v.every((x) => x === null || yerMi(x)) && v.some((x) => x !== null) ? v.map((x) => (x === null ? null : [x[0] + 0, x[1] + 0])) : null;
}
/** Bu yerdeki bölümün adı ("T20", "5", "25", "BULL", "0") */
export function yerdeki([x, y]: Yer): string {
  const r = Math.hypot(x, y) / 10; if (r <= HALKA.bull) return 'BULL'; if (r <= HALKA.dis) return '25'; if (r > HALKA.c1) return '0';
  const n = SAYI_SIRASI[(Math.round(Math.atan2(x, y) / (2 * YARIM)) + 20) % 20]; return `${r > HALKA.uc0 && r <= HALKA.uc1 ? 'T' : r > HALKA.c0 ? 'D' : ''}${n}`;
}
/** Çizim noktası: tahtanın ortası 0, yarıçap 100, y AŞAĞI. Gösterilecek nokta yoksa null */
export function noktaYeri(ok: string | null, yer: Yer | null | undefined): { x: number; y: number } | null {
  if (!ok || !yerMi(yer)) return null; const x = yer[0] / 10, y = yer[1] / 10, r = Math.hypot(x, y), koy = (R: number, a: number) => ({ x: R * Math.sin(a), y: -R * Math.cos(a) }), a = Math.atan2(x, y);
  if (ok === '0') return r >= HALKA.c1 - PAY && r <= DISARI ? koy(Math.max(r, HALKA.c1 + IC), a) : null; // seken okun konumu ortada (0, 0) gelir: gösterilmez
  const m = /^([DT]?)(\d{1,2})$/.exec(ok), n = m ? SAYI_SIRASI.indexOf(+m[2]) : -1, halka: [number, number][] = ok === 'BULL' ? [[0, HALKA.bull]] : ok === '25' ? [[HALKA.bull, HALKA.dis]] : n < 0 ? [] : m![1] === 'T' ? [[HALKA.uc0, HALKA.uc1]] : m![1] === 'D' ? [[HALKA.c0, HALKA.c1]] : [[HALKA.dis, HALKA.uc0], [HALKA.uc1, HALKA.c0]];
  const orta = n * 2 * YARIM, da = n < 0 ? 0 : ((a - orta + 3 * Math.PI) % (2 * Math.PI)) - Math.PI; let iyi: { u: number; r0: number; r1: number } | null = null;
  for (const [r0, r1] of halka) { const u = Math.hypot(Math.max(0, r0 - r, r - r1), Math.max(0, Math.abs(da) - YARIM) * r); if (!iyi || u < iyi.u) iyi = { u, r0, r1 }; }
  if (!iyi || iyi.u > PAY) return null; if (!iyi.u) return { x, y: -y };
  const R = Math.min(Math.max(r, iyi.r0 ? iyi.r0 + IC : 0), iyi.r1 - IC), s = n < 0 ? Math.PI : YARIM - IC / R; return koy(R, n < 0 ? a : orta + Math.min(Math.max(da, -s), s));
}
