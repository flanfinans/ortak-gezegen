-- İstanbul oyunu · yedinci yayın: seyirciye oklar tek tek ve tahtadaki yerleriyle gider, seyirci mesajı 120 harf ve emojili.
-- Yerelde sınandı: npm run dene:sql
-- Önce yayin/istanbul.sql, -2, -3, -4, -5 ve -6 çalışmış olmalı. İkinci kez çalıştırmak zarar vermez.
-- SÜREN SET VARKEN ÇALIŞMAZ (kendisi durur, hiçbir şey değişmez). Çalışmadan önce kayıtların kilitli bir kopyasını alır (ortak_yedek_7_...).
-- DİKKAT: önceki dosyalardan biri sonradan yeniden çalıştırılırsa bu dosya da ardından yine çalıştırılır.
-- Geri alma: yayin/istanbul-7-geri-al.sql. Hiçbir kayıt silinmez.
--
-- Skorun, leg'in ve paranın hesabına dokunmaz. Kuralların aslı: src/ortak/istanbul/nokta.ts, oto.ts, canli.ts, izleyici.ts; inceleme/sql-dene.mjs karşılaştırır.

begin;

do $$ begin
  if to_regclass('public.ortak_istanbul_oto_deneme') is null then raise exception 'Önce yayin/istanbul-6.sql çalıştırılmalı.'; end if;
  if exists (select 1 from public.ortak_istanbul_canli c where c.durum in ('suruyor','bitti','kaydediliyor') and jsonb_array_length(c.e) > 0
              and (extract(epoch from clock_timestamp()) * 1000)::bigint - c.guncel < 21600000) then
    raise exception 'Süren bir set var. Set bitip kaydedilince yeniden çalıştır; şimdi hiçbir şey değişmedi.';
  end if;
end $$;

-- ============================ 1. YEDEK ============================
do $$
declare t text;
begin
  foreach t in array array['ortak_dart_maclar','ortak_dart_seriler','ortak_istanbul_hamleler','ortak_istanbul_canli','ortak_istanbul_planlar','ortak_istanbul_sohbet','ortak_istanbul_degisiklikler','ortak_istanbul_oto','ortak_istanbul_oto_bag','ortak_istanbul_davetler'] loop
    if to_regclass('public.ortak_yedek_7_' || substr(t, 7)) is null then
      execute format('create table public.%I as table public.%I', 'ortak_yedek_7_' || substr(t, 7), t);
      execute format('alter table public.%I enable row level security', 'ortak_yedek_7_' || substr(t, 7));
      execute format('revoke all on public.%I from public, anon, authenticated', 'ortak_yedek_7_' || substr(t, 7));
    end if;
  end loop;
end $$;

-- ============================ 2. OKLAR VE YERLERİ ============================
-- Okların yanındaki konum listesi: her ok için [x, y] (binde bir, tam sayı) ya da null. Bozuksa boş döner; oklar yine geçerlidir
create or replace function public.ortak_istanbul_yer_eki(p_o jsonb, p_y jsonb) returns jsonb
  language plpgsql immutable set search_path = ''
as $$
declare v jsonb; n int := 0;
begin
  if jsonb_typeof(p_o) is distinct from 'array' or jsonb_typeof(p_y) is distinct from 'array' then return '{}'; end if;
  if jsonb_array_length(p_y) <> jsonb_array_length(p_o) or jsonb_array_length(p_y) > 3 then return '{}'; end if;
  for v in select * from jsonb_array_elements(p_y) loop
    if jsonb_typeof(v) = 'null' then continue; end if;
    if jsonb_typeof(v) <> 'array' then return '{}'; end if;
    if jsonb_array_length(v) <> 2 or jsonb_typeof(v->0) <> 'number' or jsonb_typeof(v->1) <> 'number' or v::text !~ '^\[-?\d{1,4}, -?\d{1,4}\]$' then return '{}'; end if;
    if abs((v->>0)::int) > 1500 or abs((v->>1)::int) > 1500 then return '{}'; end if; n := n + 1;
  end loop;
  return case when n > 0 then jsonb_build_object('y', p_y) else '{}'::jsonb end;
end $$;
-- Bir turun okları {p, o, y?}; biçimi bozuksa null
create or replace function public.ortak_istanbul_oto_tur(v jsonb) returns jsonb
  language plpgsql immutable set search_path = ''
as $$
begin
  if jsonb_typeof(v) is distinct from 'object' or not public.ortak_istanbul_oto_tam(v->'p', 0, 1) or jsonb_typeof(v->'o') is distinct from 'array' then return null; end if;
  if jsonb_array_length(v->'o') > 3 or exists (select 1 from jsonb_array_elements(v->'o') z(n) where jsonb_typeof(z.n) <> 'string' or (z.n #>> '{}') !~ '^(0|25|BULL|[DT]?([1-9]|1[0-9]|20))$') then return null; end if;
  return jsonb_build_object('p', v->'p', 'o', v->'o') || public.ortak_istanbul_yer_eki(v->'o', v->'y');
end $$;
-- Yayının süren turu ve maçın sürümü: bozuksa yalnız düşer, skoru durdurmaz
create or replace function public.ortak_istanbul_yayin_oku(p jsonb) returns jsonb
  language plpgsql immutable set search_path = ''
as $$
declare o jsonb := p->'ok'; y jsonb := '{}';
begin
  if p->>'v' ~ '^\d{1,10}$' and jsonb_typeof(p->'v') = 'number' then if (p->>'v')::bigint <= 2000000000 then y := jsonb_build_object('v', p->'v'); end if; end if;
  if jsonb_typeof(o) is distinct from 'object' or not public.ortak_istanbul_oto_tam(o->'k', 1, 2) or not public.ortak_istanbul_oto_tam(o->'p', 0, 180) or jsonb_typeof(o->'l') is distinct from 'array' then return y; end if;
  if jsonb_array_length(o->'l') not between 1 and 3 or exists (select 1 from jsonb_array_elements(o->'l') z(n) where jsonb_typeof(z.n) <> 'null' and (jsonb_typeof(z.n) <> 'string' or (z.n #>> '{}') !~ '^(0|25|BULL|[DT]?([1-9]|1[0-9]|20))$')) then return y; end if;
  return y || jsonb_build_object('ok', jsonb_build_object('k', o->'k', 'l', o->'l', 'p', o->'p') || public.ortak_istanbul_yer_eki(o->'l', o->'y'));
end $$;

-- Çalışan işlevlere yalnız gereken satır eklenir. Altıncı yayının halleri yanda durur (…_6): geri alma bunları yerine koyar.
-- Aranan satır birebir bulunamazsa durur, hiçbir şey değişmez
do $$
declare d text; f text; x text[]; yeni text[] := array[
  ['oto_sade', $e$c := jsonb_build_object('p', v->'p', 'o', v->'o') ||$e$, $y$c := jsonb_build_object('p', v->'p', 'o', v->'o') || public.ortak_istanbul_yer_eki(v->'o', v->'y') ||$y$],
  ['oto_sade', $e$jsonb_build_object('bot', p->'bot') else '{}'::jsonb end;$e$, $y$jsonb_build_object('bot', p->'bot') else '{}'::jsonb end
    || case when public.ortak_istanbul_oto_tur(p->'f') is not null then jsonb_build_object('f', public.ortak_istanbul_oto_tur(p->'f')) else '{}'::jsonb end;$y$],
  ['canli_yaz_4', $e$'kim', sira, 'l', p_o->'l', 'p', p) end;$e$, $y$'kim', sira, 'l', p_o->'l', 'p', p) || public.ortak_istanbul_yer_eki(p_o->'l', p_o->'y') end;$y$],
  ['canli_cevap', $e$jsonb_build_object('v', 6,$e$, $y$jsonb_build_object('v', 7,$y$],
  ['davet_yay', $e$y := y || jsonb_build_object('e', p_yayin->'e');$e$, $y$y := y || jsonb_build_object('e', p_yayin->'e') || public.ortak_istanbul_yayin_oku(p_yayin);$y$],
  ['davet_yay', $e$if d.mac_baslangic <> b then return jsonb_build_object('acik', false); end if;$e$, $y$if d.mac_baslangic <> b then return jsonb_build_object('acik', false); end if;
    if coalesce((d.yayin->>'v')::bigint, 0) > coalesce((y->>'v')::bigint, 9000000000) then return public.ortak_istanbul_davet_yay(null); end if;   -- geride kalan panel yenisinin üstüne yazmaz
$y$]];
begin
  if to_regproc('public.ortak_istanbul_davet_yay_6') is null then
    foreach f in array array['oto_sade','canli_yaz_4','canli_cevap','davet_yay','mesaj_nedeni'] loop
      select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ortak_istanbul_' || f;
      execute replace(d, 'FUNCTION public.ortak_istanbul_' || f || '(', 'FUNCTION public.ortak_istanbul_' || f || '_6(');
    end loop;
  end if;
  foreach f in array array['oto_sade','canli_yaz_4','canli_cevap','davet_yay'] loop
    select replace(pg_get_functiondef(p.oid), 'FUNCTION public.ortak_istanbul_' || f || '_6(', 'FUNCTION public.ortak_istanbul_' || f || '(') into d from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ortak_istanbul_' || f || '_6';
    foreach x slice 1 in array yeni loop
      if x[1] <> f then continue; end if;
      if (length(d) - length(replace(d, x[2], ''))) <> length(x[2]) then raise exception 'Beklenen satır bulunamadı: %. Hiçbir şey değişmedi.', f; end if; d := replace(d, x[2], x[3]);
    end loop;
    execute d;
  end loop;
end $$;

-- ============================ 3. SEYİRCİ MESAJI: 120 harf, emoji ============================
do $$
declare r record;
begin
  for r in select c.conrelid::regclass as tablo, c.conname as ad from pg_constraint c where c.contype = 'c' and c.conrelid in ('public.ortak_istanbul_mesajlar'::regclass, 'public.ortak_istanbul_sohbet'::regclass) and pg_get_constraintdef(c.oid) ~ 'char_length\(metin\)' loop
    execute format('alter table %s drop constraint %I', r.tablo, r.ad);
  end loop;
end $$;
alter table public.ortak_istanbul_mesajlar add constraint ortak_istanbul_mesajlar_metin_check check (char_length(metin) between 1 and 120);
alter table public.ortak_istanbul_sohbet add constraint ortak_istanbul_sohbet_metin_check check (char_length(metin) between 1 and 120);
-- Emojilerin yerine p_yerine konur; tuş emojisi rakam sayılır (izleyici.ts → EMOJI, TUS)
create or replace function public.ortak_istanbul_mesaj_sade(p text, p_yerine text) returns text language sql immutable set search_path = ''
as $$ select regexp_replace(regexp_replace(p, '([0-9])\uFE0F?\u20E3', '\1', 'g'), '[\u2194-\u2199\u21A9\u21AA\u231A\u231B\u23E9-\u23FA\u2600-\u2764\u2795-\u2797\u27A1\u27B0\u27BF\u2934\u2935\u2B05-\u2B07\u2B1B\u2B1C\u2B50\u2B55\U0001F004\U0001F0CF\U0001F300-\U0001F64F\U0001F680-\U0001F6FF\U0001F7E0-\U0001F7EB\U0001F90C-\U0001F9FF\U0001FA70-\U0001FAFF]\uFE0F?(\u200D(?=[\u2194-\u2199\u21A9\u21AA\u231A\u231B\u23E9-\u23FA\u2600-\u2764\u2795-\u2797\u27A1\u27B0\u27BF\u2934\u2935\u2B05-\u2B07\u2B1B\u2B1C\u2B50\u2B55\U0001F004\U0001F0CF\U0001F300-\U0001F64F\U0001F680-\U0001F6FF\U0001F7E0-\U0001F7EB\U0001F90C-\U0001F9FF\U0001FA70-\U0001FAFF]))?|[\U0001F1E6-\U0001F1FF]{2}|[!?]\uFE0F', p_yerine, 'g') $$;
create or replace function public.ortak_istanbul_mesaj_ayip(p text) returns boolean
  language plpgsql immutable set search_path = ''
as $$
declare ham text[]; l text[]; bitisik text; tek text; her text[]; bas text[]; kelime text[];
begin
  ham := array_remove(regexp_split_to_array(lower(translate(p, 'IİŞĞÜÖÇÂÎÛ', 'ıişğüöçâîû')), '[^a-zçğıöşüâîû0-9]+'), '');
  select array_agg(public.ortak_istanbul_duz(k) order by s) filter (where k !~ '^sık(?!t[ıi]r)[^ieöü]*$'), string_agg(public.ortak_istanbul_duz(k), '' order by s), coalesce(string_agg(public.ortak_istanbul_duz(k), '' order by s) filter (where char_length(k) = 1), '')
    into l, bitisik, tek from unnest(ham) with ordinality as u(k, s);
  if char_length(tek) > 1 then l := l || tek; end if;
  select array_agg(public.ortak_istanbul_duz(k)) into her from unnest(string_to_array('orospu pezevenk serefsiz gotveren amcik kahpe kaltak surtuk hastir fuck nigger hitler porno vajina yavsak dangalak gerizekali embesil', ' ')) k;
  select array_agg(public.ortak_istanbul_duz(k)) into bas from unnest(string_to_array('siktir sikti sikis sikem sikey siker sikik sikec yarak gotun gotler ibne gavat bitch penis terorist fasist tasak godos gerzek salak aptal haysiyetsiz', ' ')) k;
  select array_agg(public.ortak_istanbul_duz(k)) into kelime from unnest(string_to_array('am amk aq amq mk sik got gotu oc pic bok sg pust dalyarak nazi pkk isid feto mal esek kopek ezik anani ananin avradini', ' ')) k;
  return coalesce(exists (select 1 from unnest(l) k where k = any (kelime) or exists (select 1 from unnest(bas) r where starts_with(k, r)) or exists (select 1 from unnest(her) r where position(r in k) > 0))
     or exists (select 1 from unnest(array['gerizekali','orospu','pezevenk','serefsiz']) r where position(r in bitisik) > 0)
     or (char_length(tek) > 1 and exists (select 1 from unnest(bas) r where position(r in tek) > 0)), false);
end $$;
-- Uygunsa null, değilse neden kodu. Süzgeç iki kez bakar: emojinin yeri boşken ve emoji hiç yokmuş gibi bitişikken
create or replace function public.ortak_istanbul_mesaj_nedeni(p text) returns text
  language plpgsql immutable set search_path = ''
as $$
declare n int := char_length(p); ayri text := public.ortak_istanbul_mesaj_sade(p, ' '); bitisik text := public.ortak_istanbul_mesaj_sade(p, '');
        bag constant text := '@|/|www|http|\.(com|net|org|tr|io|me|co|app|link|ly|gg|info|biz|xyz)([^A-Za-zÇĞİÖŞÜçğıöşü]|$)| nokta (com|net|org)';
begin
  if n < 1 then return 'bos'; end if;
  if n > 120 then return 'uzun'; end if;
  if ayri ~* bag or bitisik ~* bag or char_length(regexp_replace(p, '\D', '', 'g')) > 7 then return 'baglanti'; end if;
  if ayri !~ '^[A-Za-zÇĞİÖŞÜçğıöşüÂÎÛâîû0-9 .,!?:;''"’()+%–-]*$' or (ayri = bitisik and ayri !~ '[A-Za-zÇĞİÖŞÜçğıöşü0-9]') then return 'harf'; end if;
  if p ~ '\U0001F595' or public.ortak_istanbul_mesaj_ayip(ayri) or public.ortak_istanbul_mesaj_ayip(bitisik) then return 'uygunsuz'; end if;
  return null;
end $$;

-- ============================ 4. İŞLEV İZİNLERİ ============================
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as ad from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and (p.proname in ('ortak_istanbul_yer_eki','ortak_istanbul_oto_tur','ortak_istanbul_yayin_oku','ortak_istanbul_mesaj_sade','ortak_istanbul_mesaj_ayip','ortak_istanbul_mesaj_nedeni','ortak_istanbul_oto_sade','ortak_istanbul_canli_yaz_4','ortak_istanbul_canli_cevap','ortak_istanbul_davet_yay')
              or p.proname in ('ortak_istanbul_oto_sade_6','ortak_istanbul_canli_yaz_4_6','ortak_istanbul_canli_cevap_6','ortak_istanbul_davet_yay_6','ortak_istanbul_mesaj_nedeni_6')) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.ad);
  end loop;
end $$;
grant execute on function public.ortak_istanbul_davet_yay(jsonb) to authenticated;

commit;

-- Ekranda görünecek tek satır
select (select count(*) from public.ortak_yedek_7_dart_maclar) as yedekteki_mac, (select count(*) from public.ortak_yedek_7_istanbul_sohbet) as yedekteki_mesaj, 'tamam' as sonuc;
