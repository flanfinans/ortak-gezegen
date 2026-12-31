/** Biten setin dart kaydına yazılması. Maç ekranı da arkada süren maç da aynı yolu kullanır; aynı set iki kez yazılmaz. */
import { useEffect, useRef, useState } from 'react';
import { kopru } from '../../kopru';
import { an, type Taraf } from '../../ortak/istanbul/kurallar';
import { dokumYap, macKaydi, type MacDurumu } from '../../ortak/istanbul/mac';
import type { Dokum } from '../../ortak/istanbul/dokum';
import type { OrtakIstemci } from './ortak';

/** Set bitince kendiliğinden kayda bu kadar sonra geçer (ms); bu arada son tur geri alınabilir. oteki: öbür panel önce denesin */
export const OTO_KAYIT = { ilk: 15_000, oteki: 21_000, yeniden: 10_000, enCok: 6 };
/** Kayda giden döküm; istanbul-2.sql çalışmadıysa yeni alanlar, istanbul-4.sql çalışmadıysa yaklaşık leg'ler gönderilmez */
export const dokumu = (d: MacDurumu, yeni: boolean, v = 0): Dokum => { const { y, ...k } = dokumYap(d); return !yeni ? { s: k.s, p: k.p, l: k.l } : { ...k, ...(y && v >= 4 ? { y } : {}) }; };
export type KayitHali = { d: 'yok' | 'suruyor' | 'oldu' | 'hata' | 'oteki'; m?: string };
export async function macKaydet(a: { d: MacDurumu; ucret: number; yeni: boolean; ortak: OrtakIstemci | null; dokumsuz?: boolean }): Promise<KayitHali> {
  const k = macKaydi(a.d), o = a.ortak; if (!k) return { d: 'yok' };
  if (o) { const c = await o.yaz({ t: 'kaydet' }); if (!c?.izin) return { d: 'oteki', m: c?.ok ? 'Öbür panel kaydediyor.' : 'Bağlantı yok, yeniden denenecek.' }; // izin tek cihaza verilir
    if (c.mac && c.mac.ba !== a.d.oyunlar[0].baslayan) { void o.yaz({ t: 'kayit-olmadi' }); return { d: 'oteki', m: 'Oyuncular değişti, skor yeniden hesaplanıyor.' }; } } // o arada "Oyuncuları değiştir"e basıldı: elimdeki eski hali yazılmaz
  try {
    const varMi = async () => { const c = await kopru.istek('dart-durum', {}); return !('degismedi' in c) && c.maclar.some((x) => an(x.baslangic) === an(k.baslangic) && x.oyuncu1 === k.oyuncu1); };
    if (!(await varMi())) {
      if (!a.dokumsuz && kopru.yetenek('istanbul')) await kopru.istek('istanbul-hamle', { tur: 'dokum', baslangic: k.baslangic, veri: dokumu(a.d, a.yeni, o?.v) });
      try { await kopru.istek('dart-mac', { ...k, oyunUcreti: a.ucret }); } catch (e) { if (!(await varMi().catch(() => false))) throw e; }
    }
    if (o) void o.yaz({ t: 'kaydedildi' }); return { d: 'oldu' };
  } catch (e) { if (o) void o.yaz({ t: 'kayit-olmadi' }); return { d: 'hata', m: (e as Error).message || 'Kaydedilemedi.' }; }
}
/** Bu panel mi önce dener: puanları yazan, yoksa maçı açan */
export const oncelikli = (o: OrtakIstemci | null, ben: Taraf) => { const m = o?.mac; return !m || (m.yazan ?? m.acan) === ben; };
/** hazir olduğu andan başlayıp 0'a kadar sayar, 0'da f'yi bir kez çağırır; hata kalırsa aralıklarla yeniden dener. Kalan saniye ya da null */
export function useOtoKayit(hazir: boolean, hal: KayitHali['d'], once: boolean, f: () => void): number | null {
  const [kalan, setKalan] = useState<number | null>(null), fRef = useRef(f), deneme = useRef(0); fRef.current = f; if (!hazir) deneme.current = 0;
  const bekler = hazir && (hal === 'yok' || hal === 'oteki' || (hal === 'hata' && deneme.current < OTO_KAYIT.enCok));
  useEffect(() => {
    if (!bekler) { setKalan(null); return; } const ms = hal === 'hata' ? OTO_KAYIT.yeniden : once ? OTO_KAYIT.ilk : OTO_KAYIT.oteki, son = performance.now() + ms, bak = () => { const s = Math.ceil((son - performance.now()) / 1000); setKalan(Math.max(0, s)); if (s <= 0) { clearInterval(z); deneme.current++; fRef.current(); } }, z = setInterval(bak, 250); setKalan(Math.ceil(ms / 1000)); return () => clearInterval(z);
  }, [bekler, hal, once]);
  return kalan;
}
