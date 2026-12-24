-- İstanbul oyunu · ortak alan (Supabase) kurulumu. GERÇEK VERİTABANINDA ÇALIŞTIRILMADI.
-- Bu Mac'te boş bir yerel Postgres'te sınandı: node inceleme/sql-dene.mjs (kurulum, izinler, sınırlar, geri alma).
-- Kurduğu tablolar: ortak_istanbul_hamleler, _davetler, _izleyiciler, _olaylar, _hava. İkinci kez çalıştırmak zarar vermez.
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
  public.ortak_istanbul_davet_yay(jsonb), public.ortak_istanbul_hava_yaz(jsonb) to authenticated;
grant execute on function public.ortak_istanbul_izle_bak(text, text), public.ortak_istanbul_izle_sec(text, text, text, text) to anon, authenticated;

commit;

-- ============================ 8. SONRA DOĞRULA (yalnız okur) ============================
--   select relrowsecurity from pg_class where oid = 'public.ortak_istanbul_hamleler'::regclass;            -- true
--   select policyname, cmd from pg_policies where tablename = 'ortak_istanbul_hamleler';                   -- yalnız SELECT, INSERT
--   select grantee, privilege_type from information_schema.role_table_grants where table_name = 'ortak_istanbul_hamleler';
--   select count(*) from public.ortak_istanbul_hamleler;                                                   -- 0
--   select tablename, rowsecurity from pg_tables where tablename like 'ortak\_istanbul\_%';                 -- 5 tablo, hepsi true
--   select p.proname from pg_proc p where p.proname like 'ortak\_istanbul\_%' and has_function_privilege('anon', p.oid, 'execute');
--                                                                          -- yalnız izle_bak ve izle_sec
--   select has_table_privilege('anon', 'public.ortak_istanbul_davetler', 'select');                         -- false
