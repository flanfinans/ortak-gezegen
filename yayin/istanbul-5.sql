-- İstanbul oyunu · beşinci yayın: Autodarts bağlantısı (tarayıcı eklentisinin yolladığı skor).
-- Yerelde sınandı: npm run dene:sql
-- Önce yayin/istanbul.sql, -2, -3 ve -4 çalışmış olmalı. İkinci kez çalıştırmak zarar vermez.
-- SÜREN SET VARKEN ÇALIŞMAZ (kendisi durur, hiçbir şey değişmez). Çalışmadan önce kayıtların kilitli bir kopyasını alır (ortak_yedek_5_...).
-- BAĞLANTI KAPALI BAŞLAR: oyunun "Maç ayarı" bölümünden açılana kadar bugünkü okuma aynen sürer.
-- DİKKAT: istanbul.sql, -2, -3 ya da -4 sonradan yeniden çalıştırılırsa bu dosya da ardından yine çalıştırılır.
-- Geri alma: yayin/istanbul-5-geri-al.sql. Hiçbir kayıt silinmez.
--
-- Kuralların aslı src/ortak/istanbul/oto.ts (OtoOda); inceleme/sql-dene.mjs ikisini karşılaştırır.
-- Eklentinin anahtarı yalnız ortak_istanbul_oto_yaz'ı işe yaratır: maçın skor karesini bırakır, hiçbir şey okuyamaz.

begin;

do $$ begin
  if to_regclass('public.ortak_istanbul_degisiklikler') is null then raise exception 'Önce yayin/istanbul-4.sql çalıştırılmalı.'; end if;
  if exists (select 1 from public.ortak_istanbul_canli c where c.durum in ('suruyor','bitti','kaydediliyor') and jsonb_array_length(c.e) > 0
              and (extract(epoch from clock_timestamp()) * 1000)::bigint - c.guncel < 21600000) then
    raise exception 'Süren bir set var. Set bitip kaydedilince yeniden çalıştır; şimdi hiçbir şey değişmedi.';
  end if;
end $$;

-- ============================ 1. YEDEK ============================
do $$
declare t text;
begin
  foreach t in array array['ortak_dart_maclar','ortak_dart_seriler','ortak_istanbul_hamleler','ortak_istanbul_canli','ortak_istanbul_planlar','ortak_istanbul_sohbet','ortak_istanbul_degisiklikler'] loop
    if to_regclass('public.ortak_yedek_5_' || substr(t, 7)) is null then
      execute format('create table public.%I as table public.%I', 'ortak_yedek_5_' || substr(t, 7), t);
      execute format('alter table public.%I enable row level security', 'ortak_yedek_5_' || substr(t, 7));
      execute format('revoke all on public.%I from public, anon, authenticated', 'ortak_yedek_5_' || substr(t, 7));
    end if;
  end loop;
end $$;

-- ============================ 2. TABLOLAR ============================
-- Bağlanan bilgisayarlar. Anahtarın kendisi saklanmaz, özeti saklanır
create table if not exists public.ortak_istanbul_oto_bag (
  id         bigint generated always as identity primary key,
  kim        text   not null check (kim in ('ferhat','volkan')),
  ozet       text   not null unique check (ozet ~ '^[0-9a-f]{64}$'),
  an         bigint not null,
  son        bigint not null default 0,                          -- eklenti en son ne zaman ses verdi
  kaldirildi bigint, kaldiran text
);
-- Tek satır: ayar, son skor karesi, hangi hesabın kim olduğu
create table if not exists public.ortak_istanbul_oto (
  tek      boolean primary key default true check (tek),
  acik     boolean not null default true,                        -- ana yol: baştan açık (Ferhat, 27.12.2026)
  no       bigint  not null default 0,                           -- karenin sırası
  an       bigint  not null default 0, deg bigint not null default 0, sayfa bigint not null default 0,
  sahip    bigint  not null default 0,                           -- skoru alınan bilgisayar
  kare     jsonb   check (octet_length(kare::text) <= 9000),
  soru     jsonb, soru_an bigint not null default 0,
  kim      jsonb   not null default '{}',                        -- hesap → 1 Ferhat, 2 Volkan
  degil    jsonb   not null default '[]',                        -- bizim olmayan çiftler
  maclar   jsonb   not null default '{}',                        -- Autodarts maçı → hangi set, kaçıncı leg
  okuyan   text, okuyan_an bigint not null default 0, okuyan_al int not null default 0   -- puanı yazan cihaz
);
insert into public.ortak_istanbul_oto (tek) values (true) on conflict do nothing;
alter table public.ortak_istanbul_oto_bag enable row level security;
alter table public.ortak_istanbul_oto enable row level security;
revoke all on public.ortak_istanbul_oto_bag, public.ortak_istanbul_oto from public, anon, authenticated;

-- ============================ 3. KARE ============================
create or replace function public.ortak_istanbul_oto_tam(p jsonb, az int, cok int) returns boolean language sql immutable set search_path = ''
as $$ select coalesce(jsonb_typeof(p) = 'number' and p::text ~ '^\d{1,5}$' and (case when p::text ~ '^\d{1,5}$' then (p::text)::int end) between az and cok, false) $$;
create or replace function public.ortak_istanbul_oto_biten(p jsonb) returns int language sql immutable set search_path = ''
as $$ select count(*)::int from jsonb_array_elements(p->'l') q(v) where q.v ? 'w' $$;
-- Biçim doğruysa yalnız bilinen alanlardan yeniden kurulmuş kare, değilse null
create or replace function public.ortak_istanbul_oto_sade(p jsonb) returns jsonb
  language plpgsql immutable set search_path = ''
as $$
declare v jsonb; q jsonb; l jsonb := '[]'; ki jsonb := '[]'; o jsonb; c jsonb := 'null';
begin
  if jsonb_typeof(p) is distinct from 'object' or octet_length(p::text) > 9000 or not public.ortak_istanbul_oto_tam(p->'e', 1, 99) or not public.ortak_istanbul_oto_tam(p->'ta', 2, 1001)
     or jsonb_typeof(p->'am') is distinct from 'string' or p->>'am' !~ '^[0-9A-Za-z_-]{4,80}$' or jsonb_typeof(p->'kisi') is distinct from 'array' or jsonb_typeof(p->'l') is distinct from 'array' then return null; end if;
  if jsonb_array_length(p->'kisi') <> 2 or jsonb_array_length(p->'l') > 40 then return null; end if;
  for v in select * from jsonb_array_elements(p->'kisi') loop
    if jsonb_typeof(v) <> 'object' or jsonb_typeof(v->'k') is distinct from 'string' or jsonb_typeof(v->'ad') is distinct from 'string' or length(v->>'k') not between 2 and 40 or length(v->>'ad') > 40 then return null; end if;
    ki := ki || jsonb_build_array(jsonb_build_object('k', v->>'k', 'ad', v->>'ad'));
  end loop;
  if ki->0->>'k' = ki->1->>'k' then return null; end if;
  for v in select * from jsonb_array_elements(p->'l') loop
    if jsonb_typeof(v) <> 'object' or not public.ortak_istanbul_oto_tam(v->'s', 0, 1) or jsonb_typeof(v->'k') is distinct from 'array' or jsonb_typeof(v->'p') is distinct from 'array' then return null; end if;
    if jsonb_array_length(v->'k') <> 2 or jsonb_array_length(v->'p') > 200 or exists (select 1 from jsonb_array_elements(v->'k') z(n) where not public.ortak_istanbul_oto_tam(z.n, 0, 1001))
       or exists (select 1 from jsonb_array_elements(v->'p') z(n) where not public.ortak_istanbul_oto_tam(z.n, 0, 180)) then return null; end if;
    o := jsonb_build_object('s', v->'s', 'k', v->'k', 'p', v->'p');
    if v ? 'x' then
      if jsonb_typeof(v->'x') <> 'array' then return null; end if;
      for q in select * from jsonb_array_elements(v->'x') loop
        if jsonb_typeof(q) <> 'array' then return null; end if; if jsonb_array_length(q) <> 2 or not public.ortak_istanbul_oto_tam(q->0, 0, 200) or q->1 not in ('"t"', '"d"') then return null; end if;
      end loop; o := o || jsonb_build_object('x', v->'x');
    end if;
    if v ? 'w' then if not public.ortak_istanbul_oto_tam(v->'w', 0, 1) then return null; end if; o := o || jsonb_build_object('w', v->'w'); end if;
    if v ? 'o' then if not public.ortak_istanbul_oto_tam(v->'o', 0, 3) then return null; end if; o := o || jsonb_build_object('o', v->'o'); end if;
    if v ? 'g' then if v->'g' <> '1' then return null; end if; o := o || '{"g":1}'; end if;
    l := l || jsonb_build_array(o);
  end loop;
  if not p ? 'c' then return null; end if;
  if jsonb_typeof(p->'c') <> 'null' then
    v := p->'c'; if jsonb_typeof(v) <> 'object' or not public.ortak_istanbul_oto_tam(v->'p', 0, 1) or jsonb_typeof(v->'o') is distinct from 'array' then return null; end if;
    if jsonb_array_length(v->'o') > 3 or exists (select 1 from jsonb_array_elements(v->'o') z(n) where jsonb_typeof(z.n) <> 'string' or (z.n #>> '{}') !~ '^(0|25|BULL|[DT]?([1-9]|1[0-9]|20))$') then return null; end if;
    c := jsonb_build_object('p', v->'p', 'o', v->'o') || case when v->'b' = '1' then '{"b":1}'::jsonb else '{}'::jsonb end;
  end if;
  return jsonb_build_object('e', p->'e', 'am', p->'am', 'ta', p->'ta', 'kisi', ki, 'l', l, 'c', c) || case when p->'bit' = '1' then '{"bit":1}'::jsonb else '{}'::jsonb end;
end $$;
-- İki hesabın oyuncuları; ikisi de eşleşmiş ve farklı değilse null
create or replace function public.ortak_istanbul_oto_yer(p_kim jsonb, p_kisi jsonb) returns jsonb language sql immutable set search_path = ''
as $$ select case when p_kim->(p_kisi->0->>'k') is not null and p_kim->(p_kisi->1->>'k') is not null and p_kim->(p_kisi->0->>'k') <> p_kim->(p_kisi->1->>'k') then jsonb_build_array(p_kim->(p_kisi->0->>'k'), p_kim->(p_kisi->1->>'k')) end $$;

-- ============================ 4. EKLENTİNİN TEK KAPISI ============================
-- Cevapta yalnız "aldım" bilgisi vardır; maç, sohbet, para, kayıt hiçbir şey dönmez
create or replace function public.ortak_istanbul_oto_yaz(p_anahtar text, p_veri jsonb, p_yokla boolean default false) returns jsonb
  language plpgsql security definer set search_path = ''
as $$
declare an_ bigint := public.ortak_istanbul_simdi(); b public.ortak_istanbul_oto_bag; t public.ortak_istanbul_oto; k jsonb; cift text; yeni boolean; o_son bigint;
begin
  if p_anahtar is null or p_anahtar !~ '^[0-9a-f]{32}$' then return '{"ok":false,"neden":"anahtar"}'; end if;
  update public.ortak_istanbul_oto_bag x set son = an_ where x.ozet = public.ortak_istanbul_ozet(p_anahtar) and x.kaldirildi is null returning * into b;
  if not found then return '{"ok":false,"neden":"anahtar"}'; end if;
  select * into t from public.ortak_istanbul_oto x where x.tek for update;
  if not t.acik then return '{"ok":false,"neden":"kapali"}'; end if;
  if p_veri is null or jsonb_typeof(p_veri) = 'null' then update public.ortak_istanbul_oto set sayfa = an_ where tek; return '{"ok":true,"bizim":null}'; end if;
  k := public.ortak_istanbul_oto_sade(p_veri); if k is null then update public.ortak_istanbul_oto set sayfa = an_ where tek; return '{"ok":false,"neden":"gecersiz"}'; end if;
  cift := (k->'kisi'->0->>'k') || '|' || (k->'kisi'->1->>'k');
  if t.degil ? cift then update public.ortak_istanbul_oto set sayfa = an_ where tek; return '{"ok":true,"bizim":false}'; end if;
  if public.ortak_istanbul_oto_yer(t.kim, k->'kisi') is null then
    if t.kim ? (k->'kisi'->0->>'k') and t.kim ? (k->'kisi'->1->>'k') then update public.ortak_istanbul_oto set sayfa = an_ where tek; return '{"ok":true,"bizim":false}'; end if;
    update public.ortak_istanbul_oto set sayfa = an_, soru = k->'kisi', soru_an = an_ where tek; return '{"ok":true,"bizim":null}';   -- skor saklanmaz, yalnız iki ad sorulur
  end if;
  if not t.maclar ? (k->>'am') then   -- skor öbür bilgisayardan alınırken de not edilir: sıra gelene dek biten leg kaybolmasın
    t.maclar := t.maclar || jsonb_build_object(k->>'am', jsonb_build_object('ilk', an_, 'on', public.ortak_istanbul_oto_biten(k)));
    while (select count(*) from jsonb_object_keys(t.maclar)) > 40 loop t.maclar := t.maclar - (select z.ad from jsonb_each(t.maclar) z(ad, v) order by (z.v->>'ilk')::bigint, z.ad limit 1); end loop;
  end if;
  yeni := k is distinct from t.kare;
  if t.sahip <> b.id then
    select x.son into o_son from public.ortak_istanbul_oto_bag x where x.id = t.sahip and x.kaldirildi is null;
    if found and an_ - o_son < 45000 and (coalesce(p_yokla, false) or an_ - t.deg < 15000) then
      update public.ortak_istanbul_oto set sayfa = an_, soru = null, maclar = t.maclar where tek; return '{"ok":true,"bizim":true,"oteki":true}';
    end if;
  end if;
  update public.ortak_istanbul_oto set sayfa = an_, soru = null, maclar = t.maclar, sahip = b.id, an = an_, kare = k, no = t.no + case when yeni then 1 else 0 end, deg = case when yeni then an_ else t.deg end where tek;
  return '{"ok":true,"bizim":true}';
end $$;

-- ============================ 5. OYUNUN İŞLERİ ============================
-- 'canli-yaz' yolundan gelir (panele yeni işlem gerekmez). İki oyuncunun yetkisi birebir aynıdır
create or replace function public.ortak_istanbul_oto_is(p_k text, p_o jsonb) returns jsonb
  language plpgsql security definer set search_path = ''
as $$
declare ben text := lower(public.ortak_istanbul_ben()); an_ bigint := public.ortak_istanbul_simdi(); y jsonb := jsonb_build_object('simdi', an_, 'ek', true, 'ok', true); red jsonb := y || '{"ok":false,"neden":"gecersiz"}';
        t text := p_o->>'t'; o public.ortak_istanbul_oto; c public.ortak_istanbul_canli; cihaz text; al int; x jsonb; h jsonb; biten int; am text; kod text; n text; benim boolean;
begin
  if ben is null then raise exception 'Bu işlem yalnız iki tarafa açık.'; end if;
  if octet_length(p_o::text) > 400 or p_k is null or p_k !~ '^[a-z0-9]{4,12}\.[0-9]{1,9}$' then return red; end if;
  select * into o from public.ortak_istanbul_oto q where q.tek for update;
  if t = 'oto-bak' then
    cihaz := split_part(p_k, '.', 1); al := case when p_o->'al' in ('1', '2') then (p_o->>'al')::int else 0 end;
    select * into c from public.ortak_istanbul_canli q order by q.id desc limit 1; if found and c.durum not in ('suruyor','bitti','kaydediliyor') then c := null; end if;
    if p_o->'al' = '0' and o.okuyan = cihaz then o.okuyan := null; update public.ortak_istanbul_oto set okuyan = null where tek; end if;
    if al > 0 and o.acik and c.id is not null and (o.okuyan is null or o.okuyan = cihaz or an_ - o.okuyan_an > 8000 or al > o.okuyan_al) then
      o.okuyan := cihaz; update public.ortak_istanbul_oto set okuyan = cihaz, okuyan_an = an_, okuyan_al = al where tek;
    end if;
    if not o.acik then o.kare := null; end if; am := o.kare->>'am'; x := o.maclar->am;
    if x is not null and c.id is not null then
      if (x->>'mac')::bigint is distinct from c.id then                 -- Autodarts maçı bu sete ilk kez bağlanıyor
        h := public.ortak_istanbul_canli_hesap(c.baslayan, c.e); biten := (h->>'s1')::int + (h->>'s2')::int;
        if (x->>'ilk')::bigint >= c.baslangic then x := x || jsonb_build_object('mac', c.id, 'b', biten, 'a', x->'on'); x := case when (x->>'on')::int > 0 and not o.kare ? 'bit' and biten = 0 then x || jsonb_build_object('once', x->'on') else x - 'once' end;
        else x := (x || jsonb_build_object('mac', c.id, 'b', biten, 'a', public.ortak_istanbul_oto_biten(o.kare))) - 'once'; end if;   -- önceki setin legleri yeni sete sayılmaz
        update public.ortak_istanbul_oto set maclar = jsonb_set(maclar, array[am], x) where tek;
      end if;
    else x := null; end if;
    benim := al > 0 and coalesce(o.okuyan = cihaz, false);
    return y || jsonb_build_object('oto', jsonb_build_object('acik', o.acik, 'no', o.no, 'an', o.an, 'sayfa', o.sayfa, 'yer', case when o.kare is null then null else public.ortak_istanbul_oto_yer(o.kim, o.kare->'kisi') end,
      'bag', case when x is null then null else jsonb_build_object('a', x->'a', 'b', x->'b') || case when x ? 'once' then jsonb_build_object('once', x->'once') else '{}'::jsonb end end,
      'soru', case when o.acik and an_ - o.soru_an < 90000 then o.soru end, 'oku', benim,
      'baglar', (select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'kim', b.kim, 'an', b.an, 'son', b.son) order by b.id), '[]'::jsonb) from public.ortak_istanbul_oto_bag b where b.kaldirildi is null))
      || case when o.kare is not null and p_o->'no' is distinct from to_jsonb(o.no) then jsonb_build_object('kare', o.kare) else '{}'::jsonb end);
  elsif t = 'oto-ac' then
    if jsonb_typeof(p_o->'acik') is distinct from 'boolean' then return red; end if;
    if (p_o->>'acik')::boolean then update public.ortak_istanbul_oto set acik = true where tek;
    else update public.ortak_istanbul_oto set acik = false, kare = null, no = o.no + 1, soru = null, okuyan = null, sahip = 0 where tek; end if;   -- kapalıyken hiçbir skor saklanmaz
    update public.ortak_istanbul_canli set surum = surum + 1 where id = (select max(q.id) from public.ortak_istanbul_canli q); return y;
  elsif t = 'oto-bagla' then
    kod := replace(gen_random_uuid()::text, '-', '');
    update public.ortak_istanbul_oto_bag b set kaldirildi = an_, kaldiran = ben where b.id in (select q.id from public.ortak_istanbul_oto_bag q where q.kim = ben and q.kaldirildi is null order by q.id desc offset 2);
    insert into public.ortak_istanbul_oto_bag (kim, ozet, an) values (ben, public.ortak_istanbul_ozet(kod), an_); return y || jsonb_build_object('kod', kod);   -- bir kez gösterilir
  elsif t = 'oto-kaldir' then
    update public.ortak_istanbul_oto_bag b set kaldirildi = an_, kaldiran = ben where b.kaldirildi is null and b.id = case when jsonb_typeof(p_o->'id') = 'number' and p_o->>'id' ~ '^\d{1,15}$' then (p_o->>'id')::bigint end;
    if not found then return y || '{"ok":false,"neden":"yok"}'; end if; return y;
  elsif t = 'oto-kim' then
    x := p_o->'k'; h := p_o->'n'; if jsonb_typeof(x) is distinct from 'array' or jsonb_typeof(h) is distinct from 'array' then return red; end if;
    if jsonb_array_length(x) <> 2 or jsonb_array_length(h) <> 2 or jsonb_typeof(x->0) <> 'string' or jsonb_typeof(x->1) <> 'string' or length(x->>0) not between 2 and 40 or length(x->>1) not between 2 and 40 or x->0 = x->1 then return red; end if;
    n := (x->>0) || '|' || (x->>1);
    if h = '[0,0]' then update public.ortak_istanbul_oto set degil = case when degil ? n then degil else degil || to_jsonb(n) end, soru = null where tek; return y; end if;
    if h not in ('[1,2]', '[2,1]') then return red; end if;
    update public.ortak_istanbul_oto set kim = kim || jsonb_build_object(x->>0, h->0, x->>1, h->1), degil = degil - n, soru = null where tek; return y;
  elsif t = 'oto-kim-sil' then update public.ortak_istanbul_oto set kim = '{}', degil = '[]', kare = null, no = o.no + 1 where tek; return y;
  elsif t = 'oto-say' then
    am := o.kare->>'am'; x := o.maclar->am; if x is null or not x ? 'once' then return red; end if;
    update public.ortak_istanbul_oto set maclar = jsonb_set(maclar, array[am], (x || '{"a":0}') - 'once') where tek; return y;
  end if;
  return red;
end $$;

-- Var olan iki işlev olduğu gibi yanda durur (…_4); yenisi yalnız Autodarts işlerini ayırır ve bağlantının açık olduğunu bildirir
do $$
declare d text;
begin
  select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ortak_istanbul_canli_yaz';
  if position('ortak_istanbul_oto_is' in d) = 0 then execute replace(d, 'public.ortak_istanbul_canli_yaz(', 'public.ortak_istanbul_canli_yaz_4('); end if;
  select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ortak_istanbul_canli_cevap';
  if position('ortak_istanbul_canli_cevap_4' in d) = 0 then execute replace(d, 'public.ortak_istanbul_canli_cevap(', 'public.ortak_istanbul_canli_cevap_4('); end if;
end $$;
create or replace function public.ortak_istanbul_canli_cevap(m public.ortak_istanbul_canli) returns jsonb language sql volatile set search_path = ''
as $$ select public.ortak_istanbul_canli_cevap_4(m) || jsonb_build_object('v', 5, 'oto', coalesce((select o.acik from public.ortak_istanbul_oto o where o.tek), false)) $$;
create or replace function public.ortak_istanbul_canli_yaz(p_mac bigint, p_n int, p_k text, p_o jsonb) returns jsonb
  language plpgsql security definer set search_path = ''
as $$
begin
  if left(p_o->>'t', 4) = 'oto-' then return public.ortak_istanbul_oto_is(p_k, p_o); end if;   -- istanbul_oto_is kimliğe kendisi bakar
  return public.ortak_istanbul_canli_yaz_4(p_mac, p_n, p_k, p_o);
end $$;

-- ============================ 6. İŞLEV İZİNLERİ ============================
-- Eklentinin yolu yalnız oto_yaz: anahtarı bilmeyene hiçbir şey yapmaz. Ötekiler doğrudan çağrılamaz
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as ad from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and (p.proname like 'ortak\_istanbul\_oto\_%' or p.proname in ('ortak_istanbul_canli_yaz', 'ortak_istanbul_canli_yaz_4', 'ortak_istanbul_canli_cevap', 'ortak_istanbul_canli_cevap_4')) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.ad);
  end loop;
end $$;
grant execute on function public.ortak_istanbul_canli_yaz(bigint, int, text, jsonb) to authenticated;
grant execute on function public.ortak_istanbul_oto_yaz(text, jsonb, boolean) to anon, authenticated;

commit;

-- Ekranda görünecek tek satır
select (select count(*) from public.ortak_yedek_5_dart_maclar) as yedekteki_mac, (select o.acik from public.ortak_istanbul_oto o) as baglanti_acik, 'tamam' as sonuc;
