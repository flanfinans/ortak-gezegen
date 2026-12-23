-- İstanbul oyunu · ortak alan (Supabase) kurulumu. HENÜZ ÇALIŞTIRILMADI ve gerçek veritabanında denenmedi.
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
  tur         text        not null check (tur in ('semt','otel','simge','duello','duello-geri','ilk-oyun','mac-birakildi')),
  kim         text        not null check (kim in ('ferhat','volkan')),
  hedef       text        check (hedef ~ '^[A-Za-z0-9_-]{1,64}$'),   -- semt/otel: maç · simge: seri
  semt        text        check (semt  ~ '^[a-z0-9-]{1,60}$'),
  konan       text        check (konan ~ '^[a-z0-9-]{1,60}$'),
  baslangic   timestamptz,                                            -- ilk-oyun / mac-birakildi: maçın başlangıcı
  ekleyen     text        not null,
  ekleyen_id  uuid        not null,
  created_at  timestamptz not null default clock_timestamp()
);

-- ============================ 3. ERİŞİM: yalnız iki taraf; güncelleme ve silme YOK ============================
alter table public.ortak_istanbul_hamleler enable row level security;

revoke all on public.ortak_istanbul_hamleler from public, anon, authenticated;
grant select on public.ortak_istanbul_hamleler to authenticated;
-- kim, ekleyen, ekleyen_id, created_at istemciden YAZILAMAZ (sütun izni yok); tetikleyici atar
grant insert (tur, hedef, semt, konan, baslangic) on public.ortak_istanbul_hamleler to authenticated;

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
  if new.tur in ('semt','otel','simge') then
    if new.hedef is null or new.semt is null then raise exception 'Eksik bilgi.'; end if;
    new.konan := null; new.baslangic := null;
  elsif new.tur = 'duello' then
    if new.semt is null or new.konan is null then raise exception 'Eksik bilgi.'; end if;
    new.hedef := null; new.baslangic := null;
  elsif new.tur = 'duello-geri' then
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

  elsif new.tur in ('duello','duello-geri') then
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
  end if;

  return new;
end $$;
revoke all on function public.ortak_istanbul_hamle_denetle() from public, anon, authenticated;

drop trigger if exists ortak_istanbul_hamle_denetle on public.ortak_istanbul_hamleler;
create trigger ortak_istanbul_hamle_denetle before insert on public.ortak_istanbul_hamleler
  for each row execute function public.ortak_istanbul_hamle_denetle();

commit;

-- ============================ 5. SONRA DOĞRULA (yalnız okur) ============================
--   select relrowsecurity from pg_class where oid = 'public.ortak_istanbul_hamleler'::regclass;            -- true
--   select policyname, cmd from pg_policies where tablename = 'ortak_istanbul_hamleler';                   -- yalnız SELECT, INSERT
--   select grantee, privilege_type from information_schema.role_table_grants where table_name = 'ortak_istanbul_hamleler';
--   select count(*) from public.ortak_istanbul_hamleler;                                                   -- 0
