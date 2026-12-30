/**
 * Canlı kamera denemelerinin ortak parçaları; hiçbir dış adrese bağlanmaz, gerçek kamera açılmaz.
 *  - sahteServis(): Cloudflare Realtime'ın kullandığımız dört ucunun taklidi. Görüntüyü başsız bir Chrome'daki gerçek WebRTC bağlantıları aktarır.
 *  - KAMERA_SAYFASI: cihaz sayfasında getUserMedia yerine geçen çizilmiş kamera. window.__kam ile kişi oynatılır, ikinci kişi geçirilir.
 *  - kameraJs(): kamera.js'in kişi algılaması çizilen kişinin yerini veren sahtesiyle değiştirilmiş hâli (gerçek model burada DENENMEZ).
 *  - evSayfasi(): panelin gerçek başlıklarıyla (CSP) modülü gerçek köprüyle açan sayfa.
 */
import { createServer } from 'node:http'; import { createSocket } from 'node:dgram'; import { readFileSync } from 'node:fs'; import { createRequire } from 'node:module'; import * as esbuild from 'esbuild';
const { chromium } = createRequire(new URL('../.yerel-arac/package.json', import.meta.url))('playwright');
export const BAYRAK = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-background-networking', '--disable-component-update',
  '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', '--allow-loopback-in-peer-connection', '--disable-features=WebRtcHideLocalIpsWithMdns'];
export const chrome = (ek = []) => chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: [...BAYRAK, ...ek] });

/**
 * Kötü internet: kamerayla sahte servisin arasına giren UDP aktarıcısı. hat: {kayip (yüzde), kbit (0: sınırsız), gecikme (ms)}; sınama sürerken değiştirilir.
 * (Chrome'un kendi ağ kısıtlaması WebRTC'ye işlemiyor; 30.12.2026'da ölçüldü.) Yalnız kameradan servise giden yön kısılır.
 */
export async function aktarici(hedefPort, hat) {
  const on = createSocket('udp4'), arka = createSocket('udp4'); let kim = null, dolu = 0; const at = (f) => { try { f(); } catch { /* kapandı */ } };
  on.on('message', (m, r) => { kim = r; if (Math.random() * 100 < (hat.kayip ?? 0)) { hat.atilan = (hat.atilan ?? 0) + 1; return; } let bekle = hat.gecikme ?? 0; if (hat.kbit) { const t = performance.now(); dolu = Math.max(dolu, t) + (m.length * 8) / hat.kbit; if (dolu - t > 400) { dolu -= (m.length * 8) / hat.kbit; hat.atilan = (hat.atilan ?? 0) + 1; return; } bekle += dolu - t; } hat.gecen = (hat.gecen ?? 0) + m.length; const y = () => at(() => arka.send(m, hedefPort, '127.0.0.1')); if (bekle > 1) setTimeout(y, bekle); else y(); });
  arka.on('message', (m) => { if (kim) at(() => on.send(m, kim.port, kim.address)); }); await Promise.all([on, arka].map((x) => new Promise((r) => x.bind(0, '127.0.0.1', r)))); return { port: on.address().port, kapat: () => { at(() => on.close()); at(() => arka.close()); } };
}

export async function sahteServis(port, gizli, hat = null) {
  const b = await chrome(), p = await b.newPage(); await p.goto('about:blank');
  await p.evaluate(() => {
    const S = (window.S = new Map()), tam = (pc) => new Promise((r) => { if (pc.iceGatheringState === 'complete') return r(); setTimeout(r, 1500); pc.addEventListener('icegatheringstatechange', () => pc.iceGatheringState === 'complete' && r()); }); let n = 0;
    window.yeni = () => { const id = `oturum${++n}`; S.set(id, { pc: new RTCPeerConnection(), iz: new Map() }); return id; };
    window.yayin = async (id, sdp, mid, ad) => { const o = S.get(id); o.pc.addEventListener('track', (e) => o.iz.set(ad, e.track)); await o.pc.setRemoteDescription({ type: 'offer', sdp }); await o.pc.setLocalDescription(await o.pc.createAnswer()); await tam(o.pc); return o.pc.localDescription.sdp; };
    window.izle = async (id, kaynak, ad) => { const t = S.get(kaynak)?.iz.get(ad); if (!t) return null; const o = S.get(id), tr = o.pc.addTransceiver(t, { direction: 'sendonly' }); await o.pc.setLocalDescription(await o.pc.createOffer()); await tam(o.pc); return { sdp: o.pc.localDescription.sdp, mid: tr.mid }; };
    window.cevap = (id, sdp) => S.get(id).pc.setRemoteDescription({ type: 'answer', sdp }); window.kapat = (id) => { S.get(id)?.pc.close(); S.delete(id); };
  });
  const d = { sayac: { yeni: 0, yayin: 0, izle: 0, cevap: 0, kapat: 0, yetkisiz: 0 }, bozuk: false, acik: () => p.evaluate(() => [...S.values()].filter((o) => o.pc.connectionState === 'connected').length), /** servis bütün hatları düşürür */ dusur: () => p.evaluate(() => { for (const o of S.values()) o.pc.close(); S.clear(); }) };
  const s = createServer(async (i, c) => {
    const parca = []; for await (const x of i) parca.push(x); const ham = Buffer.concat(parca).toString(), v = ham ? JSON.parse(ham) : {}, ver = (k, x) => { c.writeHead(k, { 'Content-Type': 'application/json' }); c.end(JSON.stringify(x)); };
    if (i.headers.authorization !== `Bearer ${gizli}`) { d.sayac.yetkisiz++; return ver(401, { errorCode: 'unauthorized' }); } if (d.bozuk) return ver(500, { errorCode: 'internal_error' });
    const m = /^\/v1\/apps\/[\w-]+\/sessions\/(\w+)(\/tracks\/new|\/renegotiate|\/tracks\/close)?$/.exec(i.url); if (!m) return ver(404, { errorCode: 'yok' });
    try {
      if (m[1] === 'new') { d.sayac.yeni++; return ver(201, { sessionId: await p.evaluate(() => yeni()) }); }
      if (m[2] === '/tracks/new') { const t = v.tracks[0]; if (t.location === 'local') { d.sayac.yayin++; let sdp = await p.evaluate(([a, b2, c2, e]) => yayin(a, b2, c2, e), [m[1], hat ? v.sessionDescription.sdp.replace(/^a=candidate:.*\r\n/gm, '') : v.sessionDescription.sdp, t.mid, t.trackName]);
          if (hat) { const y = [...sdp.matchAll(/^a=candidate:\S+ 1 udp \d+ (127\.0\.0\.1|\d+\.\d+\.\d+\.\d+) (\d+) typ host/gim)][0]; const k = await aktarici(Number(y[2]), hat); (d.aktaricilar ??= []).push(k); sdp = sdp.replace(/^a=candidate:.*\r\n/gm, '').replace(/^(a=ice-ufrag:.*\r\n)/m, `a=candidate:1 1 udp 2122260223 127.0.0.1 ${k.port} typ host generation 0\r\n$1`); } return ver(200, { sessionDescription: { type: 'answer', sdp }, tracks: [{ mid: t.mid, trackName: t.trackName }] }); }
        d.sayac.izle++; const r = await p.evaluate(([a, b2, c2]) => izle(a, b2, c2), [m[1], t.sessionId, t.trackName]); return r ? ver(200, { requiresImmediateRenegotiation: true, sessionDescription: { type: 'offer', sdp: r.sdp }, tracks: [{ mid: r.mid, trackName: t.trackName, sessionId: t.sessionId }] }) : ver(200, { tracks: [{ errorCode: 'not_found_track_error' }] }); }
      if (m[2] === '/renegotiate') { d.sayac.cevap++; await p.evaluate(([a, b2]) => cevap(a, b2), [m[1], v.sessionDescription.sdp]); return ver(200, {}); }
      d.sayac.kapat++; await p.evaluate((a) => kapat(a), m[1]); ver(200, {});
    } catch (e) { console.log('sahte servis', e.message.slice(0, 200)); ver(500, { errorCode: 'internal_error' }); }
  }); await new Promise((r) => s.listen(port, '127.0.0.1', r)); d.kapan = async () => { for (const k of d.aktaricilar ?? []) k.kapat(); s.closeAllConnections(); s.close(); await b.close(); }; return d;
}

/** Sayfaya gömülür. kam: {ad, renk, en, boy, aygitlar} · __kam.kisiler: [{x, boy}] (0–1; x gövdenin ortası, boy karedeki yüksekliği) */
export const KAMERA_SAYFASI = (kam) => {
  const k = (window.__kam = { ...kam, kisiler: kam.kisiler ?? [{ x: 0.5, boy: 0.62 }], fps: 30, acilis: 0, acilan: [], durdu: 0, sesIstendi: false, aygit: kam.aygitlar[0].id, istenen: null }); let t0 = 0;
  const t = document.createElement('canvas'); t.width = kam.en; t.height = kam.boy; const c = t.getContext('2d');
  const ciz = () => {
    const W = kam.en, H = kam.boy, a = k.aygitlar.find((x) => x.id === k.aygit) ?? k.aygitlar[0]; if (!a) return; c.fillStyle = a.renk; c.fillRect(0, 0, W, H); if (k.oda) for (let i = 0; i < 8; i++) { c.fillStyle = `rgba(255,255,255,${[0.05, 0.5, 0.15, 0.7, 0.3, 0.6, 0.1, 0.45][i]})`; c.fillRect((i * W) / 8, 0, W / 8, H); } c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 2; for (let x = 0; x <= 10; x++) { c.beginPath(); c.moveTo((x * W) / 10, 0); c.lineTo((x * W) / 10, H); c.stroke(); c.beginPath(); c.moveTo(0, (x * H) / 10); c.lineTo(W, (x * H) / 10); c.stroke(); }
    if (a.tahta) { const r = H * 0.44; for (const [o, y] of [[1, '#101418'], [0.82, '#d8c9a0'], [0.55, '#1d6b45'], [0.5, '#101418'], [0.12, '#1d6b45'], [0.06, '#b3322c']]) { c.fillStyle = y; c.beginPath(); c.arc(W / 2, H / 2, r * o, 0, 7); c.fill(); } for (const [ic, dis] of [[0.76, 0.82], [0.46, 0.52]]) for (let q = 0; q < 20; q++) { c.strokeStyle = q % 2 ? '#b3222a' : '#146e3e'; c.lineWidth = r * (dis - ic); c.beginPath(); c.arc(W / 2, H / 2, (r * (ic + dis)) / 2, ((q - 0.5) * Math.PI) / 10, ((q + 0.5) * Math.PI) / 10); c.stroke(); } }
    else for (const q of k.kisiler) { const h = q.boy * H, x = q.x * W, y = (q.y ?? 0.9) * H - h, u = h / 8; c.fillStyle = q.renk ?? '#f0c8a0'; c.beginPath(); c.arc(x, y + u * 0.6, u * 0.55, 0, 7); c.fill(); c.fillStyle = q.giysi ?? '#20262c'; c.fillRect(x - u, y + u * 1.4, u * 2, u * 2.8); c.fillRect(x - u * 0.8, y + u * 4.2, u * 0.7, u * 3.8); c.fillRect(x + u * 0.1, y + u * 4.2, u * 0.7, u * 3.8); c.strokeStyle = q.renk ?? '#f0c8a0'; c.lineWidth = u * 0.45; const s = Math.sin(performance.now() / 300) * 0.5; c.beginPath(); c.moveTo(x + u, y + u * 1.7); c.lineTo(x + u * 1.9, y + u * (2 - s * 0.4)); c.lineTo(x + u * (2.2 + s), y + u * (0.7 - s * 0.3)); c.stroke(); }
    c.fillStyle = '#fff'; c.font = `700 ${Math.round(H / 16)}px sans-serif`; c.fillText(`${a.ad} ${String(Math.floor(performance.now() / 100) % 1000)}`, 20, H - 20); if (k.yirtik) { const y = Math.round(H / 2), x = Math.round(W * 0.31); c.drawImage(t, 0, y, W - x, H - y, x, y, W - x, H - y); c.drawImage(t, 0, y, x, H - y, 0, y, x, H - y); }   // USB'den bozuk gelen kare: alt yarı yana kayar
  };
  const don = () => { const s = performance.now(); if (s - t0 >= 1000 / k.fps - 4) { t0 = s; ciz(); } setTimeout(don, 8); }; don();
  if (navigator.wakeLock) { const g = navigator.wakeLock.request.bind(navigator.wakeLock); navigator.wakeLock.request = async (x) => { k.uyanik = (k.uyanik ?? 0) + 1; return g(x); }; }
  const md = navigator.mediaDevices, akislar = new Set();
  md.enumerateDevices = async () => k.aygitlar.map((a) => ({ kind: 'videoinput', deviceId: k.gizli && !k.acilis ? '' : a.id, label: k.gizli && !k.acilis ? '' : a.ad, groupId: '' }));   // gizli: Safari gibi, sayfa kamera açana kadar ad vermez
  md.getUserMedia = async (i) => {
    k.istek = (k.istek ?? 0) + 1; if (k.hazirDegil > 0) { k.hazirDegil--; throw new DOMException('uyanıyor', 'NotReadableError'); } k.istenen = JSON.parse(JSON.stringify(i)); if (i.audio) k.sesIstendi = true; const id = i.video?.deviceId?.exact; if (k.red) throw new DOMException('red', k.red); if (id && !k.aygitlar.some((a) => a.id === id)) throw new DOMException('yok', 'OverconstrainedError'); if (!k.yirtikKalir) k.yirtik = false; k.aygit = id ?? (i.video?.facingMode?.ideal && k.aygitlar.find((a) => a.yon === i.video.facingMode.ideal)?.id) ?? k.aygitlar[0].id; const a = k.aygitlar.find((x) => x.id === k.aygit); ciz();
    const s = t.captureStream(30), z = s.getVideoTracks()[0], ayar = z.getSettings.bind(z), dur = z.stop.bind(z); Object.defineProperty(z, 'label', { value: a.ad }); z.getSettings = () => ({ ...ayar(), deviceId: a.id, facingMode: a.yon }); z.stop = () => { k.durdu++; akislar.delete(z); dur(); }; akislar.add(z); k.acilis++; k.acilan.push(a.ad); return s;
  };
  /** GoPro'nun Mac uygulaması gibi: takılan kamera yeni kimlikle gelir, ilk denemelerde hazır değildir; haber=false: tarayıcı devicechange göndermez */
  k.yeniTak = (id, ad, haber, hazirDegil = 0) => { k.aygitlar = [...k.aygitlar.filter((a) => a.ad !== ad), { id, ad, renk: '#7a2020' }]; k.red = null; k.hazirDegil = hazirDegil; if (haber) md.dispatchEvent(new Event('devicechange')); };
  /** Kablo çekildi: aygıt listeden çıkar, görüntü biter */
  k.kopar = (id) => { k.sakli = k.aygitlar; k.aygitlar = k.aygitlar.filter((a) => a.id !== id); if (!k.aygitlar.length) k.red = 'NotFoundError'; for (const z of [...akislar]) { z.stop(); z.dispatchEvent(new Event('ended')); } md.dispatchEvent(new Event('devicechange')); }; k.tak = () => { k.aygitlar = k.sakli; k.red = null; md.dispatchEvent(new Event('devicechange')); };
};
const SAHTE_ALGI = `export const algiVar = () => true; export async function algilayiciAc(al) { let bitti = false, dolu = false; return { get bitti() { return bitti; }, get dolu() { return dolu; }, kapat() { bitti = true; }, bul(c, t) { const k = window.__kam; k.algi = (k.algi ?? 0) + 1; dolu = true; setTimeout(() => { dolu = false; if (!bitti) al(bak(), t, k.algiSure ?? 12); }, k.algiSure ?? 12); } }; } function bak() { const k = window.__kam; if (k.aygitlar.find((a) => a.id === k.aygit)?.tahta) return [];
  return k.kisiler.map((q) => { const h = q.boy, en = (h * k.boy) / k.en, y0 = (q.y ?? 0.9) - h, u = h / 8, v = en / 8, n = Array.from({ length: 33 }, () => ({ x: q.x, y: y0 + u * 3, visibility: 0.1 })), koy = (i, x, y) => { n[i] = { x: q.x + x * v, y: y0 + y * u, visibility: 0.95 }; }; const s = Math.sin(performance.now() / 300) * 0.5;
    koy(0, 0, 0.6); koy(2, -0.1, 0.5); koy(5, 0.1, 0.5); koy(7, -0.3, 0.6); koy(8, 0.3, 0.6); koy(11, -1, 1.6); koy(12, 1, 1.6); koy(13, -1.1, 2.8); koy(15, -1, 4); koy(14, 1.9, 2 - s * 0.4); koy(16, 2.2 + s, 0.7 - s * 0.3); koy(20, 2.3 + s, 0.5 - s * 0.3); koy(23, -0.7, 4.2); koy(24, 0.7, 4.2); return n; }); }`;
export async function kameraJs() {
  const r = await esbuild.build({ entryPoints: ['src/kamera-cihaz/kamera.tsx'], bundle: true, write: false, outdir: '.yerel-arac/yok', format: 'iife', target: 'es2020', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' }, logLevel: 'error', plugins: [{ name: 'sahte-algi', setup(b) { b.onResolve({ filter: /\/algilayici$/ }, () => ({ path: 'algi', namespace: 'sahte' })); b.onLoad({ filter: /.*/, namespace: 'sahte' }, () => ({ contents: SAHTE_ALGI, loader: 'js' })); } }] }); return r.outputFiles.find((x) => x.path.endsWith('.js')).text;
}
export async function kameraAc(b, adres, kam, js, gorunum = { width: 420, height: 860 }) {
  const c = await b.newContext({ viewport: gorunum, isMobile: !!kam.telefon, hasTouch: !!kam.telefon }); await c.addInitScript(KAMERA_SAYFASI, kam); if (js) await c.route('**/izle/kamera/kamera.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: js }));
  const p = await c.newPage(); p.on('pageerror', (e) => console.log('HATA kamera', kam.ad, e.message)); p.on('console', (m) => m.type() === 'error' && !/favicon|409|net::ERR/.test(m.text() + m.location().url) && console.log('konsol kamera', kam.ad, m.text().slice(0, 300))); await p.goto(adres); await p.waitForSelector('main'); return p;
}

/** Panelin adresinde, panelin kendi başlıklarıyla: modülü gerçek köprüyle (kopru-ev.js) açar. Yetenek süzgeci ortak-kose.js'ten okunur */
export async function evSayfasi(c, P, klasor, ben) {
  const kose = readFileSync(`${klasor}/ek/ortak-kose.js`, 'utf8'), bas = (ad) => new RegExp(`const ${ad} = (.*?);`).exec(kose)[1], ana = await fetch(`${P.kok}/`, { headers: { Cookie: P.cerez } }), csp = ana.headers.get('content-security-policy'), izin = ana.headers.get('permissions-policy');
  const js = `import { ortakGezegenAc } from '/ortak-gezegen/kopru-ev.js'; import { dartLider, dartSerileriHesapla } from '/ortak-gezegen/dart.js'; const YETENEKLER = ${bas('YETENEKLER')}, DEG = ${bas('DURUMU_DEGISTIRMEZ')}; let yetenekler = [], ic = false, son = '', ev = null; const yerel = { 'ist-ac': '1', 'ist-denetim': '1', ...JSON.parse(sessionStorage.getItem('y') ?? '{}') };
  const istek = async (yol, g) => { const r = await fetch(yol, { method: g ? 'POST' : 'GET', headers: { 'X-Ofis-Panel': '1', ...(g ? { 'Content-Type': 'application/json' } : {}) }, body: g ? JSON.stringify(g) : undefined }), v = await r.json().catch(() => ({})); if (!r.ok) throw new Error(v.hata ?? 'İstek başarısız (' + r.status + ').'); return v; };
  const cek = async () => { const v = await istek('/api/ortak').catch(() => null); if (!v?.bagli) return; yetenekler = v.istanbul === true ? YETENEKLER.filter((a) => v[a] === true) : []; window.__yetenek = yetenekler; ic = v.kameraIc === true; const d = { ...v.durum }; d.dartLider = v.dart ? dartLider(dartSerileriHesapla(v.dart.seriler, v.dart.maclar)) : null; d.surum = String(d.surum ?? '') + ':' + (v.dart?.surum ?? ''); if (d.surum !== son) { son = d.surum; ev?.durumGonder(d); } }; await cek(); son = '';
  ev = ortakGezegenAc({ adres: 'https://flanfinans.github.io/ortak-gezegen/', sabitSurum: null, cerceveSayfasi: '/ortak-gezegen-cerceve', get kameraSayfasi() { return ${/get kameraSayfasi\(\)/.test(kose)} && ic && yetenekler.includes('kamera') ? '/izle/kamera' : null; }, kap: document.getElementById('kap'), ev: { kalite: 'dusuk', ben: ${JSON.stringify(ben)}, azHareket: true, get yetenekler() { return yetenekler; } }, yerelOku: () => yerel, yerelYaz: (k, v) => { if (v === null) delete yerel[k]; else yerel[k] = v; sessionStorage.setItem('y', JSON.stringify(yerel)); },
    islem: async (islem, veri) => { const v = await istek('/api/ortak/islem', { islem, veri }); if (!DEG.test(islem)) void cek(); return v.veri ?? null; }, kapat() {}, durum: (d, bilgi) => { document.documentElement.dataset.durum = d; if (d === 'hata') console.error('modül', bilgi); } }); await cek(); setInterval(cek, 10_000);`;
  await c.route(`${P.kok}/sinama-ev`, (r) => r.fulfill({ status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': csp, 'Permissions-Policy': izin }, body: '<!doctype html><html lang="tr"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><body style="margin:0"><div id="kap" style="position:fixed;inset:0"></div><script type="module" src="/sinama-ev.js"></script></body></html>' })); await c.route(`${P.kok}/sinama-ev.js`, (r) => r.fulfill({ contentType: 'text/javascript', body: js }));
  const [ad, deger] = P.cerez.split(/=(.*)/s); await c.addCookies([{ name: ad, value: deger, url: P.kok }]); return `${P.kok}/sinama-ev`;
}
