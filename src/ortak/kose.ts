/**
 * Ortak Köşe (3B okyanus gezegeni) · istemci ve sunucunun paylaştığı sabitler ve veri biçimi.
 * Panelin finans verisiyle hiçbir bağı yoktur: yalnızca yapılar (tür, renk, ad, konum) ve telsiz mesajları.
 */

export const ORTAK_TURLER = [
  { id: 'istasyon', ad: 'İstasyon' },
  { id: 'gezegen', ad: 'Gezegen' },
  { id: 'uydu', ad: 'Uydu' },
  { id: 'asteroit', ad: 'Asteroit' },
  { id: 'fener', ad: 'Fener' },
  { id: 'kristal', ad: 'Kristal' },
] as const;
export type OrtakTur = (typeof ORTAK_TURLER)[number]['id'];

export const ORTAK_RENKLER = ['#8b5cff', '#3de0ff', '#ffb347', '#ff5c8a', '#46e38a', '#e8ecff'] as const;
export type OrtakRenk = (typeof ORTAK_RENKLER)[number];

/** Yapılar gezegenin çevresindeki yörünge halkasına kurulur: gezegen yarıçapı cinsinden iç ve dış sınır */
export const HALKA_IC = 1.3;
export const HALKA_DIS = 2.6;

export const YAPI_AD_AZAMI = 24;
export const TELSIZ_AZAMI = 400;
/** Toplam yapı sınırı (sahne hafif kalsın) */
export const YAPI_TOPLAM_AZAMI = 300;
/** Sunucunun döndürdüğü son mesaj sayısı */
export const TELSIZ_LISTE = 150;

export type OrtakYapiDTO = { id: string; tur: OrtakTur; renk: OrtakRenk; ad: string; aci: number; uzaklik: number; kim: string; benim: boolean; zaman: string };
export type OrtakMesajDTO = { id: string; metin: string; kim: string; benim: boolean; zaman: string };
/** gece: yalnızca ortak alan açıkken gelir (kişinin ortak alanda kayıtlı gece/gündüz seçimi) */
/** Yalnızca sahibe: ortak alan bağlı mı, kapalıysa hangi ortam değişkeni (yalnız ADI) eksik */
export type OrtakAlanBilgi = { acik: boolean; eksik?: string[]; tasima?: string };
export type OrtakDurumDTO = { surum: string; yapilar: OrtakYapiDTO[]; mesajlar: OrtakMesajDTO[]; gece?: boolean; ortakAlan?: OrtakAlanBilgi; dartLider?: { ad: string; galibiyet: number } | null } | { surum: string; degismedi: true };

export const turAdi = (t: string) => ORTAK_TURLER.find((x) => x.id === t)?.ad ?? t;
/** Durumun tam hâli (sürüm değişmediğinde gelen kısa cevap hariç) */
export type OrtakDurumTam = Extract<OrtakDurumDTO, { yapilar: unknown }>;
