/**
 * Bağlantıyı dokunuşun içinde, modülün kendi sayfasında panoya koyar.
 * Panelin panosu (navigator.clipboard) dokunuş çerçevede olduğu için çoğu tarayıcıda reddedilir; bu yol reddedilmez.
 * Tıklama olayında, beklemeden çağrılmalıdır.
 */
export const kopyala = (metin: string): boolean => {
  const k = document.createElement('textarea'), once = document.activeElement as HTMLElement | null;
  k.value = metin; k.readOnly = true; k.setAttribute('aria-hidden', 'true');
  k.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;font-size:16px;user-select:text;-webkit-user-select:text';
  document.body.append(k); k.focus({ preventScroll: true }); k.setSelectionRange(0, metin.length);
  try { return document.execCommand('copy'); } catch { return false; } finally { k.remove(); once?.focus?.({ preventScroll: true }); }
};
/** Paylaşma sonrası ekrana yazılacak cümle */
export const paylasNotu = (yol: string, kopyalandi: boolean): string => yol === 'paylasildi' ? '' : yol === 'secenek' ? (kopyalandi ? 'Bağlantı ayrıca kopyalandı.' : '') : yol === 'kopyalandi' || kopyalandi ? 'Bağlantı kopyalandı. Mesaja yapıştırıp gönderebilirsin.' : 'Bağlantı kopyalanamadı, tekrar dene.';
