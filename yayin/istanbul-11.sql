-- İstanbul oyunu · on birinci yayın: daha az veri. Aynı şey yeniden yeniden okunmaz; değişen parça anında haber verilir.
--   1. Değişiklik imzası: dart kaydı, hamleler, gezegen ve telsiz için birkaç harflik özet. Panel geçmişi yalnız imza değişince yeniden okur.
--   2. Anlık kanal (Supabase Realtime, özel kanal "istanbul"): ok düşünce yalnız değişen alanlar iki panelin SUNUCUSUNA gider. Tarayıcı bağlanmaz.
--      Kanalı yalnız Ferhat ve Volkan'ın hesabı dinleyebilir; kimse (onlar da) oradan yazamaz. Seyirciye veri yine davet koduyla, panelin /izle sayfasından gider.
--   3. Tahta karesini yazan panel karenin numarasını öğrenir, kendi yazdığını geri indirmez.
-- YALNIZ EKLER: tablo, satır, sütun ve eski izinler değişmez. Haber verilemezse (kanal kapalıysa) hiçbir yazma bundan etkilenmez, panel sorarak devam eder.
-- Yerelde sınandı: npm run dene:sql ve npm run dene:anlik. Gerçek Realtime yerelde sınanamaz.
-- Önce yayin/istanbul.sql, -2 … -10 çalışmış olmalı. İkinci kez çalıştırmak zarar vermez.
-- SÜREN SET VARKEN ÇALIŞMAZ (kendisi durur, hiçbir şey değişmez).
-- DİKKAT: önceki dosyalardan biri sonradan yeniden çalıştırılırsa bu dosya da ardından yine çalıştırılır.
-- Geri alma: yayin/istanbul-11-geri-al.sql. Hiçbir kayıt silinmez.

begin;

do $$ begin
  if to_regproc('public.ortak_istanbul_oto_is_9') is null then raise exception 'Önce yayin/istanbul-10.sql çalıştırılmalı.'; end if;
  if exists (select 1 from public.ortak_istanbul_canli c where c.durum in ('suruyor','bitti','kaydediliyor') and jsonb_array_length(c.e) > 0
              and (extract(epoch from clock_timestamp()) * 1000)::bigint - c.guncel < 21600000) then
    raise exception 'Süren bir set var. Set bitip kaydedilince yeniden çalıştır; şimdi hiçbir şey değişmedi.';
  end if;
end $$;

-- ============================ 1. DEĞİŞİKLİK İMZASI ============================
-- Satırın içeriği okunmaz: Postgres'in satır sürümü (xmin, ctid) toplanır. Yazılan, değişen ya da silinen her satır imzayı değiştirir.
-- Dört parça, aralarında nokta: dart kaydı · hamleler (olay ve hava dahil) · gezegen · telsiz
create or replace function public.ortak_istanbul_iz() returns text language sql stable security definer set search_path = ''
as $$
  select concat_ws('.',
    left(md5((select concat_ws(':', count(*), sum(hashtextextended(x.xmin::text || x.ctid::text, 0))) from public.ortak_dart_maclar x) || '/' ||
             (select concat_ws(':', count(*), sum(hashtextextended(x.xmin::text || x.ctid::text, 0))) from public.ortak_dart_seriler x) || '/' ||
             (select concat_ws(':', count(*), sum(hashtextextended(x.xmin::text || x.ctid::text, 0))) from public.ortak_dart_oyuncular x)), 8),
    left(md5((select concat_ws(':', count(*), sum(hashtextextended(x.xmin::text || x.ctid::text, 0))) from public.ortak_istanbul_hamleler x) || '/' ||
             (select concat_ws(':', count(*), sum(hashtextextended(x.xmin::text || x.ctid::text, 0))) from public.ortak_istanbul_olaylar x) || '/' ||
             (select concat_ws(':', count(*), sum(hashtextextended(x.xmin::text || x.ctid::text, 0))) from public.ortak_istanbul_hava x)), 8),
    left(md5((select concat_ws(':', count(*), sum(hashtextextended(x.xmin::text || x.ctid::text, 0))) from public.ortak_yapilar x) || '/' ||
             (select concat_ws(':', count(*), sum(hashtextextended(x.xmin::text || x.ctid::text, 0))) from public.ortak_sahne x) || '/' ||
             (select concat_ws(':', count(*), sum(hashtextextended(x.xmin::text || x.ctid::text, 0))) from public.ortak_tercihler x)), 8),
    left(md5((select concat_ws(':', count(*), sum(hashtextextended(x.xmin::text || x.ctid::text, 0))) from public.ortak_telsiz x)), 8)) $$;
-- Panel sunucusu canlı maç sorulmuyorken bunu sorar. p_hamle: panelin elindeki son hamlenin numarası; "eski" o numaraya kadarki satırların imzası
-- (değişmediyse panel yalnız yeni hamleleri indirir)
create or replace function public.ortak_istanbul_imza(p_hamle bigint default null) returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  if public.ortak_istanbul_ben() is null then raise exception 'Bu işlem yalnız iki tarafa açık.'; end if;
  return jsonb_build_object('iz', public.ortak_istanbul_iz(), 'v', 11) || case when p_hamle is null then '{}'::jsonb else
    jsonb_build_object('eski', (select left(md5(concat_ws(':', count(*), sum(hashtextextended(x.xmin::text || x.ctid::text, 0)))), 8) from public.ortak_istanbul_hamleler x where x.id <= p_hamle)) end;
end $$;

-- Canlı maç cevabına imza eklenir; gerisi aynıdır
do $$
declare d text; f text;
begin
  foreach f in array array['canli_bak','canli_cevap','tahta_yaz'] loop
    if to_regproc('public.ortak_istanbul_' || f || '_10') is null then
      select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ortak_istanbul_' || f;
      execute replace(d, 'FUNCTION public.ortak_istanbul_' || f || '(', 'FUNCTION public.ortak_istanbul_' || f || '_10(');
    end if;
  end loop;
end $$;
create or replace function public.ortak_istanbul_canli_cevap(m public.ortak_istanbul_canli) returns jsonb language sql volatile set search_path = ''
as $$ select public.ortak_istanbul_canli_cevap_10(m) || '{"v":11}'::jsonb $$;
create or replace function public.ortak_istanbul_canli_bak(p_surum int default null, p_gor boolean default false) returns jsonb
  language plpgsql security definer set search_path = ''
as $$ begin return public.ortak_istanbul_canli_bak_10(p_surum, p_gor) || jsonb_build_object('iz', public.ortak_istanbul_iz()); end $$;   -- kimliğe canli_bak_10 bakar

-- ============================ 2. TAHTA ============================
-- Yazan panel karenin numarasını da öğrenir: seyircisine kendi belleğindekini verir, 60 KB'lık kareyi geri indirmez
create or replace function public.ortak_istanbul_tahta_yaz(p_veri text, p_ok jsonb, p_sil boolean default false) returns jsonb
  language plpgsql security definer set search_path = ''
as $$
declare y jsonb := public.ortak_istanbul_tahta_yaz_10(p_veri, p_ok, p_sil);   -- yetkiye o bakar
begin
  if y->'ok' = 'true'::jsonb then y := y || coalesce((select jsonb_build_object('no', t.no) from public.ortak_istanbul_tahta t order by t.an desc limit 1), '{}'::jsonb); end if;
  return y;
end $$;

-- ============================ 3. ANLIK KANAL ============================
-- Gönderilemezse sessizce geçer: haber, maçın yazılmasını hiçbir zaman durduramaz
create or replace function public.ortak_istanbul_haber(p jsonb) returns void language plpgsql security definer set search_path = ''
as $$ begin perform realtime.send(p, 'd', 'istanbul', true); exception when others then null; end $$;

-- Panel sunucusu kanala katılınca "ses ver" der: haber gerçekten geliyorsa kanala güvenir, gelmiyorsa sorarak okumayı sürdürür
create or replace function public.ortak_istanbul_ses() returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
begin
  if public.ortak_istanbul_ben() is null then raise exception 'Bu işlem yalnız iki tarafa açık.'; end if;
  perform public.ortak_istanbul_haber('{"n":"ses"}'); return '{"ok":true}'::jsonb;
end $$;

-- İki nesnenin farkı: d = değişen alanlar · a = sonuna eklenen diziler [eski uzunluk, eklenenler] · x = kalkan alanlar
create or replace function public.ortak_istanbul_fark(p_eski jsonb, p_yeni jsonb) returns jsonb language plpgsql immutable set search_path = ''
as $$
declare k text; v jsonb; w jsonb; n int; d jsonb := '{}'; a jsonb := '{}'; s jsonb;
begin
  for k, v in select * from jsonb_each(p_yeni) loop
    w := p_eski->k; if w is not distinct from v then continue; end if;
    n := case when jsonb_typeof(w) = 'array' then jsonb_array_length(w) else 0 end;
    if n > 0 and jsonb_typeof(v) = 'array' and jsonb_array_length(v) > n and (select jsonb_agg(x.v order by x.no) from jsonb_array_elements(v) with ordinality x(v, no) where x.no <= n) = w then
      a := a || jsonb_build_object(k, jsonb_build_array(n, (select jsonb_agg(x.v order by x.no) from jsonb_array_elements(v) with ordinality x(v, no) where x.no > n)));
    else d := d || jsonb_build_object(k, v); end if;
  end loop;
  select jsonb_agg(x.k) into s from jsonb_object_keys(p_eski) x(k) where not p_yeni ? x.k;
  return jsonb_build_object('d', d) || case when a <> '{}' then jsonb_build_object('a', a) else '{}'::jsonb end || case when s is not null then jsonb_build_object('x', s) else '{}'::jsonb end;
end $$;

-- canli_cevap'taki "mac" ile aynı alanlar (sınama ikisini karşılaştırır)
create or replace function public.ortak_istanbul_canli_dto(m public.ortak_istanbul_canli) returns jsonb language sql immutable set search_path = ''
as $$ select jsonb_build_object('id', m.id, 'surum', m.surum, 'b', m.baslangic, 'z', m.son_bitis, 'ba', m.baslayan, 'u', m.deger, 'acan', m.acan, 'kip', m.kip, 'yazan', m.yazan,
  'okuma', m.okuma, 'e', m.e, 'g', m.g, 'bek', m.bek, 'durum', m.durum, 'gorulme', m.gorulme, 'gordu', m.gordu, 'kapanis', m.kapanis, 'duz', m.duz, 'm', m.m, 'ok', m.ok, 'yak', m.yak) $$;

-- Kamera takılıysa maçın kamerayı ilgilendiren hali de gider (kimin sırası, kaçıncı ok): kamera bunu ayrıca sormaz
create or replace function public.ortak_istanbul_haber_kam() returns jsonb language sql stable security definer set search_path = ''
as $$ select case when exists (select 1 from public.ortak_istanbul_kam k where k.kaldirildi is null and public.ortak_istanbul_simdi() - k.son < 120000)
  then jsonb_build_object('k', public.ortak_istanbul_kam_mac()) else '{}'::jsonb end $$;

-- Canlı maç: sürüm değiştiyse değişen alanlar, yalnız "ekran başında" bilgisi değiştiyse o
create or replace function public.ortak_istanbul_haber_canli() returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then perform public.ortak_istanbul_haber('{"n":"canli"}');
  elsif new.surum is distinct from old.surum then
    perform public.ortak_istanbul_haber(jsonb_build_object('n', 'canli', 'i', new.id, 'o', old.surum, 's', new.surum) || public.ortak_istanbul_fark(public.ortak_istanbul_canli_dto(old), public.ortak_istanbul_canli_dto(new)) || public.ortak_istanbul_haber_kam());
  elsif new.gorulme is distinct from old.gorulme then perform public.ortak_istanbul_haber(jsonb_build_object('n', 'gor', 'i', new.id, 'g', new.gorulme)); end if;
  return null;
exception when others then return null;
end $$;

-- Autodarts karesi: yalnız oklar ilerlediyse farkı; eşleme, soru, açık/kapalı ya da okuyan cihaz değiştiyse "yeniden oku". Bilgisayarın nabzı haber edilmez
create or replace function public.ortak_istanbul_haber_oto() returns trigger language plpgsql security definer set search_path = ''
as $$
declare am text := new.kare->>'am';
begin
  if new.acik is distinct from old.acik or new.okuyan is distinct from old.okuyan or new.kim is distinct from old.kim or new.degil is distinct from old.degil or new.soru is distinct from old.soru or new.bekle is distinct from old.bekle
     or new.sebep is distinct from old.sebep or new.sahip is distinct from old.sahip or new.kare->'am' is distinct from old.kare->'am' or new.kare->'kisi' is distinct from old.kare->'kisi' or new.maclar->am is distinct from old.maclar->am
     or (new.kare is null) <> (old.kare is null) then perform public.ortak_istanbul_haber('{"n":"oto"}'::jsonb || public.ortak_istanbul_haber_kam());
  elsif new.no is distinct from old.no and new.kare is not null then
    perform public.ortak_istanbul_haber(jsonb_build_object('n', 'oto', 'o', old.no, 's', new.no, 'an', new.an) || public.ortak_istanbul_fark(old.kare, new.kare) || public.ortak_istanbul_haber_kam());
  end if;
  return null;
exception when others then return null;
end $$;

-- Seyircinin gördüğü skor: yalnız yayın ilerlediyse farkı; davetin kendisi değiştiyse "yeniden oku". b: hangi maçın daveti
create or replace function public.ortak_istanbul_haber_davet() returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then perform public.ortak_istanbul_haber('{"n":"davet"}'); return null; end if;
  if (new.mac_baslangic, new.kilit, new.bitti, new.iptal, new.kapanir, new.mesaj_kapali, new.tahta_kapali, new.saat) is distinct from (old.mac_baslangic, old.kilit, old.bitti, old.iptal, old.kapanir, old.mesaj_kapali, old.tahta_kapali, old.saat)
     or (new.yayin is distinct from old.yayin and (old.yayin is null or new.yayin is null)) then perform public.ortak_istanbul_haber('{"n":"davet"}');
  elsif new.surum is distinct from old.surum then
    perform public.ortak_istanbul_haber(jsonb_build_object('n', 'davet', 'b', new.mac_baslangic, 'o', old.surum, 's', new.surum) || public.ortak_istanbul_fark(old.yayin, new.yayin));
  end if;
  return null;
exception when others then return null;
end $$;

-- Tahta karesi: görüntü gitmez, yalnız numarası ve okunan oklar
create or replace function public.ortak_istanbul_haber_tahta() returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then perform public.ortak_istanbul_haber('{"n":"izle"}');
  elsif tg_op = 'INSERT' or new.no is distinct from old.no then
    perform public.ortak_istanbul_haber(jsonb_build_object('n', 'tahta', 'b', (select d.mac_baslangic from public.ortak_istanbul_davetler d where d.id = new.davet_id), 't', jsonb_build_object('no', new.no, 'resim', new.veri is not null, 'ok', new.oklar)));
  end if;
  return null;
exception when others then return null;
end $$;

-- Ötekiler: yalnız "şu değişti". Bir komut kaç satır yazarsa yazsın tek haber
create or replace function public.ortak_istanbul_haber_ad() returns trigger language plpgsql security definer set search_path = ''
as $$ begin perform public.ortak_istanbul_haber(jsonb_build_object('n', tg_argv[0])); return null; exception when others then return null; end $$;
-- Seyircinin nabzı (son görülme) haber edilmez; gelmesi, çıkması ve dönmesi edilir
create or replace function public.ortak_istanbul_haber_izleme() returns trigger language plpgsql security definer set search_path = ''
as $$ begin if tg_op = 'INSERT' or new.cikti is distinct from old.cikti then perform public.ortak_istanbul_haber('{"n":"izle"}'); end if; return null; exception when others then return null; end $$;
create or replace function public.ortak_istanbul_haber_kamera() returns trigger language plpgsql security definer set search_path = ''
as $$ begin if tg_op = 'INSERT' or to_jsonb(new) - 'son' is distinct from to_jsonb(old) - 'son' then perform public.ortak_istanbul_haber('{"n":"kam"}'); end if; return null; exception when others then return null; end $$;

do $$
declare x text[];
begin
  foreach x slice 1 in array array[
    ['ortak_istanbul_canli', 'after insert or update', 'row', 'canli()'], ['ortak_istanbul_oto', 'after update', 'row', 'oto()'], ['ortak_istanbul_davetler', 'after insert or update', 'row', 'davet()'],
    ['ortak_istanbul_tahta', 'after insert or update or delete', 'row', 'tahta()'], ['ortak_istanbul_izleme', 'after insert or update', 'row', 'izleme()'], ['ortak_istanbul_kam', 'after insert or update', 'row', 'kamera()'],
    ['ortak_istanbul_kam_ayar', 'after update', 'statement', 'ad(''kam'')'], ['ortak_istanbul_izleyiciler', 'after insert or update', 'statement', 'ad(''izle'')'], ['ortak_istanbul_sohbet', 'after insert or update', 'statement', 'ad(''izle'')'],
    ['ortak_istanbul_planlar', 'after insert or update or delete', 'statement', 'ad(''plan'')'],
    ['ortak_istanbul_hamleler', 'after insert or update or delete', 'statement', 'ad(''hamle'')'], ['ortak_istanbul_olaylar', 'after insert or update or delete', 'statement', 'ad(''hamle'')'], ['ortak_istanbul_hava', 'after insert or update', 'statement', 'ad(''hamle'')'],
    ['ortak_dart_maclar', 'after insert or update or delete', 'statement', 'ad(''dart'')'], ['ortak_dart_seriler', 'after insert or update or delete', 'statement', 'ad(''dart'')'], ['ortak_dart_oyuncular', 'after insert or update or delete', 'statement', 'ad(''dart'')'],
    ['ortak_yapilar', 'after insert or update or delete', 'statement', 'ad(''gezegen'')'], ['ortak_sahne', 'after insert or update or delete', 'statement', 'ad(''gezegen'')'], ['ortak_tercihler', 'after insert or update', 'statement', 'ad(''gezegen'')'],
    ['ortak_telsiz', 'after insert or update or delete', 'statement', 'ad(''telsiz'')']] loop
    execute format('drop trigger if exists zz_ortak_istanbul_haber on public.%I', x[1]);
    execute format('create trigger zz_ortak_istanbul_haber %s on public.%I for each %s execute function public.ortak_istanbul_haber_%s', x[2], x[1], x[3], x[4]);
  end loop;
end $$;

-- ============================ 4. İZİNLER ============================
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as ad from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and (p.proname like 'ortak\_istanbul\_%\_10' or p.proname like 'ortak\_istanbul\_haber%' or p.proname in ('ortak_istanbul_iz','ortak_istanbul_imza','ortak_istanbul_ses','ortak_istanbul_fark','ortak_istanbul_canli_dto','ortak_istanbul_canli_cevap','ortak_istanbul_canli_bak','ortak_istanbul_tahta_yaz')) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.ad);
  end loop;
end $$;
grant execute on function public.ortak_istanbul_imza(bigint), public.ortak_istanbul_ses(), public.ortak_istanbul_canli_bak(int, boolean), public.ortak_istanbul_tahta_yaz(text, jsonb, boolean) to authenticated;

-- Kanalı yalnız iki taraf dinler. Yazma izni hiç verilmez: haberleri yalnız veritabanının kendisi yollar
do $$
begin
  perform set_config('ist.anlik', 'kurulamadı: bu projede Realtime yok', false);
  if to_regclass('realtime.messages') is not null and to_regprocedure('realtime.send(jsonb, text, text, boolean)') is not null then
    begin
      execute 'drop policy if exists "istanbul anlik kanal" on realtime.messages';
      execute 'create policy "istanbul anlik kanal" on realtime.messages for select to authenticated using (realtime.messages.extension = ''broadcast'' and (select realtime.topic()) = ''istanbul'' and (select public.ortak_istanbul_ben()) is not null)';
      perform set_config('ist.anlik', 'kuruldu', false);
    exception when others then perform set_config('ist.anlik', 'kurulamadı: ' || left(sqlerrm, 160), false); end;
  end if;
end $$;

commit;
select 'tamam' as sonuc, 'Anlık kanal: ' || current_setting('ist.anlik', true) as kanal;
