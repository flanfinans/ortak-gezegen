-- İstanbul oyunu · altıncı yayın: Autodarts sayfasının kapandığı hemen bilinir, alınmayan maçın nedeni yazılır, kaydedilmeyen "Deneme maçı".
-- Yerelde sınandı: npm run dene:sql
-- Önce yayin/istanbul.sql, -2, -3, -4 ve -5 çalışmış olmalı. İkinci kez çalıştırmak zarar vermez.
-- SÜREN SET VARKEN ÇALIŞMAZ (kendisi durur, hiçbir şey değişmez). Çalışmadan önce kayıtların kilitli bir kopyasını alır (ortak_yedek_6_...).
-- DİKKAT: istanbul.sql, -2, -3, -4 ya da -5 sonradan yeniden çalıştırılırsa bu dosya da ardından yine çalıştırılır.
-- Geri alma: yayin/istanbul-6-geri-al.sql. Hiçbir kayıt silinmez.
--
-- Kuralların aslı src/ortak/istanbul/oto.ts (OtoOda); inceleme/sql-dene.mjs ikisini karşılaştırır.

begin;

do $$ begin
  if to_regclass('public.ortak_istanbul_oto') is null then raise exception 'Önce yayin/istanbul-5.sql çalıştırılmalı.'; end if;
  if exists (select 1 from public.ortak_istanbul_canli c where c.durum in ('suruyor','bitti','kaydediliyor') and jsonb_array_length(c.e) > 0
              and (extract(epoch from clock_timestamp()) * 1000)::bigint - c.guncel < 21600000) then
    raise exception 'Süren bir set var. Set bitip kaydedilince yeniden çalıştır; şimdi hiçbir şey değişmedi.';
  end if;
end $$;

-- ============================ 1. YEDEK ============================
do $$
declare t text;
begin
  foreach t in array array['ortak_dart_maclar','ortak_dart_seriler','ortak_istanbul_hamleler','ortak_istanbul_canli','ortak_istanbul_planlar','ortak_istanbul_sohbet','ortak_istanbul_degisiklikler','ortak_istanbul_oto','ortak_istanbul_oto_bag'] loop
    if to_regclass('public.ortak_yedek_6_' || substr(t, 7)) is null then
      execute format('create table public.%I as table public.%I', 'ortak_yedek_6_' || substr(t, 7), t);
      execute format('alter table public.%I enable row level security', 'ortak_yedek_6_' || substr(t, 7));
      execute format('revoke all on public.%I from public, anon, authenticated', 'ortak_yedek_6_' || substr(t, 7));
    end if;
  end loop;
end $$;
-- Beşinci yayının işlevleri olduğu gibi yanda durur (…_5): geri alma bunları yerine koyar
do $$
declare d text; f text;
begin
  if to_regproc('public.ortak_istanbul_oto_is_5') is null then
    foreach f in array array['oto_sade','oto_yaz','oto_is','canli_cevap'] loop
      select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ortak_istanbul_' || f;
      execute replace(d, 'public.ortak_istanbul_' || f || '(', 'public.ortak_istanbul_' || f || '_5(');
    end loop;
  end if;
end $$;

-- ============================ 2. TABLOLAR ============================
alter table public.ortak_istanbul_oto_bag add column if not exists sayfa bigint not null default 0;   -- bu bilgisayarda Autodarts sayfası en son ne zaman açıktı
alter table public.ortak_istanbul_oto add column if not exists sebep text, add column if not exists sebep_id bigint, add column if not exists sebep_an bigint not null default 0;   -- açık maçın skoru neden alınmıyor
-- Kaydedilmeyen deneme maçı: kişi başına bir tane, yalnız son skor karesi
create table if not exists public.ortak_istanbul_oto_deneme (
  kim   text   primary key check (kim in ('ferhat','volkan')),
  cihaz text   not null, an bigint not null, bas bigint not null,
  kare  jsonb  check (octet_length(kare::text) <= 9000), no bigint not null default 0
);
-- Denemelerin başlangıcı: bu başlangıçla maç kaydı yazılamaz
create table if not exists public.ortak_istanbul_oto_baslar (bas bigint primary key, kim text not null);
alter table public.ortak_istanbul_oto_deneme enable row level security;
alter table public.ortak_istanbul_oto_baslar enable row level security;
revoke all on public.ortak_istanbul_oto_deneme, public.ortak_istanbul_oto_baslar from public, anon, authenticated;

-- ============================ 3. KARE, SÖZ, DENEME ============================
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
  return jsonb_build_object('e', p->'e', 'am', p->'am', 'ta', p->'ta', 'kisi', ki, 'l', l, 'c', c) || case when p->'bit' = '1' then '{"bit":1}'::jsonb else '{}'::jsonb end
    || case when p->'bot' in ('0', '1') then jsonb_build_object('bot', p->'bot') else '{}'::jsonb end;
end $$;
-- Skor yerine gelen kısa söz; değilse null
create or replace function public.ortak_istanbul_oto_soz(p jsonb) returns text language sql immutable set search_path = ''
as $$ select case when jsonb_typeof(p) = 'object' and not p ? 'am' and public.ortak_istanbul_oto_tam(p->'e', 1, 99) and jsonb_typeof(p->'n') = 'string' and p->>'n' in ('kapandi','bot','tek','cok','tur','baska') then p->>'n' end $$;
-- Skoru alınmayan maçın nedeni. Boşsa yalnız o bilgisayarın söylediği silinir
create or replace function public.ortak_istanbul_oto_sebep(p_neden text, p_id bigint, p_an bigint) returns void language plpgsql set search_path = ''
as $$ begin
  if p_neden is null then update public.ortak_istanbul_oto set sebep = null where tek and sebep_id = p_id and sebep is not null;
  else update public.ortak_istanbul_oto set sebep = p_neden, sebep_id = p_id, sebep_an = p_an where tek; end if;
end $$;
-- Açık gerçek maç var mı
create or replace function public.ortak_istanbul_oto_mac_var() returns boolean language sql stable set search_path = ''
as $$ select coalesce((select c.durum in ('suruyor','bitti','kaydediliyor') from public.ortak_istanbul_canli c order by c.id desc limit 1), false) $$;
-- Bu kişinin açık denemesi; gerçek maç başladıysa ya da bakan kalmadıysa boş
create or replace function public.ortak_istanbul_oto_denemesi(p_kim text, p_an bigint) returns public.ortak_istanbul_oto_deneme language sql stable set search_path = ''
as $$ select d from public.ortak_istanbul_oto_deneme d where d.kim = p_kim and p_an - d.an < 150000 and not public.ortak_istanbul_oto_mac_var() $$;

-- ============================ 4. EKLENTİNİN TEK KAPISI ============================
create or replace function public.ortak_istanbul_oto_yaz(p_anahtar text, p_veri jsonb, p_yokla boolean default false) returns jsonb
  language plpgsql security definer set search_path = ''
as $$
declare an_ bigint := public.ortak_istanbul_simdi(); b public.ortak_istanbul_oto_bag; t public.ortak_istanbul_oto; k jsonb; cift text; yeni boolean; o_son bigint; soz text := public.ortak_istanbul_oto_soz(p_veri); dn public.ortak_istanbul_oto_deneme;
begin
  if p_anahtar is null or p_anahtar !~ '^[0-9a-f]{32}$' then return '{"ok":false,"neden":"anahtar"}'; end if;
  update public.ortak_istanbul_oto_bag x set son = an_ where x.ozet = public.ortak_istanbul_ozet(p_anahtar) and x.kaldirildi is null returning * into b;
  if not found then return '{"ok":false,"neden":"anahtar"}'; end if;
  select * into t from public.ortak_istanbul_oto x where x.tek for update;
  if not t.acik then return '{"ok":false,"neden":"kapali"}'; end if;
  if soz = 'kapandi' then   -- bu bilgisayarda açık Autodarts sayfası kalmadı: yerini öbür bilgisayar hemen alabilir
    update public.ortak_istanbul_oto_bag set sayfa = 0 where id = b.id; update public.ortak_istanbul_oto set sahip = case when t.sahip = b.id then 0 else t.sahip end where tek;
    perform public.ortak_istanbul_oto_sebep(null, b.id, an_); return '{"ok":true}';
  end if;
  update public.ortak_istanbul_oto_bag set sayfa = an_ where id = b.id; dn := public.ortak_istanbul_oto_denemesi(b.kim, an_);
  if soz is not null then perform public.ortak_istanbul_oto_sebep(soz, b.id, an_); return case when soz = 'bot' and dn.kim is not null then '{"ok":true,"deneme":true}'::jsonb else '{"ok":true}'::jsonb end; end if;
  if p_veri is null or jsonb_typeof(p_veri) = 'null' then perform public.ortak_istanbul_oto_sebep(null, b.id, an_); return '{"ok":true,"bizim":null}'; end if;
  k := public.ortak_istanbul_oto_sade(p_veri); if k is null then return '{"ok":false,"neden":"gecersiz"}'; end if;
  if dn.kim is not null then   -- deneme açıkken bu bilgisayardan gelen hiçbir şey gerçek skora karışmaz
    update public.ortak_istanbul_oto_deneme x set kare = k, no = x.no + 1 where x.kim = b.kim and x.kare is distinct from k; perform public.ortak_istanbul_oto_sebep(null, b.id, an_); return '{"ok":true,"deneme":true}';
  end if;
  if k ? 'bot' then perform public.ortak_istanbul_oto_sebep('bot', b.id, an_); return '{"ok":true}'; end if;   -- bota karşı oynanan maç gerçek skora girmez
  cift := (k->'kisi'->0->>'k') || '|' || (k->'kisi'->1->>'k');
  if t.degil ? cift then perform public.ortak_istanbul_oto_sebep('baska', b.id, an_); return '{"ok":true,"bizim":false}'; end if;
  if public.ortak_istanbul_oto_yer(t.kim, k->'kisi') is null then
    if t.kim ? (k->'kisi'->0->>'k') and t.kim ? (k->'kisi'->1->>'k') then perform public.ortak_istanbul_oto_sebep('baska', b.id, an_); return '{"ok":true,"bizim":false}'; end if;
    perform public.ortak_istanbul_oto_sebep(null, b.id, an_); update public.ortak_istanbul_oto set soru = k->'kisi', soru_an = an_ where tek; return '{"ok":true,"bizim":null}';   -- skor saklanmaz, yalnız iki ad sorulur
  end if;
  perform public.ortak_istanbul_oto_sebep(null, b.id, an_);
  if not t.maclar ? (k->>'am') then   -- skor öbür bilgisayardan alınırken de not edilir: sıra gelene dek biten leg kaybolmasın
    t.maclar := t.maclar || jsonb_build_object(k->>'am', jsonb_build_object('ilk', an_, 'on', public.ortak_istanbul_oto_biten(k)));
    while (select count(*) from jsonb_object_keys(t.maclar)) > 40 loop t.maclar := t.maclar - (select z.ad from jsonb_each(t.maclar) z(ad, v) order by (z.v->>'ilk')::bigint, z.ad limit 1); end loop;
  end if;
  yeni := k is distinct from t.kare;
  if t.sahip <> b.id then
    select x.son into o_son from public.ortak_istanbul_oto_bag x where x.id = t.sahip and x.kaldirildi is null;
    if found and an_ - o_son < 45000 and (coalesce(p_yokla, false) or an_ - t.deg < 15000) then
      update public.ortak_istanbul_oto set soru = null, maclar = t.maclar where tek; return '{"ok":true,"bizim":true,"oteki":true}';
    end if;
  end if;
  update public.ortak_istanbul_oto set soru = null, maclar = t.maclar, sahip = b.id, an = an_, kare = k, no = t.no + case when yeni then 1 else 0 end, deg = case when yeni then an_ else t.deg end where tek;
  return '{"ok":true,"bizim":true}';
end $$;

-- ============================ 5. OYUNUN İŞLERİ ============================
create or replace function public.ortak_istanbul_oto_is(p_k text, p_o jsonb) returns jsonb
  language plpgsql security definer set search_path = ''
as $$
declare ben text := lower(public.ortak_istanbul_ben()); an_ bigint := public.ortak_istanbul_simdi(); y jsonb := jsonb_build_object('simdi', an_, 'ek', true, 'ok', true); red jsonb := y || '{"ok":false,"neden":"gecersiz"}';
        t text := p_o->>'t'; o public.ortak_istanbul_oto; c public.ortak_istanbul_canli; cihaz text; al int; x jsonb; h jsonb; biten int; am text; kod text; n text; benim boolean; dn public.ortak_istanbul_oto_deneme; sebep_ jsonb; engel text; sayfa_ bigint;
begin
  if ben is null then raise exception 'Bu işlem yalnız iki tarafa açık.'; end if;
  if octet_length(p_o::text) > 400 or p_k is null or p_k !~ '^[a-z0-9]{4,12}\.[0-9]{1,9}$' then return red; end if;
  select * into o from public.ortak_istanbul_oto q where q.tek for update;
  select coalesce(max(b.sayfa), 0) into sayfa_ from public.ortak_istanbul_oto_bag b where b.kaldirildi is null;   -- kapanan bilgisayar hemen düşer
  -- skor öbür bilgisayardan akarken bu bilgisayardaki maçın nedeni söylenmez
  sebep_ := case when o.acik and o.sebep is not null and an_ - o.sebep_an < 75000 and (o.sahip = 0 or o.sahip = o.sebep_id or an_ - o.an >= 45000) then jsonb_build_object('sebep', o.sebep) else '{}'::jsonb end;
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
    return y || jsonb_build_object('oto', jsonb_build_object('acik', o.acik, 'no', o.no, 'an', o.an, 'sayfa', sayfa_, 'yer', case when o.kare is null then null else public.ortak_istanbul_oto_yer(o.kim, o.kare->'kisi') end,
      'bag', case when x is null then null else jsonb_build_object('a', x->'a', 'b', x->'b') || case when x ? 'once' then jsonb_build_object('once', x->'once') else '{}'::jsonb end end,
      'soru', case when o.acik and an_ - o.soru_an < 90000 then o.soru end, 'oku', benim,
      'baglar', (select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'kim', b.kim, 'an', b.an, 'son', b.son) order by b.id), '[]'::jsonb) from public.ortak_istanbul_oto_bag b where b.kaldirildi is null)) || sebep_
      || case when o.kare is not null and p_o->'no' is distinct from to_jsonb(o.no) then jsonb_build_object('kare', o.kare) else '{}'::jsonb end);
  elsif t = 'oto-ac' then
    if jsonb_typeof(p_o->'acik') is distinct from 'boolean' then return red; end if;
    if (p_o->>'acik')::boolean then update public.ortak_istanbul_oto set acik = true where tek;
    else update public.ortak_istanbul_oto set acik = false, kare = null, no = o.no + 1, soru = null, okuyan = null, sahip = 0, sebep = null where tek; delete from public.ortak_istanbul_oto_deneme; end if;   -- kapalıyken hiçbir skor saklanmaz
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
  elsif t = 'oto-deneme' then   -- kaydedilmeyen deneme maçı: yalnız açan kişi, yalnız açtığı cihazda görür
    if p_o->>'is' is null or p_o->>'is' not in ('ac', 'bak', 'kapat') then return red; end if; cihaz := split_part(p_k, '.', 1);
    if p_o->>'is' = 'kapat' then delete from public.ortak_istanbul_oto_deneme d where d.kim = ben and d.cihaz = split_part(p_k, '.', 1); return y || '{"deneme":{"acik":false,"neden":"bitti"}}'; end if;
    engel := case when not o.acik then 'kapali' when public.ortak_istanbul_oto_mac_var() then 'mac' end;
    if engel is not null then delete from public.ortak_istanbul_oto_deneme d where d.kim = ben; return y || jsonb_build_object('deneme', jsonb_build_object('acik', false, 'neden', engel)); end if;
    if p_o->>'is' = 'ac' then
      insert into public.ortak_istanbul_oto_deneme (kim, cihaz, an, bas) values (ben, cihaz, an_, an_) on conflict (kim) do update set cihaz = excluded.cihaz, an = excluded.an, bas = excluded.bas, kare = null, no = 0;
      insert into public.ortak_istanbul_oto_baslar (bas, kim) values (an_, ben) on conflict do nothing;   -- bu başlangıçla hiçbir kayıt yazılamaz
    end if;
    dn := public.ortak_istanbul_oto_denemesi(ben, an_); if dn.kim is null or dn.cihaz <> cihaz then return y || '{"deneme":{"acik":false,"neden":"bitti"}}'; end if;
    update public.ortak_istanbul_oto_deneme d set an = an_ where d.kim = ben; al := case ben when 'ferhat' then 1 else 2 end;
    return y || jsonb_build_object('deneme', jsonb_build_object('acik', true, 'bas', dn.bas, 'no', dn.no, 'sayfa', sayfa_, 'bag', exists (select 1 from public.ortak_istanbul_oto_bag b where b.kaldirildi is null),
      'yer', case when dn.kare is null then null when dn.kare->'bot' = '1' then jsonb_build_array(al, 3 - al) when dn.kare->'bot' = '0' then jsonb_build_array(3 - al, al) else coalesce(public.ortak_istanbul_oto_yer(o.kim, dn.kare->'kisi'), jsonb_build_array(al, 3 - al)) end)
      || sebep_ || case when dn.kare is not null and p_o->'no' is distinct from to_jsonb(dn.no) then jsonb_build_object('kare', dn.kare) else '{}'::jsonb end);
  elsif t = 'oto-say' then
    am := o.kare->>'am'; x := o.maclar->am; if x is null or not x ? 'once' then return red; end if;
    update public.ortak_istanbul_oto set maclar = jsonb_set(maclar, array[am], (x || '{"a":0}') - 'once') where tek; return y;
  end if;
  return red;
end $$;
create or replace function public.ortak_istanbul_canli_cevap(m public.ortak_istanbul_canli) returns jsonb language sql volatile set search_path = ''
as $$ select public.ortak_istanbul_canli_cevap_4(m) || jsonb_build_object('v', 6, 'oto', coalesce((select o.acik from public.ortak_istanbul_oto o where o.tek), false)) $$;

-- ============================ 6. DENEME HİÇBİR YERE YAZILAMAZ ============================
-- Maç geçmişi, set skoru, para, akçe, kart ve mahalle bu iki tablodan hesaplanır; seyirciler davet satırındaki yayını görür
create or replace function public.ortak_istanbul_oto_deneme_yazilmaz() returns trigger language plpgsql security definer set search_path = ''
as $$
declare b bigint;
begin
  if to_regclass('public.ortak_istanbul_oto_baslar') is null then return new; end if;
  if tg_table_name = 'ortak_istanbul_davetler' then b := case when new.yayin->>'b' ~ '^\d{1,15}$' then (new.yayin->>'b')::bigint end; else b := public.ortak_istanbul_ms(new.baslangic); end if;
  if b is not null and exists (select 1 from public.ortak_istanbul_oto_baslar x where x.bas = b) then raise exception 'Deneme maçı kaydedilmez.'; end if;
  return new;
end $$;
drop trigger if exists aa_ortak_istanbul_deneme_yazilmaz on public.ortak_dart_maclar;
create trigger aa_ortak_istanbul_deneme_yazilmaz before insert on public.ortak_dart_maclar for each row execute function public.ortak_istanbul_oto_deneme_yazilmaz();
drop trigger if exists aa_ortak_istanbul_deneme_yazilmaz on public.ortak_istanbul_hamleler;
create trigger aa_ortak_istanbul_deneme_yazilmaz before insert on public.ortak_istanbul_hamleler for each row execute function public.ortak_istanbul_oto_deneme_yazilmaz();
drop trigger if exists aa_ortak_istanbul_deneme_yazilmaz on public.ortak_istanbul_davetler;
create trigger aa_ortak_istanbul_deneme_yazilmaz before insert or update of yayin on public.ortak_istanbul_davetler for each row execute function public.ortak_istanbul_oto_deneme_yazilmaz();

-- ============================ 7. İŞLEV İZİNLERİ ============================
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as ad from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and (p.proname like 'ortak\_istanbul\_oto\_%' or p.proname like 'ortak\_istanbul\_canli\_cevap%') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.ad);
  end loop;
end $$;
grant execute on function public.ortak_istanbul_oto_yaz(text, jsonb, boolean) to anon, authenticated;

commit;

-- Ekranda görünecek tek satır
select (select count(*) from public.ortak_yedek_6_dart_maclar) as yedekteki_mac, (select o.acik from public.ortak_istanbul_oto o) as baglanti_acik, 'tamam' as sonuc;
