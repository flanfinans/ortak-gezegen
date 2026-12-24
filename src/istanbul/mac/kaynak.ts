/**
 * Skor kaynakları: hepsi yalnız ortak maç olaylarını (MacOlayi) üretir; ekran skorun nereden geldiğini bilmez.
 *  - elle: olayları tuş takımı ve klavye üretir (CanliMac.tsx); burada iş yok.
 *  - sim: deneme için gerçekçi maç oynatır. Gerçek kayda yazılmaz (yalnız deneme sürümünde örnek veriye).
 *  - autodarts: KAPALI. Kullanım şartları yazılı izin olmadan üçüncü taraf yazılımla erişimi yasaklıyor. Bilerek hiçbir
 *    bağlantı kodu yok; izin gelirse yalnız `cevir` doldurulur ve `acik` değişir.
 */
import { digerNo, macHesapla, simTur, type MacDurumu, type MacOlayi, type No } from '../../ortak/istanbul/mac';

export type KaynakId = 'elle' | 'sim' | 'autodarts';
export type KaynakBagi = { oku: () => MacDurumu; yay: (o: MacOlayi) => void; /** 1: gerçek tempo */ hiz: () => number; /** sıradaki tur 180 olsun mu (deneme düğmesi) */ zorla: () => boolean; /** ekranda teklif ya da büyük kutlama var: simülatör bekler */ bekle: () => boolean };
export type SkorKaynagi = { id: KaynakId; ad: string; aciklama: string; acik: boolean; basla: (b: KaynakBagi) => () => void };

const elle: SkorKaynagi = { id: 'elle', ad: 'Elle giriş', aciklama: 'Tur puanını klavyeden ya da tuşlardan yaz.', acik: true, basla: () => () => {} };

const simulator: SkorKaynagi = {
  id: 'sim', ad: 'Simülatör', aciklama: 'Maçı kendi oynatır, yalnız deneme içindir.', acik: true,
  basla(b) {
    let zaman = 0, dur = false; const beceri = [0, 0.36 + Math.random() * 0.1, 0.36 + Math.random() * 0.1];
    const kur = (ms: number, f: () => void) => { zaman = window.setTimeout(() => { if (!dur) f(); }, ms / b.hiz()); };
    const at = () => {
      if (b.bekle()) { zaman = window.setTimeout(() => { if (!dur) at(); }, 200); return; } const d = b.oku(); if (d.kazanan) return;
      if (d.bekleyen) { b.yay({ tur: 'oyun-bitti', zaman: Date.now(), oyuncu: d.bekleyen.oyuncu, ok: (d.bekleyen.enAz + Math.floor(Math.random() * (4 - d.bekleyen.enAz))) as 1 | 2 | 3 }); kur(4200, at); return; }
      const zor = b.zorla() && d.kalan[d.sira] > 181, s = zor ? { oklar: ['T20', 'T20', 'T20'], puan: 180, ok: 0 as const } : simTur(d.kalan[d.sira], beceri[d.sira], Math.random), oyuncu = d.sira;
      b.yay({ tur: 'atis', zaman: Date.now(), oyuncu, puan: s.puan, oklar: s.oklar });
      if (s.ok) { const ok = s.ok; kur(500, () => { b.yay({ tur: 'oyun-bitti', zaman: Date.now(), oyuncu, ok }); kur(4200, at); }); } else kur(s.puan >= 180 ? 6500 : s.puan >= 100 ? 4200 : 2600 + Math.random() * 1200, at);
    };
    kur(1800, at); return () => { dur = true; clearTimeout(zaman); };
  },
};

/**
 * Deneme düğmesi "Maç içi düello": maçı kurala uyan ilk eşitliğe (3-3, geçildiyse 4-4) getirir, teklifi maçın kendi akışı açar.
 * Eşitlik artık mümkün değilse null.
 */
export function esitligeGetir(l: readonly MacOlayi[]): MacOlayi[] | null {
  let d = macHesapla(l); if (!d.basladi || d.kazanan) return null; const y = [...l], hedef = [3, 4].find((h) => d.skor[1] <= h && d.skor[2] <= h && !(d.skor[1] === h && d.skor[2] === h)); if (!hedef) return null;
  const ekle = (o: MacOlayi) => { y.push(o); d = macHesapla(y); };
  if (d.bekleyen) ekle({ tur: 'oyun-bitti', zaman: Date.now(), oyuncu: d.bekleyen.oyuncu, ok: 3 });
  while (d.skor[1] < hedef || d.skor[2] < hedef) {
    const no = d.oyunlar.length, kaz: No = d.skor[1] < hedef && (d.skor[1] <= d.skor[2] || d.skor[2] >= hedef) ? 1 : 2, yen = digerNo(kaz); if (d.skor[1] > hedef || d.skor[2] > hedef) return null;
    while (d.oyunlar.length === no && !d.kazanan) { const k = d.kalan[d.sira], p = d.sira === yen ? (k > 100 ? 41 : 0) : k <= 40 ? k : Math.min(60, k - 40); ekle({ tur: 'atis', zaman: Date.now(), oyuncu: d.sira, puan: p }); if (d.bekleyen) ekle({ tur: 'oyun-bitti', zaman: Date.now(), oyuncu: d.bekleyen.oyuncu, ok: 3 }); if (d.oyunlar[no - 1].turlar.length > 90) return null; }
  }
  return y;
}

/** Boş bağdaştırıcı: gelecekteki kaynağın kaydını ortak olaylara çevirecek yer. Şu an hiçbir şeye bağlanmaz, hiçbir şey çevirmez. */
export const autodartsCevir = (_kayit: unknown): MacOlayi[] => [];
const autodarts: SkorKaynagi = { id: 'autodarts', ad: 'Autodarts', aciklama: 'Autodarts: izin bekleniyor', acik: false, basla: () => { throw new Error('Autodarts: izin bekleniyor.'); } };

export const KAYNAKLAR: SkorKaynagi[] = [elle, simulator, autodarts];
export const kaynakBul = (id: string) => KAYNAKLAR.find((k) => k.id === id && k.acik) ?? elle;
