-- İstanbul oyunu · dokuzuncu yayın: tek tuş kamera, maç ortasında gelen seyirci, tek kişiyle maçı bitirme.
--   1. Kamera, sıranın yaklaştığını öğrenir (kalite sıra geçmeden önce yükselsin).
--   2. Seyirci maç bitene kadar taraf seçer ve yazar. Kazananın şehrine bonusu yalnız 3. leg bitmeden seçenler getirir; kaç kişinin izlediği seyirciye de gider.
--   3. "Maçı bitir": karşı tarafın onayı istenmez. Basan 10 saniye içinde geri alabilir; süre dolunca maç bir kez kapanır.
--   4. Yarıda bitirilen maçın leg skoru istenirse saklanır ("yarıda bitti"). Basan istemediyse karşı taraf 24 saat içinde yine de kaydeder.
--      Ayrı bir tablodadır: dart kaydı, seri, para, akçe, ödül ve izleyici bonusu onu okumaz; tamamlanmış setlere dokunmaz.
-- Yerelde sınandı: npm run dene:sql ve npm run dene:sql:kamera
-- Önce yayin/istanbul.sql, -2, -3, -4, -5, -6, -7 ve -8 çalışmış olmalı. İkinci kez çalıştırmak zarar vermez.
-- SÜREN SET VARKEN ÇALIŞMAZ (kendisi durur, hiçbir şey değişmez).
-- DİKKAT: önceki dosyalardan biri sonradan yeniden çalıştırılırsa bu dosya da ardından yine çalıştırılır.
-- Geri alma: yayin/istanbul-9-geri-al.sql. Hiçbir kayıt silinmez.

begin;

do $$ begin
  if to_regprocedure('public.ortak_istanbul_kam_mac()') is null then raise exception 'Önce yayin/istanbul-8.sql çalıştırılmalı.'; end if;
  if exists (select 1 from public.ortak_istanbul_canli c where c.durum in ('suruyor','bitti','kaydediliyor') and jsonb_array_length(c.e) > 0
              and (extract(epoch from clock_timestamp()) * 1000)::bigint - c.guncel < 21600000) then
    raise exception 'Süren bir set var. Set bitip kaydedilince yeniden çalıştır; şimdi hiçbir şey değişmedi.';
  end if;
end $$;

-- ============================ 1. TARAFTAR ============================
-- bonus: 3. leg bitmeden seçti ve sonra taraf değiştirmedi. Kurallar src/ortak/istanbul/izleyici.ts → sec, bonus ile aynı
alter table public.ortak_istanbul_izleyiciler add column if not exists bonus boolean not null default true;
create or replace function public.ortak_istanbul_davet_bonus(p bigint) returns jsonb
  language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('ferhat', count(*) filter (where i.taraf = 'ferhat'), 'volkan', count(*) filter (where i.taraf = 'volkan'))
    from public.ortak_istanbul_izleyiciler i where i.davet_id = p and i.bonus $$;

-- ============================ 2. YARIDA BİTEN MAÇ ============================
-- b: maçın başlangıcı (ms). Birincil anahtar olduğu için aynı maç iki kez yazılamaz · kim: maçı bitiren · yazan: skoru kaydettiren
create table if not exists public.ortak_istanbul_yarim (
  b     bigint primary key,
  z     bigint not null,
  f     int    not null check (f >= 0),
  v     int    not null check (v >= 0),
  kim   text   not null check (kim in ('ferhat','volkan')),
  yazan text   not null check (yazan in ('ferhat','volkan')),
  an    bigint not null
);
alter table public.ortak_istanbul_yarim enable row level security;
revoke all on public.ortak_istanbul_yarim from public, anon, authenticated;

-- Yalnız kapanmış ve "kayit" seçilmiş maç yazılır; tamamlanıp dart kaydına geçmiş maç buraya giremez
create or replace function public.ortak_istanbul_yarim_yaz(m public.ortak_istanbul_canli) returns void language sql volatile set search_path = ''
as $$ insert into public.ortak_istanbul_yarim (b, z, f, v, kim, yazan, an)
  select m.baslangic, (m.kapanis->>'an')::bigint, (h->>'s1')::int, (h->>'s2')::int, m.kapanis->>'kim', m.kapanis->>'kayit', public.ortak_istanbul_simdi() from public.ortak_istanbul_canli_hesap(m.baslayan, m.e) h
   where m.kapanis->>'kayit' is not null and not exists (select 1 from public.ortak_dart_maclar d where public.ortak_istanbul_ms(d.baslangic) = m.baslangic)
  on conflict (b) do nothing $$;

-- Karşı tarafın kaydetmeden bitirdiği maçlar: soran oyuncu 24 saat boyunca "yine de kaydet" diyebilir. Bitirenin kendisine gelmez
create or replace function public.ortak_istanbul_yarim_sor() returns jsonb language sql volatile set search_path = ''
as $$ select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'b', x.baslangic, 'acan', x.acan, 'skor', jsonb_build_array((x.h->>'s1')::int, (x.h->>'s2')::int), 'kapanis', x.kapanis) order by x.id desc), '[]'::jsonb)
  from (select c.id, c.baslangic, c.acan, c.kapanis, public.ortak_istanbul_canli_hesap(c.baslayan, c.e) as h from public.ortak_istanbul_canli c
         where c.kapanis->'kayit' = 'null'::jsonb and c.kapanis->>'kim' <> lower(public.ortak_istanbul_ben()) and public.ortak_istanbul_simdi() - (c.kapanis->>'an')::bigint < 86400000 order by c.id desc limit 5) x $$;

-- 'canli-yaz' yolundan gelir. yarim: geçmişteki liste · yarim-kaydet: "yine de kaydet". Karşılığı src/ortak/istanbul/canli.ts → yarimIs
create or replace function public.ortak_istanbul_yarim_is(p_o jsonb) returns jsonb
  language plpgsql security definer set search_path = ''
as $$
declare ben text := lower(public.ortak_istanbul_ben()); y jsonb; m public.ortak_istanbul_canli; an bigint;
begin
  if ben is null then raise exception 'Bu işlem yalnız iki tarafa açık.'; end if;
  perform pg_advisory_xact_lock(hashtext('ortak_istanbul_canli')); perform public.ortak_istanbul_canli_son(); an := public.ortak_istanbul_simdi();   -- süresi dolan maç önce kapansın
  y := jsonb_build_object('simdi', an, 'ek', true, 'ok', true);
  if p_o->>'t' = 'yarim' then
    return y || jsonb_build_object('yarim', (select coalesce(jsonb_agg(jsonb_build_object('b', q.b, 'z', q.z, 'skor', jsonb_build_array(q.f, q.v), 'kim', q.kim, 'yazan', q.yazan) order by q.b desc), '[]'::jsonb) from (select * from public.ortak_istanbul_yarim r order by r.b desc limit 500) q));
  end if;
  if jsonb_typeof(p_o->'id') is distinct from 'number' or p_o->>'id' !~ '^\d{1,15}$' then return y || '{"ok":false,"neden":"gecersiz"}'; end if;
  select * into m from public.ortak_istanbul_canli c where c.id = (p_o->>'id')::bigint for update;
  if not found then return y || '{"ok":false,"neden":"yok"}'; end if;
  if m.durum = 'suruyor' and m.bek->'kesin' = 'true'::jsonb then                   -- 10 saniye daha dolmadı: kapanınca kaydedilir, geri alınırsa edilmez
    if m.bek->>'kayit' is not null then return y; elsif m.bek->>'kim' = ben then return y || '{"ok":false,"neden":"yetki"}'; end if;
    update public.ortak_istanbul_canli c set bek = m.bek || jsonb_build_object('kayit', ben), surum = m.surum + 1 where c.id = m.id; return y;
  end if;
  if not coalesce(m.kapanis ? 'kayit', false) then return y || '{"ok":false,"neden":"yok"}'; end if;
  if m.kapanis->>'kayit' is not null then return y; end if;                        -- zaten kayıtlı: ikinci kez yazılmaz
  if m.kapanis->>'kim' = ben then return y || '{"ok":false,"neden":"yetki"}'; end if;
  if an - (m.kapanis->>'an')::bigint >= 86400000 then return y || '{"ok":false,"neden":"sure"}'; end if;
  m.kapanis := m.kapanis || jsonb_build_object('kayit', ben); perform public.ortak_istanbul_yarim_yaz(m);
  update public.ortak_istanbul_canli c set kapanis = m.kapanis, surum = m.surum + 1 where c.id = m.id;
  return y;
end $$;

-- ============================ 3. ÇALIŞAN İŞLEVLERE EKLENEN SATIRLAR ============================
-- Sekizinci yayının halleri yanda durur (…_8): geri alma bunları yerine koyar. Aranan satır birebir bulunamazsa durur, hiçbir şey değişmez
do $$
declare d text; f text; x text[]; hepsi text[] := array['izle_sec','izle_bak','davet_yay','hamle_denetle','canli_son','canli_yaz_4','canli_cevap','kam_mac']; yeni text[] := array[
  ['izle_sec', $e$if d.kilit or d.bitti then$e$, $y$if d.bitti then$y$],
  ['izle_sec', $e$taraf = p_taraf, degisim = degisim + 1 where$e$, $y$taraf = p_taraf, bonus = bonus and (taraf = p_taraf or not d.kilit), degisim = degisim + 1 where$y$],
  ['izle_sec', $e$(davet_id, kimlik, ad, anahtar, taraf) values (d.id, o, ad_, anahtar_, p_taraf);$e$, $y$(davet_id, kimlik, ad, anahtar, taraf, bonus) values (d.id, o, ad_, anahtar_, p_taraf, not d.kilit);$y$],
  ['izle_bak', $e$jsonb_build_object('ad', i.ad, 'taraf', i.taraf) end,$e$, $y$jsonb_build_object('ad', i.ad, 'taraf', i.taraf, 'bonus', i.bonus) end,
    'izliyor', (select count(*) from public.ortak_istanbul_izleme z where z.davet_id = d.id and z.cikti is null and clock_timestamp() - z.son < interval '25 seconds'),$y$],
  ['davet_yay', $e$if oyun > 0 then d.kilit := true; end if;$e$, $y$if oyun >= 3 then d.kilit := true; end if;$y$],
  ['davet_yay', $e$'sayi', public.ortak_istanbul_davet_sayi(d.id),$e$, $y$'sayi', public.ortak_istanbul_davet_sayi(d.id), 'bonus', public.ortak_istanbul_davet_bonus(d.id),$y$],
  ['hamle_denetle', $e$jsonb_build_object('i', public.ortak_istanbul_davet_sayi(dv),$e$, $y$jsonb_build_object('i', public.ortak_istanbul_davet_bonus(dv),$y$],
  ['hamle_denetle', $e$elsif new.tur = 'ilk-oyun' then$e$, $y$elsif new.tur = 'mac-birakildi' then   -- bitirilen maç bir kez işlenir
    if exists (select 1 from public.ortak_istanbul_hamleler b where b.tur = 'mac-birakildi' and b.baslangic = new.baslangic) then raise exception 'Bu maçın bittiği zaten yazıldı.'; end if;

  elsif new.tur = 'ilk-oyun' then$y$],
  ['canli_son', $e$if m.bek is not null and (m.bek->>'son')::bigint <= an then m.bek := null; m.surum := m.surum + 1; end if;$e$, $y$if m.bek is not null and (m.bek->>'son')::bigint <= an then
    if m.bek->'kesin' = 'true'::jsonb and m.durum = 'suruyor' then                 -- geri alma süresi doldu: maç bir kez kapanır
      m.durum := 'birakildi'; m.guncel := (m.bek->>'son')::bigint; m.kapanis := jsonb_build_object('ne', 'birakildi', 'kim', m.bek->>'kim', 'an', m.bek->'son', 'kayit', m.bek->>'kayit');
      perform public.ortak_istanbul_yarim_yaz(m); end if;
    m.bek := null; m.surum := m.surum + 1; end if;$y$],
  ['canli_yaz_4', $e$if t in ('sohbet','sohbet-sil','sohbet-maclar','ok-duzelt','degisiklikler') then$e$, $y$if t in ('yarim','yarim-kaydet') then return public.ortak_istanbul_yarim_is(p_o); end if;
  if t in ('sohbet','sohbet-sil','sohbet-maclar','ok-duzelt','degisiklikler') then$y$],
  ['canli_yaz_4', $e$elsif not (p_o->>'kabul')::boolean then m.bek := null;$e$, $y$elsif m.bek->'kesin' = 'true'::jsonb then                      -- "Maçı bitir"e basan geri alır; karşı tarafın onayı gerekmez
      if (p_o->>'kabul')::boolean = (m.bek->>'kim' = ben) then neden := 'yetki'; elsif m.bek->>'kim' = ben then m.bek := null; end if;
    elsif not (p_o->>'kabul')::boolean then m.bek := null;$y$],
  ['canli_yaz_4', $e$if m.durum = 'kaydediliyor' then neden := 'kapali';
    elsif m.kip = 'tek'$e$, $y$if m.durum = 'kaydediliyor' then neden := 'kapali';
    elsif p_o ? 'kayit' and m.durum <> 'suruyor' then neden := 'tamamlandi';        -- soru açıkken set tamamlandı: yarıda bitirilemez
    elsif m.durum = 'suruyor' and (jsonb_array_length(m.e) > 0 or m.ok is not null) then   -- 10 saniye geri alınabilir; iki kişi aynı anda basarsa ilki geçerli, biri "kaydet" dediyse kaydedilir
      if m.bek->'kesin' is distinct from 'true'::jsonb then m.bek := jsonb_build_object('tur', 'birak', 'kim', ben, 'son', an + 10000, 'kesin', true, 'kayit', case when p_o->'kayit' = 'true'::jsonb then ben end);
      elsif m.bek->>'kayit' is null and p_o->'kayit' = 'true'::jsonb then m.bek := m.bek || jsonb_build_object('kayit', ben); end if;
    elsif m.kip = 'tek'$y$],
  ['canli_yaz_4', $e$m.e := yeni; m.durum := case when (y->>'kz')::int > 0 then 'bitti' else 'suruyor' end;$e$, $y$m.e := yeni; m.durum := case when (y->>'kz')::int > 0 then 'bitti' else 'suruyor' end;
    if m.durum = 'bitti' and m.bek->'kesin' = 'true'::jsonb then m.bek := null; end if;   -- o arada son leg de bitti: maç tamamlandı sayılır$y$],
  ['canli_cevap', $e$'{"v":8}'::jsonb$e$, $y$'{"v":9}'::jsonb || jsonb_build_object('kaydetmeden', public.ortak_istanbul_yarim_sor())$y$]];
begin
  if to_regproc('public.ortak_istanbul_izle_sec_8') is null then
    foreach f in array hepsi loop
      select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ortak_istanbul_' || f;
      execute replace(d, 'FUNCTION public.ortak_istanbul_' || f || '(', 'FUNCTION public.ortak_istanbul_' || f || '_8(');
    end loop;
  end if;
  foreach f in array hepsi loop
    select replace(pg_get_functiondef(p.oid), 'FUNCTION public.ortak_istanbul_' || f || '_8(', 'FUNCTION public.ortak_istanbul_' || f || '(') into d from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ortak_istanbul_' || f || '_8';
    foreach x slice 1 in array yeni loop
      if x[1] <> f then continue; end if;
      if (length(d) - length(replace(d, x[2], ''))) <> length(x[2]) then raise exception 'Beklenen satır bulunamadı: %. Hiçbir şey değişmedi.', f; end if; d := replace(d, x[2], x[3]);
    end loop;
    if f <> 'kam_mac' then execute d; end if;
  end loop;
end $$;

-- ============================ 4. SIRA YAKLAŞIYOR ============================
-- ok: atan oyuncunun bu turda attığı ok sayısı (Autodarts'tan ya da ok ok girişten); bilinmiyorsa 0. Kamera sunucusu yalnız bunu görür
create or replace function public.ortak_istanbul_kam_mac() returns jsonb
  language plpgsql stable security definer set search_path = ''
as $$
declare c public.ortak_istanbul_canli; h jsonb; o public.ortak_istanbul_oto; yer jsonb; n int := 0; an_ bigint := public.ortak_istanbul_simdi();
begin
  select * into c from public.ortak_istanbul_canli q order by q.id desc limit 1;
  if not found or c.durum <> 'suruyor' or an_ - c.guncel > 2400000 or (c.bek->'kesin' = 'true'::jsonb and (c.bek->>'son')::bigint <= an_) then return null; end if;   -- "Maçı bitir"in süresi doldu: ekranlar kapalı olsa da kamera durur
  h := public.ortak_istanbul_canli_hesap(c.baslayan, c.e); if h is null then return null; end if;
  select * into o from public.ortak_istanbul_oto x where x.tek;
  if found and o.acik and an_ - o.an < 60000 and jsonb_typeof(o.kare->'c'->'o') = 'array' then
    yer := public.ortak_istanbul_oto_yer(o.kim, o.kare->'kisi');
    if yer->((o.kare->'c'->>'p')::int) = h->'sira' then n := least(3, jsonb_array_length(o.kare->'c'->'o')); end if;
  end if;
  return jsonb_build_object('b', c.baslangic, 'sira', h->'sira', 'ok', n);
end $$;
revoke all on function public.ortak_istanbul_kam_mac() from public, anon, authenticated;

-- ============================ 5. İŞLEV İZİNLERİ ============================
-- Yan kopyalar ve yeni sayım doğrudan çağrılamaz; değişen işlevlerin eski izinleri olduğu gibi durur
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as ad from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and (p.proname like 'ortak\_istanbul\_%\_8' or p.proname like 'ortak\_istanbul\_yarim\_%' or p.proname in ('ortak_istanbul_davet_bonus','ortak_istanbul_kam_mac','ortak_istanbul_canli_son','ortak_istanbul_canli_yaz_4','ortak_istanbul_canli_cevap')) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.ad);
  end loop;
end $$;

commit;
select 'tamam' as sonuc;
