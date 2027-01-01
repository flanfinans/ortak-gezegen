/**
 * Ortak alandan (Supabase) inen veri ve istek sayısı: iki panelin GERÇEK sunucusu + bellekte Postgres, gerçekçi geçmiş, modülün gerçek aralıkları.
 *   node inceleme/egress-olc.mjs [panel klasörü] · SURE=120 SEYIRCI=3 KAMERA=2 HAL=mac|oyun|gezegen MAC=45 SQL=11 ARALIK=eski|yeni KES=1 CIKTI=dosya.json
 * VKLASOR: Volkan'ın panelinin klasörü (yalnız bir taraf güncellenirse ne olur). Eski hali ölçmek için: SQL=10 ARALIK=eski ve panelin eski klasörü
 * HAL: mac = canlı maç (Ferhat'ın cihazı Autodarts'ı okur), oyun = İstanbul açık ama maç yok, gezegen = yalnız ortak gezegen açık.
 * Gövde baytı ölçülür; başlıklar ayrıca istek başına TAHMİNLE eklenir. Hiçbir dış adrese bağlanmaz. Volkan'ın paneli aynı kodla temsil edilir.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'; import { resolve } from 'node:path'; import { pathToFileURL } from 'node:url'; import * as esbuild from 'esbuild';
import { bekle, ortakAlan, panelAc } from './panel-ortak.mjs'; import { sahteServis } from './kamera-ortak.mjs';
const S = (a, v) => Number(process.env[a] ?? v), klasor = process.argv[2] ?? '../bulut-panel-istanbul', SURE = S('SURE', 120), SEYIRCI = S('SEYIRCI', 3), KAMERA = S('KAMERA', 2), MAC = S('MAC', 45), SQL = S('SQL', 11), HAL = process.env.HAL ?? 'mac', YENI = process.env.ARALIK === 'yeni', PF = S('PORT', 3471), PS = PF + 5, GIZLI = 'sinama-gizli-anahtar', BASLIK = 700;
await esbuild.build({ stdin: { contents: "export { dokumUret } from './testler/dokum-uret'; export { SahteAutodarts } from './deneme/sahte-autodarts'; export { kareYap } from './src/ortak/istanbul/autodarts';", resolveDir: resolve('.'), loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', outfile: '.yerel-arac/egress-ts.mjs', logLevel: 'silent' }).catch(() => esbuild.build({ stdin: { contents: "export { dokumUret } from './testler/dokum-uret';", resolveDir: resolve('.'), loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', outfile: '.yerel-arac/egress-ts.mjs', logLevel: 'error' }));
const T = await import(pathToFileURL(resolve('.yerel-arac/egress-ts.mjs')).href); let th = 7; const r = (n) => { th = (th * 48271) % 2147483647; return th % n; };
const alan = await ortakAlan(); await alan.kur(); for (let n = 6; n <= SQL; n++) if (existsSync(`yayin/istanbul-${n}.sql`)) await alan.db.exec(readFileSync(`yayin/istanbul-${n}.sql`, 'utf8'));
// —— geçmiş: biten maçlar, dökümleri, hamleler, telsiz, gezegen (adetler tahmin)
const F0 = '00000000-0000-4000-8000-000000000001'; await alan.db.exec(`select set_config('sinama.uid', '${F0}', false); alter table public.ortak_istanbul_hamleler disable trigger user;`);
const semtler = JSON.parse(readFileSync('src/ortak/istanbul/semtler.json', 'utf8')).semtler, g0 = Date.now() - 20 * 86_400_000;
for (let n = 0; n < MAC; n++) {
  const k = r(5), f = r(2), oyun = [...Array(k).fill(f ? 2 : 1), ...Array(5).fill(f ? 1 : 2)], b = new Date(g0 + n * 9 * 3_600_000).toISOString(), z = new Date(g0 + n * 9 * 3_600_000 + 2_400_000).toISOString();
  await alan.db.query(`insert into public.ortak_dart_maclar (oyuncu1, oyuncu2, skor1, skor2, oyunlar, oyun_ucreti, baslangic, bitis) values ('Ferhat', 'Volkan', $1, $2, $3, 2000, $4, $5)`, [f ? 5 : k, f ? k : 5, JSON.stringify(oyun), b, z]);
  const kol = 'tur, kim, hedef, semt, konan, baslangic, veri, ekleyen, ekleyen_id, created_at', yaz = (...v) => alan.db.query(`insert into public.ortak_istanbul_hamleler (${kol}) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`, [...v, f ? 'Ferhat' : 'Volkan', F0, z]), kim = f ? 'ferhat' : 'volkan';
  await yaz('ilk-oyun', kim, null, null, null, b, null); await yaz('dokum', kim, null, null, null, b, JSON.stringify(T.dokumUret(oyun, r, { ozel: true, i: { ferhat: 2, volkan: 1 } }))); await yaz('al', kim, String(1 + r(4)), semtler[r(semtler.length)].id, null, null, null);
}
for (let n = 0; n < 60; n++) await alan.db.query(`insert into public.ortak_telsiz (metin, ekleyen, ekleyen_id) values ($1, 'Ferhat', $2)`, ['Bu akşam dokuzda maç var mı, '.repeat(1 + r(3)), F0]);
for (let n = 0; n < 25; n++) await alan.db.query(`insert into public.ortak_yapilar (tur, renk, ad, aci, uzaklik, ekleyen, ekleyen_id) values ('uydu', '#8b5cff', $1, $2, 1.7, 'Ferhat', $3)`, [`Yapı ${n}`, n / 5, F0]);
for (const a of ['gezegen', 'renkler', 'ana_adalar', 'kulubeler', 'kucuk_adalar', 'dart_adasi', 'iskeleler', 'kayiklar', 'palmiyeler', 'istanbul_dunyasi']) await alan.db.query(`insert into public.ortak_sahne (anahtar, deger) values ($1, $2)`, [a, JSON.stringify({ l: Array.from({ length: 6 }, (_, i) => ({ x: i * 1.25, y: 0.5, z: 3.75, renk: '#3de0ff' })) })]);
await alan.db.exec(`alter table public.ortak_istanbul_hamleler enable trigger user`);
const servis = await sahteServis(PS, GIZLI), F = await panelAc({ klasor, alan, hesap: 'ferhat', port: PF, ek: { KAMERA_UYGULAMA: 'sinama-uygulama', KAMERA_GIZLI: GIZLI, KAMERA_DENEME_KOK: `http://127.0.0.1:${PS}/v1` } }), V = await panelAc({ klasor: process.env.VKLASOR ?? klasor, alan, hesap: 'volkan', port: PF + 1, ek: { KAMERA_ADRESI: `http://127.0.0.1:${PF}` } });
const EK = `chrome-extension://${JSON.parse(readFileSync('eklenti/kimlik.json', 'utf8')).kimlik}`; let sira = 0, bitti = false, hata = 0; const isler = [], is = (P, o) => P.islem('canli-yaz', { mac: 1, n: 0, k: `${P === F ? 'ekfff' : 'ekvvv'}.${++sira}`, o });
const dongu = (ara, f) => { isler.push((async () => { while (!bitti) { const t = Date.now(); try { const c = await f(); if (c?.HATA || c?.kod >= 400) { hata++; if (hata < 6) console.log('   hata', JSON.stringify(c).slice(0, 200)); } } catch { hata++; } await bekle(Math.max(0, typeof ara === 'function' ? ara() : ara)); void t; } })()); };
const gecikmeler = []; let sonuc = 0;
try {
  await F.giris(); await V.giris(); for (let n = 0; n < 90 && !((await F.ortak()).canli && (await V.ortak()).canli); n++) await bekle(1000);
  let kod, davet, mac; const kam = [], cihaz = async (g, c = '') => { const q = await fetch(`${F.kok}/izle/kamera/cihaz`, { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: c }, body: JSON.stringify({ y: 1, ...g }) }); return { kod: q.status, cerez: q.headers.get('set-cookie')?.split(';')[0], ...(await q.json()) }; };
  if (HAL === 'mac') {
    await is(F, { t: 'oto-ac', acik: true }); kod = (await is(F, { t: 'oto-bagla' })).kod; for (let k = 0; k < KAMERA; k++) { const e = await is(k % 2 ? V : F, { t: 'kam-ekle', kim: k % 2 ? 'volkan' : 'ferhat', rol: 'tahta' }); kam.push((await cihaz({ is: 'tani', kod: e.kod, ad: 'sınama' })).cerez); }
    mac = (await F.islem('canli-ac', { ba: 1, kip: 'ekran', u: 2000 })).mac; await F.islem('canli-yaz', { mac: mac.id, n: 0, k: `oooo.${++sira}`, o: { t: 'kip', kip: 'ekran' } }); davet = (await F.islem('izleyici-davet')).baglanti.slice(-22); for (let i = 0; i < SEYIRCI; i++) await F.izle('sec', { k: davet, b: `${'s'.repeat(20)}${String(i).padStart(2, '0')}`, ad: `Ali${'abc'[i % 3]}${'def'[(i / 3) | 0]}`, taraf: i % 2 ? 'volkan' : 'ferhat' });
  }
  alan.gecikme = S('GECIKME', 30); await bekle(1500); for (const k of Object.keys(alan.sayac)) delete alan.sayac[k]; for (const k of Object.keys(alan.bayt)) delete alan.bayt[k]; const t0 = Date.now(), ws0 = alan.ws ? { ...alan.ws } : null;
  // —— iki ekranın ortak yoklamaları
  for (const P of [F, V]) {
    const s = { d: '', i: '', c: undefined, oto: -1, iz: undefined, okundu: 0 }; let cek = true; isler.push((async () => { let son = 0; while (!bitti) { if (cek || Date.now() - son > 2000) { cek = false; son = Date.now(); await P.ortak().catch(() => hata++); } await bekle(60); } })());
    if (HAL === 'gezegen') continue;
    const oyun = async () => { const [d, i] = await Promise.all([P.islem('dart-durum', s.d ? { surum: s.d } : {}), P.islem('istanbul-durum', s.i ? { surum: s.i } : {})]); s.d = d.surum ?? s.d; s.i = i.surum ?? s.i; s.okundu++; if (!YENI) cek = true; return d.HATA ? d : i; };
    if (!YENI) dongu(6000, oyun); else dongu(60_000, oyun);
    dongu(HAL === 'mac' ? 900 : 5000, async () => { const c = await P.islem('canli-bak', { ...(s.c === undefined ? {} : { surum: s.c }), gor: HAL === 'mac' }); if (c.mac) { s.c = c.mac.surum; if (P === V && c.mac.ok?.an0) gecikmeler.push(0); } if (YENI && c.iz !== undefined) { if (s.iz !== undefined && s.iz !== c.iz) void oyun(); s.iz = c.iz; } if (P === V && c.mac) P.son = c.mac; return c; });
    if (HAL === 'oyun') dongu(30_000, () => P.islem('plan-liste')); if (HAL === 'mac') { dongu(P === F ? 2200 : 6000, () => P.islem('izleyici-yay', {})); dongu(P === F ? 600 : 2500, async () => { const c = await is(P, { t: 'oto-bak', no: s.oto, al: P === F ? 2 : 1 }); s.oto = c.oto?.no ?? s.oto; return c; }); dongu(20_000, () => is(P, { t: 'sohbet', b: mac.b })); }
  }
  if (HAL === 'mac') {
    for (const c of kam) dongu(1000, () => cihaz({ is: 'bak' }, c)); for (let i = 0; i < SEYIRCI; i++) { const b = `${'s'.repeat(20)}${String(i).padStart(2, '0')}`; let s = 0; dongu(1000, async () => { const c = await F.izle('bak', { k: davet, b, s, m: 0, t: 0 }); if (c.surum) { s = c.surum; if (c.yayin?.ok) { F.seyirciSon = JSON.stringify(c.yayin.ok.l) + c.yayin.e.length; } } return c; }); }
    // —— maç: 5 saniyede bir ok, üç okta bir tur; cihaz okları ve turu yazar, seyirciye yayınlar
    isler.push((async () => {
      const e = []; let bas = 1, n = 0, am = [], kalan = [501, 501]; const sahip = '.'.repeat(semtler.length), yayin = (ok) => ({ s: 1, b: mac.b, z: Date.now(), ad: ['Ferhat', 'Volkan'], ba: 1, p: 501, e, sahip, ...(ok ? { ok } : {}) });
      const skorla = (p, c) => fetch(`${F.kok}/izle/skor`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: EK }, body: JSON.stringify({ k: kod, s: { e: 4, am: 'olcum-1', ta: 501, kisi: [{ k: 'u0000000000f1', ad: 'Ferhat' }, { k: 'u0000000000v2', ad: 'Volkan' }], l: [{ s: 0, k: kalan, p }], c } }) }).catch(() => hata++);
      let m = (await F.islem('canli-bak', {})).mac; const yaz = async (o) => { for (let d = 0; d < 3; d++) { const c = await F.islem('canli-yaz', { mac: m.id, n: m.e.length, k: `oooo.${++sira}`, o }); if (c.mac) m = c.mac; if (c.ok) return true; if (!c.HATA) { if (hata++ < 6) console.log('   yazılamadı', JSON.stringify(o), c.neden); return false; } } return false; };
      while (!bitti) {
        const x = [[60, 20, 5], [20, 1, 60], [20, 20, 5], [60, 60, 20], [19, 57, 7]][r(5)], adlar = x.map((p) => (p === 60 ? 'T20' : p === 57 ? 'T19' : String(p))), l = [], y = []; let top = 0; if (kalan[bas - 1] - x.reduce((a, b) => a + b) < 62) { x.fill(1); adlar.fill('1'); }
        for (let i = 0; i < 3 && !bitti; i++) {
          await bekle(4500 + r(1000)); if (bitti) break; l.push(adlar[i]); y.push([r(900), r(900)]); top += x[i]; await skorla(am, { k: bas, o: l }); const t = Date.now(), iz = JSON.stringify(l) + e.length; await yaz({ t: 'oklar', kim: bas, l: [...l], p: top, y: [...y] }); void F.islem('izleyici-yay', { yayin: yayin({ k: bas, l: [...l], p: top, y: [...y] }) });
          void (async () => { let v = 0, s = 0; while (Date.now() - t < 4800 && !(v && s)) { if (!v && P2(V.son, l, e.length)) v = Date.now() - t; if (!s && F.seyirciSon === iz) s = Date.now() - t; await bekle(25); } gecikmeler.push([v || null, SEYIRCI ? s || null : 0]); })();
        }
        if (bitti) break; await bekle(4000); kalan[bas - 1] -= top; am.push(top); if (kalan[bas - 1] < 62) break; if (await yaz({ t: 'atis', p: top })) e.push(top); bas = 3 - bas; await skorla(am, null); void F.islem('izleyici-yay', { yayin: yayin() }); n++;
      }
    })());
  }
  if (process.env.KES && HAL === 'mac') { await bekle((SURE * 1000) / 2); console.log('   bağlantı 10 sn kesildi'); alan.kesik = true; alan.wsKapat?.(); await bekle(10_000); alan.kesik = false; await bekle((SURE * 1000) / 2 - 10_000); } else await bekle(SURE * 1000);
  const gecen = (Date.now() - t0) / 1000, k = 3600 / gecen, by = { ...alan.bayt }, sy = { ...alan.sayac }; bitti = true; await Promise.race([Promise.all(isler), bekle(9000)]);
  const satir = Object.keys(sy).filter((x) => x[0] !== '/').map((x) => ({ ad: x.replace('rpc/ortak_istanbul_', 'i:'), istek: sy[x], bayt: by[x] ?? 0 })).sort((a, b) => b.bayt - a.bayt), ti = satir.reduce((a, x) => a + x.istek, 0), tb = satir.reduce((a, x) => a + x.bayt, 0), ws = alan.ws ? { ileti: alan.ws.ileti - (ws0?.ileti ?? 0), bayt: alan.ws.bayt - (ws0?.bayt ?? 0) } : null;
  console.log(`HAL ${HAL} · ${gecen.toFixed(0)} sn · seyirci ${SEYIRCI} · kamera ${KAMERA} · geçmişte ${MAC} maç · hata ${hata}`); for (const x of satir.slice(0, 22)) console.log(`${x.ad.padEnd(34)} ${String(Math.round(x.istek * k)).padStart(6)} istek/sa  ${(x.bayt / x.istek / 1024).toFixed(1).padStart(7)} KB  ${((x.bayt * k) / 1048576).toFixed(1).padStart(7)} MB/sa`);
  if (ws) console.log(`anlık kanal: ${Math.round(ws.ileti * k)} ileti/sa, ${((ws.bayt * k) / 1048576).toFixed(2)} MB/sa`); sonuc = { hal: HAL, istek: Math.round(ti * k), mb: +(((tb + (ws?.bayt ?? 0)) * k) / 1048576).toFixed(1), baslikliMb: +(((tb + (ws?.bayt ?? 0) + ti * BASLIK) * k) / 1048576).toFixed(1), ileti: ws ? Math.round(ws.ileti * k) : 0, hata, satir };
  console.log(`TOPLAM ${sonuc.istek} istek/sa · ${sonuc.mb} MB/sa gövde · ${sonuc.baslikliMb} MB/sa başlıklarla (istek başına ${BASLIK} bayt tahmin)`); const g = (i) => gecikmeler.filter(Array.isArray).map((x) => x[i]); for (const [ad, i] of [['Volkan’ın ekranı', 0], ['seyirci', 1]]) { const l = g(i).filter((x) => x !== null).sort((a, b) => a - b); if (l.length) console.log(`ok → ${ad}: orta ${l[l.length >> 1]} ms, en uzun ${l.at(-1)} ms, görülmeyen ${g(i).length - l.length}/${g(i).length}`); sonuc[i ? 'seyirciMs' : 'volkanMs'] = [l[l.length >> 1], l.at(-1), g(i).length - l.length, g(i).length]; }
  if (process.env.CIKTI) writeFileSync(process.env.CIKTI, JSON.stringify(sonuc));
} catch (e) { console.log('HATA', e.stack, F.gunluk.slice(-600)); } finally { bitti = true; F.kapat(); V.kapat(); await servis.kapan(); await alan.kapat(); process.exit(0); }
function P2(m, l, n) { return !!m && m.ok && m.ok.n === n && JSON.stringify(m.ok.l) === JSON.stringify(l); }
