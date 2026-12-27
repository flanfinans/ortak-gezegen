-- istanbul-5.sql'i geri alır. HİÇBİR KAYIT SİLİNMEZ: bağlantı tabloları ve yedekler kilitli olarak durur, süren maç kaybolmaz.
-- Tek başına yeter; oyun istanbul-4.sql'deki haline döner. Eklentilerin hiçbiri artık yazamaz.
begin;
do $$
declare d text;
begin
  if to_regprocedure('public.ortak_istanbul_canli_yaz_4(bigint, int, text, jsonb)') is null then raise exception 'istanbul-5.sql çalışmamış; yapılacak bir şey yok.'; end if;
  select pg_get_functiondef('public.ortak_istanbul_canli_yaz_4(bigint, int, text, jsonb)'::regprocedure) into d; execute replace(d, 'public.ortak_istanbul_canli_yaz_4(', 'public.ortak_istanbul_canli_yaz(');
  select pg_get_functiondef('public.ortak_istanbul_canli_cevap_4(public.ortak_istanbul_canli)'::regprocedure) into d; execute replace(d, 'public.ortak_istanbul_canli_cevap_4(', 'public.ortak_istanbul_canli_cevap(');
  update public.ortak_istanbul_oto set acik = false, kare = null, no = no + 1, soru = null, okuyan = null, sahip = 0 where tek;
end $$;
revoke all on function public.ortak_istanbul_oto_yaz(text, jsonb, boolean) from public, anon, authenticated;
revoke all on function public.ortak_istanbul_canli_yaz(bigint, int, text, jsonb), public.ortak_istanbul_canli_cevap(public.ortak_istanbul_canli) from public, anon, authenticated;
grant execute on function public.ortak_istanbul_canli_yaz(bigint, int, text, jsonb) to authenticated;
commit;
select 'geri alındı' as sonuc;
