/** Ekran kodu sınamada açılabilsin diye boş pencere; köprüden hiçbir şey geçmez */
const g = globalThis as unknown as { window?: unknown }; if (!g.window) { const w: Record<string, unknown> = { addEventListener: () => {}, removeEventListener: () => {} }; w.parent = { postMessage: () => { throw new Error('Sınamada köprü kapalı'); } }; g.window = w; }
export {};
