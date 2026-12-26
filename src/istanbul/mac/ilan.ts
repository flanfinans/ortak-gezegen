/** Sıradaki maç ilanının hesapları (ekrana bağlı değil) */
/** Saati geçen ilan bu kadar daha durur (maç başlayınca zaten kalkar) */
export const ILAN_SONRA = 60 * 60_000;
export const siradakiPlan = <T extends { saat: number }>(l: readonly T[], simdi: number): T | null => l.filter((p) => p.saat > simdi - ILAN_SONRA).sort((a, b) => a.saat - b.saat)[0] ?? null;
export function kalanYazi(saat: number, simdi: number): string {
  const dk = Math.ceil((saat - simdi) / 60_000); if (dk <= 0) return 'Başlamak üzere'; if (dk < 60) return `${dk} dakika kaldı`; const s = Math.floor(dk / 60); if (s < 24) return dk % 60 ? `${s} saat ${dk % 60} dakika kaldı` : `${s} saat kaldı`; const g = Math.floor(s / 24); return s % 24 && g < 3 ? `${g} gün ${s % 24} saat kaldı` : `${g} gün kaldı`;
}
