/** Haritadaki semt adları ve küçük sahiplik işaretleri. Uzakta ad + işaret, yaklaşınca sönüp yerini şehre bırakır. React dışında çalışır (her karede konum yazılır). */
import type { Taraf } from '../../ortak/istanbul/kurallar';
import type { Sehir } from '../motor/sehir';
import { SIMGE_YER, YERLER } from './mantik';
type Etiket = { el: HTMLButtonElement; g: number; x: number; y: number; z: number; w: number; simge: boolean; sira: number; ad: string; yazi: HTMLSpanElement; oncelik: number; acik: boolean; sinif: string; px: number; py: number };
export class Etiketler {
  readonly kap = document.createElement('div'); private l: Etiket[] = []; private son = -1e9; private aday: Map<number, { yazi: string; soluk: boolean }> | null = null; private ek = new Set<number>(); private secili = -1; private sahip: Uint8Array = new Uint8Array(YERLER.length); private yapi: Record<string, Taraf> = {}; private yukSon = 0; gizli = false;
  constructor(kok: HTMLElement, readonly S: Sehir, tikla: (semt: number) => void, simgeTikla: (i: number) => void, readonly telefon: boolean) {
    this.kap.className = 'ist-etiketler'; kok.append(this.kap); const parca = document.createDocumentFragment();
    const kur = (ad: string, x: number, z: number, simge: boolean, sira: number, oncelik: number, f: () => void) => { const el = document.createElement('button'); el.type = 'button'; el.tabIndex = -1; el.className = 'ist-et'; const i = document.createElement('i'), s = document.createElement('span'); s.textContent = ad; el.append(i, s); el.addEventListener('click', f); el.addEventListener('wheel', (e) => { e.preventDefault(); this.S.tuval.dispatchEvent(new WheelEvent('wheel', e)); }, { passive: false }); parca.append(el); this.l.push({ el, g: 0, x, y: 0, z, w: 0, simge, sira, ad, yazi: s, oncelik, acik: false, sinif: '', px: 0, py: 0 }); };
    YERLER.forEach((s, i) => kur(s.ad, s.x, s.z, false, i, s.grup * 10, () => tikla(i)));
    SIMGE_YER.forEach((s, i) => kur(s.ad, s.x, s.z, true, i, 12, () => simgeTikla(i)));
    this.kap.append(parca); for (const e of this.l) e.w = e.el.offsetWidth; this.boyaHepsi();
  }
  sahiplik(s: Uint8Array, yapi: Record<string, Taraf> = {}) { this.sahip = s; this.yapi = yapi; this.boyaHepsi(); }
  /** Seçim ekranlarında yalnız seçilebilir semtler öne çıkar; adın yanına fiyat yazılır, parası yetmeyen soluktur */
  adaylar(a: Map<number, { yazi: string; soluk: boolean }> | null) { const once = this.aday; this.aday = a; for (const e of this.l) { if (e.simge || !(a?.has(e.sira) || once?.has(e.sira))) continue; const m = a?.get(e.sira)?.yazi, y = m ? `${e.ad}  ${m}` : e.ad; if (e.yazi.textContent !== y) { e.yazi.textContent = y; e.w = e.el.offsetWidth; e.px = NaN; } } this.boyaHepsi(); this.son = -1e9; }
  /** Düello seçiminde olduğu gibi adı kesin görünsün */
  one(l: number[]) { this.ek = new Set(l); this.son = -1e9; }
  sec(i: number) { this.secili = i; this.boyaHepsi(); this.son = -1e9; }
  private boyaHepsi() { for (const e of this.l) { const a = !e.simge && this.aday?.has(e.sira); e.sinif = `ist-et${e.simge ? ` is-simge${this.yapi[SIMGE_YER[e.sira].id] ? ` s${this.yapi[SIMGE_YER[e.sira].id] === 'ferhat' ? 1 : 2}` : ''}` : ` s${this.sahip[e.sira]}`}${a ? ' is-aday' : ''}${a && this.aday!.get(e.sira)!.soluk ? ' is-soluk' : ''}${!e.simge && e.sira === this.secili ? ' is-secili' : ''}`; e.el.className = e.sinif + (e.acik ? ' is-acik' : ''); } }
  /** Her kare: konum; saniyede birkaç kez: hangileri görünsün */
  guncelle(t: number, yk: number) {
    const S = this.S, uz = S.kamera.su.uz;
    if (t - this.son > 180) { this.son = t; this.yerlestir(uz, yk); }
    for (const e of this.l) { if (!e.acik) continue; const p = S.ekranda(e.x, e.y, e.z); if (!p) { this.ac(e, false); continue; } const X = Math.round((p.x - e.w / 2) * 2) / 2, Y = Math.round((p.y - 26) * 2) / 2; if (X !== e.px || Y !== e.py) { e.px = X; e.py = Y; e.el.style.transform = `translate3d(${X}px,${Y}px,0)`; } }
  }
  private ac(e: Etiket, v: boolean) { if (e.acik === v) return; e.acik = v; e.el.classList.toggle('is-acik', v); }
  private yerlestir(uz: number, yk: number) {
    const S = this.S, W = S.tuval.clientWidth, H = S.tuval.clientHeight, dolu: number[][] = [], l: { e: Etiket; p: { x: number; y: number; u: number }; o: number }[] = []; const yuksek = t2(uz);
    for (const e of this.l) {
      const secili = !e.simge && e.sira === this.secili, aday = !e.simge && !!this.aday?.has(e.sira);
      if (this.gizli || (this.aday && !aday && !secili && !this.ek.has(e.sira)) || (e.simge && (uz > 7000 || uz < 500 || !!this.aday)) || (!e.simge && uz < 620 && !secili)) { this.ac(e, false); continue; }
      e.y = Math.max(0, S.veri.yukseklik(e.x, e.z)) + (e.simge ? 55 : 32) * yuksek; const p = S.ekranda(e.x, e.y, e.z);
      if (!p || p.x < 20 || p.x > W - 20 || p.y < 70 || p.y > H - 20 || p.u > uz * 3.4 + 2500 || (p.u < 380 && !secili)) { this.ac(e, false); continue; }
      l.push({ e, p, o: e.oncelik + (secili ? 1000 : 0) + (aday ? (this.aday!.get(e.sira)!.soluk ? 120 : 200) : 0) + (e.acik ? 14 : 0) + (!e.simge && this.sahip[e.sira] ? 16 : 0) - (p.u / uz) * 9 });
    }
    l.sort((a, b) => b.o - a.o); let n = 0; const en = this.telefon ? 20 : 46;
    for (const { e, p } of l) { const x0 = p.x - e.w / 2 - 5, x1 = p.x + e.w / 2 + 5, y0 = p.y - 29, y1 = p.y + 3; const v = n < en && !dolu.some((d) => x0 < d[2] && x1 > d[0] && y0 < d[3] && y1 > d[1]); if (v) { dolu.push([x0, y0, x1, y1]); n++; } this.ac(e, v); }
    void yk;
  }
  birak() { this.kap.remove(); }
}
const t2 = (uz: number) => 1 + Math.min(3, uz / 9000);
