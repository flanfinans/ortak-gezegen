/** Sahte skor ekranı penceresi: "Ekrandan oku"yu gerçek skor programı olmadan denemek için (bkz. sahte-skor.ts) */
import { GORUNUM, SAKIN, SahteMac, skorCiz, type Yan, type Zorluk } from './sahte-skor';

const q = new URLSearchParams(location.search), $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T, c = $<HTMLCanvasElement>('ekran'), x = c.getContext('2d')!;
const tohum = Number(q.get('tohum')) || Date.now() % 1e6, r = ((s: number) => () => { s = (s * 48271) % 2147483647; return s / 2147483647; })(tohum || 1), ZOR: Zorluk = { duzelt: 0.15, sonra: 0.07, geri: 0.05, perde: 0.02, hizli: 0, yer: true, patlama: 'yazi', ara: 'perde' };
let mac: SahteMac | null = null, gecen = 0, son = 0, oynuyor = false, hiz = Number(q.get('hiz')) || 1; const bas = (q.get('bas') === '2' ? 1 : 0) as Yan; ($('zor') as HTMLInputElement).checked = q.get('zor') === '1';
/** ?leg=5-3: leg sayısı oradan başlar (ikinci set: skor programı önceki setin leglerini saymayı sürdürür) */ const LEG = (/^(\d+)-(\d+)$/.exec(q.get('leg') ?? '')?.slice(1).map(Number) ?? [0, 0]) as [number, number];
const zorluk = () => (($('zor') as HTMLInputElement).checked ? ZOR : SAKIN), guc = Number(q.get('guc')) || 0, kur = () => { mac = guc ? new SahteMac(r, zorluk(), bas, [guc, guc]) : new SahteMac(r, zorluk(), bas); gecen = 0; mac.ilerle(0); }; kur();
const ciz = () => { const o = devicePixelRatio || 1, h = innerHeight - document.querySelector('footer')!.offsetHeight, w = Math.min(innerWidth, (h * 457) / 990), H = (w * 990) / 457; if (c.width !== Math.round(w * o)) { c.width = Math.round(w * o); c.height = Math.round(H * o); c.style.width = `${w}px`; c.style.height = `${H}px`; } skorCiz(x, c.width, c.height, { ...mac!.d, oyun: [mac!.d.oyun[0] + LEG[0], mac!.d.oyun[1] + LEG[1]] }, { ...GORUNUM, acik: q.get('acik') === '1', yazi: q.get('yazi') ?? GORUNUM.yazi }); };
setInterval(() => { const t = performance.now(); if (oynuyor) { gecen += Math.min(400, t - son) * hiz; mac!.ilerle(gecen); if (mac!.bitti) { oynuyor = false; $('basla').textContent = 'Yeni maç'; } } son = t; ciz(); }, 60);
$('basla').onclick = () => { if (mac!.bitti || !oynuyor && !gecen) kur(); oynuyor = !oynuyor; $('basla').textContent = oynuyor ? 'Duraklat' : 'Sürdür'; };
// 1.6'dan hızlısında sıra, okuyucunun emin olma süresinden önce değişir
$('hiz').onclick = () => { hiz = hiz > 1 ? 1 : 1.6; $('hiz').setAttribute('aria-pressed', String(hiz > 1)); };
/** Sınama betiği gerçek skoru buradan okur */
Object.assign(window, { __sahte: () => ({ d: mac!.d, oyunlar: mac!.oyunlar, bitti: mac!.bitti }), __hiz: (h: number) => { hiz = h; }, __dur: (v: boolean) => { oynuyor = !v; } });
