/**
 * Canlı kamera: ortak tipler ve ekran düzeninin tek kuralı. Maç ekranı ve seyirci sayfası aynı işlevi kullanır.
 * Yetki burada değil sunucudadır (panelin kamera.py dosyası, yayin/istanbul-8.sql).
 */
import { rakip, type Taraf } from './kurallar';

/** tahta: dart tahtasını görür · oyuncu: atan kişiyi görür */
export type KamRol = 'tahta' | 'oyuncu';
/** iz: sunucunun bu yayına verdiği anlamsız ad */
export type KamYayin = { kim: Taraf; rol: KamRol; iz: string };
/** Bir oyuncunun yayındaki sesi */
export type SesYayin = { kim: Taraf; iz: string };
/** Oyuncunun kendi sesi. var: yayında · cihaz: mikrofonu olan bir cihazı açık · kapali: sessize aldı · tamam: hiç ses gitmediği kesin · calar: karşı oyuncuyu kendi mikrofonunun cihazı çalıyor (yankı orada silinir) */
export type SesBen = { var: boolean; cihaz: boolean; kapali: boolean; tamam: boolean; calar: boolean };
/** Tanıtılmış cihaz. an: eklendiği, son: en son ses verdiği an (ms) */
export type KamCihaz = { id: number; kim: Taraf; rol: KamRol; ad: string; an: number; son: number };
export type KamDurum = { /** iki oyuncu aynı mekânda: tek çift kamera ikisi için de geçerli */ ayni: boolean; l: KamCihaz[]; /** son 31 günde yayın servisinden izleyenlere giden veri (bayt, tahmin) */ kul?: number };
/** 'canli-yaz' yolundan giden kamera işleri. İki oyuncunun yetkisi aynıdır */
export type KamIsleri =
  | { t: 'kam-bak' } | /** izleme bileti (cevapta kod) */ { t: 'kam-bilet' } | /** cihaz ekleme kodu: 15 dakika, tek kullanım (cevapta kod) */ { t: 'kam-ekle'; kim: Taraf; rol: KamRol }
  | { t: 'kam-gorev'; id: number; kim: Taraf; rol: KamRol } | { t: 'kam-kaldir'; id: number } | { t: 'kam-yer'; ayni: boolean };

/** İzleyenin sunucuya sorduğu işler; k: davet kodu ve b: izleyici (seyirci) ya da b: bilet (oyuncu) isteğe sonradan eklenir */
export type KamSoru = { is: 'bak' } | { is: 'baglan'; iz: string } | { is: 'cevap'; o: string; sdp: string } | { is: 'birak'; o: string } | /** görüntü bozuk ya da dondu: kamera kendini onarsın */ { is: 'tazele'; iz: string } | /** yalnız oyuncu: kendi sesini kapatır ya da açar */ { is: 'sessiz'; v: boolean; kim?: Taraf } | /** yalnız oyuncu, yalnız kendi cihazı: ön ya da arka kameraya geçer */ { is: 'cevir'; id: number; yon: 'on' | 'arka' } | /** yalnız oyuncu: son maçın kamera kaydı */ { is: 'ozet' };
/** kod: HTTP durumu (200 iyi) */
export type KamCevap = { kod: number; hata?: string; neden?: string; l?: KamYayin[]; ayni?: boolean; /** yayındaki sesler; oyuncuya kendi sesi verilmez */ s?: SesYayin[]; /** yalnız oyuncuya */ ses?: SesBen; /** yalnız oyuncuya: kendi açık cihazlarından çevrilebilenler ve şu anki tarafları */ c?: { id: number; yon: 'on' | 'arka' }[]; /** kamera sayfasının kökeni */ adres?: string; o?: string; sdp?: string; ice?: { urls: string[]; username?: string; credential?: string }[]; ok?: boolean; /** kamera-ozet.ts; b: maçın başlangıcı */ oz?: { b: number; suren?: boolean; l: unknown } };

export const KAM = {
  /** bir cihaz bu kadar ses vermediyse listede "kapalı" görünür */ sessiz: 45_000,
  /** soru aralığı: yayın varken, yokken, özellik kapalıyken */ canli: 2_000, bos: 5_000, kapali: 60_000,
  /** servisin ücretsiz sınırı (ayda) · uyarı · kameraların durduğu yer. Durdurmayı sunucu yapar (kamera.py) */ hak: 1000e9, uyari: 800e9, dur: 950e9,
  /** görüntü bu kadar gelmezse düzen o kamera yokmuş gibi değişir · bu kadar gelmezse yeniden bağlanılır */ donuk: 3_000, kopuk: 5_000,
  /** kare gelmiyor ya da geldiği hâlde çözülmüyorsa bu kadar sonra kameradan tam kare istenir · aynı kamera için iki istek arası */ takildi: 1_500, tazeleAra: 8_000,
};
/** buyuk: ana görüntü (null ise ekran kamerasız, bugünkü halindedir) · tahta: atanın iki kamerası da akıyorsa tahta kamerası; ok atılınca kısa süre büyük görüntüye geçer (gecis.ts), hiçbir zaman küçük pencerede durmaz */
export type KamDuzen = { buyuk: KamYayin | null; tahta: KamYayin | null };
/** gelen: şu an görüntüsü gerçekten akan kameralar · atan: sırası olan oyuncu */
export function kamDuzen(gelen: readonly KamYayin[], atan: Taraf, ayni = false): KamDuzen {
  const bul = (rol: KamRol) => gelen.find((x) => x.kim === atan && x.rol === rol) ?? (ayni ? gelen.find((x) => x.kim === rakip(atan) && x.rol === rol) : undefined) ?? null;
  const oyuncu = bul('oyuncu'), tahta = bul('tahta');
  return { buyuk: oyuncu ?? tahta, tahta: oyuncu ? tahta : null };
}
const IZ = /^[A-Za-z0-9_-]{16}$/;
/** Sunucudan gelen liste: yalnız bilinen biçim, en çok dört kamera (oyuncu başına bir tahta, bir oyuncu) */
export function yayinListesi(v: unknown): KamYayin[] {
  const l: KamYayin[] = []; if (!Array.isArray(v)) return l;
  for (const x of v as Partial<KamYayin>[]) if (x && (x.kim === 'ferhat' || x.kim === 'volkan') && (x.rol === 'tahta' || x.rol === 'oyuncu') && typeof x.iz === 'string' && IZ.test(x.iz) && !l.some((y) => y.kim === x.kim && y.rol === x.rol)) l.push({ kim: x.kim, rol: x.rol, iz: x.iz });
  return l;
}
/** Yayındaki sesler: oyuncu başına bir */
export function sesListesi(v: unknown): SesYayin[] { const l: SesYayin[] = []; if (Array.isArray(v)) for (const x of v as Partial<SesYayin>[]) if (x && (x.kim === 'ferhat' || x.kim === 'volkan') && typeof x.iz === 'string' && IZ.test(x.iz) && !l.some((y) => y.kim === x.kim)) l.push({ kim: x.kim, iz: x.iz }); return l; }
export const ROL_ADI: Record<KamRol, string> = { oyuncu: 'Oyuncu', tahta: 'Tahta' };
