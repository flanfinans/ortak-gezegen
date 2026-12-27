/** Değişiklik kaydının sözleri: "Volkan bir setin skorunu değiştirdi · 5-3 yerine 5-4" */
import type { Degisiklik } from '../../ortak/istanbul/ek';
import { adi } from './mantik';

const tl = (v: unknown) => (typeof v === 'number' ? `${v.toLocaleString('tr-TR')} TL` : 'boş');
const an = (v: unknown) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? new Date(v).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' }) : 'boş');
/** Setin adı: başladığı gün ve saat */
const setAdi = (b: number | null) => (b === null ? 'Bir set' : `${new Date(b).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' })} seti`);
const metin = (v: unknown) => (typeof v === 'string' ? v : '');
export function degisiklikYazi(d: Degisiklik): { metin: string; ek: string } {
  const kim = d.kim ? adi(d.kim) : 'Panel dışından biri', e = d.eski ?? {}, y = d.yeni ?? {}, s = setAdi(d.b), seri = typeof y.no === 'number' ? `${y.no}. seri` : 'Bir seri';
  switch (d.tur) {
    case 'mac-sil': return { metin: `${kim} bir seti sildi`, ek: s };
    case 'mac-geri': return { metin: `${kim} silinen seti geri getirdi`, ek: s };
    case 'mac-ekle': return { metin: `${kim} elle bir set ekledi`, ek: s };
    case 'mac-skor': {
      const l: string[] = [], var_ = (k: string) => k in e || k in y;
      if (var_('skor1') || var_('skor2')) l.push(['skor1', 'skor2'].map((k, i) => (var_(k) ? `${i + 1}. oyuncunun skoru ${String(e[k])} yerine ${String(y[k])}` : '')).filter(Boolean).join(', '));
      if (var_('oyun_ucreti')) l.push(`tutar ${tl(e.oyun_ucreti)} yerine ${tl(y.oyun_ucreti)}`);
      if (var_('oyuncu1') || var_('oyuncu2')) l.push('oyuncular değişti'); if (var_('oyunlar') && !l.length) l.push('leg sırası değişti');
      if (var_('baslangic')) l.push(`başlangıç ${an(e.baslangic)} yerine ${an(y.baslangic)}`); if (var_('bitis')) l.push(`bitiş ${an(e.bitis)} yerine ${an(y.bitis)}`); if (var_('seri_id')) l.push('başka seriye taşındı');
      return { metin: `${kim} bitmiş bir setin kaydını değiştirdi`, ek: `${s}: ${l.join(', ') || 'kayıt düzeltildi'}` };
    }
    case 'seri-odendi': return { metin: `${kim} ${seri === 'Bir seri' ? 'bir seriyi' : `${seri}yi`} ${y.odendi ? 'ödendi' : 'ödenmedi'} yaptı`, ek: 'Para kaydı' };
    case 'seri-deger': return { metin: `${kim} ${seri === 'Bir seri' ? 'bir serinin' : `${seri}nin`} set değerini değiştirdi`, ek: `${tl(e.mac_degeri)} yerine ${tl(y.mac_degeri)}` };
    case 'ok-duzelt': return { metin: `${kim} ${Number(y.o) + 1}. leg’i bitiren oku düzeltti`, ek: `${s}: ${String(y.ok)}. ok` };
    case 'mesaj-sil': return { metin: `${kim} bir seyirci mesajını sildi`, ek: metin(e.ad) ? `${metin(e.ad)}: ${metin(e.y)}` : '' };
    case 'eski-ekle': return { metin: `${kim} eski bir sonuç ekledi`, ek: 'Defter' };
    case 'eski-sil': return { metin: `${kim} eski bir sonucu sildi`, ek: 'Defter' };
    case 'eski-odendi': return { metin: `${kim} eski bir sonucun ödeme durumunu değiştirdi`, ek: 'Defter' };
  }
}
