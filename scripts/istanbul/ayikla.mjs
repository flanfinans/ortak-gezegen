/**
 * İstanbul · OpenStreetMap özetinden İstanbul'u ayıklar (.yerel-veri/osm.v8). © OpenStreetMap katkıcıları, ODbL.
 *   node --max-old-space-size=8000 scripts/istanbul/ayikla.mjs
 */
import { openSync, readSync, fstatSync, writeFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import v8 from 'node:v8';
import { SINIR } from './indir.mjs';

const f = openSync('.yerel-veri/turkey.osm.pbf', 'r'), boy = fstatSync(f).size;
const oku = (p, n) => { const b = Buffer.allocUnsafe(n); readSync(f, b, 0, n, p); return b; };
// ---- küçük protobuf okuyucu
class Pb {
  constructor(b, p = 0, s = b.length) { this.b = b; this.p = p; this.s = s; }
  v() { let r = 0, c = 1, x; do { x = this.b[this.p++]; r += (x & 127) * c; c *= 128; } while (x & 128); return r; }
  z() { const n = this.v(); return n % 2 ? -(n + 1) / 2 : n / 2; }
  *alan() { while (this.p < this.s) { const t = this.v(), no = Math.floor(t / 8), tip = t & 7; if (tip === 2) { const n = this.v(), bas = this.p; this.p += n; yield [no, bas, bas + n]; } else if (tip === 0) yield [no, this.v()]; else if (tip === 5) this.p += 4; else if (tip === 1) this.p += 8; else throw new Error('tip ' + tip); } }
}
const paket = (b, s, e, imza) => { const r = new Pb(b, s, e), o = []; while (r.p < e) o.push(imza ? r.z() : r.v()); return o; };
const B = [Math.round(SINIR.bati * 1e7), Math.round(SINIR.guney * 1e7), Math.round(SINIR.dogu * 1e7), Math.round(SINIR.kuzey * 1e7)];

// ---- düğümler (dosyada kimliğe göre sıralı)
let N = 0, kap = 1 << 23, nid = new Float64Array(kap), nx = new Int32Array(kap), ny = new Int32Array(kap);
const buyut = () => { kap *= 2; const a = new Float64Array(kap), b = new Int32Array(kap), c = new Int32Array(kap); a.set(nid); b.set(nx); c.set(ny); nid = a; nx = b; ny = c; };
const bul = (id) => { let a = 0, b = N - 1; while (a <= b) { const m = (a + b) >> 1; if (nid[m] < id) a = m + 1; else if (nid[m] > id) b = m - 1; else return m; } return -1; };

const yollar = [], alanlar = [], binalar = [], kiyi = [], sular = [], noktalar = [], idari = [], hatlar = [], agaclar = [];
const yolRef = new Map(); // ilişkiler için: yol kimliği → düğüm sıraları
const ALAN_ANAHTAR = ['landuse', 'natural', 'leisure', 'amenity', 'aeroway', 'military', 'historic', 'man_made', 'tourism', 'place', 'water', 'waterway', 'shop'];
const geom = (r) => { const o = new Int32Array(r.length * 2); for (let i = 0; i < r.length; i++) { o[i * 2] = nx[r[i]]; o[i * 2 + 1] = ny[r[i]]; } return o; };
const sec = (t, l) => { const o = {}; for (const k of l) if (t[k] !== undefined) o[k] = t[k]; return o; };
const BINA = ['building', 'building:levels', 'height', 'min_height', 'building:material', 'roof:shape', 'name', 'amenity', 'religion', 'tourism', 'historic', 'building:part', 'shop'];
const sinifla = (t, g, kapali, id) => {
  if (t.highway) yollar.push({ id, g, t: sec(t, ['highway', 'name', 'lanes', 'oneway', 'bridge', 'tunnel', 'layer', 'width', 'surface', 'area', 'ref', 'service']) });
  if (t.railway) hatlar.push({ g, t: sec(t, ['railway', 'name', 'bridge', 'tunnel', 'layer']) });
  if (t.route === 'ferry') hatlar.push({ g, t: { ferry: 1, name: t.name } });
  if (t.natural === 'coastline') kiyi.push(g);
  if ((t.building && t.building !== 'no') || t['building:part']) binalar.push({ id, g, t: sec(t, BINA) });
  if (t.man_made === 'pier' || t.man_made === 'breakwater' || t.barrier === 'city_wall' || t.historic === 'citywalls') hatlar.push({ g, kapali, t: sec(t, ['man_made', 'barrier', 'historic', 'name', 'layer']) });
  if (kapali && !t.building && ALAN_ANAHTAR.some((k) => t[k])) alanlar.push({ id, hal: [g], t: sec(t, [...ALAN_ANAHTAR, 'name', 'religion', 'sport']) });
};
const blok = (b) => {
  const st = []; const gruplar = []; let gr = 100, lo = 0, la = 0;
  for (const [no, a, e] of new Pb(b).alan()) {
    if (no === 1) { for (const [n2, a2, e2] of new Pb(b, a, e).alan()) if (n2 === 1) st.push([a2, e2]); }
    else if (no === 2) gruplar.push([a, e]); else if (no === 17) gr = a; else if (no === 19) la = a; else if (no === 20) lo = a;
  }
  const S = new Array(st.length), str = (i) => S[i] ??= b.toString('utf8', st[i][0], st[i][1]);
  const etiket = (k, v) => { const o = {}; for (let i = 0; i < k.length; i++) o[str(k[i])] = str(v[i]); return o; };
  for (const [ga, ge] of gruplar) for (const [no, a, e] of new Pb(b, ga, ge).alan()) {
    if (no === 2) { // yoğun düğümler
      let ids, las, los, kv;
      for (const [n, p, q] of new Pb(b, a, e).alan()) { if (n === 1) ids = [p, q]; else if (n === 8) las = [p, q]; else if (n === 9) los = [p, q]; else if (n === 10) kv = [p, q]; }
      const ri = new Pb(b, ...ids), ra = new Pb(b, ...las), ro = new Pb(b, ...los), rk = kv ? new Pb(b, ...kv) : null;
      let id = 0, y = 0, x = 0;
      while (ri.p < ri.s) {
        id += ri.z(); y += ra.z(); x += ro.z();
        let t = null; if (rk && rk.p < rk.s) for (;;) { const k = rk.v(); if (!k) break; const v = rk.v(); (t ??= []).push(k, v); }
        if (x < B[0] || x > B[2] || y < B[1] || y > B[3]) continue;
        if (N === kap) buyut(); nid[N] = id; nx[N] = x; ny[N] = y; N++;
        if (t) { const o = {}; for (let i = 0; i < t.length; i += 2) o[str(t[i])] = str(t[i + 1]);
          if (o.natural === 'tree') agaclar.push(x, y, /needle/.test(o.leaf_type ?? '') ? 1 : 0);
          else if (o.place || o.amenity === 'place_of_worship' || o.amenity === 'ferry_terminal' || o.railway === 'station' || o.man_made || o.historic || o.tourism || o.natural === 'peak') noktalar.push({ x, y, t: o }); }
      }
    } else if (no === 3) { // yol
      let id = 0, k = [], v = [], r = null;
      for (const [n, p, q] of new Pb(b, a, e).alan()) { if (n === 1) id = p; else if (n === 2) k = [p, q]; else if (n === 3) v = [p, q]; else if (n === 8) r = [p, q]; }
      if (!r) continue;
      const rr = new Pb(b, ...r), sira = []; let ref = 0; while (rr.p < rr.s) { ref += rr.z(); const i = bul(ref); if (i >= 0) sira.push(i); }
      if (sira.length < 2) continue;
      yolRef.set(id, Int32Array.from(sira));
      if (!k.length) continue;
      const t = etiket(paket(b, ...k), paket(b, ...v));
      sinifla(t, geom(sira), sira[0] === sira[sira.length - 1] && sira.length > 3, id);
    } else if (no === 4) { // ilişki
      let id = 0, k = [], v = [], rol = [], mem = [], tip = [];
      for (const [n, p, q] of new Pb(b, a, e).alan()) { if (n === 1) id = p; else if (n === 2) k = paket(b, p, q); else if (n === 3) v = paket(b, p, q); else if (n === 8) rol = paket(b, p, q); else if (n === 9) mem = paket(b, p, q, true); else if (n === 10) tip = paket(b, p, q); }
      const t = etiket(k, v);
      const idr = t.boundary === 'administrative' && ['4', '6', '8', '9', '10'].includes(t.admin_level);
      const cok = t.type === 'multipolygon' && (t.building || ALAN_ANAHTAR.some((x) => t[x]));
      if (!idr && !cok) continue;
      let m = 0; const dis = [], ic = [];
      for (let i = 0; i < mem.length; i++) { m += mem[i]; if (tip[i] !== 1) continue; const r = yolRef.get(m); if (!r) continue; (str(rol[i]) === 'inner' ? ic : dis).push(r); }
      if (!dis.length) continue;
      const halkalar = birlestir(dis).map(geom), delik = birlestir(ic).map(geom);
      if (!halkalar.length) continue;
      if (idr) idari.push({ id, duzey: +t.admin_level, ad: t.name, hal: halkalar, acik: birlestir.acik });
      else if (t.building) for (const h of halkalar) binalar.push({ id, g: h, t: sec(t, BINA) });
      else alanlar.push({ id, hal: halkalar, delik, t: sec(t, [...ALAN_ANAHTAR, 'name', 'religion', 'sport']) });
    }
  }
};
/** Yol parçalarını halkalara birleştirir */
function birlestir(l) {
  const kalan = l.map((x) => Array.from(x)), hal = []; birlestir.acik = 0;
  while (kalan.length) {
    let c = kalan.pop();
    for (let d = true; d && c[0] !== c[c.length - 1];) { d = false;
      for (let i = 0; i < kalan.length; i++) { const p = kalan[i], s = c[c.length - 1];
        if (p[0] === s) c = c.concat(p.slice(1)); else if (p[p.length - 1] === s) c = c.concat(p.reverse().slice(1)); else if (p[p.length - 1] === c[0]) c = p.concat(c.slice(1)); else if (p[0] === c[0]) c = p.reverse().concat(c.slice(1)); else continue;
        kalan.splice(i, 1); d = true; break; } }
    if (c.length > 3 && c[0] === c[c.length - 1]) hal.push(c); else { birlestir.acik++; if (c.length > 8) hal.push([...c, c[0]]); }
  }
  return hal;
}
let p = 0, say = 0; const t0 = Date.now();
while (p < boy) {
  const n = oku(p, 4).readInt32BE(0), h = oku(p + 4, n); let tip = '', ds = 0;
  for (const [no, a, e] of new Pb(h).alan()) { if (no === 1) tip = h.toString('utf8', a, e); else if (no === 3) ds = a; }
  const govde = oku(p + 4 + n, ds); p += 4 + n + ds;
  if (tip !== 'OSMData') continue;
  let ham = null; for (const [no, a, e] of new Pb(govde).alan()) { if (no === 1) ham = govde.subarray(a, e); else if (no === 3) ham = inflateSync(govde.subarray(a, e)); }
  blok(ham);
  if (++say % 2000 === 0) console.log(Math.round(p / boy * 100) + '%', N, 'düğüm', yolRef.size, 'yol', Math.round((Date.now() - t0) / 1000) + 'sn');
}
const o = { yollar, alanlar, binalar, kiyi, sular, noktalar, idari, hatlar, agaclar: Int32Array.from(agaclar) };
console.log(Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.length])), 'düğüm', N, Math.round((Date.now() - t0) / 1000) + 'sn');
writeFileSync('.yerel-veri/osm.v8', v8.serialize(o));
