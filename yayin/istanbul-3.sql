-- İstanbul oyunu · üçüncü yayın: ileri tarihli davetiye. Yerelde sınandı: node inceleme/sql-dene.mjs
-- Önce yayin/istanbul.sql ve yayin/istanbul-2.sql çalışmış olmalı. İkinci kez çalıştırmak zarar vermez; hiçbir maç ya da oyun kaydına dokunmaz.
-- DİKKAT: istanbul.sql ya da istanbul-2.sql sonradan yeniden çalıştırılırsa bu dosya da ardından yine çalıştırılır (izinleri ve izle_bak'ı geri kurar).
--
-- Plan: günü gelmemiş maçın daveti. Maç başlayınca aynı koduyla gerçek davete dönüşür ve planlardan silinir; önceden gönderilen bağlantı o maçı gösterir.
-- Davet tablosundan farkı: kod burada düz durur, çünkü bağlantı günler sonra iki oyuncunun panelinden yeniden paylaşılabilmelidir.
-- Tabloyu kimse doğrudan okuyamaz; kodu yalnız iki oyuncuya bu dosyadaki işlevler verir.

begin;

do $$ begin
  if to_regclass('public.ortak_istanbul_davetiyeler') is null then raise exception 'Önce yayin/istanbul-2.sql çalıştırılmalı.'; end if;
end $$;

create table if not exists public.ortak_istanbul_planlar (
  id      bigint      generated always as identity primary key,
  kod     text        not null unique check (kod ~ '^[A-Za-z0-9_-]{22}$'),
  gorsel  text        not null unique check (gorsel ~ '^[A-Za-z0-9_-]{22}$'),
  acan    text        not null check (acan in ('ferhat','volkan')),
  acildi  timestamptz not null default clock_timestamp(),
  saat    timestamptz not null,
  final   boolean     not null default false,
  yatay   text        check (char_length(yatay) <= 400000),
  dikey   text        check (char_length(dikey) <= 490000)
);
alter table public.ortak_istanbul_planlar enable row level security;
revoke all on public.ortak_istanbul_planlar from public, anon, authenticated;

-- Söylenen saatten 6 saat sonra oynanmamış planın hükmü kalmaz
create or replace function public.ortak_istanbul_plan_ekle(p_kod text, p_gorsel text, p_saat bigint, p_final boolean) returns bigint
  language plpgsql security definer set search_path = ''
as $$
declare ben text := public.ortak_istanbul_ben(); t timestamptz := clock_timestamp(); s timestamptz; n bigint;
begin
  if ben is null then raise exception 'Bu işlem yalnız iki tarafa açık.'; end if;
  if coalesce(p_kod, '') !~ '^[A-Za-z0-9_-]{22}$' or coalesce(p_gorsel, '') !~ '^[A-Za-z0-9_-]{22}$' then raise exception 'Davet kodu geçersiz.'; end if;
  if p_saat is null or p_saat not between 0 and 9999999999999 then raise exception 'Saat geçersiz.'; end if;
  s := to_timestamp(p_saat / 1000.0);
  if s <= t then raise exception 'Bu saat geçti, ileri bir saat seç.'; end if;
  if s > t + interval '90 days' then raise exception 'En çok 90 gün sonrasına davetiye hazırlanır.'; end if;
  perform pg_advisory_xact_lock(hashtext('ortak_istanbul_davetler'));
  delete from public.ortak_istanbul_planlar where saat <= t - interval '6 hours';
  if (select count(*) from public.ortak_istanbul_planlar) >= 10 then raise exception 'En çok 10 ileri tarihli davetiye olur. Önce birini iptal et.'; end if;
  insert into public.ortak_istanbul_planlar (kod, gorsel, acan, saat, final) values (p_kod, p_gorsel, lower(ben), s, coalesce(p_final, false)) returning id into n;
  return n;
end $$;

create or replace function public.ortak_istanbul_plan_gorsel(p_id bigint, p_yatay text, p_dikey text) returns boolean
  language plpgsql security definer set search_path = ''
as $$
begin
  if public.ortak_istanbul_ben() is null then raise exception 'Bu işlem yalnız iki tarafa açık.'; end if;
  if char_length(coalesce(p_yatay, '')) > 400000 or char_length(coalesce(p_dikey, '')) > 490000 or coalesce(p_yatay, '/9j/aa') !~ '^/9j/[A-Za-z0-9+/]+={0,2}$' or coalesce(p_dikey, '/9j/aa') !~ '^/9j/[A-Za-z0-9+/]+={0,2}$' then raise exception 'Davetiye geçersiz.'; end if;
  update public.ortak_istanbul_planlar set yatay = coalesce(p_yatay, yatay), dikey = coalesce(p_dikey, dikey) where id = p_id;
  return found;
end $$;

create or replace function public.ortak_istanbul_plan_liste() returns jsonb
  language plpgsql stable security definer set search_path = ''
as $$
begin
  if public.ortak_istanbul_ben() is null then raise exception 'Bu işlem yalnız iki tarafa açık.'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'saat', public.ortak_istanbul_ms(p.saat), 'final', p.final, 'acan', p.acan, 'kod', p.kod, 'gorsel', p.gorsel) order by p.saat, p.id)
    from public.ortak_istanbul_planlar p where p.saat > clock_timestamp() - interval '6 hours'), '[]'::jsonb);
end $$;

create or replace function public.ortak_istanbul_plan_iptal(p_id bigint) returns boolean
  language plpgsql security definer set search_path = ''
as $$
begin
  if public.ortak_istanbul_ben() is null then raise exception 'Bu işlem yalnız iki tarafa açık.'; end if;
  delete from public.ortak_istanbul_planlar where id = p_id;
  return found;
end $$;

-- Planı şimdi başlayan maçın davetine çevirir. İki panel aynı anda isterse yalnız biri alır, öbürüne null döner. Süren maçın davetine dokunmaz.
create or replace function public.ortak_istanbul_plan_basla(p_id bigint) returns jsonb
  language plpgsql security definer set search_path = ''
as $$
declare p public.ortak_istanbul_planlar; t timestamptz := clock_timestamp(); k timestamptz; d_id bigint;
begin
  if public.ortak_istanbul_ben() is null then raise exception 'Bu işlem yalnız iki tarafa açık.'; end if;
  perform pg_advisory_xact_lock(hashtext('ortak_istanbul_davetler'));
  if exists (select 1 from public.ortak_istanbul_davetler d where not d.iptal and not d.bitti and d.kapanir > t and d.mac_baslangic is not null) then return null; end if;
  delete from public.ortak_istanbul_planlar where id = p_id and saat > t - interval '6 hours' and saat < t + interval '12 hours' returning * into p;
  if not found then return null; end if;
  k := public.ortak_istanbul_davet_azami(t, p.saat);
  update public.ortak_istanbul_davetler set iptal = true where not iptal;
  insert into public.ortak_istanbul_davetler (ozet, acan, kapanir, saat) values (public.ortak_istanbul_ozet(p.kod), p.acan, k, p.saat) returning id into d_id;
  insert into public.ortak_istanbul_davetiyeler (davet_id, ozet, yatay, dikey) values (d_id, public.ortak_istanbul_ozet(p.gorsel), p.yatay, p.dikey);
  return jsonb_build_object('kapanir', public.ortak_istanbul_ms(k), 'saat', public.ortak_istanbul_ms(p.saat), 'final', p.final, 'kod', p.kod, 'gorsel', p.gorsel);
end $$;

-- Başlatılan maç bırakıldı: plandan gelen davet kapanmaz, sonraki maçı bekler (herkese önceden gönderilmiş bağlantı ölmesin)
create or replace function public.ortak_istanbul_plan_beklet() returns boolean
  language plpgsql security definer set search_path = ''
as $$
declare d public.ortak_istanbul_davetler;
begin
  if public.ortak_istanbul_ben() is null then raise exception 'Bu işlem yalnız iki tarafa açık.'; end if;
  select * into d from public.ortak_istanbul_davetler order by id desc limit 1 for update;
  if not found or d.iptal or d.bitti or d.kapanir <= clock_timestamp() then return false; end if;
  delete from public.ortak_istanbul_tahta where davet_id = d.id;
  update public.ortak_istanbul_davetler set mac_baslangic = null, yayin = null, kilit = false, surum = surum + 1 where id = d.id;
  return true;
end $$;

-- Resim adresinden, oturumsuz: davetin ya da planın görseli
create or replace function public.ortak_istanbul_izle_gorsel(p_gorsel text, p_dikey boolean) returns text
  language sql stable security definer set search_path = '' as $$
  select v from (
    select case when p_dikey then g.dikey else g.yatay end as v from public.ortak_istanbul_davetiyeler g join public.ortak_istanbul_davetler d on d.id = g.davet_id
     where p_gorsel ~ '^[A-Za-z0-9_-]{22}$' and g.ozet = public.ortak_istanbul_ozet(p_gorsel) and d.kapanir > clock_timestamp() - interval '12 hours'
    union all
    select case when p_dikey then p.dikey else p.yatay end from public.ortak_istanbul_planlar p where p.gorsel = p_gorsel and p.saat > clock_timestamp() - interval '6 hours') q limit 1 $$;

-- istanbul-2.sql'dekinin aynısı; davet yoksa plana da bakar. Planın sürümü, dönüşeceği davetinkiyle hiç çakışmaz.
create or replace function public.ortak_istanbul_izle_bak(p_kod text, p_kimlik text default null) returns jsonb
  language plpgsql stable security definer set search_path = ''
as $$
declare d public.ortak_istanbul_davetler; i public.ortak_istanbul_izleyiciler; p public.ortak_istanbul_planlar;
begin
  if p_kod is null or p_kod !~ '^[A-Za-z0-9_-]{22}$' then return null; end if;
  select * into d from public.ortak_istanbul_davetler where ozet = public.ortak_istanbul_ozet(p_kod) and not iptal and kapanir > clock_timestamp();
  if not found then
    select * into p from public.ortak_istanbul_planlar where kod = p_kod and saat > clock_timestamp() - interval '6 hours';
    if not found then return null; end if;
    return jsonb_build_object('surum', 1000000000 + p.id, 'plan', true, 'yayin', null, 'kilit', false, 'bitti', false, 'kapanir', public.ortak_istanbul_ms(p.saat + interval '6 hours'), 'saat', public.ortak_istanbul_ms(p.saat),
      'sayi', '{"ferhat":0,"volkan":0}'::jsonb, 'adlar', null, 'ben', null, 'mesaj', '{"kapali":false,"l":[]}'::jsonb, 'tahta', null);
  end if;
  if p_kimlik ~ '^[A-Za-z0-9_-]{22}$' then select * into i from public.ortak_istanbul_izleyiciler where davet_id = d.id and kimlik = public.ortak_istanbul_ozet(p_kimlik); end if;
  return jsonb_build_object('surum', d.surum, 'yayin', d.yayin, 'kilit', d.kilit, 'bitti', d.bitti, 'kapanir', public.ortak_istanbul_ms(d.kapanir), 'saat', public.ortak_istanbul_ms(d.saat),
    'sayi', public.ortak_istanbul_davet_sayi(d.id), 'adlar', case when d.bitti then public.ortak_istanbul_davet_adlar(d.id) end,
    'ben', case when i.id is not null then jsonb_build_object('ad', i.ad, 'taraf', i.taraf) end, 'mesaj', public.ortak_istanbul_mesaj_eki(d.id, false), 'tahta', public.ortak_istanbul_tahta_eki(d.id));
end $$;

revoke all on function public.ortak_istanbul_plan_ekle(text, text, bigint, boolean), public.ortak_istanbul_plan_gorsel(bigint, text, text), public.ortak_istanbul_plan_liste(), public.ortak_istanbul_plan_iptal(bigint),
  public.ortak_istanbul_plan_basla(bigint), public.ortak_istanbul_plan_beklet(), public.ortak_istanbul_izle_bak(text, text), public.ortak_istanbul_izle_gorsel(text, boolean) from public, anon, authenticated;
grant execute on function public.ortak_istanbul_plan_ekle(text, text, bigint, boolean), public.ortak_istanbul_plan_gorsel(bigint, text, text), public.ortak_istanbul_plan_liste(), public.ortak_istanbul_plan_iptal(bigint),
  public.ortak_istanbul_plan_basla(bigint), public.ortak_istanbul_plan_beklet() to authenticated;
grant execute on function public.ortak_istanbul_izle_bak(text, text), public.ortak_istanbul_izle_gorsel(text, boolean) to anon, authenticated;

commit;
