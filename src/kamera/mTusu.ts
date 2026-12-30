/** M tuşu: oyuncunun kendi mikrofonunu tek basışta kapatır, yine basınca açar. Basılı tutmak, yazı alanı ve Cmd/Ctrl/Alt sayılmaz */
const YAZI = 'input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="range"]), textarea, select, [contenteditable]:not([contenteditable="false"])';
export const yaziAlani = (h: EventTarget | null) => !!(h as Element | null)?.closest?.(YAZI);
type Tus = Pick<KeyboardEvent, 'key' | 'repeat' | 'metaKey' | 'ctrlKey' | 'altKey' | 'target'>;
export const mTusu = (e: Tus) => (e.key === 'm' || e.key === 'M') && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && !yaziAlani(e.target);
