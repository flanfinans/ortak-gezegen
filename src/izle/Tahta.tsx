/**
 * İzleyicinin gördüğü dart tahtası. Görüntü varsa ekrandan kesilen kare (yalnız çift halkasının içi), yoksa okunan oklarla
 * çizdiğimiz sade tahta. Rakam çemberini her iki durumda da burası yazar. Okunmayan ok için yer uydurulmaz.
 */
import { useEffect, useRef, useState } from 'react';
import type { TahtaEki } from '../ortak/istanbul/izleyici';

const SAYI = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5], ACI = Math.PI / 10;
/** Çift halkasının dış kenarı 100 birim; gerçek tahtanın oranları */
const H = { bull: 3.7, dis: 9.4, uc0: 58.2, uc1: 62.9, c0: 95.3, c1: 100 };
const nokta = (a: number, r: number) => `${(Math.sin(a) * r).toFixed(2)} ${(-Math.cos(a) * r).toFixed(2)}`;
const dilim = (i: number, r0: number, r1: number) => { const a = (i - 0.5) * ACI, b = (i + 0.5) * ACI; return `M${nokta(a, r0)}L${nokta(a, r1)}A${r1} ${r1} 0 0 1 ${nokta(b, r1)}L${nokta(b, r0)}A${r0} ${r0} 0 0 0 ${nokta(a, r0)}Z`; };
export const okDegeri = (o: string) => (o === 'BULL' ? 50 : o[0] === 'T' ? 3 * +o.slice(1) : o[0] === 'D' ? 2 * +o.slice(1) : +o);
const Vurus = ({ o }: { o: string }) => {
  if (o === 'BULL' || o === '25') return <circle r={o === 'BULL' ? H.bull : H.dis} className="vur" />; const n = +o.replace(/\D/g, ''), i = SAYI.indexOf(n);
  return <path className="vur" d={o[0] === 'T' ? dilim(i, H.uc0, H.uc1) : o[0] === 'D' ? dilim(i, H.c0, H.c1) : `${dilim(i, H.dis, H.uc0)}${dilim(i, H.uc1, H.c0)}`} />;
};
const Sade = ({ ok }: { ok: (string | null)[] }) => <g className="sade">{SAYI.map((n, i) => <g key={n} className={i % 2 ? 'a' : 'k'}><path d={dilim(i, H.dis, H.c0)} /><path className="h" d={`${dilim(i, H.uc0, H.uc1)}${dilim(i, H.c0, H.c1)}`} /></g>)}<circle r={H.dis} className="yesil" /><circle r={H.bull} className="kir" />{ok.map((o, i) => o && <Vurus key={i} o={o} />)}</g>;

export function Tahta({ ek, kod, kimlik }: { ek: TahtaEki | null; kod: string; kimlik: string }) {
  const c = useRef<HTMLCanvasElement>(null), [var2, setVar] = useState(false), elde = useRef(0), [yeniden, setYeniden] = useState(0), no = ek?.resim ? ek.no : 0;
  useEffect(() => {
    if (!no) { setVar(false); elde.current = 0; return; } let iptal = false, z = 0;
    void (async () => {
      try {
        const r = await fetch('/izle/tahta', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ k: kod, b: kimlik, no: elde.current }), credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(8000) }); if (r.status === 204) return; if (!r.ok) throw new Error();
        const b = await createImageBitmap(await r.blob()), t = c.current; if (iptal || !t) return; if (t.width !== b.width) { t.width = b.width; t.height = b.height; } t.getContext('2d')!.drawImage(b, 0, 0); b.close(); elde.current = no; setVar(true);
      } catch { if (!iptal) z = window.setTimeout(() => setYeniden((n) => n + 1), 2500); }
    })();
    return () => { iptal = true; clearTimeout(z); };
  }, [no, kod, kimlik, yeniden]);
  if (!ek || (!ek.resim && !ek.ok.length)) return null; const top = ek.ok.reduce((t, o) => t + (o ? okDegeri(o) : 0), 0), tam = ek.ok.every(Boolean);
  return (
    <section className="iz-dart" aria-label="Dart tahtası">
      <div><canvas ref={c} hidden={!ek.resim || !var2} aria-label="Tahtanın son görüntüsü" /><svg viewBox="-122 -122 244 244" aria-hidden="true"><circle r="111" className="cember" />{(!ek.resim || !var2) && <Sade ok={ek.ok} />}{SAYI.map((n, i) => <text key={n} x={Math.sin(i * ACI) * 111} y={-Math.cos(i * ACI) * 111}>{n}</text>)}</svg></div>
      {ek.ok.length > 0 && !ek.ok.some(Boolean) ? <p>{ek.ok.length} ok atıldı</p> : <ol>{[0, 1, 2].map((i) => { const o = ek.ok[i]; return <li key={i} className={o ? '' : 'is-bos'}>{o ? <><b>{o === 'BULL' ? 'Bull' : o}</b>{/^[TD]|B/.test(o) && <span>{okDegeri(o)}</span>}</> : ek.ok.length > i ? <span>okunamadı</span> : <i />}</li>; })}{ek.ok.length > 1 && tam && <li className="is-top"><small>Toplam</small><b>{top}</b></li>}</ol>}
    </section>
  );
}
