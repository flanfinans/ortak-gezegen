/**
 * Gerçek kamerayla yerel deneme (GoPro, Mac): `node inceleme/kamera-canli.mjs`, sonra Chrome'da http://127.0.0.1:3440
 * Panel (app.py), veritabanı işlevleri, oyun, kamera sayfası ve kişi algılama GERÇEK; yayın servisi (Cloudflare) bu Mac'teki aktarıcıyla, Autodarts da
 * sahte eklenti sayfasıyla taklit edilir. Kayıtlar bellektedir, kapanınca silinir. Yalnız 127.0.0.1'i dinler, görüntü bu Mac'ten çıkmaz. Kapatmak: Ctrl+C
 * Önce: npm run derle, npm run panel:esitle
 */
import http from 'node:http'; import { existsSync, readFileSync } from 'node:fs'; import { join } from 'node:path';
import { bekle, ortakAlan, panelAc, YAYIN } from './panel-ortak.mjs'; import { evSayfasi, sahteServis } from './kamera-ortak.mjs'; import { autodarts, KISILER } from './kamera-senaryo.mjs';
const PF = 3531, PS = 3533, PA = 3535, ON = 3440, MODUL = 3541, KOK = `http://127.0.0.1:${ON}`, YENI = `http://127.0.0.1:${MODUL}/ortak-gezegen/`, klasor = '../bulut-panel-istanbul', GIZLI = 'yerel-deneme';
const TUR = { js: 'text/javascript', css: 'text/css', json: 'application/json', html: 'text/html' };
const alan = await ortakAlan(); await alan.kur(); for (const n of [6, 7, 8]) await alan.db.exec(readFileSync(`yayin/istanbul-${n}.sql`, 'utf8'));
const servis = await sahteServis(PS, GIZLI), F = await panelAc({ klasor, alan, hesap: 'ferhat', port: PF, ek: { KAMERA_UYGULAMA: 'yerel-deneme', KAMERA_GIZLI: GIZLI, KAMERA_DENEME_KOK: `http://127.0.0.1:${PS}/v1` } }); await F.giris();
let sira = 0; const is = (o, mac = 1) => F.islem('canli-yaz', { mac, n: 0, k: `sinama.${++sira}`, o }); await is({ t: 'kam-yer', ayni: true });
const ad = await autodarts(F.kok, PA, (await is({ t: 'oto-bagla' })).kod); await is({ t: 'oto-kim', k: KISILER, n: [1, 2] });
// Modülün yayın adresi yerine bu klasördeki derleme
http.createServer((i, c) => { const yol = new URL(i.url, KOK).pathname.replace('/ortak-gezegen/', ''), b = { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' }; if (yol === 'kanal.json') { c.writeHead(200, { ...b, 'Content-Type': TUR.json }); return c.end(JSON.stringify({ guncel: 'sinama', gecmis: [], zaman: '' })); }
  const y = yol.startsWith('v/') ? join('dist', yol) : join('dist', yol.replace('s/sinama/', '')); if (/\.\./.test(yol) || !existsSync(y)) { c.writeHead(404, b); return c.end(); } c.writeHead(200, { ...b, 'Content-Type': TUR[y.split('.').pop()] ?? 'application/octet-stream' }); c.end(readFileSync(y)); }).listen(MODUL, '127.0.0.1');
// Panelin önünde ince bir katman: modülün adresini yerele çevirir, oturumu ekler, deneme düğmesini koyar
const yakala = {}; await evSayfasi({ route: async (u, f) => f({ fulfill: (x) => { yakala[u.replace(F.kok, '')] = x; } }), addCookies: async () => null }, F, klasor, 'Ferhat');
const cevir = (s) => s.replaceAll(YAYIN, YENI).replaceAll(new URL(YAYIN).origin, new URL(YENI).origin), CUBUK = `<div style="position:fixed;left:50%;bottom:10px;transform:translateX(-50%);z-index:9;display:flex;gap:10px;align-items:center;padding:7px 12px;border-radius:8px;background:#f5f0e6;color:#111;font:600 14px system-ui">Yerel deneme<button id="ok" style="font:inherit;padding:6px 12px">Ok at</button><span id="son"></span></div><script src="/deneme.js"></script>`;
const DUGME = `document.getElementById('ok').onclick = async (e) => { const d = e.currentTarget; d.disabled = true; const r = await fetch('/deneme/ok', { method: 'POST' }).then((x) => x.json()).catch(() => ({ ad: 'olmadı' })); document.getElementById('son').textContent = r.ad; d.disabled = false; };`;
let acilan = 0, atilan = 0; const HEDEF = ['20', 'T20', '5', '1', 'T19', '7', '18', 'T18', 'D16', '12', 'T17', '25'];
async function okAt() { const m = (await F.islem('canli-bak', {})).mac; if (m?.durum !== 'suruyor') return 'Önce maçı başlat'; if (acilan !== m.id) { acilan = m.id; atilan = 0; ad.ac(`yerel-mac-${String(m.id).padStart(4, '0')}`); await bekle(1500); } if (atilan === 3) { ad.cek(); atilan = 0; await bekle(700); return 'Sıra öbür oyuncuda'; } const h = HEDEF[Math.floor(Math.random() * HEDEF.length)]; await ad.at(h); atilan++; return atilan === 3 ? `${h} · bir daha bas, sıra geçer` : h; }
http.createServer((i, c) => {
  const yol = i.url.split('?')[0]; if (i.headers.host !== `127.0.0.1:${ON}`) { c.writeHead(403); return c.end(); }
  if (yol === '/deneme.js') { c.writeHead(200, { 'Content-Type': TUR.js }); return c.end(DUGME); } if (yol === '/deneme/ok' && i.method === 'POST' && i.headers.origin === KOK) { okAt().catch((e) => `olmadı: ${e.message.slice(0, 60)}`).then((a) => { c.writeHead(200, { 'Content-Type': TUR.json }); c.end(JSON.stringify({ ad: a })); }); return; }
  const s = yol === '/' ? yakala['/sinama-ev'] : yakala[yol]; if (s) { c.writeHead(200, Object.fromEntries(Object.entries({ 'Cache-Control': 'no-store', ...(s.headers ?? {}), 'Content-Type': `${s.contentType ?? 'text/html'}; charset=utf-8` }).map(([k, v]) => [k, cevir(v)]))); return c.end(cevir(s.body).replace('</body>', `${CUBUK}</body>`)); }
  const v = http.request({ host: '127.0.0.1', port: PF, path: i.url, method: i.method, headers: { ...i.headers, 'accept-encoding': yol.startsWith('/izle/kamera') ? (i.headers['accept-encoding'] ?? '') : 'identity', cookie: [i.headers.cookie, F.cerez].filter(Boolean).join('; ') } }, (y) => {
    const metin = /text|javascript|json/.test(y.headers['content-type'] ?? '') && !y.headers['content-encoding'], b = Object.fromEntries(Object.entries(y.headers).map(([k, x]) => [k, typeof x === 'string' ? cevir(x) : x])); if (!metin) { c.writeHead(y.statusCode, b); return y.pipe(c); }
    const p = []; y.on('data', (x) => p.push(x)); y.on('end', () => { const g = Buffer.from(cevir(Buffer.concat(p).toString('utf8'))); delete b['transfer-encoding']; if (i.method !== 'HEAD') b['content-length'] = g.length; c.writeHead(y.statusCode, b); c.end(g); });
  }); v.on('error', () => { c.writeHead(502); c.end(); }); i.pipe(v);
}).listen(ON, '127.0.0.1', () => console.log(`HAZIR ${KOK}`));
process.on('SIGINT', async () => { F.kapat(); await servis.kapan(); await ad.kapat(); process.exit(0); }); process.on('SIGTERM', () => process.emit('SIGINT'));
setInterval(() => { const l = F.gunluk.split('\n').filter((x) => /Traceback|Error|kamera servisi/.test(x)); if (l.length) { console.log(l.slice(-5).join('\n')); F.gunluk = ''; } }, 5000);
