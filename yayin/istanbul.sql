-- İstanbul oyunu · ortak alan (Supabase) kurulumu. GERÇEK VERİTABANINDA ÇALIŞTIRILMADI.
-- Bu Mac'te boş bir yerel Postgres'te sınandı: node inceleme/sql-dene.mjs (kurulum, izinler, sınırlar, geri alma).
-- Kurduğu tablolar: ortak_istanbul_hamleler, _davetler, _izleyiciler, _olaylar, _hava, _canli. İkinci kez çalıştırmak zarar vermez.
-- Geri alma: yayin/istanbul-geri-al.sql (hiçbir kayıt silinmez).
--
-- ============================ 0. ÖNCE KONTROL ET (yalnız okur; SQL Editor'de tek tek çalıştır) ============================
--
--   select table_name, column_name, data_type from information_schema.columns
--    where table_schema = 'public' and table_name in ('ortak_taraflar', 'ortak_dart_maclar', 'ortak_dart_seriler')
--    order by table_name, ordinal_position;
--   select tablename, policyname, cmd, qual, with_check from pg_policies where schemaname = 'public' and tablename like 'ortak\_%';
--   select p.proname, pg_get_functiondef(p.oid) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
--    where n.nspname = 'public' and p.proname like 'ortak%';
--   select lower(<ad sütunu>) from public.ortak_taraflar;        -- beklenen: tam olarak 'ferhat' ve 'volkan'
--
-- ============================ 1. DEĞİŞEBİLECEK ADLAR (yalnız burası) ============================
-- Bu SQL'i yazan ortak_taraflar'ın sütun adlarını GÖRMEDİ. Varsayım: ortak_taraflar(kullanici_id uuid, ad text).
-- Farklıysa yalnız aşağıdaki işlevin gövdesindeki iki adı değiştir.
-- Dart tablolarında varsayılan sütunlar: ortak_dart_maclar(id, seri_id, oyuncu1, oyuncu2, skor1, skor2, baslangic, bitis,
-- silindi) ve ortak_dart_seriler(id). Aşağıdaki denetim eksik sütun bulursa hiçbir şey kurulmadan durur.

begin;

do $$
declare eksik text;
begin
  select string_agg(v.t || '.' || v.s, ', ') into eksik
    from (values ('ortak_taraflar','kullanici_id'), ('ortak_taraflar','ad'),
                 ('ortak_dart_maclar','id'), ('ortak_dart_maclar','seri_id'), ('ortak_dart_maclar','oyuncu1'),
                 ('ortak_dart_maclar','oyuncu2'), ('ortak_dart_maclar','skor1'), ('ortak_dart_maclar','skor2'),
                 ('ortak_dart_maclar','baslangic'), ('ortak_dart_maclar','bitis'), ('ortak_dart_maclar','silindi'),
                 ('ortak_dart_seriler','id')) as v(t, s)
   where not exists (select 1 from information_schema.columns c
                      where c.table_schema = 'public' and c.table_name = v.t and c.column_name = v.s);
  if eksik is not null then
    raise exception 'Beklenen sütunlar yok: %. Dosyanın 1. bölümüne bak.', eksik;
  end if;
end $$;

-- Oturumdaki hesabın ortak alandaki adı; iki taraftan biri değilse null. (ortak_taraflar'a bakan TEK yer.)
create or replace function public.ortak_istanbul_ben() returns text
  language sql stable security definer set search_path = ''
as $$
  select t.ad::text from public.ortak_taraflar t
   where t.kullanici_id = auth.uid() and lower(t.ad::text) in ('ferhat', 'volkan')
   limit 1
$$;
revoke all on function public.ortak_istanbul_ben() from public, anon;
grant execute on function public.ortak_istanbul_ben() to authenticated;

-- ============================ 2. TABLO ============================
-- Sahiplik saklanmaz: her cihaz dart maçları + bu kayıtlardan hesaplar (src/ortak/istanbul/kurallar.ts).
create table if not exists public.ortak_istanbul_hamleler (
  id          bigint generated always as identity primary key,
  tur         text        not null check (tur in ('semt','otel','simge','duello','duello-geri','duello-red','ilk-oyun','mac-birakildi','dokum')),
  kim         text        not null check (kim in ('ferhat','volkan')),
  hedef       text        check (hedef ~ '^[A-Za-z0-9_-]{1,64}$'),   -- semt/otel: maç · simge: seri
  semt        text        check (semt  ~ '^[a-z0-9-]{1,60}$'),
  konan       text        check (konan ~ '^[a-z0-9-]{1,60}$'),
  baslangic   timestamptz,                                            -- ilk-oyun / mac-birakildi / dokum: maçın başlangıcı
  veri        jsonb       check (octet_length(veri::text) <= 24000),  -- dokum: tur puanları (src/ortak/istanbul/dokum.ts)
  ekleyen     text        not null,
  ekleyen_id  uuid        not null,
  created_at  timestamptz not null default clock_timestamp()
);

-- ============================ 3. ERİŞİM: yalnız iki taraf; güncelleme ve silme YOK ============================
alter table public.ortak_istanbul_hamleler enable row level security;

revoke all on public.ortak_istanbul_hamleler from public, anon, authenticated;
grant select on public.ortak_istanbul_hamleler to authenticated;
-- kim, ekleyen, ekleyen_id, created_at istemciden YAZILAMAZ (sütun izni yok); tetikleyici atar
grant insert (tur, hedef, semt, konan, baslangic, veri) on public.ortak_istanbul_hamleler to authenticated;

drop policy if exists ortak_istanbul_oku on public.ortak_istanbul_hamleler;
create policy ortak_istanbul_oku on public.ortak_istanbul_hamleler
  for select to authenticated using (public.ortak_istanbul_ben() is not null);
drop policy if exists ortak_istanbul_ekle on public.ortak_istanbul_hamleler;
create policy ortak_istanbul_ekle on public.ortak_istanbul_hamleler
  for insert to authenticated with check (public.ortak_istanbul_ben() is not null and ekleyen_id = auth.uid());

-- ============================ 4. TETİKLEYİCİ ============================
-- Oyun kurallarının tamamı burada YENİDEN YAZILMAZ. Burada yalnız kimlik, biçim, hız ve açıkça sahte kayıtlar süzülür.
-- "Aynı maça ikinci ödül" için bilerek UNIQUE yoktur: maç silinip geri getirildiğinde eski bir kayıt geçersizleşebilir ve
-- aynı maç için yeni bir seçim yapılabilir. Kurallar her cihazda kayıtları zaman sırasıyla işler: İLK GEÇERLİ kayıt
-- sayılır, sonrakiler yok sayılır. Aynı anda gelen iki isteği aşağıdaki danışma kilidi tek sıraya dizer.
create or replace function public.ortak_istanbul_hamle_denetle() returns trigger
  language plpgsql security definer set search_path = ''
as $$
declare
  ben text := public.ortak_istanbul_ben();
  m record;
  galibiyet int;
  dv bigint;
begin
  if ben is null or auth.uid() is null then
    raise exception 'Bu işlem yalnız iki tarafa açık.';
  end if;
  perform pg_advisory_xact_lock(hashtext('ortak_istanbul_hamleler'));

  new.kim := lower(ben);
  new.ekleyen := ben;
  new.ekleyen_id := auth.uid();
  new.created_at := clock_timestamp();

  if (select count(*) from public.ortak_istanbul_hamleler h
       where h.ekleyen_id = auth.uid() and h.created_at > clock_timestamp() - interval '1 minute') >= 30 then
    raise exception 'Çok sık işlem yapıldı, biraz bekle.';
  end if;

  -- türün gerektirdiği alanlar
  if new.tur <> 'dokum' then new.veri := null; end if;
  if new.tur in ('semt','otel','simge') then
    if new.hedef is null or new.semt is null then raise exception 'Eksik bilgi.'; end if;
    new.konan := null; new.baslangic := null;
  elsif new.tur = 'duello' then
    if new.semt is null or new.konan is null then raise exception 'Eksik bilgi.'; end if;
    new.hedef := null; new.baslangic := null;
  elsif new.tur in ('duello-geri','duello-red') then
    new.hedef := null; new.semt := null; new.konan := null; new.baslangic := null;
  else
    if new.baslangic is null then raise exception 'Maçın başlangıç zamanı yok.'; end if;
    new.hedef := null; new.semt := null; new.konan := null;
  end if;

  if new.tur in ('semt','otel') then
    select lower(case when x.skor1 > x.skor2 then x.oyuncu1 else x.oyuncu2 end) as kazanan into m
      from public.ortak_dart_maclar x
     where x.id::text = new.hedef and x.silindi is not true and greatest(x.skor1, x.skor2) = 5;
    if not found then raise exception 'Bu maç yok, silinmiş ya da bitmemiş.'; end if;
    if m.kazanan <> new.kim then raise exception 'Ödülü yalnızca maçı kazanan seçebilir.'; end if;

  elsif new.tur = 'simge' then
    if not exists (select 1 from public.ortak_dart_seriler s where s.id::text = new.hedef) then
      raise exception 'Böyle bir seri yok.';
    end if;
    select count(*) into galibiyet from public.ortak_dart_maclar x
     where x.seri_id::text = new.hedef and x.silindi is not true and greatest(x.skor1, x.skor2) = 5
       and lower(case when x.skor1 > x.skor2 then x.oyuncu1 else x.oyuncu2 end) = new.kim;
    if galibiyet < 5 then raise exception 'Bu seriyi sen kazanmadın.'; end if;

  elsif new.tur in ('duello','duello-geri','duello-red') then
    -- En son 'ilk-oyun' 6 saatten yeniyse, bırakılmadıysa ve o maç henüz kaydedilmediyse kilit açıktır
    if exists (
      select 1 from (
        select h.id, h.baslangic, h.created_at from public.ortak_istanbul_hamleler h
         where h.tur = 'ilk-oyun' order by h.id desc limit 1
      ) k
      where k.created_at > clock_timestamp() - interval '6 hours'
        and not exists (select 1 from public.ortak_istanbul_hamleler b
                         where b.tur = 'mac-birakildi' and b.id > k.id and b.baslangic = k.baslangic)
        and not exists (select 1 from public.ortak_dart_maclar x
                         where date_trunc('milliseconds', x.baslangic::timestamptz) = date_trunc('milliseconds', k.baslangic))
    ) then
      raise exception 'İlk oyun kaydedildi; düello artık ilan edilemez ve değiştirilemez.';
    end if;

  elsif new.tur = 'ilk-oyun' then
    -- bitmiş bir maça sonradan "ilk oyun" yazılamaz
    if exists (select 1 from public.ortak_dart_maclar x
                where date_trunc('milliseconds', x.baslangic::timestamptz) = date_trunc('milliseconds', new.baslangic)
                  and x.bitis::timestamptz < clock_timestamp() - interval '2 minutes') then
      raise exception 'Bu maç çoktan bitmiş.';
    end if;

  elsif new.tur = 'dokum' then
    if new.veri is null or jsonb_typeof(new.veri) <> 'object' or new.veri->>'s' is distinct from '1'
       or jsonb_typeof(new.veri->'l') is distinct from 'array' or jsonb_array_length(new.veri->'l') not between 1 and 9 then
      raise exception 'Maçın dökümü okunamadı.';
    end if;
    if exists (select 1 from public.ortak_dart_maclar x
                where date_trunc('milliseconds', x.baslangic::timestamptz) = date_trunc('milliseconds', new.baslangic)) then
      raise exception 'Bu maç zaten kaydedilmiş; dökümü sonradan eklenemez.';
    end if;
    -- izleyici seçimleri istemciden OKUNMAZ; yalnız o maça bağlı davetin kaydından eklenir
    new.veri := jsonb_strip_nulls(jsonb_build_object('s', new.veri->'s', 'p', new.veri->'p', 'l', new.veri->'l', 'f', new.veri->'f'));
    select d.id into dv from public.ortak_istanbul_davetler d
     where d.mac_baslangic = floor(extract(epoch from new.baslangic) * 1000)::bigint and not d.iptal order by d.id desc limit 1;
    if dv is not null and exists (select 1 from public.ortak_istanbul_izleyiciler i where i.davet_id = dv) then
      new.veri := new.veri || jsonb_build_object('i', public.ortak_istanbul_davet_sayi(dv), 'a', public.ortak_istanbul_davet_adlar(dv));
    end if;
  end if;

  return new;
end $$;
revoke all on function public.ortak_istanbul_hamle_denetle() from public, anon, authenticated;

drop trigger if exists ortak_istanbul_hamle_denetle on public.ortak_istanbul_hamleler;
create trigger ortak_istanbul_hamle_denetle before insert on public.ortak_istanbul_hamleler
  for each row execute function public.ortak_istanbul_hamle_denetle();

-- ============================ 5. İZLEYİCİLER ============================
-- Kurallar src/ortak/istanbul/izleyici.ts ile aynıdır. İki tabloya kimse doğrudan erişemez; yalnız aşağıdaki işlevler erişir.
-- Davet kodunun ve izleyici anahtarının kendisi saklanmaz, yalnız SHA-256 özeti durur.
create table if not exists public.ortak_istanbul_davetler (
  id            bigint generated always as identity primary key,
  ozet          text        not null unique,
  acan          text        not null check (acan in ('ferhat','volkan')),
  acildi        timestamptz not null default clock_timestamp(),
  kapanir       timestamptz not null,
  mac_baslangic bigint,                                               -- ms; ilk yayınla bağlanır, sonra değişmez
  yayin         jsonb       check (octet_length(yayin::text) <= 24000),
  kilit         boolean     not null default false,
  bitti         boolean     not null default false,
  iptal         boolean     not null default false,
  surum         int         not null default 1
);
create table if not exists public.ortak_istanbul_izleyiciler (
  id          bigint generated always as identity primary key,
  davet_id    bigint      not null references public.ortak_istanbul_davetler(id),
  kimlik      text        not null,
  ad          text        not null check (char_length(ad) between 2 and 16),
  anahtar     text        not null,
  taraf       text        not null check (taraf in ('ferhat','volkan')),
  degisim     int         not null default 0,
  created_at  timestamptz not null default clock_timestamp(),
  unique (davet_id, kimlik),
  unique (davet_id, anahtar)
);
alter table public.ortak_istanbul_davetler enable row level security;
alter table public.ortak_istanbul_izleyiciler enable row level security;
revoke all on public.ortak_istanbul_davetler, public.ortak_istanbul_izleyiciler from public, anon, authenticated;

create or replace function public.ortak_istanbul_ozet(p text) returns text
  language sql immutable set search_path = '' as $$ select encode(sha256(convert_to(p, 'UTF8')), 'hex') $$;
create or replace function public.ortak_istanbul_ms(p timestamptz) returns bigint
  language sql immutable set search_path = '' as $$ select floor(extract(epoch from p) * 1000)::bigint $$;
create or replace function public.ortak_istanbul_davet_sayi(p bigint) returns jsonb
  language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('ferhat', count(*) filter (where i.taraf = 'ferhat'), 'volkan', count(*) filter (where i.taraf = 'volkan'))
    from public.ortak_istanbul_izleyiciler i where i.davet_id = p $$;
create or replace function public.ortak_istanbul_davet_adlar(p bigint) returns jsonb
  language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('ferhat', coalesce(jsonb_agg(i.ad order by i.id) filter (where i.taraf = 'ferhat'), '[]'::jsonb),
                            'volkan', coalesce(jsonb_agg(i.ad order by i.id) filter (where i.taraf = 'volkan'), '[]'::jsonb))
    from public.ortak_istanbul_izleyiciler i where i.davet_id = p $$;
-- Harf oyunlarını düzleştirir: Türkçe harfler, rakamla yazılanlar, tekrarlar
create or replace function public.ortak_istanbul_duz(p text) returns text
  language sql immutable set search_path = '' as $$
  select regexp_replace(lower(translate(p, 'İIıŞşĞğÜüÖöÇçÂâÎîÛû013457', 'iiissgguuooccaaiiuuoieast')), '(.)\1+', '\1', 'g') $$;
-- Takma ad: uygunsa null, değilse neden kodu
create or replace function public.ortak_istanbul_ad_nedeni(p text) returns text
  language plpgsql immutable set search_path = ''
as $$
declare n int := char_length(p); d text := public.ortak_istanbul_duz(p); kel text[]; bitisik text;
begin
  if n < 2 then return 'ad-kisa'; end if;
  if n > 16 then return 'ad-uzun'; end if;
  if p !~ '^[A-Za-zÇĞİÖŞÜçğıöşüÂÎÛâîû0-9 .''_-]+$' or p !~ '[A-Za-zÇĞİÖŞÜçğıöşü]{2}' or p ~* '(www|http|\.(com|net|org|tr|io|me)\M)'
     or char_length(regexp_replace(p, '\D', '', 'g')) > 4 then return 'ad-harf'; end if;
  kel := array_remove(regexp_split_to_array(d, '[ .''_-]+'), ''); bitisik := array_to_string(kel, '');
  if exists (select 1 from unnest(string_to_array('am amk aq amq mk sik sikik got gotu oc pic bok sg pust dalyarak nazi pkk isid feto', ' ')) k
              where public.ortak_istanbul_duz(k) = any (kel || bitisik))
     or exists (select 1 from unnest(string_to_array('orospu yarrak amcik siktir sikis sikem sikey gotveren gotun pezevenk ibne kahpe kaltak surtuk gavat serefsiz hastir fuck bitch nigger hitler porno vajina penis fasist terorist', ' ')) k
                 where position(public.ortak_istanbul_duz(k) in bitisik) > 0) then return 'ad-uygunsuz'; end if;
  if bitisik in ('ferhat','volkan','admin','yonetici','sistem','hakem','sunucu') then return 'ad-ayrilmis'; end if;
  return null;
end $$;

-- —— oyuncu tarafı (oturumu açık iki taraftan biri) ——
-- Kodu panel sunucusu üretir: 16 rastgele bayt, base64url (22 harf)
create or replace function public.ortak_istanbul_davet_ac(p_kod text) returns jsonb
  language plpgsql security definer set search_path = ''
as $$
declare ben text := public.ortak_istanbul_ben(); k timestamptz := clock_timestamp() + interval '12 hours';
begin
  if ben is null then raise exception 'Bu işlem yalnız iki tarafa açık.'; end if;
  if p_kod is null or p_kod !~ '^[A-Za-z0-9_-]{22}$' then raise exception 'Davet kodu geçersiz.'; end if;
  perform pg_advisory_xact_lock(hashtext('ortak_istanbul_davetler'));
  if (select count(*) from public.ortak_istanbul_davetler d where d.acildi > clock_timestamp() - interval '1 hour') >= 20 then
    raise exception 'Çok sık davet açıldı, biraz bekle.';
  end if;
  update public.ortak_istanbul_davetler set iptal = true where not iptal;
  insert into public.ortak_istanbul_davetler (ozet, acan, kapanir) values (public.ortak_istanbul_ozet(p_kod), lower(ben), k);
  return jsonb_build_object('kapanir', public.ortak_istanbul_ms(k));
end $$;

create or replace function public.ortak_istanbul_davet_iptal() returns boolean
  language plpgsql security definer set search_path = ''
as $$
begin
  if public.ortak_istanbul_ben() is null then raise exception 'Bu işlem yalnız iki tarafa açık.'; end if;
  update public.ortak_istanbul_davetler set iptal = true where not iptal and kapanir > clock_timestamp();
  return found;
end $$;

-- Canlı skoru yazar; p_yayin boşsa yalnız sayıları döner. Panel sunucusu yayını önce izleyici.ts → yayinDenetle ile denetler;
-- burada biçim yeniden bakılır ve yalnız bilinen alanlar saklanır (izleyiciye başka bir şey sızamaz).
create or replace function public.ortak_istanbul_davet_yay(p_yayin jsonb default null) returns jsonb
  language plpgsql security definer set search_path = ''
as $$
declare d public.ortak_istanbul_davetler; y jsonb; x jsonb; b bigint; sira int; son int := 0; oyun int := 0; skor int[] := array[0, 0]; bitti_ boolean;
begin
  if public.ortak_istanbul_ben() is null then raise exception 'Bu işlem yalnız iki tarafa açık.'; end if;
  select * into d from public.ortak_istanbul_davetler order by id desc limit 1 for update;
  if not found or d.iptal or d.kapanir <= clock_timestamp() then return jsonb_build_object('acik', false); end if;
  if p_yayin is not null and jsonb_typeof(p_yayin) <> 'null' then
    if jsonb_typeof(p_yayin) <> 'object' or octet_length(p_yayin::text) > 20000 or p_yayin->>'s' is distinct from '1'
       or coalesce(p_yayin->>'b', '') !~ '^\d{13}$' or coalesce(p_yayin->>'z', '') !~ '^\d{13}$' or coalesce(p_yayin->>'ba', '') !~ '^[12]$'
       or p_yayin->>'p' is distinct from '501' or coalesce(p_yayin->>'sahip', '') !~ '^[fv.]+$' or char_length(p_yayin->>'sahip') > 1000
       or jsonb_typeof(p_yayin->'ad') is distinct from 'array' or jsonb_array_length(p_yayin->'ad') <> 2
       or not (lower(p_yayin->'ad'->>0) in ('ferhat','volkan') and lower(p_yayin->'ad'->>1) in ('ferhat','volkan') and lower(p_yayin->'ad'->>0) <> lower(p_yayin->'ad'->>1))
       or jsonb_typeof(p_yayin->'e') is distinct from 'array' or jsonb_array_length(p_yayin->'e') > 900
       or (p_yayin ? 'd' and (jsonb_typeof(p_yayin->'d') <> 'array' or jsonb_array_length(p_yayin->'d') <> 2 or coalesce(p_yayin->'d'->>0, '') !~ '^[a-z0-9-]{1,60}$' or coalesce(p_yayin->'d'->>1, '') !~ '^[a-z0-9-]{1,60}$'))
       or (p_yayin ? 'ev' and coalesce(p_yayin->>'ev', '') !~ '^[a-z0-9-]{1,60}$') then raise exception 'Yayın geçersiz.'; end if;
    y := jsonb_strip_nulls(jsonb_build_object('s', 1, 'b', p_yayin->'b', 'z', p_yayin->'z', 'ad', p_yayin->'ad', 'ba', p_yayin->'ba', 'p', 501,
           'sahip', p_yayin->'sahip', 'd', p_yayin->'d', 'ev', p_yayin->'ev'));
    b := (p_yayin->>'b')::bigint; sira := (p_yayin->>'ba')::int;
    for x in select e.v from jsonb_array_elements(p_yayin->'e') with ordinality as e(v, n) order by e.n loop
      if jsonb_typeof(x) = 'number' then
        if x::text !~ '^(-[1-3]|\d{1,3})$' or (x::text)::int > 180 then raise exception 'Yayın geçersiz.'; end if;
        if (x::text)::int >= 0 then son := sira; sira := 3 - sira;
        else                                                          -- oyunu bitiren ok: oyunu son atan kazandı
          if son = 0 then raise exception 'Yayın geçersiz.'; end if;
          skor[son] := skor[son] + 1; oyun := oyun + 1; son := 0;
          sira := case when oyun % 2 = 0 then (p_yayin->>'ba')::int else 3 - (p_yayin->>'ba')::int end;
        end if;
      elsif jsonb_typeof(x) = 'object' then
        if coalesce(x->>'o', '') !~ '^[0-8]$' or not coalesce(x->>'t' = 'kira' and x - array['o','t'] = '{}'::jsonb
             or (x->>'t' = 'duello' and x->>'a' ~ '^[a-z0-9-]{1,60}$' and x->>'b' ~ '^[a-z0-9-]{1,60}$' and x - array['o','t','a','b'] = '{}'::jsonb), false) then raise exception 'Yayın geçersiz.'; end if;
      else raise exception 'Yayın geçersiz.'; end if;
    end loop;
    y := y || jsonb_build_object('e', p_yayin->'e');
    if d.mac_baslangic is null then d.mac_baslangic := b; end if;
    if d.mac_baslangic <> b then return jsonb_build_object('acik', false); end if;   -- davet başka maçın
    bitti_ := greatest(skor[1], skor[2]) >= 5;
    if oyun > 0 then d.kilit := true; end if;                                        -- kilit geri açılmaz
    if bitti_ and not d.bitti then d.kapanir := least(d.acildi + interval '12 hours', clock_timestamp() + interval '2 hours');
    elsif not bitti_ and d.bitti then d.kapanir := d.acildi + interval '12 hours'; end if;
    update public.ortak_istanbul_davetler set mac_baslangic = d.mac_baslangic, kilit = d.kilit, bitti = bitti_, kapanir = d.kapanir, yayin = y,
           surum = surum + case when yayin is distinct from y then 1 else 0 end where id = d.id;
  end if;
  return jsonb_build_object('acik', true, 'sayi', public.ortak_istanbul_davet_sayi(d.id), 'adlar', public.ortak_istanbul_davet_adlar(d.id),
                            'kilit', d.kilit, 'kapanir', public.ortak_istanbul_ms(d.kapanir));
end $$;

-- —— herkese açık taraf: yalnız kodu bilen. Panel sunucusu /izle altında, oturum olmadan (anon) çağırır ——
create or replace function public.ortak_istanbul_izle_bak(p_kod text, p_kimlik text default null) returns jsonb
  language plpgsql stable security definer set search_path = ''
as $$
declare d public.ortak_istanbul_davetler; i public.ortak_istanbul_izleyiciler;
begin
  if p_kod is null or p_kod !~ '^[A-Za-z0-9_-]{22}$' then return null; end if;
  select * into d from public.ortak_istanbul_davetler where ozet = public.ortak_istanbul_ozet(p_kod) and not iptal and kapanir > clock_timestamp();
  if not found then return null; end if;
  if p_kimlik ~ '^[A-Za-z0-9_-]{22}$' then select * into i from public.ortak_istanbul_izleyiciler where davet_id = d.id and kimlik = public.ortak_istanbul_ozet(p_kimlik); end if;
  return jsonb_build_object('surum', d.surum, 'yayin', d.yayin, 'kilit', d.kilit, 'bitti', d.bitti, 'kapanir', public.ortak_istanbul_ms(d.kapanir),
    'sayi', public.ortak_istanbul_davet_sayi(d.id), 'adlar', case when d.bitti then public.ortak_istanbul_davet_adlar(d.id) end,
    'ben', case when i.id is not null then jsonb_build_object('ad', i.ad, 'taraf', i.taraf) end);
end $$;

create or replace function public.ortak_istanbul_izle_sec(p_kod text, p_kimlik text, p_ad text, p_taraf text) returns jsonb
  language plpgsql security definer set search_path = ''
as $$
declare d public.ortak_istanbul_davetler; i public.ortak_istanbul_izleyiciler; ad_ text; neden_ text; anahtar_ text; o text;
begin
  if p_kod is null or p_kod !~ '^[A-Za-z0-9_-]{22}$' then return jsonb_build_object('ok', false, 'neden', 'davet-yok'); end if;
  select * into d from public.ortak_istanbul_davetler where ozet = public.ortak_istanbul_ozet(p_kod) and not iptal and kapanir > clock_timestamp() for update;
  if not found then return jsonb_build_object('ok', false, 'neden', 'davet-yok'); end if;
  if p_kimlik is null or p_kimlik !~ '^[A-Za-z0-9_-]{22}$' or p_taraf is null or p_taraf not in ('ferhat','volkan') or p_ad is null or octet_length(p_ad) > 400 then
    return jsonb_build_object('ok', false, 'neden', 'gecersiz'); end if;
  ad_ := btrim(regexp_replace(normalize(p_ad, nfkc), '\s+', ' ', 'g')); neden_ := public.ortak_istanbul_ad_nedeni(ad_);
  if neden_ is not null then return jsonb_build_object('ok', false, 'neden', neden_); end if;
  if d.kilit or d.bitti then return jsonb_build_object('ok', false, 'neden', 'kilitli'); end if;
  o := public.ortak_istanbul_ozet(p_kimlik); anahtar_ := regexp_replace(public.ortak_istanbul_duz(ad_), '[ .''_-]', '', 'g');
  if exists (select 1 from public.ortak_istanbul_izleyiciler x where x.davet_id = d.id and x.anahtar = anahtar_ and x.kimlik <> o) then
    return jsonb_build_object('ok', false, 'neden', 'ad-alinmis'); end if;
  select * into i from public.ortak_istanbul_izleyiciler x where x.davet_id = d.id and x.kimlik = o;
  if found then
    if i.degisim >= 40 then return jsonb_build_object('ok', false, 'neden', 'gecersiz'); end if;
    update public.ortak_istanbul_izleyiciler set ad = ad_, anahtar = anahtar_, taraf = p_taraf, degisim = degisim + 1 where id = i.id;
  else
    if (select count(*) from public.ortak_istanbul_izleyiciler x where x.davet_id = d.id) >= 60 then return jsonb_build_object('ok', false, 'neden', 'dolu'); end if;
    insert into public.ortak_istanbul_izleyiciler (davet_id, kimlik, ad, anahtar, taraf) values (d.id, o, ad_, anahtar_, p_taraf);
  end if;
  update public.ortak_istanbul_davetler set surum = surum + 1 where id = d.id;
  return jsonb_build_object('ok', true);
end $$;

-- ============================ 5b. ORTAK CANLI MAÇ ============================
-- Bir maç, iki panel. Kurallar src/ortak/istanbul/canli.ts ile aynıdır (CanliOda); node inceleme/sql-dene.mjs ikisini aynı
-- adımlarla karşılaştırır, biri değişirse öbürü de değişmeli. Yalnız puanlar ve bitiren ok sayısı durur; görüntü saklanmaz.
-- Tabloya kimse doğrudan erişemez. Kimin yazdığı oturumdan gelir; sıra, kimlik ve puan burada yeniden denetlenir.
create table if not exists public.ortak_istanbul_canli (
  id         bigint  generated always as identity primary key,
  surum      int     not null default 1,
  baslangic  bigint  not null,                                   -- ms; dart kaydının "baslangic" alanı bununla aynı olur
  son_bitis  bigint  not null,
  baslayan   int     not null check (baslayan in (1, 2)),        -- 1 Ferhat, 2 Volkan
  deger      int     not null check (deger between 1 and 9999999),
  acan       text    not null check (acan in ('ferhat','volkan')),
  kip        text    not null check (kip in ('telefon','tek','ekran')),
  yazan      text    check (yazan in ('ferhat','volkan')),
  okuma      boolean not null default false,
  e          jsonb   not null default '[]' check (octet_length(e::text) <= 20000),
  g          jsonb   not null default '[]',
  bek        jsonb,
  durum      text    not null default 'suruyor' check (durum in ('suruyor','bitti','kaydediliyor','kaydedildi','birakildi')),
  gorulme    jsonb   not null default '{"ferhat":0,"volkan":0}',
  k          jsonb   not null default '[]',                      -- son yazmaların anahtarları
  izin_c     text, izin_an bigint,                               -- dart kaydını yazma izni kimde
  guncel     bigint  not null
);
alter table public.ortak_istanbul_canli enable row level security;
revoke all on public.ortak_istanbul_canli from public, anon, authenticated;

create or replace function public.ortak_istanbul_simdi() returns bigint language sql volatile set search_path = ''
as $$ select floor(extract(epoch from clock_timestamp()) * 1000)::bigint $$;
-- Üç okla atılabilen tur puanı mı
create or replace function public.ortak_istanbul_tur_puani(p int) returns boolean language sql immutable set search_path = ''
as $$ select coalesce(p between 0 and 180 and p not in (163, 166, 169, 172, 173, 175, 176, 178, 179), false) $$;
-- Çiftle bitirmek için en az ok (0: üç okla bitmez)
create or replace function public.ortak_istanbul_en_az_ok(p int) returns int language sql immutable set search_path = ''
as $$ select case when p in (50) or (p between 2 and 40 and p % 2 = 0) then 1
                  when p between 2 and 98 or p in (100, 101, 104, 107, 110) then 2
                  when p between 99 and 170 and p not in (159, 162, 163, 165, 166, 168, 169) then 3 else 0 end $$;
create or replace function public.ortak_istanbul_dilim(p_e jsonb, p_n int) returns jsonb language sql immutable set search_path = ''
as $$ select coalesce(jsonb_agg(t.v order by t.no) filter (where t.no <= p_n), '[]'::jsonb) from jsonb_array_elements(p_e) with ordinality as t(v, no) $$;

-- Atış sırasından skor; sıra kurala uymuyorsa null
create or replace function public.ortak_istanbul_canli_hesap(p_ba int, p_e jsonb) returns jsonb
  language plpgsql immutable set search_path = ''
as $$
declare s int[] := array[0, 0]; k int[] := array[501, 501]; l int[] := array[-1, -1]; sira int := p_ba; oyun int := 0; tur int := 0;
        bo int := 0; be int := 0; kz int := 0; i int := -1; x jsonb; n int; r int;
begin
  for x in select t.v from jsonb_array_elements(p_e) with ordinality as t(v, no) order by t.no loop
    i := i + 1;
    if kz > 0 then return null; end if;
    if jsonb_typeof(x) = 'object' then
      if bo > 0 or (x->>'o') is distinct from oyun::text then return null; end if;
      continue;
    end if;
    if jsonb_typeof(x) <> 'number' or x::text !~ '^-?\d{1,3}$' then return null; end if;
    n := (x::text)::int;
    if n >= 0 then
      if bo > 0 or not public.ortak_istanbul_tur_puani(n) then return null; end if;
      l[sira] := i; tur := tur + 1; r := k[sira] - n;
      if r < 0 or r = 1 or (r = 0 and public.ortak_istanbul_en_az_ok(n) = 0) then sira := 3 - sira;   -- patladı
      elsif r = 0 then k[sira] := 0; bo := sira; be := public.ortak_istanbul_en_az_ok(n);
      else k[sira] := r; sira := 3 - sira; end if;
    else
      if n < -3 or bo = 0 or -n < be then return null; end if;
      s[bo] := s[bo] + 1;
      if s[bo] >= 5 then kz := bo;
      else oyun := oyun + 1; tur := 0; k := array[501, 501]; sira := case when oyun % 2 = 1 then 3 - p_ba else p_ba end; end if;
      bo := 0; be := 0;
    end if;
  end loop;
  return jsonb_build_object('s1', s[1], 's2', s[2], 'k1', k[1], 'k2', k[2], 'sira', sira, 'oyun', oyun, 'tur', tur, 'bo', bo, 'be', be, 'kz', kz, 'l1', l[1], 'l2', l[2]);
end $$;

-- i. turun puanını değiştirir; sonraki olayları kurala uyduğu sürece korur, uymayan ilkinde keser. Geçersizse null
create or replace function public.ortak_istanbul_canli_duzelt(p_ba int, p_e jsonb, p_i int, p_p int) returns jsonb
  language plpgsql immutable set search_path = ''
as $$
declare y jsonb; d jsonb; q jsonb; h jsonb; x jsonb; z jsonb; atan int; j int;
begin
  if public.ortak_istanbul_canli_hesap(p_ba, public.ortak_istanbul_dilim(p_e, p_i)) is null or jsonb_typeof(p_e->p_i) is distinct from 'number' or (p_e->>p_i)::int < 0 then return null; end if;
  y := public.ortak_istanbul_dilim(p_e, p_i) || to_jsonb(p_p); d := public.ortak_istanbul_canli_hesap(p_ba, y); if d is null then return null; end if;
  h := public.ortak_istanbul_canli_hesap(p_ba, public.ortak_istanbul_dilim(p_e, p_i + 1)); atan := case when (h->>'bo')::int > 0 then null else (h->>'sira')::int end;
  for j in p_i + 1 .. jsonb_array_length(p_e) - 1 loop
    x := p_e->j;
    if jsonb_typeof(x) = 'number' and (x::text)::int >= 0 and (atan is null or (d->>'sira')::int <> atan) then exit; end if;
    z := y || jsonb_build_array(x); q := public.ortak_istanbul_canli_hesap(p_ba, z); if q is null then exit; end if;
    y := z; d := q; h := public.ortak_istanbul_canli_hesap(p_ba, public.ortak_istanbul_dilim(p_e, j + 1)); atan := case when (h->>'bo')::int > 0 then null else (h->>'sira')::int end;
  end loop;
  return y;
end $$;

-- Son maç (kilitleyerek); süresi geçen soru, bayat maç ve dart kaydında görünen maç burada işlenir. Yoksa id null
create or replace function public.ortak_istanbul_canli_son() returns public.ortak_istanbul_canli
  language plpgsql security definer set search_path = ''
as $$
declare m public.ortak_istanbul_canli; an bigint := public.ortak_istanbul_simdi(); ilk int; bos public.ortak_istanbul_canli;
begin
  select * into m from public.ortak_istanbul_canli order by id desc limit 1 for update;
  if not found then return bos; end if;
  ilk := m.surum;
  if m.bek is not null and (m.bek->>'son')::bigint <= an then m.bek := null; m.surum := m.surum + 1; end if;
  if m.durum in ('suruyor','bitti','kaydediliyor') and an - m.guncel > 21600000 then m.durum := 'birakildi'; m.surum := m.surum + 1; end if;
  if m.durum in ('bitti','kaydediliyor') and exists (select 1 from public.ortak_dart_maclar d where public.ortak_istanbul_ms(d.baslangic) = m.baslangic) then
    m.durum := 'kaydedildi'; m.bek := null; m.guncel := an; m.surum := m.surum + 1;
  end if;
  if m.surum <> ilk then update public.ortak_istanbul_canli set bek = m.bek, durum = m.durum, guncel = m.guncel, surum = m.surum where id = m.id; end if;
  if m.durum in ('suruyor','bitti','kaydediliyor') or an - m.guncel < 120000 then return m; end if;
  return bos;
end $$;

create or replace function public.ortak_istanbul_canli_cevap(m public.ortak_istanbul_canli) returns jsonb language sql volatile set search_path = ''
as $$ select jsonb_build_object('simdi', public.ortak_istanbul_simdi(), 'mac', case when m.id is null then null else
  jsonb_build_object('id', m.id, 'surum', m.surum, 'b', m.baslangic, 'z', m.son_bitis, 'ba', m.baslayan, 'u', m.deger, 'acan', m.acan, 'kip', m.kip, 'yazan', m.yazan,
                     'okuma', m.okuma, 'e', m.e, 'g', m.g, 'bek', m.bek, 'durum', m.durum, 'gorulme', m.gorulme) end) $$;

-- p_gor: bu cihaz maç ekranında (yalnız izleyen ekran söylemez)
create or replace function public.ortak_istanbul_canli_bak(p_surum int default null, p_gor boolean default false) returns jsonb
  language plpgsql security definer set search_path = ''
as $$
declare ben text := lower(public.ortak_istanbul_ben()); m public.ortak_istanbul_canli; an bigint := public.ortak_istanbul_simdi();
begin
  if ben is null then raise exception 'Bu işlem yalnız iki tarafa açık.'; end if;
  m := public.ortak_istanbul_canli_son();
  if m.id is not null and p_gor and m.durum in ('suruyor','bitti','kaydediliyor') and an - (m.gorulme->>ben)::bigint >= 2000 then
    m.gorulme := m.gorulme || jsonb_build_object(ben, an); update public.ortak_istanbul_canli set gorulme = m.gorulme where id = m.id;
  end if;
  if m.id is not null and p_surum = m.surum then return jsonb_build_object('simdi', an, 'mac', null, 'degismedi', true, 'gorulme', m.gorulme); end if;
  return public.ortak_istanbul_canli_cevap(m);
end $$;

-- Açık maç varsa yenisi açılmaz, ona katılınır
create or replace function public.ortak_istanbul_canli_ac(p_ba int, p_kip text, p_u int) returns jsonb
  language plpgsql security definer set search_path = ''
as $$
declare ben text := lower(public.ortak_istanbul_ben()); m public.ortak_istanbul_canli; an bigint;
begin
  if ben is null then raise exception 'Bu işlem yalnız iki tarafa açık.'; end if;
  perform pg_advisory_xact_lock(hashtext('ortak_istanbul_canli')); m := public.ortak_istanbul_canli_son(); an := public.ortak_istanbul_simdi();
  if m.id is not null and m.durum in ('suruyor','bitti','kaydediliyor') then
    m.gorulme := m.gorulme || jsonb_build_object(ben, an);
    if jsonb_array_length(m.e) = 0 and m.acan = ben and p_ba in (1, 2) and p_ba <> m.baslayan then m.baslayan := p_ba; m.surum := m.surum + 1; end if; -- daha atış yoksa açan, kimin başladığını değiştirebilir
    update public.ortak_istanbul_canli set gorulme = m.gorulme, baslayan = m.baslayan, surum = m.surum where id = m.id;
    return public.ortak_istanbul_canli_cevap(m) || '{"ok":true,"vardi":true}';
  end if;
  if p_ba is null or p_ba not in (1, 2) or p_kip is null or p_kip not in ('telefon','ekran') or p_u is null or p_u not between 1 and 9999999 then
    return public.ortak_istanbul_canli_cevap(m) || '{"ok":false,"neden":"gecersiz"}';
  end if;
  if (select count(*) from public.ortak_istanbul_canli c where c.baslangic > an - 3600000) >= 60 then raise exception 'Çok sık maç açıldı, biraz bekle.'; end if;
  insert into public.ortak_istanbul_canli (baslangic, son_bitis, baslayan, deger, acan, kip, yazan, okuma, gorulme, guncel)
    values (an, an, p_ba, p_u, ben, p_kip, case when p_kip = 'ekran' then ben end, p_kip = 'ekran', '{"ferhat":0,"volkan":0}'::jsonb || jsonb_build_object(ben, an), an) returning * into m;
  return public.ortak_istanbul_canli_cevap(m) || '{"ok":true}';
end $$;

-- p_n: yazanın gördüğü olay sayısı · p_k: isteğin anahtarı (aynı istek ikinci kez gelirse yazılmaz) · p_o: iş
create or replace function public.ortak_istanbul_canli_yaz(p_mac bigint, p_n int, p_k text, p_o jsonb) returns jsonb
  language plpgsql security definer set search_path = ''
as $$
declare ben text := lower(public.ortak_istanbul_ben()); rakip text; m public.ortak_istanbul_canli; an bigint; c text; t text := p_o->>'t';
        d jsonb; sira int; bo int; be int; kz int; oyun int; tur int; l1 int; l2 int; no int; son_tur int; ben_son int; kim_yazar text; hepsi boolean;
        neden text; izin boolean; yeni jsonb; y jsonb; p int; i int; f jsonb; oy jsonb; kim text; fark int; en int;
begin
  if ben is null then raise exception 'Bu işlem yalnız iki tarafa açık.'; end if;
  perform pg_advisory_xact_lock(hashtext('ortak_istanbul_canli')); m := public.ortak_istanbul_canli_son(); an := public.ortak_istanbul_simdi();
  if m.id is null or m.id is distinct from p_mac then return public.ortak_istanbul_canli_cevap(m) || '{"ok":false,"neden":"mac-yok"}'; end if;
  if p_k is null or p_k !~ '^[a-z0-9]{4,12}\.[0-9]{1,9}$' or jsonb_typeof(p_o) is distinct from 'object' or octet_length(p_o::text) > 2000 then
    return public.ortak_istanbul_canli_cevap(m) || '{"ok":false,"neden":"gecersiz"}';
  end if;
  c := split_part(p_k, '.', 1);
  if m.k ? p_k then return public.ortak_istanbul_canli_cevap(m) || '{"ok":true}' || case when m.izin_c = c and m.durum = 'kaydediliyor' then '{"izin":true}'::jsonb else '{}'::jsonb end; end if;
  rakip := case ben when 'ferhat' then 'volkan' else 'ferhat' end; no := case ben when 'ferhat' then 1 else 2 end;
  m.gorulme := m.gorulme || jsonb_build_object(ben, an); update public.ortak_istanbul_canli set gorulme = m.gorulme where id = m.id;
  d := public.ortak_istanbul_canli_hesap(m.baslayan, m.e); sira := (d->>'sira')::int; bo := (d->>'bo')::int; be := (d->>'be')::int; kz := (d->>'kz')::int; oyun := (d->>'oyun')::int; tur := (d->>'tur')::int;
  l1 := (d->>'l1')::int; l2 := (d->>'l2')::int; son_tur := greatest(l1, l2); ben_son := case no when 1 then l1 else l2 end;
  -- iki tarafı da yazan biri var mı: tek ekran kipi ya da çalışan ekrandan okuma
  kim_yazar := case when m.kip = 'tek' or (m.kip = 'ekran' and m.okuma and m.yazan is not null and an - (m.gorulme->>m.yazan)::bigint < 10000) then m.yazan end;
  hepsi := kim_yazar is not null and kim_yazar = ben;
  p := case when jsonb_typeof(p_o->'p') = 'number' and p_o->>'p' ~ '^\d{1,3}$' then (p_o->>'p')::int end;
  i := case when jsonb_typeof(p_o->'i') = 'number' and p_o->>'i' ~ '^\d{1,4}$' then (p_o->>'i')::int end;

  if m.durum not in ('suruyor','bitti','kaydediliyor') then neden := 'kapali';
  elsif t in ('atis','bitti','geri','duzelt','oner') and m.durum = 'kaydediliyor' then neden := 'kapali';
  elsif t in ('atis','bitti','geri','duzelt','oner') and p_n is distinct from jsonb_array_length(m.e) then neden := 'geride';
  elsif t = 'atis' then
    if kz > 0 or bo > 0 then neden := 'geride';
    elsif coalesce(kim_yazar, case sira when 1 then 'ferhat' else 'volkan' end) <> ben then neden := 'sira-degil';
    elsif not public.ortak_istanbul_tur_puani(p) then neden := 'puan';
    elsif jsonb_array_length(m.e) >= 900 then neden := 'gecersiz';
    else yeni := m.e || to_jsonb(p); end if;
  elsif t = 'bitti' then
    en := case when jsonb_typeof(p_o->'ok') = 'number' and p_o->>'ok' ~ '^[1-3]$' then (p_o->>'ok')::int end;
    if bo = 0 then neden := 'geride';
    elsif coalesce(kim_yazar, case bo when 1 then 'ferhat' else 'volkan' end) <> ben then neden := 'sira-degil';
    elsif en is null or en < be then neden := 'ok';
    else m.son_bitis := an; yeni := m.e || to_jsonb(-en); end if;
  elsif t = 'geri' then
    if son_tur < 0 then neden := 'gecersiz'; elsif not hepsi and son_tur <> ben_son then neden := 'yetki';
    else yeni := public.ortak_istanbul_dilim(m.e, son_tur); end if;
  elsif t = 'duzelt' then
    if i is null or i > jsonb_array_length(m.e) - 1 or not (case when hepsi then i in (l1, l2) else i = ben_son end) then neden := 'yetki';
    elsif not public.ortak_istanbul_tur_puani(p) then neden := 'puan';
    elsif not hepsi and i <> son_tur then
      if m.bek is not null then neden := 'beklemede';
      else m.bek := jsonb_build_object('tur', 'duzelt', 'kim', ben, 'i', i, 'eski', m.e->i, 'yeni', p, 'son', an + 90000); end if;   -- rakip sonradan attı: onayı gerekir
    else yeni := public.ortak_istanbul_canli_duzelt(m.baslayan, m.e, i, p); if yeni is null then neden := 'gecersiz'; end if; end if;
  elsif t = 'oner' then
    f := p_o->'f'; fark := abs((d->>'s1')::int - (d->>'s2')::int);
    if jsonb_typeof(f) is distinct from 'object' or coalesce(f->>'o', '') !~ '^[0-8]$' or coalesce(f->>'t', '') not in ('kira','duello') then neden := 'gecersiz';
    elsif f->>'t' = 'duello' and (coalesce(f->>'a', '') !~ '^[a-z0-9-]{1,60}$' or coalesce(f->>'b', '') !~ '^[a-z0-9-]{1,60}$' or f->>'a' = f->>'b') then neden := 'gecersiz';
    elsif m.bek is not null then neden := 'beklemede';
    elsif kz > 0 or bo > 0 or tur > 0 or oyun < 1 or (f->>'o')::int <> oyun or jsonb_array_length(m.g) >= 3 or m.g @> jsonb_build_array(jsonb_build_object('o', oyun)) then neden := 'geride';
    elsif (f->>'t' = 'duello' and (fark <> 0 or (d->>'s1')::int not in (3, 4)))
       or (f->>'t' = 'kira' and (fark < 2 or m.g @> jsonb_build_array(jsonb_build_object('o', oyun - 1)) or (select count(*) from jsonb_array_elements(m.g) q(v) where q.v->>'t' = 'kira') >= 2)) then neden := 'gecersiz';
    else
      f := case f->>'t' when 'kira' then jsonb_build_object('o', oyun, 't', 'kira') else jsonb_build_object('o', oyun, 't', 'duello', 'a', f->>'a', 'b', f->>'b') end;
      m.g := m.g || jsonb_build_array(jsonb_build_object('o', oyun, 't', f->>'t')); m.bek := jsonb_build_object('tur', 'firsat', 'f', f, 'oy', '[]'::jsonb, 'son', an + 25000);
    end if;
  elsif t = 'oy' then
    if m.bek is null or jsonb_typeof(p_o->'kabul') is distinct from 'boolean' then neden := 'gecersiz';
    elsif not (p_o->>'kabul')::boolean then m.bek := null;
    elsif m.bek->>'tur' = 'firsat' then
      kim := case when m.kip = 'tek' and ben = m.yazan and p_o->>'kim' in ('ferhat','volkan') then p_o->>'kim' else ben end;
      oy := case when m.bek->'oy' ? kim then m.bek->'oy' else m.bek->'oy' || to_jsonb(kim) end;
      if jsonb_array_length(oy) < 2 then m.bek := m.bek || jsonb_build_object('oy', oy);
      else y := m.e || jsonb_build_array(m.bek->'f'); m.bek := null; if public.ortak_istanbul_canli_hesap(m.baslayan, y) is not null then m.e := y; end if; end if;
    elsif m.bek->>'kim' = ben then neden := 'yetki';
    else
      f := m.bek; m.bek := null;
      if f->>'tur' = 'birak' then m.durum := 'birakildi';
      elsif m.durum = 'kaydediliyor' then neden := 'kapali'; elsif m.e->(f->>'i')::int is distinct from f->'eski' then neden := 'geride';
      else yeni := public.ortak_istanbul_canli_duzelt(m.baslayan, m.e, (f->>'i')::int, (f->>'yeni')::int); if yeni is null then neden := 'gecersiz'; end if; end if;
      if neden is not null then update public.ortak_istanbul_canli set bek = null, surum = surum + 1 where id = m.id; end if;   -- soru kapandı, öbür panel de görsün
    end if;
  elsif t = 'kip' then
    if p_o->>'kip' = 'telefon' then m.kip := 'telefon'; m.yazan := null; m.okuma := false;
    elsif p_o->>'kip' = 'ekran' then m.kip := 'ekran'; m.yazan := ben; m.okuma := true;
    elsif p_o->>'kip' = 'tek' then if an - (m.gorulme->>rakip)::bigint < 30000 then neden := 'rakip-burada'; else m.kip := 'tek'; m.yazan := ben; m.okuma := false; end if;
    else neden := 'gecersiz'; end if;
  elsif t = 'okuma' then if m.kip <> 'ekran' or m.yazan is distinct from ben then neden := 'yetki'; else m.okuma := coalesce(p_o->'acik' = 'true'::jsonb, false); end if;
  elsif t = 'birak' then
    if m.durum = 'kaydediliyor' then neden := 'kapali';
    elsif m.kip = 'tek' or jsonb_array_length(m.e) = 0 or an - (m.gorulme->>rakip)::bigint >= 30000 then m.durum := 'birakildi'; m.bek := null;
    elsif m.bek is not null then neden := 'beklemede';
    else m.bek := jsonb_build_object('tur', 'birak', 'kim', ben, 'son', an + 90000); end if;
  elsif t = 'kaydet' then
    if m.durum = 'suruyor' then neden := 'bitmedi';
    elsif m.durum = 'kaydediliyor' and m.izin_c is not null and m.izin_c <> c and an - m.izin_an < 45000 then izin := false;   -- izin başka cihazda
    else m.durum := 'kaydediliyor'; m.izin_c := c; m.izin_an := an; m.bek := null; izin := true; end if;
  elsif t = 'kayit-olmadi' then if m.durum <> 'kaydediliyor' or m.izin_c is distinct from c then neden := 'yetki'; else m.durum := 'bitti'; m.izin_c := null; m.izin_an := null; end if;
  elsif t = 'kaydedildi' then neden := 'bitmedi';                -- dart kaydında görünseydi _son() zaten kapatırdı
  else neden := 'gecersiz'; end if;

  if neden is not null then select * into m from public.ortak_istanbul_canli where id = m.id; return public.ortak_istanbul_canli_cevap(m) || jsonb_build_object('ok', false, 'neden', neden); end if;
  if yeni is not null then
    y := public.ortak_istanbul_canli_hesap(m.baslayan, yeni); if (y->>'be')::int = 3 then yeni := yeni || to_jsonb(-3); m.son_bitis := an; y := public.ortak_istanbul_canli_hesap(m.baslayan, yeni); end if;   -- üç ok şart: sorulmaz
    m.e := yeni; m.durum := case when (y->>'kz')::int > 0 then 'bitti' else 'suruyor' end;
    if m.bek->>'tur' = 'firsat' and (y->>'oyun' is distinct from m.bek->'f'->>'o' or (y->>'tur')::int > 2 or (y->>'bo')::int > 0 or (y->>'kz')::int > 0) then m.bek := null; end if;
  end if;
  m.k := m.k || to_jsonb(p_k); if jsonb_array_length(m.k) > 16 then m.k := m.k - 0; end if;
  m.surum := m.surum + 1; m.guncel := an;
  update public.ortak_istanbul_canli set surum = m.surum, son_bitis = m.son_bitis, kip = m.kip, yazan = m.yazan, okuma = m.okuma, e = m.e, g = m.g, bek = m.bek, durum = m.durum,
         k = m.k, izin_c = m.izin_c, izin_an = m.izin_an, guncel = m.guncel where id = m.id;
  return public.ortak_istanbul_canli_cevap(m) || '{"ok":true}' || case when izin is null then '{}'::jsonb else jsonb_build_object('izin', izin) end;
end $$;

-- ============================ 6. ŞEHİR OLAYLARI VE HAVA ============================
-- Toplama betiğinin çıktısı (scripts/istanbul/olay/). Kira etkisi bu satırdan hesaplanır; satır değişmez ve silinmez.
create table if not exists public.ortak_istanbul_olaylar (
  id          bigint generated always as identity primary key,
  zaman       timestamptz not null default clock_timestamp(),
  boy         text        not null check (boy in ('buyuk','kucuk')),
  tur         text        not null check (tur in ('hava','trafik','kopru','bogaz','tanker','mac-gunu','konser','festival','elektrik','su','sira-disi')),
  baslik      text        not null check (char_length(baslik) between 3 and 120 and baslik !~ '[<>[:cntrl:]]'),
  kaynak      text        not null check (char_length(kaynak) between 2 and 40 and kaynak !~ '[<>[:cntrl:]]'),
  adres       text        check (adres ~ '^https://[^\s<>"]+$' and char_length(adres) <= 200),
  semtler     text[]      not null check (cardinality(semtler) between 1 and 12 and array_to_string(semtler, ',', '?') ~ '^[a-z0-9-]{1,60}(,[a-z0-9-]{1,60})*$'),
  yuzde       int         not null check (yuzde between 50 and 200),
  yer         text        check (yer ~ '^[a-z0-9-]{1,60}$'),
  ekleyen_id  uuid        not null
);
create table if not exists public.ortak_istanbul_hava (
  id          smallint    primary key default 1 check (id = 1),       -- tek satır: hep en yenisi
  veri        jsonb       not null check (octet_length(veri::text) <= 40000),
  alinma      timestamptz not null default clock_timestamp()
);
alter table public.ortak_istanbul_olaylar enable row level security;
alter table public.ortak_istanbul_hava enable row level security;
revoke all on public.ortak_istanbul_olaylar, public.ortak_istanbul_hava from public, anon, authenticated;
grant select on public.ortak_istanbul_olaylar, public.ortak_istanbul_hava to authenticated;
grant insert (boy, tur, baslik, kaynak, adres, semtler, yuzde, yer) on public.ortak_istanbul_olaylar to authenticated;

drop policy if exists ortak_istanbul_olay_oku on public.ortak_istanbul_olaylar;
create policy ortak_istanbul_olay_oku on public.ortak_istanbul_olaylar for select to authenticated using (public.ortak_istanbul_ben() is not null);
drop policy if exists ortak_istanbul_olay_ekle on public.ortak_istanbul_olaylar;
create policy ortak_istanbul_olay_ekle on public.ortak_istanbul_olaylar for insert to authenticated with check (public.ortak_istanbul_ben() is not null and ekleyen_id = auth.uid());
drop policy if exists ortak_istanbul_hava_oku on public.ortak_istanbul_hava;
create policy ortak_istanbul_hava_oku on public.ortak_istanbul_hava for select to authenticated using (public.ortak_istanbul_ben() is not null);

-- Haftada en çok bir büyük, günde en çok bir küçük olay; iki panel aynı anda eklese de
create or replace function public.ortak_istanbul_olay_denetle() returns trigger
  language plpgsql security definer set search_path = ''
as $$
begin
  if public.ortak_istanbul_ben() is null then raise exception 'Bu işlem yalnız iki tarafa açık.'; end if;
  perform pg_advisory_xact_lock(hashtext('ortak_istanbul_olaylar'));
  new.zaman := clock_timestamp(); new.ekleyen_id := auth.uid();
  if exists (select 1 from public.ortak_istanbul_olaylar o where o.boy = new.boy
              and o.zaman > new.zaman - case when new.boy = 'buyuk' then interval '7 days' else interval '1 day' end) then
    raise exception 'Bu hafta ya da bugün için olay zaten var.';
  end if;
  return new;
end $$;
drop trigger if exists ortak_istanbul_olay_denetle on public.ortak_istanbul_olaylar;
create trigger ortak_istanbul_olay_denetle before insert on public.ortak_istanbul_olaylar
  for each row execute function public.ortak_istanbul_olay_denetle();

create or replace function public.ortak_istanbul_hava_yaz(p_veri jsonb) returns void
  language plpgsql security definer set search_path = ''
as $$
begin
  if public.ortak_istanbul_ben() is null then raise exception 'Bu işlem yalnız iki tarafa açık.'; end if;
  if jsonb_typeof(p_veri->'saatler') is distinct from 'array' or jsonb_typeof(p_veri->'kaynak') is distinct from 'string' then raise exception 'Hava verisi okunamadı.'; end if;
  insert into public.ortak_istanbul_hava as h (id, veri) values (1, p_veri) on conflict (id) do update set veri = excluded.veri, alinma = clock_timestamp();
end $$;

-- ============================ 7. İŞLEV İZİNLERİ ============================
-- Supabase yeni işlevleri kendiliğinden herkese açabilir: önce hepsi kapatılır, sonra gerekenler tek tek açılır.
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as ad from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname like 'ortak\_istanbul\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.ad);
  end loop;
end $$;
grant execute on function public.ortak_istanbul_ben(), public.ortak_istanbul_davet_ac(text), public.ortak_istanbul_davet_iptal(),
  public.ortak_istanbul_davet_yay(jsonb), public.ortak_istanbul_hava_yaz(jsonb), public.ortak_istanbul_canli_ac(int, text, int),
  public.ortak_istanbul_canli_bak(int, boolean), public.ortak_istanbul_canli_yaz(bigint, int, text, jsonb) to authenticated;
grant execute on function public.ortak_istanbul_izle_bak(text, text), public.ortak_istanbul_izle_sec(text, text, text, text) to anon, authenticated;

commit;

-- ============================ 8. SONRA DOĞRULA (yalnız okur) ============================
--   select relrowsecurity from pg_class where oid = 'public.ortak_istanbul_hamleler'::regclass;            -- true
--   select policyname, cmd from pg_policies where tablename = 'ortak_istanbul_hamleler';                   -- yalnız SELECT, INSERT
--   select grantee, privilege_type from information_schema.role_table_grants where table_name = 'ortak_istanbul_hamleler';
--   select count(*) from public.ortak_istanbul_hamleler;                                                   -- 0
--   select tablename, rowsecurity from pg_tables where tablename like 'ortak\_istanbul\_%';                 -- 6 tablo, hepsi true
--   select p.proname from pg_proc p where p.proname like 'ortak\_istanbul\_%' and has_function_privilege('anon', p.oid, 'execute');
--                                                                          -- yalnız izle_bak ve izle_sec
--   select has_table_privilege('anon', 'public.ortak_istanbul_davetler', 'select');                         -- false
