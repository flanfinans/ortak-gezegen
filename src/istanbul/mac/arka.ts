/**
 * Maç ekranı kapalıyken süren işler: biten setin kaydı ve seyircilere yayın. Skor okumanın kendisi okuyucu.ts'tedir.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { canliHesap, burada } from '../../ortak/istanbul/canli';
import { ORANLAR, macBasligi, rakip, type Taraf } from '../../ortak/istanbul/kurallar';
import { macHesapla } from '../../ortak/istanbul/mac';
import type { Oyun } from '../arayuz/oyun';
import { legIsleri, yayinLegleri } from './bas';
import { yayinYap, type Izleyiciler } from './Izleyici';
import { macKaydet, oncelikli, useOtoKayit, type KayitHali } from './kayit';
import { ortakOlaylar, type OrtakIstemci } from './ortak';
import type { Okuyucu } from './okuyucu';

const ADLAR: [string, string] = [ORANLAR.oyuncular.ferhat, ORANLAR.oyuncular.volkan];
/** Atılan oklar düşülünce kalan; patlarsa turun başındaki sayı */
export const canliKalan = (kalan: number, t: { tur: number; oklar: (string | null)[] }): { kalan: number; patladi: boolean } => { const k = kalan - t.tur, son = t.oklar.at(-1), patladi = k < 0 || k === 1 || (k === 0 && !!son && !/^(D|BULL)/.test(son)); return { kalan: patladi ? kalan : k, patladi }; };
/** Ana ekrandaki "Süren maç" düğmesinin skoru: süren turun okları düşülmüş haliyle */
export function surenSkor(o: OrtakIstemci, okuyucu: Okuyucu): { skor: [number, number]; kalan: [number, number]; sira: 1 | 2; kazanan: 1 | 2 | null } | null {
  const m = o.mac, e = o.e(), h = m && canliHesap(m.ba, e); if (!m || !h) return null;
  const ok = okuyucu.oturum?.yazar ? okuyucu.oturum.canli : m.ok && m.ok.n === e.length ? { oyuncu: m.ok.kim, tur: m.ok.p, oklar: m.ok.l } : null, k = (n: 1 | 2) => (ok && ok.oyuncu === n && h.sira === n && ok.oklar.length && !h.bekleyen ? canliKalan(h.kalan[n], ok).kalan : h.kalan[n]);
  return { skor: [h.skor[1], h.skor[2]], kalan: [k(1), k(2)], sira: h.sira, kazanan: h.kazanan };
}
export type ArkaKayit = { hal: KayitHali; kalan: number | null; /** beklemeden */ kaydet: () => void };
/** acik: maç ekranı kapalı ya da yalnız izliyor; o zaman biten seti burası kaydeder */
export function useArkaKayit(ortak: OrtakIstemci | null, ben: Taraf, acik: boolean): ArkaKayit {
  const [hal, setHal] = useState<KayitHali>({ d: 'yok' }), halRef = useRef(hal), o = useRef(ortak); o.current = ortak; const koy = (h: KayitHali) => { halRef.current = h; setHal(h); }, m = ortak?.mac ?? null, bitti = !!m && !!ortak?.acik() && m.durum !== 'suruyor';
  useEffect(() => koy({ d: 'yok' }), [m?.id, bitti, acik]); // eslint-disable-line react-hooks/exhaustive-deps
  const kaydet = useCallback(() => {
    const q = o.current, x = q?.mac; if (!q || !x || halRef.current.d === 'suruyor' || halRef.current.d === 'oldu') return; const l = ortakOlaylar(x, q.e(), ADLAR); if (!l) return; const d = macHesapla(l); if (!d.kazanan) return;
    koy({ d: 'suruyor' }); void macKaydet({ d, ucret: x.u, yeni: q.s >= 2 && !!x.m, ortak: q }).then((h) => { if (o.current?.mac?.id === x.id || h.d === 'oldu') koy(h); });
  }, []);
  const kalan = useOtoKayit(acik && bitti, hal.d, oncelikli(ortak, ben), kaydet); return { hal, kalan, kaydet };
}
/** Ana ekrandayken de seyirciler skoru görmeye devam eder */
export function useArkaYayin(ortak: OrtakIstemci | null, oyun: Oyun, iz: Izleyiciler, acik: boolean) {
  const m = acik && iz.var && ortak?.acik() ? ortak.mac : null, var_ = !!m, { dinle, yay } = iz, durum = oyun.durum;
  useEffect(() => { if (!var_) return; dinle(true); return () => dinle(false); }, [var_, dinle]);
  const imza = m ? `${m.id}|${m.surum}` : '', yayin = useMemo(() => { const l = m && ortakOlaylar(m, m.e, ADLAR); if (!m || !l) return null; const d = macHesapla(l), yeni = ortak!.s >= 2 && !!m.m, b = yeni ? macBasligi(durum, new Date(d.baslangic).toISOString()) : null, y = b?.buyuk && d.bas.y === b.buyuk ? b.buyuk : null; return yayinYap(l, durum, { yeni, ...(y ? { y } : {}), l: yayinLegleri(legIsleri(durum, b, d.bas)) }); }, [imza, durum]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (yayin && m) yay(yayin, burada(m, rakip(oyun.ben), ortak!.simdi())); }, [yayin, yay]); // eslint-disable-line react-hooks/exhaustive-deps
}
