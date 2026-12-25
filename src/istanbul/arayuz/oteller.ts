/**
 * Semtin binaları: gerçekte bulunan oteller adlarıyla, kalanı kiralık apartman (scripts/istanbul/oteller.mjs üretir; null: apartman).
 * Sıra bina numarasıdır: Ferhat'ınkiler baştan, Volkan'ınkiler sondan sayılır. Kurallarda ikisi de aynı "otel" parselidir: fiyatı ve kirası birdir.
 */
import veri from '../../ortak/istanbul/oteller.json';
import type { Taraf } from '../../ortak/istanbul/kurallar';
import { noTaraf, otelKimin } from './mantik';

export type Binalar = { oteller: string[]; apartman: number };
const ADLAR = veri.oteller as Record<string, (string | null)[]>;
const topla = (l: (string | null)[]): Binalar => { const oteller = l.filter((x): x is string => !!x); return { oteller, apartman: l.length - oteller.length }; };
const hepsi = (semt: string, toplam: number) => Array.from({ length: toplam }, (_, i) => ADLAR[semt]?.[i] ?? null);
export const binalar = (semt: string, f: number, v: number, toplam: number): (Binalar & { kim: Taraf | null })[] => { const l = hepsi(semt, toplam); return ([1, 2, 0] as const).map((k) => ({ kim: noTaraf(k), ...topla(l.filter((_, i) => otelKimin(f, v, toplam, i + 1) === k)) })); };
/** Bu taraf n bina daha alırsa sıradakiler */
export const siradakiler = (semt: string, kim: Taraf, f: number, v: number, toplam: number, n: number): Binalar => { const l = hepsi(semt, toplam), t = toplam - v; return topla(kim === 'ferhat' ? l.slice(f, f + n) : l.slice(Math.max(0, t - n), t).reverse()); };
export const binaSozu = (b: Binalar) => [...b.oteller, ...(b.apartman ? [`${b.apartman} apartman`] : [])].join(' · ');
