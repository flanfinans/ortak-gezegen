/** Eklentinin kullandığı Chrome işlevleri; yalnız bunlar (ek paket yok) */
type ChromeSekme = { id?: number; windowId?: number };
type ChromeAlan = { get(k: string | null): Promise<Record<string, unknown>>; set(v: object): Promise<void>; remove(k: string): Promise<void> };
declare const chrome: {
  runtime: { id?: string; sendMessage(m: unknown): Promise<unknown>; onMessage: { addListener(f: (m: never, kim: { id?: string; url?: string; tab?: { id?: number } }, cevap: (v?: unknown) => void) => boolean | void): void }; onMessageExternal: { addListener(f: (m: unknown, kim: { url?: string; origin?: string; id?: string }, cevap: (v?: unknown) => void) => boolean | void): void } };
  storage: { local: ChromeAlan; session: ChromeAlan };
  alarms: { get(ad: string): Promise<unknown>; create(ad: string, v: { periodInMinutes: number }): Promise<void>; clear(ad: string): Promise<boolean>; onAlarm: { addListener(f: (a: { name: string }) => void): void } };
  tabs: { sendMessage(tab: number, m: unknown): Promise<unknown>; update(tab: number, v: { autoDiscardable?: boolean; active?: boolean }): Promise<ChromeSekme | undefined>; create(v: { url: string; active: boolean }): Promise<ChromeSekme>; onRemoved: { addListener(f: (tab: number) => void): void } };
  windows: { update(id: number, v: { focused: boolean }): Promise<unknown>; create(v: { url: string; focused: boolean; state?: 'minimized' }): Promise<unknown> };
};
