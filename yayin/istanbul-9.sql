-- İstanbul oyunu · dokuzuncu yayın: sıranın yaklaştığını kameraya söyler (kalite, sıra geçmeden önce yükselsin).
-- Yerelde sınandı: npm run dene:sql:kamera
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

-- ============================ 1. SIRA YAKLAŞIYOR ============================
-- ok: atan oyuncunun bu turda attığı ok sayısı (Autodarts'tan ya da ok ok girişten); bilinmiyorsa 0. Kamera sunucusu yalnız bunu görür
create or replace function public.ortak_istanbul_kam_mac() returns jsonb
  language plpgsql stable security definer set search_path = ''
as $$
declare c public.ortak_istanbul_canli; h jsonb; o public.ortak_istanbul_oto; yer jsonb; n int := 0; an_ bigint := public.ortak_istanbul_simdi();
begin
  select * into c from public.ortak_istanbul_canli q order by q.id desc limit 1;
  if not found or c.durum <> 'suruyor' or an_ - c.guncel > 2400000 then return null; end if;
  h := public.ortak_istanbul_canli_hesap(c.baslayan, c.e); if h is null then return null; end if;
  select * into o from public.ortak_istanbul_oto x where x.tek;
  if found and o.acik and an_ - o.an < 60000 and jsonb_typeof(o.kare->'c'->'o') = 'array' then
    yer := public.ortak_istanbul_oto_yer(o.kim, o.kare->'kisi');
    if yer->((o.kare->'c'->>'p')::int) = h->'sira' then n := least(3, jsonb_array_length(o.kare->'c'->'o')); end if;
  end if;
  return jsonb_build_object('b', c.baslangic, 'sira', h->'sira', 'ok', n);
end $$;
revoke all on function public.ortak_istanbul_kam_mac() from public, anon, authenticated;

commit;
select 'tamam' as sonuc;
