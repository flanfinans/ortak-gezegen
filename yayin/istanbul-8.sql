-- İstanbul oyunu · sekizinci yayın: canlı kamera (kamera cihazlarının kaydı ve yetkisi).
-- Yerelde sınandı: npm run dene:sql:kamera
-- Önce yayin/istanbul.sql, -2, -3, -4, -5, -6 ve -7 çalışmış olmalı. İkinci kez çalıştırmak zarar vermez.
-- SÜREN SET VARKEN ÇALIŞMAZ (kendisi durur, hiçbir şey değişmez).
-- DİKKAT: önceki dosyalardan biri sonradan yeniden çalıştırılırsa bu dosya da ardından yine çalıştırılır.
-- Geri alma: yayin/istanbul-8-geri-al.sql. Hiçbir kayıt silinmez.
--
-- Skora, sohbete, davete ve Autodarts bağlantısına dokunmaz: yalnız yeni tablolar ve "kam-" ile başlayan yeni işler ekler.
-- GÖRÜNTÜ VERİTABANINA GİRMEZ; kişi konumu da girmez. Burada yalnız "hangi cihaz, kimin, tahta mı oyuncu mu" durur.
-- Anahtar, eşleme kodu ve biletin kendisi saklanmaz, özeti saklanır.

begin;

do $$ begin
  if to_regprocedure('public.ortak_istanbul_yer_eki(jsonb, jsonb)') is null then raise exception 'Önce yayin/istanbul-7.sql çalıştırılmalı.'; end if;
  if exists (select 1 from public.ortak_istanbul_canli c where c.durum in ('suruyor','bitti','kaydediliyor') and jsonb_array_length(c.e) > 0
              and (extract(epoch from clock_timestamp()) * 1000)::bigint - c.guncel < 21600000) then
    raise exception 'Süren bir set var. Set bitip kaydedilince yeniden çalıştır; şimdi hiçbir şey değişmedi.';
  end if;
end $$;

-- ============================ 1. TABLOLAR ============================
-- Tanıtılmış kamera cihazları
create table if not exists public.ortak_istanbul_kam (
  id         bigint generated always as identity primary key,
  ozet       text   not null unique check (ozet ~ '^[0-9a-f]{64}$'),
  kim        text   not null check (kim in ('ferhat','volkan')),        -- hangi oyuncunun kamerası
  rol        text   not null check (rol in ('tahta','oyuncu')),
  ad         text   not null default '' check (char_length(ad) <= 40),  -- "iPhone", "GoPro" gibi
  ayar       jsonb  not null default '{}' check (jsonb_typeof(ayar) = 'object' and octet_length(ayar::text) <= 600),   -- cihazın kendi seçimi (ön/arka, atış yeri)
  ekleyen    text   not null check (ekleyen in ('ferhat','volkan')),
  an         bigint not null,
  gorev_an   bigint not null,                                           -- aynı göreve iki kamera verilirse sonuncusu yayınlar
  son        bigint not null default 0,
  kaldirildi bigint, kaldiran text
);
-- Karekodun içindeki tek kullanımlık kod (15 dakika) ve oyuncunun izleme bileti (12 saat). İkisi de geçicidir, süresi geçince silinir
create table if not exists public.ortak_istanbul_kam_kod (
  ozet text primary key check (ozet ~ '^[0-9a-f]{64}$'), kim text not null check (kim in ('ferhat','volkan')), rol text not null check (rol in ('tahta','oyuncu')),
  ekleyen text not null check (ekleyen in ('ferhat','volkan')), son bigint not null
);
create table if not exists public.ortak_istanbul_kam_bilet (
  ozet text primary key check (ozet ~ '^[0-9a-f]{64}$'), kim text not null check (kim in ('ferhat','volkan')), son bigint not null
);
-- Tek satır. ayni: iki oyuncu aynı mekânda, tek çift kamera ikisi için de geçerli
create table if not exists public.ortak_istanbul_kam_ayar (tek boolean primary key default true check (tek), ayni boolean not null default false);
insert into public.ortak_istanbul_kam_ayar (tek) values (true) on conflict do nothing;
-- Yayın servisinden izleyenlere giden veri (tahmin, günlük toplam). Ücretsiz sınır aşılmasın diye sayılır; kimin izlediği yazılmaz
create table if not exists public.ortak_istanbul_kam_kul (gun date primary key, bayt bigint not null default 0 check (bayt >= 0));
do $$
declare t text;
begin
  foreach t in array array['kam','kam_kod','kam_bilet','kam_ayar','kam_kul'] loop
    execute format('alter table public.%I enable row level security', 'ortak_istanbul_' || t);
    execute format('revoke all on public.%I from public, anon, authenticated', 'ortak_istanbul_' || t);
  end loop;
end $$;

-- ============================ 2. MAÇIN HALİ ============================
-- Yayın yalnız maç sürerken yapılır. 40 dakikadır hiç atış yazılmadıysa (unutulmuş maç) kameralar bekler, ilk atışla yeniden başlar
create or replace function public.ortak_istanbul_kam_mac() returns jsonb
  language plpgsql stable security definer set search_path = ''
as $$
declare c public.ortak_istanbul_canli; h jsonb;
begin
  select * into c from public.ortak_istanbul_canli q order by q.id desc limit 1;
  if not found or c.durum <> 'suruyor' or public.ortak_istanbul_simdi() - c.guncel > 2400000 then return null; end if;
  h := public.ortak_istanbul_canli_hesap(c.baslayan, c.e); if h is null then return null; end if;
  return jsonb_build_object('b', c.baslangic, 'sira', h->'sira');
end $$;
create or replace function public.ortak_istanbul_kam_dto(k public.ortak_istanbul_kam) returns jsonb language sql stable set search_path = ''
as $$ select jsonb_build_object('id', k.id, 'kim', k.kim, 'rol', k.rol, 'ad', k.ad, 'an', k.an, 'son', k.son) $$;
-- Son 31 günün toplamı: servisin fatura ayı hangi gün başlarsa başlasın bir ayın gerçeğinden az çıkmaz
create or replace function public.ortak_istanbul_kam_kul31() returns bigint language sql stable set search_path = ''
as $$ select coalesce(sum(q.bayt), 0)::bigint from public.ortak_istanbul_kam_kul q where q.gun > (clock_timestamp() at time zone 'utc')::date - 31 $$;
create or replace function public.ortak_istanbul_kam_ad(p text) returns text language sql immutable set search_path = ''
as $$ select left(btrim(regexp_replace(coalesce(p, ''), '[^A-Za-z0-9ÇĞİÖŞÜçğıöşü .()_-]', '', 'g')), 40) $$;

-- ============================ 3. OYUNUN İŞLERİ ============================
-- 'canli-yaz' yolundan gelir (kim olduğu oturumdan bilinir). İki oyuncunun yetkisi birebir aynıdır
create or replace function public.ortak_istanbul_kam_is(p_o jsonb) returns jsonb
  language plpgsql security definer set search_path = ''
as $$
declare ben text := lower(public.ortak_istanbul_ben()); an_ bigint := public.ortak_istanbul_simdi(); y jsonb := jsonb_build_object('simdi', an_, 'ek', true, 'ok', true);
        red jsonb := y || '{"ok":false,"neden":"gecersiz"}'; t text := p_o->>'t'; kod text; k bigint;
begin
  if ben is null then raise exception 'Bu işlem yalnız iki tarafa açık.'; end if;
  if octet_length(p_o::text) > 300 then return red; end if;
  if jsonb_typeof(p_o->'id') = 'number' and p_o->>'id' ~ '^\d{1,15}$' then k := (p_o->>'id')::bigint; end if;
  if t = 'kam-bak' then
    return y || jsonb_build_object('kam', jsonb_build_object('ayni', (select a.ayni from public.ortak_istanbul_kam_ayar a where a.tek), 'kul', public.ortak_istanbul_kam_kul31(),
      'l', (select coalesce(jsonb_agg(public.ortak_istanbul_kam_dto(x) order by x.id), '[]'::jsonb) from public.ortak_istanbul_kam x where x.kaldirildi is null)));
  elsif t = 'kam-bilet' then
    delete from public.ortak_istanbul_kam_bilet b where b.son < an_;
    delete from public.ortak_istanbul_kam_bilet b where b.kim = ben and b.ozet in (select q.ozet from public.ortak_istanbul_kam_bilet q where q.kim = ben order by q.son desc offset 19);
    kod := replace(gen_random_uuid()::text, '-', '');
    insert into public.ortak_istanbul_kam_bilet (ozet, kim, son) values (public.ortak_istanbul_ozet(kod), ben, an_ + 43200000); return y || jsonb_build_object('kod', kod);
  elsif t = 'kam-ekle' then
    if coalesce(p_o->>'kim', '') not in ('ferhat','volkan') or coalesce(p_o->>'rol', '') not in ('tahta','oyuncu') then return red; end if;
    if (select count(*) from public.ortak_istanbul_kam x where x.kaldirildi is null) >= 12 then return y || '{"ok":false,"neden":"dolu"}'; end if;
    delete from public.ortak_istanbul_kam_kod b where b.son < an_;
    delete from public.ortak_istanbul_kam_kod b where b.ozet in (select q.ozet from public.ortak_istanbul_kam_kod q order by q.son desc offset 9);
    kod := replace(gen_random_uuid()::text, '-', '');
    insert into public.ortak_istanbul_kam_kod (ozet, kim, rol, ekleyen, son) values (public.ortak_istanbul_ozet(kod), p_o->>'kim', p_o->>'rol', ben, an_ + 900000); return y || jsonb_build_object('kod', kod);
  elsif t = 'kam-gorev' then
    if coalesce(p_o->>'kim', '') not in ('ferhat','volkan') or coalesce(p_o->>'rol', '') not in ('tahta','oyuncu') then return red; end if;
    update public.ortak_istanbul_kam x set kim = p_o->>'kim', rol = p_o->>'rol', gorev_an = an_ where x.id = k and x.kaldirildi is null;
    if not found then return y || '{"ok":false,"neden":"yok"}'; end if; return y;
  elsif t = 'kam-kaldir' then
    update public.ortak_istanbul_kam x set kaldirildi = an_, kaldiran = ben where x.id = k and x.kaldirildi is null;
    if not found then return y || '{"ok":false,"neden":"yok"}'; end if; return y;
  elsif t = 'kam-yer' then
    if jsonb_typeof(p_o->'ayni') is distinct from 'boolean' then return red; end if;
    update public.ortak_istanbul_kam_ayar set ayni = (p_o->>'ayni')::boolean where tek; return y;
  end if;
  return red;
end $$;

-- ============================ 4. KAMERA CİHAZININ KAPISI (oturumsuz) ============================
-- Anahtarı bilmeyene hiçbir şey yapmaz. Anahtar yalnız kendi cihazının kaydını okur ve değiştirir; skor, sohbet ve davet göremez
create or replace function public.ortak_istanbul_kam_cihaz(p_anahtar text, p_is text, p_veri jsonb default null) returns jsonb
  language plpgsql security definer set search_path = ''
as $$
declare an_ bigint := public.ortak_istanbul_simdi(); x public.ortak_istanbul_kam; d public.ortak_istanbul_kam_kod; o text;
begin
  if p_anahtar is null or p_anahtar !~ '^[0-9a-f]{32}$' then return '{"ok":false,"neden":"anahtar"}'; end if;
  if octet_length(coalesce(p_veri, 'null')::text) > 900 then return '{"ok":false,"neden":"gecersiz"}'; end if;
  o := public.ortak_istanbul_ozet(p_anahtar);
  if p_is = 'tani' then                                          -- karekoddaki kod bir kez kullanılır, yerine bu cihazın kalıcı anahtarı geçer
    if coalesce(p_veri->>'kod', '') !~ '^[0-9a-f]{32}$' then return '{"ok":false,"neden":"kod"}'; end if;
    delete from public.ortak_istanbul_kam_kod q where q.ozet = public.ortak_istanbul_ozet(p_veri->>'kod') and q.son >= an_ returning * into d;
    if not found then return '{"ok":false,"neden":"kod"}'; end if;
    insert into public.ortak_istanbul_kam (ozet, kim, rol, ad, ekleyen, an, gorev_an, son) values (o, d.kim, d.rol, public.ortak_istanbul_kam_ad(p_veri->>'ad'), d.ekleyen, an_, an_, an_)
      on conflict (ozet) do update set kim = excluded.kim, rol = excluded.rol, gorev_an = an_, son = an_, kaldirildi = null, kaldiran = null;   -- aynı cihaz yeniden tanıtıldı
  end if;
  select * into x from public.ortak_istanbul_kam q where q.ozet = o and q.kaldirildi is null;
  if not found then return '{"ok":false,"neden":"anahtar"}'; end if;
  if p_is = 'gorev' then
    if coalesce(p_veri->>'kim', '') not in ('ferhat','volkan') or coalesce(p_veri->>'rol', '') not in ('tahta','oyuncu') then return '{"ok":false,"neden":"gecersiz"}'; end if;
    update public.ortak_istanbul_kam q set kim = p_veri->>'kim', rol = p_veri->>'rol', gorev_an = an_, son = an_ where q.id = x.id returning * into x;
  elsif p_is = 'ayar' then
    if jsonb_typeof(p_veri->'ayar') is distinct from 'object' or octet_length((p_veri->'ayar')::text) > 600 then return '{"ok":false,"neden":"gecersiz"}'; end if;
    update public.ortak_istanbul_kam q set ayar = p_veri->'ayar', ad = case when jsonb_typeof(p_veri->'ad') = 'string' then public.ortak_istanbul_kam_ad(p_veri->>'ad') else q.ad end, son = an_ where q.id = x.id returning * into x;
  elsif p_is = 'kaldir' then
    update public.ortak_istanbul_kam q set kaldirildi = an_, kaldiran = q.kim where q.id = x.id; return '{"ok":true}';
  elsif p_is not in ('tani', 'bak') or p_is is null then return '{"ok":false,"neden":"gecersiz"}';
  elsif an_ - x.son > 20000 then update public.ortak_istanbul_kam q set son = an_ where q.id = x.id; end if;
  if p_is = 'bak' and jsonb_typeof(p_veri->'bayt') = 'number' and p_veri->>'bayt' ~ '^\d{1,11}$' then      -- sunucunun son yazdığından beri giden veri
    insert into public.ortak_istanbul_kam_kul as q (gun, bayt) values ((clock_timestamp() at time zone 'utc')::date, (p_veri->>'bayt')::bigint) on conflict (gun) do update set bayt = q.bayt + excluded.bayt;
  end if;
  return jsonb_build_object('ok', true, 'kam', public.ortak_istanbul_kam_dto(x) || jsonb_build_object('ayar', x.ayar, 'gorev_an', x.gorev_an),
    'ayni', (select a.ayni from public.ortak_istanbul_kam_ayar a where a.tek), 'mac', public.ortak_istanbul_kam_mac(), 'kul', public.ortak_istanbul_kam_kul31());
end $$;

-- ============================ 5. OYUNCUNUN İZLEME BİLETİ (oturumsuz) ============================
create or replace function public.ortak_istanbul_kam_oyuncu(p_bilet text) returns jsonb
  language plpgsql stable security definer set search_path = ''
as $$
declare k text;
begin
  if p_bilet is null or p_bilet !~ '^[0-9a-f]{32}$' then return '{"ok":false}'; end if;
  select b.kim into k from public.ortak_istanbul_kam_bilet b where b.ozet = public.ortak_istanbul_ozet(p_bilet) and b.son >= public.ortak_istanbul_simdi();
  return case when k is null then '{"ok":false}'::jsonb else jsonb_build_object('ok', true, 'kim', k) end;
end $$;

-- ============================ 6. BAĞLAMA ============================
-- Var olan iki işlev olduğu gibi yanda durur (…_7); yenisi yalnız kamera işlerini ayırır ve sürümü bildirir
do $$
declare d text; f text;
begin
  foreach f in array array['canli_yaz','canli_cevap'] loop
    select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ortak_istanbul_' || f;
    if position('ortak_istanbul_kam_is' in d) = 0 and position('ortak_istanbul_canli_cevap_7' in d) = 0 then
      execute replace(d, 'FUNCTION public.ortak_istanbul_' || f || '(', 'FUNCTION public.ortak_istanbul_' || f || '_7(');
    end if;
  end loop;
end $$;
create or replace function public.ortak_istanbul_canli_cevap(m public.ortak_istanbul_canli) returns jsonb language sql volatile set search_path = ''
as $$ select public.ortak_istanbul_canli_cevap_7(m) || '{"v":8}'::jsonb $$;
create or replace function public.ortak_istanbul_canli_yaz(p_mac bigint, p_n int, p_k text, p_o jsonb) returns jsonb
  language plpgsql security definer set search_path = ''
as $$
begin
  if left(p_o->>'t', 4) = 'kam-' then return public.ortak_istanbul_kam_is(p_o); end if;   -- kam_is kimliğe kendisi bakar
  return public.ortak_istanbul_canli_yaz_7(p_mac, p_n, p_k, p_o);
end $$;

-- ============================ 7. İŞLEV İZİNLERİ ============================
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as ad from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and (p.proname like 'ortak\_istanbul\_kam\_%' or p.proname in ('ortak_istanbul_canli_yaz','ortak_istanbul_canli_yaz_7','ortak_istanbul_canli_cevap','ortak_istanbul_canli_cevap_7')) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.ad);
  end loop;
end $$;
grant execute on function public.ortak_istanbul_canli_yaz(bigint, int, text, jsonb) to authenticated;
grant execute on function public.ortak_istanbul_kam_cihaz(text, text, jsonb), public.ortak_istanbul_kam_oyuncu(text) to anon, authenticated;

commit;

-- Ekranda görünecek tek satır
select (select count(*) from public.ortak_istanbul_kam) as kamera, 'tamam' as sonuc;
