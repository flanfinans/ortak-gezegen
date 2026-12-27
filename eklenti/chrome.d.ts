/** Eklentinin kullandığı Chrome işlevleri; yalnız bunlar (ek paket yok) */
type ChromeAlan = { get(k: string | null): Promise<Record<string, unknown>>; set(v: object): Promise<void>; remove(k: string): Promise<void> };
declare const chrome: {
  runtime: { id?: string; sendMessage(m: unknown): Promise<unknown>; onMessage: { addListener(f: (m: never, kim: { id?: string; url?: string; tab?: { id?: number } }, cevap: (v?: unknown) => void) => boolean | void): void } };
  storage: { local: ChromeAlan; session: ChromeAlan };
  alarms: { get(ad: string): Promise<unknown>; create(ad: string, v: { periodInMinutes: number }): Promise<void>; clear(ad: string): Promise<boolean>; onAlarm: { addListener(f: (a: { name: string }) => void): void } };
  tabs: { sendMessage(tab: number, m: unknown): Promise<unknown>; update(tab: number, v: { autoDiscardable: boolean }): Promise<unknown> };
};
