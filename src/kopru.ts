/**
 * Modül tarafı köprü: ev sahibi panelle yalnızca postMessage üzerinden konuşur.
 *
 * Modül yalıtılmış bir çerçevede (sandbox="allow-scripts", ayrı köken) çalışır: panelin sayfasına, çerezlerine ve API'sine
 * erişemez; anahtar ya da şifre görmez. Ortak alandaki veriyi ev sahibi gönderir ("durum"); modülün yazmak istedikleri
 * ("istek") ev sahibinin izin listesindeki işlemlerdir ve ev sahibi bunları kendi sunucusu üzerinden ortak alana iletir.
 * Protokol: KOPRU.md.
 */
import type { DurumDTO, EvBilgi, Islem, IslemCevap, IslemVeri, OtoOlay } from './ortak/kopruTipleri';
import { KOPRU_KANAL, KOPRU_PROTOKOL } from './ortak/kopruTipleri';

type Bekleyen = { coz: (v: unknown) => void; reddet: (e: Error) => void; zaman: ReturnType<typeof setTimeout> };
const bekleyenler = new Map<string, Bekleyen>();
const dinleyiciler = { durum: new Set<(d: DurumDTO) => void>(), baslat: new Set<(e: EvBilgi) => void>(), ekran: new Set<(o: OtoOlay) => void>() };
let sayac = 0;
let sonDurum: DurumDTO | null = null;
let evBilgi: EvBilgi | null = null;

const gonder = (m: Record<string, unknown>) => window.parent.postMessage({ kanal: KOPRU_KANAL, protokol: KOPRU_PROTOKOL, ...m }, '*');

window.addEventListener('message', (e) => {
  if (e.source !== window.parent) return; // yalnızca ev sahibi
  const m = e.data as { kanal?: string; tip?: string; id?: string; ok?: boolean; veri?: unknown; hata?: string; ev?: EvBilgi };
  if (!m || m.kanal !== KOPRU_KANAL) return;
  if (m.tip === 'baslat' && m.ev) { evBilgi = m.ev; for (const f of dinleyiciler.baslat) f(m.ev); }
  else if (m.tip === 'durum') { sonDurum = m.veri as DurumDTO; for (const f of dinleyiciler.durum) f(sonDurum); }
  else if (m.tip === 'ekran-olay') { for (const f of dinleyiciler.ekran) f(m.veri as OtoOlay); }
  else if (m.tip === 'cevap' && m.id) {
    const b = bekleyenler.get(m.id); if (!b) return;
    bekleyenler.delete(m.id); clearTimeout(b.zaman);
    if (m.ok) b.coz(m.veri); else b.reddet(new Error(m.hata || 'İşlem yapılamadı.'));
  }
});

export const kopru = {
  /** Ev sahibine izinli bir işlem gönderir; cevap gelince çözülür (hata metniyle reddedilir) */
  istek<I extends Islem>(islem: I, veri: IslemVeri[I]): Promise<IslemCevap[I]> {
    const id = `i${++sayac}.${Date.now().toString(36)}`;
    return new Promise((coz, reddet) => {
      // Varlık indirmeleri büyük dosya taşır ve sırada bekleyebilir
      const zaman = setTimeout(() => { bekleyenler.delete(id); reddet(new Error('Panel cevap vermedi; tekrar dene.')); }, islem === 'varlik' ? 120_000 : 20_000);
      bekleyenler.set(id, { coz: coz as (v: unknown) => void, reddet, zaman });
      gonder({ tip: 'istek', id, islem, veri });
    });
  },
  /** Ortak alanın son durumu (ev sahibi her değişiklikte gönderir) */
  durumDinle(f: (d: DurumDTO) => void) { dinleyiciler.durum.add(f); if (sonDurum) f(sonDurum); return () => { dinleyiciler.durum.delete(f); }; },
  baslatDinle(f: (e: EvBilgi) => void) { dinleyiciler.baslat.add(f); if (evBilgi) f(evBilgi); return () => { dinleyiciler.baslat.delete(f); }; },
  /** Otomatik skor kaynağının olayları (ekrandan okuma) */
  ekranDinle(f: (o: OtoOlay) => void) { dinleyiciler.ekran.add(f); return () => { dinleyiciler.ekran.delete(f); }; },
  ev: () => evBilgi,
  /** Ev sahibi bu ek yeteneği bildirdi mi ('varlik', 'istanbul'); eski ev sahibi hiçbirini bildirmez */
  yetenek: (ad: string) => !!evBilgi?.yetenekler?.includes(ad),
  /** Modül yüklendi ve çalışıyor (ev sahibi bu sürümü "son çalışan" olarak hatırlar) */
  hazir(surum: string) { gonder({ tip: 'hazir', surum }); },
  /** Yakalanmamış hata (ev sahibi ilk saniyelerdeki hatada önceki sürüme döner) */
  hata(mesaj: string) { gonder({ tip: 'hata', mesaj: String(mesaj).slice(0, 500) }); },
  /** Ortak gezegenden çık (ev sahibi kendi dünyasına döner) */
  kapat() { gonder({ tip: 'kapat' }); },
};

// --- Tarayıcı belleği yerine: ev sahibinin sakladığı küçük değerler (yalıtılmış çerçevede localStorage yoktur) -------------
const yerel = new Map<string, string>();
export const yerelBellek = {
  yukle(d: Record<string, string> | undefined) { yerel.clear(); for (const [k, v] of Object.entries(d ?? {})) yerel.set(k, v); },
  oku: (k: string) => yerel.get(k) ?? null,
  yaz(k: string, v: string | null) {
    if (v === null) yerel.delete(k); else yerel.set(k, v);
    void kopru.istek('yerel-yaz', { anahtar: k, deger: v }).catch(() => null);
  },
};
