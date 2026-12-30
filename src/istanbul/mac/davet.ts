/** Davetler listesinin sözleri ve seçenekleri. Ekrana bağlı değildir; sınanır. */
import { acikMi, canliHesap, type CanliMacDTO, type KapananDavet, type Kapanis } from '../../ortak/istanbul/canli';
import { rakip, type Taraf } from '../../ortak/istanbul/kurallar';

const AD: Record<Taraf, string> = { ferhat: 'Ferhat', volkan: 'Volkan' };
export type DavetSatiri = {
  id: number; acan: Taraf; baslik: string; an: number; skor: [number, number]; durum: string; acik: boolean;
  /** ana düğme */ dugme: 'Katıl' | 'Maça dön' | null; /** çağırana: karşı taraf gördü mü, katıldı mı */ karsi: string; /** atış yokken: çağıran iptal eder, çağrılan "şimdi olmaz" der */ vazgec: 'iptal' | 'olmaz' | null; /** karşı taraf kaydetmeden bitirdi: "Yine de kaydet" denebilir */ kaydet?: true;
};
export const kapanisSozu = (k: Kapanis): string => {
  const ad = k.kim ? AD[k.kim] : '';
  if (k.ne === 'birakildi' && k.kayit !== undefined) return k.kayit ? 'Yarıda bitti, skor kaydedildi' : `Kapandı: ${ad} maçı kaydetmeden bitirdi`;
  return k.ne === 'kaydedildi' ? 'Bitti, kaydedildi' : `Kapandı: ${k.ne === 'iptal' ? `${ad} iptal etti` : k.ne === 'olmaz' ? `${ad} şimdi olmaz dedi` : k.ne === 'bayat' ? '6 saat kimse oynamadı' : `${ad} maçı bitirdi`}`;
};
/** Kapanan maçın ekranda bir kez görünen haberi */
export const kapanisHaberi = (k: Kapanis): string => { const ad = k.kim ? AD[k.kim] : ''; return k.ne === 'iptal' ? `${ad} daveti iptal etti` : k.ne === 'olmaz' ? `${ad} şimdi olmaz dedi` : k.ne === 'bayat' ? 'Davet 6 saat bekledi, kapandı' : k.ne === 'kaydedildi' ? 'Maç kaydedildi' : ad ? `${ad} maçı ${k.kayit === null ? 'kaydetmeden ' : ''}bitirdi${k.kayit ? ', skor kaydedildi' : ''}` : 'Maç bitirildi'; };
/** Çağırana karşı tarafın durumu. Hiç sormayan panel eski sürüm olabilir (kesin bilinemez) */
export function karsiDurumu(m: CanliMacDTO, ben: Taraf, panel: Record<Taraf, number> | null): string {
  const r = rakip(ben), ad = AD[r]; if (m.acan !== ben) return '';
  if (m.gorulme[r] > 0) return `${ad} katıldı`; if (!m.gordu || !panel) return ''; if (m.gordu[r] > 0) return `${ad} gördü, daha katılmadı`;
  return panel[r] > 0 ? `${ad} henüz görmedi` : `${ad} henüz görmedi. Paneli eski olabilir: güncelleyince davet orada da görünür.`;
}
export function davetSatirlari(mac: CanliMacDTO | null, kapanan: KapananDavet[], ben: Taraf, panel: Record<Taraf, number> | null, yeni: boolean, kaydetmeden: KapananDavet[] = []): DavetSatiri[] {
  const l: DavetSatiri[] = [];
  if (mac && acikMi(mac)) {
    const h = canliHesap(mac.ba, mac.e), girdim = mac.gorulme[ben] > 0, atisVar = mac.e.length > 0;
    l.push({ id: mac.id, acan: mac.acan, baslik: mac.acan === ben ? `${AD[rakip(ben)]}’ı çağırdın` : `${AD[mac.acan]} seni çağırdı`, an: mac.b, skor: [h?.skor[1] ?? 0, h?.skor[2] ?? 0], durum: mac.durum !== 'suruyor' ? 'Bitti, kaydedilmedi' : atisVar ? 'Sürüyor' : 'Bekliyor', acik: true, dugme: girdim ? 'Maça dön' : 'Katıl', karsi: karsiDurumu(mac, ben, panel), vazgec: atisVar || mac.durum !== 'suruyor' ? null : mac.acan === ben ? 'iptal' : yeni ? 'olmaz' : null });
  }
  // kaydedilmemiş yarım maç bir gün boyunca listede kalır, son beşin dışına düşse de
  for (const k of [...kapanan, ...kaydetmeden.filter((x) => !kapanan.some((y) => y.id === x.id))]) if (k.id !== mac?.id || !acikMi(mac!)) l.push({ id: k.id, acan: k.acan, baslik: k.acan === ben ? `${AD[rakip(ben)]}’ı çağırdın` : `${AD[k.acan]} seni çağırdı`, an: k.b, skor: k.skor, durum: kapanisSozu(k.kapanis), acik: false, dugme: null, karsi: '', vazgec: null, ...(kaydetmeden.some((x) => x.id === k.id) ? { kaydet: true as const } : {}) });
  return l;
}
/** "az önce", "12 dk önce", "14:05", "dün 23:10" */
export function neZaman(an: number, simdi: number): string {
  const dk = Math.floor((simdi - an) / 60_000); if (dk < 1) return 'az önce'; if (dk < 60) return `${dk} dk önce`; const s = { timeZone: 'Europe/Istanbul' } as const, gun = (t: number) => new Date(t).toLocaleDateString('sv-SE', s);
  return `${gun(an) === gun(simdi) ? '' : 'dün '}${new Date(an).toLocaleTimeString('tr-TR', { ...s, hour: '2-digit', minute: '2-digit' })}`;
}
