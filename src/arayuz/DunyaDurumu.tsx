/** İstanbul dünyasının üstündeki canlı bilgi: hangi semt kimde, kimin kaç semti var, ayın başkanı. Oyunun kayıtlarından hesaplanır. */
import { useEffect } from 'react';
import { useOyun } from '../istanbul/arayuz/oyun';
import { YERLER, adi } from '../istanbul/arayuz/mantik';
import type { DunyaYazi } from '../sahne/istanbulDunyasi';

export type DunyaDurum = { sahip: Record<string, 0 | 1 | 2>; yazi: NonNullable<DunyaYazi> };
/** Sahne açıkken yarım dakikada bir ve ortak alandan haber geldikçe yenilenir */
export function DunyaDurumu({ onDurum }: { onDurum: (d: DunyaDurum) => void }) {
  const { hazir, durum } = useOyun(30_000);
  useEffect(() => { if (!hazir) return; const sahip: DunyaDurum['sahip'] = {}, say = { ferhat: 0, volkan: 0 }; for (const y of YERLER) { const k = durum.semtler[y.id]?.sahip ?? null; sahip[y.id] = k === 'ferhat' ? 1 : k === 'volkan' ? 2 : 0; if (k) say[k]++; } onDurum({ sahip, yazi: { ferhat: [adi('ferhat'), say.ferhat], volkan: [adi('volkan'), say.volkan], baskan: durum.baskan ? adi(durum.baskan) : null } }); }, [hazir, durum, onDurum]);
  return null;
}
