/** Ortak canlı maçı köprüye bağlar ve yoklar. Panel 'canli' yeteneğini bildirmiyorsa null (maç tek ekrandan girilir). */
import { useEffect, useMemo, useRef, useState } from 'react';
import { kopru } from '../../kopru';
import type { Taraf } from '../../ortak/istanbul/kurallar';
import { izGeldi } from '../iz';
import { OrtakIstemci, type OrtakIstek } from './ortak';

export function useOrtak(ben: Taraf, hazir: boolean): OrtakIstemci | null {
  const [, ciz] = useState(0), benRef = useRef(ben); benRef.current = ben; const acik = kopru.yetenek('canli') && hazir;
  const o = useMemo(() => new OrtakIstemci({ istek: ((ad: 'canli-bak', v: never) => kopru.istek(ad, v)) as unknown as OrtakIstek, cihaz: Array.from(crypto.getRandomValues(new Uint8Array(8)), (x) => (x % 36).toString(36)).join(''), ben: () => benRef.current, saat: Date.now, degisti: () => ciz((n) => n + 1), iz: izGeldi }), []);
  useEffect(() => {
    if (!acik) return; let z = 0, bitti = false, suruyor = false, yine = false;
    const don = async () => { if (suruyor) { yine = true; return; } suruyor = true; clearTimeout(z); const ms = await o.adim(); suruyor = false; if (bitti) return; z = window.setTimeout(() => void don(), yine ? 0 : ms); yine = false; };
    const gorunum = () => { o.arkada = document.visibilityState !== 'visible'; if (!o.arkada) void don(); }; o.uyandir = () => void don(); document.addEventListener('visibilitychange', gorunum); void don();
    return () => { bitti = true; clearTimeout(z); o.uyandir = () => {}; document.removeEventListener('visibilitychange', gorunum); };
  }, [o, acik]);
  return acik ? o : null;
}
