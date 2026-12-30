/**
 * "Başlat"tan sonra bu bilgisayarın kamerası: takılı ama tanıtılmamış kamera varsa kodu alıp oyunun içinde kendiliğinden tanıtır, ne durumda olduğunu
 * söyler. Kamerayı seçen, açan ve yayan panelin kendi sayfasıdır (src/kamera-cihaz); oyun yalnız "gerek" cevabına kod verir. Hiçbir adımı maçı bekletmez.
 */
import { useEffect, useRef, useState } from 'react';
import { kopru } from '../../kopru';
import type { KamYerel } from '../../ortak/kopruTipleri';
import type { Taraf } from '../../ortak/istanbul/kurallar';
import type { KamDurum } from '../../ortak/istanbul/kamera';
import { ekIste } from './ekIste';
import { YK, tanitGerek } from './hazirOlus';


/** acik: bu ekran maçta ve oyuncu. null: bu bilgisayarda kamera kendiliğinden aranmıyor (telefon, eski panel) */
export function useYerelKamera(ben: Taraf, acik: boolean): KamYerel | null {
  const [d, setD] = useState<KamYerel | null>(null), benRef = useRef(ben); benRef.current = ben;
  useEffect(() => {
    if (!acik || !kopru.yetenek('kamera') || !kopru.yetenek('kamera-oto')) return; let bitti = false, z = 0, n = 0, son = -Infinity, imza = ''; const t0 = performance.now();
    const tur = async () => {
      try {
        const c = await kopru.istek('kamera-durum', {}), y = JSON.stringify(c); if (bitti) return; if (y !== imza) { imza = y; setD(c); } const rol = tanitGerek(c, n, son, performance.now());
        if (rol) { n++; son = performance.now(); const k = await ekIste({ t: 'kam-ekle', kim: benRef.current, rol }); if (k.kod && !bitti) await kopru.istek('kamera-ac', { kod: k.kod, oto: true }); }
      } catch { /* sonraki turda yeniden: maç beklemez */ } finally { if (!bitti) z = window.setTimeout(() => void tur(), performance.now() - t0 < YK.sikSure ? YK.sik : YK.seyrek); }
    }; void tur(); return () => { bitti = true; clearTimeout(z); };
  }, [acik]);
  return d;
}

/** Tanıtılmış cihazlar (telefon dahil), yalnız hazırlık satırı dururken sorulur. simdi: sunucunun saati */
export function useKamKayit(acik: boolean): { d: KamDurum; simdi: number } | null {
  const [k, setK] = useState<{ d: KamDurum; simdi: number } | null>(null);
  useEffect(() => { if (!acik || !kopru.yetenek('kamera')) return; let bitti = false; const sor = () => void ekIste({ t: 'kam-bak' }).then((c) => { if (!bitti && c.kam) setK({ d: c.kam, simdi: c.simdi }); }).catch(() => null); sor(); const z = setInterval(sor, 5_000), son = setTimeout(() => clearInterval(z), 40_000); return () => { bitti = true; clearInterval(z); clearTimeout(son); }; }, [acik]);
  return k;
}
