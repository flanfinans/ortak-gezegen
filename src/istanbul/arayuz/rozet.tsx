/** Rozetler (kendi çizimimiz): hepsi sekiz köşeli çini levha üstünde tek renk siluet ve altın bir ayrıntı; 16 noktada da seçilir. */
import type { ReactNode } from 'react';
import { ROZETLER, type Rozet as RozetDurum, type RozetId } from '../../ortak/istanbul/rozetler';

/** Levha rengi: dart başarısı petrol, düello kızıl kahve, şehir zeytin, makam lacivert */
const LEVHA: Record<RozetId, string> = { 'havai-fisek': '#0f4a55', 'demir-kol': '#0f4a55', 'tek-ok': '#0f4a55', 'buyuk-final': '#0f4a55', 'geri-donus': '#0f4a55', supurge: '#0f4a55', seri: '#0f4a55', 'gozu-kara': '#5b2c22', 'iki-yaka': '#3f4f22', adali: '#3f4f22', surici: '#3f4f22', kartpostal: '#3f4f22', bogaz: '#3f4f22', baskan: '#27316b', 'uc-triple': '#0f4a55', 'uc-double': '#0f4a55', 'big-fish': '#0f4a55' };
const C = 'var(--c)', A = 'var(--a)', L = 'var(--l)', ciz = (d: string, w = 2.4, k = C) => <path d={d} fill="none" stroke={k} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />, dol = (d: string, k = C) => <path d={d} fill={k} />;
const SEKIL: Record<RozetId, ReactNode> = {
  'havai-fisek': <>{ciz('M16 12V6.8M16 20v5.2M12 16H6.8M20 16h5.2')}{ciz('M13 13l-2.4-2.4M19 13l2.4-2.4M13 19l-2.4 2.4M19 19l2.4 2.4', 2.4, A)}<circle cx="16" cy="16" r="2.1" fill={C} /></>,
  'demir-kol': <g transform="rotate(-32 16 16)">{dol('M10 14.6h12v2.8H10z')}{dol('M11 10.8h2.6v10.4H11zM18.4 10.8H21v10.4h-2.6z', A)}{dol('M7.2 9h3.2v14H7.2zM21.6 9h3.2v14h-3.2z')}</g>,
  'tek-ok': <>{ciz('M24.6 7.4 9 23', 1.9)}{ciz('M19.6 12.4l-6 6', 4.4, A)}{dol('M12.4 19.6 7.2 20l-1 4.4 3 .4.4 3 4.4-1 .4-5.2z')}</>,
  'buyuk-final': <>{ciz('M9 7v18.4')}{dol('M10.4 7.6C14 5.8 17.4 10 24.6 7.8v9.8c-7.2 2.2-10.6-2-14.2-.2z')}{dol('M14 7.2l3.6 1v3.4l-3.6-1zM17.6 11.6l3.5.2v3.2l-3.5-.2zM14 13.8l3.6 1v3.1l-3.6-1zM21.1 8.6l3.5-.8v3.4l-3.5.6zM10.4 10.7l3.6-.1v3.2l-3.6.2z', L)}</>,
  'geri-donus': <>{ciz('M22 24.5v-9.2a6 6 0 0 0-12 0v3.4', 3.4)}{dol('M5.4 17.6h9.2L10 24.4z', A)}</>,
  supurge: <>{ciz('M24.4 7 16.2 15.6', 2.8)}{dol('M13.4 12.6l6 6-2 2-6-6z', A)}{dol('M11 15l6 6-3.4 5.2L5.8 18.4z')}{ciz('M9.4 20.4l2.4-2.2M12 23l2.2-2.4', 1.1, L)}</>,
  seri: <>{ciz('M9 25l7-5.4L23 25', 3.2)}{ciz('M9 18.6l7-5.4 7 5.4', 3.2)}{ciz('M9 12.2l7-5.4 7 5.4', 3.2, A)}</>,
  'gozu-kara': <>{dol('M5.6 17.4C9 12.6 12.4 11.4 16 11.4s7 1.2 10.4 6C23 22.2 19.6 23.4 16 23.4s-7-1.2-10.4-6z')}<circle cx="16" cy="17.3" r="4.5" fill={L} /><circle cx="17.6" cy="15.8" r="1.5" fill={A} />{ciz('M8 9.4l7.4 1.2', 2.6, A)}</>,
  'iki-yaka': <>{ciz('M5.8 17c2.6-1.6 4.4-4 5.2-8 1.4 5.6 8.6 5.6 10 0 .8 4 2.6 6.4 5.2 8', 1.8)}{ciz('M11 8v16.4M21 8v16.4', 2.8)}{ciz('M5.6 19.8h20.8', 2.8, A)}</>,
  adali: <>{dol('M6 21.4C9 15.6 13 14.6 16.6 15.4c4 .8 7 3 9.4 6z')}{dol('M15 15.6V9.6l-3.6.8c.8-3 3-4 4.2-4 1.8 0 4.2 1.2 5 4.2L16.8 9.6v6z', A)}{ciz('M6 24.8c2-1.4 3.2-1.4 5 0s3.2 1.4 5 0 3.2-1.4 5 0 3.2 1.4 5 0', 1.7)}</>,
  surici: <>{dol('M6.4 25V9.4h3.4v3h2.8v-3h3v3h.8v-3h3v3h2.8v-3h3.4V25h-6.2v-4a3.4 3.4 0 0 0-6.8 0v4z')}{ciz('M8.6 16.2h14.8', 1.4, L)}<circle cx="16" cy="20.8" r="0" />{dol('M14.2 25v-3.8a1.8 1.8 0 0 1 3.6 0V25z', A)}</>,
  kartpostal: <><rect x="6" y="9" width="20" height="14.4" rx="1.4" fill={C} transform="rotate(-6 16 16)" /><g transform="rotate(-6 16 16)"><path d="M19.4 11h4.6v5.4h-4.6z" fill={A} />{ciz('M9 13.4h7M9 16.6h7M9 19.8h4.6', 1.5, L)}</g></>,
  'uc-triple': <><circle cx="16" cy="16" r="9.6" fill="none" stroke={C} strokeWidth="1.6" /><circle cx="16" cy="16" r="5.4" fill="none" stroke={A} strokeWidth="3" /><circle cx="16" cy="10.6" r="1.9" fill={C} /><circle cx="11.3" cy="18.7" r="1.9" fill={C} /><circle cx="20.7" cy="18.7" r="1.9" fill={C} /></>,
  'uc-double': <><circle cx="16" cy="16" r="9.2" fill="none" stroke={A} strokeWidth="3" /><circle cx="16" cy="16" r="3.4" fill="none" stroke={C} strokeWidth="1.6" /><circle cx="16" cy="6.8" r="1.9" fill={C} /><circle cx="8" cy="20.6" r="1.9" fill={C} /><circle cx="24" cy="20.6" r="1.9" fill={C} /></>,
  'big-fish': <>{dol('M6 15.4c3.4-5 8.6-6.4 13-3.8 1.4.8 2.4 1.8 3.2 2.9l4.4-3.7-.8 5 .8 5-4.4-3.6c-3.6 5-11.6 5.4-16.2-1.8z')}<circle cx="11.2" cy="14.4" r="1.2" fill={L} />{ciz('M15.4 12.8c1.2 1.8 1.2 4 0 5.8', 1.3, L)}{ciz('M6 25c2-1.3 3.2-1.3 5 0s3.2 1.3 5 0 3.2-1.3 5 0 3.2 1.3 5 0', 1.7, A)}</>,
  baskan: <>{ciz('M12.4 13.4V6.6', 1.5)}{dol('M12.4 6.2h6l-1.4 1.9 1.4 1.9h-6z', A)}{dol('M5.6 21.2v-4c0-.9.5-1.5 1.4-1.7l3-.6 2.6-3c.5-.6 1-.9 1.8-.9h5.2c.8 0 1.4.3 1.9.9l2.3 2.8 1.6.4c.7.2 1 .7 1 1.4v4.7z')}{dol('M13 14.8l1.5-1.9h2V14.8zM17.8 12.9h2l1.5 1.9h-3.5z', L)}<circle cx="10.6" cy="21.4" r="2.9" fill={C} stroke={L} strokeWidth="1.3" /><circle cx="21.6" cy="21.4" r="2.9" fill={C} stroke={L} strokeWidth="1.3" /></>,
  bogaz: <>{dol('M5.4 18.6h21.2l-2.4 4.2H8z')}{dol('M8.6 14.8h14v3h-14zM10.8 11.6h9.6v2.5h-9.6z')}{dol('M17 7h3.2v4H17z', A)}{ciz('M6 25.6c2-1.3 3.2-1.3 5 0s3.2 1.3 5 0 3.2-1.3 5 0 3.2 1.3 5 0', 1.6, A)}</>,
};
export const rozetTanim = (id: RozetId) => ROZETLER.find((r) => r.id === id)!;
export const RozetCizim = ({ id, sonuk }: { id: RozetId; sonuk?: boolean }) => (
  <svg className={`ist-rozet${sonuk ? ' is-sonuk' : ''}`} viewBox="0 0 32 32" role="img" aria-label={rozetTanim(id).ad} style={{ '--l': LEVHA[id] } as React.CSSProperties}>
    <g className="levha"><rect x="4.7" y="4.7" width="22.6" height="22.6" rx="2.6" /><rect x="4.7" y="4.7" width="22.6" height="22.6" rx="2.6" transform="rotate(45 16 16)" /></g><g className="sekil">{SEKIL[id]}</g>
  </svg>
);
/** Kazanılmış rozetler, yeniden eskiye */
export const kazanilan = (l: RozetDurum[]) => l.filter((r) => r.zaman).sort((a, b) => (a.zaman! < b.zaman! ? 1 : -1));
export const RozetSirasi = ({ l, cok = 5 }: { l: RozetDurum[]; cok?: number }) => { const k = kazanilan(l); return k.length ? <span className="ist-rozetler">{k.slice(0, cok).map((r) => <span key={r.id} title={`${rozetTanim(r.id).ad}: ${rozetTanim(r.id).ne}`}><RozetCizim id={r.id} /></span>)}{k.length > cok && <small>+{k.length - cok}</small>}</span> : null; };
export function RozetVitrini({ l }: { l: RozetDurum[] }) {
  return <ul className="ist-vitrin">{ROZETLER.map((t) => { const r = l.find((x) => x.id === t.id)!, v = !!r.zaman; return <li key={t.id} className={v ? 'is-var' : ''}><RozetCizim id={t.id} sonuk={!v} /><b>{t.ad}</b><small>{t.ne}</small><em>{v ? new Date(r.zaman!).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul' }) : t.hedef > 1 && r.enIyi > 0 ? `En iyi ${r.enIyi} / ${t.hedef}` : 'Henüz yok'}</em></li>; })}</ul>;
}
/** Başkanlık işareti: zincirli madalyon; adın yanında */
export const Makam = () => <svg className="ist-makam" viewBox="0 0 24 24" role="img" aria-label="İstanbul Belediye Başkanı"><title>İstanbul Belediye Başkanı</title><path d="M5 3.5 9.4 11M19 3.5 14.6 11" /><circle cx="12" cy="15.6" r="5.7" /><path className="k" d="M9.4 17.8v-3l1.3 1 1.3-2 1.3 2 1.3-1v3z" /></svg>;
