/** Canlı maçın izleyicileri: davet (QR, bağlantı, iptal), canlı yayının gönderilmesi, tribün sayısı ve maç sonundaki adlar. */
import { kopyala, paylasNotu } from './kopyala';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { kopru, yerelBellek } from '../../kopru';
import { SEMTLER, type Durum, type Taraf } from '../../ortak/istanbul/kurallar';
import { macPaketle, type MacOlayi, type No } from '../../ortak/istanbul/mac';
import type { Yer } from '../../ortak/istanbul/nokta';
import { davetiyeHazirla, fotograf, hazirGorsel, type Davetiye } from './davetiye';
import { yakinPlan } from '../../ortak/istanbul/izleyici';
import type { Adlar, GorselAd, Izleyen, MesajEki, Sayi, Yayin } from '../../ortak/istanbul/izleyici';
import { qrYolu } from '../../ortak/qr';
import { adi } from '../arayuz/mantik';
import { Isaret } from '../arayuz/parca';

const YEREL = 'ist-davet', ARALIK = 4000;
type Davet = { baglanti: string; kapanir: number; /** görseli eklenebilir */ davetiye?: boolean; final?: boolean; /** ileri tarihli davetiyeden geldi: maç bırakılınca kapanmaz */ plan?: boolean };
export type Izleyiciler = { /** maç başladı: saati gelen ileri tarihli davetiye varsa bu maça bağlanır */ planBagla: () => Promise<boolean>; /** maç bırakıldı */ birakildi: () => void; var: boolean; davet: Davet | null; sayi: Sayi; /** bunlardan 3. leg bitmeden seçmiş olanlar: kazananın şehrine bonusu bunlar getirir */ bonus: Sayi; /** açık davetin izleyenleri (bu panel açmamış olsa da) ve bağlı olduğu maçın başlangıcı */ izleyen: Izleyen | null; b: number | null; /** son mesajlar; eski veritabanında null */ mesaj: MesajEki | null; /** n: o kişiyi sustur · null: bütün mesajları kapat */ mesajAyar: (n: number | null, dur: boolean) => void; /** dart tahtası izleyicilere gidiyor mu; eski veritabanında null */ tahta: { kapali: boolean; var: boolean; resim: boolean } | null; tahtaAyar: (dur: boolean) => void; /** ortak maç ekranı açıkken daveti öbür panel açmış olabilir */ dinle: (v: boolean) => void; adlar: Adlar; mesgul: boolean; not: string; /** bu maçın davetiyesi; hazırlanana kadar null */ gorsel: Davetiye | null; /** final: kazanılınca seriyi bitirecek set · saat: söylenen başlama saati (ms) */ ac: (o: { final: boolean; saat: number | null }) => Promise<void>; /** kaynak görseller değişince davetiye yeniden hazırlanır */ gorselYenile: () => Promise<void>; indir: () => Promise<void>; iptal: () => Promise<void>; paylas: () => Promise<void>; /** rakip: öbür panel de maçta (daveti o açtıysa önce o yollar) */ yay: (y: Yayin, rakip?: boolean | null) => void; /** maç kapandı: davet izleyicide 2 saat daha açık kalır, burada unutulur */ birak: () => void };
const BOS_SAYI: Sayi = { ferhat: 0, volkan: 0 }, BOS_AD: Adlar = { ferhat: [], volkan: [] };

/** İzleyicinin göreceği kayıt: skor, tur puanları, süren turun okları, semtler kimde. Maç değeri ve başka hiçbir bilgi girmez */
export function yayinYap(l: readonly MacOlayi[], durum: Durum, ek: { ev?: string; /** istanbul-2.sql çalışmış */ yeni: boolean; y?: string; l?: Yayin['l']; /** süren turun okları */ tur?: { oyuncu: No; tur: number; oklar: (string | null)[]; yerler?: (Yer | null)[] } | null; /** ortak maçın sürümü */ v?: number }): Yayin | null {
  const p = macPaketle(l, { k: '', u: 0 }); if (!p) return null; const s = SEMTLER.map((x) => { const k = durum.semtler[x.id]; return k?.sahip === 'ferhat' ? 'f' : k?.sahip === 'volkan' ? 'v' : ek.yeni && k?.ferhat && k.volkan ? 'c' : '.'; }).join('');
  return { s: 1, b: p.b, z: Math.max(p.b, p.z), ad: p.ad, ba: p.ba, p: p.p, e: ek.yeni ? p.e : p.e.filter((x) => typeof x === 'number'), sahip: s, ...(ek.yeni && ek.y ? { y: ek.y } : {}), ...(ek.yeni && ek.l?.length ? { l: ek.l } : {}), ...(ek.ev ? { ev: ek.ev } : {}),
    ...(ek.tur?.oklar.length && ek.tur.tur <= 180 ? { ok: { k: ek.tur.oyuncu, l: ek.tur.oklar, p: ek.tur.tur, ...(ek.tur.yerler ? { y: ek.tur.yerler } : {}) } } : {}), ...(ek.v === undefined ? {} : { v: ek.v }) };
}

export function useIzleyiciler(): Izleyiciler {
  const yetenek = kopru.yetenek('izleyici');
  const [davet, setDavet] = useState<Davet | null>(() => { try { const d = JSON.parse(yerelBellek.oku(YEREL) ?? 'null') as Davet | null; return d && d.kapanir > Date.now() && yetenek ? d : null; } catch { return null; } });
  const [sayi, setSayi] = useState(BOS_SAYI), [bonus, setBonus] = useState(BOS_SAYI), [adlar, setAdlar] = useState(BOS_AD), [mesgul, setMesgul] = useState(false), [not, setNot] = useState(''), [izleyen, setIzleyen] = useState<Izleyen | null>(null), [b, setB] = useState<number | null>(null), [mesaj, setMesaj] = useState<MesajEki | null>(null), [tahta, setTahta] = useState<Izleyiciler['tahta']>(null), [gorsel, setGorsel] = useState<Davetiye | null>(null), [dinler, dinle] = useState(false), dinleRef = useRef(false); dinleRef.current = dinler;
  const son = useRef<Yayin | null>(null), yeni = useRef(false), sonra = useRef(0), suren = useRef(false), davetRef = useRef(davet); davetRef.current = davet;
  const sakla = (d: Davet | null) => { davetRef.current = d; setDavet(d); yerelBellek.yaz(YEREL, d ? JSON.stringify(d) : null); if (!d) { bosalt(); setGorsel(null); } };
  const bosalt = () => { setSayi((e) => (e.ferhat + e.volkan ? BOS_SAYI : e)); setBonus((e) => (e.ferhat + e.volkan ? BOS_SAYI : e)); setAdlar((e) => (e.ferhat.length + e.volkan.length ? BOS_AD : e)); setIzleyen(null); setB(null); setMesaj(null); setTahta(null); };
  const gonder = useCallback(async () => {
    if (suren.current || (!davetRef.current && !dinleRef.current)) return; suren.current = true; const d = davetRef.current;
    try { do { const y = yeni.current && (d || performance.now() >= sonra.current) ? son.current : null; if (y) yeni.current = false; const c = await kopru.istek('izleyici-yay', y ? { yayin: y } : {}); if (davetRef.current !== d) break; if (!c.acik) { if (d) { sakla(null); setNot('Davet kapandı.'); } else bosalt(); yeni.current = !!son.current; break; } setIzleyen(c.izleyen ?? null); setMesaj(c.mesaj ?? null); setTahta((e) => (JSON.stringify(e) === JSON.stringify(c.tahta ?? null) ? e : c.tahta ?? null)); setB(c.b ?? null); setSayi((e) => (e.ferhat === c.sayi.ferhat && e.volkan === c.sayi.volkan ? e : c.sayi)); { const n = c.bonus ?? c.sayi; setBonus((e) => (e.ferhat === n.ferhat && e.volkan === n.volkan ? e : n)); } setAdlar((e) => (JSON.stringify(e) === JSON.stringify(c.adlar) ? e : c.adlar)); } while (yeni.current && (d || performance.now() >= sonra.current)); }
    catch { yeni.current = !!son.current; /* bir sonraki turda yeniden denenir */ } finally { suren.current = false; }
  }, []);
  const kalabalik = !!izleyen && !!mesaj && izleyen.bakan + izleyen.kisiler.filter((k) => k.burada).length > 0; // izleyen varken mesajlar geç kalmasın
  useEffect(() => { if (!davet && !dinler) return; void gonder(); const z = setInterval(() => void gonder(), kalabalik ? 2200 : davet ? ARALIK : ARALIK * 1.5); return () => clearInterval(z); }, [davet, dinler, kalabalik, gonder]);
  const mesajAyar = useCallback((n: number | null, dur: boolean) => { void kopru.istek('izleyici-mesaj', { n, dur }).then(() => gonder()).catch((e: Error) => setNot(e.message)); if (n === null) setMesaj((m) => m && { kapali: dur, l: [] }); else setIzleyen((z) => z && { ...z, kisiler: z.kisiler.map((k) => (k.n === n ? { ...k, sus: dur } : k)) }); }, [gonder]);
  const tahtaAyar = useCallback((dur: boolean) => { setTahta((t) => t && { ...t, kapali: dur }); void kopru.istek('izleyici-tahta', { dur }).then(() => gonder()).catch((e: Error) => setNot(e.message)); }, [gonder]);
  const yay = useCallback((y: Yayin, rakip?: boolean | null) => { if (JSON.stringify(y) === JSON.stringify(son.current)) return; son.current = y; yeni.current = true; sonra.current = performance.now() + (rakip ? 4000 : 0); if (davetRef.current || (dinleRef.current && !rakip)) void gonder(); }, [gonder]);
  const is = async (f: () => Promise<void>) => { if (mesgul) return; setMesgul(true); setNot(''); try { await f(); } catch (e) { setNot((e as Error).message || 'Olmadı, tekrar dene.'); } finally { setMesgul(false); } };
  /** Davetiyeyi hazırlar ve bağlantının önizlemesine koyar; olmazsa davet görselsiz çalışır */
  const gorselKoy = async (d: Davet, gonder2: boolean) => { if (!d.davetiye) return; try { const g = await davetiyeHazirla(!!d.final); if (gonder2) { await kopru.istek('izleyici-davetiye', { yatay: g.yatay }); await kopru.istek('izleyici-davetiye', { dikey: g.dikey }); } if (davetRef.current === d) setGorsel(g); } catch (e) { setNot(`Davetiye görseli hazırlanamadı: ${(e as Error).message || 'tekrar dene'}. Bağlantı görselsiz çalışır.`); } };
  useEffect(() => { if (davetRef.current?.davetiye) void gorselKoy(davetRef.current, false); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const planBagla = async () => {
    if (davetRef.current || !yetenek) return false;
    try { const p = yakinPlan(await kopru.istek('plan-liste', {}), Date.now()); if (!p || davetRef.current) return false; const c = await kopru.istek('plan-basla', { id: p.id }); if (!c) return false; const d: Davet = { baglanti: c.baglanti, kapanir: c.kapanir, davetiye: true, final: c.final, plan: true }; yeni.current = !!son.current; setGorsel(null); sakla(d); void gonder(); void gorselKoy(d, false); return true; } catch { return false; /* panel ya da veritabanı eski: plan yok */ }
  };
  const birakildi = () => { const d = davetRef.current; if (!d) return; if (!d.plan) { void iptal(); return; } son.current = null; yeni.current = false; void kopru.istek('plan-beklet', {}).catch(() => null); };
  const ac = (o: { final: boolean; saat: number | null }) => is(async () => { if (await planBagla()) { setNot('Önceden gönderdiğin davetiye bu maça bağlandı.'); return; } const c = await kopru.istek('izleyici-davet', {}), d: Davet = { baglanti: c.baglanti, kapanir: c.kapanir, ...(c.davetiye ? { davetiye: true, final: o.final } : {}) }; yeni.current = !!son.current; setGorsel(null); sakla(d); if (c.davetiye && o.saat) await kopru.istek('izleyici-davetiye', { saat: o.saat }).catch(() => null); await gorselKoy(d, true); });
  const gorselYenile = () => is(async () => { if (davetRef.current) await gorselKoy(davetRef.current, true); });
  const indir = () => is(async () => { if (gorsel) await kopru.istek('davetiye-indir', { veri: gorsel.dikey }); });
  const iptal = () => is(async () => { await kopru.istek('izleyici-kapat', {}); sakla(null); setNot('Davet iptal edildi; bağlantı artık açılmaz.'); });
  const paylas = () => { const d = davetRef.current, k = !!d && kopyala(d.baglanti); return is(async () => { setNot(paylasNotu(await kopru.istek('izleyici-paylas', {}).then((c) => c.yol, () => 'olmadi'), k)); }); };
  const birak = useCallback(() => { son.current = null; yeni.current = false; sakla(null); setNot(''); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return { planBagla, birakildi, var: yetenek, davet, sayi, bonus, izleyen, b, mesaj, mesajAyar, tahta, tahtaAyar, dinle, adlar, mesgul, not, gorsel, ac, gorselYenile, indir, iptal, paylas, yay, birak };
}

export const Qr = ({ metin, ad = 'İzleyici sayfasının QR kodu' }: { metin: string; ad?: string }) => { const q = useMemo(() => qrYolu(metin), [metin]); return <svg className="iz-qr" viewBox={`0 0 ${q.n} ${q.n}`} role="img" aria-label={ad} shapeRendering="crispEdges"><rect width={q.n} height={q.n} fill="#fff" /><path d={q.yol} fill="#0b1118" /></svg>; };
const toplam = (s: Sayi) => s.ferhat + s.volkan;
export const Tribun = ({ sayi }: { sayi: Sayi }) => (toplam(sayi) ? <p className="iz-tribun">{(['ferhat', 'volkan'] as Taraf[]).map((t) => <span key={t}><Isaret kim={t} />{sayi[t]}</span>)}<small>taraftar</small></p> : null);

/** "21:00" → bugünün (geçtiyse yarının) o saati */
function saatten(v: string) { const m = /^(\d\d):(\d\d)$/.exec(v); if (!m) return null; const d = new Date(); d.setHours(+m[1], +m[2], 0, 0); if (d.getTime() < Date.now() - 1_800_000) d.setDate(d.getDate() + 1); return d.getTime() - Date.now() < 17.5 * 3_600_000 ? d.getTime() : null; }
/** Davetiyenin kaynak görselleri: herkes kendi fotoğrafını, ikisi de hazır görselleri değiştirir */
export function GorselAyari({ ben, onDegisti }: { ben: Taraf; onDegisti?: () => void }) {
  const [l, setL] = useState<{ ad: GorselAd; an: number }[] | null>(null), [not, setNot] = useState(''), [mesgul, setMesgul] = useState(false), hazir = l?.filter((g) => g.ad !== 'ferhat' && g.ad !== 'volkan') ?? [], benim = !!l?.some((g) => g.ad === ben);
  const oku = () => { if (!l) void kopru.istek('davetiye-liste', {}).then(setL).catch((e: Error) => setNot(e.message)); };
  const yap = async (f: () => Promise<string>) => { setMesgul(true); setNot(''); try { const n = await f(); setNot(n); onDegisti?.(); } catch (e) { setNot((e as Error).message || 'Olmadı, tekrar dene.'); } finally { setMesgul(false); } }, yaz = async (ad: GorselAd, veri: string | null) => setL(await kopru.istek('davetiye-yaz', { ad, veri }));
  const dosya = (cok: boolean, f: (d: File[]) => Promise<string>, yazi: string) => <label className={`iz-dosya${mesgul ? ' is-kapali' : ''}`}>{yazi}<input type="file" accept="image/*" multiple={cok} disabled={mesgul} onChange={(e) => { const d = [...(e.target.files ?? [])]; e.target.value = ''; if (d.length) void yap(() => f(d)); }} /></label>;
  return (
    <details className="iz-gorseller" onToggle={(e) => { if ((e.target as HTMLDetailsElement).open) oku(); }}><summary>Görselleri değiştir (gerekmez)</summary>
      <p>Hazır görsel varsa o kullanılır. Yoksa iki fotoğrafla çizilir; fotoğraf da yoksa oyuncu işareti konur. Görseller yalnız ortak alanda durur.</p>
      <ul><li><span>Fotoğrafın</span><small>{benim ? 'yüklü' : 'yok'}</small>{dosya(false, async ([d]) => { await yaz(ben, await fotograf(d)); return 'Fotoğrafın değişti.'; }, benim ? 'Değiştir' : 'Yükle')}{benim && <button type="button" disabled={mesgul} onClick={() => void yap(async () => { await yaz(ben, null); return 'Fotoğrafın silindi.'; })}>Sil</button>}</li>
        <li><span>Hazır davetiyeler</span><small>{hazir.length} / 4</small>{dosya(true, async (d) => { for (const x of d.slice(0, 4)) { const g = await hazirGorsel(x); await yaz(g.ad, g.veri); } return 'Hazır görseller yüklendi.'; }, 'Yükle')}{hazir.length > 0 && <button type="button" disabled={mesgul} onClick={() => void yap(async () => { for (const g of hazir) await yaz(g.ad, null); return 'Hazır görseller silindi.'; })}>Sil</button>}</li></ul>
      <p><small>Hazır görseli yatay ve dikey seç; adında “final” geçen, seriyi bitirecek sette kullanılır.</small></p>{not && <p className="iz-not" role="status">{not}</p>}
    </details>
  );
}
/** Davetin içi: hazırlık panelinde ve maç ekranında aynı */
export function IzleyiciDavet({ iz, kilit, tv, final, basladi, ben, s }: { iz: Izleyiciler; kilit?: boolean; /** karekod yalnız televizyonda, aynı odadakiler için */ tv?: boolean; final: boolean; basladi?: boolean; ben: Taraf; /** veritabanı düzeni */ s: number }) {
  const [saat, setSaat] = useState(''); if (!iz.var) return null; const ac = () => void iz.ac({ final, saat: basladi ? null : saatten(saat) });
  if (iz.davet?.davetiye && !tv) return (
    <div className="iz-davet is-davetiye">
      <figure className={iz.gorsel ? '' : 'is-bekler'}>{iz.gorsel ? <img src={`data:image/jpeg;base64,${iz.gorsel.yatay}`} alt={`Davetiye: İstanbul Dart Şampiyonası${iz.davet.final ? ', Final Maçı' : ''}`} /> : <span>Davetiye hazırlanıyor</span>}</figure>
      <p>Bağlantıyı gönder; davetiyeye dokunan, kayıt olmadan bu maçı izler. Bağlantı maçtan 2 saat sonra kapanır.</p>
      <p className="iz-dugmeler"><button type="button" disabled={iz.mesgul} onClick={() => void iz.paylas()}>Bağlantıyı paylaş</button><button type="button" disabled={iz.mesgul || !iz.gorsel} onClick={() => void iz.indir()}>Görseli indir</button><button type="button" className="is-iptal" disabled={iz.mesgul} onClick={() => void iz.iptal()}>Daveti iptal et</button></p>
      <p><small>Dikey görsel Instagram hikâyesi içindir. Aynı odadakiler için karekod televizyon modunda çıkar.</small></p>
      {iz.not && <p className="iz-not" role="status">{iz.not}</p>}<GorselAyari ben={ben} onDegisti={() => void iz.gorselYenile()} />
    </div>
  );
  return (
    <div className="iz-davet">
      {iz.davet ? <><Qr metin={iz.davet.baglanti.replace(/\?d=[^#]*/, '')} /><div><p>Telefon kamerasıyla okutan, kayıt olmadan bu maçı izler. Bağlantı maçtan 2 saat sonra kapanır.</p>{toplam(iz.sayi) ? <Tribun sayi={iz.sayi} /> : <p><small>Henüz taraf seçen yok.</small></p>}<p className="iz-dugmeler"><button type="button" disabled={iz.mesgul} onClick={() => void iz.paylas()}>Bağlantıyı paylaş</button><button type="button" className="is-iptal" disabled={iz.mesgul} onClick={() => void iz.iptal()}>Daveti iptal et</button></p></div></>
        : <div><p>{kilit ? '3. leg bitti: yeni gelen izler, yazar ve taraf seçer; yalnız bonus getirmez.' : 'Arkadaşların telefondan izler, yazar ve taraf seçer. 3. leg bitmeden seçtikleri taraf kazanırsa o tarafın bir semtine ev eklenir.'}</p>{s >= 2 && !basladi && <label className="iz-saat"><span>Başlama saati (istersen)</span><input type="time" value={saat} onChange={(e) => setSaat(e.target.value)} /></label>}<p className="iz-dugmeler"><button type="button" disabled={iz.mesgul} onClick={ac}>{iz.mesgul ? 'Hazırlanıyor' : 'İzleyici davet et'}</button></p>{s >= 2 && !tv && <GorselAyari ben={ben} />}</div>}
      {iz.not && <p className="iz-not" role="status">{iz.not}</p>}
    </div>
  );
}
/** Kazanma ekranında taraftar adları: küçük harflerle, önce kazananın tribünü */
export function TaraftarAdlari({ adlar, kazanan }: { adlar: Adlar; kazanan: Taraf }) {
  const l = ([kazanan, kazanan === 'ferhat' ? 'volkan' : 'ferhat'] as Taraf[]).filter((t) => adlar[t].length); if (!l.length) return null;
  return <div className="mc-taraftar">{l.map((t) => <p key={t} className={t}><b><Isaret kim={t} />{adi(t)} tribünü</b>{adlar[t].join(', ')}</p>)}</div>;
}
