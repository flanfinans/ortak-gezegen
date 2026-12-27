/** Maç sesleri: hepsi burada üretilir (hazır kayıt yok). İlk dokunuşta açılır, düğmeyle kapanır. */
type Dugum = AudioNode;
export class Ses {
  acik = true; private c: AudioContext | null = null; private ana!: GainNode; private gurultu!: AudioBuffer;
  /** Tarayıcı sesi ancak bir dokunuştan sonra açar; her dokunuşta çağrılabilir */
  uyandir() {
    if (!this.acik) return;
    if (!this.c) {
      try { this.c = new AudioContext(); } catch { this.acik = false; return; }
      const c = this.c, k = c.createDynamicsCompressor(); this.ana = c.createGain(); this.ana.gain.value = 0.55; this.ana.connect(k); k.connect(c.destination);
      const n = c.sampleRate * 2; this.gurultu = c.createBuffer(1, n, c.sampleRate); const d = this.gurultu.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.c.state === 'suspended') void this.c.resume();
  }
  sec(v: boolean) { this.acik = v; if (v) this.uyandir(); else if (this.c) { this.ana.gain.setTargetAtTime(0, this.c.currentTime, 0.03); } if (v && this.c) this.ana.gain.setTargetAtTime(0.55, this.c.currentTime, 0.03); }
  birak() { void this.c?.close(); this.c = null; }
  private get hazir() { return this.acik && this.c && this.c.state === 'running' ? this.c : null; }
  private zarf(t: number, guc: number, gir: number, cik: number, hedef: Dugum = this.ana) { const g = this.c!.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(guc, t + gir); g.gain.exponentialRampToValueAtTime(0.0001, t + gir + cik); g.connect(hedef); return g; }
  private ton(f: number, t: number, guc: number, gir: number, cik: number, tur: OscillatorType = 'sine', kay = 0, alcak = 0) {
    const c = this.c!, o = c.createOscillator(); o.type = tur; o.frequency.setValueAtTime(f, t); if (kay) o.frequency.exponentialRampToValueAtTime(kay, t + gir + cik * 0.7);
    const g = this.zarf(t, guc, gir, cik); if (alcak) { const s = c.createBiquadFilter(); s.type = 'lowpass'; s.frequency.setValueAtTime(alcak * 0.25, t); s.frequency.linearRampToValueAtTime(alcak, t + gir * 1.5); s.frequency.linearRampToValueAtTime(alcak * 0.3, t + gir + cik); s.Q.value = 0.8; o.connect(s); s.connect(g); } else o.connect(g);
    o.start(t); o.stop(t + gir + cik + 0.05);
  }
  private hisir(t: number, guc: number, gir: number, cik: number, tur: BiquadFilterType, f: number, q = 0.7, kay = 0) { const c = this.c!, n = c.createBufferSource(), s = c.createBiquadFilter(); n.buffer = this.gurultu; n.loop = true; s.type = tur; s.frequency.setValueAtTime(f, t); if (kay) s.frequency.linearRampToValueAtTime(kay, t + gir + cik); s.Q.value = q; n.connect(s); s.connect(this.zarf(t, guc, gir, cik)); n.start(t, Math.random()); n.stop(t + gir + cik + 0.05); }
  /** Salon uğultusu: dalgalı, sözsüz kalabalık */
  private salon(t: number, guc: number, sn: number) { for (const [f, q, g] of [[420, 1.2, 1], [900, 1.6, 0.7], [1700, 1.1, 0.32]]) { this.hisir(t + Math.random() * 0.08, guc * g, sn * 0.22, sn * 0.78, 'bandpass', f, q, f * 1.25); this.hisir(t + sn * 0.2, guc * g * 0.6, sn * 0.2, sn * 0.6, 'bandpass', f * 1.15, q * 2, f * 0.9); } }
  private akor(l: number[], t: number, guc: number, gir: number, cik: number) { for (const f of l) { this.ton(f, t, guc, gir, cik, 'sawtooth', 0, 2600); this.ton(f * 1.004, t, guc * 0.7, gir, cik, 'sawtooth', 0, 2200); } }
  private patla(t: number, guc: number) { this.ton(92, t, guc, 0.004, 0.75, 'sine', 34); this.hisir(t, guc * 0.5, 0.004, 0.5, 'lowpass', 900, 0.5, 160); for (let i = 0; i < 9; i++) this.hisir(t + 0.25 + Math.random() * 0.8, guc * 0.1, 0.002, 0.05, 'highpass', 3800); }
  /** Davet geldi: iki kısa çan */
  davet() { const c = this.hazir; if (!c) return; const t = c.currentTime + 0.03; for (const [f, x] of [[659.25, 0], [987.77, 0.16]]) { this.ton(f, t + x, 0.13, 0.006, 0.7, 'triangle'); this.ton(f * 2, t + x, 0.03, 0.006, 0.4); } }
  private sonBalon = -9; private sonGelen = -9;
  /** Seyirci mesajı: hafif baloncuk. Arka arkaya gelenlerde sesler üst üste binmez; kutlamalardan kısıktır */
  baloncuk() { const c = this.hazir; if (!c || c.currentTime - this.sonBalon < 1.2) return; const t = (this.sonBalon = c.currentTime) + 0.02; this.ton(420, t, 0.045, 0.012, 0.09, 'sine', 760); this.ton(880, t + 0.07, 0.018, 0.008, 0.12, 'sine', 1180); }
  /** Seyirci girdi: kısa, yumuşak iki nota */
  geldi() { const c = this.hazir; if (!c || c.currentTime - this.sonGelen < 4) return; const t = (this.sonGelen = c.currentTime) + 0.02; this.ton(523.25, t, 0.038, 0.05, 0.4, 'sine'); this.ton(783.99, t + 0.13, 0.03, 0.05, 0.55, 'sine'); }
  /** Her tur: tahtaya saplanan ok */
  tur() { const c = this.hazir; if (!c) return; const t = c.currentTime; this.ton(150, t, 0.16, 0.002, 0.07, 'sine', 62); this.hisir(t, 0.09, 0.001, 0.04, 'lowpass', 1400); }
  yuz() { const c = this.hazir; if (!c) return; const t = c.currentTime + 0.03; for (const [f, g] of [[587.33, 0.12], [880, 0.09], [1174.66, 0.045]]) this.ton(f, t, g, 0.008, 1, 'triangle'); this.salon(t, 0.035, 1.3); }
  yuzYirmi() { const c = this.hazir; if (!c) return; const t = c.currentTime + 0.03; [[440, 0], [659.25, 0.1], [880, 0.2], [1318.51, 0.3]].forEach(([f, x]) => this.ton(f, t + x, 0.1, 0.008, 0.9, 'triangle')); this.hisir(t, 0.09, 0.35, 0.8, 'bandpass', 500, 0.7, 2600); this.ton(110, t + 0.05, 0.14, 0.02, 0.6, 'sine', 82); this.salon(t + 0.05, 0.06, 1.7); }
  yuzKirk() { const c = this.hazir; if (!c) return; const t = c.currentTime + 0.03; [[293.66, 440], [349.23, 523.25], [440, 659.25, 880]].forEach((l, i) => this.akor(l, t + i * 0.13, 0.05, 0.02, i === 2 ? 1.1 : 0.22)); this.ton(73, t + 0.26, 0.28, 0.005, 0.7, 'sine', 48); this.salon(t + 0.1, 0.085, 2.1); }
  yuzAltmis() { const c = this.hazir; if (!c) return; const t = c.currentTime + 0.03; [[293.66, 440], [369.99, 554.37], [440, 659.25], [587.33, 739.99, 880, 1174.66]].forEach((l, i) => this.akor(l, t + i * 0.15, 0.052, 0.02, i === 3 ? 1.6 : 0.24)); [0.4, 0.78, 1.05].forEach((x) => this.patla(t + x, 0.2)); this.ton(73, t + 0.45, 0.3, 0.005, 0.9, 'sine', 44); this.salon(t + 0.1, 0.13, 2.8); }
  yuzSeksen() { const c = this.hazir; if (!c) return; const t = c.currentTime + 0.03; this.patla(t, 0.6); this.akor([146.83, 220, 293.66], t + 0.02, 0.055, 0.03, 0.7); this.akor([174.61, 261.63, 349.23], t + 0.62, 0.055, 0.03, 0.6); this.akor([220, 329.63, 440, 587.33, 880], t + 1.15, 0.05, 0.04, 2.6); [0.7, 1.15, 1.6, 2.1, 2.55, 3.1].forEach((x, i) => this.patla(t + x, 0.2 + (i % 2) * 0.12)); this.salon(t + 0.15, 0.2, 4.4); }
  bitis() { const c = this.hazir; if (!c) return; const t = c.currentTime + 0.03; [293.66, 369.99, 440, 587.33, 739.99, 880].forEach((f, i) => this.ton(f, t + i * 0.085, 0.1, 0.008, 0.9, 'triangle')); this.akor([293.66, 440, 587.33], t + 0.52, 0.05, 0.03, 1.5); this.patla(t + 0.5, 0.26); this.salon(t + 0.3, 0.12, 2.8); }
  mac() { const c = this.hazir; if (!c) return; const t = c.currentTime + 0.03; ([[0, [220, 293.66, 440], 0.34], [0.42, [246.94, 329.63, 493.88], 0.34], [0.84, [293.66, 369.99, 587.33], 0.6], [1.6, [220, 329.63, 554.37], 0.34], [2.02, [293.66, 440, 587.33, 739.99, 880], 3]] as [number, number[], number][]).forEach(([a, l, s]) => this.akor(l, t + a, 0.055, 0.03, s)); [0, 0.84, 2.02, 2.7, 3.3].forEach((x) => this.patla(t + x, 0.3)); this.salon(t + 0.1, 0.18, 6); }
  /** Big Fish: derin bir sıçrama, su ve korna */
  balik() { const c = this.hazir; if (!c) return; const t = c.currentTime + 0.03; this.ton(58, t + 0.3, 0.4, 0.2, 0.9, 'sine', 150); this.hisir(t + 0.55, 0.3, 0.02, 1, 'bandpass', 700, 0.5, 2600); this.akor([146.83, 220, 293.66, 440], t + 0.75, 0.05, 0.05, 1.6); this.patla(t + 2.5, 0.5); this.hisir(t + 2.5, 0.42, 0.01, 1.5, 'lowpass', 2400, 0.4, 300); this.akor([174.61, 261.63, 349.23, 523.25, 698.46], t + 2.6, 0.05, 0.04, 2.2); this.salon(t + 0.6, 0.18, 4.2); }
  oyun() { const c = this.hazir; if (!c) return; const t = c.currentTime + 0.02; [440, 587.33, 880].forEach((f, i) => this.ton(f, t + i * 0.09, 0.1, 0.006, 0.6, 'triangle')); this.salon(t, 0.05, 1.4); }
  kart() { const c = this.hazir; if (!c) return; const t = c.currentTime + 0.02; this.hisir(t, 0.16, 0.004, 0.09, 'highpass', 2600); this.hisir(t + 0.12, 0.1, 0.004, 0.06, 'highpass', 3400); [783.99, 1174.66].forEach((f, i) => this.ton(f, t + 0.2 + i * 0.11, 0.08, 0.006, 0.8, 'triangle')); }
  firsat() { const c = this.hazir; if (!c) return; const t = c.currentTime + 0.02; [0, 0.24].forEach((x) => { this.ton(196, t + x, 0.16, 0.01, 0.3, 'triangle'); this.ton(392, t + x, 0.06, 0.01, 0.25, 'sine'); }); }
  tamam() { const c = this.hazir; if (!c) return; const t = c.currentTime + 0.01; this.ton(659.25, t, 0.09, 0.005, 0.18, 'triangle'); this.ton(987.77, t + 0.08, 0.08, 0.005, 0.3, 'triangle'); }
}
