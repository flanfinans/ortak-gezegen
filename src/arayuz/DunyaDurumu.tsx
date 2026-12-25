/** İstanbul dünyasının üstündeki canlı bilgi: hangi semt kimde, kimin kaç semti var, ayın başkanı. Oyunun kayıtlarından hesaplanır. */
import { useEffect } from 'react';
import { useOyun } from '../istanbul/arayuz/oyun';
import { YAPILAR, YERLER, adi, renkler, tarafNo } from '../istanbul/arayuz/mantik';
import type { DunyaYazi } from '../sahne/istanbulDunyasi';

export type DunyaDurum = { sahip: Record<string, number>; /** sahipli yapılar: harita x, z ve kim (1 Ferhat, 2 Volkan) */ yapi: [number, number, 1 | 2][]; yazi: NonNullable<DunyaYazi> };
/** Sahne açıkken yarım dakikada bir ve ortak alandan haber geldikçe yenilenir */
export function DunyaDurumu({ onDurum }: { onDurum: (d: DunyaDurum) => void }) {
  const { hazir, durum } = useOyun(30_000);
  useEffect(() => { if (!hazir) return; const sahip: DunyaDurum['sahip'] = {}, say = { ferhat: 0, volkan: 0 }; const r = renkler({ f: Uint8Array.from(YERLER, (y) => durum.semtler[y.id].ferhat), v: Uint8Array.from(YERLER, (y) => durum.semtler[y.id].volkan) }); YERLER.forEach((y, i) => { sahip[y.id] = r[i]; if (r[i] === 1) say.ferhat++; if (r[i] === 2) say.volkan++; }); onDurum({ sahip, yapi: YAPILAR.flatMap((q) => { const t = durum.simgeler[q.id]; return t ? [[q.x, q.z, tarafNo(t)] as [number, number, 1 | 2]] : []; }), yazi: { ferhat: [adi('ferhat'), say.ferhat], volkan: [adi('volkan'), say.volkan], baskan: durum.baskan ? adi(durum.baskan) : null } }); }, [hazir, durum, onDurum]);
  return null;
}
