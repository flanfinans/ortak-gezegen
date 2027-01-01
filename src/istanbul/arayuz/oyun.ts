/** Oyunun kayıtlarını köprüden okur, kurallarla hesaplar, hamle gönderir. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { kopru } from '../../kopru';
import type { DartMacDTO, DartSeriDTO } from '../../ortak/dart';
import type { IslemVeri } from '../../ortak/kopruTipleri';
import { havaDenetle, type HavaDTO } from '../../ortak/istanbul/hava';
import { hesapla, type Durum, type Girdi, type Taraf } from '../../ortak/istanbul/kurallar';
import { izDinle, okumali } from '../iz';

export type Oyun = {
  hazir: boolean; hata: string; ben: Taraf; durum: Durum; girdi: Girdi; maclar: DartMacDTO[]; seriler: DartSeriDTO[]; hava: HavaDTO | null; /** sunucu saatiyle şimdi, dakikalık */ simdi: number; /** veritabanı düzeni (2: ev seçme, satın alma ve eski sonuç yazılabiliyor) */ s: number;
  yenile: () => Promise<void>;
  hamle: (v: IslemVeri['istanbul-hamle']) => Promise<void>;
};
const BOS: Girdi = { maclar: [], seriler: [], hamleler: [] };
/** "Şimdi" dakikada bir ilerler: ay sonu ve süresi dolan etkiler için yeterli */
const DAKIKA = 60_000;
export function useOyun(aralik = 6000): Oyun {
  const [mac, setMac] = useState<{ maclar: DartMacDTO[]; seriler: DartSeriDTO[] } | null>(null);
  const [ist, setIst] = useState<{ hamleler: Girdi['hamleler']; ben: Taraf; s: number; olaylar: NonNullable<Girdi['olaylar']>; hava: HavaDTO | null } | null>(null), [simdi, setSimdi] = useState(() => Math.floor(Date.now() / DAKIKA) * DAKIKA);
  const [hata, setHata] = useState('');
  const surum = useRef({ d: '', i: '' }), kay = useRef(0), suren = useRef<Promise<void> | null>(null), tekrar = useRef(false), okundu = useRef(-Infinity);
  const yenile = useCallback((): Promise<void> => {
    // Süren bir okuma varsa bitince bir kez daha okunur (yazdıktan sonra eski cevapla kalınmasın)
    if (suren.current) { tekrar.current = true; return suren.current; }
    const oku = async () => {
      do {
        tekrar.current = false;
        try {
          const s = surum.current;
          const [d, i] = await Promise.all([kopru.istek('dart-durum', s.d ? { surum: s.d } : {}), kopru.istek('istanbul-durum', s.i ? { surum: s.i } : {})]);
          s.d = d.surum; s.i = i.surum; okundu.current = Date.now();
          if (!('degismedi' in d)) setMac({ maclar: d.maclar, seriler: d.seriler ?? [] });
          if (!('degismedi' in i) && i.simdi) { kay.current = i.simdi - Date.now(); setSimdi(Math.floor((Date.now() + kay.current) / DAKIKA) * DAKIKA); }
          if (!('degismedi' in i)) setIst({ hamleler: i.hamleler, ben: i.ben, s: i.s ?? 1, olaylar: i.olaylar ?? [], hava: havaDenetle(i.hava) });
          setHata('');
        } catch (e) { setHata((e as Error).message || 'Oyun kayıtları alınamadı.'); }
      } while (tekrar.current);
    };
    suren.current = oku().finally(() => { suren.current = null; });
    return suren.current;
  }, []);
  useEffect(() => {
    void yenile();
    // Kayıt değişince hemen (imza ya da panelin haberi); arada yalnız imza gelmiyorsa ya da emniyet süresi dolduysa okunur
    const birak = kopru.durumDinle(() => void yenile()), birakIz = izDinle(() => void yenile());
    const id = setInterval(() => { if (document.visibilityState === 'visible') void okumali(okundu.current).then((o) => { if (o) void yenile(); }); setSimdi(Math.floor((Date.now() + kay.current) / DAKIKA) * DAKIKA); }, aralik);
    return () => { birak(); birakIz(); clearInterval(id); };
  }, [yenile, aralik]);
  const girdi = useMemo<Girdi>(() => (mac && ist ? { maclar: mac.maclar, seriler: mac.seriler, hamleler: ist.hamleler, olaylar: ist.olaylar, simdi } : BOS), [mac, ist, simdi]);
  const durum = useMemo(() => hesapla(girdi), [girdi]);
  const hamle = useCallback(async (v: IslemVeri['istanbul-hamle']) => { await kopru.istek('istanbul-hamle', v); await yenile(); }, [yenile]);
  return { hazir: !!mac && !!ist, hata, ben: ist?.ben ?? 'ferhat', s: ist?.s ?? 1, durum, girdi, maclar: mac?.maclar ?? [], seriler: mac?.seriler ?? [], hava: ist?.hava ?? null, simdi, yenile, hamle };
}

