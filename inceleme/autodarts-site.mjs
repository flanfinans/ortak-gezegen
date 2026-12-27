import { createHash } from 'node:crypto';
import { createServer } from 'node:http';

/** Sahte Autodarts: tek sayfa, tek soket; m değişince bütün durum yeniden gider */
export function sahteSite(p) {
  const s = { m: null, soketler: new Set(), gelen: [], istek: [], sessiz: false }; const cerceve = (t) => { const v = Buffer.from(t), h = v.length < 126 ? Buffer.from([0x81, v.length]) : v.length < 65536 ? Buffer.from([0x81, 126, v.length >> 8, v.length & 255]) : null; return Buffer.concat([h, v]); };
  const sayfa = `<!doctype html><meta charset="utf-8"><title>Sahte Autodarts</title><body><p id="d">bekliyor</p><script>
    window.sonuc = { sabit: WebSocket.OPEN === 1 && WebSocket.CONNECTING === 0, ad: WebSocket.name, haber: 0 };
    const ac = () => { const s = new WebSocket('ws://' + location.host + '/ms/v0/subscribe?ticket=GIZLI-BILET'); window.sonuc.tur = s instanceof WebSocket; s.onopen = () => s.send(JSON.stringify({ channel: 'autodarts.matches', type: 'subscribe', topic: 'x.state', token: 'GIZLI-ANAHTAR' })); s.onmessage = (e) => { window.sonuc.haber++; document.getElementById('d').textContent = e.data.slice(0, 60); }; s.onclose = () => setTimeout(ac, 700); window.soket = s; }; ac();</script>`;
  const srv = createServer((i, c) => { s.istek.push(i.url); c.writeHead(i.url === '/' ? 200 : 404, { 'Content-Type': 'text/html; charset=utf-8', 'Set-Cookie': 'oturum=GIZLI-CEREZ' }); c.end(i.url === '/' ? sayfa : ''); });
  srv.on('upgrade', (i, k) => { k.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${createHash('sha1').update(`${i.headers['sec-websocket-key']}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64')}\r\n\r\n`); s.soketler.add(k); k.on('data', () => s.gelen.push(1)); for (const e of ['close', 'error', 'end']) k.on(e, () => s.soketler.delete(k)); s.yolla(k); });
  s.yolla = (tek) => { if (!s.m || s.sessiz) return; for (const k of tek ? [tek] : s.soketler) { k.write(cerceve(JSON.stringify({ channel: 'autodarts.boards', topic: 'x.state', data: { gizli: 'GIZLI-TAHTA' } }))); k.write(cerceve(s.m.metin())); } };
  s.kopar = () => { for (const k of s.soketler) k.destroy(); s.soketler.clear(); }; srv.listen(p, '127.0.0.1'); s.kapat = () => { s.kopar(); srv.close(); }; return s;
}
