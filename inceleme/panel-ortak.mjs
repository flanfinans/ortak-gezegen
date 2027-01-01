/**
 * Panelin GERÇEK sunucusunu bu bilgisayarda sınamak için ortak parçalar (panel-dene.mjs kullanır). Hiçbir dış adrese bağlanmaz.
 *  - ortakAlan(): bellekte boş bir Postgres (pglite) ve önünde Supabase'in panelin kullandığı uçları: /auth/v1/token, /rest/v1/<tablo>,
 *    /rest/v1/rpc/<işlev>. Rol, satır koruması ve hata kodları gerçek veritabanından gelir. Eski tabloların sütunları panel
 *    kodundan çıkarılmıştır (tahmin); İstanbul tabloları yayin/istanbul.sql'in kendisidir.
 *  - panelAc(): verilen klasördeki app.py'yi çalıştırır (yayındaki kodun aynısı). Dışarı çıkan bağlantılar ölü bir vekile yönlenir.
 *  - modulYolu(): tarayıcıda modülün yayın adresini verilen dist/ klasöründen karşılar, başka her adresi keser ve sayar.
 */
import { createHash, createHmac, pbkdf2Sync, randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const yerel = createRequire(new URL('../.yerel-arac/package.json', import.meta.url));
export const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
export const HESAP = { ferhat: '00000000-0000-4000-8000-000000000001', volkan: '00000000-0000-4000-8000-000000000002' };

const ESKI_TABLOLAR = `
create role anon nologin; create role authenticated nologin; create schema auth; grant usage on schema auth, public to anon, authenticated;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('sinama.uid', true), '')::uuid $$;
grant execute on function auth.uid() to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant execute on functions to anon, authenticated;
create schema realtime; grant usage on schema realtime to anon, authenticated;
create table realtime.messages (sira bigint generated always as identity, id uuid default gen_random_uuid(), topic text not null, extension text not null, payload jsonb, event text, private boolean default false, inserted_at timestamptz default clock_timestamp());
alter table realtime.messages enable row level security; grant select, insert on realtime.messages to anon, authenticated;
create function realtime.topic() returns text language sql stable as $$ select nullif(current_setting('realtime.topic', true), '') $$;
create function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language plpgsql as $$ begin insert into realtime.messages (payload, event, topic, private, extension) values (payload, event, topic, private, 'broadcast'); end $$;
create table public.ortak_taraflar (kullanici_id uuid primary key, ad text not null);
insert into public.ortak_taraflar values ('${HESAP.ferhat}', 'Ferhat'), ('${HESAP.volkan}', 'Volkan');
create function public.ortak_ben() returns text language sql stable security definer set search_path = '' as $$ select ad from public.ortak_taraflar where kullanici_id = auth.uid() $$;
create table public.ortak_yapilar (id bigint generated always as identity primary key, tur text not null, renk text not null, ad text default '', aci float8 not null, uzaklik float8 not null,
  ekleyen text default public.ortak_ben(), ekleyen_id uuid default auth.uid(), created_at timestamptz default clock_timestamp());
create table public.ortak_telsiz (id bigint generated always as identity primary key, metin text not null, ekleyen text default public.ortak_ben(), ekleyen_id uuid default auth.uid(), created_at timestamptz default clock_timestamp());
create table public.ortak_tercihler (kullanici_id uuid primary key default auth.uid(), gece boolean);
create table public.ortak_dart_oyuncular (id bigint generated always as identity primary key, ad text unique not null, created_at timestamptz default clock_timestamp());
insert into public.ortak_dart_oyuncular (ad) values ('Ferhat'), ('Volkan');
create table public.ortak_dart_seriler (id bigint generated always as identity primary key, no int not null, oyuncu1 text, oyuncu2 text, mac_degeri int, odendi boolean default false, odeme_tarihi timestamptz,
  odeyen text, olusturan text default public.ortak_ben(), created_at timestamptz default clock_timestamp());
create table public.ortak_dart_maclar (id uuid primary key default gen_random_uuid(), seri_id bigint references public.ortak_dart_seriler(id), oyuncu1 text not null, oyuncu2 text not null, skor1 int not null, skor2 int not null,
  oyunlar jsonb, kazanan text, kaybeden text, oyun_ucreti int, baslangic timestamptz not null, bitis timestamptz not null, planlanan_bitis timestamptz, ekleyen text default public.ortak_ben(), ekleyen_id uuid default auth.uid(),
  silindi boolean default false, silen text, silme_zamani timestamptz, created_at timestamptz default clock_timestamp());
create function public.dart_ekle() returns trigger language plpgsql security definer set search_path = '' as $$
declare s bigint; begin
  new.kazanan := case when new.skor1 > new.skor2 then new.oyuncu1 else new.oyuncu2 end; new.kaybeden := case when new.skor1 > new.skor2 then new.oyuncu2 else new.oyuncu1 end;
  select x.id into s from public.ortak_dart_seriler x where not exists (select 1 from public.ortak_dart_maclar m where m.seri_id = x.id and not m.silindi group by m.kazanan having count(*) >= 5) order by x.no desc limit 1;
  if s is null then insert into public.ortak_dart_seriler (no, oyuncu1, oyuncu2, mac_degeri, olusturan) values (coalesce((select max(no) from public.ortak_dart_seriler), 0) + 1, new.oyuncu1, new.oyuncu2, new.oyun_ucreti, public.ortak_ben()) returning id into s; end if;
  new.seri_id := s; return new; end $$;
create trigger dart_ekle before insert on public.ortak_dart_maclar for each row execute function public.dart_ekle();
create table public.ortak_sahne (anahtar text primary key, deger jsonb not null, surum int not null default 1, degistiren_ad text default public.ortak_ben(), updated_at timestamptz default clock_timestamp());
create table public.ortak_sahne_gecmis (id bigint generated always as identity primary key, anahtar text, islem text, eski jsonb, yeni jsonb, eski_surum int, yeni_surum int, degistiren_ad text, created_at timestamptz default clock_timestamp());
create function public.sahne_degis() returns trigger language plpgsql security definer set search_path = '' as $$ begin
  if tg_op = 'UPDATE' then new.surum := old.surum + 1; end if; new.degistiren_ad := public.ortak_ben(); new.updated_at := clock_timestamp();
  insert into public.ortak_sahne_gecmis (anahtar, islem, eski, yeni, eski_surum, yeni_surum, degistiren_ad) values (new.anahtar, tg_op, case when tg_op = 'UPDATE' then old.deger end, new.deger, case when tg_op = 'UPDATE' then old.surum end, new.surum, public.ortak_ben()); return new; end $$;
create trigger sahne_degis before insert or update on public.ortak_sahne for each row execute function public.sahne_degis();
create function public.ortak_sahne_geri_al(gecmis_id bigint) returns setof public.ortak_sahne language sql security definer set search_path = '' as $$
  update public.ortak_sahne s set deger = g.eski from public.ortak_sahne_gecmis g where g.id = gecmis_id and s.anahtar = g.anahtar and g.eski is not null returning s.* $$;
do $$ declare t text; begin foreach t in array array['ortak_yapilar','ortak_telsiz','ortak_tercihler','ortak_dart_oyuncular','ortak_dart_seriler','ortak_dart_maclar','ortak_sahne','ortak_sahne_gecmis','ortak_taraflar'] loop
  execute format('alter table public.%I enable row level security', t); execute format('revoke all on public.%I from anon', t);
  if t not in ('ortak_yapilar', 'ortak_tercihler', 'ortak_taraflar') then execute format('create policy p on public.%I to authenticated using (public.ortak_ben() is not null) with check (public.ortak_ben() is not null)', t); end if; end loop; end $$;
create policy oku on public.ortak_yapilar for select to authenticated using (public.ortak_ben() is not null); create policy ekle on public.ortak_yapilar for insert to authenticated with check (ekleyen_id = auth.uid()); create policy sil on public.ortak_yapilar for delete to authenticated using (ekleyen_id = auth.uid());
create policy benim on public.ortak_tercihler to authenticated using (kullanici_id = auth.uid()) with check (kullanici_id = auth.uid());
revoke delete, truncate on all tables in schema public from authenticated; grant delete on public.ortak_yapilar to authenticated;
`;

/** Supabase'in panelin kullandığı kadarı; istek sayaçları ve "kesinti" anahtarıyla. tls: {key, cert} verilirse yayındaki gibi şifreli bağlantı */
export async function ortakAlan(tls = null) {
  const { PGlite } = await import(pathToFileURL(yerel.resolve('@electric-sql/pglite')).href);
  const db = new PGlite(); await db.exec(ESKI_TABLOLAR);
  const anahtar = randomBytes(12).toString('hex'), hesaplar = Object.fromEntries(Object.keys(HESAP).map((k) => [k, randomBytes(9).toString('hex')])), jeton = new Map();
  const d = { db, anahtar, hesaplar, sayac: {}, bayt: {}, oturumsuz: new Set(), kesik: false, gecikme: 0, baglanti: 0, adres: '' };
  const kod = (e, uid) => ({ P0001: 400, 42501: uid ? 403 : 401, '42P01': 404, 23505: 409, 23503: 409 })[e.code] ?? 400;
  const calistir = (uid, is, salt) => db.transaction(async (t) => { if (salt) await t.exec('set transaction read only'); await t.query(`select set_config('sinama.uid', $1, true)`, [uid ?? '']); await t.exec(`set local role ${uid ? 'authenticated' : 'anon'}`); return is(t); });
  const ad = (x) => { if (!/^[a-z_][a-z0-9_]*$/.test(x)) throw Object.assign(new Error('ad'), { code: 'PGRST100' }); return `"${x}"`; };
  const isle = async (yontem, u, govde, uid, tercih) => {
    const yol = u.pathname.replace('/rest/v1/', ''), q = u.searchParams;
    if (yol.startsWith('rpc/')) {
      const f = (await db.query(`select p.proargnames a, p.proargtypes::regtype[]::text[] t, p.pronargs n, p.pronargdefaults v, p.provolatile o, p.proretset s, p.prorettype::regtype::text r from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = $1`, [yol.slice(4)])).rows
        .find((x) => { const adlar = (x.a ?? []).slice(0, x.n), g = Object.keys(govde ?? {}); return g.every((k) => adlar.includes(k)) && adlar.slice(0, x.n - x.v).every((k) => g.includes(k)); });
      if (!f) return [404, { code: 'PGRST202', message: 'Could not find the function' }];
      const g = Object.entries(govde ?? {}), arg = g.map(([k], i) => `${ad(k)} => $${i + 1}::${f.t[f.a.indexOf(k)]}`), deger = g.map(([k, v]) => (v !== null && /json/.test(f.t[f.a.indexOf(k)]) ? JSON.stringify(v) : v === null || typeof v === 'boolean' ? v : Array.isArray(v) ? `{${v.map((x) => JSON.stringify(String(x))).join(',')}}` : String(v)));
      const r = await calistir(uid, (t) => t.query(f.s ? `select to_jsonb(x) j from public.${ad(yol.slice(4))}(${arg}) x` : `select to_jsonb(public.${ad(yol.slice(4))}(${arg})) j`, deger), f.o !== 'v');
      return f.r === 'void' ? [204, undefined] : [200, f.s ? r.rows.map((x) => x.j) : r.rows[0].j];
    }
    const tablo = ad(yol); if (!(await db.query(`select to_regclass('public.' || $1) t`, [tablo])).rows[0].t) return [404, { code: 'PGRST205', message: 'Could not find the table' }];
    const p = [], kosul = [...q].filter(([k]) => !['select', 'order', 'limit', 'offset', 'on_conflict'].includes(k)).map(([k, v]) => { const g = v.match(/^gt\.(\d+)$/); if (g) { p.push(g[1]); return `${ad(k)} > $${p.length}::bigint`; } if (!v.startsWith('eq.')) throw Object.assign(new Error('süzgeç'), { code: 'PGRST100' }); p.push(v.slice(3)); return `${ad(k)}::text = $${p.length}`; }), ner = kosul.length ? ` where ${kosul.join(' and ')}` : '';
    const sut = (q.get('select') ?? '*') === '*' ? '*' : q.get('select').split(',').map(ad).join(','), temsil = /return=representation/.test(tercih ?? '');
    if (yontem === 'GET') { const sira = q.get('order') ? ' order by ' + q.get('order').split(',').map((x) => { const [c, y] = x.split('.'); return `${ad(c)} ${y === 'desc' ? 'desc' : 'asc'}`; }).join(',') : ''; const r = await calistir(uid, (t) => t.query(`select to_jsonb(x) j from (select ${sut} from public.${tablo}${ner}${sira} limit ${Math.min(1000, Number(q.get('limit') ?? 1000))} offset ${Number(q.get('offset') ?? 0)}) x`, p)); return [200, r.rows.map((x) => x.j)]; }
    if (yontem === 'POST') { const g = Object.entries(govde), cak = q.get('on_conflict'), r = await calistir(uid, (t) => t.query(`insert into public.${tablo} as h (${g.map(([k]) => ad(k))}) select ${g.map(([k]) => `x.${ad(k)}`)} from jsonb_populate_record(null::public.${tablo}, $1) x${cak ? ` on conflict (${ad(cak)}) do update set ${g.map(([k]) => `${ad(k)} = excluded.${ad(k)}`)}` : ''}${temsil ? ' returning to_jsonb(h) j' : ''}`, [JSON.stringify(govde)])); return [201, temsil ? r.rows.map((x) => x.j) : undefined]; }
    if (yontem === 'PATCH') { const g = Object.entries(govde); p.push(JSON.stringify(govde)); const r = await calistir(uid, (t) => t.query(`update public.${tablo} as h set ${g.map(([k]) => `${ad(k)} = (jsonb_populate_record(null::public.${tablo}, $${p.length})).${ad(k)}`)}${ner} returning to_jsonb(h) j`, p)); return [200, r.rows.map((x) => x.j)]; }
    if (yontem === 'DELETE') { const r = await calistir(uid, (t) => t.query(`delete from public.${tablo} as h${ner} returning to_jsonb(h) j`, p)); return [200, r.rows.map((x) => x.j)]; }
    return [405, {}];
  };
  const s = (tls ? https : http).createServer(tls ?? {}, async (i, y) => {
    const u = new URL(i.url, 'http://x'), parca = []; for await (const c of i) parca.push(c); if (d.kesik) { i.socket.destroy(); return; } if (d.gecikme) await bekle(d.gecikme);
    const cevap = (k, v) => { const g = v === undefined ? '' : JSON.stringify(v), q = `${i.method} ${u.pathname.replace('/rest/v1/', '')}`; d.bayt[q] = (d.bayt[q] ?? 0) + Buffer.byteLength(g); y.writeHead(k, { 'Content-Type': 'application/json' }); y.end(g); void yayinla(); }, ham = Buffer.concat(parca).toString(), govde = ham ? JSON.parse(ham) : null;
    if (i.headers.apikey !== anahtar) return cevap(401, { message: 'No API key' });
    if (u.pathname === '/auth/v1/token') {
      const ben = Object.keys(HESAP).find((k) => (u.searchParams.get('grant_type') === 'password' ? govde.email === k && govde.password === hesaplar[k] : jeton.get(govde.refresh_token) === k)); if (!ben) return cevap(400, { error: 'invalid_grant' });
      const a = randomBytes(20).toString('hex'), r = randomBytes(20).toString('hex'); jeton.set(a, ben); jeton.set(r, ben); return cevap(200, { access_token: a, refresh_token: r, expires_in: 3600, user: { id: HESAP[ben] } });
    }
    const yetki = i.headers.authorization, ben = yetki ? jeton.get(yetki.replace('Bearer ', '')) : null; if (yetki && !ben) return cevap(401, { code: 'PGRST301', message: 'JWT expired' });
    const ozet = `${i.method} ${u.pathname.replace('/rest/v1/', '')}`; d.sayac[ozet] = (d.sayac[ozet] ?? 0) + 1; if (!ben) d.oturumsuz.add(ozet);
    try { cevap(...(await isle(i.method, u, govde, ben && HESAP[ben], i.headers.prefer))); } catch (e) { cevap(kod(e, ben), { code: e.code, message: e.message }); }
  });
  // Realtime'ın panelin kullandığı kadarı (docs: realtime/protocol, realtime/authorization): özel kanal, katılma izni gerçek RLS kuralından gelir, yazma yok
  // wsAcik=false: bağlantı hiç kurulamaz · wsSagir=true: kanal açık görünür ama haber gelmez
  const hatlar = new Set(); let sonHaber = 0, yolda = Promise.resolve(); Object.assign(d, { ws: { ileti: 0, bayt: 0, katilma: 0, ret: 0 }, wsAcik: true, wsSagir: false, wsKapat: () => { for (const h of hatlar) h.soket.destroy(); }, wsSayi: () => hatlar.size });
  const cerceve = (v, tur = 1) => { const b = Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)), n = b.length; return Buffer.concat([n < 126 ? Buffer.from([0x80 | tur, n]) : n < 65536 ? Buffer.from([0x80 | tur, 126, n >> 8, n & 255]) : (() => { const x = Buffer.alloc(10); x[0] = 0x80 | tur; x[1] = 127; x.writeBigUInt64BE(BigInt(n), 2); return x; })(), b]); };
  const yolla = (h, v) => { const c = cerceve(v); d.ws.bayt += c.length; h.soket.write(c); };
  const yayinla = () => (yolda = yolda.then(async () => { const l = (await db.query('select sira, topic, event, payload, private from realtime.messages where sira > $1 order by sira', [sonHaber])).rows; if (!l.length) return; sonHaber = Number(l.at(-1).sira); if (d.wsSagir || d.kesik) return; if (d.gecikme) await bekle(d.gecikme);
    for (const m of l) for (const h of hatlar) if (m.private && h.konu.has(m.topic)) { d.ws.ileti++; yolla(h, { ref: null, topic: `realtime:${m.topic}`, event: 'broadcast', payload: { event: m.event, type: 'broadcast', payload: m.payload, meta: { id: randomBytes(16).toString('hex') } } }); } }).catch(() => null)); d.yayinla = yayinla;
  const girebilir = (uid, konu) => db.transaction(async (t) => { await t.query(`insert into realtime.messages (topic, extension, private) values ($1, 'broadcast', true)`, [konu]); await t.query(`select set_config('sinama.uid', $1, true), set_config('realtime.topic', $2, true)`, [uid ?? '', konu]); await t.exec(`set local role ${uid ? 'authenticated' : 'anon'}`); const n = (await t.query('select count(*)::int n from realtime.messages where topic = $1', [konu])).rows[0].n; await t.rollback(); return n > 0; }).catch(() => false);
  s.on('upgrade', (i, soket) => {
    const u = new URL(i.url, 'http://x'); soket.on('error', () => null); if (!d.wsAcik || d.kesik || u.pathname !== '/realtime/v1/websocket' || u.searchParams.get('apikey') !== anahtar) { soket.end('HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\n\r\n'); return; }
    soket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${createHash('sha1').update(i.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')}\r\n\r\n`);
    const h = { soket, konu: new Set() }; hatlar.add(h); soket.on('close', () => hatlar.delete(h)); soket.on('end', () => soket.end()); let b = Buffer.alloc(0);
    soket.on('data', async (x) => { b = Buffer.concat([b, x]);
      for (;;) { if (b.length < 6) return; let n = b[1] & 127, o = 2; if (!(b[1] & 128)) return soket.destroy(); if (n === 126) { n = b.readUInt16BE(2); o = 4; } else if (n === 127) { n = Number(b.readBigUInt64BE(2)); o = 10; } if (b.length < o + 4 + n) return; const m = b.subarray(o, o + 4), g = Buffer.from(b.subarray(o + 4, o + 4 + n)).map((c, k) => c ^ m[k & 3]), tur = b[0] & 15; b = b.subarray(o + 4 + n);
        if (tur === 8) { soket.end(); return; } if (tur === 9) { soket.write(cerceve(g.toString(), 10)); continue; } if (tur !== 1) continue; const v = JSON.parse(g.toString()), cevapla = (status, response = {}) => yolla(h, { topic: v.topic, event: 'phx_reply', ref: v.ref, payload: { status, response } });
        if (v.event === 'heartbeat') cevapla('ok'); else if (v.event === 'access_token') { if (!jeton.get(v.payload.access_token)) { yolla(h, { topic: v.topic, event: 'phx_close', ref: null, payload: {} }); h.konu.clear(); } }
        else if (v.event === 'phx_join') { const ben = jeton.get(v.payload.access_token), konu = v.topic.replace('realtime:', ''), ol = v.payload.config?.private === true && await girebilir(ben && HESAP[ben], konu); if (ol) { h.konu.add(konu); d.ws.katilma++; } else d.ws.ret++; cevapla(ol ? 'ok' : 'error', ol ? { postgres_changes: [] } : { reason: 'Unauthorized: You do not have permissions to read from this Channel topic' }); }
        else if (v.event === 'broadcast') cevapla('error'); } });
  });
  s.on('connection', () => { d.baglanti++; }); await new Promise((r) => s.listen(0, '127.0.0.1', r)); d.adres = `${tls ? 'https' : 'http'}://127.0.0.1:${s.address().port}`;
  d.kapat = async () => { d.wsKapat(); s.closeAllConnections(); s.close(); await db.close(); }; d.kur = async (iki = true) => { await db.exec(readFileSync('yayin/istanbul.sql', 'utf8')); if (iki) for (const n of [2, 3, 4, 5]) await db.exec(readFileSync(`yayin/istanbul-${n}.sql`, 'utf8')); }; d.geriAl = () => db.exec(readFileSync('yayin/istanbul-geri-al.sql', 'utf8'));
  /** Bir oyuncu adına biten maç yazar (dart programının yaptığı gibi) */
  d.say = async (sql, p) => (await db.query(sql, p)).rows; return d;
}

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function totp(anahtar, kay = 0) {
  let bit = ''; for (const c of anahtar) bit += B32.indexOf(c).toString(2).padStart(5, '0'); const a = Buffer.from(bit.match(/.{8}/g).map((x) => parseInt(x, 2))), s = Buffer.alloc(8); s.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000) + kay));
  const h = createHmac('sha1', a).update(s).digest(), o = h[19] & 15; return String((h.readUInt32BE(o) & 0x7fffffff) % 1000000).padStart(6, '0');
}

/** Panelin kendi app.py'si; hesap: ortak alandaki taraf */
/** kota: [araç, yüzde] sunucuyu işlemci kotasıyla çalıştırır (yayındaki küçük sunucunun taklidi) */
export async function panelAc({ klasor, alan, hesap, port, ek = {}, hazirla, kota = null }) {
  const depo = mkdtempSync(join(tmpdir(), 'panel-sinama-')), sifre = randomBytes(9).toString('hex'), tuz = randomBytes(16), kodAnahtari = [...randomBytes(32)].map((x) => B32[x & 31]).join('');
  const env = { PATH: process.env.PATH, HOME: depo, PORT: String(port), YEREL_DEPO: depo, PYTHONDONTWRITEBYTECODE: '1', GIRIS_EPOSTA: 'sinama@ornek.invalid', GIRIS_SIFRE_OZETI: `pbkdf2$sha256$1000$${tuz.toString('base64')}$${pbkdf2Sync(sifre, tuz, 1000, 32, 'sha256').toString('base64')}`,
    GIRIS_KOD_ANAHTARI: kodAnahtari, OTURUM_ANAHTARI: randomBytes(16).toString('hex'), AJAN_ANAHTARI_OZETI: createHash('sha256').update(randomBytes(16)).digest('hex'), HTTP_PROXY: 'http://127.0.0.1:9', HTTPS_PROXY: 'http://127.0.0.1:9', NO_PROXY: '127.0.0.1,localhost',
    ...(alan ? { ORTAK_ALAN_URL: alan.adres, ORTAK_ALAN_ANAHTAR: alan.anahtar, ORTAK_ALAN_EPOSTA: hesap, ORTAK_ALAN_SIFRE: alan.hesaplar[hesap] } : {}), ...ek }; hazirla?.(depo);
  const s = spawn(kota ? kota[0] : 'python3', kota ? [String(kota[1]), 'python3', 'app.py'] : ['app.py'], { cwd: klasor, env, stdio: ['ignore', 'pipe', 'pipe'] }), p = { kok: `http://127.0.0.1:${port}`, gunluk: '', cerez: '', env, pid: s.pid };
  s.stdout.on('data', (x) => { p.gunluk += x; }); s.stderr.on('data', (x) => { p.gunluk += x; }); for (let i = 0; !/paneli açık/.test(p.gunluk); i++) { if (i > (kota ? 1200 : 100)) throw new Error(`panel açılmadı: ${p.gunluk.slice(0, 600)}`); await bekle(100); }
  p.kapat = () => s.kill(); p.girisBilgisi = () => ({ eposta: env.GIRIS_EPOSTA, sifre, kod: totp(kodAnahtari) });
  /** Giriş sayfasının kendisiyle oturum açar */
  p.giris = async () => { const r = await fetch(`${p.kok}/giris`, { method: 'POST', redirect: 'manual', headers: { Origin: p.kok, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ ...p.girisBilgisi(), sonra: '/' }) }); if (r.status !== 303) throw new Error(`giriş ${r.status}`); p.cerez = r.headers.get('set-cookie').split(';')[0]; };
  p.ortak = async () => { const r = await fetch(`${p.kok}/api/ortak`, { headers: { Cookie: p.cerez, 'X-Ofis-Panel': '1' } }); return { kod: r.status, ...(await r.json()) }; };
  p.islem = async (islem, veri = {}) => { const r = await fetch(`${p.kok}/api/ortak/islem`, { method: 'POST', headers: { Cookie: p.cerez, Origin: p.kok, 'X-Ofis-Panel': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ islem, veri }) }), c = await r.json(); return r.ok ? c.veri : { HATA: r.status, metin: c.hata }; };
  p.izle = async (yol, v, ek = {}) => { const r = await fetch(`${p.kok}/izle/${yol}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...ek }, body: JSON.stringify(v) }); return { kod: r.status, ...(await r.json()) }; };
  return p;
}

export const YAYIN = 'https://flanfinans.github.io/ortak-gezegen/';
const TUR = { js: 'text/javascript', css: 'text/css', json: 'application/json', html: 'text/html', bin: 'application/octet-stream' };
/** Modülün yayın adresini bu bilgisayardaki derlemeden verir (GitHub Pages düzeni); başka her dış adres kesilir */
export async function modulYolu(baglam, dist, kayit = { disari: [], bayt: 0, dosya: 0, liste: [] }) {
  await baglam.route((u) => u.hostname !== '127.0.0.1' && !['blob:', 'data:'].includes(u.protocol), (r) => {
    const a = r.request().url(); if (!a.startsWith(YAYIN)) { kayit.disari.push(a.slice(0, 120)); return r.abort(); } const yol = new URL(a).pathname.replace('/ortak-gezegen/', '');
    const baslik = { 'access-control-allow-origin': '*' }; if (yol === 'kanal.json') return r.fulfill({ status: 200, headers: baslik, contentType: 'application/json', body: JSON.stringify({ guncel: 'sinama', gecmis: [], zaman: '' }) });
    const y = yol.startsWith('v/') ? join(dist, yol) : join(dist, yol.replace('s/sinama/', '')); if (/\.\./.test(yol) || !existsSync(y)) return r.fulfill({ status: 404, headers: baslik, body: '' });
    const veri = readFileSync(y); kayit.bayt += veri.length; kayit.dosya++; kayit.liste.push([yol, veri.length]); return r.fulfill({ status: 200, headers: baslik, contentType: TUR[y.split('.').pop()] ?? 'application/octet-stream', body: veri });
  });
  return kayit;
}
export async function tarayici() {
  const { chromium } = yerel('playwright');
  return chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding',
    '--disable-background-networking', '--disable-component-update', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1'] });
}
export const klasorAc = (k) => mkdirSync(k, { recursive: true });
