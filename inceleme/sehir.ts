/** Motoru oyun arayüzü olmadan dener: window.S sahne; sehir-cek.mjs ekran görüntüsü ve süre ölçümü alır. */
import { KALITE, Sehir } from '../src/istanbul/motor/sehir';
import type { Zaman } from '../src/istanbul/motor/isik';
const q = new URLSearchParams(location.search), c = document.createElement('canvas'); c.style.cssText = 'width:100vw;height:100vh;display:block;touch-action:none'; document.body.append(c);
const S = new Sehir(c, async (ad) => { const r = await fetch('/varlik/' + ad); if (!r.ok) throw new Error(ad + ' ' + r.status); return r.arrayBuffer(); }, KALITE[(q.get('k') as 'yuksek') ?? 'yuksek']);
const w = window as unknown as Record<string, unknown>; w.S = S; let el = false, son = 0; const sure: number[] = [];
w.elle = (v: boolean) => { el = v; }; w.sureler = () => sure.splice(0);
S.basla().then(() => { if (q.has('ornek')) ornek(); w.hazir = true; const don = (t: number) => { requestAnimationFrame(don); if (el) return; const dt = Math.min(0.1, (t - son) / 1000 || 0.016); sure.push(t - son); son = t; S.kare(dt); }; requestAnimationFrame(don); }).catch((e) => console.error('BAŞLAMADI', e?.stack ?? e));
addEventListener('resize', () => S.hazir && S.boyut());
/** Bir bakışa gidip her şey yüklenene kadar çizer */
w.bekle = async (b: { x: number; z: number; uz: number; az: number; eg: number }, zaman: Zaman = 'gunduz', enCok = 20000) => { el = true; S.zamanKoy(zaman); S.kamera.koy(b); const t0 = performance.now(); let bos = 0; while (performance.now() - t0 < enCok) { S.kare(0.05, 8); await new Promise((r) => setTimeout(r, 4)); if (!S.dolu && S.agac) { if (++bos > 30) break; } else bos = 0; } for (let i = 0; i < 12; i++) S.kare(0.4); const i = S.r.info; return { ms: Math.round(performance.now() - t0), cagri: i.render.calls, ucgen: i.render.triangles, geo: i.memory.geometries, doku: i.memory.textures, ...S.bina.sayac, ayr: S.bina.ucgenAyr, agac: S.agac?.sayac, hata: S.r.getContext().getError() }; };
/** GPU dahil kare süresi: n kareyi art arda çizip piksel okuyarak bekler */
w.olc = (n = 40, don = 0.004) => { const g = S.r.getContext(), px = new Uint8Array(4), l: number[] = []; for (let i = 0; i < n; i++) { S.kamera.hedef.az += don; S.kamera.su.az += don; const t = performance.now(); S.kare(0.016); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); l.push(performance.now() - t); } l.sort((a, b) => a - b); return { orta: +l[n >> 1].toFixed(2), p95: +l[Math.floor(n * 0.95)].toFixed(2), cpu: +S.olcum.cpu.toFixed(2) }; };
function ornek() { const n = S.veri.genel.b.semt.length, s = new Uint8Array(n); for (let i = 0; i < n; i++) s[i] = [0, 1, 2, 0, 1, 2, 1][(i * 5 + 3) % 7]; S.sahiplik(s, (a, k) => (s[a] && (a * 3 + k) % 5 === 0 ? 3 - s[a] : 0)); }
w.ornek = ornek;
