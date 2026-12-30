-- İstanbul oyunu · dokuzuncu yayın: tek tuş kamera, maç ortasında gelen seyirci, tek kişiyle maçı bitirme.
--   1. Kamera, sıranın yaklaştığını öğrenir (kalite sıra geçmeden önce yükselsin).
--   2. Seyirci maç bitene kadar taraf seçer ve yazar. Kazananın şehrine bonusu yalnız 3. leg bitmeden seçenler getirir; kaç kişinin izlediği seyirciye de gider.
--   3. "Maçı bitir": karşı tarafın onayı istenmez. Basan 10 saniye içinde geri alabilir; süre dolunca maç bir kez kapanır.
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

-- ============================ 2. ÇALIŞAN İŞLEVLERE EKLENEN SATIRLAR ============================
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
      m.durum := 'birakildi'; m.guncel := (m.bek->>'son')::bigint; m.kapanis := jsonb_build_object('ne', 'birakildi', 'kim', m.bek->>'kim', 'an', m.bek->'son'); end if;
    m.bek := null; m.surum := m.surum + 1; end if;$y$],
  ['canli_yaz_4', $e$elsif not (p_o->>'kabul')::boolean then m.bek := null;$e$, $y$elsif m.bek->'kesin' = 'true'::jsonb then                      -- "Maçı bitir"e basan geri alır; karşı tarafın onayı gerekmez
      if (p_o->>'kabul')::boolean = (m.bek->>'kim' = ben) then neden := 'yetki'; elsif m.bek->>'kim' = ben then m.bek := null; end if;
    elsif not (p_o->>'kabul')::boolean then m.bek := null;$y$],
  ['canli_yaz_4', $e$if m.durum = 'kaydediliyor' then neden := 'kapali';
    elsif m.kip = 'tek'$e$, $y$if m.durum = 'kaydediliyor' then neden := 'kapali';
    elsif m.durum = 'suruyor' and jsonb_array_length(m.e) > 0 then                 -- 10 saniye geri alınabilir; iki kişi aynı anda basarsa ilki geçerli
      if m.bek is null then m.bek := jsonb_build_object('tur', 'birak', 'kim', ben, 'son', an + 10000, 'kesin', true); end if;
    elsif m.kip = 'tek'$y$],
  ['canli_yaz_4', $e$m.e := yeni; m.durum := case when (y->>'kz')::int > 0 then 'bitti' else 'suruyor' end;$e$, $y$m.e := yeni; m.durum := case when (y->>'kz')::int > 0 then 'bitti' else 'suruyor' end;
    if m.durum = 'bitti' and m.bek->'kesin' = 'true'::jsonb then m.bek := null; end if;   -- o arada son leg de bitti: maç tamamlandı sayılır$y$],
  ['canli_cevap', $e$'{"v":8}'::jsonb$e$, $y$'{"v":9}'::jsonb$y$]];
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

-- ============================ 3. SIRA YAKLAŞIYOR ============================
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

-- ============================ 4. İŞLEV İZİNLERİ ============================
-- Yan kopyalar ve yeni sayım doğrudan çağrılamaz; değişen işlevlerin eski izinleri olduğu gibi durur
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as ad from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and (p.proname like 'ortak\_istanbul\_%\_8' or p.proname in ('ortak_istanbul_davet_bonus','ortak_istanbul_kam_mac','ortak_istanbul_canli_son','ortak_istanbul_canli_yaz_4','ortak_istanbul_canli_cevap')) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.ad);
  end loop;
end $$;

commit;
select 'tamam' as sonuc;
