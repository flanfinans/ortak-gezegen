/**
 * Autodarts sayfasına zaten gelen canlı maç durumundan bizim kısa skor karemiz. Tarayıcı eklentisi (eklenti/) ve sınamalar kullanır.
 *
 *  - Yalnız OKUR: istek atmaz, bir şey değiştirmez. Girdi, sayfanın WebSocket'inden gelen "autodarts.matches" durumudur.
 *  - Yalnız `sade` içindeki alanlara bakılır; ötekiler (adres, oturum, kamera, e-posta) hiç okunmaz. Okun tahtadaki yeri (x, y) de alınır:
 *    yalnız süren turun okları için, elle girilmiş ya da düzeltilmiş ok dışında. Okun nasıl girildiği sayfanın dışına çıkmaz.
 *  - Autodarts her seferinde maçın bütün halini yollar. İzleyici turları biriktirir: arada okunmayan bir an olursa kalan puandan tamamlar.
 *  - Kare de her seferinde bütün maçı taşır: aynı kare iki kez gelse, arada kare kaybolsa sonuç değişmez.
 * Bu dosya bilerek başka hiçbir dosyaya bağlı değildir (eklenti küçük kalsın).
 */
export type Taraf01 = 0 | 1;
/** k: hesabın kısaltılmış kimliği ("u…"), hesabı yoksa sadeleştirilmiş adı ("a:…"), iki ad da aynıysa o maçtaki yeri ("s:…"). İkisi hiçbir zaman aynı olmaz */
export type OtoKisi = { k: string; ad: string };
/** s: p'deki ilk turu atan · k: ilk turdan önce kalanlar (baştan okunduysa ikisi de 501) · p: turların sayılan puanı, sırayla (patlayan 0)
 *  x: üç triple/double turlar [turun sırası, 't'|'d'] · w: leg'i alan · o: kaçıncı okla (0: bilinmiyor) · g: turları görülmedi, yalnız alan belli */
export type OtoLeg = { s: Taraf01; k: [number, number]; p: number[]; x?: [number, 't' | 'd'][]; w?: Taraf01; o?: 0 | 1 | 2 | 3; g?: 1 };
/** c: süren tur: atan, okları, patladı mı · bit: Autodarts'ta maç bitti
 *  y: okların tahtadaki yeri, binde bir (nokta.ts); bilinmeyen null, hiçbiri bilinmiyorsa yok
 *  f: leg'i bitiren tur; c boşalır, yeni leg başlayana kadar durur. Yalnız gösterilir, hiçbir hesaba girmez */
export type OtoTur = { p: Taraf01; o: string[]; y?: ([number, number] | null)[] };
export type OtoKare = { e: number; am: string; ta: number; kisi: [OtoKisi, OtoKisi]; l: OtoLeg[]; c: (OtoTur & { b?: 1 }) | null; f?: OtoTur; bit?: 1; /** bilgisayar oyuncunun kisi'deki yeri: yalnız "Deneme maçı"nda gösterilir, gerçek maça hiç girmez */ bot?: Taraf01 };
/** Açık maçın skoru neden alınmıyor. bot: bilgisayara karşı · tek: tek kişilik · cok: ikiden fazla kişi · tur: X01 değil · baska: ikimizin hesapları değil */
export type OtoNeden = 'bot' | 'tek' | 'cok' | 'tur' | 'baska';
export const OTO_NEDENLER: readonly OtoNeden[] = ['bot', 'tek', 'cok', 'tur', 'baska'];
/** Eklentinin skor yerine bıraktığı tek söz: kapandi: bu bilgisayarda açık Autodarts sayfası kalmadı */
export type OtoSoz = { e: number; n: OtoNeden | 'kapandi' };
/** Eklentinin sürümü: karenin biçimi ya da eklentinin söyledikleri değişirse artar */
export const EKLENTI_SURUMU = 4;

type Nesne = Record<string, unknown>;
const nesne = (v: unknown): Nesne | null => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Nesne) : null);
const sayi = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const metin = (v: unknown): string | null => (typeof v === 'string' && v ? v : null);
const dizi = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/** Sayfaya gelen bir WebSocket metni bizi ilgilendiriyor mu: yalnız maç durumu. Değilse null (içine bakılmadan bırakılır) */
export function macDurumu(ham: unknown): Nesne | null {
  if (typeof ham !== 'string' || ham.length > 400_000 || !ham.includes('"autodarts.matches"')) return null;
  let v: Nesne | null; try { v = nesne(JSON.parse(ham)); } catch { return null; }
  const d = v && v.channel === 'autodarts.matches' && typeof v.topic === 'string' && v.topic.endsWith('.state') ? nesne(v.data) : null; return d && sade(d);
}
/** Sayfanın kendi açtığı "maçın hali" isteğinin cevabı: canlı kanal ancak ok atılınca haber verir, adlar ve sıra ilk oktan önce buradan görülür */
export function macCevabi(ham: unknown): Nesne | null {
  if (typeof ham !== 'string' || ham.length > 400_000 || !ham.includes('"players"')) return null; let d: Nesne | null; try { d = nesne(JSON.parse(ham)); } catch { return null; }
  return d && metin(d.id) && metin(d.variant) && dizi(d.players).length ? sade(d) : null;
}
const sec = (v: unknown, ...ad: string[]): Nesne | null => { const n = nesne(v); return n && Object.fromEntries(ad.filter((a) => n[a] !== undefined).map((a) => [a, n[a]])); };
/** Okun yeri; elle girilen (manual…), düzeltilen (corrected…) ve boş geçilen (fill…) okta yoktur. Giriş türüne yalnız burada bakılır, taşınmaz */
const yeri = (y: Nesne | null): Nesne => { const k = nesne(y?.coords), a = sayi(k?.x), b = sayi(k?.y); return a === null || b === null || Math.abs(a) > 1.5 || Math.abs(b) > 1.5 || /^(manual|corrected|fill)/i.test(metin(y?.entry) ?? '') ? {} : { coords: { x: a, y: b } }; };
/** Maç durumundan yalnız skora ait alanlar; ötekiler sayfanın dışına hiç çıkmaz */
export function sade(d: Nesne): Nesne {
  return { ...sec(d, 'id', 'variant', 'set', 'leg', 'finished', 'round', 'player', 'turnBusted', 'gameScores', 'gameFinished', 'gameWinner'), settings: sec(d.settings, 'baseScore'), scores: dizi(d.scores).map((x) => sec(x, 'legs', 'sets')),
    players: dizi(d.players).map((x) => { const o = sec(x, 'id', 'name', 'userId', 'cpuPPR'), h = nesne(x), u = h && kendiUser(h); return o && { ...o, name: metin(o.name) ?? metin(nesne(h?.user)?.name) ?? '', user: u ? { id: u } : null }; }), // misafiri ekleyenin hesabı burada elenir, dışarı çıkmaz
    turns: dizi(d.turns).map((x) => { const t = sec(x, 'id', 'playerId', 'round', 'busted'); return t && { ...t, throws: dizi(nesne(x)?.throws).map((y) => ({ segment: sec(nesne(y)?.segment, 'number', 'multiplier', 'name'), ...yeri(nesne(y)) })) }; }) };
}
/** Sayfadaki maç neden bizim değil; bizimse ya da maç bitmişse null. Başlayanı belirleyen kısa bull atışı maç sayılmaz */
export function almaNedeni(d: unknown): Exclude<OtoNeden, 'baska'> | null {
  const m = nesne(d), oy = dizi(m?.players).map(nesne), tur = metin(m?.variant) ?? ''; if (!m || !metin(m.id) || !oy.length || !tur || m.finished === true || /bull/i.test(tur)) return null;
  return !/^x01$/i.test(tur) ? 'tur' : oy.some((o) => botMu(o)) ? (oy.length === 2 ? 'bot' : 'cok') : oy.length === 1 ? 'tek' : oy.length > 2 ? 'cok' : null;
}
/** "T20", "D16", "5", "25", "BULL", "0" (ıska) */
export function okAdi(segment: unknown): string {
  const s = nesne(segment); if (!s) return '0'; const n = sayi(s.number), c = sayi(s.multiplier);
  if (n === 25) return c === 2 ? 'BULL' : c === 0 ? '0' : '25';
  if (n !== null && Number.isInteger(n) && n >= 1 && n <= 20 && c !== null) return c === 3 ? `T${n}` : c === 2 ? `D${n}` : c === 1 ? String(n) : '0';
  const ad = (metin(s.name) ?? '').toUpperCase(), y = /^([STD])([1-9]|1\d|20)$/.exec(ad); return ad === 'BULL' ? 'BULL' : ad === '25' ? '25' : y ? (y[1] === 'S' ? y[2] : y[1] + y[2]) : '0';
}
export const okDegeri = (o: string): number => (o === 'BULL' ? 50 : o[0] === 'T' ? 3 * Number(o.slice(1)) : o[0] === 'D' ? 2 * Number(o.slice(1)) : Number(o));
/** Üç okla atılabilir mi */
const olur = (p: number) => p >= 0 && p <= 180 && ![163, 166, 169, 172, 173, 175, 176, 178, 179].includes(p);
/** Okların yerleri, binde bir; hiçbirinin yeri bilinmiyorsa null */
const yerler = (l: (Nesne | null)[]): OtoTur['y'] | null => { const y = l.map((x): [number, number] | null => { const k = nesne(x?.coords), a = sayi(k?.x), b = sayi(k?.y); return a === null || b === null ? null : [Math.round(a * 1000) + 0, Math.round(b * 1000) + 0]; }); return y.some((x) => x) ? y : null; };
const topla = (o: readonly string[]) => o.reduce((a, x) => a + okDegeri(x), 0);
/** Bilgisayar oyuncunun gücü yazar; insanda boştur ya da 0'dır */
const botMu = (o: Nesne | null | undefined) => (sayi(o?.cpuPPR) ?? 0) > 0;
/** Adın karşılaştırılan hali: büyük küçük harf, Türkçe harf, boşluk ve işaret fark etmez ("Ferhat Şahıs" → "ferhatsahis"). yayin/istanbul-10.sql ile aynı */
export const adSade = (ad: string) => ad.normalize('NFD').replace(/ı/g, 'i').replace(/[A-Z]/g, (h) => h.toLowerCase()).replace(/[^a-z0-9]/g, '');
const adAnahtari = (ad: string) => `a:${(adSade(ad) || ad.toLowerCase()).slice(0, 32)}`, kisa = (id: string) => id.replace(/[^0-9a-zA-Z]/g, '').slice(-12).toLowerCase();
/** Oyuncunun kendi hesabı. Misafirin hesabı yoktur: "user" alanında onu ekleyenin hesabı yazıyorsa o misafirin kimliği sayılmaz */
function kendiUser(v: Nesne): string | null { const u = metin(nesne(v.user)?.id); return metin(v.userId) ?? (u && u !== metin(v.hostId) ? u : null); }
const kisiYap = (v: Nesne): OtoKisi => {
  const id = kendiUser(v), ad = (metin(v.name) ?? metin(nesne(v.user)?.name) ?? '').trim().slice(0, 32); return { ad, k: id && kisa(id) ? `u${kisa(id)}` : adAnahtari(ad) };
};
/** İki oyuncu, birbirinden hep ayırt edilir: aynı hesaptan eklenmişlerse adlarıyla, adları da aynıysa bu maçtaki yerleriyle */
const ikiKisi = (oy: Nesne[], pid: readonly string[]): [OtoKisi, OtoKisi] => {
  const l = [kisiYap(oy[0]), kisiYap(oy[1])] as [OtoKisi, OtoKisi]; if (l[0].k !== l[1].k) return l; const a = l.map((x) => adAnahtari(x.ad)), s = pid.map((x, i) => `s:${kisa(x) || i}`), k = a[0] !== a[1] ? a : s[0] !== s[1] ? s : ['s:0', 's:1'];
  return [{ ad: l[0].ad, k: k[0] }, { ad: l[1].ad, k: k[1] }];
};

type Tur = { id: string; p: Taraf01; puan: number; ok: number; x?: 't' | 'd' };
type IcLeg = { yer: string; set: number; s: Taraf01; k: [number, number]; v: Tur[]; w?: Taraf01; g?: true; /** leg'e başlayan; bilinmiyorsa null */ ilk: Taraf01 | null };
type Suren = { id: string; p: Taraf01; oklar: string[]; yer?: OtoTur['y']; bas: number; patladi: boolean; round: number };
/** Bir maçın durumlarını sırayla alır, elde her an gönderilebilir bir kare tutar */
export class MacIzleyici {
  private am = ''; private ta = 501; private kisi: [OtoKisi, OtoKisi] | null = null; private kimlik: [string, string] = ['', '']; private l: IcLeg[] = []; private cur: Suren | null = null; /** leg'i bitiren tur: yalnız gösterilir */ private biten: OtoTur | null = null; /** süren turun başında kalanlar */ private kal: [number, number] = [501, 501]; private bit = false; /** bilgisayar oyuncu */ private bot: Taraf01 | null = null; /** kalan puan her okla mı düşüyor (false: tur bitince); null: daha görülmedi */ private dus: boolean | null = null; private on: { id: string; yazan: number; atilan: number } | null = null;
  /** botlu: bilgisayara karşı oynanan maç da okunur (yalnız deneme için; o kare bot'u taşır) */
  constructor(sakli?: unknown, private botlu = false) { const s = nesne(sakli); if (s && typeof s.am === 'string') Object.assign(this, structuredClone(s)); }
  /** Sayfa yenilenirse kaldığı yerden sürsün diye saklanacak hali */
  sakla(): unknown { const { am, ta, kisi, kimlik, l, cur, biten, kal, bit, bot, dus, on } = this; return structuredClone({ am, ta, kisi, kimlik, l, cur, biten, kal, bit, bot, dus, on }); }

  /** Yeni durum. Bizi ilgilendiren iki kişilik X01 maçıysa kare, değilse null */
  al(d: unknown): OtoKare | null {
    const m = nesne(d), am = metin(m?.id), oy = dizi(m?.players).map(nesne); if (!m || !am || oy.length !== 2 || !oy[0] || !oy[1] || !/^x01$/i.test(metin(m.variant) ?? '')) return null;
    const bot = oy.findIndex(botMu); if (bot >= 0 && (!this.botlu || oy.every(botMu))) return null; // bilgisayara karşı oynanan maç bizim değil
    if (am.length > 80) return null; const ham = oy.map((o) => metin(o!.id)), kisi = ikiKisi(oy as Nesne[], ham.map((x) => x ?? '')), pid = ham.map((x, i) => x ?? kisi[i].k) as [string, string]; // oyuncu dizisi her leg'de atış sırasına göre yeniden dizilir: yeri değil kimliği tutulur
    if (am !== this.am) { this.am = am; this.ta = sayi(nesne(m.settings)?.baseScore) ?? 501; this.kisi = kisi; this.bot = bot < 0 ? null : (bot as Taraf01); if (this.bot !== null) this.kisi[this.bot] = { ad: this.kisi[this.bot].ad || 'Bot', k: 'a:bot' }; this.kimlik = pid; this.l = []; this.cur = null; this.biten = null; this.kal = [this.ta, this.ta]; this.bit = false; }
    // oyuncuların dizideki yeri değişse de bizdeki yeri değişmez
    let yer = pid.map((x) => this.kimlik.indexOf(x)) as [number, number]; if (yer[0] < 0 || yer[1] < 0) { yer = kisi.map((x) => this.kisi!.findIndex((q) => q.k === x.k)) as [number, number]; if (yer[0] + yer[1] === 1 && yer[0] !== yer[1] && yer[0] >= 0 && yer[1] >= 0) { this.kimlik[yer[0]] = pid[0]; this.kimlik[yer[1]] = pid[1]; } }
    if (yer[0] < 0 || yer[1] < 0 || yer[0] === yer[1]) return this.kare();
    const y01 = (i: number) => yer[i] as Taraf01, sira = sayi(m.player), gs = dizi(m.gameScores).map(sayi); if ((sira !== 0 && sira !== 1) || gs.length < 2 || gs[0] === null || gs[1] === null) return this.kare();
    const kalan: [number, number] = [0, 0]; kalan[yer[0]] = gs[0]; kalan[yer[1]] = gs[1]; const p = y01(sira), o = (1 - p) as Taraf01, set = sayi(m.set) ?? 1, ad = `${set}.${sayi(m.leg) ?? 1}`, round = sayi(m.round) ?? 0;
    // süren turun okları
    const turlar = dizi(m.turns).map(nesne).filter((t): t is Nesne => !!t), t = turlar.find((x) => sayi(x.round) === round && x.playerId === pid[sira]) ?? turlar.find((x) => x.playerId === pid[sira]) ?? (turlar.length === 1 && !metin(turlar[0].playerId) ? turlar[0] : undefined);
    const atislar = dizi(t?.throws).slice(0, 3).map(nesne), oklar = atislar.map((x) => okAdi(x?.segment)), y3 = yerler(atislar), id = metin(t?.id) ?? `${ad}.${round}.${p}`, patladi = m.turnBusted === true || t?.busted === true, kz = sayi(m.gameWinner), bitti = m.gameFinished === true && (kz === 0 || kz === 1), alan = bitti ? y01(kz as number) : null;
    const skor = dizi(m.scores).map((x) => sayi(nesne(x)?.legs)), legler: [number, number] | null = skor.length === 2 && skor[0] !== null && skor[1] !== null ? [0, 0] : null; if (legler) { legler[yer[0]] = skor[0]!; legler[yer[1]] = skor[1]!; }
    this.bit = m.finished === true; this.biten = bitti && alan === p && oklar.length ? { p, o: oklar, ...(y3 ? { y: y3 } : {}) } : null;

    const atilan = topla(oklar), on = this.on; this.on = { id, yazan: kalan[p], atilan }; let leg = this.l.at(-1);
    if (on?.id === id && !patladi && !bitti && atilan > on.atilan) this.dus = kalan[p] === on.yazan ? false : on.yazan - kalan[p] === atilan - on.atilan ? true : this.dus;
    // ilk kez, hem de turun ortasında görülüyor: kalandan okların düşüp düşmediği belli değil, bir sonraki ok beklenir
    if (this.dus === null && atilan && !patladi && !bitti) { const b = leg?.yer === ad ? this.kal[p] : this.ta; if (kalan[p] !== b && kalan[p] + atilan !== b) return this.kare(); }
    if (!leg || leg.yer !== ad) leg = this.yeniLeg(leg, { ad, set, p, round, kalan, atilan, patladi, legler, bitti });
    const hepsi = this.gecmis(turlar, t, yer, pid, p, round, kalan, atilan, patladi); if (hepsi) { leg.v = hepsi.v; leg.s = leg.ilk = hepsi.s; leg.k = [this.ta, this.ta]; this.kal = hepsi.kal; if (this.cur?.id !== id) this.cur = null; delete leg.g; leg.w = undefined; /* biten leg'in son turu aşağıda yeniden eklenir */ }
    const turBas = this.turBasi(kalan[p], atilan, patladi, this.kal[p]), K = this.ikili(p, turBas, kalan[o]);
    if (bitti) { // leg'i bitiren tur; aynı haber tekrar tekrar gelir
      const son = leg.v.at(-1); if (leg.w !== undefined && leg.w === alan) { if (son && son.id === id && oklar.length) son.ok = topla(oklar) === son.puan ? oklar.length : son.ok; return this.kare(); }
      const c = this.cur, bitiren = alan === p && atilan > 1 ? atilan : 0; if (c && c.id !== id) this.kapat(leg, bitiren ? this.ikili(p, bitiren, kalan[o]) : kalan, p, round);
      if (bitiren) { this.duzelt(leg, o, kalan[o], p, bitiren); this.duzelt(leg, p, bitiren, p, bitiren); } const bas = bitiren || this.kal[alan!];
      leg.w = alan!; if (alan === p && bas > 1 && olur(bas)) { if (!leg.v.length) { leg.s = p; leg.k = [...this.kal]; } leg.v.push({ id, p, puan: bas, ok: atilan === bas ? oklar.length : 0, ...ozel(oklar, bas) }); } else leg.g = true; this.cur = null; return this.kare();
    }
    if (leg.w !== undefined) { leg.w = undefined; delete leg.g; } // bitiş geri alındı: leg sürüyor
    // geri alma: eski bir tur yeniden açıldı
    const i = leg.v.findIndex((v) => v.id === id); if (i >= 0) { const k: [number, number] = [...leg.k]; for (const v of leg.v.slice(0, i)) k[v.p] -= v.puan; leg.v.length = i; this.kal = k; this.cur = null; }
    if (this.cur && this.cur.id !== id) { if (this.cur.p === p && this.cur.round === round) this.cur.id = id; else this.kapat(leg, K, p, round); }
    const bas = this.turBasi(kalan[p], atilan, patladi, this.kal[p]);
    // Autodarts önceki bir turu düzelttiyse kalanlar değişir: o oyuncunun son turu düzeltilir
    this.duzelt(leg, o, kalan[o], p, bas); this.duzelt(leg, p, bas, p, bas);
    if (!leg.v.length) { if (this.cur?.p !== p) leg.s = p; leg.k = [...this.kal]; }
    this.cur = { id, p, oklar, ...(y3 ? { yer: y3 } : {}), bas: this.kal[p], patladi: patladi || patlar(this.kal[p], oklar), round };
    return this.kare();
  }

  private ikili(p: Taraf01, x: number, oteki: number): [number, number] { return p ? [oteki, x] : [x, oteki]; }
  /** Turun başındaki kalan: Autodarts'ın kalanı atılan okları düşmüş olabilir de olmayabilir de; hangisi olduğu oklar geldikçe öğrenilir */
  private turBasi(kalan: number, atilan: number, patladi: boolean, bilinen: number) {
    const dolu = kalan + atilan; if (patladi) return kalan === bilinen || dolu === bilinen ? bilinen : kalan <= 1 ? dolu : kalan;
    return this.dus === null ? (kalan === bilinen ? kalan : dolu) : this.dus && dolu <= this.ta ? dolu : kalan;
  }
  /** Durum leg'in bütün turlarını taşıyorsa (hesabı da tutuyorsa) hepsi oradan alınır: kaçan bir şey kalmaz */
  private gecmis(l: Nesne[], suren: Nesne | undefined, yer: [number, number], pid: [string, string], p: Taraf01, round: number, kalan: [number, number], atilan: number, patladi: boolean): { v: Tur[]; s: Taraf01; kal: [number, number] } | null {
    const o = l.filter((x) => x !== suren), ek = o.length - 2 * (round - 1); if (!suren || !o.length || (ek !== 0 && ek !== 1)) return null; const s = (ek ? 1 - p : p) as Taraf01, kal: [number, number] = [this.ta, this.ta], v: Tur[] = [];
    const y = o.map((x) => ({ x, p: yer[pid.indexOf(metin(x.playerId) ?? '')], r: sayi(x.round) ?? 0 })).sort((a, b) => a.r - b.r || (a.p === s ? -1 : 1));
    for (const [i, q] of y.entries()) { const n = ((s + i) % 2) as Taraf01, id = metin(q.x.id); if (q.p !== n || q.r !== Math.floor(i / 2) + 1 || !id) return null; const oklar = dizi(q.x.throws).slice(0, 3).map((z) => okAdi(nesne(z)?.segment)), puan = q.x.busted === true || patlar(kal[n], oklar) ? 0 : topla(oklar); v.push({ id, p: n, puan, ok: oklar.length, ...ozel(oklar, puan) }); kal[n] -= puan; }
    return kal[1 - p] === kalan[1 - p] && (patladi || kal[p] === kalan[p] || kal[p] === kalan[p] + atilan) ? { v, s, kal } : null;
  }
  /** n oyuncusunun tur başı kalanı bizdekinden başkaysa son turu ona göre değişir; olmuyorsa leg buradan yeniden sayılır */
  private duzelt(leg: IcLeg, n: Taraf01, olan: number, p: Taraf01, bas: number) {
    if (this.kal[n] === olan) return; let j = leg.v.length - 1; while (j >= 0 && leg.v[j].p !== n) j--; const v = leg.v[j], np = v ? v.puan + this.kal[n] - olan : -1;
    if (v && j >= leg.v.length - 2 && olur(np)) { v.puan = np; v.ok = 0; delete v.x; this.kal[n] = olan; } else { this.kal[n] = olan; if (n === p) this.kal[p] = bas; this.bastan(leg, p); }
  }
  /** Turlar kopuk: elde kalan puanlardan yeniden başlar */
  private bastan(leg: IcLeg, p: Taraf01) { leg.v = []; leg.s = p; leg.k = [...this.kal]; }
  /** Süren tur kapandı, sıra p'de: puanı kalanların farkından bulunur (arada düzeltilen ok da böylece doğru sayılır) */
  private kapat(leg: IcLeg, kalan: [number, number], p: Taraf01, round: number) {
    const c = this.cur!, o = c.p, q = (1 - o) as Taraf01, fark = round - c.round; this.cur = null; if (o !== p && (fark === 0 || (fark === 1 && leg.ilk === null))) leg.ilk = fark ? p : o;
    // arada kaç tur var: 1 sıradaki tur, 2 öbür oyuncunun bir turu görülmemiş
    const ara = leg.ilk === null ? (o === p && fark === 1 ? 2 : 0) : 2 * fark + (p === leg.ilk ? 0 : 1) - (o === leg.ilk ? 0 : 1), puan = c.bas - kalan[o], onun = this.kal[q] - kalan[q];
    if (ara === 1 && olur(puan)) { this.koy(leg, { id: c.id, p: o, puan, ok: c.oklar.length, ...ozel(c.oklar, puan) }); return; }
    if (ara === 2 && olur(puan) && olur(onun)) { this.koy(leg, { id: c.id, p: o, puan, ok: 0 }); this.koy(leg, { id: `?${c.id}`, p: q, puan: onun, ok: 0 }); return; }
    this.kal = [...kalan]; this.bastan(leg, p);
  }
  private koy(leg: IcLeg, t: Tur) { if (!leg.v.length) { leg.s = t.p; leg.k = [...this.kal]; } leg.v.push(t); this.kal[t.p] -= t.puan; }
  private yeniLeg(eski: IcLeg | undefined, d: { ad: string; set: number; p: Taraf01; round: number; kalan: [number, number]; atilan: number; patladi: boolean; legler: [number, number] | null; bitti: boolean }): IcLeg {
    const c = this.cur; this.cur = null;
    // önceki leg'in bittiği haberi gelmediyse kazananı leg sayısından bulunur
    const say = (): [number, number] => { const n: [number, number] = [0, 0]; for (const x of this.l) if (x.set === d.set && x.w !== undefined) n[x.w]++; return n; };
    const legler = d.legler && d.bitti ? null : d.legler; // bitmiş leg'in haberinde sayı artmış da olabilir, artmamış da
    if (eski && eski.w === undefined) {
      const n = say(), ek = legler && eski.set === d.set ? [legler[0] - n[0], legler[1] - n[1]] : null, w = ek ? (ek[0] === 1 && !ek[1] ? 0 : ek[1] === 1 && !ek[0] ? 1 : null) : c && c.bas - topla(c.oklar) === 0 ? c.p : null;
      // bitiren turun son oku görüldüyse tur bellidir; görülmediyse arada başka turlar da olmuş olabilir
      if (w === null) this.l.pop(); else { eski.w = w; if (c?.p === w && c.bas > 1 && topla(c.oklar) === c.bas) this.koy(eski, { id: c.id, p: w, puan: c.bas, ok: c.oklar.length, ...ozel(c.oklar, c.bas) }); else eski.g = true; }
    }
    // görmediğimiz bir anda leg'in kazananı değişmiş (son ok düzeltilmiş): sayı tutana kadar en sondakiler çevrilir
    if (legler) for (let i = this.l.length - 1; i >= 0; i--) { const x = this.l[i], n = say(); if (x.set !== d.set || x.w === undefined || n[x.w] <= legler[x.w]) continue; x.w = (1 - x.w) as Taraf01; x.v = []; x.g = true; }
    // hiç görülmeyen leg'ler: yalnız kimin aldığı bilinir
    if (legler) { const n = say(); for (const w of [0, 1] as const) for (let i = n[w]; i < legler[w]; i++) this.l.push({ yer: `${d.set}.?${w}${i}`, set: d.set, s: 0, k: [this.ta, this.ta], v: [], w, g: true, ilk: null }); }
    this.kal = [this.ta, this.ta]; const bas = this.turBasi(d.kalan[d.p], d.atilan, d.patladi, this.ta); this.kal = d.p ? [d.kalan[0], bas] : [bas, d.kalan[1]];
    const y: IcLeg = { yer: d.ad, set: d.set, s: d.p, k: [...this.kal], v: [], ilk: d.round === 1 && d.kalan[1 - d.p] === this.ta ? d.p : null }; this.l.push(y); if (this.l.length > 40) this.l.shift(); return y;
  }
  kare(): OtoKare | null {
    if (!this.kisi) return null; const c = this.cur;
    return { e: EKLENTI_SURUMU, am: this.am, ta: this.ta, kisi: this.kisi, c: c ? { p: c.p, o: [...c.oklar], ...(c.yer ? { y: c.yer } : {}), ...(c.patladi ? { b: 1 as const } : {}) } : null, ...(this.biten ? { f: this.biten } : {}), ...(this.bit ? { bit: 1 as const } : {}), ...(this.bot === null ? {} : { bot: this.bot }),
      l: this.l.map((x) => ({ s: x.s, k: [...x.k], p: x.v.map((v) => v.puan), ...((q) => (q.length ? { x: q } : {}))(x.v.flatMap((v, i): [number, 't' | 'd'][] => (v.x ? [[i, v.x]] : []))), ...(x.w !== undefined ? { w: x.w, o: (x.g ? 0 : (x.v.at(-1)?.ok ?? 0)) as 0 | 1 | 2 | 3 } : {}), ...(x.g ? { g: 1 as const } : {}) })) };
  }
}
/** Üç ok da belli ve toplamı tutuyorsa: hepsi triple ya da hepsi double mı */
const ozel = (o: readonly string[], puan: number): { x?: 't' | 'd' } => (o.length !== 3 || topla(o) !== puan ? {} : o.every((x) => x[0] === 'T') ? { x: 't' } : o.every((x) => x[0] === 'D' || x === 'BULL') ? { x: 'd' } : {});
/** Kalan aşıldı, 1 kaldı ya da double ile bitmedi */
export const patlar = (bas: number, oklar: readonly string[]) => { const k = bas - topla(oklar), son = oklar.at(-1); return k < 0 || k === 1 || (k === 0 && !!son && son[0] !== 'D' && son !== 'BULL'); };
