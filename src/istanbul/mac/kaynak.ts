/**
 * Skor kaynakları: hepsi yalnız ortak maç olaylarını (MacOlayi) üretir; ekran skorun nereden geldiğini bilmez.
 *  - elle: olayları tuş takımı ve klavye üretir (CanliMac.tsx); burada iş yok.
 *  - sim: deneme için gerçekçi maç oynatır. Gerçek kayda yazılmaz (yalnız deneme sürümünde örnek veriye).
 *  - ekran: yalnız yedek, Autodarts bağlantısı kapalıyken görünür. Ferhat'ın seçtiği pencerenin görüntüsünü okur. Okuyan panelin kendisidir (ev-sahibi/ekran-oku.ts), buraya yalnız
 *    olay gelir. Panel 'ekran-oku' yeteneğini bildirmezse seçenek görünmez.
 *  - oto-dene: bizim uydurduğumuz sahte otomatik kaynak, yalnız deneme sürümünde.
 *  - autodarts: skor tarayıcı eklentisinden ortak alana gelir, autodarts.ts okur (yalnız ortak maçta). Yazılı izin gelmedi,
 *    riski Ferhat üstlendi (27.12.2026): tek ayarla kapanır, kapalıyken hiçbir şey okunmaz. Bu listede seçilmez.
 */
import { kopru } from '../../kopru';
import { sahteKaynak, type OtoKaynak } from './otomatik';
import { digerNo, macHesapla, simTur, type MacDurumu, type MacOlayi, type No } from '../../ortak/istanbul/mac';

export type KaynakId = 'elle' | 'ekran' | 'sim' | 'oto-dene' | 'autodarts';
export type KaynakBagi = { oku: () => MacDurumu; yay: (o: MacOlayi) => void; /** 1: gerçek tempo */ hiz: () => number; /** sıradaki tur 180 olsun mu (deneme düğmesi) */ zorla: () => boolean; /** ekranda teklif ya da büyük kutlama var: simülatör bekler */ bekle: () => boolean };
export type SkorKaynagi = { id: KaynakId; ad: string; aciklama: string; acik: boolean; basla: (b: KaynakBagi) => () => void; /** otomatik kaynak: olayları iskelet işler */ oto?: () => OtoKaynak; /** panelin bildirmesi gereken yetenek; yoksa seçenek görünmez */ yetenek?: string };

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

const istek = (v: Parameters<typeof kopru.istek<'ekran-oku'>>[1]) => { void kopru.istek('ekran-oku', v).catch(() => null); };
const ekran: SkorKaynagi = {
  id: 'ekran', ad: 'Ekrandan oku', aciklama: 'Yedek yol, bağlantı kapalıyken. Autodarts penceresini seçersin, puanı ekrandan okur.', acik: true, yetenek: 'ekran-oku', basla: () => () => {},
  oto: () => ({ dinle: (f) => kopru.ekranDinle(f), ac: (ref) => istek({ is: 'ac', ref }), ref: (ref, ara) => istek({ is: 'ref', ref, ara }), ayar: () => istek({ is: 'ayar' }), leg: () => istek({ is: 'leg' }), kapat: () => istek({ is: 'kapat' }) }),
};
const otoDene: SkorKaynagi = { id: 'oto-dene', ad: 'Sahte otomatik kaynak', aciklama: 'Bilerek zorluk çıkarır: düzeltilen ok, patlayan tur, çift olay, kopma.', acik: true, yetenek: 'deneme', basla: () => () => {}, oto: () => sahteKaynak() };

const autodarts: SkorKaynagi = { id: 'autodarts', ad: 'Autodarts', aciklama: 'Skor Autodarts bağlantısından gelir.', acik: false, basla: () => () => {} };

export const KAYNAKLAR: SkorKaynagi[] = [elle, ekran, simulator, otoDene, autodarts];
/** Bu panelde görünen seçenekler */
export const gorunenKaynaklar = () => KAYNAKLAR.filter((k) => k.acik).filter((k) => !k.yetenek || kopru.yetenek(k.yetenek));
export const kaynakBul = (id: string) => KAYNAKLAR.find((k) => k.id === id && k.acik) ?? elle;
